// Run: node --test apps/mobile/tests/chain-pager.test.mjs (Node 22.18+ strips the TypeScript types itself)
// Mac mini test 4 (2026-12-11): a tap on SEATS opened BRANCH on iOS. The page math has to land on the tapped page.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pageIndex, restingPage, startPage } from "../src/lib/chain-pager.ts";

test("exact page offsets map to their page on the phone widths we test", () => {
  for (const w of [320, 375, 390, 393, 402, 414, 430, 440]) {
    for (let i = 0; i < 5; i++) assert.equal(pageIndex(i * w, w, 5), i, `${w} page ${i}`);
  }
});

test("fractional offsets round to the nearest page, never one too far", () => {
  assert.equal(pageIndex(374.99997, 375, 5), 1);
  assert.equal(pageIndex(375.0004, 375, 5), 1);
  assert.equal(pageIndex(749.6, 375, 5), 2);
  assert.equal(pageIndex(1124.66, 374.666, 5), 3, "3 x 374.666 with a float error");
  assert.equal(pageIndex(187, 375, 5), 0, "just under half a page stays");
  assert.equal(pageIndex(188, 375, 5), 1, "just over half a page moves");
});

test("offsets out of range are clamped (bounce, overscroll)", () => {
  assert.equal(pageIndex(-40, 375, 5), 0);
  assert.equal(pageIndex(5 * 375 + 30, 375, 5), 4);
  assert.equal(pageIndex(99999, 375, 1), 0);
});

test("a missing width or a bad offset gives the first page, not NaN", () => {
  assert.equal(pageIndex(300, 0, 5), 0);
  assert.equal(pageIndex(NaN, 375, 5), 0);
  assert.equal(pageIndex(Infinity, 375, 5), 0);
  assert.equal(pageIndex(300, 375, 0), 0);
});

test("restingPage answers only on a page, not mid way", () => {
  assert.equal(restingPage(750, 375, 5), 2);
  assert.equal(restingPage(749.4, 375, 5), 2);
  assert.equal(restingPage(700, 375, 5), null);
  assert.equal(restingPage(0, 0, 5), null);
});

test("startPage reads the v link parameter safely", () => {
  assert.equal(startPage("2", 5), 2);
  assert.equal(startPage(undefined, 5), 0);
  assert.equal(startPage("9", 5), 0);
  assert.equal(startPage("-1", 5), 0);
  assert.equal(startPage("1.5", 5), 0);
  assert.equal(startPage("x", 5), 0);
});

// The tap bug came from two writers of the pager position. Guard the source so it does not come back.
test("chain.tsx: one writer per source, no controlled contentOffset, a tap scroll end that lands on the tapped page changes nothing", () => {
  const src = readFileSync(new URL("../src/app/(tabs)/chain.tsx", import.meta.url), "utf8");
  const at = src.indexOf("ref={pager}");
  const pager = src.slice(at, src.indexOf("</ScrollView>", at));
  assert.ok(!/contentOffset=\{\{\s*x:\s*cur/.test(pager), "contentOffset must not follow cur");
  assert.match(pager, /contentOffset=\{startOffset\}/);
  assert.match(pager, /onScrollBeginDrag=\{\(\) => \{ tapTarget\.current = null; \}\}/);
  assert.match(pager, /if \(aim !== null && p !== aim\) return;\s*tapTarget\.current = null;\s*if \(aim === null\) select\(p\);/);
  assert.match(src, /select\(i\); tapTarget\.current = move \? i : null; pager\.current\?\.scrollTo/);
  assert.match(src, /pageIndex\(/);
});

test("heroHeight: the invite button fits on an iPhone SE page, the drawing never gets tiny", async () => {
  const { heroHeight } = await import("../src/lib/chain-pager.ts");
  assert.equal(heroHeight(0, 0), 420, "unmeasured keeps the old height");
  assert.equal(heroHeight(535, 0), 420);
  // iPhone SE (375 x 667): page about 535 high, counts on two lines in es, de, fr: foot about 185.
  assert.equal(heroHeight(535, 185), 350);
  assert.ok(heroHeight(535, 185) + 185 <= 535, "button whole");
  assert.equal(heroHeight(760, 160), 420, "big phone keeps 420");
  assert.equal(heroHeight(420, 260), 250, "never under 250; the page scrolls then");
});
