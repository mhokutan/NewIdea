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
  return { q, rows, user, signIn, call, onboard, after30Days, exists };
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
