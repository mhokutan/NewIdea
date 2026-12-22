// Run: node --test apps/mobile/tests/small-130.test.mjs
// Small fixes of 1.3.0: the reminder after a force stop, undo of a failed save, the video message, a day's date.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stateIsOld, STATE_OLD_MS } from "../src/lib/viewer-keep.ts";
import { localDay } from "../src/lib/date-pick.ts";
const src = (p) => readFileSync(new URL("../src/" + p, import.meta.url), "utf8");

test("reminder: set again at each start, only when it was on and allowed, never asks", () => {
  const s = src("lib/reminder.ts");
  const keep = s.slice(s.indexOf("export async function keepReminder"), s.indexOf("/** Asks permission"));
  assert.match(keep, /if \(!all\.some\([^\n]*\) return;\s*if \([^\n]*getPermissionsAsync\(\)\)\.status !== 'granted'\) return;\s*await schedule\(\);/);
  assert.doesNotMatch(keep, /requestPermissions/);
  assert.match(src("app/_layout.tsx"), /keepReminder\(\); \}, \[\]\);/);
});

test("a failed save or follow goes back to what was there, not to 'off'", () => {
  const p = src("ui/PromoReel.tsx"), c = src("app/creator/[handle].tsx");
  assert.match(p, /catch \{ setSaved\(promo\.id, was\); setSaveDelta\(\(d\) => d - step\)/);
  assert.equal((p.match(/catch \{ setFollowing\(c\.handle, was\)/g) || []).length, 2);
  assert.doesNotMatch(p + c, /set(Saved|Following)\([^)]*, !on\)/);
  assert.match(c, /was = followsNow\(handle\)/);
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

test("Explore and Profile leave the room for the status bar once", () => {
  const l = src("app/(tabs)/_layout.tsx");
  for (const n of ["explore", "me"]) assert.ok(l.includes(`name="${n}" disableAutomaticContentInsets={OWN_INSETS}`), n);
  assert.match(l, /OWN_INSETS = Platform\.OS === 'ios'/);
});
