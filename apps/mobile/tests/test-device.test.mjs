// Run: node --test apps/mobile/tests/test-device.test.mjs (Node 22.18+ strips the TypeScript types itself)
// Gerçek kullanıcı (docs/gercek-kullanici.md): only development and test builds send "X-PromoVote-Test: 1",
// never a store build; app events carry the app version.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { testHeaders } from "../src/lib/test-device.ts";

test("only development builds or EXPO_PUBLIC_TEST_DEVICE=1 send the test header", () => {
  assert.deepEqual(testHeaders(true, undefined), { "X-PromoVote-Test": "1" });
  assert.deepEqual(testHeaders(false, "1"), { "X-PromoVote-Test": "1" });
  assert.deepEqual(testHeaders(false, undefined), {});
  assert.deepEqual(testHeaders(false, "0"), {});
  assert.deepEqual(testHeaders(false, "true"), {});
});

test("store builds (production profile) never set the test flag; test profiles do", () => {
  const eas = JSON.parse(readFileSync(new URL("../eas.json", import.meta.url), "utf8"));
  assert.equal(eas.build.production.env.EXPO_PUBLIC_TEST_DEVICE, undefined);
  assert.equal(eas.build.development.env.EXPO_PUBLIC_TEST_DEVICE, "1");
  assert.equal(eas.build.preview.env.EXPO_PUBLIC_TEST_DEVICE, "1");
});

test("every API call carries the test headers and app events send the app version", () => {
  const src = readFileSync(new URL("../src/lib/api.ts", import.meta.url), "utf8");
  assert.equal((src.match(/\.\.\.TEST_HEADERS/g) || []).length, 2, "call and sendFile (uploadMedia and uploadFile both go through sendFile)");
  assert.match(src, /'\/v1\/events\/app', \{ method: 'POST', body: JSON\.stringify\(\{ name, deviceId: d, appVersion: Application\.nativeApplicationVersion \|\| null \}\)/);
});
