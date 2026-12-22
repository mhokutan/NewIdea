// Run: node --test apps/mobile/tests/mac-test-5.test.mjs
// Mac mini test 2026-12-11, round 5 (docs/review/2026-12-mac-test-zincir-5/REPORT.md):
// 1. the keyboard covered the sign in "Send code", the chain name field and the feedback "Send" on small phones;
// 2. a tap on empty space in the branch tree did not go back to "you".
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { bottomPad, coveredBy, groupFor, keyboardTop, revealDelta } from "../src/lib/keyboard-inset.ts";
import { branchSelect, selectedNode } from "../src/lib/chain-text.ts";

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
const usesTextInput = (s) => /<TextInput\b/.test(s);

/* ---- 1. keyboard: one shared container for every text field ---- */
// Components with fields that are rendered inside a parent screen: the parent must use the shared container.
// me.tsx puts <Onboarding> in `body` and renders {body} inside the container.
const RENDERED_IN = { "ui/Onboarding.tsx": { parent: "app/(tabs)/me.tsx", tag: "{body}", via: /body = <Onboarding\b/ } };
// The invite code field (1.2.0) has two parents: every one of its uses must sit in the shared container.
const HOSTS = { "ui/chain/InviteCodeEntry.tsx": ["app/(tabs)/chain.tsx", "ui/chain/ChainIntro.tsx"] };
const SHARED = "ui/KeyboardSafe.tsx";

test("every screen with a text field is known (update this list when a new one appears)", () => {
  const found = files().filter((f) => usesTextInput(src(f))).sort();
  assert.deepEqual(found, [
    "app/(tabs)/chain.tsx", "app/(tabs)/explore.tsx", "app/edit-profile.tsx", "app/feedback.tsx", "app/perk.tsx",
    "app/sign-in.tsx", "app/upload.tsx", "ui/Onboarding.tsx", "ui/chain/InviteCodeEntry.tsx",
  ]);
});

test("every file with a TextInput sits in KeyboardSafeScroll (directly or through its parent screen)", () => {
  for (const f of files().filter((x) => x !== SHARED && !HOSTS[x] && usesTextInput(src(x)))) {
    const host = RENDERED_IN[f];
    const s = src(host ? host.parent : f);
    assert.match(s, /import \{[^}]*\bKeyboardSafeScroll\b[^}]*\} from '@\/ui\/KeyboardSafe'/, `${f}: import the shared container`);
    const open = s.indexOf("<KeyboardSafeScroll"), close = s.lastIndexOf("</KeyboardSafeScroll>");
    assert.ok(open >= 0 && close > open, `${f}: render KeyboardSafeScroll`);
    if (host) {
      if (host.via) assert.match(s, host.via, `${f}: ${host.parent} puts it in ${host.tag}`);
      const at = s.indexOf(host.tag);
      assert.ok(at > open && at < close, `${f}: ${host.parent} renders it inside KeyboardSafeScroll`);
    } else {
      // Every field of the file is inside the container (the chain screen has other content outside it), or sits in a
      // component of the same file that is rendered inside it (sign in: EmailCode).
      for (const m of s.matchAll(/<TextInput\b/g)) {
        if (m.index > open && m.index < close) continue;
        const fn = [...s.slice(0, m.index).matchAll(/^function (\w+)\(/gm)].pop();
        const use = fn ? s.indexOf(`<${fn[1]}`) : -1;
        assert.ok(fn && use > open && use < close, `${f}: TextInput at ${m.index} is outside KeyboardSafeScroll`);
      }
    }
  }
});

test("the invite code field sits in KeyboardSafeScroll in every parent", () => {
  // In the popup the card (which holds the field) is what the container wraps.
  const tags = { "app/(tabs)/chain.tsx": "<InviteCodeEntry", "ui/chain/ChainIntro.tsx": "<ChainIntroCard onGo" };
  for (const p of HOSTS["ui/chain/InviteCodeEntry.tsx"]) {
    const s = src(p);
    const blocks = [...s.matchAll(/<KeyboardSafeScroll\b[\s\S]*?<\/KeyboardSafeScroll>/g)].map((m) => m[0]);
    const count = (x) => x.split(tags[p]).length - 1;
    assert.ok(count(s) > 0, p);
    assert.equal(blocks.reduce((n, b) => n + count(b), 0), count(s), p);
  }
});

test("nobody uses KeyboardAvoidingView any more: it measured from its own frame and fell short in sheets", () => {
  for (const f of files()) assert.doesNotMatch(src(f).replace(/\/\/.*$/gm, ""), /\bKeyboardAvoidingView\b/, f);
});

test("the three reported forms keep the field and its button together", () => {
  for (const [f, button] of [["app/sign-in.tsx", "send_code"], ["app/(tabs)/chain.tsx", "z_start_btn"], ["app/feedback.tsx", "fb_send"]]) {
    const s = src(f), open = s.indexOf("<KeyboardGroup"), close = s.indexOf("</KeyboardGroup>");
    assert.ok(open >= 0 && close > open, `${f}: KeyboardGroup`);
    const inner = s.slice(open, close);
    assert.match(inner, /<TextInput\b/, `${f}: field in the group`);
    assert.ok(inner.includes(button), `${f}: ${button} in the group`);
  }
});

test("Return sends on the one line forms (sign in email and code, chain name)", () => {
  const sign = src("app/sign-in.tsx");
  assert.match(sign, /onSubmitEditing=\{send\}/);
  assert.match(sign, /onSubmitEditing=\{\(\) => \{ if \(code\.trim\(\)\.length === 6\) verify\(\); \}\}/, "a partial code never goes out");
  assert.match(sign, /const send = once\(/, "one send at a time");
  assert.match(sign, /const verify = once\(/);
  assert.match(src("app/(tabs)/chain.tsx"), /if \(starting\.current\) return;/);
  assert.match(src("app/(tabs)/chain.tsx"), /onSubmitEditing=\{\(\) => \{ if \(name\.trim\(\)\) start\(\); \}\}/);
});

test("the shared container: taps outside a field close the keyboard, bottom padding on both platforms", () => {
  const s = src(SHARED);
  assert.match(s, /keyboardShouldPersistTaps="handled"/);
  // Round 8 (Mac mini test 7, KOK-NEDEN.md): one owner. UIKit's automatic inset is off, the container pads and scrolls.
  assert.match(s, /automaticallyAdjustKeyboardInsets=\{false\}/);
  assert.match(s, /'didShow'/);
  assert.match(s, /'didHide'/);
  assert.match(s, /new RevealSeq\(\{[\s\S]*?\n    setPad,\n/, "the sequencer sets the padding from the current frame (revealPlan)");
  // The reveal runs again once the new padding is laid out, and when a multi line field grows.
  assert.match(s, /onContentSizeChange=\{\(w, h\) => \{ getSeq\(\)\.changed\(16\);/);
  // The caller's props come first so the keyboard settings cannot be lost by accident, then the tracking ones win.
  const rest = s.indexOf("{...rest}");
  for (const k of ["automaticallyAdjustKeyboardInsets={false}", "onLayout={", "onContentSizeChange={", "contentContainerStyle={padded}"]) assert.ok(rest < s.indexOf(k), k);
  // No offset tracking: no scroll events on Explore and Profile just for the keyboard.
  assert.doesNotMatch(s, /scrollEventThrottle=/);
});

test("every screen shown as an iOS page sheet tells the container (the sheet offset must not count)", () => {
  const layout = src("app/_layout.tsx");
  const modals = [...layout.matchAll(/name="([^"]+)" options=\{\{ presentation: 'modal' \}\}/g)].map((m) => m[1]);
  assert.ok(modals.length >= 5, "modal routes found");
  for (const r of modals) {
    const s = src(`app/${r}.tsx`);
    if (!usesTextInput(s)) continue;
    assert.match(s, /<KeyboardSafeScroll sheet\b/, `${r}: sheet`);
  }
  for (const f of ["app/(tabs)/chain.tsx", "app/(tabs)/me.tsx", "app/(tabs)/explore.tsx"]) assert.doesNotMatch(src(f), /<KeyboardSafeScroll sheet\b/, f);
});

test("Android: adjustResize in app.json (edge to edge still needs the padding above)", () => {
  const app = JSON.parse(readFileSync(new URL("../app.json", import.meta.url), "utf8"));
  assert.equal(app.expo.android.softwareKeyboardLayoutMode, "resize");
});

test("keyboardTop on iOS: screenY as given, a keyboard at or below the bottom is none", () => {
  assert.equal(keyboardTop({ screenY: 376, height: 291 }, 667, true), 376);
  assert.equal(keyboardTop({ screenY: 667, height: 291 }, 667, true), null, "dismissal frame");
  assert.equal(keyboardTop({ screenY: 1024, height: 300 }, 1024, true), null, "hardware keyboard");
  assert.equal(keyboardTop({ screenY: 376, height: 0 }, 667, true), null);
  assert.equal(keyboardTop(null, 667, true), null);
});

test("keyboardTop on Android: the higher of screenY and screen minus height", () => {
  assert.equal(keyboardTop({ screenY: 0, height: 300 }, 640, false), 340, "missing screenY");
  assert.equal(keyboardTop({ screenY: 380, height: 300 }, 720, false), 380, "height without the nav bar: screenY is higher");
  assert.equal(keyboardTop({ screenY: 500, height: 300 }, 720, false), 420, "wrong screenY: height wins");
  assert.equal(keyboardTop({ height: 0 }, 640, false), null);
  assert.equal(keyboardTop({ screenY: 300, height: 200 }, 0, false), null);
  assert.equal(keyboardTop({ screenY: NaN, height: 250 }, 640, false), 390);
  assert.equal(keyboardTop({ screenY: 640, height: 0 }, 640, false), null, "keyboard down");
});

test("bottomPad: keyboard cover from the bottom of the screen, 0 when the keyboard is down", () => {
  assert.equal(bottomPad(340, 640), 300);
  assert.equal(bottomPad(null, 640), 0);
  assert.equal(bottomPad(700, 640), 0);
});

test("coveredBy: a page sheet counts from the screen bottom, whatever its measured offset", () => {
  // iPhone SE sign in sheet: measured from the sheet top the scroll view ends at 627, the screen at 667.
  assert.equal(coveredBy({ viewBottom: 627, windowHeight: 667, keyboardTop: 376, sheet: true }), 291);
  assert.equal(coveredBy({ viewBottom: 627, windowHeight: 667, keyboardTop: 376, sheet: false }), 251);
  // A tab screen ends above the tab bar: only the part over the scroll view counts.
  assert.equal(coveredBy({ viewBottom: 600, windowHeight: 667, keyboardTop: 376, sheet: false }), 224);
  assert.equal(coveredBy({ viewBottom: 300, windowHeight: 667, keyboardTop: 376, sheet: false }), 0, "keyboard below the view");
  assert.equal(coveredBy({ viewBottom: 627, windowHeight: 667, keyboardTop: null, sheet: true }), 0);
});

test("revealDelta: the iPhone SE sign in case scrolls the button above the keyboard", () => {
  // SE sign in sheet: scroll view 627 high, keyboard covers 291, so 336 free. Field 300 to 348, Send code 360 to 408
  // (the report: only the top edge of the button showed).
  const d = revealDelta({ anchorBottom: 408, inputTop: 300, inputBottom: 348, visible: 627 - 291, margin: 12 });
  assert.equal(d, 84);
  assert.ok(408 - d + 12 <= 336, "button bottom plus margin above the keyboard");
  assert.ok(300 - d >= 12, "field still in view");
});

test("revealDelta: nothing to do when the button is already above the keyboard", () => {
  assert.equal(revealDelta({ anchorBottom: 300, inputTop: 200, inputBottom: 248, visible: 400 }), 0);
});

test("revealDelta: the field's top stays in view (round 6), only a field taller than the free space leaves its top", () => {
  // Round 5 let a tall group push the field's top out (66 here); on Android the ScrollView scrolled it back, so round 6
  // keeps the top in view and the groups are made to fit (tests/mac-test-6).
  const d = revealDelta({ anchorBottom: 370, inputTop: 40, inputBottom: 180, visible: 316, margin: 12, minVisible: 48 });
  assert.equal(d, 28);
  assert.equal(40 - d, 12);
  // A field taller than the free area: stop when only minVisible of the field is left at the top.
  const e = revealDelta({ anchorBottom: 700, inputTop: 40, inputBottom: 400, visible: 316, margin: 12, minVisible: 48 });
  assert.equal(400 - e, 12 + 48);
});

test("revealDelta: a one line field never goes above the top, bad input gives 0", () => {
  assert.equal(revealDelta({ anchorBottom: 500, inputTop: 20, inputBottom: 68, visible: 200, margin: 12 }), 8);
  assert.equal(revealDelta({ anchorBottom: NaN, inputTop: 0, inputBottom: 1, visible: 1 }), 0);
  assert.equal(revealDelta({ anchorBottom: 500, inputTop: 4, inputBottom: 52, visible: 200 }), 0, "field already at the top");
});

test("groupFor: picks the group that holds the field, the tightest when they nest, none for a field outside", () => {
  const input = { x: 16, y: 300, width: 340, height: 48 };
  const outer = { x: 0, y: 100, width: 375, height: 500 }, inner = { x: 16, y: 290, width: 343, height: 130 };
  assert.deepEqual(groupFor(input, [outer, inner]), inner);
  assert.equal(groupFor(input, [{ x: 0, y: 400, width: 375, height: 100 }]), null);
  assert.equal(groupFor(input, [{ x: 400, y: 290, width: 375, height: 130 }]), null, "another pager page");
  assert.equal(groupFor(input, [{ x: 0, y: 0, width: 0, height: 0 }]), null);
});

/* ---- 2. branch tree: empty space goes back to me ---- */
test("branchSelect: a member selects them, me or empty space go back to me", () => {
  const root = { id: "me", parent: null };
  const gul = { id: "gul", parent: root };
  assert.equal(branchSelect(gul), "gul");
  assert.equal(branchSelect(root), null);
  assert.equal(branchSelect(null), null);
  assert.equal(branchSelect(undefined), null);
});

test("selectedNode: the selection follows the current tree and falls back to me when the person is gone", () => {
  const nodes = [{ id: "me" }, { id: "gul" }, { id: "hale" }];
  assert.deepEqual(selectedNode(nodes, "hale"), { id: "hale" });
  assert.equal(selectedNode(nodes, null), null);
  assert.equal(selectedNode(nodes, "gone"), null);
});

test("the branch view resets on a tap on empty space, people still select", () => {
  const v = src("ui/chain/ChainViews.tsx"), a = src("ui/chain/ChainArt.tsx");
  assert.match(v, /const reset = \(\) => setSelId\(branchSelect\(null\)\)/);
  assert.match(v, /<Pressable style=\{st\.fill\} onLayout=\{onLayout\} onPress=\{reset\}/);
  assert.match(v, /onPick=\{\(n\) => setSelId\(branchSelect\(n\)\)\} onBackground=\{reset\}/);
  // The back plate is drawn first so people (drawn later) stay on top and keep their own taps.
  const plate = a.indexOf('fill="transparent" onPress={onBackground}'), people = a.indexOf("onPress={() => onPick(n)}");
  assert.ok(plate > 0 && people > plate);
});
