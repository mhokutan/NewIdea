// Run: node --test apps/mobile/tests/window-shape.test.mjs
// The window can change while the app runs (iPhone Duo, Split View): sizes come from the window at render.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { buttonHeight, duelBeside, gridColumns, keepOffset, pageWidth, reelBeside, titleSize } from "../src/lib/window-shape.ts";
import { videoBox } from "../src/lib/reel-layout.ts";

const root = new URL("../src/", import.meta.url);
const src = (p) => readFileSync(new URL(p, root), "utf8");
// Apple's screenshot sizes for iPhone Duo at 3x, and usual phones.
const DUO = { closed: [466, 678], open: [669, 951], side: [951, 669] }, PHONES = [[320, 568], [360, 640], [390, 844], [440, 956]];

test("each shape gets its layout; a normal phone keeps the one it had", () => {
  for (const [w, h] of PHONES) { assert.equal(reelBeside(w, h), false); assert.equal(duelBeside(w, h), false, `${w}`); assert.equal(gridColumns(w), 2); assert.equal(pageWidth(w), w); }
  assert.deepEqual([reelBeside(...DUO.closed), reelBeside(...DUO.open), reelBeside(...DUO.side)], [false, false, true]);
  for (const s of Object.values(DUO)) assert.equal(duelBeside(...s), true);
  assert.deepEqual([gridColumns(466), gridColumns(669), gridColumns(951)], [2, 3, 4]);
  assert.equal(pageWidth(951), 600);
  assert.equal(titleSize(320).fontSize, 26); assert.equal(titleSize(466).fontSize, 32);
  assert.equal(buttonHeight(320), 46); assert.equal(buttonHeight(390), 50);
});

test("a fold keeps the promo in view", () => {
  assert.equal(keepOffset(0, 678, 3), null, "the first layout is not a change");
  assert.equal(keepOffset(678, 678, 3), null);
  assert.equal(keepOffset(678, 951, 3), 2853);
  assert.equal(keepOffset(951, 669, 0), 0);
  for (const f of ["app/(tabs)/index.tsx", "app/play/[handle].tsx"]) assert.match(src(f), /useKeepPage\(listRef, height, active\)[\s\S]*!moving\(\)\) setActive/, f);
});

test("a tall video shows whole on every Duo shape", () => {
  for (const [w, h] of [[466, 340], [669, 620], [611, 476], [334, 780], [474, 490]]) {
    const b = videoBox(w, h, 9 / 16);
    assert.ok(b.height <= h * 1.26, `${w}x${h}: ${JSON.stringify(b)}`);
    assert.ok(b.width <= w && Math.abs(b.width / b.height - 9 / 16) < 0.01);
  }
});

test("no size is read once at start", () => {
  const files = readdirSync(root, { recursive: true }).filter((f) => /\.tsx?$/.test(f));
  for (const f of files) {
    for (const line of src(String(f)).split("\n")) if (/Dimensions\.get\(/.test(line)) assert.match(line, /=> Dimensions\.get/, `${f}: ${line.trim()}`);
  }
});
