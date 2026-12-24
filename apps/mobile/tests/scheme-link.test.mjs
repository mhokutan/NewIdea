// Run: node --test apps/mobile/tests/scheme-link.test.mjs
// Android promovote:///?v=<slug> opened the feed at 1/7; custom scheme links with ?v= now open that promo first.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { rewriteSchemeLink } from "../src/lib/scheme-link.ts";

test("empty host scheme links with ?v= go to the feed with that promo", () => {
  assert.equal(rewriteSchemeLink("promovote:///?v=hauling-empire-ios-launch"), "/?v=hauling-empire-ios-launch");
  assert.equal(rewriteSchemeLink("promovote://?v=poleris_1"), "/?v=poleris_1");
  assert.equal(rewriteSchemeLink("promovote:/?v=abc"), "/?v=abc");
  assert.equal(rewriteSchemeLink("promovote:///?utm=x&v=abc#top"), "/?v=abc");
  assert.equal(rewriteSchemeLink("PROMOVOTE:///?v=abc"), "/?v=abc");
});

test("everything else is left as it came", () => {
  for (const p of [
    "https://promovote.com/?v=abc", "https://promovote.com/z/K7QX4M2PZA", "https://promovote.com/zincir",
    "promovote://chain", "promovote://chain?v=3", "promovote:///", "promovote://", "promovote:///?x=1",
    "/?v=abc", "/duel", "promovote:///?v=", "promovote:///?v=../evil", "promovote:///?v=%E0%A4%A", "promovote:///?v=a%20b",
  ]) assert.equal(rewriteSchemeLink(p), p, p);
});

test("the native intent file uses the rewrite and never throws", () => {
  const s = readFileSync(new URL("../src/app/+native-intent.tsx", import.meta.url), "utf8");
  assert.match(s, /export function redirectSystemPath/);
  assert.match(s, /try \{ return rewriteSchemeLink\(path\); \} catch \{ return path; \}/);
});
