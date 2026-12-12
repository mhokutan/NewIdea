// When the shared form container (ui/KeyboardSafe) measures and scrolls, as a small state machine with no React and no
// native modules, so node --test drives it through every order of events (apps/mobile/tests/mac-test-6.test.mjs).
//
// Mac mini test 6 (2026-12-11): on iPhone Pro Max "Send code" stayed under the keyboard in 1 of 9 sign ins. The page
// had scrolled just enough to show the e-mail field (field bottom 608, keyboard top 609), which is UIKit's own
// "bring the focused field into view" move (automaticallyAdjustKeyboardInsets), not ours. Our single reveal ran 30 ms
// after keyboardDidShow; when UIKit's move landed after it (its timing follows the keyboard animation and the run
// loop, so it varies), UIKit's scroll replaced ours and nothing ever checked again: no later event came (no content
// size change, no focus move). A second race: the show handler awaited a native measurement, so a keyboardDidHide that
// arrived meanwhile could be followed by the stale show, leaving the keyboard room in place.
//
// The rules here:
// * every keyboard event (will show, did show, frame change), group layout and content size change asks for a reveal;
//   requests close together become one run (debounce), never two measurements at once (a request during a run runs
//   once more after it);
// * after each run the result is checked again once things settle (SETTLE_MS, up to VERIFY_MAX times, stopping after
//   a check that needed nothing), so a native scroll that lands late is corrected;
// * every show takes a ticket; a hide or a newer show makes older tickets and runs stale, and stale answers are
//   dropped. A run measures against the keyboard top it started with and is dropped when that changed meanwhile (a
//   new run is already asked for).

export const DEBOUNCE_MS = 30;
export const SETTLE_MS = 320; // a little longer than the keyboard and scroll animations (250 to 300 ms)
export const VERIFY_MAX = 4;
export const MEASURE_TIMEOUT_MS = 800;

export type SeqDeps = {
  schedule: (fn: () => void, ms: number) => unknown;
  cancel: (handle: unknown) => void;
  /** How far to scroll down for the keyboard top `top` (0 when nothing is covered), or null when there is no field of ours. */
  measure: (top: number) => Promise<number | null>;
  /** Scroll down by `d` from the position the last measure saw. */
  scrollBy: (d: number) => void;
};

export class RevealSeq {
  top: number | null = null;
  private ticket = 0;
  private gen = 0;
  private timer: unknown = null;
  private running = false;
  private again = false;
  private verifies = 0;
  private lastZero = false;
  private deps: SeqDeps;
  constructor(deps: SeqDeps) { this.deps = deps; }

  /** A keyboard show starts: take a ticket before any async check (is the focused field ours?). */
  begin(): number { return ++this.ticket; }

  /** Is this ticket still the latest (no hide and no newer show since)? */
  current(ticket: number): boolean { return ticket === this.ticket; }

  /** The keyboard is up with this top (will show, did show or frame change). Stale tickets are ignored. */
  show(ticket: number, top: number): boolean {
    if (ticket !== this.ticket) return false;
    if (this.top === null) this.gen++;
    const moved = this.top !== top;
    this.top = top;
    if (moved) this.gen++; // runs that measured against the old top are stale
    this.fresh(DEBOUNCE_MS);
    return true;
  }

  /** The keyboard went down (or the focused field is not ours): drop everything in flight. */
  hide(): void {
    this.ticket++; this.gen++; this.top = null; this.again = false;
    if (this.timer !== null) { this.deps.cancel(this.timer); this.timer = null; }
  }

  /** Layout, content size or focus changed: check again while the keyboard is up. */
  changed(ms = 16): void { if (this.top !== null) this.fresh(ms); }

  private fresh(ms: number) { this.verifies = 0; this.lastZero = false; this.request(ms); }

  private request(ms: number) {
    if (this.timer !== null) this.deps.cancel(this.timer);
    this.timer = this.deps.schedule(() => { this.timer = null; void this.run(); }, ms);
  }

  private async run() {
    if (this.top === null) return;
    if (this.running) { this.again = true; return; }
    this.running = true;
    const gen = this.gen, top = this.top;
    let d: number | null = null;
    // A measurement that never answers (a view gone mid measure) must not block every later run: it counts as none.
    let h: unknown = null;
    const late = new Promise<null>((res) => { h = this.deps.schedule(() => res(null), MEASURE_TIMEOUT_MS); });
    try { d = await Promise.race([this.deps.measure(top), late]); } catch { d = null; }
    this.deps.cancel(h);
    this.running = false;
    const stale = gen !== this.gen || this.top !== top;
    if (!stale && d !== null && d > 0) this.deps.scrollBy(d);
    if (this.again) { this.again = false; if (this.top !== null) this.request(DEBOUNCE_MS); return; }
    if (stale || d === null || this.top === null) return;
    // Check again once animations settle; two quiet checks in a row (this one and the one before) end it.
    const quiet = d <= 0;
    if (quiet && this.lastZero) return;
    this.lastZero = quiet;
    if (this.verifies < VERIFY_MAX) { this.verifies++; this.request(SETTLE_MS); }
  }
}
