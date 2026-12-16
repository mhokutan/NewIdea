// Real players (CEO request 2026-12-16): the rule lives in the D1 view `player_class` (migration 0007); this file
// only reads it. Admin only (Bearer ADMIN_API_TOKEN, like the feedback admin endpoints). The numbers rest on what the
// game reports, so a modified client could look "real": they are for the team only and never trigger a reward.

const CACHE_MS = 10 * 60e3;
let cache = null; // { key, at, body } per isolate (ninth audit A9-5: the view reads every event batch)

// GET /v1/admin/players/weekly?weeks=12 -> { weeks: [{ week, platform, new_real, back_2_days, grey: { test_flag,
// emulator, team, not_public, no_events } }], cachedAt }, week = Monday (UTC) of the player's first day, platform one
// of android, ios, web, other. Cached 10 minutes; ?fresh=1 skips the cache.
export async function weeklyPlayers(env, url, { json, fail }) {
  const weeks = Math.min(52, Math.max(1, Number(url.searchParams.get("weeks")) || 12));
  const key = String(weeks);
  if (cache && cache.key === key && Date.now() - cache.at < CACHE_MS && url.searchParams.get("fresh") !== "1") return json(cache.body);
  const since = new Date(Date.now() - weeks * 7 * 864e5).toISOString().slice(0, 10);
  let results;
  try {
    ({ results } = await env.DB.prepare(`select date(created_at, '-6 days', 'weekday 1') as week, platform, kind,
        count(*) as users, sum(days >= 2) as back
      from player_class where created_at >= ? group by 1, 2, 3 order by 1, 2, 3`).bind(since).all());
  } catch (e) {
    const missing = /no such (table|view)/i.test(String(e?.message));
    if (!missing) console.error("players_weekly", e?.message);
    return missing ? fail(503, "not_ready", "The player_class view is missing (migration 0007 not applied).")
      : fail(503, "query_failed", "The player query failed; try again later.");
  }
  const byKey = new Map();
  for (const r of results) {
    const k = `${r.week}|${r.platform}`;
    if (!byKey.has(k)) byKey.set(k, { week: r.week, platform: r.platform, new_real: 0, back_2_days: 0, grey: { test_flag: 0, emulator: 0, team: 0, not_public: 0, no_events: 0 } });
    const o = byKey.get(k);
    if (r.kind === "real") { o.new_real += r.users; o.back_2_days += r.back || 0; }
    else if (r.kind in o.grey) o.grey[r.kind] += r.users;
  }
  const body = { weeks: [...byKey.values()], cachedAt: new Date().toISOString() };
  cache = { key, at: Date.now(), body };
  return json(body);
}
export const resetPlayersCache = () => { cache = null; };

// Events that mark their player as a test account (rule 1 and 2 at the source): the hidden switch, or a virtual device.
const VIRTUAL = /^(sdk_gphone|Android SDK built for)|mulator|^iPhone99,/;
export const eventsSayTest = (events) => events.some((e) => {
  const pr = e && e.props;
  return pr && (pr.is_test === 1 || pr.is_test === true || (typeof pr.device_model === "string" && VIRTUAL.test(pr.device_model)));
});

// Apple's own network (17.0.0.0/8): App Review and Apple's checks sign up from there (rule 5). The IP is only tested,
// never stored. Google's Firebase Test Lab ranges are not listed: their devices are virtual or flagged by Play.
export const fromApple = (ip) => /^17\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(String(ip || ""));
