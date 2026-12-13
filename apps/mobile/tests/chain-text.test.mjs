// Run: node --test apps/mobile/tests/chain-text.test.mjs
// Mac mini test 2026-12-08 (docs/review/2026-12-mac-test-zincir/REPORT.md): bugs 1, 2, 4, 10 and the small findings.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { backTarget, fillText, groupNum, isOwnInvite, nextCard, readSeen, shownCounts, signatureDelta, trDative, upper } from "../src/lib/chain-text.ts";

test("bug 4: 1000 follows the language", () => {
  assert.equal(groupNum(1000, "en"), "1,000");
  for (const l of ["tr", "de", "es", "pt"]) assert.equal(groupNum(1000, l), "1.000", l);
  assert.equal(groupNum(1000, "fr"), "1 000");
  assert.equal(groupNum(1000000, "tr"), "1.000.000");
  assert.equal(groupNum(999, "de"), "999");
  assert.equal(groupNum(0, "fr"), "0");
  assert.equal(groupNum(-1234, "en"), "-1,234");
});

test("bug 4: {k} in a text is the race finish in the language's style", () => {
  assert.equal(fillText("Which chain reaches {k} first?", {}, "en"), "Which chain reaches 1,000 first?");
  assert.equal(fillText("Hangi zincir önce {k}'e ulaşacak?", {}, "tr"), "Hangi zincir önce 1.000'e ulaşacak?");
  assert.equal(fillText("Premier à {k}", {}, "fr"), "Premier à 1 000");
  assert.equal(fillText("{n} of {m}", { n: 3, m: "5" }, "en"), "3 of 5");
  assert.equal(fillText("{missing}x", {}, "en"), "x");
});

test("bug 4: no z_ text hard codes 1,000 and the race texts use {k}", () => {
  const src = readFileSync(new URL("../src/lib/i18n.ts", import.meta.url), "utf8");
  const zLines = src.split("\n").filter((l) => /\bz_\w+:/.test(l));
  for (const l of zLines) assert.ok(!/1[,.  ]000\b/.test(l.replace(/1\.000\.000|1,000,000/g, "")), l.slice(0, 120));
  const blocks = src.split(/^const (?:en|es|tr|pt|de|fr)\b/m).slice(1);
  assert.equal(blocks.length, 6);
  for (const b of blocks) {
    for (const k of ["z_entry_p", "z_inv_p"]) assert.match(b, new RegExp(`${k}: "[^"]*\\{k\\}`), k);
    for (const k of ["z_inv_own_t", "z_inv_own_p", "z_inv_share"]) assert.match(b, new RegExp(`${k}: "`), k);
  }
});

test("bug 10: capitals follow the language (ZİNCİR, not ZINCIR)", () => {
  assert.equal(upper("Zincir yarışı", "tr"), "ZİNCİR YARIŞI");
  assert.equal(upper("henüz zincir yok", "tr"), "HENÜZ ZİNCİR YOK");
  assert.equal(upper("Chain race", "en"), "CHAIN RACE");
  assert.equal(upper("fünf plätze", "de"), "FÜNF PLÄTZE");
  assert.equal(upper("aún no hay cadena", "es"), "AÚN NO HAY CADENA");
});

test("Turkish dative for the marks", () => {
  assert.equal(`100${trDative(100)}`, "100'e");
  assert.equal(`1.000${trDative(1000)}`, "1.000'e");
  assert.equal(`1.000.000${trDative(1e6)}`, "1.000.000'a");
});

test("bug 2: the signature moment plays on the first count (0 to 1), never on a first visit", () => {
  assert.equal(readSeen(null), null);
  assert.equal(readSeen(""), null);
  assert.equal(readSeen("0"), 0);
  assert.equal(readSeen("abc"), null);
  assert.equal(signatureDelta(readSeen("0"), 1), 1, "0 to 1 plays");
  assert.equal(signatureDelta(readSeen(null), 1), 0, "first visit only remembers");
  assert.equal(signatureDelta(2, 3), 1);
  assert.equal(signatureDelta(3, 3), 0);
  assert.equal(signatureDelta(4, 3), 0, "fading never plays");
});

test("bug 1: the counter shows the old value, then the API value once, never one too many", () => {
  // API says 3 live, 2 through me; one new since the last visit.
  assert.deepEqual(shownCounts(3, 2, 1, false), { live: 2, mine: 1 }, "before the link hooks on");
  assert.deepEqual(shownCounts(3, 2, 1, true), { live: 3, mine: 2 }, "after: exactly the API value");
  assert.deepEqual(shownCounts(3, 2, 0, false), { live: 3, mine: 2 }, "no moment: API value");
  assert.deepEqual(shownCounts(0, 0, 2, false), { live: 0, mine: 0 }, "never below zero");
});

test("profile card keeps the last data offline and hides only when the race is off", () => {
  const card = nextCard(null, { ok: true, live: 3, name: "Review Rangers" });
  assert.deepEqual(card, { live: 3, name: "Review Rangers" });
  assert.deepEqual(nextCard(card, { ok: false }), { live: 3, name: "Review Rangers", offline: true }, "network error");
  assert.equal(nextCard(card, { ok: false, status: 404 }), null, "race off");
  assert.equal(nextCard(null, { ok: false }), null, "nothing known yet");
});

test("back arrow from a link goes home, invite owner sees share", () => {
  assert.equal(backTarget(false), "/");
  assert.equal(backTarget(true), "back");
  assert.equal(isOwnInvite("appreview", "AppReview"), true);
  assert.equal(isOwnInvite("zeynep", "appreview"), false);
  assert.equal(isOwnInvite(null, "appreview"), false);
});
