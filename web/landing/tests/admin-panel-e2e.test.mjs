// Run: node --test tests/admin-panel-e2e.test.mjs   The panel in a real browser with made-up data (yerel/veri.mjs), no network.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { start } from "../yerel/sunucu.mjs";
import { BOZ, GECIKME, cacheClear } from "../yerel/veri.mjs";
const { chromium } = createRequire(process.env.PW_DIR || "/opt/node-tools/node_modules/")("playwright");
let S, b;
before(async () => { console.error = () => {}; S = await start(); b = await chromium.launch(); });
after(async () => { await b.close(); S.close(); });
beforeEach(() => { cacheClear(); S.log.length = 0; Object.assign(BOZ, { feed: {}, api: 0, sakin: false, hang: {} }); Object.assign(GECIKME, { feed: 0, api: 0, lp: 0 }); });
const open = async (path, w = 390, h = 844) => { const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700 }), p = await c.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message)); await p.goto(S.base + path); return p; };
const full = (p) => p.waitForFunction(() => /^\d\d:\d\d$/.test(document.getElementById("p-at")?.textContent));
const admin = () => S.log.filter((l) => /\/admin(\?|\/|$)/.test(l));

test("one opening is two requests; the names are there before any source answers", async () => {
  GECIKME.feed = 5000; const p = await open("/admin");
  assert.match(await p.locator(".apps").innerText(), /Hauling Empire[\s\S]*PromoVote/);
  await p.waitForFunction(() => /oyuncu/.test(document.querySelector('[data-k="app-dropolis"]').textContent)); assert.equal(await p.locator('[data-k="app-haulingempire"]').getAttribute("aria-busy"), "true", "the slow one still waits, the others are drawn");
  await full(p); assert.equal(admin().length, 2); assert.deepEqual(p.errs, []);
});
test("no sideways scroll and touch areas of 40 px at 320, 390 and 1280", async () => {
  for (const w of [320, 390, 1280]) for (const u of ["/admin", "/admin/bekleyen", "/admin/uygulama", "/admin/diger", "/admin/uygulama/haulingempire", "/admin/uygulama/promovote", "/admin/yorumlar?p=poleris", "/admin/unity-ads", "/admin/visitors"]) {
    const p = await open(u, w); if (await p.locator("#p-at").count()) await full(p); await p.evaluate(() => document.querySelectorAll("details.p-box").forEach((d) => (d.open = true)));
    const m = await p.evaluate(() => ({ w: document.documentElement.scrollWidth, small: [...document.querySelectorAll(".admin a,.admin button,.admin summary,.tabbar a")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height < 39.5 && !e.closest("p,td,.countries,.ru-card"); }).map((e) => e.outerHTML.slice(0, 90)) }));
    assert.ok(m.w <= w, `${u} ${w}: ${m.w}`); assert.deepEqual(m.small, [], `${u} ${w}`); await p.context().close();
  }
});
test("big numbers: large, on the first screen, never cut or wrapped, also with long values and at 200 percent zoom", async () => {
  const look = (p) => p.evaluate(() => [...document.querySelectorAll(".n>b")].map((e) => { const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(), c = e.parentElement.getBoundingClientRect(); return { t: e.textContent, top: !!e.closest(".xl"), fs: parseFloat(getComputedStyle(e).fontSize), cut: q.right > c.right + 1, bottom: q.bottom, yok: e.className === "yok" }; }));
  for (const long of [0, 1]) for (const [w, h] of [[390, 844], [320, 640], [195, 422], [1280, 900]]) for (const u of ["/admin", "/admin/uygulama/haulingempire"]) {
    const p = await open(u, w, h); await full(p);
    if (long) await p.evaluate(() => document.querySelectorAll(".xl .n>b").forEach((e, i) => { e.textContent = ["12.345", "1.234", "12.345", "$1.234,56"][i % 4]; e.style.setProperty("--w", [3.4, 2.78, 3.4, 4.94][i % 4]); e.parentElement.classList.toggle("wide", i % 4 === 3); }));
    const m = await look(p), top = m.filter((x) => x.top); assert.deepEqual(m.filter((x) => x.cut), [], `${u} ${w} ${long}`); assert.ok(top.length >= 4);
    if (w === 390) for (const x of top.filter((y) => !y.yok)) assert.ok(x.fs >= 43, `${u} ${x.t} ${x.fs}`);
    if (w === 390 && u === "/admin") assert.ok(await p.evaluate((max) => { const l = [...document.querySelectorAll(".s-now b,.s-past b,.s-store b")]; return l.length === 6 && l.every((e) => e.getBoundingClientRect().bottom < max && e.scrollWidth <= e.clientWidth + 1); }, h - 58), "today, the past and both stores on the first screen"); await p.context().close();
  }
});
test("app page: sections open from the link row, remember their state, charts answer to touch", async () => {
  const p = await open("/admin/uygulama/haulingempire"); await full(p);
  assert.equal(await p.locator("details.p-box[open]").count(), 0); await p.locator('.jump a[href="#para"]').tap(); await p.waitForFunction(() => document.getElementById("para").open);
  const say = p.locator("#para [data-say]").first(), old = await say.textContent(); await p.locator("#para .bars-p").first().locator("i").nth(3).tap(); assert.notEqual(await say.textContent(), old);
  await p.locator(".p-range a", { hasText: "7 gün" }).tap(); await p.waitForURL(/range=7/); await full(p); assert.ok(await p.evaluate(() => document.getElementById("para").open));
  await p.locator(".sw summary").tap(); await p.locator(".sw a", { hasText: "Poleris" }).tap(); await p.waitForURL(/uygulama\/poleris/); assert.deepEqual(p.errs, []);
});
test("session over, too many requests and a cut answer say what to do; the old numbers stay", async () => {
  const p = await open("/admin"); await full(p); const say = (re) => p.waitForFunction((s) => new RegExp(s).test(document.getElementById("p-at").textContent), re);
  await p.route("**/admin/ozet.ndjson", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<html>giris</html>" })); await p.locator("#p-re").tap(); await say("Giriş süresi doldu");
  await p.unroute("**/admin/ozet.ndjson"); await p.route("**/admin/ozet.ndjson", (r) => r.fulfill({ status: 429, body: "x" })); await p.locator("#p-re").tap(); await say("1 dakika bekle");
  await p.unroute("**/admin/ozet.ndjson"); await p.route("**/admin/ozet.ndjson", (r) => r.fulfill({ status: 200, contentType: "application/x-ndjson", body: '{"start":1}\n' })); await p.locator("#p-re").tap(); await say("Yarıda kesildi");
  await p.unroute("**/admin/ozet.ndjson"); await p.route("**/admin/ozet.ndjson", (r) => r.abort()); await p.locator("#p-re").tap(); await say("Yenilenemedi");
  assert.match(await p.locator('[data-k="app-dropolis"]').innerText(), /oyuncu/);
});
test("without JavaScript the page opens in one go", async () => {
  const c = await b.newContext({ javaScriptEnabled: false }), p = await c.newPage(); await p.goto(S.base + "/admin"); await p.locator("noscript a, a[href='?tam=1']").first().click(); assert.match(await p.locator(".p-home").innerText(), /onay kartı[\s\S]*Toplam/);
});
test("approve and reject work from the phone", async () => {
  const p = await open("/admin/onay"); await p.locator(".rv-reject summary").first().tap(); await p.locator(".rv-reject button").first().tap(); await p.waitForURL(/ok=reject/);
  await p.locator(".rv-actions button").first().tap(); await p.waitForURL(/ok=approve/); assert.match(await p.locator(".admin").innerText(), /Onaylandı/);
});
test("a slow app: the other work is on the page early, marked as unfinished", async () => {
  BOZ.hang.poleris = 3000; const p = await open("/admin"), w = p.locator('[data-k="bekleyen"]');
  await p.waitForFunction(() => /onay kartı[\s\S]*Bekleniyor: Poleris/.test(document.querySelector('[data-k="bekleyen"]').innerText), null, { timeout: 2500 });
  await full(p); assert.doesNotMatch(await w.innerText(), /Bekleniyor/); assert.equal(await p.locator("[aria-busy],[data-part]").count(), 0); assert.deepEqual(p.errs, []);
});
test("opened again within a minute: no second request; the button still refreshes", async () => {
  const p = await open("/admin"); await full(p); S.log.length = 0; await p.reload(); await p.waitForTimeout(400);
  assert.equal(admin().length, 1); assert.match(await p.locator("#p-at").innerText(), /^\d\d:\d\d$/); await p.locator("#p-re").tap(); await p.waitForTimeout(600); assert.equal(admin().length, 2);
});
test("left open over midnight, and a failed refresh, never put old numbers under a new day", async () => {
  const p = await open("/admin"); await full(p); const row = p.locator('[data-k="app-dropolis"]'), at = (re) => p.waitForFunction((s) => new RegExp(s).test(document.getElementById("p-at").textContent), re);
  await p.route("**/admin/ozet.ndjson", (r) => r.abort()); await p.locator("#p-re").tap(); await at("Eski veri: \\d+ \\S+ \\d\\d:\\d\\d"); assert.match(await row.innerText(), /oyuncu/);
  await p.unroute("**/admin/ozet.ndjson"); await p.route("**/admin/ozet.ndjson", (r) => r.fulfill({ status: 200, contentType: "application/x-ndjson", body: '{"start":1,"day":"2031-01-02","h":{"gun":"Dün, 2 Oca"}}\n' }));
  await p.locator("#p-re").tap(); await at("Yarıda kesildi"); assert.match(await p.locator('[data-k="gun"]').innerText(), /2 Oca/); assert.doesNotMatch(await row.innerText(), /oyuncu/); assert.match(await row.innerText(), /Gelmedi/); assert.deepEqual(p.errs, []);
});
