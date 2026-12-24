// Run: node --test tests/links.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceOf, googleLink, LINK_APPS, linksPage, linkSource, linkStats } from "../src/links.js";
import worker from "../src/index.js";

globalThis.HTMLRewriter = class { on() { return this; } transform(r) { return r; } };
const IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) Instagram", ANDROID = "Mozilla/5.0 (Linux; Android 16; Pixel 10) TikTok", MAC = "Mozilla/5.0 (Macintosh)";
const get = async (path, ua) => { const r = await worker.fetch(new Request("https://promovote.com" + path, { headers: { "User-Agent": ua } }), { ASSETS: { fetch: async () => new Response("asset", { status: 404 }) } }, {}); return [r, await r.text()]; };

test("only known sources pass, anything else is direct and never reaches the page", async () => {
  assert.deepEqual(["ig", "Instagram", "tiktok", "x", "", null, "constructor", '"><script>'].map(linkSource), ["ig", "ig", "tiktok", "x", "direct", "direct", "direct", "direct"]);
  const [, html] = await get("/links?from=" + encodeURIComponent('"><script>alert(1)</script>'), MAC);
  assert.ok(!html.includes("alert(1)")); assert.match(html, /ct=links-direct/);
});

test("the source goes into both stores' links", async () => {
  const [r, html] = await get("/links?from=ig&fbclid=abc", MAC);
  assert.equal(r.status, 200); assert.match(r.headers.get("Cache-Control"), /private/); assert.ok(r.headers.get("Content-Security-Policy"));
  assert.equal(r.headers.get("Set-Cookie"), null);
  assert.equal(html.match(/ct=links-ig/g).length, LINK_APPS.filter((a) => a.apple).length);
  assert.equal(html.match(/utm_source%3Dig/g).length, LINK_APPS.filter((a) => a.google).length);
  assert.equal(new URL(googleLink("a.b", "tiktok")).searchParams.get("referrer"), "utm_source=tiktok&utm_medium=social&utm_campaign=links");
});

test("iPhone sees no Google Play link, Android no App Store link", async () => {
  const [, ios] = await get("/links?from=ig", IOS), [, android] = await get("/links?from=tiktok", ANDROID);
  assert.ok(!ios.includes("play.google.com") && ios.includes("apps.apple.com")); assert.ok(!android.includes("apps.apple.com") && android.includes("play.google.com"));
  assert.ok(ios.indexOf("<h2>Dropolis") > ios.indexOf("<h2>Poleris"), "no button on iPhone, so it is last");
  assert.match(ios, /On Android only for now/); assert.doesNotMatch(android, /On Android only/);
  assert.equal(deviceOf(MAC), "other");
});

test("other addresses under /links are not this page", async () => {
  assert.equal((await get("/links/", MAC))[0].status, 200); assert.equal((await get("/links/ig", MAC))[0].status, 404);
  assert.ok(!/[\u2013\u2014]/.test(linksPage("ig", "other")));
});

test("admin table: visitors and taps per source", () => {
  const s = linkStats([{ k: "/links/ig", n: 10 }, { k: "/links/ig/tap/dovelet/ios", n: 2 }, { k: "/links/ig/tap/dovelet/android", n: 1 }, { k: "/links/x", n: 12 }, { k: "/links/ig/tap/<b>/ios", n: 9 }]);
  assert.deepEqual(s, [{ from: "x", visitors: 12, taps: 0, apps: {} }, { from: "ig", visitors: 10, taps: 3, apps: { Dovelet: 3 } }]);
});
