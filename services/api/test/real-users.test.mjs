// Run: node --test test/real-users.test.mjs
// Gerçek kullanıcı (docs/gercek-kullanici.md): test marking of accounts and guest devices, the app version on events,
// and the real user counts, on an in-memory SQLite copy of the real schema (0001, 0002, 0010, 0043). No network.
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { isTestRequest, parseVersions, cleanVersion, promovoteRealUsers } from "../src/real-users.js";
import { d1 } from "./d1-shim.mjs";

const M = new URL("../migrations/", import.meta.url).pathname;
const SECRET = "k9Q2x7Lp4Zr8Vw1Nc6Ty3Hb5Mj0Gd2Fs";
const later = new Date(Date.now() + 864e5).toISOString();
const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const DEV = (n) => String(n).repeat(32).slice(0, 32);

async function cookieFor(token) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(token));
  return `__Secure-better-auth.session_token=${encodeURIComponent(token + "." + btoa(String.fromCharCode(...new Uint8Array(s))))}`;
}

function world({ migrate = true } = {}) {
  const DB = d1(["0001_auth.sql", "0002_core.sql", "0010_app_events.sql", ...(migrate ? ["0043_real_users.sql"] : [])].map((f) => M + f));
  const q = (sql) => DB.sqlite.exec(sql);
  const rows = (sql) => DB.sqlite.prepare(sql).all();
  const person = (id, { email = `${id}@x.test`, type = "scout", created = new Date().toISOString() } = {}) => {
    q(`insert into user (id, name, email, emailVerified, createdAt, updatedAt) values ('${id}', '${id}', '${email}', 1, '${later}', '${later}')`);
    q(`insert into session (id, expiresAt, token, createdAt, updatedAt, userId) values ('s-${id}', '${later}', 'tok-${id}', '${later}', '${later}', '${id}')`);
    q(`insert into profiles (id, owner_user_id, type, handle, display_name, created_at) values ('p-${id}', '${id}', '${type}', '${id.replace(/[^a-z]/g, "")}xx', '${id}', '${created}')`);
  };
  const ev = (key, d, { test = 0, v = null, name = "app_open" } = {}) =>
    q(`insert into app_events (name, viewer_key, day, is_test, app_version) values ('${name}', '${key}', '${d}', ${test}, ${v ? `'${v}'` : "null"})`);
  const env = { DB, BETTER_AUTH_SECRET: SECRET, API_URL: "https://api.test", ADMIN_API_TOKEN: "admin-token-123", REVIEW_EMAIL: "review@promovote.com" };
  const call = async (who, method, path, body, extra = {}) => {
    const headers = { "content-type": "application/json", ...extra };
    if (who) headers.cookie = await cookieFor("tok-" + who);
    const r = await worker.fetch(new Request("https://api.test" + path, { method, headers, body: body ? JSON.stringify(body) : undefined }), env, { waitUntil() {}, passThroughOnException() {} });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  return { DB, env, q, rows, person, ev, call };
}

test("helpers: test request, version lists", () => {
  const req = (h) => new Request("https://api.test/", { headers: h });
  assert.equal(isTestRequest(req({ "X-PromoVote-Test": "1" })), true);
  assert.equal(isTestRequest(req({ "X-PromoVote-Test": "0" })), false);
  assert.equal(isTestRequest(req({ "User-Agent": "Mozilla/5.0 HeadlessChrome/120.0" })), true);
  assert.equal(isTestRequest(req({ "User-Agent": "PromoVote/18 CFNetwork/1490 Darwin/23.2.0" })), false);
  assert.deepEqual(parseVersions(" 1.0.2, 1.1.0 ,x, 1.0.2,1.1.0-beta"), ["1.0.2", "1.1.0"]);
  assert.deepEqual(parseVersions(""), []);
  assert.equal(cleanVersion("1.1.0"), "1.1.0");
  assert.equal(cleanVersion("1.1.0'); drop table x"), null);
  assert.equal(cleanVersion(5), null);
});

test("a signed in request from a test build marks the account; never back to 0", async () => {
  const w = world();
  w.person("ann"); w.person("bob");
  assert.equal((await w.call("ann", "GET", "/v1/me")).status, 200);
  assert.equal(w.rows("select is_test from user where id = 'ann'")[0].is_test, 0, "a normal request marks nothing");
  await w.call("ann", "GET", "/v1/me", null, { "X-PromoVote-Test": "1" });
  assert.equal(w.rows("select is_test from user where id = 'ann'")[0].is_test, 1);
  await w.call("ann", "GET", "/v1/me");
  assert.equal(w.rows("select is_test from user where id = 'ann'")[0].is_test, 1, "stays 1");
  await w.call("bob", "GET", "/v1/me", null, { "User-Agent": "Mozilla/5.0 (X11) HeadlessChrome/131.0 Safari/537.36" });
  assert.equal(w.rows("select is_test from user where id = 'bob'")[0].is_test, 1, "headless browser");
  // Google Play pre-launch robots (CEO 2026-12-16): a store build with no test header, but never a real person.
  w.person("robo", { email: "robo1@cloudtestlabaccounts.com" });
  await w.call("robo", "GET", "/v1/me");
  assert.equal(w.rows("select is_test from user where id = 'robo'")[0].is_test, 1, "Play robot account");
  // Audit 2026-12-17 F5: the robot's own events are test rows too (it sends no test header).
  w.person("robox", { email: "robox@cloudtestlabaccounts.com" });
  await w.call("robox", "POST", "/v1/events/app", { name: "app_open", deviceId: DEV(9), appVersion: "1.2.0" });
  assert.equal(w.rows("select is_test from app_events where viewer_key = 'p:p-robox' and name = 'app_open'")[0].is_test, 1);
});

test("app events keep the test mark and the app version; a later test event marks the day row", async () => {
  const w = world();
  const send = (body, h = {}) => w.call(null, "POST", "/v1/events/app", body, h);
  let r = await send({ name: "app_open", deviceId: DEV(1), appVersion: "1.0.2" });
  assert.deepEqual(r.body, { ok: true, counted: true });
  r = await send({ name: "app_open", deviceId: DEV(1), appVersion: "1.0.2" });
  assert.equal(r.body.counted, false, "one row per name per day");
  await send({ name: "app_open", deviceId: DEV(2), appVersion: "1.1.0" }, { "X-PromoVote-Test": "1" });
  await send({ name: "drop_view", deviceId: DEV(3), appVersion: "bad version" });
  const got = Object.fromEntries(w.rows("select viewer_key, is_test, app_version from app_events where name = 'app_open' or name = 'drop_view'").map((x) => [x.viewer_key, [x.is_test, x.app_version]]));
  assert.deepEqual(got[`d:${DEV(1)}`], [0, "1.0.2"]);
  assert.deepEqual(got[`d:${DEV(2)}`], [1, "1.1.0"]);
  assert.deepEqual(got[`d:${DEV(3)}`], [0, null]);
  r = await send({ name: "app_open", deviceId: DEV(1), appVersion: "1.0.2" }, { "X-PromoVote-Test": "1" });
  assert.equal(r.body.counted, true);
  assert.equal(w.rows(`select is_test from app_events where viewer_key = 'd:${DEV(1)}'`)[0].is_test, 1, "the test build marked the row");
});

test("before migration 0043 events still count and the admin endpoint says not ready", async () => {
  const w = world({ migrate: false });
  w.person("ann");
  const r = await w.call(null, "POST", "/v1/events/app", { name: "app_open", deviceId: DEV(1), appVersion: "1.0.2" }, { "X-PromoVote-Test": "1" });
  assert.deepEqual(r.body, { ok: true, counted: true });
  assert.equal((await w.call("ann", "GET", "/v1/me", null, { "X-PromoVote-Test": "1" })).status, 200, "marking fails quietly");
  const a = await w.call(null, "GET", "/v1/admin/real-users", null, { "X-Admin-Token": "admin-token-123" });
  assert.equal(a.status, 503);
  assert.equal(a.body.error.code, "not_ready");
});

test("real user counts leave test, review, our own accounts and unreleased versions out, each once", async () => {
  const w = world();
  // Real: two scouts and a creator (one made 10 days ago), a real guest device.
  w.person("ann"); w.person("cem", { type: "creator" }); w.person("old", { created: `${day(10)}T09:00:00.000Z` });
  w.person("gone", { created: `${day(40)}T09:00:00.000Z` });
  // Left out: the review account, a founder creator, another @promovote.com address, a test account.
  w.person("rev", { email: "Review@PromoVote.com" }); w.person("fdr", { email: "founder+haulingempire@promovote.com", type: "creator" });
  w.person("ops", { email: "ops@promovote.com" }); w.person("tst");
  w.q("update user set is_test = 1 where id = 'tst'");
  // ann: 3 days in 7. cem: 1 day. old: 2 days, both 10 to 20 days ago. gone: 2 days in 7 (old account, still active).
  for (const d of [0, 1, 3]) w.ev("p:p-ann", day(d), { v: "1.0.2" });
  w.ev("p:p-ann", day(1), { name: "call", v: "1.0.2" });
  w.ev("p:p-cem", day(0));
  w.ev("p:p-old", day(12)); w.ev("p:p-old", day(20), { v: "1.0.2" });
  w.ev("p:p-gone", day(2)); w.ev("p:p-gone", day(4));
  w.ev("p:p-rev", day(0)); w.ev("p:p-rev", day(1));
  w.ev("p:p-fdr", day(0)); w.ev("p:p-fdr", day(2));
  w.ev("p:p-tst", day(0)); w.ev("p:p-tst", day(1));
  // Guests: real 2 days; a test device (one test row is enough to drop all its days); a 1.1.0 only device;
  // a device with one 1.1.0 day and one 1.0.2 day (only 1 released day left, not active 2+).
  w.ev(`d:${DEV(1)}`, day(0)); w.ev(`d:${DEV(1)}`, day(5), { v: "1.0.2" });
  w.ev(`d:${DEV(2)}`, day(0)); w.ev(`d:${DEV(2)}`, day(1), { test: 1 });
  w.ev(`d:${DEV(3)}`, day(0), { v: "1.1.0" }); w.ev(`d:${DEV(3)}`, day(1), { v: "1.1.0" });
  w.ev(`d:${DEV(4)}`, day(0), { v: "1.1.0" }); w.ev(`d:${DEV(4)}`, day(1), { v: "1.0.2" });
  // A TestFlight tester on 1.1.0 with a signed in account: their chain events (written by the API, no version) do not
  // make them count.
  w.person("tf"); w.ev("p:p-tf", day(0), { v: "1.1.0" }); w.ev("p:p-tf", day(1), { v: "1.1.0" });
  w.ev("p:p-tf", day(2), { name: "chain_join" }); w.ev("p:p-tf", day(3), { name: "chain_start" });
  // Web chain invite keys and events older than 30 days are not people in this window.
  w.ev("i:abc123", day(0)); w.ev("i:abc123", day(1)); w.ev(`d:${DEV(5)}`, day(31)); w.ev(`d:${DEV(5)}`, day(35));

  const r = await promovoteRealUsers(w.DB, { reviewEmail: "review@promovote.com", released: ["1.0.2"] });
  assert.equal(r.new_real_7d, 2, "ann and cem (tf is an unreleased version tester)");
  assert.equal(r.new_real_30d, 3, "plus old");
  assert.equal(r.active2_7d, 3, "ann, gone, guest 1");
  assert.equal(r.active2_30d, 4, "plus old");
  assert.deepEqual(r.extra, { new_scouts_30d: 2, new_creators_30d: 1, active2_accounts_30d: 3, active2_guests_30d: 1 });
  assert.deepEqual(r.excluded, { test: 2, review: 1, internal: 2, unreleased: 2 }, "guest 3 and tf");
  assert.match(r.as_of, /^\d{4}-\d{2}-\d{2}T/);
  const json = JSON.stringify(r);
  for (const s of ["ann", "x.test", "promovote.com", DEV(1), "p-"]) assert.ok(!json.includes(s), `no personal data: ${s}`);

  // Without a version list nothing is dropped for its version, and unreleased is unknown (null), not 0.
  const all = await promovoteRealUsers(w.DB, { reviewEmail: "review@promovote.com", released: [] });
  assert.equal(all.excluded.unreleased, null);
  assert.equal(all.active2_7d, 6, "guests 3 and 4 and tf count now");

  // Through the API: admin token only, the list comes from the admin side.
  assert.equal((await w.call(null, "GET", "/v1/admin/real-users")).status, 401);
  assert.equal((await w.call(null, "GET", "/v1/admin/real-users", null, { "X-Admin-Token": "wrong-token-123" })).status, 401);
  const a = await w.call(null, "GET", "/v1/admin/real-users?released=1.0.2", null, { "X-Admin-Token": "admin-token-123" });
  assert.equal(a.status, 200);
  assert.equal(a.body.active2_30d, 4);
  assert.deepEqual(a.body.released, ["1.0.2"]);
});
