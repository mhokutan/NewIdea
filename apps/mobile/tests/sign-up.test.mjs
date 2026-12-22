// Run: node --test tests/sign-up.test.mjs
// One screen sign up (design ui-2026-12, e-kayit): what is sent, what is missing, the username suggestion, the ticket
// from the guest's own call, the under 18 end, and the interests question after the drop.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as S from "../src/lib/sign-up.ts";
import { newestKept } from "../src/lib/guest-sync.ts";
import { askedNow, shouldAskInterests } from "../src/lib/interests-ask.ts";
import { parsePromoOne, BadResponse } from "../src/lib/api-parse.ts";

const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
const form = { handle: "deniz", name: " Deniz ", birth: { day: 5, month: 6, year: 1990 }, terms: true, lang: "tr" };

test("a scout sends the basics only: bio, links and interests are not in the body at all", () => {
  const b = S.scoutBody(form);
  assert.deepEqual(b, { accountType: "scout", handle: "deniz", displayName: "Deniz", birthDay: 5, birthMonth: 6, birthYear: 1990, acceptTerms: true, language: "tr" });
  for (const k of ["bio", "links", "interests"]) assert.equal(k in b, false, k);
});

test("missing parts come in screen order, each with its own words", () => {
  const all = S.missingParts({ name: " ", handle: "", handleState: "idle", birth: null, terms: false });
  assert.deepEqual(all, [
    { part: "name", key: "err_name" }, { part: "handle", key: "handle_format" },
    { part: "birth", key: "onb_need_birth" }, { part: "terms", key: "onb_need_terms" },
  ]);
  const ok = { name: "Deniz", handle: "deniz", handleState: "ok", birth: form.birth, terms: true };
  assert.deepEqual(S.missingParts(ok), []);
  assert.deepEqual(S.missingParts({ ...ok, handleState: "bad" }), [{ part: "handle", key: "handle_taken" }]);
  // A date that does not exist is "not valid", an empty one is "missing".
  assert.deepEqual(S.missingParts({ ...ok, birth: { day: 31, month: 2, year: 1990 } }), [{ part: "birth", key: "err_birth" }]);
  assert.deepEqual(S.missingParts({ ...ok, birth: { day: 0, month: 0, year: 0 } }), [{ part: "birth", key: "onb_need_birth" }]);
});

test("a username check that failed or still runs never blocks; the server checks again", () => {
  const ok = { name: "Deniz", handle: "deniz", birth: form.birth, terms: true };
  for (const handleState of ["ok", "error", "stopped", "checking"]) assert.deepEqual(S.missingParts({ ...ok, handleState }), [], handleState);
  // While it runs, a username that breaks the rules is still said here.
  for (const handle of ["1abc", "a__b", "abc_"]) assert.deepEqual(S.missingParts({ ...ok, handle, handleState: "checking" }), [{ part: "handle", key: "handle_format" }], handle);
});

test("the username rules are the server's rules", () => {
  const api = readFileSync(new URL("../../../services/api/src/index.js", import.meta.url), "utf8");
  assert.ok(api.includes(`const HANDLE_RE = ${S.HANDLE_RE};`));
  assert.match(api, /handle\.includes\("__"\) \|\| handle\.endsWith\("_"\)/);
});

test("birthOk: real dates only, no age decision on the phone", () => {
  assert.equal(S.birthOk({ day: 29, month: 2, year: 2000 }), true);
  assert.equal(S.birthOk({ day: 29, month: 2, year: 2001 }), false);
  assert.equal(S.birthOk({ day: 1, month: 1, year: 2015 }), true, "the server decides the age");
  assert.equal(S.birthOk({ day: 1, month: 1, year: 1900 }), false);
  assert.equal(S.birthOk({ day: NaN, month: 1, year: 1990 }), false);
  assert.equal(S.birthOk(null), false);
});

test("server answers land on the part they are about", () => {
  assert.equal(S.partForCode("bad_name"), "name");
  assert.equal(S.partForCode("reserved_name"), "name");
  assert.equal(S.partForCode("bad_handle"), "handle");
  assert.equal(S.partForCode("bad_birth_date"), "birth");
  assert.equal(S.partForCode("rate_limited"), null);
  assert.equal(S.isUnder18({ status: 403, code: "under_18" }), true);
  assert.equal(S.isUnder18({ status: 403, code: "auth_required" }), false);
  assert.equal(S.isUnder18(null), false);
});

test("the suggestion is a valid username that was checked as free", async () => {
  const asked = [];
  const got = await S.suggestHandle("deniz", async (h) => { asked.push(h); return asked.length > 1; }, () => 0.5);
  assert.equal(got, asked[1]);
  assert.equal(asked.length, 2);
  for (const h of asked) { assert.match(h, S.HANDLE_RE); assert.match(h, /^deniz_\d+$/); }
});

test("no suggestion when the check fails or nothing is free", async () => {
  assert.equal(await S.suggestHandle("deniz", async () => { throw new Error("offline"); }), null);
  let n = 0;
  assert.equal(await S.suggestHandle("deniz", async () => { n++; return false; }), null);
  assert.ok(n <= 4, "a few tries only");
  assert.equal(await S.suggestHandle("1", async () => true), null, "nothing to build on");
});

test("the suggestion stays within 24 characters and never doubles the underscore", async () => {
  for (const h of ["a".repeat(24), "deniz_7", "deniz_", "a_b"]) {
    const s = await S.suggestHandle(h, async () => true);
    assert.ok(S.handleFormatOk(s), s); assert.ok(s.length <= 24); assert.notEqual(s, h);
  }
  assert.match(await S.suggestHandle("deniz_7", async () => true), /^deniz_\d+$/);
});

const H = 3600e3, NOW = 1e12;
test("the ticket is the newest kept call of the last 24 hours, else none", () => {
  const list = [{ promoId: "a", at: NOW - 3 * H }, { promoId: "b", at: NOW - H }, { promoId: "c", at: NOW - 25 * H }];
  assert.equal(newestKept(list, null, "u1", NOW, 24 * H)?.promoId, "b");
  assert.equal(newestKept([list[2]], null, "u1", NOW, 24 * H), null);
  assert.equal(newestKept([], null, "u1", NOW, 24 * H), null);
  // Calls that already belong to another account are never shown to this one.
  assert.equal(newestKept(list, "u2", "u1", NOW, 24 * H), null);
  assert.equal(newestKept(list, "u1", "u1", NOW, 24 * H)?.promoId, "b");
});

test("one promo answer: the promo, or BadResponse", () => {
  const promo = { id: "p1", slug: "s", lang: "en", title: "T", video: {}, creator: { handle: "h", name: "N" } };
  assert.equal(parsePromoOne({ promo }).promo.title, "T");
  for (const b of [null, {}, { promo: null }, "x", []]) assert.throws(() => parsePromoOne(b), BadResponse);
});

test("interests are asked once per account, only a scout without interests", () => {
  const me = { user: { id: "u1" }, profile: { type: "scout", interests: [] } };
  assert.equal(shouldAskInterests(me, null), true);
  assert.equal(shouldAskInterests(me, "u2"), true);
  assert.equal(shouldAskInterests(me, "u2,u1"), false);
  assert.equal(shouldAskInterests({ ...me, profile: { type: "scout", interests: ["games"] } }, null), false);
  assert.equal(shouldAskInterests({ ...me, profile: { type: "scout" } }, null), false, "unknown interests: do not ask");
  assert.equal(shouldAskInterests({ ...me, profile: { type: "creator", interests: [] } }, null), false);
  assert.equal(shouldAskInterests(null, null), false);
  assert.equal(askedNow(null, "u1"), "u1");
  assert.equal(askedNow("u2", "u1"), "u2,u1");
  assert.equal(askedNow("u1", "u1"), "u1");
  assert.equal(askedNow(Array.from({ length: 30 }, (_, i) => "x" + i).join(), "u1").split(",").length, 20);
});

test("the screen: scout first, the button is never off, the creator steps and the funnel stay", () => {
  const o = src("ui/Onboarding.tsx");
  assert.match(o, /useState<Kind>\('scout'\)/);
  assert.match(o, /useState<Step>\('basics'\)/);
  const save = o.slice(o.indexOf("onPress={saveTicket}"), o.indexOf("onPress={saveTicket}") + 400);
  assert.ok(save.length > 50); assert.doesNotMatch(save, /disabled/);
  assert.match(o, /creator: \['basics', 'about', 'links'\]/);
  for (const e of ["onb_view", "onb_submit", "onb_fail", "onboarding_done"]) assert.ok(o.includes(`api.event('${e}')`), e);
  assert.match(o, /isUnder18\([^\n]*\) \{[^}]*onUnder18\(\)/);
  const me = src("app/(tabs)/me.tsx");
  assert.match(me, /onUnder18=\{/);
  const home = src("app/(tabs)/index.tsx");
  assert.match(home, /useInterestsAsk\(/);
});

test("iPhone wheel: a turned date counts at once, and opening it scrolls to it", () => {
  const o = src("ui/Onboarding.tsx"), wheel = o.slice(o.indexOf("open={!!wheel}"), o.indexOf("open={!!wheel}") + 900);
  assert.match(wheel, /onValueChange=\{\(_, v\) => \{ setWheel\(v\); onPick\(\{ type: 'set', date: v \}\); \}\}/);
  assert.match(o, /const openWheel = [\s\S]{0,300}reveal\(birthBox\.current/);
});

test("the under 18 end screen is forgotten once another account signs in", () => {
  assert.match(src("app/(tabs)/me.tsx"), /if \(young !== null && me && me\.user\.id !== young\) setYoung\(null\);/);
});
