// Instagram Reels for PromoVote's own account, admin only: /admin/instagram. Official Meta API (Unified login) only.
// Worker secrets on promovote-landing: INSTAGRAM_APP_ID, INSTAGRAM_APP_SECRET, INSTAGRAM_CONFIG_ID. Missing: nothing runs.
// Flow: Connect (state cookie) > callback stores the token AES-GCM sealed in D1 promovote-waitlist > the cron (every 5
// minutes) moves ONE video ONE step: claim the row > create the container > wait for Meta > publish > link.
// Off until the owner presses Start. At most one automatic Reel per New York day. A video is never sent twice: the row is
// claimed before any call, the container id is kept and resumed, "publishing" is saved before media_publish, and an
// unclear answer is checked at Meta before anything is repeated ("unsure" rows are never repeated by themselves).
// publish_at on a row means: a publish call was made and we do not have a clear no. Such a row never becomes "failed".
// Queue rows come from scripts/instagram_queue.py. Tokens never leave the Worker, are never shown and never logged.
import { seal, unseal } from "./tiktok.js";

const VERSION = "v26.0";
const GRAPH = `https://graph.facebook.com/${VERSION}`;
const DIALOG = `https://www.facebook.com/${VERSION}/dialog/oauth`;
const ORIGIN = "https://promovote.com";
const PAGE = "/admin/instagram";
const REDIRECT = `${ORIGIN}${PAGE}/callback`;
const MEDIA = "https://api.promovote.com/media/"; // R2 promovote-media; the /media/ route of promovote.com has only the site's own files
const NEEDED = ["instagram_basic", "instagram_content_publish"];
export const INSTAGRAM_CRON = "*/5 * * * *"; // the same text is in wrangler.jsonc

const MIN = 60 * 1000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const LEASE = 3 * MIN; // one worker at a time on a row; shorter than the cron gap, longer than all timeouts of one step
const WINDOW_H = 3; // an automatic post starts at the chosen hour or up to 3 hours later, never outside
const HOURS = Array.from({ length: 14 }, (_, i) => i + 8); // 08:00 to 21:00, so the window ends before midnight
const MAX_TRIES = 6, MAX_MISSES = 3; // tries for one video; days in a row without a post because of Meta
const CLEAR_NO = [2207020, 2207027, 2207042, 2207050, 2207051]; // media_publish answers that surely mean "not published"
const FLYING = "('claimed','processing','publishing')";
const KEY = /^daily\/\d{4}-\d{2}-\d{2}\/[a-z0-9-]+\.mp4$/;

const keysOf = (env) => ({ id: env.INSTAGRAM_APP_ID, secret: env.INSTAGRAM_APP_SECRET, config: env.INSTAGRAM_CONFIG_ID });
const hasKeys = (env) => { const k = keysOf(env); return !!(k.id && k.secret && k.config); };
const sealKey = (env) => `instagram|${env.INSTAGRAM_APP_SECRET}`;
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

async function ensureTables(env) {
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS instagram_auth (id TEXT PRIMARY KEY, ig_id TEXT NOT NULL, username TEXT, token_enc TEXT NOT NULL,
      expires_at INTEGER NOT NULL DEFAULT 0, refresh_try_at INTEGER NOT NULL DEFAULT 0, bad INTEGER NOT NULL DEFAULT 0, connected_at INTEGER NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS instagram_settings (id TEXT PRIMARY KEY, running INTEGER NOT NULL DEFAULT 0, hour INTEGER NOT NULL DEFAULT 18, note TEXT,
      misses INTEGER NOT NULL DEFAULT 0, ig_id TEXT)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS instagram_queue (id INTEGER PRIMARY KEY AUTOINCREMENT, r2_key TEXT NOT NULL UNIQUE, sha256 TEXT UNIQUE,
      cover_key TEXT, caption TEXT NOT NULL, is_ai INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')),
      status TEXT NOT NULL DEFAULT 'waiting', manual INTEGER NOT NULL DEFAULT 0, post_day TEXT, wait_until INTEGER NOT NULL DEFAULT 0,
      tries INTEGER NOT NULL DEFAULT 0, container_id TEXT, container_at INTEGER, publish_at INTEGER, publish_tries INTEGER NOT NULL DEFAULT 0, media_id TEXT, permalink TEXT,
      done_at INTEGER, error TEXT)`),
    env.DB.prepare("INSERT INTO instagram_settings (id) VALUES ('main') ON CONFLICT (id) DO NOTHING"),
  ]);
}
const settingsOf = (env) => env.DB.prepare("SELECT * FROM instagram_settings WHERE id = 'main'").first();
const authOf = (env) => env.DB.prepare("SELECT * FROM instagram_auth WHERE id = 'main'").first();

// ---- New York time
const NY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" });
export function nyTime(ms = Date.now()) {
  const p = Object.fromEntries(NY.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}
const addDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const dayTr = (day) => new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", day: "numeric", month: "long", weekday: "long" }).format(new Date(`${day}T12:00:00Z`));
const whenTr = (ms) => new Intl.DateTimeFormat("tr-TR", { timeZone: "America/New_York", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(ms));

// ---- Meta API
class MetaError extends Error {
  constructor(status, e = {}) {
    super(`meta ${status} ${e.code ?? "-"}/${e.error_subcode ?? "-"}`);
    this.code = Number(e.code) || 0;
    this.sub = Number(e.error_subcode) || 0;
    this.text = String(e.error_user_msg || e.message || "").replace(/[\w|.-]{32,}/g, "…").slice(0, 200); // never keep a token
    this.busy = !this.sub && ([4, 17, 32, 613].includes(this.code) || status === 429);
    this.unclear = !status || status >= 500 || !!e.is_transient || [-1, 1, 2].includes(this.code); // it may or may not have worked
  }
}
async function call(method, path, token, params = {}) {
  const q = new URLSearchParams(params).toString();
  let r, j;
  try {
    r = await fetch(`${GRAPH}/${path}${method === "GET" && q ? `?${q}` : ""}`, {
      method,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(method === "POST" ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) },
      body: method === "POST" ? q : undefined,
      signal: AbortSignal.timeout(20000),
    });
    j = await r.json();
  } catch { throw new MetaError(r && !r.ok ? r.status : 0, { message: "Meta cevap vermedi" }); }
  if (!r.ok || j?.error) throw new MetaError(r.status, j?.error);
  return j;
}

// Why it stopped, in the owner's words.
const REASONS = {
  2207050: "Instagram hesabı kısıtlamış. Instagram uygulamasını aç, uyarıyı oku ve onayla. Sonra Başlat'a bas.",
  2207051: "Instagram bunu istenmeyen paylaşım (spam) sandı. Her şey durdu. Instagram uygulamasında uyarı var mı bak, birkaç gün bekle.",
  2207042: "Instagram'ın günlük paylaşım sınırı doldu.",
  2207052: "Instagram video dosyasını indiremedi.",
  2207027: "Instagram videoyu yayına hazır saymadı.",
  2207026: "Instagram bu video biçimini kabul etmedi.",
};
const RECONNECT = "Instagram girişi artık geçerli değil. Yeniden bağla, sonra Başlat'a bas.";
const NO_PERMISSION = "Paylaşım izni eksik. Meta'daki giriş ayarında instagram_basic ve instagram_content_publish izinleri seçili olmalı. Önce onları ekle, sonra yeniden bağla.";
const NO_ACCOUNT = "Giriş oldu ama Instagram hesabı görünmüyor. Yeniden bağla ve hesabı seç. Yine olmazsa Meta'daki giriş ayarına business_management iznini ekle (uygulamada Facebook Login for Business gerekebilir).";
const KEPT = "Video sırada kaldı."; // added when a video goes back to the queue
const isPermission = (e) => !e.sub && (e.code === 10 || (e.code >= 200 && e.code < 300));
const reasonOf = (e) => !(e instanceof MetaError) ? "Beklenmeyen bir hata oldu."
  : REASONS[e.sub] || (e.code === 190 ? RECONNECT
    : e.busy ? "Meta çok istek geldiğini söyledi."
    : isPermission(e) ? NO_PERMISSION
    : e.code === 100 && e.sub === 33 ? NO_ACCOUNT
    : !e.code ? "Meta cevap vermedi."
    : `Meta hatası ${e.code}${e.sub ? `/${e.sub}` : ""}: ${e.text.replace(/[.\s]+$/, "")}.`);

// ---- token
async function tokenInfo(env, token) {
  const k = keysOf(env);
  const d = (await call("GET", "debug_token", `${k.id}|${k.secret}`, { input_token: token })).data || {};
  if (!d.is_valid) throw new MetaError(400, { code: 190 });
  return { scopes: d.scopes || [], expiresAt: (Number(d.expires_at) || 0) * 1000 }; // 0 = never ends
}
// Unified login tokens can be made without an end date; then there is nothing to renew. When Meta gave an end date, the
// renewal is tried once a day in the last 10 days. It is not confirmed that Meta renews this token type, so the page
// also asks the owner to reconnect in that time.
async function renew(env, auth) {
  const now = Date.now();
  if (!auth || auth.bad || !auth.expires_at || auth.expires_at <= now || auth.expires_at - now > 10 * DAY) return;
  const mine = await env.DB.prepare("UPDATE instagram_auth SET refresh_try_at = ?1 WHERE id = 'main' AND refresh_try_at < ?2 RETURNING id").bind(now, now - DAY).first();
  if (!mine) return;
  try {
    const k = keysOf(env);
    const t = await call("POST", "oauth/access_token", null, { grant_type: "fb_exchange_token", client_id: k.id, client_secret: k.secret, set_token_expires_in_60_days: "true", fb_exchange_token: await unseal(sealKey(env), auth.token_enc) });
    if (!t.access_token) return;
    const info = await tokenInfo(env, t.access_token);
    if (info.expiresAt && info.expiresAt <= auth.expires_at) return;
    // Only over the token that was read: a reconnect in the meantime wins.
    await env.DB.prepare("UPDATE instagram_auth SET token_enc = ?1, expires_at = ?2 WHERE id = 'main' AND token_enc = ?3").bind(await seal(sealKey(env), t.access_token), info.expiresAt, auth.token_enc).run();
  } catch (e) { console.error("instagram_renew", e.message); }
}
async function tokenOf(env, auth) {
  if (!auth || auth.bad || (auth.expires_at && auth.expires_at <= Date.now())) return null;
  try { return await unseal(sealKey(env), auth.token_enc); } catch { return null; }
}

// ---- stopping and closing rows
// Rows that did not reach media_publish go back to the queue (their container is kept for the next start). A row in
// "publishing" is only checked from now on: without manual and running it cannot be published again.
// Without a new note the old one stays (a spam warning must not vanish with Pause); Start clears it.
async function stop(env, note) {
  await env.DB.batch([
    env.DB.prepare("UPDATE instagram_settings SET running = 0, note = coalesce(?1, note) WHERE id = 'main'").bind(note),
    env.DB.prepare("UPDATE instagram_queue SET status = 'waiting', post_day = NULL, manual = 0 WHERE status IN ('claimed','processing')"),
    env.DB.prepare("UPDATE instagram_queue SET manual = 0 WHERE status = 'publishing'"),
  ]);
}
// row.wait_until is this worker's lease. When the row was paused and claimed again in the meantime, the old worker's
// writes match nothing.
async function fail(env, row, why, status = "failed") {
  if (row.publish_at) status = "unsure";
  const mine = await env.DB.prepare("UPDATE instagram_queue SET status = ?1, error = ?2, done_at = ?3, container_id = NULL WHERE id = ?4 AND wait_until = ?5 RETURNING id").bind(status, why, Date.now(), row.id, row.wait_until).first();
  if (!mine) return;
  if (status === "unsure") return stop(env, "Bir videonun gidip gitmediği belli değil. Instagram'da profiline bak. Sonra Başlat'a bas.");
  const { results } = await env.DB.prepare("SELECT status FROM instagram_queue WHERE done_at IS NOT NULL ORDER BY done_at DESC, id DESC LIMIT 2").all();
  if (results.length === 2 && results.every((r) => r.status === "failed")) await stop(env, `Arka arkaya iki video gitmedi. Son sebep: ${why}`);
}
// Meta's fault or a daily limit, not the video's: back to the queue. post_day stays, so the next automatic try is tomorrow.
async function putBack(env, row, why) {
  const mine = await env.DB.prepare(`UPDATE instagram_queue SET status = 'waiting', manual = 0, wait_until = 0, error = ?1 WHERE id = ?2 AND wait_until = ?3 AND status IN ${FLYING} RETURNING id`).bind(`${why} ${KEPT}`, row.id, row.wait_until).first();
  if (!mine) return;
  const s = await env.DB.prepare("UPDATE instagram_settings SET misses = misses + 1 WHERE id = 'main' RETURNING running, misses").first();
  if (s.running && s.misses >= MAX_MISSES) await stop(env, `${MAX_MISSES} gün arka arkaya video gönderilemedi. Son sebep: ${why}`);
}
async function posted(env, row, media) {
  const now = Date.now();
  await env.DB.prepare("UPDATE instagram_queue SET status = 'posted', media_id = coalesce(?1, media_id), permalink = ?2, done_at = ?3, post_day = ?4, error = NULL WHERE id = ?5")
    .bind(media?.id ?? null, media?.permalink ?? null, now, nyTime(now).day, row.id).run();
  await env.DB.prepare("UPDATE instagram_settings SET misses = 0 WHERE id = 'main'").run();
}
const hold = (env, row, ms, why = null) => env.DB.prepare(`UPDATE instagram_queue SET wait_until = ?1, error = ?2 WHERE id = ?3 AND wait_until = ?4 AND status IN ${FLYING}`).bind(ms ? Date.now() + ms : 0, why, row.id, row.wait_until).run();

// ---- claiming: one statement, so two crons at the same moment can never take two videos
// The day's own video goes first, older ones are the reserve; a video dated ahead waits for its day.
const DAY_OF = "substr(r2_key, 7, 10)"; // daily/<date>/...
async function claimAuto(env, s) {
  const t = nyTime();
  if (!s.running || t.hour < s.hour || t.hour >= s.hour + WINDOW_H) return null;
  return env.DB.prepare(`UPDATE instagram_queue SET status = 'claimed', manual = 0, post_day = ?1, tries = 0, wait_until = 0, error = NULL
      WHERE id = (SELECT id FROM instagram_queue WHERE status = 'waiting' AND ${DAY_OF} <= ?1 ORDER BY ${DAY_OF} DESC, id LIMIT 1) AND status = 'waiting'
        AND NOT EXISTS (SELECT 1 FROM instagram_queue WHERE post_day = ?1 OR status IN ${FLYING})
        AND EXISTS (SELECT 1 FROM instagram_settings WHERE id = 'main' AND running = 1) RETURNING *`).bind(t.day).first();
}
async function claimNow(env, id) {
  return env.DB.prepare(`UPDATE instagram_queue SET status = 'claimed', manual = 1, post_day = ?1, tries = 0, wait_until = 0, error = NULL
      WHERE id = ?2 AND status = 'waiting'
        AND NOT EXISTS (SELECT 1 FROM instagram_queue WHERE (post_day = ?1 AND status IN ('posted','unsure')) OR status IN ${FLYING}) RETURNING *`).bind(nyTime().day, id).first();
}

// ---- one step for the row in the air
async function step(env) {
  const now = Date.now();
  // The lease: a second cron (or a button) at the same moment gets nothing here.
  const row = await env.DB.prepare(`UPDATE instagram_queue SET wait_until = ?1 WHERE id = (SELECT id FROM instagram_queue WHERE status IN ${FLYING} ORDER BY id LIMIT 1)
      AND wait_until <= ?2 RETURNING *`).bind(now + LEASE, now).first();
  if (!row) return;
  const auth = await authOf(env);
  const token = await tokenOf(env, auth);
  if (!token) return stop(env, RECONNECT);
  try {
    if (row.publish_at) return await checkPublish(env, row, auth, token);
    if (!row.container_id || now - row.container_at > 23 * HOUR) return await create(env, row, auth, token);
    return await poll(env, row, auth, token);
  } catch (e) {
    console.error("instagram_step", row.id, row.status, e.message);
    const why = reasonOf(e);
    if (e.code === 190) {
      await env.DB.prepare("UPDATE instagram_auth SET bad = 1 WHERE id = 'main' AND token_enc = ?1").bind(auth.token_enc).run();
      return stop(env, why);
    }
    const wait = e.busy ? HOUR : e.sub === 2207020 ? 0 : 10 * MIN;
    if (row.publish_at) { // it may already be out, so a "no" here proves nothing: only look again later
      if (e.sub === 2207050 || e.sub === 2207051 || isPermission(e)) await stop(env, why);
      if (now - row.publish_at > DAY) return fail(env, row, "Gidip gitmediği öğrenilemedi.");
      return hold(env, row, wait, `${why} Paylaşıldı mı diye yeniden bakılacak.`);
    }
    if (e.sub === 2207050) return stop(env, why);
    if (isPermission(e) || (e.code === 100 && e.sub === 33)) { // the connection, not the video
      await env.DB.prepare("UPDATE instagram_queue SET container_id = NULL WHERE id = ?1").bind(row.id).run();
      return stop(env, why);
    }
    if (e.sub === 2207051) { await fail(env, row, why); return stop(env, why); }
    if (e.sub === 2207042) return putBack(env, row, why);
    if (row.status === "waiting") return; // paused during the call
    if (e.sub === 2207020) await env.DB.prepare("UPDATE instagram_queue SET container_id = NULL WHERE id = ?1 AND wait_until = ?2").bind(row.id, row.wait_until).run(); // expired: a new one
    const ours = !(e instanceof MetaError) || e.busy || e.unclear; // Meta or our database, not the video
    if (ours || [2207020, 2207027, 2207052].includes(e.sub)) {
      const n = await env.DB.prepare("UPDATE instagram_queue SET tries = tries + ?1 WHERE id = ?2 RETURNING tries").bind(e.busy ? 6 : 1, row.id) /* an hour of waiting counts as six */.first();
      // An automatic video is tried again only inside its hours; "Post now" for about 3 hours.
      const then = nyTime(now + wait), inHours = row.manual ? n.tries < WINDOW_H * 6 : then.day === row.post_day && then.hour < (await settingsOf(env)).hour + WINDOW_H;
      if (ours ? inHours : n.tries < MAX_TRIES && inHours) return hold(env, row, wait, `${why} ${e.busy ? "Bir saat sonra yeniden" : "Yeniden"} denenecek.`);
      if (ours || n.tries < MAX_TRIES) return putBack(env, row, why);
    }
    return fail(env, row, why);
  }
}

async function create(env, row, auth, token) {
  if (!KEY.test(row.r2_key)) return fail(env, row, "Video adresi uygun değil.");
  const p = { media_type: "REELS", video_url: MEDIA + row.r2_key, caption: row.caption, share_to_feed: "true" };
  if (row.cover_key) p.cover_url = MEDIA + row.cover_key;
  if (row.is_ai) p.is_ai_generated = "true";
  const c = await call("POST", `${auth.ig_id}/media`, token, p);
  if (!c.id) throw new MetaError(500);
  // Save the id even when the owner paused in the meantime: the next start goes on with the same container.
  await env.DB.prepare("UPDATE instagram_queue SET container_id = ?1, container_at = ?2, wait_until = 0, error = NULL, status = CASE status WHEN 'claimed' THEN 'processing' ELSE status END WHERE id = ?3 AND wait_until = ?4").bind(String(c.id), Date.now(), row.id, row.wait_until).run();
}

async function poll(env, row, auth, token) {
  const st = await call("GET", row.container_id, token, { fields: "status_code,status" });
  if (st.status_code === "PUBLISHED") { row.publish_at ||= row.container_at; return posted(env, row, await findMedia(auth, token, row).catch(() => null)); } // it is out; the link can come later
  if (st.status_code === "EXPIRED") throw new MetaError(400, { code: 24, error_subcode: 2207020 });
  if (st.status_code === "ERROR") { // this container is dead; a later try needs a new one
    await env.DB.prepare("UPDATE instagram_queue SET container_id = NULL WHERE id = ?1 AND wait_until = ?2").bind(row.id, row.wait_until).run();
    throw new MetaError(400, { code: 9004, error_subcode: Number(/22\d{5}/.exec(st.status || "")?.[0]) || 0, message: st.status });
  }
  if (st.status_code !== "FINISHED") {
    if (Date.now() - row.container_at > 3 * HOUR) return fail(env, row, "Instagram videoyu 3 saatte hazırlayamadı.");
    return hold(env, row, 0);
  }
  await publish(env, row, auth, token);
}

async function publish(env, row, auth, token) {
  // Saved before the call. Not allowed any more when the owner pressed Pause a moment ago.
  const now = Date.now(), before = row.publish_at;
  const go = await env.DB.prepare(`UPDATE instagram_queue SET status = 'publishing', publish_at = ?1, publish_tries = CASE WHEN publish_at IS NULL THEN 0 ELSE publish_tries + 1 END
      WHERE id = ?2 AND wait_until = ?3 AND status IN ${FLYING} AND (manual = 1 OR EXISTS (SELECT 1 FROM instagram_settings WHERE id = 'main' AND running = 1)) RETURNING id`).bind(now, row.id, row.wait_until).first();
  if (!go) return;
  row.publish_at = now; // from here on every error goes through checkPublish
  let m;
  try { m = await call("POST", `${auth.ig_id}/media_publish`, token, { creation_id: row.container_id }); if (!m.id) throw new MetaError(500); }
  catch (e) {
    if (!(e instanceof MetaError) || (e.unclear && !CLEAR_NO.includes(e.sub))) { console.error("instagram_publish_unclear", row.id, e.message); return hold(env, row, 0, "Paylaşıldı mı diye kontrol ediliyor."); }
    if (before) throw e; // an earlier call had no clear answer, so this "no" can also mean "already published"
    // A clear no to the only call: nothing was published. Back to the queue when the owner paused in the meantime.
    const st = await env.DB.prepare(`UPDATE instagram_queue SET publish_at = NULL, status = CASE WHEN manual = 1 OR EXISTS (SELECT 1 FROM instagram_settings WHERE id = 'main' AND running = 1) THEN 'processing' ELSE 'waiting' END
        WHERE id = ?1 AND wait_until = ?2 RETURNING status`).bind(row.id, row.wait_until).first();
    if (!st) return;
    row.publish_at = null; row.status = st.status;
    throw e;
  }
  await posted(env, row, { id: String(m.id) }); // saved first; the link is extra
  await addLink(env, { ...row, media_id: String(m.id) }, auth, token);
}

// After a crash or a lost answer: ask Meta what happened, never publish blindly.
async function checkPublish(env, row, auth, token) {
  const st = await call("GET", row.container_id, token, { fields: "status_code,status" });
  const media = await findMedia(auth, token, row).catch((e) => { if (st.status_code === "PUBLISHED") return null; throw e; });
  if (st.status_code === "PUBLISHED" || media) return posted(env, row, media);
  if (Date.now() - row.publish_at < 10 * MIN || st.status_code === "IN_PROGRESS") return hold(env, row, 0, row.error);
  if (st.status_code !== "FINISHED" || row.publish_tries >= 2) return fail(env, row, "Gidip gitmediği belli değil.");
  const s = await settingsOf(env);
  if (!s.running && !row.manual) return env.DB.prepare("UPDATE instagram_queue SET status = 'waiting', post_day = NULL, error = NULL WHERE id = ?1 AND wait_until = ?2").bind(row.id, row.wait_until).run();
  await publish(env, row, auth, token); // the container is still unpublished, and one container can be published only once
}
async function findMedia(auth, token, row) {
  const { data = [] } = await call("GET", `${auth.ig_id}/media`, token, { fields: "id,caption,permalink,timestamp", limit: "10" });
  const since = row.container_at - 5 * MIN; // not publish_at: a repeated call moves that one
  return data.find((m) => String(m.caption || "").trim() === row.caption.trim() && Date.parse(String(m.timestamp).replace(/\+0000$/, "Z")) >= since) || null;
}
async function addLink(env, row, auth, token) {
  try {
    const m = row.media_id ? await call("GET", row.media_id, token, { fields: "permalink" }) : await findMedia(auth, token, row);
    if (m?.permalink) await env.DB.prepare("UPDATE instagram_queue SET permalink = ?1, media_id = coalesce(media_id, ?2) WHERE id = ?3").bind(m.permalink, m.id ?? null, row.id).run();
  } catch (e) { console.error("instagram_link", e.message); }
}

export async function instagramCron(env) {
  if (!env.DB || !hasKeys(env)) return;
  await ensureTables(env);
  const auth = await authOf(env);
  if (!auth) return;
  await renew(env, auth);
  const flying = await env.DB.prepare(`SELECT id FROM instagram_queue WHERE status IN ${FLYING} LIMIT 1`).first();
  if (!flying && !(await claimAuto(env, await settingsOf(env)))) {
    const bare = await env.DB.prepare("SELECT * FROM instagram_queue WHERE status = 'posted' AND permalink IS NULL AND done_at > ?1 LIMIT 1").bind(Date.now() - DAY).first();
    const token = bare && (await tokenOf(env, auth));
    if (token) await addLink(env, bare, auth, token);
    return;
  }
  await step(env);
}

// ---- connect
const back = (q, cookie) => new Response(null, { status: 303, headers: { Location: `${ORIGIN}${PAGE}?${q}`, "Cache-Control": "no-store", ...(cookie ? { "Set-Cookie": `ig_state=; Path=${PAGE}; HttpOnly; Secure; SameSite=Lax; Max-Age=0` } : {}) } });
const ok = (m) => back(`ok=${m}`);
const err = (m, cookie) => back(`err=${encodeURIComponent(m)}`, cookie);

function connect(env) {
  if (!hasKeys(env)) return err("Instagram anahtarları henüz girilmedi.");
  const k = keysOf(env);
  const state = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const q = new URLSearchParams({ client_id: k.id, config_id: k.config, redirect_uri: REDIRECT, response_type: "code", override_default_response_type: "true", state });
  return new Response(null, { status: 302, headers: { Location: `${DIALOG}?${q}`, "Cache-Control": "no-store", "Set-Cookie": `ig_state=${state}; Path=${PAGE}; HttpOnly; Secure; SameSite=Lax; Max-Age=600` } });
}

async function callback(request, env, url) {
  const state = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)ig_state=([a-f0-9]{48})(?:;|$)/)?.[1];
  if (!state || url.searchParams.get("state") !== state) return err("Güvenlik kontrolü tutmadı. Bağla'ya yeniden bas.", true);
  if (url.searchParams.get("error")) return err("Meta girişi tamamlanmadı ya da izin verilmedi.", true);
  const code = url.searchParams.get("code");
  if (!code || !hasKeys(env)) return err("Meta kod göndermedi.", true);
  try {
    await ensureTables(env);
    const k = keysOf(env);
    const t = await call("POST", "oauth/access_token", null, { client_id: k.id, client_secret: k.secret, redirect_uri: REDIRECT, code });
    if (!t.access_token) throw new MetaError(500);
    const info = await tokenInfo(env, t.access_token);
    if (NEEDED.some((x) => !info.scopes.includes(x))) return err(NO_PERMISSION, true);
    const { data = [] } = await call("GET", "me/assigned_instagram_accounts", t.access_token, { fields: "id,username" });
    if (!data.length) return err(NO_ACCOUNT, true);
    if (data.length > 1) return err("Birden fazla Instagram hesabı seçilmiş. Yeniden bağla ve yalnız birini seç.", true);
    const s = await settingsOf(env), ig = String(data[0].id);
    await env.DB.prepare(`INSERT INTO instagram_auth (id, ig_id, username, token_enc, expires_at, connected_at) VALUES ('main', ?1, ?2, ?3, ?4, ?5)
        ON CONFLICT (id) DO UPDATE SET ig_id = ?1, username = ?2, token_enc = ?3, expires_at = ?4, connected_at = ?5, refresh_try_at = 0, bad = 0`)
      .bind(ig, data[0].username ?? null, await seal(sealKey(env), t.access_token), info.expiresAt, Date.now()).run();
    if (s.ig_id && s.ig_id !== ig) { // another account, also after a disconnect: the old containers are not usable there, and Start is asked again
      await stop(env, "Başka bir hesap bağlandı. Hazır olunca Başlat'a bas.");
      await env.DB.batch([
        env.DB.prepare("UPDATE instagram_queue SET status = 'unsure', manual = 0, done_at = ?1, error = 'Önceki hesapta gidip gitmediği belli değil.' WHERE publish_at IS NOT NULL AND status IN ('waiting','skipped','publishing')").bind(Date.now()),
        env.DB.prepare("UPDATE instagram_queue SET container_id = NULL WHERE status IN ('waiting','skipped')"),
      ]);
    } else await env.DB.prepare("UPDATE instagram_settings SET note = NULL WHERE id = 'main' AND note IN (?1, ?2, ?3)").bind(RECONNECT, NO_PERMISSION, NO_ACCOUNT).run(); // only what a new login repairs
    await env.DB.prepare("UPDATE instagram_settings SET ig_id = ?1 WHERE id = 'main'").bind(ig).run();
    return back("ok=connected", true);
  } catch (e) {
    console.error("instagram_callback", e.message);
    return err(e.code === 190 || e.code === 100 ? "Meta girişi kabul etmedi. Bağla'ya yeniden bas." : reasonOf(e), true);
  }
}

// ---- buttons
async function action(request, env, name) {
  await ensureTables(env);
  const f = await request.formData().catch(() => new FormData());
  const id = Number(f.get("id")) || 0;
  if (name === "pause") { await stop(env, null); return ok("paused"); }
  if (name === "disconnect") {
    await stop(env, null);
    await env.DB.prepare("DELETE FROM instagram_auth WHERE id = 'main'").run();
    return ok("disconnected");
  }
  if (name === "hour") {
    const h = Number(f.get("hour"));
    if (!HOURS.includes(h)) return err("Saat seçilmedi.");
    await env.DB.prepare("UPDATE instagram_settings SET hour = ?1 WHERE id = 'main'").bind(h).run();
    return ok("hour");
  }
  if (name === "skip") return (await env.DB.prepare("UPDATE instagram_queue SET status = 'skipped' WHERE id = ?1 AND status = 'waiting' RETURNING id").bind(id).first()) ? ok("skipped") : err("Bu video artık sırada değil.");
  if (name === "restore") return (await env.DB.prepare("UPDATE instagram_queue SET status = 'waiting', error = NULL, done_at = NULL, post_day = NULL WHERE id = ?1 AND status IN ('skipped','failed') RETURNING id").bind(id).first()) ? ok("restored") : err("Bu video geri alınamaz.");
  // start and now need a working connection
  if (!hasKeys(env) || !(await tokenOf(env, await authOf(env)))) return err("Önce Instagram hesabını bağla.");
  if (name === "start") { await env.DB.prepare("UPDATE instagram_settings SET running = 1, note = NULL, misses = 0 WHERE id = 'main'").run(); return ok("started"); }
  const row = await claimNow(env, id);
  if (!row) return err("Şimdi gönderilemedi. Bugün zaten bir video gitti, başka bir video yolda ya da bu video artık sırada değil.");
  await step(env); // the first step right away, the cron does the rest
  const r = await env.DB.prepare(`SELECT error, status IN ${FLYING} AS flying FROM instagram_queue WHERE id = ?1`).bind(id).first();
  return r.flying ? ok("now") : err(r.error || (await settingsOf(env)).note || "Video gönderilemedi.");
}
const ACTIONS = ["pause", "start", "hour", "skip", "restore", "now", "disconnect"];

// ---- page
const OK = {
  connected: "Instagram hesabı bağlandı.", disconnected: "Bağlantı kesildi. Paylaşım durdu.", paused: "Durduruldu. Sen Başlat'a basana kadar paylaşım yok.",
  started: "Başladı. Günde en çok bir video gider.", hour: "Saat kaydedildi.", skipped: "Video atlandı. Aşağıdan geri alabilirsin.", restored: "Video yeniden sırada.",
  now: "Video yola çıktı. 5 ile 15 dakika içinde Instagram'da olur. Bu sayfayı yenileyince görürsün.",
};
const STATE_TR = { posted: ["Paylaşıldı", "g"], failed: ["Gitmedi", "r"], unsure: ["Belli değil", "y"], skipped: ["Atlandı", "y"] };
const STEP_TR = { claimed: "Instagram'a gönderiliyor", processing: "Instagram videoyu hazırlıyor", publishing: "Paylaşılıyor, sonuç kontrol ediliyor" };
export const STYLE = `<style>.ig{display:grid;gap:14px;max-width:640px}.ig p{margin:0;line-height:1.5}.ig form{margin:0}.ig-b{display:block;width:100%;box-sizing:border-box;min-height:48px;padding:12px 16px;border:0;border-radius:14px;font-family:inherit;font-weight:700;font-size:16px;line-height:1.5;text-align:center;text-decoration:none;cursor:pointer;background:var(--surface-2);color:#fff}
.ig-b.go{background:var(--lime);color:#0a0a0f}.ig-b.stop{background:#dc2626;font-size:20px;min-height:64px}.ig-v{display:grid;grid-template-columns:72px minmax(0,1fr);gap:12px;padding:14px 0;border-top:1px solid var(--line)}.ig-v img{width:72px;height:128px;border-radius:10px;object-fit:cover;background:#000}
.ig-v p{overflow-wrap:anywhere}.ig-t{display:grid;gap:8px;align-content:start}.ig-c{color:var(--muted);font-size:14px;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}.ig-two{display:grid;grid-template-columns:1fr 1fr;gap:8px;align-items:start}.ig details{border:0;padding:0;margin:0;background:none}.ig summary{list-style:none}.ig summary::after{display:none!important}.ig summary::-webkit-details-marker{display:none}.ig details form{margin-top:8px}.ig select{min-height:48px;width:100%;border-radius:12px;padding:0 12px;border:1px solid var(--line);background:var(--surface-2);color:#fff;font:inherit;font-size:16px}
.ig-bad{padding:12px 14px;border-radius:12px;background:rgba(248,113,113,.12);border:1px solid rgba(248,113,113,.5);color:#fecaca}.ig-ok{padding:12px 14px;border-radius:12px;background:rgba(74,222,128,.12);border:1px solid rgba(74,222,128,.5);color:#bbf7d0}.ig a.ig-l{color:#b394ff;font-weight:700;display:inline-block;padding:10px 0}</style>`;
const btn = (act, label, cls = "", id = 0) => `<form method="post" action="${PAGE}/${act}">${id ? `<input type="hidden" name="id" value="${Number(id)}">` : ""}<button class="ig-b ${cls}" type="submit">${label}</button></form>`;
const sure = (act, label, yes, id = 0) => `<details><summary class="ig-b">${label}</summary>${btn(act, yes, "go", id)}</details>`;
export const card = (h, inner, chip = "") => `<section class="st-card"><div class="st-head"><h2>${h}</h2>${chip}</div><div class="ig-t">${inner}</div></section>`;
export const chip = (t, c) => `<span class="chip chip-${c}">${t}</span>`;
const video = (r, inner) => `<div class="ig-v">${r.cover_key ? `<img src="${esc(MEDIA + r.cover_key)}" alt="" loading="lazy" width="72" height="128">` : "<span></span>"}<div class="ig-t">${inner}<p class="ig-c">${esc(r.caption)}</p></div></div>`;

async function mainPage(env, url) {
  const m = url.searchParams.get("ok"), e = url.searchParams.get("err");
  const head = `<div class="top"><h1>Instagram</h1></div>${STYLE}<div class="ig">${Object.hasOwn(OK, m) ? `<p class="ig-ok" role="status">${OK[m]}</p>` : ""}${e ? `<p class="ig-bad" role="alert">Olmadı: ${esc(e.slice(0, 300))}</p>` : ""}`;
  if (!hasKeys(env)) return `${head}${card("Kurulum bekliyor", "<p>Instagram bağlantı bilgileri henüz girilmedi. Paylaşım yok.</p>", chip("Kapalı", "y"))}</div>`;
  await ensureTables(env);
  const [s, auth] = [await settingsOf(env), await authOf(env)];
  const live = !!(await tokenOf(env, auth));
  const all = (sql, ...a) => env.DB.prepare(sql).bind(...a).all().then((r) => r.results);
  const count = (await env.DB.prepare("SELECT count(*) AS n FROM instagram_queue WHERE status = 'waiting'").first()).n;
  const flying = await env.DB.prepare(`SELECT * FROM instagram_queue WHERE status IN ${FLYING} LIMIT 1`).first();
  const done = await all("SELECT * FROM instagram_queue WHERE status IN ('posted','failed','unsure') ORDER BY coalesce(done_at, 0) DESC, id DESC LIMIT ?1", 20);
  const skipped = await all("SELECT * FROM instagram_queue WHERE status = 'skipped' ORDER BY id DESC LIMIT ?1", 200); // its own list, so posts never push one out
  const t = nyTime();
  const used = !!flying || !!(await env.DB.prepare("SELECT 1 AS x FROM instagram_queue WHERE post_day = ?1 LIMIT 1").bind(t.day).first());
  const today = !used && t.hour < s.hour + WINDOW_H;
  const hh = `${String(s.hour).padStart(2, "0")}:00`;
  // The same order as claimAuto.
  const pool = await all(`SELECT * FROM instagram_queue WHERE status = 'waiting' ORDER BY ${DAY_OF} DESC, id LIMIT ?1`, 400), waiting = [];
  for (let d = addDays(t.day, today ? 0 : 1), i = 0; pool.length && waiting.length < 14 && i < 60; i++, d = addDays(d, 1)) {
    const at = pool.findIndex((r) => r.r2_key.slice(6, 16) <= d);
    if (at >= 0) waiting.push({ ...pool.splice(at, 1)[0], day: d });
  }
  const slot = (d) => { return d === t.day ? (t.hour >= s.hour ? "Bugün, birkaç dakika içinde" : `Bugün ${hh}`) : `${dayTr(d)} ${hh}`; };

  const connection = !auth
    ? card("Hesap bağlı değil", `<p>Bir kez bağlarsın. Meta'nın giriş sayfası açılır. Şifren bize gelmez.</p><a class="ig-b go" href="${PAGE}/connect">Instagram'ı bağla</a>`, chip("Bağlı değil", "y"))
    : card(`@${esc(auth.username || "Instagram hesabı")}`, `<p class="dim">Bağlandı: ${esc(whenTr(auth.connected_at))}<br>${auth.expires_at ? `Giriş ${esc(whenTr(auth.expires_at))} tarihine kadar geçerli.` : "Girişin bitiş tarihi yok."}</p>
      ${auth.expires_at && auth.expires_at - Date.now() < 10 * DAY ? '<p class="ig-bad">Girişin süresi bitiyor. Şimdi yeniden bağla.</p>' : ""}
      <a class="ig-b${live ? "" : " go"}" href="${PAGE}/connect">Yeniden bağla</a>${sure("disconnect", "Bağlantıyı kes", "Evet, bağlantıyı kes")}`, live ? chip("Bağlı", "g") : chip("Sorun var", "r"));

  const next = waiting.length ? slot(waiting[0].day) : "";
  const control = !auth ? "" : card("Otomatik paylaşım", `${s.note ? `<p class="ig-bad" role="alert">${esc(s.note)}</p>` : ""}
    <p>${s.running ? (next ? `Sıradaki video: <b>${esc(next)}</b>` : "Sırada video yok. Yeni video gelince devam eder.") : `Şu an hiçbir video kendiliğinden gitmez.${next ? ` Başlatırsan ilk video: <b>${esc(next)}</b>` : ""}`}</p>
    ${s.running || flying ? btn("pause", "Durdur", "stop") : ""}${s.running ? "" : live ? btn("start", "Başlat", "go") : ""}
    <form method="post" action="${PAGE}/hour" class="ig-two"><select name="hour" aria-label="Paylaşım saati, New York">${HOURS.map((h) => `<option value="${h}"${h === s.hour ? " selected" : ""}>${String(h).padStart(2, "0")}:00</option>`).join("")}</select><button class="ig-b" type="submit">Saati kaydet</button></form>
    <p class="dim">Saatler New York saatidir. Günde en çok 1 video.</p>`, s.running ? chip("Açık", "g") : chip("Kapalı", "y"));

  return `${head}${live ? "" : connection}${control}
    ${flying ? card("Şu an yolda", video(flying, `<p><b>${STEP_TR[flying.status]}</b></p>${live ? "" : "<p>Gidip gitmediğine hesabı yeniden bağlayınca bakılacak.</p>"}${flying.error ? `<p class="dim">${esc(flying.error)}</p>` : ""}`)) : ""}
    ${card("Sıradaki videolar", waiting.length ? waiting.map((r) => video(r, `<p>${s.running ? "" : "Başlatırsan: "}<b>${esc(slot(r.day))}</b></p>${r.error ? `<p class="dim">${esc(r.error)}</p>` : ""}`)
      + `<div class="ig-two">${live ? sure("now", "Şimdi paylaş", "Evet, paylaş", r.id) : "<span></span>"}${btn("skip", "Atla", "", r.id)}</div>`).join("") + '<p class="dim">Önce o günün videosu gider, eskiler yedektir. Yeni video gelince sıra değişir.</p>' : '<p class="dim">Sırada video yok.</p>', `<span class="dim">${count} video</span>`)}
    ${card("Gidenler", `${done.length ? done.map((r) => video(r, `<p>${chip(...STATE_TR[r.status])}</p>${r.done_at ? `<p class="dim">${esc(whenTr(r.done_at))}</p>` : ""}${r.error ? `<p>${esc(r.error)}</p>` : ""}${/^https:\/\/www\.instagram\.com\//.test(r.permalink || "") ? `<a class="ig-l" href="${esc(r.permalink)}" target="_blank" rel="noopener noreferrer">Instagram'da aç</a>` : ""}`)
      + (r.status === "failed" ? btn("restore", "Yeniden sıraya koy", "", r.id) : "")).join("") : '<p class="dim">Henüz giden yok.</p>'}
      <p class="dim">İlk videodan sonra bağlantıyı gizli sekmede aç. Orada da görünüyorsa herkes görüyor demektir.</p>`)}
    ${skipped.length ? card("Atlananlar", skipped.map((r) => video(r, `<p>${chip(...STATE_TR.skipped)}</p>`) + btn("restore", "Yeniden sıraya koy", "", r.id)).join("")) : ""}
    ${live ? connection : ""}</div>`;
}

// Entry from handleAdmin (admin login already checked). Returns null for paths it does not own.
export async function handleInstagram(request, env, url, path, { adminPage, ADMIN_HEADERS }) {
  if (path === PAGE) return adminPage(path, "Instagram", await mainPage(env, url));
  if (path === `${PAGE}/connect` && request.method === "GET") return connect(env);
  if (path === `${PAGE}/callback` && request.method === "GET") return callback(request, env, url);
  const name = path.slice(PAGE.length + 1);
  if (!ACTIONS.includes(name)) return null;
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: ADMIN_HEADERS });
  if (request.headers.get("Origin") !== ORIGIN) return new Response("Forbidden", { status: 403, headers: ADMIN_HEADERS });
  return action(request, env, name);
}
