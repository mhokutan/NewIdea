// Run: node --test apps/mobile/tests/onboarding-top.test.mjs
// Mac test 1.2.0 (Android sign up proof, 2026-12-22): every step starts at its top; the profile reads its numbers
// again once the calls made before sign in were saved.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

test("the form tells its step, the page gives it to the scroll view, the scroll view goes to its top", () => {
  assert.match(src("ui/Onboarding.tsx"), /useEffect\(\(\) => \{ onStep\?\.\(step\); \}, \[step, onStep\]\)/);
  const me = src("app/(tabs)/me.tsx");
  assert.match(me, /<Onboarding onStep=\{setOnbStep\}/);
  assert.match(me, /<KeyboardSafeScroll topKey=\{me\?\.needsOnboarding \? onbStep/);
  assert.match(src("ui/KeyboardSafe.tsx"), /if \(lastTop\.current === topKey\) return;[\s\S]{0,120}scrollTo\(\{ y: 0, animated: false \}\)/);
});

test("guest calls saved: listeners run only after a save, and the profile listens", () => {
  assert.match(src("lib/guest-calls.ts"), /if \(saved\) \{ api\.event\('guest_sync'\); for \(const fn of listeners\) fn\(\); \}/);
  assert.match(src("app/(tabs)/me.tsx"), /useEffect\(\(\) => onGuestSync\(/);
});
