// Run: node --test apps/mobile/tests/sign-up-reasons.test.mjs
// Independent review 2026-12-22: nobody gets stuck in the first run without a visible reason.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { handleFrom, handleLetsNext, handleStatus, handleTooShort } from "../src/lib/handle-check.ts";
import { decideMe } from "../src/lib/me-cache.ts";
const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

test("a name that gives a too short username shows the rule while Next is off", () => {
  for (const n of ["Al", "Jo", "Ольга", "李雷", "Γιώργος"]) {
    const h = handleFrom(n);
    assert.equal(handleLetsNext(handleStatus(h, null)), false, n);
    assert.equal(handleTooShort(h, n), true, n);
  }
  assert.equal(handleTooShort("", ""), false, "nothing typed yet: the quiet hint");
  assert.equal(handleTooShort("deniz", "Deniz"), false);
  assert.match(src("ui/Onboarding.tsx"), /handleState === 'format' \|\| tooShort \? t\('handle_format'\)/);
});

test("iPhone: a date that was not picked does not look picked, and the picker follows the theme", () => {
  const o = src("ui/Onboarding.tsx");
  assert.match(o, /\{dob \? null : <Text[^>]*>\{t\('birth_pick'\)\}<\/Text>\}/);
  assert.match(o, /themeVariant=\{theme\.scheme\} style=\{dob \? undefined : \{ opacity: 0\.45 \}\}/);
});

test("signed in but the account could not be read: a retry card, never the guest card", () => {
  assert.equal(decideMe({ ok: false }, null, true).retry, true);
  const me = src("app/(tabs)/me.tsx");
  assert.ok(me.indexOf("!me && waiting") > 0 && me.indexOf("!me && waiting") < me.indexOf("else if (!me) body"));
  assert.match(src("lib/use-me.ts"), /waiting: !!out\.retry/);
});

test("plain sign in buttons go on to the profile; an account without a profile is not asked to sign in again", () => {
  const i = src("app/(tabs)/index.tsx"), g = src("lib/gate.tsx");
  assert.doesNotMatch(i, /push\('\/sign-in'\)/);
  assert.match(i, /me \? <Button onDark label=\{t\('finish_profile'\)\}/);
  assert.match(g, /export function goSignIn\(\) \{\s+queue\.action = \(\) => \{\}; queue\.needsScout = false/);
});

test("kept calls are tried again, and a waiting tap ends with the account it belonged to", () => {
  const g = src("lib/gate.tsx");
  assert.match(g, /SYNC_RETRY_MS\[round\+\+\]/); assert.match(g, /s === 'active' && guestCallCount\(\)\) sync\(\)/);
  assert.match(g, /lastUid\.current && lastUid\.current !== uid\) \{ queue\.action = null/);
  assert.match(src("lib/guest-calls.ts"), /for \(const g of kept\) setCall\(g\.promoId, asCall\(g\)\)/);
});
