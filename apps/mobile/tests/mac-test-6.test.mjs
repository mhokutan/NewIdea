// Run: node --test apps/mobile/tests/mac-test-6.test.mjs
// Mac mini test 2026-12-11, round 6 (docs/review/2026-12-mac-test-zincir-6/REPORT.md):
// 1. small Android feedback: "Send" behind the keyboard (the group did not fit, the reveal pushed the field's top out
//    of view and Android's ScrollView scrolled it back);
// 2. small Android profile setup: the date of birth dialog opened by itself, Cancel and back did not close it;
// 3. Pro Max sign in: 1 in 9, "Send code" under the keyboard (UIKit's own scroll landed after our single reveal).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { groupFits, revealDelta } from "../src/lib/keyboard-inset.ts";
import { DEBOUNCE_MS, RevealSeq, SETTLE_MS, VERIFY_MAX } from "../src/lib/keyboard-seq.ts";
import { DATE_PICK_START, datePickNext, dialogStart } from "../src/lib/date-pick.ts";

const SRC = fileURLToPath(new URL("../src/", import.meta.url));
const src = (p) => readFileSync(join(SRC, p), "utf8");
function files(dir = SRC, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.tsx?$/.test(f)) out.push(p.slice(SRC.length).split("\\").join("/"));
  }
  return out;
}

/* ---- 1. the field's top never leaves the view; groups fit ---- */

// Small Android (360 x 640 dp, edge to edge): the feedback title bar ends at 86, the keyboard top is 341, so the scroll
// view has 255 free above the keyboard. Positions below are relative to the top of the scroll view.
const SMALL = { visible: 341 - 86 };

test("revealDelta never moves the focused field's top above the view (Android scrolls it back)", () => {
  // Round 6 layout: field 208 to 348 (140 high), then counter, the diagnostics box and Send down to 540.
  const d = revealDelta({ anchorBottom: 540, inputTop: 208, inputBottom: 348, visible: SMALL.visible });
  assert.ok(208 - d >= 12, "field top stays in view");
  // The old rule scrolled 288 (field top at -80), which the platform undid to field top 0: that was the bug.
  assert.equal(d, 196);
});

test("the new feedback layout fits on a 360 x 640 Android: field top in view and Send above the keyboard", () => {
  // Field 120 high, counter 8 + 18, gap 10, Send 44: 200 from the field's top to the group's bottom.
  const fieldTop = 208, groupFromField = 120 + 8 + 18 + 10 + 44;
  assert.ok(groupFits(groupFromField, SMALL.visible), "the group fits");
  const d = revealDelta({ anchorBottom: fieldTop + groupFromField, inputTop: fieldTop, inputBottom: fieldTop + 120, visible: SMALL.visible });
  assert.ok(fieldTop - d >= 12, "field top in view");
  assert.ok(fieldTop + groupFromField - d + 12 <= SMALL.visible, "Send above the keyboard");
  // The round 6 group (with the diagnostics box between) did not fit.
  assert.equal(groupFits(140 + 26 + 14 + 76 + 14 + 44, SMALL.visible), false);
});

test("revealDelta: a field taller than the free space may leave its top, its lower part stays", () => {
  const d = revealDelta({ anchorBottom: 900, inputTop: 40, inputBottom: 600, visible: 255, margin: 12, minVisible: 48 });
  assert.equal(600 - d, 12 + 48);
});

test("feedback screen: the group holds the field and Send only, the diagnostics box is outside", () => {
  const s = src("app/feedback.tsx");
  const open = s.indexOf("<KeyboardGroup"), close = s.indexOf("</KeyboardGroup>");
  const group = s.slice(open, close);
  assert.match(group, /<TextInput\b/);
  assert.match(group, /<Button label=\{busy \? tx\('fb_sending'\) : tx\('fb_send'\)\}/);
  assert.doesNotMatch(group, /styles\.diag\b/);
  assert.ok(s.indexOf("styles.diag}") > close, "diagnostics after the group");
  // A fixed height (the text scrolls inside): more lines never make the group taller than the free space.
  assert.match(s, /input: \{[^}]*\bheight: 120, textAlignVertical/);
  assert.doesNotMatch(s, /input: \{[^}]*minHeight/);
});

test("every KeyboardGroup holds a field and its button, with nothing boxed between the field and the button", () => {
  let groups = 0;
  for (const f of files()) {
    const s = src(f);
    for (const m of s.matchAll(/<KeyboardGroup\b[\s\S]*?<\/KeyboardGroup>/g)) {
      groups++;
      const g = m[0], field = g.lastIndexOf("<TextInput");
      assert.ok(field > 0, `${f}: a KeyboardGroup without a TextInput`);
      const after = g.slice(field);
      assert.match(after, /<(Button|ArrowButton)\b/, `${f}: the action button is not in the KeyboardGroup after the field`);
      // Between the field and the button only small text (counter, error) may sit: no boxes (Views) open there.
      const between = after.slice(0, after.search(/<(Button|ArrowButton)\b/));
      assert.doesNotMatch(between, /<View\b/, `${f}: a box between the field and its button makes the group too tall`);
    }
  }
  assert.ok(groups >= 3, "sign in, chain name and feedback use a KeyboardGroup");
});

/* ---- 3. the reveal sequence: every order of events ends with the button above the keyboard ---- */

// A small world: one scroll view (top 0, 956 high, Pro Max), a field and its button at fixed content positions, a
// keyboard whose final top is 609. Our scroll and the native one (UIKit bringing the focused field into view) are
// 250 ms animations; the last one started wins. measureInWindow answers after 8 ms with the positions at that time;
// the JS offset (onScroll) lags 16 ms behind the native one.
// Round 8 (Mac mini test 7): the sequencer takes keyboard events and a plan (padding and an absolute scroll target);
// this world has no padding, so the plan is the offset plus the delta. The round 6 class below still gets a delta.
function world({ field = [520, 570], anchor = 627, kb = 609, latency = 8, old = false, make = (deps) => new RevealSeq(deps) } = {}) {
  let now = 0;
  const q = [];
  let anim = { from: 0, to: 0, start: 0, dur: 0 };
  const yAt = (t) => (t >= anim.start + anim.dur ? anim.to : anim.from + ((anim.to - anim.from) * (t - anim.start)) / anim.dur);
  const scrollTo = (y) => { anim = { from: yAt(now), to: Math.max(0, y), start: now, dur: 250 }; };
  let seenY = 0;
  const at = (t, fn) => q.push({ t, fn, n: q.length });
  const seq = make({
    schedule: (fn, ms) => { const h = { fn, dead: false }; at(now + ms, () => { if (!h.dead) fn(); }); return h; },
    cancel: (h) => { if (h) h.dead = true; },
    measure: (top) => new Promise((res) => {
      at(now + latency, () => {
        const y = yAt(now - latency); // positions sampled when asked
        seenY = yAt(Math.max(0, now - 16)); // the JS offset, a frame behind
        const d = revealDelta({ anchorBottom: anchor - y, inputTop: field[0] - y, inputBottom: field[1] - y, visible: top });
        res(old ? d : { pad: 0, scroll: d >= 1 ? y + d : null });
      });
    }),
    scrollBy: (d) => scrollTo(seenY + d),
    scrollTo: (v) => scrollTo(v),
    setPad: () => {},
  });
  // UIKit: scroll just enough that the field's bottom meets the keyboard top (what the failing run showed: 608 / 609).
  const native = () => { const y = yAt(now); if (field[1] - y > kb) scrollTo(field[1] - kb + 1); };
  const run = async (until = 4000) => {
    while (q.length) {
      q.sort((a, b) => a.t - b.t || a.n - b.n);
      const e = q.shift();
      if (e.t > until) break;
      now = e.t;
      e.fn();
      for (let i = 0; i < 5; i++) await Promise.resolve();
    }
    return yAt(now + 1000);
  };
  return { seq, at, native, run, kb, field, anchor, get now() { return now; } };
}

function perms(a) { return a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])); }

test("every order of willShow, didShow, layout and content size, with UIKit's scroll at any point: the button ends above the keyboard", async () => {
  const EVENTS = ["willShow", "didShow", "layout", "contentSize"];
  let cases = 0;
  for (const order of perms(EVENTS)) {
    // The native scroll before all, between any two, after all, and late (during and after our checks).
    for (const nativeAt of [-1, 0, 1, 2, 3, 4, 200, 360, 700]) {
      for (const gap of [0, 10, 40, 120]) {
        const w = world();
        const fire = (name) => {
          if (name === "willShow" || name === "didShow") w.at(w.now + 3, () => w.seq.event(name, w.kb));
          else w.seq.changed(name === "layout" ? 60 : 16);
        };
        order.forEach((name, i) => {
          w.at(10 + i * gap, () => fire(name));
          if (nativeAt === i) w.at(10 + i * gap + 1, w.native);
        });
        if (nativeAt === -1) w.at(5, w.native);
        if (nativeAt === 4) w.at(10 + 4 * gap, w.native);
        if (nativeAt >= 200) w.at(10 + 3 * gap + nativeAt, w.native);
        const y = await w.run();
        cases++;
        const label = `${order.join(" > ")}, native at ${nativeAt}, gap ${gap}`;
        // Layout or content size before any show does nothing: but a show always comes in each order.
        assert.ok(w.anchor - y + 12 <= w.kb + 0.5, `${label}: button bottom ${w.anchor - y} under keyboard ${w.kb}`);
        assert.ok(w.field[0] - y >= 11.5, `${label}: field top ${w.field[0] - y} out of view`);
      }
    }
  }
  assert.equal(cases, 24 * 9 * 4);
});

test("a frame change while up (QuickType bar) moves the button again; stale measurements are dropped", async () => {
  const w = world();
  w.at(0, () => w.seq.event("willShow", 640));
  w.at(20, () => w.seq.event("willChangeFrame", w.kb)); // the final frame comes while the first run measures
  const y = await w.run();
  assert.ok(w.anchor - y + 12 <= w.kb + 0.5);
});

test("a hide that comes while a run is measuring wins: its answer is dropped", async () => {
  const w = world();
  w.at(0, () => w.seq.event("willShow", w.kb));
  w.at(DEBOUNCE_MS + 2, () => w.seq.event("willHide", null)); // the run measures from DEBOUNCE_MS for 8 ms
  const y = await w.run();
  assert.equal(w.seq.top, null);
  assert.equal(y, 0, "nothing scrolled");
});

// The round 6 code: one reveal 30 ms after the show (again on content size), nothing after. Same world, same events.
const OLD = (d) => new OldSeq(d);
class OldSeq {
  constructor(deps) { this.deps = deps; this.top = null; this.t = 0; this.h = null; }
  begin() { return ++this.t; }
  current(t) { return t === this.t; }
  show(t, top) { this.top = top; this.later(30); return true; }
  hide() { this.top = null; }
  changed(ms = 16) { if (this.top !== null) this.later(ms); }
  later(ms) { if (this.h) this.deps.cancel(this.h); this.h = this.deps.schedule(async () => { const d = await this.deps.measure(this.top); if (d > 0) this.deps.scrollBy(d); }, ms); }
}

test("the old single reveal fails when UIKit's scroll lands after it (the race of round 6), the new one does not", async () => {
  const play = async (make) => {
    const old = make === OLD;
    const w = world({ make, old });
    const show = (t, name) => {
      if (old) w.at(t, () => { const tk = w.seq.begin(); w.at(t + 3, () => w.seq.show(tk, w.kb)); });
      else w.at(t + 3, () => w.seq.event(name, w.kb));
    };
    show(0, "willShow");
    show(250, "didShow");
    w.at(400, w.native); // UIKit's scroll after both reveals
    const y = await w.run();
    return w.anchor - y + 12 <= w.kb + 0.5;
  };
  assert.equal(await play(OLD), false, "old code: button under the keyboard");
  assert.equal(await play((d) => new RevealSeq(d)), true, "new code: corrected by the settle check");
});

test("verify checks are bounded", async () => {
  let runs = 0;
  const q = [];
  const seq = new RevealSeq({
    schedule: (fn, ms) => { q.push(fn); return fn; }, cancel: () => {},
    measure: async () => { runs++; return { pad: 0, scroll: null }; }, scrollTo: () => {}, setPad: () => {},
  });
  seq.event("willShow", 500);
  for (let i = 0; i < 50 && q.length; i++) { await q.shift()(); await Promise.resolve(); }
  assert.ok(runs <= VERIFY_MAX + 1, `runs ${runs}`);
  assert.ok(DEBOUNCE_MS < SETTLE_MS);
});

test("a measurement that never answers does not block later runs", async () => {
  const q = [];
  let calls = 0, scrolled = 0;
  const seq = new RevealSeq({
    schedule: (fn, ms) => { const h = { fn, ms, dead: false }; q.push(h); return h; }, cancel: (h) => { if (h) h.dead = true; },
    measure: () => { calls++; return calls === 1 ? new Promise(() => {}) : Promise.resolve({ pad: 0, scroll: 40 }); },
    scrollTo: (y) => { scrolled += y; }, setPad: () => {},
  });
  const drain = async () => {
    for (let i = 0; i < 30 && q.length; i++) {
      q.sort((a, b) => a.ms - b.ms);
      const h = q.shift();
      if (!h.dead) h.fn();
      for (let k = 0; k < 5; k++) await Promise.resolve();
    }
  };
  seq.event("willShow", 500);
  await drain(); // the first measurement hangs and times out
  seq.changed(16); // the next event (layout, content size) still runs
  await drain();
  assert.ok(calls >= 2, "measured again after the stuck one timed out");
  assert.ok(scrolled > 0);
});

/* ---- 2. date of birth dialog ---- */

test("date dialog: opens only on a tap, never twice, closes on every answer, only 'set' changes the date", () => {
  let s = DATE_PICK_START;
  for (const e of [{ type: "render" }, { type: "focus" }, { type: "typing" }]) {
    const r = datePickNext(s, e);
    assert.equal(r.openNow, false, `${e.type} must not open the dialog`);
    s = r.state;
  }
  let r = datePickNext(s, { type: "tap" });
  assert.equal(r.openNow, true); s = r.state; assert.equal(s.open, true);
  r = datePickNext(s, { type: "tap" });
  assert.equal(r.openNow, false, "a second tap while open does not open another");
  for (const close of [{ type: "dismissed" }, { type: "neutralButtonPressed" }, { type: "error" }]) {
    const c = datePickNext(s, close);
    assert.equal(c.state.open, false, `${close.type} closes`);
    assert.equal(c.state.value, null, `${close.type} keeps the date unset`);
  }
  const d = new Date(1990, 4, 6);
  r = datePickNext(s, { type: "set", date: d });
  assert.equal(r.state.open, false); assert.equal(r.state.value, d);
  // Typing the name afterwards never opens it again.
  assert.equal(datePickNext(r.state, { type: "typing" }).openNow, false);
  assert.equal(datePickNext(r.state, { type: "render" }).state.open, false);
  // A cancel after a pick keeps the picked date.
  const again = datePickNext(r.state, { type: "tap" }).state;
  assert.equal(datePickNext(again, { type: "dismissed" }).state.value, d);
  // A broken date from the dialog is ignored.
  assert.equal(datePickNext(again, { type: "set", date: new Date(NaN) }).state.value, d);
  assert.equal(datePickNext(again, { type: "set", date: undefined }).state.value, d);
});

test("dialogStart: the picked date, else 18 years ago", () => {
  const max = new Date(2008, 11, 12);
  assert.equal(dialogStart(null, max), max);
  const d = new Date(1990, 1, 1);
  assert.equal(dialogStart(d, max), d);
  assert.equal(dialogStart(new Date(2010, 0, 1), max), max);
});

test("Onboarding: on Android the date dialog opens only from the button press, never by rendering <DateTimePicker>", () => {
  const s = src("ui/Onboarding.tsx");
  assert.match(s, /Platform\.OS === 'android' \? \(/);
  const android = s.slice(s.indexOf("Platform.OS === 'android' ? ("), s.indexOf("<View style={styles.dateBox}>"));
  assert.doesNotMatch(android, /<DateTimePicker\b/, "no declarative picker on Android");
  assert.match(android, /onPress=\{\(\) => \{\s*if \(!onPick\(\{ type: 'tap' \}\)\) return;\s*try \{\s*DateTimePickerAndroid\.open\(/);
  assert.match(android, /\} catch \{ onPick\(\{ type: 'error' \}\); \}/, "a throw from open() closes the state");
  assert.match(android, /onDismiss: \(\) => \{ onPick\(\{ type: 'dismissed' \}\); \}/);
  // Exactly one open call in the file, inside that press handler; no effect opens it.
  assert.equal((s.match(/DateTimePickerAndroid\.open\(/g) || []).length, 1);
  assert.doesNotMatch(s, /useFocusEffect[\s\S]{0,200}DateTimePickerAndroid/);
  // The deprecated onChange (a dismiss passes the old date to it) is not used.
  assert.doesNotMatch(s, /<DateTimePicker[^>]*\bonChange=/);
});
