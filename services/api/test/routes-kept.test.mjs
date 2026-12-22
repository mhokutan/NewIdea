// Run: node --test test/routes-kept.test.mjs
// Every API address the admin site calls exists in this copy of the API. An API deploy from a branch without the
// office messages switched the meeting room off for days (found 2026-12-22); this test stops the next one.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import worker from "../src/index.js";

const site = new URL("../../../web/landing/src/", import.meta.url);
test("the API answers every address the admin site uses", { skip: !existsSync(site) }, async () => {
  const src = readdirSync(site).filter((f) => f.endsWith(".js")).map((f) => readFileSync(new URL(f, site), "utf8")).join("\n");
  const calls = [...src.matchAll(/reviewApi\(env, "([A-Z]+)", [`"]([^`"]+)[`"]/g)].map((m) => [m[1], m[2].split("?")[0].replace(/\$\{[^}]*\}/g, "x1")]);
  assert.ok(calls.length > 8, String(calls.length));
  // Without the admin token a real address answers 401 or 403, a missing one 404. {act} stands for reply or status.
  const missing = [];
  for (const [m, p] of calls) {
    const path = p.replace(/^(\/v1\/admin\/feedback\/x1)\/x1$/, "$1/reply");
    const r = await worker.fetch(new Request("https://api.test" + path, { method: m, headers: { "Content-Type": "application/json" }, body: m === "GET" ? undefined : "{}" }), { API_URL: "https://api.test", ADMIN_API_TOKEN: "test-only-admin-token" }, { waitUntil() {}, passThroughOnException() {} });
    if (![401, 403].includes(r.status)) missing.push([m, path, r.status]);
  }
  assert.deepEqual(missing, []);
});
