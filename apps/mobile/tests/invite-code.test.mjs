// Run: node --test apps/mobile/tests/invite-code.test.mjs
// The invite code typed or pasted by hand (lib/invite-code).
import { test } from "node:test";
import assert from "node:assert/strict";

const { cleanInviteCode } = await import("../src/lib/invite-code.ts");

test("a typed code: trimmed, capitals, spaces and dashes removed", () => {
  for (const raw of ["ABCD2345", "abcd2345", "  abcd2345\n", "abcd 2345", "ABCD-2345", "ab-cd 23-45", "abcd2345."]) {
    assert.equal(cleanInviteCode(raw), "ABCD2345", raw);
  }
  assert.equal(cleanInviteCode("abcdefgh23456789"), "ABCDEFGH23456789", "16 is the longest");
  assert.equal(cleanInviteCode("OIOIOIOI"), "OIOIOIOI", "the letters O and I are letters");
  assert.equal(cleanInviteCode("\u0130bcd2345"), "IBCD2345", "Turkish keyboard capital i");
});

test("a pasted link: the part after /z/, without query, hash and trailing punctuation", () => {
  for (const raw of [
    "https://promovote.com/z/abcd2345", "promovote://z/ABCD2345", "promovote.com/z/abcd2345/",
    "https://promovote.com/z/abcd2345?lang=tr", "https://promovote.com/z/abcd2345#x", "https://promovote.com/z/abcd2345).",
    "(https://promovote.com/z/abcd2345)", "“https://promovote.com/z/abcd2345”", "'https://promovote.com/z/abcd2345'!",
    "Join my chain: https://promovote.com/z/abcd2345 today",
  ]) assert.equal(cleanInviteCode(raw), "ABCD2345", raw);
});

test("not a code", () => {
  for (const raw of [
    "", "   ", "abc2345", "a".repeat(17), "abcd0345", "abcd1345", "abcd_2345", "abcd2345é",
    "https://promovote.com/z/", "https://promovote.com/duel", "https://promovote.com/z/abc",
  ]) assert.equal(cleanInviteCode(raw), null, raw);
});

test('the invite screen uses one clean code everywhere (small letters or a trailing dot are the same invite)', async () => {
  const { readFileSync } = await import('node:fs');
  const z = readFileSync(new URL('../src/app/z/[code].tsx', import.meta.url), 'utf8');
  assert.match(z, /const C = cleanInviteCode\(String\(code \|\| ''\)\) \?\? String\(code \|\| ''\)\.toUpperCase\(\);/);
  assert.match(z, /api\.invite\(C\)/);
  assert.ok(!/api\.invite\(String\(code/.test(z));
  assert.equal(cleanInviteCode('abcd2345.'), 'ABCD2345');
});
