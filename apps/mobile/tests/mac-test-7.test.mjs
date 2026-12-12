// Run: node --test apps/mobile/tests/mac-test-7.test.mjs
// Mac mini test 2026-12-11, round 7 (docs/review/2026-12-mac-test-zincir-7/REPORT.md, KOK-NEDEN.md), G4: on iPhone Pro
// Max "Send code" stayed under the keyboard in 5 of 30 sign ins, exactly where UIKit's own move leaves it.
// The world in fixtures/kb-world.mjs models UIKit's handler, the clamped scrollTo, late or changing keyboard frames, a
// focus that JS learns late, lagging offsets and layout. The new container must end with the field and its button
// above the keyboard in EVERY order; the round 6 container (fixtures/keyboard-seq-r6.ts plus its glue) must fail the
// new cases.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RevealSeq, VERIFY_MAX } from "../src/lib/keyboard-seq.ts";
import { RevealSeq as OldSeq } from "./fixtures/keyboard-seq-r6.ts";
import { revealPlan } from "../src/lib/keyboard-inset.ts";
import { FEEDBACK_PM, PRO_MAX, SE, makeWorld, wireNew, wireOld } from "./fixtures/kb-world.mjs";

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

// One sign in: the field gets focus at 0 (JS learns it at `focusJs`), the keyboard notifications follow in one of the
// orders iOS and the two JS channels can deliver them, with one or two frames (the predictive bar) and maybe a frame
// change without a frame.
async function play({ wire, geo = PRO_MAX, auto, order, frames, nullFrame, focusJs, stateLag, layoutLag, eventLag = 16, foreign = null }) {
  const w = makeWorld({ geo, auto, stateLag, layoutLag, eventLag });
  wire(w);
  w.focusAt(0, focusJs);
  const t0 = 5, kb = geo.kb;
  const [first, ...more] = frames; // first frame at t0, the others later (a new will/did change frame pair each)
  const showEvents = order.will === "frameFirst" ? ["willChangeFrame", "willShow"] : ["willShow", "willChangeFrame"];
  showEvents.forEach((e, i) => w.keyboard(t0, e, first.top, 4 + i));
  const didEvents = order.did === "frameFirst" ? ["didChangeFrame", "didShow"] : ["didShow", "didChangeFrame"];
  didEvents.forEach((e, i) => w.keyboard(t0 + 250, e, first.top, 4 + i));
  for (const f of more) { w.keyboard(f.at, "willChangeFrame", f.top); w.keyboard(f.at + 250, "didChangeFrame", f.top); }
  if (nullFrame !== null) w.keyboard(nullFrame, "didChangeFrame", null);
  if (foreign !== null) w.foreign(foreign, kb);
  return w.run();
}

const ORDERS = [];
for (const will of ["frameFirst", "showFirst"]) for (const did of ["frameFirst", "showFirst"]) ORDERS.push({ will, did });
const FRAMESETS = (kb) => [
  [{ top: kb }],
  [{ top: kb + 44 }, { at: 45, top: kb }], // the predictive bar comes during the animation
  [{ top: kb + 44 }, { at: 600, top: kb }], // ... after our first checks
  [{ top: kb + 44 }, { at: 1500, top: kb }], // ... long after (first key typed)
];

async function sweep(wire, auto, geo = PRO_MAX, extra = {}) {
  const fails = [];
  let cases = 0;
  for (const order of ORDERS) for (const frames of FRAMESETS(geo.kb)) for (const nullFrame of [null, 120, 300])
    for (const focusJs of [-50, 6, 260, 700]) for (const stateLag of [0, 16, 50]) for (const layoutLag of [16, 60]) {
      // focusJs -50: TextInput.State knows the field before the keyboard events (focus at 0, keyboard at 5).
      const r = await play({ wire, geo, auto, order, frames, nullFrame, focusJs: Math.max(0, focusJs), stateLag, layoutLag, ...extra });
      cases++;
      if (!r.ok) fails.push({ order, frames: frames.map((f) => f.top).join(">"), nullFrame, focusJs, stateLag, layoutLag, button: Math.round(r.button), fieldTop: Math.round(r.fieldTop) });
    }
  return { cases, fails };
}

const newWire = (w) => wireNew(w, RevealSeq);
const oldWire = (w) => wireOld(w, OldSeq);

test("new container, Pro Max sign in: 0 failures over every order, frame set, null frame, focus moment and lag", async () => {
  const { cases, fails } = await sweep(newWire, false);
  assert.equal(cases, 4 * 4 * 3 * 4 * 3 * 2);
  assert.deepEqual(fails, [], `${fails.length} of ${cases} failed, first: ${JSON.stringify(fails[0])}`);
});

test("new container, iPhone SE sign in and Pro Max feedback: 0 failures", async () => {
  for (const geo of [SE, FEEDBACK_PM]) {
    const { cases, fails } = await sweep(newWire, false, geo);
    assert.deepEqual(fails, [], `${fails.length} of ${cases} failed, first: ${JSON.stringify(fails[0])}`);
  }
});

test("new container: a foreign scroll during the checks (the old UIKit move) is corrected", async () => {
  for (const foreign of [40, 200, 450, 700]) {
    const { fails } = await sweep(newWire, false, PRO_MAX, { foreign });
    assert.deepEqual(fails, [], `foreign at ${foreign}: ${fails.length} failed, first: ${JSON.stringify(fails[0])}`);
  }
});

test("the round 6 container fails the new cases, ending exactly where UIKit's move leaves the field (G4)", async () => {
  const { cases, fails } = await sweep(oldWire, true);
  assert.ok(fails.length > 0, "old code fails some orders");
  // The G4 path: TextInput.State learns the focused field only after keyboardDidShow (the onFocus event waits for the
  // Fabric event beat while the first keyboard of a fresh process loads; keyboard events do not wait). Each show then
  // finds "not ours" and switches the loop off; the focus poll only runs while the loop is on. UIKit's move stays.
  const late = fails.filter((f) => f.nullFrame === null && f.focusJs >= 260);
  assert.ok(late.length > 0, "late focus fails the old code");
  const g4 = PRO_MAX.kb + (PRO_MAX.group - PRO_MAX.field[1]); // the field's bottom on the keyboard top: Send code 57 lower
  for (const f of late) assert.equal(f.button, g4, `all or nothing, like the report (665 or 596): ${JSON.stringify(f)}`);
  // The plain case (focus known before the keyboard, no frame change without a frame) passed before too: the 25 of 30.
  assert.ok(!fails.some((f) => f.nullFrame === null && f.focusJs < 200), "plain case passed before too");
  // A frame change without a frame also switches the old loop off (not seen on the Mac, covered anyway).
  assert.ok(fails.some((f) => f.nullFrame !== null && f.focusJs < 200));
  console.log(`round 6 container: ${fails.length} of ${cases} cases fail; new container: 0`);
});

test("revealPlan is a fixed point: scrolling to its target and measuring again asks for nothing", () => {
  const view = { x: 0, y: 60, width: 440, height: 896 };
  for (const offset of [0, 37, 70, 140]) {
    const at = (y) => ({ view, content: { x: 0, y: 60 - y, width: 440, height: 1243 }, input: { x: 0, y: 60 + 548 - y, width: 400, height: 46 },
      group: { x: 0, y: 60 + 548 - y, width: 400, height: 103 }, keyboardTop: 609, windowHeight: 956, screenHeight: 956, sheet: true, android: false });
    const p = revealPlan(at(offset));
    assert.equal(p.pad, 347);
    const target = p.scroll ?? offset;
    assert.equal(revealPlan(at(target)).scroll, null, `from ${offset}`);
    assert.ok(60 + 548 + 103 - target <= 609 - 12 + 0.5);
    // The target does not depend on where the snapshot was taken (absolute, in content coordinates).
    if (p.scroll !== null) assert.equal(p.scroll, revealPlan(at(0)).scroll);
  }
});

test("the sequencer: pad first, then scroll, then two quiet checks; bounded", async () => {
  const log = [];
  const q = [];
  let pad = 0, y = 0;
  const seq = new RevealSeq({
    schedule: (fn, ms) => { const h = { fn, ms, dead: false }; q.push(h); return h; }, cancel: (h) => { if (h) h.dead = true; },
    measure: async () => ({ pad: 300, scroll: pad === 300 && y < 120 ? 120 : null }),
    scrollTo: (v) => { log.push(`scroll ${v}`); y = v; }, setPad: (p) => { log.push(`pad ${p}`); pad = p; },
  });
  seq.event("willShow", 600);
  for (let i = 0; i < 40 && q.length; i++) { q.sort((a, b) => a.ms - b.ms); const h = q.shift(); if (!h.dead) h.fn(); for (let k = 0; k < 5; k++) await Promise.resolve(); }
  assert.deepEqual(log, ["pad 300", "scroll 120"]);
  seq.event("didChangeFrame", null);
  assert.equal(seq.top, 600, "a frame change without a frame keeps the keyboard");
  seq.event("willHide", null);
  assert.equal(seq.top, null);
  assert.equal(log.at(-1), "scroll 120", "the padding stays while the keyboard slides down");
  seq.event("didHide", null);
  assert.equal(log.at(-1), "pad 0");
  assert.ok(VERIFY_MAX >= 5);
});

test("the container: UIKit's automatic inset is off whatever the caller passes, padding on both platforms, one event path", () => {
  const s = src("ui/KeyboardSafe.tsx");
  assert.match(s, /\{\.\.\.rest\}\s*\n\s*\/\/[^\n]*\n\s*automaticallyAdjustKeyboardInsets=\{false\}/);
  assert.doesNotMatch(s, /automaticallyAdjustKeyboardInsets=\{IOS\}/);
  assert.match(s, /revealPlan\(/);
  assert.match(s, /getInnerViewRef/);
  assert.match(s, /seq\.event\(name, keyboardTop\(/);
  for (const e of ["willShow", "didShow", "willChangeFrame", "didChangeFrame", "willHide", "didHide"]) assert.match(s, new RegExp(`'${e}'`));
  assert.match(s, /onLayout=\{\(e\) => \{ getSeq\(\)\.changed\(16\);/, "the view's own frame change checks again");
  assert.doesNotMatch(s, /seen\.current|offset\.current/, "no JS copy of the offset");
});
