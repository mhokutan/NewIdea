// Run: node --test apps/mobile/tests/photo-crop.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { middleCrop } from "../src/lib/photo-crop.ts";
const COVER = { width: 1500, height: 500 }, LOGO = { width: 512, height: 512 };

test("the crop has the shape of the target, sits in the middle and stays inside the photo", () => {
  for (const size of [COVER, LOGO]) for (const [width, height] of [[4032, 3024], [3024, 4032], [1500, 500], [512, 512], [3000, 400], [301, 299], [1, 1], [5000, 3]]) {
    const c = middleCrop({ width, height }, size), n = `${width}x${height}`;
    assert.ok(c.originX >= 0 && c.originY >= 0 && c.width >= 1 && c.height >= 1 && c.originX + c.width <= width && c.originY + c.height <= height, n);
    assert.ok([c.originX, c.originY, c.width, c.height].every(Number.isInteger), n);
    assert.ok(c.width === width || c.height === height, `${n}: as much as fits`);
    if (Math.min(width, height) > 100) assert.ok(Math.abs(c.width / c.height / (size.width / size.height) - 1) < 0.01, `${n}: not stretched`);
    assert.ok(Math.abs(width - c.width - 2 * c.originX) <= 1 && Math.abs(height - c.height - 2 * c.originY) <= 1, `${n}: middle`);
  }
  assert.deepEqual(middleCrop(COVER, COVER), { originX: 0, originY: 0, width: 1500, height: 500 }, "a ready cover is used whole");
  assert.deepEqual(middleCrop({ width: 4032, height: 3024 }, COVER), { originX: 0, originY: 840, width: 4032, height: 1344 });
});

test("edit profile crops before it resizes", () => {
  const s = readFileSync(new URL("../src/app/edit-profile.tsx", import.meta.url), "utf8");
  assert.match(s, /\.crop\(middleCrop\(photo, size\)\)\.resize\(size\)/);
  assert.match(s, /allowsEditing: kind === 'avatar' \|\| Platform\.OS === 'android'/);
});
