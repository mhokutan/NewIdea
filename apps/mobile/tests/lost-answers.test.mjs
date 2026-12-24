// Run: node --test tests/lost-answers.test.mjs
// Review 2026-12-22: failed reads and lost answers never look like "nothing there", "failed" or "done" when it is not so.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deleteAccountFlow, LOST_MS, lostDelete } from "../src/lib/delete-account.ts";
import { keepState, keepWithTaps, STATE_RETRY_MS } from "../src/lib/viewer-keep.ts";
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
  assert.equal(await deleteAccountFlow("u1", no(0), no(0), why, 1e6), "failed");
  assert.equal(await deleteAccountFlow("u1", no(401), no(401), why, 1e6 + LOST_MS), "signed_out", "much later a 401 proves nothing");
});

test("signed in state: a failed read keeps calls, follows and blocks of the same account only, and is tried again", () => {
  const had = { blocked: ["x"] }, empty = { blocked: [] }, got = { blocked: ["y"] };
  assert.equal(keepState(null, had, true, empty), had);
  assert.equal(keepState(null, had, false, empty), empty);
  assert.equal(keepState(got, had, true, empty), got);
  assert.equal(STATE_RETRY_MS.length, 3);
  assert.match(src("lib/viewer-state.ts"), /if \(my !== meta\.gen\) return 'old';/);
  const g = src("lib/gate.tsx");
  assert.match(g, /setTimeout\(read, STATE_RETRY_MS\[stateRound\+\+\]\)/); assert.match(g, /if \(missing \|\| stateIsOld\(readAt, Date\.now\(\)\)\) read\(\);/);
});

test("block: after a sign in the request itself runs, not a step of the closed menu", () => {
  const m = src("ui/ReportMenu.tsx");
  assert.match(m, /const block = \(\) => close\(me\?\.profile \? doBlock : \(\) => asMember\(doBlock\)\);/);
  assert.doesNotMatch(m.slice(m.indexOf("const doBlock"), m.indexOf("const block")), /close\(/);
});

test("closing the sign in screen without a sign in forgets the tap that opened it", () => {
  const s = src("app/sign-in.tsx");
  assert.match(s, /open\.current = false; if \(!signedIn\.current\) dropWaitingTap\(\); \}; \}, \[\]\);/);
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

test("a failed block or report is said on the creator page, a failed wallet read is not 'no gifts'", () => {
  assert.match(src("app/creator/[handle].tsx"), /onError=\{\(\) => Alert\.alert\(t\('error'\)\)\}/);
  const m = src("app/(tabs)/me.tsx");
  assert.doesNotMatch(m, /setWallet\(\[\]\)/); assert.match(m, /walletFailed && !wallet\?\.length \? <LoadFailed onRetry=\{retryWallet\}/);
});

test("a tap made while the state read is on its way survives the answer", async () => {
  // The real module, with react and the API replaced.
  const code = src("lib/viewer-state.ts").replace(/^import .*$/gm, "").replace("export async function loadViewerState", "async function loadViewerState");
  const { stripTypeScriptTypes } = await import("node:module");
  const js = stripTypeScriptTypes(code).replace(/^export /gm, "");
  let answer;
  const api = { state: () => new Promise((ok, no) => { answer = { ok, no }; }) };
  const v = new Function("api", "keepWithTaps", "useState", "useEffect", js + "; return { loadViewerState, clearViewerState, setBlocked, setCall, sendSave, sendFollow, now: () => state, real: viewerStateReadFor };")(api, keepWithTaps);
  const never = () => new Promise(() => {});
  const empty = () => ({ calls: {}, saves: [], following: ["mk"], blocked: [] });
  let p = v.loadViewerState("u1"); v.setBlocked("mk"); answer.ok(empty()); await p;
  assert.deepEqual([v.now().blocked, v.now().following], [["mk"], []]);
  p = v.loadViewerState("u1"); answer.no(new Error("x")); assert.equal(await p, false); assert.deepEqual(v.now().blocked, ["mk"], "a failed read keeps it");
  p = v.loadViewerState("u1"); v.sendFollow("a", true, never); v.clearViewerState(); answer.ok(empty()); await p;
  assert.deepEqual(v.now().following, [], "signed out meanwhile: nothing of the old account comes back");
  p = v.loadViewerState("u2"); answer.no(new Error("x")); await p; assert.deepEqual(v.now().blocked, [], "another account starts empty");
  v.clearViewerState(); p = v.loadViewerState("u3"); v.setBlocked("mk"); answer.no(new Error("x")); await p;
  assert.deepEqual(v.now().blocked, ["mk"], "first read of an account failed: the block made meanwhile stays");
  // Real counts only after an answer for this very account (the result greeting waits for it).
  assert.equal(v.real("u3"), false, "the first read failed");
  p = v.loadViewerState("u3"); answer.ok(empty()); await p; assert.equal(v.real("u3"), true); assert.equal(v.real("u4"), false);
  p = v.loadViewerState("u3"); answer.no(new Error("x")); await p; assert.equal(v.real("u3"), true, "a later failed read keeps the real ones");
  p = v.loadViewerState("u4"); answer.no(new Error("x")); await p; assert.equal(v.real("u4"), false); assert.equal(v.real("u3"), false);
  v.clearViewerState(); assert.equal(v.real("u4"), false); assert.equal(v.real(null), false);
  p = v.loadViewerState("u3"); answer.ok(empty()); await p; v.clearViewerState();
  p = v.loadViewerState("u3"); answer.no(new Error("x")); await p; assert.equal(v.real("u3"), false, "signed out and in again: the old answer is gone");

  // Saves: shown at once, taken back to what the server knows, never to a remembered old value.
  const gate = () => { let ok, no; const wait = new Promise((a, b) => { ok = a; no = b; }); return { ok, no, wait: () => wait }; };
  const state = (saves) => ({ ...empty(), saves });
  v.clearViewerState();
  p = v.loadViewerState("u5"); let a = gate(), t = v.sendSave("p", true, a.wait).catch(() => "failed");
  assert.deepEqual(v.now().saves, ["p"], "shown at once");
  answer.ok(state(["p"])); await p; a.no(new Error("x")); assert.equal(await t, "failed");
  assert.deepEqual(v.now().saves, ["p"], "it was saved on the account already: a failed tap does not remove it");
  a = gate(); const b = gate(); let t1 = v.sendSave("q", true, a.wait).catch(() => 0), t2 = v.sendSave("q", false, b.wait).catch(() => 0);
  a.no(new Error("x")); await t1; b.no(new Error("x")); await t2;
  assert.deepEqual(v.now().saves, ["p"], "save, then unsave, both failed: not saved");
  a = gate(); t = v.sendSave("r", true, a.wait); p = v.loadViewerState("u5"); answer.ok(state(["p"])); await p;
  assert.deepEqual(v.now().saves, ["r", "p"], "a read that does not know the running save yet does not hide it");
  a.ok({}); await t; assert.deepEqual(v.now().saves, ["r", "p"]);
  const c = gate(), d = gate(); t1 = v.sendSave("s", true, c.wait); t2 = v.sendSave("s", false, d.wait);
  d.ok({}); await t2; c.ok({}); await t1; assert.deepEqual(v.now().saves, ["r", "p"], "answers in the other order: the last tap counts");
  p = v.loadViewerState("u5"); const first = answer; const p2 = v.loadViewerState("u5"); answer.no(new Error("x")); assert.equal(await p2, false); first.ok(state([])); assert.equal(await p, "old", "an overtaken read says nothing");
  // Blocked while the follow is still on its way: blocked and not followed, whatever the follow answers.
  const e = gate(); t = v.sendFollow("mk2", true, e.wait); v.setBlocked("mk2"); assert.deepEqual(v.now().following.includes("mk2"), false);
  e.ok({}); await t; assert.equal(v.now().following.includes("mk2"), false); assert.ok(v.now().blocked.includes("mk2"));
  // A guest's call made while the old account's read still ran never covers the next account's own call.
  v.loadViewerState("u6"); v.clearViewerState(); v.setCall("pp", { choice: "guest" });
  p = v.loadViewerState("u7"); answer.ok({ ...empty(), calls: { pp: { choice: "real" } } }); await p;
  assert.equal(v.now().calls.pp.choice, "real");
});
