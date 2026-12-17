// CORS contract (2026-12-16 finding: a header the game sends but the server did not allow blocked every request from
// emulators and tester phones). Run from the repo root: node --test services/dropolis/test/cors.test.mjs
// The game's list (src/platform/online/apiRequest.ts, docs/prompts/iap-server.md) is copied here; when the game adds a
// header, add it in both places and in src/cors.js GAME_HEADERS.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CORS, GAME_HEADERS, GAME_METHODS } from "../src/cors.js";

const GAME_SENDS = ["Content-Type", "Authorization", "X-Device-Id", "X-Dropolis-Test"];
const GAME_USES_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
const split = (v) => v.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

test("every header the game can send is allowed", () => {
  const allowed = split(CORS["Access-Control-Allow-Headers"]);
  for (const h of GAME_SENDS) assert.ok(allowed.includes(h.toLowerCase()), `${h} is missing from Access-Control-Allow-Headers`);
  assert.deepEqual(GAME_HEADERS.map((h) => h.toLowerCase()).sort(), GAME_SENDS.map((h) => h.toLowerCase()).sort());
});

test("every method the game uses, plus OPTIONS, is allowed; any origin; Date exposed", () => {
  const methods = split(CORS["Access-Control-Allow-Methods"]);
  for (const m of [...GAME_USES_METHODS, "OPTIONS"]) assert.ok(methods.includes(m.toLowerCase()), m);
  assert.deepEqual(GAME_METHODS, GAME_USES_METHODS);
  assert.equal(CORS["Access-Control-Allow-Origin"], "*");
  assert.equal(CORS["Access-Control-Expose-Headers"], "Date");
});
