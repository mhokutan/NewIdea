// /v1/events through the real Worker handler (src/index.js) on a fake D1 over node:sqlite. Run from the repo root:
//   node --test services/dropolis/test/events.test.mjs
// Covers the tenth audit: 256 KB batches (A9-1), flat props only (A10-2), per player limits (A10-3), bounded body
// reading and non object JSON (A10-4), and a malformed or deep batch never breaking the player_class view.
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
const ev = (i, extra = {}) => ({ name: "session_start", at: 1, props: { platform: "android", app_version: "1.2.0", device_model: "SM-A515F", seq: i, pad: "x".repeat(400), ...extra } });

test("A9-1: a full batch of 200 events (about 130 KB) is stored; a batch over 256 KB is 413", async () => {
  const t = await guest();
  const ok = await call("/v1/events", { method: "POST", token: t, body: { events: Array.from({ length: 200 }, (_, i) => ev(i, { pad: "x".repeat(300) })) } });
  assert.deepEqual([ok.status, ok.body.stored], [200, 200]);
  const big = await call("/v1/events", { method: "POST", token: t, body: { events: Array.from({ length: 200 }, (_, i) => ev(i, { pad: "é".repeat(299), b: "x".repeat(300), c: "y".repeat(300) })) } });
  assert.equal(big.status, 413);
});

test("A10-2: only flat props are kept; a 1,500 deep object is dropped and the view still answers", async () => {
  const t = await guest();
  let deep = {}; const top = deep;
  for (let i = 0; i < 1500; i++) { deep.a = {}; deep = deep.a; }
  const r = await call("/v1/events", { method: "POST", token: t, body: { events: [{ name: "x_test", props: { nest: top, arr: [1, 2], ok: "yes", n: 3, b: true, "bad key": 1, inf: "Infinity" } }] } });
  assert.equal(r.status, 200);
  const stored = JSON.parse(raw.prepare("select payload from event_batches").get().payload);
  assert.deepEqual(stored[0].props, { ok: "yes", n: 3, b: true, inf: "Infinity" });
  // an old malformed row (written before the fix) does not break the view
  raw.prepare("insert into event_batches (user_id, day, received_at, payload) select id, '2026-12-01', 'x', '[{\"name\":' from users limit 1").run();
  assert.ok(raw.prepare("select count(*) as n from player_class").get().n >= 1);
});

test("A10-3: per player rate limit and daily byte cap answer 429; the batch is not stored", async () => {
  const t = await guest();
  limited = true;
  const r = await call("/v1/events", { method: "POST", token: t, body: { events: [ev(1)] } });
  assert.deepEqual([r.status, r.body.error.code], [429, "rate_limited"]);
  limited = false;
  const full = { events: Array.from({ length: 200 }, (_, i) => ev(i, { pad: "x".repeat(300), p2: "y".repeat(300), p3: "z".repeat(300) })) };
  let last;
  for (let i = 0; i < 20; i++) { last = await call("/v1/events", { method: "POST", token: t, body: full }); if (last.status !== 200) break; }
  assert.equal(last.status, 429, JSON.stringify(last.body));
  assert.equal(last.body.error.code, "daily_limit");
  const bytes = raw.prepare("select sum(length(cast(payload as blob))) as n from event_batches").get().n;
  assert.ok(bytes <= 2 * 1024 * 1024, `stored ${bytes}`);
});

test("A10-4: a chunked body over the cap is refused while reading; null or array JSON is not a 500", async () => {
  const t = await guest();
  let sent = 0;
  const stream = new ReadableStream({ pull(c) { if (sent > 20 * 1024 * 1024) return c.close(); sent += 65536; c.enqueue(new Uint8Array(65536).fill(32)); } });
  const r = await worker.fetch(new Request("https://dropolis-api.promovote.com/v1/events", { method: "POST", headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" }, body: stream, duplex: "half" }), env, { waitUntil() {} });
  assert.equal(r.status, 413);
  assert.ok(sent < 2 * 1024 * 1024, `read ${sent} bytes before stopping`);
  for (const b of ["null", "[]", "5"]) {
    const x = await call("/v1/events", { method: "POST", token: t, body: b });
    assert.deepEqual([x.status, x.body.stored], [200, 0], b);
  }
});

test("events from a virtual device mark the player as a test account", async () => {
  const t = await guest();
  await call("/v1/events", { method: "POST", token: t, body: { events: [ev(1, { device_model: "sdk_gphone64_arm64" })] } });
  assert.equal(raw.prepare("select is_test from users").get().is_test, 1);
});

// ---------- eleventh audit ----------
test("guest sign in: is_test in the body flags the player at once", async () => {
  for (const body of [{ isTest: true }, { is_test: 1 }, { is_test: true }]) {
    const r = await call("/v1/auth/guest", { method: "POST", body: { deviceId: `t-${Math.random()}`, ...body } });
    assert.equal(r.status, 200);
    assert.equal(raw.prepare("select is_test from users where id = ?").get(r.body.user.id).is_test, 1, JSON.stringify(body));
  }
  const plain = await call("/v1/auth/guest", { method: "POST", body: { deviceId: "real-1", is_test: 0 } });
  assert.equal(raw.prepare("select is_test from users where id = ?").get(plain.body.user.id).is_test, 0);
});

test("errors carry a flat code next to error.code (one shape for the game)", async () => {
  const t = await guest();
  const r = await call("/v1/events", { method: "POST", token: t, body: "{bad json" });
  assert.equal(r.status, 400);
  assert.equal(r.body.code, "bad_json");
  assert.equal(r.body.error.code, "bad_json");
  const big = await call("/v1/events", { method: "POST", token: t, body: { events: Array.from({ length: 200 }, (_, i) => ev(i, { pad: "é".repeat(299), b: "x".repeat(300), c: "y".repeat(300) })) } });
  assert.deepEqual([big.status, big.body.code], [413, "too_large"]);
});

test("0009: the (user_id, day) index exists and the daily check uses it", () => {
  const plan = raw.prepare("explain query plan select coalesce(sum(length(cast(payload as blob))), 0) as n from event_batches where user_id = ? and day = ?").all("u", "2026-12-17").map((r) => r.detail).join(" ");
  assert.match(plan, /event_batches_user_day/);
});
