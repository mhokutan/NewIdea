// Run: node --test test/uploads.test.mjs
// Creator uploads and the X queue on the real schema (all migrations), in memory. No wrangler, no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import worker from "../src/index.js";
import { d1 } from "./d1-shim.mjs";

const M = new URL("../migrations/", import.meta.url).pathname;
const SECRET = "k9Q2x7Lp4Zr8Vw1Nc6Ty3Hb5Mj0Gd2Fs";
const ago = (d) => new Date(Date.now() - d * 864e5).toISOString();
const later = new Date(Date.now() + 864e5).toISOString();
async function cookieFor(token) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(token));
  return `__Secure-better-auth.session_token=${encodeURIComponent(token + "." + btoa(String.fromCharCode(...new Uint8Array(s))))}`;
}
function world() {
  const DB = d1(readdirSync(M).filter((f) => f.endsWith(".sql")).sort().map((f) => M + f));
  const q = (sql) => DB.sqlite.exec(sql), rows = (sql) => DB.sqlite.prepare(sql).all().map((r) => ({ ...r }));
  q("delete from social_posts");
  const files = new Map(); const hook = {};
  const env = { DB, BETTER_AUTH_SECRET: SECRET, API_URL: "https://api.test", ADMIN_API_TOKEN: "tok",
    MEDIA: { async put(k, v) { await hook.put?.(); files.set(k, v); }, async delete(k) { for (const x of [].concat(k)) files.delete(x); } } };
  q(`insert into user (id, name, email, emailVerified, createdAt, updatedAt) values ('mk', 'mk', 'mk@x.test', 1, '${ago(90)}', '${ago(90)}')`);
  q(`insert into session (id, expiresAt, token, createdAt, updatedAt, userId) values ('s-mk', '${later}', 'tok-mk', '${later}', '${later}', 'mk')`);
  q(`insert into profiles (id, owner_user_id, type, handle, display_name, status, created_at) values ('p-mk', 'mk', 'creator', 'makerone', 'Maker', 'active', '${ago(90)}')`);
  q("insert into creator_details (profile_id, kind, category) values ('p-mk', 'game_dev', 'games')");
  const call = async (method, path, body, headers = {}) => {
    const raw = body instanceof Uint8Array;
    const r = await worker.fetch(new Request("https://api.test" + path, { method, headers: { cookie: await cookieFor("tok-mk"), "content-type": raw ? "video/mp4" : "application/json", ...(raw ? { "content-length": String(body.length) } : {}), ...headers }, body: raw ? body : body && JSON.stringify(body) }), env, { waitUntil() {}, passThroughOnException() {} });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  const draft = async (over = {}) => (await call("POST", "/v1/me/promos", { title: "My new game", aiGenerated: false, rightsConfirmed: true, ...over }));
  const cron = async (h, m, cron) => { let job; await worker.scheduled({ cron, scheduledTime: Date.UTC(2026, 11, 21, h, m) }, env, { waitUntil(p) { job = p; } }); await job; };
  return { q, rows, env, files, hook, call, draft, cron };
}
// The smallest file that reads as a video: a type box and a movie with one picture track.
const box = (type, ...parts) => { const body = Buffer.concat(parts.map((p) => Buffer.from(p, "latin1"))), size = Buffer.alloc(4); size.writeUInt32BE(body.length + 8); return Buffer.concat([size, Buffer.from(type, "latin1"), body]); };
const mp4 = new Uint8Array(Buffer.concat([box("ftyp", "isom"), box("moov", box("trak", box("mdia", box("hdlr", "\0\0\0\0\0\0\0\0vide"))))]));
const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

test("an upload still on its way when the promo is sent for review never changes it", async () => {
  const w = world();
  const { id } = (await w.draft()).body;
  assert.equal((await w.call("PUT", `/v1/me/promos/${id}/video?duration_ms=15000`, mp4)).status, 201);
  const first = w.rows(`select mp4_url from promo_videos where promo_id = '${id}'`)[0].mp4_url;
  for (const [path, body, headers] of [["video?duration_ms=15000", mp4, {}], ["poster", jpg, { "content-type": "image/jpeg" }]]) {
    w.q(`update promos set status = 'draft' where id = '${id}'`);
    w.hook.put = async () => { w.hook.put = null; w.q(`update promos set status = 'live' where id = '${id}'`); };
    const before = w.files.size;
    assert.equal((await w.call("PUT", `/v1/me/promos/${id}/${path}`, body, headers)).status, 409, path);
    assert.deepEqual(w.rows(`select mp4_url, poster_url from promo_videos where promo_id = '${id}'`), [{ mp4_url: first, poster_url: null }]);
    assert.equal(w.files.size, before, "the late file is removed again");
  }
});

test("every main button the app offers can be saved", async () => {
  const w = world();
  for (const [kind, platform, url] of [["steam", "steam", "https://store.steampowered.com/app/1"], ["itch", "itch", "https://x.itch.io/g"], ["watch_live", "twitch", "https://twitch.tv/x"], ["website", "website", "https://x.test/"]]) {
    w.q("delete from promos where creator_profile_id = 'p-mk'"); w.q("delete from profile_links where profile_id = 'p-mk'");
    const cols = w.rows("select name from pragma_table_info('profile_links')").map((c) => c.name);
    const v = { id: `l-${kind}`, profile_id: "p-mk", platform, url_input: url, canonical_url: url, safety_status: "safe", position: 0 };
    const use = Object.keys(v).filter((k) => cols.includes(k));
    w.q(`insert into profile_links (${use}) values (${use.map((k) => `'${v[k]}'`)})`);
    const r = await w.draft({ ctaKind: kind });
    assert.equal(r.status, 201, `${kind} ${JSON.stringify(r.body)}`);
    assert.equal(w.rows(`select cta_url from promos where id = '${r.body.id}'`)[0].cta_url, url);
  }
});

test("the daily job deletes only drafts nobody touched for 7 days, never a founder draft waiting for a yes", async () => {
  const w = world();
  const ids = {};
  for (const k of ["old", "worked", "founder"]) ids[k] = (await w.draft()).body.id;
  for (const id of Object.values(ids)) w.q(`update promos set created_at = '${ago(9)}', updated_at = '${ago(9)}' where id = '${id}'`);
  w.q(`update promos set updated_at = '${ago(1)}' where id = '${ids.worked}'`);
  w.q(`update promos set submitted_at = '${ago(9)}' where id = '${ids.founder}'`);
  await w.cron(4, 17, "17 4 * * *");
  const left = new Set(w.rows("select id from promos where creator_profile_id = 'p-mk'").map((r) => r.id));
  assert.deepEqual([left.has(ids.old), left.has(ids.worked), left.has(ids.founder)], [false, true, true]);
});

test("one queued X post goes out once, also when two runs overlap or a run stops right after posting", async () => {
  const real = globalThis.fetch;
  try {
    for (const crash of [false, true]) {
      const w = world();
      Object.assign(w.env, { X_API_KEY: "a", X_API_SECRET: "b", X_ACCESS_TOKEN: "c", X_ACCESS_SECRET: "d" });
      w.q(`insert into social_posts (id, body, scheduled_at) values ('sp1', 'hello', '${ago(0.01)}')`);
      let posts = 0;
      globalThis.fetch = async (u, i) => { if (/\/2\/tweets/.test(String(u)) && i?.method === "POST") { posts++; await new Promise((r) => setTimeout(r, 20)); return Response.json({ data: { id: "1" } }); } return Response.json({}); };
      if (crash) {
        // The Worker stops after X answered: nothing written after the post reaches the database.
        const prep = w.env.DB.prepare.bind(w.env.DB); let dead = false;
        const DB = Object.create(w.env.DB); DB.prepare = (sql) => { if (posts && !dead) throw new Error("stopped"); return prep(sql); };
        w.env.DB = DB; await w.cron(13, 0, "0,7 * * * *").catch(() => {}); dead = true;
        await w.cron(13, 7, "0,7 * * * *");
      } else await Promise.all([w.cron(13, 0, "0,7 * * * *"), w.cron(13, 7, "0,7 * * * *")]);
      assert.equal(posts, 1, crash ? "after a stop" : "overlap");
      if (!crash) assert.equal(w.rows("select status from social_posts")[0].status, "posted");
    }
  } finally { globalThis.fetch = real; }
});
