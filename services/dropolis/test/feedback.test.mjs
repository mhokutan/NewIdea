// Unit tests for Dropolis in-game feedback (src/feedback.js). Run from the repo root:
//   node --test services/dropolis/test/feedback.test.mjs
// Fake D1 over node:sqlite with migrations 0001 to 0005, a second fake for the office room. Covers: send (validation,
// cleaning, diagnostics, 1 a minute and 5 a day), the office line (masked, no ids, test accounts skipped, a failing
// office never loses the message), list (own only, newest first, 20), seen, admin auth, list, reply, close, deletion.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { sendFeedback, listFeedback, seenFeedback, isAdmin, adminList, adminReply, adminClose, officeSnippet } from "../src/feedback.js";

const SERVICE = resolve(import.meta.dirname, "..");
const norm = (a) => a.map((x) => (x === undefined ? null : x));
class Stmt {
  constructor(raw, sql, args = []) { this.raw = raw; this.sql = sql; this.args = args; }
  bind(...a) { return new Stmt(this.raw, this.sql, norm(a)); }
  _exec() { const st = this.raw.prepare(this.sql); if (/^\s*select/i.test(this.sql)) return { results: st.all(...this.args), meta: { changes: 0 } }; const r = st.run(...this.args); return { results: [], meta: { changes: Number(r.changes) } }; }
  async first() { return this.raw.prepare(this.sql).get(...this.args) ?? null; }
  async all() { return { results: this.raw.prepare(this.sql).all(...this.args) }; }
  async run() { return this._exec(); }
}
class FakeD1 {
  constructor(files) {
    this.raw = new DatabaseSync(":memory:");
    this.raw.exec("PRAGMA foreign_keys = ON");
    for (const sql of files) this.raw.exec(sql);
  }
  prepare(sql) { return new Stmt(this.raw, sql); }
  async batch(stmts) { this.raw.exec("BEGIN"); try { const o = stmts.map((s) => s._exec()); this.raw.exec("COMMIT"); return o; } catch (e) { this.raw.exec("ROLLBACK"); throw e; } }
}
const MIGRATIONS = readdirSync(join(SERVICE, "migrations")).filter((n) => /^000[1-5].*\.sql$/.test(n)).sort().map((f) => readFileSync(join(SERVICE, "migrations", f), "utf8"));
const OFFICE_SQL = `create table office_messages (id text primary key check (length(id) between 8 and 64), from_id text not null, to_id text not null default 'all',
  kind text not null default 'info' check (kind in ('info','done','question','answer','blocked','owner')), text text not null check (length(text) between 1 and 1500),
  reply_to text, created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')))`;

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
const fail = (status, code, message) => json({ error: { code, message } }, status);
const readBody = async (req) => { const t = await req.text(); return t ? JSON.parse(t) : {}; };
const H = { json, fail, readBody };
const post = (body, headers = {}) => new Request("https://t/v1/feedback", { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) });

let db, office, env, seq = 0;
beforeEach(() => {
  db = new FakeD1(MIGRATIONS);
  office = new FakeD1([OFFICE_SQL]);
  env = { DB: db, OFFICE_DB: office, ADMIN_API_TOKEN: "test-admin-token" };
});
function user({ isTest = 0 } = {}) {
  const id = `u${++seq}`, t = new Date().toISOString();
  db.raw.prepare("insert into users (id, device_id, name, avatar, country, created_at, last_seen, is_test) values (?,?,?,?,?,?,?,?)").run(id, `d${seq}`, "Secret Name", null, "US", t, t, isTest);
  return db.raw.prepare("select * from users where id = ?").get(id);
}
async function send(me, body) { const r = await sendFeedback(post(body), env, me, H); return { status: r.status, body: await r.json() }; }
const rows = (sql, ...a) => db.raw.prepare(sql).all(...a);
const ago = (ms) => new Date(Date.now() - ms).toISOString();
const DIAG = { app_version: "1.1.0", platform: "android", device: "Mozilla/5.0 Pixel", lang: "tr", mission: 7, level: 3, quality: "high" };

test("send: stores the message with cleaned text and diagnostics, answers 201", async () => {
  const me = user();
  const r = await send(me, { category: "bug", text: "  Roket\u0000 uçmuyor\r\nyardım  ", diag: { ...DIAG, save: "huge", coins: 999 } });
  assert.equal(r.status, 201);
  assert.match(r.body.id, /^[0-9a-f-]{36}$/);
  assert.equal(r.body.status, "new");
  const [row] = rows("select * from feedback");
  assert.equal(row.user_id, me.id);
  assert.equal(row.text, "Roket uçmuyor\nyardım");
  assert.deepEqual([row.category, row.app_version, row.platform, row.lang, row.mission, row.status], ["bug", "1.1.0", "android", "tr", 7, "new"]);
  const diag = JSON.parse(row.diag);
  assert.equal(diag.quality, "high");
  assert.equal(diag.save, undefined, "unknown diag keys are dropped");
  assert.equal(diag.coins, undefined);
});

test("send: bad category, empty or too long text, non object body answer 400", async () => {
  const me = user();
  for (const [body, code] of [
    [{ category: "praise", text: "hi" }, "bad_category"],
    [{ category: "__proto__", text: "hi" }, "bad_category"],
    [{ category: "idea", text: "   \u0001 " }, "empty_text"],
    [{ category: "idea" }, "empty_text"],
    [{ category: "idea", text: "a".repeat(1001) }, "text_too_long"],
    [[], "bad_request"],
  ]) {
    const r = await send(me, body);
    assert.equal(r.status, 400, JSON.stringify(body).slice(0, 40));
    assert.equal(r.body.error.code, code);
  }
  assert.equal((await send(me, { category: "idea", text: "a".repeat(1000) })).status, 201, "exactly 1000 is fine");
});

test("send: one a minute, five a day per player (429), other players unaffected", async () => {
  const me = user(), other = user();
  assert.equal((await send(me, { category: "idea", text: "one" })).status, 201);
  const fast = await send(me, { category: "idea", text: "two" });
  assert.equal(fast.status, 429);
  assert.equal(fast.body.error.code, "too_fast");
  assert.equal((await send(other, { category: "idea", text: "mine" })).status, 201);
  // Four more spread over the day (older than a minute), then the sixth in 24 h is refused.
  db.raw.exec(`update feedback set created_at = '${ago(120e3)}'`);
  for (let i = 0; i < 4; i++) {
    assert.equal((await send(me, { category: "idea", text: `n${i}` })).status, 201);
    db.raw.exec(`update feedback set created_at = '${ago(120e3 + i)}' where user_id = '${me.id}' and created_at > '${ago(60e3)}'`);
  }
  const day = await send(me, { category: "idea", text: "six" });
  assert.equal(day.status, 429);
  assert.equal(day.body.error.code, "daily_limit");
  // A day later it works again.
  db.raw.exec(`update feedback set created_at = '${ago(25 * 3600e3)}' where user_id = '${me.id}'`);
  assert.equal((await send(me, { category: "idea", text: "next day" })).status, 201);
});

test("office line: category, language, version, masked snippet; no player name or id", async () => {
  const me = user();
  await send(me, { category: "complaint", text: "Write me at someone@example.com or 555 123 4567, my order GPA.1234-5678-9012 failed and this text is long", diag: DIAG });
  const [m] = office.raw.prepare("select * from office_messages").all();
  assert.equal(m.from_id, "dropolis-feedback");
  assert.equal(m.to_id, "ceo");
  assert.equal(m.kind, "info");
  assert.match(m.text, /^Dropolis geri bildirim \(complaint, tr, v1\.1\.0, android\): /);
  assert.ok(!m.text.includes("someone@example.com"));
  assert.ok(!m.text.includes("555 123 4567"));
  assert.ok(!m.text.includes(me.id) && !m.text.includes("Secret Name"));
  assert.ok(m.text.split("): ")[1].length <= 80);
});

test("office line: skipped for test accounts and without binding; an office failure keeps the message", async () => {
  await send(user({ isTest: 1 }), { category: "idea", text: "from a test" });
  assert.equal(office.raw.prepare("select count(*) as n from office_messages").get().n, 0);
  env.OFFICE_DB = { prepare() { throw new Error("office down"); } };
  const r = await send(user(), { category: "idea", text: "still saved" });
  assert.equal(r.status, 201);
  delete env.OFFICE_DB;
  assert.equal((await send(user(), { category: "idea", text: "no office" })).status, 201);
  assert.equal(rows("select count(*) as n from feedback")[0].n, 3);
});

test("officeSnippet masks emails and long numbers and cuts at 80", () => {
  assert.equal(officeSnippet("mail a.b@c.de now"), "mail [email] now");
  assert.equal(officeSnippet("call 0532 123 45 67 ok"), "call [number] ok");
  assert.equal(officeSnippet("level 12 is hard"), "level 12 is hard");
  assert.equal(officeSnippet("x".repeat(200)).length, 80);
});

test("list: own messages only, newest first, at most 20, with replies", async () => {
  const me = user(), other = user();
  for (let i = 0; i < 22; i++) db.raw.prepare("insert into feedback (id, user_id, category, text, created_at) values (?, ?, 'idea', ?, ?)").run(`00000000-0000-0000-0000-0000000000${String(i).padStart(2, "0")}`, me.id, `m${i}`, ago((30 - i) * 60e3));
  db.raw.prepare("insert into feedback (id, user_id, category, text, created_at) values ('11111111-1111-1111-1111-111111111111', ?, 'bug', 'not yours', ?)").run(other.id, ago(0));
  const r = await listFeedback(env, me, H);
  const { items } = await r.json();
  assert.equal(items.length, 20);
  assert.equal(items[0].text, "m21");
  assert.ok(items.every((i) => i.text !== "not yours"));
  assert.deepEqual(Object.keys(items[0]).sort(), ["category", "created_at", "id", "replied_at", "reply", "reply_lang", "reply_seen_at", "status", "text"]);
});

test("seen: marks a reply once, only for the owner; 404 for others", async () => {
  const me = user(), other = user();
  const { body } = await send(me, { category: "question", text: "how?" });
  // No reply yet: ok, nothing set.
  assert.equal((await seenFeedback(env, me, body.id, H)).status, 200);
  assert.equal(rows("select reply_seen_at from feedback")[0].reply_seen_at, null);
  await adminReply(new Request("https://t", { method: "POST", body: JSON.stringify({ reply: "Like this.", replyLang: "tr" }) }), env, body.id, H);
  assert.equal((await seenFeedback(env, other, body.id, H)).status, 404);
  assert.equal((await seenFeedback(env, me, body.id, H)).status, 200);
  const first = rows("select reply_seen_at from feedback")[0].reply_seen_at;
  assert.ok(first);
  await seenFeedback(env, me, body.id, H);
  assert.equal(rows("select reply_seen_at from feedback")[0].reply_seen_at, first, "second call changes nothing");
});

test("admin: token required (constant time compare), list filters, reply, close", async () => {
  const req = (auth) => new Request("https://t/v1/admin/feedback", { headers: auth ? { Authorization: auth } : {} });
  assert.equal(await isAdmin(req(), env), false);
  assert.equal(await isAdmin(req("Bearer wrong"), env), false);
  assert.equal(await isAdmin(req("Bearer test-admin-token"), env), true);
  assert.equal(await isAdmin(req("Bearer test-admin-token"), { ...env, ADMIN_API_TOKEN: "" }), false, "no secret, no admin");

  const me = user();
  const a = (await send(me, { category: "bug", text: "crash", diag: DIAG })).body.id;
  db.raw.exec(`update feedback set created_at = '${ago(120e3)}'`);
  const b = (await send(me, { category: "idea", text: "more rockets" })).body.id;
  const list = async (q) => (await (await adminList(env, new URL(`https://t/v1/admin/feedback${q}`), H)).json());
  let l = await list("");
  assert.equal(l.items.length, 2);
  assert.deepEqual(l.counts, { new: 2 });
  assert.equal(l.items[1].diag.device, "Mozilla/5.0 Pixel");
  assert.equal((await list("?category=bug")).items[0].id, a);

  const rep = (id, body) => adminReply(new Request("https://t", { method: "POST", body: JSON.stringify(body) }), env, id, H);
  assert.equal((await rep(a, { reply: "" })).status, 400);
  assert.equal((await rep(a, { reply: "x".repeat(2001) })).status, 400);
  assert.equal((await rep("99999999-9999-9999-9999-999999999999", { reply: "hi" })).status, 404);
  assert.equal((await rep(a, { reply: "Teşekkürler, düzelttik.", replyLang: "tr", replyBy: "team" })).status, 200);
  const row = rows("select * from feedback where id = ?", a)[0];
  assert.deepEqual([row.status, row.reply, row.reply_lang, row.reply_by], ["answered", "Teşekkürler, düzelttik.", "tr", "team"]);
  assert.ok(row.replied_at);
  assert.equal((await list("?status=answered")).items.length, 1);
  assert.equal((await adminClose(env, b, H)).status, 200);
  assert.equal(rows("select status from feedback where id = ?", b)[0].status, "closed");
  assert.equal((await adminClose(env, "99999999-9999-9999-9999-999999999999", H)).status, 404);
});

test("deletion: the account's feedback goes with it (FK cascade and the explicit delete)", async () => {
  const me = user(), other = user();
  await send(me, { category: "idea", text: "bye" });
  await send(other, { category: "idea", text: "stay" });
  await db.batch([db.prepare("delete from feedback where user_id = ?").bind(me.id), db.prepare("delete from users where id = ?").bind(me.id)]);
  assert.deepEqual(rows("select text from feedback").map((r) => r.text), ["stay"]);
});
