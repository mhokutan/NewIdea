// Gerçek kullanıcı (founder request 2026-12-11): "admin panelinde uygulamaları indiren kişileri gösteren tabloları
// sadece gerçek insanları sayacak şekilde yapalım; insan mı test mi diye şaşırıyorum". Docs: docs/gercek-kullanici.md.
// Every app gets two clearly separate blocks:
//  A) Mağaza indirmeleri: Apple units and Google Play acquisitions from promovote-db metrics_daily (APPDB), as is.
//  B) Gerçek kullanıcı (shown first): new real accounts and people who came on 2 or more different days, without test
//     accounts, store review accounts, our own accounts and devices, and versions not in the store yet. What is left
//     out is shown in a grey row and never added to a total.
// Sources for B: PromoVote through the API (GET /v1/admin/real-users, ADMIN_API_TOKEN, store versions from the var
// RELEASED_VERSIONS), Dropolis straight from dropolis-db (DROPOLIS_DB, users.is_test, daily_active), Hauling Empire,
// Poleris and Dovelet through their own read only endpoint once it exists (URL var + key secret, shared contract).
// Only counts ever reach the page; every value is checked to be a number and every text is escaped.

export const REAL_PRODUCTS = [
  ["promovote", "PromoVote"],
  ["haulingempire", "Hauling Empire"],
  ["poleris", "Poleris"],
  ["lovelet", "Dovelet"],
  ["dropolis", "Dropolis"],
];
// Contract endpoints of the other apps: URL as a Worker var, key as a Worker secret (Authorization: Bearer).
export const REAL_FEEDS = {
  haulingempire: { url: "HE_REAL_URL", key: "HE_REAL_KEY" },
  poleris: { url: "POLERIS_REAL_URL", key: "POLERIS_REAL_KEY" },
  lovelet: { url: "DOVELET_REAL_URL", key: "DOVELET_REAL_KEY" },
};
const NO_APPLE = new Set(["dropolis"]); // Dropolis is on Google Play only

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const dayAgo = (n, now = Date.now()) => new Date(now - n * 864e5).toISOString().slice(0, 10);
// A count from a feed: a whole number 0 or more, else null ("veri yok"). Never text.
export const count = (v) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : null);
const nyDate = (iso, withTime = true) => {
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(String(iso || "")) ? iso + "T12:00:00Z" : iso || "");
  if (isNaN(d)) return null;
  return new Intl.DateTimeFormat("tr-TR", { timeZone: "America/New_York", day: "numeric", month: "short", year: "numeric", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}) }).format(d);
};

// The contract answer, checked: only known fields, only numbers, at most 12 extra numbers with plain keys.
export function cleanContract(d) {
  if (!d || typeof d !== "object") return null;
  const asOf = typeof d.as_of === "string" && !isNaN(new Date(d.as_of)) ? new Date(d.as_of).toISOString() : null;
  const ex = d.excluded && typeof d.excluded === "object" ? d.excluded : {};
  const extra = {};
  if (d.extra && typeof d.extra === "object") {
    for (const [k, v] of Object.entries(d.extra).slice(0, 12)) if (/^[a-z0-9_]{1,40}$/.test(k) && count(v) !== null) extra[k] = count(v);
  }
  return {
    as_of: asOf,
    new_real_7d: count(d.new_real_7d), new_real_30d: count(d.new_real_30d),
    active2_7d: count(d.active2_7d), active2_30d: count(d.active2_30d),
    extra,
    excluded: { test: count(ex.test), review: count(ex.review), internal: count(ex.internal), unreleased: count(ex.unreleased) },
  };
}

// Dropolis: straight from dropolis-db. Test players (users.is_test = 1, migration 0003) are left out; activity is
// daily_active (one row per player per UTC day). Dropolis has no review account, no list of our own accounts and no
// app version on its activity rows, so those three are not measured (null), only the test players.
export async function dropolisRealUsers(db, now = Date.now()) {
  const d7 = dayAgo(6, now), d30 = dayAgo(29, now);
  const act = (since) => `(select count(*) from (select a.user_id from daily_active a join users u on u.id = a.user_id where u.is_test = 0 and a.day >= '${since}' group by a.user_id having count(*) >= 2))`;
  const r = await db.prepare(`select
      (select count(*) from users where is_test = 0 and created_at >= ?1) as new7,
      (select count(*) from users where is_test = 0 and created_at >= ?2) as new30,
      ${act(d7)} as act7, ${act(d30)} as act30,
      (select count(distinct a.user_id) from daily_active a join users u on u.id = a.user_id where u.is_test = 0 and a.day >= ?2) as mau,
      (select count(*) from users u where u.is_test = 1 and (u.created_at >= ?2 or exists (select 1 from daily_active a where a.user_id = u.id and a.day >= ?2))) as tests`).bind(d7, d30).first();
  return {
    as_of: new Date(now).toISOString(),
    new_real_7d: r.new7 || 0, new_real_30d: r.new30 || 0, active2_7d: r.act7 || 0, active2_30d: r.act30 || 0,
    extra: { active_30d: r.mau || 0 },
    excluded: { test: r.tests || 0, review: null, internal: null, unreleased: null },
  };
}

// Another app's endpoint (same contract). Optional: a missing URL or key shows "bağlanmadı", a failure never breaks
// the page. Answers are cached for 15 minutes so admin views never hammer the app's server.
async function feedRealUsers(env, prod) {
  const f = REAL_FEEDS[prod];
  const url = env[f.url], key = env[f.key];
  if (!url || !key) return { ok: false, reason: "not_connected", missing: [!url && f.url, !key && f.key].filter(Boolean) };
  let u;
  try { u = new URL(url); } catch { return { ok: false, reason: "bad_url" }; }
  if (u.protocol !== "https:") return { ok: false, reason: "bad_url" };
  const cache = globalThis.caches?.default;
  // The cache key follows the address, so a changed address never shows the old endpoint's numbers.
  const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(u.href)))].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
  const ck = new Request(`https://promovote.com/__cache/real-users-v1-${prod}-${h}`);
  try { const hit = cache && (await cache.match(ck)); if (hit) return { ok: true, data: cleanContract(await hit.json()) }; } catch { /* no cache */ }
  try {
    const res = await fetch(u.href, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return { ok: false, reason: "http_" + res.status };
    const text = await res.text();
    if (text.length > 100000) return { ok: false, reason: "too_big" };
    const data = cleanContract(JSON.parse(text));
    if (!data) return { ok: false, reason: "bad_answer" };
    try { if (cache) await cache.put(ck, new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json", "Cache-Control": "max-age=900" } })); } catch { /* no cache */ }
    return { ok: true, data };
  } catch { return { ok: false, reason: "fetch_failed" }; }
}

// Real users of one app, never throws.
export async function realUsersFor(env, prod, { reviewApi } = {}) {
  try {
    if (prod === "promovote") {
      const released = String(env.RELEASED_VERSIONS || "").split(",").map((x) => x.trim()).filter((x) => /^\d{1,3}(\.\d{1,3}){1,3}$/.test(x));
      const r = await reviewApi(env, "GET", `/v1/admin/real-users?released=${encodeURIComponent(released.join(","))}`);
      if (!r.ok) return { ok: false, reason: r.reason === "no_key" ? "no_admin_token" : r.reason };
      const data = cleanContract(r.data);
      return data ? { ok: true, data, released } : { ok: false, reason: "bad_answer" };
    }
    if (prod === "dropolis") {
      if (!env.DROPOLIS_DB) return { ok: false, reason: "no_db" };
      return { ok: true, data: await dropolisRealUsers(env.DROPOLIS_DB) };
    }
    return await feedRealUsers(env, prod);
  } catch (e) {
    console.error("real_users", prod, e?.message);
    return { ok: false, reason: "failed" };
  }
}

// Store downloads from metrics_daily: Apple first time downloads (units) and Google Play installs (acquisitions).
export async function storeDownloads(env, prod, now = Date.now()) {
  if (!env.APPDB) return null;
  try {
    const { results } = await env.APPDB.prepare(`SELECT source, MAX(date) AS last, SUM(CASE WHEN date >= ?2 THEN value ELSE 0 END) AS d7, SUM(CASE WHEN date >= ?3 THEN value ELSE 0 END) AS d30
      FROM metrics_daily WHERE product_id = ?1 AND ((source = 'app_store' AND metric = 'downloads') OR (source = 'google_play' AND metric = 'installs')) GROUP BY source`).bind(prod, dayAgo(6, now), dayAgo(29, now)).all();
    const one = (s) => { const r = results.find((x) => x.source === s); return r ? { d7: count(r.d7) ?? 0, d30: count(r.d30) ?? 0, last: r.last } : null; };
    return { apple: one("app_store"), play: one("google_play") };
  } catch { return null; }
}

const WHY = {
  not_connected: (prod, r) => `bağlanmadı. ${esc(REAL_PRODUCTS.find(([k]) => k === prod)[1])} ekibi gerçek kullanıcı ucunu kurup ${r.missing.map(esc).join(" ve ")} bu Worker'a girilince burada görünür (sözleşme: docs/gercek-kullanici.md).`,
  not_ready: () => "PromoVote veritabanı güncellemesi (migration 0043) henüz uygulanmadı. Uygulanınca sayılar burada görünür.",
  no_admin_token: () => "API anahtarı (ADMIN_API_TOKEN) bu Worker'da yok.",
  no_db: () => "Dropolis veritabanı bağlı değil.",
  bad_url: () => "Uç adresi geçerli bir https adresi değil.",
  fetch_failed: () => "Uca 8 saniyede ulaşılamadı ya da cevap bozuk geldi.",
  too_big: () => "Cevap çok büyük geldi.",
  bad_answer: () => "Cevap sözleşmeye uymuyor.",
};
const whyText = (prod, r) => (WHY[r.reason] ? WHY[r.reason](prod, r) : /^http_\d+$/.test(r.reason || "") ? `Uç hata verdi (kod ${esc(r.reason.slice(5))}).` : "Veri şu an alınamıyor.");

const EXTRA_LABELS = {
  new_scouts_30d: "yeni kaşif (30 gün)", new_creators_30d: "yeni üretici (30 gün)", active2_accounts_30d: "2+ gün gelen hesaplı (30 gün)",
  active2_guests_30d: "2+ gün gelen misafir cihaz (30 gün)", active_30d: "30 günde en az 1 gün gelen",
};
const num = (v) => (v === null || v === undefined ? '<span class="dim" style="font-size:16px">veri yok</span>' : String(v));
const tile = (label, v, note = "") => `<div class="tile"><b>${num(v)}</b><span>${esc(label)}</span>${note ? `<small class="dim" style="display:block;margin-top:4px">${esc(note)}</small>` : ""}</div>`;

export const RU_CSS = `<style>
.ru-card{padding:20px;border-radius:18px;background:var(--surface);border:1px solid var(--line);margin:0 0 18px}
.ru-card h2{font:700 22px var(--display);margin:0 0 14px}.ru-card h3{font-size:16px;margin:18px 0 10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.ru-tag{padding:2px 9px;border-radius:99px;font-size:12px;font-weight:700;background:rgba(74,222,128,.12);color:#4ade80}.ru-tag.store{background:var(--surface-2);color:var(--muted)}
.ru-card .tiles{margin-bottom:8px}.ru-card .tile{background:var(--surface-2)}
.ru-ex{display:flex;gap:6px 16px;flex-wrap:wrap;padding:10px 14px;border-radius:12px;background:var(--surface-2);color:var(--dim);font-size:13px;margin:6px 0 0;filter:grayscale(1)}
.ru-ex b{color:var(--muted);font-weight:600}.ru-note{color:var(--muted);font-size:13px;line-height:1.5;margin:6px 0 0}.ru-off{color:var(--muted);line-height:1.6;margin:0}
</style>`;

// One app: real users first (the default view), then store downloads, each with its source and date.
export function realUsersCard(prod, ru, dl, { heading = true } = {}) {
  const name = REAL_PRODUCTS.find(([k]) => k === prod)[1];
  let real;
  if (!ru.ok) real = `<p class="ru-off">${whyText(prod, ru)}</p>`;
  else {
    const d = ru.data, ex = d.excluded;
    const extra = Object.entries(d.extra || {}).filter(([k]) => EXTRA_LABELS[k]).map(([k, v]) => `${esc(v)} ${esc(EXTRA_LABELS[k])}`).join(", ");
    const exItem = (label, v) => `<span>${esc(label)}: <b>${v === null ? "ölçülmüyor" : esc(v)}</b></span>`;
    const asOf = d.as_of ? nyDate(d.as_of) : null;
    real = `<div class="tiles">${tile("Yeni gerçek hesap, 7 gün", d.new_real_7d)}${tile("Yeni gerçek hesap, 30 gün", d.new_real_30d)}${tile("2 ya da daha çok gün gelen, 7 gün", d.active2_7d)}${tile("2 ya da daha çok gün gelen, 30 gün", d.active2_30d)}</div>
<div class="ru-ex" role="note" aria-label="Sayılmayanlar"><span>Sayılmayanlar (son 30 gün, her hesap ya da cihaz bir kez, toplamlara eklenmedi):</span>${exItem("Test", ex.test)}${exItem("Mağaza inceleme", ex.review)}${exItem("Bizim hesap ve cihazlar", ex.internal)}${exItem("Yayınlanmamış sürüm", ex.unreleased)}</div>
<p class="ru-note">${asOf ? `Hesaplandı: ${esc(asOf)} (New York).` : ""} Günler UTC, 7 gün bugün dahil.${extra ? ` Ayrıca: ${extra}.` : ""}${prod === "promovote" ? ` Yayınlanmış sürümler: ${ru.released?.length ? esc(ru.released.join(", ")) : "liste yok, sürüm filtresi kapalı"} (RELEASED_VERSIONS). Misafir cihaz sonra hesap açarsa iki ayrı kişi gibi sayılabilir.` : ""}${prod === "dropolis" ? " Kaynak: Dropolis veritabanı, test oyuncuları (is_test) hariç." : ""}</p>`;
  }
  const store = (label, s, src) => s ? tile(`${label}, 7 gün`, s.d7) + tile(`${label}, 30 gün`, s.d30, s.last ? `son veri günü ${nyDate(s.last, false) || s.last}` : "") : tile(label, null, src);
  const dlHtml = dl === null
    ? '<p class="ru-off">Mağaza verisi okunamadı.</p>'
    : `<div class="tiles">${NO_APPLE.has(prod) ? "" : store("Apple indirme", dl.apple, "Apple raporu yok")}${store("Google Play edinme", dl.play, "Google raporu yok")}</div>
<p class="ru-note">Kaynak: mağaza raporları (Apple günlük satış raporu "units", Google Play aylık "installs" dosyası), 1 ile 4 gün gecikmeli. Apple sayısına TestFlight ve inceleme kurulumları girmez. Google Play sayısına test kanalından (kapalı veya iç test) kuran testçiler girebilir. Mağaza indirmesi kişi değil, kurulumdur.</p>`;
  return `<section class="ru-card" aria-label="${esc(name)}">${heading ? `<h2>${esc(name)}</h2>` : ""}
<h3>Gerçek kullanıcı <span class="ru-tag">varsayılan</span></h3>${real}
<h3>Mağaza indirmeleri <span class="ru-tag store">mağaza raporu</span></h3>${dlHtml}</section>`;
}

// /admin/gercek-kullanicilar (all apps, in Durum) and /admin/gercek-kullanicilar?p=<app> (in each product group).
export async function realUsersPage(env, url, { reviewApi }) {
  const p = url.searchParams.get("p");
  const prod = REAL_PRODUCTS.some(([k]) => k === p) ? p : null;
  const list = prod ? REAL_PRODUCTS.filter(([k]) => k === prod) : REAL_PRODUCTS;
  const cards = await Promise.all(list.map(async ([k]) => {
    const [ru, dl] = await Promise.all([realUsersFor(env, k, { reviewApi }), storeDownloads(env, k)]);
    return realUsersCard(k, ru, dl);
  }));
  const title = prod ? `Gerçek kullanıcılar: ${list[0][1]}` : "Gerçek kullanıcılar";
  return {
    path: prod ? `/admin/gercek-kullanicilar?p=${prod}` : "/admin/gercek-kullanicilar",
    title,
    body: `${RU_CSS}<div class="top"><h1>${esc(title)}</h1></div>
<p class="countries">Üstteki "Gerçek kullanıcı" sadece gerçek insanları sayar: test hesapları ve cihazları, mağaza inceleme hesabı, bizim kendi hesaplarımız ve cihazlarımız, mağazaya çıkmamış sürümler sayılmaz. Sayılmayanlar gri satırda ayrıca yazar, hiçbir toplama eklenmez. Alttaki "Mağaza indirmeleri" Apple ve Google raporlarındaki sayılardır, kişi değil kurulumdur. Sayfaya sadece sayılar gelir, kişisel bilgi gelmez.</p>
${cards.join("")}`,
  };
}

// The same card on the store pages (App Store and Google Play), above the store tables.
export async function realUsersBlock(env, prod, { reviewApi }) {
  if (!REAL_PRODUCTS.some(([k]) => k === prod)) return "";
  const [ru, dl] = await Promise.all([realUsersFor(env, prod, { reviewApi }), storeDownloads(env, prod)]);
  return RU_CSS + realUsersCard(prod, ru, dl, { heading: false });
}
