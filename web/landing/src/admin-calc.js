// Pure rules of the admin panel: days, trend, traffic light. No network, no database, so every rule has a unit test.
// A value that was not measured is null everywhere. null never becomes 0.
export const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const DAY = 864e5;
const NY = "America/New_York";
const MON = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

export const addDays = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);
// Viewer keys of promovote-db that are not people: test devices, and accounts that are test, store review, robot or our
// own (every @promovote.com address). Same rule as services/api/src/real-users.js.
export const NOT_PEOPLE = `select viewer_key from app_events where is_test = 1 union select 'p:' || p.id from profiles p join "user" u on u.id = p.owner_user_id
  where u.is_test = 1 or lower(u.email) like '%@promovote.com' or lower(u.email) like '%@cloudtestlabaccounts.com'`;
// Money is written one way on every admin page: "$1.234,56".
export const amount = (v) => (Math.round(v * 100) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: true });
export const dollars = (v) => "$" + amount(v);
export const nyDay = (now = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: NY, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now));
// "Dün" is the New York calendar day before today. The feeds count UTC days; the UTC day with the same date has always
// ended by then (New York is behind UTC), so a half day is never shown as yesterday.
export const yesterday = (now = Date.now()) => addDays(nyDay(now), -1);
export const shortDay = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? `${Number(d.slice(8, 10))} ${MON[Number(d.slice(5, 7)) - 1]}` : "");
// Database times come as "2026-12-24 10:00:00" (UTC without a mark) or as ISO.
export const timeOf = (v) => {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (!v) return null;
  const s = String(v).trim().replace(" ", "T");
  const t = Date.parse(/T\d/.test(s) && !/(Z|[+-]\d{2}:?\d{2})$/.test(s) ? s + "Z" : s);
  return Number.isNaN(t) ? null : t;
};
export const nyClock = (v) => { const t = timeOf(v); return t === null ? "" : new Intl.DateTimeFormat("en-GB", { timeZone: NY, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(t)); };
// "24 Ara 12:41" in New York time, "" when there is no time.
export const nyTime = (v) => { const t = timeOf(v); return t === null ? "" : `${shortDay(nyDay(t))} ${nyClock(t)}`; };
export function agoText(min) {
  if (min === null || min === undefined) return "";
  if (min < 1) return "az önce";
  if (min < 60) return `${Math.round(min)} dk önce`;
  if (min < 48 * 60) return `${Math.round(min / 60)} saat önce`;
  return `${Math.round(min / 1440)} gün önce`;
}

// The last n days up to and with "end", oldest first; a day that did not come is null.
export function windowOf(days, key, end, n) {
  const by = new Map((days || []).filter((r) => r && !r.partial).map((r) => [r.d, num(r[key])]));
  return Array.from({ length: n }, (_, i) => { const d = addDays(end, i - n + 1); return { d, v: by.has(d) ? by.get(d) : null }; });
}
export const sumOf = (win) => (win.some((x) => x.v === null) ? null : win.reduce((a, x) => a + x.v, 0));
export const partSum = (win) => { const ok = win.filter((x) => x.v !== null); return { v: ok.length ? ok.reduce((a, x) => a + x.v, 0) : null, missing: win.length - ok.length }; };

// Growing or not: the players of the last 7 finished days against the 7 days before. Small apps get "az veri",
// never a percentage; a missing day gives "ölçüm eksik", never a fall.
export const FEW = 20, SAME = 10;
export function trendOf(days, end) {
  const w = windowOf(days, "active", end, 14);
  const line = w.slice(7);
  if (w.every((x) => x.v === null)) return { kind: "none", text: "ölçülmüyor", pct: null, line, now: null, before: null };
  const before = sumOf(w.slice(0, 7)), now = sumOf(line);
  if (before === null || now === null) return { kind: "gap", text: "ölçüm eksik", pct: null, line, now, before };
  if (before < FEW || now < FEW) return { kind: "few", text: "az veri", pct: null, line, now, before };
  const raw = (100 * (now - before)) / before, pct = Math.round(raw);
  if (Math.abs(raw) < SAME) return { kind: "same", text: "aynı", pct, line, now, before };
  return raw > 0 ? { kind: "up", text: `%${pct} arttı`, pct, line, now, before } : { kind: "down", text: `%${-pct} düştü`, pct, line, now, before };
}

// ---------- big numbers ----------
// Does this app measure the number at all? By the app list, not by the data: a section that failed is "missing".
export const givesKey = (app, key) => !!app.stats && (key === "active" || (key === "fresh" ? app.stats.type !== "promovote" : app.stats.money === "usd" || app.stats.type === "dropolis"));
// Sum of one finished day over all apps that measure it. v is null as long as one of them is missing.
//  by: Map(app id -> reader's answer, undefined while it is still out)
export function dayTotal(apps, by, key, day) {
  const missing = [], out = []; let part = null, approx = false;
  for (const a of apps.filter((x) => givesKey(x, key))) {
    const s = by.get(a.id);
    if (!s) { out.push(a.name); continue; }
    const r = (s.days || []).find((x) => x.d === day && !x.partial), v = r ? num(r[key]) : null;
    if (v === null) missing.push(a.name); else { part = (part || 0) + v; if (key === "usd" && r.approx) approx = true; }
  }
  return { v: missing.length || out.length ? null : part, part, missing, out, approx };
}
// Change of one number: a percentage from FEW up, below that the plain difference (3 to 5 is not "%67").
export function diffOf(now, before, fmt) {
  if (now === null || before === null) return null;
  const d = now - before, pct = before >= FEW ? Math.round((100 * d) / before) : null;
  if (Math.abs(d) < 0.005 || (pct !== null && Math.abs((100 * d) / before) < SAME)) return { kind: "same", text: "aynı" };
  const t = pct === null ? fmt(Math.abs(d)) : `%${Math.abs(pct)}`;
  return d > 0 ? { kind: "up", text: pct === null ? `${t} fazla` : `${t} arttı` } : { kind: "down", text: pct === null ? `${t} az` : `${t} düştü` };
}
// Store reports end on different days (Apple about 2, Google up to 5 days back). Downloads are only added for days that
// EVERY store in the sum has reported. A store without a report in the last OLD days is left out and named ("out").
export const OLD = 10;
export function dlPlan(apps, rows, yest) {
  const all = apps.flatMap((app) => [["apple", "app_store", "downloads"], ["google", "google_play", "installs"]].filter(([k]) => app.stores?.[k]).map(([k, src, m]) => {
    const by = new Map(rows.filter((x) => x.product_id === app.id && x.source === src && x.metric === m && num(x.value) !== null && x.date <= yest).map((x) => [x.date, x.value]));
    const ds = [...by.keys()].sort();
    return { app, k, by, first: ds[0] || null, last: ds.at(-1) || null };
  }));
  const ok = all.filter((x) => x.last && x.last >= addDays(yest, -OLD)), end = ok.map((x) => x.last).sort()[0] || null;
  return { ok, out: all.filter((x) => !ok.includes(x)), end, lastOf: (id, k) => all.find((x) => x.app.id === id && x.k === k)?.last || null };
}
// A game that came out this week has no rows before its first day: that is 0 downloads, not a missing report, so a new
// game never takes the total of the others away.
// The last n days reported by all stores (of one app, when given), newest first; at most 7 days may be missing in between.
export function dlTake(plan, n, app = null) {
  const st = plan.ok.filter((x) => !app || x.app.id === app.id), out = [];
  if (st.length) for (let i = 0; i < n + 7 && out.length < n; i++) { const d = addDays(plan.end, -i); if (st.every((x) => x.by.has(d) || d < x.first)) out.push(d); }
  return out;
}
export function dlSum(plan, days, app = null) {
  const st = plan.ok.filter((x) => !app || x.app.id === app.id), by = {};
  if (!st.length || days.length < 7) return { v: null, by };
  for (const x of st) by[x.k] = (by[x.k] || 0) + days.reduce((a, d) => a + (x.by.get(d) || 0), 0);
  return { v: Object.values(by).reduce((a, b) => a + b, 0), by };
}

// Traffic light. The worst signal wins and every signal says why. Things that are never measured do not change the
// light; the app page lists them.
//  s: the reader's answer { ok, reason, why, staleMin, failed: [], health: {...} } ; trend: trendOf(...)
const ORDER = { r: 3, y: 2, g: 1, n: 0 };
export function lightOf(app, s, trend) {
  if (!app.live) return { lv: "n", label: "Henüz çıkmadı", why: [] };
  if (!app.stats) return { lv: "n", label: "Henüz veri yok", why: [["n", "Oyun henüz sayı göndermiyor, yalnız mağaza raporu var"]] };
  if (!s || !s.ok) {
    if (s?.reason === "no_key") return { lv: "n", label: "Bağlı değil", why: [["n", s.why || "Bağlantı anahtarı yok"]] };
    return { lv: "r", label: "Veri gelmiyor", why: [["r", s?.why || "Veri okunamadı"]] };
  }
  const why = [], h = s.health || {};
  const cf = app.crash === "ops" ? num(h.crash_free_sessions_7d) : null;
  if (cf !== null && cf < 0.97) why.push(["r", `Çökme çok: oturumların %${pc(cf)} kadarı çökmesiz`]);
  else if (cf !== null && cf < 0.99) why.push(["y", `Çökme var: oturumların %${pc(cf)} kadarı çökmesiz`]);
  const inc = num(h.incidents_open);
  if (inc) why.push([inc >= 3 ? "r" : "y", `${inc} açık olay`]);
  if (s.staleMin !== null && s.staleMin !== undefined) why.push(["y", `${agoText(s.staleMin).replace(" önce", " önceki")} veri, sunucu cevap vermedi`]);
  if (s.failed?.length) why.push(["y", `Eksik bölüm: ${s.failed.join(", ")}`]);
  const cron = Array.isArray(h.cron_failures_24h) ? h.cron_failures_24h.length : 0;
  if (cron) why.push(["y", `${cron} zamanlanmış iş hata verdi (24 saat)`]);
  if (num(h.alerts_unsent)) why.push(["y", `${h.alerts_unsent} uyarı gönderilemedi`]);
  if (trend?.kind === "down" && trend.pct <= -30) why.push(["y", `${who(app)} sayısı %${-trend.pct} düştü`]);
  why.sort((a, b) => ORDER[b[0]] - ORDER[a[0]]);
  const lv = why[0]?.[0] || "g";
  return { lv, label: lv === "g" ? "İyi" : lv === "r" ? "Bozuk" : "Dikkat", why };
}
const pc = (v) => (Math.floor(v * 1000) / 10).toLocaleString("tr-TR");
export const pctText = (v) => "%" + pc(v);
export const who = (app) => (app.kind === "oyun" ? "Oyuncu" : "Kullanıcı");

// Last report day of each store the app is in: { apple: {d, v}, google: {d, v} | null }. Rows of a store that is not
// in the app list are dropped (the collector writes App Store zeros for an app that is only on Google Play).
export function storeLast(app, rows) {
  const out = {};
  for (const [k, src] of [["apple", "app_store"], ["google", "google_play"]]) {
    if (!app.stores?.[k]) continue;
    const r = rows.filter((x) => x.product_id === app.id && x.source === src && num(x.value) !== null).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    out[k] = r ? { d: r.date, v: r.value } : null;
  }
  return out;
}
export const verParts = (v) => String(v).split(".").map(Number);
export const newer = (a, b) => { const x = verParts(a), y = verParts(b); for (let i = 0; i < 4; i++) { const c = (x[i] || 0) - (y[i] || 0); if (c) return c > 0; } return false; };
