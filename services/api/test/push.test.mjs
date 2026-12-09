// Run: node --test test/push.test.mjs
// Race news push on an in-memory SQLite copy of the real schema (0001, 0002, 0007, 0010, 0040, 0042) with a fake
// Expo push service. No wrangler, no network, no live data.
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { isQuiet, localHour, messageFor, raceEvent, sendRacePush } from "../src/push.js";
import { d1 } from "./d1-shim.mjs";

const M = new URL("../migrations/", import.meta.url).pathname;
const SECRET = "k9Q2x7Lp4Zr8Vw1Nc6Ty3Hb5Mj0Gd2Fs";
const later = new Date(Date.now() + 864e5).toISOString();
const old = new Date(Date.now() - 30 * 864e5).toISOString();
// 13:00 New York (18:00 UTC) on a winter day: daytime for America/New_York, night for Europe/Istanbul (21:00).
const NOON_NY = Date.parse("2026-12-15T18:00:00Z");
const iso = (ms) => new Date(ms).toISOString();
const TOK = (k) => `ExponentPushToken[${k.padEnd(22, "x")}]`;

async function cookieFor(token) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(token));
  return `__Secure-better-auth.session_token=${encodeURIComponent(token + "." + btoa(String.fromCharCode(...new Uint8Array(s))))}`;
}

function world() {
  const DB = d1(["0001_auth.sql", "0002_core.sql", "0007_jobs_and_logs.sql", "0010_app_events.sql", "0040_chains.sql", "0042_push_tokens.sql"].map((f) => M + f));
  const q = (sql) => DB.sqlite.exec(sql);
  const rows = (sql) => DB.sqlite.prepare(sql).all().map((r) => ({ ...r }));
  const person = (id, type = "scout") => {
    q(`insert into user (id, name, email, emailVerified, createdAt, updatedAt) values ('${id}', '${id}', '${id}@x.test', 1, '${later}', '${later}')`);
    q(`insert into session (id, expiresAt, token, createdAt, updatedAt, userId) values ('s-${id}', '${later}', 'tok-${id}', '${later}', '${later}', '${id}')`);
    q(`insert into profiles (id, owner_user_id, type, handle, display_name, status, created_at) values ('p-${id}', '${id}', '${type}', '${id}', '${id}', 'active', '${old}')`);
  };
  const env = { DB, BETTER_AUTH_SECRET: SECRET, API_URL: "https://api.test", CHAINS_ON: "1", CHAIN_PUSH_ON: "1" };
  const call = async (who, method, path, body) => {
    const headers = { "content-type": "application/json" };
    if (who) headers.cookie = await cookieFor("tok-" + who);
    const r = await worker.fetch(new Request("https://api.test" + path, { method, headers, body: body ? JSON.stringify(body) : undefined }), env, { waitUntil() {}, passThroughOnException() {} });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  // A chain "c1": ann owns it, bob and cy came in through ann.
  const chain = (members) => {
    q(`insert into chains (id, name, owner_profile_id) values ('c1', 'Night Haulers', 'p-${members[0].id}')`);
    for (const m of members) q(`insert into chain_members (profile_id, chain_id, inviter_profile_id, status, live, counted_at) values ('p-${m.id}', 'c1', ${m.via ? `'p-${m.via}'` : "null"}, '${m.status || "pending"}', ${m.live ? 1 : 0}, ${m.counted ? `'${m.counted}'` : "null"})`);
  };
  return { DB, env, q, rows, person, call, chain };
}

// Fake Expo: records what was sent; tickets by token (default ok), receipts by id.
function expo({ tickets = {}, receipts = {} } = {}) {
  const sent = [], asked = [];
  let n = 0;
  const fetchFn = async (url, init) => {
    const body = JSON.parse(init.body);
    if (url.endsWith("/push/send")) {
      sent.push(...body);
      return new Response(JSON.stringify({ data: body.map((m) => tickets[m.to] || { status: "ok", id: `r${++n}` }) }), { headers: { "Content-Type": "application/json" } });
    }
    asked.push(...body.ids);
    return new Response(JSON.stringify({ data: Object.fromEntries(body.ids.map((id) => [id, receipts[id] || { status: "ok" }])) }), { headers: { "Content-Type": "application/json" } });
  };
  return { fetchFn, sent, asked };
}

test("register and remove a token: signed in scouts only, valid tokens, turning off deletes it", async () => {
  const w = world();
  w.person("ann"); w.person("maker", "creator");
  const body = { token: TOK("ann"), platform: "ios", lang: "tr", tz: "Europe/Istanbul" };
  assert.equal((await w.call(null, "POST", "/v1/me/push", body)).status, 401);
  assert.equal((await w.call("maker", "POST", "/v1/me/push", { ...body, token: TOK("mk") })).status, 403, "never creators");
  assert.equal((await w.call("ann", "POST", "/v1/me/push", { ...body, token: "hello" })).status, 400);
  assert.equal((await w.call("ann", "POST", "/v1/me/push", { ...body, platform: "web" })).status, 400);
  assert.equal((await w.call("ann", "POST", "/v1/me/push", body)).status, 200);
  assert.equal((await w.call("ann", "POST", "/v1/me/push", body)).status, 200, "again is fine");
  assert.deepEqual(w.rows("select token, profile_id, platform, lang, tz, opt_in from push_tokens"), [{ token: TOK("ann"), profile_id: "p-ann", platform: "ios", lang: "tr", tz: "Europe/Istanbul", opt_in: 1 }]);
  assert.equal(w.rows("select * from push_race_state").length, 1, "news counts from now");
  await w.call("ann", "POST", "/v1/me/push", { ...body, tz: "Not/AZone", lang: "xx" });
  assert.deepEqual(w.rows("select lang, tz from push_tokens")[0], { lang: "en", tz: null }, "unknown zone and language are not stored");
  const off = await w.call("ann", "DELETE", "/v1/me/push", { token: TOK("ann") });
  assert.deepEqual(off.body, { ok: true, removed: 1 });
  assert.equal(w.rows("select * from push_tokens").length, 0);
});

test("one phone, one owner: the token moves to whoever registers it", async () => {
  const w = world();
  w.person("ann"); w.person("bob");
  await w.call("ann", "POST", "/v1/me/push", { token: TOK("p1"), platform: "android" });
  await w.call("bob", "POST", "/v1/me/push", { token: TOK("p1"), platform: "android" });
  assert.deepEqual(w.rows("select profile_id from push_tokens"), [{ profile_id: "p-bob" }]);
});

test("account deletion removes the push tokens at once", async () => {
  const w = world();
  w.person("ann");
  await w.call("ann", "POST", "/v1/me/push", { token: TOK("ann"), platform: "ios" });
  assert.equal((await w.call("ann", "DELETE", "/v1/me")).status, 200);
  assert.equal(w.rows("select * from push_tokens").length, 0);
  // The hard delete later cascades through the profile as well.
  w.q("pragma foreign_keys = on");
  w.q("insert into push_tokens (token, profile_id, platform) values ('ExponentPushToken[zzzzzzzzzzzzzzzz]', 'p-ann', 'ios')");
  w.q("delete from user where id = 'ann'");
  assert.equal(w.rows("select * from push_tokens").length, 0);
  assert.equal(w.rows("select * from push_race_state").length, 0);
});

test("switches: nothing is sent unless CHAINS_ON and CHAIN_PUSH_ON are both \"1\"", async () => {
  const w = world();
  w.person("ann"); w.person("bob");
  w.chain([{ id: "ann" }, { id: "bob", via: "ann", status: "counted", live: 1, counted: iso(NOON_NY - 3600e3) }]);
  w.q(`insert into push_tokens (token, profile_id, platform, tz) values ('${TOK("ann")}', 'p-ann', 'ios', 'America/New_York')`);
  w.q(`insert into push_race_state (profile_id, since) values ('p-ann', '${iso(NOON_NY - 864e5)}')`);
  for (const env of [{ ...w.env, CHAIN_PUSH_ON: undefined }, { ...w.env, CHAINS_ON: undefined }, { ...w.env, CHAIN_PUSH_ON: "true" }]) {
    const x = expo();
    assert.equal(await sendRacePush(env, NOON_NY, x.fetchFn), 0);
    assert.equal(x.sent.length, 0);
  }
  const x = expo();
  assert.equal(await sendRacePush(w.env, NOON_NY, x.fetchFn), 1);
  assert.equal(x.sent[0].to, TOK("ann"));
  assert.equal(x.sent[0].body, "A friend you invited now counts in the race.");
  assert.deepEqual(x.sent[0].data, { url: "/chain" });
  assert.equal(x.sent[0].channelId, "race");
});

test("one a week, real events only, never creators, never people without a token or a chain", async () => {
  const w = world();
  for (const p of ["ann", "bob", "cyd", "dee", "eve"]) w.person(p);
  w.person("maker", "creator");
  w.chain([{ id: "ann" }, { id: "bob", via: "ann", status: "counted", live: 1, counted: iso(NOON_NY - 3600e3) }, { id: "cyd", via: "ann" }, { id: "maker", via: "ann" }]);
  const since = iso(NOON_NY - 864e5);
  for (const p of ["ann", "cyd", "eve", "maker"]) {
    w.q(`insert into push_tokens (token, profile_id, platform, tz) values ('${TOK(p)}', 'p-${p}', 'ios', 'America/New_York')`);
    w.q(`insert into push_race_state (profile_id, since) values ('p-${p}', '${since}')`);
  }
  const x = expo();
  assert.equal(await sendRacePush(w.env, NOON_NY, x.fetchFn), 1);
  assert.deepEqual(x.sent.map((m) => m.to), [TOK("ann")], "cyd has no news, eve has no chain, maker is a creator, bob and dee have no token");
  assert.equal(w.rows("select count(*) as n from push_receipts")[0].n, 1);
  const st = w.rows("select since, last_sent_at from push_race_state where profile_id = 'p-ann'")[0];
  assert.equal(st.last_sent_at, iso(NOON_NY));
  assert.equal(st.since, iso(NOON_NY), "the counted friend is told");
  // A second friend counts the next day: still inside the week, nothing.
  w.q(`update chain_members set status = 'counted', live = 1, counted_at = '${iso(NOON_NY + 864e5)}' where profile_id = 'p-cyd'`);
  const y = expo();
  assert.equal(await sendRacePush(w.env, NOON_NY + 864e5 + 3600e3, y.fetchFn), 0);
  // A week later it goes out (the friend counted after the last message).
  const z = expo();
  assert.equal(await sendRacePush(w.env, NOON_NY + 7 * 864e5, z.fetchFn), 1);
  assert.equal(z.sent.length, 1);
});

test("quiet hours: 21:00 to 09:00 in the phone's zone; without a zone only 15:00 to 18:00 UTC", async () => {
  assert.equal(localHour("America/New_York", NOON_NY), 13);
  assert.equal(localHour("Europe/Istanbul", NOON_NY), 21);
  assert.equal(localHour("Nope/Nope", NOON_NY), null);
  assert.equal(isQuiet("America/New_York", NOON_NY), false);
  assert.equal(isQuiet("Europe/Istanbul", NOON_NY), true, "21:00 is quiet");
  assert.equal(isQuiet("Europe/Istanbul", NOON_NY - 4 * 3600e3), false, "17:00 is fine");
  assert.equal(isQuiet(null, Date.parse("2026-12-15T16:00:00Z")), false);
  assert.equal(isQuiet(null, Date.parse("2026-12-15T19:00:00Z")), true);
  const w = world();
  w.person("ann"); w.person("bob");
  w.chain([{ id: "ann" }, { id: "bob", via: "ann", status: "counted", live: 1, counted: iso(NOON_NY - 3600e3) }]);
  w.q(`insert into push_tokens (token, profile_id, platform, tz) values ('${TOK("ann")}', 'p-ann', 'ios', 'Europe/Istanbul')`);
  w.q(`insert into push_race_state (profile_id, since) values ('p-ann', '${iso(NOON_NY - 864e5)}')`);
  const x = expo();
  assert.equal(await sendRacePush(w.env, NOON_NY, x.fetchFn), 0, "night in Istanbul: waits");
  assert.equal(w.rows("select last_sent_at from push_race_state")[0].last_sent_at, null, "the news is kept for later");
  const y = expo();
  assert.equal(await sendRacePush(w.env, NOON_NY + 13 * 3600e3, y.fetchFn), 1, "10:00 the next morning");
  assert.equal(y.sent[0].body, "A friend you invited now counts in the race.");
});

test("events: next mark within 2 once per mark, 7 days left once per season, language and numbers", () => {
  const env = { CHAIN_SEASON_START: "2026-12-14" }; // ends 2027-03-14
  const base = { friends: 0, live: 50, close_for: null, season_sent: null };
  assert.equal(raceEvent(base, env, NOON_NY), null);
  assert.deepEqual(raceEvent({ ...base, live: 98 }, env, NOON_NY), { kind: "close", n: 2, m: 100, mark: 100 });
  assert.equal(raceEvent({ ...base, live: 99, close_for: 100 }, env, NOON_NY), null, "same mark once");
  assert.deepEqual(raceEvent({ ...base, live: 999, close_for: 100 }, env, NOON_NY), { kind: "close", n: 1, m: 1000, mark: 1000 });
  const end = Date.parse("2027-03-14T00:00:00Z");
  assert.deepEqual(raceEvent(base, env, end - 7 * 864e5), { kind: "season", n: 7, season: "s1" });
  assert.deepEqual(raceEvent(base, env, end - 3600e3), { kind: "season_1", n: 1, season: "s1" });
  assert.equal(raceEvent({ ...base, season_sent: "s1" }, env, end - 864e5), null);
  assert.equal(raceEvent(base, {}, end - 864e5), null, "no season date, no countdown");
  assert.deepEqual(raceEvent({ ...base, friends: 3, live: 98 }, env, NOON_NY), { kind: "counted_n", n: 3 }, "friends first");
  assert.equal(messageFor({ kind: "close", n: 2, m: 1000 }, "fr").body, "Il manque 2 à ta chaîne pour atteindre 1 000 membres actifs.");
  assert.equal(messageFor({ kind: "close", n: 1, m: 1000 }, "tr").body, "Zincirinin 1.000 canlı üyeye ulaşmasına 1 kaldı.");
  assert.equal(messageFor({ kind: "counted_n", n: 2 }, "xx").body, "2 friends you invited now count in the race.");
  for (const l of ["en", "es", "tr", "pt", "de", "fr"]) for (const k of ["counted_1", "counted_n", "close", "season", "season_1"]) {
    const m = messageFor({ kind: k, n: 3, m: 100 }, l);
    assert.ok(m.title && m.body && !/[{}]/.test(m.title + m.body) && !/[\u2013\u2014]/.test(m.title + m.body), `${l} ${k}`);
  }
});

test("Expo answers: DeviceNotRegistered on the ticket or the receipt removes the token; a failed send changes nothing", async () => {
  const w = world();
  for (const p of ["ann", "bob", "cyd"]) w.person(p);
  w.chain([{ id: "ann" }, { id: "bob", via: "ann", status: "counted", live: 1, counted: iso(NOON_NY - 3600e3) }, { id: "cyd", via: "bob", status: "counted", live: 1, counted: iso(NOON_NY - 3600e3) }]);
  for (const p of ["ann", "bob"]) {
    w.q(`insert into push_tokens (token, profile_id, platform, tz) values ('${TOK(p)}', 'p-${p}', 'android', 'America/New_York')`);
    w.q(`insert into push_race_state (profile_id, since) values ('p-${p}', '${iso(NOON_NY - 864e5)}')`);
  }
  // Network failure: no state change, the news stays.
  const down = async () => { throw new Error("offline"); };
  assert.equal(await sendRacePush(w.env, NOON_NY, down), 0);
  assert.equal(w.rows("select count(*) as n from push_race_state where last_sent_at is not null")[0].n, 0);
  // bob's phone is gone (ticket error), ann's goes out.
  const x = expo({ tickets: { [TOK("bob")]: { status: "error", message: "gone", details: { error: "DeviceNotRegistered" } } } });
  assert.equal(await sendRacePush(w.env, NOON_NY, x.fetchFn), 1);
  assert.deepEqual(w.rows("select profile_id from push_tokens"), [{ profile_id: "p-ann" }]);
  const [{ id }] = w.rows("select id from push_receipts");
  // An hour later the receipt says ann's phone is gone too.
  const y = expo({ receipts: { [id]: { status: "error", details: { error: "DeviceNotRegistered" } } } });
  await sendRacePush(w.env, NOON_NY + 3600e3, y.fetchFn);
  assert.deepEqual(y.asked, [id]);
  assert.equal(w.rows("select count(*) as n from push_tokens")[0].n, 0);
  assert.equal(w.rows("select count(*) as n from push_receipts")[0].n, 0);
});

test("review fixes: test and closed chains get nothing; turning it on again starts the count again; unanswered receipts wait", async () => {
  const w = world();
  for (const p of ["ann", "bob"]) w.person(p);
  w.chain([{ id: "ann" }, { id: "bob", via: "ann", status: "counted", live: 1, counted: iso(NOON_NY - 3600e3) }]);
  w.q(`insert into push_tokens (token, profile_id, platform, tz) values ('${TOK("ann")}', 'p-ann', 'ios', 'America/New_York')`);
  w.q(`insert into push_race_state (profile_id, since) values ('p-ann', '${iso(NOON_NY - 864e5)}')`);
  w.q("update chains set is_test = 1");
  assert.equal(await sendRacePush(w.env, NOON_NY, expo().fetchFn), 0, "test chain");
  w.q("update chains set is_test = 0, status = 'closed'");
  assert.equal(await sendRacePush(w.env, NOON_NY, expo().fetchFn), 0, "closed chain");
  w.q("update chains set status = 'active'");
  // Off, a friend counts while it is off, on again: the old news is not sent.
  await w.call("ann", "DELETE", "/v1/me/push", {});
  await w.call("ann", "POST", "/v1/me/push", { token: TOK("ann"), platform: "ios", tz: "America/New_York" });
  const since = w.rows("select since from push_race_state where profile_id = 'p-ann'")[0].since;
  assert.ok(Math.abs(Date.parse(since) - Date.now()) < 60e3, "count starts at the new opt in");
  // A receipt Expo has not answered yet stays for the next hour.
  w.q(`insert into push_receipts (id, token, created_at) values ('late', '${TOK("ann")}', '${iso(Date.now() - 3600e3)}')`);
  const x = expo();
  const silent = async (url, init) => (url.endsWith("getReceipts") ? new Response(JSON.stringify({ data: {} })) : x.fetchFn(url, init));
  await sendRacePush(w.env, Date.now(), silent);
  assert.equal(w.rows("select count(*) as n from push_receipts where id = 'late'")[0].n, 1);
});

test("people without news never fill the batch: only news is picked", async () => {
  const w = world();
  for (const p of ["ann", "bob", "cyd", "dee"]) w.person(p);
  w.chain([{ id: "ann" }, { id: "bob", via: "ann", status: "counted", live: 1, counted: iso(NOON_NY - 3600e3) }, { id: "cyd", via: "ann" }, { id: "dee", via: "cyd" }]);
  for (const p of ["ann", "cyd", "dee"]) {
    w.q(`insert into push_tokens (token, profile_id, platform, tz) values ('${TOK(p)}', 'p-${p}', 'ios', 'America/New_York')`);
    w.q(`insert into push_race_state (profile_id, since) values ('p-${p}', '${iso(NOON_NY - 864e5)}')`);
  }
  const x = expo();
  assert.equal(await sendRacePush(w.env, NOON_NY, x.fetchFn), 1);
  assert.deepEqual(x.sent.map((m) => m.to), [TOK("ann")]);
  // The chain at 98 live: everyone with a token hears "almost at 100" once (ann's week already used).
  w.q("update chain_members set status = 'counted', live = 1");
  for (let i = 0; i < 94; i++) {
    w.q(`insert into user (id, name, email, emailVerified, createdAt, updatedAt) values ('f${i}', 'f', 'f${i}@x.test', 1, '${later}', '${later}')`);
    w.q(`insert into profiles (id, owner_user_id, type, handle, display_name, status) values ('p-f${i}', 'f${i}', 'scout', 'fil${i}', 'f', 'active')`);
    w.q(`insert into chain_members (profile_id, chain_id, status, live) values ('p-f${i}', 'c1', 'counted', 1)`);
  }
  const y = expo();
  assert.equal(await sendRacePush(w.env, NOON_NY + 3600e3, y.fetchFn), 2);
  assert.deepEqual(y.sent.map((m) => m.body).sort(), ["Your chain is 2 away from 100 live members.", "Your chain is 2 away from 100 live members."]);
  assert.deepEqual(w.rows("select close_for from push_race_state where profile_id = 'p-cyd'"), [{ close_for: 100 }]);
});

test("second review: people in their night never block the rest; a token rotation keeps the news; any account on the phone can remove its token", async () => {
  const w = world();
  for (const p of ["ann", "bob", "cyd", "dee"]) w.person(p);
  w.chain([{ id: "ann" }, { id: "bob", via: "ann", status: "counted", live: 1, counted: iso(NOON_NY - 3600e3) }, { id: "cyd" }, { id: "dee", via: "cyd", status: "counted", live: 1, counted: iso(NOON_NY - 3600e3) }]);
  // ann (never sent, first in line) sleeps in Istanbul; cyd (sent 8 days ago) is awake in New York.
  w.q(`insert into push_tokens (token, profile_id, platform, tz) values ('${TOK("ann")}', 'p-ann', 'ios', 'Europe/Istanbul'), ('${TOK("cyd")}', 'p-cyd', 'ios', 'America/New_York')`);
  w.q(`insert into push_race_state (profile_id, since, last_sent_at) values ('p-ann', '${iso(NOON_NY - 864e5)}', null), ('p-cyd', '${iso(NOON_NY - 864e5)}', '${iso(NOON_NY - 8 * 864e5)}')`);
  const x = expo();
  assert.equal(await sendRacePush(w.env, NOON_NY, x.fetchFn), 1);
  assert.deepEqual(x.sent.map((m) => m.to), [TOK("cyd")]);
  // Rotation: the app registers the new token first, then removes the old one; the count keeps its start.
  const before = w.rows("select since from push_race_state where profile_id = 'p-ann'")[0].since;
  await w.call("ann", "POST", "/v1/me/push", { token: TOK("ann2"), platform: "ios", tz: "Europe/Istanbul" });
  await w.call("ann", "DELETE", "/v1/me/push", { token: TOK("ann") });
  assert.equal(w.rows("select since from push_race_state where profile_id = 'p-ann'")[0].since, before);
  assert.deepEqual(w.rows("select token from push_tokens where profile_id = 'p-ann'"), [{ token: TOK("ann2") }]);
  // ann signed out offline; bob signs in on the same phone and the app tells the server to forget ann's token.
  assert.deepEqual((await w.call("bob", "DELETE", "/v1/me/push", { token: TOK("ann2") })).body, { ok: true, removed: 1 });
  assert.equal(w.rows("select count(*) as n from push_tokens where profile_id = 'p-ann'")[0].n, 0);
});
