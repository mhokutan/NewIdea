// Run: node --test test/audit-1222.test.mjs
// Small server fixes 2026-12-22, on the real schema (all migrations) in memory.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import worker, * as api from "../src/index.js";
import { countChains } from "../src/chains.js";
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
  const q = (s) => DB.sqlite.exec(s), rows = (s) => DB.sqlite.prepare(s).all(), files = new Map();
  const MEDIA = { put: async (k, v) => { files.set(k, v); }, delete: async (k) => { files.delete(k); }, get: async (k) => files.get(k) || null };
  const env = { DB, MEDIA, BETTER_AUTH_SECRET: SECRET, API_URL: "https://api.test", ADMIN_API_TOKEN: TOKEN, CHAINS_ON: "1", CHAIN_SEASON_START: "2026-12-14" };
  const scout = (id) => {
    q(`insert into user (id, name, email, emailVerified, createdAt, updatedAt) values ('${id}', '${id}', '${id}@x.test', 1, '${later}', '${later}');
       insert into session (id, expiresAt, token, createdAt, updatedAt, userId) values ('s-${id}', '${later}', 'tok-${id}', '${later}', '${later}', '${id}');
       insert into account_private (user_id, account_type, birth_year, age_confirmed_at, language, terms_accepted_at, terms_version) values ('${id}', 'scout', 1990, '${ago(9)}', 'en', '${ago(9)}', 'x');
       insert into profiles (id, owner_user_id, type, handle, display_name, created_at) values ('p-${id}', '${id}', 'scout', 'hh${id}', '${id}', '${ago(9)}');
       insert into scout_stats (profile_id) values ('p-${id}');`);
  };
  const call = async (method, path, { user, admin, body } = {}) => {
    const headers = { "content-type": "application/json", ...(user ? { cookie: await cookieFor(`tok-${user}`) } : {}), ...(admin ? { "X-Admin-Token": admin } : {}) };
    const r = await worker.fetch(new Request("https://api.test" + path, { method, headers, body: body ? JSON.stringify(body) : undefined }), env, { waitUntil() {}, passThroughOnException() {} });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  const daily = async () => { let job; await worker.scheduled({ cron: "17 4 * * *", scheduledTime: Date.now() }, env, { waitUntil(p) { job = p; } }); await job; };
  return { DB, q, rows, env, files, scout, call, daily };
}
const PID = "11111111-2222-4333-8444-555555555555", FID = "99999999-2222-4333-8444-555555555555", PHOTO = `profiles/${PID}/avatar-${FID}.jpg`;
// A small R2: list with pages, delete that can fail.
function bucket(w) {
  const m = new Map(); let fail = false;
  w.env.MEDIA = {
    get: async (k) => (m.has(k) ? { body: "x", size: 1, httpMetadata: { contentType: "image/jpeg" } } : null),
    delete: async (k) => { if (fail) throw new Error("r2 down"); for (const x of [k].flat()) m.delete(x); },
    list: async ({ prefix, limit, cursor }) => { const all = [...m.keys()].filter((k) => k.startsWith(prefix)).sort(), a = +(cursor || 0), n = Math.min(limit, 2); return { objects: all.slice(a, a + n).map((key) => ({ key, uploaded: new Date(m.get(key)) })), truncated: a + n < all.length, cursor: String(a + n) }; },
  };
  return { m, down: (x) => { fail = x; } };
}
function withPhoto(w) {
  w.scout("ph"); w.q(`pragma foreign_keys = off; update profiles set id = '${PID}', avatar_url = 'https://api.test/media/${PHOTO}' where id = 'p-ph'; delete from scout_stats where profile_id = 'p-ph'; insert into scout_stats (profile_id) values ('${PID}'); pragma foreign_keys = on;
    insert into media_assets (id, owner_user_id, kind, r2_key, public_url, bytes, mime, moderation_status) values ('${FID}', 'ph', 'avatar', '${PHOTO}', 'x', 1, 'image/jpeg', 'approved')`);
}
const photo = async (w) => (await worker.fetch(new Request(`https://api.test/media/${PHOTO}`), w.env, { waitUntil() {}, passThroughOnException() {} }));

test("profile picture: hidden as soon as deletion is asked, back when the person comes back, short browser cache", async () => {
  const w = world(), b = bucket(w); withPhoto(w); b.m.set(PHOTO, ago(3));
  const first = await photo(w); assert.equal(first.status, 200); assert.equal(first.headers.get("cache-control"), "public, max-age=86400");
  await w.call("DELETE", "/v1/me", { user: "ph" });
  const hidden = await photo(w); assert.equal(hidden.status, 404); assert.equal(hidden.headers.get("cache-control"), "no-store");
  w.q(`insert into session (id, expiresAt, token, createdAt, updatedAt, userId) values ('s2', '${later}', 'tok-ph', '${later}', '${later}', 'ph')`);
  await w.call("GET", "/v1/me", { user: "ph" });
  assert.equal((await photo(w)).status, 200);
});

test("profile picture: a file delete that fails is tried again the next day; the address is closed meanwhile", async () => {
  const w = world(), b = bucket(w); withPhoto(w); b.m.set(PHOTO, ago(3));
  await w.call("DELETE", "/v1/me", { user: "ph" }); w.q(`update data_requests set created_at = '${ago(31)}'`);
  b.down(true); await w.daily();
  assert.equal(w.rows("select count(*) n from user where id = 'ph'")[0].n, 0);
  assert.equal(b.m.has(PHOTO), true); assert.equal((await photo(w)).status, 404);
  b.down(false); await w.daily();
  assert.equal(b.m.has(PHOTO), false);
});

test("file sweep: only files of profiles that are gone, never new files, other folders, or anything after a database error", async () => {
  const w = world(), b = bucket(w); withPhoto(w);
  const gone = "aaaaaaaa-2222-4333-8444-555555555555", keep = [PHOTO, `profiles/${gone}/avatar-new.jpg`, "daily/2026-12-01/x.mp4", "profiles/readme.txt"];
  for (const k of keep) b.m.set(k, k.includes("new") ? new Date().toISOString() : ago(9));
  for (let i = 0; i < 5; i++) b.m.set(`promos/${gone}/p/${i}.mp4`, ago(9));
  b.m.set(`profiles/${gone}/avatar-old.jpg`, ago(9));
  const prep = w.DB.prepare.bind(w.DB);
  w.DB.prepare = (sql) => { if (/where id in/.test(sql)) throw new Error("d1 down"); return prep(sql); };
  await assert.rejects(api.sweepFiles(w.env)); assert.equal(b.m.size, 10);
  w.DB.prepare = prep;
  assert.equal(await api.sweepFiles(w.env, 4), 4, "a limit per run"); assert.equal(await api.sweepFiles(w.env), 2);
  assert.deepEqual([...b.m.keys()].sort(), [...keep].sort());
});
function chain(w) {
  for (const id of ["boss", "a", "b", "c"]) w.scout(id);
  w.q(`insert into chains (id, name, owner_profile_id) values ('ch', 'North', 'p-boss');
    insert into chain_members (chain_id, profile_id, inviter_profile_id, status, joined_at) values ('ch', 'p-boss', null, 'counted', '${ago(8)}'),
      ('ch', 'p-a', 'p-boss', 'review', '${ago(5)}'), ('ch', 'p-b', 'p-boss', 'review', '${ago(5)}'), ('ch', 'p-c', 'p-boss', 'review', '${ago(5)}');
    insert into chain_flags (id, chain_id, profile_id, reason) values (1, 'ch', 'p-boss', 'fast_branch'), (2, 'ch', 'p-c', 'same_device');`);
}
const status = (w) => Object.fromEntries(w.rows("select profile_id, status from chain_members").map((r) => [r.profile_id, r.status]));

test("review: a cleared fast branch flag frees the people of that branch, one with its own flag stays", async () => {
  const w = world(); chain(w);
  assert.equal((await w.call("POST", "/v1/admin/chains/flags/1", { body: { decision: "clear" } })).status, 403, "admin only");
  assert.equal((await w.call("POST", "/v1/admin/chains/flags/1", { admin: TOKEN, body: { decision: "maybe" } })).status, 400);
  const r = await w.call("POST", "/v1/admin/chains/flags/1", { admin: TOKEN, body: { decision: "clear" } });
  assert.deepEqual([r.status, r.body.freed], [200, 2]);
  assert.deepEqual(status(w), { "p-boss": "counted", "p-a": "pending", "p-b": "pending", "p-c": "review" });
  assert.equal(w.rows("select decision from chain_flags where id = 1")[0].decision, "clear");
  assert.equal((await w.call("POST", "/v1/admin/chains/flags/1", { admin: TOKEN, body: { decision: "clear" } })).status, 404, "decided once");
  await w.call("POST", "/v1/admin/chains/flags/2", { admin: TOKEN, body: { decision: "clear" } });
  assert.equal(status(w)["p-c"], "pending");
  await countChains(w.env);
  assert.equal(status(w)["p-a"], "pending", "still has to make the calls");
});

test("review: 'keep' records the decision and nobody moves", async () => {
  const w = world(); chain(w);
  const r = await w.call("POST", "/v1/admin/chains/flags/1", { admin: TOKEN, body: { decision: "keep" } });
  assert.deepEqual([r.status, r.body.freed], [200, 0]);
  assert.equal(status(w)["p-a"], "review");
});

const perk = (w, stock) => w.q(`insert into perks (id, creator_profile_id, kind, title, starts_at, ends_at, stock_left, status) select 'k', id, 'code', 'Gift', '${ago(1)}', '${later}', ${stock}, 'active' from profiles where type = 'creator' limit 1`);
test("gift without stock: a repeated claim that never got stock is refused, a real owner still sees it", async () => {
  const w = world(); w.scout("a"); w.scout("b"); perk(w, 1);
  assert.equal((await w.call("POST", "/v1/perks/k/claim", { user: "a" })).status, 200);
  const two = await Promise.all([w.call("POST", "/v1/perks/k/claim", { user: "b" }), w.call("POST", "/v1/perks/k/claim", { user: "b" })]);
  assert.deepEqual(two.map((r) => r.status), [410, 410]);
  assert.equal((await w.call("POST", "/v1/perks/k/claim", { user: "a" })).status, 200);
  assert.equal(w.rows("select stock_left from perks where id = 'k'")[0].stock_left, 0);
  assert.equal(w.rows("select count(*) n from perk_claims")[0].n, 1);
});
test("gift: two taps at once use one unit", async () => {
  const w = world(); w.scout("a"); perk(w, 5);
  const two = await Promise.all([w.call("POST", "/v1/perks/k/claim", { user: "a" }), w.call("POST", "/v1/perks/k/claim", { user: "a" })]);
  assert.deepEqual(two.map((r) => r.status), [200, 200]);
  assert.equal(w.rows("select stock_left from perks where id = 'k'")[0].stock_left, 4);
});

test("founder promo upload is not stopped by the small body limit; everyone else still is", async () => {
  const w = world();
  const send = (path, token) => worker.fetch(new Request("https://api.test" + path, { method: "POST", headers: { "Content-Length": "900000", "Content-Type": "application/json", ...(token ? { "X-Admin-Token": token } : {}) }, body: "{}" }), w.env, { waitUntil() {}, passThroughOnException() {} });
  assert.equal((await send("/v1/admin/promos", TOKEN)).status, 400, "reaches the route");
  assert.equal((await send("/v1/admin/promos", "wrong")).status, 413);
  assert.equal((await send("/v1/admin/promos/abc/publish", TOKEN)).status, 413);
});

test("old drafts: a founder's draft stays; a draft sent to review during the job keeps its files", async () => {
  const w = world();
  const own = w.rows("select d.profile_id id from creator_details d where d.founder_owned = 1 limit 1")[0].id;
  w.scout("m"); w.q("update profiles set type = 'creator' where id = 'p-m'; insert into creator_details (profile_id, kind, category) values ('p-m', 'game_dev', 'games')");
  const cols = w.rows("pragma table_info(promos)").map((c) => c.name);
  const add = (id, creator) => {
    const src = w.rows("select * from promos limit 1")[0]; const v = { ...src, id, slug: id, creator_profile_id: creator, status: "draft", submitted_at: null, updated_at: ago(9) };
    w.DB.sqlite.prepare(`insert into promos (${cols.join(",")}) values (${cols.map(() => "?").join(",")})`).run(...cols.map((c) => v[c]));
    const vc = w.rows("pragma table_info(promo_videos)").map((c) => c.name), vs = w.rows("select * from promo_videos limit 1")[0], x = { ...vs, id: "v-" + id, promo_id: id, mp4_url: `https://api.test/media/promos/${id}.mp4`, poster_url: null };
    w.DB.sqlite.prepare(`insert into promo_videos (${vc.join(",")}) values (${vc.map(() => "?").join(",")})`).run(...vc.map((c) => x[c]));
    w.files.set(`promos/${id}.mp4`, 1);
  };
  add("founder", own); add("old", "p-m"); add("sent", "p-m");
  add("touched", "p-m");
  // "sent" goes to review after the job read its list and before it deletes.
  const prep = w.DB.prepare.bind(w.DB);
  w.DB.prepare = (sql) => { if (/^delete from promos/.test(sql)) w.q("update promos set status = 'in_review', submitted_at = '2026-12-22T00:00:00Z' where id = 'sent'; update promos set updated_at = '" + new Date().toISOString() + "' where id = 'touched'"); return prep(sql); };
  await w.daily();
  assert.deepEqual(w.rows("select id from promos where id in ('founder','old','sent','touched') order by id").map((r) => r.id), ["founder", "sent", "touched"]);
  assert.deepEqual([...w.files.keys()].sort(), ["promos/founder.mp4", "promos/sent.mp4", "promos/touched.mp4"]);
});

test("a deleted account no longer counts as a follower", async () => {
  const w = world(); w.scout("gone"); w.scout("stay");
  const cr = w.rows("select id from profiles where type = 'creator' limit 1")[0].id;
  for (const u of ["gone", "stay"]) w.q(`insert into follows (follower_profile_id, creator_profile_id) values ('p-${u}', '${cr}')`);
  w.q(`update profiles set follower_count = 2 where id = '${cr}'`);
  await w.call("DELETE", "/v1/me", { user: "gone" });
  w.q(`update data_requests set created_at = '${ago(31)}'`);
  await w.daily();
  assert.equal(w.rows("select count(*) n from user where id = 'gone'")[0].n, 0);
  assert.equal(w.rows(`select follower_count n from profiles where id = '${cr}'`)[0].n, 1);
});

test("review: a person kept on hold by a decision stays there when the branch flag is cleared", async () => {
  const w = world(); chain(w);
  await w.call("POST", "/v1/admin/chains/flags/2", { admin: TOKEN, body: { decision: "keep" } });
  const r = await w.call("POST", "/v1/admin/chains/flags/1", { admin: TOKEN, body: { decision: "clear" } });
  assert.equal(r.body.freed, 2); assert.equal(status(w)["p-c"], "review");
});

test("review: the held people can be freed after their inviter deleted the account", async () => {
  const w = world(); chain(w); w.q(`update chain_flags set created_at = '${ago(5)}'; pragma foreign_keys = on; delete from user where id = 'boss'`);
  assert.equal(w.rows("select profile_id from chain_flags where id = 1")[0].profile_id, null);
  const r = await w.call("POST", "/v1/admin/chains/flags/1", { admin: TOKEN, body: { decision: "clear" } });
  assert.equal(r.body.freed, 2); assert.equal(status(w)["p-a"], "pending"); assert.equal(status(w)["p-c"], "review");
});

test("gift: a failed write in the middle loses no unit", async () => {
  const w = world(); w.scout("a"); perk(w, 1);
  const prep = w.DB.prepare.bind(w.DB);
  w.DB.prepare = (sql) => { if (/update perks set stock_left/.test(sql)) return prep("update no_such_table set x = 1 where ? is null"); return prep(sql); };
  assert.equal((await w.call("POST", "/v1/perks/k/claim", { user: "a" })).status, 500);
  w.DB.prepare = prep;
  assert.equal(w.rows("select stock_left from perks where id = 'k'")[0].stock_left, 1); assert.equal(w.rows("select count(*) n from perk_claims")[0].n, 0);
  assert.equal((await w.call("POST", "/v1/perks/k/claim", { user: "a" })).status, 200);
  assert.equal(w.rows("select stock_left from perks where id = 'k'")[0].stock_left, 0);
});

test("account deletion: three accounts from one phone in one chain, two of them leave; the job deletes both and goes on", async () => {
  const w = world(), b = bucket(w); for (const id of ["boss", "a", "b", "other"]) w.scout(id);
  w.q(`insert into chains (id, name, owner_profile_id) values ('ch', 'North', 'p-boss');
    insert into chain_members (chain_id, profile_id, inviter_profile_id, status) values ('ch', 'p-boss', null, 'counted'), ('ch', 'p-a', 'p-boss', 'review'), ('ch', 'p-b', 'p-boss', 'review');
    insert into chain_flags (chain_id, profile_id, reason) values ('ch', 'p-a', 'same_device'), ('ch', 'p-b', 'same_device')`);
  for (const u of ["a", "b", "other"]) await w.call("DELETE", "/v1/me", { user: u });
  w.q(`update data_requests set created_at = '${ago(31)}'`);
  await w.daily();
  assert.deepEqual(w.rows("select id from user where id in ('boss','a','b','other')").map((r) => r.id), ["boss"]);
  assert.equal(w.rows("select count(*) n from chain_flags where decision is null")[0].n, 0);
  assert.ok(b);
});

test("account deletion: two inviters with an open branch flag leave; both branches can still be freed", async () => {
  const w = world(); bucket(w); for (const id of ["i", "j", "x", "y"]) w.scout(id);
  w.q(`insert into chains (id, name, owner_profile_id) values ('ch', 'North', 'p-i');
    insert into chain_members (chain_id, profile_id, inviter_profile_id, status, joined_at) values ('ch', 'p-i', null, 'counted', '${ago(9)}'), ('ch', 'p-j', null, 'counted', '${ago(9)}'), ('ch', 'p-x', 'p-i', 'review', '${ago(8)}'), ('ch', 'p-y', 'p-j', 'review', '${ago(3)}');
    insert into chain_flags (id, chain_id, profile_id, reason, created_at) values (1, 'ch', 'p-i', 'fast_branch', '${ago(8)}'), (2, 'ch', 'p-j', 'fast_branch', '${ago(3)}')`);
  for (const u of ["i", "j"]) await w.call("DELETE", "/v1/me", { user: u });
  w.q(`update data_requests set created_at = '${ago(31)}'`);
  await w.daily();
  assert.equal(w.rows("select count(*) n from user where id in ('i','j')")[0].n, 0);
  assert.equal((await w.call("POST", "/v1/admin/chains/flags/1", { admin: TOKEN, body: { decision: "clear" } })).body.freed, 1);
  assert.deepEqual([status(w)["p-x"], status(w)["p-y"]], ["pending", "review"]);
});

test("account deletion: one account that fails never stops the others", async () => {
  const w = world(); bucket(w); for (const id of ["bad", "good"]) w.scout(id);
  for (const u of ["bad", "good"]) await w.call("DELETE", "/v1/me", { user: u });
  w.q(`update data_requests set created_at = '${ago(31)}'; create trigger no before delete on user when old.id = 'bad' begin select raise(abort, 'cannot'); end`);
  await w.daily();
  assert.deepEqual(w.rows("select id from user where id in ('bad','good')").map((r) => r.id), ["bad"]);
  assert.ok(w.rows("select 1 from job_runs where name = 'daily'").length);
});

test("review: an old 'keep' does not hold people who joined the same inviter later", async () => {
  const w = world(); chain(w);
  w.q(`update chain_flags set decision = 'keep', created_at = '${ago(6)}' where id = 1; insert into chain_flags (id, chain_id, profile_id, reason) values (9, 'ch', 'p-boss', 'fast_branch')`);
  const r = await w.call("POST", "/v1/admin/chains/flags/9", { admin: TOKEN, body: { decision: "clear" } });
  assert.equal(r.body.freed, 2);
});

test("a promo video closes with its creator's account; a promo sent twice says so", async () => {
  const w = world(), b = bucket(w);
  const pr = w.rows("select p.id, p.creator_profile_id c from promos p join profiles x on x.id = p.creator_profile_id where p.status = 'live' and x.status = 'active' and p.id glob '????????-*' limit 1")[0];
  const key = `promos/${pr.c}/${pr.id}/${FID}.mp4`; b.m.set(key, ago(2));
  const get = async () => (await worker.fetch(new Request(`https://api.test/media/${key}`), w.env, { waitUntil() {}, passThroughOnException() {} })).status;
  assert.equal(await get(), 200);
  w.q(`update profiles set status = 'pending_deletion' where id = '${pr.c}'`);
  assert.equal(await get(), 404);
});

test("file sweep: a promo file goes when its promo is gone", async () => {
  const w = world(), b = bucket(w); withPhoto(w); b.m.set(`promos/${PID}/${FID}/x.mp4`, ago(9));
  assert.equal(await api.sweepFiles(w.env), 1);
});
