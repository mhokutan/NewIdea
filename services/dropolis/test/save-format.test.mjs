// A game from before 1.3 never takes or replaces a freely built cloud city (src/saveFormat.js), through the real Worker
// handler on a fake D1 over node:sqlite. Run from the repo root:
//   node --test services/dropolis/test/save-format.test.mjs
import { test, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const DIR = join(resolve(import.meta.dirname, ".."), "migrations");
let worker, raw, env;
before(async () => {
  register("data:text/javascript," + encodeURIComponent(`export async function load(url, ctx, next) {
    if (url.endsWith(".txt")) return { format: "module", source: "export default ''", shortCircuit: true };
    return next(url, ctx);
  }`));
  worker = (await import("../src/index.js")).default;
});

class Stmt {
  constructor(sql, args = []) { this.sql = sql; this.args = args; }
  bind(...a) { return new Stmt(this.sql, a.map((x) => (x === undefined ? null : x))); }
  _exec() { const st = raw.prepare(this.sql); if (/^\s*(select|with)/i.test(this.sql)) return { results: st.all(...this.args), meta: { changes: 0 } }; const r = st.run(...this.args); return { results: [], meta: { changes: Number(r.changes) } }; }
  async first() { return raw.prepare(this.sql).get(...this.args) ?? null; }
  async all() { return { results: raw.prepare(this.sql).all(...this.args) }; }
  async run() { return this._exec(); }
}
let limited = false;
beforeEach(() => {
  raw = new DatabaseSync(":memory:");
  raw.exec("PRAGMA foreign_keys = ON");
  for (const f of readdirSync(DIR).filter((n) => /^\d{4}.*\.sql$/.test(n)).sort()) raw.exec(readFileSync(join(DIR, f), "utf8"));
  limited = false;
  env = {
    DB: { prepare: (sql) => new Stmt(sql), batch: async (stmts) => { raw.exec("BEGIN"); try { const o = stmts.map((s) => s._exec()); raw.exec("COMMIT"); return o; } catch (e) { raw.exec("ROLLBACK"); throw e; } } },
    EVENTS_LIMIT: { limit: async () => ({ success: !limited }) },
  };
});
const call = async (path, { method = "GET", token, body, headers = {} } = {}) => {
  const r = await worker.fetch(new Request("https://dropolis-api.promovote.com" + path, {
    method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  }), env, { waitUntil() {} });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const guest = async () => (await call("/v1/auth/guest", { method: "POST", body: { deviceId: `d-${Math.random()}` } })).body.token;
const OLD = "/v1/save", NEW = "/v1/save?format=2";
const free = { v: 1, savedAt: 1, world: { level: 9, needs: 2, streets: "12:0-36" } }, plain = { v: 1, savedAt: 1, world: { level: 4, streets: "12:0-36" } };
const put = (token, path, data, version, force) => call(path, { method: "PUT", token, body: { data, version, force } });
const notes = () => raw.prepare("select status, reply, reply_lang from feedback").all();

test("a freely built city: 1.3 reads and writes it, an older game gets 403 for reading, writing and forcing", async () => {
  const t = await guest();
  assert.equal((await put(t, NEW, free, 0)).body.version, 1);
  assert.deepEqual((await call(NEW, { token: t })).body.data, free);
  for (const r of [await call(OLD, { token: t }), await put(t, OLD, plain, 1), await put(t, OLD, plain, 0), await put(t, OLD, plain, 0, true)]) {
    assert.deepEqual([r.status, r.body.code, r.body.server, r.body.data], [403, "update_needed", undefined, undefined]);
  }
  const kept = (await call(NEW, { token: t })).body;
  assert.deepEqual([kept.version, kept.data], [1, free]);
});

test("a city every game can read, and an empty cloud, work as before for old and new games", async () => {
  const t = await guest();
  assert.deepEqual((await call(OLD, { token: t })).body, { data: null, version: 0, updatedAt: null });
  assert.equal((await put(t, NEW, plain, 0)).body.version, 1);
  assert.deepEqual((await call(OLD, { token: t })).body.data, plain);
  assert.equal((await put(t, OLD, plain, 1)).body.version, 2);
  const late = await put(t, OLD, plain, 1);
  assert.deepEqual([late.status, late.body.server.version], [409, 2]);
  assert.equal((await put(t, OLD, plain, 0, true)).body.version, 3);
  // built freely, then back on the plots: open for every game again
  await put(t, NEW, free, 3); assert.equal((await call(OLD, { token: t })).status, 403);
  await put(t, NEW, plain, 4); assert.equal((await call(OLD, { token: t })).status, 200);
  assert.equal((await call("/v1/save?format=abc", { token: t })).status, 200);
});

test("the player gets one note a week in the language of the game, closed for the team; the reply is seen like any other", async () => {
  const t = await guest();
  await put(t, NEW, free, 0);
  await call("/v1/events", { method: "POST", token: t, body: { events: [{ name: "session_start", at: "2026-12-22T10:00:00Z", props: { lang: "tr" } }] } });
  for (let n = 0; n < 3; n++) await call(OLD, { token: t });
  assert.equal(notes().length, 1);
  assert.deepEqual([notes()[0].status, notes()[0].reply_lang], ["closed", "tr"]);
  const [item] = (await call("/v1/feedback", { token: t })).body.items;
  assert.match(item.reply, /güncelle/); assert.equal(item.reply_seen_at, null);
  assert.equal((await call(`/v1/feedback/${item.id}/seen`, { method: "POST", token: t })).status, 200);
  assert.ok((await call("/v1/feedback", { token: t })).body.items[0].reply_seen_at);
  raw.exec("update feedback set created_at = '2026-01-01T00:00:00.000Z'");
  await call(OLD, { token: t });
  assert.equal(notes().length, 2);
});

test("without events the note is English; a failing note or the off switch never hides the rule or the city", async () => {
  const t = await guest();
  await put(t, NEW, free, 0);
  await call(OLD, { token: t });
  assert.equal(notes()[0].reply_lang, "en");
  raw.exec("drop table feedback");
  assert.equal((await call(OLD, { token: t })).status, 403);
  env.SAVE_FORMAT = "off";
  assert.deepEqual((await call(OLD, { token: t })).body.data, free);
});

test("the note takes nothing from the player's own messages, waits for the old phone, and never piles up", async () => {
  const t = await guest();
  await put(t, NEW, free, 0);
  await call(OLD, { token: t });
  assert.equal((await call("/v1/feedback", { method: "POST", token: t, body: { category: "question", text: "Where is my city?" } })).status, 201);
  assert.deepEqual((await call("/v1/feedback?format=2", { token: t })).body.items.map((i) => i.text), ["Where is my city?"]);
  assert.equal((await call("/v1/feedback", { token: t })).body.items.length, 2);
  raw.exec("update feedback set created_at = '2026-01-01T00:00:00.000Z'");
  await call(OLD, { token: t }); // an old, unread note is enough
  assert.equal(notes().filter((n) => n.reply).length, 1);
});

test("a batch the server wrote itself says nothing about the language", async () => {
  const t = await guest();
  await put(t, NEW, free, 0);
  await call("/v1/events", { method: "POST", token: t, body: { events: [{ name: "session_start", props: { lang: "de" } }] } });
  raw.exec("insert into event_batches (user_id, day, received_at, payload) select id, '2099-01-01', '2099-01-01T00:00:00Z', '[{\"name\":\"referral_claim\",\"props\":{\"source\":\"server\"}}]' from users");
  await call(OLD, { token: t });
  assert.equal(notes()[0].reply_lang, "de");
});

test("a new phone that saves between the read and the write of an old one is not overwritten", async () => {
  const t = await guest();
  await put(t, NEW, plain, 0);
  const prepare = env.DB.prepare;
  let once = true;
  env.DB.prepare = (sql) => {
    if (once && /^insert into saves/.test(sql)) { once = false; raw.prepare("update saves set data = ?, version = 2").run(JSON.stringify(free)); }
    return prepare(sql);
  };
  assert.equal((await put(t, OLD, plain, 1)).status, 403);
  assert.deepEqual((await call(NEW, { token: t })).body.data, free);
  env.DB.prepare = prepare; await put(t, NEW, plain, 2); once = true;
  env.DB.prepare = (sql) => { if (once && /^insert into saves/.test(sql)) { once = false; raw.exec("update saves set version = 9"); } return prepare(sql); };
  assert.deepEqual([(await put(t, OLD, plain, 3)).status, (await put(t, OLD, plain, 0, true)).body.version], [409, 10]);
});
