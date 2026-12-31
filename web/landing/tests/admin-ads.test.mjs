// Run: node --test tests/admin-ads.test.mjs   Ad revenue of all apps in one place. Made-up numbers, no network.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { ADIM, BOZ, cacheClear, env } from "../yerel/veri.mjs";
import { APPS } from "../src/admin-apps.js";
import { adRevenue, adSum, ourApp } from "../src/ads-data.js";
import { adCard, adsHtml } from "../src/admin-ads.js";
import worker from "../src/index.js";

console.error = () => {};
const NOW = Date.parse("2026-12-20T15:00:00Z"), plain = (h) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const page = async (E, p) => (await worker.fetch(new Request("https://promovote.com" + p, { headers: { Authorization: "Basic " + btoa("admin:yerel") } }), E, {})).text();
const block = async (E, p, k) => Object.assign({}, ...(await page(E, p)).trim().split("\n").map((l) => JSON.parse(l).h || {}))[k];
beforeEach(() => { cacheClear(); ADIM.calls.length = 0; Object.assign(BOZ, { feed: {}, api: 0, sakin: false, hang: {}, lp: 0, lpApp: 0, lpList: 0 }); });

const rec = (appKey, bundleId, o = {}) => ({ appKey, appName: "Kayıt " + appKey, bundleId, platform: "Android", appStatus: "active", ...o }), row = (date, appKey, revenue, impressions = 100) => ({ date, appKey, revenue, impressions });
const LIST = [rec("a1", "com.mhokutan.haulingempire"), rec("a2", "6815224121", { platform: "iOS" }), rec("a3", "com.mhokutan.cakelane"), rec("a4", "com.ornek.x", { appName: "Cake Lane" }), rec("a5", "unknown", { appName: "Temp 1", appStatus: "temp" })];
const ROWS = [row("2026-12-10", "a1", 4), row("2026-12-10", "a2", 1), row("2026-12-12", "a1", 2), row("2026-12-12", "a3", 3), row("2026-12-18", "a4", 0.5), row("2026-12-18", "a5", 0.25)];
const src = ({ rows = ROWS, total, list = LIST, listOk = true, lp = true, unity = [{ timestamp: "2026-12-18T00:00:00Z", revenue_sum: "9", view_count: "10" }], first = null } = {}) => {
  const asked = [], days = total || [...new Set(rows.map((r) => r.date))].map((date) => ({ date, revenue: rows.filter((r) => r.date === date).reduce((t, r) => t + (r.revenue ?? NaN), 0), impressions: 100 }));
  return { asked, levelPlayStats: async (_, q) => { asked.push(q.split("breakdowns=")[1]); if (!lp) return { ok: false, reason: "http_500" }; if (first && q.endsWith("date,app")) return { ok: false, reason: first }; return { ok: true, at: "2026-12-20T14:50:00Z", rows: q.endsWith("=date") ? days : rows }; },
    levelPlayApps: async () => (listOk ? { ok: true, rows: list } : { ok: false, reason: "http_500" }), unityStats: async () => { asked.push("unity"); return unity ? { ok: true, rows: unity } : { ok: false, reason: "no_key" }; } };
};
const read = (o, e = {}) => { const s = src(o); return adRevenue(e, s, APPS, NOW).then((ad) => ({ ad, asked: s.asked })); };
const at = (days, d) => days.find((x) => x.d === d);

test("the total is LevelPlay alone: Unity is not asked, let alone added", async () => {
  const { ad, asked } = await read(); assert.equal(ad.src, "LevelPlay"); assert.equal(adSum(ad.days, ad.from, ad.end).v, 10.75); assert.ok(!asked.includes("unity"));
});
test("apps are found by bundle id or App Store number, never by name; both platforms make one row; test records stand apart", async () => {
  const { ad } = await read(); assert.deepEqual(ad.apps.map((g) => [g.id, adSum(g.days, ad.from, ad.end).v]).sort(), [["cakelane", 3], ["haulingempire", 7], ["lp:a4", 0.5], ["lp:a5", 0.25]]);
  const other = ad.apps.find((g) => !g.app && !g.test); assert.equal(other.name, "Cake Lane"); assert.equal(adSum(other.days, ad.from, ad.end).v, 0.5, "same name, other app: not mixed in");
  const he = ad.apps.find((g) => g.id === "haulingempire"); assert.deepEqual(Object.keys(he.os).sort(), ["android", "ios"]); assert.equal(adSum(he.os.ios, ad.from, ad.end).v, 1); assert.ok(ad.apps.find((g) => g.name === "Temp 1").test);
  assert.equal(ourApp({ appKey: "zz", bundleId: "unknown" }, APPS), null); assert.equal((await read({}, { LEVELPLAY_APP_MAP: "A4=slidelow" })).ad.apps.find((g) => g.id === "slidelow").name, "Slidelow");
});
test("0 is not 'no data': before the first day, between days, late and unreadable days", async () => {
  const { ad } = await read({ rows: [...ROWS, row("2026-12-14", "a1", null)] });
  assert.deepEqual(["2026-12-09", "2026-12-11", "2026-12-14", "2026-12-19"].map((d) => [at(ad.days, d).usd, at(ad.days, d).why]), [[null, "before"], [0, null], [null, "bad"], [null, "late"]]);
  const cake = ad.apps.find((g) => g.id === "cakelane"); assert.equal(at(cake.days, "2026-12-11").why, "before"); assert.equal(at(cake.days, "2026-12-13").usd, 0);
  assert.match(plain(adCard(ad, NOW)), /yok dün rapor daha gelmedi/); assert.doesNotMatch(plain(adCard(ad, NOW)), /\$0,00/);
  const old = (await read({ rows: [row("2026-12-01", "a1", 1)] })).ad; assert.equal(at(old.days, "2026-12-10").usd, 0, "no rows for weeks: the ads really made nothing");
});
test("the other name of the app split is tried when LevelPlay refuses the first; without a split the total still stands", async () => {
  const { ad, asked } = await read({ first: "http_400" }); assert.deepEqual(asked.filter((x) => x.includes(",")), ["date,app", "date,appKey"]); assert.ok(ad.apps.length);
  const no = (await read({ first: "http_500" })).ad; assert.equal(no.apps, null); assert.match(plain(adsHtml(no, { now: NOW })), /Oyunlara göre ayrım okunamadı\. Toplam doğru.*\$10,75/);
  const blind = (await read({ rows: [{ date: "2026-12-10", revenue: 1, impressions: 1 }] })).ad; assert.equal(blind.apps, null); assert.equal(blind.why, "split");
});
test("LevelPlay down: Unity alone and it says so; both down: words, no dollar", async () => {
  const { ad } = await read({ lp: false }); assert.equal(ad.src, "Unity"); assert.equal(adSum(ad.days, ad.from, ad.end).v, 9);
  for (const h of [adCard(ad, NOW), adsHtml(ad, { now: NOW })]) assert.match(plain(h), /LevelPlay okunamadı, yedek olarak yalnız Unity Ads/);
  const none = (await read({ lp: false, unity: null })).ad; for (const h of [adCard(none, NOW), adsHtml(none, { now: NOW })]) { assert.match(h, /okunamadı/); assert.doesNotMatch(h, /\$/); }
});
test("nothing is dropped in silence: other apps, a gap between total and rows, more money at Unity, a missing app list", async () => {
  const { ad } = await read(); let h = plain(adsHtml(ad, { now: NOW, extra: { net: { ok: true, rows: [{ networkName: "UnityAds", revenue: 5, impressions: 10 }] }, country: { ok: false }, unity: { ok: true, rows: [{ revenue_sum: "20" }] } } }));
  assert.match(h, /Diğer Cake Lane/); assert.match(h, /Test kayıtları Temp 1/); assert.match(h, /Unity bu aralıkta \$20,00 diyor.*toplama eklenmedi/); assert.match(h, /30 günde toplam [^$]*\$[\d,]+ \$10,75/); assert.match(h, /Ülkeler okunamadı/); assert.match(h, /Tahmini gelir, ödeme değil.*Günler UTC, son güncelleme 20 Ara/);
  const gap = (await read({ total: [{ date: "2026-12-10", revenue: 30, impressions: 1 }, { date: "2026-12-18", revenue: 1, impressions: 1 }] })).ad; assert.match(plain(adsHtml(gap, { now: NOW })), /arasında \$20,25 fark var/);
  const l = (await read({ listOk: false })).ad; assert.match(plain(adsHtml(l, { now: NOW })), /uygulama listesi okunamadı/); assert.equal(adSum(l.days, l.from, l.end).v, 10.75);
  const x = (await read({ list: [rec("a1", "x", { appName: "<img src=x>" })] })).ad; assert.ok(!adsHtml(x, { now: NOW }).includes("<img"));
});
test("in the panel: home card, page and app page agree; apps without ads take no row", async () => {
  const E = env(), home = await block(E, "/admin/ozet.ndjson", "reklam"), h = await page(E, "/admin/unity-ads"), week = plain(home).match(/(\$[\d,.]+) son 7 gün/)[1];
  assert.match(home, /href="\/admin\/unity-ads"/); assert.ok(plain(h).includes(week + " son 7 gün")); for (const n of ["Hauling Empire", "Cake Lane", "Slidelow", "Örnek Oyun", "Deneme test"]) assert.ok(h.includes(n), n);
  const list = h.slice(h.indexOf('class="p-head"')); for (const n of ["Poleris", "Dovelet"]) assert.ok(!list.includes(n), n);
  assert.match(plain(await block(E, "/admin/ozet.ndjson?v=app&a=cakelane", "para")), /Günlük reklam geliri \(LevelPlay\).*30 günde reklam \$/); assert.match(await block(E, "/admin/ozet.ndjson?v=app&a=poleris", "para"), /reklam geliri ölçülmüyor/);
  assert.match(plain(await block(E, "/admin/ozet.ndjson", "para")), /LevelPlay, bütün oyunlar/);
});
test("in the panel: a failing LevelPlay never shows as $0", async () => {
  BOZ.lp = BOZ.lpApp = 500; const E = env(), h = await block(E, "/admin/ozet.ndjson", "reklam"); assert.match(h, /okunamadı/); assert.doesNotMatch(h, /\$/); assert.match(await block(E, "/admin/ozet.ndjson?v=app&a=haulingempire", "para"), /Reklam geliri okunamadı/);
});
test("the detailed status page names the ad row for all games, as plain text", async () => { const h = await page(env(), "/admin/durum"); assert.match(h, /<span>Reklam geliri, bütün oyunlar \(7 gün\)<\/span>/); assert.doesNotMatch(h, /&lt;a href/); });
