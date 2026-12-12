// When the shared form container (ui/KeyboardSafe) measures, pads and scrolls, as a small state machine with no React
// and no native modules, so node --test drives it through every order of events (apps/mobile/tests/mac-test-6 and 7).
//
// Mac mini test 7 (2026-12-11, docs/review/2026-12-mac-test-zincir-7/KOK-NEDEN.md): on iPhone Pro Max "Send code"
// stayed under the keyboard in 5 of 30 sign ins, at exactly the place UIKit's own move leaves it (the field's bottom on
// the keyboard top, from RN's automaticallyAdjustKeyboardInsets). The round 6 sequencer could still lose: its keyboard
// state was switched off by a show event that came before the focused field was known, or by a frame change without a
// frame, and its scroll target was "the JS copy of the offset plus a delta", with UIKit moving the same offset.
//
// The rules now (round 8):
// * one owner: UIKit's automatic keyboard inset is off on iOS; this container adds the keyboard cover as bottom padding
//   on both platforms and scrolls itself;
// * the keyboard state is only the CURRENT frame: every show and frame change event sets it, a frame change without a
//   frame is ignored, only a hide event clears it. Whether the focused field is ours is asked in every run, never at the
//   event, so a focus that becomes known late is picked up by the next run (focus poll, layout, content size);
// * a run measures one snapshot (scroll view, content container, field, groups) and gets a plan: the padding for the
//   current frame and an ABSOLUTE scroll target in content coordinates (lib/keyboard-inset revealPlan). Running it
//   twice gives the same answer, so the order of events does not matter: it is a fixed point;
// * after every run that did something, check again once things settle, until two quiet checks in a row or VERIFY_MAX
//   checks; any new event (frame, layout, content size, focus) starts the count again. A run that measured against an
//   older frame is dropped and run again.

export const DEBOUNCE_MS = 30;
export const SETTLE_MS = 320; // a little longer than the keyboard and scroll animations (250 to 300 ms)
export const VERIFY_MAX = 5;
export const MEASURE_TIMEOUT_MS = 800;

/** What one measurement says: the bottom padding for the current keyboard and where to scroll (null: stay). */
export type Plan = { pad: number; scroll: number | null };

export type KbEvent = 'willShow' | 'didShow' | 'willChangeFrame' | 'didChangeFrame' | 'willHide' | 'didHide';

export type SeqDeps = {
  schedule: (fn: () => void, ms: number) => unknown;
  cancel: (handle: unknown) => void;
  /** Plan for the keyboard top `top`, or null when there is nothing to measure (no view). A focused field that is not in
   * this container gives { pad: 0, scroll: null }. */
  measure: (top: number) => Promise<Plan | null>;
  /** Scroll to this absolute content offset. */
  scrollTo: (y: number) => void;
  /** Set the bottom padding (a content size change follows once it is laid out). */
  setPad: (pad: number) => void;
};

export class RevealSeq {
  top: number | null = null;
  pad = 0;
  private gen = 0;
  private timer: unknown = null;
  private running = false;
  private again = false;
  private verifies = 0;
  private lastQuiet = false;
  private deps: SeqDeps;
  constructor(deps: SeqDeps) { this.deps = deps; }

  /** A keyboard event with its top (null: no frame on screen). */
  event(name: KbEvent, top: number | null): void {
    // willHide stops the runs; the padding goes on didHide, when the keyboard is down (no jump while it slides).
    if (name === 'willHide' || name === 'didHide') return this.hide(name === 'didHide');
    if (top === null) {
      // A show without a frame on screen (hardware keyboard) means no keyboard; a frame change without one is ignored:
      // only a hide event takes the keyboard away.
      if (name === 'willShow' || name === 'didShow') this.hide();
      return;
    }
    this.frame(top);
  }

  /** The keyboard is up with this top. */
  frame(top: number): void {
    if (this.top !== top) this.gen++; // runs that measured against another top are stale
    this.top = top;
    this.fresh(DEBOUNCE_MS);
  }

  /** The keyboard goes down: drop everything in flight, and the padding unless `keepPad` (it is still sliding). */
  hide(clearPad = true): void {
    this.gen++; this.top = null; this.again = false; this.verifies = 0; this.lastQuiet = false;
    if (this.timer !== null) { this.deps.cancel(this.timer); this.timer = null; }
    if (clearPad && this.pad !== 0) { this.pad = 0; this.deps.setPad(0); }
  }

  /** Layout, content size, the view's own frame or the focus changed: check again while the keyboard is up. */
  changed(ms = 16): void { if (this.top !== null) this.fresh(ms); }

  private fresh(ms: number) { this.verifies = 0; this.lastQuiet = false; this.request(ms); }

  private request(ms: number) {
    if (this.timer !== null) this.deps.cancel(this.timer);
    this.timer = this.deps.schedule(() => { this.timer = null; void this.run(); }, ms);
  }

  private async run() {
    if (this.top === null) return;
    if (this.running) { this.again = true; return; }
    this.running = true;
    const gen = this.gen, top = this.top;
    let p: Plan | null = null;
    // A measurement that never answers (a view gone mid measure) must not block every later run: it counts as none.
    let h: unknown = null;
    const late = new Promise<null>((res) => { h = this.deps.schedule(() => res(null), MEASURE_TIMEOUT_MS); });
    try { p = await Promise.race([this.deps.measure(top), late]); } catch { p = null; }
    this.deps.cancel(h);
    this.running = false;
    if (this.top === null) return; // hidden meanwhile
    if (this.again || gen !== this.gen) { this.again = false; this.request(DEBOUNCE_MS); return; }
    let acted = false;
    if (p) {
      const pad = Math.max(0, Math.round(p.pad));
      if (Math.abs(pad - this.pad) >= 1) {
        // Pad first; the scroll waits for the next run, when the new content size is laid out (else it is clamped).
        this.pad = pad; this.deps.setPad(pad); acted = true;
      } else if (p.scroll !== null && Number.isFinite(p.scroll)) {
        this.deps.scrollTo(p.scroll); acted = true;
      }
    }
    if (!acted && this.lastQuiet) return; // two quiet checks in a row: settled
    this.lastQuiet = !acted;
    if (this.verifies < VERIFY_MAX) { this.verifies++; this.request(SETTLE_MS); }
  }
}
