// Run: node --test tests/lost-answers.test.mjs
// Review 2026-12-22: failed reads and lost answers never look like "nothing there", "failed" or "done" when it is not so.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deleteAccountFlow, lostDelete } from "../src/lib/delete-account.ts";
import { keepState, STATE_RETRY_MS } from "../src/lib/viewer-keep.ts";
import { errorKey } from "../src/lib/error-text.ts";

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
const no = (status) => async () => { throw Object.assign(new Error("x"), { status }); };
const why = (e) => ({ signedOut: e.status === 401, noAnswer: !e.status });
const ok = async () => ({ ok: true });

test("delete account: a lost answer is checked, a sign in that ended by itself is never called deleted", async () => {
  lostDelete.uid = null;
  assert.equal(await deleteAccountFlow("u1", ok, ok, why), "done");
  assert.equal(await deleteAccountFlow("u1", no(0), no(401), why), "done", "the server signed the person out");
  assert.equal(await deleteAccountFlow("u1", no(0), async () => null, why), "done");
  assert.equal(await deleteAccountFlow("u1", no(0), ok, why), "failed", "the account is still there");
  assert.equal(await deleteAccountFlow("u1", no(500), ok, why), "failed");
  assert.equal(await deleteAccountFlow("u1", no(401), no(401), why), "signed_out", "nothing was asked before");
  // No answer at all, then a second tap that hears 401: the first one went through. Another account is not concerned.
  assert.equal(await deleteAccountFlow("u1", no(0), no(0), why), "failed");
  assert.equal(await deleteAccountFlow("u2", no(401), no(401), why), "signed_out");
  assert.equal(await deleteAccountFlow("u1", no(0), no(0), why), "failed");
  assert.equal(await deleteAccountFlow("u1", no(401), no(401), why), "done");
  assert.equal(lostDelete.uid, null);
});

test("signed in state: a failed read keeps calls, follows and blocks of the same account only, and is tried again", () => {
  const had = { blocked: ["x"] }, empty = { blocked: [] }, got = { blocked: ["y"] };
  assert.equal(keepState(null, had, true, empty), had);
  assert.equal(keepState(null, had, false, empty), empty);
  assert.equal(keepState(got, had, true, empty), got);
  assert.equal(STATE_RETRY_MS.length, 3);
  assert.match(src("lib/viewer-state.ts"), /if \(my !== meta\.gen\) return true;/);
  const g = src("lib/gate.tsx");
  assert.match(g, /setTimeout\(read, STATE_RETRY_MS\[stateRound\+\+\]\)/); assert.match(g, /if \(missing\) read\(\);/);
});

test("block: after a sign in the request itself runs, not a step of the closed menu", () => {
  const m = src("ui/ReportMenu.tsx");
  assert.match(m, /const block = \(\) => close\(me\?\.profile \? doBlock : \(\) => asMember\(doBlock\)\);/);
  assert.doesNotMatch(m.slice(m.indexOf("const doBlock"), m.indexOf("const block")), /close\(/);
});

test("closing the sign in screen without a sign in forgets the tap that opened it", () => {
  const s = src("app/sign-in.tsx");
  assert.match(s, /useEffect\(\(\) => \(\) => \{ if \(!signedIn\.current\) dropWaitingTap\(\); \}, \[\]\);/);
  assert.ok(s.indexOf("signedIn.current = true") < s.indexOf("router.dismiss()"), "set before the screen closes");
  assert.match(src("app/(tabs)/me.tsx"), /label=\{t\('sign_in'\)\} onPress=\{goSignIn\}/);
});

test("upload: a changed button or language goes with a resend, an untouched one is left alone", () => {
  const u = src("app/upload.tsx");
  assert.match(u, /\.\.\.\(ctaTouched \? \{ ctaKind: ctaPick \} : \{\}\), \.\.\.\(langTouched \? \{ lang: vlang \} : \{\}\)/);
  assert.match(u, /JSON\.stringify\(\[title\.trim\(\), desc\.trim\(\), ai, video\.uri, ctaPick, vlang\]\)/);
});

test("chain tab: an account that is read late replaces the error and the old sign in view", () => {
  const c = src("app/(tabs)/chain.tsx");
  assert.match(c, /modeRef\.current === 'signin' \|\| modeRef\.current === 'error'\)\) load\(\)/);
  assert.match(c, /if \(waiting && modeRef\.current === 'signin'\) load\(\)/);
});

test("gifts and scout numbers: a failed read offers Try again, never 'no gift' or zeros", () => {
  const m = src("app/(tabs)/me.tsx"), p = src("ui/PerkSheet.tsx");
  assert.doesNotMatch(m, /catch\(\(\) => setGift\(null\)\)/); assert.match(m, /giftFailed && !gift \? <LoadFailed/); assert.match(m, /!data && failed \? <LoadFailed/);
  assert.doesNotMatch(p, /catch\(\(\) => \{ if \(alive\) setPerk\(null\)/); assert.match(p, /got\.uid === uid \? got\.code : null/);
  assert.equal(errorKey({ status: 410, code: "perk_gone" }), "gift_none");
});

test("chain popup: a signed in person whose account is not read yet is not a guest", () => {
  const i = src("ui/chain/ChainIntro.tsx");
  assert.match(i, /const guest = !loading && !me && !waiting;/); assert.match(i, /const mayOpen = !loading && !waiting && /);
});
