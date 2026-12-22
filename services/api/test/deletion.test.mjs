// Run: node --test test/deletion.test.mjs
// Account deletion keeps its promise (audit 2026-12-17 M-A): "sign in again within 30 days to keep it". On the real
// schema (all migrations) in memory: sign in again cancels the pending delete for accounts with and without a profile;
// an account that never comes back is deleted by the daily job after 30 days.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import worker from "../src/index.js";
import { d1 } from "./d1-shim.mjs";

const M = new URL("../migrations/", import.meta.url).pathname;
const SECRET = "k9Q2x7Lp4Zr8Vw1Nc6Ty3Hb5Mj0Gd2Fs";
const later = new Date(Date.now() + 864e5).toISOString();
async function cookieFor(token) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(token));
  return `__Secure-better-auth.session_token=${encodeURIComponent(token + "." + btoa(String.fromCharCode(...new Uint8Array(s))))}`;
}

function world() {
  const DB = d1(readdirSync(M).filter((f) => f.endsWith(".sql")).sort().map((f) => M + f));
  const q = (sql) => DB.sqlite.exec(sql);
  const rows = (sql) => DB.sqlite.prepare(sql).all();
  const env = { DB, BETTER_AUTH_SECRET: SECRET, API_URL: "https://api.test" };
  let n = 0;
  const user = (id) => q(`insert into user (id, name, email, emailVerified, createdAt, updatedAt) values ('${id}', '${id}', '${id}@x.test', 1, '${later}', '${later}')`);
  // A new sign in: a fresh session (deleting the account ended every old one).
  const signIn = (id) => { n++; q(`insert into session (id, expiresAt, token, createdAt, updatedAt, userId) values ('s-${id}-${n}', '${later}', 'tok-${id}-${n}', '${later}', '${later}', '${id}')`); return `tok-${id}-${n}`; };
  const call = async (token, method, path, body) => {
    const headers = { "content-type": "application/json" };
    if (token) headers.cookie = await cookieFor(token);
    const r = await worker.fetch(new Request("https://api.test" + path, { method, headers, body: body ? JSON.stringify(body) : undefined }), env, { waitUntil() {}, passThroughOnException() {} });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  const onboard = (token, handle) => call(token, "POST", "/v1/onboarding", {
    accountType: "scout", acceptTerms: true, birthDay: 1, birthMonth: 1, birthYear: 1990, handle, displayName: "Tester", interests: ["games"], bio: "",
  });
  // The 30 days pass: the delete request is moved back in time, then the daily job runs.
  const after30Days = async (id) => {
    q(`update data_requests set created_at = '${new Date(Date.now() - 31 * 864e5).toISOString()}' where user_id = '${id}'`);
    let job;
    await worker.scheduled({ cron: "17 4 * * *", scheduledTime: Date.now() }, env, { waitUntil(p) { job = p; } });
    await job;
  };
  const exists = (id) => rows(`select 1 from user where id = '${id}'`).length === 1;
  return { q, rows, user, signIn, call, onboard, after30Days, exists, env };
}

test("no profile: delete, sign in again, finish the profile, 30 days later the account and profile stay", async () => {
  const w = world();
  w.user("nop");
  let tok = w.signIn("nop");
  assert.equal((await w.call(tok, "DELETE", "/v1/me")).status, 200);
  assert.equal(w.rows("select status from data_requests where user_id = 'nop'")[0].status, "pending");
  tok = w.signIn("nop");
  const r = await w.onboard(tok, "keepme");
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(w.rows("select status from data_requests where user_id = 'nop'")[0].status, "cancelled", "the row stays as a trace");
  await w.after30Days("nop");
  assert.equal(w.exists("nop"), true);
  assert.equal(w.rows("select status from profiles where owner_user_id = 'nop'")[0].status, "active");
});

test("with a profile: delete, sign in again (200), 30 days later nothing is deleted", async () => {
  const w = world();
  w.user("hasp");
  let tok = w.signIn("hasp");
  assert.equal((await w.onboard(tok, "hasprof")).status, 201);
  assert.equal((await w.call(tok, "DELETE", "/v1/me")).status, 200);
  assert.equal(w.rows("select status from profiles where owner_user_id = 'hasp'")[0].status, "pending_deletion");
  tok = w.signIn("hasp");
  const me = await w.call(tok, "GET", "/v1/me");
  assert.equal(me.status, 200);
  assert.equal(w.rows("select status from profiles where owner_user_id = 'hasp'")[0].status, "active");
  assert.equal((await w.call(tok, "GET", "/v1/me/scout")).status, 200, "no account_inactive after signing in again");
  await w.after30Days("hasp");
  assert.equal(w.exists("hasp"), true);
});

test("an account that never signs in again is deleted after 30 days; restore works without a profile", async () => {
  const w = world();
  w.user("gone");
  const tok = w.signIn("gone");
  await w.call(tok, "DELETE", "/v1/me");
  await w.after30Days("gone");
  assert.equal(w.exists("gone"), false);
  assert.equal(w.rows("select 1 from deletion_log where user_id = 'gone'").length, 1);
  w.user("rest");
  let t2 = w.signIn("rest");
  await w.call(t2, "DELETE", "/v1/me");
  t2 = w.signIn("rest");
  const r = await w.call(t2, "POST", "/v1/me/restore");
  assert.deepEqual(r.body, { ok: true, restored: true });
  assert.deepEqual((await w.call(t2, "POST", "/v1/me/restore")).body, { ok: true, restored: false }, "nothing left to restore");
});

// Audit 2026-12-17 second pass.
test("day 30 race: a sign in while the daily job runs keeps the account", async () => {
  const w = world();
  w.user("race");
  const tok = w.signIn("race");
  await w.call(tok, "DELETE", "/v1/me");
  w.q(`update data_requests set created_at = '${new Date(Date.now() - 31 * 864e5).toISOString()}' where user_id = 'race'`);
  // The job has read its list; just before it deletes, the person signs in again (their request turns cancelled).
  const env = w.env;
  const real = env.DB.batch.bind(env.DB);
  let once = false;
  env.DB.batch = async (stmts) => {
    if (!once && stmts.some((x) => /deletion_log/.test(x.sql || x.query || ""))) {
      once = true;
      w.q("update data_requests set status = 'cancelled' where user_id = 'race'");
    }
    return real(stmts);
  };
  let job;
  await worker.scheduled({ cron: "17 4 * * *", scheduledTime: Date.now() }, env, { waitUntil(p) { job = p; } });
  await job;
  env.DB.batch = real;
  assert.equal(once, true, "the hook ran");
  assert.equal(w.exists("race"), true, "kept");
  assert.equal(w.rows("select 1 from deletion_log where user_id = 'race'").length, 0, "no log row for a kept account");
});

test("an old session (from before the delete) never restores; a second tap makes one request; a suspended profile stays suspended", async () => {
  const w = world();
  w.user("old");
  const before = new Date(Date.now() - 3600e3).toISOString();
  w.q(`insert into session (id, expiresAt, token, createdAt, updatedAt, userId) values ('s-old-x', '${new Date(Date.now() + 864e5).toISOString()}', 'tok-old-x', '${before}', '${before}', 'old')`);
  let tok = w.signIn("old");
  assert.equal((await w.onboard(tok, "oldprof")).status, 201);
  await w.call(tok, "DELETE", "/v1/me");
  // A stolen or old session that existed before the delete (put back in place, as if the delete had missed it).
  w.q(`insert into session (id, expiresAt, token, createdAt, updatedAt, userId) values ('s-old-y', '${new Date(Date.now() + 864e5).toISOString()}', 'tok-old-y', '${before}', '${before}', 'old')`);
  await w.call("tok-old-y", "GET", "/v1/me");
  assert.equal(w.rows("select status from data_requests where user_id = 'old'")[0].status, "pending", "old session: still pending");
  assert.equal(w.rows("select status from profiles where owner_user_id = 'old'")[0].status, "pending_deletion");
  // Two taps, one request: the second DELETE comes on a second session that existed before the first one finished.
  w.user("twice");
  const t2 = w.signIn("twice");
  w.q(`insert into session (id, expiresAt, token, createdAt, updatedAt, userId) values ('s-tw-b', '${new Date(Date.now() + 864e5).toISOString()}', 'tok-tw-b', '${before}', '${before}', 'twice')`);
  await w.call(t2, "DELETE", "/v1/me");
  w.q(`insert into session (id, expiresAt, token, createdAt, updatedAt, userId) values ('s-tw-c', '${new Date(Date.now() + 864e5).toISOString()}', 'tok-tw-c', '${before}', '${before}', 'twice')`);
  await w.call("tok-tw-c", "DELETE", "/v1/me");
  assert.equal(w.rows("select count(*) n from data_requests where user_id = 'twice' and status = 'pending'")[0].n, 1, "no second pending row");
  // Suspended stays suspended through delete and sign in again.
  w.user("susp");
  tok = w.signIn("susp");
  assert.equal((await w.onboard(tok, "suspprof")).status, 201);
  w.q("update profiles set status = 'suspended' where owner_user_id = 'susp'");
  await w.call(tok, "DELETE", "/v1/me");
  assert.equal(w.rows("select status from profiles where owner_user_id = 'susp'")[0].status, "suspended");
  tok = w.signIn("susp");
  await w.call(tok, "GET", "/v1/me");
  assert.equal(w.rows("select status from profiles where owner_user_id = 'susp'")[0].status, "suspended", "never lifted by a sign in");
  assert.equal(w.rows("select status from data_requests where user_id = 'susp'")[0].status, "cancelled", "the delete is cancelled though");
});

test("the daily delete also removes the account's stored pictures and promo files; a kept account keeps them", async () => {
  const w = world();
  const deleted = [];
  w.env.MEDIA = { delete: async (k) => { deleted.push(...(Array.isArray(k) ? k : [k])); } };
  const base = "https://api.test/media/";
  for (const [id, handle] of [["pics", "picsgone"], ["stay", "staysx"]]) {
    w.user(id);
    const tok = w.signIn(id);
    assert.equal((await w.onboard(tok, handle)).status, 201);
    const pid = w.rows(`select id from profiles where owner_user_id = '${id}'`)[0].id;
    w.q(`insert into media_assets (id, owner_user_id, kind, r2_key, public_url, mime, moderation_status) values ('m-${id}', '${id}', 'avatar', 'profiles/${pid}/avatar-1.jpg', '${base}profiles/${pid}/avatar-1.jpg', 'image/jpeg', 'approved')`);
    w.q(`update profiles set avatar_url = '${base}profiles/${pid}/avatar-1.jpg', banner_url = '${base}profiles/${pid}/banner-1.jpg' where id = '${pid}'`);
    if (id === "pics") await w.call(tok, "DELETE", "/v1/me");
  }
  await w.after30Days("pics");
  assert.equal(w.exists("pics"), false);
  assert.ok(deleted.some((k) => /avatar-1\.jpg$/.test(k)), "avatar removed");
  assert.ok(deleted.some((k) => /banner-1\.jpg$/.test(k)), "banner removed");
  assert.ok(deleted.every((k) => !k.includes(w.rows("select id from profiles where owner_user_id = 'stay'")[0].id)), "the kept account's files stay");
});
