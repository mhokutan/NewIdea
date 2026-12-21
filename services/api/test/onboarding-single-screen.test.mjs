// Run: node --test test/onboarding-single-screen.test.mjs
// The one screen sign up (design study 2026-12): name, username, birth date and consent only; interests are asked
// later. On the real schema (all migrations) in memory. The app must leave bio, links and interests OUT of the body:
// an empty list is still refused, on purpose, because builds in the stores rely on it.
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
  const rows = (sql) => DB.sqlite.prepare(sql).all();
  const env = { DB, BETTER_AUTH_SECRET: SECRET, API_URL: "https://api.test" };
  const signIn = (id) => {
    DB.sqlite.exec(`insert into user (id, name, email, emailVerified, createdAt, updatedAt) values ('${id}', '${id}', '${id}@x.test', 1, '${later}', '${later}')`);
    DB.sqlite.exec(`insert into session (id, expiresAt, token, createdAt, updatedAt, userId) values ('s-${id}', '${later}', 'tok-${id}', '${later}', '${later}', '${id}')`);
    return `tok-${id}`;
  };
  const call = async (token, method, path, body) => {
    const headers = { "content-type": "application/json", cookie: await cookieFor(token) };
    const r = await worker.fetch(new Request("https://api.test" + path, { method, headers, body: body ? JSON.stringify(body) : undefined }), env, { waitUntil() {}, passThroughOnException() {} });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  return { rows, signIn, call };
}
const ONE_SCREEN = { accountType: "scout", acceptTerms: true, birthDay: 1, birthMonth: 1, birthYear: 1990, handle: "denizone", displayName: "Deniz", language: "tr" };

test("one screen: the profile is made, the scout can call right away, interests are saved later", async () => {
  const w = world(), tok = w.signIn("a");
  assert.equal((await w.call(tok, "GET", "/v1/me")).body.needsOnboarding, true);
  const r = await w.call(tok, "POST", "/v1/onboarding", ONE_SCREEN);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  let me = await w.call(tok, "GET", "/v1/me");
  assert.equal(me.body.needsOnboarding, false);
  assert.deepEqual(me.body.profile.interests, []);
  assert.equal(me.body.profile.type, "scout");
  assert.equal((await w.call(tok, "GET", "/v1/me/scout")).status, 200);
  const promo = w.rows("select p.id from promos p join profiles c on c.id = p.creator_profile_id where p.status = 'live' and c.status = 'active' limit 1")[0];
  const c = await w.call(tok, "POST", "/v1/calls", { promoId: promo.id, choice: "will_blow_up" });
  assert.ok([200, 201].includes(c.status), JSON.stringify(c));
  assert.equal((await w.call(tok, "PATCH", "/v1/me", { interests: ["games"] })).status, 200);
  me = await w.call(tok, "GET", "/v1/me");
  assert.deepEqual(me.body.profile.interests, ["games"]);
});

test("one screen: an empty interests list is refused, so the app must leave the field out", async () => {
  const w = world(), tok = w.signIn("b");
  const r = await w.call(tok, "POST", "/v1/onboarding", { ...ONE_SCREEN, interests: [] });
  assert.equal(r.status, 400);
  assert.equal(r.body.error?.code ?? r.body.code, "interests_required");
});

test("one screen: consent, birth date, age and username rules are the same as before", async () => {
  const w = world(), tok = w.signIn("c"), code = (r) => r.body.error?.code ?? r.body.code;
  const post = (x) => w.call(tok, "POST", "/v1/onboarding", { ...ONE_SCREEN, ...x });
  assert.equal(code(await post({ acceptTerms: false })), "terms_required");
  assert.equal(code(await post({ birthYear: undefined })), "bad_birth_date");
  assert.equal(code(await post({ handle: "x" })), "bad_handle");
  const taken = w.rows("select handle from profiles limit 1")[0].handle;
  const t = await post({ handle: taken });
  assert.deepEqual([t.status, code(t)], [409, "handle_unavailable"]);
  assert.equal(w.rows("select count(*) n from profiles where owner_user_id = 'c'")[0].n, 0, "nothing half made");
  const young = await post({ birthYear: new Date().getUTCFullYear() - 17 });
  assert.deepEqual([young.status, code(young)], [403, "under_18"]);
  assert.equal(w.rows("select count(*) n from user where id = 'c'")[0].n, 0, "no email is kept for under 18");
});

test("one screen: a creator may not use the short form by sending only an empty bio", async () => {
  const w = world(), tok = w.signIn("d");
  const r = await w.call(tok, "POST", "/v1/onboarding", { ...ONE_SCREEN, accountType: "creator", category: "games", bio: "" });
  assert.equal(r.status, 400);
});
