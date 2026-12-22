// Tracking page in a real browser against the NEW API answer (services/api/src/office-activity.js), given by a small
// local stand-in with invented rows. The same stand-in plays Apple's lookup, so nothing leaves this machine.
// Run: node --test web/landing/tests/office-track-e2e.test.mjs   Ports: TRACK_API_PORT (8871), TRACK_WEB_PORT (8872).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createRequire } from "node:module";

const WEB_DIR = resolve(import.meta.dirname, "..");
const AP = Number(process.env.TRACK_API_PORT || 8871), WP = Number(process.env.TRACK_WEB_PORT || 8872);
const WEB = `http://127.0.0.1:${WP}`, PASS = "test-only";
const STATE = mkdtempSync(join(tmpdir(), "office-track-"));
const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
const EVIL = '<img src=x onerror="window.pwned=1">';

const person = (id, status, min, x = {}) => ({ id, role: `Örnek ${id} (Sonnet)`, status, last_action: "tablo " + id, needs_owner: null, updated_at: ago(min), message: null, now_text: "tablo " + id, now_at: ago(min), now_status: status, now_source: "row", row_at: ago(min), message_at: null, row_bulk: false, ...x });
const said = (id, kind, st, text, min) => person(id, "offline", 900, { message: { kind, text, created_at: ago(min) }, now_text: text, now_at: ago(min), now_status: st, now_source: "message", message_at: ago(min) });
function answer() {
  const many = Array.from({ length: 24 }, (_, i) => person(`panel-ornek-${i}`, "idle", 90));
  return {
    agents: [person("ceo", "working", 10), said("hauling-a", "info", "working", "Test yazıyor " + EVIL, 4), said("hauling-b", "done", "idle", "Test bitti", 12), said("dropolis-a", "blocked", "blocked", "Cihaz yok", 20),
      said("dovelet-a", "owner", "waiting_owner", "Simge için evet", 30),
      // Wrote a request, the CEO opened a card for it; and one that only a refresh of the whole table calls working.
      said("poleris-a", "owner", "waiting_owner", "Metin için evet", 60), person("ortak-a", "working", 2, { row_bulk: true }), person("store-a", "working", 60 * 7), ...many],
    unknown_senders: ["yeni-oturum"], done_today: { day: "2026-01-01", cards: 2, messages: 5 }, mail: [], notes: [], skill_use: [],
    messages: [{ id: "m-ornek-1", from_id: "hauling-a", to_id: "all", kind: "info", text: "Test yazıyor", reply_to: null, created_at: ago(4) }, { id: "m-ornek-2", from_id: "hauling-b", to_id: "all", kind: "done", text: "Test bitti", reply_to: null, created_at: ago(12) }],
    tasks: [{ id: "t-ornek-0001", title: "Örnek kart", detail: null, project: "hauling", assignee_id: "hauling-b", status: "waiting_owner", kind: "yes", priority: 1, owner_answer: null, owner_note: null, answered_at: null, created_at: ago(50), updated_at: ago(50), log: [] },
      { id: "t-ornek-0002", title: "Metin için evet", detail: null, project: "poleris", assignee_id: "poleris-a", status: "waiting_owner", kind: "yes", priority: 3, owner_answer: null, owner_note: null, answered_at: null, created_at: ago(55), updated_at: ago(55), log: [] }],
  };
}
let mode = "new", api, web, browser;
const writes = [];
before(async () => {
  api = http.createServer(async (q, s) => {
    let body = ""; for await (const c of q) body += c;
    const send = (o, code = 200) => { s.writeHead(code, { "Content-Type": "application/json" }); s.end(JSON.stringify(o)); };
    if (q.url.startsWith("/lookup")) return send({ results: [{ trackId: 6819894584, version: "9.2.0", currentVersionReleaseDate: ago(3000) }] });
    if (q.headers["x-admin-token"] !== "tok-local") return send({}, 401);
    if (q.method === "POST") { writes.push([q.url, JSON.parse(body)]); return send({ ok: true }); }
    if (q.url !== "/v1/admin/office") return send({}, 404);
    if (mode === "down") return send({}, 500);
    const a = answer();
    if (mode === "old") return send({ ...a, unknown_senders: undefined, done_today: undefined, agents: a.agents.map(({ id, role, status, last_action, needs_owner, updated_at }) => ({ id, role, status, last_action, needs_owner, updated_at })) });
    send(a);
  });
  await new Promise((ok) => api.listen(AP, "127.0.0.1", ok));
  const vars = { ADMIN_PASSWORD: PASS, ADMIN_API_TOKEN: "tok-local", API_BASE_URL: `http://127.0.0.1:${AP}`, APPLE_LOOKUP_BASE: `http://127.0.0.1:${AP}` };
  web = spawn("npx", ["wrangler", "dev", "--local", "--ip", "127.0.0.1", "--port", String(WP), "--inspector-port", "0", "--persist-to", STATE, ...Object.entries(vars).flatMap(([k, v]) => ["--var", `${k}:${v}`])],
    { cwd: WEB_DIR, detached: true, env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" }, stdio: ["ignore", "pipe", "pipe"] });
  await new Promise((ok, bad) => { let log = ""; const t = setTimeout(() => bad(new Error(log.slice(-600))), 90000); const on = (b) => { log += b; if (/Ready on/.test(log)) { clearTimeout(t); ok(); } }; web.stdout.on("data", on); web.stderr.on("data", on); });
  const req = createRequire(import.meta.url);
  let pw; try { pw = req("playwright"); } catch { pw = req(join(execFileSync("npm", ["root", "-g"]).toString().trim(), "playwright")); }
  browser = await pw.chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
});
after(async () => {
  await browser?.close();
  try { process.kill(-web.pid, "SIGTERM"); } catch { /* gone */ }
  api?.closeAllConnections?.(); api?.close();
  rmSync(STATE, { recursive: true, force: true });
});
async function open(opts, path = "/admin/office") {
  const ctx = await browser.newContext({ httpCredentials: { username: "admin", password: PASS }, reducedMotion: "reduce", ...opts });
  const page = await ctx.newPage();
  page.errors = []; page.paths = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  page.on("request", (r) => page.paths.push(new URL(r.url()).pathname));
  await page.goto(WEB + path, { waitUntil: "load" });
  return page;
}
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const text = (page, sel) => page.locator(sel).evaluate((e) => e.textContent);

test("phone: order, no 3D file before it is near, numbers agree, answer from the list", { timeout: 180000 }, async () => {
  mode = "new";
  const page = await open(PHONE);
  await page.waitForTimeout(1500);
  const heavy = () => page.paths.filter((p) => /\/vendor\/|\/office\/models\/|personas/.test(p));
  assert.deepEqual(heavy(), [], "nothing of the 3D office yet");
  const tops = await page.evaluate(() => [".of-sum", ".of-wait", ".of-people", "#of-3d-spot"].map((s) => document.querySelector(s).getBoundingClientRect().top));
  assert.deepEqual(tops, [...tops].sort((a, b) => a - b), "order on the phone");
  assert.equal(await text(page, "#of-ask"), "Senden beklenen: 3 evet");
  assert.equal(await page.locator(".of-wait [data-wait]").count(), 3);
  assert.match(await text(page, "#of-sum-rest"), /Şu an çalışan2 \/ 32 kişi1 kişinin bilgisi eski1 kişi teyitsiz, yalnız tabloda.*2 kart.*5 "bitti" mesajı.*4 dk önce.*yeni-oturum/);
  // Who sits at the meeting table is marked in the list, also before the 3D office is there; the status stays.
  assert.match(await text(page, '[data-id="hauling-a"]'), /toplantıda.*Çalışıyor.*Şu an: Test yazıyor <img/);
  assert.equal(await page.locator("#of-list .of-item", { hasText: "toplantıda" }).count(), 2);
  assert.match(await text(page, '[data-id="hauling-b"]'), /Boşta.*Son biten: Test bitti/);
  assert.match(await text(page, '[data-id="store-a"]'), /Bilgi eski.*Son bilinen.*7 saat önce · bilgi eski/);
  assert.match(await text(page, '[data-id="ortak-a"]'), /Tabloda çalışıyor.*Tabloda: tablo ortak-a/);
  assert.equal(await page.evaluate(() => window.pwned), undefined);
  assert.doesNotMatch(await text(page, '#of-flow'), /App Store|Google Play|Uygulamalar\b/, 'no store things on the office page');
  const small = await page.evaluate(() => [...document.querySelectorAll("#of-flow button, #of-flow a, #of-flow summary, .adminbar a, .grps a, .subnav a")].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 43.5).map((e) => e.textContent));
  assert.deepEqual(small, [], "touch targets");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no sideways scroll");
  // Yes to a card, straight from the list, without any 3D.
  await page.locator('[data-wait="t-ornek-0001"]').tap();
  await page.locator("#of-d-answer .of-yes").tap();
  await page.waitForFunction(() => /Evet kaydedildi/.test(document.getElementById("of-d-msg")?.textContent || ""));
  assert.deepEqual(writes.at(-1), ["/v1/admin/office/tasks/t-ornek-0001/answer", { answer: "yes", note: "" }]);
  await page.locator("#of-d-back").tap();
  assert.equal(await text(page, "#of-ask"), "Senden beklenen: 2 evet");
  // The card of a request that also came as a message: after the answer the request does not come back.
  await page.locator('[data-wait="t-ornek-0002"]').tap();
  await page.locator("#of-d-answer .of-yes").tap();
  await page.waitForFunction(() => /Evet kaydedildi/.test(document.getElementById("of-d-msg")?.textContent || ""));
  await page.locator("#of-d-back").tap();
  assert.equal(await text(page, "#of-ask"), "Senden beklenen: 1 evet");
  assert.equal(await page.locator('[data-wait="ask:poleris-a"]').count(), 0);
  assert.match(await text(page, '[data-id="poleris-a"]'), /İsteği cevaplandı/);
  // The person's own request goes to the CEO as a note.
  await page.locator('[data-wait="ask:dovelet-a"]').tap();
  await page.locator("#of-d-answer .of-no").tap();
  await page.waitForFunction(() => /Hayır kaydedildi/.test(document.getElementById("of-d-msg")?.textContent || ""));
  assert.match(writes.at(-1)[1].text, /^HAYIR \(dovelet-a, .*Simge için evet/);
  await page.locator("#of-d-back").tap();
  assert.equal(await text(page, "#of-ask"), "Senden beklenen: 0 evet");
  // The person panel opens over the list.
  await page.locator('[data-id="hauling-a"]').tap();
  assert.ok(await page.locator("#of-panel").isVisible());
  assert.match(await text(page, "#of-p-body"), /Şu anTest yazıyor.*4 dk önce · kendi mesajı/);
  await page.locator("#of-close").tap();
  assert.deepEqual(heavy(), [], "still no 3D file");
  await page.evaluate(() => document.getElementById("of-3d-spot").scrollIntoView({ behavior: "instant" }));
  await page.waitForSelector('#of-stage[data-ready="1"] canvas', { timeout: 60000 });
  await page.waitForFunction(() => document.getElementById("of-stage").dataset.mtgWho === "hauling-a,hauling-b");
  assert.match(await text(page, ".of-mstrip"), /^Toplantıda: /, "the same people in the 3D office");
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test("desktop: 3D at once, old person neutral, a failed refresh is said, old API answer works", { timeout: 180000 }, async () => {
  mode = "new";
  const page = await open({ viewport: { width: 1280, height: 900 } });
  await page.waitForSelector('#of-stage[data-ready="1"] canvas', { timeout: 60000 });
  assert.equal(await page.evaluate(() => document.getElementById("of-flow").lastElementChild.id), "of-people", "people at the end, as before");
  const old = page.locator('.of-name[title*="Örnek store-a"]');
  assert.match(await old.getAttribute("title"), /Bilgi eski/);
  assert.match(await old.getAttribute("class"), /\boff\b/);
  assert.match(await page.locator('.of-name[title*="Örnek ortak-a"]').getAttribute("title"), /Tabloda çalışıyor/);
  assert.match(await page.locator('.of-name[title*="Örnek ortak-a"]').getAttribute("class"), /\boff\b/);
  mode = "down";
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await page.waitForFunction(() => /yeni bilgi alamadı/.test(document.getElementById("of-sum-rest").textContent));
  assert.equal(await page.locator("#of-list [data-id]").count(), 32, "the last data stays");
  mode = "old";
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await page.waitForFunction(() => /\? kart/.test(document.getElementById("of-sum-rest").textContent));
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

test("without JavaScript the list and the numbers are there; without data nothing is invented; full page works", { timeout: 180000 }, async () => {
  mode = "new";
  let page = await open({ ...PHONE, javaScriptEnabled: false });
  assert.equal(await page.locator("#of-ask").textContent(), "Senden beklenen: 3 evet");
  assert.equal(await page.locator("#of-list [data-id]").count(), 32);
  await page.context().close();
  mode = "down";
  page = await open(PHONE);
  assert.equal(await text(page, "#of-ask"), "Senden beklenen: ? evet");
  assert.match(await text(page, "#of-sum-rest"), /Bilinmiyor/);
  await page.context().close();
  mode = "new";
  page = await open({ viewport: { width: 1280, height: 800 } }, "/admin/office/full");
  await page.waitForSelector('#of-stage[data-ready="1"] canvas', { timeout: 60000 });
  assert.ok(await page.locator("#of-board").isVisible());
  assert.equal(await page.locator("#of-list").isVisible(), false);
  assert.equal(await text(page, "#of-ask"), "Senden beklenen: 3 evet");
  assert.deepEqual(page.errors, []);
  await page.context().close();
});
