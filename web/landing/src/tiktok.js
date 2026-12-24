// TikTok for the founder's own account (founder request 2026-11-16), admin only: /admin/tiktok.
// Keys are Worker secrets on promovote-landing: TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET (production app) and
// TIKTOK_SANDBOX_CLIENT_KEY / TIKTOK_SANDBOX_CLIENT_SECRET (sandbox, posts are private until TikTok audits the app).
// Flow: Connect (Login Kit, state cookie) > callback stores the tokens AES-GCM sealed in D1 promovote-waitlist
// (tables tiktok_auth, tiktok_posts) > the owner picks a promo video, writes the caption, chooses the privacy level
// from TikTok's own options and presses a button: draft to the TikTok inbox (video.upload) or direct post
// (video.publish). Nothing is ever published without a press by the owner (TikTok content sharing rules); the daily job
// only sends drafts, and only while Start is on (tiktokCron). Tokens never leave the
// Worker and are never shown.

import { nyDay, nyTime, timeOf } from "./admin-calc.js";
import { STYLE, card, chip } from "./instagram.js";
const PAGE = "/admin/tiktok";
const MEDIA = "https://api.promovote.com/media/";
const OPEN = ["PROCESSING_UPLOAD", "PROCESSING_DOWNLOAD", "SEND_TO_USER_INBOX"]; // a draft the owner has not answered yet
const MAX_OPEN = 2; // no new draft while this many wait on the phone (owner 2026-12-24)
// Videos that carry this name wait for now (owner 2026-12-24). Only this line changes when they may go.
const HOLD = /promovote/i;
const held = (q) => HOLD.test(`${String(q.r2_key).split("/").pop()} ${q.caption}`);
const AUTH_URL = "https://www.tiktok.com/v2/auth/authorize/";
const API = "https://open.tiktokapis.com";
const REDIRECT = "https://promovote.com/admin/tiktok/callback";
const SCOPES = "user.info.basic,video.upload,video.publish";
const ORIGIN = "https://promovote.com";
const MAX_BYTES = 60 * 1024 * 1024;
const PRIVACY_TR = { PUBLIC_TO_EVERYONE: "Herkese açık", MUTUAL_FOLLOW_FRIENDS: "Arkadaşlar", FOLLOWER_OF_CREATOR: "Takipçiler", SELF_ONLY: "Sadece ben" };
const STATUS_TR = { PROCESSING_UPLOAD: "Yükleniyor", PROCESSING_DOWNLOAD: "İşleniyor", SEND_TO_USER_INBOX: "TikTok gelen kutusunda", PUBLISH_COMPLETE: "Paylaşıldı", FAILED: "Hata", DISMISSED: "Geçildi" };

export function tiktokKeys(env, mode) {
  return mode === "sandbox"
    ? { key: env.TIKTOK_SANDBOX_CLIENT_KEY, secret: env.TIKTOK_SANDBOX_CLIENT_SECRET }
    : { key: env.TIKTOK_CLIENT_KEY, secret: env.TIKTOK_CLIENT_SECRET };
}

async function ensureTables(env) {
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS tiktok_auth (id TEXT PRIMARY KEY, mode TEXT NOT NULL, open_id TEXT, display_name TEXT, scope TEXT,
      access_enc TEXT NOT NULL, access_expires_at INTEGER NOT NULL, refresh_enc TEXT NOT NULL, refresh_expires_at INTEGER NOT NULL,
      connected_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')))`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS tiktok_posts (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL DEFAULT (datetime('now')),
      kind TEXT NOT NULL, video_path TEXT NOT NULL, caption TEXT, privacy TEXT, publish_id TEXT, status TEXT, error TEXT)`),
    // Daily videos (2026-11-17) waiting for TikTok, filled by scripts/daily_ingest.py; r2_key in bucket promovote-media.
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS tiktok_queue (id INTEGER PRIMARY KEY AUTOINCREMENT, r2_key TEXT NOT NULL UNIQUE, caption TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')), sent_at TEXT)`), // sent_at: null waits, a time was sent, 'skipped' was left out
    env.DB.prepare("CREATE TABLE IF NOT EXISTS tiktok_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)"),
  ]);
}
const isRunning = async (env) => (await env.DB.prepare("SELECT value FROM tiktok_settings WHERE key = 'running'").first())?.value === "1";
const setRunning = (env, on) => env.DB.prepare("INSERT INTO tiktok_settings (key, value) VALUES ('running', ?1) ON CONFLICT (key) DO UPDATE SET value = ?1").bind(on ? "1" : "0").run();
const pausedRow = (env) => env.DB.prepare("SELECT id FROM tiktok_auth WHERE id LIKE 'paused-%' ORDER BY id DESC LIMIT 1").first();

// Waiting videos in sending order: the video of the New York day first, then the newest. Held ones never go.
async function waitingVideos(env, now) {
  const { results } = await env.DB.prepare("SELECT id, r2_key, caption FROM tiktok_queue WHERE sent_at IS NULL ORDER BY id DESC LIMIT 60").all();
  const today = results.filter((q) => q.r2_key.startsWith(`daily/${nyDay(now)}/`));
  const all = [...today, ...results.filter((q) => !today.includes(q))];
  return { ready: all.filter((q) => !held(q)), onHold: all.filter(held) };
}
const openDrafts = async (env) => (await env.DB.prepare("SELECT * FROM tiktok_posts WHERE kind = 'inbox' AND status IN ('PROCESSING_UPLOAD','PROCESSING_DOWNLOAD','SEND_TO_USER_INBOX') ORDER BY id DESC LIMIT 30").all()).results;
// A failed try counts too: one try a day, whatever happens.
async function draftToday(env, now) {
  const { results } = await env.DB.prepare("SELECT created_at FROM tiktok_posts WHERE kind = 'inbox' ORDER BY id DESC LIMIT 10").all();
  return results.some((r) => nyDay(timeOf(r.created_at)) === nyDay(now));
}
// Asks TikTok about unfinished posts, so a draft the owner has shared frees its place.
async function refreshStatus(env, token) {
  const { results } = await env.DB.prepare("SELECT id, publish_id, status FROM tiktok_posts WHERE publish_id IS NOT NULL AND status IN ('PROCESSING_UPLOAD','PROCESSING_DOWNLOAD','SEND_TO_USER_INBOX') ORDER BY id DESC LIMIT 6").all();
  await Promise.all(results.map(async (p) => {
    try {
      const st = await apiCall("/v2/post/publish/status/fetch/", token, { publish_id: p.publish_id });
      if (st.status && st.status !== p.status) await env.DB.prepare("UPDATE tiktok_posts SET status = ?1, error = ?2 WHERE id = ?3 AND status = ?4").bind(st.status, st.fail_reason || null, p.id, p.status).run();
    } catch (e) { console.error("tiktok_status", e.message); }
  }));
}
// Sends one queued video as a draft. The row is claimed first, so two runs can never send the same video twice.
async function sendQueued(env, token, q) {
  const mine = await env.DB.prepare("UPDATE tiktok_queue SET sent_at = datetime('now') WHERE id = ?1 AND sent_at IS NULL RETURNING id").bind(q.id).first();
  if (!mine) return "Bu video zaten gönderilmiş.";
  const path = `r2:${q.r2_key}`;
  try {
    const id = await sendOne(env, token, path);
    await env.DB.prepare("INSERT INTO tiktok_posts (kind, video_path, caption, publish_id, status) VALUES ('inbox', ?1, ?2, ?3, 'PROCESSING_UPLOAD')").bind(path, q.caption, id).run();
    return null;
  } catch (e) {
    console.error("tiktok_send", path, e.message);
    await env.DB.batch([
      env.DB.prepare("UPDATE tiktok_queue SET sent_at = 'skipped' WHERE id = ?1").bind(q.id),
      env.DB.prepare("INSERT INTO tiktok_posts (kind, video_path, caption, status, error) VALUES ('inbox', ?1, ?2, 'FAILED', ?3)").bind(path, q.caption, e.message.slice(0, 300)),
    ]);
    return e.message;
  }
}

// ---- sealing (AES-GCM, key derived from the app's client secret: a D1 leak alone reveals no token)
const b64 = (u8) => btoa(String.fromCharCode(...u8));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function aesKey(secret) {
  const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`promovote-tiktok-v1|${secret}`));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}
export async function seal(secret, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(secret), new TextEncoder().encode(text)));
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv);
  out.set(ct, iv.length);
  return b64(out);
}
export async function unseal(secret, sealed) {
  const all = unb64(sealed);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: all.slice(0, 12) }, await aesKey(secret), all.slice(12));
  return new TextDecoder().decode(pt);
}

// ---- TikTok API helpers
async function tokenCall(k, params) {
  const r = await fetch(`${API}/v2/oauth/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "Cache-Control": "no-cache" },
    body: new URLSearchParams({ client_key: k.key, client_secret: k.secret, ...params }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error || !j.access_token) throw new Error(`token: ${j.error || r.status} ${j.error_description || ""}`.trim());
  return j;
}
async function apiCall(path, token, body) {
  const r = await fetch(`${API}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "Content-Type": "application/json; charset=UTF-8" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  const code = j?.error?.code;
  if (!r.ok || (code && code !== "ok")) throw new Error(`${path.split("/").slice(-2).join("/")}: ${code || r.status} ${j?.error?.message || ""}`.trim());
  return j.data || {};
}

async function saveTokens(env, mode, k, t, user) {
  const now = Date.now();
  await env.DB.prepare(`INSERT INTO tiktok_auth (id, mode, open_id, display_name, scope, access_enc, access_expires_at, refresh_enc, refresh_expires_at)
      VALUES ('main', ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
      ON CONFLICT (id) DO UPDATE SET mode = ?1, open_id = ?2, display_name = coalesce(?3, display_name), scope = ?4, access_enc = ?5, access_expires_at = ?6,
        refresh_enc = ?7, refresh_expires_at = ?8, updated_at = datetime('now')`)
    .bind(mode, t.open_id || null, user?.display_name ?? null, t.scope || null, await seal(k.secret, t.access_token),
      now + (Number(t.expires_in) || 7200) * 1000, await seal(k.secret, t.refresh_token), now + (Number(t.refresh_expires_in) || 15552000) * 1000)
    .run();
}

// Returns { row, token } with a fresh access token (refreshed when it ends within 5 minutes), or null.
async function session(env) {
  const row = await env.DB.prepare("SELECT * FROM tiktok_auth WHERE id = 'main'").first();
  if (!row) return null;
  const k = tiktokKeys(env, row.mode);
  if (!k.key || !k.secret) return { row, token: null, error: "Bu bağlantının anahtarları girilmemiş." };
  try {
    if (row.access_expires_at - Date.now() > 5 * 60 * 1000) return { row, token: await unseal(k.secret, row.access_enc) };
    if (row.refresh_expires_at <= Date.now()) return { row, token: null, error: "TikTok girişinin süresi doldu, yeniden bağla." };
    const t = await tokenCall(k, { grant_type: "refresh_token", refresh_token: await unseal(k.secret, row.refresh_enc) });
    await saveTokens(env, row.mode, k, t, null);
    return { row, token: t.access_token };
  } catch (e) {
    console.error("tiktok_session", e.message);
    return { row, token: null, error: `TikTok girişi yenilenemedi (${e.message}). Yeniden bağla.` };
  }
}

async function founderVideos(env) {
  if (!env.APPDB) return [];
  const { results } = await env.APPDB.prepare(`SELECT pr.slug, pr.title, p.handle, v.mp4_url, v.duration_ms FROM promos pr
      JOIN promo_videos v ON v.promo_id = pr.id AND v.label = 'A' JOIN profiles p ON p.id = pr.creator_profile_id
      JOIN creator_details d ON d.profile_id = p.id
      WHERE pr.status = 'live' AND d.founder_owned = 1 ORDER BY pr.live_at DESC LIMIT 60`).all();
  return results
    .map((r) => ({ ...r, path: String(r.mp4_url || "").startsWith(`${ORIGIN}/media/`) ? r.mp4_url.slice(ORIGIN.length) : null }))
    .filter((r) => r.path && /^\/media\/[a-z0-9-]+\.mp4$/.test(r.path));
}

// ---- pages
const OK = { connected: "TikTok hesabı bağlandı.", disconnected: "Bağlantı kesildi.", inbox: "Taslak telefonuna gitti. TikTok uygulamasında bildirimi aç ve paylaş.", direct: "Video TikTok'a gönderildi. Durumu birkaç dakika içinde aşağıda görünür.",
  start: "Başladı. Günde en çok 1 taslak telefonuna gelir.", pause: "Durdu. Hiçbir taslak kendiliğinden gitmez.", skip: "Video atlandı.", restore: "Video yeniden sırada.", dismiss: "Taslak geçildi.", resume: "Eski bağlantı geri açıldı." };
const escText = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const btn = (act, label, cls = "", id = 0) => `<form method="post" action="${PAGE}/${act}">${id ? `<input type="hidden" name="id" value="${Number(id)}">` : ""}<button class="ig-b ${cls}" type="submit">${label}</button></form>`;
const sure = (act, label, yes, id = 0) => `<details><summary class="ig-b">${label}</summary>${btn(act, yes, "go", id)}</details>`;
const nameOf = (path) => String(path).split("/").pop().replace(/\.mp4$/, "");
const poster = (key) => (/^daily\/[\w-]+\/[\w.-]+\.mp4$/.test(key) ? `<img src="${MEDIA}${key.replace(/\.mp4$/, "-poster.jpg")}" alt="" loading="lazy" width="72" height="128">` : "<span></span>");
const video = (key, caption, inner) => `<div class="ig-v">${poster(key)}<div class="ig-t">${inner}<p class="ig-c">${escText(caption)}</p></div></div>`;

async function mainPage(env, url, now = Date.now()) {
  const esc = escText;
  const m = url.searchParams.get("ok") || "";
  const bad = url.searchParams.get("err");
  const head = `<div class="top"><h1>TikTok</h1></div>${STYLE}<div class="ig">${Object.hasOwn(OK, m) ? `<p class="ig-ok" role="status">${OK[m]}</p>` : ""}${bad ? `<p class="ig-bad" role="alert">Olmadı: ${esc(bad.slice(0, 300))}</p>` : ""}`;
  const hasProd = !!(env.TIKTOK_CLIENT_KEY && env.TIKTOK_CLIENT_SECRET);
  const hasSand = !!(env.TIKTOK_SANDBOX_CLIENT_KEY && env.TIKTOK_SANDBOX_CLIENT_SECRET);
  if (!hasProd && !hasSand) return `${head}<p class="empty">TikTok anahtarları Worker'da yok.</p></div>`;
  await ensureTables(env);
  const s = await session(env);
  if (!s) {
    const old = await pausedRow(env);
    return `${head}${card("Hesap bağlı değil", `${old ? `<p>Eski bağlantı duruyor. Geri açarsan TikTok'a yeniden giriş yapman gerekmeyebilir.</p>${btn("resume", "Eski bağlantıyı aç", "go")}` : ""}
      <p>${old ? "Olmazsa yeniden bağla:" : "Bir kez bağlarsın."} TikTok'un giriş sayfası açılır. Şifren bize gelmez.</p>
      ${hasSand ? `<a class="ig-b${old ? "" : " go"}" href="${PAGE}/connect?mode=sandbox">Test bağlantısıyla bağla</a>` : ""}
      ${hasProd ? `<a class="ig-b" href="${PAGE}/connect?mode=production">Canlı bağlantıyla bağla</a>` : ""}
      <p class="dim">TikTok uygulamayı onaylayana kadar test bağlantısını kullan.</p>`, chip("Bağlı değil", "y"))}</div>`;
  }
  const r = s.row;
  const live = !!s.token;
  if (live) await refreshStatus(env, s.token);
  const [running, open, sentToday, { ready, onHold }, { results: done }, { results: skipped }] = await Promise.all([isRunning(env), openDrafts(env), draftToday(env, now), waitingVideos(env, now),
    env.DB.prepare("SELECT * FROM tiktok_posts WHERE status NOT IN ('PROCESSING_UPLOAD','PROCESSING_DOWNLOAD','SEND_TO_USER_INBOX') OR kind = 'direct' ORDER BY id DESC LIMIT 15").all(),
    env.DB.prepare("SELECT id, r2_key, caption FROM tiktok_queue WHERE sent_at = 'skipped' ORDER BY id DESC LIMIT 10").all()]);
  const connection = card(esc(r.display_name || "TikTok hesabı"), `${s.error ? `<p class="ig-bad" role="alert">${esc(s.error)}</p>` : ""}
    <p>${r.mode === "sandbox" ? "Test bağlantısı. TikTok uygulamayı henüz onaylamadı." : "Canlı bağlantı."}</p>
    <p class="dim">Bağlandı: ${esc(nyTime(r.connected_at))}. Giriş ${esc(new Intl.DateTimeFormat("tr-TR", { timeZone: "America/New_York", dateStyle: "long" }).format(r.refresh_expires_at))} tarihine kadar yenilenebilir.</p>
    <a class="ig-b${live ? "" : " go"}" href="${PAGE}/connect?mode=${r.mode === "sandbox" ? "sandbox" : "production"}">Yeniden bağla</a>${sure("disconnect", "Bağlantıyı kes", "Evet, bağlantıyı kes")}`, live ? chip("Bağlı", "g") : chip("Sorun var", "r"));
  const full = open.length >= MAX_OPEN;
  const plan = full ? `Telefonunda ${open.length} taslak bekliyor. Birini paylaşınca ya da geçince yenisi gelir.`
    : sentToday ? "Bugünün taslağı gitti. Sıradaki yarın."
      : ready.length ? `Sıradaki video: <b>${esc(nameOf(ready[0].r2_key))}</b>` : "Sırada video yok. Yeni video gelince devam eder.";
  const control = card("Otomatik taslak", `<p>${running ? plan : "Şu an hiçbir taslak kendiliğinden gitmez."}</p>
    ${running ? btn("pause", "Durdur", "stop") : live ? btn("start", "Başlat", "go") : ""}
    <p class="dim">Her gün New York saatiyle ${esc(nyTime(Date.parse(`${nyDay(now)}T21:15:00Z`)).split(" ").pop())} civarı en çok 1 taslak telefonuna gelir. Paylaş'a sen basarsın. ${MAX_OPEN} taslak cevap beklerken yenisi gelmez.</p>`, running ? chip("Açık", "g") : chip("Kapalı", "y"));

  let manual = "";
  if (live) {
    let info = null, infoErr = "";
    try { info = await apiCall("/v2/post/publish/creator_info/query/", s.token, {}); } catch (e) { infoErr = e.message; }
    manual = info ? manualForm(info, await founderVideos(env)) : `<p class="dim">TikTok paylaşım bilgisi alınamadı: ${esc(infoErr)}</p>`;
    manual = card("Elle gönder", `<details><summary class="ig-b">Listeden video seç</summary>${manual}</details>`);
  }
  return `${head}${live ? "" : connection}${control}
    ${open.length ? card("Telefonunda bekleyen taslaklar", open.map((p) => video(p.video_path.replace(/^r2:/, ""), "", `<p><b>${esc(nameOf(p.video_path))}</b></p><p class="dim">${esc(nyTime(p.created_at))}, ${esc(STATUS_TR[p.status] || p.status)}</p>
      <label class="dim">Açıklama (TikTok'a kopyala)<textarea readonly rows="4" class="tsearch" style="width:100%;box-sizing:border-box">${esc(p.caption)}</textarea></label>${btn("dismiss", "Bunu geç", "", p.id)}`)).join("")
      + (open.length > 1 ? btn("dismiss", "Hepsini geç") : "") + '<p class="dim">Geç, taslağı TikTok\'tan silmez. Sadece burada cevaplanmış sayar.</p>') : ""}
    ${card("Sıradaki videolar", ready.length ? ready.slice(0, 15).map((q) => video(q.r2_key, q.caption, `<p><b>${esc(nameOf(q.r2_key))}</b></p>`)
      + `<div class="ig-two">${live && !full ? sure("now", "Şimdi gönder", "Evet, gönder", q.id) : "<span></span>"}${btn("skip", "Atla", "", q.id)}</div>`).join("") + '<p class="dim">Önce o günün videosu gider, sonra en yeni olan.</p>' : '<p class="dim">Sırada video yok.</p>', `<span class="dim">${ready.length} video</span>`)}
    ${onHold.length ? card("Şimdilik bekleyenler", `<p class="dim">Bu videolarda PromoVote adı geçiyor. İzin gelene kadar gitmez.</p>${onHold.slice(0, 15).map((q) => video(q.r2_key, q.caption, `<p><b>${esc(nameOf(q.r2_key))}</b></p>`)).join("")}`, chip("Bekliyor", "y")) : ""}
    ${card("Gidenler", done.length ? done.map((p) => video(p.video_path.replace(/^r2:/, ""), p.caption, `<p><b>${esc(nameOf(p.video_path))}</b></p><p class="dim">${esc(nyTime(p.created_at))}, ${p.kind === "inbox" ? "taslak" : "doğrudan"}</p><p>${esc(STATUS_TR[p.status] || p.status || "")}${p.error ? `: ${esc(p.error)}` : ""}</p>`)).join("") : '<p class="dim">Henüz giden yok.</p>')}
    ${skipped.length ? card("Atlananlar", skipped.map((q) => video(q.r2_key, q.caption, `<p><b>${esc(nameOf(q.r2_key))}</b></p>`) + btn("restore", "Yeniden sıraya koy", "", q.id)).join("")) : ""}
    ${manual}${live ? connection : ""}</div>`;
}

function manualForm(info, vids) {
  const esc = escText;
  const opts = (info.privacy_level_options || []).map((p) => `<option value="${esc(p)}">${esc(PRIVACY_TR[p] || p)}</option>`).join("");
  const max = Number(info.max_video_post_duration_sec) || 0;
  const vOpts = vids.map((v) => {
    const tooLong = max && v.duration_ms / 1000 > max;
    return `<option value="${esc(v.path)}"${tooLong ? " disabled" : ""}>@${esc(v.handle)}: ${esc(v.title)} (${Math.round(v.duration_ms / 1000)} sn)${tooLong ? " çok uzun" : ""}</option>`;
  }).join("");
  const box = (name, label, disabled) => `<label style="display:flex;gap:8px;align-items:center;margin:6px 0${disabled ? ";opacity:.5" : ""}"><input type="checkbox" name="${name}" value="1"${disabled ? " disabled" : ""}> ${label}${disabled ? " (hesapta kapalı)" : ""}</label>`;
  return `<form method="post" action="${PAGE}/post" style="display:grid;gap:12px;margin-top:12px">
    <p class="dim">@${esc(info.creator_username || "")} olarak</p>
    <label>Video<br><select name="video" required class="tsearch" style="width:100%"><option value="">Seç</option>${vOpts}</select></label>
    <label>Açıklama (en çok 2200 karakter)<br><textarea name="caption" maxlength="2200" rows="3" class="tsearch" style="width:100%;box-sizing:border-box"></textarea></label>
    <label>Kim görebilir (doğrudan paylaşım için)<br><select name="privacy" class="tsearch" style="width:100%"><option value="">Seç</option>${opts}</select></label>
    <div>${box("comment", "Yorumlara izin ver", info.comment_disabled)}${box("duet", "Duet'e izin ver", info.duet_disabled)}${box("stitch", "Stitch'e izin ver", info.stitch_disabled)}
      ${box("brand", "Bu video kendi ürünümü tanıtıyor (Your brand)", false)}</div>
    <p class="dim">Paylaşınca TikTok'un Music Usage Confirmation koşullarını kabul etmiş olursun.</p>
    <button class="ig-b go" type="submit" name="kind" value="inbox">Taslak olarak gönder</button>
    <button class="ig-b" type="submit" name="kind" value="direct">Doğrudan paylaş</button></form>`;
}

function connect(env, url) {
  const mode = url.searchParams.get("mode") === "sandbox" ? "sandbox" : "production";
  const k = tiktokKeys(env, mode);
  if (!k.key) return Response.redirect(`${ORIGIN}/admin/tiktok?err=${encodeURIComponent("Bu modun anahtarı yok.")}`, 303);
  const state = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const auth = new URL(AUTH_URL);
  auth.search = new URLSearchParams({ client_key: k.key, scope: SCOPES, response_type: "code", redirect_uri: REDIRECT, state }).toString();
  return new Response(null, {
    status: 302,
    headers: { Location: auth.toString(), "Cache-Control": "no-store", "Set-Cookie": `tt_state=${mode}.${state}; Path=/admin/tiktok; HttpOnly; Secure; SameSite=Lax; Max-Age=600` },
  });
}

async function callback(request, env, url) {
  const back = (q) => new Response(null, { status: 303, headers: { Location: `${ORIGIN}/admin/tiktok?${q}`, "Set-Cookie": "tt_state=; Path=/admin/tiktok; HttpOnly; Secure; SameSite=Lax; Max-Age=0", "Cache-Control": "no-store" } });
  const cookie = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)tt_state=([a-z]+)\.([a-f0-9]{48})/);
  const state = url.searchParams.get("state");
  if (!cookie || !state || state !== cookie[2]) return back(`err=${encodeURIComponent("Güvenlik kontrolü tutmadı, Bağla'ya yeniden bas.")}`);
  if (url.searchParams.get("error")) return back(`err=${encodeURIComponent(`TikTok: ${url.searchParams.get("error_description") || url.searchParams.get("error")}`)}`);
  const code = url.searchParams.get("code");
  if (!code) return back(`err=${encodeURIComponent("TikTok kod göndermedi.")}`);
  const mode = cookie[1] === "sandbox" ? "sandbox" : "production";
  const k = tiktokKeys(env, mode);
  try {
    await ensureTables(env);
    const t = await tokenCall(k, { code, grant_type: "authorization_code", redirect_uri: REDIRECT });
    let user = null;
    try { user = (await apiCall("/v2/user/info/?fields=open_id,display_name", t.access_token)).user || null; } catch (e) { console.error("tiktok_user", e.message); }
    await saveTokens(env, mode, k, t, user);
    return back("ok=connected");
  } catch (e) {
    console.error("tiktok_callback", e.message);
    return back(`err=${encodeURIComponent(e.message)}`);
  }
}

async function disconnect(env) {
  await ensureTables(env);
  const row = await env.DB.prepare("SELECT * FROM tiktok_auth WHERE id = 'main'").first();
  if (row) {
    const k = tiktokKeys(env, row.mode);
    try {
      await fetch(`${API}/v2/oauth/revoke/`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_key: k.key, client_secret: k.secret, token: await unseal(k.secret, row.access_enc) }) });
    } catch (e) { console.error("tiktok_revoke", e.message); }
    await env.DB.prepare("DELETE FROM tiktok_auth WHERE id = 'main'").run();
  }
  await setRunning(env, false);
  return Response.redirect(`${ORIGIN}/admin/tiktok?ok=disconnected`, 303);
}

async function post(request, env) {
  const fail = (m) => Response.redirect(`${ORIGIN}/admin/tiktok?err=${encodeURIComponent(m)}`, 303);
  const f = await request.formData();
  const kind = f.get("kind") === "direct" ? "direct" : f.get("kind") === "inbox" ? "inbox" : null;
  const path = String(f.get("video") || "");
  const caption = String(f.get("caption") || "").slice(0, 2200);
  const privacy = String(f.get("privacy") || "");
  if (!kind) return fail("Gönderme türü yok.");
  await ensureTables(env);
  const s = await session(env);
  if (!s?.token) return fail(s?.error || "TikTok hesabı bağlı değil.");
  const vids = await founderVideos(env);
  const v = vids.find((x) => x.path === path);
  if (!v) return fail("Video listede yok.");
  let info;
  try { info = await apiCall("/v2/post/publish/creator_info/query/", s.token, {}); } catch (e) { return fail(e.message); }
  if (kind === "direct" && !(info.privacy_level_options || []).includes(privacy)) return fail("Kim görebilir seçilmedi.");
  if (info.max_video_post_duration_sec && v.duration_ms / 1000 > info.max_video_post_duration_sec) return fail("Video bu hesap için çok uzun.");

  const file = await env.ASSETS.fetch(new Request(`${ORIGIN}${path}`));
  if (!file.ok) return fail("Video dosyası okunamadı.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_BYTES) return fail("Video boyutu uygun değil.");
  const source_info = { source: "FILE_UPLOAD", video_size: bytes.length, chunk_size: bytes.length, total_chunk_count: 1 };
  const body = kind === "inbox" ? { source_info } : {
    post_info: {
      title: caption, privacy_level: privacy,
      disable_comment: f.get("comment") !== "1" || !!info.comment_disabled,
      disable_duet: f.get("duet") !== "1" || !!info.duet_disabled,
      disable_stitch: f.get("stitch") !== "1" || !!info.stitch_disabled,
      video_cover_timestamp_ms: 1700, brand_content_toggle: false, brand_organic_toggle: f.get("brand") === "1",
    },
    source_info,
  };
  let init;
  try {
    init = await apiCall(kind === "inbox" ? "/v2/post/publish/inbox/video/init/" : "/v2/post/publish/video/init/", s.token, body);
  } catch (e) {
    await env.DB.prepare("INSERT INTO tiktok_posts (kind, video_path, caption, privacy, status, error) VALUES (?1, ?2, ?3, ?4, 'FAILED', ?5)").bind(kind, path, caption, privacy || null, e.message.slice(0, 300)).run();
    return fail(e.message);
  }
  const up = await fetch(init.upload_url, { method: "PUT", headers: { "Content-Type": "video/mp4", "Content-Range": `bytes 0-${bytes.length - 1}/${bytes.length}` }, body: bytes });
  const status = up.ok ? "PROCESSING_UPLOAD" : "FAILED";
  await env.DB.prepare("INSERT INTO tiktok_posts (kind, video_path, caption, privacy, publish_id, status, error) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)")
    .bind(kind, path, caption, privacy || null, init.publish_id || null, status, up.ok ? null : `upload ${up.status}`).run();
  if (!up.ok) return fail(`Yükleme olmadı (${up.status}).`);
  return Response.redirect(`${ORIGIN}/admin/tiktok?ok=${kind}`, 303);
}

async function sendOne(env, token, path) {
  let bytes;
  if (path.startsWith("r2:")) {
    const obj = await env.MEDIA?.get(path.slice(3));
    if (!obj) throw new Error("video dosyası depoda yok");
    bytes = new Uint8Array(await obj.arrayBuffer());
  } else {
    const file = await env.ASSETS.fetch(new Request(`${ORIGIN}${path}`));
    if (!file.ok) throw new Error("video dosyası okunamadı");
    bytes = new Uint8Array(await file.arrayBuffer());
  }
  if (!bytes.length || bytes.length > MAX_BYTES) throw new Error("video boyutu uygun değil");
  const init = await apiCall("/v2/post/publish/inbox/video/init/", token, { source_info: { source: "FILE_UPLOAD", video_size: bytes.length, chunk_size: bytes.length, total_chunk_count: 1 } });
  const up = await fetch(init.upload_url, { method: "PUT", headers: { "Content-Type": "video/mp4", "Content-Range": `bytes 0-${bytes.length - 1}/${bytes.length}` }, body: bytes });
  if (!up.ok) throw new Error(`yükleme ${up.status}`);
  return init.publish_id || null;
}

// Buttons of the page. Only a press by the owner starts the daily drafts, and Stop holds until the next press.
async function action(request, env, name, now = Date.now()) {
  const back = (q) => Response.redirect(`${ORIGIN}${PAGE}?${q}`, 303);
  const fail = (m) => back(`err=${encodeURIComponent(m)}`);
  const id = Number((await request.formData().catch(() => new FormData())).get("id")) || 0;
  await ensureTables(env);
  if (name === "pause") await setRunning(env, false);
  if (name === "skip") await env.DB.prepare("UPDATE tiktok_queue SET sent_at = 'skipped' WHERE id = ?1 AND sent_at IS NULL").bind(id).run();
  if (name === "restore") await env.DB.prepare("UPDATE tiktok_queue SET sent_at = NULL WHERE id = ?1 AND sent_at = 'skipped'").bind(id).run();
  if (name === "dismiss") await env.DB.prepare(`UPDATE tiktok_posts SET status = 'DISMISSED' WHERE kind = 'inbox' AND status IN (${OPEN.map((o) => `'${o}'`).join(",")}) AND (?1 = 0 OR id = ?1)`).bind(id).run();
  if (name === "resume") {
    const old = await pausedRow(env);
    if (!old) return fail("Eski bağlantı yok.");
    await env.DB.prepare("UPDATE tiktok_auth SET id = 'main' WHERE id = ?1 AND NOT EXISTS (SELECT 1 FROM tiktok_auth WHERE id = 'main')").bind(old.id).run();
    const s = await session(env);
    if (!s?.token) return fail(s?.error || "Bağlantı açılamadı.");
  }
  if (name === "start" || name === "now") {
    const s = await session(env);
    if (!s?.token) return fail(s?.error || "TikTok hesabı bağlı değil.");
    if (name === "start") await setRunning(env, true);
    else {
      await refreshStatus(env, s.token);
      if ((await openDrafts(env)).length >= MAX_OPEN) return fail(`Telefonunda ${MAX_OPEN} taslak bekliyor. Önce onları paylaş ya da geç.`);
      const q = (await waitingVideos(env, now)).ready.find((x) => x.id === id);
      if (!q) return fail("Video sırada yok.");
      const e = await sendQueued(env, s.token, q);
      if (e) return fail(e);
      return back("ok=inbox");
    }
  }
  return back(`ok=${name}`);
}

// Daily job at the 21:15 UTC run, after the daily transfer. At most 1 draft a New York day, none while MAX_OPEN drafts
// wait on the phone, only from tiktok_queue (the day's video first, then the newest), nothing at all until the owner
// presses Start. Drafts only: the owner publishes each video in the TikTok app.
export async function tiktokCron(env, now = Date.now()) {
  if (!env.DB) return;
  await ensureTables(env);
  if (!(await isRunning(env))) return;
  const s = await session(env);
  if (!s?.token) { console.log("tiktok_cron: not connected", s?.error || ""); return; }
  await refreshStatus(env, s.token);
  if (await draftToday(env, now) || (await openDrafts(env)).length >= MAX_OPEN) return;
  const q = (await waitingVideos(env, now)).ready[0];
  if (q) await sendQueued(env, s.token, q);
}

// Entry from handleAdmin (admin login already checked). Returns null for paths it does not own.
export async function handleTiktok(request, env, url, path, { adminPage, ADMIN_HEADERS }) {
  if (path === "/admin/tiktok") return adminPage(path, "TikTok", await mainPage(env, url));
  if (path === "/admin/tiktok/connect" && request.method === "GET") return connect(env, url);
  if (path === "/admin/tiktok/callback" && request.method === "GET") return callback(request, env, url);
  const name = path.slice(PAGE.length + 1);
  if (["disconnect", "post", "start", "pause", "now", "skip", "restore", "dismiss", "resume"].includes(name)) {
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: ADMIN_HEADERS });
    if (request.headers.get("Origin") !== ORIGIN) return new Response("Forbidden", { status: 403, headers: ADMIN_HEADERS });
    return name === "post" ? post(request, env) : name === "disconnect" ? disconnect(env) : action(request, env, name);
  }
  return null;
}
