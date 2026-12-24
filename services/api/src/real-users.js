// Gerçek kullanıcı (founder request 2026-12-11, docs/gercek-kullanici.md): counts of real people only, for the admin
// page on promovote.com. Test accounts and devices, the store review account, our own accounts (founder creators and
// every other @promovote.com address) and events from app versions that are not in the store yet are left out, and
// counted apart so the page can show them in a grey row. Only counts leave this file, never ids or emails.

// A request from a test build (EXPO_PUBLIC_TEST_DEVICE=1 or a development build) or a headless browser.
// Google Play pre-launch robots (Firebase Test Lab) sign in with accounts on this domain (CEO 2026-12-16): never real.
export const isRobotEmail = (email) => /@cloudtestlabaccounts\.com$/i.test(String(email || "").trim());
// SQL on "user" u: 1 for a test, store review, robot or own account, 0 for a person and for an account that is gone.
export const NOT_PERSON = `(coalesce(u.is_test, 0) = 1 or coalesce(lower(u.email), '') like '%@promovote.com' or coalesce(lower(u.email), '') like '%@cloudtestlabaccounts.com')`;
export const isTestRequest = (req) => req.headers.get("X-PromoVote-Test") === "1" || /HeadlessChrome/i.test(req.headers.get("User-Agent") || "");

// Marks the signed in user as a test account. Never back to 0. Before migration 0043 the column is missing: ignored.
// Once marked, this isolate remembers the id, so a test build's next calls send no more writes.
const marked = new Set();
export async function markTestUser(db, req, userId, email) {
  if (!userId || marked.has(userId) || !(isTestRequest(req) || isRobotEmail(email))) return;
  try {
    await db.prepare('update "user" set is_test = 1 where id = ? and is_test = 0').bind(userId).run();
    if (marked.size > 5000) marked.clear();
    marked.add(userId);
  } catch { /* 0043 not applied */ }
}

// "1.0.2, 1.1.0" -> ["1.0.2", "1.1.0"]; anything that is not a plain version is dropped.
export const parseVersions = (s) => [...new Set(String(s || "").split(",").map((x) => x.trim()).filter((x) => /^\d{1,3}(\.\d{1,3}){1,3}$/.test(x)))];
// The version an app event came from, as the app sends it (expo-application nativeApplicationVersion).
export const cleanVersion = (v) => (typeof v === "string" && /^\d{1,3}(\.\d{1,3}){1,3}$/.test(v.trim()) ? v.trim() : null);

const dayAgo = (now, n) => new Date(now - n * 864e5).toISOString().slice(0, 10);

// The PromoVote answer in the shared contract: { as_of, new_real_7d, new_real_30d, active2_7d, active2_30d, extra,
// excluded: { test, review, internal, unreleased } }. Windows include today: 7 days = today and the 6 days before (UTC).
// released: list of store versions; an empty list means no version filter (unreleased is then null, not 0).
export async function promovoteRealUsers(db, { reviewEmail = "", released = [], now = Date.now() } = {}) {
  const d7 = dayAgo(now, 6), d30 = dayAgo(now, 29);
  const review = String(reviewEmail || "").trim().toLowerCase();
  // Flagged accounts only (a short list), plus the profiles made in the last 30 days and the events of 30 days.
  const [flagged, fresh, events, testKeys] = await db.batch([
    db.prepare(`select p.id, case when lower(u.email) = ?1 then 'review' when lower(u.email) like '%@promovote.com' then 'internal' else 'test' end as why
      from profiles p join "user" u on u.id = p.owner_user_id
      where (?1 <> '' and lower(u.email) = ?1) or lower(u.email) like '%@promovote.com' or lower(u.email) like '%@cloudtestlabaccounts.com' or u.is_test = 1`).bind(review),
    db.prepare("select id, type, created_at from profiles where created_at >= ?").bind(d30),
    db.prepare("select distinct viewer_key, day, is_test, app_version from app_events where day >= ? and (viewer_key like 'p:%' or viewer_key like 'd:%')").bind(d30),
    db.prepare("select distinct viewer_key from app_events where is_test = 1"),
  ]);
  const why = new Map(flagged.results.map((r) => [`p:${r.id}`, r.why]));
  for (const r of testKeys.results) if (!why.has(r.viewer_key)) why.set(r.viewer_key, "test");
  // Rows without a version are old rows (before 0043), old store builds or server side events (chain race). They take
  // the verdict of the viewer's versioned rows: a viewer seen only on unreleased versions loses those rows too, so a
  // TestFlight tester's chain events never make them count.
  const ver = new Map();
  for (const r of events.results) {
    if (r.app_version === null || r.app_version === undefined) continue;
    const v = ver.get(r.viewer_key) || { rel: false, unrel: false };
    v[released.includes(r.app_version) ? "rel" : "unrel"] = true;
    ver.set(r.viewer_key, v);
  }
  const okRow = (r) => {
    if (!released.length) return true;
    if (r.app_version === null || r.app_version === undefined) { const v = ver.get(r.viewer_key); return !v || v.rel || !v.unrel; }
    return released.includes(r.app_version);
  };

  // Days per viewer, only from rows of a released version that are not test rows.
  const days = new Map(), seen = new Set(), onlyUnreleased = new Set();
  for (const r of events.results) {
    seen.add(r.viewer_key);
    if (r.is_test === 1 && !why.has(r.viewer_key)) why.set(r.viewer_key, "test");
    if (!okRow(r)) continue;
    let s = days.get(r.viewer_key);
    if (!s) days.set(r.viewer_key, (s = new Set()));
    s.add(r.day);
  }
  for (const k of seen) if (!why.has(k) && !days.has(k)) onlyUnreleased.add(k);

  const excluded = { test: 0, review: 0, internal: 0, unreleased: released.length ? 0 : null };
  const out = new Set(); // each account or device counted once in the grey row
  const exclude = (k) => { const w = why.get(k) || (onlyUnreleased.has(k) ? "unreleased" : null); if (w && !out.has(k)) { out.add(k); excluded[w] += 1; } return !!w; };

  let new7 = 0, new30 = 0; const types = { scout: 0, creator: 0 };
  for (const p of fresh.results) {
    if (exclude(`p:${p.id}`)) continue;
    new30 += 1; if (p.created_at >= d7) new7 += 1;
    if (types[p.type] !== undefined) types[p.type] += 1;
  }
  const a = { acc7: 0, acc30: 0, dev7: 0, dev30: 0 };
  for (const k of seen) {
    if (exclude(k)) continue;
    const s = days.get(k) || new Set();
    const n30 = s.size, n7 = [...s].filter((d) => d >= d7).length;
    const acc = k.startsWith("p:");
    if (n30 >= 2) a[acc ? "acc30" : "dev30"] += 1;
    if (n7 >= 2) a[acc ? "acc7" : "dev7"] += 1;
  }
  return {
    as_of: new Date(now).toISOString(),
    new_real_7d: new7,
    new_real_30d: new30,
    active2_7d: a.acc7 + a.dev7,
    active2_30d: a.acc30 + a.dev30,
    extra: { new_scouts_30d: types.scout, new_creators_30d: types.creator, active2_accounts_30d: a.acc30, active2_guests_30d: a.dev30 },
    excluded,
    released,
  };
}
