// Run: node --test tests/admin-counter.test.mjs   The in-game numbers page: connected, not connected, failing, empty, hostile text.
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
globalThis.HTMLRewriter = class { on() { return this; } transform(r) { return r; } };
const ENV = { ASSETS: { fetch: async () => new Response("") }, ADMIN_PASSWORD: "pw-test-123" };
const get = async (path, SAYAC, auth = true) => { const r = await worker.fetch(new Request("https://promovote.com" + path, { headers: auth ? { Authorization: "Basic " + btoa("admin:pw-test-123") } : {} }), { ...ENV, ...(SAYAC && { SAYAC }) }, { waitUntil() {}, passThroughOnException() {} }); return { status: r.status, html: await r.text() }; };
const main = (h) => h.slice(h.indexOf('class="p-head"'));
const EMPTY = { oyun: "cakelane", bugun: "2027-02-10", acik: true, gunler: [], donus: { yeni: 0, donen: 0, oran: null }, biraktigi: [], kaybettigi: [], oyuncular: [], listesiz: [], test: 0, surumler: [] };
const FULL = { ...EMPTY, gunler: [{ gun: "2027-02-09", sistem: "ios", yeni: 3, aktif: 5, donen: 1, oturum: 6, sure: 720, reklam: 2 }, { gun: "2027-02-10", sistem: "ios", yeni: 2, aktif: 4, donen: 0, oturum: 4, sure: 480, reklam: 1 }, { gun: "2027-02-10", sistem: "android", yeni: 1, aktif: 3, donen: 0, oturum: 3, sure: 360, reklam: 0 }],
  donus: { yeni: 4, donen: 1, oran: 0.25 }, biraktigi: [{ bolum: "7", kisi: 6 }], kaybettigi: [{ bolum: "7", neden: "<img src=x>", kez: 9, kisi: 4 }], test: 2, listesiz: [{ sistem: "ios", surum: "1.2.0", kurulum: 3 }],
  oyuncular: [{ no: 12, sistem: "ios", ulke: "US", ilk: "2027-02-09", son: "2027-02-10", gun: 2, oturum: 3, sure: 600, reklam: 1, bolum: "7" }, { no: 13, sistem: "android", ulke: null, ilk: "2027-02-10", son: "2027-02-10", gun: 1, oturum: 1, sure: 30, reklam: 0, bolum: null }] };

test("needs the admin login", async () => assert.equal((await get("/admin/oyun-ici?p=cakelane", null, false)).status, 401));
test("not connected yet: words, no zero, and only the games with a counter have the page", async () => {
  const { html } = await get("/admin/oyun-ici?p=slidelow"); assert.match(main(html), /Sayaç daha açık değil\. Slidelow/); assert.doesNotMatch(main(html), /class="nums"/); assert.match(html, /href="\/admin\/oyun-ici\?p=slidelow" class="on"/);
  assert.match(main((await get("/admin/oyun-ici?p=dropolis")).html), /Cake Lane, oyun içi/);
});
test("connected but nobody has played: henüz veri yok, never 0", async () => { const m = main((await get("/admin/oyun-ici?p=cakelane", { rapor: async () => EMPTY })).html); assert.equal((m.match(/henüz veri yok/g) || []).length, 8); assert.doesNotMatch(m, /<b[^>]*>0<\/b>/); });
test("a failing counter says so", async () => { for (const rapor of [async () => { throw new Error("x"); }, async () => null]) assert.match(main((await get("/admin/oyun-ici?p=cakelane", { rapor })).html), /Sayılar okunamadı/); });
test("numbers: both stores together, days before the first one are gaps, unlisted version warned, text escaped", async () => {
  let asked; const m = main((await get("/admin/oyun-ici?p=cakelane", { rapor: async (id) => { asked = id; return FULL; } })).html); assert.equal(asked, "cakelane");
  assert.match(m, />3<\/b><span>bugün yeni/); assert.match(m, />7<\/b><span>bugün oynayan/); assert.match(m, />%25<\/b><span>ertesi gün dönen.*4 kişiden 1/); assert.match(m, />2 dk<\/b><span>ortalama oturum/);
  assert.match(m, /Sürüm 1\.2\.0 \(iPhone\) yayın listesinde yok, 3 kişi/); assert.match(m, /Oyuncu 12<small>Amerika Birleşik Devletleri, iPhone/); assert.match(m, /Oyuncu 13<small>Ülke belli değil/); assert.match(m, /Bizim 2 telefon/);
  assert.ok(!m.includes("<img src=x>")); assert.equal((m.match(/class="gap"/g) || []).length, 28 * 3);
});
