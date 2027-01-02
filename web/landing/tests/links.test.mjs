// Run: node --test tests/links.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_LINK_APPS, card, deviceOf, googleLink, LINK_APPS, linksPage, linkSource, linkStats } from "../src/links.js";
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
  assert.ok(ios.indexOf("<h2>Cake Lane") > ios.indexOf("<h2>Poleris"), "no button on iPhone, so it is last");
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

test("order: Hauling Empire, new games, the rest; a game that is in no store is not on the page", async () => {
  const [, html] = await get("/links?from=yt", ANDROID), at = (n) => html.indexOf("<h2>" + n);
  const l = ["Hauling Empire", "Cake Lane", "Slidelow", "Other Left", "Sneaky Mug", "WillHype", "Dropolis", "Dovelet", "Poleris"].map(at); assert.ok(l.every((x) => x > 0)); assert.deepEqual(l, [...l].sort((a, b) => a - b));
  for (const a of ALL_LINK_APPS) assert.equal(at(a.name) > 0, !!(a.apple || a.google), a.name);
  assert.match(html, /id=com\.mhokutan\.cakelane&amp;referrer=utm_source%3Dyt/);
  assert.match(html, /id=com\.mhokutan\.otherleft&amp;referrer=utm_source%3Dyt/); assert.match(html, /id=com\.mhokutan\.sneakymug&amp;referrer/);
  const [, ios] = await get("/links?from=yt", IOS); assert.match(ios, /<h2>Other Left/); assert.ok(!ios.includes("com.mhokutan.otherleft"), "no Google address on iPhone");
});

test("YouTube button: only a real channel address, on every phone, and its taps are counted", () => {
  const app = { id: "x", name: "X", icon: "/x", line: "x", apple: "1", google: "a.b" }, url = "https://www.youtube.com/@some.channel";
  for (const d of ["ios", "android", "other"]) assert.match(card({ ...app, youtube: url }, "yt", d), /href="https:\/\/www\.youtube\.com\/@some\.channel" data-tap="x\/youtube" aria-label="X on YouTube"/);
  for (const bad of [undefined, "", "javascript:alert(1)", "https://evil.example/@some", url + '"><script>']) assert.doesNotMatch(card({ ...app, youtube: bad }, "yt", "ios"), /class="yt"/);
  assert.deepEqual(linkStats([{ k: "/links/yt/tap/dovelet/youtube", n: 2 }]), [{ from: "yt", visitors: 0, taps: 2, apps: { Dovelet: 2 } }]);
});
