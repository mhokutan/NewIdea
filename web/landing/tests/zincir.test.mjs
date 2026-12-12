// Run: node --test tests/zincir.test.mjs
// Chain race pages are hidden (404) until CHAINS_ON is "1"; /z/<code> then serves the invite page.
import { test } from "node:test";
import assert from "node:assert/strict";
import worker, { CHAIN_BANNER } from "../src/index.js";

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

// Rules page in 6 languages (2026-12-12): /zincir-kurallar picks ?lang=, then Accept-Language, else English.
// The stand in serves the real files from public/ so the lang attribute is checked on the page itself.
import { readFileSync, existsSync } from "node:fs";
import { rulesLang } from "../src/index.js";
const pub = new URL("../public/", import.meta.url);
const fileAssets = { fetch: async (req) => {
  const p = new URL(req.url).pathname.slice(1);
  const f = new URL(p.endsWith(".html") ? p : p + ".html", pub);
  if (!existsSync(f)) return new Response("Not found", { status: 404 });
  return new Response(readFileSync(f, "utf8"), { headers: { "Content-Type": "text/html; charset=utf-8" } });
} };
const rules = (path, headers = {}, vars = {}) => worker.fetch(new Request("https://promovote.com" + path, { headers }), { ASSETS: fileAssets, ...vars }, { waitUntil() {}, passThroughOnException() {} });
const htmlLang = async (r) => /<html lang="([^"]+)"/.exec(await r.text())?.[1];
const LANGS = { en: "en", es: "es", tr: "tr", pt: "pt-BR", de: "de", fr: "fr" };

test("rules page: each ?lang= returns 200 with the right lang attribute, switcher and hreflang links", async () => {
  for (const [q, attr] of Object.entries(LANGS)) {
    const r = await rules(`/zincir-kurallar?lang=${q}`);
    assert.equal(r.status, 200, q);
    assert.equal(r.headers.get("Content-Language"), attr);
    assert.match(r.headers.get("Vary") || "", /Accept-Language/);
    const html = await r.text();
    assert.equal(/<html lang="([^"]+)"/.exec(html)[1], attr, q);
    assert.match(html, /id="season-dates"/, "same anchor in every language");
    assert.match(html, new RegExp(`aria-current="page">`), "language switcher");
    for (const a of Object.values(LANGS)) assert.match(html, new RegExp(`hreflang="${a}"`), `${q} links ${a}`);
    assert.match(html, /hreflang="x-default"/);
    assert.ok(!/[–—]/.test(html), `${q}: no en or em dashes`);
    if (q !== "en") assert.match(html, /href="\/zincir-kurallar\?lang=en" hreflang="en">/, `${q}: says the English version applies`);
  }
});

test("rules page: unknown lang falls back to English, Accept-Language picks the language", async () => {
  assert.equal(await htmlLang(await rules("/zincir-kurallar?lang=xx")), "en");
  assert.equal(await htmlLang(await rules("/zincir-kurallar")), "en");
  assert.equal(await htmlLang(await rules("/zincir-kurallar", { "Accept-Language": "ja-JP,ja;q=0.9" })), "en");
  assert.equal(await htmlLang(await rules("/zincir-kurallar", { "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.8" })), "tr");
  assert.equal(await htmlLang(await rules("/zincir-kurallar", { "Accept-Language": "pt-BR" })), "pt-BR");
  assert.equal(await htmlLang(await rules("/zincir-kurallar", { "Accept-Language": "ja;q=1, fr;q=0.4, de;q=0.7" })), "de");
  assert.equal(await htmlLang(await rules("/zincir-kurallar", { "Accept-Language": "es;q=0, fr" })), "fr", "q=0 is refused");
  assert.equal(await htmlLang(await rules("/zincir-kurallar?lang=en", { "Accept-Language": "de-DE" })), "en", "?lang= wins");
  assert.equal(await htmlLang(await rules("/zincir-kurallar?lang=es-MX", { "Accept-Language": "de-DE" })), "es");
  assert.equal(rulesLang(new URL("https://promovote.com/zincir-kurallar"), new Request("https://x", { headers: { "Accept-Language": "*" } })), "en");
});

test("rules page stays public in every language with CHAINS_ON unset", async () => {
  for (const q of Object.keys(LANGS)) assert.equal((await rules(`/zincir-kurallar?lang=${q}`, {}, {})).status, 200, q);
  assert.equal((await rules("/zincir-kurallar", { "Accept-Language": "fr-FR" })).status, 200);
  for (const q of ["es", "tr", "pt", "de", "fr"]) assert.equal((await rules(`/zincir-kurallar-${q}`)).status, 200, `direct file ${q}`);
  assert.equal((await rules("/zincir", {}, {})).status, 404, "the race page itself stays hidden");
});
