// Run: node --test tests/zincir.test.mjs
// Chain race pages are hidden (404) until CHAINS_ON is "1"; /z/<code> then serves the invite page.
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

// Workers runtime stand in: the visit counter script is added through HTMLRewriter; count that it ran.
let counted = 0;
globalThis.HTMLRewriter = class { on() { return this; } transform(r) { counted++; return r; } };

const assets = { fetch: async (req) => new Response("asset:" + new URL(req.url).pathname, { headers: { "Content-Type": "text/html" } }) };
const go = (path, vars = {}) => worker.fetch(new Request("https://promovote.com" + path), { ASSETS: assets, ...vars }, { waitUntil() {}, passThroughOnException() {} });

test("switch off: race pages are 404, other pages untouched", async () => {
  for (const p of ["/zincir", "/zincir.html", "/zincir.js", "/zincir-kurallar", "/z/K7QX4M2PZA", "/z.html", "/z.js"]) assert.equal((await go(p)).status, 404, p);
  assert.equal((await go("/explore")).status, 200);
});

test("switch on: /z/<code> serves the invite page with no-store", async () => {
  const r = await go("/z/K7QX4M2PZA", { CHAINS_ON: "1" });
  assert.equal(r.status, 200);
  assert.match(await r.text(), /asset:\/z/);
  assert.equal(r.headers.get("Cache-Control"), "no-store");
  assert.equal((await go("/zincir-kurallar", { CHAINS_ON: "1" })).status, 200);
  const before = counted; await go("/explore"); assert.equal(counted, before + 1, "visit counter still added to pages");
});
