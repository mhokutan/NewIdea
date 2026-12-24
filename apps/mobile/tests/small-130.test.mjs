// Run: node --test apps/mobile/tests/small-130.test.mjs
// Small fixes of 1.3.0: the reminder after a force stop, undo of a failed save, the video message, a day's date.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { stateIsOld, STATE_OLD_MS } from "../src/lib/viewer-keep.ts";
import { clockColor } from "../src/lib/clock-color.ts";
import { localDay } from "../src/lib/date-pick.ts";
const src = (p) => readFileSync(new URL("../src/" + p, import.meta.url), "utf8");

test("reminder: set again at each start, only when it was on and allowed, never asks", () => {
  const s = src("lib/reminder.ts");
  const keep = s.slice(s.indexOf("export const keepReminder"), s.indexOf("/** Asks permission"));
  assert.match(keep, /if \(!all\.some\([^\n]*\) return;\s*if \([^\n]*getPermissionsAsync\(\)\)\.status !== 'granted'\) return;\s*await schedule\(\);/);
  assert.doesNotMatch(keep, /requestPermissions/);
  assert.doesNotMatch(s.slice(s.indexOf('async function schedule'), s.indexOf('scheduleNotificationAsync({')), /await Notifications\.cancel/, "stopped half way, the reminder must still be there");
  assert.match(src("app/_layout.tsx"), /keepReminder\(\); \}, \[\]\);/);
});

test("save and follow go through one way out that takes a failed tap back (tests/lost-answers)", () => {
  const p = src("ui/PromoReel.tsx"), c = src("app/creator/[handle].tsx");
  assert.match(p, /await sendSave\(promo\.id, on, \(\) => api\.save\(promo\.id, on\)\)/);
  assert.equal((p.match(/await sendFollow\(/g) || []).length, 2);
  assert.match(c, /sendFollow\(handle, on, \(\) => api\.follow\(/);
});

test("upload: what is wrong with the video is said right under its button", () => {
  assert.match(src("app/upload.tsx"), /onPress=\{pick\}[^\n]*\n\s*\{videoErr \? /);
});

test("the calls are read again after an hour away, not on each return", () => {
  assert.equal(stateIsOld(0, STATE_OLD_MS - 1), false);
  assert.equal(stateIsOld(0, STATE_OLD_MS), true);
});

test("sign up sends the day where the person is", () => {
  assert.equal(localDay(new Date(2027, 0, 5, 0, 10)), "2027-01-05");
  assert.equal(localDay(new Date(2026, 11, 31, 23, 50)), "2026-12-31");
  assert.match(src("ui/Onboarding.tsx"), /today: localDay\(new Date\(\)\)/);
});

test("a promo mounted only while the phone folds loads no video", () => {
  const p = src("ui/PromoReel.tsx");
  assert.match(p, /useState\(folding && far\);\s*if \(poster && !far\) setPoster\(false\);\s*const player = useVideoPlayer\(source && !poster \?/);
  for (const f of ["app/(tabs)/index.tsx", "app/play/[handle].tsx"]) assert.match(src(f), /far=\{Math\.abs\(index - active\) > 1\} folding=\{!!keep\}/, f);
});

test("with the app open a notification is quiet", () => {
  assert.doesNotMatch(src("app/_layout.tsx").match(/setNotificationHandler\([^\n]*/)[0], /true/);
});

test("opened details leave room for the row of icons over them", () => {
  const p = src("ui/PromoReel.tsx");
  assert.match(p, /infoMax = Math\.max\(80, art\.h - 16 - \(railRow \? 52 : 0\)\)/);
  assert.match(p, /maxHeight=\{infoMax\}/);
});

test("navy screens: a white clock through the mounted StatusBar, not a call that the root overrides", () => {
  for (const f of ["app/(tabs)/index.tsx", "app/(tabs)/chain.tsx", "app/duel.tsx", "app/play/[handle].tsx"]) { assert.match(src(f), /<ScreenBar clock="light" \/>/, f); assert.doesNotMatch(src(f), /setStatusBarStyle/, f); }
  assert.match(src("app/z/[code].tsx"), /<ScreenBar clock="dark" \/>/, "the invite page is white in both themes");
});

test("iOS asks each screen for the clock color: the list, the screen options and ScreenBar agree", () => {
  const l = src("app/_layout.tsx");
  for (const scheme of ["light", "dark"]) {
    for (const n of ["index", "chain", "duel", "play/[handle]"]) assert.equal(clockColor(n, scheme), "light", n);
    assert.equal(clockColor("z/[code]", scheme), "dark");
  }
  for (const n of ["", "explore", "me", "activity"]) { assert.equal(clockColor(n, "light"), "dark"); assert.equal(clockColor(n, "dark"), "light"); }
  assert.match(l, /name="\(tabs\)" options=\{clock\(tab\)\}/);
  for (const n of ["duel", "play/[handle]", "z/[code]"]) assert.ok(l.includes(`name="${n}" options={clock('${n}')}`), n);
  assert.match(l, /Platform\.OS === 'ios' \? \{ statusBarStyle: clockColor\(screen, scheme\) \}/);
});

test("Explore and Profile leave the room for the status bar once", () => {
  const l = src("app/(tabs)/_layout.tsx");
  for (const n of ["explore", "me"]) assert.ok(l.includes(`name="${n}" disableAutomaticContentInsets={OWN_INSETS}`), n);
  assert.match(l, /OWN_INSETS = Platform\.OS === 'ios'/);
});

test("reminder: on, off and the check at start run one after the other", async () => {
  // The real module over a slow fake of expo-notifications.
  const { stripTypeScriptTypes } = await import("node:module");
  const js = stripTypeScriptTypes(src("lib/reminder.ts").replace(/^import .*$/gm, "")).replace(/^export /gm, "");
  let listed = false; const slow = () => new Promise((r) => setTimeout(r, 5));
  const N = { getAllScheduledNotificationsAsync: async () => { const was = listed; await slow(); return was ? [{ identifier: "daily-drop" }] : []; }, getPermissionsAsync: async () => { await slow(); return { status: "granted" }; },
    setNotificationChannelAsync: slow, scheduleNotificationAsync: async () => { await slow(); listed = true; }, cancelScheduledNotificationAsync: async () => { await slow(); listed = false; }, AndroidImportance: {}, SchedulableTriggerInputTypes: {} };
  const r = new Function("Notifications", "Platform", "t", js + "; return { keepReminder, turnOnReminder, turnOffReminder };")(N, { OS: "android" }, (k) => k);
  await Promise.all([r.turnOnReminder(), r.turnOffReminder()]); assert.equal(listed, false, "on, then off");
  await r.turnOnReminder(); await Promise.all([r.keepReminder(), r.turnOffReminder()]); assert.equal(listed, false, "off while the check runs");
  await r.turnOnReminder(); await Promise.all([r.keepReminder(), r.turnOffReminder(), r.turnOnReminder()]); assert.equal(listed, true, "off and on again");
  // Android never answers the permission question: turning it off still works.
  N.getPermissionsAsync = () => new Promise(() => {}); r.turnOnReminder();
  await r.turnOffReminder(); assert.equal(listed, false, "off is not held up by an open question");
});

test("reminder: the answer says what happened, and every answer but `later` is told to the person", async () => {
  const { stripTypeScriptTypes } = await import("node:module");
  const js = stripTypeScriptTypes(src("lib/reminder.ts").replace(/^import .*$/gm, "")).replace(/^export /gm, "");
  const make = (N) => new Function("Notifications", "Platform", "t", js + "; return { turnOnReminder, turnOffReminder };")({ getPermissionsAsync: async () => ({ status: "granted" }), scheduleNotificationAsync: async () => {}, cancelScheduledNotificationAsync: async () => {}, SchedulableTriggerInputTypes: {}, ...N }, { OS: "ios" }, (k) => k);
  assert.equal(await make({}).turnOnReminder(), "on");
  const no = async () => ({ status: "denied" }), blocked = make({ getPermissionsAsync: no, requestPermissionsAsync: no });
  assert.equal(await blocked.turnOnReminder(), "denied");
  assert.equal(await make({ scheduleNotificationAsync: async () => { throw new Error("x"); } }).turnOnReminder(), "failed");
  const [first] = await Promise.all([blocked.turnOnReminder(), blocked.turnOffReminder()]); assert.equal(first, "later", "a later tap: no message about this one");
  const m = stripTypeScriptTypes(src("lib/notif-off.ts").replace(/^import .*$/gm, "")).replace(/^export /gm, "");
  const said = []; let opened = 0; const o = new Function("Alert", "Linking", "t", m + "; return { sayReminder };")({ alert: (...a) => said.push(a) }, { openSettings: async () => { opened++; } }, (k) => k);
  o.sayReminder("denied"); assert.equal(said[0][1], "remind_denied"); const go = said[0][2].find((b) => b.text === "phone_settings"); go.onPress(); assert.equal(opened, 1, "the button opens the phone settings");
  o.sayReminder("failed"); o.sayReminder("on"); assert.deepEqual(said.slice(1).map((a) => a[1]), ["error", "remind_on"]);
  o.sayReminder("later"); assert.equal(said.length, 3);
  assert.match(src("app/(tabs)/me.tsx"), /else turnOnReminder\(\)\.then\(sayReminder\)/);
  assert.match(src("app/(tabs)/index.tsx"), /remind === 'denied' \? <>[\s\S]{0,160}onPress=\{openPhoneSettings\}/);
  assert.equal((src("lib/i18n.ts").match(/phone_settings: "/g) || []).length, 6);
});

test("no React Native LayoutAnimation anywhere: with Reanimated 4.7 it crashes the app when a screen closes", () => {
  const files = readdirSync(new URL("../src/", import.meta.url), { recursive: true }).filter((f) => /\.tsx?$/.test(f));
  assert.ok(files.length > 50);
  for (const f of files) assert.doesNotMatch(src(f), /\bLayoutAnimation\.|import \{[^}]*\bLayoutAnimation\b|KeyboardAvoidingView\b[^)]*from 'react-native'/, f);
});

test("a fixed top on iOS only in screens that open as a sheet; every other one leaves room for the clock", () => {
  const l = src("app/_layout.tsx"), sheets = [...l.matchAll(/name="([^"]+)" options=\{\{ presentation: 'modal' \}\}/g)].map((m) => m[1]);
  assert.ok(sheets.includes("sign-in") && !sheets.includes("activity"));
  const files = readdirSync(new URL("../src/app/", import.meta.url), { recursive: true }).filter((f) => f.endsWith(".tsx") && !/native-intent|_layout|dev-notify|zincir\.tsx/.test(f));
  assert.ok(files.length >= 13);
  for (const f of files) {
    if (sheets.includes(f.replace(/\.tsx$/, ""))) continue;
    const s = src("app/" + f);
    assert.doesNotMatch(s, /'ios' \? \d+ : insets\.top/, f);
    assert.match(s, /insets\.top/, f);
  }
});

test("a photo that cannot be read says so, and only one is picked at a time", () => {
  const p = src("app/edit-profile.tsx"), f = p.slice(p.indexOf("const pick = async"), p.indexOf("// Cancelled while saving"));
  assert.ok(f.indexOf("try {") < f.indexOf("launchImageLibraryAsync"));
  assert.match(f, /if \(picking\.current\) return;/);
  assert.match(f, /finally \{ picking\.current = false; setBusy\(''\); \}/);
});

test("iOS never puts its Live Text button over a promo, and an empty code is not sent", () => {
  for (const f of ["ui/PromoReel.tsx", "ui/DuelView.tsx", "app/upload.tsx"]) for (const v of src(f).match(/<VideoView[^>]*>/g)) assert.match(v, /allowsVideoFrameAnalysis=\{false\}/, f);
  assert.match(src("app/sign-in.tsx"), /disabled=\{sending \|\| \(step === 'code' && code\.trim\(\)\.length !== 6\)\}/);
});

test("icons are silent for screen readers, the words around them are read", () => {
  const s = src("ui/Icon.tsx");
  assert.equal((s.match(/<SymbolView /g) || []).length, (s.match(/<SymbolView \{\.\.\.QUIET\} /g) || []).length);
  assert.match(s, /accessibilityElementsHidden: true/);
});
