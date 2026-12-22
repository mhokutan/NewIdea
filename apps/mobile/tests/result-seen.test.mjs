// Run: node --test apps/mobile/tests/result-seen.test.mjs
// The result greeting remembers on the phone what was already shown. Keys the phone's store accepts, and only real counts.
import { test } from "node:test";
import { holdIntro, sheetUp } from "../src/lib/chain-intro.ts";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
const root = new URL("../src/", import.meta.url);
const src = (p) => readFileSync(new URL(p, root), "utf8");

// The real check, taken out of the installed library: the web build has no such rule, so web runs never saw the problem.
const LIB = readFileSync(new URL("../node_modules/expo-secure-store/build/SecureStore.js", import.meta.url), "utf8");
const isValidKey = new Function(`${LIB.match(/function isValidKey\(key\) \{[\s\S]*?\n\}/)[0]}; return isValidKey;`)();

test("every key of a value kept on the phone passes the check of the installed expo-secure-store", () => {
  assert.equal(isValidKey("pv_a.b-1"), true); assert.equal(isValidKey("pv_a:b"), false, "the check itself works");
  const seen = new Map(), fill = (k) => k.replace(/\$\{[^}]*\}/g, "nova_1");
  for (const f of readdirSync(root, { recursive: true }).map(String).filter((x) => /\.tsx?$/.test(x))) {
    const code = src(f);
    // Every pv_ and chain_ name and every constant that is called a key, plus whatever a call builds on the spot from a constant: `${KEY}:${x}`.
    for (const [, k] of code.matchAll(/['"`]((?:pv|chain)_[^'"`\n]*)['"`]/g)) seen.set(fill(k), f);
    for (const [, k] of code.matchAll(/const \w*(?:KEY|SEEN|OWNER|ID|DELETE)\w* = ['"]([^'"\n]*)['"]/g)) seen.set(k, f);
    for (const [, k] of code.matchAll(/(?:[gs]etLocal|(?:get|set|delete)Item(?:Async)?)\(\s*`([^`]*)`/g)) seen.set(fill(k), f);
  }
  assert.ok(seen.size >= 8, `${seen.size} keys`);
  for (const [k, f] of seen) assert.equal(isValidKey(k), true, `${f}: ${k}`);
});

test("the greeting waits for this account's real counts", () => {
  const r = src("ui/ResultReveal.tsx");
  assert.match(r, /const loaded = useViewerStateReadFor\(uid\);/);
  assert.match(r, /if \(!enabled \|\| !handle \|\| !loaded \|\| !viewerStateReadFor\(uid\)\) return;/);
});

test("gifts: a failed read shows a way to try again, also over a filled list", () => {
  assert.match(src("app/(tabs)/me.tsx"), /\{walletFailed \? <LoadFailed onRetry=\{retryWallet\} \/> : null\}\s*\{walletBusy \? <ActivityIndicator[^\n]*\s*\{wallet\.map/);
});

test("one sheet at a time: the greeting waits for the chain popup and the popup for the greeting", () => {
  const r = src("ui/ResultReveal.tsx");
  assert.match(r, /still !== raw \|\| introSignals\.introOpen \|\| sheetUp\(\)\) return;/);
  assert.match(r, /if \(!open\) return;\s*setSheetOpen\(true, Date\.now\(\)\);\s*return \(\) => setSheetOpen\(false, Date\.now\(\)\);/);
});

test("menus over the feed hold the chain popup, also while iOS closes them", () => {
  assert.equal(sheetUp(), false);
  const a = holdIntro(), b = holdIntro();
  a(); a();
  assert.equal(sheetUp(), true, "the second menu is still up");
  b();
  assert.equal(sheetUp(), false);
  for (const f of ["ui/Sheet.tsx", "ui/PerkSheet.tsx"]) assert.match(src(f), /useHoldIntro\(visible\)/, f);
  assert.equal(src("ui/chain/ChainIntro.tsx").match(/sheetOpen: sheetUp\(\)/g).length, 2);
});

test("the profile greets only a result that this phone saw arrive", () => {
  const s = src("ui/ScoutResults.tsx");
  assert.match(s, /const now = key \|\| 'none';\s*setFresh\(!!key && !!was && was !== now\);\s*if \(was !== now\) setLocal\(/);
});
