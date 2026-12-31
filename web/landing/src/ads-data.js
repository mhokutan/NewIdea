// Ad revenue of every app in one place. The total is LevelPlay only: it already holds the Unity network and all others,
// so a Unity number is NEVER added to it. Unity stands in alone when LevelPlay cannot be read, and the result says so (src).
// Days are UTC. A day is null when it is not known ("late": the report has not come this far, "bad": unreadable,
// "before": before the first ad day); a day without ads between two reported days, or older than 2 days, is a real 0.
import { addDays } from "./admin-calc.js";

const DAY = /^\d{4}-\d{2}-\d{2}$/, WINDOW = 90;
const val = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const dayOf = (r) => { const d = String(r.date || r.timestamp || "").slice(0, 10); return DAY.test(d) ? d : null; };
const low = (v) => String(v ?? "").trim().toLowerCase();
const range = (from, to) => { const out = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out; };

// rows -> Map(day -> { usd, imp, bad })
function byDay(rows) {
  const m = new Map();
  for (const r of rows) {
    const d = dayOf(r); if (!d) continue;
    const usd = val(r.revenue ?? r.revenue_sum), imp = val(r.impressions ?? r.view_count), o = m.get(d) || { usd: 0, imp: 0, bad: false };
    if (usd === null) o.bad = true; else { o.usd += usd; o.imp += imp || 0; }
    m.set(d, o);
  }
  return m;
}
function daysOf(m, from, end, last) {
  const first = [...m.keys()].sort()[0];
  return range(from, end).map((d) => { const x = m.get(d), why = !first || d < first ? "before" : x?.bad ? "bad" : !x && d > last && d >= addDays(end, -2) ? "late" : null; return { d, partial: d === end, usd: why ? null : x?.usd || 0, imp: why ? null : x?.imp || 0, why }; });
}

// "key=appid,key=appid" from the Worker secret LEVELPLAY_APP_MAP, only for records LevelPlay gives no bundle id for.
const manual = (s) => new Map(String(s || "").split(",").map((x) => x.split("=").map(low)).filter((x) => x.length === 2 && x[0] && x[1]));
// Our app of one LevelPlay record: by its key in the manual map, its bundle id or its App Store number. Never by name.
export function ourApp(rec, apps, map = new Map()) {
  const own = map.get(low(rec.appKey)); if (own) return apps.find((a) => a.id === own) || null;
  const b = low(rec.bundleId); if (!b || b === "unknown") return null;
  return apps.find((a) => low(a.stores?.google) === b || (a.stores?.apple && b.replace(/^id/, "") === a.stores.apple)) || null;
}
const isTest = (rec) => /^(temp|test)/.test(low(rec.appStatus)) || /\b(test|temp)\b/i.test(rec.appName || "");

function groupApps(rows, list, apps, map) {
  const recs = new Map(list.map((x) => [low(x.appKey), x])), names = new Map(); for (const x of list) names.set(x.appName, names.has(x.appName) ? null : x);
  const groups = new Map();
  for (const r of rows) {
    const k = r.appKey ?? r.app ?? r.application ?? null;
    // Some answers carry only LevelPlay's own app name: it still points at exactly one record of the same account.
    const rec = recs.get(low(k)) || names.get(r.appName ?? k) || { appKey: k ?? r.appName ?? "?", appName: r.appName ?? null, bundleId: r.bundleId, platform: r.platform };
    const app = ourApp(rec, apps, map), test = isTest(rec), id = test || !app ? "lp:" + low(rec.appKey) : app.id;
    const g = groups.get(id) || { id, app: test ? null : app, test, name: !test && app ? app.name : rec.appName || `Adı gelmeyen (…${String(rec.appKey).slice(-4)})`, parts: new Map() };
    const p = low(rec.platform || r.platform), os = /ios|apple/.test(p) ? "ios" : /android|google/.test(p) ? "android" : "other";
    g.parts.set(os, [...(g.parts.get(os) || []), r]); groups.set(id, g);
  }
  return [...groups.values()];
}

/** { ok, src: "LevelPlay" | "Unity", at, days, apps: null | [{ id, app, name, test, days, os: { ios, android, other } }], quiet, why } */
export async function adRevenue(env, { levelPlayStats, levelPlayApps, unityStats }, apps, now = Date.now()) {
  const end = new Date(now).toISOString().slice(0, 10), from = addDays(end, 1 - WINDOW), span = `startDate=${from}&endDate=${end}&metrics=revenue,impressions`;
  const split = async () => { const a = await levelPlayStats(env, `${span}&breakdowns=date,app`); return a.ok || !/^http_4(00|22)$/.test(a.reason || "") ? a : levelPlayStats(env, `${span}&breakdowns=date,appKey`); };
  const [total, per, list] = await Promise.all([levelPlayStats(env, `${span}&breakdowns=date`), split(), levelPlayApps(env)]);
  if (total.ok) {
    const m = byDay(total.rows), last = [...m.keys()].sort().at(-1) || null;
    const out = { ok: true, src: "LevelPlay", at: total.at || null, from, end, days: daysOf(m, from, end, last), apps: null, quiet: [], why: null };
    // Rows without an app cannot be trusted as a split.
    if (!per.ok || (total.rows.length && !per.rows.some((r) => r.appKey ?? r.app ?? r.application ?? r.appName))) return { ...out, why: "split" };
    const groups = groupApps(per.rows, list.ok ? list.rows : [], apps, manual(env.LEVELPLAY_APP_MAP));
    out.apps = groups.map(({ parts, ...g }) => ({ ...g, days: daysOf(byDay([...parts.values()].flat()), from, end, last), os: Object.fromEntries([...parts].map(([k, rows]) => [k, daysOf(byDay(rows), from, end, last)])) }));
    if (!list.ok) out.why = "list";
    out.quiet = [...new Set((list.ok ? list.rows : []).map((x) => (isTest(x) || low(x.appStatus) === "archived" ? null : ourApp(x, apps, manual(env.LEVELPLAY_APP_MAP)))).filter((a) => a && !out.apps.some((g) => g.id === a.id)))].map((a) => a.name);
    return out;
  }
  const hour = new Date(now); hour.setUTCMinutes(0, 0, 0);
  const ua = await unityStats(env, `fields=revenue_sum,view_count&scale=day&start=${from}T00:00:00Z&end=${hour.toISOString().slice(0, 19)}Z`);
  if (!ua.ok) return { ok: false, reason: total.reason };
  const m = byDay(ua.rows), last = [...m.keys()].sort().at(-1) || null;
  return { ok: true, src: "Unity", at: ua.at || null, from, end, days: daysOf(m, from, end, last), apps: null, quiet: [], why: "unity", reason: total.reason };
}

/** Sum of days from a to b (both in): v null when no day is known; missing: late or unreadable days. */
export function adSum(days, a, b) {
  const l = days.filter((x) => x.d >= a && x.d <= b), ok = l.filter((x) => x.usd !== null);
  return { v: ok.length ? ok.reduce((t, x) => t + x.usd, 0) : null, imp: ok.length ? ok.reduce((t, x) => t + x.imp, 0) : null, missing: l.filter((x) => x.why === "late" || x.why === "bad").length, n: l.length };
}
