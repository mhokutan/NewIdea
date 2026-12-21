// Invite landing page and app link files (invite audit of 21 Dec, D3, D6, D7). Pure functions, no wrangler:
//   node --test services/dropolis/test/invite-page.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { invitePage, wellKnown, isWellKnown, pickLang, pickDevice } from "../src/invitePage.js";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36";
const req = (path, ua, lang = "en-US") => new Request(`https://dropolis.promovote.com${path}`, { headers: { "User-Agent": ua, "Accept-Language": lang } });
const page = async (code, ua, lang, env) => (await invitePage(code, req(`/i/${code}`, ua, lang), env).text());

test("the page names the real path in the game, not 'Friends'", async () => {
  const html = await page("ABCD234", IPHONE);
  assert.match(html, /<b>Settings<\/b> › <b>Invite friends<\/b> › <b>Got a code from a friend\?<\/b>/);
  assert.doesNotMatch(html, /in Friends/);
  assert.match(html, /Already playing\?/);
});

test("six languages, in the game's own words, chosen from Accept-Language or ?lang", async () => {
  assert.match(await page("ABCD234", ANDROID, "tr-TR,tr;q=0.9"), /<b>Ayarlar<\/b> › <b>Arkadaşlarını davet et<\/b> › <b>Arkadaşından kod mu aldın\?<\/b>/);
  assert.match(await page("ABCD234", ANDROID, "de"), /<b>Einstellungen<\/b> › <b>Freunde einladen<\/b>/);
  for (const l of ["es", "fr", "pt"]) assert.match(await page("ABCD234", ANDROID, l), new RegExp(`<html lang="${l}">`));
  assert.equal(pickLang(new URL("https://x/i/A?lang=fr"), "de"), "fr");
  assert.equal(pickLang(new URL("https://x/i/A"), "ja, ko"), "en");
});

test("one store button per device, both on a computer; the Play link carries the code", async () => {
  const ios = await page("ABCD234", IPHONE), android = await page("ABCD234", ANDROID), desk = await page("ABCD234", DESKTOP);
  assert.match(ios, /apps\.apple\.com/); assert.doesNotMatch(ios, /play\.google\.com/);
  assert.match(android, /play\.google\.com[^"]*referrer=code%3DABCD234/); assert.doesNotMatch(android, /apps\.apple\.com\/app/);
  assert.match(desk, /apps\.apple\.com/); assert.match(desk, /play\.google\.com/);
  assert.equal(pickDevice(IPHONE), "ios"); assert.equal(pickDevice(ANDROID), "android"); assert.equal(pickDevice(DESKTOP), "other");
});

test("store buttons copy the code; a fallback when the clipboard is blocked", async () => {
  const html = await page("ABCD234", IPHONE);
  assert.match(html, /data-copy/);
  assert.match(html, /execCommand\("copy"\)/);
  assert.match(html, /hold the code to copy it/);
  assert.match(html, /user-select:all/);
});

test("Safari smart app banner only once the iPhone version is live (IOS_LIVE)", async () => {
  assert.doesNotMatch(await page("ABCD234", IPHONE), /apple-itunes-app/);
  assert.match(await page("ABCD234", IPHONE, "en", { IOS_LIVE: "1" }), /<meta name="apple-itunes-app" content="app-id=6829947695, app-argument=https:\/\/dropolis\.promovote\.com\/i\/ABCD234">/);
  // until then an iPhone visitor is told the App Store page may not open yet
  assert.match(await page("ABCD234", IPHONE), /on its way/);
  assert.doesNotMatch(await page("ABCD234", IPHONE, "en", { IOS_LIVE: "1" }), /on its way/);
});

test("Open Graph: type, url, title, description; image only when OG_IMAGE_URL is set", async () => {
  const html = await page("ABCD234", DESKTOP);
  for (const p of ["og:type", "og:url", "og:title", "og:description", "og:site_name"]) assert.match(html, new RegExp(`property="${p}"`));
  assert.doesNotMatch(html, /og:image/);
  assert.match(await page("ABCD234", DESKTOP, "en", { OG_IMAGE_URL: "https://promovote.com/x.png" }), /og:image" content="https:\/\/promovote\.com\/x\.png"/);
});

test("a bad code shows no code and no copy button, and nothing is injected", async () => {
  const html = await invitePage("<SCRIPT>", req("/i/x", DESKTOP)).text();
  assert.doesNotMatch(html, /id="c"/); assert.doesNotMatch(html, /<SCRIPT>/); assert.doesNotMatch(html, /<script>/);
});

test("well-known paths answer JSON, never the HTML page; 404 JSON until the owner's facts are set", async () => {
  for (const p of ["/.well-known/apple-app-site-association", "/apple-app-site-association", "/.well-known/assetlinks.json", "/.well-known/other"]) {
    assert.equal(isWellKnown(p), true);
    const r = wellKnown(p, {});
    assert.equal(r.status, 404); assert.equal(r.headers.get("Content-Type"), "application/json");
  }
  const aasa = wellKnown("/.well-known/apple-app-site-association", { APPLE_TEAM_ID: "ABCDE12345" });
  assert.equal(aasa.status, 200);
  assert.deepEqual(await aasa.json(), { applinks: { details: [{ appIDs: ["ABCDE12345.com.promovote.dropolis"], components: [{ "/": "/i/*", comment: "friend invite" }] }] } });
  const fp = Array.from({ length: 32 }, () => "AB").join(":");
  const links = wellKnown("/.well-known/assetlinks.json", { ANDROID_SHA256: `${fp}, bad` });
  assert.equal(links.status, 200);
  assert.deepEqual((await links.json())[0].target.sha256_cert_fingerprints, [fp]);
  // a wrong Team ID is not served
  assert.equal(wellKnown("/.well-known/apple-app-site-association", { APPLE_TEAM_ID: "short" }).status, 404);
});

test("Turkish page says elmas like the game, never taş", async () => {
  const src = (await import("node:fs")).readFileSync(new URL("../src/invitePage.js", import.meta.url), "utf8");
  assert.match(src, /10 bedava elmas/);
  assert.ok(!/bedava taş/.test(src));
});
