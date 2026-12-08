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
  for (const p of ["/zincir", "/zincir.html", "/zincir.js", "/z/K7QX4M2PZA", "/z.html", "/z.js"]) assert.equal((await go(p)).status, 404, p);
  assert.equal((await go("/zincir-kurallar")).status, 200, "rules page is always public (App Review)");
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

test("the iOS app links list /z/* only with the switch on", async () => {
  const off = await (await go("/.well-known/apple-app-site-association")).json();
  assert.equal(off.applinks.details[0].components.length, 1);
  const on = await (await go("/.well-known/apple-app-site-association", { CHAINS_ON: "1" })).json();
  assert.equal(on.applinks.details[0].components[1]["/"], "/z/*");
});

test("admin chain page reads the API with the admin token and shows totals and flags", async () => {
  const realFetch = globalThis.fetch;
  let seen = null;
  globalThis.fetch = async (u, init) => { seen = { u: String(u), token: init?.headers?.["X-Admin-Token"] };
    return new Response(JSON.stringify({ ready: true, on: false, totals: { chains: 2, members: 9, counted: 5, live: 4, review: 1 }, top: [{ name: "Night <b>Haulers</b>", live: 4, members: 7, review: 1 }], flags: [{ chain: "Night Haulers", handle: "kai", reason: "same_device:p-kai", created_at: "2026-12-08T10:00:00Z" }], funnel: [{ name: "chain_start", day: "2026-12-08", n: 2 }] }), { headers: { "Content-Type": "application/json" } }); };
  try {
    const r = await go("/admin/zincir", { ADMIN_PASSWORD: "pw-test-123", ADMIN_API_TOKEN: "tok" });
    const auth = await worker.fetch(new Request("https://promovote.com/admin/zincir", { headers: { Authorization: "Basic " + btoa("admin:pw-test-123") } }), { ASSETS: assets, ADMIN_PASSWORD: "pw-test-123", ADMIN_API_TOKEN: "tok" }, { waitUntil() {}, passThroughOnException() {} });
    assert.equal(r.status, 401, "needs the admin login");
    const html = await auth.text();
    assert.equal(auth.status, 200);
    assert.match(seen.u, /\/v1\/admin\/chains$/);
    assert.equal(seen.token, "tok");
    assert.match(html, /Aynı telefon zincirde ikinci kez/);
    assert.match(html, /Night &lt;b&gt;Haulers/, "names are escaped");
    assert.match(html, /Yarış kapalı/);
  } finally { globalThis.fetch = realFetch; }
});
