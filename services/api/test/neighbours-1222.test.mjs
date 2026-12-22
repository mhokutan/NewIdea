// Run: node --test test/neighbours-1222.test.mjs
// Second set of small server fixes 2026-12-22, on the real schema (all migrations) in memory.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import worker from "../src/index.js";
import { countChains } from "../src/chains.js";
import { sendRacePush } from "../src/push.js";
import { parseCsv } from "../src/stats.js";
import { d1 } from "./d1-shim.mjs";

const M = new URL("../migrations/", import.meta.url).pathname, SECRET = "k9Q2x7Lp4Zr8Vw1Nc6Ty3Hb5Mj0Gd2Fs", TOKEN = "test-only-admin-token-0123456789abcdef";
const ago = (d) => new Date(Date.now() - d * 864e5).toISOString(), later = new Date(Date.now() + 864e5).toISOString();
async function cookieFor(token) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(token));
  return `__Secure-better-auth.session_token=${encodeURIComponent(token + "." + btoa(String.fromCharCode(...new Uint8Array(s))))}`;
}
function world() {
  const DB = d1(readdirSync(M).filter((f) => f.endsWith(".sql")).sort().map((f) => M + f));
  const q = (s) => DB.sqlite.exec(s), rows = (s) => DB.sqlite.prepare(s).all().map((r) => ({ ...r }));
  const env = { DB, MEDIA: { put() {}, async delete() {}, async get() { return null; } }, BETTER_AUTH_SECRET: SECRET, API_URL: "https://api.test", ADMIN_API_TOKEN: TOKEN, CHAINS_ON: "1", CHAIN_PUSH_ON: "1", CHAIN_SEASON_START: "2026-12-14" };
  const person = (id, type = "scout") => q(`insert into user (id, name, email, emailVerified, createdAt, updatedAt) values ('${id}', '${id}', '${id}@x.test', 1, '${later}', '${later}');
    insert into session (id, expiresAt, token, createdAt, updatedAt, userId) values ('s-${id}', '${later}', 'tok-${id}', '${later}', '${later}', '${id}');
    insert into account_private (user_id, account_type, birth_year, age_confirmed_at, language, terms_accepted_at, terms_version) values ('${id}', '${type}', 1990, '${ago(9)}', 'en', '${ago(9)}', 'x');
    insert into profiles (id, owner_user_id, type, handle, display_name, created_at) values ('p-${id}', '${id}', '${type}', 'hh${id}', '${id}', '${ago(90)}');`);
  const call = async (method, path, { user, admin, body } = {}) => {
    const headers = { "content-type": "application/json", ...(user ? { cookie: await cookieFor(`tok-${user}`) } : {}), ...(admin ? { "X-Admin-Token": admin } : {}) };
    const r = await worker.fetch(new Request("https://api.test" + path, { method, headers, body: body ? JSON.stringify(body) : undefined }), env, { waitUntil() {}, passThroughOnException() {} });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  const daily = async () => { let job; await worker.scheduled({ cron: "17 4 * * *", scheduledTime: Date.now() }, env, { waitUntil(p) { job = p; } }); await job; };
  const promo = (id, who, extra = "") => q(`insert into promos (id, creator_profile_id, slug, lang, title, status, rights_confirmed_at) values ('${id}', 'p-${who}', '${id}', 'en', 'Title ${id}', 'live', '${ago(1)}'); ${extra}`);
  return { DB, q, rows, env, person, call, daily, promo };
}
const link = (w, who, platform, url) => w.q(`insert into profile_links (id, profile_id, platform, url_input, canonical_url, position, safety_status) values ('l-${platform}', 'p-${who}', '${platform}', '${url}', '${url}', 0, 'safe')`);

// ---- race news
const TOK = (k) => `ExponentPushToken[${k.padEnd(22, "x")}]`, NOON = Date.parse("2026-12-22T17:00:00Z");
function news(w, names) {
  for (const n of ["own", ...names, ...names.map((x) => x + "f")]) w.person(n);
  w.q("insert into chains (id, name, owner_profile_id) values ('c1', 'Night Haulers', 'p-own')");
  for (const n of names) w.q(`insert into chain_members (profile_id, chain_id, status) values ('p-${n}', 'c1', 'pending');
    insert into chain_members (profile_id, chain_id, inviter_profile_id, status, live, counted_at) values ('p-${n}f', 'c1', 'p-${n}', 'counted', 1, '${new Date(NOON - 36e5).toISOString()}');
    insert into push_tokens (token, profile_id, platform, tz) values ('${TOK(n)}', 'p-${n}', 'ios', 'America/New_York');
    insert into push_race_state (profile_id, since) values ('p-${n}', '${new Date(NOON - 2 * 864e5).toISOString()}');`);
}
// Expo refuses a request whose tokens belong to more than one project.
const expo = (foreign, { details = true } = {}) => {
  const sent = []; let n = 0, asks = 0;
  return { sent, asks: () => asks, fetchFn: async (_url, init) => {
    const b = JSON.parse(init.body); asks++;
    const bad = b.filter((m) => foreign.includes(m.to)), ours = b.filter((m) => !foreign.includes(m.to));
    if (bad.length && (ours.length || !details)) return new Response(JSON.stringify({ errors: [{ code: "PUSH_TOO_MANY_EXPERIENCE_IDS", message: "x", ...(details ? { details: { "@mhokutan/promovote": ours.map((m) => m.to), "@other/app": bad.map((m) => m.to) } } : {}) }] }), { status: 400 });
    sent.push(...b.map((m) => m.to));
    return new Response(JSON.stringify({ data: b.map(() => ({ status: "ok", id: `r${++n}` })) }));
  } };
};

test("race news: a token of another project does not stop the others, and it is removed", async () => {
  const w = world(); news(w, ["ann", "bob", "cy"]);
  const e = expo([TOK("bob")]);
  assert.equal(await sendRacePush(w.env, NOON, e.fetchFn), 2);
  assert.deepEqual(e.sent.sort(), [TOK("ann"), TOK("cy")]);
  assert.deepEqual(w.rows("select token from push_tokens order by token").map((r) => r.token), [TOK("ann"), TOK("cy")]);
});
test("race news: a refused request without details is split, the good half still goes, with few requests", async () => {
  const w = world(); news(w, ["ann", "bob", "cy", "dee"]);
  const e = expo([TOK("bob")], { details: false });
  assert.equal(await sendRacePush(w.env, NOON, e.fetchFn), 3);
  assert.ok(e.asks() <= 12);
  assert.equal(w.rows("select * from push_tokens").length, 4, "without a name nobody is removed");
});
test("race news: a busy or broken Expo is asked once, nobody is removed", async () => {
  for (const status of [429, 500]) {
    const w = world(); news(w, ["ann", "bob"]); let asks = 0;
    assert.equal(await sendRacePush(w.env, NOON, async () => { asks++; return new Response("{}", { status }); }), 0);
    assert.equal(asks, 1); assert.equal(w.rows("select * from push_tokens").length, 2);
  }
});

test("race news: one refused part never takes the requests of the other parts", async () => {
  const w = world(), names = Array.from({ length: 230 }, (_, i) => "n" + i); news(w, names);
  const bad = TOK("n7"), e = expo([bad], { details: false });
  const n = await sendRacePush(w.env, NOON, e.fetchFn);
  assert.ok(n >= 200, `told ${n}`); assert.ok(e.asks() <= 12); assert.equal(new Set(e.sent).size, e.sent.length, "nobody twice");
});
test("race news: a lost record is written again, and an unreadable yes counts as sent", async () => {
  const w = world(); news(w, ["ann", "bob"]); const real = w.DB.batch; let n = 0, asks = 0;
  w.DB.batch = async (l) => { if (l.some((x) => /last_sent_at/.test(x.sql)) && !n++) throw new Error("D1 busy"); return real(l); };
  const yes = async () => { asks++; return new Response("<html>", { status: 200 }); };
  assert.equal(await sendRacePush(w.env, NOON, yes), 2);
  assert.equal(await sendRacePush(w.env, NOON + 36e5, yes), 0); assert.equal(asks, 1);
});

// ---- upload: the main button and the language can change before a promo is sent again
test("a fixable promo keeps its button and language until the creator changes them, then both are saved", async () => {
  const w = world(); w.person("mk", "creator"); link(w, "mk", "steam", "https://store.steampowered.com/app/1"); link(w, "mk", "etsy", "https://etsy.com/shop/x");
  const made = await w.call("POST", "/v1/me/promos", { user: "mk", body: { title: "My game", lang: "en", ctaKind: "steam", aiGenerated: false, rightsConfirmed: true } });
  const id = made.body.id, row = () => w.rows(`select title, lang, cta_kind, cta_url, cta_safety_status from promos where id = '${id}'`)[0];
  assert.equal(row().cta_url, "https://store.steampowered.com/app/1");
  assert.equal((await w.call("GET", "/v1/me/promos", { user: "mk" })).body.promos[0].ctaKind, "steam", "the button they picked, not its stored form");
  await w.call("PATCH", `/v1/me/promos/${id}`, { user: "mk", body: { title: "My game", aiGenerated: false, ctaKind: "steam" } });
  assert.equal(row().cta_url, "https://store.steampowered.com/app/1", "sent back unchanged it stays");
  assert.equal((await w.call("PATCH", `/v1/me/promos/${id}`, { user: "mk", body: { title: "My game", description: "Official PromoVote team", aiGenerated: false } })).status, 400);
  // Old apps send no button and no language: nothing else moves.
  assert.equal((await w.call("PATCH", `/v1/me/promos/${id}`, { user: "mk", body: { title: "My game 2", aiGenerated: false } })).status, 200);
  assert.deepEqual(row(), { title: "My game 2", lang: "en", cta_kind: "website", cta_url: "https://store.steampowered.com/app/1", cta_safety_status: "safe" });
  assert.equal((await w.call("PATCH", `/v1/me/promos/${id}`, { user: "mk", body: { title: "My game 2", aiGenerated: false, lang: "de", ctaKind: "etsy" } })).status, 200);
  assert.deepEqual(row(), { title: "My game 2", lang: "de", cta_kind: "etsy", cta_url: "https://etsy.com/shop/x", cta_safety_status: "safe" });
  const no = await w.call("PATCH", `/v1/me/promos/${id}`, { user: "mk", body: { title: "Other", aiGenerated: false, ctaKind: "google_play" } });
  assert.equal(no.status, 400); assert.equal(no.body.error.code, "cta_link_missing"); assert.equal(row().title, "My game 2", "nothing half saved");
  await w.call("PATCH", `/v1/me/promos/${id}`, { user: "mk", body: { title: "My game 2", aiGenerated: false, ctaKind: null, lang: "xx" } });
  assert.deepEqual(row(), { title: "My game 2", lang: "de", cta_kind: null, cta_url: null, cta_safety_status: "pending" });
});
test("a live promo cannot change its button or language", async () => {
  const w = world(); w.person("mk", "creator"); w.promo("x1", "mk");
  assert.equal((await w.call("PATCH", "/v1/me/promos/x1", { user: "mk", body: { title: "New title", aiGenerated: false, lang: "de" } })).status, 409);
  assert.equal((await w.call("PATCH", "/v1/me/promos/x1", { user: "mk", body: { title: "New title", aiGenerated: false, ctaKind: null } })).status, 409);
  assert.equal(w.rows("select lang from promos where id = 'x1'")[0].lang, "en");
});

// ---- people whose account is not active
test("a creator who is leaving: no gift, no duel pick, no open invite, no flag on the leaderboard", async () => {
  const w = world(); w.person("mk", "creator"); w.person("m2", "creator"); w.person("own"); w.person("new"); w.promo("a1", "mk"); w.promo("b1", "m2");
  w.q(`insert into perks (id, creator_profile_id, kind, title, status, starts_at, ends_at) values ('g1', 'p-mk', 'code', 'Gift', 'active', '${ago(1)}', '${later}');
    insert into chains (id, name, owner_profile_id, flag_profile_id) values ('c1', 'Night', 'p-own', 'p-mk'); insert into chain_members (profile_id, chain_id) values ('p-own', 'c1');
    insert into chain_invites (code, chain_id, inviter_profile_id, expires_at) values ('ABCD2345', 'c1', 'p-own', '${later}');`);
  const duel = (d) => w.call("POST", "/v1/duel", { body: { a: "a1", b: "b1", pick: "a1", deviceId: d } });
  const flag = async () => (await w.call("GET", "/v1/chains/leaderboard")).body.chains[0].flag;
  const D = (n) => `00000000-0000-0000-0000-00000000000${n}`;
  assert.ok((await w.call("GET", "/v1/creators/hhmk/perk")).body.perk); assert.equal(await flag(), "hhmk");
  assert.equal((await duel(D(1))).body.counted, true);
  assert.equal((await w.call("GET", "/v1/invites/ABCD2345")).status, 200);
  w.q("update profiles set status = 'pending_deletion' where id in ('p-mk', 'p-own')");
  assert.equal((await w.call("GET", "/v1/creators/hhmk/perk")).body.perk, null);
  assert.equal((await w.call("POST", "/v1/perks/g1/claim", { user: "new" })).status, 404);
  assert.equal((await duel(D(2))).body.counted, false);
  assert.equal(await flag(), null);
  assert.equal((await w.call("GET", "/v1/invites/ABCD2345")).status, 404);
  assert.equal((await w.call("POST", "/v1/invites/ABCD2345/accept", { user: "new", body: { deviceId: D(3) } })).status, 410);
  w.q("update profiles set status = 'active'");
  assert.equal((await w.call("GET", "/v1/invites/ABCD2345")).status, 200, "back when the person comes back");
});
test("a join request of someone who is leaving is not listed and takes no seat", async () => {
  const w = world(); w.person("own"); w.person("ask");
  w.q("insert into chains (id, name, owner_profile_id) values ('c1', 'Night', 'p-own'); insert into chain_members (profile_id, chain_id) values ('p-own', 'c1'); insert into chain_requests (id, chain_id, profile_id) values ('r1', 'c1', 'p-ask'); update profiles set status = 'pending_deletion' where id = 'p-ask'");
  assert.equal((await w.call("GET", "/v1/me/chain", { user: "own" })).body.requests.length, 0);
  const yes = () => w.call("POST", "/v1/chains/requests/r1/accept", { user: "own" });
  const r = await yes(); assert.equal(r.status, 404); assert.equal(r.body.error?.code, "not_found");
  w.q("update profiles set status = 'active'"); assert.equal((await yes()).status, 200);
});
test("chain numbers are never given twice after someone leaves", async () => {
  const w = world(); for (const p of ["a1", "a2", "a3", "a4", "a5"]) w.person(p);
  w.q(`insert into chains (id, name, owner_profile_id) values ('c1', 'Night', 'p-a2');
    insert into chain_members (profile_id, chain_id, status, counted_at) values ('p-a1', 'c1', 'counted', '${ago(5)}'), ('p-a2', 'c1', 'counted', '${ago(4)}'), ('p-a3', 'c1', 'counted', '${ago(3)}');`);
  await countChains(w.env);
  const nums = () => w.rows("select profile_id, member_no from chain_members order by member_no").map((r) => `${r.profile_id}:${r.member_no}`);
  assert.deepEqual(nums(), ["p-a1:1", "p-a2:2", "p-a3:3"]);
  w.q(`delete from chain_members where profile_id = 'p-a1'; insert into chain_members (profile_id, chain_id, status, counted_at) values ('p-a5', 'c1', 'counted', '${ago(1)}'), ('p-a4', 'c1', 'counted', '${ago(2)}');`);
  await countChains(w.env);
  assert.deepEqual(nums(), ["p-a2:2", "p-a3:3", "p-a4:4", "p-a5:5"]);
});

// ---- jobs and the review queue
test("one old draft that cannot be deleted never stops the account deletions of that day", async () => {
  const w = world(); w.person("mk", "creator"); w.person("bye");
  w.promo("d1", "mk"); w.promo("d2", "mk");
  w.q(`update promos set status = 'draft', submitted_at = null, updated_at = '${ago(20)}' where id in ('d1', 'd2');
    insert into data_requests (id, user_id, kind, status, created_at) values ('r1', 'bye', 'delete_account', 'pending', '${ago(40)}'); update profiles set status = 'pending_deletion' where id = 'p-bye';
    create trigger stuck before delete on promos when old.id = 'd1' begin select raise(abort, 'stuck'); end;`);
  await w.daily();
  assert.deepEqual(w.rows("select id from promos where id in ('d1', 'd2')").map((r) => r.id), ["d1"]);
  assert.equal(w.rows("select * from user where id = 'bye'").length, 0);
});
test("review: a promo its creator deleted in between never goes live", async () => {
  for (const action of ["approve", "reject"]) {
    const w = world(); w.person("mk", "creator"); w.promo("x1", "mk"); w.q("update promos set status = 'in_review'");
    const real = w.DB.prepare;
    w.DB.prepare = (sql) => { if (/^update promos set status = '(live|rejected)'/.test(sql)) w.q("update promos set status = 'removed'"); return real(sql); };
    assert.equal((await w.call("POST", "/v1/admin/review/x1", { admin: TOKEN, body: { action } })).status, 404);
    assert.equal(w.rows("select status from promos where id = 'x1'")[0].status, "removed");
  }
});
test("an empty report file is no rows, not an error", () => {
  assert.deepEqual(parseCsv(new TextEncoder().encode("").buffer), []);
  assert.deepEqual(parseCsv(new TextEncoder().encode("Date,Daily User Installs\n2026-12-01,3\n").buffer), [{ date: "2026-12-01", "daily user installs": "3" }]);
});
