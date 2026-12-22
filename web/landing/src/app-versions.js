// One line per app on the office page: which version is live (2026-12-22). Only sources that need no new key:
//   iOS      Apple's public lookup by app id (US store)
//   Android  the newest version a Google Play review was written on (store_reviews, only store users can review), so
//            "at least this one"; for PromoVote also the newest version seen in our own app events (may be a test build)
// Everything else is "unknown". The answer is cached for 1 hour, a failed or empty Apple answer for 5 minutes.
export const OFFICE_APPS = [
  { key: "haulingempire", name: "Hauling Empire", apple: "6815224121" },
  { key: "dropolis", name: "Dropolis", apple: null }, // no App Store id in our records (services/api/src/stats.js)
  { key: "lovelet", name: "Dovelet", apple: "6824002542" },
  { key: "poleris", name: "Poleris", apple: "6792844860" },
  { key: "promovote", name: "PromoVote", apple: "6819894584" },
];
const VERSION = /^\d{1,4}(\.\d{1,5}){1,3}$/; // Android reviews: a number without a dot may be a build number
const APPLE_VERSION = /^\d{1,9}(\.\d{1,9}){0,3}$/;
export function newest(list) {
  const parts = (v) => v.split(".").map(Number);
  return [...list].filter((v) => VERSION.test(String(v))).sort((a, b) => {
    const x = parts(a), y = parts(b);
    for (let i = 0; i < 4; i++) if ((x[i] || 0) !== (y[i] || 0)) return (y[i] || 0) - (x[i] || 0);
    return 0;
  })[0] || null;
}
// null = Apple did not answer (an answer without any of our apps proves nothing either); a Map without an id = the app
// is not in the store; version null = it is there, but the version is not readable.
export async function appleVersions(fetcher, base = "https://itunes.apple.com") {
  try {
    const ids = OFFICE_APPS.map((a) => a.apple).filter(Boolean).join(",");
    const r = await fetcher(`${base}/lookup?id=${ids}&country=us`, { signal: AbortSignal.timeout(2500) });
    if (!r.ok) return null;
    const j = await r.json();
    if (!Array.isArray(j?.results)) return null;
    const found = new Map(j.results.filter((x) => OFFICE_APPS.some((a) => a.apple === String(x?.trackId)))
      .map((x) => [String(x.trackId), { version: APPLE_VERSION.test(String(x.version ?? "").trim()) ? String(x.version).trim() : null, at: x.currentVersionReleaseDate || null }]));
    return found.size ? found : null;
  } catch { return null; }
}
async function androidFacts(db) {
  const all = async (sql) => { try { return (await db.prepare(sql).all()).results; } catch { return []; } };
  const reviews = db ? await all("select product_id, version, max(reviewed_at) as at from store_reviews where store = 'google_play' and version is not null group by product_id, version") : [];
  // Only the Android app sends install_* events (Play install referrer).
  const seen = db ? await all("select distinct app_version as version from app_events where name in ('install_from_he', 'install_from_other', 'install_organic') and is_test = 0 and app_version is not null and day >= date('now', '-60 day')") : [];
  return { reviews, seen };
}
export function buildLines(apple, facts) {
  return OFFICE_APPS.map((a) => {
    const hit = apple?.get(a.apple);
    const ios = !a.apple ? { state: "none" } : !apple ? { state: "unknown" } : !hit ? { state: "missing" } : hit.version ? { state: "live", ...hit } : { state: "unknown", listed: true };
    const rows = facts.reviews.filter((r) => r.product_id === a.key);
    const v = newest(rows.map((r) => r.version));
    const seen = a.key === "promovote" ? newest(facts.seen.map((r) => r.version)) : null;
    return { key: a.key, name: a.name, ios, android: v ? { state: "review", version: v, at: rows.find((r) => r.version === v).at } : { state: "unknown", ...(seen ? { seen } : {}) } };
  });
}
export async function appLines(env, { fetcher = fetch, cache = globalThis.caches?.default } = {}) {
  const key = "https://promovote.com/__cache/office-app-versions-1";
  try { const hit = await cache?.match(key); if (hit) return await hit.json(); } catch { /* no cache */ }
  const [apple, facts] = await Promise.all([appleVersions(fetcher, env.APPLE_LOOKUP_BASE || undefined), androidFacts(env.APPDB)]);
  const lines = buildLines(apple, facts);
  try { await cache?.put(key, new Response(JSON.stringify(lines), { headers: { "Content-Type": "application/json", "Cache-Control": `max-age=${apple ? 3600 : 300}` } })); } catch { /* shown anyway */ }
  return lines;
}
