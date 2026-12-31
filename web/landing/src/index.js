import { extraLinks } from "./admin-links.js";
import { deviceOf, linksPage, linkSource, linkStats } from "./links.js";
import { serveGames } from "./games.js";
import { handleTiktok, tiktokCron } from "./tiktok.js";
import { handleInstagram, instagramCron, INSTAGRAM_CRON } from "./instagram.js";
import { handleFeedbackAdmin } from "./feedback-admin.js";
import { APPS, appHref, appPages, inStore, liveApps, nameOf, pairs, placeOf } from "./admin-apps.js";
import { NOT_PEOPLE, amount, dollars, nyTime } from "./admin-calc.js";
import { forgetCounts, savedSummary } from "./admin-data.js";
import { newSession, sessionOf } from "./admin-session.js";
import { feedWhy, productFeed } from "./admin-feeds.js";
import { badge as navBadge, handlePanel, icon, tooMany } from "./admin-panel.js";
import { realUsersPage, realUsersBlock } from "./real-users.js";
import { NOBODY, askView, normalizeAgents, peopleView, summaryOf, summaryView, toHtml, waitView, waitingItems } from "../public/office-track.js";
const ROLES = new Set(["creator", "developer", "brand", "viewer", "api"]);

// Creator perks are only revealed after a verified waitlist signup (never in page source).
const PERKS = {
  nicheable: { code: "NEWIDEA25", url: "https://nicheable.etsy.com?coupon=NEWIDEA25", expires: "2026-12-31T23:59:59Z" },
};
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Content-Security-Policy": [
    "default-src 'self'",
    "script-src 'self' https://challenges.cloudflare.com https://static.cloudflareinsights.com",
    "frame-src https://challenges.cloudflare.com",
    "connect-src 'self' https://cloudflareinsights.com https://api.promovote.com", // the race pages (/zincir, /z/<code>) read the API
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://api.promovote.com",
    "media-src 'self' https://api.promovote.com",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ].join("; "),
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...SECURITY_HEADERS },
  });
}

async function verifyTurnstile(token, ip, secret) {
  if (!token || !secret) return false;
  const form = new FormData();
  form.append("secret", secret);
  form.append("response", token);
  if (ip) form.append("remoteip", ip);
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
  const data = await res.json();
  return data.success === true;
}

function cleanLink(value) {
  if (!value) return null;
  const v = String(value).trim().slice(0, 300);
  if (!v) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

async function handleWaitlist(request, env) {
  if (request.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "invalid_body" }, 400);
  }

  const email = String(body.email || "").trim().toLowerCase();
  const role = String(body.role || "");
  if (!EMAIL_RE.test(email) || email.length > 254) return json({ ok: false, error: "invalid_email" }, 400);
  if (!ROLES.has(role)) return json({ ok: false, error: "invalid_role" }, 400);

  const ip = request.headers.get("CF-Connecting-IP");
  const human = await verifyTurnstile(body.turnstileToken, ip, env.TURNSTILE_SECRET);
  if (!human) return json({ ok: false, error: "verification_failed" }, 403);

  const link = role === "viewer" ? null : cleanLink(body.link);
  const country = request.cf?.country || null;

  await env.DB.prepare(
    "INSERT INTO waitlist (email, role, link, country) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(email) DO UPDATE SET link = COALESCE(waitlist.link, excluded.link)"
  )
    .bind(email, role, link, country)
    .run();

  const perk = PERKS[body.perk];
  if (perk && Date.now() < Date.parse(perk.expires)) {
    return json({ ok: true, perk: { code: perk.code, url: perk.url } });
  }
  return json({ ok: true });
}


function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function timingSafeEqual(a, b) {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

function isAdmin(request, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const header = request.headers.get("Authorization") || "";
  if (!header.startsWith("Basic ")) return false;
  let decoded = "";
  try {
    decoded = atob(header.slice(6));
  } catch {
    return false;
  }
  const password = decoded.slice(decoded.indexOf(":") + 1);
  return timingSafeEqual(password, env.ADMIN_PASSWORD);
}

const BOT_UA = /bot|crawl|spider|slurp|headless|lighthouse|preview|curl|wget|python|httpclient|go-http|java\//i;

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Daily random salt, so visitor hashes cannot be linked across days or reversed to an IP.
async function dailySalt(env, day) {
  const row = await env.DB.prepare("SELECT salt FROM visit_salt WHERE day = ?").bind(day).first();
  if (row) return row.salt;
  const salt = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare("INSERT OR IGNORE INTO visit_salt (day, salt) VALUES (?, ?)").bind(day, salt),
    env.DB.prepare("DELETE FROM visit_salt WHERE day < ?").bind(day),
  ]);
  return (await env.DB.prepare("SELECT salt FROM visit_salt WHERE day = ?").bind(day).first()).salt;
}

async function handleVisit(request, env) {
  const ok = new Response(null, { status: 204 });
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const ua = request.headers.get("User-Agent") || "";
  if (request.headers.get("Origin") !== "https://promovote.com" || !ua || BOT_UA.test(ua)) return ok;
  const raw = await request.text();
  if (raw.length > 2048) return ok;
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return ok;
  }
  const path = typeof data.p === "string" && data.p.startsWith("/") ? data.p.slice(0, 120) : "/";
  let ref = null;
  try {
    const host = new URL(data.r).hostname.replace(/^www\./, "");
    if (host && host !== "promovote.com") ref = host.slice(0, 80);
  } catch {}
  const day = new Date().toISOString().slice(0, 10);
  const ip = request.headers.get("CF-Connecting-IP") || "";
  const visitor = (await sha256(`${await dailySalt(env, day)}|${ip}|${ua}`)).slice(0, 32);
  const device = /iPad|Tablet/i.test(ua) ? "tablet" : /Mobi|Android|iPhone/i.test(ua) ? "mobile" : "desktop";
  await env.DB.prepare("INSERT INTO visits (day, path, ref, country, device, visitor) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(day, path, ref, request.cf?.country || null, device, visitor)
    .run();
  return ok;
}

// Visit counter for the founder's other sites (2026-12-05). Their Worker adds a tiny inline script that posts here.
const OTHER_SITES = { "https://miaperatransportation.com": ["mia", "miaperatransportation.com"], "https://www.miaperatransportation.com": ["mia", "miaperatransportation.com"] };
async function handleSiteVisit(request, env) {
  const origin = request.headers.get("Origin") || "";
  const site = OTHER_SITES[origin];
  const ok = new Response(null, { status: 204, headers: site ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" } : {} });
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const ua = request.headers.get("User-Agent") || "";
  if (!site || !ua || BOT_UA.test(ua)) return ok;
  const raw = await request.text();
  if (raw.length > 2048) return ok;
  let data;
  try { data = JSON.parse(raw); } catch { return ok; }
  const path = typeof data.p === "string" && data.p.startsWith("/") ? data.p.slice(0, 120) : "/";
  let ref = null;
  try {
    const host = new URL(data.r).hostname.replace(/^www\./, "");
    if (host && host !== site[1]) ref = host.slice(0, 80);
  } catch {}
  const day = new Date().toISOString().slice(0, 10);
  const visitor = (await sha256(`${await dailySalt(env, day)}|${site[0]}|${request.headers.get("CF-Connecting-IP") || ""}|${ua}`)).slice(0, 32);
  const device = /iPad|Tablet/i.test(ua) ? "tablet" : /Mobi|Android|iPhone/i.test(ua) ? "mobile" : "desktop";
  await env.DB.prepare("INSERT INTO site_visits (site, day, path, ref, country, device, visitor) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(site[0], day, path, ref, request.cf?.country || null, device, visitor).run();
  return ok;
}

// Duel picks (web test, founder decision 2026-10-16). One pick per visitor, pair and day; no IP or account stored.
const PROMO_ID = /^[a-z0-9-]{1,64}$/;
async function handleDuel(request, env) {
  const ok = new Response(null, { status: 204 });
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const ua = request.headers.get("User-Agent") || "";
  if (request.headers.get("Origin") !== "https://promovote.com" || !ua || BOT_UA.test(ua)) return ok;
  const raw = await request.text();
  if (raw.length > 512) return ok;
  let d;
  try { d = JSON.parse(raw); } catch { return ok; }
  const a = String(d.a || ""), b = String(d.b || ""), pick = String(d.pick || "");
  if (!PROMO_ID.test(a) || !PROMO_ID.test(b) || a === b || (pick !== a && pick !== b)) return ok;
  const [x, y] = a < b ? [a, b] : [b, a];
  const day = new Date().toISOString().slice(0, 10);
  const visitor = (await sha256(`${await dailySalt(env, day)}|${request.headers.get("CF-Connecting-IP") || ""}|${ua}`)).slice(0, 32);
  await env.DB.prepare("INSERT OR IGNORE INTO duel_picks (day, a, b, pick, visitor) VALUES (?, ?, ?, ?, ?)").bind(day, x, y, pick, visitor).run();
  return ok;
}

// Admin pages may read blob: URLs: the office page's model loader turns textures inside .glb files into blob: images.
const ADMIN_CSP = SECURITY_HEADERS["Content-Security-Policy"]
  .replace("img-src 'self' data:", "img-src 'self' data: blob:")
  .replace("connect-src 'self'", "connect-src 'self' blob:");
const ADMIN_HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", ...SECURITY_HEADERS, "Content-Security-Policy": ADMIN_CSP };
const ROLE_LABELS = { creator: "Creator / Streamer", developer: "Game developer", brand: "Brand / Business", viewer: "Viewer", api: "API early access" };

// The menu and every app list come from src/admin-apps.js (one entry per app).
// Dropolis (founder request 2026-11-02): read only from its own D1 (binding DROPOLIS_DB); online count from the
// dropolis-api Durable Object through the service binding. Player names are user input: always escaped.
// Test accounts (users.is_test = 1, migration 0003, founder decision 2026-11-14) are left out of every number here.
async function dropolisPage(env) {
  const head = `<div class="top"><h1>Dropolis: oyun</h1></div>`;
  if (!env.DROPOLIS_DB) return head + '<p class="empty">Dropolis veritabanı bağlı değil.</p>';
  const db = env.DROPOLIS_DB;
  const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const td = day(0);
  const monday = (() => { const t = new Date(); t.setUTCHours(0, 0, 0, 0); t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7)); return t.toISOString().slice(0, 10); })();
  const REAL = "(select id from users where is_test = 0)";
  const RET = "select substr(u.created_at, 1, 10) as d, count(*) as n, sum(exists (select 1 from daily_active a where a.user_id = u.id and a.day = date(substr(u.created_at, 1, 10), '+1 day'))) as r1, sum(exists (select 1 from daily_active a where a.user_id = u.id and a.day = date(substr(u.created_at, 1, 10), '+7 day'))) as r7 from users u where u.created_at >= ? and u.is_test = 0 group by d order by d desc";
  const FUN = `select json_extract(e.value, '$.props.step') as step, count(distinct b.user_id) as n from event_batches b, json_each(b.payload) e where b.day >= ? and b.user_id in ${REAL} and json_extract(e.value, '$.name') = 'tutorial_step' group by step`;
  const EVN = `select json_extract(e.value, '$.name') as name, count(*) as n from event_batches b, json_each(b.payload) e where b.day >= ? and b.user_id in ${REAL} group by name order by n desc limit 15`;
  const LB = "select s.board, s.period, s.value, u.name, u.country from scores s join users u on u.id = s.user_id where (s.period = 'all' or s.period = ?) and u.is_test = 0 and (select count(*) from scores s2 join users u2 on u2.id = s2.user_id where s2.board = s.board and s2.period = s.period and s2.value > s.value and u2.is_test = 0) < 10 order by s.board, s.period, s.value desc";
  let r;
  try {
    r = await db.batch([
      db.prepare("select count(*) as n, sum(created_at >= ?) as week, (select count(*) from users where is_test = 1) as tests from users where is_test = 0").bind(day(6)),
      db.prepare(`select count(distinct user_id) as n from identities where user_id in ${REAL}`),
      db.prepare(`select day, count(*) as n from daily_active where day >= ? and user_id in ${REAL} group by day order by day`).bind(day(29)),
      db.prepare(`select count(distinct user_id) as n from daily_active where day >= ? and user_id in ${REAL}`).bind(day(29)),
      db.prepare(RET).bind(day(37)),
      db.prepare(FUN).bind(day(29)),
      db.prepare(EVN).bind(day(6)),
      db.prepare(LB).bind(monday),
      db.prepare("select coalesce(sum(count), 0) as n from deletion_log where day >= ?").bind(day(29)),
      // Friend invites (2026-11-04): redeems, chapter 1 conversions, rewards, top inviters.
      // Invite numbers count real invitees only; the ledger totals (gems and coins already given) stay as they are.
      db.prepare(`select (select count(*) from referral_codes where user_id in ${REAL}) as codes, count(*) as redeems, sum(redeemed_at >= ?) as redeems30, sum(chapter1_at is not null) as converted, (select count(*) from referral_rewards where claimed_at is not null and coalesce(invitee_id, '') not in (select id from users where is_test = 1)) as claimed, (select count(*) from referral_rewards where claimed_at is null and coalesce(invitee_id, '') not in (select id from users where is_test = 1)) as pending, (select coalesce(sum(gems), 0) from referral_ledger) as gems, (select coalesce(sum(coins), 0) from referral_ledger) as coins from referrals where invitee_id in ${REAL}`).bind(day(29)),
      db.prepare(`select u.name, count(*) as invited, sum(r.chapter1_at is not null) as converted from referrals r join users u on u.id = r.inviter_id where r.invitee_id in ${REAL} and u.is_test = 0 group by r.inviter_id order by invited desc limit 10`),
    ]);
  } catch (e) { console.error("dropolis_admin", e?.message); return head + '<p class="empty">Dropolis verisi okunamadı.</p>'; }
  const [tot, linked, dau, mau, ret, fun, evn, lb, del, refs, inviters] = r.map((x) => x.results);
  let online = null;
  try { if (env.DROPOLIS) online = (await (await env.DROPOLIS.fetch("https://dropolis-api.promovote.com/v1/online")).json()).online; } catch { /* shown as Veri yok */ }
  const sec = (t) => `<h2 style="font-size:22px;margin:34px 0 12px">${esc(t)}</h2>`;
  const dauToday = dau.find((x) => x.day === td)?.n || 0;
  // Retention over cohorts old enough to be measured (D1: joined before yesterday, D7: before 7 days ago).
  const pctOf = (rows, k, minAge) => { const ok = rows.filter((x) => x.d <= day(minAge)); const n = ok.reduce((a, x) => a + x.n, 0); return n ? Math.round((100 * ok.reduce((a, x) => a + (x[k] || 0), 0)) / n) : null; };
  const d1 = pctOf(ret, "r1", 2), d7 = pctOf(ret, "r7", 8);
  const tiles = ctiles([
    ctile("Şu an oyunda", online),
    ctile("Bugün aktif", dauToday),
    ctile("Son 30 gün aktif (MAU)", mau[0]?.n ?? 0),
    ctile("Ertesi gün dönen (D1)", d1 === null ? null : `%${d1}`, "", "Son 30 günde katılanlar"),
    ctile("7. gün dönen (D7)", d7 === null ? null : `%${d7}`),
    ctile("Toplam oyuncu", tot[0]?.n ?? 0, "", `${tot[0]?.week ?? 0} tanesi son 7 günde${tot[0]?.tests ? `, ${tot[0].tests} test hesabı sayılmadı` : ""}`),
    ctile("Apple / Google bağlı", linked[0]?.n ?? 0),
    ctile("Silinen hesap (30 gün)", del[0]?.n ?? 0),
  ]);
  const days = Array.from({ length: 30 }, (_, i) => day(29 - i));
  const chart = dayChart(days.map((d) => ({ d, dim: d === td, parts: [{ v: dau.find((x) => x.day === d)?.n || 0, c: BRAND_A, n: "Aktif" }] })), { aria: "Günlük aktif oyuncu" });
  const steps = fun.map((x) => [x.step, x.n]).sort((a, b) => (Number(a[0]) - Number(b[0])) || String(a[0]).localeCompare(String(b[0])));
  const first = steps[0]?.[1] || 0;
  const funnel = steps.length ? steps.map(([s, n], i) => { const prev = i ? steps[i - 1][1] : n; const lost = i && prev ? Math.round((100 * (prev - n)) / prev) : 0;
    return `<div class="fun"><span class="fun-l">Adım ${esc(String(s))}</span><span class="fun-b"><i style="width:${first ? Math.round((100 * n) / first) : 0}%"></i></span><span class="fun-n">${n}${i ? ` (%${lost} kayıp)` : ""}</span></div>`; }).join("")
    : '<p class="empty">Henüz tanıtım verisi yok. Oyun "tutorial_step" olayını ({ step }) gönderince burada görünür.</p>';
  const evTable = evn.length ? `<div class="tablewrap"><table><thead><tr><th>Olay</th><th>Sayı (7 gün)</th></tr></thead><tbody>${evn.map((x) => `<tr><td>${esc(x.name)}</td><td>${x.n}</td></tr>`).join("")}</tbody></table></div>` : '<p class="empty">Henüz olay yok.</p>';
  const BOARD = { city_level: "Şehir seviyesi", deliveries: "Toplam teslimat", colonists: "Mars kolonistleri" };
  const board = (b, period) => { const rows = lb.filter((x) => x.board === b && (period === "all" ? x.period === "all" : x.period !== "all")).slice(0, 10);
    return `<div class="st-card"><div class="st-head"><h2>${BOARD[b]} · ${period === "all" ? "tüm zamanlar" : "bu hafta"}</h2></div>${rows.length ? rows.map((x, i) => `<div class="st-row"><span>${i + 1}. ${esc(x.name || "Player")}${x.country ? ` <span class="dim">${esc(x.country)}</span>` : ""}</span><span class="st-v">${x.value}</span></div>`).join("") : '<p class="dim" style="margin:0">Henüz skor yok.</p>'}</div>`; };
  return head + `<p class="countries">Kaynak: Dropolis veritabanı (dropolis-api.promovote.com). Günler UTC. "Şu an oyunda" son 6 dakikada sinyal gönderenler. Test hesapları (otomatik testler) hiçbir sayıya katılmaz.</p>`
    + tiles + sec("Günlük aktif oyuncu (30 gün)") + chart
    + sec("Tanıtım adımları (30 gün)") + `<p class="countries">Her adıma ulaşan oyuncu, parantez içi bir önceki adıma göre kayıp.</p>` + funnel
    + sec("Davetler") + (() => {
      const f = refs[0] || {};
      const conv = f.redeems ? Math.round((100 * (f.converted || 0)) / f.redeems) : null;
      return ctiles([
        ctile("Davet kodu olan oyuncu", f.codes ?? 0),
        ctile("Kodla gelen oyuncu", f.redeems ?? 0, "", `${f.redeems30 ?? 0} tanesi son 30 günde`),
        ctile("1. bölümü bitiren davetli", f.converted ?? 0, "", conv === null ? "" : `davetlilerin %${conv}`),
        ctile("Alınan davet ödülü", f.claimed ?? 0, "", `${f.pending ?? 0} bekliyor`),
        ctile("Verilen elmas / altın", `${f.gems ?? 0} / ${f.coins ?? 0}`),
      ]) + (inviters.length ? `<div class="tablewrap"><table><thead><tr><th>Davet eden</th><th>Davet</th><th>1. bölümü bitiren</th></tr></thead><tbody>${inviters.map((x) => `<tr><td>${esc(x.name || "Player")}</td><td>${x.invited}</td><td>${x.converted || 0}</td></tr>`).join("")}</tbody></table></div>` : '<p class="empty">Henüz davetle gelen oyuncu yok.</p>');
    })()
    + sec("Sıralama tabloları") + `<div class="st-grid">${Object.keys(BOARD).map((b) => board(b, "week") + board(b, "all")).join("")}</div>`
    + sec("En sık olaylar (7 gün)") + evTable;
}

function renderAdminPage(path, title, body, opts = {}) {
  // Four fixed buttons (bottom on a phone, left on a wide screen). A page of one app shows that app's pages in one row,
  // and "Uygulama değiştir" opens the same page of another app.
  const at = placeOf(path), app = at.app;
  const TABS = [["ozet", "/admin", "Özet", "home"], ["bekleyen", "/admin/bekleyen", "Bekleyen", "list"], ["uygulama", "/admin/uygulama", "Uygulama", "apps"], ["diger", "/admin/diger", "Diğer", "more"]];
  const tabbar = `<nav class="tabbar" aria-label="Ana menü"><span class="brand">PromoVote panel</span>${TABS.map(([k, h, l, i]) => `<a href="${h}"${k === at.tab ? ` class="on"${h === path ? ' aria-current="page"' : ' aria-current="true"'}` : ""}>${icon(i)}${l}${k === "bekleyen" ? `<span data-k="badge">${opts.badge || ""}</span>` : ""}</a>`).join("")}</nav>`;
  const top = TABS.some(([, h]) => h === path), common = path === appHref(app?.id);
  const back = top ? null : common ? ["/admin/uygulama", "Uygulamalar"] : app ? [appHref(app.id), app.name] : ["/admin/diger", "Diğer"];
  const base = path.split("?")[0], same = (a) => (common ? appHref(a.id) : path.includes("?p=") ? (appPages(a).find(([h]) => h.split("?")[0] === base) || [appHref(a.id)])[0] : a.detail && appPages(app).some(([h]) => h === app?.detail?.[0] && h === path) ? a.detail[0] : appHref(a.id));
  const swap = app ? `<details class="sw"><summary>Uygulama değiştir${icon("go")}</summary><div>${liveApps().map((a) => `<a href="${same(a)}"${a.id === app.id ? ' class="on" aria-current="true"' : ""}>${esc(a.name)}</a>`).join("")}</div></details>` : "";
  const crumb = back ? `<div class="crumb"><a href="${back[0]}">${icon("go")}${esc(back[1])}</a>${swap}</div>` : "";
  const row = app && !common ? `<nav class="pages" aria-label="${esc(app.name)} sayfaları">${appPages(app).map(([h, l]) => `<a href="${h}"${h === path ? ' class="on" aria-current="page"' : ""}>${esc(l)}</a>`).join("")}</nav>` : "";
  const nav = tabbar + crumb + row;
  const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow"><title>${esc(title)} | PromoVote admin</title><link rel="icon" href="/favicon.svg"><link rel="manifest" href="/admin.webmanifest"><link rel="apple-touch-icon" href="/admin-icon-180.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Admin"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="theme-color" content="#0B1B3A"><link rel="stylesheet" href="/styles.css">
<style>
.top{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;margin:22px 0 24px}
.tabs{display:flex;gap:8px;flex-wrap:wrap;border-bottom:1px solid var(--line);padding-bottom:12px}.tab{padding:8px 14px;border-radius:99px;color:var(--muted);text-decoration:none;font-weight:600;font-size:14px;background:var(--surface)}
.tab:hover{color:#fff}.tab.on{background:var(--lime);color:#101014}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:16px}.tile{padding:18px;border-radius:16px;background:var(--surface);border:1px solid var(--line)}
.tile b{display:block;font:800 30px var(--display)}.tile span{color:var(--muted);font-size:14px}.countries{color:var(--muted);font-size:14px;margin-bottom:24px}
.tablewrap{overflow-x:auto;border:1px solid var(--line);border-radius:16px}table{width:100%;border-collapse:collapse;font-size:14px}
th,td{padding:12px 14px;text-align:left;border-bottom:1px solid var(--line);white-space:nowrap}th{color:var(--muted);font-weight:600;background:var(--surface)}
td a{color:#b394ff}.dim{color:var(--dim)}.center{text-align:center}.role{padding:3px 10px;border-radius:99px;font-size:12px;background:var(--surface-2)}
.role-creator{color:#ff8fa3}.role-developer{color:var(--lime)}.role-brand{color:#b394ff}.role-viewer{color:#7dd3fc}
.lv-g b{color:#4ade80}.lv-y b{color:#facc15}.lv-r b{color:#f87171}.warnbar{margin:18px 0 0;padding:12px 16px;border-radius:12px;background:rgba(250,204,21,.14);border:1px solid rgba(250,204,21,.5);color:#fde68a}
.fun{display:grid;grid-template-columns:minmax(120px,220px) 1fr 90px;gap:12px;align-items:center;padding:5px 0;font-size:14px}.fun-l{color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fun-b{height:12px;border-radius:99px;background:var(--surface-2);overflow:hidden;display:block}.fun-b i{display:block;height:100%;background:var(--lime);border-radius:99px}.fun-n{text-align:right}
.badge-on{padding:2px 9px;border-radius:99px;font-size:12px;font-weight:700;background:rgba(198,255,61,.15);color:var(--lime)}.badge-solo{padding:2px 9px;border-radius:99px;font-size:12px;font-weight:700;background:var(--surface-2);color:var(--muted)}
.tsearch{width:100%;max-width:360px;margin:0 0 10px;padding:10px 14px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:#fff;font:inherit}
.tile b,td,.st-v{font-variant-numeric:tabular-nums}
.st-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px;margin-top:8px}.st-card{padding:20px;border-radius:18px;background:var(--surface);border:1px solid var(--line)}
.st-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:0 0 12px}.st-head h2{font:700 20px var(--display);margin:0}.st-head a{color:var(--muted);font-size:13px;text-decoration:none}.st-head a:hover{color:#fff}
.st-row{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:9px 0;border-top:1px solid var(--line);font-size:14px}.st-row>span{color:var(--muted)}.st-v{font-weight:700;text-align:right}
.chip{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:99px;font-size:12px;font-weight:700;white-space:nowrap}.chip::before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor}
.chip-g{color:#4ade80;background:rgba(74,222,128,.12)}.chip-y{color:#facc15;background:rgba(250,204,21,.12)}.chip-r{color:#f87171;background:rgba(248,113,113,.12)}
.st-note{margin:10px 0 0;padding:10px 12px;border-radius:10px;font-size:13px;line-height:1.5;background:rgba(250,204,21,.08);color:#fde68a}
.morebtn{display:block;margin:10px auto 0;padding:10px 18px;border-radius:99px;border:1px solid var(--line);background:var(--surface);color:#fff;font:600 14px var(--body,inherit);cursor:pointer}.morebtn:hover{border-color:var(--lime);color:var(--lime)}
.rv-grid{display:grid;grid-template-columns:minmax(200px,300px) 1fr;gap:18px;align-items:start}.rv-video{width:100%;aspect-ratio:9/16;border-radius:14px;background:#000;object-fit:contain}
.rv-actions{margin:16px 0 8px}.rv-actions .btn{width:100%}.rv-reject summary{cursor:pointer;color:var(--muted);font-weight:600;padding:8px 0}.rv-reject form{display:grid;gap:10px;margin-top:6px}
.rv-reject label{display:grid;gap:6px;font-size:14px;color:var(--muted)}.rv-reject select,.rv-reject textarea{padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--surface-2);color:#fff;font:inherit}
.rv-reject .rv-check{display:flex;align-items:center;gap:8px}@media (max-width:700px){.rv-grid{grid-template-columns:1fr}.rv-video{max-height:70dvh}}
.empty{padding:20px;border:1px dashed var(--line);border-radius:16px;color:var(--muted);line-height:1.6}
</style><link rel="stylesheet" href="/admin-panel.css?v=2"></head><body class="${opts.bare ? "of-bare" : "p"}"><main class="${opts.bare ? "of-fullpage" : "wrap admin"}">
${opts.bare ? "" : nav}
${body}
</main><script src="/v-ignore.js"></script><script src="/admin-table.js?v=3" defer></script></body></html>`;
  return new Response(html, { status: opts.status || 200, headers: { "Content-Type": "text/html; charset=utf-8", ...ADMIN_HEADERS } });
}

const RANGES = [7, 30, 90];
const rangeOf = (url) => { const r = Number(url.searchParams.get("range")); return RANGES.includes(r) ? r : 30; };
const rangePills = (path, range, extra = "") => `<div class="tabs" style="border:0;padding:0;margin:0 0 18px">${RANGES.map((r) => `<a class="tab${r === range ? " on" : ""}" href="${path}?range=${r}${extra}"${r === range ? ' aria-current="true"' : ""}>${r} gün</a>`).join("")}</div>`;

const tilesHtml = (items) => `<div class="tiles">${items.map(([l, n]) => `<div class="tile"><b>${n}</b><span>${esc(l)}</span></div>`).join("")}</div>`;

// Hauling Empire store and player stats (its own Supabase function, daily totals only). The key stays on this
// Worker; the answer is cached for an hour so admin page views never hammer the endpoint.
// Hauling Empire store feed (90 days), through productFeed so it gets the 10 s timeout and the 1 day backup.
async function heStats(env) {
  const r = await productFeed(env, "haulingempire", "days=90", 3600);
  return r.ok ? { ok: true, staleMin: r.staleMin, reason: r.reason, ...r.data } : r;
}

// Product feeds (address, key, one retry, backup): src/admin-feeds.js.
// Unity Ads (founder request 2026-10-17): Monetization Stats API, CSV, key in Worker secret UNITY_ADS_KEY and the
// organization core id in UNITY_ORG_ID. Org level, split by game. Cached 1 h (the API has a rate limit).
async function unityStats(env, query) {
  if (!env.UNITY_ADS_KEY || !env.UNITY_ORG_ID) return { ok: false, reason: "no_key" };
  const cache = caches.default;
  const cacheKey = new Request(`https://promovote.com/__cache/unity-v1-${encodeURIComponent(query)}`);
  const hit = await cache.match(cacheKey);
  if (hit) return { ok: true, rows: await hit.json() };
  try {
    const res = await fetch(`https://monetization.api.unity.com/stats/v1/operate/organizations/${encodeURIComponent(env.UNITY_ORG_ID)}?${query}`, {
      headers: { Authorization: `Token ${env.UNITY_ADS_KEY}`, Accept: "text/csv" }, signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) { console.error("unity_status", res.status); return { ok: false, reason: "http_" + res.status }; }
    const text = await res.text();
    if (text.length > 2000000) return { ok: false, reason: "too_big" };
    const lines = text.trim().split(/\r?\n/);
    const head = (lines.shift() || "").split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
    const rows = lines.map((l) => { const c = l.split(","); return Object.fromEntries(head.map((h, i) => [h, (c[i] || "").trim().replace(/^"|"$/g, "")])); });
    await cache.put(cacheKey, new Response(JSON.stringify(rows), { headers: { "Content-Type": "application/json", "Cache-Control": "max-age=3600" } }));
    return { ok: true, rows };
  } catch (err) {
    console.error("unity_error", err?.message);
    return { ok: false, reason: "fetch_failed" };
  }
}

// LevelPlay (founder 2026-10-22: LevelPlay showed $4.28, the Unity stats $3.88). The mediation's own Reporting API
// gives the same numbers as the LevelPlay site, every network included. Keys in Worker secrets LEVELPLAY_SECRET_KEY
// and LEVELPLAY_REFRESH_TOKEN (LevelPlay > My Account > API). The bearer token expires after about 60 minutes
// (2026-11-08: a 20 h cache made reporting fail after the first hour), so we keep it 50 minutes and get a new one on a 401.
const LP_TOKEN_KEY = "https://promovote.com/__cache/levelplay-token-v2";
async function levelPlayToken(env, fresh = false) {
  const cache = caches.default;
  const key = new Request(LP_TOKEN_KEY);
  if (fresh) await cache.delete(key);
  const hit = fresh ? null : await cache.match(key);
  if (hit) return hit.text();
  const res = await fetch("https://platform.ironsrc.com/partners/publisher/auth", {
    headers: { secretkey: env.LEVELPLAY_SECRET_KEY, refreshToken: env.LEVELPLAY_REFRESH_TOKEN }, signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw Object.assign(new Error("auth"), { reason: "auth_" + res.status });
  const token = (await res.text()).trim().replace(/^"|"$/g, "");
  if (!token) throw Object.assign(new Error("auth"), { reason: "auth_empty" });
  await cache.put(key, new Response(token, { headers: { "Cache-Control": "max-age=3000" } }));
  return token;
}
async function levelPlayStats(env, query) {
  if (!env.LEVELPLAY_SECRET_KEY || !env.LEVELPLAY_REFRESH_TOKEN) return { ok: false, reason: "no_key" };
  const cache = caches.default;
  const cacheKey = new Request(`https://promovote.com/__cache/levelplay-v1-${encodeURIComponent(query)}`);
  const hit = await cache.match(cacheKey);
  if (hit) return { ok: true, rows: await hit.json() };
  try {
    let token = await levelPlayToken(env);
    let retried = false;
    const rows = [];
    for (let page = 1; page <= 5; page++) {
      const url = `https://platform.ironsrc.com/levelPlay/reporting/v1?${query}&page=${page}&resultsPerPage=5000`;
      let res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) });
      if (res.status === 401 && !retried) {
        // The cached token expired early: drop it, get a new one and try this page once more.
        retried = true;
        console.error("levelplay_status", 401, "retry");
        token = await levelPlayToken(env, true);
        res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) });
      }
      if (!res.ok) { console.error("levelplay_status", res.status); return { ok: false, reason: "http_" + res.status }; }
      const j = await res.json();
      rows.push(...(Array.isArray(j.data) ? j.data : []));
      if (!j.totalResults || rows.length >= j.totalResults || !(j.data || []).length) break;
    }
    // 15 min: LevelPlay updates during the day, and the limit is 8,000 calls an hour.
    await cache.put(cacheKey, new Response(JSON.stringify(rows), { headers: { "Content-Type": "application/json", "Cache-Control": "max-age=900" } }));
    return { ok: true, rows };
  } catch (err) {
    console.error("levelplay_error", err?.message);
    return { ok: false, reason: err?.reason || "fetch_failed" };
  }
}
const lpWhy = (reason) => reason === "no_key" ? "LevelPlay bağlı değil."
  : /^auth_/.test(reason || "") ? "LevelPlay anahtarları kabul etmedi. LEVELPLAY_SECRET_KEY ve LEVELPLAY_REFRESH_TOKEN değerlerini kontrol et."
  : "LevelPlay verisi şu an alınamadı.";

// Days to $100 at the recent pace: average of the last 7 finished days, counted from the first day with revenue
// (dividing by the whole range made it look 4x slower while ads were only live for part of it).
function daysTo100(series, todayKey) {
  const done = series.filter((x) => x.d < todayKey);
  const first = done.find((x) => x.v > 0);
  if (!first) return null;
  const yest = new Date(todayKey + "T00:00:00Z").getTime() - 864e5;
  const from = Math.max(new Date(first.d + "T00:00:00Z").getTime(), yest - 6 * 864e5);
  const days = Math.round((yest - from) / 864e5) + 1;
  const sum = done.filter((x) => new Date(x.d + "T00:00:00Z").getTime() >= from).reduce((a, x) => a + x.v, 0);
  return sum > 0 ? { days: Math.ceil(100 / (sum / days)), perDay: sum / days, n: days } : null;
}
const paceTile = (p) => p ? `${p.days} gün<span class="dim" style="display:block;font-size:13px;font-weight:500">günde ortalama ${dollars(p.perDay)}, son ${p.n} gün</span>` : '<span class="dim" style="font-size:16px">veri yok</span>';

async function levelPlayPage(env, path, range) {
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const d = (t) => t.toISOString().slice(0, 10);
  const todayKey = d(today);
  const base = `startDate=${d(new Date(today.getTime() - (range - 1) * 864e5))}&endDate=${todayKey}&metrics=revenue,impressions,eCPM,activeUsers`;
  const [daily, byPlat, byNet, byCountry] = await Promise.all([
    levelPlayStats(env, `${base}&breakdowns=date`),
    levelPlayStats(env, `${base}&breakdowns=platform`),
    levelPlayStats(env, `${base}&breakdowns=adNetwork`),
    levelPlayStats(env, `${base}&breakdowns=country`),
  ]);
  const head = `<div class="top"><h1>Reklam geliri: Hauling Empire</h1></div>${rangePills(path, range)}`;
  // Not connected or failing: the caller falls back to the Unity stats, with a note when keys exist but fail.
  if (!daily.ok) return { html: null, note: daily.reason === "no_key" ? "" : `<div class="warnbar">${esc(lpWhy(daily.reason))} Unity Ads verisi gösteriliyor.</div>` };
  const n = (v) => { const x = Number(v); return isFinite(x) ? x : 0; };
  const money = dollars;
  const tot = (rows, k) => rows.reduce((a, r) => a + n(r[k]), 0);
  const rev = tot(daily.rows, "revenue"), imp = tot(daily.rows, "impressions");
  const revToday = daily.rows.filter((r) => String(r.date).slice(0, 10) === todayKey).reduce((a, r) => a + n(r.revenue), 0);
  const series = daily.rows.map((r) => ({ d: String(r.date).slice(0, 10), v: n(r.revenue) })).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.d)).sort((a, b) => (a.d < b.d ? -1 : 1));
  const tiles = tilesHtml([
    [`${range} günde gelir (bugün dahil)`, money(rev)],
    ["Bugün (devam ediyor)", money(revToday)],
    ["Gösterim", Math.round(imp)],
    ["eCPM", imp ? money((rev / imp) * 1000) : '<span class="dim" style="font-size:16px">veri yok</span>'],
    ["100 dolar için gereken gösterim", imp && rev ? Math.round(100 / (rev / imp)) : '<span class="dim" style="font-size:16px">veri yok</span>'],
    ["Bu hızla 100 dolar", paceTile(daysTo100(series, todayKey))],
  ]);
  const chart = series.length ? `<h2 style="font-size:20px;margin:28px 0 10px">Günlük gelir ($)</h2>${dayChart(series.map((x) => ({ d: x.d, dim: x.d === todayKey, parts: [{ v: x.v, c: BRAND_A }] })), { fmt: (v) => (v >= 10 ? Math.round(v).toLocaleString("tr-TR") : amount(v)), aria: "Günlük reklam geliri" })}` : "";
  const PLAT = { ios: "iOS", android: "Android" };
  const split = (r, key, label, name = (x) => x) => {
    if (!r.ok || !r.rows.length) return "";
    const rows = r.rows.map((x) => ({ k: name(x[key] ?? "?"), rev: n(x.revenue), imp: n(x.impressions) })).sort((a, b) => b.rev - a.rev);
    return `<h2 style="font-size:20px;margin:28px 0 10px">${label}</h2><div class="tablewrap"><table data-sortable data-collapse="10"><thead><tr><th>${label}</th><th>Gelir</th><th>Gösterim</th><th>eCPM</th></tr></thead><tbody>${rows.map((x) => `<tr><td>${esc(String(x.k))}</td><td data-v="${x.rev}">${money(x.rev)}</td><td data-v="${x.imp}">${Math.round(x.imp)}</td><td data-v="${x.imp ? (x.rev / x.imp) * 1000 : 0}">${x.imp ? money((x.rev / x.imp) * 1000) : "-"}</td></tr>`).join("")}</tbody></table></div>`;
  };
  return { html: head + `<p class="countries">Kaynak: LevelPlay (LevelPlay sitesindeki rakamların aynısı, bütün reklam ağları dahil). Günler UTC, bugün dahil (soluk çubuk). Veriler 15 dakikada bir yenilenir.</p>${tiles}${chart}${split(byNet, "networkName", "Reklam ağı")}${split(byPlat, "platform", "Platform", (x) => PLAT[String(x).toLowerCase()] || x)}${split(byCountry, "country", "Ülke")}` };
}

async function unityPage(env, path, range) {
  // Today counts too (founder 2026-10-21: LevelPlay showed $3.05, the panel $2.60 because it stopped at yesterday).
  // The range is the last `range` days including today; end is the current full hour so the 1 h cache key holds.
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const start = new Date(today.getTime() - (range - 1) * 864e5);
  const end = new Date(); end.setUTCMinutes(0, 0, 0);
  const iso = (d) => d.toISOString().slice(0, 19) + "Z";
  const todayKey = today.toISOString().slice(0, 10);
  const base = `fields=adrequest_count,available_sum,start_count,view_count,revenue_sum&start=${iso(start)}&end=${iso(end)}`;
  const [daily, byCountry, byPlatform, byGame] = await Promise.all([
    unityStats(env, `${base}&scale=day`),
    unityStats(env, `${base}&scale=all&groupBy=country`),
    unityStats(env, `${base}&scale=all&groupBy=platform`),
    unityStats(env, `${base}&scale=all&groupBy=game,platform`),
  ]);
  const head = `<div class="top"><h1>Reklam geliri (Unity): Hauling Empire</h1></div>${rangePills(path, range)}`;
  if (!daily.ok) {
    const why = daily.reason === "no_key"
      ? "Bağlantı henüz kurulmadı. Unity Monetization paneli > Settings > API management bölümünden Monetization Stats API anahtarı alınıp organizasyon numarasıyla birlikte panele girilince veriler burada görünür."
      : daily.reason === "http_401" || daily.reason === "http_400" ? "Unity anahtarı kabul etmedi. UNITY_ADS_KEY yanlış ya da süresi dolmuş olabilir."
      : daily.reason === "http_404" ? "Unity bu organizasyonu bulamadı. UNITY_ORG_ID yanlış olabilir."
      : daily.reason === "http_429" ? "Unity çok sık istek yapıldığını söyledi. Birkaç dakika sonra tekrar dene."
      : "Unity verileri şu an alınamadı. Biraz sonra tekrar dene.";
    return head + `<p class="empty">${esc(why)}</p>`;
  }
  const n = (v) => { const x = Number(v); return isFinite(x) ? x : 0; };
  const tot = (rows, k) => rows.reduce((a, r) => a + n(r[k]), 0);
  const rev = tot(daily.rows, "revenue_sum"), views = tot(daily.rows, "view_count"), starts = tot(daily.rows, "start_count");
  const reqs = tot(daily.rows, "adrequest_count"), avail = tot(daily.rows, "available_sum");
  const money = dollars;
  const dayKey = (r) => String(r.timestamp || r.date || r.time || Object.values(r)[0] || "").slice(0, 10);
  const revToday = daily.rows.filter((r) => dayKey(r) === todayKey).reduce((a, r) => a + n(r.revenue_sum), 0);
  const series = daily.rows.map((r) => ({ d: dayKey(r), v: n(r.revenue_sum) })).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.d)).sort((a, b) => (a.d < b.d ? -1 : 1));
  const tiles = tilesHtml([
    [`${range} günde gelir (bugün dahil)`, money(rev)],
    ["Bugün (devam ediyor)", money(revToday)],
    ["Gösterim (izlenen)", Math.round(views)],
    ["eCPM", views ? money((rev / views) * 1000) : '<span class="dim" style="font-size:16px">veri yok</span>'],
    ["Doluluk (fill rate)", reqs ? `%${Math.round((avail / reqs) * 100)}` : '<span class="dim" style="font-size:16px">veri yok</span>'],
    ["Başlayan reklam", Math.round(starts)],
    // Rewarded video pays per completed view, not per click: views for $100 at this period's eCPM, and days at this pace.
    ["100 dolar için gereken gösterim", views && rev ? Math.round(100 / (rev / views)) : '<span class="dim" style="font-size:16px">veri yok</span>'],
    ["Bu hızla 100 dolar", paceTile(daysTo100(series, todayKey))],
  ]);
  const chart = series.length ? `<h2 style="font-size:20px;margin:28px 0 10px">Günlük gelir ($)</h2>${dayChart(series.map((x) => ({ d: x.d, dim: x.d === todayKey, parts: [{ v: x.v, c: BRAND_A }] })), { fmt: (v) => (v >= 10 ? Math.round(v).toLocaleString("tr-TR") : amount(v)), aria: "Günlük Unity Ads geliri" })}` : "";
  // The Unity organization holds Hauling Empire only (founder 2026-10-17): one game id per platform.
  const PLAT = { ios: "iOS", android: "Android" };
  const split = (r, key, label) => {
    if (!r.ok || !r.rows.length) return "";
    const rows = r.rows.map((x) => ({ k: key === "game" ? `Hauling Empire ${PLAT[String(x.platform).toLowerCase()] || x.platform || ""} (oyun no ${x.game || "?"})` : x[key] || "?", rev: n(x.revenue_sum), views: n(x.view_count) })).sort((a, b) => b.rev - a.rev);
    return `<h2 style="font-size:20px;margin:28px 0 10px">${label}</h2><div class="tablewrap"><table data-sortable data-collapse="10"><thead><tr><th>${label}</th><th>Gelir</th><th>Gösterim</th><th>eCPM</th></tr></thead><tbody>${rows.map((x) => `<tr><td>${esc(x.k)}</td><td data-v="${x.rev}">${money(x.rev)}</td><td data-v="${x.views}">${Math.round(x.views)}</td><td data-v="${x.views ? (x.rev / x.views) * 1000 : 0}">${x.views ? money((x.rev / x.views) * 1000) : "-"}</td></tr>`).join("")}</tbody></table></div>`;
  };
  return head + `<p class="countries">Hauling Empire reklam geliri (Unity Ads, iOS ve Android). Günler UTC, bugün de dahil (soluk çubuk, gün devam ediyor). Veriler 1 saatte bir yenilenir; Unity rakamları birkaç saat geriden gelebilir. LevelPlay paneli diğer reklam ağlarını da sayıyorsa toplam biraz farklı olur.</p>${tiles}${chart}${split(byGame, "game", "Uygulama")}${split(byPlatform, "platform", "Platform")}${split(byCountry, "country", "Ülke")}`;
}
// Sales paid in another currency (founder 2026-10-17: a £ purchase showed only as $6.63). The game feed may send
// local: [{currency: "GBP", amount: 4.99}] per product; dollars stay the converted total.
const CUR = { USD: "$", GBP: "£", EUR: "€", TRY: "₺", JPY: "¥", CAD: "CA$", AUD: "A$" };
const localPaid = (list) => (Array.isArray(list) && list.length
  ? list.map((x) => `${esc(CUR[String(x.currency).toUpperCase()] || String(x.currency || "").toUpperCase() + " ")}${fnum(x.amount) === null ? "?" : amount(fnum(x.amount))}`).join(", ")
  : '<span class="dim">gelmiyor</span>');
const heOps = (env, days) => productFeed(env, "haulingempire", `feed=ops&days=${days}`, 300);

const fnum = (v) => (typeof v === "number" && isFinite(v) ? v : null);
const usd = (v) => (fnum(v) === null ? null : dollars(fnum(v)));
// level: "g" green, "y" yellow, "r" red, "" neutral
const ctile = (label, value, level = "", note = "") => `<div class="tile${level ? " lv-" + level : ""}"><b>${value === null || value === undefined ? '<span class="dim" style="font-size:16px">Veri yok</span>' : value}</b><span>${esc(label)}</span>${note ? `<small class="dim" style="display:block;margin-top:4px">${note}</small>` : ""}</div>`;
const ctiles = (items) => `<div class="tiles">${items.join("")}</div>`;
const lvl3 = (v, yAt, rAt) => (fnum(v) === null ? "" : v >= rAt ? "r" : v >= yAt ? "y" : "g");

// Sum of local amounts over days (apple_local / google_local: [{currency, amount}]), shown as "£4.99, $9.98".
const sumLocal = (days, key) => {
  const acc = {};
  for (const r of days) for (const x of Array.isArray(r[key]) ? r[key] : []) { const c = String(x.currency || "").toUpperCase(); if (c && fnum(x.amount) !== null) acc[c] = (acc[c] || 0) + fnum(x.amount); }
  const list = Object.entries(acc).sort((a, b) => b[1] - a[1]).map(([currency, amount]) => ({ currency, amount }));
  return list.length ? localPaid(list) : "";
};
// Real dollars (founder request 2026-10-18): the feeds' usd is the fixed US list price (a £4.99 sale shows $4.99, a
// ₺149.99 sale shows the $9.99 tier). We convert what the buyer actually paid (local amounts) with the day's exchange
// rate from open.er-api.com (free, no key, USD base, cached 12 h with a 7 day backup). Buyer price, VAT included,
// before the store's cut. Sales with no local price fall back to the list price and are marked with ≈.
async function fxRates() {
  const cache = caches.default;
  const key = new Request("https://promovote.com/__cache/fx-usd-v1"), backup = new Request("https://promovote.com/__cache/fx-usd-backup-v1");
  const hit = await cache.match(key);
  if (hit) return hit.json();
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", { signal: AbortSignal.timeout(5000) });
    const d = res.ok ? await res.json() : null;
    if (d?.result === "success" && d.rates) {
      const fx = { rates: d.rates, at: d.time_last_update_utc || "" };
      await Promise.all([
        cache.put(key, new Response(JSON.stringify(fx), { headers: { "Content-Type": "application/json", "Cache-Control": "max-age=43200" } })),
        cache.put(backup, new Response(JSON.stringify(fx), { headers: { "Content-Type": "application/json", "Cache-Control": "max-age=604800" } })),
      ]);
      return fx;
    }
  } catch (err) { console.error("fx_error", err?.message); }
  const old = await cache.match(backup);
  return old ? old.json() : null;
}
// Local list [{currency, amount}] to dollars; null when a currency has no rate.
const localUsd = (list, fx) => {
  if (!fx || !Array.isArray(list) || !list.length) return null;
  let t = 0;
  for (const x of list) { const c = String(x.currency || "").toUpperCase(), r = c === "USD" ? 1 : fx.rates[c]; if (!r || fnum(x.amount) === null) return null; t += fnum(x.amount) / r; }
  return t;
};
// One store's dollars for one day: converted local amounts, else the list price (approx).
const dayUsd = (r, store, fx) => {
  const real = localUsd(r[`${store}_local`], fx);
  return real !== null ? { v: real, approx: false } : { v: fnum(r[`${store}_usd`]) || 0, approx: (fnum(r[`${store}_count`]) || 0) > 0 || (fnum(r[`${store}_usd`]) || 0) > 0 };
};
const sumUsd = (days, store, fx) => days.reduce((a, r) => { const d = dayUsd(r, store, fx); return { v: a.v + d.v, approx: a.approx || d.approx }; }, { v: 0, approx: false });
const usdA = (x) => (x.approx ? "≈ " : "") + usd(x.v);
const fxNote = (fx) => (fx ? `Dolar tutarları alıcının kendi parasıyla ödediği fiyattan (KDV dahil, mağaza payı düşülmeden) günün kuruyla çevrildi${fx.at ? ` (kur: ${esc(String(fx.at).slice(5, 16))})` : ""}. ≈ olanlarda yerel fiyat gelmedi, ABD liste fiyatı kullanıldı.` : "Kur bilgisi alınamadı, dolar tutarları ABD liste fiyatı.");

function heSalesCard(ops) {
  const d = ops && ops.sales;
  if (!d) return '<h2 style="font-size:20px;margin:28px 0 10px">Satışlar (30 gün)</h2><p class="empty">Veri yok</p>';
  const days = Array.isArray(d.days) ? d.days : [];
  const sum = (k) => days.reduce((a, r) => a + (fnum(r[k]) || 0), 0);
  const fx = ops._fx;
  const ap = sumUsd(days, "apple", fx), go = sumUsd(days, "google", fx);
  const total = sum("apple_usd") + sum("google_usd");
  const ref = sum("refunds_usd");
  const refPct = total > 0 ? ref / total : 0;
  return `<h2 style="font-size:20px;margin:28px 0 10px">Satışlar (son 30 gün)</h2>${ctiles([
    ctile("Apple (USD)", usdA(ap), "", sumLocal(days, "apple_local") ? `Ödenen: ${sumLocal(days, "apple_local")}` : ""),
    ctile("Google (USD)", usdA(go), "", sumLocal(days, "google_local") ? `Ödenen: ${sumLocal(days, "google_local")}` : ""),
    ctile("İade (USD)", usd(ref), ref > 0 ? (refPct >= 0.1 ? "r" : refPct >= 0.05 ? "y" : "g") : "g"),
    ctile("Şimdi etkin abonelik", fnum(d.subscriptions_30d?.active_now)),
  ])}<p class="countries">${fxNote(fx)} İade ABD liste fiyatıyla.</p>`;
}

const ago = (iso) => {
  const t = Date.parse(iso || "");
  if (!t) return "-";
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 1) return "az önce";
  if (m < 60) return `${m} dk önce`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} sa önce`;
  return `${Math.round(h / 24)} gün önce`;
};
const dash = (v) => (v === null || v === undefined || v === "" ? "-" : esc(v));
const PLAT = { ios: "iOS", android: "Android", web: "Web" };

// Player list (Hauling Empire ops feed). Names only, no email, ids or IPs (owner decision 2026-10-12).
// Game regions (founder 2026-10-21: Hauling Empire has 4, TR, EU, SAM and USA). Codes from the feed are mapped to
// these four so "us", "usa" and "na" land in one row; anything else keeps its own code.
const REGION_ORDER = ["tr", "eu", "sam", "usa"];
const REGION_NAME = { tr: "Türkiye", eu: "Avrupa", sam: "Güney Amerika", usa: "ABD" };
const regionKey = (r) => {
  const x = r ? String(r).toLowerCase().trim() : "";
  if (!x) return "?";
  if (["us", "usa", "na", "north_america", "america"].includes(x)) return "usa";
  if (["sa", "sam", "south_america", "latam"].includes(x)) return "sam";
  if (["eu", "europe"].includes(x)) return "eu";
  if (["tr", "turkey", "turkiye"].includes(x)) return "tr";
  return x;
};
const regionLabel = (k) => (k === "?" ? "Bilinmiyor" : k.toUpperCase());

// Players seen in 7 days: the feed's count field when it sends one; the list itself stops at 200.
const players7 = (pl) => fnum(pl?.recent_7d_total ?? pl?.total_7d ?? pl?.recent_7d_count) ?? (Array.isArray(pl?.recent_7d) && pl.recent_7d.length >= 200 ? "200+" : (pl?.recent_7d || []).length);

function playersSection(players) {
  const sec = (t) => `<h2 style="font-size:22px;margin:34px 0 12px">${esc(t)}</h2>`;
  if (players === undefined) return "";
  if (!players) return sec("Şu an oyunda") + '<p class="empty">Veri yok</p>';
  const on = Array.isArray(players.online_now) ? players.online_now : [];
  const rec = Array.isArray(players.recent_7d) ? players.recent_7d.slice(0, 200) : [];
  const reg = (r) => dash(r ? String(r).toUpperCase() : null);
  const onRows = on.length
    ? on.map((p) => `<tr><td>${dash(p.company)}</td><td>${dash(p.username)}</td><td>${dash(PLAT[p.platform] || p.platform)}</td><td>${reg(p.region)}</td><td>${p.mode === "online" ? '<span class="badge-on">online</span>' : p.mode ? '<span class="badge-solo">solo</span>' : "-"}</td><td data-v="${Date.parse(p.last_seen || "") || 0}">${esc(ago(p.last_seen))}</td></tr>`).join("")
    : '<tr data-empty="1"><td colspan="6" class="dim center">Şu an kimse oyunda değil.</td></tr>';
  const day = (iso) => (iso ? esc(String(iso).slice(0, 16).replace("T", " ")) : "-");
  const hasPlay = rec.some((p) => fnum(p.playtime_min) !== null); // total minutes played in the 7 days (founder request 2026-10-18)
  // Active days, sessions and playtime in this list count only the last 7 days (a 7 x 24 h window touches at most
  // 8 dates, so the column never goes above 8). All time totals show when the feed sends them (founder 2026-11-11).
  const hasTot = rec.some((p) => fnum(p.days_active_total) !== null || fnum(p.sessions_total) !== null || fnum(p.playtime_min_total) !== null);
  const mins = (v) => (fnum(v) === null ? "-" : fnum(v) >= 60 ? `${Math.floor(fnum(v) / 60)} sa ${Math.round(fnum(v) % 60)} dk` : `${Math.round(fnum(v))} dk`);
  const recRows = rec.length
    ? rec.map((p) => `<tr data-search="${esc(`${p.company || ""} ${p.username || ""}`.toLowerCase())}"><td>${dash(p.company)}</td><td>${dash(p.username)}</td><td>${dash(PLAT[p.platform] || p.platform)}</td><td>${reg(p.region)}</td><td data-v="${Date.parse(p.first_seen || "") || 0}">${day(p.first_seen)}</td><td data-v="${Date.parse(p.last_seen || "") || 0}">${day(p.last_seen)} <span class="dim">(${esc(ago(p.last_seen))})</span></td>${hasTot ? `<td>${fnum(p.days_active_total) ?? "-"}</td><td>${fnum(p.sessions_total) ?? "-"}</td><td data-v="${fnum(p.playtime_min_total) ?? 0}">${mins(p.playtime_min_total)}</td>` : ""}<td>${fnum(p.days_active) ?? "-"}</td><td>${fnum(p.sessions) ?? "-"}</td>${hasPlay ? `<td data-v="${fnum(p.playtime_min) ?? 0}">${mins(p.playtime_min)}</td>` : ""}</tr>`).join("")
    : `<tr data-empty="1"><td colspan="${(hasPlay ? 9 : 8) + (hasTot ? 3 : 0)}" class="dim center">Son 7 günde oyuncu yok.</td></tr>`;
  // Active players per region (founder request 2026-10-21: the game has 4 regions). From the same player lists:
  // online now, last seen in 24 h, and the whole 7 day list (not cut to 200 like the table below).
  const all7 = Array.isArray(players.recent_7d) ? players.recent_7d : [];
  // The feed caps the list at 200 players; a count field, when the feed sends one, is the real total.
  const total7 = fnum(players.recent_7d_total ?? players.total_7d ?? players.recent_7d_count);
  const RN = REGION_NAME, rk = regionKey;
  const day1 = Date.now() - 864e5;
  const regs = Object.fromEntries(REGION_ORDER.map((k) => [k, { now: 0, d1: 0, d7: 0 }]));
  const bump = (r, k) => { const x = (regs[rk(r)] ||= { now: 0, d1: 0, d7: 0 }); x[k]++; };
  on.forEach((p) => bump(p.region, "now"));
  all7.forEach((p) => { bump(p.region, "d7"); if (Date.parse(p.last_seen || "") >= day1) bump(p.region, "d1"); });
  const regRows = Object.entries(regs).sort((a, b) => b[1].now - a[1].now || b[1].d7 - a[1].d7);
  const regHtml = regRows.length
    ? `${sec("Bölgelere göre aktif oyuncu")}<div class="tablewrap"><table data-sortable><thead><tr><th>Bölge</th><th>Şu an oyunda</th><th>Son 24 saat</th><th>Son 7 gün${total7 == null && all7.length >= 200 ? " (ilk 200 oyuncudan)" : ""}</th></tr></thead><tbody>${regRows.map(([r, x]) => `<tr><td>${r === "?" ? '<span class="dim">bilinmiyor</span>' : `${esc(r.toUpperCase())}${RN[r] ? ` <span class="dim">${RN[r]}</span>` : ""}`}</td><td data-v="${x.now}">${x.now ? `<b>${x.now}</b>` : "0"}</td><td data-v="${x.d1}">${x.d1}</td><td data-v="${x.d7}">${x.d7}</td></tr>`).join("")}</tbody><tfoot><tr><td><b>Toplam</b></td><td><b>${on.length}</b></td><td><b>${regRows.reduce((a, [, x]) => a + x.d1, 0)}</b></td><td><b>${players7(players)}</b></td></tr></tfoot></table></div>`
    : "";
  return `${regHtml}${sec("Şu an oyunda")}<div class="tablewrap"><table id="tbl-online" data-sortable data-collapse="10"><thead><tr><th>Şirket</th><th>Kullanıcı</th><th>Platform</th><th>Bölge</th><th>Mod</th><th>Son görülme</th></tr></thead><tbody>${onRows}</tbody></table></div>
${sec(`Son 7 gün oyuncular (${total7 ?? (all7.length >= 200 ? "200+" : all7.length)})`)}${total7 == null && all7.length >= 200 ? '<p class="countries">Oyun en fazla 200 oyuncuyu listeliyor; gerçek sayı daha fazla. Tablo ilk 200 oyuncuyu gösteriyor.</p>' : ""}<input class="tsearch" type="search" placeholder="Şirket veya kullanıcı adı ara" aria-label="Şirket veya kullanıcı adı ara" data-filter="tbl-recent">
<div class="tablewrap"><table id="tbl-recent" data-sortable data-collapse="10"><thead><tr><th>Şirket</th><th>Kullanıcı</th><th>Platform</th><th>Bölge</th><th>İlk görülme</th><th>Son görülme</th>${hasTot ? "<th>Toplam aktif gün</th><th>Toplam oturum</th><th>Toplam oyun süresi</th>" : ""}<th>Aktif gün (7 günde)</th><th>Oturum (7 günde)</th>${hasPlay ? "<th>Oyun süresi (7 günde)</th>" : ""}</tr></thead><tbody>${recRows}</tbody></table></div>`;
}

// Download sources (store feed) and top search terms, for the Hauling Empire store pages.
// Daily bar chart for every admin page (founder request 2026-10-17): day name and date written vertically under
// each bar, the day's total on top (hidden when there are too many days), stacked or side by side parts.
const TR_DAYS = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
const BRAND_A = "#ffd60a", BRAND_B = "#f5f5f7";
function dayChart(days, { mode = "stack", fmt = (v) => String(Math.round(v)), aria = "Günlük grafik", legend = null, title = "" } = {}) {
  days = days.filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(String(x.d)));
  if (!days.length) return "";
  const many = days.length > 31;
  const total = (x) => x.parts.reduce((a, p) => a + (p.v || 0), 0);
  const maxV = Math.max(1e-9, ...days.map((x) => (mode === "group" ? Math.max(...x.parts.map((p) => p.v || 0)) : total(x))));
  const slot = many ? 16 : 30, top = 22, h = 130, lab = 64;
  const bars = days.map((x, i) => {
    const d = new Date(x.d + "T00:00:00Z"), label = `${TR_DAYS[d.getUTCDay()]} ${x.d.slice(8, 10)}.${x.d.slice(5, 7)}`;
    const x0 = i * slot + 3, inner = slot - 6, cx = i * slot + slot / 2;
    let rects = "", topY = h;
    if (mode === "group") {
      const w = inner / x.parts.length;
      x.parts.forEach((p, j) => { const bh = Math.max(p.v > 0 ? 2 : 0, Math.round(((p.v || 0) / maxV) * (h - top))); topY = Math.min(topY, h - bh); rects += `<rect x="${x0 + j * w}" y="${h - bh}" width="${Math.max(1, w - 1)}" height="${bh}" rx="2" fill="${p.c}"><title>${esc(label)} ${esc(p.n || "")}: ${esc(fmt(p.v || 0))}</title></rect>`; });
    } else {
      let y = h;
      x.parts.forEach((p) => { const bh = Math.round(((p.v || 0) / maxV) * (h - top)); if (!bh) return; y -= bh; rects += `<rect x="${x0}" y="${y}" width="${inner}" height="${bh}" fill="${p.c}"><title>${esc(label)} ${esc(p.n || "")}: ${esc(fmt(p.v || 0))}</title></rect>`; });
      topY = y;
    }
    const t = total(x);
    const amount = many || !t ? "" : `<text x="${cx}" y="${topY - 5}" text-anchor="middle" font-size="9" fill="#a1a1a6">${esc(fmt(t))}</text>`;
    return `<g${x.dim ? ' opacity="0.45"' : ""}>${rects}${amount}<text transform="translate(${cx + 3} ${h + 6}) rotate(90)" font-size="10" fill="#a1a1a6">${esc(label)}</text></g>`;
  }).join("");
  const w = days.length * slot;
  const leg = legend ? `<p class="countries" style="margin:0 0 8px">${title ? esc(title) + ": " : ""}${legend.map(([n, c]) => `<span style="color:${c}">■</span> ${esc(n)}`).join(" ")}</p>` : title ? `<p class="countries" style="margin:0 0 8px">${esc(title)}</p>` : "";
  return `<div class="tablewrap" style="padding:16px;overflow-x:auto">${leg}<svg viewBox="0 0 ${w} ${h + lab}" width="${w}" height="${h + lab}" role="img" aria-label="${esc(aria)}">${bars}</svg></div>`;
}

const SRC_KEYS = [["downloads_search", "Arama", "#ffd60a"], ["downloads_browse", "Gözatma", "#f5f5f7"], ["downloads_referral_app", "Başka uygulama", "#a1a1a6"], ["downloads_referral_web", "Web", "#ff9f0a"], ["downloads_other", "Diğer", "#5a5a5e"]];
function sourcesSection(rows, range, terms, apple) {
  const sec = (t) => `<h2 style="font-size:20px;margin:28px 0 10px">${esc(t)}</h2>`;
  const series = rows.slice(0, range).reverse();
  const known = series.filter((r) => SRC_KEYS.some(([k]) => fnum(r[k]) !== null));
  let out = sec("Nereden geldiler");
  if (!known.length) out += '<p class="empty">Henüz veri yok. Kaynaklar, günde 5 ve üstü indirme olunca ve mağaza anahtarları girilince görünür.</p>';
  else {
    out += dayChart(series.map((r) => ({ d: r.date, parts: SRC_KEYS.map(([k, l, c]) => ({ v: fnum(r[k]) || 0, c, n: l })) })), { aria: "İndirme kaynakları", legend: SRC_KEYS.map(([, l, c]) => [l, c]) });
  }
  const last7 = rows.slice(0, 7);
  const sums = SRC_KEYS.map(([k, l]) => [l, last7.reduce((a, r) => a + (fnum(r[k]) || 0), 0), last7.some((r) => fnum(r[k]) !== null)]);
  const all = sums.reduce((a, x) => a + x[1], 0);
  out += sec("Son 7 gün kaynaklar") + (sums.some((x) => x[2]) ? ctiles(sums.map(([l, v]) => ctile(l, v, "", all ? `%${Math.round((v / all) * 100)}` : ""))) : '<p class="empty">Henüz veri yok.</p>');
  const plat = apple ? "ios" : "android";
  const t = Array.isArray(terms) ? terms.filter((x) => x && x.platform === plat) : [];
  out += sec("En çok aranan kelimeler (7 gün)") + (t.length
    ? `<div class="tablewrap"><table data-sortable><thead><tr><th>Kelime</th><th>Platform</th><th>Kurulum</th></tr></thead><tbody>${t.map((x) => `<tr><td>${esc(x.term ?? "")}</td><td>${esc(PLAT[x.platform] || x.platform || "")}</td><td>${fnum(x.installs) ?? "-"}</td></tr>`).join("")}</tbody></table></div>`
    : '<p class="empty">Henüz veri yok (yalnız Google Play).</p>');
  return out;
}

// Which sections a product ops feed actually sent, so a missing one is visible instead of silently blank.
const OPS_SECTIONS = [["now", "Şu an"], ["players", "Oyuncular"], ["days", "Günler"], ["sales", "Satışlar"], ["sales.by_product_30d", "Ürüne göre"], ["sales.test_purchases_30d", "Test alımları"], ["online", "Online"], ["funnel", "Huni"], ["health", "Sağlık"]];
function opsMissing(ops, skip = []) {
  const has = (k) => k.split(".").reduce((o, x) => (o && typeof o === "object" && x in o ? o[x] : undefined), ops) !== undefined;
  return OPS_SECTIONS.filter(([k]) => !skip.includes(k) && !has(k)).map(([, l]) => l);
}

// All time store downloads per product for the game / app pages (Apple first downloads + Google Play installs).
async function storeTotals(env, prod) {
  if (!env.APPDB) return null;
  try {
    const { results } = await env.APPDB.prepare("SELECT source, SUM(value) AS n, MAX(date) AS last FROM metrics_daily WHERE product_id = ? AND ((source = 'app_store' AND metric = 'downloads') OR (source = 'google_play' AND metric = 'installs')) GROUP BY source").bind(prod).all();
    const a = results.find((r) => r.source === "app_store"), g = results.find((r) => r.source === "google_play");
    return { apple: a ? Math.round(a.n) : 0, play: g ? Math.round(g.n) : 0, appleTo: a?.last, playTo: g?.last };
  } catch { return null; }
}

function heOpsPage(path, ops, range, name = "Hauling Empire", kind = "oyun") {
  const st = ops.status || {};
  // "stale" (HE 2026-10-18): the feed is prebuilt every 5 min; when a build is late it sends the last one and says so.
  const stale = Array.isArray(st.failed) && st.failed.includes("stale");
  const failList = Array.isArray(st.failed) ? st.failed.filter((f) => f !== "stale") : [];
  const failed = (stale ? `<p class="countries">${esc(name)} tarafında veri hazırlama bu tur gecikti, son hazır veri gösteriliyor.</p>` : "") + (failList.length ? `<p class="countries">Alınamayan bölümler: ${failList.map((f) => esc(typeof f === "string" ? f : JSON.stringify(f))).join(", ")}</p>` : "");
  const banner = st.ok === false && failList.length ? '<div class="warnbar">Bazı veriler eksik ya da gecikmeli. Aşağıda "Veri yok" yazan bölümler güncel değil.</div>' : "";
  const sec = (t) => `<h2 style="font-size:22px;margin:34px 0 12px">${esc(t)}</h2>`;
  const none = '<p class="empty">Veri yok</p>';
  const missing = opsMissing(ops, kind === "oyun" ? [] : ["players"]);
  const feedLine = `<p class="countries" style="margin-top:-14px">Beslemede ${missing.length ? `olmayan bölümler: <b>${missing.map(esc).join(", ")}</b> (oyun tarafı henüz göndermiyor)` : "bütün bölümler var"}.</p>`;
  const out = [banner, `<div class="top"><h1>${esc(name)}: ${esc(kind)}</h1></div>`, `<p class="countries">Son güncelleme: ${esc(nyTime(ops.generated_at))}. Veriler 5 dakika önbellekte tutulur.</p>`, feedLine, failed, rangePills(path, range)];

  const headLen = out.length;

  // 1. Now
  out.push(sec("Şu an"));
  out.push(ops.now ? ctiles([ctile("Son 5 dakikada aktif", fnum(ops.now.players_online_5min ?? ops.now.users_online_5min)), ...("online_mode_live" in ops.now ? [ctile("Online modda", fnum(ops.now.online_mode_live))] : [])]) : none);
  // All time downloads from the store reports (metrics_daily): Apple first downloads + Google Play installs.
  const T = ops._totals;
  if (T && (T.apple || T.play)) {
    const trd = (d) => (d ? new Date(d + "T00:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" }) : "");
    out.push(ctiles([
      ctile("Toplam indirme (tüm zamanlar)", (T.apple || 0) + (T.play || 0), "", "Mağaza raporlarından, yeniden indirmeler hariç"),
      ctile("App Store", T.apple || 0, "", T.appleTo ? `${trd(T.appleTo)} tarihine kadar` : ""),
      ctile("Google Play", T.play || 0, "", T.playTo ? `${trd(T.playTo)} tarihine kadar (Google raporu birkaç gün geriden gelir)` : ""),
    ]));
  }
  // Online now per region (founder request 2026-10-21), from the online player list.
  if (kind === "oyun" && ops.players && Array.isArray(ops.players.online_now)) {
    const cnt = Object.fromEntries(REGION_ORDER.map((k) => [k, 0]));
    for (const p of ops.players.online_now) { const k = regionKey(p.region); cnt[k] = (cnt[k] || 0) + 1; }
    out.push(`<h3 style="margin:18px 0 8px;font-size:16px">Şu an bölgelere göre</h3>` + ctiles(Object.entries(cnt).map(([k, v]) => ctile(`${regionLabel(k)}${REGION_NAME[k] ? ` (${REGION_NAME[k]})` : ""}`, String(v), v ? "g" : ""))));
  }

  out.push(playersSection(ops.players));

  // 2. Days
  out.push(sec("Günler"));
  const days = Array.isArray(ops.days) ? ops.days.slice().sort((a, b) => (a.date < b.date ? -1 : 1)) : [];
  if (!days.length) out.push(none);
  else {
    out.push(dayChart(days.map((r) => ({ d: r.date, dim: !!r.partial, parts: [{ v: fnum(r.dau_ios) || 0, c: BRAND_B, n: "iOS" }, { v: fnum(r.dau_android) || 0, c: BRAND_A, n: "Android" }] })), { aria: "Günlük aktif oyuncu", title: "Günlük aktif oyuncu", legend: [["iOS", BRAND_B], ["Android", BRAND_A]] }));
    const v = (x) => (fnum(x) === null ? '<span class="dim">veri yok</span>' : x);
    const has = (k) => days.some((r) => fnum(r[k]) !== null);
    const FREE_KEYS = ["ad_free_rewards", "adfree_rewards", "ad_rewards_free", "ad_rewards_no_video", "rewards_no_video", "no_video_rewards", "ad_rewards_noads", "free_rewards", "pro_rewards"];
    const C = [
      ["Aktif iOS", (r) => v(r.dau_ios), true], ["Aktif Android", (r) => v(r.dau_android), true],
      ["Oturum", (r) => v(r.sessions), has("sessions")], ["Yeni hesap", (r) => v(r.new_accounts), true],
      ["Ort. oturum", (r) => (fnum(r.avg_session_min) === null ? '<span class="dim">veri yok</span>' : fnum(r.avg_session_min).toFixed(1) + " dk"), has("avg_session_min")],
      ["Reklam ödülü / dokunma", (r) => `${v(r.ad_rewards)} / ${v(r.ad_taps)}`, has("ad_rewards") || has("ad_taps")],
      // Rewards given without a video to ad-free and Pro buyers (HE fix 2026-10-31); ad_rewards now counts videos only.
      ["Reklamsız ödül", (r) => v(r[FREE_KEYS.find((k) => fnum(r[k]) !== null)]), FREE_KEYS.some(has)],
    ].filter((c) => c[2]);
    const rows = days.slice().reverse().map((r) => `<tr${r.partial ? ' class="dim"' : ""}><td>${esc(r.date)}${r.partial ? " (bugün, devam ediyor)" : ""}</td>${C.map((c) => `<td>${c[1](r)}</td>`).join("")}</tr>`).join("");
    out.push(`<div class="tablewrap" style="margin-top:12px"><table><thead><tr><th>Gün</th>${C.map((c) => `<th>${c[0]}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`);
    const STD = new Set(["date", "dau_ios", "dau_android", "sessions", "new_accounts", "avg_session_min", "ad_rewards", "ad_taps", "partial", ...FREE_KEYS]);
    const LABEL = { installs: "Yükleme", onboarding_done: "Tanıtımı bitiren", rituals_started: "Ritüel başlatan", rituals_completed: "Ritüel bitiren", paywall_views: "Ödeme ekranı gören", trial_starts: "Deneme başlatan", purchase_events: "Satın alan", notif_permission_granted: "Bildirim izni veren", share_exports: "Paylaşan" };
    const extraKeys = [...new Set(days.flatMap((r) => Object.keys(r).filter((k) => !STD.has(k) && (typeof r[k] === "number" || r[k] === null))))];
    if (extraKeys.length) {
      const rowsX = days.slice().reverse().map((r) => `<tr${r.partial ? ' class="dim"' : ""}><td>${esc(r.date)}</td>${extraKeys.map((k) => `<td>${fnum(r[k]) ?? '<span class="dim">veri yok</span>'}</td>`).join("")}</tr>`).join("");
      out.push(`<h3 style="margin:22px 0 8px;font-size:16px">Uygulamaya özel (o gün olayı yaşayan cihaz sayısı)</h3><div class="tablewrap"><table><thead><tr><th>Gün</th>${extraKeys.map((k) => `<th>${esc(LABEL[k] || k)}</th>`).join("")}</tr></thead><tbody>${rowsX}</tbody></table></div>`);
    }
  }

  // Time in game (founder request 2026-10-18): session length, minutes per player per day, sessions per player,
  // a daily chart and the session length spread. Full days only (today is still running).
  {
    const full = days.filter((r) => !r.partial);
    const sumK = (k) => full.reduce((a, r) => a + (fnum(r[k]) || 0), 0);
    const dau = full.reduce((a, r) => a + (fnum(r.dau_ios) || 0) + (fnum(r.dau_android) || 0), 0);
    const withAvg = full.filter((r) => fnum(r.avg_session_min) !== null);
    // Measured sessions per day = playtime / average (days[].sessions also counts the under 5 s opens, HE 2026-10-18),
    // so the range average is total playtime / measured sessions. Falls back to weighting by sessions.
    const exact = withAvg.filter((r) => fnum(r.playtime_min) !== null && fnum(r.avg_session_min) > 0);
    const sessW = withAvg.reduce((a, r) => a + (fnum(r.sessions) || 0), 0);
    const avgSess = !withAvg.length ? null
      : exact.length === withAvg.length ? exact.reduce((a, r) => a + fnum(r.playtime_min), 0) / exact.reduce((a, r) => a + fnum(r.playtime_min) / fnum(r.avg_session_min), 0)
      : sessW > 0 ? withAvg.reduce((a, r) => a + fnum(r.avg_session_min) * (fnum(r.sessions) || 0), 0) / sessW : withAvg.reduce((a, r) => a + fnum(r.avg_session_min), 0) / withAvg.length;
    const withMed = full.filter((r) => fnum(r.median_session_min) !== null);
    const medSess = withMed.length ? withMed.reduce((a, r) => a + fnum(r.median_session_min), 0) / withMed.length : null;
    const playMin = full.some((r) => fnum(r.playtime_min) !== null) ? sumK("playtime_min") : avgSess !== null && sessW > 0 ? withAvg.reduce((a, r) => a + fnum(r.avg_session_min) * (fnum(r.sessions) || 0), 0) : null;
    const perPlayer = playMin !== null && dau > 0 ? playMin / dau : null;
    const sessPer = full.some((r) => fnum(r.sessions) !== null) && dau > 0 ? sumK("sessions") / dau : null;
    const mins = (m) => (m === null ? null : m >= 60 ? `${Math.floor(m / 60)} sa ${Math.round(m % 60)} dk` : `${m.toFixed(1)} dk`);
    const spread = ops.session_length && typeof ops.session_length === "object" ? ops.session_length : null;
    out.push(sec(kind === "oyun" ? "Oyunda kalma" : "Uygulamada kalma"));
    out.push(ctiles([
      ctile(`Ortalama oturum (${range} gün)`, mins(avgSess), avgSess === null ? "" : avgSess < 2 ? "r" : avgSess < 5 ? "y" : "g", "Bir açılışta kaç dakika kalıyor"),
      ctile("Ortanca oturum", mins(medSess), "", "Oyuncuların yarısı bundan kısa kalıyor"),
      ctile("Oyuncu başı günlük süre", mins(perPlayer), "", "Bir oyuncu bir günde toplam kaç dakika oynuyor"),
      ctile("Oyuncu başı günlük oturum", sessPer === null ? null : sessPer.toFixed(1), "", "Günde kaç kez açıyor"),
    ]));
    if (withAvg.length) out.push(dayChart(days.map((r) => ({ d: r.date, dim: !!r.partial, parts: [{ v: fnum(r.avg_session_min) || 0, c: BRAND_A, n: "Ortalama oturum" }] })), { fmt: (v) => (v >= 10 ? String(Math.round(v)) : v.toFixed(1)), aria: "Günlük ortalama oturum süresi", title: "Günlük ortalama oturum (dakika)" }));
    if (spread) {
      const B = [["lt1", "1 dk altı"], ["m1_5", "1 ile 5 dk"], ["m5_15", "5 ile 15 dk"], ["m15_30", "15 ile 30 dk"], ["m30_60", "30 ile 60 dk"], ["gt60", "60 dk üstü"]];
      const tot = B.reduce((a, [k]) => a + (fnum(spread[k]) || 0), 0);
      if (tot > 0) out.push(`<h3 style="margin:22px 0 8px;font-size:16px">Oturum süresi dağılımı (${esc(String(spread.days || 7))} gün, ${tot} oturum)</h3><div class="tablewrap"><table><thead><tr><th>Süre</th><th>Oturum</th><th>Pay</th></tr></thead><tbody>${B.map(([k, l]) => { const n = fnum(spread[k]) || 0, pc = Math.round((n / tot) * 100); return `<tr><td>${l}</td><td>${n}</td><td><span style="display:inline-block;height:8px;width:${pc}px;max-width:100%;background:${BRAND_A};border-radius:4px;vertical-align:middle"></span> %${pc}</td></tr>`; }).join("")}</tbody></table></div><p class="countries">1 dakikanın altındaki oturumlar çoksa oyuncu açılışta takılıyor ya da oyun erken kapanıyor olabilir.</p>`);
    }
    if (avgSess === null && perPlayer === null && !spread) out.push(`<p class="countries">${esc(name)} tarafı oturum süresini henüz göndermiyor (avg_session_min, median_session_min, playtime_min, session_length).</p>`);
  }

  // 3. Sales (founder 2026-10-16: money first, so this block is moved to the top below)
  const salesAt = out.length;
  out.push(sec("Satışlar"));
  const sales = ops.sales;
  if (!sales) out.push(none);
  else {
    const sd = Array.isArray(sales.days) ? sales.days.slice().sort((a, b) => (a.date < b.date ? -1 : 1)) : [];
    const sum = (k) => sd.reduce((a, r) => a + (fnum(r[k]) || 0), 0);
    const fx = ops._fx;
    const ap = sumUsd(sd, "apple", fx), go = sumUsd(sd, "google", fx);
    const total = sum("apple_usd") + sum("google_usd");
    const refPct = total > 0 ? sum("refunds_usd") / total : 0;
    const refLv = sum("refunds_usd") > 0 ? (refPct >= 0.1 ? "r" : refPct >= 0.05 ? "y" : "g") : "g";
    const noUsd = sd.length && sd.every((r) => fnum(r.apple_usd) === null && fnum(r.google_usd) === null);
    out.push(ctiles([
      noUsd ? ctile(`Apple satış adedi (${range} gün)`, sum("apple_count"), "", "Fiyat tutulmuyor") : ctile(`Apple (${range} gün)`, usdA(ap), "", `${sum("apple_count")} satış${sumLocal(sd, "apple_local") ? `, ödenen: ${sumLocal(sd, "apple_local")}` : ""}`),
      noUsd ? ctile(`Google satış adedi (${range} gün)`, sum("google_count"), "", "Fiyat tutulmuyor") : ctile(`Google (${range} gün)`, usdA(go), "", `${sum("google_count")} satış${sumLocal(sd, "google_local") ? `, ödenen: ${sumLocal(sd, "google_local")}` : ""}`),
      noUsd ? ctile("İade", sd.some((r) => fnum(r.refunds_count) !== null) ? sum("refunds_count") : null) : ctile("İade", usd(sum("refunds_usd")), refLv, `${sum("refunds_count")} adet, liste fiyatı`),
    ]));
    if (!noUsd) out.push(`<p class="countries">${fxNote(fx)}</p>`);
    if (sd.length && !noUsd) {
      out.push(dayChart(sd.map((r) => ({ d: r.date, parts: [{ v: dayUsd(r, "apple", fx).v, c: BRAND_B, n: "Apple" }, { v: dayUsd(r, "google", fx).v, c: BRAND_A, n: "Google" }] })), { mode: "group", fmt: (v) => "$" + (v >= 10 ? Math.round(v).toLocaleString("tr-TR") : amount(v)), aria: "Günlük satış", title: "Günlük satış (USD)", legend: [["Apple", BRAND_B], ["Google", BRAND_A]] }));
    }
    // 4. Products (most dollars first) and the small test purchases label
    out.push(sec("Ürüne göre (30 gün)"));
    const testN = fnum(sales.test_purchases_30d);
    if (testN !== null) out.push(`<p class="countries" style="margin:-4px 0 10px"><span class="badge-solo">Test alımları: ${testN}</span> <span class="dim">(toplamlara sayılmaz)</span></p>`);
    // Real dollars per product: converted local amounts plus the list price share of sales with no local price.
    const pUsd = (r) => {
      const real = localUsd(r.local, fx), n = fnum(r.count) || 0, unk = fnum(r.local_unknown_count) || 0, list = fnum(r.usd);
      if (real === null) return list === null ? null : { v: list, approx: true };
      return { v: real + (unk && n && list !== null ? (list * unk) / n : 0), approx: unk > 0 };
    };
    const prods = Array.isArray(sales.by_product_30d) ? sales.by_product_30d.map((r) => ({ ...r, _u: pUsd(r) })).sort((a, b) => (b._u?.v || 0) - (a._u?.v || 0) || (fnum(b.count) || 0) - (fnum(a.count) || 0)) : null;
    out.push(!prods || !prods.length ? '<p class="empty">Henüz satış yok</p>' : `<div class="tablewrap"><table data-sortable><thead><tr><th>Ürün</th><th>Mağaza</th><th>Adet</th><th>Ödenen (yerel)</th><th>Dolar</th></tr></thead><tbody>${prods.map((r) => `<tr><td>${esc(r.product_id ?? "")}</td><td>${esc({ apple: "Apple", google: "Google" }[r.store] ?? r.store ?? "")}</td><td>${fnum(r.count) ?? "-"}</td><td>${Array.isArray(r.local) && r.local.length ? localPaid(r.local) : ""}${fnum(r.local_unknown_count) ? `${Array.isArray(r.local) && r.local.length ? ", " : ""}<span class="dim">${fnum(r.local_unknown_count)} satış fiyatı bilinmiyor</span>` : ""}${!(Array.isArray(r.local) && r.local.length) && !fnum(r.local_unknown_count) ? localPaid(null) : ""}</td><td data-v="${r._u?.v ?? 0}">${r._u ? usdA(r._u) : "-"}${fnum(r.usd) !== null && r._u && !r._u.approx ? ` <span class="dim">(liste ${usd(r.usd)})</span>` : ""}</td></tr>`).join("")}</tbody></table></div>`);
    // 5. Subscriptions
    out.push(sec("Abonelikler (30 gün)"));
    const sub = sales.subscriptions_30d;
    out.push(!sub ? none : ctiles([ctile("Yeni", fnum(sub.new)), ctile("Yenilenen", fnum(sub.renewed)), ctile("İptal / süresi biten", fnum(sub.cancelled_or_expired)), ctile("Şimdi etkin", fnum(sub.active_now))]));
  }

  out.splice(headLen, 0, ...out.splice(salesAt));

  // 6. Online
  out.push(sec("Online"));
  const on = ops.online;
  out.push(!on ? none : ctiles([
    ctile("Dünya", fnum(on.worlds)), ctile("Şirket", fnum(on.companies)), ctile("Dernek", fnum(on.guilds)),
    ctile("Mesaj (7 gün)", fnum(on.messages_7d)), ctile("Dernek mesajı (7 gün)", fnum(on.guild_messages_7d)),
    ctile("Açık şikayet", fnum(on.reports_open), lvl3(on.reports_open, 1, 10)),
    ctile("Açık hile işareti", fnum(on.cheat_flags_open), lvl3(on.cheat_flags_open, 1, 10)),
  ]));

  // 7. Funnel
  out.push(sec("Huni"));
  const fun = Array.isArray(ops.funnel) ? ops.funnel : null;
  if (!fun || !fun.length) out.push(none);
  else {
    const top = Math.max(1, fnum(fun[0].players) || 0);
    out.push(`<div class="tablewrap" style="padding:16px 18px">${fun.map((f, i) => {
      const n = fnum(f.players) || 0, prev = i ? fnum(fun[i - 1].players) || 0 : null;
      const pct = prev ? Math.round((n / prev) * 100) : null;
      return `<div class="fun"><span class="fun-l">${esc(f.step)}</span><span class="fun-b"><i style="width:${Math.max(1, Math.round((n / top) * 100))}%"></i></span><span class="fun-n">${n}${pct === null ? "" : ` <span class="dim">(%${pct})</span>`}</span></div>`;
    }).join("")}</div>`);
  }

  // 8. Health
  out.push(sec("Sağlık"));
  const he = ops.health;
  if (!he) out.push(none);
  else {
    const cf = fnum(he.crash_free_sessions_7d);
    const cron = Array.isArray(he.cron_failures_24h) ? he.cron_failures_24h : null;
    out.push(ctiles([
      ctile("Çökmesiz oturum (7 gün)", cf === null ? null : `%${(cf * 100).toFixed(2)}`, cf === null ? "" : cf >= 0.99 ? "g" : cf >= 0.97 ? "y" : "r"),
      ctile("Açık olay", fnum(he.incidents_open), lvl3(he.incidents_open, 1, 3)),
      ctile("Gönderilmemiş uyarı", fnum(he.alerts_unsent), lvl3(he.alerts_unsent, 1, 5)),
      ctile("Hatalı zamanlanmış iş (24 saat)", cron === null ? null : cron.length, cron === null ? "" : cron.length ? "r" : "g"),
      ctile("Veritabanı (MB)", fnum(he.db_size_mb), lvl3(he.db_size_mb, 6000, 7500)),
    ]));
    if (cron && cron.length) out.push(`<p class="countries">Hatalı işler: ${cron.map((c) => esc(typeof c === "string" ? c : c.job ?? c.name ?? JSON.stringify(c))).join(", ")}</p>`);
    const errs = Array.isArray(he.top_errors_7d) ? he.top_errors_7d : [];
    out.push(`<h3 style="margin:18px 0 8px;font-size:16px">En sık hatalar (7 gün)</h3>${errs.length ? `<div class="tablewrap"><table><thead><tr><th>Hata</th><th>Sayı</th></tr></thead><tbody>${errs.map((e) => `<tr><td style="white-space:normal">${esc(e.group ?? "")}</td><td>${fnum(e.count) ?? ""}</td></tr>`).join("")}</tbody></table></div>` : '<p class="empty">Hata yok.</p>'}`);
    const tabs = Array.isArray(he.largest_tables) ? he.largest_tables : [];
    if (tabs.length) out.push(`<h3 style="margin:18px 0 8px;font-size:16px">En büyük tablolar</h3><div class="tablewrap"><table><thead><tr><th>Tablo</th><th>MB</th></tr></thead><tbody>${tabs.map((t) => `<tr><td>${esc(t.table ?? "")}</td><td>${fnum(t.mb) ?? ""}</td></tr>`).join("")}</tbody></table></div>`);
  }
  return out.join("\n");
}

// Store pages open with the real users card (src/real-users.js); the store report below it is labeled as installs.
const STORE_DETAIL_HEAD = `<h2 style="font-size:20px;margin:28px 0 6px">Mağaza raporu ayrıntısı</h2><p class="countries" style="margin-bottom:14px">Bu bölümdeki sayılar mağaza raporlarından gelir: kişi değil kurulumdur, test kurulumları da girebilir. Gerçek insan sayısı yukarıdaki "Gerçek kullanıcı" bölümündedir.</p>`;
const withRealUsers = (page, realTop) => (realTop ? page.replace(/(<div class="top"><h1>[^<]*<\/h1><\/div>)/, (m) => m + realTop + STORE_DETAIL_HEAD) : page);

// Store pages for products without their own feed (PromoVote, Poleris): rows written by the API Worker's daily
// collector into promovote-db metrics_daily (Apple sales reports, Google Play report files).
async function storeMetricsPage(env, path, prod, name, apple, range, feed = null) {
  const store = apple ? "App Store" : "Google Play";
  const source = apple ? "app_store" : "google_play";
  if (!env.APPDB) return `<div class="top"><h1>${store}: ${esc(name)}</h1></div><p class="empty">Veri yok</p>`;
  const since = new Date(Date.now() - range * 864e5).toISOString().slice(0, 10);
  const [{ results }, last] = await Promise.all([
    env.APPDB.prepare("SELECT date, metric, value FROM metrics_daily WHERE product_id = ? AND source = ? AND date >= ? ORDER BY date DESC").bind(prod, source, since).all(),
    env.APPDB.prepare("SELECT name, ran_at FROM job_runs WHERE name IN ('store_stats', 'store_stats_note')").all(),
  ]);
  const runs = Object.fromEntries((last.results || []).map((r) => [r.name, r.ran_at]));
  const byDate = {};
  for (const r of results) (byDate[r.date] ||= {})[r.metric] = r.value;
  const dates = Object.keys(byDate).sort().reverse();
  const sum = (m) => { const v = dates.map((d) => byDate[d][m]).filter((x) => typeof x === "number"); return v.length ? v.reduce((a, x) => a + x, 0) : null; };
  const latest = (m) => { for (const d of dates) if (typeof byDate[d][m] === "number") return byDate[d][m]; return null; };
  const main = apple ? "downloads" : "installs";
  const tiles = apple
    ? [ctile(`${range} günde mağaza indirmesi`, sum("downloads")), ctile("Yeniden indirme", sum("redownloads")), ctile("Güncelleme", sum("updates")), ctile("Uygulama içi satın alma (adet)", sum("iap_units"))]
    : [ctile(`${range} günde mağaza yüklemesi`, sum("installs")), ctile("Kaldırma", sum("uninstalls")), ctile("Aktif cihaz", latest("active_devices")), ctile("Puan", latest("rating_avg") === null ? null : latest("rating_avg").toFixed(1)), ctile("Çökme", sum("crashes")), ctile("ANR", sum("anrs"))];
  if (feed && feed.ok) {
    const plat = apple ? "ios" : "android";
    const fr = (Array.isArray(feed.data.rows) ? feed.data.rows : []).filter((r) => r && r.platform === plat).sort((x, y) => (x.date < y.date ? 1 : -1)).slice(0, range);
    const fs = (k) => { const vals = fr.map((r) => fnum(r[k])).filter((x) => x !== null); return vals.length ? vals.reduce((a, x) => a + x, 0) : null; };
    const fa = (k) => { const vals = fr.map((r) => fnum(r[k])).filter((x) => x !== null); return vals.length ? vals.reduce((a, x) => a + x, 0) / vals.length : null; };
    tiles.push(ctile(`${range} günde ilk açılış (uygulamadan)`, fs("new_players")), ctile("Ertesi gün geri gelen (ortalama)", fa("d1") === null ? null : `%${Math.round(fa("d1") * 100)}`));
  }
  const series = dates.slice().reverse();
  const mainChart = dayChart(series.map((d) => ({ d, parts: [{ v: byDate[d][main] || 0, c: BRAND_A }] })), { aria: `Günlük ${apple ? "indirme" : "yükleme"}` });
  const v = (x) => (typeof x === "number" ? Math.round(x * 100) / 100 : '<span class="dim">veri yok</span>');
  const cols = apple ? [["downloads", "İndirme"], ["redownloads", "Yeniden indirme"], ["updates", "Güncelleme"], ["iap_units", "Satın alma"]] : [["installs", "Yükleme"], ["uninstalls", "Kaldırma"], ["active_devices", "Aktif cihaz"], ["rating_avg", "Puan"], ["crashes", "Çökme"], ["anrs", "ANR"]];
  const table = dates.length
    ? dates.map((d) => `<tr><td>${esc(d)}</td>${cols.map(([k]) => `<td>${v(byDate[d][k])}</td>`).join("")}</tr>`).join("")
    : `<tr><td colspan="${cols.length + 1}" class="dim center">Henüz veri yok.</td></tr>`;
  const note = apple ? "Apple satış raporu her gün güncellenir, 1 gün gecikmeli gelir." : "Google rapor dosyaları 2 ile 4 gün gecikmeli gelir; yeni bağlanan hesapta ilk veri 24 saat sürebilir.";
  const sn = splitStoreNote(runs.store_stats_note);
  const status = (sn.warn ? ` Son toplama notu: ${esc(sn.warn)}.` : "") + (!apple && sn.quiet.includes(prod) ? ` ${esc(quietLine([prod]))}` : "");
  return `<div class="top"><h1>${store}: ${esc(name)}</h1></div>
<p class="countries">${note} Son toplama: ${esc(nyTime(runs.store_stats) || "henüz yok")}.${status}</p>
${rangePills(path, range, `&p=${prod}`)}
${ctiles(tiles)}
${series.length ? `<h2 style="font-size:20px;margin:28px 0 10px">Günlük ${apple ? "indirme" : "yükleme"} (son ${range} gün)</h2>${mainChart}` : ""}
<h2 style="font-size:20px;margin:28px 0 10px">Günlük tablo</h2>
<div class="tablewrap"><table><thead><tr><th>Gün</th>${cols.map(([, l]) => `<th>${l}</th>`).join("")}</tr></thead><tbody>${table}</tbody></table></div>`;
}

// Status page (/admin): one card per product with plain green / yellow / red signals, so the founder sees at a glance
// what works and what is missing. Every source is read in parallel and a failing source only marks its own card.
// Store reviews (founder request 2026-11-09). Rows come from promovote-db table store_reviews, filled by the API
// Worker (services/api/src/reviews.js) about every 6 hours per app. Review text is user input: always escaped.
const REVIEW_PRODUCTS = pairs();
async function reviewsPage(env, url, prod) {
  const name = REVIEW_PRODUCTS.find(([k]) => k === prod)[1];
  const head = `<div class="top"><h1>Mağaza yorumları: ${esc(name)}</h1></div>`;
  if (!env.APPDB) return head + '<p class="empty">Veri yok</p>';
  const store = ["app_store", "google_play"].includes(url.searchParams.get("s")) ? url.searchParams.get("s") : "";
  const star = /^[1-5]$/.test(url.searchParams.get("star") || "") ? Number(url.searchParams.get("star")) : 0;
  const wait = url.searchParams.get("w") === "1";
  const where = ["product_id = ?"]; const args = [prod];
  if (wait) where.push("(reply IS NULL OR reply = '') AND body IS NOT NULL AND body <> ''");
  if (store) { where.push("store = ?"); args.push(store); }
  if (star) { where.push("rating = ?"); args.push(star); }
  let list, sum, runs;
  try {
    [list, sum, runs] = await Promise.all([
      env.APPDB.prepare(`SELECT store, country, rating, title, body, version, reviewed_at, reply FROM store_reviews WHERE ${where.join(" AND ")} ORDER BY reviewed_at DESC LIMIT 300`).bind(...args).all(),
      env.APPDB.prepare("SELECT store, COUNT(*) n, AVG(rating) avg, SUM(reviewed_at >= ?) n7, SUM(rating <= 2 AND reviewed_at >= ?) low7 FROM store_reviews WHERE product_id = ? GROUP BY store").bind(new Date(Date.now() - 7 * 864e5).toISOString(), new Date(Date.now() - 7 * 864e5).toISOString(), prod).all(),
      env.APPDB.prepare("SELECT name, ran_at FROM job_runs WHERE name IN (?, ?)").bind("reviews_" + prod, "reviews_note_" + prod).all(),
    ]);
  } catch { return head + '<p class="empty">Yorumlar henüz okunamadı. İlk toplama birkaç saat içinde yapılır.</p>'; }
  const S = Object.fromEntries((sum.results || []).map((r) => [r.store, r]));
  const all = (k) => (sum.results || []).reduce((a, r) => a + (Number(r[k]) || 0), 0);
  const total = all("n");
  const avgAll = total ? (sum.results || []).reduce((a, r) => a + r.avg * r.n, 0) / total : null;
  const run = Object.fromEntries((runs.results || []).map((r) => [r.name, r.ran_at]));
  const stars = (n) => `<span style="color:var(--lime);letter-spacing:1px">${"★".repeat(n)}</span><span class="dim" style="letter-spacing:1px">${"★".repeat(5 - n)}</span>`;
  const avgTxt = (r) => (r && r.n ? `${Number(r.avg).toFixed(1)} <span class="dim" style="font-size:13px;font-weight:500">(${r.n})</span>` : '<span class="dim" style="font-size:16px">yok</span>');
  const tiles = tilesHtml([
    ["Toplam yorum", total],
    ["Ortalama puan", avgAll ? avgAll.toFixed(1) : '<span class="dim" style="font-size:16px">yok</span>'],
    ["App Store ortalaması", avgTxt(S.app_store)],
    ["Google Play ortalaması", avgTxt(S.google_play)],
    ["Son 7 gün yeni yorum", all("n7")],
    ["Son 7 gün 1 ve 2 yıldız", all("low7") ? `<span style="color:#facc15">${all("low7")}</span>` : "0"],
  ]);
  const q = (o) => { const u = new URLSearchParams({ p: prod }); const v = { s: store, star, w: wait ? 1 : 0, ...o }; if (v.s) u.set("s", v.s); if (v.star) u.set("star", v.star); if (v.w) u.set("w", "1"); return "/admin/yorumlar?" + u; };
  const pill = (href, on, label) => `<a class="tab${on ? " on" : ""}" href="${esc(href)}"${on ? ' aria-current="true"' : ""}>${esc(label)}</a>`;
  const filters = `<div class="tabs" style="margin:18px 0 8px;border:0;padding:0">${pill(q({ w: 0 }), !wait, "Bütün yorumlar")}${pill(q({ w: 1 }), wait, "Cevap bekleyen")}</div>
<div class="tabs" style="margin:0 0 8px">${pill(q({ s: "" }), !store, "İki mağaza")}${pill(q({ s: "app_store" }), store === "app_store", "App Store")}${pill(q({ s: "google_play" }), store === "google_play", "Google Play")}</div>
<div class="tabs" style="margin:0 0 18px">${pill(q({ star: 0 }), !star, "Bütün yıldızlar")}${[5, 4, 3, 2, 1].map((n) => pill(q({ star: n }), star === n, `${n} yıldız`)).join("")}</div>`;
  const STORE = { app_store: "App Store", google_play: "Google Play" };
  const rows = (list.results || []).map((r) => `<section class="st-card" style="padding:14px 16px${r.rating <= 2 ? ";border-color:rgba(250,204,21,.5)" : ""}">
  <div class="st-head" style="margin:0 0 6px"><div>${stars(r.rating)} ${r.title ? `<b style="margin-left:6px">${esc(r.title)}</b>` : ""}</div><span class="chip chip-${r.store === "app_store" ? "g" : "y"}" style="background:var(--surface-2);color:var(--muted)">${esc(STORE[r.store] || r.store)}</span></div>
  ${r.body ? `<p style="margin:0 0 8px;white-space:pre-wrap;line-height:1.5">${esc(r.body)}</p>` : '<p class="dim" style="margin:0 0 8px">Yazı yok, sadece puan.</p>'}
  ${r.reply ? `<p style="margin:0 0 8px;padding:8px 12px;border-left:3px solid var(--lime);background:var(--surface);border-radius:0 8px 8px 0;white-space:pre-wrap"><b>Senin cevabın:</b> ${esc(r.reply)}</p>` : ""}
  <p class="dim" style="margin:0;font-size:13px">${esc(nyTime(r.reviewed_at))} · ${r.store === "app_store" ? "Ülke" : "Dil"} ${esc(String(r.country || "?").toUpperCase())}${r.version ? ` · Sürüm ${esc(r.version)}` : ""}</p>
</section>`).join("");
  const note = run["reviews_note_" + prod] && !/^ok/.test(run["reviews_note_" + prod]) ? `<div class="warnbar">Son toplama notu: ${esc(run["reviews_note_" + prod])}</div>` : "";
  return head + `<p class="countries" style="margin-top:-12px">App Store ve Google Play: bütün ülkelerden yorumlar ve senin cevapların. Yaklaşık 6 saatte bir yenilenir. Son toplama: ${run["reviews_" + prod] ? esc(nyTime(run["reviews_" + prod])) : "henüz yok"}. Cevap yazmak için mağaza panelini kullan.</p>${note}${tiles}${filters}${rows ? `<div style="display:grid;gap:10px">${rows}</div>` : '<p class="empty">Bu seçimde yorum yok.</p>'}`;
}
const APPLE_REVIEW_COUNTRIES = "ABD, Türkiye, İngiltere, Kanada, Avustralya, Almanya, Fransa, Meksika, Brezilya, İspanya, İtalya, Hollanda";

// The store stats note (job_runs.store_stats_note) mixes real problems with "Google has no report for this app yet",
// which only means the app has had no Google Play downloads (Google makes no file then). Split them so the second
// shows as a calm line, not as an error (founder 2026-11-10).
const STORE_NAMES = Object.fromEntries(APPS.map((a) => [a.id, a.name]));
function splitStoreNote(raw) {
  const quiet = [], warn = [];
  for (const part of String(raw || "").split(" | ").map((x) => x.trim()).filter((x) => x && x !== "ok")) {
    const m = part.match(/^google: no installs report for (\w+) this month \(latest: none\)$/);
    if (m) quiet.push(m[1]); else warn.push(part);
  }
  return { quiet, warn: warn.join(" | ") };
}
const quietLine = (ids) => ids.length ? `Google Play: ${ids.map((k) => STORE_NAMES[k] || k).join(" ve ")} için henüz indirme yok. Google ilk indirmeden sonra rapor yapar, sayılar o zaman gelir.` : "";

// Office (founder request 2026-11-12, version 3 on 2026-11-13): the founder's Claude sessions as small characters in
// an isometric open plan office with glass rooms per department. Data comes from office-db through promovote-api
// (GET /v1/admin/office with ADMIN_API_TOKEN): agents plus the mail of the last 10 minutes. The one write is a note
// to the CEO (POST /admin/office/note, admin login, same origin, 1 to 1000 characters). The 3D view is
// public/admin-office.js (three.js vendored in public/vendor, CSP allows only 'self'); the list is the fallback.
async function officeAgents(env) {
  // Read through promovote-api (founder 2026-11-12): the API answers only with ADMIN_API_TOKEN, held by this admin site.
  // done_today and unknown_senders come with the tracking version of the API (2026-12-22); before it they stay empty.
  const r = await reviewApi(env, "GET", "/v1/admin/office");
  const more = r.ok ? { done_today: r.data.done_today || null, unknown_senders: r.data.unknown_senders || [] } : {};
  return r.ok ? { ...more, ok: true, agents: r.data.agents || [], mail: r.data.mail || [], tasks: Array.isArray(r.data.tasks) ? r.data.tasks : null, notes: r.data.notes || [], skillUse: r.data.skill_use || [], messages: r.data.messages || [] } : { ...more, ok: false, agents: [], mail: [], tasks: null, notes: [], skillUse: [], messages: [], reason: r.reason };
}
// What waits for the owner's yes in the office, for the home page and /admin/bekleyen (same rule as the office page).
async function officeWaiting(env) {
  const r = await officeAgents(env);
  return r.ok ? { ok: true, items: waitingItems(normalizeAgents(r.agents, Date.now(), r.tasks), r.tasks) } : { ok: false, reason: r.reason };
}
// Writes from the office page (founder 2026-11-12 and 2026-11-13): a note to the CEO, and the owner's yes or no on one
// task card. Basic auth is sent by the browser on cross site posts too, so only same origin JSON requests may write.
const officeJson = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...ADMIN_HEADERS } });
async function officeBody(request, url) {
  if (request.headers.get("Origin") !== url.origin) return { res: officeJson({ ok: false, error: "forbidden" }, 403) };
  if (!(request.headers.get("Content-Type") || "").startsWith("application/json")) return { res: officeJson({ ok: false, error: "bad_type" }, 415) };
  const raw = await request.text();
  if (raw.length > 8000) return { res: officeJson({ ok: false, error: "too_long" }, 413) };
  try { return { body: JSON.parse(raw) }; } catch { return { body: null }; }
}
async function officeNote(request, env, url) {
  const { res, body } = await officeBody(request, url);
  if (res) return res;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text || text.length > 1000) return officeJson({ ok: false, error: "bad_text" }, 400);
  const r = await reviewApi(env, "POST", "/v1/admin/office/notes", { text });
  return r.ok ? officeJson({ ok: true }) : officeJson({ ok: false, error: r.reason }, 502);
}
// Meeting room (founder 2026-12-08): the founder writes as 'owner'; 1 to 1500 characters, optional reply.
async function officeMessage(request, env, url) {
  const { res, body } = await officeBody(request, url);
  if (res) return res;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text || text.length > 1500) return officeJson({ ok: false, error: "bad_text" }, 400);
  const r = await reviewApi(env, "POST", "/v1/admin/office/messages", { text, to: typeof body?.to === "string" ? body.to : "all", replyTo: typeof body?.replyTo === "string" ? body.replyTo : null });
  return r.ok ? officeJson({ ok: true }) : officeJson({ ok: false, error: r.reason }, 502);
}
async function officeTaskAnswer(request, env, url, id) {
  const { res, body } = await officeBody(request, url);
  if (res) return res;
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) return officeJson({ ok: false, error: "not_found" }, 404);
  const answer = body?.answer === "yes" || body?.answer === "no" ? body.answer : null;
  if (!answer) return officeJson({ ok: false, error: "bad_answer" }, 400);
  const note = typeof body?.note === "string" ? body.note.trim() : "";
  if (note.length > 1000) return officeJson({ ok: false, error: "bad_note" }, 400);
  const r = await reviewApi(env, "POST", `/v1/admin/office/tasks/${id}/answer`, { answer, note });
  if (r.ok) return officeJson({ ok: true });
  const code = { not_found: 404, not_waiting: 409, bad_answer: 400, bad_note: 400 }[r.reason] || 502;
  return officeJson({ ok: false, error: r.reason }, code);
}
async function officePage(env, full = false) {
  const r = await officeAgents(env);
  // The same functions as the page script (public/office-track.js), so the first HTML and the browser always agree.
  // (Asks answered as a note are only known in the browser, which corrects the number after loading.)
  const now = Date.now(), people = normalizeAgents(r.agents, now, r.tasks), sum = summaryOf({ ...r, agents: people }, now);
  const list = toHtml(peopleView(people, now));
  const empty = !r.ok ? "Ofis verisi okunamadı (office-db bağlı değil ya da API cevap vermedi)." : NOBODY;
  const peopleBox = `<section class="of-people" id="of-people" aria-labelledby="of-people-h"><div class="of-people-t"><h2 id="of-people-h">Kişiler</h2>${full ? "" : '<a href="#of-main">Görevler ve 3D ofis</a>'}</div><ul class="of-list" id="of-list">${list || `<li class="of-item dim">${esc(empty)}</li>`}</ul></section>`;
  return `<style>
.of-top{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin:-8px 0 14px}
.of-ask{font-size:17px;font-weight:700;margin:0}.of-ask b{color:var(--lime)}
.of-stage{position:relative;height:min(74vh,720px);min-height:340px;border-radius:18px;overflow:hidden;background:#e9e4dc;border:1px solid var(--line);display:none;contain:paint}
.of-stage.on{display:block}.of-stage canvas{display:block;width:100%;height:100%;touch-action:manipulation}
.of-tags{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.of-dept{position:absolute;transform:translate(-50%,-50%);padding:3px 7px;border-radius:999px;background:rgba(24,24,28,.78);color:#fff;font:700 11px/1.1 system-ui,sans-serif;letter-spacing:.04em;white-space:nowrap;display:flex;gap:6px;align-items:center;box-shadow:0 2px 6px rgba(0,0,0,.25)}
.of-dept i{width:8px;height:8px;border-radius:50%;background:var(--c)}.of-dept small{font:600 11px/1.1 system-ui,sans-serif;letter-spacing:0;opacity:.85}
.of-name{position:absolute;transform:translate(-50%,-100%);padding:2px 6px 2px 5px;border-radius:8px;background:rgba(255,255,255,.94);color:#18181b;font:600 11px/1.15 system-ui,sans-serif;white-space:nowrap;display:flex;gap:4px;align-items:center;box-shadow:0 1px 5px rgba(0,0,0,.2);pointer-events:auto;cursor:pointer;max-width:130px}
.of-name span{overflow:hidden;text-overflow:ellipsis}
.of-name::after{content:"";position:absolute;left:50%;bottom:-4px;margin-left:-4px;border:4px solid transparent;border-bottom:0;border-top-color:#fff}
.of-name i{flex:none;width:7px;height:7px;border-radius:50%;background:var(--c)}
.of-name.mini span{display:none}.of-name.mini{padding:3px;gap:0;background:none;box-shadow:none;border-radius:50%}.of-name.mini::after{display:none}.of-name.mini i{width:9px;height:9px;box-shadow:0 0 0 1px rgba(24,24,27,.35)}.of-name.off.mini i{opacity:.5}.of-name.mini.sel{outline-offset:1px}.of-model{display:inline-block;margin-left:8px;padding:2px 7px;border-radius:999px;background:var(--surface-2);color:var(--muted);font-size:11px;font-weight:700;letter-spacing:.04em;vertical-align:middle}.of-name.off{background:#f1f1f3}.of-name.off span{color:#52525b}.of-name.sel{outline:2px solid #ffd60a}
.of-name b{position:absolute;left:50%;top:-22px;margin-left:-9px;width:18px;height:18px;border-radius:50%;background:#ffd60a;color:#111;font:900 12px/18px system-ui;text-align:center;animation:of-bounce 1s ease-in-out infinite}
.of-name em{font-style:normal;background:#ef4444;color:#fff;border-radius:5px;padding:0 4px;font-size:11px}
.of-name.mini:hover{z-index:5;padding:2px 6px 2px 5px;gap:4px;background:#fff;box-shadow:0 1px 5px rgba(0,0,0,.2);border-radius:8px}.of-name.mini:hover span{display:inline}
.of-pop{position:absolute;transform:translate(-50%,-100%);padding:5px 9px;border-radius:10px;background:#18181b;color:#fff;font:700 11px/1.2 system-ui;white-space:nowrap;max-width:180px;overflow:hidden;text-overflow:ellipsis;animation:of-pop 2.4s ease-out forwards}
@keyframes of-bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes of-pop{0%{opacity:0;margin-top:6px}12%{opacity:1;margin-top:0}80%{opacity:1}100%{opacity:0}}
.of-say{position:absolute;transform:translate(-50%,-100%);padding:5px 9px;border-radius:12px;background:#fff;color:#18181b;font:600 11px/1.2 system-ui,sans-serif;white-space:nowrap;max-width:170px;overflow:hidden;text-overflow:ellipsis;box-shadow:0 3px 10px rgba(0,0,0,.25);pointer-events:none;animation:of-pop 2.3s ease-out forwards;z-index:2}
.of-clock{position:absolute;left:12px;bottom:12px;z-index:3;padding:5px 10px;border-radius:999px;background:rgba(24,24,27,.78);color:#fff;font:700 11px/1.2 system-ui,sans-serif;pointer-events:none}
.of-persona small{display:block;margin-top:3px;color:var(--muted);font-size:12px;line-height:1.35}
.of-mdl{flex:none;font:800 11px/1 system-ui,sans-serif;padding:2px 4px;border-radius:5px;background:#e4e4e7;color:#27272a}.of-mdl.opus{background:#fef3c7;color:#92400e}.of-mdl.sonnet{background:#dbeafe;color:#1e40af}.of-mdl.haiku{background:#dcfce7;color:#166534}.of-mdl.fable{background:#0b1b3a;color:#ffd60a}.of-name.mini .of-mdl{display:none}
@media (prefers-reduced-motion:reduce){.of-name b{animation:none}}
.of-panel{position:absolute;top:12px;right:12px;width:min(320px,calc(100% - 24px));max-height:calc(100% - 24px);overflow:auto;padding:14px 16px;border-radius:14px;background:rgba(16,16,20,.95);border:1px solid var(--line);display:none;z-index:3}
.of-panel.on{display:block}.of-panel h2{font-size:18px;margin:0 44px 8px 0}.of-panel dl{margin:0;display:grid;gap:8px}.of-panel dt{color:var(--muted);font-size:13px}.of-panel dd{margin:0;overflow-wrap:anywhere}
.of-close{position:absolute;top:6px;right:6px;width:44px;height:44px;border:0;background:none;color:var(--muted);font-size:22px;cursor:pointer}
.of-note{display:flex;gap:8px;margin:12px 0 0;align-items:stretch}
.of-note label{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.of-note textarea{flex:1;min-width:0;min-height:44px;max-height:160px;resize:vertical;padding:11px 14px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:inherit;font:inherit;font-size:15px}
.of-note button{flex:none;min-height:44px;padding:0 18px;border-radius:12px;border:0;background:var(--lime);color:#111;font-weight:800;font-size:15px;cursor:pointer}
.of-note button[disabled]{opacity:.5;cursor:default}
.of-note-msg{margin:6px 0 0;font-size:13px;min-height:18px}
.of-list,.of-list ul{list-style:none;margin:0;padding:0}.of-list{display:grid;gap:18px}
.of-list ul{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr))}
.of-group h3{display:flex;gap:8px;align-items:center;margin:0 0 8px;font-size:13px;letter-spacing:.04em;color:var(--muted)}.of-group h3 i{width:9px;height:9px;border-radius:50%;background:var(--c)}.of-group h3 small{font-weight:500;letter-spacing:0}
.of-people h2,.of-wait h2{font-size:16px;margin:0 0 8px}
.of-item p{margin:0 0 6px;line-height:1.4}.of-item[role=button]{cursor:pointer}.of-item:focus-visible{outline:2px solid var(--lime);outline-offset:2px}
.of-item-h{display:flex;gap:8px;align-items:flex-start;justify-content:space-between;margin:0 0 6px}.of-item-h .chip{flex:none}.of-item-h .of-chips{margin:0;justify-content:flex-end}
.of-item .of-age,.of-age{margin:0;font-size:13px;color:var(--muted)}
.of-item.old{background:transparent;border-style:dashed}.of-item.old,.of-item.old b{color:var(--muted)}
.of-flow{display:flex;flex-direction:column}.of-h{margin-bottom:12px}.of-hint{margin:0;font-size:13px;color:var(--muted)}
.of-sum{display:grid;gap:10px;grid-template-columns:repeat(4,minmax(0,1fr));margin:0 0 14px}#of-sum-rest{display:contents}
.of-sum .of-ask,.of-sum-c{margin:0;padding:12px 14px;border-radius:14px;background:var(--surface);border:1px solid var(--line);font-size:14px;font-weight:500;line-height:1.35;color:var(--muted)}
.of-sum .of-ask{border-color:var(--lime);color:var(--text)}.of-sum .of-ask b,.of-sum-c>b{font:800 24px/1.15 var(--display);color:var(--text)}.of-sum .of-ask b{color:var(--lime)}
.of-sum-two{display:flex;gap:4px 14px;flex-wrap:wrap}.of-sum-two b{font:800 24px/1.15 var(--display);color:var(--text)}.of-sum-c>span:first-child,.of-sum-c small,.of-sum .of-ask span span{display:block}.of-sum-c small{font-size:13px}
.of-sum-c.old>b{color:#fde68a}.of-sum-c.wide{grid-column:span 3}.of-sum-note{grid-column:1/-1;margin:0;font-size:13px;color:var(--muted);overflow-wrap:anywhere}.of-sum-note.warn{color:#fde68a}
.of-people-t a{display:none}.of-wait{display:none}.of-people{order:9;margin:18px 0 0}.of-3d-spot{display:none}
.of-more summary{display:flex;align-items:center;min-height:44px;cursor:pointer;color:#fde68a;font-size:14px}
.of-panel dl{line-height:1.35}.of-panel dt{margin-bottom:-6px}.of-panel.sheet{position:fixed;top:auto;right:12px;bottom:12px;max-height:70dvh;z-index:65;background:#0f1013;box-shadow:0 12px 40px rgba(0,0,0,.5)}
@media (max-width:899px){.of-sum{grid-template-columns:repeat(2,minmax(0,1fr))}.of-sum-c.wide{grid-column:auto}}
@media (max-width:699px){.of-people-t{display:flex;align-items:center;justify-content:space-between}.of-people-t a{display:inline-flex;align-items:center;min-height:44px;color:#fde68a;font-size:14px}.of-people{order:0;margin:0 0 20px}.of-wait{display:block;margin:0 0 20px}.of-wait .of-card{min-height:44px;background:var(--surface)}.of-wait .of-card-m{display:block;line-height:1.5}.of-wait .of-card-m i{display:inline-block;margin-right:6px}.of-wait .of-pri{margin-left:6px;white-space:nowrap}
.admin{padding-top:16px}.grps,.subnav{display:flex;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.grps>*,.subnav>*{flex:none}.grp{padding:12px 14px}.grp span{display:none}.subnav{margin-top:10px;padding-bottom:10px}.tab{display:inline-flex;align-items:center;min-height:44px}.top.of-h{margin:12px 0 10px;gap:4px 12px}.admin .of-h h1{font-size:26px}
.of-3d-spot{display:grid;place-items:center;min-height:340px;padding:20px;border-radius:18px;border:1px dashed rgba(255,255,255,.3);color:var(--muted);text-align:center}
.of-main.board .of-3d-spot,.of-main.sheet .of-3d-spot,.of-main:has(.of-stage.on) .of-3d-spot{display:none}
.of-panel.sheet{left:10px;right:10px;bottom:10px;width:auto}
#of-main.sheet .of-board{display:contents}#of-main.sheet .of-board>:not(.of-drawer){display:none}#of-main.sheet .of-drawer{position:fixed;inset:0;z-index:70;padding:16px 16px 32px}
.admin .of-tabs button,.admin .of-d-back,.admin .of-seg button,.admin .of-tab-link,.admin .of-room-f,.admin .of-msg button,.admin .of-b-filter button,.admin .logout{min-height:44px}.admin .logout{display:inline-flex;align-items:center}}
.of-item{padding:14px 16px;border-radius:14px;background:var(--surface);border:1px solid var(--line);overflow-wrap:anywhere}.of-item.sel{border-color:var(--lime)}
.of-need{margin:0 0 6px;padding:8px 10px;border-radius:10px;background:rgba(255,214,10,.1);color:#ffe066}
.chip-n{background:var(--surface-2);color:var(--muted)}
.of-main{display:grid;gap:12px;grid-template-columns:minmax(0,1fr)}
.of-tools{position:absolute;top:10px;left:10px;z-index:4;display:flex;gap:6px;flex-wrap:wrap}
.of-tool{display:inline-flex;align-items:center;min-height:36px;padding:0 12px;border-radius:999px;border:1px solid rgba(0,0,0,.12);background:rgba(255,255,255,.92);color:#18181b;font:700 13px system-ui,sans-serif;text-decoration:none;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.15)}
.of-tool:hover,.of-tool:focus-visible{background:#fff;outline:2px solid #ffd60a}.of-tool[hidden]{display:none}
@media (max-width:599px){.of-tools{gap:5px;top:8px;left:8px;right:8px}.of-tool{position:relative;min-height:30px;padding:0 9px;font-size:11.5px}.of-tool::before{content:"";position:absolute;inset:-7px -3px}}
.of-pad,.of-stick{display:none}
.of-stage.walking .of-pad{position:absolute;right:14px;bottom:14px;z-index:4;display:grid;grid-template-columns:repeat(3,44px);grid-template-rows:repeat(2,44px);gap:6px}
.of-pad button{width:44px;height:44px;border-radius:12px;border:1px solid rgba(255,255,255,.25);background:rgba(11,27,58,.78);color:#fff;font:700 15px system-ui,sans-serif;touch-action:none;cursor:pointer}
.of-pad button:active,.of-pad button:focus-visible{background:#0b1b3a;outline:2px solid #ffd60a}
.of-pad [data-key=ArrowUp]{grid-column:2;grid-row:1}.of-pad [data-key=ArrowLeft]{grid-column:1;grid-row:2}.of-pad [data-key=ArrowDown]{grid-column:2;grid-row:2}.of-pad [data-key=ArrowRight]{grid-column:3;grid-row:2}
@media (pointer:coarse),(max-width:599px){.of-stage.walking .of-stick{position:absolute;left:16px;bottom:16px;z-index:4;display:block;width:112px;height:112px;border-radius:50%;background:rgba(11,27,58,.35);border:2px solid rgba(255,255,255,.55);touch-action:none}.of-stick i{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,255,255,.92);box-shadow:0 2px 8px rgba(0,0,0,.3)}.of-stage.walking .of-pad{bottom:16px}.of-stage.walking .of-clock{display:none}}
.of-stage.walking .of-mstrip{bottom:136px}
.of-dept.of-place{background:rgba(250,250,249,.94);color:#1c1917;border:1px solid rgba(0,0,0,.12)}
.of-stage.of-max{position:fixed!important;inset:0;z-index:60;height:100dvh!important;min-height:0;border-radius:0;border:0}
.of-stage:fullscreen{height:100%!important;border-radius:0;border:0}
body.of-bare{margin:0;overflow:hidden}.of-fullpage{padding:0;margin:0;max-width:none}
.of-fullpage>.top,.of-fullpage>.of-tabs,.of-fullpage>.of-note,.of-fullpage>.of-note-msg,.of-fullpage>.of-notes,.of-fullpage>.of-legend,.of-fullpage>.of-people{display:none!important}
.of-fullpage>.of-top{position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:5;margin:0;padding:6px 14px;border-radius:999px;background:rgba(16,16,20,.9);border:1px solid var(--line)}.of-fullpage>.of-top .dim{display:none}
@media (max-width:599px){.of-fullpage>.of-top{top:auto;bottom:96px;left:12px;transform:none;padding:4px 10px}.of-fullpage>.of-top .of-ask{font-size:12px}}
.of-main.full{position:fixed;inset:0;gap:0;grid-template-columns:minmax(0,1fr) 380px}
.of-main.full.closed{grid-template-columns:minmax(0,1fr) 0}.of-main.full.closed .of-board{display:none}
.of-main.full .of-stage{height:100dvh;max-height:none;border-radius:0;border:0}
.of-main.full .of-board{max-height:100dvh;height:100dvh;border-radius:0;border-width:0 0 0 1px}
@media (max-width:999px){.of-main.full{grid-template-columns:minmax(0,1fr)}.of-main.full .of-board{position:fixed;top:0;right:0;bottom:0;width:min(380px,100%);z-index:6}.of-main.full .of-stage{display:block!important}.of-main.full:not(.board) .of-board{display:block}.of-main.full.closed .of-board{display:none}}
@media (min-width:1000px){.of-main{grid-template-columns:minmax(0,1fr) 380px}.of-tabs{display:none}}
.of-tabs{display:flex;gap:8px;margin:0 0 10px}.of-tabs button{min-height:40px;padding:0 16px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:var(--muted);font-weight:700;font-size:15px;cursor:pointer}.of-tabs button[aria-selected="true"]{background:var(--lime);color:#111;border-color:transparent}
@media (max-width:999px){.of-main.board .of-stage{display:none!important}.of-main:not(.board) .of-board{display:none}}
.of-board{position:relative;min-width:0;max-height:min(74vh,720px);overflow:auto;padding:14px;border-radius:18px;background:var(--surface);border:1px solid var(--line)}
.of-b-head{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin:0 0 10px}.of-b-head h2{margin:0;font-size:18px}
.of-b-filter{margin:0;font-size:13px}.of-b-filter button{min-height:32px;padding:0 10px;border-radius:999px;border:1px solid var(--line);background:var(--surface-2);color:inherit;cursor:pointer}
.of-col{margin:0 0 12px}.of-col h3{display:flex;gap:8px;align-items:center;margin:0 0 8px;font-size:13px;letter-spacing:.05em;text-transform:uppercase;color:var(--muted)}.of-col h3 b{min-width:22px;padding:1px 7px;border-radius:999px;background:var(--surface-2);color:inherit;text-align:center}
.of-col.wait h3 b{background:var(--lime);color:#111}
.of-cards{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.of-card{display:block;width:100%;text-align:left;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:var(--bg,#111);color:inherit;font:inherit;cursor:pointer}
.of-card:hover,.of-card:focus-visible{border-color:var(--lime)}
.of-card-t{display:block;font-weight:700;line-height:1.3;overflow-wrap:anywhere}
.of-card-m{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:6px;font-size:12px;color:var(--muted)}
.of-card-m i{width:8px;height:8px;border-radius:50%;background:var(--c)}
.of-pri{padding:0 6px;border-radius:6px;background:rgba(239,68,68,.18);color:#fca5a5;font-weight:700}
.of-ans{padding:0 6px;border-radius:6px;background:var(--surface-2);color:inherit;font-weight:700}
.of-col.done .of-card{opacity:.7}
.of-card-s{display:block;margin-top:5px;font-size:13px;color:var(--fg,#e4e4e7);opacity:.85;overflow-wrap:anywhere}
.of-prog{display:block;height:4px;margin-top:6px;border-radius:99px;background:var(--surface-2);overflow:hidden}.of-prog i{display:block;height:100%;border-radius:99px;background:var(--lime)}
.of-seg{display:inline-flex;gap:4px;padding:3px;border-radius:999px;background:var(--surface-2)}.of-seg button{min-height:34px;padding:0 14px;border-radius:999px;border:0;background:none;color:var(--muted);font-weight:700;font-size:14px;cursor:pointer}.of-seg button[aria-selected="true"]{background:var(--lime);color:#111}
.of-chips{display:flex;gap:4px;flex-wrap:wrap;margin-top:6px}.of-chip{display:inline-block;padding:1px 7px;border-radius:999px;background:var(--surface-2);color:var(--fg,#e4e4e7);font-size:11px;font-weight:600;line-height:18px}.of-chip.m{background:rgba(255,214,10,.15);color:#fde68a}
.of-skill-wrap{overflow-x:auto;margin:0 -2px}.of-skill-t{border-collapse:collapse;font-size:12px;min-width:100%}.of-skill-t th,.of-skill-t td{padding:6px 7px;border-bottom:1px solid var(--line);text-align:center;white-space:nowrap}.of-skill-t th:first-child,.of-skill-t td:first-child{text-align:left;position:sticky;left:0;background:var(--surface)}
.of-skill-t thead th{font-size:10px;letter-spacing:.04em;color:var(--muted);vertical-align:bottom}.of-skill-t thead th i{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--c);margin-right:4px}
.of-skill-t td.n{font-weight:800}.of-skill-t td.z{color:var(--dim,#555)}.of-skill-t td.last{text-align:left;white-space:normal;min-width:150px;max-width:220px;color:var(--muted);font-size:11px;line-height:1.35}.of-skill-t td.last b{color:var(--fg,#e4e4e7);font-weight:700;font-size:13px}
.of-idle{padding:0 6px;border-radius:6px;background:var(--surface-2);color:var(--muted);font-weight:700}
.of-dept{pointer-events:auto;cursor:help}
.of-old{padding:0 6px;border-radius:6px;background:rgba(250,204,21,.16);color:#fde68a;font-weight:700}
.of-d-hist{margin:14px 0 0}.of-d-hist h4{margin:0 0 6px;font-size:14px;color:var(--muted)}
.of-d-log{list-style:none;margin:0;padding:0 0 0 12px;border-left:2px solid var(--line);display:grid;gap:8px}
.of-d-log li{font-size:14px;line-height:1.4;overflow-wrap:anywhere}.of-d-log time{display:block;font-size:12px;color:var(--muted)}
.of-drawer{position:absolute;inset:0;padding:14px;background:var(--surface);overflow:auto}
.of-d-back{min-height:40px;padding:0 12px;border-radius:10px;border:1px solid var(--line);background:var(--surface-2);color:inherit;font-weight:700;cursor:pointer;margin:0 0 10px}
.of-drawer h3{margin:0 0 8px;font-size:18px;overflow-wrap:anywhere}.of-drawer dl{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;margin:0 0 10px;font-size:14px}.of-drawer dt{color:var(--muted)}.of-drawer dd{margin:0;overflow-wrap:anywhere}
.of-d-detail{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.5;margin:0 0 12px}
.of-d-btns{display:flex;gap:8px;margin:8px 0}.of-d-btns button{flex:1;min-height:44px;border-radius:12px;border:0;font-weight:800;font-size:15px;cursor:pointer}.of-yes{background:var(--lime);color:#111}.of-no{background:var(--surface-2);color:inherit;border:1px solid var(--line)!important}
.of-d-btns button[disabled]{opacity:.5;cursor:default}
.of-drawer textarea{width:100%;min-height:72px;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:var(--bg,#111);color:inherit;font:inherit;font-size:15px;box-sizing:border-box}
.of-d-small{margin:6px 0 0;font-size:12px;color:var(--muted)}
.of-notes{margin:14px 0 0}.of-notes h2{font-size:16px;margin:0 0 8px}
.of-tab-link{display:inline-flex;align-items:center;padding:0 12px;min-height:36px;color:var(--muted);text-decoration:none;font-weight:600}
.of-away{position:absolute;transform:translate(-50%,-100%);padding:3px 7px;border-radius:8px;background:rgba(30,27,75,.88);color:#fff;font:600 11px/1.15 system-ui,sans-serif;white-space:nowrap;pointer-events:auto;cursor:pointer}
.of-mtg{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:3}
.of-mb{position:absolute;left:0;top:0;width:220px;text-align:left;background:#fff;color:#111827;font:500 12px/1.35 system-ui,sans-serif;border:0;border-left:4px solid #94a3b8;border-radius:12px;padding:7px 10px;box-shadow:0 4px 14px rgba(0,0,0,.28);overflow-wrap:anywhere;pointer-events:auto;cursor:pointer;animation:of-mpop .35s ease-out}
.of-mb[hidden]{display:none!important}
.of-mb b{font-weight:700}
.of-mb.k-blocked{border-left-color:#ef4444;background:#fef2f2}.of-mb.k-question{border-left-color:#eab308;background:#fefce8}.of-mb.k-done{border-left-color:#22c55e;background:#f0fdf4}
.of-mb.k-owner{border-left-color:#7c3aed;background:#f5f3ff;box-shadow:0 0 0 2px #7c3aed,0 6px 18px rgba(124,58,237,.45)}
@media (max-width:599px){.of-mb{width:160px;font-size:11px}.of-mb span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden}}
@keyframes of-mpop{from{opacity:0;transform:translateY(6px)}}
.of-mstrip{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);z-index:4;min-height:36px;max-width:calc(100% - 32px);padding:8px 14px;border:0;border-radius:999px;background:#1e1b4b;color:#fff;font:600 13px/1.2 system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 4px 14px rgba(0,0,0,.3);cursor:pointer}
.of-mstrip[hidden]{display:none}
.of-mstrip b{color:#ffd60a}
.of-mstrip.k-blocked{background:#991b1b}.of-mstrip.k-question{background:#854d0e}.of-mstrip.k-done{background:#166534}.of-mstrip.k-owner{background:#6d28d9}
@media (max-width:599px){.of-mstrip{bottom:52px;min-height:44px;font-size:12px}}
.of-mfull{white-space:pre-wrap;overflow-wrap:anywhere}
.of-room{margin:18px 0 0}.of-room-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.of-room-head h2{font-size:16px;margin:0}
.of-room-f{font-size:13px;color:var(--muted);display:flex;align-items:center;gap:6px;min-height:36px}
.of-room-list{list-style:none;margin:8px 0 10px;padding:0;display:grid;gap:6px;max-height:60vh;overflow:auto}
.of-msg{padding:8px 10px;border-radius:10px;background:var(--surface-2,rgba(255,255,255,.04));border-left:3px solid var(--line);overflow-wrap:anywhere}
.of-msg.reply{margin-left:22px}.of-msg.k-blocked{border-left-color:#ef4444}.of-msg.k-question{border-left-color:#facc15}.of-msg.k-done{border-left-color:#22c55e}.of-msg.k-owner{border-left-color:#60a5fa}
.of-msg .meta{font-size:12px;color:var(--muted);display:flex;gap:8px;flex-wrap:wrap;align-items:center}.of-msg .meta b{color:var(--text)}
.of-msg .kind{font-size:11px;font-weight:700;padding:1px 7px;border-radius:99px;background:rgba(255,255,255,.08)}
.of-msg.k-blocked .kind{color:#f87171}.of-msg.k-question .kind{color:#facc15}.of-msg.k-done .kind{color:#4ade80}
.of-msg p{margin:4px 0 0;white-space:pre-wrap}.of-msg button{font-size:12px;background:none;border:0;color:var(--muted);text-decoration:underline;cursor:pointer;padding:6px 0;min-height:32px}
.of-reply{display:flex;align-items:center;gap:4px;margin:8px 0 -8px;font-size:13px;color:#fde68a}.of-reply[hidden]{display:none}.of-reply button{width:44px;height:44px;border:0;background:none;color:inherit;font-size:20px;cursor:pointer}
.of-notes-list{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.of-note-item{padding:10px 12px;border-radius:12px;background:var(--surface);border:1px solid var(--line);overflow-wrap:anywhere}
.of-note-item p{margin:0;white-space:pre-wrap;line-height:1.45}
.of-note-head{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin:0 0 6px;font-size:13px;color:var(--muted)}
.of-note-ans{margin:8px 0 0!important;padding:8px 10px;border-left:3px solid var(--lime);border-radius:0 8px 8px 0;background:var(--surface-2)}
.of-legend{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 0;font-size:13px;color:var(--muted)}.of-legend span::before{content:"";display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;background:var(--c)}
@media (max-width:600px){.of-stage{height:min(74vh,150vw);min-height:340px}.of-panel{top:auto;bottom:10px;right:10px;left:10px;width:auto;max-height:55%}.of-dept{font-size:11px;padding:3px 6px;gap:4px}.of-dept i{width:6px;height:6px}.of-name.quiet{padding:3px;gap:0;background:none;box-shadow:none;border-radius:50%}.of-name.quiet::after{display:none}.of-name.quiet i{width:10px;height:10px;box-shadow:0 0 0 1px rgba(24,24,27,.35)}.of-name.quiet.off i{opacity:.5}.of-name.quiet span{display:none}.of-name.quiet .of-mdl{display:none}.of-name em{font-size:11px}.of-name b{width:18px;height:18px;line-height:18px;font-size:12px;margin-left:-9px;top:-22px}}
</style>
${full ? `<div class="of-top"><p class="of-ask" id="of-ask" aria-live="polite">${toHtml(askView(sum))}</p></div>` : `<div class="top of-h"><h1>Ofis</h1><p class="of-hint">30 saniyede bir yenilenir. Kişiye dokun.</p></div>
<div class="of-flow" id="of-flow">
<section class="of-sum" aria-label="Özet"><p class="of-ask" id="of-ask" aria-live="polite">${toHtml(askView(sum))}</p><div id="of-sum-rest">${toHtml(summaryView(sum, now, r.unknown_senders))}</div></section>
<section class="of-wait" aria-labelledby="of-wait-h"><h2 id="of-wait-h">Senden bekleyen</h2><div id="of-wait-list">${toHtml(waitView(waitingItems(people, r.tasks), now))}</div></section>
<div id="of-list-spot" hidden></div>
${peopleBox}`}
<div class="of-tabs" role="tablist" aria-label="Görünüm"><button type="button" role="tab" id="of-tab-office" aria-selected="true" aria-controls="of-stage">Ofis</button><button type="button" role="tab" id="of-tab-board" aria-selected="false" aria-controls="of-board">Görevler <span id="of-tab-count"></span></button><a class="of-tab-link" href="#of-room">Toplantı Odası</a></div>
<div class="of-main${full ? " full" : ""}" id="of-main">
${full ? "" : '<div class="of-3d-spot" id="of-3d-spot"><p id="of-3d-text">3D ofis buraya inince açılır.</p></div>'}
<div class="of-stage" id="of-stage" aria-label="Claude oturumları ofisi, 3D görünüm"><div class="of-tags" id="of-tags" aria-hidden="true"></div><div class="of-tools">${full
    ? '<a class="of-tool" href="/admin/office">‹ Panele dön</a><button type="button" class="of-tool" id="of-walk" aria-pressed="false">360° gez</button><button type="button" class="of-tool" id="of-home">Ev görünümü</button><button type="button" class="of-tool" id="of-board-toggle" aria-controls="of-board" aria-expanded="true">Görevler</button>'
    : '<button type="button" class="of-tool" id="of-full-btn">Tam ekran</button><a class="of-tool" href="/admin/office/full" target="_blank" rel="noopener">Yeni sekmede aç</a><button type="button" class="of-tool" id="of-walk" aria-pressed="false">360° gez</button><button type="button" class="of-tool" id="of-home">Ev görünümü</button>'}<button type="button" class="of-tool of-tool-x" id="of-full-x" hidden>Kapat ×</button></div><div class="of-panel" id="of-panel" role="dialog" aria-modal="false" aria-labelledby="of-p-title"><button type="button" class="of-close" id="of-close" aria-label="Kapat">×</button><h2 id="of-p-title"></h2><dl id="of-p-body"></dl></div></div>
<section class="of-board" id="of-board" aria-label="Görevler ve beceriler"><div class="of-b-head"><div class="of-seg" role="tablist" aria-label="Pano"><button type="button" role="tab" id="of-seg-tasks" aria-selected="true" aria-controls="of-b-cols">Görevler</button><button type="button" role="tab" id="of-seg-skills" aria-selected="false" aria-controls="of-skills">Beceriler</button></div><p class="of-b-filter" id="of-b-filter" hidden></p></div><div id="of-b-cols"><p class="dim">Görev tablosu henüz yok.</p></div><div id="of-skills" hidden></div>
<div class="of-drawer" id="of-drawer" role="dialog" aria-modal="false" aria-labelledby="of-d-title" hidden><button type="button" class="of-d-back" id="of-d-back">‹ Görevler</button><h3 id="of-d-title"></h3><dl id="of-d-meta"></dl><p class="of-d-detail" id="of-d-detail"></p><div id="of-d-answer"></div><section class="of-d-hist" id="of-d-hist" hidden><h4>Geçmiş</h4><ol class="of-d-log" id="of-d-log"></ol></section></div></section>
</div>
<form class="of-note" id="of-note"><label for="of-note-text">CEO'ya not bırak</label><textarea id="of-note-text" name="text" maxlength="1000" rows="1" placeholder="CEO'ya not bırak" required></textarea><button type="submit">Gönder</button></form>
<p class="of-note-msg dim" id="of-note-msg" aria-live="polite"></p>
<section class="of-room" id="of-room" aria-labelledby="of-room-h"><div class="of-room-head"><h2 id="of-room-h">Toplantı Odası</h2><label class="of-room-f"><input type="checkbox" id="of-room-mine"> Yalnız bana sorulanlar</label></div>
<ol class="of-room-list" id="of-room-list" aria-live="polite"><li class="dim">Henüz mesaj yok.</li></ol>
<p class="of-reply" id="of-room-reply" hidden><span></span><button type="button" aria-label="Cevaplamayı bırak">×</button></p>
<form class="of-note" id="of-room-form"><label for="of-room-text">Toplantı odasına yaz</label><textarea id="of-room-text" maxlength="1500" rows="1" placeholder="Herkese yaz" required></textarea><button type="submit">Gönder</button></form>
<p class="of-note-msg dim" id="of-room-msg" aria-live="polite">Bir mesaja cevap için altındaki Cevapla düğmesine dokun.</p></section>
<section class="of-notes" aria-labelledby="of-notes-h"><h2 id="of-notes-h">Notların</h2><ul class="of-notes-list" id="of-notes-list"><li class="dim">Henüz not yok.</li></ul></section>
<div class="of-legend" aria-hidden="true"><span style="--c:#22c55e">Çalışıyor</span><span style="--c:#9ca3af">Boşta</span><span style="--c:#facc15">Senden evet bekliyor</span><span style="--c:#ef4444">Takıldı</span><span style="--c:#d4d4d8">Kapalı</span></div>
${full ? peopleBox : "</div>"}
<script type="application/json" id="of-data">${JSON.stringify({ ok: r.ok, agents: r.agents, mail: r.mail, tasks: r.tasks, notes: r.notes, skill_use: r.skillUse, messages: r.messages, done_today: r.done_today, unknown_senders: r.unknown_senders }).replace(/</g, "\\u003c")}</script>
<script type="module" src="/admin-office.js?v=6"></script>`;
}

// Small Dropolis summary for the status page (dropolis-db through DROPOLIS_DB, online count through DROPOLIS).
async function dropolisSummary(env) {
  if (!env.DROPOLIS_DB) return null;
  const today = new Date().toISOString().slice(0, 10);
  const d7 = new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10);
  // Test accounts (users.is_test = 1) are not counted.
  const r = await env.DROPOLIS_DB.prepare(`select (select count(*) from users where is_test = 0) as users, (select count(*) from users where created_at >= ? and is_test = 0) as new7,
    (select count(*) from daily_active where day = ? and user_id in (select id from users where is_test = 0)) as today,
    (select count(distinct user_id) from daily_active where day >= ? and user_id in (select id from users where is_test = 0)) as active7,
    (select max(received_at) from event_batches where user_id in (select id from users where is_test = 0)) as last`).bind(d7, today, d7).first();
  let online = null;
  try { if (env.DROPOLIS) online = (await (await env.DROPOLIS.fetch("https://dropolis-api.promovote.com/v1/online")).json()).online; } catch { /* veri yok */ }
  return { ...r, online };
}

async function statusPage(env) {
  const today = new Date().toISOString().slice(0, 10);
  const chip = (lv, t) => `<span class="chip chip-${lv}">${esc(t)}</span>`;
  const row = (l, v) => `<div class="st-row"><span>${esc(l)}</span><b class="st-v">${v}</b></div>`;
  const card = (title, href, lv, label, rows, note = "") => `<section class="st-card"><div class="st-head"><h2>${esc(title)}</h2>${chip(lv, label)}</div>${rows.join("")}${note ? `<p class="st-note">${note}</p>` : ""}<div class="st-head" style="margin:12px 0 0;justify-content:flex-end"><a href="${href}">Ayrıntılar ›</a></div></section>`;
  const safe = (pr) => pr.catch(() => null);
  const app = env.APPDB;
  const uaEnd = new Date(); uaEnd.setUTCHours(0, 0, 0, 0);
  const uaIso = (d) => d.toISOString().slice(0, 19) + "Z";
  const uaNow = new Date(); uaNow.setUTCMinutes(0, 0, 0); // last 7 days including today, like the Unity Ads page
  const [site, wl, xs, store, he, heS, pol, dov, dro, rq, ad, ua, lp] = await Promise.all([
    safe(env.DB.prepare("SELECT COUNT(DISTINCT visitor) v FROM visits WHERE day = ?").bind(today).first()),
    safe(env.DB.prepare("SELECT COUNT(*) n, SUM(substr(created_at, 1, 10) = ?) t, (SELECT COUNT(*) FROM duel_picks WHERE day >= date('now', '-6 days')) dp, (SELECT COUNT(DISTINCT visitor) FROM duel_picks WHERE day >= date('now', '-6 days')) dv FROM waitlist").bind(today).first()),
    app ? safe(app.prepare("SELECT (SELECT max(posted_at) FROM social_posts WHERE status = 'posted') last, (SELECT min(scheduled_at) FROM social_posts WHERE status = 'queued') next, (SELECT max(scheduled_at) FROM social_posts WHERE status = 'queued') until, (SELECT count(*) FROM social_posts WHERE status = 'queued') queued, (SELECT count(*) FROM social_posts WHERE status = 'failed' AND scheduled_at > datetime('now', '-3 days')) failed").first()) : null,
    app ? safe(app.prepare("SELECT (SELECT ran_at FROM job_runs WHERE name = 'store_stats') ran, (SELECT ran_at FROM job_runs WHERE name = 'store_stats_note') note, (SELECT sum(value) FROM metrics_daily WHERE product_id = 'promovote' AND metric IN ('downloads', 'installs') AND date >= date('now', '-7 days')) dl").first()) : null,
    safe(heOps(env, 7)), safe(heStats(env)), safe(productFeed(env, "poleris", "feed=ops&days=7", 300)), safe(productFeed(env, "lovelet", "feed=ops&days=7", 300)), safe(dropolisSummary(env)),
    safe(reviewApi(env, "GET", "/v1/admin/review")),
    app ? safe(app.prepare(`SELECT count(*) n, count(DISTINCT viewer_key) v FROM duel_picks WHERE day >= date('now', '-6 days') AND viewer_key NOT IN (${NOT_PEOPLE})`).first()) : null,
    safe(unityStats(env, `fields=revenue_sum,view_count&scale=all&start=${uaIso(new Date(uaEnd.getTime() - 6 * 864e5))}&end=${uaIso(uaNow)}`)),
    safe(levelPlayStats(env, `startDate=${uaIso(new Date(uaEnd.getTime() - 6 * 864e5)).slice(0, 10)}&endDate=${uaIso(uaEnd).slice(0, 10)}&metrics=revenue,impressions&breakdowns=date`)),
  ]);
  const when = (iso) => (iso ? esc(nyTime(iso)) : '<span class="dim">yok</span>');
  const cards = [];

  // PromoVote: site + waitlist + X + store reports
  {
    const daysLeft = xs?.until ? Math.floor((Date.parse(xs.until) - Date.now()) / 864e5) : null;
    const problems = [];
    if (!xs) problems.push("X verisi okunamadı.");
    else if (!xs.queued) problems.push("X sırası boş, yeni post çıkmıyor.");
    else if (daysLeft !== null && daysLeft < 3) problems.push(`X sırası ${daysLeft} gün içinde bitiyor.`);
    if (xs?.failed) problems.push(`Son 3 günde ${xs.failed} X postu gönderilemedi.`);
    const waiting = rq?.ok ? (rq.data.items || []).length : null;
    if (waiting) problems.push(`${waiting} creator videosu onay bekliyor. Onay kuyruğuna bak.`);
    const sn = splitStoreNote(store?.note);
    const note = [sn.warn ? `Mağaza raporu notu: ${esc(sn.warn)}` : "", sn.quiet.length ? `<span class="dim">${esc(quietLine(sn.quiet))}</span>` : ""].filter(Boolean).join("<br>");
    const lv = problems.length ? (xs && !xs.queued ? "r" : "y") : "g";
    cards.push(card("PromoVote", "/admin/bekleme", lv, lv === "g" ? "Çalışıyor" : "Dikkat", [
      row("Onay bekleyen video", waiting === null ? '<span class="dim">okunamadı</span>' : waiting ? `<a href="/admin/onay" style="color:#facc15">${waiting} video</a>` : "0"),
      row("Bugün siteye gelen", site ? fnum(site.v) ?? 0 : '<span class="dim">okunamadı</span>'),
      row("Bekleme listesi", wl ? `${fnum(wl.n) ?? 0} kişi${wl.t ? ` (bugün +${wl.t})` : ""}` : '<span class="dim">okunamadı</span>'),
      row("Düello seçimi, site (7 gün)", wl ? `${fnum(wl.dp) ?? 0} seçim, ${fnum(wl.dv) ?? 0} kişi` : '<span class="dim">okunamadı</span>'),
      row("Düello seçimi, uygulama (7 gün)", ad ? `${fnum(ad.n) ?? 0} seçim, ${fnum(ad.v) ?? 0} kişi` : '<span class="dim">okunamadı</span>'),
      row("Son X postu", when(xs?.last)),
      row("Sıradaki X postu", when(xs?.next)),
      row("X sırası", xs ? `${xs.queued} post${daysLeft !== null ? `, ${daysLeft} gün yeter` : ""}` : '<span class="dim">okunamadı</span>'),
      row("Uygulama indirme (7 gün)", store?.dl !== null && store?.dl !== undefined ? fnum(store.dl) : '<span class="dim">henüz yok</span>'),
      row("Mağaza raporları son okuma", when(store?.ran)),
    ], [...problems.map(esc), note].filter(Boolean).join("<br>")));
  }

  // Hauling Empire: game feed + store feed
  {
    const ops = he?.ok ? he.data : null;
    const missing = ops ? opsMissing(ops) : [];
    const lv = !ops ? "r" : missing.length || (ops.status?.ok === false && !(Array.isArray(ops.status.failed) && ops.status.failed.every((f) => f === "stale"))) ? "y" : "g";
    const label = !ops ? "Bağlantı yok" : lv === "y" ? "Eksik veri" : "Çalışıyor";
    const online = ops?.now ? fnum(ops.now.players_online_5min ?? ops.now.users_online_5min) : null;
    const notes = [];
    if (!ops) notes.push(feedWhy(he, "Hauling Empire", "HE_STATS_KEY"));
    if (missing.length) notes.push(`Oyun tarafı henüz göndermiyor: <b>${missing.map(esc).join(", ")}</b>. Hauling Empire masaüstüne "yeni alanları canlıya al" de.`);
    if (heS && !heS.ok) notes.push("Mağaza verisi şu an alınamıyor.");
    cards.push(card("Hauling Empire", "/admin/hauling-empire/oyun", lv, label, [
      row("Oyun verisi", ops ? chip("g", "geliyor") : chip("r", "gelmiyor")),
      row("Son güncelleme", when(ops?.generated_at)),
      row("Şu an oyunda", online === null || online === undefined ? '<span class="dim">veri yok</span>' : `${online}${Array.isArray(ops?.players?.online_now) ? ` <span class="dim">(${(() => { const c = Object.fromEntries(REGION_ORDER.map((k) => [k, 0])); ops.players.online_now.forEach((p) => { const k = regionKey(p.region); c[k] = (c[k] || 0) + 1; }); return Object.entries(c).map(([k, v]) => `${regionLabel(k)} ${v}`).join(", "); })()})</span>` : ""}`),
      row("Oyuncu listesi", ops ? (Array.isArray(ops.players?.recent_7d) ? `${players7(ops.players)} oyuncu (7 gün)` : '<span class="dim">gelmiyor</span>') : '<span class="dim">-</span>'),
      row("Mağaza verisi", heS?.ok ? chip("g", "geliyor") : chip("r", "gelmiyor")),
      row("Reklam geliri (7 gün)", lp?.ok ? `${dollars(lp.rows.reduce((a, r) => a + (Number(r.revenue) || 0), 0))}, ${Math.round(lp.rows.reduce((a, r) => a + (Number(r.impressions) || 0), 0))} gösterim <span class="dim">(LevelPlay)</span>` : ua?.ok ? `${dollars(ua.rows.reduce((a, r) => a + (Number(r.revenue_sum) || 0), 0))}, ${Math.round(ua.rows.reduce((a, r) => a + (Number(r.view_count) || 0), 0))} gösterim` : ua?.reason === "no_key" ? '<span class="dim">bağlı değil</span>' : chip("r", "gelmiyor")),
    ], (he?.staleMin != null ? [`Canlı veri şu an gelmedi, ${he.staleMin} dk önceki veri gösteriliyor. Neden: ${feedWhy(he, "Hauling Empire", "HE_STATS_KEY")}`, ...notes] : notes).join("<br>")));
  }

  // Poleris: app feed
  {
    const ops = pol?.ok ? pol.data : null;
    const missing = ops ? opsMissing(ops, ["players", "sales.by_product_30d", "sales.test_purchases_30d"]) : [];
    const lv = !ops ? "r" : missing.length || (ops.status?.ok === false && !(Array.isArray(ops.status.failed) && ops.status.failed.every((f) => f === "stale"))) ? "y" : "g";
    const last = Array.isArray(ops?.days) ? ops.days.filter((x) => !x.partial).sort((a, b) => (a.date < b.date ? 1 : -1))[0] : null;
    cards.push(card("Poleris", "/admin/poleris/uygulama", lv, !ops ? "Bağlantı yok" : lv === "y" ? "Eksik veri" : "Çalışıyor", [
      row("Uygulama verisi", ops ? chip("g", "geliyor") : chip("r", "gelmiyor")),
      row("Son güncelleme", when(ops?.generated_at)),
      row("Son biten gün aktif (iOS + Android)", last ? (fnum(last.dau_ios) || 0) + (fnum(last.dau_android) || 0) : '<span class="dim">veri yok</span>'),
      row("Son biten gün yükleme", last && fnum(last.installs) !== null ? fnum(last.installs) : '<span class="dim">veri yok</span>'),
    ], !ops ? feedWhy(pol, "Poleris", "POLERIS_STATS_KEY") : [pol.staleMin != null ? `Canlı veri şu an gelmedi, ${pol.staleMin} dk önceki veri gösteriliyor. Neden: ${feedWhy(pol, "Poleris", "POLERIS_STATS_KEY")}` : "", missing.length ? `Poleris tarafı henüz göndermiyor: <b>${missing.map(esc).join(", ")}</b>.` : ""].filter(Boolean).join("<br>")));
  }

  // Dovelet: its own app feed (founder 2026-11-14: Dovelet and Dropolis were missing on this page).
  {
    const ops = dov?.ok ? dov.data : null;
    const lv = !ops ? (dov?.reason === "no_key" ? "y" : "r") : ops.status?.ok === false && !(Array.isArray(ops.status.failed) && ops.status.failed.every((f) => f === "stale")) ? "y" : "g";
    const last = Array.isArray(ops?.days) ? ops.days.filter((x) => !x.partial).sort((a, b) => (a.date < b.date ? 1 : -1))[0] : null;
    cards.push(card("Dovelet", "/admin/lovelet/uygulama", lv, !ops ? (dov?.reason === "no_key" ? "Bağlı değil" : "Bağlantı yok") : lv === "y" ? "Eksik veri" : "Çalışıyor", [
      row("Uygulama verisi", ops ? chip("g", "geliyor") : chip(dov?.reason === "no_key" ? "y" : "r", "gelmiyor")),
      row("Son güncelleme", when(ops?.generated_at)),
      row("Son biten gün aktif (iOS + Android)", last ? (fnum(last.dau_ios) || 0) + (fnum(last.dau_android) || 0) : '<span class="dim">veri yok</span>'),
      row("Son biten gün yeni hesap", last && fnum(last.new_accounts) !== null ? fnum(last.new_accounts) : '<span class="dim">veri yok</span>'),
    ], !ops ? (dov?.reason === "no_key" ? "Dovelet için bağlantı anahtarı girilmemiş. Girilince veriler gelir." : feedWhy(dov, "Dovelet", "LOVELET_STATS_KEY")) : dov.staleMin != null ? `Canlı veri şu an gelmedi, ${dov.staleMin} dk önceki veri gösteriliyor.` : ""));
  }

  // Dropolis: its own database (dropolis-db) and the online count from dropolis-api.
  {
    const d = dro;
    const lv = !d ? "r" : "g";
    cards.push(card("Dropolis", "/admin/dropolis/oyun", lv, !d ? "Bağlantı yok" : "Çalışıyor", [
      row("Şu an oyunda", d?.online == null ? '<span class="dim">veri yok</span>' : fnum(d.online)),
      row("Bugün oynayan", d ? fnum(d.today) ?? 0 : '<span class="dim">-</span>'),
      row("Son 7 gün oynayan", d ? fnum(d.active7) ?? 0 : '<span class="dim">-</span>'),
      row("Yeni oyuncu (7 gün)", d ? fnum(d.new7) ?? 0 : '<span class="dim">-</span>'),
      row("Toplam oyuncu", d ? fnum(d.users) ?? 0 : '<span class="dim">-</span>'),
      row("Son veri", when(d?.last)),
    ], !d ? "Dropolis veritabanı okunamadı." : ""));
  }

  // Store reviews: one card for all apps (founder request 2026-11-09).
  if (app) {
    const since = new Date(Date.now() - 7 * 864e5).toISOString();
    const rv = await safe(app.prepare("SELECT product_id p, COUNT(*) n, AVG(rating) avg, SUM(reviewed_at >= ?) n7, SUM(rating <= 2 AND reviewed_at >= ?) low7 FROM store_reviews GROUP BY product_id").bind(since, since).all());
    const by = Object.fromEntries((rv?.results || []).map((r) => [r.p, r]));
    const low = (rv?.results || []).reduce((a, r) => a + (Number(r.low7) || 0), 0);
    const lv = !rv ? "y" : low ? "y" : "g";
    cards.push(card("Mağaza yorumları", "/admin/yorumlar?p=haulingempire", lv, !rv ? "Henüz yok" : low ? "Kötü yorum var" : "İyi", REVIEW_PRODUCTS.map(([k, n]) => {
      const r = by[k];
      return row(n, r ? `<a href="/admin/yorumlar?p=${k}" style="color:inherit">${Number(r.avg).toFixed(1)} ★ (${r.n})${r.n7 ? `, 7 günde +${r.n7}` : ""}${r.low7 ? ` <span style="color:#facc15">${r.low7} kötü</span>` : ""}</a>` : '<span class="dim">yorum yok</span>');
    }), !rv ? "Yorumlar henüz toplanmadı. İlk toplama birkaç saat içinde yapılır." : low ? `Son 7 günde ${low} tane 1 veya 2 yıldızlı yorum geldi. Okuyup mağaza panelinden cevap ver.` : ""));
  }

  return `<div class="top"><h1>Ayrıntılı durum</h1></div>
<p class="countries" style="margin-top:-12px">Yeşil: çalışıyor. Sarı: çalışıyor ama bir şey eksik. Kırmızı: veri gelmiyor. Ayrıntı için kartın altındaki linke bas.</p>
<div class="st-grid">${cards.join("")}</div>`;
}

// Chain race (founder decisions 2026-12-08): totals, top chains, open cheat flags and the 14 day funnel from
// GET /v1/admin/chains on the API (read only). Works before the race opens; before the migration it says so.
const FUNNEL = [["chain_start", "Zincir kuruldu"], ["chain_invite", "Davet linki yapıldı"], ["chain_invite_share", "Davet paylaşıldı"], ["chain_invite_open", "Davet linki açıldı"], ["chain_join", "Davetle katıldı"], ["chain_request", "Katılma isteği"], ["chain_open", "Zincir ekranı açıldı"], ["chain_tree_view", "Dal ekranı açıldı"]];
const FLAG_TR = { fast_branch: "5 koltuk 10 dakikada doldu", same_device: "Aynı telefon zincirde ikinci kez", herd_calls: "Toplu tahmin (aynı saat, aynı tanıtım)" };
async function chainsPage(env, url) {
  const r = await reviewApi(env, "GET", "/v1/admin/chains");
  const flash = url?.searchParams.get("ok") === "rename" ? '<div class="st-note" style="margin-bottom:16px">Zincirin adı sıfırlandı.</div>' : url?.searchParams.get("err") ? `<div class="warnbar">İşlem yapılamadı (${esc(url.searchParams.get("err"))}).</div>` : "";
  const head = '<div class="top"><h1>Zincir yarışı</h1></div><p class="countries" style="margin-top:-12px">Yarış kapalıyken de görünür. Bayraklı kişi sayımdan düşer, kimse silinmez. Bildirilen kötü bir zincir adını "Adı sıfırla" ile değiştir; bildirimler moderasyon kuyruğunda [chain] etiketiyle durur.</p>' + flash;
  if (!r.ok) return head + `<p class="empty">${r.reason === "no_key" ? "PromoVote sunucusunun bağlantı anahtarı girilmemiş." : "Veri şu an okunamadı. Biraz sonra tekrar dene."}</p>`;
  const d = r.data;
  if (!d.ready) return head + `<p class="empty">Veritabanı tabloları henüz yok (göç dosyası canlıya uygulanmadı). Yarış anahtarı: ${d.on ? "açık" : "kapalı"}.</p>`;
  const T = d.totals || {}, n = (x) => Number(x || 0).toLocaleString("tr-TR");
  const totals = `<section class="st-card"><div class="st-head"><h2>Toplam</h2><span class="chip ${d.on ? "chip-g" : "chip-y"}">${d.on ? "Yarış açık" : "Yarış kapalı"}</span></div>
    <div class="st-row"><span>Zincir</span><b class="st-v">${n(T.chains)}</b></div><div class="st-row"><span>Katılan</span><b class="st-v">${n(T.members)}</b></div>
    <div class="st-row"><span>Sayılan</span><b class="st-v">${n(T.counted)}</b></div><div class="st-row"><span>Canlı</span><b class="st-v">${n(T.live)}</b></div>
    <div class="st-row"><span>İncelemede</span><b class="st-v">${n(T.review)}</b></div></section>`;
  const top = `<section class="st-card"><div class="st-head"><h2>İlk 20 zincir</h2></div>${(d.top || []).length ? (d.top || []).map((c, i) => `<div class="st-row"><span>${i + 1}. ${esc(c.name)}</span><b class="st-v">${n(c.live)} canlı <span class="dim">/ ${n(c.members)}${c.review ? `, ${n(c.review)} incelemede` : ""}</span> <form method="post" action="/admin/zincir/${esc(c.id)}/rename" style="display:inline" onsubmit="return confirm('Bu zincirin adı sıfırlansın mı?')"><button class="chip chip-n" type="submit">Adı sıfırla</button></form></b></div>`).join("") : '<p class="empty">Henüz zincir yok.</p>'}</section>`;
  const flags = `<section class="st-card"><div class="st-head"><h2>Açık bayraklar</h2></div>${(d.flags || []).length ? (d.flags || []).map((f) => { const k = String(f.reason || "").split(":")[0]; return `<div class="st-row"><span>${esc(f.chain)}${f.handle ? ` <span class="dim">@${esc(f.handle)}</span>` : ""}</span><b class="st-v">${esc(FLAG_TR[k] || k)} <span class="dim">${esc(nyTime(f.created_at))}</span></b></div>`; }).join("") : '<p class="empty">Bayrak yok.</p>'}</section>`;
  const sum = {}; for (const f of d.funnel || []) sum[f.name] = (sum[f.name] || 0) + Number(f.n || 0);
  const funnel = `<section class="st-card"><div class="st-head"><h2>Son 14 gün</h2></div>${FUNNEL.map(([k, label]) => `<div class="st-row"><span>${label}</span><b class="st-v">${n(sum[k])}</b></div>`).join("")}<p class="dim" style="margin-top:8px">Kişi başına günde bir sayılır.</p></section>`;
  return head + totals + top + flags + funnel + (d.hiddenTest > 0 ? `<p class="dim">${n(d.hiddenTest)} test zinciri gizlendi.</p>` : "");
}

// Review queue (founder decision 2026-10-16): creator uploads wait here until the founder approves or rejects them.
// Reads and writes go to the API Worker with the shared secret ADMIN_API_TOKEN; this Worker never writes promovote-db.
const API_BASE = "https://api.promovote.com"; // API_BASE_URL (var) overrides it only in local tests
async function reviewApi(env, method, path, body) {
  if (!env.ADMIN_API_TOKEN) return { ok: false, reason: "no_key" };
  try {
    const res = await fetch((env.API_BASE_URL || API_BASE) + path, { method, headers: { "X-Admin-Token": env.ADMIN_API_TOKEN, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(8000) });
    const data = await res.json().catch(() => ({}));
    return res.ok ? { ok: true, data } : { ok: false, reason: data?.error?.code || "http_" + res.status };
  } catch { return { ok: false, reason: "fetch_failed" }; }
}
const REJECT_REASONS = [
  ["guidelines", "Kurallara uymuyor"], ["quality", "Görüntü veya ses kalitesi düşük"], ["rights", "Video ona ait görünmüyor"],
  ["misleading", "Yanıltıcı içerik"], ["adult", "Yetişkin veya yasak içerik"], ["link", "Link sorunlu"],
];
async function reviewPage(env, url) {
  const r = await reviewApi(env, "GET", "/v1/admin/review");
  const done = url.searchParams.get("ok");
  const flash = done === "approve" ? '<div class="st-note" style="background:rgba(74,222,128,.12);color:#86efac;margin-bottom:16px">Onaylandı, promo yayında.</div>'
    : done === "reject" ? '<div class="st-note" style="margin-bottom:16px">Reddedildi. Creator nedenini uygulamada görecek.</div>'
    : url.searchParams.get("err") ? `<div class="warnbar">İşlem yapılamadı (${esc(url.searchParams.get("err"))}). Tekrar dene.</div>` : "";
  const head = `<div class="top"><h1>Onay kuyruğu</h1></div><p class="countries" style="margin-top:-12px">Creator'ların yüklediği videolar burada bekler. İzle, sonra onayla ya da reddet. Onaylanan promo hemen yayına girer.</p>${flash}`;
  if (!r.ok) return head + `<p class="empty">${r.reason === "no_key" ? "PromoVote sunucusunun bağlantı anahtarı girilmemiş." : "Kuyruk şu an okunamadı. Biraz sonra tekrar dene."}</p>`;
  const items = r.data.items || [];
  if (!items.length) return head + '<p class="empty">Bekleyen video yok. Yeni yükleme gelince burada görünür.</p>';
  const cta = { app_store: "App Store", google_play: "Google Play", steam: "Steam", itch: "itch.io", shop: "Mağaza", etsy: "Etsy", watch: "İzle", watch_live: "Canlı yayın", website: "Web sitesi", notify: "Haber ver" };
  const cards = items.map((it) => `<section class="st-card rv">
  <div class="rv-grid">
    <video class="rv-video" src="${esc(it.mp4_url || "")}"${it.poster_url ? ` poster="${esc(it.poster_url)}"` : ""} controls playsinline preload="metadata"></video>
    <div>
      <div class="st-head"><h2>${esc(it.title)}</h2><span class="chip chip-y">İncelemede</span></div>
      <p style="margin:0 0 10px;color:var(--muted)">${it.description ? esc(it.description) : '<span class="dim">Açıklama yok</span>'}</p>
      <div class="st-row"><span>Creator</span><b class="st-v">${esc(it.display_name)} <span class="dim">@${esc(it.handle)}</span></b></div>
      <div class="st-row"><span>Süre</span><b class="st-v">${Math.round((it.duration_ms || 0) / 1000)} sn</b></div>
      <div class="st-row"><span>Dil</span><b class="st-v">${esc(String(it.lang || "").toUpperCase())}</b></div>
      <div class="st-row"><span>Ana düğme</span><b class="st-v">${it.cta_kind ? `${esc(cta[it.cta_kind] || it.cta_kind)}${it.cta_url ? ` <a href="${esc(it.cta_url)}" target="_blank" rel="noopener noreferrer">link</a>` : ""}` : '<span class="dim">yok</span>'}</b></div>
      <div class="st-row"><span>Yapay zeka</span><b class="st-v">${it.ai_generated ? "Evet, etiketlenecek" : "Hayır"}</b></div>
      <div class="st-row"><span>Hak onayı</span><b class="st-v">${it.rights_confirmed_at ? "Verdi" : '<span style="color:#f87171">Yok</span>'}</b></div>
      <div class="st-row"><span>Gönderildi</span><b class="st-v">${esc(nyTime(it.submitted_at))}</b></div>
      <form method="post" action="/admin/onay/${esc(it.id)}" class="rv-actions">
        <input type="hidden" name="action" value="approve">
        <button type="submit" class="btn">Onayla ve yayınla</button>
      </form>
      <details class="rv-reject"><summary>Reddet</summary>
        <form method="post" action="/admin/onay/${esc(it.id)}">
          <input type="hidden" name="action" value="reject">
          <label>Neden <select name="code">${REJECT_REASONS.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join("")}</select></label>
          <label>Creator'a not (İngilizce, en çok 280 harf)<textarea name="note" maxlength="280" rows="3" placeholder="Example: Please upload a clip with your own gameplay."></textarea></label>
          <label class="rv-check"><input type="checkbox" name="fix" value="1" checked> Düzeltip tekrar gönderebilsin</label>
          <button type="submit" class="btn btn-ghost">Reddet</button>
        </form>
      </details>
    </div>
  </div>
</section>`).join("");
  return head + `<p class="countries">Bekleyen: <b>${items.length}</b></p><div style="display:grid;gap:14px">${cards}</div>`;
}

async function handleAdmin(request, env, url) {
  if (!env.ADMIN_PASSWORD) return new Response("Not found", { status: 404 });
  if (!isAdmin(request, env)) {
    return new Response("Login required", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="PromoVote admin", charset="UTF-8"', ...ADMIN_HEADERS },
    });
  }
  const path = url.pathname.replace(/\/+$/, "") || "/admin";

  // Every page of this request gets the extra buttons of the menu (secret ADMIN_EXTRA_LINKS, src/admin-links.js).
  const extra = extraLinks(env.ADMIN_EXTRA_LINKS);
  // The number on "Bekleyen" comes from the last summary, only while it is fresh (10 minutes).
  const sum = await savedSummary(), fresh = sum && Date.now() - sum.at < 6e5 ? sum.h?.badge || "" : "";
  const adminPage = (p, title, body, opts) => renderAdminPage(p, title, body, { badge: fresh, ...opts, extra });

  if (path === "/admin/onay") return adminPage(path, "Onay kuyruğu", await reviewPage(env, url));
  if (path === "/admin/zincir") return adminPage(path, "Zincir yarışı", await chainsPage(env, url));
  if (path.startsWith("/admin/zincir/") && path.endsWith("/rename") && request.method === "POST") {
    // A chain name broke the rules (after a report): reset it to "Chain XXXXXX". Same origin forms only.
    if (request.headers.get("Origin") !== "https://promovote.com") return new Response("Forbidden", { status: 403 });
    const id = path.slice("/admin/zincir/".length, -"/rename".length);
    if (!/^[a-f0-9-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
    const r = await reviewApi(env, "POST", `/v1/admin/chains/${id}/rename`);
    if (r.ok) await forgetCounts();
    return Response.redirect(`https://promovote.com/admin/zincir?${r.ok ? "ok=rename" : `err=${encodeURIComponent(r.reason)}`}`, 303);
  }
  if (path.startsWith("/admin/sikayet/") && request.method === "POST") {
    // Closes one report from the app ("looked, no problem" or "something was done"). Same origin forms only.
    if (request.headers.get("Origin") !== "https://promovote.com") return new Response("Forbidden", { status: 403 });
    const id = path.slice("/admin/sikayet/".length), action = (await request.formData().catch(() => null))?.get("action");
    if (!/^[a-f0-9-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
    if (action !== "ok" && action !== "done") return new Response("Bad request", { status: 400 });
    const r = await reviewApi(env, "POST", `/v1/admin/reports/${id}`, { action });
    if (r.ok) await forgetCounts();
    return Response.redirect(`https://promovote.com/admin/bekleyen?${r.ok ? "ok=sikayet" : "err=sikayet"}#sikayet`, 303);
  }
  if (path.startsWith("/admin/onay/") && request.method === "POST") {
    // Same origin forms only (the panel sits behind Cloudflare Access and Basic auth as well).
    if (request.headers.get("Origin") !== "https://promovote.com") return new Response("Forbidden", { status: 403 });
    const id = path.slice("/admin/onay/".length);
    if (!/^[a-f0-9-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
    const f = await request.formData();
    const action = f.get("action") === "approve" ? "approve" : f.get("action") === "reject" ? "reject" : null;
    if (!action) return new Response("Bad request", { status: 400 });
    const r = await reviewApi(env, "POST", `/v1/admin/review/${id}`, action === "approve" ? { action } : { action, code: String(f.get("code") || "guidelines"), note: String(f.get("note") || ""), fixAllowed: f.get("fix") === "1" });
    if (r.ok) await forgetCounts();
    return Response.redirect(`https://promovote.com/admin/onay?${r.ok ? `ok=${action}` : `err=${encodeURIComponent(r.reason)}`}`, 303);
  }

  if (path === "/admin/tiktok" || path.startsWith("/admin/tiktok/")) {
    const r = await handleTiktok(request, env, url, path, { adminPage, ADMIN_HEADERS });
    if (r) return r;
  }

  if (path === "/admin/instagram" || path.startsWith("/admin/instagram/")) {
    const r = await handleInstagram(request, env, url, path, { adminPage, ADMIN_HEADERS });
    if (r) return r;
  }

  // Geri bildirim (in-app feedback, 2026-12-09): src/feedback-admin.js, docs/geri-bildirim.md.
  if (path.startsWith("/admin/geri-bildirim")) {
    const r = await handleFeedbackAdmin(request, env, url, path, { adminPage, ADMIN_HEADERS, reviewApi });
    if (request.method === "POST" && r?.ok) await forgetCounts();
    if (r) return r;
  }

  // The panel's own pages (home, waiting list, app pages, other): src/admin-panel.js. The old status page moved to /admin/durum.
  {
    const r = await handlePanel(request, env, url, path, { adminPage, ADMIN_HEADERS, extra, reviewApi, officeWaiting, fxRates, dayUsd, opsMissing, levelPlayStats, unityStats, realUsersBlock: (e, id) => realUsersBlock(e, id, { reviewApi }) });
    if (r) return r;
  }
  if (path === "/admin/durum") return adminPage(path, "Ayrıntılı durum", await statusPage(env));

  // Gerçek kullanıcı (founder request 2026-12-11): src/real-users.js, docs/gercek-kullanici.md.
  if (path === "/admin/gercek-kullanicilar") {
    const r = await realUsersPage(env, url, { reviewApi });
    return adminPage(r.path, r.title, r.body);
  }

  if (path === "/admin/bekleme" || path === "/admin/export.csv") {
    const { results: rows } = await env.DB.prepare(
      "SELECT id, email, role, link, country, created_at FROM waitlist ORDER BY id DESC"
    ).all();

    if (path === "/admin/export.csv") {
      const cell = (v) => {
        let t = String(v ?? "");
        if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`; // block spreadsheet formula injection
        return `"${t.replace(/"/g, '""')}"`;
      };
      const csv = ["id,email,role,link,country,created_at_utc"]
        .concat(rows.map((r) => [r.id, r.email, r.role, r.link, r.country, r.created_at].map(cell).join(",")))
        .join("\n");
      return new Response(csv, {
        headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="promovote-waitlist.csv"', ...ADMIN_HEADERS },
      });
    }

    const byRole = {};
    const byCountry = {};
    let today = 0;
    const todayStr = new Date().toISOString().slice(0, 10);
    for (const r of rows) {
      byRole[r.role] = (byRole[r.role] || 0) + 1;
      if (r.country) byCountry[r.country] = (byCountry[r.country] || 0) + 1;
      if (String(r.created_at).startsWith(todayStr)) today++;
    }
    const topCountries = Object.entries(byCountry).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const table = rows.length
      ? rows
          .map(
            (r) => `<tr><td>${r.id}</td><td>${esc(r.email)}</td><td><span class="role role-${esc(r.role)}">${esc(ROLE_LABELS[r.role] || r.role)}</span></td><td>${
              r.link ? `<a href="${esc(r.link)}" target="_blank" rel="noopener noreferrer">${esc(r.link.replace(/^https?:\/\//, ""))}</a>` : '<span class="dim">yok</span>'
            }</td><td>${esc(r.country || "")}</td><td class="dim">${esc(nyTime(r.created_at))}</td></tr>`
          )
          .join("")
      : '<tr><td colspan="6" class="dim center">Henüz kayıt yok.</td></tr>';
    return adminPage(path, "Bekleme listesi", `<div class="top"><h1>Bekleme listesi</h1><a class="btn btn-small" href="/admin/export.csv">CSV indir</a></div>
${tilesHtml([["Toplam kayıt", rows.length], ["Bugün", today], ...Object.keys(ROLE_LABELS).map((k) => [ROLE_LABELS[k], byRole[k] || 0])])}
<p class="countries">En çok ülke: ${topCountries.length ? topCountries.map(([c, n]) => `${esc(c)} (${n})`).join(", ") : "henüz yok"}</p>
<div class="tablewrap"><table><thead><tr><th>#</th><th>E-posta</th><th>Rol</th><th>Link</th><th>Ülke</th><th>Tarih (New York)</th></tr></thead><tbody>${table}</tbody></table></div>`);
  }

  if (path === "/admin/visitors") {
    const range = rangeOf(url);
    const since = new Date(Date.now() - (range - 1) * 864e5).toISOString().slice(0, 10);
    // ?s=mia shows miaperatransportation.com (table site_visits); default is promovote.com (table visits).
    const mia = url.searchParams.get("s") === "mia";
    const from = mia ? "site_visits WHERE site = 'mia' AND" : "visits WHERE path NOT LIKE '/links/%/tap/%' AND"; // a tap is not a page view
    const [{ results: daily }, { results: refs }, { results: vCountries }, { results: pages }, linkRows] = await env.DB.batch([
      env.DB.prepare(`SELECT day, COUNT(DISTINCT visitor) v, COUNT(*) pv, SUM(device = 'mobile') m FROM ${from} day >= ? GROUP BY day ORDER BY day DESC`).bind(since),
      env.DB.prepare(`SELECT ref k, COUNT(DISTINCT day || visitor) n FROM ${from} day >= ? AND ref IS NOT NULL GROUP BY ref ORDER BY n DESC LIMIT 10`).bind(since),
      env.DB.prepare(`SELECT country k, COUNT(DISTINCT day || visitor) n FROM ${from} day >= ? AND country IS NOT NULL GROUP BY country ORDER BY n DESC LIMIT 10`).bind(since),
      env.DB.prepare(`SELECT path k, COUNT(*) n FROM ${from} day >= ? GROUP BY path ORDER BY n DESC LIMIT 10`).bind(since),
      env.DB.prepare("SELECT path k, COUNT(DISTINCT day || visitor) n FROM visits WHERE day >= ? AND path LIKE '/links/%' GROUP BY path").bind(since),
    ]);
    const links = mia ? [] : linkStats(linkRows?.results);
    const FROM = { ig: "Instagram", tiktok: "TikTok", x: "X", fb: "Facebook", yt: "YouTube", direct: "Etiketsiz" };
    const linkTable = links.length ? `<h2 style="margin-top:20px">Bağlantı sayfası (promovote.com/links)</h2>
<div class="tablewrap"><table><thead><tr><th>Hangi hesaptan</th><th>Ziyaretçi</th><th>Mağaza düğmesine basan</th><th>Uygulamalar</th></tr></thead><tbody>${links.map((s) => `<tr><td>${esc(FROM[s.from] || s.from)}</td><td>${s.visitors}</td><td>${s.taps}</td><td>${esc(Object.entries(s.apps).map(([a, n]) => `${a} (${n})`).join(", ") || "yok")}</td></tr>`).join("")}</tbody></table></div>
<p class="countries">Bir kişi bir düğmeye günde bir kez sayılır. İndirme sayısı mağaza panellerindedir.</p>` : "";
    const siteTabs = `<div class="tabs" style="border:0;padding:0;margin:0 0 12px">${[["", "promovote.com"], ["mia", "miaperatransportation.com"]].map(([k, l]) => `<a class="tab${(k === "mia") === mia ? " on" : ""}" href="${path}?range=${range}${k ? "&s=" + k : ""}">${l}</a>`).join("")}</div>`;
    const list = (rows) => (rows.length ? rows.map((r) => `${esc(r.k)} (${r.n})`).join(", ") : "henüz yok");
    const visitRows = daily.length
      ? daily.map((d) => `<tr><td>${esc(d.day)}</td><td>${d.v}</td><td>${d.pv}</td><td>${d.m}</td></tr>`).join("")
      : '<tr><td colspan="4" class="dim center">Henüz ziyaret yok.</td></tr>';
    const total = daily.reduce((a, d) => a + d.v, 0);
    return adminPage(path, "Ziyaretçiler", `<div class="top"><h1>Gerçek ziyaretçiler</h1></div>
${siteTabs}${rangePills(path, range, mia ? "&s=mia" : "")}
<p class="countries">Son ${range} gün. Botlar, tarayıcı robotları ve senin admin tarayıcın sayılmaz. Kaynağı gizleyen uygulamalardan (X uygulaması gibi) gelenler "doğrudan" görünür.</p>
${tilesHtml([[`${range} günde ziyaretçi`, total], ["Bugün", daily[0] && daily[0].day === new Date().toISOString().slice(0, 10) ? daily[0].v : 0]])}
<div class="tablewrap"><table><thead><tr><th>Gün (UTC)</th><th>Ziyaretçi</th><th>Sayfa görüntüleme</th><th>Mobil görüntüleme</th></tr></thead><tbody>${visitRows}</tbody></table></div>
<p class="countries" style="margin-top:16px">Nereden geldi: ${list(refs)}<br>Ülkeler: ${list(vCountries)}<br>Sayfalar: ${list(pages)}</p>${linkTable}`);
  }

  if (path === "/admin/x") {
    // Stats are read by the API Worker about 24 h and 72 h after each post.
    if (!env.APPDB) return adminPage(path, "X", '<div class="top"><h1>X paylaşımları</h1></div><p class="empty">Uygulama veritabanı bağlı değil.</p>');
    try {
      const [{ results: xPosts }, { results: xSum }] = await env.APPDB.batch([
        env.APPDB.prepare("SELECT posted_at, body, external_id, impressions, likes, reposts, replies, bookmarks, media_url IS NOT NULL AS video FROM social_posts WHERE status = 'posted' ORDER BY posted_at DESC LIMIT 60"),
        env.APPDB.prepare("SELECT status, COUNT(*) n, MAX(scheduled_at) last FROM social_posts GROUP BY status"),
      ]);
      const sum = Object.fromEntries(xSum.map((r) => [r.status, r]));
      const n = (v) => (v === null || v === undefined ? '<span class="dim">bekliyor</span>' : v);
      const withStats = xPosts.filter((p) => p.impressions !== null);
      const total = (k) => withStats.reduce((a, p) => a + (p[k] || 0), 0);
      const xRows = xPosts.length
        ? xPosts.map((p) => `<tr><td class="dim">${esc(nyTime(p.posted_at))}</td><td style="white-space:normal;min-width:260px">${p.video ? '<span class="role role-developer">video</span> ' : ""}${
            p.external_id ? `<a href="https://x.com/i/status/${esc(p.external_id)}" target="_blank" rel="noopener noreferrer">${esc(String(p.body).slice(0, 90))}</a>` : esc(String(p.body).slice(0, 90))
          }</td><td>${n(p.impressions)}</td><td>${n(p.likes)}</td><td>${n(p.reposts)}</td><td>${n(p.replies)}</td><td>${n(p.bookmarks)}</td></tr>`).join("")
        : '<tr><td colspan="7" class="dim center">Henüz paylaşım yok.</td></tr>';
      return adminPage(path, "X", `<div class="top"><h1>X paylaşımları</h1></div>
<p class="countries">İstatistikler her paylaşımdan yaklaşık 24 ve 72 saat sonra okunur; yeni paylaşımlarda "bekliyor" yazar. Sıradaki son paylaşım: ${esc(String(sum.queued?.last || "yok").slice(0, 10))}.</p>
${tilesHtml([["Paylaşılan", sum.posted?.n || 0], ["Sırada", sum.queued?.n || 0], ["Hata", sum.failed?.n || 0], ["Toplam görüntülenme", total("impressions")], ["Beğeni", total("likes")], ["Repost", total("reposts")]])}
<div class="tablewrap"><table><thead><tr><th>Zaman (New York)</th><th>Paylaşım</th><th>Görüntülenme</th><th>Beğeni</th><th>Repost</th><th>Yanıt</th><th>Kaydetme</th></tr></thead><tbody>${xRows}</tbody></table></div>`);
    } catch (err) {
      console.error("admin_x_error", err?.message);
      return adminPage(path, "X", '<div class="top"><h1>X paylaşımları</h1></div><p class="empty">Veri alınamadı. Biraz sonra tekrar dene.</p>');
    }
  }

  if (path === "/admin/unity-ads") {
    const range = rangeOf(url);
    const lp = await levelPlayPage(env, path, range);
    return adminPage(path, "Reklam geliri", lp.html ?? lp.note + (await unityPage(env, path, range)));
  }

  if (path.startsWith("/admin/office/task/") && path.endsWith("/answer")) {
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: ADMIN_HEADERS });
    const r = await officeTaskAnswer(request, env, url, path.slice("/admin/office/task/".length, -"/answer".length));
    if (r.ok) await forgetCounts();
    return r;
  }
  if (path === "/admin/office/note") return request.method === "POST" ? officeNote(request, env, url) : new Response("Method not allowed", { status: 405, headers: ADMIN_HEADERS });
  if (path === "/admin/office/message") return request.method === "POST" ? officeMessage(request, env, url) : new Response("Method not allowed", { status: 405, headers: ADMIN_HEADERS });
  if (path === "/admin/office/messages.json") {
    const r = await reviewApi(env, "GET", "/v1/admin/office/messages");
    return new Response(JSON.stringify(r.ok ? { ok: true, messages: r.data.messages || [] } : { ok: false, messages: [] }), { headers: { "Content-Type": "application/json; charset=utf-8", ...ADMIN_HEADERS } });
  }
  if (path === "/admin/office") return adminPage(path, "Ofis", await officePage(env));
  // Big view (founder 2026-11-13): only the 3D office and the task board, filling the whole window.
  if (path === "/admin/office/full") return adminPage(path, "Ofis tam ekran", await officePage(env, true), { bare: true });
  if (path === "/admin/office.json") {
    const r = await officeAgents(env);
    return new Response(JSON.stringify(r), { headers: { "Content-Type": "application/json; charset=utf-8", ...ADMIN_HEADERS } });
  }
  if (path === "/admin/yorumlar") {
    const p0 = url.searchParams.get("p");
    const prod = REVIEW_PRODUCTS.some(([k]) => k === p0) ? p0 : "haulingempire";
    return adminPage(`${path}?p=${prod}`, "Mağaza yorumları", await reviewsPage(env, url, prod));
  }
  if (path === "/admin/dropolis/oyun") return adminPage(path, "Dropolis: oyun", await dropolisPage(env));
  if (path === "/admin/lovelet/uygulama") {
    const range = rangeOf(url);
    const r = await productFeed(env, "lovelet", `feed=ops&days=${range}`, 300);
    if (!r.ok) return adminPage(path, "Dovelet: uygulama", `<div class="top"><h1>Dovelet: uygulama</h1></div><p class="empty">${r.reason === "no_key" ? "Dovelet için bağlantı anahtarı girilmemiş. Girilince veriler burada görünür." : esc(feedWhy(r, "Lovelet", "LOVELET_STATS_KEY"))}</p>`);
    return adminPage(path, "Dovelet: uygulama", heOpsPage(path, { ...r.data, _fx: await fxRates(), _totals: await storeTotals(env, "lovelet") }, range, "Dovelet", "uygulama"));
  }

  if (path === "/admin/poleris/uygulama") {
    const range = rangeOf(url);
    const r = await productFeed(env, "poleris", `feed=ops&days=${range}`, 300);
    if (!r.ok) return adminPage(path, "Poleris: uygulama", `<div class="top"><h1>Poleris: uygulama</h1></div><p class="empty">${r.reason === "no_key" ? "Poleris için bağlantı anahtarı girilmemiş." : "Poleris verileri şu an alınamadı. Biraz sonra tekrar dene."}</p>`);
    return adminPage(path, "Poleris: uygulama", heOpsPage(path, { ...r.data, _fx: await fxRates(), _totals: await storeTotals(env, "poleris") }, range, "Poleris", "uygulama"));
  }

  // Hauling Empire reports (founder request 2026-10-30, v2): Claude's written analyses and weekly reports for all
  // players. The page reads them through rapor.json below, which calls Hauling Empire's store-stats function with the
  // server key HE_STATS_KEY (same as the Oyun page). No second sign in; the admin login is enough.
  if (path === "/admin/hauling-empire/rapor.json") {
    const feed = url.searchParams.get("feed"), id = url.searchParams.get("id") || "", week = url.searchParams.get("week") || "";
    const q = feed === "reports" ? "feed=reports"
      : feed === "report" && /^[0-9a-f-]{36}$/i.test(id) ? `feed=report&id=${id}`
      : feed === "weekly" && (!week || /^\d{4}-\d{2}-\d{2}$/.test(week)) ? `feed=weekly${week ? `&week=${week}` : ""}`
      : null;
    if (!q) return Response.json({ ok: false, why: "Geçersiz istek." }, { status: 400, headers: ADMIN_HEADERS });
    const r = await productFeed(env, "haulingempire", q, feed === "weekly" ? 3600 : 300);
    return Response.json(r.ok ? { ok: true, data: r.data } : { ok: false, why: feedWhy(r, "Hauling Empire", "HE_STATS_KEY") }, { status: r.ok ? 200 : 502, headers: ADMIN_HEADERS });
  }
  if (path === "/admin/hauling-empire/rapor") {
    return adminPage(path, "Hauling Empire: raporlar", `<style>
.rp-grid{display:grid;grid-template-columns:minmax(220px,300px) 1fr;gap:20px;align-items:start}
.rp-list{display:grid;gap:8px;position:sticky;top:16px;max-height:calc(100dvh - 32px);overflow:auto}
.rp-item{display:grid;gap:4px;text-align:left;padding:12px 14px;border-radius:14px;background:var(--surface);border:1.5px solid var(--line);color:#fff;font:inherit;cursor:pointer}
.rp-item:hover{border-color:var(--muted)}.rp-item.on{border-color:var(--lime);background:rgba(255,214,10,.06)}.rp-item b{font-size:15px;line-height:1.3}
.rp-tags{display:flex;gap:6px;align-items:center}.rp-head{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap}
.rp-toc{margin:0 0 18px;padding:12px 16px;border-radius:14px;background:var(--surface);border:1px solid var(--line)}.rp-toc summary{cursor:pointer;font-weight:700}
.rp-toc ol{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:6px}.rp-toc a{color:var(--muted);text-decoration:none;font-size:14px}.rp-toc a:hover{color:#fff}
.md{max-width:820px;line-height:1.65;font-size:15px}.md .md-h{scroll-margin-top:16px;margin:28px 0 10px;line-height:1.25}.md h2.md-h{font-size:24px}.md h3.md-h{font-size:19px}.md h4.md-h,.md h5.md-h{font-size:16px}
.md .md-p{margin:0 0 12px;color:#e5e5ea}.md .md-list{margin:0 0 14px;padding-left:22px;display:grid;gap:4px}.md .md-table{margin:6px 0 18px}
.md .md-quote{margin:0 0 14px;padding:10px 14px;border-left:3px solid var(--lime);background:var(--surface);border-radius:0 10px 10px 0;color:#d1d1d6}
.md code{padding:1px 6px;border-radius:6px;background:var(--surface-2);font-size:13px}.md .md-pre{padding:12px;border-radius:10px;background:var(--surface);overflow:auto;font-size:13px}
.md hr{border:0;border-top:1px solid var(--line);margin:22px 0}.md a{color:var(--lime)}
@media (max-width:860px){.rp-grid{grid-template-columns:1fr}.rp-list{position:static;max-height:none}}
@media print{body{background:#fff;color:#000}.no-print,.adminbar,.grps,.subnav,.admin>.top{display:none!important}.rp-grid{display:block}
.md,.md .md-p,.md .md-quote{color:#000}.md .md-quote,.tile,.tablewrap,th{background:#fff!important;border-color:#bbb!important;color:#000}.tile b,.tile span{color:#000}.md a{color:#000}.md .md-h{break-after:avoid}tr,.tile{break-inside:avoid}}
</style><div class="top"><h1>Hauling Empire Raporları</h1></div>
<div id="he-report"><p class="countries">Yükleniyor...</p></div>
<noscript><p class="empty">Bu sayfa için JavaScript gerekir.</p></noscript><script src="/admin-he-report.js?v=4" defer></script>`);
  }
  if (path === "/admin/hauling-empire/oyun") {
    // 2026-11-07 the HE database fell over from heavy live 90 day builds, so this page was capped at 30 days.
    // 2026-11-24 the HE session confirmed analytics.ops_feed_cache holds 7, 30 and 90 day rows (pg_cron ops-feed-cache,
    // about hourly), so the cap is gone. Only ask for days in RANGES (7, 30, 90): any other number skips the cache
    // and runs the heavy live build on the HE database.
    const range = rangeOf(url);
    const r = await heOps(env, range);
    if (!r.ok) return adminPage(path, "Hauling Empire: oyun", `<div class="top"><h1>Hauling Empire: oyun</h1></div><p class="empty">${esc(feedWhy(r, "Hauling Empire", "HE_STATS_KEY"))}</p>`);
    return adminPage(path, "Hauling Empire: oyun", heOpsPage(path, { ...r.data, _fx: await fxRates(), _totals: await storeTotals(env, "haulingempire") }, range));
  }

  if (path === "/admin/app-store" || path === "/admin/google-play") {
    const apple = path === "/admin/app-store";
    const platform = apple ? "ios" : "android";
    const store = apple ? "App Store" : "Google Play";
    const PRODUCTS = pairs();
    const prod = PRODUCTS.some(([k]) => k === url.searchParams.get("p")) ? url.searchParams.get("p") : "haulingempire";
    const range0 = rangeOf(url);
    const products = ""; // the product switch lives in the top navigation now
    // Real users first, then the store report (founder 2026-12-11: "insan mı test mi diye şaşırıyorum").
    // Started first and awaited with the store data, so a slow API never holds the store numbers back.
    const realP = realUsersBlock(env, prod, { reviewApi });
    if (prod !== "haulingempire") {
      const [page, realTop] = await Promise.all([(async () => storeMetricsPage(env, path, prod, PRODUCTS.find(([k]) => k === prod)[1], apple, range0, APPS.find((a) => a.id === prod)?.stats?.type === "ops" ? await productFeed(env, prod, "days=90", 3600) : null))(), realP]);
      return adminPage(`${path}?p=${prod}`, store, products + withRealUsers(page, realTop));
    }
    const [data, opsR, realTop] = await Promise.all([heStats(env), heOps(env, 30), realP]);
    if (!data.ok) {
      const msg = data.reason === "no_key"
        ? "Hauling Empire için bağlantı anahtarı girilmemiş. Girilince veriler burada görünür."
        : feedWhy(data, "Hauling Empire", "HE_STATS_KEY");
      return adminPage(`${path}?p=${prod}`, store, `${products}<div class="top"><h1>${store}: Hauling Empire</h1></div>${realTop}<p class="empty">${esc(msg)}</p>`);
    }
    const SRC = { ok: "güncel", late: "gecikmeli", missing_key: "anahtar yok", error: "hata", unknown: "henüz bağlanmadı" };
    const srcLine = `Kaynaklar: ${apple ? "Apple" : "Google"} ${esc(SRC[data.sources?.[apple ? "apple" : "google"]] || "bilinmiyor")}, oyun sunucusu ${esc(SRC[data.sources?.game_server] || "bilinmiyor")}. Son güncelleme: ${esc(nyTime(data.generated_at))}.`;
    const rows = (Array.isArray(data.rows) ? data.rows : []).filter((r) => r && r.platform === platform && /^\d{4}-\d{2}-\d{2}$/.test(String(r.date))).sort((x, y) => (x.date < y.date ? 1 : -1));
    const num = (v) => (typeof v === "number" && isFinite(v) ? v : null);
    const NA = '<span class="dim">veri henüz yok</span>';
    const show = (v, pct) => { v = num(v); return v === null ? NA : pct ? `%${(v * 100).toFixed(pct === 2 ? 2 : 0)}` : String(Math.round(v * 100) / 100); };
    const range = rangeOf(url);
    const last7 = rows.slice(0, range);
    const sum7 = (k) => { const vals = last7.map((r) => num(r[k])).filter((v) => v !== null); return vals.length ? vals.reduce((a, v) => a + v, 0) : null; };
    const avg7 = (k) => { const vals = last7.map((r) => num(r[k])).filter((v) => v !== null); return vals.length ? vals.reduce((a, v) => a + v, 0) / vals.length : null; };
    const latest = (k) => { for (const r of rows) if (num(r[k]) !== null) return num(r[k]); return null; };
    const tile = (l, v) => [l, v === null ? '<span class="dim" style="font-size:16px">veri henüz yok</span>' : v];
    const tiles = tilesHtml([
      tile(`${range} günde yeni oyuncu`, sum7("new_players")),
      tile(`${range} günde indirme`, sum7("downloads")),
      tile(apple ? `${range} günde sayfa görüntüleme` : `${range} günde mağaza ziyareti`, sum7("store_page_views")),
      tile("Ertesi gün geri gelen (ortalama)", avg7("d1") === null ? null : `%${Math.round(avg7("d1") * 100)}`),
      tile("Puan", latest("rating_avg") === null ? null : `${latest("rating_avg").toFixed(1)} (${latest("ratings_count") ?? 0})`),
      tile("Çökme oranı", latest("crash_rate") === null ? null : `%${(latest("crash_rate") * 100).toFixed(2)}`),
    ]);
    // Simple bar chart of new players, last 30 days (server-drawn SVG, no scripts).
    const series = rows.slice(0, range).reverse();
    const chart = series.length ? `<h2 style="font-size:20px;margin:28px 0 10px">Günlük yeni oyuncu (son ${range} gün)</h2>${dayChart(series.map((r) => ({ d: r.date, parts: [{ v: num(r.new_players) || 0, c: BRAND_A }] })), { aria: "Günlük yeni oyuncu" })}` : "";
    const table = rows.length
      ? rows.slice(0, range).map((r) => `<tr><td>${esc(r.date)}</td><td>${show(r.new_players)}</td><td>${show(r.downloads)}</td><td>${show(r.store_page_views)}</td><td>${show(r.d1, 1)}</td><td>${show(r.d7, 1)}</td><td>${show(r.crash_rate, 2)}</td>${apple ? "" : `<td>${show(r.anr_rate, 2)}</td>`}<td>${show(r.rating_avg)}</td></tr>`).join("")
      : `<tr><td colspan="${apple ? 8 : 9}" class="dim center">Henüz veri yok.</td></tr>`;
    return adminPage(`${path}?p=${prod}`, store, `${products}<div class="top"><h1>${store}: Hauling Empire</h1></div>
${realTop}${STORE_DETAIL_HEAD}
<p class="countries">${srcLine} Sadece biten günler görünür (UTC). Yeni oyuncu 5'ten azsa geri gelme oranı gizlenir.</p>
${rangePills(path, range, "&p=haulingempire")}
${heSalesCard(opsR.ok ? { ...opsR.data, _fx: await fxRates() } : null)}
${tiles}
${chart}
${sourcesSection(rows, range, data.top_search_terms_7d, apple)}
<h2 style="font-size:20px;margin:28px 0 10px">Günlük tablo</h2>
<div class="tablewrap"><table><thead><tr><th>Gün</th><th>Yeni oyuncu</th><th>İndirme</th><th>${apple ? "Sayfa görüntüleme" : "Mağaza ziyareti"}</th><th>Ertesi gün</th><th>7. gün</th><th>Çökme</th>${apple ? "" : "<th>ANR</th>"}<th>Puan</th></tr></thead><tbody>${table}</tbody></table></div>`);
  }

  return adminPage(path, "Bulunamadı", '<div class="top"><h1>Sayfa bulunamadı</h1></div>');
}

// Static assets ignore Range headers, but Safari needs 206 responses to play <video>.
async function serveMedia(request, env) {
  const res = await env.ASSETS.fetch(new Request(request.url, { method: "GET" }));
  if (!res.ok) return res;
  const headers = new Headers(res.headers);
  headers.set("Accept-Ranges", "bytes");
  headers.set("Cache-Control", "public, max-age=604800");
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
  const range = request.headers.get("Range");
  const m = range && /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!m) return new Response(request.method === "HEAD" ? null : res.body, { status: 200, headers });
  const buf = await res.arrayBuffer();
  const size = buf.byteLength;
  let start = m[1] === "" ? size - Number(m[2]) : Number(m[1]);
  let end = m[1] === "" || m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  if (Number.isNaN(start) || start < 0) start = 0;
  if (start > end || start >= size) {
    headers.set("Content-Range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(request.method === "HEAD" ? null : buf.slice(start, end + 1), { status: 206, headers });
}

// Adds the visit counter script to every HTML page served from static assets.
// Chain race rules in the app's 6 languages (2026-12-12). English (/zincir-kurallar.html) is the canonical text; the
// others are static files /zincir-kurallar-<lang>.html. /zincir-kurallar picks one: ?lang=xx first, then the browser's
// Accept-Language (the app opens the page in the in-app browser without ?lang=), else English. Always public.
export const RULES_LANGS = ["en", "es", "tr", "pt", "de", "fr"];
const RULES_CONTENT_LANG = { en: "en", es: "es", tr: "tr", pt: "pt-BR", de: "de", fr: "fr" };
const baseLang = (tag) => String(tag || "").trim().toLowerCase().split(/[-_]/)[0];
export function rulesLang(url, request) {
  const q = baseLang(url.searchParams.get("lang"));
  if (RULES_LANGS.includes(q)) return q;
  const header = (request.headers.get("Accept-Language") || "").slice(0, 512);
  let best = null;
  header.split(",").forEach((part, i) => {
    const [tag, ...params] = part.split(";");
    const l = baseLang(tag);
    if (!RULES_LANGS.includes(l)) return;
    const qp = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
    const w = qp ? Number(qp.slice(2)) : 1;
    if (!(w > 0)) return;
    if (!best || w > best.w || (w === best.w && i < best.i)) best = { l, w, i };
  });
  return best ? best.l : "en";
}
async function serveRules(request, env, url) {
  const lang = rulesLang(url, request);
  const file = lang === "en" ? "/zincir-kurallar" : `/zincir-kurallar-${lang}`;
  let res = await env.ASSETS.fetch(new Request(new URL(file, url), request));
  let served = lang;
  if (res.status === 404 && lang !== "en") { res = await env.ASSETS.fetch(new Request(new URL("/zincir-kurallar", url), request)); served = "en"; }
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) out.headers.set(k, v);
  out.headers.set("Content-Language", RULES_CONTENT_LANG[served]);
  out.headers.append("Vary", "Accept-Language");
  return withCounter(out);
}

// Chain race links on the home page: shown only while CHAINS_ON is "1" (the same switch as the /zincir pages, so
// they never link to a 404). Done here instead of build.py so they follow the switch without a new build.
// (Never export a string from this main module: every named export is read as an entrypoint and the runtime stops.)
const isHome = (url) => url.pathname === "/" || url.pathname === "/index.html";
export function withChainBanner(res, env, url, request) {
  if (!isHome(url)) return res;
  // The home page changes with the switch, so a browser must never keep an old copy by revalidation (a 304 would
  // keep a page without the banner, or one that links to a /zincir that is 404 again). No validators, always ask.
  res.headers.delete("ETag");
  res.headers.delete("Last-Modified");
  res.headers.set("Cache-Control", "no-cache");
  if (env.CHAINS_ON !== "1") return res;
  if (!(res.headers.get("Content-Type") || "").includes("text/html") || res.status !== 200) return res;
  // The home page of 2026-12-14 has its own "Chain race" links in the header and the footer (hidden in the HTML).
  // With the switch on they are shown here; the old floating banner would cover the new headline, so it is no
  // longer added (src/chain-banner.js stays for a page that wants it).
  return new HTMLRewriter().on("[data-chain-link]", { element: (el) => el.removeAttribute("hidden") }).transform(res);
}

// Pages marked <meta name="page-scripts" content="none"> say in their text that they have no scripts, so they are
// served as they are: no visit counter. Only plain text pages of our games use it.
export const noScriptPage = (html) => /<meta name="page-scripts" content="none">/.test(html);

// An iPhone or iPad never sees a Google Play link: taken out of the page before it is sent.
export const isApplePhone = (ua) => /iPhone|iPad|iPod/.test(ua || "");
function withoutPlay(res, request) {
  if (!isApplePhone(request.headers.get("User-Agent")) || !(res.headers.get("Content-Type") || "").includes("text/html")) return res;
  return new HTMLRewriter().on('[data-store="android"], a[href^="https://play.google.com/"]', { element: (el) => el.remove() }).transform(res);
}

function withCounter(res) {
  if (!(res.headers.get("Content-Type") || "").includes("text/html")) return res;
  return new HTMLRewriter()
    .on("head", { element: (el) => el.append('<script src="/v.js" defer></script>', { html: true }) })
    .transform(res);
}

// /z/<code> as people paste it: small letters, a trailing dot, comma, bracket or quote. Returns the clean path, or
// null when it is not an invite path (or the code still does not look like one).
export function cleanInvitePath(path) {
  const m = /^\/z\/([^/]+)\/?$/.exec(path);
  if (!m) return null;
  let code;
  try { code = decodeURIComponent(m[1]); } catch { return null; }
  code = code.replace(/[\s.,;:!?)\]}>'"\u2019\u201d]+$/u, "").toUpperCase();
  return /^[A-Z2-9]{8,16}$/.test(code) ? `/z/${code}` : null;
}
// Head tags for one invite page: the iOS smart app banner with the invite as app-argument, and a link preview.
export function inviteHead(code) {
  const link = `https://promovote.com/z/${code}`;
  return [
    `<meta name="apple-itunes-app" content="app-id=6819894584, app-argument=${link}">`,
    `<link rel="canonical" href="${link}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="PromoVote">`,
    `<meta property="og:title" content="A friend saved you a seat on PromoVote">`,
    `<meta property="og:description" content="Join their chain in the PromoVote chain race. Open the link on your phone.">`,
    `<meta property="og:url" content="${link}">`,
    `<meta property="og:image" content="https://promovote.com/og.png">`,
    `<meta name="twitter:card" content="summary_large_image">`,
  ].join("");
}

// Certificates of the keys Google Play signs the app with (public, Play Console > App signing). Every key in use must be
// here, or Android opens invite links in the browser instead of the app. Old ones stay: installed apps keep them.
const PLAY_CERTS = [
  "89:96:84:29:33:77:B9:76:19:3A:C6:8F:F9:5B:AA:DA:FA:A6:F1:F9:80:20:13:B1:11:D3:61:3C:E5:8F:F7:9F", // before
  "B2:4D:21:AE:1A:CB:F4:33:FB:99:44:AE:91:5F:7A:2C:DA:1A:95:B6:85:DF:77:F9:60:27:E4:A0:6E:69:2C:D6", // in use, classic
  "14:88:A6:73:E8:B5:EF:C3:57:67:18:48:DA:34:49:50:21:48:2F:CB:F5:A0:27:3D:13:21:C7:3C:63:81:07:8D", // in use, post quantum
];
const ASSET_LINKS = [{
  relation: ["delegate_permission/common.handle_all_urls"],
  target: { namespace: "android_app", package_name: "com.miapera.promovote", sha256_cert_fingerprints: PLAY_CERTS },
}];

export default {
  // Daily TikTok drafts (founder 2026-11-17), see src/tiktok.js tiktokCron.
  async scheduled(event, env, ctx) {
    // One cron for both jobs: the account has 5 cron triggers in all and uses them all (2026-12-24). Every 5 minutes:
    // Instagram Reels, one step per run (src/instagram.js). The 21:15 UTC run also does the daily TikTok job.
    const at = new Date(event.scheduledTime ?? NaN);
    if (event.cron !== INSTAGRAM_CRON || (at.getUTCHours() === 21 && at.getUTCMinutes() === 15)) ctx.waitUntil(tiktokCron(env).catch((e) => console.error("tiktok_cron", e?.message)));
    if (event.cron === INSTAGRAM_CRON) ctx.waitUntil(instagramCron(env).catch((e) => console.error("instagram_cron", e?.message)));
  },
  async fetch(request, env) {
    const url = new URL(request.url);

    // developer.promovote.com is the API early access page (founder idea 2026-10-09).
    if (url.hostname === "developer.promovote.com") {
      return Response.redirect("https://promovote.com/developers", 301);
    }
    if (url.hostname === "www.promovote.com") {
      url.hostname = "promovote.com";
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === "/zincir-kurallar" && (request.method === "GET" || request.method === "HEAD")) {
      return serveRules(request, env, url);
    }

    if (url.pathname === "/.well-known/security.txt") {
      // Wrangler does not upload dot folders, so serve the RFC 9116 path from /security.txt.
      const res = await env.ASSETS.fetch(new Request(new URL("/security.txt", url), request));
      return new Response(res.body, { status: res.status, headers: { "Content-Type": "text/plain; charset=utf-8", ...SECURITY_HEADERS } });
    }

    // Android App Links (2026-12-13): lets the app open promovote.com links it declares with autoVerify. Fingerprint is
    // the Play app signing key certificate (public, from Play Console). Served from code: wrangler skips dot folders.
    if (url.pathname === "/.well-known/assetlinks.json") {
      return new Response(JSON.stringify(ASSET_LINKS), { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" } });
    }

    // iOS universal links: shared promo links (promovote.com/?v=slug) open the app when it is installed.
    // Only links with ?v= go to the app; the plain site and every other page stay on the web.
    if (url.pathname === "/.well-known/apple-app-site-association" || url.pathname === "/apple-app-site-association") {
      // Chain race invites (/z/<code>) open the app only once the race is on; the app screen for them ships in the
      // build after 1.0.3 (z/[code].tsx), so the switch goes on with that build.
      const comps = [{ "/": "/", "?": { v: "?*" }, comment: "Shared promo" }];
      if (env.CHAINS_ON === "1") comps.push({ "/": "/z/*", comment: "Chain race invite" });
      const aasa = { applinks: { details: [{ appIDs: ["6WRT42YG28.com.miapera.promovote"], components: comps }] } };
      return new Response(JSON.stringify(aasa), { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" } });
    }

    // Chain race pages stay hidden until the race opens: with the Worker var CHAINS_ON not "1", the race preview
    // and the invite pages answer 404. The rules page (/zincir-kurallar) is always public: App Review opens it from
    // the app (founder decisions 2026-12-08; the race starts the first Monday after app 1.1.0 is out).
    if (env.CHAINS_ON !== "1" && /^\/(zincir(\.html|\.js)?|z(\.html|\.js)?|z\/[^/]*\/?)$/.test(url.pathname)) {
      return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", ...SECURITY_HEADERS } });
    }

    // Invite links as people paste them (2026-12-21): a code in small letters or with a dot, comma or bracket after it
    // moves to the clean address, so the app link and the page both work.
    const zClean = cleanInvitePath(url.pathname);
    if (zClean && zClean !== url.pathname) return Response.redirect(new URL(zClean + url.search, url).toString(), 301);

    // Chain race invite links: /z/<code> is served from /z.html, which reads the code from the path and asks the API.
    // Without the race switched on in the API the page says the invite was not found.
    const zCode = /^\/z\/([A-Z2-9]{8,16})\/?$/.exec(url.pathname);
    if (zCode) {
      // Asked in full, never conditionally: a 304 from the assets has no body to add the banner to, and building a new
      // Response with status 304 throws (CEO review 2026-12-21).
      const h = new Headers(request.headers); h.delete("If-None-Match"); h.delete("If-Modified-Since");
      const res = await env.ASSETS.fetch(new Request(new URL("/z", url), { method: "GET", headers: h }));
      // Safari's smart app banner carries the invite into the app ("Open" passes app-argument), plus a link preview
      // for chats (2026-12-21). The code is [A-Z2-9] only, so it is safe inside the attributes.
      const html = (await res.text()).replace("</head>", inviteHead(zCode[1]) + "</head>");
      const out = new Response(html, { status: res.status, headers: res.headers });
      for (const [k, v] of Object.entries(SECURITY_HEADERS)) out.headers.set(k, v);
      out.headers.set("Cache-Control", "no-store");
      for (const k of ["ETag", "Last-Modified", "Content-Length"]) out.headers.delete(k);
      return withCounter(out);
    }

    // One page with every store link, for our social profiles (src/links.js). Depends on the phone and on ?from=.
    if (/^\/links\/?$/.test(url.pathname) && (request.method === "GET" || request.method === "HEAD")) {
      const html = linksPage(linkSource(url.searchParams.get("from")), deviceOf(request.headers.get("User-Agent")));
      return withCounter(new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-cache", ...SECURITY_HEADERS } }));
    }

    // Creator profiles: /@handle is served from /creators/<handle>.html
    const profile = /^\/@([a-z0-9_]{3,24})\/?$/.exec(url.pathname);
    if (profile) {
      const res = await env.ASSETS.fetch(new Request(new URL(`/creators/${profile[1]}`, url), request));
      const out = new Response(res.body, res);
      for (const [k, v] of Object.entries(SECURITY_HEADERS)) out.headers.set(k, v);
      return withCounter(withoutPlay(out, request));
    }

    // The list of our games for the button inside the games (src/games.js, docs/games-list.md).
    if (url.pathname.startsWith("/games/")) {
      const res = await serveGames(request, env, url);
      if (res) return res;
    }

    if (url.pathname.startsWith("/media/") && (request.method === "GET" || request.method === "HEAD")) {
      return serveMedia(request, env);
    }

    // Per IP limits (security review 2026-10-09): admin login guesses and visit counter padding. A signed in owner has a
    // limit of their own (src/admin-session.js); everything else on /admin stays at 20 a minute.
    const session = url.pathname === "/admin" || url.pathname.startsWith("/admin/") ? await sessionOf(request, env) : null;
    if (session) {
      const { success } = await env.LIMIT_ADMIN.limit({ key: "s:" + session });
      if (!success) return (request.headers.get("Accept") || "").includes("text/html") ? tooMany(request, url, ADMIN_HEADERS) : new Response("Too many requests", { status: 429, headers: { "Retry-After": "60" } });
    } else if (env.LIMIT && (url.pathname === "/admin" || url.pathname.startsWith("/admin/") || url.pathname === "/api/v" || url.pathname === "/api/sv" || url.pathname === "/api/duel")) {
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      const { success } = await env.LIMIT.limit({ key: (url.pathname.startsWith("/api/") ? url.pathname.slice(5, 6) + ":" : "a:") + ip });
      if (!success && url.pathname.startsWith("/admin") && (request.headers.get("Accept") || "").includes("text/html")) return tooMany(request, url, ADMIN_HEADERS);
      if (!success) return new Response("Too many requests", { status: 429, headers: { "Retry-After": "60" } });
    }
    if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) {
      const r = await handleAdmin(request, env, url), cookie = !session && isAdmin(request, env) ? await newSession(env) : null;
      if (!cookie) return r;
      const out = new Response(r.body, r); // a copy: headers of a redirect or a cached answer cannot be changed
      out.headers.append("Set-Cookie", cookie);
      return out;
    }

    if (url.pathname === "/api/sv") {
      try {
        return await handleSiteVisit(request, env);
      } catch (err) {
        console.error("site_visit_error", err?.message);
        return new Response(null, { status: 204 });
      }
    }
    if (url.pathname === "/api/v") {
      try {
        return await handleVisit(request, env);
      } catch (err) {
        console.error("visit_error", err?.message);
        return new Response(null, { status: 204 });
      }
    }

    if (url.pathname === "/api/duel") {
      try {
        return await handleDuel(request, env);
      } catch (err) {
        console.error("duel_error", err?.message);
        return new Response(null, { status: 204 });
      }
    }

    if (url.pathname === "/api/waitlist") {
      try {
        return await handleWaitlist(request, env);
      } catch (err) {
        console.error("waitlist_error", err?.message);
        return json({ ok: false, error: "server_error" }, 500);
      }
    }

    // The home page is asked for in full (no 304 from the assets), because the chain race banner depends on CHAINS_ON.
    let assetReq = request;
    if (isHome(url) && (request.headers.has("If-None-Match") || request.headers.has("If-Modified-Since"))) {
      const h = new Headers(request.headers); h.delete("If-None-Match"); h.delete("If-Modified-Since");
      assetReq = new Request(request, { headers: h });
    }
    const res = await env.ASSETS.fetch(assetReq);
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) out.headers.set(k, v);
    if (/^\/[a-z0-9]+\/(privacy|support)(\.html)?\/?$/.test(url.pathname) && out.status === 200 && request.method === "GET") {
      const html = await out.text();
      const page = new Response(html, out);
      return noScriptPage(html) ? withoutPlay(page, request) : withCounter(page);
    }
    return withCounter(withChainBanner(out, env, url, request));
  },
};
