// Instagram Reels with a fake Meta server (keeps containers and posts) and an in-memory D1, through the real Worker entry.
// Run: node --test tests/instagram.test.mjs     Made-up data only, no real request leaves this file.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import worker from "../src/index.js";
import { INSTAGRAM_CRON, nyTime } from "../src/instagram.js";

globalThis.HTMLRewriter = class { on() { return this; } transform(r) { return r; } };
const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
const ORIGIN = "https://promovote.com", AUTH = { Authorization: "Basic " + btoa("admin:pw-test-123") };
let now; Date.now = () => now;

function fakeD1(db) {
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    run: async () => { db.prepare(sql).run(...args); return { success: true }; },
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
  });
  return { prepare: (sql) => stmt(sql), batch: async (list) => { for (const s of list) await s.run(); } };
}

let db, env, meta, calls, logs;
// The fake Meta. hook(name, params) may return an error object, "die" (the answer is lost after the work is done) or nothing.
function newMeta() {
  return { containers: new Map(), posts: [], n: 0, ready: 1, expires: 0, scopes: ["instagram_basic", "instagram_content_publish"], accounts: [{ id: "ig1", username: "ornekhesap" }], token: "TOKEN-ONE", hook: () => null };
}
globalThis.fetch = async (input, init = {}) => {
  const u = new URL(String(input));
  assert.equal(u.origin, "https://graph.facebook.com");
  assert.ok(!String(input).includes("app-secret"), "no secret in an address");
  const path = u.pathname.replace(/^\/v26\.0\//, ""), post = init.method === "POST";
  const p = Object.fromEntries(post ? new URLSearchParams(init.body) : u.searchParams);
  const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s });
  const bad = (code, sub, message = "x") => J({ error: { code, error_subcode: sub, message } }, 400);
  const name = path === "oauth/access_token" ? (p.grant_type ? "renew" : "code") : path === "debug_token" ? "debug" : path === "me/assigned_instagram_accounts" ? "accounts"
    : path === "ig1/media" ? (post ? "create" : "list") : path === "ig1/media_publish" ? "publish" : meta.containers.has(path) ? "status" : "media";
  calls.push({ name, p });
  const h = meta.hook(name, p);
  if (h && h !== "die") return bad(h.code, h.sub, h.message);
  const end = (o) => { if (h === "die") throw new Error("connection lost"); return J(o); };
  if (name === "code") { assert.equal(p.redirect_uri, `${ORIGIN}/admin/instagram/callback`); assert.equal(p.client_secret, "app-secret"); return p.code === "CODE1" ? end({ access_token: meta.token }) : bad(100, 36009); }
  if (name === "renew") { assert.equal(p.fb_exchange_token, "TOKEN-ONE"); meta.expires = now + 60 * DAY; meta.token = "TOKEN-TWO"; return end({ access_token: "TOKEN-TWO" }); }
  if (name === "debug") { assert.equal(init.headers.Authorization, "Bearer app-id|app-secret"); return end({ data: { is_valid: true, scopes: meta.scopes, expires_at: Math.floor(meta.expires / 1000) } }); }
  assert.equal(init.headers.Authorization, `Bearer ${meta.token}`);
  if (name === "accounts") return end({ data: meta.accounts });
  if (name === "create") { const id = `c${++meta.n}`; meta.containers.set(id, { polls: 0, caption: p.caption, status: null, at: now }); return end({ id }); }
  if (name === "status") {
    const c = meta.containers.get(path);
    if (!c.status) { c.polls++; if (now - c.at > DAY) c.status = "EXPIRED"; else if (c.polls >= meta.ready) c.status = "FINISHED"; }
    return end({ id: path, status_code: c.status || "IN_PROGRESS", status: c.text || "" });
  }
  if (name === "publish") {
    const c = meta.containers.get(p.creation_id);
    if (c.status !== "FINISHED") return bad(9007, 2207027);
    c.status = "PUBLISHED";
    const id = `m${meta.posts.length + 1}`;
    meta.posts.push({ id, caption: c.caption, timestamp: new Date(now).toISOString().replace(/\.\d+Z/, "+0000"), permalink: `https://www.instagram.com/reel/${id}/` });
    return end({ id });
  }
  if (name === "list") return end({ data: [...meta.posts].reverse() });
  return end(meta.posts.find((x) => x.id === path));
};

const get = (path, headers = AUTH) => worker.fetch(new Request(ORIGIN + path, { headers }), env);
const press = (name, fields = {}, headers = { ...AUTH, Origin: ORIGIN }) => worker.fetch(new Request(`${ORIGIN}/admin/instagram/${name}`, { method: "POST", headers, body: new URLSearchParams(fields) }), env);
const cron = async (c = INSTAGRAM_CRON) => { const w = []; await worker.scheduled({ cron: c }, env, { waitUntil: (x) => w.push(x) }); await Promise.all(w); };
const said = (r) => { const l = new URL(r.headers.get("Location")); return l.searchParams.get("err") || `ok:${l.searchParams.get("ok")}`; };
const rows = () => db.prepare("SELECT * FROM instagram_queue ORDER BY id").all();
const settings = () => db.prepare("SELECT * FROM instagram_settings").get();
const count = (name) => calls.filter((c) => c.name === name).length;
const page = async () => (await get("/admin/instagram")).text();
const later = async (ms) => { now += ms; await cron(); };
const add = (n, extra = {}) => db.prepare("INSERT INTO instagram_queue (r2_key, cover_key, caption, is_ai) VALUES (?, ?, ?, ?)").run(`daily/2026-12-24/ornek-${n}-en-ig.mp4`, `daily/2026-12-24/ornek-${n}-en-poster.jpg`, extra.caption || `Video ${n}. #ornek`, extra.ai || 0);
const addOn = (day, name) => db.prepare("INSERT INTO instagram_queue (r2_key, caption) VALUES (?, ?)").run(`daily/${day}/${name}-en-ig.mp4`, name);
// The next `times` writes that match fail, like a short database fault.
const breakDb = (re, times = 1) => { const d = env.DB, o = d.prepare, w = (st, sql) => { const hit = () => { if (times > 0 && re.test(sql)) { times--; throw new Error("D1_ERROR"); } }; return { ...st, bind: (...a) => w(st.bind(...a), sql), run: async () => { hit(); return st.run(); }, first: async () => { hit(); return st.first(); } }; }; d.prepare = (sql) => w(o(sql), sql); };
const crons = async (n) => { for (let i = 0; i < n; i++) await later(5 * MIN); };
async function connect() {
  const r = await get("/admin/instagram/connect");
  const cookie = r.headers.get("Set-Cookie").split(";")[0];
  return get(`/admin/instagram/callback?code=CODE1&state=${cookie.split("=")[1]}`, { ...AUTH, Cookie: cookie });
}
const ready = async (videos = 2) => { await connect(); for (let i = 1; i <= videos; i++) add(i); };

beforeEach(() => {
  now = Date.parse("2026-12-24T22:58:00Z"); // 17:58 in New York, the default time is 18:00
  db = new DatabaseSync(":memory:"); meta = newMeta(); calls = []; logs = [];
  console.error = (...a) => logs.push(a.join(" "));
  env = { ADMIN_PASSWORD: "pw-test-123", INSTAGRAM_APP_ID: "app-id", INSTAGRAM_APP_SECRET: "app-secret", INSTAGRAM_CONFIG_ID: "cfg-1", DB: fakeD1(db) };
});

test("New York day and hour, summer and winter", () => {
  assert.deepEqual(nyTime(Date.parse("2026-12-25T04:30:00Z")), { day: "2026-12-24", hour: 23 });
  assert.deepEqual(nyTime(Date.parse("2026-07-01T04:30:00Z")), { day: "2026-07-01", hour: 0 });
});

test("logged out: nothing is shown, no button works, Meta is not called", async () => {
  await ready(); calls = [];
  for (const p of ["", "/connect", "/callback?code=CODE1&state=x"]) { const r = await get("/admin/instagram" + p, {}); assert.equal(r.status, 401); assert.ok(!(await r.text()).includes("ornekhesap")); }
  for (const a of ["start", "now", "pause", "disconnect"]) assert.equal((await press(a, { id: 1 }, { Origin: ORIGIN })).status, 401);
  assert.equal(calls.length, 0); assert.equal(settings().running, 0);
});

test("every button needs our own Origin and POST", async () => {
  await ready();
  for (const a of ["pause", "start", "hour", "skip", "restore", "now", "disconnect"]) {
    assert.equal((await press(a, { id: 1, hour: 9 }, AUTH)).status, 403, a);
    assert.equal((await press(a, { id: 1, hour: 9 }, { ...AUTH, Origin: "https://evil.example" })).status, 403, a);
    assert.equal((await get(`/admin/instagram/${a}`)).status, 405, a);
  }
  assert.equal(settings().running, 0); assert.equal(settings().hour, 18); assert.equal(rows()[0].status, "waiting"); assert.equal(count("create"), 0);
  assert.ok(db.prepare("SELECT 1 FROM instagram_auth").get());
});

test("without the secrets: quiet page, the cron touches nothing", async () => {
  delete env.INSTAGRAM_APP_SECRET;
  await cron();
  assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master").get().n, 0);
  assert.match(await page(), /Kurulum bekliyor/);
  assert.match(said(await get("/admin/instagram/connect")), /henüz girilmedi/);
});

test("connect: state cookie, no scope, token sealed, never shown or logged", async () => {
  const r = await get("/admin/instagram/connect"), to = new URL(r.headers.get("Location")), cookie = r.headers.get("Set-Cookie");
  assert.equal(to.origin + to.pathname, "https://www.facebook.com/v26.0/dialog/oauth");
  assert.equal(to.searchParams.get("config_id"), "cfg-1"); assert.equal(to.searchParams.get("scope"), null);
  assert.match(cookie, /HttpOnly; Secure; SameSite=Lax/); assert.ok(cookie.startsWith(`ig_state=${to.searchParams.get("state")};`));
  const pair = cookie.split(";")[0];
  for (const [state, c] of [["0".repeat(48), pair], [to.searchParams.get("state"), ""], ["", "ig_state="]]) assert.match(said(await get(`/admin/instagram/callback?code=CODE1&state=${state}`, { ...AUTH, Cookie: c })), /Güvenlik/);
  assert.equal(count("code"), 0);
  assert.equal(said(await connect()), "ok:connected");
  assert.ok(!JSON.stringify(db.prepare("SELECT * FROM instagram_auth").all()).includes("TOKEN"));
  const html = await page();
  assert.match(html, /@ornekhesap/); assert.match(html, /Kapalı/); assert.ok(!html.includes("TOKEN") && !html.includes("app-secret"));
  assert.ok(!logs.join().includes("TOKEN"));
});

test("connect is refused with a clear reason: permission missing, no account, two accounts", async () => {
  meta.scopes = ["instagram_basic"]; assert.match(said(await connect()), /Paylaşım izni/);
  meta = newMeta(); meta.accounts = []; assert.match(said(await connect()), /hesabı görünmüyor/);
  meta = newMeta(); meta.accounts = [{ id: "ig1" }, { id: "ig2" }]; assert.match(said(await connect()), /yalnız birini/);
  assert.equal(db.prepare("SELECT count(*) n FROM instagram_auth").get().n, 0);
});

test("paused by default: days pass, nothing goes out until Start", async () => {
  await ready();
  for (let i = 0; i < 40; i++) await later(2 * HOUR);
  assert.equal(count("create"), 0); assert.equal(meta.posts.length, 0);
});

test("happy path: at the chosen hour, one a day, then the next one the next day", async () => {
  await ready(3); await press("start");
  assert.match(await page(), /Bugün 18:00/);
  await cron(); assert.equal(count("create"), 0, "17:58 is too early");
  await later(5 * MIN); // 18:03
  const c = calls.find((x) => x.name === "create").p;
  assert.deepEqual(c, { media_type: "REELS", video_url: "https://api.promovote.com/media/daily/2026-12-24/ornek-1-en-ig.mp4", caption: "Video 1. #ornek", share_to_feed: "true", cover_url: "https://api.promovote.com/media/daily/2026-12-24/ornek-1-en-poster.jpg" });
  assert.match(await page(), /Instagram videoyu hazırlıyor/);
  await later(5 * MIN);
  assert.equal(meta.posts.length, 1); assert.equal(rows()[0].status, "posted");
  assert.match(await page(), /href="https:\/\/www\.instagram\.com\/reel\/m1\/"/);
  for (let i = 0; i < 280; i++) await later(5 * MIN); // to 17:28 the next day
  assert.equal(meta.posts.length, 1, "one a day");
  for (let i = 0; i < 12; i++) await later(5 * MIN);
  assert.deepEqual(meta.posts.map((x) => x.caption), ["Video 1. #ornek", "Video 2. #ornek"]);
  assert.equal(count("create"), 2);
});

test("the AI label is sent only for a marked video", async () => {
  await connect(); add(1, { ai: 1 }); await press("now", { id: 1 });
  assert.equal(calls.find((x) => x.name === "create").p.is_ai_generated, "true");
});

test("slow processing: waits on the same container; gives up after 3 hours", async () => {
  await ready(); await press("start"); meta.ready = 6;
  for (let i = 0; i < 6; i++) await later(5 * MIN);
  assert.equal(meta.posts.length, 0); assert.equal(rows()[0].status, "processing");
  await later(5 * MIN);
  assert.equal(meta.posts.length, 1); assert.equal(count("create"), 1);
  meta.ready = 1e9; now += DAY - 35 * MIN;
  for (let i = 0; i < 45; i++) await later(5 * MIN);
  assert.equal(rows()[1].status, "failed"); assert.match(rows()[1].error, /3 saatte/); assert.equal(meta.posts.length, 1);
});

test("expired token: stops, says reconnect, keeps the video; after reconnect and Start it goes once", async () => {
  await ready(); await press("start"); await later(5 * MIN);
  meta.hook = () => ({ code: 190, sub: 463, message: "Error validating access token EAAB" + "x".repeat(60) });
  await later(5 * MIN);
  assert.equal(settings().running, 0); assert.equal(rows()[0].status, "waiting"); assert.equal(rows()[0].container_id, "c1");
  const html = await page(); assert.match(html, /yeniden bağla/i); assert.match(html, /Sorun var/); assert.ok(!html.includes("EAAB")); assert.ok(!logs.join().includes("EAAB"));
  assert.match(said(await press("start")), /Önce Instagram/);
  meta.hook = () => null;
  await connect(); await press("start"); await later(5 * MIN);
  assert.equal(meta.posts.length, 1); assert.equal(count("create"), 1, "the old container was used");
});

test("a token with an end date is renewed before it ends, at most one try a day; when that fails the page asks to reconnect", async () => {
  meta.expires = now + 60 * DAY; await ready();
  await cron(); assert.equal(count("renew"), 0);
  now += 51 * DAY; await cron();
  assert.equal(count("renew"), 1); assert.ok(db.prepare("SELECT expires_at e FROM instagram_auth").get().e > now + 50 * DAY);
  assert.ok(!JSON.stringify(db.prepare("SELECT * FROM instagram_auth").all()).includes("TOKEN"));
  db.prepare("DELETE FROM instagram_auth").run(); meta = newMeta(); meta.expires = now + 5 * DAY; await connect(); calls = [];
  meta.hook = (n) => (n === "renew" ? { code: 100 } : null);
  await cron(); await later(5 * MIN); assert.equal(count("renew"), 1);
  assert.match(await page(), /süresi bitiyor/);
  now += 6 * DAY; await press("start"); assert.equal(settings().running, 0);
});

test("rate limit: waits an hour; daily limit: the same video goes the next day", async () => {
  await ready(); await press("start");
  meta.hook = (n) => (n === "create" ? { code: 4 } : null);
  await later(5 * MIN); await later(5 * MIN); await later(5 * MIN);
  assert.equal(count("create"), 1); assert.match(rows()[0].error, /Bir saat/);
  meta.hook = (n) => (n === "publish" ? { code: 9, sub: 2207042 } : null);
  await later(55 * MIN); await later(5 * MIN); await later(5 * MIN);
  assert.equal(count("publish"), 1); assert.equal(rows()[0].status, "waiting"); assert.equal(rows()[1].status, "waiting"); assert.match(await page(), /sınırı doldu. Video sırada kaldı/);
  meta.hook = () => null; now += DAY - 80 * MIN;
  for (let i = 0; i < 6; i++) await later(5 * MIN);
  assert.equal(meta.posts.length, 1); assert.equal(rows()[0].status, "posted"); assert.equal(rows()[1].status, "waiting");
});

test("spam warning: everything stops, that video is not retried", async () => {
  await ready(); await press("start"); meta.hook = (n) => (n === "publish" ? { code: 4, sub: 2207051 } : null);
  for (let i = 0; i < 300; i++) await later(10 * MIN);
  assert.equal(count("publish"), 1); assert.equal(settings().running, 0); assert.equal(rows()[0].status, "failed"); assert.match(await page(), /spam/);
});

test("crash between create and publish: the next run goes on with the same container", async () => {
  await ready(); await press("start"); await later(5 * MIN);
  // The worker dies after taking the row: the lease is still on it.
  db.prepare("UPDATE instagram_queue SET wait_until = ? WHERE id = 1").run(now + 3 * MIN);
  await later(1 * MIN); assert.equal(count("status"), 0);
  await later(5 * MIN);
  assert.equal(count("create"), 1); assert.equal(meta.posts.length, 1);
});

test("crash after publish: Meta is asked, nothing is posted twice", async () => {
  await ready(); await press("start"); await later(5 * MIN);
  meta.hook = (n) => (n === "publish" ? "die" : null); // published, but the answer is lost
  await later(5 * MIN);
  assert.equal(meta.posts.length, 1); assert.equal(rows()[0].status, "publishing");
  meta.hook = () => null; await later(5 * MIN);
  assert.equal(rows()[0].status, "posted"); assert.equal(rows()[0].permalink, "https://www.instagram.com/reel/m1/");
  assert.equal(count("publish"), 1); assert.equal(meta.posts.length, 1);
});

test("crash just before the publish call: repeated only after 10 minutes and only on the same container", async () => {
  await ready(); await press("start"); await later(5 * MIN);
  meta.containers.get("c1").status = "FINISHED";
  db.prepare("UPDATE instagram_queue SET status = 'publishing', publish_at = ?, wait_until = 0 WHERE id = 1").run(now);
  await later(5 * MIN); assert.equal(count("publish"), 0);
  await later(5 * MIN); assert.equal(count("publish"), 1);
  assert.equal(meta.posts.length, 1); assert.equal(count("create"), 1);
});

test("no way to know: marked, stopped, never repeated and cannot be put back", async () => {
  await ready(); await press("start"); await later(5 * MIN);
  meta.hook = (n) => (n === "publish" ? "die" : null); await later(5 * MIN);
  meta.hook = () => null; meta.containers.get("c1").status = "EXPIRED"; meta.posts = [];
  await later(15 * MIN);
  assert.equal(rows()[0].status, "unsure"); assert.equal(settings().running, 0); assert.match(await page(), /Belli değil/);
  assert.match(said(await press("restore", { id: 1 })), /geri alınamaz/);
  assert.match(said(await press("now", { id: 2 })), /Bugün zaten/);
  assert.equal(count("publish"), 1);
});

test("double cron at the same moment, on every step: one container, one post", async () => {
  await ready(3); await press("start"); now += 5 * MIN;
  for (let i = 0; i < 6; i++) { await Promise.all([cron(), cron(), cron(), cron()]); now += 5 * MIN; }
  assert.equal(count("create"), 1); assert.equal(count("publish"), 1); assert.equal(meta.posts.length, 1);
});

const duringStatus = async (fn) => {
  let once = true; const real = globalThis.fetch;
  globalThis.fetch = async (...a) => { const r = await real(...a); if (once && calls.at(-1).name === "status") { once = false; await fn(); } return r; };
  try { await later(5 * MIN); } finally { globalThis.fetch = real; }
};
test("Pause while Meta is being asked: that run does not publish any more", async () => {
  await ready(); await press("start"); await later(5 * MIN);
  await duringStatus(() => press("pause"));
  assert.equal(count("publish"), 0); assert.equal(rows()[0].status, "waiting");
});
test("the old worker cannot publish after the row was paused and taken again", async () => {
  await ready(); await press("start"); await later(5 * MIN);
  await duringStatus(async () => { await press("pause"); db.prepare("UPDATE instagram_queue SET status = 'processing', manual = 1, wait_until = 7 WHERE id = 1").run(); });
  assert.equal(count("publish"), 0, "the row belongs to the new worker");
  await later(5 * MIN); await later(5 * MIN);
  assert.equal(count("publish"), 1); assert.equal(meta.posts.length, 1); assert.equal(rows()[0].status, "posted");
});
test("Pause and Post now while Meta is being asked: one post", async () => {
  await ready(); await press("start"); await later(5 * MIN);
  await duringStatus(async () => { await press("pause"); await press("now", { id: 1 }); });
  await later(5 * MIN); await later(5 * MIN);
  assert.equal(count("publish"), 1); assert.equal(meta.posts.length, 1); assert.equal(rows()[0].status, "posted");
});

test("the TikTok cron does not start Instagram, and the Instagram cron does not start TikTok", async () => {
  await ready(); await press("start"); now += 5 * MIN; calls = [];
  await cron("17 21 * * *"); assert.equal(calls.length, 0);
  assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'tiktok_auth'").get());
  db.exec("DROP TABLE tiktok_auth"); await cron();
  assert.ok(!db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'tiktok_auth'").get()); assert.equal(count("create"), 1);
});

test("Pause in the middle: nothing is published; Start goes on with the same container", async () => {
  await ready(); await press("start"); await later(5 * MIN);
  assert.equal(said(await press("pause")), "ok:paused");
  for (let i = 0; i < 5; i++) await later(5 * MIN);
  assert.equal(meta.posts.length, 0); assert.equal(rows()[0].status, "waiting");
  await press("start"); await later(5 * MIN);
  assert.equal(meta.posts.length, 1); assert.equal(count("create"), 1);
});

test("Post now works while paused, once a day, and automatic posting stays off", async () => {
  await ready(3);
  assert.equal(said(await press("now", { id: 2 })), "ok:now");
  assert.match(said(await press("now", { id: 1 })), /yolda/);
  await later(5 * MIN);
  assert.equal(meta.posts[0].caption, "Video 2. #ornek"); assert.equal(settings().running, 0);
  assert.match(said(await press("now", { id: 1 })), /Bugün zaten/);
  assert.match(said(await press("now", { id: 2 })), /artık sırada değil/);
  await press("start"); await later(5 * MIN); await later(5 * MIN);
  assert.equal(meta.posts.length, 1, "today is used");
});

test("Post now tells the reason at once when Meta says no", async () => {
  await ready(1); meta.hook = (n) => (n === "create" ? { code: 36003, sub: 2207026 } : null);
  assert.match(said(await press("now", { id: 1 })), /biçimini kabul etmedi/);
  assert.equal(rows()[0].status, "failed");
  assert.equal(said(await press("restore", { id: 1 })), "ok:restored"); assert.equal(rows()[0].status, "waiting");
});

test("skip one, put it back, change the hour", async () => {
  await ready(2);
  assert.equal(said(await press("skip", { id: 1 })), "ok:skipped"); assert.match(await page(), /Atlandı/);
  await press("start"); await later(5 * MIN); assert.equal(calls.find((x) => x.name === "create").p.caption, "Video 2. #ornek");
  assert.equal(said(await press("restore", { id: 1 })), "ok:restored");
  assert.equal(said(await press("hour", { hour: "9" })), "ok:hour"); assert.equal(settings().hour, 9);
  for (const h of ["3", "23", "x", ""]) assert.match(said(await press("hour", { hour: h })), /Saat seçilmedi/);
});

test("two broken videos in a row stop the machine with the last reason", async () => {
  await ready(3); await press("start"); meta.hook = (n) => (n === "create" ? { code: 36003, sub: 2207026 } : null);
  await later(5 * MIN); assert.equal(settings().running, 1); await later(DAY);
  assert.equal(settings().running, 0); assert.match(settings().note, /iki video gitmedi/); assert.equal(rows()[2].status, "waiting");
});

test("a missing permission stops at once and burns no video", async () => {
  await ready(); await press("start"); meta.hook = (n) => (n === "create" ? { code: 10 } : null);
  await later(5 * MIN); assert.equal(settings().running, 0); assert.equal(rows()[0].status, "waiting"); assert.match(settings().note, /izni eksik/);
});

test("another account: old containers are dropped and Start is asked again; disconnect stops", async () => {
  await ready(); await press("start"); await later(5 * MIN); assert.equal(rows()[0].container_id, "c1");
  meta.accounts = [{ id: "ig9", username: "baska" }]; await connect();
  assert.equal(settings().running, 0); assert.equal(rows()[0].container_id, null);
  assert.equal(said(await press("disconnect")), "ok:disconnected"); assert.equal(db.prepare("SELECT count(*) n FROM instagram_auth").get().n, 0);
  calls = []; await later(DAY); assert.equal(calls.length, 0);
});

test("texts are escaped; a message in the address cannot add HTML; only instagram.com links are shown", async () => {
  await connect(); add(1, { caption: '<img src=x onerror="a()"> & video' }); add(2);
  db.prepare("UPDATE instagram_queue SET status = 'posted', done_at = 1, permalink = 'javascript:alert(1)' WHERE id = 2").run();
  const html = await (await get("/admin/instagram?ok=constructor&err=" + encodeURIComponent("<script>x</script>"))).text();
  assert.ok(html.includes("&lt;img src=x onerror=&quot;a()&quot;&gt; &amp; video")); assert.ok(!html.includes("<script>x") && !html.includes("javascript:alert") && !html.includes("function Object"));
});

test("a database fault right after a good publish: found at Meta, never 'failed', one post", async () => {
  await ready(); await press("start"); await later(5 * MIN);
  breakDb(/SET status = 'posted'/); await later(5 * MIN);
  assert.equal(meta.posts.length, 1); assert.equal(rows()[0].status, "publishing");
  assert.match(said(await press("restore", { id: 1 })), /geri alınamaz/); assert.match(said(await press("now", { id: 1 })), /Şimdi gönderilemedi/);
  await crons(4); assert.equal(rows()[0].status, "posted"); assert.equal(count("publish"), 1);
});
test("a database fault while noting a lost publish answer: same safety", async () => {
  await ready(); await press("start"); await later(5 * MIN);
  meta.hook = (n) => (n === "publish" ? "die" : null); breakDb(/SET wait_until = \?1, error/); await later(5 * MIN);
  meta.hook = () => null; await crons(4);
  assert.equal(rows()[0].status, "posted"); assert.equal(meta.posts.length, 1);
});
test("already published when asked, and the database or the media list fails: not 'failed'", async () => {
  await ready(); await press("start"); await later(5 * MIN);
  meta.containers.get("c1").status = "PUBLISHED"; breakDb(/SET status = 'posted'/); meta.hook = (n) => (n === "list" ? { code: 100 } : null);
  await later(5 * MIN); assert.notEqual(rows()[0].status, "failed");
  await crons(4); assert.equal(rows()[0].status, "posted"); assert.equal(count("publish"), 0);
});

for (const stopBy of ["pause", "disconnect"]) test(`${stopBy} after an unclear Post now: nothing is published later`, async () => {
  await ready(); meta.hook = (n) => (n === "publish" ? { code: 2 } : null);
  await press("now", { id: 1 }); await later(5 * MIN); assert.equal(rows()[0].status, "publishing");
  await press(stopBy); meta.hook = () => null;
  if (stopBy === "disconnect") { assert.match(await page(), /yeniden bağlayınca bakılacak/); await connect(); }
  await crons(12);
  assert.equal(meta.posts.length, 0); assert.equal(rows()[0].status, "waiting"); assert.equal(settings().running, 0);
  await press("start"); await crons(6); assert.equal(meta.posts.length, 1, "Start sends it once");
});

test("publish always refused as not ready: six tries, then failed, the queue goes on", async () => {
  await ready(); await press("start"); meta.hook = (n) => (n === "publish" ? { code: 9007, sub: 2207027 } : null);
  await crons(12 * 12); assert.equal(count("publish"), 6); assert.equal(count("create"), 1); assert.equal(rows()[0].status, "failed");
});
test("publish always rate limited: only inside the hours, stops by itself on the third day", async () => {
  await ready(); await press("start"); let outside = 0;
  meta.hook = (n) => { if (n !== "publish") return null; const h = nyTime(now).hour; if (h < 18 || h > 20) outside++; return { code: 4 }; };
  await crons(12 * 24 * 5);
  assert.equal(outside, 0); assert.ok(count("publish") <= 9, String(count("publish"))); assert.equal(meta.posts.length, 0);
  assert.equal(settings().running, 0); assert.match(settings().note, /3 gün arka arkaya/); assert.ok(rows().every((r) => r.status === "waiting"));
});

test("lost publish answer, Meta lags, the repeat gets a clear no: never 'failed', never sent again", async () => {
  await ready(); await press("start"); await later(5 * MIN);
  let n = 0, hide = true; const real = globalThis.fetch;
  meta.hook = (x) => (x === "publish" ? (n++ ? { code: 100, message: "already published" } : "die") : null);
  globalThis.fetch = async (...a) => { const r = await real(...a), c = calls.at(-1).name; return !hide ? r : c === "list" ? Response.json({ data: [] }) : c === "status" ? Response.json({ status_code: "FINISHED" }) : r; };
  try {
    await crons(6); assert.ok(n >= 2); assert.equal(rows()[0].status, "publishing");
    hide = false; await crons(4);
    assert.equal(rows()[0].status, "posted"); assert.equal(meta.posts.length, 1);
    db.exec("UPDATE instagram_queue SET status = 'publishing', done_at = NULL, media_id = NULL WHERE id = 1"); hide = true;
    await crons(30); assert.equal(rows()[0].status, "unsure"); assert.equal(settings().running, 0);
    assert.match(said(await press("restore", { id: 1 })), /geri alınamaz/); assert.equal(meta.posts.length, 1);
  } finally { globalThis.fetch = real; }
});

test("Meta is down for 90 minutes: the same video still goes the same evening", async () => {
  await ready(); await press("start"); meta.hook = () => ({ code: 2 }); await crons(18);
  assert.equal(rows()[0].status, "claimed"); meta.hook = () => null; await crons(6);
  assert.deepEqual(meta.posts.map((x) => x.caption), ["Video 1. #ornek"]);
});
test("Meta is down all evening: back in the queue, not failed, goes the next day", async () => {
  await ready(1); await press("start"); meta.hook = () => ({ code: 2 }); await crons(12 * 5);
  assert.equal(rows()[0].status, "waiting"); assert.match(rows()[0].error, /sırada kaldı/); assert.equal(settings().running, 1);
  meta.hook = () => null; await crons(12 * 20); assert.equal(meta.posts.length, 1); assert.equal(settings().misses, 0);
});

test("the container expired while paused: a new one is made, one post", async () => {
  await ready(); await press("start"); await later(5 * MIN); await press("pause"); await press("start");
  meta.containers.get("c1").status = "EXPIRED"; await crons(6);
  assert.equal(count("create"), 2); assert.equal(meta.posts.length, 1);
});

test("Pause during the publish call and a clear no: the row is free, no new container while paused", async () => {
  await ready(); await press("start"); await later(5 * MIN); const real = globalThis.fetch; let once = true;
  globalThis.fetch = async (...a) => { const r = await real(...a); if (once && calls.at(-1).name === "publish") { once = false; await press("pause"); } return r; };
  meta.hook = (n) => (n === "publish" ? { code: 4 } : null);
  try { await later(5 * MIN); } finally { globalThis.fetch = real; }
  meta.hook = () => null; assert.equal(rows()[0].status, "waiting");
  await crons(12 * 30); assert.equal(count("create"), 1); assert.equal(meta.posts.length, 0);
  assert.equal(said(await press("now", { id: 2 })), "ok:now");
});

test("disconnect, then another account: old containers are dropped, an unclear video becomes 'unsure'", async () => {
  await ready(); await press("start"); await later(5 * MIN); await press("disconnect");
  db.prepare("UPDATE instagram_queue SET publish_at = ?, container_id = 'c9' WHERE id = 2").run(now);
  meta.accounts = [{ id: "ig9", username: "baska" }]; await connect();
  assert.equal(rows()[0].container_id, null); assert.equal(rows()[0].status, "waiting"); assert.equal(rows()[1].status, "unsure"); assert.match(settings().note, /Başka bir hesap/);
});
test("disconnect, then the same account: the container is kept", async () => {
  await ready(); await press("start"); await later(5 * MIN); await press("disconnect"); await connect(); await press("start"); await crons(3);
  assert.equal(count("create"), 1); assert.equal(meta.posts.length, 1);
});

test("a skipped video can be put back after any number of posts", async () => {
  await ready(1); for (let i = 0; i < 30; i++) db.prepare("INSERT INTO instagram_queue (r2_key, caption, status, done_at) VALUES (?, 'x', 'posted', ?)").run("daily/2026-11-01/p" + i + ".mp4", now - i * DAY);
  await press("skip", { id: 1 }); const html = await page();
  assert.match(html, /Atlananlar/); assert.ok(html.includes("Video 1.") && html.includes("/instagram/restore"));
});

test("the day's own video goes first, older ones are the reserve, a later date waits; the page shows the same order", async () => {
  await connect(); addOn("2026-12-22", "eski"); addOn("2026-12-26", "ileri"); addOn("2026-12-24", "bugun-a"); addOn("2026-12-24", "bugun-b"); await press("start");
  const html = await page(), at = ["bugun-a", "bugun-b", "ileri", "eski"].map((x) => html.indexOf(`<p class="ig-c">${x}</p>`));
  assert.ok(at[0] > 0); assert.deepEqual([...at].sort((a, b) => a - b), at);
  await crons(12 * 24 * 4); assert.deepEqual(meta.posts.map((x) => x.caption), ["bugun-a", "bugun-b", "ileri", "eski"]);
});

test("a connection that lacks something says what to change, not only 'reconnect'", async () => {
  meta.scopes = []; assert.match(said(await connect()), /instagram_content_publish izinleri seçili/);
  meta = newMeta(); meta.accounts = []; assert.match(said(await connect()), /business_management/);
});
test("daily limit on Post now while automatic posting is off: no promise of a retry", async () => {
  await ready(1); meta.hook = (n) => (n === "create" ? { code: 9, sub: 2207042 } : null);
  const t = said(await press("now", { id: 1 })); assert.match(t, /Video sırada kaldı/); assert.ok(!/denenecek/.test(t));
});
test("a spam warning stays after reconnect, Pause and disconnect; only Start clears it", async () => {
  await ready(); await press("start"); meta.hook = (n) => (n === "create" ? { code: 4, sub: 2207051 } : null); await later(5 * MIN);
  meta.hook = () => null; await connect(); assert.match(settings().note, /spam/);
  await press("pause"); await press("disconnect"); await connect(); assert.match(settings().note, /spam/);
  await press("start"); assert.equal(settings().note, null);
});

test("the one trigger also runs the daily TikTok job, once a day at 21:15 UTC", async () => {
  await ready(0);
  const at = async (iso) => { db.exec("DROP TABLE IF EXISTS tiktok_auth"); const w = []; await worker.scheduled({ cron: INSTAGRAM_CRON, scheduledTime: Date.parse(iso) }, env, { waitUntil: (x) => w.push(x) }); await Promise.all(w); return !!db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'tiktok_auth'").get(); };
  let runs = 0; for (let m = 0; m < 1440; m += 5) if (await at(new Date(Date.UTC(2026, 11, 24, 0, m)).toISOString())) runs++;
  assert.equal(runs, 1); assert.equal(await at("2026-12-24T21:15:00Z"), true);
});
test("cron text is the one in wrangler.jsonc, one trigger for both jobs, the table is the same in all three places", async () => {
  const wr = await readFile(new URL("../wrangler.jsonc", import.meta.url), "utf8");
  assert.ok(wr.includes(`"crons": ["${INSTAGRAM_CRON}"]`), "one trigger: the account has no room for another");
  await ready(0);
  const a = db.prepare("SELECT sql FROM sqlite_master WHERE name = 'instagram_queue'").get().sql.replace(/\s+/g, " ");
  const b = new DatabaseSync(":memory:"); b.exec(await readFile(new URL("../schema.sql", import.meta.url), "utf8"));
  assert.equal(b.prepare("SELECT sql FROM sqlite_master WHERE name = 'instagram_queue'").get().sql.replace(/\s+/g, " "), a);
  const c = new DatabaseSync(":memory:"); c.exec(execFileSync("python3", ["-c", "import instagram_queue as i; print(i.TABLE)"], { cwd: new URL("../../../scripts/", import.meta.url), env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } }).toString());
  assert.equal(c.prepare("SELECT sql FROM sqlite_master").get().sql.replace(/\s+/g, " "), a);
});

test("the queue script: English and known apps only, text without repeats, same video twice gives one row", async () => {
  const out = execFileSync("python3", ["-c", `
import json, instagram_queue as i
p = i.pick({"hauling-x.en", "hauling-x.tr", "poleris", "secretgame.en", "secretgame", "promovote-a.b.en", "dovelet-y"})
m = {"title": "Take it with you", "description": "Take it with you. Don't wait.", "hashtags": ["A", "B"]}
n = {"title": "New!", "description": "Other text.", "hashtags": []}
r = {"r2_key": "daily/2026-12-24/a-en-ig.mp4", "sha256": "s1", "cover_key": "daily/2026-12-24/a-en-poster.jpg", "caption": "Don't wait", "is_ai": False}
print(json.dumps([p, i.caption_of("poleris", m), i.caption_of("poleris", n), i.insert_sql([r, r, {**r, "r2_key": "daily/2026-12-25/a-en-ig.mp4"}])]))`],
    { cwd: new URL("../../../scripts/", import.meta.url), env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
  const [p, m, n, sql] = JSON.parse(out);
  assert.deepEqual(p, { "hauling-x-en": ["haulingempire", "hauling-x.en"], poleris: ["poleris", "poleris"] });
  assert.equal(m, "Take it with you. Don't wait. #A #B"); assert.equal(n, "New. Other text.");
  const d = new DatabaseSync(":memory:"); d.exec(sql); d.exec("UPDATE instagram_queue SET status = 'posted'"); d.exec(sql);
  assert.deepEqual(d.prepare("SELECT caption, status FROM instagram_queue").all().map((x) => ({ ...x })), [{ caption: "Don't wait", status: "posted" }]);
});
