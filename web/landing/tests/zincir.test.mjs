// Run: node --test tests/zincir.test.mjs
// Chain race pages are hidden (404) until CHAINS_ON is "1"; /z/<code> then serves the invite page.
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { CHAIN_BANNER, chainBanner } from "../src/chain-banner.js";

// Workers runtime stand in: the visit counter script is added through HTMLRewriter; count that it ran.
// The stand in also records what was prepended to <body> and which chain race links were shown.
let counted = 0, prepended = [], shown = [];
globalThis.HTMLRewriter = class {
  constructor() { this.h = []; }
  on(sel, h) { this.h.push([sel, h]); return this; }
  transform(r) {
    counted++;
    for (const [sel, h] of this.h) {
      if (sel === "body") h.element({ prepend: (html) => prepended.push(html) });
      if (sel === "[data-chain-link]") h.element({ removeAttribute: (a) => shown.push(a) });
    }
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

// The home page of 2026-12-14 carries its own chain race links (header and footer), hidden in the HTML; the Worker
// shows them only with CHAINS_ON. The old floating banner is no longer put on top of the new headline.
test("home page chain race links: shown only with CHAINS_ON, only on the home page; no floating banner", async () => {
  prepended = []; shown = [];
  await go("/");
  await go("/explore", { CHAINS_ON: "1" });
  await go("/zincir-kurallar", { CHAINS_ON: "1" });
  assert.equal(shown.length, 0, "switch off, or another page: links stay hidden");
  await go("/", { CHAINS_ON: "1" });
  assert.deepEqual(shown, ["hidden"]);
  assert.equal(prepended.length, 0, "no banner on the new home");
  await go("/", { CHAINS_ON: "true" });
  assert.equal(shown.length, 1, "only \"1\" turns them on");
  const home = pub("index.html");
  const links = [...home.matchAll(/<a [^>]*data-chain-link[^>]*>/g)].map((m) => m[0]);
  assert.equal(links.length, 2, "header and footer");
  for (const a of links) { assert.match(a, /href="\/zincir"/); assert.match(a, /\shidden/); }
});

test("the chain banner module still builds a safe banner (kept for later use)", () => {
  assert.match(CHAIN_BANNER, /href="\/zincir"/);
  assert.match(CHAIN_BANNER, /The chain race is on/);
  assert.match(CHAIN_BANNER, /min-height:44px/, "44 px tap target");
  assert.ok(!/<script|on\w+=/i.test(CHAIN_BANNER), "no script, no inline handlers (CSP)");
  assert.ok(!/[\u2013\u2014]/.test(CHAIN_BANNER), "no en or em dashes");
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

// Live bug 2026-12-13 (d1382c45): the page's CSP blocked api.promovote.com, every fetch failed, and the built in
// sample ranking (made up chains with real creator handles) showed as if it were real. No sample data may ship.
import { readFileSync, readdirSync } from "node:fs";
const pub = (f) => readFileSync(new URL(`../public/${f}`, import.meta.url), "utf8");

test("race pages carry no sample data", () => {
  for (const f of ["zincir.js", "z.js", "zincir.html", "z.html"]) {
    const t = pub(f);
    for (const w of ["Pixel Scouts", "Night Haulers", "Cozy Callers", "Etsy Hunters", "Mars Crew", "K7QX4M2PZA", "DEMO", "demoDrawing", "Sample data"]) assert.ok(!t.includes(w), `${f} has "${w}"`);
  }
});

test("CSP lets the race pages read the API", async () => {
  const r = await go("/zincir", { CHAINS_ON: "1" });
  assert.match(r.headers.get("Content-Security-Policy") || "", /connect-src [^;]*https:\/\/api\.promovote\.com/);
});

test("chain banner texts in 6 languages (en default)", () => {
  const want = { tr: "Zincir yarışı başladı", es: "La carrera de cadenas", de: "Das Kettenrennen", fr: "La course des chaînes", pt: "A corrida de correntes", en: "The chain race is on" };
  for (const [l, text] of Object.entries(want)) {
    const b = chainBanner(l);
    assert.ok(b.includes(text), `${l}: ${b.slice(-120)}`);
    assert.ok(!/[\u2013\u2014]/.test(b), "no dashes");
  }
});

test("published pages carry no internal notes for lawyers or TODOs in HTML comments (race rules)", () => {
  for (const f of readdirSync(new URL("../public/", import.meta.url)).filter((x) => x.startsWith("zincir-kurallar"))) {
    assert.ok(!/<!--/.test(pub(f)), `${f} has an HTML comment`);
  }
});

test("favicon.ico exists", () => { assert.ok(readFileSync(new URL("../public/favicon.ico", import.meta.url)).length > 100); });

test("Android App Links file: package and Play signing fingerprint", async () => {
  const r = await go("/.well-known/assetlinks.json");
  assert.equal(r.status, 200);
  assert.match(r.headers.get("Content-Type"), /application\/json/);
  const j = await r.json();
  assert.equal(j[0].target.package_name, "com.miapera.promovote");
  assert.deepEqual(j[0].relation, ["delegate_permission/common.handle_all_urls"]);
  const certs = j[0].target.sha256_cert_fingerprints;
  for (const c of certs) assert.match(c, /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
  assert.equal(new Set(certs).size, certs.length);
  assert.deepEqual(certs.map((c) => c.slice(0, 5)), ["89:96", "B2:4D", "14:88"], "both keys in use and the one before; never the upload key (95:87)");
  assert.ok(certs[0].startsWith("89:96:84:29"), "the first key stays: apps installed with it still open links");
});

test("race page texts exist in all 6 languages, and the pages use them", async () => {
  const src = pub("race-i18n.js");
  const ctx = { location: { search: "" }, navigator: { languages: ["en"] }, document: { documentElement: {} } };
  new Function("window", "location", "navigator", "document", src)(ctx, ctx.location, ctx.navigator, ctx.document);
  const en = [...src.matchAll(/^\s{6}(\w+):/gm)].map((m) => m[1]);
  const blocks = src.split(/\n    (?=(en|es|tr|pt|de|fr): \{)/);
  for (const l of ["es", "tr", "pt", "de", "fr"]) {
    const b = src.slice(src.indexOf(`    ${l}: {`), src.indexOf("    },", src.indexOf(`    ${l}: {`)));
    for (const k of new Set(en)) assert.ok(new RegExp(`\\b${k}:`).test(b), `${l} misses ${k}`);
    assert.ok(!/[–—]/.test(b), `${l} has a dash`);
  }
  assert.ok(blocks.length > 1);
  for (const f of ["zincir.html", "z.html"]) assert.match(pub(f), /<script src="\/race-i18n\.js"><\/script>\s*<script src="\/z(incir)?\.js">/);
  const z = pub("z.js");
  assert.doesNotMatch(z, /closed\("[A-Z]/, "invite page messages go through t()");
});

test("terms and copyright carry no internal HTML comments", () => {
  for (const f of ["terms.html", "copyright.html"]) assert.ok(!/<!--/.test(pub(f)), f);
});

// Invite links that work for everyone (2026-12-21, owner request via CEO).
test("invite links: messy codes move to the clean address, the page gets the smart banner and a preview", async () => {
  const { cleanInvitePath, inviteHead } = await import("../src/index.js");
  assert.equal(cleanInvitePath("/z/k7qx4m2pza"), "/z/K7QX4M2PZA");
  assert.equal(cleanInvitePath("/z/K7QX4M2PZA."), "/z/K7QX4M2PZA");
  assert.equal(cleanInvitePath("/z/K7QX4M2PZA)"), "/z/K7QX4M2PZA");
  assert.equal(cleanInvitePath("/z/K7QX4M2PZA%E2%80%9D"), "/z/K7QX4M2PZA", "a closing quote from a chat");
  assert.equal(cleanInvitePath("/z/K7QX4M2PZA"), "/z/K7QX4M2PZA");
  assert.equal(cleanInvitePath("/z/short"), null);
  assert.equal(cleanInvitePath("/zincir"), null);
  const r = await go("/z/k7qx4m2pza.", { CHAINS_ON: "1" });
  assert.equal(r.status, 301);
  assert.equal(r.headers.get("Location"), "https://promovote.com/z/K7QX4M2PZA");
  assert.equal((await go("/z/k7qx4m2pza", {})).status, 404, "race off: still hidden");
  const head = inviteHead("K7QX4M2PZA");
  assert.match(head, /<meta name="apple-itunes-app" content="app-id=6819894584, app-argument=https:\/\/promovote\.com\/z\/K7QX4M2PZA">/);
  assert.match(head, /og:image" content="https:\/\/promovote\.com\/og\.png"/);
  const page = { fetch: async () => new Response("<html><head><title>x</title></head><body></body></html>", { headers: { "Content-Type": "text/html" } }) };
  const served = await worker.fetch(new Request("https://promovote.com/z/K7QX4M2PZA"), { ASSETS: page, CHAINS_ON: "1" }, { waitUntil() {}, passThroughOnException() {} });
  const html = await served.text();
  assert.match(html, /apple-itunes-app[^>]*app-argument=https:\/\/promovote\.com\/z\/K7QX4M2PZA/);
  assert.equal(served.headers.get("Cache-Control"), "no-store");
});

test("invite page: a conditional request still gets the full page with the banner, never a 304", async () => {
  let asked = null;
  const assets = { fetch: async (req) => {
    asked = req;
    if (req.headers.get("If-None-Match") || req.headers.get("If-Modified-Since")) return new Response(null, { status: 304, headers: { ETag: '"abc"' } });
    return new Response("<html><head><title>x</title></head><body></body></html>", { headers: { "Content-Type": "text/html", ETag: '"abc"', "Last-Modified": "Mon, 07 Dec 2026 10:00:00 GMT", "Content-Length": "55" } });
  } };
  const r = await worker.fetch(new Request("https://promovote.com/z/K7QX4M2PZA", { headers: { "If-None-Match": '"abc"', "If-Modified-Since": "Mon, 07 Dec 2026 10:00:00 GMT" } }), { ASSETS: assets, CHAINS_ON: "1" }, { waitUntil() {}, passThroughOnException() {} });
  assert.equal(asked.headers.get("If-None-Match"), null);
  assert.equal(asked.headers.get("If-Modified-Since"), null);
  assert.equal(asked.method, "GET");
  assert.equal(r.status, 200);
  assert.match(await r.text(), /apple-itunes-app/);
  for (const k of ["ETag", "Last-Modified", "Content-Length"]) assert.equal(r.headers.get(k), null, k);
});

test("invite page: 'I have the app' first, the code big with copy, honest steps, 1,000 not one million, 6 languages", () => {
  const html = pub("z.html"), js = pub("z.js"), i18n = pub("race-i18n.js");
  assert.ok(html.indexOf('id="open-app"') < html.indexOf('id="ios"'), "open the invite comes before the store");
  assert.match(html, /<a class="btn" id="open-app"/);
  assert.match(html, /id="code-box"/);
  assert.match(js, /\$\("open-app"\)\.href = `promovote:\/\/z\/\$\{m\[1\]\}`/);
  assert.match(js, /navigator\.clipboard\.writeText\(m\[1\]\)/);
  for (const k of ["inv_have", "inv_code", "inv_copy", "inv_copied", "inv_steps"]) assert.equal((i18n.match(new RegExp(`\\b${k}: `, "g")) || []).length, 6, k);
  assert.doesNotMatch(i18n, /one million|milyon|millón|milhão|eine Million|le million/, "the season goal is 1,000");
});

// Runs the real z.js with a small page, as a phone with this browser would.
function invitePage(ua, path = "/z/K7QX4M2PZA") {
  const el = () => ({ hidden: false, textContent: "", href: "", className: "", dataset: {}, addEventListener() {} });
  const ids = new Proxy({}, { get: (o, k) => (o[k] ||= Object.assign(el(), { hidden: k === "inapp" })) });
  new Function("location", "document", "window", "navigator", "fetch", pub("z.js"))({ pathname: path }, { getElementById: (k) => ids[k], querySelectorAll: () => [] }, {}, { userAgent: ua }, () => new Promise(() => {}));
  return ids;
}
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15", ANDROID = "Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 Chrome/150.0 Mobile Safari/537.36";
test("invite page: Android falls back to Google Play with the invite code, iPhone keeps the app link", () => {
  const a = invitePage(ANDROID), i = invitePage(IPHONE);
  const link = a["open-app"].href, back = decodeURIComponent(link.match(/S\.browser_fallback_url=([^;]+);end$/)[1]);
  assert.match(link, /^intent:\/\/z\/K7QX4M2PZA#Intent;scheme=promovote;package=com\.miapera\.promovote;/);
  assert.equal(back, a.android.href);
  const ref = new URLSearchParams(new URL(back).searchParams.get("referrer"));
  assert.equal(new URL(back).searchParams.get("id"), "com.miapera.promovote");
  assert.deepEqual([ref.get("utm_source"), ref.get("z")], ["invite", "K7QX4M2PZA"]);
  assert.equal(i["open-app"].href, "promovote://z/K7QX4M2PZA"); assert.equal(i.android.hidden, true); assert.equal(a.ios.hidden, true);
});
test("invite page: the way out of Instagram, TikTok and similar browsers shows only there", () => {
  for (const ua of [IPHONE + " Instagram 400.0", ANDROID + " Instagram 400.0 Android", IPHONE + " musical_ly_40 BytedanceWebview", ANDROID + " trill_40 BytedanceWebview/d8a21c6", IPHONE + " [FBAN/FBIOS;FBAV/500]"]) assert.equal(invitePage(ua).inapp.hidden, false, ua);
  for (const ua of [IPHONE + " Version/27.0 Mobile Safari/604.1", ANDROID]) assert.equal(invitePage(ua).inapp.hidden, true, ua);
  assert.equal(invitePage(IPHONE + " Instagram 400.0", "/z/x").inapp.hidden, true, "no code, nothing to open");
  assert.match(pub("z.html"), /id="inapp" data-t="inv_inapp" hidden/);
  assert.equal((pub("race-i18n.js").match(/\binv_inapp: "/g) || []).length, 6);
});
