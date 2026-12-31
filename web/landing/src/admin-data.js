// Readers of the admin panel. Every source is asked once per request (memo), all at the same time, and no reader
// throws: a source that fails gives { ok: false } and only its own part of the page says so. Read only.
import { APPS, liveApps } from "./admin-apps.js";
import { NOT_PEOPLE, addDays, num, nyDay, storeLast, timeOf, yesterday, newer } from "./admin-calc.js";
import { feedWhy, productFeed } from "./admin-feeds.js";

const CACHE = (name) => new Request(`https://promovote.com/__cache/panel-v2-${name}`);
const SHORT = ["ofis", "video", "mesaj", "zincir", "sikayet"];
// Counts of the API pages are kept 60 s for the summary only; the work pages themselves always read fresh.
async function short(name, fn) {
  const c = globalThis.caches?.default;
  try { const hit = await c?.match(CACHE(name)); if (hit) return await hit.json(); } catch { /* no cache */ }
  const v = await fn();
  if (v?.ok) try { await c?.put(CACHE(name), new Response(JSON.stringify(v), { headers: { "Content-Type": "application/json", "Cache-Control": "max-age=60" } })); } catch { /* no cache */ }
  return v;
}
// After the owner approved, answered or closed something: the next summary must not show it as waiting.
export async function forgetCounts() {
  const c = globalThis.caches?.default;
  if (c) await Promise.all([...SHORT, "ozet"].map((n) => c.delete(CACHE(n)).catch(() => false)));
}
export async function savedSummary() {
  try { const hit = await globalThis.caches?.default?.match(CACHE("ozet")); return hit ? await hit.json() : null; } catch { return null; }
}
// Holds finished HTML with totals only: no player names, no message or review text.
export async function saveSummary(o) {
  try { await globalThis.caches?.default?.put(CACHE("ozet"), new Response(JSON.stringify(o), { headers: { "Content-Type": "application/json", "Cache-Control": "max-age=86400" } })); } catch { /* no cache */ }
}

const released = (env) => String(env.RELEASED_VERSIONS || "").split(",").map((x) => x.trim()).filter((x) => /^\d{1,3}(\.\d{1,3}){1,3}$/.test(x));

// People online now per game map, counts only. A list cut at 200 or absent gives nothing: half a split would mislead.
const REGIONS = { tr: "Türkiye", eu: "Avrupa", us: "ABD", usa: "ABD", sam: "Güney Amerika" };
export function regionsNow(list) {
  if (!Array.isArray(list) || !list.length || list.length >= 200) return null;
  const c = {}; for (const p of list) { const k = REGIONS[String(p?.region || "").trim().toLowerCase()] || "Bilinmiyor"; c[k] = (c[k] || 0) + 1; }
  return Object.entries(c).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "tr"));
}

// ---------- the three readers, one shape ----------
// { ok, reason, why, staleMin, at, days: [{ d, partial, active, fresh, usd, approx, units, refunds }], now, health, failed, raw }
export async function readOps(env, app, days, deps, apps) {
  const r = await productFeed(env, app.id, `feed=ops&days=${days}`, 300, apps);
  if (!r.ok) return { ok: false, reason: r.reason, why: feedWhy(r, app.name, app.stats.key), days: [] };
  const o = r.data && typeof r.data === "object" ? r.data : {};
  const fx = app.stats.money === "usd" && o.sales ? await deps.fxRates().catch(() => null) : null;
  const sales = new Map((Array.isArray(o.sales?.days) ? o.sales.days : []).map((x) => [x.date, x]));
  const plus = (a, b) => (num(a) === null && num(b) === null ? null : (num(a) || 0) + (num(b) || 0));
  const out = (Array.isArray(o.days) ? o.days : []).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(String(x?.date))).map((x) => {
    const s = sales.get(x.date), units = s ? plus(s.apple_count, s.google_count) : null;
    let usd = null, approx = false, by = null;
    if (s && app.stats.money === "usd") { const a = deps.dayUsd(s, "apple", fx), g = deps.dayUsd(s, "google", fx); if (plus(s.apple_usd, s.google_usd) !== null || a.v || g.v) { usd = a.v + g.v; approx = a.approx || g.approx; by = { apple: a.v, google: g.v, appleN: num(s.apple_count) || 0, googleN: num(s.google_count) || 0 }; } }
    return { d: x.date, partial: !!x.partial, active: plus(x.dau_ios, x.dau_android), fresh: num(x[app.stats.isNew]), usd, approx, by, units, refunds: num(s?.refunds_usd), session: num(x.avg_session_min) };
  }).sort((a, b) => (a.d < b.d ? -1 : 1));
  const st = o.status || {};
  const failed = [...(st.ok === false && Array.isArray(st.failed) ? st.failed.filter((f) => f !== "stale").map((f) => (typeof f === "string" ? f : "bilinmeyen")) : []), ...deps.opsMissing(o, app.stats.skip || [])];
  return { ok: true, reason: r.reason, staleMin: r.staleMin ?? null, at: o.generated_at || null, days: out, now: num(o.now?.players_online_5min ?? o.now?.users_online_5min), regions: regionsNow(o.players?.online_now),
    health: o.health && typeof o.health === "object" ? o.health : {}, failed: [...new Set(failed)], reportsOpen: num(o.online?.reports_open), cheatOpen: num(o.online?.cheat_flags_open), subs: num(o.sales?.subscriptions_30d?.active_now), products: Array.isArray(o.sales?.by_product_30d) ? o.sales.by_product_30d : null };
}

// Days from our own database: a day without a row is a real 0, but only since the first row ever.
const fill = (from, to, first, make) => { const out = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(first && d >= first ? make(d) : { d, active: null, fresh: null, usd: null, units: null }); return out; };

export async function readDropolis(env, days, now = Date.now()) {
  const db = env.DROPOLIS_DB;
  if (!db) return { ok: false, reason: "no_db", why: "Dropolis veritabanı bağlı değil", days: [] };
  const today = new Date(now).toISOString().slice(0, 10), from = addDays(today, -days);
  try {
    const [act, neu, first] = (await db.batch([
      db.prepare("select a.day d, count(distinct a.user_id) n from daily_active a join users u on u.id = a.user_id where u.is_test = 0 and a.day >= ? group by a.day").bind(from),
      db.prepare("select substr(created_at, 1, 10) d, count(*) n from users where is_test = 0 and created_at >= ? group by 1").bind(from),
      db.prepare("select (select min(day) from daily_active) d, (select max(received_at) from event_batches) last"),
    ])).map((x) => x.results);
    // Real sales only: granted, not sandbox, not a restore, not a test account, plus the totals kept from deleted accounts.
    let sales = null;
    try {
      sales = (await db.prepare(`select d, sum(n) n, sum(usd) usd, sum(noprice) noprice from (
        select substr(p.created_at, 1, 10) d, count(*) n, sum(coalesce(p.price_usd, 0)) usd, sum(p.price_usd is null) noprice from purchases p join users u on u.id = p.user_id
          where p.status = 'granted' and p.sandbox = 0 and p.restored = 0 and u.is_test = 0 and p.created_at >= ?1 group by 1
        union all select day, sum(purchases), sum(usd), 0 from purchase_deleted_totals where sandbox = 0 and is_test = 0 and day >= ?1 group by 1) group by d`).bind(from).all()).results;
    } catch (e) { console.error("panel_dropolis_sales", e?.message); }
    const A = new Map(act.map((r) => [r.d, r.n])), N = new Map(neu.map((r) => [r.d, r.n])), S = new Map((sales || []).map((r) => [r.d, r]));
    let online = null;
    try { if (env.DROPOLIS) online = num((await (await env.DROPOLIS.fetch(new Request("https://dropolis-api.promovote.com/v1/online", { signal: AbortSignal.timeout(5000) }))).json()).online); } catch { /* not measured */ }
    return { ok: true, staleMin: null, at: first[0]?.last || null, now: online, health: {}, failed: sales ? [] : ["satışlar"],
      days: fill(from, today, first[0]?.d, (d) => ({ d, partial: d === today, active: A.get(d) || 0, fresh: N.get(d) || 0, usd: sales ? S.get(d)?.usd || 0 : null, approx: !!S.get(d)?.noprice, units: sales ? S.get(d)?.n || 0 : null })) };
  } catch (e) { console.error("panel_dropolis", e?.message); return { ok: false, reason: "failed", why: "Dropolis veritabanı okunamadı", days: [] }; }
}

// PromoVote: accounts or devices of people that opened a released version (no test, store review or own ones). viewer_key never leaves the database query.
export async function readPromovote(env, days, units, now = Date.now()) {
  const db = env.APPDB;
  if (!db) return { ok: false, reason: "no_db", why: "PromoVote veritabanı bağlı değil", days: [] };
  const today = new Date(now).toISOString().slice(0, 10), from = addDays(today, -days), vs = released(env);
  try {
    const filter = vs.length ? ` and app_version in (${vs.map(() => "?").join(",")})` : "";
    const [act, first, others] = (await db.batch([
      db.prepare(`select day d, count(distinct viewer_key) n from app_events where is_test = 0 and viewer_key not in (${NOT_PEOPLE}) and day >= ?${filter} group by day`).bind(from, ...vs),
      db.prepare("select min(day) d, max(created_at) last from app_events"),
      db.prepare(`select app_version v, count(distinct viewer_key) n from app_events where is_test = 0 and viewer_key not in (${NOT_PEOPLE}) and day >= ? and app_version is not null group by 1`).bind(addDays(today, -7)),
    ])).map((x) => x.results);
    const A = new Map(act.map((r) => [r.d, r.n])), top = vs.reduce((a, b) => (!a || newer(b, a) ? b : a), null);
    // A newer version than the released list is used by several devices: maybe the list (RELEASED_VERSIONS) is old.
    const missing = top ? others.filter((r) => /^\d+(\.\d+){1,3}$/.test(r.v) && !vs.includes(r.v) && newer(r.v, top) && r.n >= 3).sort((a, b) => b.n - a.n)[0] || null : null;
    return { ok: true, staleMin: null, at: first[0]?.last || null, now: null, health: {}, failed: [], version: missing,
      days: fill(from, today, first[0]?.d, (d) => ({ d, partial: d === today, active: A.get(d) || 0, fresh: null, usd: null, units: units?.get(d) ?? null })) };
  } catch (e) { console.error("panel_promovote", e?.message); return { ok: false, reason: "failed", why: "PromoVote veritabanı okunamadı", days: [] }; }
}

// ---------- everything one page needs ----------
export function sources(env, deps, { now = Date.now(), apps = APPS, storeDays = 20, fresh = false } = {}) {
  const memo = new Map();
  const once = (k, fn) => { if (!memo.has(k)) memo.set(k, Promise.resolve().then(fn).catch((e) => { console.error("panel_source", k, e?.message); return { ok: false, reason: "failed" }; })); return memo.get(k); };
  const db = env.APPDB;
  const S = {
    env, deps, apps, now, yest: yesterday(now), today: nyDay(now),
    // Store report rows of all apps in one query.
    store: () => once("store", async () => {
      if (!db) return { ok: false, reason: "no_db", rows: [] };
      const { results } = await db.prepare("SELECT product_id, source, date, metric, value FROM metrics_daily WHERE date >= ? AND ((source = 'app_store' AND metric IN ('downloads', 'iap_units')) OR (source = 'google_play' AND metric IN ('installs', 'crashes', 'rating_avg')))").bind(addDays(S.today, -storeDays)).all();
      return { ok: true, rows: results };
    }),
    // Store state and version, one row per app and store. Before migration 0052 there is no table: nothing is claimed.
    storeInfo: () => once("storeInfo", async () => { if (!db) return { ok: false }; const { results } = await db.prepare("SELECT product_id p, store s, live_version live, next_version next, next_state state, checked_at at FROM store_info").all(); return { ok: true, rows: results }; }),
    downloads: async (app) => { const r = await S.store(); return r.ok ? storeLast(app, r.rows.filter((x) => x.metric === "downloads" || x.metric === "installs")) : null; },
    // Everything the panel has on record for one app, up to the last day all stores reported ("from": first day on record).
    dlTotal: async (app, plan) => {
      const st = plan.ok.filter((x) => x.app.id === app.id).map((x) => (x.k === "apple" ? "app_store" : "google_play"));
      if (!st.length) return null;
      const { results } = await db.prepare("SELECT source s, SUM(value) v, MIN(date) a, COUNT(*) n FROM metrics_daily WHERE product_id = ?1 AND date <= ?2 AND ((source = 'app_store' AND metric = 'downloads') OR (source = 'google_play' AND metric = 'installs')) GROUP BY source").bind(app.id, plan.end).all();
      const r = results.filter((x) => st.includes(x.s));
      return r.length ? { v: r.reduce((t, x) => t + x.v, 0), from: r.map((x) => x.a).sort()[0], gaps: r.some((x) => x.n < (timeOf(plan.end) - timeOf(x.a)) / 864e5 + 1) } : null;
    },
    stats: (app, days = 30) => once(`stats:${app.id}:${days}`, async () => {
      if (!app.live || !app.stats) return { ok: false, reason: "none", why: "Henüz veri yok. Bu uygulama daha sayı göndermiyor.", days: [] };
      if (app.stats.type === "ops") return readOps(env, app, days, deps, apps);
      if (app.stats.type === "dropolis") return readDropolis(env, days, now);
      if (app.stats.type === "promovote") {
        const st = await S.store(), units = st.ok ? new Map(st.rows.filter((x) => x.product_id === app.id && x.metric === "iap_units").map((x) => [x.date, x.value])) : null;
        return readPromovote(env, days, units, now);
      }
      return { ok: false, reason: "unknown_type", why: "Bilinmeyen kaynak türü", days: [] };
    }),
    jobs: () => once("jobs", async () => { if (!db) return { ok: false }; const { results } = await db.prepare("SELECT name, ran_at FROM job_runs WHERE name = 'store_stats' OR name = 'store_stats_note' OR name LIKE 'reviews_%'").all(); return { ok: true, by: Object.fromEntries(results.map((r) => [r.name, r.ran_at])) }; }),
    x: () => once("x", async () => (db ? { ok: true, ...(await db.prepare("SELECT (SELECT count(*) FROM social_posts WHERE status = 'queued') queued, (SELECT max(scheduled_at) FROM social_posts WHERE status = 'queued') until, (SELECT max(posted_at) FROM social_posts WHERE status = 'posted') last, (SELECT count(*) FROM social_posts WHERE status = 'failed' AND scheduled_at > datetime('now', '-3 days')) failed, (SELECT count(*) FROM social_posts WHERE status = 'failed' AND error LIKE '402%' AND scheduled_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 days')) paid_out").first()) } : { ok: false })),
    site: () => once("site", async () => ({ ok: true, ...(await env.DB.prepare("SELECT (SELECT COUNT(DISTINCT visitor) FROM visits WHERE day = ?1) v, (SELECT COUNT(*) FROM waitlist) w").bind(S.yest).first()) })),
    // A review waits when it has a text and no answer. Star only reviews are not work.
    reviews: () => once("reviews", async () => { if (!db) return { ok: false }; const { results } = await db.prepare("SELECT product_id p, store s, COUNT(*) n, MIN(reviewed_at) old, SUM(rating <= 2) low FROM store_reviews WHERE (reply IS NULL OR reply = '') AND body IS NOT NULL AND body <> '' GROUP BY 1, 2").all(); return { ok: true, rows: results.filter((r) => { const a = apps.find((x) => x.id === r.p); return a?.live && a.stores[r.s === "app_store" ? "apple" : "google"]; }) }; }),
    ratings: () => once("ratings", async () => { if (!db) return { ok: false }; const { results } = await db.prepare("SELECT product_id p, store s, COUNT(*) n, AVG(rating) avg FROM store_reviews GROUP BY 1, 2").all(); return { ok: true, rows: results }; }),
    // Reports from the app, without who sent them. Only reports of real people count as waiting; the store review and
    // our own test accounts are listed apart.
    reportItems: () => once("reports", async () => { const r = await deps.reviewApi(env, "GET", "/v1/admin/reports"); if (!r.ok || !Array.isArray(r.data?.items)) return { ok: false }; const items = r.data.items, people = items.filter((i) => i.sender === "person"); return { ok: true, items, n: people.length, urgent: people.filter((i) => i.urgent).length }; }),
    reports: () => once("sikayet", () => (fresh ? (_, fn) => fn() : short)("sikayet", async () => { const r = await S.reportItems(); return r.ok ? { ok: true, n: r.n, urgent: r.urgent } : r; })),
    videos: () => once("video", () => short("video", async () => { const r = await deps.reviewApi(env, "GET", "/v1/admin/review"); return r.ok ? { ok: true, n: (r.data.items || []).length } : r; })),
    // The cards themselves, always read now. With "fresh" (page "Bekleyen") the count uses this same answer: one call.
    officeItems: () => once("kartlar", () => deps.officeWaiting(env)),
    office: () => once("ofis", () => (fresh ? (_, fn) => fn() : short)("ofis", async () => { const l = await S.officeItems(); return l.ok ? { ok: true, projects: l.items.map((t) => projectName(t.project)) } : l; })),
    chains: () => once("zincir", () => short("zincir", async () => { const r = await deps.reviewApi(env, "GET", "/v1/admin/chains"); return r.ok ? { ok: true, n: r.data.ready ? (r.data.flags || []).length : 0 } : r; })),
    messages: () => once("mesaj", () => short("mesaj", async () => {
      const out = {}, bad = [];
      await Promise.all(liveApps(apps).filter((a) => a.feedback).map(async (a) => {
        const r = a.feedback === "dropolis" ? await deps.dropolisApi(env, "GET", "/v1/admin/feedback?status=new&limit=200") : await deps.reviewApi(env, "GET", "/v1/admin/feedback?status=new&page=1");
        if (!r.ok) { if (!r.notLive) bad.push(a.name); else if (r.reason !== "http_404") bad.push(a.name); return; }
        // Test accounts are not work for the owner.
        out[a.id] = a.feedback === "dropolis" ? (r.data.items || []).filter((x) => x.is_test !== 1).length : num(r.data.counts?.new) ?? num(r.data.total) ?? 0;
      }));
      return bad.length ? { ok: false, partial: out, bad } : { ok: true, by: out };
    })),
    ads: (days = 15) => once(`ads:${days}`, async () => {
      if (!liveApps(apps).some((a) => a.ads === "levelplay")) return { ok: false, reason: "none" };
      const end = new Date(now).toISOString().slice(0, 10), from = addDays(end, -days);
      const lp = await deps.levelPlayStats(env, `startDate=${from}&endDate=${end}&metrics=revenue,impressions&breakdowns=date`);
      const make = (rows, src) => { const m = new Map(); for (const r of rows) { const d = String(r.date || r.timestamp || "").slice(0, 10); if (!/^\d{4}-/.test(d)) continue; const o = m.get(d) || { rev: 0, imp: 0 }; o.rev += Number(r.revenue ?? r.revenue_sum) || 0; o.imp += Number(r.impressions ?? r.view_count) || 0; m.set(d, o); }
        // The report leaves out days without ads: 0, but only after the first day with a row.
        const first = [...m.keys()].sort()[0]; return { ok: true, src, days: fill(from, end, first, (d) => ({ d, partial: d === end, usd: m.get(d)?.rev || 0, imp: m.get(d)?.imp || 0 })) }; };
      if (lp.ok) return make(lp.rows, "LevelPlay");
      const hour = new Date(now); hour.setUTCMinutes(0, 0, 0);
      const ua = await deps.unityStats(env, `fields=revenue_sum,view_count&scale=day&start=${from}T00:00:00Z&end=${hour.toISOString().slice(0, 19)}Z`);
      return ua.ok ? make(ua.rows, "Unity") : { ok: false, reason: lp.reason };
    }),
  };
  return S;
}
export const projectName = (p) => { const x = String(p || "").toLowerCase(); return x.startsWith("hauling") ? "Hauling Empire" : x === "poleris" ? "Poleris" : x === "dovelet" || x === "lovelet" ? "Dovelet" : x === "dropolis" ? "Dropolis" : x === "promovote" ? "PromoVote" : "Ofis"; };
export const hoursSince = (iso, now) => { const t = timeOf(iso); return t === null ? null : (now - t) / 36e5; };
