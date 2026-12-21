// Friend invite rewards and guest limits through the real Worker handler on an in memory database (no wrangler, no
// network). Run from the repo root: node --test services/dropolis/test/referral-rewards.test.mjs
import { test, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const DIR = join(resolve(import.meta.dirname, ".."), "migrations");
let worker, raw, env, limits;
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
const limiter = (name) => ({ limit: async ({ key }) => { limits.calls.push([name, key]); return { success: !limits.off.has(name) }; } });
beforeEach(() => {
  raw = new DatabaseSync(":memory:");
  raw.exec("PRAGMA foreign_keys = ON");
  for (const f of readdirSync(DIR).filter((n) => /^\d{4}.*\.sql$/.test(n)).sort()) raw.exec(readFileSync(join(DIR, f), "utf8"));
  limits = { off: new Set(), calls: [] };
  env = {
    DB: { prepare: (sql) => new Stmt(sql), batch: async (stmts) => { raw.exec("BEGIN"); try { const o = stmts.map((s) => s._exec()); raw.exec("COMMIT"); return o; } catch (e) { raw.exec("ROLLBACK"); throw e; } } },
    GUEST_LIMIT: limiter("guest"), EVENTS_IP_LIMIT: limiter("eventsIp"),
  };
});
const call = async (path, { method = "GET", token, body, ip = "203.0.113.7" } = {}) => {
  const r = await worker.fetch(new Request("https://dropolis-api.promovote.com" + path, {
    method, headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  }), env, { waitUntil() {} });
  return { status: r.status, body: await r.json().catch(() => null) };
};
let n = 0;
const guest = async (deviceId = `d-${++n}`) => { const r = await call("/v1/auth/guest", { method: "POST", body: { deviceId } }); return { token: r.body.token, id: r.body.user.id }; };
const post = (path, token, body) => call(path, { method: "POST", token, body });
const progress = (p) => post("/v1/referral/progress", p.token, { milestone: "chapter1" });
const missions = (p, from, to) => post("/v1/events", p.token, { events: Array.from({ length: to - from + 1 }, (_, i) => ({ name: "mission_done", at: new Date().toISOString(), props: { mission: from + i } })) });
const age = (p, minutes) => raw.prepare("update users set created_at = ? where id = ?").run(new Date(Date.now() - minutes * 60e3).toISOString(), p.id);
// An honest friend: played for a while, two batches, 12 missions.
const played = async (p) => { age(p, 20); await missions(p, 1, 6); await missions(p, 7, 12); };
const invited = async (inviter) => { const code = (await call("/v1/referral", { token: inviter.token })).body.code; const f = await guest(); assert.equal((await post("/v1/referral/redeem", f.token, { code })).status, 200); return f; };
const rewards = (inviter) => raw.prepare("select count(*) n from referral_rewards where inviter_id = ?").get(inviter.id).n;

test("an honest friend who finished chapter 1 earns the inviter one reward, once", async () => {
  const a = await guest(), f = await invited(a);
  await played(f);
  assert.deepEqual((await progress(f)).body, { created: true });
  assert.deepEqual((await progress(f)).body, { created: false });
  assert.equal(rewards(a), 1);
});

test("no reward without play the server has seen; the game may ask again (not 200, not 404)", async () => {
  const a = await guest(), f = await invited(a);
  const r = await progress(f);
  assert.equal(r.status, 409);
  assert.equal(r.body.code, "not_ready");
  assert.equal(rewards(a), 0);
  // One batch that says it all, or an account made a moment ago, is not enough either.
  await missions(f, 1, 12);
  assert.equal((await progress(f)).status, 409);
  await missions(f, 12, 13);
  assert.equal((await progress(f)).status, 409, "too new");
  age(f, 20);
  assert.deepEqual((await progress(f)).body, { created: true }, "the retry pays: an honest friend loses nothing");
});

test("a friend whose phone never reported still counts once the server has seen the play", async () => {
  const a = await guest(), f = await invited(a);
  await played(f);
  const r = await call("/v1/referral", { token: a.token });
  assert.equal(r.body.pending.length, 1);
  assert.equal((await call("/v1/referral", { token: a.token })).body.pending.length, 1, "once");
});

test("the 50 reward cap counts every reward, also when a friend is marked as a test account later", async () => {
  const a = await guest();
  const t = new Date().toISOString();
  for (let i = 0; i < 50; i++) {
    raw.prepare("insert into users (id, created_at, last_seen, is_test) values (?, ?, ?, 1)").run(`x${i}`, t, t);
    raw.prepare("insert into referral_rewards (id, inviter_id, invitee_id, milestone, coins, gems, created_at) values (?, ?, ?, 'chapter1', 500, 20, ?)").run(`r${i}`, a.id, `x${i}`, t);
  }
  const f = await invited(a);
  await played(f);
  assert.deepEqual((await progress(f)).body, { created: false, reason: "inviter_cap" });
  assert.equal(rewards(a), 50);
});

test("friends finishing at the same moment never pass the cap", async () => {
  const a = await guest();
  const t = new Date().toISOString();
  for (let i = 0; i < 49; i++) raw.prepare("insert into referral_rewards (id, inviter_id, invitee_id, milestone, coins, gems, created_at) values (?, ?, null, 'chapter1', 500, 20, ?)").run(`r${i}`, a.id, t);
  const fs = [];
  for (let i = 0; i < 4; i++) fs.push(await invited(a));
  for (const f of fs) await played(f);
  const out = await Promise.all(fs.map(progress));
  assert.equal(out.filter((r) => r.body.created).length, 1);
  assert.equal(rewards(a), 50);
});

test("a claim whose answer was lost: the repeat says how much it was, and pays nothing twice", async () => {
  const a = await guest(), f = await invited(a);
  await played(f); await progress(f);
  const id = (await call("/v1/referral", { token: a.token })).body.pending[0].id;
  assert.deepEqual((await post("/v1/referral/claim", a.token, { id })).body, { coins: 500, gems: 20 });
  const again = await post("/v1/referral/claim", a.token, { id });
  assert.equal(again.status, 409);
  assert.deepEqual([again.body.code, again.body.coins, again.body.gems], ["already_claimed", 500, 20]);
  assert.equal(raw.prepare("select count(*) n from referral_ledger where kind = 'invite_reward'").get().n, 1);
});

test("new guests are limited per network; a phone that already has a guest still gets it back", async () => {
  const p = await guest("phone-1");
  limits.off.add("guest");
  assert.equal((await call("/v1/auth/guest", { method: "POST", body: { deviceId: "phone-2" } })).status, 429);
  assert.equal(raw.prepare("select count(*) n from users").get().n, 1);
  const back = await call("/v1/auth/guest", { method: "POST", body: { deviceId: "phone-1" } });
  assert.equal(back.status, 200);
  assert.equal(back.body.user.id, p.id);
});

test("event batches are limited per network by size; IPv6 counts by /64", async () => {
  const p = await guest();
  await post("/v1/events", p.token, { events: [{ name: "session_start" }] });
  assert.equal(limits.calls.filter(([k]) => k === "eventsIp").length, 1);
  limits.off.add("eventsIp");
  assert.equal((await post("/v1/events", p.token, { events: [{ name: "session_start" }] })).status, 429);
  limits.calls = [];
  for (const ip of ["2001:db8:1:2::1", "2001:db8:1:2:ffff::9"]) await call("/v1/auth/guest", { method: "POST", ip, body: { deviceId: ip } });
  const keys = new Set(limits.calls.filter(([k]) => k === "guest").map(([, key]) => key));
  assert.equal(keys.size, 1);
});
