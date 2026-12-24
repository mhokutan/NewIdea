// TikTok admin flow with a fake TikTok API and an in-memory D1 (node:sqlite). Run: node --test web/landing/tests/tiktok.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { handleTiktok, seal, unseal, tiktokCron } from "../src/tiktok.js";
import { nyDay } from "../src/admin-calc.js";

function fakeD1(db) {
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    run: async () => { db.prepare(sql).run(...args); return { success: true }; },
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
  });
  return { prepare: (sql) => stmt(sql), batch: async (list) => { for (const s of list) await s.run(); } };
}
function appdb() {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE promos (id TEXT, slug TEXT, title TEXT, description TEXT, creator_profile_id TEXT, status TEXT, live_at TEXT, lang TEXT DEFAULT 'en'); CREATE TABLE promo_hashtags (promo_id TEXT, tag TEXT, position INTEGER);
    CREATE TABLE promo_videos (promo_id TEXT, label TEXT, mp4_url TEXT, duration_ms INTEGER);
    CREATE TABLE profiles (id TEXT, handle TEXT); CREATE TABLE creator_details (profile_id TEXT, founder_owned INTEGER);
    INSERT INTO profiles VALUES ('p1','haulingempire'); INSERT INTO creator_details VALUES ('p1',1);
    INSERT INTO promos VALUES ('x1','hauling-empire-run-the-company','You run the company','Start with one van.','p1','live',strftime('%Y-%m-%dT%H:%M:%fZ','now'),'en'); INSERT INTO promo_hashtags VALUES ('x1','tycoon',0);
    INSERT INTO promos (id,slug,title,description,creator_profile_id,status,live_at) VALUES ('x2','hauling-empire-first-truck','First truck','Get the keys.','p1','live','2026-10-02T12:00:00.000Z');
    INSERT INTO promo_videos VALUES ('x2','A','https://promovote.com/media/hauling-empire-first-truck.mp4',12000);
    INSERT INTO promo_videos VALUES ('x1','A','https://promovote.com/media/hauling-empire-run-the-company.mp4',22400);`);
  return fakeD1(db);
}

const calls = [];
let expiresIn = 7200;
globalThis.fetch = async (input, init = {}) => {
  const u = String(input);
  calls.push({ u, init });
  const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
  if (u.endsWith("/v2/oauth/token/")) {
    const p = new URLSearchParams(init.body);
    assert.equal(p.get("client_secret"), "sand-secret");
    if (p.get("grant_type") === "authorization_code") { assert.equal(p.get("code"), "CODE1"); assert.equal(p.get("redirect_uri"), "https://promovote.com/admin/tiktok/callback"); }
    const n = calls.filter((c) => c.u.endsWith("/token/")).length;
    return J({ access_token: `AT${n}`, expires_in: expiresIn, refresh_token: `RT${n}`, refresh_expires_in: 15552000, open_id: "o1", scope: "user.info.basic,video.upload,video.publish" });
  }
  if (u.includes("/v2/user/info/")) return J({ data: { user: { open_id: "o1", display_name: "Hauling Empire" } }, error: { code: "ok" } });
  if (u.endsWith("/creator_info/query/")) return J({ data: { creator_username: "haulingempire", privacy_level_options: ["SELF_ONLY"], comment_disabled: false, duet_disabled: true, stitch_disabled: false, max_video_post_duration_sec: 600 }, error: { code: "ok" } });
  if (u.endsWith("/inbox/video/init/") || u.endsWith("/publish/video/init/")) return J({ data: { publish_id: "pub1", upload_url: "https://upload.example/u1" }, error: { code: "ok" } });
  if (u === "https://upload.example/u1") { assert.equal(init.headers["Content-Range"], "bytes 0-9/10"); return new Response(null, { status: 201 }); }
  if (u.endsWith("/status/fetch/")) return J({ data: { status: "SEND_TO_USER_INBOX" }, error: { code: "ok" } });
  if (u.endsWith("/oauth/revoke/")) return J({});
  throw new Error("unexpected fetch " + u);
};

const env = {
  TIKTOK_SANDBOX_CLIENT_KEY: "sand-key", TIKTOK_SANDBOX_CLIENT_SECRET: "sand-secret",
  DB: fakeD1(new DatabaseSync(":memory:")), APPDB: appdb(),
  ASSETS: { fetch: async (req) => { assert.match(new URL(req.url).pathname, /^\/media\/hauling-empire-(run-the-company|first-truck)\.mp4$/); return new Response(new Uint8Array(10)); } },
};
const deps = { adminPage: (path, title, body) => new Response(body, { headers: { "Content-Type": "text/html" } }), ADMIN_HEADERS: {} };
const go = (path, init = {}) => { const url = new URL("https://promovote.com" + path); return handleTiktok(new Request(url, init), env, url, url.pathname, deps); };
const form = (o) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

test("seal round trip and no plaintext", async () => {
  const s = await seal("k", "secret-token");
  assert.ok(!s.includes("secret-token"));
  assert.equal(await unseal("k", s), "secret-token");
});

let cookie;
test("page offers sandbox connect, connect sets state cookie and redirects to TikTok", async () => {
  assert.match(await (await go("/admin/tiktok")).text(), /connect\?mode=sandbox/);
  const r = await go("/admin/tiktok/connect?mode=sandbox");
  assert.equal(r.status, 302);
  const loc = new URL(r.headers.get("Location"));
  assert.equal(loc.origin + loc.pathname, "https://www.tiktok.com/v2/auth/authorize/");
  assert.equal(loc.searchParams.get("client_key"), "sand-key");
  assert.equal(loc.searchParams.get("scope"), "user.info.basic,video.upload,video.publish");
  cookie = r.headers.get("Set-Cookie").split(";")[0];
  assert.equal(cookie.split(".")[1], loc.searchParams.get("state"));
});

test("callback rejects a wrong state", async () => {
  const r = await go("/admin/tiktok/callback?code=CODE1&state=" + "0".repeat(48), { headers: { Cookie: cookie } });
  assert.match(r.headers.get("Location"), /err=/);
});

test("callback stores sealed tokens", async () => {
  const state = cookie.split(".")[1];
  const r = await go(`/admin/tiktok/callback?code=CODE1&state=${state}`, { headers: { Cookie: cookie } });
  assert.match(r.headers.get("Location"), /ok=connected/);
  const row = await env.DB.prepare("SELECT * FROM tiktok_auth").first();
  assert.equal(row.mode, "sandbox");
  assert.equal(row.display_name, "Hauling Empire");
  assert.ok(!row.access_enc.includes("AT1") && !row.refresh_enc.includes("RT1"));
});

test("connected page shows the post form with TikTok's privacy options", async () => {
  const html = await (await go("/admin/tiktok")).text();
  assert.match(html, /Bağlı/);
  assert.match(html, /value="SELF_ONLY"/);
  assert.match(html, /\/media\/hauling-empire-run-the-company\.mp4/);
  assert.match(html, /Duet'e izin ver \(hesapta kapalı\)/);
});

test("post needs same origin", async () => {
  const r = await go("/admin/tiktok/post", { method: "POST", body: form({ kind: "inbox", video: "/media/hauling-empire-run-the-company.mp4" }) });
  assert.equal(r.status, 403);
});

test("direct post without privacy is refused, inbox draft uploads the file", async () => {
  const bad = await go("/admin/tiktok/post", { method: "POST", headers: { Origin: "https://promovote.com" }, body: form({ kind: "direct", video: "/media/hauling-empire-run-the-company.mp4" }) });
  assert.match(bad.headers.get("Location"), /err=/);
  const r = await go("/admin/tiktok/post", { method: "POST", headers: { Origin: "https://promovote.com" }, body: form({ kind: "inbox", video: "/media/hauling-empire-run-the-company.mp4", caption: "Hi" }) });
  assert.match(r.headers.get("Location"), /ok=inbox/);
  assert.ok(calls.some((c) => c.u === "https://upload.example/u1"));
  const p = await env.DB.prepare("SELECT * FROM tiktok_posts WHERE publish_id = 'pub1'").first();
  assert.equal(p.status, "PROCESSING_UPLOAD");
  await go("/admin/tiktok");
  assert.equal((await env.DB.prepare("SELECT status FROM tiktok_posts WHERE publish_id = 'pub1'").first()).status, "SEND_TO_USER_INBOX");
});

test("unknown video is refused", async () => {
  const r = await go("/admin/tiktok/post", { method: "POST", headers: { Origin: "https://promovote.com" }, body: form({ kind: "inbox", video: "/media/../secret.mp4" }) });
  assert.match(r.headers.get("Location"), /err=/);
});

test("expired access token is refreshed", async () => {
  await env.DB.prepare("UPDATE tiktok_auth SET access_expires_at = 0").run();
  const before = calls.filter((c) => c.u.endsWith("/token/")).length;
  await go("/admin/tiktok");
  const t = calls.filter((c) => c.u.endsWith("/token/"));
  assert.equal(t.length, before + 1);
  assert.equal(new URLSearchParams(t.at(-1).init.body).get("grant_type"), "refresh_token");
  assert.ok((await env.DB.prepare("SELECT access_expires_at FROM tiktok_auth").first()).access_expires_at > Date.now());
});

const press = (act, o = {}) => go(`/admin/tiktok/${act}`, { method: "POST", headers: { Origin: "https://promovote.com" }, body: form(o) });
const one = async (sql) => env.DB.prepare(sql).first();
const drafts = async () => (await env.DB.prepare("SELECT video_path, status FROM tiktok_posts WHERE kind = 'inbox' ORDER BY id").all()).results;
const today = nyDay(Date.now());
const yesterday = () => env.DB.prepare("UPDATE tiktok_posts SET created_at = datetime(created_at, '-1 day')").run();
const queue = (key, caption = "Text") => env.DB.prepare("INSERT INTO tiktok_queue (r2_key, caption) VALUES (?1, ?2)").bind(key, caption).run();
env.MEDIA = { get: async (k) => (k.includes("broken") ? null : { arrayBuffer: async () => new Uint8Array(10).buffer }) };

test("nothing goes before Start, and an empty queue is never filled with old promos", async () => {
  await env.DB.prepare("DELETE FROM tiktok_posts").run();
  await queue(`daily/${today}/hauling-a-en.mp4`);
  await tiktokCron(env);
  assert.equal((await drafts()).length, 0);
  assert.match(await (await go("/admin/tiktok")).text(), /action="\/admin\/tiktok\/start"/);
  await env.DB.prepare("DELETE FROM tiktok_queue").run();
  await press("start");
  await tiktokCron(env);
  assert.equal((await drafts()).length, 0);
});

test("one draft a day: the day's video first, then the newest one", async () => {
  await queue(`daily/${today}/hauling-a-en.mp4`);
  await queue("daily/2026-11-01/poleris-old-en.mp4");
  await queue("daily/2026-11-02/poleris-new-en.mp4");
  await tiktokCron(env); await tiktokCron(env);
  assert.deepEqual((await drafts()).map((d) => d.video_path), [`r2:daily/${today}/hauling-a-en.mp4`]);
  await yesterday(); await tiktokCron(env); await tiktokCron(env);
  assert.deepEqual((await drafts()).map((d) => d.video_path.split("/").pop()), ["hauling-a-en.mp4", "poleris-new-en.mp4"]);
});

test("no draft while two are unanswered; passing one frees the place", async () => {
  await yesterday(); await tiktokCron(env);
  assert.equal((await drafts()).length, 2);
  const html = await (await go("/admin/tiktok")).text();
  assert.match(html, /Telefonunda 2 taslak bekliyor/);
  const waiting = await one("SELECT id FROM tiktok_queue WHERE sent_at IS NULL");
  assert.match((await press("now", { id: waiting.id })).headers.get("Location"), /err=/);
  assert.equal((await drafts()).length, 2);
  await press("dismiss", { id: (await one("SELECT MAX(id) AS id FROM tiktok_posts")).id });
  assert.deepEqual((await drafts()).map((d) => d.status), ["SEND_TO_USER_INBOX", "DISMISSED"]);
  await tiktokCron(env);
  assert.equal((await drafts()).length, 3);
});

test("a video with the held name waits, by file name or by text, also when asked by hand", async () => {
  await press("dismiss"); await yesterday();
  await queue(`daily/${today}/promovote-duel-en.mp4`);
  await queue(`daily/${today}/poleris-b-en.mp4`, "Watch it on PromoVote.");
  await tiktokCron(env);
  assert.equal((await drafts()).length, 3);
  const id = (await one("SELECT MAX(id) AS id FROM tiktok_queue")).id;
  assert.match((await press("now", { id })).headers.get("Location"), /err=/);
  assert.match(await (await go("/admin/tiktok")).text(), /Şimdilik bekleyenler/);
});

test("skip, restore and Stop", async () => {
  await queue(`daily/${today}/dropolis-c-en.mp4`);
  const id = (await one("SELECT MAX(id) AS id FROM tiktok_queue")).id;
  await press("skip", { id }); await tiktokCron(env);
  assert.equal((await drafts()).length, 3);
  await press("restore", { id }); await press("pause"); await tiktokCron(env);
  assert.equal((await drafts()).length, 3);
  await press("start"); await tiktokCron(env);
  assert.equal((await drafts()).at(-1).video_path, `r2:daily/${today}/dropolis-c-en.mp4`);
  await press("restore", { id }); // already sent: stays sent
  assert.notEqual((await one(`SELECT sent_at FROM tiktok_queue WHERE id = ${id}`)).sent_at, null);
});

test("a failed try is shown, counts for the day and can be put back", async () => {
  await press("dismiss"); await yesterday();
  await queue(`daily/${today}/broken-en.mp4`); await queue("daily/2026-11-03/poleris-d-en.mp4");
  await tiktokCron(env); await tiktokCron(env);
  assert.equal((await drafts()).at(-1).status, "FAILED");
  assert.equal((await one("SELECT sent_at FROM tiktok_queue WHERE r2_key LIKE '%broken%'")).sent_at, "skipped");
  assert.equal((await one("SELECT sent_at FROM tiktok_queue WHERE r2_key LIKE '%poleris-d%'")).sent_at, null);
});

test("buttons need the same origin and POST", async () => {
  for (const a of ["start", "pause", "now", "skip", "restore", "dismiss", "resume"]) {
    assert.equal((await go(`/admin/tiktok/${a}`, { method: "POST" })).status, 403);
    assert.equal((await go(`/admin/tiktok/${a}`)).status, 405);
  }
});

test("the paused connection opens again with one press, drafts stay off", async () => {
  await press("pause");
  await env.DB.prepare("UPDATE tiktok_auth SET id = 'paused-2026-11-18', access_expires_at = 0").run();
  assert.match(await (await go("/admin/tiktok")).text(), /Eski bağlantıyı aç/);
  assert.match((await press("resume")).headers.get("Location"), /ok=resume/);
  assert.equal((await one("SELECT id FROM tiktok_auth")).id, "main");
  assert.equal((await one("SELECT value FROM tiktok_settings")).value, "0");
});

test("disconnect revokes and deletes", async () => {
  const r = await go("/admin/tiktok/disconnect", { method: "POST", headers: { Origin: "https://promovote.com" } });
  assert.match(r.headers.get("Location"), /ok=disconnected/);
  assert.ok(calls.some((c) => c.u.endsWith("/oauth/revoke/")));
  assert.equal(await env.DB.prepare("SELECT * FROM tiktok_auth").first(), null);
});
