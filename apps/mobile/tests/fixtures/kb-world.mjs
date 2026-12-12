// A deterministic model of one iOS form screen with the keyboard (Mac mini test 7, G4), used by mac-test-7.test.mjs.
// Times in ms, positions in points (window coordinates unless named "rel").
//
// What it models (RN 0.86 sources, docs/review/2026-12-mac-test-zincir-7/KOK-NEDEN.md):
// * a scroll view (a page sheet: top 60, bottom at the screen bottom) whose content is a block centered with
//   flexGrow + justifyContent center (sign in) or top aligned (feedback); bottom padding from the container;
// * UIKit's handler for automaticallyAdjustKeyboardInsets (RCTScrollViewComponentView _keyboardWillChangeFrame): on
//   every native willChangeFrame it sets contentInset.bottom and, when the focused field's bottom is below the keyboard
//   top, moves the offset at once so that bottom sits on the keyboard top; it only runs when `auto` is on;
// * scrollTo from JS: clamped to the content size plus the bottom inset (scrollToOverflowEnabled false), animated 250 ms;
// * three JS channels with their own delays: keyboard events (device events), the TextInput focus (Fabric event, so
//   TextInput.State knows the field only from `focusAt`), and onScroll (the JS copy of the offset, `eventLag` behind);
//   measurements read the shadow tree, whose offset is `stateLag` behind the native one;
// * padding asked by JS is laid out `layoutLag` later; then the content size and group layout events reach JS.
import { bottomPad, coveredBy, groupFor, keyboardTop, revealDelta, revealPlan } from "../../src/lib/keyboard-inset.ts";

export const PRO_MAX = { winH: 956, viewTop: 60, kb: 609, block: 600, field: [424, 470], group: 527, center: true };
export const SE = { winH: 667, viewTop: 50, kb: 407, block: 600, field: [424, 470], group: 527, center: true };
// Feedback: top aligned, a 120 high field, Send 200 below the field's top, the diagnostics box under the group.
export const FEEDBACK_PM = { winH: 956, viewTop: 60, kb: 609, block: 760, field: [470, 590], group: 670, center: false };

export function makeWorld(opt = {}) {
  const g = { ...PRO_MAX, ...(opt.geo || {}) };
  const o = { auto: false, stateLag: 0, eventLag: 16, latency: 8, layoutLag: 16, ...opt };
  const viewH = g.winH - g.viewTop, margin = 12;
  let now = 0, n = 0;
  const q = [];
  const at = (t, fn) => q.push({ t, fn, n: n++ });

  // Native state.
  let inset = 0, padLaid = 0;
  // Every change of the offset's motion is kept, so a read "lag ms ago" sees what was true then.
  const anims = [{ set: -1, a: { from: 0, to: 0, start: 0, dur: 0 } }];
  const ev = (a, t) => (a.dur <= 0 || t >= a.start + a.dur ? a.to : a.from + ((a.to - a.from) * (t - a.start)) / a.dur);
  const yAt = (t) => { let a = anims[0].a; for (const x of anims) if (x.set <= t) a = x.a; return ev(a, t); };
  const contentH = (pad) => Math.max(viewH, g.block + pad);
  const blockTop = (pad) => (g.center ? Math.max(0, (contentH(pad) - pad - g.block) / 2) : 0);
  const maxY = () => Math.max(0, contentH(padLaid) - viewH + inset);
  const setNow = (y) => { anims.push({ set: now, a: { from: y, to: y, start: now, dur: 0 } }); };
  const nativeScroll = (y, animated) => {
    const cur = yAt(now), t = Math.max(0, Math.min(maxY(), y));
    if (Math.abs(t - cur) < 0.01) return; // RN returns early on the same point
    if (!animated) return setNow(t);
    anims.push({ set: now, a: { from: cur, to: t, start: now, dur: 250 } });
  };
  const yBack = (lag) => yAt(now - lag);
  const win = (rel, y, pad) => g.viewTop + rel + blockTop(pad) - y;

  // UIKit's automatic handler (only when `auto`).
  const uikit = (top) => {
    if (!o.auto || top === null) return;
    inset = Math.max(0, g.winH - top);
    const cur = yAt(now), focusEnd = win(g.field[1], cur, padLaid);
    if (focus.native && focusEnd > top) setNow(Math.min(maxY(), cur + (focusEnd - top)));
  };
  const focus = { native: false, js: false };

  // JS side.
  const js = { kb: [], content: [], layout: [], focusPoll: null };
  let seq = null;
  const api = {
    // Snapshot for the new container (revealPlan), as KeyboardSafe measures it.
    plan: (top) => new Promise((res) => at(now + o.latency, () => {
      if (!focus.js) return res(null);
      const y = yBack(o.stateLag), pad = padLaid;
      const rect = (a, b) => ({ x: 0, y: win(a, y, pad), width: 400, height: b - a });
      const input = rect(g.field[0], g.field[1]);
      const group = groupFor(input, [rect(g.field[0], g.group)]);
      res(revealPlan({
        view: { x: 0, y: g.viewTop, width: 440, height: viewH }, content: { x: 0, y: g.viewTop - y, width: 440, height: contentH(pad) },
        input, group, keyboardTop: top, windowHeight: g.winH, screenHeight: g.winH, sheet: true, android: false,
      }));
    })),
    // The round 6 measure: a delta, the offset taken from the JS copy (onScroll).
    oldDelta: (top) => new Promise((res) => at(now + o.latency, () => {
      if (!focus.js) return res(null);
      const y = yBack(o.stateLag), pad = padLaid;
      api.seen = yBack(o.eventLag);
      const covered = coveredBy({ viewBottom: g.winH, windowHeight: g.winH, keyboardTop: top, sheet: true });
      res(revealDelta({ anchorBottom: win(g.group, y, pad) - g.viewTop, inputTop: win(g.field[0], y, pad) - g.viewTop, inputBottom: win(g.field[1], y, pad) - g.viewTop, visible: viewH - covered }));
    })),
    seen: 0,
    scrollTo: (y) => at(now + 1, () => nativeScroll(y, true)),
    setPad: (p) => at(now + o.layoutLag, () => {
      if (p === padLaid) return;
      const before = blockTop(padLaid);
      padLaid = p;
      const y = yAt(now); if (y > maxY()) setNow(maxY());
      at(now + 2, () => seq && js.content.forEach((f) => f()));
      if (blockTop(p) !== before) at(now + 3, () => js.layout.forEach((f) => f()));
    }),
  };

  return {
    g, o, api, at, focus, js,
    get now() { return now; },
    attach(s) { seq = s; },
    /** Native keyboard notification `name` with top (null: off screen); JS gets it `kLag` later. */
    keyboard(t, name, top, kLag = 4) {
      at(t, () => { if (name === "willChangeFrame") uikit(top); });
      at(t + kLag, () => js.kb.forEach((f) => f(name, top)));
    },
    /** The field becomes first responder at `t` (native); TextInput.State knows it at `tJs`. */
    focusAt(t, tJs) { at(t, () => { focus.native = true; }); at(tJs, () => { focus.js = true; }); },
    /** Something else moves the offset (a foreign scroll) to put the field's bottom on `top`. */
    foreign(t, top) { at(t, () => { const y = yAt(now), fe = win(g.field[1], y, padLaid); if (fe > top) setNow(Math.min(maxY(), y + fe - top)); }); },
    poll(fn) { for (let t = 0; t <= 4000; t += 300) at(t, fn); },
    async run(until = 5000) {
      while (q.length) {
        q.sort((a, b) => a.t - b.t || a.n - b.n);
        const e = q.shift();
        if (e.t > until) break;
        now = e.t;
        e.fn();
        for (let i = 0; i < 8; i++) await Promise.resolve();
      }
      now = until + 1000;
      const y = yAt(now);
      return {
        y, button: win(g.group, y, padLaid), fieldTop: win(g.field[0], y, padLaid), fieldBottom: win(g.field[1], y, padLaid),
        ok: win(g.group, y, padLaid) <= g.kb - margin + 0.5 && win(g.field[0], y, padLaid) >= g.viewTop + margin - 0.5,
      };
    },
    deps(extra = {}) {
      return {
        schedule: (fn, ms) => { const h = { dead: false }; at(now + ms, () => { if (!h.dead) fn(); }); return h; },
        cancel: (h) => { if (h) h.dead = true; },
        ...extra,
      };
    },
  };
}

/** The new container's glue (ui/KeyboardSafe.tsx), driven by the world. */
export function wireNew(w, RevealSeq) {
  const seq = new RevealSeq(w.deps({ measure: (top) => w.api.plan(top), scrollTo: w.api.scrollTo, setPad: w.api.setPad }));
  w.attach(seq);
  w.js.kb.push((name, top) => seq.event(name, top === null ? null : keyboardTop({ screenY: top, height: w.g.winH - top }, w.g.winH, true)));
  w.js.content.push(() => seq.changed(16));
  w.js.layout.push(() => seq.changed(60));
  let field = false;
  w.poll(() => { if (seq.top !== null && w.focus.js !== field) { field = w.focus.js; seq.changed(16); } });
  return seq;
}

/** The round 6 container's glue (KeyboardSafe.tsx at d40cb6d) with its sequencer (fixtures/keyboard-seq-r6.ts). */
export function wireOld(w, OldSeq) {
  let field = false;
  const seq = new OldSeq(w.deps({ measure: (top) => w.api.oldDelta(top), scrollBy: (d) => w.api.scrollTo(w.api.seen + d) }));
  w.attach(seq);
  const hide = () => { seq.hide(); field = false; };
  const show = (top) => {
    const ticket = seq.begin();
    if (top === null) return hide();
    // `inside` is asynchronous: the answer comes a moment later.
    const ours = w.focus.js;
    w.at(w.now + 1, () => {
      if (!seq.current(ticket)) return;
      if (!ours) return hide();
      field = true;
      seq.show(ticket, top);
    });
  };
  w.js.kb.push((name, top) => {
    if (name === "didShow" || name === "willShow") show(top);
    else if (name === "didHide") hide();
    else if (name === "didChangeFrame" && seq.top !== null) show(top);
  });
  w.js.content.push(() => seq.changed(16));
  w.js.layout.push(() => seq.changed(60));
  w.poll(() => { if (seq.top !== null && w.focus.js && !field) { field = true; seq.changed(16); } });
  return seq;
}

export { bottomPad };
