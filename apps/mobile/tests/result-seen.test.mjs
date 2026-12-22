// Run: node --test apps/mobile/tests/result-seen.test.mjs
// The result greeting remembers on the phone what was already shown. Keys the phone's store accepts, and only real counts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
const root = new URL("../src/", import.meta.url);
const src = (p) => readFileSync(new URL(p, root), "utf8");

test("every key of a value kept on the phone is one SecureStore accepts", () => {
  const store = readFileSync(new URL("../node_modules/expo-secure-store/build/SecureStore.js", import.meta.url), "utf8");
  assert.match(store, /\/\^\[\\w\.-\]\+\$\//, "the rule of the installed version");
  let keys = 0;
  for (const f of readdirSync(root, { recursive: true }).map(String).filter((x) => /\.tsx?$/.test(x))) {
    for (const [, k] of src(f).matchAll(/['"`](pv_[^'"`\n]*)['"`]/g)) { keys++; assert.match(k.replace(/\$\{[^}]*\}/g, "x"), /^[\w.-]+$/, `${f}: ${k}`); }
    for (const [, k] of src(f).matchAll(/(?:[gs]etLocal|[gs]etItem(?:Async)?)\(\s*`([^`]*)`/g)) assert.match(k.replace(/\$\{[^}]*\}/g, "x"), /^[\w.-]+$/, `${f}: ${k}`);
  }
  assert.ok(keys >= 8, `${keys} keys seen`);
});

test("the greeting waits for this account's real counts", () => {
  const r = src("ui/ResultReveal.tsx");
  assert.match(r, /const loaded = useViewerStateReadFor\(uid\);/);
  assert.match(r, /if \(!enabled \|\| !handle \|\| !loaded \|\| !viewerStateReadFor\(uid\)\) return;/);
});

test("gifts: a failed read shows a way to try again, also over a filled list", () => {
  assert.match(src("app/(tabs)/me.tsx"), /\{walletFailed \? <LoadFailed onRetry=\{loadWallet\} \/> : null\}\s*\{wallet\.map/);
});
