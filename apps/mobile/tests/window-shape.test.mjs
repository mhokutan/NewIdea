// Run: node --test apps/mobile/tests/window-shape.test.mjs
// The window can change while the app runs (iPhone Duo, Split View): sizes come from the window at render.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readdirSync, readFileSync } from "node:fs";
import { buttonHeight, duelBeside, foldWindow, gridColumns, keepOffset, pageWidth, reelBeside, titleSize } from "../src/lib/window-shape.ts";
import { videoBox } from "../src/lib/reel-layout.ts";

const root = new URL("../src/", import.meta.url);
const src = (p) => readFileSync(new URL(p, root), "utf8");
// Apple's screenshot sizes for iPhone Duo at 3x, and usual phones.
const DUO = { closed: [466, 678], open: [669, 951], side: [951, 669] }, PHONES = [[320, 568], [360, 640], [390, 844], [440, 956]];

test("each shape gets its layout; a normal phone keeps the one it had", () => {
  for (const [w, h] of PHONES) { assert.equal(reelBeside(w, h), false); assert.equal(duelBeside(w, h), false, `${w}`); assert.equal(gridColumns(w), 2); assert.equal(pageWidth(w), w); }
  assert.deepEqual([reelBeside(...DUO.closed), reelBeside(...DUO.open), reelBeside(...DUO.side)], [false, false, true]);
  for (const s of Object.values(DUO)) assert.equal(duelBeside(...s), true);
  assert.deepEqual([gridColumns(466), gridColumns(669), gridColumns(951)], [2, 3, 3]);
  assert.equal(pageWidth(951), 600);
  assert.equal(titleSize(320).fontSize, 26); assert.equal(titleSize(466).fontSize, 32);
  assert.equal(buttonHeight(320), 46); assert.equal(buttonHeight(390), 50);
});

test("a fold keeps the promo in view", () => {
  assert.equal(keepOffset(0, 678, 3), null, "the first layout is not a change");
  assert.equal(keepOffset(678, 678, 3), null);
  assert.equal(keepOffset(678, 951, 3), 2853);
  assert.equal(keepOffset(951, 669, 0), 0);
  for (const f of ["app/(tabs)/index.tsx", "app/play/[handle].tsx"]) assert.match(src(f), /useKeepPage\(listRef, height, active, setActive\)[\s\S]*!moving\(first\.index\)\) setActive/, f);
});

// The list's own window function, compiled from the installed library, so an update that changes it shows up here.
function realLimits() {
  const req = createRequire(new URL("../package.json", import.meta.url));
  const file = req.resolve("@react-native/virtualized-lists/Lists/VirtualizeUtils");
  const text = readFileSync(file, "utf8");
  const { code } = req("@babel/core").transformFromAstSync(req("hermes-parser").parse(text, { babel: true, sourceType: "module" }), text, { filename: file, babelrc: false, configFile: false, presets: [req.resolve("babel-preset-expo")], caller: { name: "test", platform: "ios" } });
  const module = { exports: {} };
  new Function("module", "exports", "require", code)(module, module.exports, (id) => {
    if (!id.startsWith("react-native/")) return req(id);
    const flags = { fixVirtualizeListCollapseWindowSize: () => false };
    return { ...flags, ReactNativeFeatureFlags: flags };
  });
  return module.exports.computeWindowedRenderLimits;
}
test("a fold never unmounts the promo on screen: its video and its ticket stay", () => {
  const limits = realLimits();
  const mounted = (n, i, before, now, seen, set) => {
    const props = { data: Array(n).fill(0), getItemCount: () => n, getItem: (d, k) => d[k], getItemLayout: (_, k) => ({ length: now, offset: now * k, index: k }) };
    const cell = (k) => ({ length: now, offset: now * k, index: k, isMounted: true });
    const metrics = { getCellMetrics: cell, getCellMetricsApprox: cell };
    const r = limits(props, set.maxToRenderPerBatch, set.windowSize, { first: Math.max(0, i - 1), last: Math.min(n - 1, i + 1) }, metrics, { dt: 0, offset: before * i, velocity: 0, visibleLength: seen, zoomScale: 1 });
    return r.first <= i && r.last >= i;
  };
  const heights = [678, 951, 669];
  let lost = 0;
  for (const n of [8, 21, 60]) for (const before of heights) for (const now of heights) for (const seen of [before, now]) for (let i = 0; i < n; i++) {
    if (before === now) continue;
    if (!mounted(n, i, before, now, seen, { windowSize: 3, maxToRenderPerBatch: 2 })) lost++;
    if (i <= 9) assert.ok(mounted(n, i, before, now, seen, foldWindow(before, now, i)), `${n} promos, page ${i}, ${before} to ${now}`);
  }
  assert.ok(lost > 0, "with the usual settings some pages are lost (the reason for foldWindow)");
  assert.ok(foldWindow(951, 678, 59).windowSize <= 13, "never dozens of video players at once");
  assert.equal(foldWindow(0, 678, 3), null);
  assert.equal(foldWindow(678, 678, 3), null);
  for (const f of ["app/(tabs)/index.tsx", "app/play/[handle].tsx"]) assert.match(src(f), /windowSize=\{keep\?\.windowSize \?\? 3\}/, f);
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

test("a tap on the header never sends the pager back to the first promo", () => {
  for (const f of ["app/(tabs)/index.tsx", "app/play/[handle].tsx"]) assert.match(src(f), /scrollsToTop=\{false\}\s*pagingEnabled/, f);
});
