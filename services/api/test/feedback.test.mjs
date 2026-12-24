// Run: node --test test/feedback.test.mjs
// Geri bildirim (in-app feedback) on an in-memory SQLite copy of the real schema (migrations 0001, 0002, 0007, 0041),
// signed in through real Better Auth session cookies. office-db is a second in-memory database with the live
// office_messages shape. No wrangler, no network, no live data.
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { cleanDiag, cleanText, feedbackDeviceHash, officeLine, textProblem, PER_DAY } from "../src/feedback.js";
import { d1 } from "./d1-shim.mjs";

const M = new URL("../migrations/", import.meta.url).pathname;
const SECRET = "k9Q2x7Lp4Zr8Vw1Nc6Ty3Hb5Mj0Gd2Fs";
const later = new Date(Date.now() + 864e5).toISOString();
const ago = (sec) => new Date(Date.now() - sec * 1000).toISOString();
const DEV_A = "0123456789abcdef0123456789abcdef";
const DEV_B = "fedcba9876543210fedcba9876543210";

async function cookieFor(token) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(token));
  return `__Secure-better-auth.session_token=${encodeURIComponent(token + "." + btoa(String.fromCharCode(...new Uint8Array(s))))}`;
}

function world({ migrate = true, office = true } = {}) {
  const DB = d1(["0001_auth.sql", "0002_core.sql", "0007_jobs_and_logs.sql", "0010_app_events.sql", ...(migrate ? ["0041_feedback.sql"] : []), "0043_real_users.sql"].map((f) => M + f));
  const OFFICE_DB = office ? d1() : undefined;
  // Same shape as office-migrations/0006_office_messages.sql (the table is live in office-db since 2026-12-08).
  OFFICE_DB?.sqlite.exec(`create table office_messages (id text primary key check (length(id) between 8 and 64), from_id text not null, to_id text not null default 'all',
    kind text not null check (kind in ('info', 'done', 'question', 'answer', 'blocked', 'owner')), text text not null check (length(text) between 1 and 1500),
    reply_to text, created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')))`);
  const q = (sql) => DB.sqlite.exec(sql);
  const rows = (sql) => DB.sqlite.prepare(sql).all();
  const person = (id, status = "active") => {
    q(`insert into user (id, name, email, emailVerified, createdAt, updatedAt) values ('${id}', '${id}', '${id}@x.test', 1, '${later}', '${later}')`);
    q(`insert into session (id, expiresAt, token, createdAt, updatedAt, userId) values ('s-${id}', '${later}', 'tok-${id}', '${later}', '${later}', '${id}')`);
    q(`insert into profiles (id, owner_user_id, type, handle, display_name, status) values ('p-${id}', '${id}', 'scout', '${id}', '${id}', '${status}')`);
  };
  const env = { DB, OFFICE_DB, BETTER_AUTH_SECRET: SECRET, API_URL: "https://api.test", ADMIN_API_TOKEN: "admin-token-123", FEEDBACK_OFFICE_ALERT: "1" };
  const call = async (who, method, path, body, extra = {}) => {
    const headers = { "content-type": "application/json", ...extra };
    if (who) headers.cookie = await cookieFor("tok-" + who);
    const r = await worker.fetch(new Request("https://api.test" + path, { method, headers, body: body ? JSON.stringify(body) : undefined }), env, { waitUntil() {}, passThroughOnException() {} });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  const admin = (method, path, body, token = "admin-token-123") => call(null, method, path, body, { "X-Admin-Token": token });
  // Moves every item back in time so the 30 second gap does not get in the way of the next send.
  const age = (sec = 60) => q(`update feedback set created_at = '${ago(sec)}'`);
  return { DB, OFFICE_DB, env, q, rows, person, call, admin, age };
}
const send = (w, who, extra = {}) => w.call(who, "POST", "/v1/feedback", { category: "bug", text: "The drop did not load on Monday.", appVersion: "1.1.0", platform: "ios", osVersion: "18.2", deviceModel: "iPhone 15", lang: "en", ...extra });

test("pure helpers: text, links, diagnostics, office line", async () => {
  assert.equal(cleanText("  hi\u0000 there\r\n\n\n\n\nok  "), "hi there\n\n\nok");
  assert.equal(textProblem(""), "empty");
  assert.equal(textProblem("x".repeat(2001)), "too_long");
  assert.equal(textProblem("https://spam.example/buy"), "links_only");
  assert.equal(textProblem("www.cheap.ru www.cheap.ru"), "links_only");
  assert.equal(textProblem("see a.com b.com c.com d.com please"), "too_many_links");
  assert.equal(textProblem("The video at https://promovote.com/duel froze"), null);
  assert.equal(textProblem("ok"), null);
  assert.equal(textProblem("!!"), "empty");
  const d = cleanDiag({ appVersion: "1.1.0", platform: "android", osVersion: "15", deviceModel: "Pixel 8 Pro", lang: "tr" });
  assert.deepEqual(d, { app_version: "1.1.0", platform: "android", os_version: "15", device_model: "Pixel 8 Pro", lang: "tr" });
  const bad = cleanDiag({ appVersion: "<script>", platform: "symbian", osVersion: "x".repeat(30), deviceModel: "a@b.com", lang: "xx" });
  assert.deepEqual(bad, { app_version: null, platform: null, os_version: null, device_model: null, lang: null });
  assert.equal(officeLine("bug", d), "Yeni geri bildirim: hata, PromoVote 1.1.0, Android");
  assert.equal(officeLine("idea", cleanDiag({})), "Yeni geri bildirim: fikir, PromoVote ?");
  const h = await feedbackDeviceHash({ BETTER_AUTH_SECRET: "s" }, DEV_A);
  assert.match(h, /^[a-f0-9]{64}$/);
  assert.notEqual(h, DEV_A);
  assert.equal(await feedbackDeviceHash({}, "not a device"), null);
  assert.equal(await feedbackDeviceHash({}, DEV_A), null, "no secret salt, no hash");
});

test("signed in: send, read own with reply, mark seen; office gets one line without the text", async () => {
  const w = world();
  w.person("ann");
  const r = await send(w, "ann", { deviceId: DEV_A });
  assert.equal(r.status, 201);
  assert.equal(r.body.item.status, "new");
  const row = w.rows("select * from feedback")[0];
  assert.equal(row.profile_id, "p-ann");
  assert.match(row.device_hash, /^[a-f0-9]{64}$/, "salted hash, never the raw id");
  assert.ok(!JSON.stringify(row).includes(DEV_A));
  assert.ok(!JSON.stringify(row).includes("ann@x.test"), "no email stored");
  assert.equal(row.app_version, "1.1.0");
  assert.equal(row.device_model, "iPhone 15");
  const msgs = w.OFFICE_DB.sqlite.prepare("select * from office_messages").all();
  assert.equal(msgs.length, 1);
  assert.deepEqual([msgs[0].from_id, msgs[0].to_id, msgs[0].kind], ["promovote-app", "ceo", "info"]);
  assert.equal(msgs[0].text, "Yeni geri bildirim: hata, PromoVote 1.1.0, iOS");
  assert.ok(!msgs[0].text.includes("Monday"), "the person's text never goes to the office");

  let mine = await w.call("ann", "GET", "/v1/feedback/mine");
  assert.equal(mine.body.items.length, 1);
  assert.equal(mine.body.unseen, 0);
  const id = mine.body.items[0].id;
  assert.equal((await w.admin("POST", `/v1/admin/feedback/${id}/reply`, { reply: "Thanks! Fixed in 1.1.1." })).status, 200);
  mine = await w.call("ann", "GET", "/v1/feedback/mine");
  assert.equal(mine.body.items[0].reply, "Thanks! Fixed in 1.1.1.");
  assert.equal(mine.body.items[0].status, "answered");
  assert.equal(mine.body.unseen, 1);
  assert.equal((await w.call("ann", "POST", `/v1/feedback/${id}/seen`)).status, 200);
  mine = await w.call("ann", "GET", "/v1/feedback/mine");
  assert.equal(mine.body.unseen, 0);
  assert.equal(mine.body.items[0].replySeen, true);
  // A changed answer is unread again.
  await w.admin("POST", `/v1/admin/feedback/${id}/reply`, { reply: "Update: live now." });
  assert.equal((await w.call("ann", "GET", "/v1/feedback/mine")).body.unseen, 1);
});

test("guest by device: own items only, never someone else's, never an account's", async () => {
  const w = world();
  w.person("ann");
  assert.equal((await send(w, null, {})).status, 400, "guests need a device id");
  assert.equal((await send(w, null, { deviceId: "short" })).status, 400);
  assert.equal((await send(w, null, { deviceId: DEV_A })).status, 201);
  w.age();
  assert.equal((await send(w, "ann", { deviceId: DEV_A, text: "Signed in now, same phone." })).status, 201);
  assert.equal((await send(w, null, { deviceId: DEV_B, text: "Another phone." })).status, 201);
  const a = await w.call(null, "GET", "/v1/feedback/mine", null, { "X-Feedback-Device": DEV_A });
  assert.equal(a.body.items.length, 1, "the account's item does not show to a guest on the same phone");
  assert.equal(a.body.items[0].text, "The drop did not load on Monday.");
  const b = await w.call(null, "GET", "/v1/feedback/mine", null, { "X-Feedback-Device": DEV_B });
  assert.deepEqual(b.body.items.map((x) => x.text), ["Another phone."]);
  assert.equal((await w.call(null, "GET", "/v1/feedback/mine")).status, 400);
  // Seen only by the owner device.
  const id = a.body.items[0].id;
  await w.admin("POST", `/v1/admin/feedback/${id}/reply`, { reply: "Thanks" });
  assert.equal((await w.call(null, "POST", `/v1/feedback/${id}/seen`, { deviceId: DEV_B })).status, 404);
  assert.equal((await w.call("ann", "POST", `/v1/feedback/${id}/seen`)).status, 404, "an account cannot mark a guest item");
  assert.equal((await w.call(null, "POST", `/v1/feedback/${id}/seen`, { deviceId: DEV_A })).status, 200);
  assert.ok(w.rows(`select reply_seen_at from feedback where id = '${id}'`)[0].reply_seen_at);
  assert.equal((await w.call(null, "POST", "/v1/feedback/not-an-id/seen", { deviceId: DEV_A })).status, 404);
});

test("validation: category, empty, too long, links only", async () => {
  const w = world();
  assert.equal((await send(w, null, { deviceId: DEV_A, category: "praise" })).status, 400);
  assert.equal((await send(w, null, { deviceId: DEV_A, text: "   " })).body.error.code, "empty");
  assert.equal((await send(w, null, { deviceId: DEV_A, text: "a".repeat(2001) })).body.error.code, "too_long");
  assert.equal((await send(w, null, { deviceId: DEV_A, text: "https://win-free.example/x" })).body.error.code, "links_only");
  assert.equal((await send(w, null, { deviceId: DEV_A, text: 42 })).status, 400);
  assert.equal((await send(w, null, { deviceId: DEV_A, appVersion: "<b>9</b>", deviceModel: "me@mail.com" })).status, 201, "odd diagnostics are dropped, not refused");
  const row = w.rows("select app_version, device_model from feedback")[0];
  assert.deepEqual([row.app_version, row.device_model], [null, null]);
  assert.equal(w.rows("select count(*) n from feedback")[0].n, 1);
});

test("limits: 1 per 30 seconds and 5 a day per profile or device", async () => {
  const w = world();
  w.person("ann");
  assert.equal((await send(w, "ann", { deviceId: DEV_A })).status, 201);
  const fast = await send(w, "ann", { deviceId: DEV_A });
  assert.equal(fast.status, 429);
  assert.equal(fast.body.error.code, "too_fast");
  for (let i = 1; i < PER_DAY; i++) { w.age(60 + i); assert.equal((await send(w, "ann", { deviceId: DEV_A })).status, 201, `send ${i + 1}`); }
  w.age(120);
  const sixth = await send(w, "ann", { deviceId: DEV_A });
  assert.equal(sixth.status, 429);
  assert.equal(sixth.body.error.code, "daily_limit");
  // The same phone as a guest shares the limit with the account.
  assert.equal((await send(w, null, { deviceId: DEV_A })).body.error.code, "daily_limit");
  // Another phone is fine; a day later the account can send again.
  assert.equal((await send(w, null, { deviceId: DEV_B })).status, 201);
  w.q(`update feedback set created_at = '${ago(25 * 3600)}'`);
  assert.equal((await send(w, "ann", { deviceId: DEV_A })).status, 201);
});

test("office alert is capped per hour and a missing office-db never blocks a send", async () => {
  const w = world();
  for (let i = 0; i < 12; i++) {
    const dev = (i.toString(16).padStart(2, "0")).repeat(16);
    assert.equal((await send(w, null, { deviceId: dev })).status, 201);
  }
  assert.equal(w.OFFICE_DB.sqlite.prepare("select count(*) n from office_messages").get().n, 10);
  const w2 = world({ office: false });
  assert.equal((await send(w2, null, { deviceId: DEV_A })).status, 201);
  // office-db without the table: the send still works.
  const w3 = world();
  w3.OFFICE_DB.sqlite.exec("drop table office_messages");
  assert.equal((await send(w3, null, { deviceId: DEV_A })).status, 201);
});

test("admin: token required, filters, paging, status rules", async () => {
  const w = world();
  w.person("ann");
  for (const [i, cat] of ["idea", "bug", "question", "complaint", "bug"].entries()) {
    w.age(60);
    assert.equal((await send(w, null, { deviceId: (i + 1).toString(16).repeat(32), category: cat })).status, 201);
  }
  assert.equal((await w.call(null, "GET", "/v1/admin/feedback")).status, 401);
  assert.equal((await w.admin("GET", "/v1/admin/feedback", null, "wrong-token-xyz")).status, 401);
  assert.equal((await w.call("ann", "POST", "/v1/admin/feedback/x/reply", { reply: "hi" })).status, 401);
  const all = await w.admin("GET", "/v1/admin/feedback");
  assert.equal(all.status, 200);
  assert.equal(all.body.total, 5);
  assert.equal(all.body.counts.new, 5);
  assert.equal(all.body.items[0].account, "guest");
  assert.ok(!("device_hash" in all.body.items[0]) && !("deviceHash" in all.body.items[0]) && !("profile_id" in all.body.items[0]), "admin never sees hashes or ids of people");
  const bugs = await w.admin("GET", "/v1/admin/feedback?category=bug");
  assert.equal(bugs.body.total, 2);
  const id = bugs.body.items[0].id;
  assert.equal((await w.admin("POST", `/v1/admin/feedback/${id}/status`, { status: "answered" })).status, 409, "answered needs a reply");
  assert.equal((await w.admin("POST", `/v1/admin/feedback/${id}/status`, { status: "nope" })).status, 400);
  assert.equal((await w.admin("POST", `/v1/admin/feedback/${id}/status`, { status: "read" })).status, 200);
  assert.equal((await w.admin("GET", "/v1/admin/feedback?status=read")).body.total, 1);
  assert.equal((await w.admin("POST", `/v1/admin/feedback/${id}/reply`, { reply: "" })).status, 400);
  assert.equal((await w.admin("POST", `/v1/admin/feedback/${id}/reply`, { reply: "x".repeat(2001) })).status, 400);
  assert.equal((await w.admin("POST", "/v1/admin/feedback/00000000-0000-0000-0000-000000000000/reply", { reply: "hi" })).status, 404);
  assert.equal((await w.admin("POST", `/v1/admin/feedback/${id}/status`, { status: "closed" })).status, 200);
  const p2 = await w.admin("GET", "/v1/admin/feedback?page=2");
  assert.equal(p2.body.items.length, 0);
  assert.equal(p2.body.pages, 1);
});

test("delete: DELETE /v1/me removes the account's feedback at once, the hard delete cascades", async () => {
  const w = world();
  w.person("ann"); w.person("bob");
  await send(w, "ann", { deviceId: DEV_A });
  await send(w, "bob", { deviceId: DEV_B });
  assert.equal((await w.call("ann", "DELETE", "/v1/me")).status, 200);
  assert.deepEqual(w.rows("select profile_id from feedback").map((r) => r.profile_id), ["p-bob"]);
  // The daily hard delete removes the user, and with the profile its feedback goes too (on delete cascade).
  w.q("delete from user where id = 'bob'");
  assert.equal(w.rows("select count(*) n from feedback")[0].n, 0);
});

test("before the migration: sending answers 503, reading answers empty, nothing breaks", async () => {
  const w = world({ migrate: false });
  w.person("ann");
  assert.equal((await send(w, null, { deviceId: DEV_A })).status, 503);
  assert.deepEqual((await w.call(null, "GET", "/v1/feedback/mine", null, { "X-Feedback-Device": DEV_A })).body, { items: [], unseen: 0 });
  assert.equal((await w.admin("GET", "/v1/admin/feedback")).body.ready, false);
  assert.equal((await w.call("ann", "DELETE", "/v1/me")).status, 200, "account deletion still works");
});

test("parallel sends cannot get past the limits (checks run inside the insert)", async () => {
  const w = world();
  w.person("ann");
  const rs = await Promise.all(Array.from({ length: 20 }, () => send(w, "ann", { deviceId: DEV_A })));
  assert.equal(rs.filter((r) => r.status === 201).length, 1, "one passes, the 30 second gap stops the rest");
  assert.equal(w.rows("select count(*) n from feedback")[0].n, 1);
});

test("guests: at most 10 a day per network, the IP itself is never stored, old counts are cleaned", async () => {
  const w = world();
  const ip = { "CF-Connecting-IP": "203.0.113.7" };
  for (let i = 0; i < 10; i++) assert.equal((await w.call(null, "POST", "/v1/feedback", { category: "idea", text: "Hello there", deviceId: (i + 16).toString(16).repeat(16) }, ip)).status, 201, `guest ${i}`);
  const r = await w.call(null, "POST", "/v1/feedback", { category: "idea", text: "Hello there", deviceId: "ab".repeat(16) }, ip);
  assert.equal(r.status, 429);
  assert.equal(r.body.error.code, "busy");
  assert.equal((await w.call(null, "POST", "/v1/feedback", { category: "idea", text: "Hello there", deviceId: "ab".repeat(16) }, { "CF-Connecting-IP": "198.51.100.9" })).status, 201, "another network is fine");
  const lim = w.rows("select * from feedback_limits");
  assert.equal(lim.length, 2);
  assert.ok(!JSON.stringify(lim).includes("203.0.113.7") && !JSON.stringify(w.rows("select * from feedback")).includes("203.0.113.7"));
  w.person("ann");
  assert.equal((await w.call("ann", "POST", "/v1/feedback", { category: "idea", text: "Signed in", deviceId: DEV_A }, ip)).status, 201, "accounts are not held by the network limit");
  w.q("update feedback_limits set day = '2020-01-01'");
  const { cleanOldFeedback } = await import("../src/feedback.js");
  await cleanOldFeedback(w.DB);
  assert.equal(w.rows("select count(*) n from feedback_limits")[0].n, 0);
});

test("account deletion also removes guest items from the same phone; the hard delete does too", async () => {
  const w = world();
  w.person("ann"); w.person("bob");
  assert.equal((await send(w, null, { deviceId: DEV_A, text: "Guest before sign in" })).status, 201);
  w.age();
  assert.equal((await send(w, "ann", { deviceId: DEV_A })).status, 201);
  assert.equal((await send(w, null, { deviceId: DEV_B, text: "Someone else" })).status, 201);
  assert.equal((await w.call("ann", "DELETE", "/v1/me")).status, 200);
  assert.deepEqual(w.rows("select text from feedback").map((r) => r.text), ["Someone else"]);
  // Hard delete path (daily job) for bob, with a guest item from his phone sent after the delete request.
  const DEV_C = "c0ffee00c0ffee00c0ffee00c0ffee00";
  assert.equal((await send(w, "bob", { deviceId: DEV_C })).status, 201);
  w.age();
  assert.equal((await send(w, null, { deviceId: DEV_C, text: "Bob as a guest" })).status, 201);
  const { deleteFeedbackOfUser } = await import("../src/feedback.js");
  await deleteFeedbackOfUser(w.DB, "bob");
  w.q("delete from user where id = 'bob'");
  assert.deepEqual(w.rows("select text from feedback").map((r) => r.text), ["Someone else"]);
});

test("office alert stays off without FEEDBACK_OFFICE_ALERT", async () => {
  const w = world();
  delete w.env.FEEDBACK_OFFICE_ALERT;
  assert.equal((await send(w, null, { deviceId: DEV_A })).status, 201);
  assert.equal(w.OFFICE_DB.sqlite.prepare("select count(*) n from office_messages").get().n, 0);
});

test("admin list: messages of test and own accounts are only counted; people and guests are shown", async () => {
  const w = world();
  for (const p of ["ann", "robot", "own"]) { w.person(p); w.age(); assert.equal((await send(w, p, { text: `Message of ${p} here.` })).status, 201); }
  w.age(); assert.equal((await send(w, null, { deviceId: DEV_A, text: "Message of a guest here." })).status, 201);
  w.q("update user set is_test = 1 where id = 'robot'"); w.q("update user set email = 'founder+x@promovote.com' where id = 'own'");
  const r = (await w.admin("GET", "/v1/admin/feedback?status=new")).body;
  assert.deepEqual(r.items.map((x) => x.text).sort(), ["Message of a guest here.", "Message of ann here."]);
  assert.deepEqual([r.total, r.counts.new, r.hiddenTest], [2, 2, 2]);
  assert.equal((await w.admin("GET", "/v1/admin/feedback?category=idea")).body.hiddenTest, 0);
});
