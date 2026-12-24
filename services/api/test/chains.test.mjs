// Run: node --test test/chains.test.mjs
// Zincir Yarışı on an in-memory SQLite copy of the real schema (migrations 0001, 0002, 0007, 0010 and 0040), signed in
// through real Better Auth session cookies. No wrangler, no network, no live data.
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { countChains, tierOf, chainDrawing } from "../src/chains.js";
import { d1 } from "./d1-shim.mjs";

const M = new URL("../migrations/", import.meta.url).pathname;
const SECRET = "k9Q2x7Lp4Zr8Vw1Nc6Ty3Hb5Mj0Gd2Fs";
const later = new Date(Date.now() + 864e5).toISOString();
const old = new Date(Date.now() - 30 * 864e5).toISOString();
const ago = (days) => new Date(Date.now() - days * 864e5).toISOString();

async function cookieFor(token) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(token));
  return `__Secure-better-auth.session_token=${encodeURIComponent(token + "." + btoa(String.fromCharCode(...new Uint8Array(s))))}`;
}

function world(on = true) {
  const DB = d1(["0001_auth.sql", "0002_core.sql", "0007_jobs_and_logs.sql", "0010_app_events.sql", "0040_chains.sql", "0043_real_users.sql"].map((f) => M + f));
  const q = (sql) => DB.sqlite.exec(sql);
  const rows = (sql) => DB.sqlite.prepare(sql).all();
  const person = (id, type = "scout", created = old) => {
    q(`insert into user (id, name, email, emailVerified, createdAt, updatedAt) values ('${id}', '${id}', '${id}@x.test', 1, '${later}', '${later}')`);
    q(`insert into session (id, expiresAt, token, createdAt, updatedAt, userId) values ('s-${id}', '${later}', 'tok-${id}', '${later}', '${later}', '${id}')`);
    q(`insert into profiles (id, owner_user_id, type, handle, display_name, status, created_at) values ('p-${id}', '${id}', '${type}', '${id}', '${id}', 'active', '${created}')`);
  };
  const env = { DB, BETTER_AUTH_SECRET: SECRET, API_URL: "https://api.test", CHAINS_ON: on ? "1" : undefined, ADMIN_API_TOKEN: "admin-token-123" };
  const call = async (who, method, path, body, extra = {}) => {
    const headers = { "content-type": "application/json", ...extra };
    // The app always sends its install id when taking a seat or asking for one; give each test person their own.
    if (who && method === "POST" && /\/(accept|requests)$/.test(path) && !(body && "deviceId" in body)) body = { ...(body || {}), deviceId: Buffer.from(who).toString("hex").padEnd(20, "0") };
    if (who) headers.cookie = await cookieFor("tok-" + who);
    const r = await worker.fetch(new Request("https://api.test" + path, { method, headers, body: body ? JSON.stringify(body) : undefined }), env, { waitUntil() {}, passThroughOnException() {} });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  // Calls straight in the table (the call rules have their own tests).
  q(`insert into user (id, name, email, emailVerified, createdAt, updatedAt) values ('maker', 'maker', 'maker@x.test', 1, '${later}', '${later}')`);
  q(`insert into profiles (id, owner_user_id, type, handle, display_name, status) values ('p-maker', 'maker', 'creator', 'maker', 'Maker', 'active')`);
  for (let i = 0; i < 6; i++) q(`insert into promos (id, creator_profile_id, slug, title, status) values ('pr${i}', 'p-maker', 'pr${i}', 'Promo ${i}', 'live')`);
  const calls = (who, list) => list.forEach(([promo, days], i) =>
    q(`insert into calls (id, scout_profile_id, promo_id, choice, created_at) values ('c-${who}-${i}', 'p-${who}', '${promo}', 'will_blow_up', '${ago(days)}')`));
  return { DB, env, q, rows, person, call, calls };
}

test("switch off: every chain route is 404 and the hourly count does nothing", async () => {
  const w = world(false);
  w.person("ann");
  assert.equal((await w.call("ann", "POST", "/v1/chains", { name: "Ann's chain" })).status, 404);
  assert.equal((await w.call("ann", "GET", "/v1/me/chain")).status, 404);
  assert.equal((await w.call(null, "GET", "/v1/chains/leaderboard")).status, 404);
  assert.equal(await countChains(w.env), 0);
});

test("start a chain, 5 seats, invite, accept, seat taken, no 6th invite", async () => {
  const w = world();
  w.person("ann");
  assert.equal((await w.call(null, "POST", "/v1/chains", { name: "Nope" })).status, 401);
  assert.equal((await w.call("ann", "POST", "/v1/chains", { name: "x" })).status, 400);
  const made = await w.call("ann", "POST", "/v1/chains", { name: "Trucker Gang" });
  assert.equal(made.status, 201);
  assert.equal((await w.call("ann", "POST", "/v1/chains", { name: "Second" })).status, 409, "one chain per person");
  const codes = [];
  for (let i = 0; i < 5; i++) {
    const r = await w.call("ann", "POST", "/v1/chains/invites");
    assert.equal(r.status, 201);
    assert.match(r.body.invite.url, /^https:\/\/promovote\.com\/z\/[A-Z2-9]{10}$/);
    codes.push(r.body.invite.code);
  }
  assert.equal((await w.call("ann", "POST", "/v1/chains/invites")).status, 409, "only 5 seats");
  // Public invite page data.
  // A link with small letters is the same invite (review 2026-12-21).
  assert.equal((await w.call(null, "GET", "/v1/invites/" + codes[0].toLowerCase())).status, 200, "small letters");
  const pub = await w.call(null, "GET", "/v1/invites/" + codes[0]);
  assert.equal(pub.body.invite.chain, "Trucker Gang");
  assert.equal(pub.body.invite.open, true);
  // Bob accepts; the invite closes; the seat stays taken by Bob.
  w.person("bob");
  assert.equal((await w.call("bob", "POST", `/v1/invites/${codes[0]}/accept`)).status, 201);
  assert.equal((await w.call(null, "GET", "/v1/invites/" + codes[0])).body.invite.open, false);
  w.person("cat");
  assert.equal((await w.call("cat", "POST", `/v1/invites/${codes[0]}/accept`)).status, 410, "used invite");
  assert.equal((await w.call("bob", "POST", `/v1/invites/${codes[1]}/accept`)).status, 409, "already in a chain");
  assert.equal((await w.call("ann", "POST", `/v1/invites/${codes[1]}/accept`)).status, 409, "owner is in the chain");
  const me = await w.call("ann", "GET", "/v1/me/chain");
  assert.equal(me.body.seats.free, 0);
  assert.equal(me.body.seats.people.length, 1);
  assert.equal(me.body.seats.open.length, 4);
  // Taking an invite back frees the seat.
  assert.equal((await w.call("ann", "DELETE", "/v1/chains/invites/" + codes[2])).status, 200);
  assert.equal((await w.call("ann", "GET", "/v1/me/chain")).body.seats.free, 1);
  // Bob gets his own 5 seats.
  assert.equal((await w.call("bob", "GET", "/v1/me/chain")).body.seats.free, 5);
});

test("an invite runs out after 48 hours and frees its seat; creators cannot accept", async () => {
  const w = world();
  w.person("ann");
  await w.call("ann", "POST", "/v1/chains", { name: "Clock" });
  const r = await w.call("ann", "POST", "/v1/chains/invites");
  w.q(`update chain_invites set expires_at = '${ago(0.01)}' where code = '${r.body.invite.code}'`);
  assert.equal((await w.call("ann", "GET", "/v1/me/chain")).body.seats.free, 5);
  w.person("bob");
  assert.equal((await w.call("bob", "POST", `/v1/invites/${r.body.invite.code}/accept`)).status, 410);
  const r2 = await w.call("ann", "POST", "/v1/chains/invites");
  w.person("studio", "creator");
  assert.equal((await w.call("studio", "POST", `/v1/invites/${r2.body.invite.code}/accept`)).status, 403);
  // A creator can start a chain (as a flag carrier).
  assert.equal((await w.call("studio", "POST", "/v1/chains", { name: "Studio fans" })).status, 201);
});

test("counting: 3 calls on 2 days and a 3 day old account; live while calling in the last 7 days; creators never count", async () => {
  const w = world();
  w.person("ann");
  await w.call("ann", "POST", "/v1/chains", { name: "Counters" });
  const inv = async () => (await w.call("ann", "POST", "/v1/chains/invites")).body.invite.code;
  for (const p of ["bob", "cat", "dan"]) { w.person(p); await w.call(p, "POST", `/v1/invites/${await inv()}/accept`); }
  w.person("eve", "scout", new Date().toISOString()); // brand new account
  await w.call("eve", "POST", `/v1/invites/${await inv()}/accept`);
  // Joined 20 days ago so older calls count after joining.
  w.q(`update chain_members set joined_at = '${ago(20)}'`);
  w.calls("bob", [["pr0", 2], ["pr1", 2], ["pr2", 1]]);   // 3 calls, 2 days, recent: counted and live
  w.calls("cat", [["pr0", 1], ["pr1", 1], ["pr2", 1]]);   // 3 calls, 1 day: not counted
  w.calls("dan", [["pr0", 12], ["pr1", 11], ["pr2", 10]]); // counted, but no call in 7 days: not live
  w.calls("eve", [["pr0", 2], ["pr1", 1], ["pr2", 1]]);   // account too new
  w.calls("ann", [["pr3", 3], ["pr4", 2], ["pr5", 2]]);   // owner counts too
  assert.equal(await countChains(w.env), 1);
  const st = Object.fromEntries(w.rows("select profile_id, status, live, member_no from chain_members").map((r) => [r.profile_id, r]));
  assert.equal(st["p-bob"].status, "counted"); assert.equal(st["p-bob"].live, 1);
  assert.equal(st["p-cat"].status, "pending");
  assert.equal(st["p-dan"].status, "counted"); assert.equal(st["p-dan"].live, 0);
  assert.equal(st["p-eve"].status, "pending");
  assert.equal(st["p-ann"].status, "counted"); assert.equal(st["p-ann"].live, 1);
  assert.deepEqual(new Set(["p-ann", "p-bob", "p-dan"].map((k) => st[k].member_no)), new Set([1, 2, 3]), "numbered badges 1 to 3");
  const me = await w.call("ann", "GET", "/v1/me/chain");
  assert.equal(me.body.chain.live, 2);
  assert.equal(me.body.chain.counted, 3);
  assert.equal(me.body.branch.members, 4);
  assert.equal(me.body.branch.live, 1);
  const lb = await w.call(null, "GET", "/v1/chains/leaderboard");
  assert.equal(lb.body.chains[0].name, "Counters");
  assert.equal(lb.body.chains[0].live, 2);
  assert.equal(w.rows("select live from chain_daily")[0].live, 2);
  // Running the count again changes nothing (numbers stay).
  await countChains(w.env);
  assert.equal(w.rows("select member_no from chain_members where profile_id = 'p-bob'")[0].member_no, st["p-bob"].member_no);
});

test("join request without an invite: the owner accepts with a free seat", async () => {
  const w = world();
  w.person("ann");
  const id = (await w.call("ann", "POST", "/v1/chains", { name: "Open door" })).body.chain.id;
  w.person("zed");
  assert.equal((await w.call("zed", "POST", `/v1/chains/${id}/requests`)).status, 201);
  const reqs = (await w.call("ann", "GET", "/v1/me/chain")).body.requests;
  assert.equal(reqs.length, 1);
  w.person("bob");
  assert.equal((await w.call("bob", "POST", `/v1/chains/requests/${reqs[0].id}/accept`)).status, 404, "only the owner answers");
  assert.equal((await w.call("ann", "POST", `/v1/chains/requests/${reqs[0].id}/accept`)).status, 200);
  assert.equal((await w.call("zed", "GET", "/v1/me/chain")).body.chain.name, "Open door");
  assert.equal((await w.call("ann", "GET", "/v1/me/chain")).body.seats.free, 4);
});

test("all 5 seats filled within minutes go to review and leave the count; nobody is deleted", async () => {
  const w = world();
  w.person("ann");
  await w.call("ann", "POST", "/v1/chains", { name: "Fast" });
  for (const p of ["bee", "bea", "ben", "bea2x", "bev"]) {
    w.person(p);
    const k = (await w.call("ann", "POST", "/v1/chains/invites")).body.invite.code;
    await w.call(p, "POST", `/v1/invites/${k}/accept`);
  }
  assert.equal(w.rows("select count(*) n from chain_members where status = 'review'")[0].n, 5);
  assert.equal(w.rows("select count(*) n from chain_members")[0].n, 6, "nobody deleted");
  assert.equal(w.rows("select reason from chain_flags")[0].reason, "fast_branch");
});

test("tiers", () => {
  assert.deepEqual(tierOf(0), { reached: 0, next: 100 });
  assert.deepEqual(tierOf(150), { reached: 100, next: 1000 });
  assert.deepEqual(tierOf(1000000), { reached: 1000000, next: null });
});

test("tree: nodes and edges below me, switch guarded", async () => {
  const w = world();
  w.person("ann");
  await w.call("ann", "POST", "/v1/chains", { name: "Tree" });
  w.person("bee"); w.person("cat"); w.person("dan");
  const join = async (inviter, who) => w.call(who, "POST", `/v1/invites/${(await w.call(inviter, "POST", "/v1/chains/invites")).body.invite.code}/accept`);
  await join("ann", "bee"); await join("ann", "cat"); await join("bee", "dan");
  const t = (await w.call("ann", "GET", "/v1/me/chain/tree")).body;
  assert.equal(t.root.id, "ann");
  assert.deepEqual(t.nodes.map((n) => n.id).sort(), ["bee", "cat", "dan"]);
  assert.deepEqual(t.edges.map((e) => `${e.from}>${e.to}`).sort(), ["ann>bee", "ann>cat", "bee>dan"]);
  assert.equal(t.nodes.find((n) => n.id === "dan").depth, 2);
  const sub = (await w.call("bee", "GET", "/v1/me/chain/tree")).body;
  assert.deepEqual(sub.nodes.map((n) => n.id), ["dan"], "only my own branch");
  const off = world(false); off.person("ann");
  assert.equal((await off.call("ann", "GET", "/v1/me/chain/tree")).status, 404);
});

test("same device twice in one chain: newcomer to review, raw id never stored", async () => {
  const w = world();
  const dev = "0123456789abcdef0123";
  w.person("ann");
  await w.call("ann", "POST", "/v1/chains", { name: "Twins", deviceId: dev });
  w.person("bee");
  const k = (await w.call("ann", "POST", "/v1/chains/invites")).body.invite.code;
  assert.equal((await w.call("bee", "POST", `/v1/invites/${k}/accept`, { deviceId: dev })).status, 201);
  assert.equal(w.rows("select status from chain_members where profile_id = 'p-bee'")[0].status, "review");
  assert.equal(w.rows("select reason, profile_id from chain_flags")[0].reason, "same_device");
  assert.equal(w.rows(`select count(*) n from chain_members where device_hash like '%${dev}%'`)[0].n, 0);
  w.person("cat");
  const k2 = (await w.call("ann", "POST", "/v1/chains/invites")).body.invite.code;
  await w.call("cat", "POST", `/v1/invites/${k2}/accept`, { deviceId: "fedcba9876543210fedc" });
  assert.equal(w.rows("select status from chain_members where profile_id = 'p-cat'")[0].status, "pending");
});

test("herd calls (more than 10 of one chain on one promo in one hour) never count and flag the chain once", async () => {
  const w = world();
  w.person("ann");
  await w.call("ann", "POST", "/v1/chains", { name: "Herd" });
  const id = w.rows("select id from chains")[0].id;
  const hour = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 13);
  const people = Array.from({ length: 12 }, (_, i) => `hrd${i}`);
  for (const [i, p] of people.entries()) {
    w.person(p);
    w.q(`insert into chain_members (profile_id, chain_id, inviter_profile_id, depth, joined_at) values ('p-${p}', '${id}', 'p-ann', 1, '${ago(5)}')`);
    // Two herd calls on pr0 and pr1 in the same hour, one own call on another day.
    w.q(`insert into calls (id, scout_profile_id, promo_id, choice, created_at) values ('h0-${p}', 'p-${p}', 'pr0', 'will_blow_up', '${hour}:10:00.000Z'), ('h1-${p}', 'p-${p}', 'pr1', 'will_blow_up', '${hour}:20:00.000Z'), ('o-${p}', 'p-${p}', 'pr2', 'will_blow_up', '${ago(1 + i * 0.05)}')`);
  }
  await countChains(w.env);
  await countChains(w.env);
  assert.equal(w.rows("select count(*) n from chain_members where status = 'counted'")[0].n, 0, "herd calls do not count");
  assert.equal(w.rows("select count(*) n from chain_flags where reason like 'herd_calls:%'")[0].n, 2, "one flag per herd, once");
  // Own calls on two more days make them count.
  for (const [i, p] of people.entries()) w.q(`insert into calls (id, scout_profile_id, promo_id, choice, created_at) values ('o2-${p}', 'p-${p}', 'pr3', 'not_for_me', '${ago(3 + i * 0.05)}'), ('o3-${p}', 'p-${p}', 'pr4', 'not_for_me', '${ago(4 + i * 0.05)}')`);
  await countChains(w.env);
  assert.equal(w.rows("select count(*) n from chain_members where status = 'counted'")[0].n, 12);
});

test("admin view needs the token, shows totals, flags and the funnel", async () => {
  const w = world();
  w.person("ann");
  await w.call("ann", "POST", "/v1/chains", { name: "Seen" });
  await w.call("ann", "POST", "/v1/chains/invites");
  assert.equal((await w.call(null, "GET", "/v1/admin/chains")).status, 403);
  const r = (await w.call(null, "GET", "/v1/admin/chains", null, { "X-Admin-Token": "admin-token-123" })).body;
  assert.equal(r.ready, true);
  assert.equal(r.totals.chains, 1);
  assert.deepEqual(r.funnel.map((f) => f.name).sort(), ["chain_invite", "chain_start"]);
});

test("drawing data: links in order with my link, lately in my branch, race neighbours and lanes", async () => {
  const w = world();
  w.person("ann");
  await w.call("ann", "POST", "/v1/chains", { name: "Links" });
  w.person("bee"); w.person("cat");
  for (const p of ["bee", "cat"]) await w.call(p, "POST", `/v1/invites/${(await w.call("ann", "POST", "/v1/chains/invites")).body.invite.code}/accept`);
  w.person("zed"); await w.call("zed", "POST", "/v1/chains", { name: "Other" });
  w.q("update chain_members set status = 'counted', live = 1, counted_at = '2026-12-01T00:00:00.000Z', member_no = 1 where profile_id = 'p-cat'");
  const me = (await w.call("bee", "GET", "/v1/me/chain")).body;
  assert.deepEqual(me.drawing.near.map((l) => l.state), ["live", "wait", "wait"]);
  assert.equal(me.drawing.near[me.drawing.you.index].me, true);
  assert.equal(me.drawing.body.count, 0);
  assert.equal(me.season.target, 1000);
  const ann = (await w.call("ann", "GET", "/v1/me/chain")).body;
  assert.deepEqual(ann.lately.map((l) => l.kind).sort(), ["counted", "joined", "joined"]);
  assert.equal(ann.lately[0].via, "you");
  assert.equal(ann.race.ahead, null);
  assert.deepEqual(ann.race.behind, { name: "Other", gap: 1 });
  const lb = (await w.call(null, "GET", "/v1/chains/leaderboard")).body;
  assert.equal(lb.finish, 1000);
  assert.equal(lb.chains[0].lane, 0.001);
  assert.equal(lb.chains[1].gapAhead, 1);
});

test("big chains: me and my branch one to one, the rest summed up as the body", () => {
  const rows = Array.from({ length: 1000 }, (_, i) => ({ profile_id: "p" + i, status: i < 700 ? "counted" : i < 990 ? "pending" : "review", live: i < 600 ? 1 : 0 }));
  const d = chainDrawing(rows, "p650", ["p651", "p995", "p999", "nope"]);
  assert.equal(d.members, 1000);
  assert.deepEqual(d.near, [{ state: "fade", me: true }, { state: "fade" }, { state: "wait" }, { state: "wait" }], "review looks like waiting");
  assert.equal(d.you.index, 0);
  assert.equal(d.body.count, 996);
  assert.equal(d.body.live + d.body.wait + d.body.fade, 996);
  assert.equal(d.body.live, 600);
  const small = chainDrawing(rows.slice(0, 3), "p1");
  assert.equal(small.near.length, 3);
  assert.equal(small.you.index, 1);
});

test("chain names: no staff words or links; reports and the moderator rename", async () => {
  const w = world();
  w.person("ann");
  assert.equal((await w.call("ann", "POST", "/v1/chains", { name: "PromoVote Official" })).status, 400);
  assert.equal((await w.call("ann", "POST", "/v1/chains", { name: "go to win.com" })).status, 400);
  assert.equal((await w.call("ann", "POST", "/v1/chains", { name: "F u c k ers" })).status, 400);
  assert.equal((await w.call("ann", "POST", "/v1/chains", { name: "Rude Name" })).status, 201);
  const id = w.rows("select id from chains")[0].id;
  w.person("bob");
  assert.equal((await w.call("bob", "POST", "/v1/reports", { targetType: "chain", targetId: id, reason: "hate_or_harassment" })).status, 201);
  const rep = w.rows("select target_type, target_profile_id, details from reports")[0];
  assert.equal(rep.target_type, "display_name");
  assert.equal(rep.target_profile_id, "p-ann");
  assert.match(rep.details, /^\[chain\]/);
  assert.equal((await w.call("bob", "POST", `/v1/admin/chains/${id}/rename`)).status, 403);
  assert.equal((await w.call(null, "POST", `/v1/admin/chains/${id}/rename`, null, { "X-Admin-Token": "admin-token-123" })).status, 200);
  assert.match(w.rows("select name from chains")[0].name, /^Chain [0-9A-F-]{6}$/);
});

test("switch off: the review account still sees the race, nobody else does", async () => {
  const w = world(false);
  w.env.REVIEW_EMAIL = "rev@x.test";
  w.person("rev"); w.person("ann");
  assert.equal((await w.call("ann", "GET", "/v1/me/chain")).status, 404);
  assert.equal((await w.call(null, "GET", "/v1/chains/leaderboard")).status, 404);
  assert.equal((await w.call("rev", "POST", "/v1/chains", { name: "Review chain" })).status, 201);
  assert.equal((await w.call("rev", "GET", "/v1/me/chain")).body.chain.name, "Review chain");
  assert.equal((await w.call("rev", "GET", "/v1/chains/leaderboard")).status, 200);
});

test("switch off: owner preview by user id opens the race for that account only, chain kept out of public lists", async () => {
  const w = world(false);
  w.env.CHAINS_PREVIEW_USER_IDS = " owner , other-id ";
  w.person("owner"); w.person("ann");
  const flags = async (who) => (await w.call(who, "GET", "/v1/app/flags")).body;
  assert.equal((await flags("owner")).chainRace, true);
  assert.equal((await flags("ann")).chainRace, false);
  assert.equal((await flags(null)).chainRace, false);
  assert.equal((await w.call("ann", "GET", "/v1/me/chain")).status, 404);
  assert.equal((await w.call("owner", "POST", "/v1/chains", { name: "Owner chain" })).status, 201);
  assert.equal(w.rows("select is_test from chains")[0].is_test, 1);
  // An email in the list does nothing: the secret holds ids only.
  w.env.CHAINS_PREVIEW_USER_IDS = "ann@x.test";
  assert.equal((await flags("ann")).chainRace, false);
});

test("switch on: preview users start normal chains (not marked test)", async () => {
  const w = world(true);
  w.env.CHAINS_PREVIEW_USER_IDS = "owner";
  w.person("owner");
  assert.equal((await w.call("owner", "POST", "/v1/chains", { name: "Owner chain" })).status, 201);
  assert.equal(w.rows("select is_test from chains")[0].is_test, 0);
});

test("join request: the requester's device hash is kept and checked when the owner accepts", async () => {
  const w = world();
  const dev = "abcdefabcdef0123456789";
  w.person("ann");
  await w.call("ann", "POST", "/v1/chains", { name: "Door", deviceId: dev });
  const id = w.rows("select id from chains")[0].id;
  w.person("zed");
  await w.call("zed", "POST", `/v1/chains/${id}/requests`, { deviceId: dev });
  const reqId = w.rows("select id from chain_requests")[0].id;
  assert.equal((await w.call("ann", "POST", `/v1/chains/requests/${reqId}/accept`)).status, 200);
  assert.equal(w.rows("select status from chain_members where profile_id = 'p-zed'")[0].status, "review");
});

test("seat guards: no device id, no seat; parallel accepts never add a 6th person; owner leaving hands the chain on", async () => {
  const w = world();
  w.person("ann");
  await w.call("ann", "POST", "/v1/chains", { name: "Guard" });
  w.person("bee"); w.person("cat");
  const k = (await w.call("ann", "POST", "/v1/chains/invites")).body.invite.code;
  assert.equal((await w.call("bee", "POST", `/v1/invites/${k}/accept`, { deviceId: "x" })).status, 400, "device id required");
  const [a, b] = await Promise.all([w.call("bee", "POST", `/v1/invites/${k}/accept`), w.call("cat", "POST", `/v1/invites/${k}/accept`)]);
  assert.equal([a.status, b.status].filter((x) => x === 201).length, 1, "exactly one wins");
  assert.equal(w.rows("select count(*) n from chain_members")[0].n, 2, "one invite, one new member");
  // owner deletes the account: chain stays, first counted member becomes the owner
  w.q("update chain_members set status = 'counted', counted_at = '2026-12-01T00:00:00.000Z', member_no = 1 where profile_id in ('p-bee', 'p-cat')");
  w.q("pragma foreign_keys = on");
  w.q("delete from profiles where id = 'p-ann'");
  assert.equal(w.rows("select count(*) n from chains")[0].n, 1, "chain not deleted");
  await countChains(w.env);
  assert.ok(["p-bee", "p-cat"].includes(w.rows("select owner_profile_id o from chains")[0].o));
});

test("the review account's chain never shows on the leaderboard", async () => {
  const w = world();
  w.env.REVIEW_EMAIL = "rev@x.test";
  w.person("rev"); w.person("ann");
  await w.call("rev", "POST", "/v1/chains", { name: "Review chain" });
  await w.call("ann", "POST", "/v1/chains", { name: "Real chain" });
  const lb = (await w.call(null, "GET", "/v1/chains/leaderboard")).body;
  assert.deepEqual(lb.chains.map((c) => c.name), ["Real chain"]);
});

test("expert review fixes: creator chain flag, review status hidden from others, invite open counted", async () => {
  const w = world();
  w.person("maker2", "creator");
  assert.equal((await w.call("maker2", "POST", "/v1/chains", { name: "Studio chain" })).status, 201);
  assert.equal((await w.call(null, "GET", "/v1/chains/leaderboard")).body.chains[0].flag, "maker2");
  w.person("ann");
  await w.call("ann", "POST", "/v1/chains", { name: "Ann chain" });
  w.person("bee");
  const k = (await w.call("ann", "POST", "/v1/chains/invites")).body.invite.code;
  await w.call(null, "GET", `/v1/invites/${k}`);
  assert.equal(w.rows("select count(*) n from app_events where name = 'chain_invite_open'")[0].n, 1);
  await w.call("bee", "POST", `/v1/invites/${k}/accept`);
  w.q("update chain_members set status = 'review' where profile_id = 'p-bee'");
  const me = (await w.call("ann", "GET", "/v1/me/chain")).body;
  assert.equal(me.seats.people[0].status, "pending");
  assert.equal((await w.call("ann", "GET", "/v1/me/chain/tree")).body.nodes[0].status, "pending");
});

test("app flags: the intro popup needs CHAIN_INTRO_ON and the race; the review account follows the race rule", async () => {
  const flags = async (w, who) => (await w.call(who, "GET", "/v1/app/flags")).body;
  const off = world(false);
  off.person("ann");
  assert.deepEqual(await flags(off, null), { chainRace: false, chainIntro: false, seasonEndsAt: null }, "default: everything off");
  off.env.CHAIN_INTRO_ON = "1";
  assert.equal((await flags(off, "ann")).chainIntro, false, "never while the race is off");
  off.env.REVIEW_EMAIL = "rev@x.test";
  off.person("rev");
  off.q("update user set email = 'rev@x.test' where id = 'rev'");
  assert.deepEqual(await flags(off, "rev"), { chainRace: true, chainIntro: true, seasonEndsAt: null }, "review account sees what the race shows");
  assert.equal((await flags(off, "ann")).chainRace, false);
  off.env.CHAIN_INTRO_ON = undefined;
  assert.equal((await flags(off, "rev")).chainIntro, false, "intro switch off for review too");

  const on = world(true);
  on.person("bob");
  assert.deepEqual(await flags(on, null), { chainRace: true, chainIntro: false, seasonEndsAt: null }, "race on, intro off: app review safe");
  on.env.CHAIN_INTRO_ON = "1";
  assert.equal((await flags(on, null)).chainIntro, true, "guests too");
  assert.equal((await flags(on, "bob")).chainIntro, true);
  on.env.CHAIN_INTRO_ON = "true";
  assert.equal((await flags(on, "bob")).chainIntro, false, "only \"1\" turns it on");
  const r = await on.call(null, "GET", "/v1/app/flags");
  assert.equal(r.status, 200);
});

test("season dates come from CHAIN_SEASON_START (90 days) and reach the app", async () => {
  const w = world(true);
  w.person("ann");
  await w.call("ann", "POST", "/v1/chains", { name: "Season Test" });
  assert.equal((await w.call("ann", "GET", "/v1/me/chain")).body.season.endsAt, null, "no date before release day");
  w.env.CHAIN_SEASON_START = "2026-12-14";
  const me = (await w.call("ann", "GET", "/v1/me/chain")).body.season;
  assert.deepEqual(me, { id: "s1", days: 90, target: 1000, startsAt: "2026-12-14T00:00:00.000Z", endsAt: "2027-03-14T00:00:00.000Z" });
  assert.equal((await w.call(null, "GET", "/v1/app/flags")).body.seasonEndsAt, "2027-03-14T00:00:00.000Z");
  assert.equal((await w.call(null, "GET", "/v1/chains/leaderboard")).body.season.endsAt, "2027-03-14T00:00:00.000Z");
  w.env.CHAIN_SEASON_START = "14.12.2026";
  assert.equal((await w.call(null, "GET", "/v1/app/flags")).body.seasonEndsAt, null, "a bad value means no date");
});

test("race neighbours: a chain not on the board gets no neighbours (never the leader as behind)", async () => {
  const w = world();
  w.person("ann"); await w.call("ann", "POST", "/v1/chains", { name: "Lead" });
  w.person("zed"); await w.call("zed", "POST", "/v1/chains", { name: "Off" });
  // Stand-in for a chain beyond the 500 row board: its row is left out of the board query.
  w.q("update chains set status = 'closed' where name = 'Off'");
  const r = await w.call("zed", "GET", "/v1/me/chain");
  assert.equal(r.status, 200);
  assert.equal(r.body.race.ahead, null);
  assert.equal(r.body.race.behind, null, "the leader is not my neighbour");
  assert.equal(r.body.chain.rank, null, "a closed chain has no rank (Mac retest R8e)");
  const lead = (await w.call("ann", "GET", "/v1/me/chain")).body;
  assert.equal(lead.chain.rank, 1);
  assert.equal(lead.race.total, 1, "only chains in the race count");
});

test("admin view: chains, members, flags and events of test accounts are left out and counted", async () => {
  const w = world();
  for (const p of ["ann", "robot", "bee"]) w.person(p);
  await w.call("ann", "POST", "/v1/chains", { name: "People" }); await w.call("robot", "POST", "/v1/chains", { name: "Machines" });
  await w.call("bee", "POST", `/v1/invites/${(await w.call("ann", "POST", "/v1/chains/invites")).body.invite.code}/accept`);
  const read = async () => (await w.call(null, "GET", "/v1/admin/chains", null, { "X-Admin-Token": "admin-token-123" })).body;
  assert.equal((await read()).totals.chains, 2);
  w.q("update user set is_test = 1 where id in (select owner_user_id from profiles where id in ('p-robot', 'p-bee'))");
  w.q("insert into chain_flags (chain_id, profile_id, reason) select id, owner_profile_id, 'same_device' from chains");
  const r = await read();
  assert.deepEqual([r.totals.chains, r.totals.members, r.top.map((c) => c.name), r.flags.map((f) => f.chain), r.hiddenTest], [1, 1, ["People"], ["People"], 1]);
  assert.equal(r.funnel.filter((f) => f.name === "chain_start").reduce((a, f) => a + f.n, 0), 1);
});
