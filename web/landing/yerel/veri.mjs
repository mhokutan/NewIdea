// Uydurma veriyle yerel ortam (yeni panel). Canlıya hiç istek atmaz: global fetch burada tamamen değiştirilir.
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
export const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
export const ADIM = { ms: 0, calls: [], posts: [] };
const store = new Map();
globalThis.caches = { default: { match: async (k) => store.get(k.url)?.clone(), put: async (k, r) => void store.set(k.url, r.clone()), delete: async (k) => store.delete(k.url) } };
export const cacheClear = () => store.clear();
globalThis.HTMLRewriter = class { on() { return this; } transform(r) { return r; } };
export function d1(sql) {
  const db = new DatabaseSync(":memory:"); db.exec(sql);
  const prep = (q, a = []) => {
    const run = () => { ADIM.calls.push("d1"); const nums = [...q.matchAll(/\?(\d+)/g)].map((m) => +m[1]); const st = db.prepare(q);
      if (nums.length) { const o = {}; nums.forEach((n) => (o["?" + n] = a[n - 1])); try { return st.all(o); } catch { return st.all(...nums.length ? [...new Set(nums)].sort((x, y) => x - y).map((n) => a[n - 1]) : a); } }
      return st.all(...a); };
    return { bind: (...b) => prep(q, b), all: async () => ({ results: run() }), first: async () => run()[0] ?? null, run: async () => ({ meta: { changes: 1 }, results: run() }), _run: run };
  };
  return { prepare: (q) => prep(q), batch: async (l) => l.map((s) => ({ results: s._run() })), raw: db };
}
const days = (n) => Array.from({ length: n + 1 }, (_, i) => day(n - i));
const seq = (i, b) => Math.max(0, Math.round(b + 0.18 * b * Math.sin(i * 1.7)));
// BOZ: which made-up fault is on. feed: { poleris: 502 }, empty: true gives a calm day.
export const BOZ = { feed: {}, api: 0, sakin: false, hang: {} };
const GROW = { haulingempire: 0.012, poleris: -0.035, lovelet: 0 };
function ops(prod, n) {
  const b = { haulingempire: 90, poleris: 24, lovelet: 8 }[prod], he = prod === "haulingempire";
  const D = days(n), g = (i) => 1 + GROW[prod] * (i - D.length + 15);
  return { generated_at: new Date(Date.now() - 24e4).toISOString(), now: he ? { players_online_5min: 7, online_mode_live: 2 } : { users_online_5min: prod === "poleris" ? null : 1 },
    players: he ? { online_now: Array.from({ length: 7 }, (_, i) => ({ company: "Örnek Şirket " + i, username: "ornek" + i, platform: i % 2 ? "ios" : "android", region: ["tr", "eu", "sam", "usa"][i % 4], mode: "solo", last_seen: new Date().toISOString() })),
      recent_7d: Array.from({ length: 200 }, (_, i) => ({ company: "Örnek Şirket " + i, username: "ornek" + i, platform: i % 2 ? "ios" : "android", region: ["tr", "eu", "sam", "usa"][i % 4], first_seen: day(6) + "T10:00:00Z", last_seen: day(i % 7) + "T10:00:00Z", days_active: 3, sessions: 5, playtime_min: 40 })) } : undefined,
    days: D.map((d, i) => ({ date: d, partial: i === D.length - 1, dau_ios: Math.round(seq(i, b * .6) * g(i)), dau_android: Math.round(seq(i + 1, b * .4) * g(i)), sessions: seq(i, b * 3), new_accounts: seq(i, b * .2), installs: prod === "poleris" ? seq(i, 3) : undefined, avg_session_min: 6.4, ad_rewards: he ? 30 : undefined, ad_taps: he ? 40 : undefined })),
    sales: { days: D.map((d, i) => ({ date: d, ...(prod === 'poleris' ? {} : { apple_usd: (i + 1) % 3 ? 0 : 4.99, google_usd: i % 7 ? 0 : 2.99, refunds_usd: 0 }), apple_count: (i + 1) % 3 ? 0 : 1, google_count: i % 7 ? 0 : 1, refunds_count: 0, apple_local: [], google_local: [] })), by_product_30d: [{ product_id: "ornek_urun", store: "apple", count: 3, usd: 14.97 }], subscriptions_30d: { new: 1, renewed: 0, cancelled_or_expired: 0, active_now: 1 }, test_purchases_30d: 2 },
    online: he ? { worlds: 4, companies: 50, guilds: 3, messages_7d: 10, guild_messages_7d: 4, reports_open: BOZ.sakin ? 0 : 1, cheat_flags_open: 0 } : null,
    funnel: Array.from({ length: he ? 17 : 8 }, (_, i) => ({ step: "adim_" + i, players: 200 - i * 10 })),
    health: { crash_free_sessions_7d: he ? (BOZ.crash ?? 0.991) : null, top_errors_7d: [{ group: "örnek hata", count: 3 }], incidents_open: 0, alerts_unsent: 0, cron_failures_24h: [], db_size_mb: 400, largest_tables: [{ table: "ornek", mb: 10 }] }, status: { ok: true, failed: [] } };
}
const storeFeed = (prod) => ({ generated_at: new Date().toISOString(), sources: { apple: "ok", google: "ok", game_server: "ok" }, top_search_terms_7d: [], rows: days(90).slice(0, -1).flatMap((d, i) => ["ios", "android"].map((p) => ({ date: d, platform: p, new_players: seq(i, 8), downloads: prod === "haulingempire" ? seq(i, 9) : null, store_page_views: 50, d1: .3, d7: .1, crash_rate: p === "android" ? .006 : null, anr_rate: null, rating_avg: null }))) });
const now = new Date().toISOString();
const office = { agents: [{ id: "ceo", role: "CEO", status: "working", last_action: "Örnek iş", updated_at: now }], mail: [], tasks: [{ id: "ornekkart1", title: "Örnek onay isteği", project: "hauling", status: "waiting_owner", priority: 1, created_at: now, updated_at: now, log: [] }], notes: [], skill_use: [], messages: [] };
// LevelPlay: made-up apps and money. BOZ.lp / BOZ.lpApp / BOZ.lpList: HTTP status of the total, the app split and the app list.
export const LP_APPS = [["k1", "Hauling iOS", "com.mhokutan.haulingempire", "iOS"], ["k2", "Hauling Android", "com.mhokutan.haulingempire", "Android"], ["k3", "Kek", "com.mhokutan.cakelane", "Android"], ["k4", "Kayan", "com.mhokutan.slidelow", "Android"], ["k5", "Örnek Oyun", "com.ornek.yeni", "Android"], ["k6", "Deneme test", "unknown", "Android"]].map(([appKey, appName, bundleId, platform]) => ({ appKey, appName, bundleId, platform, appStatus: "active" }));
function levelPlay(url, J) {
  if (url.pathname.endsWith("/auth")) return J("sahte", GECIKME.lp);
  if (url.pathname.includes("/applications/")) return BOZ.lpList ? new Response("{}", { status: BOZ.lpList }) : J(LP_APPS);
  const by = url.searchParams.get("breakdowns"), bad = by.startsWith("date,") ? BOZ.lpApp : BOZ.lp; if (bad) return new Response("{}", { status: bad });
  const D = days(40).filter((d) => d >= url.searchParams.get("startDate") && d <= url.searchParams.get("endDate")), W = [1, .7, .35, .2, .1, .02];
  const rows = LP_APPS.flatMap((a, k) => D.slice(k < 2 ? 0 : -9).map((d) => { const i = Number(d.slice(8)); return { date: d, appKey: a.appKey, platform: a.platform, revenue: Math.round(W[k] * (120 + 50 * Math.sin(i))) / 100, impressions: Math.round(W[k] * (150 + 30 * Math.cos(i))) }; }));
  const sum = (key, of) => { const m = new Map(); for (const r of rows) { const o = m.get(of(r)) || { [key]: of(r), revenue: 0, impressions: 0 }; o.revenue += r.revenue; o.impressions += r.impressions; m.set(of(r), o); } return [...m.values()]; };
  const data = by.startsWith("date,") ? rows : by === "adNetwork" ? sum("networkName", (r) => (Number(r.date.slice(8)) % 3 ? "UnityAds" : "Örnek Ağ")) : by === "country" ? sum("country", (r) => ["US", "TR", "DE"][Number(r.date.slice(8)) % 3]) : sum("date", (r) => r.date);
  return J({ data, totalResults: data.length }, GECIKME.lp);
}
export const GECIKME = { feed: 0, api: 0, lp: 0 };
globalThis.fetch = async (u, init = {}) => {
  const url = new URL(typeof u === "string" ? u : u.url || u), J = async (o, ms = 0) => { if (ms) await new Promise((r) => setTimeout(r, ms)); return new Response(JSON.stringify(o), { headers: { "Content-Type": "application/json" } }); };
  ADIM.calls.push(url.host + url.pathname + url.search);
  if (url.pathname.includes("store-stats")) { const prod = url.host.startsWith("bcw") ? "haulingempire" : url.pathname.includes("lovelet") ? "lovelet" : "poleris"; if (BOZ.hang[prod]) return new Promise((_, no) => { const t = setTimeout(() => no(new Error("timeout")), BOZ.hang[prod]); init.signal?.addEventListener("abort", () => { clearTimeout(t); no(new Error("abort")); }); }); if (BOZ.feed[prod]) return new Response("x", { status: BOZ.feed[prod] }); const fd = url.searchParams.get("feed"), RP = [1, 2, 3].map((i) => ({ id: "00000000-0000-4000-8000-00000000010" + i, kind: "analysis", title: "Örnek rapor " + i, period_start: day(7 * i + 7), period_end: day(7 * i), created_at: day(7 * i) }));
    if (fd === "reports") return J({ reports: RP }); if (fd === "report") return J({ ...RP[0], body_md: "# Özet\n\nBu metin örnektir.\n\n## Bulgular\n\n- Birinci örnek madde\n- İkinci örnek madde\n\n## Öneri\n\nÖrnek öneri metni." });
    return J(url.searchParams.get("feed") === "ops" ? ops(prod, +url.searchParams.get("days")) : storeFeed(prod), GECIKME.feed); }
  if (url.host === "platform.ironsrc.com") return levelPlay(url, J);
  if (url.host === "open.er-api.com") return J({ result: "success", rates: { TRY: 40, EUR: .9 } });
  if (url.host === "api.promovote.com") {
    if (BOZ.api) return new Response("{}", { status: BOZ.api });
    if (BOZ.sakin && url.pathname === "/v1/admin/review" && init.method !== "POST") return J({ items: [] });
    if (BOZ.sakin && url.pathname === "/v1/admin/feedback") return J({ ready: true, page: 1, pages: 1, total: 0, counts: {}, items: [] });
    if (init.method === "POST") { ADIM.posts.push([url.pathname, init.body]); return J({ ok: true }); }
    if (url.pathname === "/v1/admin/review") return J({ items: [1, 2].map((i) => ({ id: "00000000-0000-4000-8000-00000000000" + i, title: "Örnek video " + i, description: "Örnek", display_name: "Örnek", handle: "ornek", duration_ms: 2e4, lang: "en", submitted_at: now, rights_confirmed_at: now })) }, GECIKME.api);
    if (url.pathname === "/v1/admin/office") return J(BOZ.sakin ? { ...office, tasks: [] } : office, GECIKME.api);
    if (url.pathname === "/v1/admin/real-users") return J({ as_of: now, new_real_7d: 3, new_real_30d: 9, active2_7d: 4, active2_30d: 12, extra: {}, excluded: { test: 1, review: 1, internal: 1, unreleased: 0 } }, GECIKME.api);
    if (url.pathname === "/v1/admin/feedback") return J({ ready: true, page: 1, pages: 1, total: 1, counts: { new: 1 }, items: [{ id: "00000000-0000-4000-8000-000000000009", account: "guest", category: "bug", text: "Örnek mesaj", status: "new", createdAt: now }] });
    if (url.pathname === "/v1/admin/reports") return J({ items: BOZ.sakin ? [] : BOZ.reports || Array.from({ length: 8 }, (_, i) => ({ id: `00000000-0000-4000-8000-0000000001${10 + i}`, reason: "spam_or_scam", tag: null, target: ["promo", "profile", "display_name"][i % 3], urgent: false, status: "open", at: day(11 + i * 7) + "T15:20:00Z", sender: "person", handle: "ornek", name: "Örnek", title: i % 3 ? null : "Örnek tanıtım", slug: i % 3 ? null : "ornek-tanitim" })) }, GECIKME.api);
    if (url.pathname === "/v1/admin/chains") return J({ ready: true, on: true, totals: { chains: 1, members: 2 }, top: [], flags: [], funnel: [] });
  }
  return new Response("{}", { status: 404 });
};
export function env() {
  const root = new URL("../", import.meta.url);
  const DB = d1(readFileSync(new URL("schema.sql", root), "utf8"));
  for (let i = 0; i < 30; i++) for (let k = 0; k < 5; k++) DB.raw.exec(`insert into visits (day, path, ref, country, device, visitor) values ('${day(i)}', '/', 'x.com', 'US', 'mobile', 'v${k}')`);
  for (let i = 0; i < 12; i++) DB.raw.exec(`insert into waitlist (email, role, country) values ('ornek${i}@example.com', 'viewer', 'TR')`);
  const APPDB = d1(`create table metrics_daily (product_id text, source text, date text, metric text, value real, updated_at text, primary key (product_id, source, date, metric));
    create table store_reviews (store text, review_id text, product_id text, country text, rating integer, title text, body text, version text, reviewed_at text, reply text, collected_at text);
    create table job_runs (name text primary key, ran_at text, info text);
    create table social_posts (id text, body text, scheduled_at text, status text, posted_at text, external_id text, media_url text, impressions int, likes int, reposts int, replies int, bookmarks int, error text);
    create table duel_picks (day text, a text, b text, pick text, viewer_key text);
    create table app_events (name text, viewer_key text, day text, created_at text, is_test int default 0, app_version text);
    create table profiles (id text, owner_user_id text); create table "user" (id text, email text, is_test int default 0);
    create table reports (id text, reporter_user_id text, target_type text, target_id text, reason text, details text, status text, priority int, created_at text);`);
  const x = (s) => APPDB.raw.exec(s);
  for (const p of ["promovote", "haulingempire", "poleris", "lovelet", "dropolis"]) for (let i = 1; i < 80; i++) {
    for (const m of ["downloads", "redownloads", "updates", "iap_units"]) if (i > 1 && i !== 9) x(`insert into metrics_daily values ('${p}','app_store','${day(i)}','${m}',${p === "dropolis" ? 0 : i % 6},'')`);
    if (i > 4) for (const m of ["installs", "uninstalls", "active_devices"]) x(`insert into metrics_daily values ('${p}','google_play','${day(i)}','${m}',${i % 5},'')`);
  }
  for (let i = 0; i < 22; i++) x(`insert into store_reviews values ('${i % 2 ? "app_store" : "google_play"}','r${i}','haulingempire','tr',${1 + (i % 5)},'Örnek','Örnek yorum metni','1.0','${day(i * 2)}T10:00:00Z',${i < 3 ? "null" : "'Teşekkürler'"},'')`);
  x(`insert into job_runs values ('store_stats','${now}',null),('store_stats_note','ok',null)`);
  for (let i = 0; i < 40; i++) x(`insert into social_posts values ('s${i}','Örnek post ${i}','${day(i - 8)}T14:00:00Z','${i < 8 ? "queued" : "posted"}',${i < 8 ? "null" : `'${day(i - 8)}T14:00:00Z'`},null,null,10,1,0,0,0,null)`);
  for (let i = 0; i < 40; i++) for (let k = 0; k < 14 + ((i * 5) % 6); k++) x(`insert into app_events values ('app_open','GIZLI-ANAHTAR-${k}','${day(i)}','${day(i)}T10:00:00Z',0,'${k % 5 === 4 ? "1.1.1" : "1.1.0"}')`);
  for (let i = 0; i < 8; i++) x(`insert into reports values ('s${i}','GIZLI-KISI','${["promo", "profile", "link"][i % 3]}','t','spam_or_scam','GIZLI-METIN','open',3,'${day(11 + i * 7)}T15:20:00Z')`);
  const DROPOLIS_DB = d1(`create table purchases (user_id text, status text, sandbox int, restored int, price_usd real, created_at text); create table purchase_deleted_totals (day text, sandbox int, is_test int, purchases int, usd real);
    create table users (id text primary key, name text, country text, created_at text, last_seen text, is_test int default 0);
    create table identities (user_id text); create table daily_active (user_id text, day text); create table event_batches (user_id text, day text, received_at text, payload text);
    create table scores (user_id text, board text, period text, value int); create table deletion_log (day text, count int);
    create table referral_codes (user_id text); create table referrals (invitee_id text, inviter_id text, redeemed_at text, chapter1_at text);
    create table referral_rewards (id text, invitee_id text, claimed_at text); create table referral_ledger (gems int, coins int);`);
  for (let i = 0; i < 30; i++) { DROPOLIS_DB.raw.exec(`insert into users values ('u${i}','Örnek ${i}','TR','${day(i)}T10:00:00Z','${now}',0)`); for (let k = 0; k <= i; k += 1 + (i % 4)) DROPOLIS_DB.raw.exec(`insert into daily_active values ('u${i}','${day(k)}')`);
    for (const b of ["city_level", "deliveries", "colonists"]) DROPOLIS_DB.raw.exec(`insert into scores values ('u${i}','${b}','all',${i})`); }
  DROPOLIS_DB.raw.exec(`insert into event_batches values ('u1','${day(1)}','${now}','[{"name":"tutorial_step","props":{"step":1}}]')`);
  return { ADMIN_PASSWORD: "yerel", ADMIN_API_TOKEN: "sahte", HE_STATS_KEY: "sahte", POLERIS_STATS_KEY: "sahte", LOVELET_STATS_KEY: "sahte", LEVELPLAY_SECRET_KEY: "sahte", LEVELPLAY_REFRESH_TOKEN: "sahte", RELEASED_VERSIONS: "1.0.0,1.1.0", DB, APPDB, DROPOLIS_DB,
    DROPOLIS: { fetch: async (r) => new URL(typeof r === "string" ? r : r.url).pathname === "/v1/online" ? Response.json({ online: 0 }) : Response.json({ items: [], counts: { new: 0 } }) },
    ASSETS: { fetch: async (r) => { const p = new URL(r.url).pathname; try { return new Response(readFileSync(new URL("public" + p, root)), { headers: { "Content-Type": p.endsWith(".css") ? "text/css" : p.endsWith(".js") ? "text/javascript" : "application/octet-stream" } }); } catch { return new Response("", { status: 404 }); } } } };
}
