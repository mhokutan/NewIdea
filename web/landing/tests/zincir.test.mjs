// Run: node --test tests/zincir.test.mjs
// Chain race pages are hidden (404) until CHAINS_ON is "1"; /z/<code> then serves the invite page.
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { CHAIN_BANNER } from "../src/chain-banner.js";

// Workers runtime stand in: the visit counter script is added through HTMLRewriter; count that it ran.
// The stand in also records what was prepended to <body> (the chain race banner).
let counted = 0, prepended = [];
globalThis.HTMLRewriter = class {
  constructor() { this.h = []; }
  on(sel, h) { this.h.push([sel, h]); return this; }
  transform(r) {
    counted++;
    for (const [sel, h] of this.h) if (sel === "body") h.element({ prepend: (html) => prepended.push(html) });
    return r;
  }
};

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

test("home page banner: only with CHAINS_ON, only on the home page, links to /zincir", async () => {
  prepended = [];
  await go("/");
  await go("/explore", { CHAINS_ON: "1" });
  await go("/zincir-kurallar", { CHAINS_ON: "1" });
  assert.equal(prepended.length, 0, "switch off, or another page: no banner");
  await go("/", { CHAINS_ON: "1" });
  assert.equal(prepended.length, 1);
  assert.equal(prepended[0], CHAIN_BANNER);
  assert.match(CHAIN_BANNER, /href="\/zincir"/);
  assert.match(CHAIN_BANNER, /The chain race is on/);
  assert.match(CHAIN_BANNER, /min-height:44px/, "44 px tap target");
  assert.ok(!/<script|on\w+=/i.test(CHAIN_BANNER), "no script, no inline handlers (CSP)");
  assert.ok(!/[\u2013\u2014]/.test(CHAIN_BANNER), "no en or em dashes");
  await go("/", { CHAINS_ON: "true" });
  assert.equal(prepended.length, 1, "only \"1\" turns it on");
});

test("home page is never revalidated to an old copy (the banner follows the switch)", async () => {
  let asked = null;
  const etagAssets = { fetch: async (req) => { asked = req; return new Response("asset", { headers: { "Content-Type": "text/html", ETag: '"abc"', "Last-Modified": "Mon, 07 Dec 2026 10:00:00 GMT" } }); } };
  const r = await worker.fetch(new Request("https://promovote.com/", { headers: { "If-None-Match": '"abc"' } }), { ASSETS: etagAssets }, { waitUntil() {}, passThroughOnException() {} });
  assert.equal(asked.headers.get("If-None-Match"), null, "the assets never answer 304 for the home page");
  assert.equal(r.headers.get("ETag"), null);
  assert.equal(r.headers.get("Last-Modified"), null);
  assert.equal(r.headers.get("Cache-Control"), "no-cache");
  const other = await worker.fetch(new Request("https://promovote.com/explore", { headers: { "If-None-Match": '"abc"' } }), { ASSETS: etagAssets }, { waitUntil() {}, passThroughOnException() {} });
  assert.equal(asked.headers.get("If-None-Match"), '"abc"', "other pages keep normal caching");
  assert.equal(other.headers.get("ETag"), '"abc"');
});

test("privacy page describes the race news push token (1.1.0 server push) and no longer says there is none", async () => {
  const { readFileSync } = await import("node:fs");
  const html = readFileSync(new URL("../public/privacy.html", import.meta.url), "utf8");
  assert.ok(html.includes('id="race-news"'), "race news section");
  assert.match(html, /push token/i);
  assert.match(html, /Apple Push Notification service/);
  assert.match(html, /Firebase Cloud Messaging/);
  assert.doesNotMatch(html, /do not receive a push token/i, "old line from before server push");
});

test("the main module exports only the handler and functions or arrays (a string export stops the Workers runtime)", async () => {
  const mod = await import("../src/index.js");
  for (const [k, v] of Object.entries(mod)) if (k !== "default") assert.notEqual(typeof v, "string", `${k} must not be a string export`);
});
