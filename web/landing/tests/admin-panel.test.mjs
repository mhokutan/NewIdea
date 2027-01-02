// Run: node --test tests/admin-panel.test.mjs   Rules and pages of the admin panel v2, made-up data only, no network.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { ADIM, BOZ, cacheClear, env, day } from "../yerel/veri.mjs";
import { APPS, appPages, appOf, inStore, placeOf } from "../src/admin-apps.js";
import { addDays, dayTotal, dollars, diffOf, dlPlan, dlSum, dlTake, lightOf, nyDay, nyTime, trendOf, windowOf, partSum, yesterday, storeLast, newer } from "../src/admin-calc.js";
import { readPromovote, regionsNow } from "../src/admin-data.js";
import { RETRY, productFeed } from "../src/admin-feeds.js";
import { PART, dayValue, handlePanel, bars, nowHtml, salesHtml, spark } from "../src/admin-panel.js";
import worker from "../src/index.js";

RETRY.waitMs = 5;
const quiet = console.error; console.error = () => {};
process.on("exit", () => { console.error = quiet; });
const AUTH = "Basic " + btoa("admin:yerel");
const get = (E, path, init = {}) => worker.fetch(new Request("https://promovote.com" + path, { ...init, headers: { Authorization: AUTH, ...init.headers } }), E, {});
const text = async (E, p, i) => (await get(E, p, i)).text();
const lines = async (E, p) => (await text(E, p)).trim().split("\n").map((l) => JSON.parse(l));
const merged = async (E, p) => Object.assign({}, ...(await lines(E, p)).map((l) => l.h || {}));
const plain = (h) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
beforeEach(() => { cacheClear(); ADIM.calls.length = 0; ADIM.posts.length = 0; Object.assign(BOZ, { feed: {}, api: 0, sakin: false, hang: {}, crash: undefined }); });

const END = "2026-12-23", mk = (vals, key = "active") => vals.map((v, i) => ({ d: addDays(END, i - vals.length + 1), [key]: v }));

test("trend: up, down, same, few, missing, never measured", () => {
  const t = (a, b) => trendOf(mk([...Array(7).fill(a), ...Array(7).fill(b)]), END);
  assert.deepEqual([t(10, 12).kind, t(10, 12).text], ["up", "%20 arttı"]);
  assert.deepEqual([t(10, 6).kind, t(10, 6).text], ["down", "%40 düştü"]);
  assert.equal(t(100, 109).kind, "same"); assert.equal(t(100, 91).kind, "same");
  assert.equal(t(1, 10).kind, "few", "a small app never gets a percentage"); assert.equal(t(1, 10).pct, null);
  assert.equal(t(0, 0).kind, "few");
  const gap = mk(Array(14).fill(10)); gap[3].active = null;
  assert.equal(trendOf(gap, END).kind, "gap", "a missing day is not a fall");
  assert.equal(trendOf(mk(Array(9).fill(10)), END).kind, "gap");
  assert.equal(trendOf([], END).kind, "none");
});
test("the running day is never counted as a finished one", () => {
  const d = [...mk(Array(14).fill(10)), { d: "2026-12-24", active: 2, partial: true }];
  assert.equal(trendOf(d, END).now, 70);
  assert.equal(windowOf([{ d: END, active: 4, partial: true }], "active", END, 1)[0].v, null);
  assert.match(dayValue([{ d: "2026-12-22", active: 5 }, { d: END, active: 1, partial: true }], "active", END).late, /23 Ara henüz gelmedi, son gün 22 Ara: 5/);
});
test("yesterday follows New York, also around midnight and the clock changes", () => {
  const y = (s) => yesterday(Date.parse(s));
  assert.equal(y("2026-12-24T04:59:00Z"), "2026-12-22"); assert.equal(y("2026-12-24T05:01:00Z"), "2026-12-23");
  assert.equal(y("2026-07-10T03:59:00Z"), "2026-07-08"); assert.equal(y("2026-07-10T04:01:00Z"), "2026-07-09");
  assert.equal(y("2026-11-01T05:30:00Z"), "2026-10-31"); assert.equal(y("2026-11-02T04:30:00Z"), "2026-10-31"); assert.equal(y("2026-03-08T07:30:00Z"), "2026-03-07");
  assert.equal(nyDay(Date.parse("2027-01-01T03:00:00Z")), "2026-12-31");
  assert.equal(nyTime("2026-12-24 02:30:00"), "23 Ara 21:30", "database time without a mark is UTC"); assert.equal(nyTime(null), ""); assert.equal(nyTime("bozuk"), "");
});
test("missing is not zero, a real zero stays zero", () => {
  assert.deepEqual(dayValue([{ d: END, usd: 0 }], "usd", END, String), { html: "0", late: "" });
  assert.deepEqual(dayValue([{ d: END, usd: null }], "usd", END), { html: null, late: "" });
  assert.deepEqual(partSum([{ v: null }, { v: null }]), { v: null, missing: 2 }); assert.deepEqual(partSum([{ v: 0 }, { v: null }]), { v: 0, missing: 1 });
  assert.match(bars([{ d: END, v: null }], { title: "Oyuncu" }), /ölçüm yok/);
  const b = bars([{ d: addDays(END, -1), v: null }, { d: END, v: 0 }], { title: "Oyuncu" });
  assert.match(b, /22 Ara: ölçülmedi" class="gap"/); assert.match(b, /23 Ara: 0"><u style="height:0%"/);
  assert.equal(spark([{ v: null }, { v: 3 }], "x").includes("svg"), false);
});
const HE = appOf("haulingempire"), ok = (o = {}) => ({ ok: true, staleMin: null, failed: [], health: {}, ...o });
test("traffic light: the worst signal wins and says why", () => {
  const lv = (s, t, a = HE) => lightOf(a, s, t).lv;
  assert.equal(lv(ok()), "g"); assert.equal(lv(ok({ health: { crash_free_sessions_7d: 0.995 } })), "g");
  assert.equal(lv(ok({ health: { crash_free_sessions_7d: 0.98 } })), "y"); assert.equal(lv(ok({ health: { crash_free_sessions_7d: 0.96 } })), "r");
  assert.equal(lv(ok({ health: { incidents_open: 1 } })), "y"); assert.equal(lv(ok({ health: { incidents_open: 3 } })), "r");
  assert.equal(lv(ok({ staleMin: 40 })), "y"); assert.match(lightOf(HE, ok({ staleMin: 40 })).why[0][1], /40 dk önceki veri/);
  assert.equal(lv(ok({ failed: ["online"] })), "y"); assert.equal(lv(ok({ health: { cron_failures_24h: ["a"] } })), "y"); assert.equal(lv(ok({ health: { alerts_unsent: 2 } })), "y");
  assert.equal(lv(ok(), { kind: "down", pct: -30 }), "y"); assert.equal(lv(ok(), { kind: "down", pct: -29 }), "g");
  assert.equal(lv({ ok: false, reason: "http_502" }), "r"); assert.equal(lv({ ok: false, reason: "no_key" }), "n");
  assert.equal(lv(null, null, { live: false }), "n");
  assert.equal(lv(ok({ health: { crash_free_sessions_7d: 0.5 } }), null, appOf("poleris")), "g", "an app without crash measuring is not judged by it");
  const both = lightOf(HE, ok({ staleMin: 5, health: { incidents_open: 4 } })); assert.equal(both.lv, "r"); assert.equal(both.why[0][0], "r"); assert.equal(both.why.length, 2);
});
test("a store the app is not in is never shown", () => {
  const rows = [{ product_id: "dropolis", source: "app_store", date: END, value: 0 }, { product_id: "dropolis", source: "google_play", date: "2026-12-19", value: 0 }];
  const one = APPS.map((a) => (a.id === "dropolis" ? { ...a, stores: { google: a.stores.google } } : a)), d = appOf("dropolis", one);
  assert.deepEqual(storeLast(d, rows), { google: { d: "2026-12-19", v: 0 } });
  assert.equal(inStore("dropolis", "app_store", one), false); assert.ok(!appPages(d).some(([h]) => h.includes("app-store")));
  assert.equal(inStore("dropolis", "app_store"), true, "on the App Store since 2026-12-29"); assert.ok(appPages(appOf("dropolis")).some(([h]) => h.includes("app-store")));
  assert.equal(storeLast(HE, []).apple, null);
  assert.ok(newer("1.10.0", "1.9.9")); assert.ok(!newer("1.1.0", "1.1"));
});

test("feed: 5xx and no answer are tried twice, 401 and 429 once, then the backup", async () => {
  const E = env(), real = globalThis.fetch, run = async (list) => { let n = 0; globalThis.fetch = async () => { const x = list[Math.min(n++, list.length - 1)]; if (x === "x") throw new Error("ag"); return x === 200 ? Response.json({ iyi: 1 }) : new Response("", { status: x }); }; const r = await productFeed(E, "poleris", "q=" + list.join("-"), 300); globalThis.fetch = real; return { n, r }; };
  let t = await run([502, 200]); assert.equal(t.n, 2); assert.equal(t.r.ok, true); assert.equal(t.r.staleMin, undefined);
  t = await run([503]); assert.equal(t.n, 2); assert.deepEqual(t.r, { ok: false, reason: "http_503" });
  t = await run(["x", 200]); assert.equal(t.n, 2); assert.equal(t.r.ok, true);
  for (const c of [401, 403, 404, 429]) { t = await run([c]); assert.equal(t.n, 1, String(c)); assert.equal(t.r.reason, "http_" + c); }
  t = await run([200]); assert.equal(t.n, 1); t = await run([200]); assert.equal(t.n, 0, "fresh cache");
  await caches.default.delete({ url: "https://promovote.com/__cache/feed-v1-poleris-" + encodeURIComponent("q=200") });
  globalThis.fetch = async () => new Response("", { status: 502 }); const b = await productFeed(E, "poleris", "q=200", 300); globalThis.fetch = real;
  assert.equal(b.ok, true); assert.equal(b.staleMin, 0); assert.equal(b.reason, "http_502");
});

test("home: the skeleton asks no source, the stream brings every block", async () => {
  const E = env(), h = await text(E, "/admin");
  assert.equal(ADIM.calls.length, 0, "the first page waits for nothing");
  assert.match(h, /data-src="\/admin\/ozet\.ndjson"/); assert.equal((h.match(/class="on"/g) || []).length, 1);
  const L = await lines(E, "/admin/ozet.ndjson"), all = Object.assign({}, ...L.map((l) => l.h || {}));
  assert.ok(L[0].start && L.at(-1).end);
  for (const [, k] of h.matchAll(/data-k="([^"]+)"/g)) assert.ok(k in all, k + " gets a value");
  assert.match(plain(all.bekleyen), /1 onay kartı: Hauling Empire.*2 video onay bekliyor.*1 oyuncu şikayeti, Hauling Empire.*8 kullanıcı şikayeti, PromoVote.*Hepsini gör \(6 konu\) 3 yorum cevap bekliyor, Hauling Empire\. 1 yeni mesaj, PromoVote/);
  assert.ok(all["app-dropolis"].includes("App Store"), "Dropolis is in both stores since 2026-12-29"); assert.match(plain(all["app-promovote"]), /yok yeni, dün yok satış, dün/);
  assert.match(plain(all.para), /Tutar gelmiyor: Poleris, PromoVote/);
  assert.doesNotMatch(plain(JSON.stringify(all)), /undefined|NaN|\[object/);
});
test("totals: a missing app leaves no total, an app that never measures is not missing", () => {
  const apps = APPS.filter((a) => a.live), by = new Map(apps.map((a) => [a.id, { ok: true, days: [{ d: END, active: 10, fresh: a.id === "promovote" ? null : 2, usd: a.stats?.money === "usd" || a.id === "dropolis" ? 1.5 : null, approx: a.id === "lovelet" }] }]));
  assert.deepEqual([dayTotal(apps, by, "active", END).v, dayTotal(apps, by, "fresh", END).v, dayTotal(apps, by, "usd", END).v, dayTotal(apps, by, "usd", END).approx], [50, 8, 4.5, true]);
  by.set("poleris", { ok: false, days: [] }); let t = dayTotal(apps, by, "active", END); assert.deepEqual([t.v, t.part, t.missing], [null, 40, ["Poleris"]]); assert.equal(dayTotal(apps, by, "usd", END).v, 4.5, "Poleris never sends amounts");
  by.set("poleris", undefined); t = dayTotal(apps, by, "active", END); assert.deepEqual([t.v, t.out], [null, ["Poleris"]]);
  by.set("poleris", { ok: true, days: [{ d: END, active: 3, partial: true }] }); assert.equal(dayTotal(apps, by, "active", END).v, null, "a running day is not a finished one");
});
test("sales: a sale of this evening shows at once, Apple and Google apart; an app that is out or down never hides the others", () => {
  const apps = APPS.filter((x) => x.live && x.stats), S = { yest: END }, by = (n) => ({ apple: 1.99 * n, google: 0, appleN: n, googleN: 0 });
  const mk = (usd, units, extra = [{ d: addDays(END, 1), partial: true, usd, units: 0 }]) => ({ ok: true, days: [...Array.from({ length: 30 }, (_, i) => ({ d: addDays(END, i - 29), partial: false, usd, units: usd === null ? units : 0 })), ...extra] });
  const got = Object.fromEntries(apps.map((x) => ["app:" + x.id, x.id === "poleris" ? mk(null, 1) : x.id === "promovote" ? { ok: true, days: [] } : mk(0, 0)]));
  got["app:haulingempire"] = { ...mk(0, 0, [{ d: addDays(END, 1), partial: false, usd: 0, units: 0, by: by(0) }, { d: addDays(END, 2), partial: true, usd: 1.99, units: 1, by: by(1) }]), products: [{ product_id: "noads_monthly", store: "apple", count: 1 }] }; // the running UTC day, after 19:00 in New York
  let h = plain(salesHtml(S, apps, got)); assert.match(h, /^ ?\$1[.,]99 bugün, 1 satış Dün \$0[^ ]* 7 gün \$1[.,]99 30 gün \$1[.,]99 Apple \$1[.,]99 1 satış, 30 gün Google \$0/); assert.match(h, /Hauling Empire \$1[.,]99/); assert.match(h, /Poleris 29 adet/); assert.match(h, /Reklamsız, aylık 1 adet ?Apple/); assert.match(h, /Satış bilgisi gelmeyen: PromoVote/);
  const { "app:dropolis": gone, ...rest } = got; h = plain(salesHtml(S, apps, rest)); assert.ok(gone); assert.match(h, /^ ?\$1[.,]99 bugün/); assert.match(h, /Bekleniyor: Dropolis/);
  h = plain(salesHtml(S, apps, { ...got, "app:haulingempire": { ok: false, days: [] } })); assert.match(h, /Okunamadı, toplama girmedi: Hauling Empire/); assert.doesNotMatch(h, /undefined|NaN/);
  assert.doesNotMatch(plain(salesHtml(S, apps, {})), /\$/, "nothing came yet: no 0");
});
test("online now: people of every app that counts them, first on the page; an app that did not answer is named, never a 0", () => {
  const apps = APPS.filter((x) => x.live && x.stats), got = Object.fromEntries(apps.map((x) => ["app:" + x.id, { ok: true, staleMin: null, days: [], now: ["promovote", "poleris"].includes(x.id) ? null : x.id === "haulingempire" ? 8 : 1 }]));
  let h = plain(nowHtml(apps, got)); assert.match(h, new RegExp(`^ ?${8 + apps.length - 3} ?kişi şu an online Hauling Empire 8`)); assert.doesNotMatch(h, /PromoVote|Okunamadı/); assert.match(h, /ölçülmüyor: Poleris/, "never measured is not an error");
  assert.deepEqual(regionsNow([{ region: "eu" }, { region: "us" }, { region: "eu" }, { region: null }]), [["Avrupa", 2], ["ABD", 1], ["Bilinmiyor", 1]]); assert.equal(regionsNow([]), null);
  assert.match(plain(nowHtml(apps, { ...got, "app:haulingempire": { ok: true, staleMin: null, days: [], now: 4, regions: [["Avrupa", 3], ["ABD", 1]] } })), /Hauling Empire 4 ?Avrupa 3 ?ABD 1/);
  h = plain(nowHtml(apps, { ...got, "app:haulingempire": { ok: true, staleMin: 40, days: [], now: 8 } })); assert.match(h, /toplama girmedi: Hauling Empire/); assert.doesNotMatch(h, /Hauling Empire 8/);
  assert.match(plain(nowHtml(apps, Object.fromEntries(apps.map((x) => ["app:" + x.id, { ok: false, days: [] }])))), /Online sayısı okunamadı/);
  assert.doesNotMatch(plain(nowHtml(apps, {})), /\d/, "nothing came yet: no 0");
});
test("change of a big number: percentage from 20 up, below that the plain difference", () => {
  const d = (a, b) => diffOf(a, b, String); assert.equal(d(5, null), null); assert.equal(d(null, 5), null);
  assert.deepEqual([d(5, 3).text, d(3, 5).text, d(4, 4).text, d(120, 100).text, d(80, 100).text, d(105, 100).text], ["2 fazla", "2 az", "aynı", "%20 arttı", "%20 düştü", "aynı"]);
});
test("downloads: only days every store reported are added; old or absent stores are named, not counted as 0", () => {
  const he = appOf("haulingempire"), po = appOf("poleris"), rows = [], put = (p, k, from, to, v, skip) => { for (let d = from; d <= to; d = addDays(d, 1)) if (d !== skip) rows.push({ product_id: p, source: k, metric: k === "app_store" ? "downloads" : "installs", date: d, value: v }); };
  put("haulingempire", "app_store", "2026-11-20", "2026-12-22", 2); put("haulingempire", "google_play", "2026-11-20", "2026-12-19", 1, "2026-12-16"); put("poleris", "app_store", "2026-11-20", "2026-12-22", 5); put("poleris", "google_play", "2026-11-01", "2026-11-30", 9);
  const p = dlPlan([he, po], rows, END), days = dlTake(p, 7); assert.equal(p.end, "2026-12-19"); assert.deepEqual(p.out.map((o) => [o.app.id, o.k, o.last]), [["poleris", "google", "2026-11-30"]]);
  assert.equal(days.length, 7); assert.ok(!days.includes("2026-12-16")); assert.equal(days.at(-1), "2026-12-12");
  assert.deepEqual(dlSum(p, days), { v: 7 * 8, by: { apple: 49, google: 7 } }); assert.equal(dlSum(p, days, he).v + dlSum(p, days, po).v, dlSum(p, days).v, "the cards add up to the total");
  const none = dlPlan([he], [], END); assert.equal(none.end, null); assert.deepEqual(dlTake(none, 7), []); assert.equal(dlSum(none, []).v, null);
});
test("home: big totals first, honest when an app is slow or down; long values stay in one piece", async () => {
  const E = env(), h = await text(E, "/admin"); assert.ok(h.indexOf('data-k="uyari"') < h.indexOf('data-k="toplam"') && h.indexOf('data-k="toplam"') < h.indexOf('data-k="app-haulingempire"') && h.indexOf('data-k="app-promovote"') < h.indexOf('data-k="bekleyen"'));
  let a = await merged(E, "/admin/ozet.ndjson"); assert.match(plain(a.toplam), /^ ?\d+ oyuncu, kullanıcı .*\d+ indirme, 7 gün .*\d+ yeni kişi .*satış/); assert.match(plain(a.toplam), /indirme, 7 gün .*\d+ (\S+ )?ile \d+ \S+ \d+ \S+ eksik/); assert.match(plain(a.uyari), /6 iş seni bekliyor/);
  assert.match(plain((await merged(E, "/admin/ozet.ndjson?v=app&a=haulingempire")).ozet), /indirme, 30 gün .*indirme, toplam/);
  cacheClear(); BOZ.feed.haulingempire = 502; a = await merged(env(), "/admin/ozet.ndjson"); assert.match(plain(a.toplam), /yok oyuncu, kullanıcı Hauling Empire gelmedi, ötekiler \d+/); assert.match(plain(a.toplam), /yok satış Hauling Empire gelmedi/); assert.match(a.uyari, /a-r/); assert.match(plain(a.uyari), /1 sorun/);
  cacheClear(); BOZ.feed = {}; BOZ.crash = 0.98; a = await merged(env(), "/admin/ozet.ndjson"); assert.match(plain(a.uyari), /1 uyarı/); assert.match(plain((await merged(env(), "/admin/ozet.ndjson?v=bekleyen")).bozuk), /Çökme var/); BOZ.crash = undefined;
  cacheClear(); const N = env(); N.APPDB.raw.exec("delete from metrics_daily"); a = await merged(N, "/admin/ozet.ndjson"); assert.match(plain(a.toplam), /yok indirme, 7 gün/); assert.match(plain(a["app-dropolis"]), /Google rapor yok/);
  cacheClear(); PART.waitMs = 20; BOZ.hang.haulingempire = 500; const L = await timed(env(), "/admin/ozet.ndjson"); PART.waitMs = 400; const p = L.filter((l) => l.p?.toplam).map((l) => plain(l.p.toplam)); assert.ok(p.length); for (const t of p) assert.match(t, /oyuncu, kullanıcı Bekleniyor: .*Hauling Empire/);
});
test("one opening makes one feed call per app and never the heavy or odd day counts", async () => {
  const E = env(); await text(E, "/admin/ozet.ndjson");
  const c = ADIM.calls.filter((x) => x.includes("store-stats"));
  assert.equal(c.length, 3); assert.ok(c.every((x) => x.endsWith("feed=ops&days=30")));
  assert.equal(ADIM.calls.filter((x) => x.includes("reporting/v1")).length, 2, "the ad total and its split by app, once each");
  ADIM.calls.length = 0; await text(E, "/admin/ozet.ndjson"); assert.ok(ADIM.calls.every((x) => x === "d1"), "second opening uses the caches");
});
test("no player names, keys, person ids or message texts in the summary or its saved copy", async () => {
  const E = env(); const s = await text(E, "/admin/ozet.ndjson"), saved = await text(E, "/admin");
  for (const x of [s, saved, await text(E, "/admin/ozet.ndjson?v=bekleyen"), await text(E, "/admin/ozet.ndjson?v=app&a=promovote")]) assert.doesNotMatch(x, /ornek\d|Örnek Şirket|GIZLI|sahte|Örnek mesaj/);
  assert.match(saved, /data-saved="\d+ \S+ \d\d:\d\d" data-age="\d+"/); assert.match(saved, /1 onay kartı/);
});
test("a hanging source holds only its own blocks", async () => {
  BOZ.hang.poleris = 60; const E = env(), first = [];
  const r = await get(E, "/admin/ozet.ndjson"), rd = r.body.getReader(), dec = new TextDecoder(); let buf = "";
  for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value); }
  buf.trim().split("\n").forEach((l) => first.push(...Object.keys(JSON.parse(l).h || {})));
  assert.ok(first.indexOf("app-haulingempire") < first.indexOf("app-poleris")); assert.ok(first.indexOf("app-dropolis") < first.indexOf("app-poleris"));
});
// Reads the stream line by line with the time each line came.
const timed = async (E, p) => { const t0 = Date.now(), r = await get(E, p), rd = r.body.getReader(), dec = new TextDecoder(), out = []; let buf = ""; for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); const l = buf.split("\n"); buf = l.pop(); for (const x of l) out.push({ ms: Date.now() - t0, ...JSON.parse(x) }); } return out; };
test("one slow app: work rows, money and system come first, unfinished and marked as such", async () => {
  PART.waitMs = 20; BOZ.hang.poleris = 700; const L = await timed(env(), "/admin/ozet.ndjson"); PART.waitMs = 400;
  const early = (k) => L.filter((l) => l.p?.[k] && l.ms < 600).at(-1), last = (k) => L.find((l) => l.h?.[k] !== undefined);
  for (const k of ["bekleyen", "para", "sistem"]) { assert.ok(early(k), k + " has an early answer"); assert.match(plain(early(k).p[k]), /Bekleniyor: Poleris/); assert.ok(last(k).ms >= 700); assert.doesNotMatch(plain(last(k).h[k]), /Bekleniyor/); }
  assert.match(plain(early("bekleyen").p.bekleyen), /1 onay kartı.*2 video onay bekliyor/); assert.match(plain(last("bekleyen").h.bekleyen), /Poleris sunucusuna ulaşılamadı/);
  assert.match(plain(early("para").p.para), /Toplam/, "Poleris sends no amounts, so the total is complete"); assert.match(plain(early("sistem").p.sistem), /4 \/ 5/);
});
test("slow app with money: no total before it came; nothing waiting is never said early", async () => {
  PART.waitMs = 20; BOZ.sakin = true; BOZ.hang.haulingempire = 500; const E = env(); E.APPDB.raw.exec("delete from reports; update store_reviews set reply = 'x'");
  const L = await timed(E, "/admin/ozet.ndjson"); PART.waitMs = 400; const p = L.filter((l) => l.p);
  for (const l of p) { if (l.p.para) { assert.doesNotMatch(l.p.para, />Toplam</); assert.match(plain(l.p.para), /şu ana kadar gelenler/); } if (l.p.bekleyen) assert.doesNotMatch(l.p.bekleyen, /beklenen bir şey yok/); }
  assert.ok(p.some((l) => l.p.para) && p.some((l) => l.p.bekleyen));
});
test("page Bekleyen: a slow app holds only its own parts, the office is asked once", async () => {
  PART.waitMs = 20; BOZ.hang.poleris = 500; const L = await timed(env(), "/admin/ozet.ndjson?v=bekleyen"); PART.waitMs = 400;
  for (const k of ["evet", "video", "yorum", "mesaj", "diger"]) assert.ok(L.find((l) => l.h?.[k] !== undefined).ms < 450, k);
  assert.match(plain(L.find((l) => l.p?.sikayet).p.sikayet), /PromoVote: 8 açık şikayet/); assert.equal(ADIM.calls.filter((c) => c.includes("/v1/admin/office")).length, 1);
});
test("saved numbers: only of the same day, and a minute old at most when nothing is asked", async () => {
  const E = env(), key = { url: "https://promovote.com/__cache/panel-v2-ozet" }; await text(E, "/admin/ozet.ndjson");
  const s = await (await caches.default.match(key)).json(); assert.equal(s.day, yesterday());
  await caches.default.put(key, Response.json({ ...s, at: Date.now() - 9e4 })); let h = await text(E, "/admin"); assert.match(h, /verisi, yenileniyor/); assert.match(h, /1 onay kartı/); assert.ok(h.includes(`data-day="${s.day}"`));
  await caches.default.put(key, Response.json({ ...s, day: addDays(s.day, -1), at: Date.now() - 20 * 36e5 })); h = await text(E, "/admin"); assert.doesNotMatch(h, /1 onay kartı/); assert.doesNotMatch(h, /data-saved/); assert.match(h, /Yükleniyor/);
  const { day: _, ...before } = s; await caches.default.put(key, Response.json(before)); assert.doesNotMatch(await text(E, "/admin"), /1 onay kartı/, "a copy without a day is not used");
  const first = (await lines(E, "/admin/ozet.ndjson"))[0]; assert.equal(first.day, yesterday()); assert.match(first.h.gun, /^Dün, \d+ /);
});
test("limit reached: Turkish page for a person, the old short answer for scripts and public addresses", async () => {
  const E = env(); E.LIMIT = { limit: async () => ({ success: false }) }; const go = (p, i = {}) => worker.fetch(new Request("https://promovote.com" + p, i), E, { waitUntil() {}, passThroughOnException() {} }), H = { Accept: "text/html,*/*" };
  let r = await go('/admin/yorumlar?p=poleris&x="><b>', { headers: H }), t = await r.text(); assert.equal(r.status, 429); assert.equal(r.headers.get("Retry-After"), "60"); assert.equal(r.headers.get("Cache-Control"), "no-store"); assert.match(t, /1 dakika bekle/); assert.doesNotMatch(t, /"><b>|Too many/); assert.match(t, /href="\/admin\/yorumlar\?p=poleris&amp;x=/);
  t = await (await go("/admin/onay/x", { method: "POST", headers: H, body: "a=1" })).text(); assert.match(t, /Son işlem kaydedilmedi/); assert.match(t, /href="\/admin"/);
  for (const [p, i] of [["/admin/ozet.ndjson", {}], ["/api/v", { headers: H }], ["/api/duel", { headers: H }]]) { r = await go(p, i); assert.equal(r.status, 429); assert.equal(await r.text(), "Too many requests"); }
});
test("small faults: broken error row, no measured sales, no double new count, plain words", async () => {
  const real = globalThis.fetch; globalThis.fetch = async (u, i) => { const x = await real(u, i); if (!String(u.url || u).includes("feed=ops")) return x; const o = await x.json(); o.health.top_errors_7d = [null, 5, { group: "saglam", count: 2 }]; o.sales.days = o.sales.days.slice(0, 1); return Response.json(o); };
  const E = env(), a = await merged(E, "/admin/ozet.ndjson?v=app&a=haulingempire&range=7"); globalThis.fetch = real;
  assert.match(a.saglik, /saglam/); assert.doesNotMatch(a["para-s"], /\$0,00 satış/);
  const p = plain(JSON.stringify(await merged(E, "/admin/ozet.ndjson?v=app&a=promovote"))); assert.doesNotMatch(p, /30 günde yeni|RELEASED_VERSIONS|Worker|_KEY/);
  E.HE_STATS_KEY = ""; cacheClear(); assert.doesNotMatch(plain(JSON.stringify(await merged(E, "/admin/ozet.ndjson"))), /Worker|_KEY/);
});
test("broken sources: red row, no false 'nothing to do', totals say what is missing", async () => {
  BOZ.feed.haulingempire = 502; BOZ.api = 500; const a = await merged(env(), "/admin/ozet.ndjson");
  assert.match(a["app-haulingempire"], /lamp-r/); assert.match(plain(a["app-haulingempire"]), /kod 502/);
  assert.match(plain(a.bekleyen), /^ ?Hauling Empire sunucusu hata verdi/); assert.match(plain(a.bekleyen), /okunamadı, liste eksik olabilir/);
  assert.match(plain(a.para), /toplama girmedi: Hauling Empire/); assert.doesNotMatch(a.para, />Toplam</);
  cacheClear(); BOZ.feed = {}; BOZ.api = 500; BOZ.sakin = true; const E = env(); E.APPDB = undefined;
  assert.doesNotMatch(plain((await merged(E, "/admin/ozet.ndjson")).bekleyen), /Senden beklenen bir şey yok/);
});
test("X credits used up (402): the system row is yellow and says so; an old or another error does not", async () => {
  const E = env(), x = (id, err, d) => E.APPDB.raw.exec(`insert into social_posts (id, scheduled_at, status, error) values ('${id}', '${day(d)}T14:00:00.000Z', 'failed', '${err}')`), row = async () => (await merged(E, "/admin/ozet.ndjson")).sistem.split('<div class="kv">').find((r) => r.includes("X sırası"));
  x("a", "403 forbidden", 1); x("b", "402 no credits", 9); assert.match(await row(), /lamp-g/); assert.match(plain(await row()), /gün yeter/);
  x("c", "402 no credits", 1); const r = await row(); assert.match(r, /lamp-y/); assert.match(plain(r), /X kredisi bitti, otomatik paylaşım durdu/); assert.doesNotMatch(r, /yeter/);
});
test("a calm day says so", async () => {
  BOZ.sakin = true; const E = env(); E.APPDB.raw.exec("delete from reports; update store_reviews set reply = 'x'");
  const a = await merged(E, "/admin/ozet.ndjson"); assert.match(a.bekleyen, /Senden beklenen bir şey yok/); assert.equal(a.badge, "");
});
test("PromoVote: a newer version outside RELEASED_VERSIONS is pointed out", async () => {
  assert.match(plain((await merged(env(), "/admin/ozet.ndjson?v=app&a=promovote")).oyuncu), /1\.1\.1 sürümünü 7 günde \d+ hesap ya da cihaz kullandı/);
});
test("Dropolis money: real sales only, deleted accounts kept", async () => {
  const E = env(), d = day(2), q = (s) => E.DROPOLIS_DB.raw.exec(s);
  q(`insert into purchases values ('u1','granted',0,0,4.99,'${d}T10:00:00Z'),('u1','granted',1,0,50,'${d}T10:00:00Z'),('u1','granted',0,1,50,'${d}T10:00:00Z'),('u1','refunded',0,0,50,'${d}T10:00:00Z')`); q(`insert into purchase_deleted_totals values ('${d}',0,0,1,1.01),('${d}',1,0,1,99)`);
  assert.match((await merged(E, "/admin/ozet.ndjson?v=app&a=dropolis"))["para-s"], /\$6,00 satış/);
});
test("a new app needs one entry in the list", async () => {
  const E = env(); E.YENI_KEY = "sahte"; const neu = { id: "otherleft", name: "Other Left", kind: "oyun", live: true, stores: { google: "x" }, stats: { type: "ops", url: "https://yeni.example/poleris/store-stats", key: "YENI_KEY", isNew: "new_accounts", money: "usd", skip: ["players", "online", "funnel"] }, crash: null, feedback: null, detail: null, more: [] };
  const apps = APPS.map((a) => (a.id === "otherleft" ? neu : a)); let page;
  const deps = { adminPage: (p, t, b) => new Response((page = b)), ADMIN_HEADERS: {}, extra: [], reviewApi: async () => ({ ok: true, data: {} }), officeWaiting: async () => ({ ok: true, items: [] }), fxRates: async () => null, dayUsd: () => ({ v: 1, approx: false }), opsMissing: () => [], adRevenue: async () => ({ ok: false }), realUsersBlock: async () => "" };
  const go = (u) => { const url = new URL("https://promovote.com" + u); return handlePanel(new Request(url), E, url, url.pathname, deps, { apps }); };
  await go("/admin"); assert.match(page, /data-k="app-otherleft"/); await go("/admin/uygulama/otherleft"); assert.match(page, /id="magaza"/); await go("/admin/uygulama"); assert.match(page, /yorumlar\?p=otherleft/);
  const s = await (await go("/admin/ozet.ndjson")).text(); assert.match(s, /app-otherleft/); assert.ok(ADIM.calls.some((c) => c.startsWith("yeni.example")));
  assert.equal(placeOf("/admin/google-play?p=otherleft", apps).app.id, "otherleft");
});
test("unreleased apps: nothing is read", async () => {
  const E = env(), apps = [...APPS, { id: "yenioyun", name: "Yeni Oyun", kind: "oyun", live: false, stores: {}, stats: null }], deps = { adminPage: (p, t, b) => new Response(b), ADMIN_HEADERS: {}, extra: [] };
  const go = (u) => { const url = new URL("https://promovote.com" + u); return handlePanel(new Request(url), E, url, url.pathname, deps, { apps }); };
  assert.match(await (await go("/admin/uygulama/yenioyun")).text(), /Henüz çıkmadı/); assert.equal((await go("/admin/ozet.ndjson?v=app&a=yenioyun")).status, 404); assert.equal(ADIM.calls.length, 0);
  assert.equal((await get(E, "/admin/uygulama/yokboyle")).status, 404);
});

const OLD = ["/admin", "/admin/office", "/admin/office/full", "/admin/office.json", "/admin/office/messages.json", "/admin/geri-bildirim", "/admin/geri-bildirim.json", "/admin/geri-bildirim?p=dropolis", "/admin/geri-bildirim?p=promovote", "/admin/gercek-kullanicilar", "/admin/onay", "/admin/zincir", "/admin/bekleme", "/admin/export.csv", "/admin/visitors", "/admin/visitors?s=mia&range=7", "/admin/x", "/admin/tiktok", "/admin/unity-ads", "/admin/hauling-empire/oyun", "/admin/hauling-empire/oyun?range=90", "/admin/hauling-empire/rapor", "/admin/hauling-empire/rapor.json?feed=reports", "/admin/poleris/uygulama", "/admin/lovelet/uygulama", "/admin/dropolis/oyun", ...["promovote", "haulingempire", "poleris", "lovelet", "dropolis"].flatMap((p) => ["app-store", "google-play", "yorumlar", "gercek-kullanicilar"].map((k) => `/admin/${k}?p=${p}`))];
test("every old address still opens, without long dashes or UTC clocks", async () => {
  const E = env();
  for (const p of [...OLD, "/admin/durum", "/admin/bekleyen", "/admin/uygulama", "/admin/diger", "/admin?tam=1", "/admin/bekleyen?tam=1", ...["haulingempire", "poleris", "lovelet", "dropolis", "promovote", "cakelane", "slidelow", "otherleft"].map((x) => `/admin/uygulama/${x}?tam=1&range=90`)]) {
    const r = await get(E, p), t = await r.text(); assert.equal(r.status, 200, p); assert.doesNotMatch(t.replace(/<style>[\s\S]*?<\/style>/g, ""), /[–—]/, p); assert.doesNotMatch(t, /Sayfa bulunamadı|\d\d:\d\d UTC/, p);
    if ((r.headers.get("Content-Type") || "").includes("html")) { assert.equal(r.headers.get("Cache-Control"), "no-store"); assert.match(r.headers.get("X-Robots-Tag"), /noindex/); if (!p.includes("full")) assert.equal((t.match(/class="tabbar"/g) || []).length, 1, p); }
  }
});
test("every link in the menu and lists opens", async () => {
  const E = env(), seen = new Set();
  for (const p of ["/admin?tam=1", "/admin/diger", "/admin/uygulama", "/admin/bekleyen?tam=1", ...APPS.map((a) => `/admin/uygulama/${a.id}?tam=1`)]) for (const [, h] of (await text(E, p)).matchAll(/href="(\/admin[^"#]*)/g)) seen.add(h.replace(/&amp;/g, "&"));
  for (const h of seen) if (!/\.(css|webmanifest|png)|manifest|icon/.test(h)) { const r = await get(E, h); assert.equal(r.status, 200, h); assert.doesNotMatch(await r.text(), /Sayfa bulunamadı/, h); }
  assert.ok(seen.size > 35);
});
test("login, methods and extra links", async () => {
  const E = env(); for (const p of ["/admin", "/admin/ozet.ndjson", "/admin/uygulama/poleris"]) assert.equal((await worker.fetch(new Request("https://promovote.com" + p), E, {})).status, 401);
  assert.equal((await get(E, "/admin/ozet.ndjson", { method: "POST" })).status, 405);
  E.ADMIN_EXTRA_LINKS = '[["Ek sayfa","alt","/admin/office"],["Kötü","x","https://kotu.example"]]'; const h = await text(E, "/admin/diger"); assert.match(h, /Ek sayfa/); assert.doesNotMatch(h, /kotu\.example/); assert.match(h, /cdn-cgi\/access\/logout/);
});
test("writes still work, only from our own site, and clear the waiting numbers", async () => {
  const E = env(), id = "00000000-0000-4000-8000-000000000001", O = { Origin: "https://promovote.com" }, J = { ...O, "Content-Type": "application/json" }, F = { ...O, "Content-Type": "application/x-www-form-urlencoded" };
  await text(E, "/admin/ozet.ndjson"); assert.match(await text(E, "/admin"), /2 video onay/);
  const post = (p, headers, body) => get(E, p, { method: "POST", headers, body });
  assert.equal((await post(`/admin/onay/${id}`, { ...F, Origin: "https://kotu.example" }, "action=approve")).status, 403); assert.equal(ADIM.posts.length, 0);
  let r = await post(`/admin/onay/${id}`, F, "action=approve"); assert.equal(r.status, 303); assert.match(r.headers.get("Location"), /\/admin\/onay\?ok=approve/);
  assert.doesNotMatch(await text(E, "/admin"), /2 video onay/, "the saved summary is forgotten");
  await post(`/admin/onay/${id}`, F, "action=reject&code=quality&note=Hi&fix=1"); assert.deepEqual(JSON.parse(ADIM.posts.at(-1)[1]), { action: "reject", code: "quality", note: "Hi", fixAllowed: true });
  r = await post(`/admin/zincir/${id}/rename`, F, ""); assert.match(r.headers.get("Location"), /ok=rename/);
  for (const [p, b] of [[`/admin/geri-bildirim/${id}/reply`, { reply: "Merhaba" }], [`/admin/geri-bildirim/${id}/status`, { status: "closed" }], ["/admin/office/note", { text: "not" }], ["/admin/office/message", { text: "mesaj" }], ["/admin/office/task/ornekkart1/answer", { answer: "yes", note: "" }]]) {
    assert.equal((await post(p, { "Content-Type": "application/json", Origin: "https://kotu.example" }, JSON.stringify(b))).status, 403, p); r = await post(p, J, JSON.stringify(b)); assert.equal(r.status, 200, p + " " + (await r.clone().text()));
  }
  assert.equal(ADIM.posts.length, 8);
});
test("reviews can be filtered to the ones that wait", async () => {
  const E = env(), h = await text(E, "/admin/yorumlar?p=haulingempire&w=1"); assert.equal((h.match(/class="st-card"/g) || []).length, 3); assert.doesNotMatch(h, /Senin cevabın/);
});
test("texts of the panel files: simple dashes only, no real names of unreleased apps, no app names in browser files", () => {
  for (const f of ["src/admin-apps.js", "src/admin-calc.js", "src/admin-data.js", "src/admin-feeds.js", "src/admin-panel.js", "public/admin-home.js", "public/admin-panel.css"]) assert.doesNotMatch(readFileSync(new URL("../" + f, import.meta.url), "utf8"), /[–—]/, f);
  const open = Object.values(JSON.parse(readFileSync(new URL("../content/promos.json", import.meta.url), "utf8")).creators).map((c) => c.name);
  for (const a of APPS.filter((x) => !x.live)) assert.ok(open.includes(a.name), a.name + " is not public yet: write a neutral name");
  assert.doesNotMatch(readFileSync(new URL("../public/admin-home.js", import.meta.url), "utf8"), /hauling|poleris|dovelet|lovelet|dropolis/i);
  for (const f of readdirSync(new URL("../public/", import.meta.url))) if (/panel/.test(f)) assert.match(f, /^admin-/);
});

// Reports from the PromoVote app (2026-12-24)
const RAP = (i, o = {}) => ({ id: `00000000-0000-4000-8000-0000000002${10 + i}`, reason: "spam_or_scam", tag: null, target: "promo", urgent: false, status: "open", at: day(3) + "T15:20:00Z", sender: "person", handle: "ornek", name: "Örnek", title: "Örnek tanıtım", slug: "ornek-tanitim", ...o });
const full = async (E, p) => (await worker.fetch(new Request("https://promovote.com" + p, { headers: { Authorization: "Basic " + btoa("a:" + E.ADMIN_PASSWORD) } }), E, { waitUntil() {}, passThroughOnException() {} })).text();
test("a child safety or harmful link report stands first and red; store review and test accounts do not count", async () => {
  cacheClear(); BOZ.reports = [RAP(0, { reason: "minor", urgent: true }), RAP(1), RAP(2, { sender: "review", reason: "malicious_link", urgent: true }), RAP(3, { sender: "test" })];
  try {
    const h = await full(env(), "/admin/bekleyen?tam=1"), t = plain(h);
    assert.match(t, /ACİL: Çocuk güvenliği \(18 yaş altı\)/); assert.match(t, /PromoVote: 2 açık şikayet/); assert.match(t, /2 test kaydı gizlendi/);
    assert.match(h, /class="p-rep urgent"/); assert.equal((h.match(/action="\/admin\/sikayet\/[a-f0-9-]{36}"/g) || []).length, 4);
    cacheClear(); const home = await full(env(), "/admin?tam=1"), first = home.indexOf("ACİL: 1 şikayet");
    assert.ok(first > 0 && first < home.indexOf("onay kartı"), "above the approval card"); assert.match(plain(home), /1 kullanıcı şikayeti, PromoVote/);
  } finally { delete BOZ.reports; cacheClear(); }
});
test("closing a report: same origin only, two actions, one API call, then back with a short answer", async () => {
  const E = env(), id = RAP(0).id, post = (body, o = {}) => worker.fetch(new Request(`https://promovote.com/admin/sikayet/${o.id || id}`, { method: "POST", redirect: "manual", headers: { Authorization: "Basic " + btoa("a:" + (o.pass || E.ADMIN_PASSWORD)), Origin: o.origin || "https://promovote.com", "Content-Type": "application/x-www-form-urlencoded" }, body }), E, { waitUntil() {}, passThroughOnException() {} });
  ADIM.posts.length = 0;
  assert.equal((await post("action=ok", { pass: "x" })).status, 401); assert.equal((await post("action=ok", { origin: "https://evil.example" })).status, 403);
  assert.equal((await post("action=delete")).status, 400); assert.equal((await post("action=ok", { id: "nope" })).status, 404); assert.equal(ADIM.posts.length, 0);
  const r = await post("action=done"); assert.equal(r.status, 303); assert.match(r.headers.get("Location"), /\/admin\/bekleyen\?ok=sikayet#sikayet$/);
  assert.deepEqual(ADIM.posts, [[`/v1/admin/reports/${id}`, '{"action":"done"}']]);
  assert.match(await full(E, "/admin/bekleyen?tam=1&ok=sikayet"), /Şikayet kapatıldı/); assert.doesNotMatch(await full(E, "/admin/bekleyen?tam=1&ok=<b>"), /<b><\/b>|ok=<b>/);
});

test("money is written one way on every admin page", () => {
  assert.equal(dollars(1234.56), "$1.234,56"); assert.equal(dollars(0), "$0,00"); assert.equal(dollars(9999999.999), "$10.000.000,00");
  const src = ["index.js", "admin-panel.js"].map((f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8"));
  for (const s of src) assert.doesNotMatch(s, /"\$" \+ [^(\n]*toFixed|\$\$\{[^}]*toFixed/);
});

test("PromoVote people: no test device, no test, store review or own account, no version outside the stores", async () => {
  const E = env(), x = (s) => E.APPDB.raw.exec(s), d = day(1), count = async () => (await readPromovote(E, 5, null)).days.find((r) => r.d === d).active;
  const before = await count(), ev = (k, v = "1.1.0", t = 0) => x(`insert into app_events values ('app_open','${k}','${d}','${d}T10:00:00Z',${t},'${v}')`);
  x(`insert into "user" values ('u1','person@x.test',0),('u2','robot@x.test',1),('u3','review@promovote.com',0),('u4','founder+a@promovote.com',0),('u5','r@cloudtestlabaccounts.com',0)`);
  for (const i of [1, 2, 3, 4, 5]) { x(`insert into profiles values ('q${i}','u${i}')`); ev(`p:q${i}`); }
  ev("d:phone"); ev("d:emulator"); ev("d:emulator", "1.3.0", 1); ev("d:early", "1.3.0");
  assert.equal(await count(), before + 2, "one account and one guest phone");
});

test("the player table is one tap away: on the home page and on the page of its app", async () => {
  const { homeBody } = await import("../src/admin-panel.js");
  const he = appOf("haulingempire");
  const page = homeBody({ apps: APPS, now: Date.now(), yest: "2026-12-27" }, null, false, null);
  assert.equal(page.split(`href="${he.players[0]}"`).length - 1, 1);
  assert.ok(page.indexOf(he.players[0]) < page.indexOf(">Satışlar<"));
  assert.ok(appPages(he).some(([h]) => h === he.players[0].split("#")[0]), "the link opens a page the panel has");
});

test("a game that sends no numbers: the same card with what the stores know, never a 0 and never an error", async () => {
  const E = env(), x = (s) => E.APPDB.raw.exec(s);
  let h = (await merged(E, "/admin/ozet.ndjson"))["app-cakelane"];
  assert.match(plain(h), /Cake Lane yalnız mağaza henüz veri yok oyuncu, dün henüz veri yok indirme, 7 gün Google Play: yayında/); assert.doesNotMatch(plain(h), /App Store:/, "nothing was read about Apple");
  assert.doesNotMatch(plain(h), /\b0\b|okunamadı|undefined/);
  x("create table store_info (product_id text, store text, live_version text, next_version text, next_state text, checked_at text)");
  x(`insert into store_info values ('cakelane','app_store',null,'1.0.0','WAITING_FOR_REVIEW','${day(0)}T01:00:00Z')`);
  for (let i = 5; i < 25; i++) x(`insert into metrics_daily values ('cakelane','google_play','${day(i)}','installs',3,'')`);
  x(`insert into metrics_daily values ('cakelane','google_play','${day(5)}','crashes',2,''),('cakelane','google_play','${day(5)}','rating_avg',4.5,'')`);
  const all = await merged(E, "/admin/ozet.ndjson"); assert.match(plain(all["app-cakelane"]), /21 indirme, 7 gün/); assert.match(plain(all["app-cakelane"]), /App Store: 1\.0\.0 inceleme bekliyor/);
  assert.match(plain(all["app-slidelow"]), /henüz veri yok indirme/); assert.doesNotMatch(plain(all.bekleyen + all.uyari + all.simdi + all.satis), /Cake Lane|Slidelow/, "no numbers is not a problem to solve");
  const a = await merged(E, "/admin/ozet.ndjson?v=app&a=cakelane&range=30"); assert.match(plain(a.magaza), /App Store ?Durum 1\.0\.0 inceleme bekliyor/); assert.match(plain(a.magaza), /Google ortalama puanı 4,5/); assert.match(plain(a.saglik), /2 çökme/);
  assert.match(plain(a.oyuncu + a.para), /Henüz veri yok/); assert.match(plain(a.ozet), /henüz veri yok oyuncu, dün/); assert.match(plain(a.gercek), /daha sayı göndermiyor/); assert.doesNotMatch(plain(JSON.stringify(a)), /undefined|NaN|\[object/);
});

test("a game that came out three days ago does not take the total of the others away", () => {
  const apps = [{ id: "a", stores: { google: "a" } }, { id: "b", stores: { google: "b" } }], row = (p, i, v) => ({ product_id: p, source: "google_play", metric: "installs", date: addDays(END, -i), value: v });
  const plan = dlPlan(apps, [...Array.from({ length: 20 }, (_, i) => row("a", i, 2)), row("b", 0, 5), row("b", 1, 5), row("b", 2, 5)], END), days = dlTake(plan, 7);
  assert.equal(days.length, 7); assert.equal(dlSum(plan, days).v, 29); assert.equal(dlSum(plan, days, apps[1]).v, 15);
  const gap = dlPlan(apps, [...Array.from({ length: 20 }, (_, i) => row("a", i, 2)), row("b", 0, 5), row("b", 3, 5)], END); assert.ok(!dlTake(gap, 7).includes(addDays(END, -1)), "a hole after the first day is still a hole");
});
