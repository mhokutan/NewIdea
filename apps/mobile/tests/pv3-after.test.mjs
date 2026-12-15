// Run: node --test apps/mobile/tests/pv3-after.test.mjs
// PV-3 app side (owner decision 2026-12-14, threshold 5 stays, no 24 h scored result): the ticket shows "You are scout
// #N on this promo", and from the next day, while the split is hidden, "N scouts called after you". `after` comes from
// the API; an older answer without it means unknown and shows nothing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { call as readCall, parseState, parseVote } from "../src/lib/api-parse.ts";
import { AFTER_WAIT_MS, CALL_DAYS_MS, ticketLines } from "../src/lib/call-card.ts";

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
const made = Date.parse("2026-12-14T15:00:00Z");
const resolvesAt = new Date(made + CALL_DAYS_MS).toISOString();
const base = { choice: "will_blow_up", rank: 3, resolvesAt, outcome: "pending" };

test("parser: after is kept when it is a whole number from 0, else unknown", () => {
  assert.equal(readCall({ ...base, after: 4 }).after, 4);
  assert.equal(readCall({ ...base, after: 0 }).after, 0);
  for (const bad of [undefined, null, "4", -1, 1.5, NaN]) assert.equal(readCall({ ...base, after: bad }).after, undefined, String(bad));
  assert.equal("after" in readCall(base), false, "an old answer has no after field at all");
  assert.equal(parseVote({ call: { ...base, after: 2 } }).call.after, 2, "POST /v1/calls");
  const st = parseState({ calls: { p1: { ...base, after: 6, split: { total: 7, blowUpPct: 60 } }, p2: base }, saves: [], following: [], blocked: [] });
  assert.equal(st.calls.p1.after, 6, "GET /v1/me/state after a restart");
  assert.deepEqual(st.calls.p1.split, { total: 7, blowUpPct: 60 });
  assert.equal(st.calls.p2.split, undefined, "no split below 5: absent");
});

test("scout #N is the main line while the result is open", () => {
  assert.equal(ticketLines(base, made).scout, 3);
  assert.equal(ticketLines({ ...base, rank: null }, made).scout, null);
  assert.equal(ticketLines({ ...base, rank: 0 }, made).scout, null);
  assert.equal(ticketLines({ ...base, outcome: "correct" }, made).scout, null, "the result replaces it");
});

test("N scouts after you: only from 24 h after the call, only while the split is hidden, only above 0", () => {
  const c = { ...base, after: 4 };
  assert.equal(ticketLines(c, made + AFTER_WAIT_MS - 1).after, null, "same day");
  assert.equal(ticketLines(c, made + AFTER_WAIT_MS).after, 4, "next day");
  assert.equal(ticketLines({ ...c, after: 0 }, made + 2 * AFTER_WAIT_MS).after, null);
  assert.equal(ticketLines({ ...base }, made + 2 * AFTER_WAIT_MS).after, null, "unknown after: nothing");
  assert.equal(ticketLines({ ...c, split: { total: 4, blowUpPct: 50 } }, made + 2 * AFTER_WAIT_MS).after, 4, "split still hidden");
  assert.equal(ticketLines({ ...c, split: { total: 5, blowUpPct: 50 } }, made + 2 * AFTER_WAIT_MS).after, null, "the split takes over at 5");
  assert.equal(ticketLines({ ...c, outcome: "incorrect" }, made + 2 * AFTER_WAIT_MS).after, null);
  assert.equal(ticketLines({ ...c, resolvesAt: "" }, made + 2 * AFTER_WAIT_MS).after, null, "no time: no line");
});

test("the reel never shows a direction below 5 and uses plural rules", () => {
  const reel = src("ui/PromoReel.tsx");
  assert.match(reel, /call\.split && call\.split\.total >= 5 \?/);
  assert.match(reel, /tn\('call_after', extra\.after\)/);
  assert.match(reel, /fillText\(t\('call_scout_n'\), \{ n: extra\.scout \}/);
  assert.doesNotMatch(reel, /scout_n'\)\}\$\{call\.rank\}/, "the old Scout # fragment is gone");
});

const I18N = src("lib/i18n.ts");
const blocks = I18N.split(/^const (?:en|es|tr|pt|de|fr)\b/m).slice(1);
const val = (b, k) => (b.match(new RegExp(`\\b${k}: "([^"]+)"`)) || [])[1];
test("PV-3 texts in all 6 languages with {n}", () => {
  for (const k of ["call_scout_n", "call_after"]) for (const b of blocks) assert.match(val(b, k) || "", /\{n\}/, k);
  for (const i of [0, 1, 3, 4, 5]) assert.match(val(blocks[i], "call_after_one") || "", /\{n\}/, `call_after_one ${i}`);
});
