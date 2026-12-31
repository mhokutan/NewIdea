// PromoVote API (Cloudflare Worker + D1). Used by the iOS and Android apps, later by the website.
// Public reads: feed, explore, profiles. Signed in: onboarding, follow, vote, save, report, block, delete account.
// Payments (version 2) arrive from Apple App Store Server Notifications and Google Play RTDN (Pub/Sub push).
import { ageOn, birthdayToday } from "./age.js";
import { asksForSomething } from "./gift-words.js";
import { Hono } from "hono";
import { collectStoreStats } from "./stats.js";
import { runCron } from "./cron.js";
import { collectReviews } from "./reviews.js";
import { collectStoreInfo } from "./store-info.js";
import { mountChains, countChains } from "./chains.js";
import { mountPush, sendRacePush } from "./push.js";
import { mountReports } from "./report-queue.js";
import { mountFeedback, deleteFeedbackOf, cleanOldFeedback } from "./feedback.js";
import { cors } from "hono/cors";
import { MEDIA_EXT, checkBeforeRead, checkImageUpload, logRejectedUpload } from "./media.js";
import { createAuth } from "./auth.js";
import { markTestUser, isTestRequest, isRobotEmail, cleanVersion, parseVersions, promovoteRealUsers } from "./real-users.js";
import { officeActivity } from "./office-activity.js";
import { cleanVideo } from "./mp4.js";

const app = new Hono();
const LANGS = ["en", "es", "tr", "pt", "de", "fr"];
// Creator categories (expert review 2026-10-07). Local opens in Explore once there are 20 local creators.
const CATEGORIES = ["games", "apps", "streams", "videos", "shops", "brands", "local"];
const KIND_BY_CATEGORY = { games: "game_dev", apps: "app_maker", streams: "streamer", videos: "short_video", shops: "shop", brands: "brand", local: "local_business" };
const CTA_KINDS = ["website", "app_store", "google_play", "steam", "itch", "shop", "etsy", "watch", "watch_live", "notify"];
// Names and bios may not pose as PromoVote staff (impersonation is the most common scam on new platforms).
const STAFF_NAME = /\b(promo ?vote|admin(istrator)?|moderator|official support|support team|trust (and|&) safety)\b/i;
const HANDLE_RE = /^[a-z][a-z0-9_]{2,23}$/;
const TERMS_VERSION = "2026-10-07";
const now = () => new Date().toISOString();
const today = () => now().slice(0, 10);
const uuid = () => crypto.randomUUID();
const json = (s) => { try { return s ? JSON.parse(s) : null; } catch { return null; } };

// ------------------------------------------------------------------ setup
// Slow network for the Mac test rounds (R10): only when the Worker runs with the TEST_DELAY_MS var, which exists only
// in local dev (`npx wrangler dev --var TEST_DELAY_MS:3000`). Never set in wrangler.jsonc or on the live Worker.
app.use("/v1/*", async (c, next) => {
  const ms = Number(c.env?.TEST_DELAY_MS);
  if (Number.isFinite(ms) && ms > 0) await new Promise((r) => setTimeout(r, Math.min(ms, 15000)));
  await next();
});
app.use("*", async (c, next) => {
  await next();
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Referrer-Policy", "no-referrer");
  c.header("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  c.header("X-Frame-Options", "DENY");
  if (!c.res.headers.get("Cache-Control")) c.header("Cache-Control", "no-store");
});
app.use("*", cors({
  // Local development (DEV_LOG_OTP=1 in .dev.vars) also allows localhost so the app's web build can be tested.
  origin: (o, c) => (o === "https://promovote.com" || (c.env.DEV_LOG_OTP === "1" && /^http:\/\/localhost:\d+$/.test(o || "")) ? o : null),
  credentials: true,
  allowHeaders: ["Content-Type", "Authorization", "X-Feedback-Device", "X-PromoVote-Test"],
  allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
}));

// Store notifications. Version 1 sells nothing, so they are acknowledged and ignored. They must answer 2xx:
// Pub/Sub retries every unacknowledged push forever (a 404 here caused about 1,500 retries an hour on 2026-10-07).
// Registered before the write limit so Google's retries never get a 429. No database work.
app.post("/v1/webhooks/google", (c) => c.body(null, 204));
app.post("/v1/webhooks/apple", (c) => c.body(null, 200));

// Writes: small JSON bodies only, and a per IP rate limit (Workers Rate Limiting binding WRITE_LIMIT).
app.use("/v1/*", async (c, next) => {
  if (c.req.method === "GET" || c.req.method === "OPTIONS") return next();
  // Photo, video and poster uploads check their own (larger) limits in the route.
  if (c.req.path !== "/v1/me/media" && c.req.path !== "/v1/admin/ingest" && !(c.req.path === "/v1/admin/promos" && adminOk(c)) && !/^\/v1\/me\/promos\/[^/]+\/(video|poster)$/.test(c.req.path)) {
    // A chunked body has no Content-Length and could skip the size check, so it is refused.
    // Requests without a body (taps like save or claim) still pass.
    if (/chunked/i.test(c.req.header("Transfer-Encoding") || "")) return c.json({ error: { code: "length_required", message: "Content-Length required." } }, 411);
    if (+(c.req.header("Content-Length") || 0) > 16384) return c.json({ error: { code: "too_large", message: "Request too large." } }, 413);
  }
  if (c.env.WRITE_LIMIT) {
    // Events (views, taps) get their own bucket so watching never blocks a call, but a script cannot flood writes.
    const ip = c.req.header("CF-Connecting-IP") || "unknown";
    const { success } = await c.env.WRITE_LIMIT.limit({ key: c.req.path.startsWith("/v1/events/") ? `ev:${ip}` : ip });
    if (!success) return c.json({ error: { code: "rate_limited", message: "Too many requests. Wait a minute." } }, 429);
  }
  return next();
});

function sendCodeFor(env) {
  return async (email, otp) => {
    if (env.REVIEW_EMAIL && email === env.REVIEW_EMAIL) return; // fixed code, nothing to send
    if (env.EMAIL) {
      await env.EMAIL.send({
        from: { email: "login@promovote.com", name: "PromoVote" },
        to: email,
        subject: `${otp} is your PromoVote code`,
        text: `Your PromoVote sign in code is ${otp}\n\nIt expires in 10 minutes. If you did not ask for it, you can ignore this email.\n\nPromoVote, promovote.com`,
        html: `<p>Your PromoVote sign in code is</p><p style="font-size:28px;font-weight:700;letter-spacing:4px">${otp}</p><p>It expires in 10 minutes. If you did not ask for it, you can ignore this email.</p><p>PromoVote, promovote.com</p>`,
      });
      return;
    }
    if (env.DEV_LOG_OTP === "1") { console.log(`[dev] OTP for ${email}: ${otp}`); return; }
    throw new Error("Email sending is not configured");
  };
}

function authFor(c) {
  let auth = c.get("auth");
  if (!auth) { auth = createAuth(c.env, sendCodeFor(c.env)); c.set("auth", auth); }
  return auth;
}
// Until email sending is enabled, email codes only work for the app review account.
app.post("/api/auth/email-otp/send-verification-otp", async (c) => {
  if (!c.env.EMAIL && c.env.DEV_LOG_OTP !== "1") {
    const body = await c.req.raw.clone().json().catch(() => ({}));
    const email = String(body?.email || "").trim().toLowerCase();
    if (!c.env.REVIEW_EMAIL || email !== c.env.REVIEW_EMAIL) {
      return c.json({ code: "EMAIL_LOGIN_SOON", message: "Email sign in is not open yet. Please continue with Apple or Google." }, 403);
    }
  }
  return authFor(c).handler(c.req.raw);
});
app.on(["GET", "POST"], "/api/auth/*", (c) => authFor(c).handler(c.req.raw));

// Cancels a pending account deletion for this user (see viewer). Returns true when something was cancelled. The
// profile check costs nothing; an account without a profile needs one small query.
// Only a session made AFTER the delete request counts (a new sign in); deleting ends every session that existed.
async function cancelPendingDeletion(db, userId, profile, sessionCreatedAt) {
  // Any profile status: a pending request is cancelled even when the profile is active (audit 2026-12-17: a sign in
  // that began before the delete and wrote its session after it), only the profile row needs pending_deletion.
  const pending = await db.prepare("select max(created_at) as at from data_requests where user_id = ? and kind = 'delete_account' and status = 'pending'").bind(userId).first();
  const requestedAt = pending?.at || (profile && profile.status === "pending_deletion" ? profile.deletion_requested_at : null);
  if (!requestedAt) return false;
  const signedInAt = sessionCreatedAt ? new Date(sessionCreatedAt).getTime() : NaN;
  if (!(signedInAt > new Date(requestedAt).getTime())) return false;
  const stmts = [db.prepare("update data_requests set status = 'cancelled' where user_id = ? and kind = 'delete_account' and status = 'pending'").bind(userId)];
  if (profile && profile.status === "pending_deletion") stmts.push(db.prepare("update profiles set status = 'active', deletion_requested_at = null, updated_at = ? where id = ?").bind(now(), profile.id));
  await db.batch(stmts);
  return true;
}

// Loads the signed in user, their private row and profile. Returns null for guests.
async function viewer(c) {
  if (c.get("viewer") !== undefined) return c.get("viewer");
  const s = await authFor(c).api.getSession({ headers: c.req.raw.headers });
  let v = null;
  if (s?.user) {
    const db = c.env.DB;
    const [priv, profile] = await db.batch([
      db.prepare("select * from account_private where user_id = ?").bind(s.user.id),
      db.prepare("select * from profiles where owner_user_id = ?").bind(s.user.id),
    ]);
    v = { user: s.user, priv: priv.results[0] || null, profile: profile.results[0] || null };
    // Test builds and headless browsers mark the account as a test account (never back to 0), docs/gercek-kullanici.md.
    await markTestUser(db, c.req.raw, s.user.id, s.user.email);
    // Audit 2026-12-17 M-A: the delete text promises "sign in again within 30 days to keep it". Deleting ends every
    // session, so a request with a session means the person signed in again: the pending delete is cancelled (the
    // data_requests row stays as 'cancelled') and a profile waiting for deletion is active again. Accounts with and
    // without a profile alike.
    if (await cancelPendingDeletion(db, s.user.id, v.profile, s.session?.createdAt)) {
      if (v.profile) v.profile = { ...v.profile, status: "active", deletion_requested_at: null };
    }
  }
  c.set("viewer", v);
  return v;
}
const fail = (c, status, code, message) => c.json({ error: { code, message } }, status);

// Requires a finished account. Optional type check ('scout' or 'creator').
async function requireProfile(c, type) {
  const v = await viewer(c);
  if (!v) return [null, fail(c, 401, "auth_required", "Sign in first.")];
  if (!v.profile) return [null, fail(c, 403, "onboarding_required", "Finish creating your profile first.")];
  if (v.profile.status !== "active") return [null, fail(c, 403, "account_inactive", "This account is not active.")];
  if (type && v.profile.type !== type) {
    const msg = type === "scout" ? "Only scout accounts can do this." : "Only creator accounts can do this.";
    return [null, fail(c, 403, `${type}_only`, msg)];
  }
  return [v, null];
}

const langOf = (c) => {
  const l = (c.req.query("lang") || "").slice(0, 2).toLowerCase();
  return LANGS.includes(l) ? l : "en";
};
const pick = (map, lang, fallback) => (map && (map[lang] || map.en)) || fallback;

// ------------------------------------------------------------------ shapes
const PROMO_SELECT = `
  select pr.id, pr.slug, pr.lang, pr.title, pr.description, pr.i18n, pr.cta_kind, pr.cta_url, pr.live_at,
         (exists (select 1 from perks k where k.creator_profile_id = pr.creator_profile_id and k.status = 'active' and k.ends_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now') and (k.stock_left is null or k.stock_left > 0))) as has_perk,
         pr.public_view_bucket, pr.is_pinned, pr.ai_generated, d.ai_persona,
         (select count(*) from saves sv where sv.promo_id = pr.id) as save_count,
         v.mp4_url, v.webm_url, v.poster_url, v.stream_uid, v.duration_ms, v.width, v.height,
         p.handle, p.display_name, p.avatar_url, p.i18n as p_i18n, p.is_verified,
         d.category, d.release_status, d.android_status, d.ios_status, d.founder_owned,
         (select group_concat(tag, ' ') from (select tag from promo_hashtags h where h.promo_id = pr.id order by position)) as tags,
         (select l.canonical_url from profile_links l where l.profile_id = pr.creator_profile_id and l.platform = 'google_play' and l.safety_status = 'safe' order by l.position limit 1) as play_url
  from promos pr
  join profiles p on p.id = pr.creator_profile_id
  join creator_details d on d.profile_id = p.id
  left join promo_videos v on v.promo_id = pr.id and v.label = 'A'
  where pr.status = 'live' and p.status = 'active'`;

// Outbound links carry utm tags so creators see PromoVote traffic in their own analytics.
// Store links stay untouched (Apple and Google use their own campaign parameters).
const NO_UTM = /(^|\.)(apps\.apple\.com|play\.google\.com|store\.steampowered\.com|steamcommunity\.com)$/;
function withUtm(raw, campaign) {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || NO_UTM.test(u.hostname) || u.searchParams.has("utm_source")) return raw;
    u.searchParams.set("utm_source", "promovote");
    u.searchParams.set("utm_medium", "referral");
    if (campaign) u.searchParams.set("utm_campaign", campaign);
    return u.toString();
  } catch { return raw; }
}
// Which link platforms can back each main button type (first match in the creator's link order wins).
const CTA_PLATFORMS = {
  website: ["website"], app_store: ["app_store"], google_play: ["google_play"], steam: ["steam"], itch: ["itch"],
  shop: ["shopify", "amazon", "etsy", "website"], etsy: ["etsy"], watch: ["youtube", "tiktok", "instagram"],
  watch_live: ["twitch", "kick", "youtube"], notify: [],
};

// The kinds promos.cta_kind can hold (migration 0002). Steam, itch and live stream buttons are stored as the closest
// one; the address behind the button stays the creator's own link.
const CTA_STORED = new Set(["app_store", "google_play", "shop", "etsy", "watch", "website", "notify"]);
// The button the creator picked, from the stored kind and the link behind it (sent back unchanged, it finds the same link).
const pickedCta = (kind, platform) => (kind === "website" && (platform === "steam" || platform === "itch") ? platform : kind === "watch" && (platform === "twitch" || platform === "kick") ? "watch_live" : kind);
const storedCta = (kind) => (CTA_STORED.has(kind) ? kind : kind === "steam" || kind === "itch" ? "website" : kind === "watch_live" ? "watch" : null);

function promoOut(r, lang) {
  const i = json(r.i18n) || {};
  const pi = json(r.p_i18n) || {};
  return {
    id: r.id,
    slug: r.slug,
    lang: r.lang,
    title: pick(i.title, lang, r.title),
    description: pick(i.desc, lang, r.description),
    tags: r.tags ? r.tags.split(" ") : [],
    video: {
      mp4: r.mp4_url, webm: r.webm_url, poster: r.poster_url,
      hls: r.stream_uid ? `https://videodelivery.net/${r.stream_uid}/manifest/video.m3u8` : null,
      durationMs: r.duration_ms, width: r.width, height: r.height,
    },
    cta: r.cta_kind ? { kind: r.cta_kind, url: r.cta_url ? withUtm(r.cta_url, r.slug) : r.cta_url } : null,
    // App Store or "notify" promos of creators who are on Google Play: Android viewers get the Play button instead.
    ctaAndroid: (r.cta_kind === "app_store" || r.cta_kind === "notify") && r.play_url ? { kind: "google_play", url: r.play_url } : null,
    hasPerk: !!r.has_perk,
    views: r.public_view_bucket,
    saves: r.save_count || 0, // neutral count (our "likes"); never the call split, which would bias calls
    pinned: !!r.is_pinned,
    // Shown as "Made with AI". Promos of virtual creators always carry it.
    aiGenerated: !!r.ai_generated || !!r.ai_persona,
    liveAt: r.live_at,
    creator: {
      handle: r.handle, name: r.display_name, avatar: r.avatar_url, mono: pi.mono || null,
      kind: pick(pi.kind, lang, null), category: r.category, verified: !!r.is_verified,
      releaseStatus: r.release_status, androidStatus: r.android_status, iosStatus: r.ios_status,
      founderOwned: !!r.founder_owned, aiPersona: !!r.ai_persona,
    },
  };
}

// ------------------------------------------------------------------ public reads
// Health: database reachable, last run of each job, and "stale" when a job is late (hourly resolve > 2 h, daily > 26 h).
app.get("/health", async (c) => {
  try {
    const { results } = await c.env.DB.prepare("select name, ran_at from job_runs where name not like 'streaks:%'").all();
    const jobs = Object.fromEntries(results.map((r) => [r.name, r.ran_at]));
    const age = (k) => (jobs[k] ? Date.now() - new Date(jobs[k]).getTime() : Infinity);
    const stale = [age("resolve_calls") > 2 * 3600e3 && "resolve_calls", age("daily") > 26 * 3600e3 && "daily"].filter(Boolean);
    return c.json({ ok: true, time: now(), jobs, stale });
  } catch (e) {
    console.error("health_failed", e?.message);
    return c.json({ ok: false, time: now(), error: "database_unavailable" }, 500);
  }
});

// Live promos. The app runs the fair rotation per viewer (same rules as the website) until it moves server side.
app.get("/v1/feed", async (c) => {
  const lang = langOf(c);
  const { results } = await c.env.DB.prepare(PROMO_SELECT + " order by pr.live_at desc limit 300").all();
  c.header("Cache-Control", "public, max-age=60");
  return c.json({ promos: results.map((r) => promoOut(r, lang)) });
});

// Home tabs. new: latest first. featured: team picks (never paid). top: last 7 days of valid views from
// signed in viewers only (guest device ids are free to fake, so they never rank; boosted views never count)
// plus 3 points per valid "will blow up" call. A promo needs at least
// TOP_MIN_VIEWS weighted views to show up, so the tab stays honestly empty until real data exists (docs/04).
const TOP_MIN_VIEWS = 50;
const CHARTS_GOAL = 20; // scouts calling in the last 7 days before Charts feel alive
app.get("/v1/home", async (c) => {
  const lang = langOf(c);
  const tab = c.req.query("tab");
  const db = c.env.DB;
  let rows;
  if (tab === "following") {
    // Promos from creators the viewer follows, newest first. No ranking, no Boost (founder request 2026-10-07).
    const [v, err] = await requireProfile(c);
    if (err) return err;
    ({ results: rows } = await db.prepare(PROMO_SELECT + ` and pr.creator_profile_id in (select creator_profile_id from follows where follower_profile_id = ?1)
      and pr.creator_profile_id not in (select blocked_profile_id from blocks where blocker_profile_id = ?1) order by pr.live_at desc limit 50`).bind(v.profile.id).all());
    return c.json({ tab, promos: rows.map((r) => promoOut(r, lang)) });
  } else if (tab === "new") {
    ({ results: rows } = await db.prepare(PROMO_SELECT + " order by pr.live_at desc limit 50").all());
  } else if (tab === "featured") {
    ({ results: rows } = await db.prepare(PROMO_SELECT + " and pr.featured_at is not null order by pr.featured_at desc, pr.live_at desc limit 30").all());
  } else if (tab === "top") {
    // Charts open only when enough scouts call promos this week (one gate for the list and the progress card).
    const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
    const sc = await db.prepare("select count(distinct scout_profile_id) as n from calls where created_at >= ?").bind(weekAgo).first();
    if ((sc?.n || 0) < CHARTS_GOAL) {
      c.header("Cache-Control", "public, max-age=60");
      return c.json({ tab, promos: [], progress: { scouts: sc?.n || 0, goal: CHARTS_GOAL } });
    }
    const since = new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10);
    const { results: scores } = await db.prepare(
      `select promo_id, count(*) as views from view_events
       where day >= ? and is_boost = 0 and is_guest = 0 group by promo_id having views >= ?`,
    ).bind(since, TOP_MIN_VIEWS).all();
    if (!scores.length) {
      rows = [];
    } else {
      const { results: votes } = await db.prepare(
        `select promo_id, count(*) as n from calls where is_valid = 1 and choice = 'will_blow_up' and created_at >= ? group by promo_id`,
      ).bind(since).all();
      const voteMap = Object.fromEntries(votes.map((v) => [v.promo_id, v.n]));
      const score = Object.fromEntries(scores.map((s) => [s.promo_id, s.views + 3 * (voteMap[s.promo_id] || 0)]));
      const ids = Object.keys(score);
      // json_each keeps this to one bound parameter (D1 allows at most 100).
      const { results } = await db.prepare(PROMO_SELECT + " and pr.id in (select value from json_each(?))").bind(JSON.stringify(ids)).all();
      rows = results.sort((a, b) => score[b.id] - score[a.id]).slice(0, 50);
    }
  } else {
    return fail(c, 400, "bad_tab", "Use tab=following, new, top or featured.");
  }
  let progress;
  if (tab === "top") {
    const since = new Date(Date.now() - 7 * 864e5).toISOString();
    const r = await db.prepare("select count(distinct scout_profile_id) as n from calls where created_at >= ?").bind(since).first();
    progress = { scouts: r?.n || 0, goal: CHARTS_GOAL };
  }
  c.header("Cache-Control", "public, max-age=60");
  return c.json({ tab, promos: rows.map((r) => promoOut(r, lang)), progress });
});

// Today's Drop: the same 7 promos for everyone today (per language), picked fairly across creators.
// Viewer language first, then English; game promos lead so a first session opens on a trailer.
const DROP_SIZE = 7;
const DROP_POOL = 21;
export const dropPool = (env) => {
  const n = Number(env?.DROP_POOL);
  return Number.isInteger(n) && n >= DROP_SIZE && n <= DROP_POOL ? n : DROP_POOL;
};
function seeded(seed) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
app.get("/v1/drop", async (c) => {
  const lang = langOf(c);
  const day = today();
  const { results } = await c.env.DB.prepare(PROMO_SELECT + " order by pr.live_at desc limit 300").all();
  // Each promo gets its own random rank for the day (hash of day, language and promo id), so adding a new
  // promo never reshuffles the rest and the drop stays the same all day.
  // Same drop for everyone (CEO 2026-12-21, beta): the Worker var DROP_POOL (default DROP_POOL, 21) set to 7 gives
  // every viewer the same 7 promos of the day, so calls gather on the same promos and can be scored. The rank then
  // leaves the language out of the seed and the pick.
  const pool = dropPool(c.env);
  const same = pool <= DROP_SIZE;
  const rank = same ? (r) => seeded(`${day}:${r.id}`)() : (r) => seeded(`${day}:${lang}:${r.id}`)();
  // In the same drop the pick ignores the viewer's language (English first for everyone); titles and texts are still
  // shown in the viewer's language by promoOut.
  const pickLang = same ? "en" : lang;
  const langRank = (r) => (r.lang === pickLang ? 0 : r.lang === "en" ? 1 : 2);
  const byCreator = new Map();
  for (const r of [...results].sort((a, b) => rank(a) - rank(b))) {
    if (!byCreator.has(r.handle)) byCreator.set(r.handle, []);
    byCreator.get(r.handle).push(r);
  }
  const lists = [...byCreator.values()].map((l) => l.sort((a, b) => langRank(a) - langRank(b)))
    .sort((a, b) => (a[0].category === "games" ? 0 : 1) - (b[0].category === "games" ? 0 : 1) || langRank(a[0]) - langRank(b[0]));
  // Round robin across creators, viewer language and English only. The app takes the first 7 the viewer has
  // not called yet, so a pool of up to DROP_POOL keeps tomorrow's drop fresh for returning scouts.
  const out = [];
  for (let i = 0; out.length < pool && lists.some((l) => l[i]); i++) {
    for (const l of lists) if (l[i] && out.length < pool && langRank(l[i]) < 2) out.push(l[i]);
  }
  c.header("Cache-Control", "public, max-age=300");
  return c.json({ day, size: DROP_SIZE, promos: out.map((r) => promoOut(r, lang)) });
});

app.get("/v1/promos/:id", async (c) => {
  const r = await c.env.DB.prepare(PROMO_SELECT + " and (pr.id = ?1 or pr.slug = ?1)").bind(c.req.param("id")).first();
  if (!r) return fail(c, 404, "not_found", "Promo not found.");
  return c.json({ promo: promoOut(r, langOf(c)) });
});

// Search, category and hashtag filters. q matches titles, descriptions, creator names and hashtags.
app.get("/v1/explore", async (c) => {
  const lang = langOf(c);
  const q = (c.req.query("q") || "").trim().toLowerCase().replace(/#/g, "").slice(0, 60);
  const cat = c.req.query("cat");
  const tag = (c.req.query("tag") || "").toLowerCase().replace(/#/g, "").slice(0, 30);
  let sql = PROMO_SELECT;
  const args = [];
  if (CATEGORIES.includes(cat)) { sql += " and d.category = ?"; args.push(cat); }
  if (tag) { sql += " and exists (select 1 from promo_hashtags h where h.promo_id = pr.id and h.tag = ?)"; args.push(tag); }
  for (const w of q.split(/\s+/).filter(Boolean).slice(0, 5)) {
    const like = `%${w.replace(/[%_\\]/g, "\\$&")}%`;
    sql += ` and (lower(pr.title) like ? escape '\\' or lower(coalesce(pr.description, '')) like ? escape '\\' or lower(coalesce(pr.i18n, '')) like ? escape '\\'
              or lower(p.display_name) like ? escape '\\' or exists (select 1 from promo_hashtags h where h.promo_id = pr.id and h.tag like ? escape '\\'))`;
    args.push(like, like, like, like, like);
  }
  // Viewer language first, then English, then the rest (same rule as the drop and the feed).
  const { results } = await c.env.DB.prepare(sql + " order by (pr.lang = ?) desc, (pr.lang = 'en') desc, pr.live_at desc limit 100").bind(...args, lang).all();
  return c.json({ promos: results.map((r) => promoOut(r, lang)) });
});

app.get("/v1/hashtags", async (c) => {
  const { results } = await c.env.DB.prepare(
    "select tag, use_count from hashtags where blocked = 0 and use_count > 0 order by use_count desc, tag limit 30",
  ).all();
  c.header("Cache-Control", "public, max-age=300");
  return c.json({ hashtags: results.map((r) => ({ tag: r.tag, count: r.use_count })) });
});

app.get("/v1/creators", async (c) => {
  const lang = langOf(c);
  const cat = c.req.query("cat");
  const args = [];
  let sql = `select p.handle, p.display_name, p.avatar_url, p.i18n, p.is_verified, p.follower_count, d.category
             from profiles p join creator_details d on d.profile_id = p.id where p.status = 'active'
             and exists (select 1 from promos x where x.creator_profile_id = p.id and x.status = 'live')`;
  if (CATEGORIES.includes(cat)) { sql += " and d.category = ?"; args.push(cat); }
  const { results } = await c.env.DB.prepare(sql + " order by p.follower_count desc, p.created_at limit 50").bind(...args).all();
  return c.json({
    creators: results.map((r) => {
      const i = json(r.i18n) || {};
      return { handle: r.handle, name: r.display_name, avatar: r.avatar_url, mono: i.mono || null, kind: pick(i.kind, lang, null), category: r.category, verified: !!r.is_verified };
    }),
  });
});

// Charts open when real vote and view data exists (docs/04). Until then the list is empty on purpose.
app.get("/v1/charts", async (c) => {
  const kind = ["day", "week", "month"].includes(c.req.query("period")) ? c.req.query("period") : "week";
  const row = await c.env.DB.prepare("select max(period) as period from rankings where period_kind = ? and scope = 'promo'").bind(kind).first();
  if (!row?.period) return c.json({ period: null, items: [], open: false });
  const { results } = await c.env.DB.prepare(
    "select rank, entity_id, score, metric, category from rankings where period_kind = ? and period = ? and scope = 'promo' order by metric, category, rank",
  ).bind(kind, row.period).all();
  return c.json({ period: row.period, items: results, open: true });
});

app.get("/v1/profiles/:handle", async (c) => {
  const lang = langOf(c);
  const handle = c.req.param("handle").toLowerCase().replace(/^@/, "");
  const db = c.env.DB;
  const p = await db.prepare(
    `select p.*, s.show_follower_count, s.show_view_counts, s.show_calls, d.kind, d.category, d.release_status, d.android_status, d.ios_status, d.founder_owned, d.founding_creator, d.primary_cta, d.ai_persona
     from profiles p left join profile_settings s on s.profile_id = p.id left join creator_details d on d.profile_id = p.id
     where p.handle = ? and p.status = 'active'`,
  ).bind(handle).first();
  if (!p) return fail(c, 404, "not_found", "Profile not found.");
  const i = json(p.i18n) || {};
  const out = {
    handle: p.handle, type: p.type, name: p.display_name,
    bio: pick(i.bio, lang, p.bio), avatar: p.avatar_url, banner: p.banner_url, mono: i.mono || null,
    verified: !!p.is_verified, createdAt: p.created_at,
  };
  if (p.type === "creator") {
    const [links, promos, counts, views] = await db.batch([
      db.prepare("select platform, canonical_url, label from profile_links where profile_id = ? and safety_status = 'safe' order by position").bind(p.id),
      db.prepare(PROMO_SELECT + " and pr.creator_profile_id = ? order by pr.is_pinned desc, (pr.lang = ?) desc, (pr.lang = 'en') desc, pr.live_at desc limit 60").bind(p.id, lang),
      // Profile stats row (founder request 2026-10-07): neutral totals only, never the Will blow up split.
      db.prepare(`select (select count(*) from saves s join promos pr on pr.id = s.promo_id where pr.creator_profile_id = ?1 and pr.status = 'live') as saves,
        (select count(*) from calls ca join promos pr on pr.id = ca.promo_id where pr.creator_profile_id = ?1 and pr.status = 'live' and ca.is_valid = 1) as calls,
        (select count(*) from promos where creator_profile_id = ?1 and status = 'live') as promos`).bind(p.id),
      db.prepare("select promo_id, count(*) as n from view_events where is_boost = 0 and is_guest = 0 and promo_id in (select id from promos where creator_profile_id = ? and status = 'live') group by promo_id").bind(p.id),
    ]);
    const st = counts.results[0] || {};
    const viewMap = Object.fromEntries(views.results.map((x) => [x.promo_id, x.n]));
    Object.assign(out, {
      kind: pick(i.kind, lang, p.kind), category: p.category,
      releaseStatus: p.release_status, androidStatus: p.android_status, iosStatus: p.ios_status,
      founderOwned: !!p.founder_owned, foundingCreator: !!p.founding_creator, aiPersona: !!p.ai_persona,
      followers: p.show_follower_count !== 0 ? p.follower_count : null,
      stats: { followers: p.show_follower_count !== 0 ? p.follower_count : null, saves: st.saves || 0, calls: st.calls || 0, promos: st.promos || 0 },
      newCreator: p.follower_count < 10,
      links: links.results.map((l) => ({ platform: l.platform, url: withUtm(l.canonical_url, "profile"), label: l.label })),
      primaryCta: (() => {
        if (!p.primary_cta) return null;
        if (p.primary_cta === "notify") return { kind: "notify", url: null };
        const l = links.results.find((x) => (CTA_PLATFORMS[p.primary_cta] || []).includes(x.platform));
        return l ? { kind: p.primary_cta, url: withUtm(l.canonical_url, "profile") } : null;
      })(),
      promos: promos.results.map((r) => ({ ...promoOut(r, lang), views: p.show_view_counts === 0 ? null : viewMap[r.id] || 0 })),
    });
  } else {
    const st = await db.prepare("select scout_score, level, called_it_count from scout_stats where profile_id = ?").bind(p.id).first();
    out.stats = st ? { score: st.scout_score, level: st.level, calledIt: st.called_it_count } : null;
  }
  const v = await viewer(c);
  if (v?.profile) {
    const f = await db.prepare("select 1 from follows where follower_profile_id = ? and creator_profile_id = ?").bind(v.profile.id, p.id).first();
    out.viewer = { following: !!f, isMe: v.profile.id === p.id };
  }
  return c.json({ profile: out });
});

app.get("/v1/handles/:handle", async (c) => {
  const h = c.req.param("handle").toLowerCase();
  if (!HANDLE_RE.test(h) || h.includes("__") || h.endsWith("_")) return c.json({ handle: h, available: false, reason: "format" });
  const db = c.env.DB;
  const [taken, reserved, held] = await db.batch([
    db.prepare("select 1 from profiles where handle = ?").bind(h),
    db.prepare("select 1 from reserved_handles where handle = ?").bind(h),
    db.prepare("select 1 from handle_history where old_handle = ? and hold_until > ?").bind(h, now()),
  ]);
  const reason = taken.results.length ? "taken" : reserved.results.length ? "reserved" : held.results.length ? "held" : null;
  return c.json({ handle: h, available: !reason, reason });
});

// ------------------------------------------------------------------ account
app.get("/v1/me", async (c) => {
  const v = await viewer(c);
  if (!v) return fail(c, 401, "auth_required", "Sign in first.");
  return c.json({
    user: { id: v.user.id, email: v.user.email, emailVerified: !!v.user.emailVerified, name: v.user.name || null },
    account: v.priv && { type: v.priv.account_type, language: v.priv.language, country: v.priv.country_code, perkEmails: !!v.priv.perk_email_opt_in, followEmails: !!v.priv.follow_email_opt_in },
    profile: v.profile && { handle: v.profile.handle, name: v.profile.display_name, bio: v.profile.bio, type: v.profile.type, status: v.profile.status, avatar: v.profile.avatar_url, interests: json(v.profile.interests) || [] },
    needsOnboarding: !v.profile,
  });
});

// Creates the private row and the profile. Asks the full birth date but keeps only the year (docs/03 6.1).
app.post("/v1/onboarding", async (c) => {
  const v = await viewer(c);
  if (!v) return fail(c, 401, "auth_required", "Sign in first.");
  if (v.profile) return fail(c, 409, "already_onboarded", "Your profile already exists.");
  const b = await c.req.json().catch(() => ({}));
  const type = b.accountType;
  if (!["scout", "creator"].includes(type)) return fail(c, 400, "bad_account_type", "Choose scout or creator.");
  if (b.acceptTerms !== true) return fail(c, 400, "terms_required", "Please accept the Terms and Community Guidelines.");
  const dob = new Date(Date.UTC(+b.birthYear, +b.birthMonth - 1, +b.birthDay));
  if (Number.isNaN(dob.getTime()) || +b.birthYear < 1900) return fail(c, 400, "bad_birth_date", "Enter a valid birth date.");
  const age = ageOn(dob, birthdayToday(b.today, Date.now()));
  if (age < 18) {
    // No email is kept for under 18 sign ups (docs/03 6.1).
    await c.env.DB.prepare('delete from "user" where id = ?').bind(v.user.id).run();
    return fail(c, 403, "under_18", "PromoVote is for people 18 and older.");
  }
  const handle = String(b.handle || "").toLowerCase();
  if (!HANDLE_RE.test(handle) || handle.includes("__") || handle.endsWith("_")) return fail(c, 400, "bad_handle", "Handles use 3 to 24 lowercase letters, numbers or _ and start with a letter.");
  const name = String(b.displayName || "").trim().slice(0, 80);
  if (!name) return fail(c, 400, "bad_name", "Enter a display name.");
  if (STAFF_NAME.test(name)) return fail(c, 400, "reserved_name", "That name looks like PromoVote staff. Please choose another.");
  const lang = LANGS.includes(b.language) ? b.language : "en";
  const country = /^[A-Z]{2}$/.test(b.country || "") ? b.country : (c.req.raw.cf?.country || null);
  let category = null, kind = null;
  if (type === "creator") {
    category = CATEGORIES.includes(b.category) ? b.category : null;
    if (!category) return fail(c, 400, "bad_category", "Choose a category.");
    kind = KIND_BY_CATEGORY[category];
  }
  // The rest of the profile comes in the same request, so nobody ends up with a half empty page.
  // Builds up to 8 send only the basics; they still work (and finish the page in Edit profile).
  const legacy = b.bio === undefined && b.links === undefined && b.interests === undefined;
  const bio = typeof b.bio === "string" ? b.bio.trim().slice(0, type === "creator" ? 300 : 160) : "";
  if (!legacy && type === "creator" && bio.length < 20) return fail(c, 400, "bio_required", "Tell scouts what you make in at least 20 characters.");
  if (bio && STAFF_NAME.test(bio)) return fail(c, 400, "reserved_name", "Your bio cannot say you are PromoVote staff.");
  if (bio && BIO_LINKS.test(bio)) return fail(c, 400, "bio_links", "Links go in the links section, not the bio.");
  const interests = Array.isArray(b.interests) ? [...new Set(b.interests.filter((x) => CATEGORIES.includes(x)))].slice(0, 7) : [];
  if (!legacy && type === "scout" && !interests.length) return fail(c, 400, "interests_required", "Pick at least one thing you like.");
  let links = [], secondary = [], primaryCta = null;
  const releaseStatus = b.releaseStatus === "soon" ? "soon" : "live";
  if (type === "creator") {
    const checked = validateLinks(b.links || []);
    if (checked.error) return fail(c, 400, checked.code, checked.error);
    links = checked.rows;
    if (!legacy && !links.length) return fail(c, 400, "link_required", "Add at least one link: your website, store or channel.");
    secondary = Array.isArray(b.secondaryCategories) ? [...new Set(b.secondaryCategories.filter((x) => CATEGORIES.includes(x) && x !== category))].slice(0, 2) : [];
    if (b.primaryCta != null) {
      if (!CTA_KINDS.includes(b.primaryCta)) return fail(c, 400, "bad_cta", "Unknown button type.");
      primaryCta = b.primaryCta;
    }
  }
  const db = c.env.DB;
  const blocked = await db.batch([
    db.prepare("select 1 from profiles where handle = ?").bind(handle),
    db.prepare("select 1 from reserved_handles where handle = ?").bind(handle),
  ]);
  if (blocked.some((r) => r.results.length)) return fail(c, 409, "handle_unavailable", "That handle is not available.");
  const pid = uuid(), t = now();
  const stmts = [
    db.prepare(`insert into account_private (user_id, account_type, birth_year, age_confirmed_at, country_code, language, terms_accepted_at, terms_version)
                values (?, ?, ?, ?, ?, ?, ?, ?)`).bind(v.user.id, type, dob.getUTCFullYear(), t, country, lang, t, TERMS_VERSION),
    db.prepare("insert into profiles (id, owner_user_id, type, handle, display_name, bio, interests) values (?, ?, ?, ?, ?, ?, ?)").bind(pid, v.user.id, type, handle, name, bio || null, interests.length ? JSON.stringify(interests) : null),
    db.prepare("insert into profile_settings (profile_id) values (?)").bind(pid),
  ];
  if (type === "scout") stmts.push(db.prepare("insert into scout_stats (profile_id) values (?)").bind(pid));
  else {
    stmts.push(db.prepare("insert into creator_details (profile_id, kind, category, secondary_categories, primary_cta, release_status) values (?, ?, ?, ?, ?, ?)")
      .bind(pid, kind, category, JSON.stringify(secondary), primaryCta, releaseStatus));
    for (const r of links) {
      stmts.push(db.prepare("insert into profile_links (id, profile_id, platform, url_input, canonical_url, label, position, safety_status, last_scanned_at) values (?, ?, ?, ?, ?, ?, ?, 'safe', ?)")
        .bind(uuid(), pid, r.platform, r.url, r.url, r.label, r.position, t));
    }
  }
  try {
    await db.batch(stmts);
  } catch (e) {
    if (String(e).includes("UNIQUE")) return fail(c, 409, "handle_unavailable", "That handle is not available.");
    throw e;
  }
  return c.json({ ok: true, handle }, 201);
});

app.patch("/v1/me", async (c) => {
  const [v, err] = await requireProfile(c);
  if (err) return err;
  const b = await c.req.json().catch(() => ({}));
  const db = c.env.DB;
  const stmts = [];
  if (typeof b.displayName === "string") {
    const name = b.displayName.trim().slice(0, 80);
    if (!name) return fail(c, 400, "bad_name", "Enter a display name.");
    if (STAFF_NAME.test(name) && !v.profile.is_verified) return fail(c, 400, "reserved_name", "That name looks like PromoVote staff. Please choose another.");
    stmts.push(db.prepare("update profiles set display_name = ?, updated_at = ? where id = ?").bind(name, now(), v.profile.id));
  }
  if (typeof b.bio === "string") {
    const bio = b.bio.trim().slice(0, 600);
    if (STAFF_NAME.test(bio)) return fail(c, 400, "reserved_name", "Your bio cannot say you are PromoVote staff.");
    if (BIO_LINKS.test(bio)) return fail(c, 400, "bio_links", "Links go in the links section, not the bio.");
    stmts.push(db.prepare("update profiles set bio = ?, updated_at = ? where id = ?").bind(bio || null, now(), v.profile.id));
  }
  if (v.profile.type === "creator") {
    if (b.category !== undefined) {
      if (!CATEGORIES.includes(b.category)) return fail(c, 400, "bad_category", "Choose a category.");
      stmts.push(db.prepare("update creator_details set category = ?, kind = ?, updated_at = ? where profile_id = ?").bind(b.category, KIND_BY_CATEGORY[b.category], now(), v.profile.id));
    }
    if (Array.isArray(b.secondaryCategories)) {
      const sec = [...new Set(b.secondaryCategories.filter((x) => CATEGORIES.includes(x) && x !== b.category))].slice(0, 2);
      stmts.push(db.prepare("update creator_details set secondary_categories = ? where profile_id = ?").bind(JSON.stringify(sec), v.profile.id));
    }
    if (b.primaryCta !== undefined) {
      if (b.primaryCta !== null && !CTA_KINDS.includes(b.primaryCta)) return fail(c, 400, "bad_cta", "Unknown button type.");
      stmts.push(db.prepare("update creator_details set primary_cta = ? where profile_id = ?").bind(b.primaryCta, v.profile.id));
    }
    if (["live", "soon"].includes(b.releaseStatus)) stmts.push(db.prepare("update creator_details set release_status = ? where profile_id = ?").bind(b.releaseStatus, v.profile.id));
  }
  if (Array.isArray(b.interests)) {
    const list = [...new Set(b.interests.filter((x) => CATEGORIES.includes(x)))].slice(0, 7);
    stmts.push(db.prepare("update profiles set interests = ?, updated_at = ? where id = ?").bind(list.length ? JSON.stringify(list) : null, now(), v.profile.id));
  }
  if (LANGS.includes(b.language)) stmts.push(db.prepare("update account_private set language = ?, updated_at = ? where user_id = ?").bind(b.language, now(), v.user.id));
  if (typeof b.perkEmails === "boolean") stmts.push(db.prepare("update account_private set perk_email_opt_in = ? where user_id = ?").bind(+b.perkEmails, v.user.id));
  if (typeof b.followEmails === "boolean") stmts.push(db.prepare("update account_private set follow_email_opt_in = ? where user_id = ?").bind(+b.followEmails, v.user.id));
  if (stmts.length) await db.batch(stmts);
  return c.json({ ok: true });
});

// ------------------------------------------------------------------ profile links
// Up to 8 links. https only, no URL shorteners or link-in-bio pages, platform detected from the host.
// Known platforms and plain websites pass basic checks; a URL safety scan is added before user uploads open.
const LINK_HOSTS = [
  ["youtube", /(^|\.)(youtube\.com|youtu\.be)$/], ["twitch", /(^|\.)twitch\.tv$/], ["kick", /(^|\.)kick\.com$/],
  ["tiktok", /(^|\.)tiktok\.com$/], ["instagram", /(^|\.)instagram\.com$/], ["x", /(^|\.)(x\.com|twitter\.com)$/],
  ["steam", /(^|\.)(store\.steampowered\.com|steamcommunity\.com)$/], ["app_store", /(^|\.)apps\.apple\.com$/],
  ["google_play", /(^|\.)play\.google\.com$/], ["etsy", /(^|\.)etsy\.com$/], ["discord", /(^|\.)(discord\.gg|discord\.com)$/],
  ["itch", /(^|\.)itch\.io$/], ["amazon", /(^|\.)amazon\.(com|co\.uk|de|fr|it|es|ca|com\.mx|com\.br|co\.jp|in|com\.tr|nl|se|pl|com\.au)$/], ["shopify", /(^|\.)myshopify\.com$/],
  ["google_maps", /^(maps\.google\.com|www\.google\.com|maps\.app\.goo\.gl)$/],
];
const BAD_HOSTS = /(^|\.)(bit\.ly|tinyurl\.com|t\.co|goo\.gl|ow\.ly|is\.gd|buff\.ly|rebrand\.ly|cutt\.ly|shorturl\.at|linktr\.ee|beacons\.ai|lnk\.bio|taplink\.cc|linkin\.bio)$/;
function checkLink(raw) {
  let u;
  try { u = new URL(String(raw || "").trim()); } catch { return { error: "Enter a full link that starts with https://" }; }
  if (u.protocol !== "https:") return { error: "Links must start with https://" };
  const host = u.hostname.toLowerCase();
  if (/^[\d.]+$/.test(host) || host.includes(":") || !host.includes(".")) return { error: "Use a normal website address." };
  if (BAD_HOSTS.test(host) && !/^maps\.app\.goo\.gl$/.test(host)) return { error: "Short links and link-in-bio pages are not allowed. Add each link directly." };
  if (u.username || u.password) return { error: "Use a normal website address." };
  u.hash = "";
  const platform = (LINK_HOSTS.find(([, re]) => re.test(host)) || ["website"])[0];
  return { platform, url: u.toString().slice(0, 500) };
}
// Validates a list of {url, label}: up to 8, https, no shorteners, labels may not name another platform.
function validateLinks(raw) {
  const list = Array.isArray(raw) ? raw.slice(0, 9) : null;
  if (!list) return { code: "bad_links", error: "Send a list of links." };
  if (list.length > 8) return { code: "too_many_links", error: "You can add up to 8 links." };
  const rows = [];
  for (const [i, l] of list.entries()) {
    const r = checkLink(l?.url);
    if (r.error) return { code: "bad_link", error: `${r.error} (${String(l?.url || "").slice(0, 60)})` };
    const label = l?.label ? String(l.label).trim().slice(0, 40) : null;
    const PLATFORM_WORDS = /(app ?store|google ?play|steam|youtube|twitch|kick|tiktok|instagram|etsy|amazon|discord|itch|shopify|maps)/i;
    if (label && PLATFORM_WORDS.test(label) && !new RegExp(r.platform.replace("_", " ?"), "i").test(label.replace(/\s/g, " "))) {
      return { code: "bad_label", error: `The label "${label}" names a different platform than the link.` };
    }
    if (rows.some((x) => x.url === r.url)) continue;
    rows.push({ ...r, label, position: rows.length });
  }
  return { rows };
}
const BIO_LINKS = /https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|app|gg|ly)\b/i;

app.put("/v1/me/links", async (c) => {
  const [v, err] = await requireProfile(c, "creator");
  if (err) return err;
  const b = await c.req.json().catch(() => ({}));
  const checked = validateLinks(b.links);
  if (checked.error) return fail(c, 400, checked.code, checked.error);
  const rows = checked.rows;
  const db = c.env.DB, t = now();
  // A link a moderator blocked or flagged keeps that status when saved again (no laundering by re-saving).
  const { results: prev } = await db.prepare("select canonical_url, safety_status, click_count from profile_links where profile_id = ?").bind(v.profile.id).all();
  const prevBy = Object.fromEntries(prev.map((p) => [p.canonical_url, p]));
  // A URL our team blocked on any profile stays blocked everywhere, and blocked rows are never deleted.
  const blocked = rows.length ? await db.prepare("select canonical_url from profile_links where safety_status = 'blocked' and canonical_url in (select value from json_each(?)) limit 1").bind(JSON.stringify(rows.map((r) => r.url))).first() : null;
  if (blocked) return fail(c, 400, "link_blocked", "One of these links was removed by our team and cannot be added again.");
  await db.batch([
    db.prepare("delete from profile_links where profile_id = ? and safety_status != 'blocked'").bind(v.profile.id),
    ...rows.map((r) => db.prepare(
      "insert into profile_links (id, profile_id, platform, url_input, canonical_url, label, position, safety_status, last_scanned_at, click_count) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(uuid(), v.profile.id, r.platform, r.url, r.url, r.label, r.position, prevBy[r.url]?.safety_status || "safe", t, prevBy[r.url]?.click_count || 0)),
  ]);
  return c.json({ ok: true, links: rows.map((r) => ({ platform: r.platform, url: r.url, label: r.label })) });
});

// ------------------------------------------------------------------ media (avatar, banner) on R2
// The app resizes before upload (avatar 512 px, banner 1500 x 500). Served from api.promovote.com/media/...
// Moderation: shown right away; reports and the admin queue can remove it (image classifier comes with uploads).
app.post("/v1/me/media", async (c) => {
  const [v, err] = await requireProfile(c);
  if (err) return err;
  if (!c.env.MEDIA) return fail(c, 503, "media_unavailable", "Photo upload is not available yet.");
  const kind = c.req.query("kind");
  const header = c.req.header("Content-Type") || "";
  const declared = +(c.req.header("Content-Length") || 0) || 0;
  // A declared size over the limit is refused before reading; otherwise the real size counts (chunked bodies have no length).
  const pre = checkBeforeRead({ kind, declared });
  const body = pre.ok ? await c.req.arrayBuffer() : null;
  const res = pre.ok ? checkImageUpload({ kind, declared, body }) : pre;
  if (!res.ok) {
    logRejectedUpload("me/media", { kind, header, declared, body, reason: res.reason });
    return fail(c, res.status, res.code, res.message);
  }
  const type = res.type;
  const id = uuid();
  const key = `profiles/${v.profile.id}/${kind}-${id}.${MEDIA_EXT[type]}`;
  await c.env.MEDIA.put(key, body, { httpMetadata: { contentType: type, cacheControl: "public, max-age=31536000, immutable" } });
  const url = `${c.env.API_URL || "https://api.promovote.com"}/media/${key}`;
  const db = c.env.DB;
  const old = await db.prepare(`select ${kind === "avatar" ? "avatar_url" : "banner_url"} as u from profiles where id = ?`).bind(v.profile.id).first();
  await db.batch([
    db.prepare("insert into media_assets (id, owner_user_id, kind, r2_key, public_url, bytes, mime, moderation_status) values (?, ?, ?, ?, ?, ?, ?, 'approved')").bind(id, v.user.id, kind, key, url, body.byteLength, type),
    db.prepare(`update profiles set ${kind === "avatar" ? "avatar_url" : "banner_url"} = ?, ${kind === "avatar" ? "avatar_media_id" : "banner_media_id"} = ?, updated_at = ? where id = ?`).bind(url, id, now(), v.profile.id),
  ]);
  // Remove the previous file we stored (curated founder media on promovote.com is left alone).
  const prefix = `${c.env.API_URL || "https://api.promovote.com"}/media/`;
  if (old?.u && old.u.startsWith(prefix)) await c.env.MEDIA.delete(old.u.slice(prefix.length)).catch(() => {});
  return c.json({ ok: true, url }, 201);
});
// Daily founder videos go to R2 under daily/<date>/<name>.(mp4|jpg). Writer: scripts/daily_ingest.py, which sets a fresh
// random Worker secret INGEST_TOKEN before each run and a new random one after it (the cloud token has no R2 access).
const DAILY_KEY = /^daily\/\d{4}-\d{2}-\d{2}\/[a-z0-9-]{1,60}\.(mp4|jpg)$/;
app.put("/v1/admin/ingest", async (c) => {
  const tok = c.env.INGEST_TOKEN || "";
  const got = c.req.header("X-Ingest-Token") || "";
  if (tok.length < 32 || !timingSafeEqualStr(got, tok)) return c.json({ error: { code: "unauthorized" } }, 401);
  if (!c.env.MEDIA) return c.json({ error: { code: "no_storage" } }, 503);
  const key = c.req.query("key") || "";
  if (!DAILY_KEY.test(key)) return c.json({ error: { code: "bad_key" } }, 400);
  const len = +(c.req.header("Content-Length") || 0);
  if (!len || len > 80 * 1024 * 1024) return c.json({ error: { code: "bad_size" } }, 413);
  const type = key.endsWith(".mp4") ? "video/mp4" : "image/jpeg";
  await c.env.MEDIA.put(key, c.req.raw.body, { httpMetadata: { contentType: type } });
  return c.json({ ok: true, url: `https://api.promovote.com/media/${key}` }, 201);
});
function timingSafeEqualStr(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
app.get("/media/*", async (c) => {
  if (!c.env.MEDIA) return c.notFound();
  const key = c.req.path.slice("/media/".length);
  const isProfile = /^profiles\/[a-f0-9-]{36}\/(avatar|banner)-[a-f0-9-]{36}\.(jpg|png|webp)$/.test(key);
  const isPromo = /^promos\/[a-f0-9-]{36}\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.(mp4|jpg)$/.test(key);
  // Daily founder videos (2026-11-17): public promo clips made by our own video session, see scripts/daily_ingest.py.
  const isDaily = DAILY_KEY.test(key);
  if (!isProfile && !isPromo && !isDaily) return c.notFound();
  let cache = "public, max-age=31536000, immutable";
  if (isProfile) {
    // A profile picture is served only while its profile is active: asking for deletion hides it at once, coming back
    // within 30 days shows it again. One day in a browser's own cache, so an old copy does not live for a year.
    const active = await c.env.DB.prepare("select 1 from profiles where id = ? and status = 'active'").bind(key.split("/")[1]).first();
    if (!active) return c.json({ error: { code: "not_found", message: "Not found." } }, 404, { "Cache-Control": "no-store" });
    cache = "public, max-age=86400";
  }
  if (isPromo) {
    const promoId = key.split("/")[2];
    const live = await c.env.DB.prepare("select 1 from promos pr join profiles p on p.id = pr.creator_profile_id where pr.id = ? and pr.status = 'live' and p.status = 'active'").bind(promoId).first();
    if (!live) {
      const exp = +(c.req.query("exp") || 0), sig = c.req.query("sig") || "";
      if (!exp || exp < Date.now() / 1000 || sig !== (await mediaSig(c.env, key, exp))) return c.notFound();
      cache = "private, no-store";
    }
  }
  // Videos need byte ranges (Safari and the app player seek with them).
  const range = c.req.header("Range");
  const obj = await c.env.MEDIA.get(key, range ? { range: c.req.raw.headers } : undefined);
  if (!obj) return c.notFound();
  const headers = { "Content-Type": obj.httpMetadata?.contentType || "application/octet-stream", "Cache-Control": cache, "X-Content-Type-Options": "nosniff", "Accept-Ranges": "bytes" };
  if (range && obj.range) {
    const start = obj.range.offset ?? 0;
    const len = obj.range.length ?? (obj.size - start);
    return new Response(obj.body, { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${start + len - 1}/${obj.size}`, "Content-Length": String(len) } });
  }
  return new Response(obj.body, { headers: { ...headers, "Content-Length": String(obj.size) } });
});

// ------------------------------------------------------------------ perks (gifts)
// A creator offers one active gift at a time (v1): a shared code, a discount or a beta invite.
// RULE: claiming a perk never depends on calls, follows, saves or watch time. Any signed in person can claim it.
// The claim handler below reads only the perk and the claimer's user id; do not add votes or follows to it.
// Codes are stored encrypted (AES-GCM, key derived from BETTER_AUTH_SECRET).
const PERK_KINDS = ["code", "discount", "beta_invite"];
async function perkKey(env) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.BETTER_AUTH_SECRET || (() => { throw new Error("BETTER_AUTH_SECRET missing"); })()), "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new TextEncoder().encode("promovote-perks"), info: new Uint8Array() }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
const b64 = (u8) => btoa(String.fromCharCode(...u8));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function sealCode(env, code) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await perkKey(env), new TextEncoder().encode(code)));
  return `${b64(iv)}.${b64(ct)}`;
}
async function openCode(env, sealed) {
  if (sealed.startsWith("plain:")) return sealed.slice(6); // founder seed codes that are public anyway
  const [iv, ct] = sealed.split(".");
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, await perkKey(env), unb64(ct)));
}
const perkOut = (k) => ({
  id: k.id, kind: k.kind, title: k.title, description: k.description, redeemUrl: k.redeem_url,
  endsAt: k.ends_at, stockLeft: k.stock_left, status: k.status,
});

app.post("/v1/me/perks", async (c) => {
  const [v, err] = await requireProfile(c, "creator");
  if (err) return err;
  const b = await c.req.json().catch(() => ({}));
  const title = String(b.title || "").trim();
  if (title.length < 3 || title.length > 60) return fail(c, 400, "bad_title", "Title must be 3 to 60 characters.");
  const kind = PERK_KINDS.includes(b.kind) ? b.kind : "code";
  const code = String(b.code || "").trim();
  if (code.length < 2 || code.length > 64) return fail(c, 400, "bad_code", "Enter the code people will use (2 to 64 characters).");
  const description = b.description ? String(b.description).trim().slice(0, 200) : null;
  // Gifts can never ask for anything in return, in the title or the description.
  if (asksForSomething(title, description)) return fail(c, 400, "no_conditions", "Gifts cannot ask for votes, follows, likes, reviews or shares.");
  if (STAFF_NAME.test(`${title} ${description || ""}`)) return fail(c, 400, "reserved_name", "Gifts cannot say they come from PromoVote staff.");
  // Only creators with a live promo (or verified) can offer gifts, so a brand new account cannot post a fake one.
  if (!v.profile.is_verified) {
    const live = await c.env.DB.prepare("select 1 from promos where creator_profile_id = ? and status = 'live' limit 1").bind(v.profile.id).first();
    if (!live) return fail(c, 403, "gift_needs_promo", "Gifts open after your first promo is live.");
  }
  let redeem = null;
  if (b.redeemUrl) { const r = checkLink(b.redeemUrl); if (r.error) return fail(c, 400, "bad_link", r.error); redeem = r.url; }
  const days = Math.max(1, Math.min(90, Math.floor(+b.days || 30)));
  const stock = b.stock ? Math.max(1, Math.min(10000, Math.floor(+b.stock))) : null;
  const db = c.env.DB, id = uuid(), t = now();
  const ends = new Date(Date.now() + days * 864e5).toISOString();
  await db.batch([
    db.prepare("update perks set status = 'ended' where creator_profile_id = ? and status = 'active'").bind(v.profile.id),
    db.prepare(`insert into perks (id, creator_profile_id, kind, mode, title, description, redeem_url, stock_total, stock_left, starts_at, ends_at, status)
                values (?, ?, ?, 'shared', ?, ?, ?, ?, ?, ?, ?, 'active')`).bind(id, v.profile.id, kind, title, description, redeem, stock, stock, t, ends),
    db.prepare("insert into perk_codes (id, perk_id, code_encrypted) values (?, ?, ?)").bind(uuid(), id, await sealCode(c.env, code)),
  ]);
  return c.json({ ok: true, id }, 201);
});

app.delete("/v1/me/perks/:id", async (c) => {
  const [v, err] = await requireProfile(c, "creator");
  if (err) return err;
  await c.env.DB.prepare("update perks set status = 'ended' where id = ? and creator_profile_id = ?").bind(c.req.param("id"), v.profile.id).run();
  return c.json({ ok: true });
});

// The active gift of a creator, public (no code).
app.get("/v1/creators/:handle/perk", async (c) => {
  const k = await c.env.DB.prepare(
    `select k.* from perks k join profiles p on p.id = k.creator_profile_id where p.handle = ? and p.status = 'active' and k.status = 'active'
     and k.ends_at > ? and (k.stock_left is null or k.stock_left > 0) order by k.created_at desc limit 1`,
  ).bind(c.req.param("handle").toLowerCase(), now()).first();
  return c.json({ perk: k ? perkOut(k) : null });
});

// Claim: needs a signed in account, nothing else (see RULE above).
app.post("/v1/perks/:id/claim", async (c) => {
  const [v, err] = await requireProfile(c);
  if (err) return err;
  const db = c.env.DB, id = c.req.param("id");
  const k = await db.prepare("select k.* from perks k join profiles p on p.id = k.creator_profile_id and p.status = 'active' where k.id = ? and k.status = 'active' and k.ends_at > ?").bind(id, now()).first();
  if (!k) return fail(c, 404, "perk_ended", "This gift has ended.");
  // Claim and stock in one transaction: the claim is written only while something is left, and the stock goes down only
  // for the claim this very request wrote (its time carries random digits, so two taps in one millisecond differ). Two
  // taps at once use one unit, an empty stock never answers with the code, a failure in between changes nothing.
  const at = now().replace("Z", String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, "0") + "Z");
  await db.batch([
    db.prepare("insert or ignore into perk_claims (perk_id, user_id, claimed_at) select ?1, ?2, ?3 where exists (select 1 from perks where id = ?1 and (stock_left is null or stock_left > 0))").bind(id, v.user.id, at),
    db.prepare("update perks set stock_left = stock_left - 1 where id = ?1 and stock_left > 0 and exists (select 1 from perk_claims where perk_id = ?1 and user_id = ?2 and claimed_at = ?3)").bind(id, v.user.id, at),
  ]);
  if (!(await db.prepare("select 1 from perk_claims where perk_id = ? and user_id = ?").bind(id, v.user.id).first())) return fail(c, 410, "perk_gone", "All gifts have been claimed.");
  const code = await db.prepare("select code_encrypted from perk_codes where perk_id = ? limit 1").bind(id).first();
  return c.json({ ok: true, perk: perkOut(k), code: code ? await openCode(c.env, code.code_encrypted) : null });
});

// Wallet: gifts this person claimed (with codes). Creators also get their own gifts with claim counts.
app.get("/v1/me/perks", async (c) => {
  const v = await viewer(c);
  if (!v) return fail(c, 401, "auth_required", "Sign in first.");
  const db = c.env.DB;
  const { results: claimed } = await db.prepare(
    `select k.*, p.handle, p.display_name, p.avatar_url, cl.claimed_at, pc.code_encrypted from perk_claims cl
     join perks k on k.id = cl.perk_id join profiles p on p.id = k.creator_profile_id
     left join perk_codes pc on pc.perk_id = k.id where cl.user_id = ? order by cl.claimed_at desc limit 100`,
  ).bind(v.user.id).all();
  const wallet = [];
  for (const r of claimed) wallet.push({ ...perkOut(r), creator: { handle: r.handle, name: r.display_name, avatar: r.avatar_url }, claimedAt: r.claimed_at?.replace(/(\.\d{3})\d+Z$/, "$1Z"), code: r.code_encrypted ? await openCode(c.env, r.code_encrypted) : null });
  let own = [];
  if (v.profile?.type === "creator") {
    const { results } = await db.prepare("select k.*, (select count(*) from perk_claims cl where cl.perk_id = k.id) as claims from perks k where k.creator_profile_id = ? order by k.created_at desc limit 20").bind(v.profile.id).all();
    own = results.map((k) => ({ ...perkOut(k), claims: k.claims }));
  }
  c.header("Cache-Control", "no-store");
  return c.json({ wallet, own });
});

// ------------------------------------------------------------------ own profile summaries
// Scout: Scout Score (reputation only, no cash value), level, open calls with their result date, saved, following.
app.get("/v1/me/scout", async (c) => {
  const [v, err] = await requireProfile(c, "scout");
  if (err) return err;
  const lang = langOf(c), db = c.env.DB;
  const [stats, open, done, saved, following, recent, week] = await db.batch([
    db.prepare("select * from scout_stats where profile_id = ?").bind(v.profile.id),
    db.prepare(PROMO_SELECT.replace("select pr.id,", "select ca.choice as call_choice, ca.created_at as call_at, ca.voter_ordinal as call_rank, pr.id,").replace("from promos pr", "from calls ca join promos pr on pr.id = ca.promo_id") + " and ca.scout_profile_id = ? and ca.outcome = 'pending' order by ca.created_at desc limit 50").bind(v.profile.id),
    db.prepare("select count(*) as n, sum(outcome = 'correct') as right, sum(is_called_it) as called_it from calls where scout_profile_id = ? and outcome in ('correct', 'incorrect')").bind(v.profile.id),
    db.prepare(PROMO_SELECT.replace("from promos pr", "from saves sv join promos pr on pr.id = sv.promo_id") + " and sv.scout_profile_id = ? order by sv.created_at desc limit 60").bind(v.profile.id),
    db.prepare("select p.handle, p.display_name, p.avatar_url, p.i18n from follows f join profiles p on p.id = f.creator_profile_id where f.follower_profile_id = ? and p.status = 'active' order by f.created_at desc limit 100").bind(v.profile.id),
    db.prepare(PROMO_SELECT.replace("select pr.id,", "select ca.choice as call_choice, ca.outcome as call_outcome, ca.score_delta as call_delta, ca.resolved_at as call_resolved, pr.id,").replace("from promos pr", "from calls ca join promos pr on pr.id = ca.promo_id") + " and ca.scout_profile_id = ? and ca.outcome in ('correct', 'incorrect', 'void') order by ca.resolved_at desc limit 20").bind(v.profile.id),
    db.prepare("select count(distinct substr(created_at, 1, 10)) as days from calls where scout_profile_id = ? and created_at >= ?").bind(v.profile.id, weekStart(new Date()).toISOString()),
  ]);
  const st = stats.results[0] || { scout_score: 0, level: 1, current_streak_weeks: 0 };
  const d = done.results[0] || {};
  c.header("Cache-Control", "no-store");
  return c.json({
    score: st.scout_score, level: st.level, nextLevelAt: nextLevelAt(st.level), streakWeeks: st.current_streak_weeks,
    streak: { weeks: st.current_streak_weeks || 0, best: st.best_streak_weeks || 0, freezes: st.freezes_available || 0, daysThisWeek: week.results[0]?.days || 0, daysNeeded: STREAK_DAYS },
    resolved: d.n || 0, right: d.right || 0, calledIt: d.called_it || 0,
    open: open.results.map((r) => ({ promo: promoOut(r, lang), choice: r.call_choice, rank: r.call_rank, resolvesAt: new Date(new Date(r.call_at).getTime() + CALL_DAYS * 864e5).toISOString(), finalBy: new Date(new Date(r.call_at).getTime() + RESOLVE_MAX_DAYS * 864e5).toISOString() })),
    accuracy: d.n ? Math.round((100 * (d.right || 0)) / d.n) : null,
    results: recent.results.map((r) => ({ promo: promoOut(r, lang), choice: r.call_choice, outcome: r.call_outcome, points: r.call_delta || 0, resolvedAt: r.call_resolved })),
    saved: saved.results.map((r) => promoOut(r, lang)),
    following: following.results.map((r) => ({ handle: r.handle, name: r.display_name, avatar: r.avatar_url, mono: (json(r.i18n) || {}).mono || null })),
  });
});

// Creator studio: setup checklist, links, promos and free stats (7 and 28 days). Delivery numbers stay free forever.
// Activity (founder request 2026-10-07, like the TikTok and Instagram inbox). Built from existing rows, nothing stored.
// Scouts: call results and new promos from followed creators. Creators: weekly totals only, never who followed or saved.
// Creators mark their own promo as made or changed with AI (founder request 2026-10-08). The upload form will ask
// the same question when uploads open. Promos of virtual creators are always labeled.
app.patch("/v1/me/promos/:id", async (c) => {
  const [v, err] = await requireProfile(c, "creator");
  if (err) return err;
  const b = await c.req.json().catch(() => ({}));
  if (typeof b.aiGenerated !== "boolean") return fail(c, 400, "bad_request", "Send aiGenerated true or false.");
  // Drafts and fixable rejected uploads can also change their title, description, language and main button before they
  // are sent again. The language and the button move only when the app sends them (older apps do not).
  if (["title", "description", "lang", "ctaKind"].some((k) => b[k] !== undefined)) {
    const title = String(b.title ?? "").trim().replace(/\s+/g, " ");
    if (title.length < 3 || title.length > 60) return fail(c, 400, "bad_title", "Title must be 3 to 60 characters.");
    if (STAFF_NAME.test(title)) return fail(c, 400, "bad_title", "Titles cannot pose as PromoVote.");
    const description = b.description == null ? null : String(b.description).trim().slice(0, 280) || null;
    if (description && STAFF_NAME.test(description)) return fail(c, 400, "bad_title", "Descriptions cannot pose as PromoVote.");
    const cta = b.ctaKind === undefined ? undefined : await mainButton(c.env.DB, v.profile.id, b.ctaKind);
    if (cta === null) return fail(c, 400, "cta_link_missing", "Add that link to your profile first.");
    const u = await c.env.DB.prepare(`update promos set title = ?, description = ?, ai_generated = ?, updated_at = ?${LANGS.includes(b.lang) ? ", lang = ?" : ""}${cta ? ", cta_kind = ?, cta_url = ?, cta_safety_status = ?" : ""} where id = ? and creator_profile_id = ? and (status = 'draft' or (status = 'rejected' and fix_allowed = 1))`)
      .bind(title, description, b.aiGenerated ? 1 : 0, now(), ...(LANGS.includes(b.lang) ? [b.lang] : []), ...(cta ? [cta.ctaKind, cta.ctaUrl, cta.ctaUrl ? "safe" : "pending"] : []), c.req.param("id"), v.profile.id).run();
    if (!u.meta.changes) return fail(c, 409, "not_editable", "This promo can no longer be changed.");
    return c.json({ ok: true, aiGenerated: b.aiGenerated });
  }
  const r = await c.env.DB.prepare("update promos set ai_generated = ? where id = ? and creator_profile_id = ?").bind(b.aiGenerated ? 1 : 0, c.req.param("id"), v.profile.id).run();
  if (!r.meta.changes) return fail(c, 404, "not_found", "Promo not found.");
  return c.json({ ok: true, aiGenerated: b.aiGenerated });
});

// ------------------------------------------------------------------ creator uploads (founder decision 2026-10-16)
// Flow: create a draft -> upload the video (and an optional poster) -> submit -> our review queue -> live.
// Limits (docs/04 section 4.1): 10 to 30 s, 10 uploads in 30 days (5 in the first 30 days of the account).
// The phone compresses to 720p H.264 before upload; the Worker only checks size, type bytes and the declared length.
const UPLOAD_MAX_BYTES = 50 * 1024 * 1024;
const UPLOAD_MIN_MS = 10000, UPLOAD_MAX_MS = 30500;
const POSTER_MAX_BYTES = 1024 * 1024;
const VIDEO_TYPES = { "video/mp4": "mp4", "video/quicktime": "mp4" };
const mediaBase = (c) => `${c.env.API_URL || "https://api.promovote.com"}/media/`;
const slugify = (t) => String(t).toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 40) || "promo";

// Main button: the kind the creator chose, backed by their first safe matching profile link. Null: no such link.
async function mainButton(db, profileId, kind) {
  const plats = Object.hasOwn(CTA_PLATFORMS, kind ?? "") ? CTA_PLATFORMS[kind] : null;
  if (!plats) return { ctaKind: null, ctaUrl: null };
  if (!plats.length) return { ctaKind: storedCta(kind), ctaUrl: null };
  const link = await db.prepare(`select canonical_url from profile_links where profile_id = ? and safety_status = 'safe' and platform in (${plats.map(() => "?").join(",")}) order by position limit 1`).bind(profileId, ...plats).first();
  return link ? { ctaKind: storedCta(kind), ctaUrl: link.canonical_url } : null;
}

async function uploadQuota(db, profile) {
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const used = (await db.prepare("select count(*) n from promos where creator_profile_id = ? and created_at >= ? and submitted_at is not null").bind(profile.id, since).first()).n;
  const young = Date.parse(profile.created_at || "") > Date.now() - 30 * 864e5;
  const limit = young ? 5 : 10;
  return { used, limit, left: Math.max(0, limit - used) };
}

app.get("/v1/me/promos", async (c) => {
  const [v, err] = await requireProfile(c, "creator");
  if (err) return err;
  const db = c.env.DB;
  const { results } = await db.prepare(`select pr.id, pr.title, pr.description, pr.lang, pr.status, pr.cta_kind, pr.ai_generated, pr.rejection_note, pr.fix_allowed,
      (select l.platform from profile_links l where l.profile_id = pr.creator_profile_id and l.canonical_url = pr.cta_url order by l.position limit 1) as cta_platform,
      pr.created_at, pr.submitted_at, pr.live_at, v.mp4_url, v.poster_url, v.duration_ms
    from promos pr left join promo_videos v on v.promo_id = pr.id and v.label = 'A'
    where pr.creator_profile_id = ? and pr.status != 'removed' order by pr.created_at desc limit 50`).bind(v.profile.id).all();
  return c.json({
    quota: await uploadQuota(db, v.profile),
    promos: results.map((r) => ({ id: r.id, title: r.title, description: r.description, lang: r.lang, status: r.status, ctaKind: pickedCta(r.cta_kind, r.cta_platform), aiGenerated: !!r.ai_generated,
      rejectionNote: r.rejection_note, canFix: r.status === "draft" || (r.status === "rejected" && !!r.fix_allowed), video: r.mp4_url ? { mp4: r.mp4_url, poster: r.poster_url, durationMs: r.duration_ms } : null,
      createdAt: r.created_at, submittedAt: r.submitted_at, liveAt: r.live_at })),
  });
});

app.post("/v1/me/promos", async (c) => {
  const [v, err] = await requireProfile(c, "creator");
  if (err) return err;
  const b = await c.req.json().catch(() => ({}));
  const title = String(b.title || "").trim().replace(/\s+/g, " ");
  const description = b.description == null ? null : String(b.description).trim().slice(0, 280) || null;
  if (title.length < 3 || title.length > 60) return fail(c, 400, "bad_title", "Title must be 3 to 60 characters.");
  if (typeof b.aiGenerated !== "boolean") return fail(c, 400, "ai_question", "Tell us if the video was made or changed with AI.");
  if (b.rightsConfirmed !== true) return fail(c, 400, "rights_required", "Confirm that you own this video or have the right to post it.");
  if (STAFF_NAME && (STAFF_NAME.test(title) || (description && STAFF_NAME.test(description)))) return fail(c, 400, "bad_title", "Titles cannot pose as PromoVote.");
  const lang = LANGS.includes(b.lang) ? b.lang : "en";
  const db = c.env.DB;
  const q = await uploadQuota(db, v.profile);
  if (!q.left) return fail(c, 429, "upload_limit", `You can upload ${q.limit} promos in 30 days. Try again later.`);
  const drafts = (await db.prepare("select count(*) n from promos where creator_profile_id = ? and status = 'draft'").bind(v.profile.id).first()).n;
  if (drafts >= 5) return fail(c, 429, "too_many_drafts", "Finish or delete your drafts first.");
  const cta = await mainButton(db, v.profile.id, b.ctaKind);
  if (!cta) return fail(c, 400, "cta_link_missing", "Add that link to your profile first.");
  const { ctaKind, ctaUrl } = cta;
  const id = uuid();
  await db.prepare("insert into promos (id, creator_profile_id, slug, lang, title, description, status, cta_kind, cta_url, cta_safety_status, rights_confirmed_at, ai_generated) values (?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?)")
    .bind(id, v.profile.id, `${slugify(title)}-${id.slice(0, 6)}`, lang, title, description, ctaKind, ctaUrl, ctaUrl ? "safe" : "pending", now(), b.aiGenerated ? 1 : 0).run();
  return c.json({ ok: true, id, quota: { ...q } }, 201);
});

async function ownEditablePromo(c, v) {
  const pr = await c.env.DB.prepare("select * from promos where id = ? and creator_profile_id = ?").bind(c.req.param("id"), v.profile.id).first();
  if (!pr) return [null, fail(c, 404, "not_found", "Promo not found.")];
  if (!(pr.status === "draft" || (pr.status === "rejected" && pr.fix_allowed))) return [null, fail(c, 409, "not_editable", "This promo can no longer be changed.")];
  return [pr, null];
}

// The same rule inside the write itself: a slow upload may end after the promo was sent for review or went live.
const EDITABLE = "exists (select 1 from promos e where e.id = ?1 and (e.status = 'draft' or (e.status = 'rejected' and e.fix_allowed = 1)))";

app.put("/v1/me/promos/:id/video", async (c) => {
  const [v, err] = await requireProfile(c, "creator");
  if (err) return err;
  if (!c.env.MEDIA) return fail(c, 503, "media_unavailable", "Video upload is not available yet.");
  const [pr, perr] = await ownEditablePromo(c, v);
  if (perr) return perr;
  const type = (c.req.header("Content-Type") || "").split(";")[0].trim();
  if (!VIDEO_TYPES[type]) return fail(c, 400, "bad_type", "Use an MP4 or MOV video.");
  const durationMs = Math.round(+c.req.query("duration_ms") || 0);
  if (durationMs < UPLOAD_MIN_MS || durationMs > UPLOAD_MAX_MS) return fail(c, 400, "bad_duration", "Videos must be 10 to 30 seconds.");
  const width = Math.round(+c.req.query("width") || 0) || null, height = Math.round(+c.req.query("height") || 0) || null;
  const declared = +(c.req.header("Content-Length") || 0);
  if (!declared || declared > UPLOAD_MAX_BYTES) return fail(c, 413, "too_large", "That video is too large (50 MB max).");
  const body = await c.req.arrayBuffer();
  if (!body.byteLength || body.byteLength > UPLOAD_MAX_BYTES) return fail(c, 413, "too_large", "That video is too large (50 MB max).");
  // MP4 and MOV both start with a box whose type at bytes 4 to 8 is "ftyp".
  if (String.fromCharCode(...new Uint8Array(body.slice(4, 8))) !== "ftyp") return fail(c, 400, "bad_type", "Use an MP4 or MOV video.");
  if (!cleanVideo(new Uint8Array(body))) return fail(c, 400, "bad_type", "Use an MP4 or MOV video.");
  const key = `promos/${v.profile.id}/${pr.id}/${uuid()}.mp4`;
  await c.env.MEDIA.put(key, body, { httpMetadata: { contentType: "video/mp4", cacheControl: "public, max-age=31536000, immutable" } });
  const url = mediaBase(c) + key;
  const db = c.env.DB;
  const old = await db.prepare("select mp4_url from promo_videos where promo_id = ? and label = 'A'").bind(pr.id).first();
  const wrote = await db.batch([
    db.prepare(`delete from promo_videos where promo_id = ?1 and label = 'A' and ${EDITABLE}`).bind(pr.id),
    db.prepare(`insert into promo_videos (id, promo_id, label, mp4_url, duration_ms, width, height) select ?2, ?1, 'A', ?3, ?4, ?5, ?6 where ${EDITABLE}`).bind(pr.id, uuid(), url, durationMs, width, height),
    db.prepare(`update promos set updated_at = ?2 where id = ?1 and ${EDITABLE}`).bind(pr.id, now()),
  ]);
  if (wrote[1].meta.changes !== 1) {
    await c.env.MEDIA.delete(key).catch(() => {});
    return fail(c, 409, "not_editable", "This promo can no longer be changed.");
  }
  if (old?.mp4_url && old.mp4_url.startsWith(mediaBase(c))) await c.env.MEDIA.delete(old.mp4_url.slice(mediaBase(c).length)).catch(() => {});
  return c.json({ ok: true, url }, 201);
});

app.put("/v1/me/promos/:id/poster", async (c) => {
  const [v, err] = await requireProfile(c, "creator");
  if (err) return err;
  if (!c.env.MEDIA) return fail(c, 503, "media_unavailable", "Upload is not available yet.");
  const [pr, perr] = await ownEditablePromo(c, v);
  if (perr) return perr;
  if ((c.req.header("Content-Type") || "").split(";")[0].trim() !== "image/jpeg") return fail(c, 400, "bad_type", "Use a JPEG image.");
  const declaredPoster = +(c.req.header("Content-Length") || 0);
  if (!declaredPoster || declaredPoster > POSTER_MAX_BYTES) return fail(c, 413, "too_large", "Use a JPEG image under 1 MB.");
  const body = await c.req.arrayBuffer();
  const h = new Uint8Array(body.slice(0, 3));
  if (!body.byteLength || body.byteLength > POSTER_MAX_BYTES || !(h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff)) return fail(c, 400, "bad_type", "Use a JPEG image under 1 MB.");
  const row = await c.env.DB.prepare("select poster_url from promo_videos where promo_id = ? and label = 'A'").bind(pr.id).first();
  if (!row) return fail(c, 409, "video_first", "Upload the video first.");
  const key = `promos/${v.profile.id}/${pr.id}/${uuid()}.jpg`;
  await c.env.MEDIA.put(key, body, { httpMetadata: { contentType: "image/jpeg", cacheControl: "public, max-age=31536000, immutable" } });
  const set = await c.env.DB.prepare(`update promo_videos set poster_url = ?2 where promo_id = ?1 and label = 'A' and ${EDITABLE}`).bind(pr.id, mediaBase(c) + key).run();
  if (set.meta.changes !== 1) {
    await c.env.MEDIA.delete(key).catch(() => {});
    return fail(c, 409, "not_editable", "This promo can no longer be changed.");
  }
  await c.env.DB.prepare("update promos set updated_at = ? where id = ?").bind(now(), pr.id).run();
  if (row.poster_url && row.poster_url.startsWith(mediaBase(c))) await c.env.MEDIA.delete(row.poster_url.slice(mediaBase(c).length)).catch(() => {});
  return c.json({ ok: true, url: mediaBase(c) + key }, 201);
});

app.post("/v1/me/promos/:id/submit", async (c) => {
  const [v, err] = await requireProfile(c, "creator");
  if (err) return err;
  const [pr, perr] = await ownEditablePromo(c, v);
  if (perr) return perr;
  const db = c.env.DB;
  if (!(await db.prepare("select 1 from promo_videos where promo_id = ? and label = 'A' and mp4_url is not null").bind(pr.id).first())) return fail(c, 409, "video_first", "Upload the video first.");
  if (pr.status === "draft") {
    const q = await uploadQuota(db, v.profile);
    if (!q.left) return fail(c, 429, "upload_limit", `You can upload ${q.limit} promos in 30 days. Try again later.`);
  }
  const sent = await db.prepare("update promos set status = 'in_review', submitted_at = ?, rejection_code = null, rejection_note = null, updated_at = ? where id = ? and (status = 'draft' or (status = 'rejected' and fix_allowed = 1))").bind(now(), now(), pr.id).run();
  if (!sent.meta.changes) return fail(c, 409, "not_editable", "This promo can no longer be changed.");
  return c.json({ ok: true, status: "in_review" });
});

app.delete("/v1/me/promos/:id", async (c) => {
  const [v, err] = await requireProfile(c, "creator");
  if (err) return err;
  const db = c.env.DB;
  const pr = await db.prepare("select id from promos where id = ? and creator_profile_id = ? and status != 'removed'").bind(c.req.param("id"), v.profile.id).first();
  if (!pr) return fail(c, 404, "not_found", "Promo not found.");
  const vids = await db.prepare("select mp4_url, poster_url from promo_videos where promo_id = ?").bind(pr.id).all();
  await db.prepare("update promos set status = 'removed', updated_at = ? where id = ?").bind(now(), pr.id).run();
  for (const r of vids.results) for (const u of [r.mp4_url, r.poster_url]) if (u && u.startsWith(mediaBase(c))) await c.env.MEDIA?.delete(u.slice(mediaBase(c).length)).catch(() => {});
  return c.json({ ok: true });
});

// Unreviewed upload files are private: /media serves them only with a short lived signature (admin review queue).
async function mediaSig(env, key, exp) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.ADMIN_API_TOKEN || env.BETTER_AUTH_SECRET || ""), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(`${key}|${exp}`));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40);
}
async function signedMedia(c, url) {
  if (!url || !url.startsWith(mediaBase(c))) return url;
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return `${url}?exp=${exp}&sig=${await mediaSig(c.env, url.slice(mediaBase(c).length), exp)}`;
}

// Review queue for the founder (promovote.com/admin, which calls these with the shared secret ADMIN_API_TOKEN).
function adminOk(c) {
  const t = c.req.header("X-Admin-Token") || "";
  const want = c.env.ADMIN_API_TOKEN || "";
  if (!want || t.length !== want.length) return false;
  let d = 0;
  for (let i = 0; i < t.length; i++) d |= t.charCodeAt(i) ^ want.charCodeAt(i);
  return d === 0;
}
// Office (promovote.com/admin/office, founder request 2026-11-12): for the admin site with ADMIN_API_TOKEN only.
// The tables live in their own D1 database office-db (binding OFFICE_DB), never in promovote-db. Reads: agents and the
// mail of the last 10 minutes (office_mail, migration 0002; an empty list until that migration is applied). The ONLY
// write (founder 2026-11-13) is a note from the founder to the CEO (office_notes, status 'new'); the CEO Claude session
// writes everything else with the D1 tool.
app.get("/v1/admin/office", async (c) => {
  if (!adminOk(c)) return fail(c, 401, "admin_only", "Not allowed.");
  if (!c.env.OFFICE_DB) return fail(c, 503, "office_not_ready", "office-db is not connected yet.");
  // Newer columns come with later migrations (0004 stage, 0005 skills); each read tries the newest select first and
  // falls back, so the page keeps working while a migration is not applied yet.
  const firstOk = async (sqls) => {
    for (const q of sqls) { try { return (await c.env.OFFICE_DB.prepare(q).all()).results; } catch { /* older schema */ } }
    throw new Error("office_read_failed");
  };
  const agentOrder = "from office_agents order by case id when 'ceo' then 0 else 1 end, id limit 200";
  const results = await firstOk([
    `select id, role, status, last_action, needs_owner, updated_at, skills, model ${agentOrder}`,
    `select id, role, status, last_action, needs_owner, updated_at ${agentOrder}`,
  ]);
  let mail = [];
  try {
    mail = (await c.env.OFFICE_DB.prepare(
      "select id, from_id, to_id, label, created_at from office_mail where created_at >= strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-10 minutes') order by created_at, id limit 30",
    ).all()).results;
  } catch { mail = []; } // table not there yet
  // Task board (migration 0003): open cards plus cards finished in the last 7 days. null = table not there yet.
  // Stage, progress and the last 10 timeline lines per card come with migration 0004 (founder 2026-11-14); before it
  // is applied the older select still works and the cards simply have no stage or timeline.
  let tasks = null;
  const taskWhere = `from office_tasks where status != 'done' or updated_at >= strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-7 days')
       order by priority, created_at limit 300`;
  const taskCols = "id, title, detail, project, assignee_id, status, kind, priority, owner_answer, owner_note, answered_at, created_at, updated_at";
  try {
    tasks = await firstOk([
      `select ${taskCols}, stage, progress, skills_used, model_used ${taskWhere}`,
      `select ${taskCols}, stage, progress ${taskWhere}`,
      `select ${taskCols} ${taskWhere}`,
    ]);
  } catch { tasks = null; }
  if (tasks && tasks.length) {
    try {
      const logSql = (skill) => `select task_id, at, text${skill ? ", skill" : ""} from (
           select l.task_id, l.at, l.text${skill ? ", l.skill" : ""}, row_number() over (partition by l.task_id order by l.at desc) as n
           from office_task_log l join office_tasks t on t.id = l.task_id
           where t.status != 'done' or t.updated_at >= strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-7 days')
         ) where n <= 10 order by task_id, at desc`;
      const logs = await firstOk([logSql(true), logSql(false)]);
      const byTask = {};
      for (const l of logs) (byTask[l.task_id] ||= []).push({ at: l.at, text: l.text, ...(l.skill ? { skill: l.skill } : {}) });
      for (const t of tasks) t.log = byTask[t.id] || [];
    } catch { for (const t of tasks) t.log = []; } // timeline table not there yet
  }
  // Skill usage over all history (founder 2026-11-14, "Beceriler"): for each skill name, how often it ran and the last
  // time, with the task. From timeline lines with a skill and from cards' skills_used. [] before migration 0005.
  let skillUse = [];
  try {
    const [logRows, cardRows] = await Promise.all([
      firstOk([`select l.skill as name, l.at as at, t.id as task_id, t.title as title from office_task_log l join office_tasks t on t.id = l.task_id
               where l.skill is not null and l.skill != '' order by l.at desc limit 5000`]),
      firstOk([`select skills_used, updated_at as at, id as task_id, title from office_tasks where skills_used is not null and skills_used != '' order by updated_at desc limit 2000`]),
    ]);
    const use = new Map();
    const add = (raw, at, task_id, title) => {
      const name = String(raw || "").trim();
      if (!name) return;
      const k = name.toLocaleLowerCase("tr");
      const u = use.get(k) || { name, uses: 0, last_at: null, task_id: null, task_title: null };
      u.uses += 1;
      if (!u.last_at || String(at) > u.last_at) Object.assign(u, { last_at: at, task_id, task_title: title });
      use.set(k, u);
    };
    for (const r of logRows) add(r.name, r.at, r.task_id, r.title);
    for (const r of cardRows) for (const n of String(r.skills_used).split(",")) add(n, r.at, r.task_id, r.title);
    skillUse = [...use.values()].sort((a, b) => String(b.last_at).localeCompare(String(a.last_at)));
  } catch { skillUse = []; }
  // The founder's own notes with their status and the CEO's answer (founder 2026-11-13), newest first, read only.
  let notes = [];
  try {
    notes = (await c.env.OFFICE_DB.prepare("select id, created_at, text, status, answer from office_notes order by created_at desc limit 30").all()).results;
  } catch { notes = []; }
  // Tracking (2026-12-22): each session's newest own message, what it does now, finished today (office-activity.js).
  const activity = await officeActivity(c.env.OFFICE_DB, results);
  return c.json({ ...activity, mail, tasks, notes, skill_use: skillUse, messages: await officeMessages(c.env) });
});
// Meeting room (founder 2026-12-08): last 200 messages, newest first. Falls back to none while the table is missing.
async function officeMessages(env) {
  try {
    return (await env.OFFICE_DB.prepare("select id, from_id, to_id, kind, text, reply_to, created_at from office_messages order by created_at desc limit 200").all()).results;
  } catch { return []; }
}
app.get("/v1/admin/office/messages", async (c) => {
  if (!adminOk(c)) return fail(c, 401, "admin_only", "Not allowed.");
  if (!c.env.OFFICE_DB) return fail(c, 503, "office_not_ready", "office-db is not connected yet.");
  return c.json({ messages: await officeMessages(c.env) });
});
// The founder writes in the meeting room (from_id 'owner', kind 'owner'); the sessions write with the D1 tool.
app.post("/v1/admin/office/messages", async (c) => {
  if (!adminOk(c)) return fail(c, 401, "admin_only", "Not allowed.");
  if (!c.env.OFFICE_DB) return fail(c, 503, "office_not_ready", "office-db is not connected yet.");
  const body = await c.req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text || text.length > 1500) return fail(c, 400, "bad_text", "Message must be 1 to 1500 characters.");
  const to = typeof body?.to === "string" && /^[a-z0-9_-]{2,64}$/i.test(body.to) ? body.to : "all";
  const replyTo = typeof body?.replyTo === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(body.replyTo) ? body.replyTo : null;
  const id = uuid();
  await c.env.OFFICE_DB.prepare("insert into office_messages (id, from_id, to_id, kind, text, reply_to) values (?, 'owner', ?, 'owner', ?, ?)").bind(id, to, text, replyTo).run();
  return c.json({ ok: true, id }, 201);
});
// The owner's answer on one task card (founder 2026-11-13). Only owner_answer, owner_note and answered_at change, and
// only on a card that waits for the owner. Everything else on the card belongs to the CEO session (D1 tool).
app.post("/v1/admin/office/tasks/:id/answer", async (c) => {
  if (!adminOk(c)) return fail(c, 401, "admin_only", "Not allowed.");
  if (!c.env.OFFICE_DB) return fail(c, 503, "office_not_ready", "office-db is not connected yet.");
  const id = c.req.param("id");
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) return fail(c, 404, "not_found", "No such task.");
  const body = await c.req.json().catch(() => null);
  const answer = body?.answer === "yes" || body?.answer === "no" ? body.answer : null;
  if (!answer) return fail(c, 400, "bad_answer", "Answer must be yes or no.");
  if (body.note != null && typeof body.note !== "string") return fail(c, 400, "bad_note", "Note must be text.");
  const note = typeof body.note === "string" ? body.note.trim() : "";
  if (note.length > 1000) return fail(c, 400, "bad_note", "Note must be at most 1000 characters.");
  const row = await c.env.OFFICE_DB.prepare("select status from office_tasks where id = ?").bind(id).first();
  if (!row) return fail(c, 404, "not_found", "No such task.");
  if (row.status !== "waiting_owner") return fail(c, 409, "not_waiting", "This task does not wait for an answer.");
  await c.env.OFFICE_DB.prepare(
    "update office_tasks set owner_answer = ?, owner_note = ?, answered_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = ? and status = 'waiting_owner'",
  ).bind(answer, note || null, id).run();
  return c.json({ ok: true });
});
app.post("/v1/admin/office/notes", async (c) => {
  if (!adminOk(c)) return fail(c, 401, "admin_only", "Not allowed.");
  if (!c.env.OFFICE_DB) return fail(c, 503, "office_not_ready", "office-db is not connected yet.");
  const body = await c.req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text || text.length > 1000) return fail(c, 400, "bad_text", "Note must be 1 to 1000 characters.");
  const id = uuid();
  await c.env.OFFICE_DB.prepare("insert into office_notes (id, text, status) values (?, ?, 'new')").bind(id, text).run();
  return c.json({ ok: true, id }, 201);
});
app.get("/v1/admin/review", async (c) => {
  if (!adminOk(c)) return fail(c, 401, "admin_only", "Not allowed.");
  const { results } = await c.env.DB.prepare(`select pr.id, pr.title, pr.description, pr.lang, pr.cta_kind, pr.cta_url, pr.ai_generated, pr.submitted_at, pr.rights_confirmed_at,
      v.mp4_url, v.poster_url, v.duration_ms, p.handle, p.display_name, p.created_at as profile_created
    from promos pr join profiles p on p.id = pr.creator_profile_id left join promo_videos v on v.promo_id = pr.id and v.label = 'A'
    where pr.status = 'in_review' order by pr.submitted_at limit 50`).all();
  for (const r of results) { r.mp4_url = await signedMedia(c, r.mp4_url); r.poster_url = await signedMedia(c, r.poster_url); }
  return c.json({ items: results });
});
app.post("/v1/admin/review/:id", async (c) => {
  if (!adminOk(c)) return fail(c, 401, "admin_only", "Not allowed.");
  const b = await c.req.json().catch(() => ({}));
  const db = c.env.DB;
  const pr = await db.prepare("select id from promos where id = ? and status = 'in_review'").bind(c.req.param("id")).first();
  if (!pr) return fail(c, 404, "not_found", "Not in the review queue.");
  if (b.action === "approve") {
    const u = await db.prepare("update promos set status = 'live', approved_at = ?, live_at = ?, resolves_at = ?, updated_at = ? where id = ? and status = 'in_review'")
      .bind(now(), now(), new Date(Date.now() + 7 * 864e5).toISOString(), now(), pr.id).run();
    if (!u.meta.changes) return fail(c, 404, "not_found", "Not in the review queue.");
    return c.json({ ok: true, status: "live" });
  }
  if (b.action === "reject") {
    const note = String(b.note || "").trim().slice(0, 280) || "This promo does not follow the PromoVote guidelines.";
    const u = await db.prepare("update promos set status = 'rejected', rejection_code = ?, rejection_note = ?, fix_allowed = ?, updated_at = ? where id = ? and status = 'in_review'")
      .bind(String(b.code || "guidelines").slice(0, 40), note, b.fixAllowed === false ? 0 : 1, now(), pr.id).run();
    if (!u.meta.changes) return fail(c, 404, "not_found", "Not in the review queue.");
    return c.json({ ok: true, status: "rejected" });
  }
  return fail(c, 400, "bad_action", "Use approve or reject.");
});

// Founder upload (2026-11-15): the founder's own creators (haulingempire, nicheable, poleris...) are placeholder accounts
// that cannot sign in, so Claude posts for them with ADMIN_API_TOKEN. One multipart request: meta JSON + video + poster.
// Same checks and the same R2 key scheme as the creator upload above. Status is 'draft' unless meta.publish is true.
app.post("/v1/admin/promos", async (c) => {
  if (!adminOk(c)) return fail(c, 401, "admin_only", "Not allowed.");
  if (!c.env.MEDIA) return fail(c, 503, "media_unavailable", "Video upload is not available yet.");
  const form = await c.req.formData().catch(() => null);
  let b; try { b = JSON.parse(String(form?.get("meta") || "")); } catch { b = null; }
  const video = form?.get("video"), poster = form?.get("poster");
  if (!b || !video || typeof video === "string" || !poster || typeof poster === "string") return fail(c, 400, "bad_request", "Send meta, video and poster.");
  if (video.size > UPLOAD_MAX_BYTES) return fail(c, 413, "too_large", "That video is too large (50 MB max).");
  if (poster.size > POSTER_MAX_BYTES) return fail(c, 413, "too_large", "Use a JPEG image under 1 MB.");
  const vb = await video.arrayBuffer(), pb = await poster.arrayBuffer();
  if (String.fromCharCode(...new Uint8Array(vb.slice(4, 8))) !== "ftyp") return fail(c, 400, "bad_type", "Use an MP4 or MOV video.");
  const h = new Uint8Array(pb.slice(0, 3));
  if (!(h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff)) return fail(c, 400, "bad_type", "Use a JPEG image under 1 MB.");
  const title = String(b.title || "").trim().replace(/\s+/g, " ");
  const description = b.description == null ? null : String(b.description).trim().slice(0, 280) || null;
  if (title.length < 3 || title.length > 60) return fail(c, 400, "bad_title", "Title must be 3 to 60 characters.");
  const durationMs = Math.round(+b.durationMs || 0);
  // Founder videos may run up to 60 s (the free creator limit of 30 s does not apply to the founder's own accounts).
  if (durationMs < UPLOAD_MIN_MS || durationMs > 60500) return fail(c, 400, "bad_duration", "Videos must be 10 to 60 seconds.");
  const tags = [...new Set((Array.isArray(b.tags) ? b.tags : []).map((t) => String(t).toLowerCase().replace(/^#/, "")))];
  if (tags.length > 5 || tags.some((t) => !/^[\p{L}\p{N}_]{2,30}$/u.test(t))) return fail(c, 400, "bad_tags", "Up to 5 tags, letters, digits or underscore.");
  if (b.ctaKind && !storedCta(b.ctaKind)) return fail(c, 400, "bad_cta", "Unknown button kind.");
  const db = c.env.DB;
  const prof = await db.prepare("select p.id from profiles p join creator_details d on d.profile_id = p.id where p.handle = ? and p.type = 'creator' and p.status = 'active' and d.founder_owned = 1").bind(String(b.handle || "")).first();
  if (!prof) return fail(c, 404, "creator_not_found", "No active founder creator with that handle.");
  const lang = LANGS.includes(b.lang) ? b.lang : "en";
  const id = uuid();
  const vKey = `promos/${prof.id}/${id}/${uuid()}.mp4`, pKey = `promos/${prof.id}/${id}/${uuid()}.jpg`;
  const cache = { cacheControl: "public, max-age=31536000, immutable" };
  await c.env.MEDIA.put(vKey, vb, { httpMetadata: { contentType: "video/mp4", ...cache } });
  await c.env.MEDIA.put(pKey, pb, { httpMetadata: { contentType: "image/jpeg", ...cache } });
  const live = b.publish === true, t = now();
  const stmts = [
    db.prepare("insert into promos (id, creator_profile_id, slug, lang, title, description, status, cta_kind, cta_url, cta_safety_status, rights_confirmed_at, ai_generated, submitted_at, approved_at, live_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, prof.id, `${slugify(title)}-${id.slice(0, 6)}`, lang, title, description, live ? "live" : "draft", storedCta(b.ctaKind), /^https:\/\//.test(b.ctaUrl || "") ? b.ctaUrl : null, b.ctaUrl ? "safe" : "pending", t, b.aiGenerated === true ? 1 : 0, t, live ? t : null, live ? t : null),
    db.prepare("insert into promo_videos (id, promo_id, label, mp4_url, poster_url, duration_ms, width, height) values (?, ?, 'A', ?, ?, ?, ?, ?)").bind(uuid(), id, mediaBase(c) + vKey, mediaBase(c) + pKey, durationMs, Math.round(+b.width || 720), Math.round(+b.height || 1280)),
  ];
  tags.forEach((tag, i) => {
    stmts.push(db.prepare("insert into hashtags (tag, use_count) values (?, 1) on conflict(tag) do update set use_count = use_count + 1").bind(tag));
    stmts.push(db.prepare("insert into promo_hashtags (promo_id, tag, position) values (?, ?, ?)").bind(id, tag, i));
  });
  try { await db.batch(stmts); } catch (e) { console.error(e); await c.env.MEDIA.delete([vKey, pKey]).catch(() => {}); return fail(c, 500, "server_error", "Could not save the promo."); }
  return c.json({ ok: true, id, status: live ? "live" : "draft", video: mediaBase(c) + vKey, poster: mediaBase(c) + pKey }, 201);
});

// Moves a founder draft live (after the founder approved the video), or pauses a live promo.
app.post("/v1/admin/promos/:id/publish", async (c) => {
  if (!adminOk(c)) return fail(c, 401, "admin_only", "Not allowed.");
  const b = await c.req.json().catch(() => ({}));
  const t = now();
  const q = b.live === true
    ? c.env.DB.prepare("update promos set status = 'live', approved_at = coalesce(approved_at, ?), live_at = coalesce(live_at, ?), updated_at = ? where id = ? and status in ('draft', 'paused') and creator_profile_id in (select profile_id from creator_details where founder_owned = 1)").bind(t, t, t, c.req.param("id"))
    : c.env.DB.prepare("update promos set status = 'paused', paused_at = ?, updated_at = ? where id = ? and status = 'live' and creator_profile_id in (select profile_id from creator_details where founder_owned = 1)").bind(t, t, c.req.param("id"));
  const r = await q.run();
  if (!r.meta?.changes) return fail(c, 404, "not_found", "No founder promo in a state that can change.");
  return c.json({ ok: true });
});

app.get("/v1/me/activity", async (c) => {
  const [v, err] = await requireProfile(c);
  if (err) return err;
  const lang = langOf(c);
  const db = c.env.DB;
  const items = [];
  if (v.profile.type === "scout") {
    const since30 = new Date(Date.now() - 30 * 864e5).toISOString(), since14 = new Date(Date.now() - 14 * 864e5).toISOString();
    const [results, fresh] = await db.batch([
      db.prepare(PROMO_SELECT.replace("select pr.id,", "select ca.choice as call_choice, ca.outcome as call_outcome, ca.score_delta as call_delta, ca.resolved_at as call_resolved, pr.id,").replace("from promos pr", "from calls ca join promos pr on pr.id = ca.promo_id")
        + " and ca.scout_profile_id = ? and ca.outcome in ('correct', 'incorrect', 'void') and ca.resolved_at >= ? order by ca.resolved_at desc limit 20").bind(v.profile.id, since30),
      db.prepare(PROMO_SELECT + ` and pr.creator_profile_id in (select creator_profile_id from follows where follower_profile_id = ?1)
        and pr.creator_profile_id not in (select blocked_profile_id from blocks where blocker_profile_id = ?1) and pr.live_at >= ?2 order by pr.live_at desc limit 20`).bind(v.profile.id, since14),
    ]);
    for (const r of results.results) items.push({ kind: "result", at: r.call_resolved, outcome: r.call_outcome, choice: r.call_choice, points: r.call_delta || 0, promo: promoOut(r, lang) });
    for (const r of fresh.results) items.push({ kind: "new_promo", at: r.live_at, promo: promoOut(r, lang) });
  } else {
    const since7 = new Date(Date.now() - 7 * 864e5).toISOString();
    const w = await db.prepare(`select
        (select count(*) from follows where creator_profile_id = ?1 and created_at >= ?2) as followers,
        (select count(*) from saves s join promos pr on pr.id = s.promo_id where pr.creator_profile_id = ?1 and s.created_at >= ?2) as saves,
        (select count(*) from calls ca join promos pr on pr.id = ca.promo_id where pr.creator_profile_id = ?1 and ca.is_valid = 1 and ca.created_at >= ?2) as calls`).bind(v.profile.id, since7).first();
    for (const k of ["followers", "saves", "calls"]) if (w?.[k]) items.push({ kind: "week_" + k, at: now(), n: w[k] });
  }
  items.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return c.json({ items: items.slice(0, 40) });
});

app.get("/v1/me/studio", async (c) => {
  const [v, err] = await requireProfile(c, "creator");
  if (err) return err;
  const lang = langOf(c), db = c.env.DB;
  const d7 = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  const d28 = new Date(Date.now() - 28 * 864e5).toISOString().slice(0, 10);
  const pid = v.profile.id;
  const [prof, links, promos, views7, views28, clicks7, clicks28, saves, follows, linkTaps, calls] = await db.batch([
    db.prepare("select p.display_name, p.bio, p.avatar_url, p.banner_url, p.follower_count, d.category, d.secondary_categories, d.primary_cta, d.release_status from profiles p join creator_details d on d.profile_id = p.id where p.id = ?").bind(pid),
    db.prepare("select platform, canonical_url, label from profile_links where profile_id = ? order by position").bind(pid),
    db.prepare(PROMO_SELECT + " and pr.creator_profile_id = ? order by pr.live_at desc limit 60").bind(pid),
    db.prepare("select count(*) as n, sum(completed) as done, avg(max_seconds) as secs from view_events v join promos pr on pr.id = v.promo_id where pr.creator_profile_id = ? and v.day >= ? and v.is_boost = 0").bind(pid, d7),
    db.prepare("select count(*) as n, sum(completed) as done, avg(max_seconds) as secs from view_events v join promos pr on pr.id = v.promo_id where pr.creator_profile_id = ? and v.day >= ? and v.is_boost = 0").bind(pid, d28),
    db.prepare("select count(*) as n from click_events e join promos pr on pr.id = e.promo_id where pr.creator_profile_id = ? and e.day >= ? and e.is_boost = 0").bind(pid, d7),
    db.prepare("select count(*) as n from click_events e join promos pr on pr.id = e.promo_id where pr.creator_profile_id = ? and e.day >= ? and e.is_boost = 0").bind(pid, d28),
    db.prepare("select count(*) as n, sum(s.created_at >= ?2) as n7, sum(s.created_at >= ?3) as n28 from saves s join promos pr on pr.id = s.promo_id where pr.creator_profile_id = ?1").bind(pid, d7, d28),
    db.prepare("select sum(created_at >= ?2) as n7, sum(created_at >= ?3) as n28 from follows where creator_profile_id = ?1").bind(pid, d7, d28),
    db.prepare("select sum(day >= ?2) as n7, sum(day >= ?3) as n28 from link_click_events where profile_id = ?1").bind(pid, d7, d28),
    db.prepare("select count(*) as n, sum(choice = 'will_blow_up') as up from calls ca join promos pr on pr.id = ca.promo_id where pr.creator_profile_id = ? and ca.is_valid = 1").bind(pid),
  ]);
  const p = prof.results[0] || {};
  const sv = saves.results[0] || {}, fw = follows.results[0] || {}, lt = linkTaps.results[0] || {};
  const stat = (v, cl, saved, followed, taps) => ({ saves: saved || 0, follows: followed || 0, linkTaps: taps || 0, views: v.n || 0, completion: v.n ? Math.round((100 * (v.done || 0)) / v.n) : 0, avgSeconds: Math.round(v.secs || 0), clicks: cl.n || 0, ctr: v.n ? Math.round((1000 * (cl.n || 0)) / v.n) / 10 : 0 });
  const cl = calls.results[0] || {};
  const checklist = {
    logo: !!p.avatar_url, banner: !!p.banner_url, bio: !!p.bio, links: links.results.length > 0, promo: promos.results.length > 0,
  };
  c.header("Cache-Control", "no-store");
  return c.json({
    profile: { name: p.display_name, bio: p.bio, avatar: p.avatar_url, banner: p.banner_url, followers: p.follower_count || 0,
      category: p.category, secondaryCategories: json(p.secondary_categories) || [], primaryCta: p.primary_cta, releaseStatus: p.release_status },
    links: links.results.map((l) => ({ platform: l.platform, url: l.canonical_url, label: l.label })),
    checklist,
    stats: { d7: stat(views7.results[0] || {}, clicks7.results[0] || {}, sv.n7, fw.n7, lt.n7), d28: stat(views28.results[0] || {}, clicks28.results[0] || {}, sv.n28, fw.n28, lt.n28), saves: sv.n || 0, followers: p.follower_count || 0 },
    // The vote split is shown to the owner only after 30 calls, so a few early votes do not mislead.
    calls: (cl.n || 0) >= 30 ? { total: cl.n, blowUpPct: Math.round((100 * (cl.up || 0)) / cl.n) } : { total: cl.n || 0, blowUpPct: null },
    promos: promos.results.map((r) => promoOut(r, lang)),
  });
});

// Apple 5.1.1(v): delete from inside the app. 30 day grace, then the daily job removes the user.
app.delete("/v1/me", async (c) => {
  const v = await viewer(c);
  if (!v) return fail(c, 401, "auth_required", "Sign in first.");
  const db = c.env.DB, t = now();
  const stmts = [db.prepare('delete from "session" where userId = ?').bind(v.user.id)];
  // Only an active profile turns pending_deletion (audit 2026-12-17: a suspended or limited profile keeps its status,
  // so signing in again never lifts it); deletion_requested_at is set either way.
  if (v.profile) stmts.unshift(db.prepare("update profiles set status = case when status = 'active' then 'pending_deletion' else status end, deletion_requested_at = ?, updated_at = ? where id = ?").bind(t, t, v.profile.id));
  // A second tap makes no second pending request.
  stmts.unshift(db.prepare("insert into data_requests (id, user_id, kind) select ?1, ?2, 'delete_account' where not exists (select 1 from data_requests where user_id = ?2 and kind = 'delete_account' and status = 'pending')").bind(uuid(), v.user.id));
  await db.batch(stmts);
  // Race news stops at once: the push tokens go now, not after the 30 day grace. Apart from the batch, so the
  // deletion never fails on a database without migration 0042.
  if (v.profile) await db.prepare("delete from push_tokens where profile_id = ?").bind(v.profile.id).run().catch(() => {});
  // Feedback (Geri bildirim) goes right away, not after the 30 days (docs/geri-bildirim.md).
  await deleteFeedbackOf(db, v.profile?.id);
  return c.json({ ok: true, deleteAfterDays: 30 });
});

// Signing in during the 30 day grace period offers this.
// Since 2026-12-17 the viewer itself cancels a pending deletion on the first signed in request, so this answers
// restored: true when that just happened for this request, and works for accounts with or without a profile.
app.post("/v1/me/restore", async (c) => {
  const db = c.env.DB;
  const s = await authFor(c).api.getSession({ headers: c.req.raw.headers });
  if (!s?.user) return fail(c, 401, "auth_required", "Sign in first.");
  const pendingNow = () => db.prepare("select (select count(*) from data_requests where user_id = ?1 and kind = 'delete_account' and status = 'pending') + (select count(*) from profiles where owner_user_id = ?1 and status = 'pending_deletion') as n").bind(s.user.id).first();
  const before = (await pendingNow())?.n || 0;
  await viewer(c); // cancels it when this session is a new sign in
  const after = (await pendingNow())?.n || 0;
  return c.json({ ok: true, restored: before > 0 && after === 0 });
});

// ------------------------------------------------------------------ social actions
async function creatorByHandle(db, handle) {
  return db.prepare("select id, owner_user_id from profiles where handle = ? and type = 'creator' and status = 'active'").bind(String(handle).toLowerCase()).first();
}

app.post("/v1/follows/:handle", async (c) => {
  const [v, err] = await requireProfile(c);
  if (err) return err;
  const db = c.env.DB;
  const target = await creatorByHandle(db, c.req.param("handle"));
  if (!target) return fail(c, 404, "not_found", "Creator not found.");
  if (target.id === v.profile.id) return fail(c, 400, "self_follow", "You cannot follow yourself.");
  const blocked = await db.prepare("select 1 from blocks where (blocker_profile_id = ?1 and blocked_profile_id = ?2) or (blocker_profile_id = ?2 and blocked_profile_id = ?1)").bind(v.profile.id, target.id).first();
  if (blocked) return fail(c, 403, "blocked", "You cannot follow this creator.");
  const b = await c.req.json().catch(() => ({}));
  const source = ["profile", "feed", "explore", "share"].includes(b.source) ? b.source : "other";
  const r = await db.prepare("insert or ignore into follows (follower_profile_id, creator_profile_id, source) values (?, ?, ?)").bind(v.profile.id, target.id, source).run();
  const n = r.meta.changes
    ? await db.prepare("update profiles set follower_count = follower_count + 1 where id = ? returning follower_count").bind(target.id).first()
    : await db.prepare("select follower_count from profiles where id = ?").bind(target.id).first();
  return c.json({ ok: true, following: true, followers: n?.follower_count ?? null });
});

app.delete("/v1/follows/:handle", async (c) => {
  const [v, err] = await requireProfile(c);
  if (err) return err;
  const db = c.env.DB;
  const target = await creatorByHandle(db, c.req.param("handle"));
  if (!target) return fail(c, 404, "not_found", "Creator not found.");
  const r = await db.prepare("delete from follows where follower_profile_id = ? and creator_profile_id = ?").bind(v.profile.id, target.id).run();
  const n = r.meta.changes
    ? await db.prepare("update profiles set follower_count = max(follower_count - 1, 0) where id = ? returning follower_count").bind(target.id).first()
    : await db.prepare("select follower_count from profiles where id = ?").bind(target.id).first();
  return c.json({ ok: true, following: false, followers: n?.follower_count ?? null });
});

// A promo people can act on: live, and its creator's account is active (the feed hides the others too).
async function livePromo(db, id) {
  if (typeof id !== "string" || !id) return null;
  return db.prepare(
    "select pr.id, pr.creator_profile_id, (select max(duration_ms) from promo_videos v where v.promo_id = pr.id) as duration_ms from promos pr join profiles p on p.id = pr.creator_profile_id where pr.id = ? and pr.status = 'live' and p.status = 'active'",
  ).bind(id).first();
}

// Votes ("calls"): scouts only, one per promo, skip is free and not stored. A call resolves 7 days after it
// is made (per call, so late joiners can still be right). The crowd split is returned only after voting.
const CALL_DAYS = 7;
const SPLIT_MIN = 5; // the crowd split is shown only from 5 valid calls (privacy, PV-3 2026-12-15)
async function callInfo(db, promoId, profileId) {
  const [mine, split] = await db.batch([
    db.prepare("select choice, voter_ordinal, created_at, outcome, (select count(*) from calls c2 where c2.promo_id = calls.promo_id and c2.is_valid = 1 and c2.voter_ordinal > calls.voter_ordinal) as after from calls where promo_id = ? and scout_profile_id = ?").bind(promoId, profileId),
    db.prepare("select sum(choice = 'will_blow_up') as up, count(*) as n from calls where promo_id = ? and is_valid = 1").bind(promoId),
  ]);
  const m = mine.results[0];
  if (!m) return null;
  const s = split.results[0] || { up: 0, n: 0 };
  return {
    choice: m.choice,
    rank: m.voter_ordinal,
    resolvesAt: new Date(new Date(m.created_at).getTime() + CALL_DAYS * 864e5).toISOString(),
    outcome: m.outcome,
    // Audit 2026-12-17 L2 (privacy): the direction of the crowd only from SPLIT_MIN valid calls, as in /v1/me/state;
    // below that one person's call could be read. The count stays (old apps read total and show the split from 5).
    split: { total: s.n || 0, blowUpPct: (s.n || 0) >= SPLIT_MIN ? Math.round((100 * (s.up || 0)) / s.n) : 0 },
    // PV-3 (2026-12-15): how many valid calls came after mine; a count only, never their direction.
    after: m.after || 0,
  };
}

app.post("/v1/calls", async (c) => {
  const [v, err] = await requireProfile(c, "scout");
  if (err) return err;
  const b = await c.req.json().catch(() => ({}));
  if (!["will_blow_up", "not_for_me"].includes(b.choice)) return fail(c, 400, "bad_choice", "Unknown vote.");
  const db = c.env.DB;
  const promo = await livePromo(db, b.promoId);
  if (!promo) return fail(c, 404, "not_found", "Promo not found.");
  // Only the first SCORED_CALLS_PER_DAY calls of a scout per UTC day can earn points.
  const r = await db.prepare(
    `insert or ignore into calls (id, scout_profile_id, promo_id, choice, voter_ordinal, score_eligible)
     values (?, ?, ?, ?, (select count(*) + 1 from calls where promo_id = ?),
       (select count(*) < ? from calls where scout_profile_id = ? and score_eligible = 1 and created_at >= ?))`,
  ).bind(uuid(), v.profile.id, promo.id, b.choice, promo.id, SCORED_CALLS_PER_DAY, v.profile.id, today() + "T00:00:00.000Z").run();
  const info = await callInfo(db, promo.id, v.profile.id);
  if (!r.meta.changes) return c.json({ error: { code: "already_voted", message: "You already called this promo." }, call: info }, 409);
  return c.json({ ok: true, call: info }, 201);
});

// What the signed in scout already did, so buttons show the right state after a restart.
app.get("/v1/me/state", async (c) => {
  const v = await viewer(c);
  if (!v?.profile) return c.json({ calls: {}, saves: [], following: [], blocked: [] });
  const db = c.env.DB;
  const [calls, saves, follows, blocks] = await db.batch([
    // PV-3 (2026-12-15): per call, the valid calls that came after it (count only) and the crowd split once 5 or more
    // valid calls exist (shown after voting only; POST /v1/calls applies the same SPLIT_MIN since 2026-12-17, below 5
    // one person's call could be read).
    db.prepare(`select c.promo_id, c.choice, c.voter_ordinal, c.created_at, c.outcome, c.score_delta,
      (select count(*) from calls c2 where c2.promo_id = c.promo_id and c2.is_valid = 1 and c2.voter_ordinal > c.voter_ordinal) as after,
      (select count(*) from calls c3 where c3.promo_id = c.promo_id and c3.is_valid = 1) as n,
      (select count(*) from calls c4 where c4.promo_id = c.promo_id and c4.is_valid = 1 and c4.choice = 'will_blow_up') as up
      from calls c where c.scout_profile_id = ? order by c.created_at desc limit 500`).bind(v.profile.id),
    db.prepare("select promo_id from saves where scout_profile_id = ? order by created_at desc limit 500").bind(v.profile.id),
    db.prepare("select p.handle from follows f join profiles p on p.id = f.creator_profile_id where f.follower_profile_id = ? limit 500").bind(v.profile.id),
    db.prepare("select p.handle from blocks b join profiles p on p.id = b.blocked_profile_id where b.blocker_profile_id = ? limit 500").bind(v.profile.id),
  ]);
  c.header("Cache-Control", "no-store");
  return c.json({
    calls: Object.fromEntries(calls.results.map((r) => [r.promo_id, {
      choice: r.choice, rank: r.voter_ordinal, outcome: r.outcome, points: r.score_delta || 0,
      resolvesAt: new Date(new Date(r.created_at).getTime() + CALL_DAYS * 864e5).toISOString(),
      finalBy: new Date(new Date(r.created_at).getTime() + RESOLVE_MAX_DAYS * 864e5).toISOString(),
      after: r.after || 0,
      ...(r.n >= SPLIT_MIN ? { split: { total: r.n, blowUpPct: Math.round((100 * (r.up || 0)) / r.n) } } : {}),
    }])),
    saves: saves.results.map((r) => r.promo_id),
    following: follows.results.map((r) => r.handle),
    blocked: blocks.results.map((r) => r.handle),
  });
});

app.post("/v1/saves/:promoId", async (c) => {
  const [v, err] = await requireProfile(c, "scout");
  if (err) return err;
  const db = c.env.DB;
  const promo = await livePromo(db, c.req.param("promoId"));
  if (!promo) return fail(c, 404, "not_found", "Promo not found.");
  await db.prepare("insert or ignore into saves (scout_profile_id, promo_id) values (?, ?)").bind(v.profile.id, promo.id).run();
  return c.json({ ok: true, saved: true });
});

app.delete("/v1/saves/:promoId", async (c) => {
  const [v, err] = await requireProfile(c, "scout");
  if (err) return err;
  await c.env.DB.prepare("delete from saves where scout_profile_id = ? and promo_id = ?").bind(v.profile.id, c.req.param("promoId")).run();
  return c.json({ ok: true, saved: false });
});

app.get("/v1/saves", async (c) => {
  const [v, err] = await requireProfile(c, "scout");
  if (err) return err;
  const { results } = await c.env.DB.prepare(PROMO_SELECT + " and pr.id in (select promo_id from saves where scout_profile_id = ?) order by pr.live_at desc").bind(v.profile.id).all();
  return c.json({ promos: results.map((r) => promoOut(r, langOf(c))) });
});

// View and click events. Guests send a random device id; signed in viewers are keyed by profile.
// One row per viewer, promo and day, so refreshing cannot inflate numbers.
const DEVICE_RE = /^[a-f0-9-]{16,64}$/i;
async function trackEvent(c, table) {
  const b = await c.req.json().catch(() => ({}));
  const v = await viewer(c);
  const key = v?.profile ? `p:${v.profile.id}` : DEVICE_RE.test(b.deviceId || "") ? `d:${b.deviceId}` : null;
  if (!key) return fail(c, 400, "bad_device", "Missing device id.");
  const db = c.env.DB;
  const promo = await livePromo(db, b.promoId);
  if (!promo) return fail(c, 404, "not_found", "Promo not found.");
  if (v?.profile?.id === promo.creator_profile_id) return c.json({ ok: true, counted: false });
  const guest = v?.profile ? 0 : 1;
  if (table === "view_events") {
    // Seconds can never exceed the video length (plus 1 s rounding), so a client cannot fake long watches.
    const maxSecs = promo.duration_ms ? Math.ceil(promo.duration_ms / 1000) + 1 : 60;
    const secs = Math.max(0, Math.min(maxSecs, Math.floor(+b.seconds || 0)));
    if (secs < 3) return c.json({ ok: true, counted: false });
    const r = await db.prepare(
      `insert into view_events (promo_id, viewer_key, day, is_guest, max_seconds, completed, country_code) values (?, ?, ?, ?, ?, ?, ?)
       on conflict (promo_id, viewer_key, day) do update set max_seconds = max(max_seconds, excluded.max_seconds), completed = max(completed, excluded.completed)`,
    ).bind(promo.id, key, today(), guest, secs, b.completed ? 1 : 0, c.req.raw.cf?.country || null).run();
    return c.json({ ok: true, counted: !!r.meta.changes });
  }
  await db.prepare("insert or ignore into click_events (promo_id, viewer_key, day, is_guest) values (?, ?, ?, ?)").bind(promo.id, key, today(), guest).run();
  return c.json({ ok: true });
}
// Funnel steps (see docs/review: activation and D1/D7 come from these). Unknown names are ignored.
// D7 example: select count(distinct a.viewer_key) from app_events a join app_events b on b.viewer_key = a.viewer_key
//   and b.name = 'app_open' and b.day = date(a.day, '+7 day') where a.name = 'app_open' and a.day = ?;
const APP_EVENTS = new Set(["app_open", "drop_view", "first_call", "call", "drop_complete", "sign_in_view", "sign_in_done", "onboarding_done", "reminder_on", "reveal_view", "share", "gift_claim", "guest_first_call", "guest_call", "guest_sync", "install_from_he", "install_from_other", "install_organic", "chain_open", "chain_invite_share", "chain_tree_view", "chain_intro_view", "chain_intro_go", "chain_strip_view", "chain_strip_go", "race_news_on", "race_news_off", "poster_make_failed", "poster_upload_failed",
  // 1.2 event set (CEO 2026-12-16, apps/mobile/src/lib/app-events.ts): platform, tabs, sign in method, profile steps, invites.
  "platform_ios", "platform_android", "tab_feed", "tab_explore", "tab_chain", "tab_profile", "sign_in_apple", "sign_in_google", "sign_in_email",
  "onb_view", "onb_step_basics", "onb_step_interests", "onb_step_about", "onb_step_links", "onb_submit", "onb_fail", "invite_view", "invite_accept"]);
app.post("/v1/events/app", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  if (!APP_EVENTS.has(b.name)) return c.json({ ok: true, counted: false });
  const v = await viewer(c);
  const key = v?.profile ? `p:${v.profile.id}` : DEVICE_RE.test(b.deviceId || "") ? `d:${b.deviceId}` : null;
  if (!key) return fail(c, 400, "bad_device", "Missing device id.");
  // Migration 0043 adds the test mark and the app version (docs/gercek-kullanici.md). A test row also marks a row a
  // real build wrote first the same day. Before 0043 the old insert runs.
  let r;
  try {
    r = await c.env.DB.prepare("insert into app_events (name, viewer_key, day, is_test, app_version) values (?, ?, ?, ?, ?) on conflict (name, day, viewer_key) do update set is_test = 1 where excluded.is_test = 1 and app_events.is_test = 0")
      .bind(b.name, key, today(), isTestRequest(c.req.raw) || isRobotEmail(v?.user?.email) ? 1 : 0, cleanVersion(b.appVersion)).run();
  } catch {
    r = await c.env.DB.prepare("insert or ignore into app_events (name, viewer_key, day) values (?, ?, ?)").bind(b.name, key, today()).run();
  }
  return c.json({ ok: true, counted: !!r.meta.changes });
});

// Gerçek kullanıcı (founder request 2026-12-11): counts only, for promovote.com/admin with ADMIN_API_TOKEN. The admin
// side sends its list of store versions (?released=1.0.2,1.1.0). 503 until migration 0043 is applied.
app.get("/v1/admin/real-users", async (c) => {
  if (!adminOk(c)) return fail(c, 401, "admin_only", "Not allowed.");
  try {
    return c.json(await promovoteRealUsers(c.env.DB, { reviewEmail: c.env.REVIEW_EMAIL, released: parseVersions(c.req.query("released")) }));
  } catch (e) {
    if (/no such column/i.test(String(e?.message))) return fail(c, 503, "not_ready", "Migration 0043 is not applied yet.");
    throw e;
  }
});

// Duel picks from the app: one per pair per viewer per day. Both promos must be live. Read only by the admin page.
app.post("/v1/duel", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const a = String(b.a || ""), d = String(b.b || ""), pick = String(b.pick || "");
  if (!a || !d || a === d || (pick !== a && pick !== d)) return fail(c, 400, "bad_pick", "Bad pick.");
  const v = await viewer(c);
  const key = v?.profile ? `p:${v.profile.id}` : DEVICE_RE.test(b.deviceId || "") ? `d:${b.deviceId}` : null;
  if (!key) return fail(c, 400, "bad_device", "Missing device id.");
  const db = c.env.DB;
  const live = await db.prepare("select count(*) n from promos pr join profiles p on p.id = pr.creator_profile_id where pr.id in (?, ?) and pr.status = 'live' and p.status = 'active'").bind(a, d).first();
  if (live?.n !== 2) return c.json({ ok: true, counted: false });
  const [x, y] = a < d ? [a, d] : [d, a];
  const r = await db.prepare("insert or ignore into duel_picks (day, a, b, pick, viewer_key) values (?, ?, ?, ?, ?)").bind(today(), x, y, pick, key).run();
  return c.json({ ok: true, counted: !!r.meta.changes });
});

// The stored form of an outbound link: no utm tags, no trailing slash (withUtm adds a "/" to bare domains).
const plainUrl = (raw) => {
  try {
    const u = new URL(String(raw || ""));
    for (const k of ["utm_source", "utm_medium", "utm_campaign"]) u.searchParams.delete(k);
    return u.toString().replace(/\/$/, "");
  } catch { return ""; }
};
// Profile link taps: one per viewer per link per day; the owner's own taps do not count.
app.post("/v1/events/link", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const v = await viewer(c);
  const key = v?.profile ? `p:${v.profile.id}` : DEVICE_RE.test(b.deviceId || "") ? `d:${b.deviceId}` : null;
  if (!key) return fail(c, 400, "bad_device", "Missing device id.");
  const db = c.env.DB;
  const link = await db.prepare(
    "select l.profile_id, l.canonical_url from profile_links l join profiles p on p.id = l.profile_id where p.handle = ? and p.status = 'active' and l.safety_status = 'safe' and rtrim(l.canonical_url, '/') = ?",
  ).bind(String(b.handle || "").toLowerCase(), plainUrl(b.url)).first();
  if (!link) return c.json({ ok: true, counted: false });
  if (v?.profile?.id === link.profile_id) return c.json({ ok: true, counted: false });
  const r = await db.prepare("insert or ignore into link_click_events (profile_id, url, viewer_key, day) values (?, ?, ?, ?)").bind(link.profile_id, link.canonical_url, key, today()).run();
  return c.json({ ok: true, counted: !!r.meta.changes });
});
app.post("/v1/events/view", (c) => trackEvent(c, "view_events"));
app.post("/v1/events/click", (c) => trackEvent(c, "click_events"));

const REPORT_REASONS = ["undisclosed_ai", "impersonation", "spam_or_scam", "malicious_link", "nudity_or_sexual", "hate_or_harassment", "violence", "copyright", "trademark", "minor", "misleading_perk", "perk_not_working", "asks_for_votes_or_follows", "other"];
const REPORT_TARGETS = ["profile", "promo", "link", "perk", "hashtag", "bio", "avatar", "banner", "display_name", "chain"];
app.post("/v1/reports", async (c) => {
  const v = await viewer(c);
  if (!v) return fail(c, 401, "auth_required", "Sign in to report.");
  const b = await c.req.json().catch(() => ({}));
  if (!REPORT_REASONS.includes(b.reason) || !REPORT_TARGETS.includes(b.targetType) || !b.targetId) return fail(c, 400, "bad_report", "Choose what is wrong.");
  const db = c.env.DB;
  let targetProfile = null;
  if (b.targetType === "promo") targetProfile = (await db.prepare("select creator_profile_id as id from promos where id = ?").bind(b.targetId).first())?.id;
  else if (b.targetType === "profile") targetProfile = (await db.prepare("select id from profiles where id = ? or handle = ?").bind(b.targetId, b.targetId).first())?.id;
  // Chain race: a chain name is the owner's text. Stored as a display_name report with a [chain] tag (the reports
  // table check list predates chains); the moderator renames it from /admin/zincir.
  else if (b.targetType === "chain") {
    const ch = await db.prepare("select owner_profile_id as id from chains where id = ?").bind(String(b.targetId)).first().catch(() => null);
    if (!ch) return fail(c, 404, "not_found", "Chain not found.");
    targetProfile = ch.id; b.details = ("[chain] " + (b.details || "")).slice(0, 500); b.targetType = "display_name";
  }
  const priority = ["minor", "malicious_link"].includes(b.reason) ? 1 : ["spam_or_scam", "nudity_or_sexual", "hate_or_harassment", "violence"].includes(b.reason) ? 2 : 3;
  await db.prepare("insert into reports (id, reporter_user_id, target_type, target_id, target_profile_id, reason, details, priority) values (?, ?, ?, ?, ?, ?, ?, ?)")
    // "Undisclosed AI" is stored as other with a tag: the reports table check list predates it.
    .bind(uuid(), v.user.id, b.targetType, String(b.targetId).slice(0, 64), targetProfile || null, b.reason === "undisclosed_ai" ? "other" : b.reason,
      b.reason === "undisclosed_ai" ? ("[undisclosed_ai] " + (b.details || "")).slice(0, 500) : b.details ? String(b.details).slice(0, 500) : null, priority).run();
  // Minor reports go to the top of the moderator queue (priority 1). A moderator decides; nothing is limited
  // automatically, so a few fake accounts cannot take down a creator (security review 2026-10-09).
  return c.json({ ok: true }, 201);
});

app.post("/v1/blocks/:handle", async (c) => {
  const [v, err] = await requireProfile(c);
  if (err) return err;
  const db = c.env.DB;
  const t = await db.prepare("select id from profiles where handle = ?").bind(c.req.param("handle").toLowerCase()).first();
  if (!t || t.id === v.profile.id) return fail(c, 404, "not_found", "Profile not found.");
  const unfollow = await db.prepare("delete from follows where (follower_profile_id = ?1 and creator_profile_id = ?2) or (follower_profile_id = ?2 and creator_profile_id = ?1)").bind(v.profile.id, t.id).run();
  await db.batch([
    db.prepare("insert or ignore into blocks (blocker_profile_id, blocked_profile_id) values (?, ?)").bind(v.profile.id, t.id),
    db.prepare("update profiles set follower_count = (select count(*) from follows where creator_profile_id = profiles.id) where id in (?, ?)").bind(v.profile.id, t.id),
  ]);
  return c.json({ ok: true, blocked: true, removedFollows: unfollow.meta.changes });
});

app.delete("/v1/blocks/:handle", async (c) => {
  const [v, err] = await requireProfile(c);
  if (err) return err;
  const t = await c.env.DB.prepare("select id from profiles where handle = ?").bind(c.req.param("handle").toLowerCase()).first();
  if (t) await c.env.DB.prepare("delete from blocks where blocker_profile_id = ? and blocked_profile_id = ?").bind(v.profile.id, t.id).run();
  return c.json({ ok: true, blocked: false });
});

// ------------------------------------------------------------------ payments
// In-app purchases ship in version 2: Apple and Google will be verified directly here (no RevenueCat).

// A creator spends a verified purchase on one of their live promos.
app.post("/v1/boosts", async (c) => {
  const [v, err] = await requireProfile(c, "creator");
  if (err) return err;
  const b = await c.req.json().catch(() => ({}));
  const db = c.env.DB;
  const purchase = await db.prepare(
    "select pu.id, pr.boost_hours from purchases pu join iap_products pr on pr.id = pu.product_id where pu.id = ? and pu.profile_id = ? and pu.status = 'active' and pr.kind = 'boost'",
  ).bind(b.purchaseId, v.profile.id).first();
  if (!purchase) return fail(c, 404, "purchase_not_found", "No unused boost found.");
  const promo = await db.prepare("select id from promos where id = ? and creator_profile_id = ? and status = 'live'").bind(b.promoId, v.profile.id).first();
  if (!promo) return fail(c, 404, "not_found", "Promo not found.");
  const start = new Date(), end = new Date(start.getTime() + purchase.boost_hours * 3600e3);
  await db.batch([
    db.prepare("insert into boosts (id, purchase_id, promo_id, starts_at, ends_at, status) values (?, ?, ?, ?, ?, 'running')").bind(uuid(), purchase.id, promo.id, start.toISOString(), end.toISOString()),
    db.prepare("update purchases set status = 'consumed' where id = ?").bind(purchase.id),
  ]);
  return c.json({ ok: true, endsAt: end.toISOString() }, 201);
});

app.notFound((c) => fail(c, 404, "not_found", "Not found."));
app.onError((e, c) => {
  console.error(e);
  return fail(c, 500, "server_error", "Something went wrong. Try again.");
});

// ------------------------------------------------------------------ daily jobs
// Resolves calls by the crowd that came after them (per call, so new scouts can be right too).
// Rules (expert review round 2):
// * A call is checked 7 days after it was made. If fewer than RESOLVE_MIN_LATER later valid calls exist, it stays
//   open and is checked again daily, up to RESOLVE_MAX_DAYS; then it is void ("not enough scouts, no points lost").
// * "Will blow up" is right when the promo's later "will blow up" share is at or above the bar: the median share of
//   the promos resolved in the last 7 days (at least BAR_MIN_PROMOS of them), else 50%. This stops "yes to
//   everything" from winning. "Not for me" is right when the share is below the bar.
// * Only score eligible calls earn points (the first 7 calls per scout per UTC day). Every call still gets a result.
// * Early multiplier by percentile among all valid calls on that promo: first 10% x3, next 20% x2, else x1.
//   Right "Will blow up" = 10 x multiplier, right "Not for me" = 5. A wrong call never costs points.
// Scout Score is reputation only, never cash.
// A call needs this many later calls on the same promo to resolve. During the beta (fewer than BETA_SCOUTS
// scouts calling in a week) 5 is enough, so early scouts are not left with void results.
const RESOLVE_MIN_LATER = 10;
const RESOLVE_MIN_LATER_BETA = 5;
const BETA_SCOUTS = 50;
const RESOLVE_MAX_DAYS = 21;
const BAR_MIN_PROMOS = 5;
// Levels: level L starts at 25 x (L - 1)^2 points, so one right early call reaches level 2.
const levelFor = (score) => 1 + Math.floor(Math.sqrt(Math.max(0, score) / 25));
const nextLevelAt = (level) => 25 * level * level;
const LEVEL_SQL = `(case ${Array.from({ length: 19 }, (_, i) => 20 - i).map((l) => `when scout_score >= ${25 * (l - 1) * (l - 1)} then ${l}`).join(" ")} else 1 end)`;
const SCORED_CALLS_PER_DAY = 7;
// Beta threshold (CEO 2026-12-21): the Worker var CALL_MIN_LATER sets how many later calls a call needs while there
// are fewer than BETA_SCOUTS scouts a week (default RESOLVE_MIN_LATER_BETA). One setting takes it back to 5 when
// promos get about 5 calls each. Calls that already ended void are never scored again (the resolver reads pending only).
export const betaMinLater = (env) => {
  const n = Number(env?.CALL_MIN_LATER);
  return Number.isInteger(n) && n >= 1 && n <= RESOLVE_MIN_LATER ? n : RESOLVE_MIN_LATER_BETA;
};
async function minLater(db, env) {
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  const r = await db.prepare("select count(distinct scout_profile_id) as n from calls where created_at >= ?").bind(since).first();
  return (r?.n || 0) < BETA_SCOUTS ? betaMinLater(env) : RESOLVE_MIN_LATER;
}
// The bar a "Will blow up" share must reach: the median share of promos called in the last 14 days, never below 50%.
async function crowdBar(db, need) {
  const since = new Date(Date.now() - 14 * 864e5).toISOString();
  const { results } = await db.prepare(
    `select promo_id, avg(choice = 'will_blow_up') as share from calls where is_valid = 1 and created_at >= ?
     group by promo_id having count(*) >= ?`,
  ).bind(since, need).all();
  if (results.length < BAR_MIN_PROMOS) return 0.5;
  const shares = results.map((r) => r.share).sort((a, b) => a - b);
  const mid = Math.floor(shares.length / 2);
  return Math.max(0.5, shares.length % 2 ? shares[mid] : (shares[mid - 1] + shares[mid]) / 2);
}
// Set based so one run stays far under the Workers Free limit of 50 D1 queries per invocation:
// about 10 queries per run whatever the number of due calls (up to RESOLVE_BATCH).
const RESOLVE_BATCH = 500;
async function resolveCalls(db, env) {
  const due = new Date(Date.now() - CALL_DAYS * 864e5).toISOString();
  const expire = new Date(Date.now() - RESOLVE_MAX_DAYS * 864e5).toISOString();
  const need = await minLater(db, env);
  const bar = await crowdBar(db, need);
  const t = now();
  // Lock (2026-11-26): only one run at a time. A run takes the lock unless another run took it in the last 15
  // minutes; a run that cannot take it does nothing. The lock is given back at the end, and a crashed run frees it
  // after 15 minutes.
  const stale = new Date(Date.now() - 15 * 60e3).toISOString();
  const lock = await db.prepare(
    `insert into job_runs (name, ran_at, info) values ('resolve_calls_lock', ?, 'running')
     on conflict (name) do update set ran_at = excluded.ran_at, info = 'running' where job_runs.info <> 'running' or job_runs.ran_at < ?`,
  ).bind(t, stale).run();
  if (!lock?.meta?.changes) return 0;
  try {
  const { results: batch } = await db.prepare(
    `select id, scout_profile_id, promo_id, choice, voter_ordinal, score_eligible, created_at from calls
     where outcome = 'pending' and is_valid = 1 and created_at < ? and (resolved_at is null or resolved_at < ?) order by created_at limit ?`,
  ).bind(due, new Date(Date.now() - 20 * 3600e3).toISOString(), RESOLVE_BATCH).all();
  let done = 0;
  if (batch.length) {
    // Every valid call on the promos involved, in one query; later counts are computed here.
    const promoIds = [...new Set(batch.map((c) => c.promo_id))];
    const { results: all } = await db.prepare(
      `select ca.id, ca.promo_id, ca.choice, ca.created_at, p.created_at as account_at from calls ca join profiles p on p.id = ca.scout_profile_id
       where ca.is_valid = 1 and ca.promo_id in (select value from json_each(?))`,
    ).bind(JSON.stringify(promoIds)).all();
    // Collusion guard: later calls count only from accounts at least 3 days old, so a ring of fresh accounts cannot flip a result.
    // An account counts only if it was at least 3 days old when it made that call.
    const oldEnough = (c) => Date.parse(c.created_at) - Date.parse(c.account_at) >= 3 * 864e5;
    const byPromo = new Map();
    for (const c of all) { if (!byPromo.has(c.promo_id)) byPromo.set(c.promo_id, []); byPromo.get(c.promo_id).push(c); }
    const recheck = [], resolved = [], perScout = new Map();
    for (const call of batch) {
      const calls = byPromo.get(call.promo_id) || [];
      const later = calls.filter((c) => c.created_at > call.created_at && c.id !== call.id && oldEnough(c));
      const n = later.length, share = n ? later.filter((c) => c.choice === "will_blow_up").length / n : 0;
      if (n < need && call.created_at >= expire) { recheck.push(call.id); continue; } // check again tomorrow
      let o = "void", d = 0, m = null;
      if (n >= need) {
        const right = call.choice === "will_blow_up" ? share >= bar : share < bar;
        o = right ? "correct" : "incorrect";
        const pct = (call.voter_ordinal || 1) / Math.max(1, calls.length);
        m = pct <= 0.1 ? 3 : pct <= 0.3 ? 2 : 1;
        // Same pay for both sides, so tapping "Will blow up" on everything is not the best strategy.
        if (right && call.score_eligible) d = 10 * m;
      }
      const ci = o === "correct" && call.choice === "will_blow_up" && m === 3 ? 1 : 0;
      resolved.push({ id: call.id, o, d, m, ci, p: call.scout_profile_id });
      if (o !== "void") {
        const s = perScout.get(call.scout_profile_id) || { p: call.scout_profile_id, d: 0, wbu: 0, ok: 0, ci: 0 };
        s.d += d; s.ci += ci;
        if (call.choice === "will_blow_up") { s.wbu += 1; if (o === "correct") s.ok += 1; }
        perScout.set(call.scout_profile_id, s);
      }
    }
    const R = JSON.stringify(resolved), S = JSON.stringify([...perScout.values()]);
    const stmts = [];
    if (recheck.length) stmts.push(db.prepare("update calls set resolved_at = ? where id in (select value from json_each(?))").bind(t, JSON.stringify(recheck)));
    // Idempotent (2026-11-26): a call is resolved only while still pending, and scores, levels and score events are
    // counted from the calls THIS run resolved (resolved_at = t), not from the list it planned. Two overlapping runs
    // therefore never add the same points twice: the second run's update finds no pending call and adds nothing.
    if (resolved.length) stmts.push(db.prepare(
      `update calls set outcome = j.value ->> 'o', score_delta = j.value ->> 'd', multiplier = j.value ->> 'm', is_called_it = j.value ->> 'ci', resolved_at = ?
       from json_each(?) j where calls.id = j.value ->> 'id' and calls.outcome = 'pending'`,
    ).bind(t, R));
    if (perScout.size) {
      const mine = "select id from calls where id in (select value ->> 'id' from json_each(?)) and resolved_at = ? and outcome in ('correct', 'incorrect')";
      stmts.push(db.prepare("insert or ignore into scout_stats (profile_id) select value ->> 'p' from json_each(?)").bind(S));
      stmts.push(db.prepare(
        `with r as (
           select scout_profile_id as p, sum(coalesce(score_delta, 0)) as d, sum(choice = 'will_blow_up') as wbu,
             sum(choice = 'will_blow_up' and outcome = 'correct') as ok, sum(is_called_it) as ci
           from calls where id in (${mine}) group by scout_profile_id)
         update scout_stats set scout_score = scout_score + r.d, calls_resolved_wbu = calls_resolved_wbu + r.wbu,
           calls_correct_wbu = calls_correct_wbu + r.ok, called_it_count = called_it_count + r.ci, updated_at = ?
         from r where scout_stats.profile_id = r.p`,
      ).bind(R, t, t));
      stmts.push(db.prepare(`update scout_stats set level = ${LEVEL_SQL} where profile_id in (select value ->> 'p' from json_each(?))`).bind(S));
      stmts.push(db.prepare(
        `insert into score_events (profile_id, delta, reason, call_id)
         select scout_profile_id, score_delta, 'call_correct', id from calls where id in (${mine}) and score_delta > 0`,
      ).bind(R, t));
    }
    if (stmts.length) await db.batch(stmts);
    done = resolved.length;
  }
  await db.prepare("insert into job_runs (name, ran_at, info) values ('resolve_calls', ?, ?) on conflict (name) do update set ran_at = excluded.ran_at, info = excluded.info")
    .bind(t, JSON.stringify({ resolved: done, due: batch.length, bar, need })).run().catch(() => {});
  return done;
  } finally {
    await db.prepare("update job_runs set info = 'free' where name = 'resolve_calls_lock' and ran_at = ?").bind(t).run().catch(() => {});
  }
}

// Forgiving weekly streak: a week counts when a scout makes calls on at least STREAK_DAYS different days
// (Monday to Sunday, UTC). A missed week uses a freeze if one is saved; a freeze is earned every 4 counted
// weeks (at most 2). Runs once per week from the daily job; the job_runs row makes it safe to re-run.
const STREAK_DAYS = 3;
const weekStart = (d) => { const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x; };
async function weeklyStreaks(db) {
  const thisWeek = weekStart(new Date());
  const lastWeek = new Date(thisWeek.getTime() - 7 * 864e5);
  const key = `streaks:${lastWeek.toISOString().slice(0, 10)}`;
  if (await db.prepare("select 1 from job_runs where name = ?").bind(key).first()) return;
  const from = lastWeek.toISOString(), to = thisWeek.toISOString();
  await db.batch([
    db.prepare("insert or ignore into scout_stats (profile_id) select distinct scout_profile_id from calls where created_at >= ? and created_at < ?").bind(from, to),
    // Counted week: streak + 1, a freeze every 4 weeks (max 2).
    db.prepare(`update scout_stats set current_streak_weeks = current_streak_weeks + 1,
        best_streak_weeks = max(best_streak_weeks, current_streak_weeks + 1),
        freezes_available = min(2, freezes_available + (case when (current_streak_weeks + 1) % 4 = 0 then 1 else 0 end)),
        updated_at = ?3
      where profile_id in (select scout_profile_id from calls where created_at >= ?1 and created_at < ?2
        group by scout_profile_id having count(distinct substr(created_at, 1, 10)) >= ${STREAK_DAYS})`).bind(from, to, now()),
    // Missed week with a streak running: spend a freeze, else the streak ends.
    db.prepare(`update scout_stats set
        freezes_available = case when freezes_available > 0 then freezes_available - 1 else 0 end,
        current_streak_weeks = case when freezes_available > 0 then current_streak_weeks else 0 end,
        updated_at = ?3
      where current_streak_weeks > 0 and profile_id not in (select scout_profile_id from calls where created_at >= ?1 and created_at < ?2
        group by scout_profile_id having count(distinct substr(created_at, 1, 10)) >= ${STREAK_DAYS})`).bind(from, to, now()),
    db.prepare("insert into job_runs (name, ran_at) values (?, ?)").bind(key, now()),
  ]);
}

// R2 keys of everything an account stored with us (only files under our own /media/ address).
async function accountFiles(db, userId, base) {
  const keys = new Set();
  const add = (u) => { if (typeof u === "string" && u.startsWith(base)) keys.add(u.slice(base.length)); };
  try {
    const [assets, profs, vids] = await db.batch([
      db.prepare("select r2_key from media_assets where owner_user_id = ?").bind(userId),
      db.prepare("select avatar_url, banner_url from profiles where owner_user_id = ?").bind(userId),
      db.prepare("select v.mp4_url, v.webm_url, v.poster_url from promo_videos v join promos pr on pr.id = v.promo_id join profiles p on p.id = pr.creator_profile_id where p.owner_user_id = ?").bind(userId),
    ]);
    for (const r of assets.results) if (r.r2_key) keys.add(r.r2_key);
    for (const r of profs.results) { add(r.avatar_url); add(r.banner_url); }
    for (const r of vids.results) { add(r.mp4_url); add(r.webm_url); add(r.poster_url); }
  } catch (e) { console.error("account files", e); }
  return [...keys];
}
// Files whose profile no longer exists (a file delete that failed after an account was removed): tried again every day.
// Careful on purpose: only our two folders, only files older than a day, at most 200 a run, and any database error or
// an empty profile table stops it before a single delete.
export async function sweepFiles(env, limit = 200) {
  if (!env.MEDIA?.list) return 0;
  const some = await env.DB.prepare("select count(*) as n from profiles").first();
  if (!some?.n) return 0;
  const drop = [], old = Date.now() - 864e5;
  for (const prefix of ["profiles/", "promos/"]) {
    let cursor;
    for (let page = 0; page < 20 && drop.length < limit; page++) {
      const r = await env.MEDIA.list({ prefix, limit: 500, cursor });
      // A file belongs to its profile, and a promo file also to its promo.
      const old1 = r.objects.filter((o) => +new Date(o.uploaded) < old).map((o) => [o.key, ...o.key.split("/").slice(1, 3)]).filter(([, id]) => /^[a-f0-9-]{36}$/.test(id || ""));
      const alive = async (table, list) => {
        const ids = [...new Set(list)], known = new Set();
        for (let i = 0; i < ids.length; i += 80) {
          const part = ids.slice(i, i + 80);
          const { results } = await env.DB.prepare(`select id from ${table} where id in (${part.map(() => "?").join(",")})`).bind(...part).all();
          for (const x of results) known.add(x.id);
        }
        return known;
      };
      const profs = await alive("profiles", old1.map((x) => x[1]));
      const proms = prefix === "promos/" ? await alive("promos", old1.map((x) => x[2]).filter((x) => /^[a-f0-9-]{36}$/.test(x || ""))) : null;
      for (const [key, pid, promo] of old1) if (!profs.has(pid) || (proms && /^[a-f0-9-]{36}$/.test(promo || "") && !proms.has(promo))) drop.push(key);
      if (!r.truncated) break;
      cursor = r.cursor;
    }
  }
  const now200 = drop.slice(0, limit);
  if (now200.length) { await env.MEDIA.delete(now200); console.log("file sweep", now200.length); }
  return now200.length;
}
async function daily(env) {
  const db = env.DB;
  // Drafts nobody touched for 7 days and never sent (a founder draft waiting for a yes has a sent time) are deleted with their files (uploads, founder decision 2026-10-16).
  const oldDrafts = await db.prepare("select pr.id, v.mp4_url, v.poster_url from promos pr left join promo_videos v on v.promo_id = pr.id where pr.status = 'draft' and pr.submitted_at is null and pr.updated_at < ? and not exists (select 1 from creator_details d where d.profile_id = pr.creator_profile_id and d.founder_owned = 1) limit 200")
    .bind(new Date(Date.now() - 7 * 864e5).toISOString()).all();
  const base = `${env.API_URL || "https://api.promovote.com"}/media/`;
  for (const r of oldDrafts.results) try { // one draft that cannot go never stops the rest of the day's work
    // The row first, its files only when the row really went: a draft sent to review meanwhile keeps its video.
    const gone = await db.prepare("delete from promos where id = ? and status = 'draft' and submitted_at is null and updated_at < ?").bind(r.id, new Date(Date.now() - 7 * 864e5).toISOString()).run();
    if (!gone.meta.changes) continue;
    for (const u of [r.mp4_url, r.poster_url]) if (u && u.startsWith(base)) await env.MEDIA?.delete(u.slice(base.length)).catch(() => {});
  } catch (e) { console.error("draft_cleanup_failed", e?.message); }
  const cutoff = new Date(Date.now() - 30 * 864e5).toISOString();
  // Hard delete accounts whose 30 day grace has ended (cascades to profile, follows, saves, calls, feedback).
  const { results } = await db.prepare(
    "select dr.user_id from data_requests dr where dr.kind = 'delete_account' and dr.status = 'pending' and dr.created_at < ?",
  ).bind(cutoff).all();
  // Audit 2026-12-17: every step is guarded by the same check in ONE batch, so a person who signs in again while this
  // job runs (their request turns cancelled) is never deleted; deletion_log gets the first PENDING request time.
  const PENDING = "exists (select 1 from data_requests where user_id = ?1 and kind = 'delete_account' and status = 'pending' and created_at < ?2)";
  for (const r of results) {
    const u = r.user_id, done = now();
    const logAndDelete = [
      // The creators this person followed lose one follower, in the same transaction as the delete.
      db.prepare(`update profiles set follower_count = max(follower_count - 1, 0) where id in (select f.creator_profile_id from follows f join profiles p on p.id = f.follower_profile_id where p.owner_user_id = ?1) and ${PENDING}`).bind(u, cutoff),
      db.prepare(`insert into deletion_log (user_id, requested_at, completed_at) select ?1, (select min(created_at) from data_requests where user_id = ?1 and kind = 'delete_account' and status = 'pending'), ?3 where ${PENDING}`).bind(u, cutoff, done),
      db.prepare(`delete from "user" where id = ?1 and ${PENDING}`).bind(u, cutoff),
    ];
    // Open review flags that name this person lose the name with the profile, and two nameless ones of a chain would
    // collide (chain_flags_once). A same phone flag has nobody left to decide about; a fast branch flag stays open for
    // the held people and keeps its own mark.
    const mine = "decision is null and profile_id in (select id from profiles where owner_user_id = ?1)";
    const chainFlags = [
      db.prepare(`update chain_flags set decision = 'left' where reason <> 'fast_branch' and ${mine} and ${PENDING}`).bind(u, cutoff),
      db.prepare(`update chain_flags set reason = 'fast_branch:' || id where reason = 'fast_branch' and ${mine} and ${PENDING}`).bind(u, cutoff),
    ];
    const extras = [
      // Push tokens also go by the profile cascade; deleted by name so it never depends on it.
      db.prepare(`delete from push_tokens where profile_id in (select id from profiles where owner_user_id = ?1) and ${PENDING}`).bind(u, cutoff),
      // Feedback with the guest items from the same phone (the cascade only takes the account's).
      db.prepare(`delete from feedback where profile_id is null and device_hash in (select device_hash from feedback where device_hash is not null and profile_id in (select id from profiles where owner_user_id = ?1)) and ${PENDING}`).bind(u, cutoff),
      db.prepare(`delete from feedback where profile_id in (select id from profiles where owner_user_id = ?1) and ${PENDING}`).bind(u, cutoff),
    ];
    // The account's stored files (pictures, promo videos and posters): read before the rows go, removed once the
    // account is really gone (a person who signed in again meanwhile keeps everything).
    const files = await accountFiles(db, u, base);
    // One account that cannot be deleted today never stops the others or the rest of this job; it is tried tomorrow.
    try { await db.batch([...extras, ...chainFlags, ...logAndDelete]); }
    catch (e) {
      // A database without the push, feedback or chain tables (older migrations) still deletes the account.
      const old = /no such table/i.test(String(e?.message || e));
      const e2 = old ? await db.batch(logAndDelete).then(() => null, (x) => x) : e;
      if (e2) { console.error("account delete", e2); continue; }
    }
    const gone = !(await db.prepare('select 1 from "user" where id = ?').bind(u).first());
    if (gone && files.length && env.MEDIA) await env.MEDIA.delete(files).catch((e) => console.error("account files", e));
  }
  await db.batch([
    db.prepare("update boosts set status = 'done' where status = 'running' and ends_at < ?").bind(now()),
    db.prepare('delete from "verification" where expiresAt < ?').bind(now()),
    db.prepare('delete from "session" where expiresAt < ?').bind(now()),
    db.prepare("delete from view_events where day < ?").bind(new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10)),
    db.prepare("insert into job_runs (name, ran_at) values ('daily', ?) on conflict (name) do update set ran_at = excluded.ran_at").bind(now()),
  ]);
  await cleanOldFeedback(db);
  await sweepFiles(env).catch((e) => console.error("file sweep", e));
}

// ------------------------------------------------------------------ social posting (PromoVote's own X account)
// OAuth 1.0a user context (the app's key and secret plus the account's access token and secret, all Worker secrets).
const pct = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (ch) => "%" + ch.charCodeAt(0).toString(16).toUpperCase());
// Signs one request. Query parameters are part of the signature; JSON and multipart bodies are not.
async function xAuth(env, method, url, query = {}) {
  const oauth = {
    oauth_consumer_key: env.X_API_KEY, oauth_nonce: crypto.randomUUID().replace(/-/g, ""), oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: String(Math.floor(Date.now() / 1000)), oauth_token: env.X_ACCESS_TOKEN, oauth_version: "1.0",
  };
  const all = { ...oauth, ...query };
  const params = Object.keys(all).sort().map((k) => `${pct(k)}=${pct(all[k])}`).join("&");
  const base = `${method}&${pct(url)}&${pct(params)}`;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(`${pct(env.X_API_SECRET)}&${pct(env.X_ACCESS_SECRET)}`), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const sig = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(base)))));
  return "OAuth " + Object.entries({ ...oauth, oauth_signature: sig }).map(([k, v]) => `${pct(k)}="${pct(v)}"`).join(", ");
}

async function xCall(env, method, url, { query = {}, json, form } = {}) {
  const qs = Object.keys(query).length ? "?" + Object.entries(query).map(([k, v]) => `${pct(k)}=${pct(v)}`).join("&") : "";
  const headers = { Authorization: await xAuth(env, method, url, query) };
  let body;
  if (json) { headers["Content-Type"] = "application/json"; body = JSON.stringify(json); }
  else if (form) body = form;
  const r = await fetch(url + qs, { method, headers, body });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${r.status} ${j.detail || j.title || JSON.stringify(j).slice(0, 200)}`);
  return j;
}

// Chunked v2 media upload for a video (or image) at a public https URL on our own domain; returns the media id.
async function xUploadMedia(env, mediaUrl) {
  const daily = mediaUrl.startsWith("https://api.promovote.com/media/") ? mediaUrl.slice("https://api.promovote.com/media/".length) : null;
  if (daily !== null && !DAILY_KEY.test(daily)) throw new Error("media_url: unknown api.promovote.com media");
  if (daily === null && !/^https:\/\/promovote\.com\//.test(mediaUrl)) throw new Error("media_url must be on https://promovote.com/");
  // Daily videos are read straight from R2; site media through the service binding when present (a Worker fetching
  // another Worker on the same zone by URL can be refused).
  let res;
  if (daily !== null) {
    const obj = await env.MEDIA?.get(daily);
    res = obj ? new Response(obj.body, { headers: { "content-type": obj.httpMetadata?.contentType || "video/mp4" } }) : new Response(null, { status: 404 });
  } else res = env.LANDING ? await env.LANDING.fetch(new Request(mediaUrl)) : await fetch(mediaUrl);
  if (!res.ok) throw new Error(`media fetch ${res.status}`);
  const type = (res.headers.get("content-type") || "video/mp4").split(";")[0];
  const blob = await res.blob();
  const video = type.startsWith("video/");
  const init = await xCall(env, "POST", "https://api.x.com/2/media/upload/initialize", {
    json: { media_type: type, total_bytes: blob.size, media_category: video ? "tweet_video" : "tweet_image" },
  });
  const id = init.data?.id;
  if (!id) throw new Error("media init: no id");
  const CHUNK = 4 * 1024 * 1024;
  for (let i = 0, seg = 0; i < blob.size; i += CHUNK, seg++) {
    const form = new FormData();
    form.append("segment_index", String(seg));
    form.append("media", blob.slice(i, i + CHUNK), "chunk");
    await xCall(env, "POST", `https://api.x.com/2/media/upload/${id}/append`, { form });
  }
  let info = (await xCall(env, "POST", `https://api.x.com/2/media/upload/${id}/finalize`)).data?.processing_info;
  // Videos are processed by X after finalize; wait until ready (at most about 2 minutes).
  for (let n = 0; info && info.state !== "succeeded"; n++) {
    if (info.state === "failed" || n > 20) throw new Error(`media processing ${info.state}: ${JSON.stringify(info.error || {}).slice(0, 120)}`);
    await new Promise((ok) => setTimeout(ok, Math.min(10, info.check_after_secs || 3) * 1000));
    info = (await xCall(env, "GET", "https://api.x.com/2/media/upload", { query: { command: "STATUS", media_id: id } })).data?.processing_info;
  }
  return id;
}

async function xPost(env, text, mediaUrl) {
  const json = { text };
  if (mediaUrl) json.media = { media_ids: [await xUploadMedia(env, mediaUrl)] };
  const j = await xCall(env, "POST", "https://api.x.com/2/tweets", { json });
  return j.data?.id;
}

// Reads public stats twice per post: once a day after posting and once three days after (reads are billed per post,
// so refreshing every post every day would soon cost more than posting). Runs from the hourly job; 100 ids per request.
async function refreshSocialStats(env) {
  if (!env.X_API_KEY || !env.X_ACCESS_TOKEN) return;
  const db = env.DB;
  const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();
  const { results } = await db.prepare(
    `select id, external_id from social_posts where status = 'posted' and external_id is not null and (
       (stats_at is null and posted_at <= ?1) or
       (posted_at <= ?2 and posted_at > ?3 and stats_at < strftime('%Y-%m-%dT%H:%M:%fZ', posted_at, '+60 hours')))
     limit 100`,
  ).bind(ago(24), ago(72), ago(120)).all();
  if (!results.length) return;
  const j = await xCall(env, "GET", "https://api.x.com/2/tweets", { query: { ids: results.map((r) => r.external_id).join(","), "tweet.fields": "public_metrics" } });
  const byExt = new Map((j.data || []).map((t) => [t.id, t.public_metrics || {}]));
  // Deleted posts come back without data; stamp them too so they are not read again.
  await db.batch(results.map((r) => {
    const m = byExt.get(r.external_id) || {};
    return db.prepare("update social_posts set impressions = coalesce(?, impressions), likes = coalesce(?, likes), reposts = coalesce(?, reposts), replies = coalesce(?, replies), bookmarks = coalesce(?, bookmarks), stats_at = ? where id = ?")
      .bind(m.impression_count ?? null, m.like_count ?? null, m.retweet_count ?? null, m.reply_count ?? null, m.bookmark_count ?? null, now(), r.id);
  }));
}

// One due post per hourly run at most, so a backlog never floods the account.
// graceMs: the hourly :07 run passes 5 minutes so it only picks up a post the :00 run missed (Cloudflare skipped
// every "0 * * * *" run on 2026-10-09), never one the :00 run is about to send.
async function postDueSocial(env, graceMs = 0) {
  if (!env.X_API_KEY || !env.X_API_SECRET || !env.X_ACCESS_TOKEN || !env.X_ACCESS_SECRET) return;
  const db = env.DB;
  const due = new Date(Date.now() - graceMs).toISOString();
  const p = await db.prepare("select id, body, media_url from social_posts where status = 'queued' and network = 'x' and scheduled_at <= ? order by scheduled_at limit 1").bind(due).first();
  if (!p) return;
  // Taken before posting, so overlapping runs, or a run that stops after X answered, never post it again. A post that
  // stays on 'failed' with this note was maybe sent: look at the account before queueing it again.
  const mine = await db.prepare("update social_posts set status = 'failed', error = 'sending, no answer recorded' where id = ? and status = 'queued'").bind(p.id).run();
  if (mine.meta.changes !== 1) return;
  try {
    const id = await xPost(env, p.body, p.media_url);
    await db.prepare("update social_posts set status = 'posted', posted_at = ?, external_id = ?, error = null where id = ?").bind(now(), id || null, p.id).run();
  } catch (e) {
    await db.prepare("update social_posts set status = 'failed', error = ? where id = ?").bind(String(e?.message || e).slice(0, 300), p.id).run();
  }
}

// Zincir Yarışı (chain race), behind CHAINS_ON (off by default). See src/chains.js.
mountChains(app, { viewer, requireProfile, fail, adminOk });
// Race news push (opt in, at most one a week), behind CHAINS_ON and CHAIN_PUSH_ON. See src/push.js.
mountPush(app, { viewer, fail });
mountReports(app, { adminOk, fail });
// Geri bildirim (in-app feedback). See src/feedback.js and docs/geri-bildirim.md.
mountFeedback(app, { viewer, fail, adminOk });

export default {
  fetch: app.fetch,
  // Hourly at minute 7: resolve calls (so "Result Oct 14" is true in every time zone). Daily (04:17 UTC): deletions,
  // cleanup and the weekly streak, in their own run so the two jobs never share the per invocation query budget.
  // On the hour: social posts (founder request: round times like 13:00). Minutes 0 and 7 are one trigger since
  // 2026-12-16 (src/cron.js); each step's failure is logged and the next step still runs, as before.
  scheduled: (event, env, ctx) => ctx.waitUntil(runCron(event, cronJobs(env))),
};

export function cronJobs(env) {
  return {
    daily: [
      ["daily", () => daily(env)],
      ["streaks", () => weeklyStreaks(env.DB)],
    ],
    on_the_hour: [
      ["social", () => postDueSocial(env)],
      ["store_stats", () => collectStoreStats(env)],
      ["store_reviews", () => collectReviews(env)],
      ["store_info", () => collectStoreInfo(env)],
    ],
    seven_past: [
      ["resolve_calls", () => resolveCalls(env.DB, env)],
      ["chains", () => countChains(env)],
      ["race_push", () => sendRacePush(env)],
      ["social", () => postDueSocial(env, 5 * 60 * 1000)],
      ["social_stats", () => refreshSocialStats(env)],
      ["store_stats", () => collectStoreStats(env)],
    ],
  };
}
