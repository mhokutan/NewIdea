// Dropolis game API (Cloudflare Worker + D1 + one Durable Object). No framework, no dependencies.
import { invitePage, isWellKnown, wellKnown } from "./invitePage.js";
import APP_ADS from "./app-ads.txt"; // copied as is from mhokutan/NewRoboticGame docs/store/app-ads.txt
import { verifyPurchase, listPurchases, purchaseDeleteStatements, retryAcknowledgements } from "./purchases.js";
import { appleNotification, googleNotification } from "./notifications.js";
import { liveConfig } from "./config.js";
import { CORS } from "./cors.js";
import { weeklyPlayers, eventsSayTest, fromApple } from "./players.js";
import { revokeApple } from "./appleRevoke.js";
import { formatOf, isTooOld } from "./saveFormat.js";
import { sendFeedback, listFeedback, seenFeedback, isAdmin, adminList, adminReply, adminClose } from "./feedback.js";
// Auth: every player starts as a guest (bearer token). Apple (iOS) and Google (Android) sign in verify the ID token
// against the providers' public keys and link it to the guest account, so progress is never lost. No secrets needed:
// audiences (bundle id, client ids) are public vars. Tokens are random and stored only as SHA-256 hashes.

const now = () => new Date().toISOString();
const today = () => now().slice(0, 10);
const BOARDS = ["city_level", "deliveries", "colonists"];
const MAX_SAVE = 128 * 1024;
const MAX_EVENTS = 200;
// 256 KB (ninth audit A9-1): a 200 event batch of 1.2 is about 107 KB; at 64 KB such a batch got 413 forever and the
// game kept retrying it (1.0.6 installs included). D1 rows take up to 2 MB.
const MAX_BATCH = 256 * 1024;
// Event storage per player and day (tenth audit A10-3): about 10 full batches; a real day is far below.
const EVENTS_DAY_BYTES = 2 * 1024 * 1024;
// Event props are FLAT (the game sends Record<string, number | string>): keys [A-Za-z0-9_] up to 40, at most 50 keys,
// strings cut at 300, finite numbers and booleans; anything nested is dropped (tenth audit A10-2: a 1,500 deep props
// object was stored and then broke every json_each over the table).
function flatProps(p) {
  if (!p || typeof p !== "object" || Array.isArray(p)) return null;
  const out = {};
  let n = 0;
  for (const [k, v] of Object.entries(p)) {
    if (n >= 50 || !/^[A-Za-z0-9_]{1,40}$/.test(k)) continue;
    if (typeof v === "string") out[k] = v.slice(0, 300);
    else if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
    else if (typeof v === "boolean") out[k] = v;
    else continue;
    n += 1;
  }
  return n ? out : null;
}
// Friend invites (founder approved 2026-11-04): codes use A-Z and 2-9 without 0 O 1 I.
const CODE_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const REDEEM_GEMS = 10, INVITE_COINS = 500, INVITE_GEMS = 20, INVITE_CAP = 50, REDEEM_DAYS = 7;
const INVITE_HOST = "dropolis.promovote.com";


const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...CORS } });
// Errors: { error: { code, message }, code }. `code` is also a top level string (eleventh audit) so a client can read
// one flat field; `error.code` stays for older clients. Purchase and feedback contracts keep their own shapes.
const fail = (status, code, message) => json({ error: { code, message }, code }, status);

// Monday (UTC) of the current week, the key of weekly leaderboards.
function weekKey(d = new Date()) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
  return t.toISOString().slice(0, 10);
}

const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
async function sha256(text) { return b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))); }
async function sha256hex(text) { return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, "0")).join(""); }

// Reads a JSON body with a BYTE cap, also when there is no Content-Length (a chunked body is read only up to the cap,
// tenth audit A10-4). A JSON value that is not an object (null, a number, an array) gives {}.
async function body(req, max = MAX_SAVE + 4096) {
  const tooLarge = () => Object.assign(new Error("too_large"), { status: 413 });
  const len = Number(req.headers.get("Content-Length") || 0);
  if (len > max) throw tooLarge();
  let text = "";
  if (req.body) {
    const reader = req.body.getReader(), dec = new TextDecoder();
    let bytes = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > max) { await reader.cancel().catch(() => {}); throw tooLarge(); }
      text += dec.decode(value, { stream: true });
    }
    text += dec.decode();
  }
  let v;
  try { v = text ? JSON.parse(text) : {}; } catch { throw Object.assign(new Error("bad_json"), { status: 400 }); }
  return v && typeof v === "object" && !Array.isArray(v) ? v : {};
}

// ---------- test accounts (founder decision 2026-11-14: flagged, never deleted) ----------
// A request from an automated test (header "X-Dropolis-Test: 1" or a headless Chrome) marks its player as a test
// account. The flag only goes from 0 to 1, never back. Test players stay out of leaderboards, invite reward counts and
// the admin numbers, but can still play normally.
const isTestRequest = (req) => req.headers.get("X-Dropolis-Test") === "1" || /HeadlessChrome/i.test(req.headers.get("User-Agent") || "");
async function markTest(db, req, user) {
  if (!user || user.is_test === 1 || !isTestRequest(req)) return user;
  await db.prepare("update users set is_test = 1 where id = ? and is_test = 0").bind(user.id).run();
  return { ...user, is_test: 1 };
}

// ---------- sessions ----------
async function newSession(db, userId) {
  const token = b64url(crypto.getRandomValues(new Uint8Array(32)));
  await db.prepare("insert into sessions (token_hash, user_id, created_at) values (?, ?, ?)").bind(await sha256(token), userId, now()).run();
  return token;
}
async function currentUser(req, env) {
  const m = /^Bearer\s+(\S+)$/.exec(req.headers.get("Authorization") || "");
  if (!m) return null;
  let row = await env.DB.prepare("select u.* from sessions s join users u on u.id = s.user_id where s.token_hash = ?").bind(await sha256(m[1])).first();
  if (!row) return null;
  row = await markTest(env.DB, req, row);
  // One activity row and one last_seen update per player per day (DAU, MAU, retention) instead of a write per call.
  const day = today();
  if (String(row.last_seen).slice(0, 10) !== day) {
    await env.DB.batch([
      env.DB.prepare("insert or ignore into daily_active (user_id, day) values (?, ?)").bind(row.id, day),
      env.DB.prepare("update users set last_seen = ? where id = ?").bind(now(), row.id),
    ]);
  }
  return row;
}
const publicUser = (u, linked = []) => ({ id: u.id, name: u.name, avatar: u.avatar, country: u.country, createdAt: u.created_at, linked });
async function linkedOf(db, userId) {
  const { results } = await db.prepare("select provider from identities where user_id = ?").bind(userId).all();
  return results.map((r) => r.provider);
}
async function createUser(db, deviceId, country) {
  const id = crypto.randomUUID(), t = now();
  await db.batch([
    db.prepare("insert into users (id, device_id, name, avatar, country, created_at, last_seen) values (?, ?, null, null, ?, ?, ?)").bind(id, deviceId, country, t, t),
    db.prepare("insert or ignore into daily_active (user_id, day) values (?, ?)").bind(id, t.slice(0, 10)),
  ]);
  return { id, device_id: deviceId, name: null, avatar: null, country, created_at: t, last_seen: t, is_test: 0 };
}

// ---------- ID tokens (Apple, Google) ----------
const JWKS = { apple: "https://appleid.apple.com/auth/keys", google: "https://www.googleapis.com/oauth2/v3/certs" };
const ISS = { apple: ["https://appleid.apple.com"], google: ["https://accounts.google.com", "accounts.google.com"] };
async function verifyIdToken(provider, idToken, audiences, nonce) {
  const parts = String(idToken || "").split(".");
  if (parts.length !== 3) throw new Error("bad_token");
  let header, claims;
  try {
    header = JSON.parse(new TextDecoder().decode(fromB64url(parts[0])));
    claims = JSON.parse(new TextDecoder().decode(fromB64url(parts[1])));
  } catch { throw new Error("bad_token"); }
  if (header.alg !== "RS256") throw new Error("bad_alg");
  const res = await fetch(JWKS[provider], { cf: { cacheTtl: 3600, cacheEverything: true } });
  const { keys } = await res.json();
  const jwk = (keys || []).find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("unknown_key");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, fromB64url(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!ok) throw new Error("bad_signature");
  const t = Date.now() / 1000;
  if (!ISS[provider].includes(claims.iss)) throw new Error("bad_issuer");
  if (!(claims.exp > t - 60)) throw new Error("expired");
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!aud.some((a) => audiences.includes(a))) throw new Error("bad_audience");
  // Apple puts SHA-256(nonce) in the token when the app sent one; Google puts the nonce itself.
  if (claims.nonce && nonce && claims.nonce !== nonce && claims.nonce !== await sha256hex(nonce)) throw new Error("bad_nonce");
  if (!claims.sub) throw new Error("no_subject");
  return claims;
}

async function signIn(req, env, provider) {
  const b = await body(req, 16 * 1024);
  const audiences = String(provider === "apple" ? env.APPLE_AUDIENCES : env.GOOGLE_CLIENT_IDS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!audiences.length) return fail(503, "not_configured", `${provider} sign in is not configured yet.`);
  let claims;
  try { claims = await verifyIdToken(provider, b.idToken, audiences, b.nonce); }
  catch (e) { return fail(401, "invalid_token", e.message); }
  const db = env.DB;
  const me = await currentUser(req, env);
  const known = await db.prepare("select user_id from identities where provider = ? and subject = ?").bind(provider, claims.sub).first();
  let user, switched = false, token = null;
  if (known) {
    // This Apple / Google account already has a player: sign in to it. A different guest on this phone stays as it was.
    user = await db.prepare("select * from users where id = ?").bind(known.user_id).first();
    switched = !!me && me.id !== user.id;
    if (!me || switched) token = await newSession(db, user.id);
  } else {
    user = me || await createUser(db, b.deviceId ? String(b.deviceId).slice(0, 100) : null, countryOf(req));
    if (!me) token = await newSession(db, user.id);
    await db.prepare("insert into identities (provider, subject, user_id, email, created_at) values (?, ?, ?, ?, ?)")
      .bind(provider, claims.sub, user.id, claims.email ? String(claims.email).slice(0, 200) : null, now()).run();
  }
  user = await markTest(db, req, user);
  return json({ token, user: publicUser(user, await linkedOf(db, user.id)), switched });
}

const countryOf = (req) => (req.cf && typeof req.cf.country === "string" && /^[A-Z]{2}$/.test(req.cf.country) ? req.cf.country : null);
const cleanName = (s) => String(s ?? "").normalize("NFKC").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 24);

// ---------- invite helpers ----------
const isNew = (u) => Date.now() - new Date(u.created_at).getTime() < REDEEM_DAYS * 864e5;
async function deviceRedeemed(db, deviceId) {
  if (!deviceId) return false;
  return !!await db.prepare("select 1 as x from referral_devices where device_hash = ?").bind(await sha256(`dropolis-device:${deviceId}`)).first();
}
async function ensureCode(db, userId) {
  const row = await db.prepare("select code from referral_codes where user_id = ?").bind(userId).first();
  if (row) return row.code;
  for (let i = 0; i < 6; i++) {
    const bytes = crypto.getRandomValues(new Uint8Array(7));
    const code = [...bytes].map((b) => CODE_ABC[b % CODE_ABC.length]).join("");
    const r = await db.prepare("insert or ignore into referral_codes (user_id, code, created_at) values (?, ?, ?)").bind(userId, code, now()).run();
    if (r.meta.changes === 1) return code;
    const again = await db.prepare("select code from referral_codes where user_id = ?").bind(userId).first();
    if (again) return again.code;
  }
  throw new Error("code_generation_failed");
}
// Chapter 1 of an invited friend is paid from what the server itself has seen: an account a few minutes old, at least
// two event batches from the game, and missions done up to the end of chapter 1. Real players needed 10 minutes and 3
// batches at the least (live numbers, 2026-12-21); the 12th mission may still wait on the phone, so 10 is enough.
const CH1_MIN_AGE_MS = 5 * 60e3, CH1_MIN_BATCHES = 2, CH1_MIN_MISSION = 10;
async function sawChapter1(db, userId, createdAt) {
  if (!(Date.now() - Date.parse(createdAt) >= CH1_MIN_AGE_MS)) return false;
  const r = await db.prepare(`select count(distinct b.id) as batches,
      max(case when json_extract(e.value, '$.name') = 'mission_done' then cast(json_extract(e.value, '$.props.mission') as integer) end) as mission
    from event_batches b, json_each(b.payload) e
    where b.user_id = ? and coalesce(json_extract(e.value, '$.props.source'), '') <> 'server'`).bind(userId).first();
  return (r?.batches || 0) >= CH1_MIN_BATCHES && (r?.mission || 0) >= CH1_MIN_MISSION;
}
// One reward per friend. The cap is counted inside the insert, over every reward, so two friends finishing at the same
// moment never pass it. Returns whether a reward was made.
async function payChapter1(db, inviterId, inviteeId) {
  const t = now();
  const res = await db.batch([
    db.prepare(`insert or ignore into referral_rewards (id, inviter_id, invitee_id, milestone, coins, gems, created_at)
      select ?1, ?2, ?3, 'chapter1', ?4, ?5, ?6
      where (select count(*) from referral_rewards where inviter_id = ?2) < ?7
        and exists (select 1 from referrals where invitee_id = ?3 and inviter_id = ?2 and chapter1_at is null)`)
      .bind(crypto.randomUUID(), inviterId, inviteeId, INVITE_COINS, INVITE_GEMS, t, INVITE_CAP),
    db.prepare("update referrals set chapter1_at = ? where invitee_id = ? and chapter1_at is null").bind(t, inviteeId),
  ]);
  return { created: res[0].meta.changes === 1, first: res[1].meta.changes === 1 };
}
// Friends whose phone never got through (closed the game right after chapter 1): paid when the inviter looks.
async function settleFriends(db, inviterId) {
  const { results } = await db.prepare(`select r.invitee_id as id, u.created_at from referrals r join users u on u.id = r.invitee_id
    where r.inviter_id = ? and r.chapter1_at is null and u.is_test = 0 order by u.last_seen desc limit 10`).bind(inviterId).all();
  for (const f of results) if (await sawChapter1(db, f.id, f.created_at)) await payChapter1(db, inviterId, f.id);
}
// The network a request comes from, as a rate limit key only (never stored): the address, or the /64 for IPv6.
function networkKey(req) {
  const ip = req.headers.get("CF-Connecting-IP") || "ip";
  if (!ip.includes(":")) return ip;
  const [head, tail] = ip.toLowerCase().split("::");
  const h = head ? head.split(":") : [], t = tail ? tail.split(":") : [];
  const full = ip.includes("::") ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill("0"), ...t] : h;
  return full.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":");
}
// Server side analytics event in the same batch table the game uses.
const serverEvent = (db, userId, name, props) => db.prepare("insert into event_batches (user_id, day, received_at, payload) values (?, ?, ?, ?)")
  .bind(userId, today(), now(), JSON.stringify([{ name, at: now(), props: { ...props, source: "server" } }]));

// ---------- routes ----------
async function route(req, env, url) {
  const p = url.pathname, m = req.method, db = env.DB;

  // Ad network seller list for the stores' developer website (dropolis.promovote.com), plain text, no redirect.
  if (p === "/app-ads.txt") return new Response(APP_ADS, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
  if (url.hostname === INVITE_HOST) {
    // the app link files as JSON (invite audit D7), before the page that answers every other path
    if (isWellKnown(p)) return wellKnown(p, env);
    const mm = /^\/i\/([A-Za-z0-9]{1,12})\/?$/.exec(p);
    return invitePage(mm ? mm[1].toUpperCase() : "", req, env);
  }
  if (p === "/health") return json({ ok: true, time: now() });

  // Remote config for the game (GET /v1/config, no token; the game merges only known, sane keys and keeps its own
  // defaults for the rest). See LIVE_CONFIG.
  if (p === "/v1/config" && m === "GET") {
    const cfg = await liveConfig(env.DB);
    return cfg ? json(cfg) : fail(503, "config_unavailable", "Config could not be read, keep the last values.");
  }

  // Public: players online now (seen in the last 6 minutes). Used by the PromoVote admin panel.
  if (p === "/v1/online" && m === "GET") {
    const r = await env.PRESENCE.get(env.PRESENCE.idFromName("global")).fetch("https://presence/count");
    return json(await r.json());
  }

  if (p === "/v1/auth/guest" && m === "POST") {
    const b = await body(req, 4096);
    const deviceId = b.deviceId ? String(b.deviceId).slice(0, 100) : null;
    // Reinstall on the same phone: give the old guest back if it never linked Apple / Google.
    let user = deviceId ? await db.prepare("select u.* from users u where u.device_id = ? and not exists (select 1 from identities i where i.user_id = u.id) order by u.created_at desc limit 1").bind(deviceId).first() : null;
    if (!user) {
      // Only a new account counts: a phone that already has its guest is never refused.
      if (env.GUEST_LIMIT && !(await env.GUEST_LIMIT.limit({ key: `guest:${networkKey(req)}` })).success) return fail(429, "rate_limited", "Too many new players from this network, try again in a minute.");
      user = await createUser(db, deviceId, countryOf(req));
    }
    user = await markTest(db, req, user);
    // the game can also say it in the body ({ isTest: true } or { is_test: 1 }): a test device is flagged from its
    // first request, before any event batch (eleventh audit)
    if (user.is_test !== 1 && (b.isTest === true || b.is_test === 1 || b.is_test === true)) {
      await db.prepare("update users set is_test = 1 where id = ? and is_test = 0").bind(user.id).run();
      user = { ...user, is_test: 1 };
    }
    // Apple's network (App Review, Apple's own checks): a test account (real player rule 5; the IP is not stored)
    if (user.is_test !== 1 && fromApple(req.headers.get("CF-Connecting-IP"))) {
      await db.prepare("update users set is_test = 1 where id = ? and is_test = 0").bind(user.id).run();
      user = { ...user, is_test: 1 };
    }
    return json({ token: await newSession(db, user.id), user: publicUser(user, []) });
  }
  // Store refund notifications (see notifications.js): signed by Apple / Pub/Sub, not by a player token.
  if (p === "/v1/store/apple/notifications" && m === "POST") return appleNotification(req, env, { json });
  if (p === "/v1/store/google/rtdn" && m === "POST") {
    return googleNotification(req, env, { json, verifyGoogleToken: (token, audiences) => verifyIdToken("google", token, audiences) });
  }
  // Team side of feedback (the admin panel): shared secret ADMIN_API_TOKEN, not a player token.
  if (p.startsWith("/v1/admin/")) {
    if (!await isAdmin(req, env)) return fail(401, "unauthorized", "Admin token required.");
    const fh = { json, fail, readBody: body };
    let fm;
    if (p === "/v1/admin/feedback" && m === "GET") return adminList(env, url, fh);
    if (p === "/v1/admin/players/weekly" && m === "GET") return weeklyPlayers(env, url, fh);
    if ((fm = /^\/v1\/admin\/feedback\/([0-9a-f-]{36})\/reply$/.exec(p)) && m === "POST") return adminReply(req, env, fm[1], fh);
    if ((fm = /^\/v1\/admin\/feedback\/([0-9a-f-]{36})\/close$/.exec(p)) && m === "POST") return adminClose(env, fm[1], fh);
    return fail(404, "not_found", "Unknown route.");
  }
  if (p === "/v1/auth/apple" && m === "POST") return signIn(req, env, "apple");
  if (p === "/v1/auth/google" && m === "POST") return signIn(req, env, "google");

  // Everything below needs a player token.
  const me = await currentUser(req, env);
  if (!me) return fail(401, "unauthorized", "Sign in as a guest first (POST /v1/auth/guest).");

  if (p === "/v1/me" && m === "GET") return json({ user: publicUser(me, await linkedOf(db, me.id)) });
  if (p === "/v1/me" && m === "PATCH") {
    const b = await body(req, 4096);
    const name = b.name !== undefined ? cleanName(b.name) || null : me.name;
    const avatar = b.avatar !== undefined ? (String(b.avatar).match(/^[a-z0-9_-]{1,40}$/) || [null])[0] : me.avatar;
    const country = b.country !== undefined ? (/^[A-Z]{2}$/.test(String(b.country)) ? String(b.country) : null) : me.country;
    await db.prepare("update users set name = ?, avatar = ?, country = ? where id = ?").bind(name, avatar, country, me.id).run();
    return json({ user: publicUser({ ...me, name, avatar, country }, await linkedOf(db, me.id)) });
  }
  // Account deletion (App Store rule 5.1.1(v)): the player, the save, scores, events and sessions are gone at once.
  // Purchases: the anonymous total and a transaction hash are kept, the rows go (see purchases.js).
  // Sign in with Apple (next game version): the body may carry `appleCode`, Apple's one time code from the phone. The
  // app is revoked at Apple first (src/appleRevoke.js). A code from another Apple ID keeps the account (409); every
  // other Apple answer still deletes, so an old game version with no body deletes as before.
  if (p === "/v1/me" && m === "DELETE") {
    const appleId = await db.prepare("select subject from identities where user_id = ? and provider = 'apple'").bind(me.id).first();
    let apple = "none";
    if (appleId) {
      const b = await body(req, 8192).catch(() => ({}));
      apple = await revokeApple(env, b.appleCode, appleId.subject);
      if (apple === "other_account") return fail(409, "apple_other_account", "That Apple ID is not the one linked to this account.");
      if (apple !== "revoked") console.warn("dropolis delete: apple revoke", apple);
    }
    await db.batch([
      ...await purchaseDeleteStatements(db, me),
      db.prepare("delete from feedback where user_id = ?").bind(me.id),
      db.prepare("delete from event_batches where user_id = ?").bind(me.id),
      db.prepare("delete from scores where user_id = ?").bind(me.id),
      db.prepare("delete from saves where user_id = ?").bind(me.id),
      db.prepare("delete from daily_active where user_id = ?").bind(me.id),
      db.prepare("delete from identities where user_id = ?").bind(me.id),
      db.prepare("delete from sessions where user_id = ?").bind(me.id),
      db.prepare("delete from users where id = ?").bind(me.id),
      db.prepare("insert into deletion_log (day, count) values (?, 1) on conflict (day) do update set count = count + 1").bind(today()),
    ]);
    return json({ deleted: true, apple });
  }
  if (p === "/v1/auth/logout" && m === "POST") {
    const t = /^Bearer\s+(\S+)$/.exec(req.headers.get("Authorization") || "")[1];
    await db.prepare("delete from sessions where token_hash = ?").bind(await sha256(t)).run();
    return json({ ok: true });
  }

  // Cloud save: one per player. version must match the server's, so two phones never overwrite each other silently.
  // A game too old for the cloud's city gets 403 and leaves it alone (saveFormat.js).
  const tooOld = () => fail(403, "update_needed", "This city needs a newer version of the game.");
  if (p === "/v1/save" && m === "GET") {
    const s = await db.prepare("select data, version, updated_at from saves where user_id = ?").bind(me.id).first();
    if (!s) return json({ data: null, version: 0, updatedAt: null });
    const data = JSON.parse(s.data);
    return (await isTooOld(env, url, me.id, data)) ? tooOld() : json({ data, version: s.version, updatedAt: s.updated_at });
  }
  if (p === "/v1/save" && m === "PUT") {
    const b = await body(req);
    const data = JSON.stringify(b.data ?? null);
    if (b.data == null) return fail(400, "no_data", "data is required.");
    if (data.length > MAX_SAVE) return fail(413, "too_large", "Save is larger than 128 KB.");
    // The write names the version it replaces: when another phone saved in between, look again.
    for (let n = 0; n < 4; n++) {
      const cur = await db.prepare("select data, version, updated_at from saves where user_id = ?").bind(me.id).first();
      const curVersion = cur ? cur.version : 0;
      if (cur && formatOf(url) < 2 && await isTooOld(env, url, me.id, JSON.parse(cur.data))) return tooOld();
      if (Number(b.version) !== curVersion && !b.force) {
        return json({ error: { code: "version_conflict", message: "The server has a newer save." }, server: cur ? { data: JSON.parse(cur.data), version: cur.version, updatedAt: cur.updated_at } : null }, 409);
      }
      const next = curVersion + 1, t = now();
      const done = await db.prepare("insert into saves (user_id, data, version, updated_at) values (?, ?, ?, ?) on conflict (user_id) do update set data = excluded.data, version = excluded.version, updated_at = excluded.updated_at where saves.version = ?")
        .bind(me.id, data, next, t, curVersion).run();
      if (done.meta.changes) return json({ version: next, updatedAt: t });
    }
    return fail(503, "busy", "Another phone is saving, try again.");
  }

  // Scores: the best value is kept for all time and for the current week.
  if (p === "/v1/scores" && m === "POST") {
    const b = await body(req, 4096);
    const items = Array.isArray(b.scores) ? b.scores : [{ board: b.board, value: b.value }];
    const wk = weekKey(), t = now(), stmts = [];
    for (const it of items.slice(0, 3)) {
      const v = Math.floor(Number(it.value));
      if (!BOARDS.includes(it.board) || !Number.isFinite(v) || v < 0 || v > 1e9) return fail(400, "bad_score", "board must be city_level, deliveries or colonists; value 0 to 1e9.");
      for (const period of ["all", wk]) {
        stmts.push(db.prepare("insert into scores (user_id, board, period, value, updated_at) values (?, ?, ?, ?, ?) on conflict (user_id, board, period) do update set value = max(scores.value, excluded.value), updated_at = case when excluded.value > scores.value then excluded.updated_at else scores.updated_at end")
          .bind(me.id, it.board, period, v, t));
      }
    }
    if (stmts.length) await db.batch(stmts);
    return json({ ok: true, week: wk });
  }
  let lb;
  if ((lb = /^\/v1\/leaderboard\/(city_level|deliveries|colonists)$/.exec(p)) && m === "GET") {
    const period = url.searchParams.get("period") === "week" ? weekKey() : "all";
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 50));
    // Test players are left out of the table and of everyone's rank; a test player still sees its own value.
    const { results } = await db.prepare("select s.value, u.id, u.name, u.avatar, u.country from scores s join users u on u.id = s.user_id where s.board = ? and s.period = ? and u.is_test = 0 order by s.value desc, s.updated_at asc limit ?").bind(lb[1], period, limit).all();
    const mine = await db.prepare("select value from scores where user_id = ? and board = ? and period = ?").bind(me.id, lb[1], period).first();
    const rank = mine ? (await db.prepare("select count(*) as n from scores s join users u on u.id = s.user_id where s.board = ? and s.period = ? and s.value > ? and u.is_test = 0").bind(lb[1], period, mine.value).first()).n + 1 : null;
    return json({ board: lb[1], period: period === "all" ? "all" : "week", week: period === "all" ? null : period,
      top: results.map((r, i) => ({ rank: i + 1, value: r.value, name: r.name || "Player", avatar: r.avatar, country: r.country, me: r.id === me.id })),
      me: mine ? { rank, value: mine.value } : null });
  }

  // Behaviour events, batched on the phone: one D1 row per batch.
  if (p === "/v1/events" && m === "POST") {
    // Per player limits (tenth audit A10-3): a free guest token must not fill the database. 6 batches a minute (the game
    // sends one every 5 minutes or at session end) and EVENTS_DAY_BYTES a day; over either: 429, the game keeps the batch.
    if (env.EVENTS_LIMIT && !(await env.EVENTS_LIMIT.limit({ key: `events:${me.id}` })).success) return fail(429, "rate_limited", "Too many event batches, try later.");
    const b = await body(req, MAX_BATCH + 1024);
    const list = Array.isArray(b.events) ? b.events.slice(0, MAX_EVENTS) : [];
    const clean = list.filter((e) => e && /^[a-z][a-z0-9_]{1,40}$/.test(e.name || "")).map((e) => {
      const props = flatProps(e.props);
      return { name: e.name, at: typeof e.at === "string" ? e.at.slice(0, 30) : now(), ...(props ? { props } : {}) };
    });
    if (!clean.length) return json({ ok: true, stored: 0 });
    const payload = JSON.stringify(clean);
    const size = new TextEncoder().encode(payload).byteLength;
    if (size > MAX_BATCH) return fail(413, "too_large", "Event batch is larger than 256 KB.");
    // Per network too, by size: one unit for every 32 KB (many accounts on one network must not fill the database).
    if (env.EVENTS_IP_LIMIT) {
      const key = `events:${networkKey(req)}`;
      for (let i = 0; i < Math.ceil(size / 32768); i++) if (!(await env.EVENTS_IP_LIMIT.limit({ key })).success) return fail(429, "rate_limited", "Too many event batches, try later.");
    }
    const used = await db.prepare("select coalesce(sum(length(cast(payload as blob))), 0) as n from event_batches where user_id = ? and day = ?").bind(me.id, today()).first();
    if ((used?.n || 0) + size > EVENTS_DAY_BYTES) return fail(429, "daily_limit", "Event limit for today reached.");
    await db.prepare("insert into event_batches (user_id, day, received_at, payload) values (?, ?, ?, ?)").bind(me.id, today(), now(), payload).run();
    // a batch from the hidden test switch or a virtual device marks the player as a test account (real player rule)
    if (me.is_test !== 1 && eventsSayTest(clean)) await db.prepare("update users set is_test = 1 where id = ? and is_test = 0").bind(me.id).run();
    return json({ ok: true, stored: clean.length });
  }

  // ---------- friend invites ----------
  if (p === "/v1/referral" && m === "GET") {
    const code = await ensureCode(db, me.id);
    await settleFriends(db, me.id);
    const [inv, pend, redeemed] = await db.batch([
      db.prepare("select count(*) as n from referrals r join users u on u.id = r.invitee_id where r.inviter_id = ? and u.is_test = 0").bind(me.id),
      db.prepare("select r.id, r.coins, r.gems, u.name from referral_rewards r left join users u on u.id = r.invitee_id where r.inviter_id = ? and r.claimed_at is null order by r.created_at").bind(me.id),
      db.prepare("select 1 as x from referral_ledger where user_id = ? and kind = 'redeem_bonus' limit 1").bind(me.id),
    ]);
    const deviceUsed = await deviceRedeemed(db, me.device_id);
    return json({
      code, link: `https://${INVITE_HOST}/i/${code}`, invited: inv.results[0].n,
      canRedeem: !redeemed.results.length && !deviceUsed && isNew(me),
      // why a friend's code can not be used, for the game's one line in place of the box (invite audit D4)
      redeemBlock: redeemed.results.length ? "already_redeemed" : deviceUsed ? "device_used" : !isNew(me) ? "too_old" : "",
      pending: pend.results.map((r) => ({ id: r.id, friendName: r.name || "Friend", coins: r.coins, gems: r.gems })),
    });
  }
  if (p === "/v1/referral/redeem" && m === "POST") {
    const b = await body(req, 4096);
    const code = String(b.code || "").trim().toUpperCase();
    const owner = /^[A-Z2-9]{6,8}$/.test(code) ? await db.prepare("select user_id from referral_codes where code = ?").bind(code).first() : null;
    if (!owner) return fail(404, "unknown_code", "This invite code does not exist.");
    if (owner.user_id === me.id) return fail(400, "own_code", "You cannot use your own code.");
    if (await db.prepare("select 1 as x from referral_ledger where user_id = ? and kind = 'redeem_bonus' limit 1").bind(me.id).first()
      || await db.prepare("select 1 as x from referrals where invitee_id = ?").bind(me.id).first()) return fail(409, "already_redeemed", "You already used an invite code.");
    if (!isNew(me)) return fail(403, "too_old", `Invite codes work in the first ${REDEEM_DAYS} days only.`);
    const device = me.device_id || (b.deviceId ? String(b.deviceId).slice(0, 100) : null);
    if (!device) return fail(400, "device_required", "deviceId is required.");
    const deviceHash = await sha256(`dropolis-device:${device}`);
    if (await db.prepare("select 1 as x from referral_devices where device_hash = ?").bind(deviceHash).first()) return fail(409, "device_used", "An invite code was already used on this device.");
    // No swapping codes: a player cannot redeem the code of someone they invited.
    if (await db.prepare("select 1 as x from referrals where invitee_id = ? and inviter_id = ?").bind(owner.user_id, me.id).first()) return fail(400, "mutual", "You invited this player.");
    const t = now();
    try {
      await db.batch([
        db.prepare("insert into referrals (invitee_id, inviter_id, code, redeemed_at) values (?, ?, ?, ?)").bind(me.id, owner.user_id, code, t),
        db.prepare("insert into referral_devices (device_hash, redeemed_at) values (?, ?)").bind(deviceHash, t),
        db.prepare("insert into referral_ledger (at, kind, user_id, other_id, coins, gems) values (?, 'redeem_bonus', ?, ?, 0, ?)").bind(t, me.id, owner.user_id, REDEEM_GEMS),
        serverEvent(db, me.id, "referral_redeem", { code }),
      ]);
    } catch { return fail(409, "already_redeemed", "You already used an invite code."); }
    return json({ coins: 0, gems: REDEEM_GEMS });
  }
  if (p === "/v1/referral/progress" && m === "POST") {
    const b = await body(req, 1024);
    if (b.milestone !== "chapter1") return fail(400, "bad_milestone", "milestone must be chapter1.");
    const ref = await db.prepare("select inviter_id, chapter1_at from referrals where invitee_id = ?").bind(me.id).first();
    if (!ref) return fail(404, "not_invited", "This player was not invited.");
    if (ref.chapter1_at) return json({ created: false });
    // A test player finishing chapter 1 earns its inviter nothing.
    if (me.is_test === 1) {
      await db.prepare("update referrals set chapter1_at = ? where invitee_id = ? and chapter1_at is null").bind(now(), me.id).run();
      return json({ created: false, reason: "test_account" });
    }
    // Not seen yet: the game asks again after the next mission (it stops only on 200 and 404), so nothing is lost.
    if (!await sawChapter1(db, me.id, me.created_at)) return fail(409, "not_ready", "Keep playing, this is checked again after the next mission.");
    const { created, first } = await payChapter1(db, ref.inviter_id, me.id);
    return json({ created, ...(!created && first ? { reason: "inviter_cap" } : {}) });
  }
  if (p === "/v1/referral/claim" && m === "POST") {
    const b = await body(req, 1024);
    const r = await db.prepare("select id, invitee_id, coins, gems, claimed_at from referral_rewards where id = ? and inviter_id = ?").bind(String(b.id || ""), me.id).first();
    if (!r) return fail(404, "not_found", "No such reward.");
    // The amounts are in the repeat too, so a game that lost the first answer can still learn them.
    const claimed = () => json({ error: { code: "already_claimed", message: "This reward was already claimed." }, code: "already_claimed", coins: r.coins, gems: r.gems }, 409);
    if (r.claimed_at) return claimed();
    const t = now();
    const upd = await db.prepare("update referral_rewards set claimed_at = ? where id = ? and claimed_at is null").bind(t, r.id).run();
    if (upd.meta.changes !== 1) return claimed();
    await db.batch([
      db.prepare("insert into referral_ledger (at, kind, user_id, other_id, coins, gems) values (?, 'invite_reward', ?, ?, ?, ?)").bind(t, me.id, r.invitee_id, r.coins, r.gems),
      serverEvent(db, me.id, "referral_claim", { reward: r.id }),
    ]);
    return json({ coins: r.coins, gems: r.gems });
  }

  // ---------- in-app purchases (Dropolis 1.1, see purchases.js) ----------
  if (p === "/v1/purchases/verify" && m === "POST") {
    // Per player limit (sixth audit L6): free guest tokens must not burn the Google quota. 10 a minute is far above a
    // real restore (one call per owned purchase).
    if (env.VERIFY_LIMIT && !(await env.VERIFY_LIMIT.limit({ key: `verify:${me.id}` })).success) return json({ error: "rate_limited" }, 429);
    return verifyPurchase(req, env, me, { json, readBody: body });
  }
  if (p === "/v1/purchases" && m === "GET") return listPurchases(env, me, { json });

  // ---------- in-game feedback (Dropolis 1.1, see feedback.js) ----------
  if (p === "/v1/feedback" && m === "POST") return sendFeedback(req, env, me, { json, fail, readBody: body });
  if (p === "/v1/feedback" && m === "GET") return listFeedback(env, me, { json }, formatOf(url) >= 2);
  let fs;
  if ((fs = /^\/v1\/feedback\/([0-9a-f-]{36})\/seen$/.exec(p)) && m === "POST") return seenFeedback(env, me, fs[1], { json, fail });

  // Heartbeat every 5 minutes while the game is open: counted in the Durable Object, never written to D1.
  if (p === "/v1/presence" && m === "POST") {
    await env.PRESENCE.get(env.PRESENCE.idFromName("global")).fetch("https://presence/beat", { method: "POST", body: me.id });
    return json({ ok: true });
  }

  return fail(404, "not_found", "Unknown route.");
}

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const url = new URL(req.url);
    if (env.LIMIT && url.pathname !== "/health" && url.pathname !== "/v1/online") {
      const { success } = await env.LIMIT.limit({ key: req.headers.get("CF-Connecting-IP") || "ip" });
      if (!success) return fail(429, "rate_limited", "Too many requests, slow down.");
    }
    try { return await route(req, env, url); }
    catch (e) {
      if (e.status) return fail(e.status, e.message, e.message);
      console.error("dropolis_error", e?.message);
      return fail(500, "server_error", "Something went wrong.");
    }
  },
};

// Players online: one row per player, refreshed by the heartbeat; counted over the last 6 minutes.
// Also the hourly job runner (no cron: the account's free plan has no cron slot left, owner keeps the free plan): a
// heartbeat makes sure an alarm is set; the alarm acknowledges Android purchases whose acknowledge failed (sixth audit
// L5) and sets the next one an hour later. With no players online no alarm is needed (no new purchases either).
// Only the default handler and Durable Object classes may be exported from this entry module: workerd refuses any
// other export (eighth audit A8-1: a plain `export const` made the Worker fail to start).
const JOB_EVERY_MS = 3600e3;
export class Presence {
  static JOB_EVERY_MS = JOB_EVERY_MS;
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.sql = ctx.storage.sql;
    this.sql.exec("create table if not exists p (id text primary key, seen integer not null)");
  }
  async fetch(req) {
    const t = Math.floor(Date.now() / 1000);
    if (new URL(req.url).pathname === "/beat") {
      this.sql.exec("insert into p (id, seen) values (?, ?) on conflict (id) do update set seen = excluded.seen", await req.text(), t);
      if ((await this.ctx.storage.getAlarm()) == null) await this.ctx.storage.setAlarm(Date.now() + JOB_EVERY_MS);
      return new Response("ok");
    }
    this.sql.exec("delete from p where seen < ?", t - 3600);
    const n = this.sql.exec("select count(*) as n from p where seen >= ?", t - 360).one().n;
    return Response.json({ online: n, at: new Date().toISOString() });
  }
  async alarm() {
    try { await retryAcknowledgements(this.env); } catch (e) { console.error("ack_job", e?.message); }
    // keep going only while players are around (seen in the last hour)
    const recent = this.sql.exec("select count(*) as n from p where seen >= ?", Math.floor(Date.now() / 1000) - 3600).one().n;
    if (recent > 0) await this.ctx.storage.setAlarm(Date.now() + JOB_EVERY_MS);
  }
}
