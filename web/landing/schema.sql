CREATE TABLE IF NOT EXISTS waitlist (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL,
  link TEXT,
  country TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_waitlist_role ON waitlist(role);

-- Cookieless visit counter. visitor = SHA-256(daily random salt + IP + user agent), salt rotates every UTC day.
CREATE TABLE IF NOT EXISTS visits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL,
  path TEXT NOT NULL,
  ref TEXT,
  country TEXT,
  device TEXT,
  visitor TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_visits_day ON visits(day);
CREATE TABLE IF NOT EXISTS visit_salt (day TEXT PRIMARY KEY, salt TEXT NOT NULL);
-- Other founder sites (2026-12-05: miaperatransportation.com). Same cookieless counter, kept apart from promovote.com visits.
CREATE TABLE IF NOT EXISTS site_visits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  site TEXT NOT NULL,
  day TEXT NOT NULL,
  path TEXT NOT NULL,
  ref TEXT,
  country TEXT,
  device TEXT,
  visitor TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_site_visits_site_day ON site_visits(site, day);

-- Duel picks (web test 2026-10-16): which of two promos a visitor picked. visitor = same daily salted hash as visits, no IP.
CREATE TABLE IF NOT EXISTS duel_picks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL,
  a TEXT NOT NULL,
  b TEXT NOT NULL,
  pick TEXT NOT NULL,
  visitor TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_duel_once ON duel_picks(day, visitor, a, b);

-- TikTok (founder request 2026-11-16): the founder's own TikTok account, created on first use by src/tiktok.js.
CREATE TABLE IF NOT EXISTS tiktok_auth (id TEXT PRIMARY KEY, mode TEXT NOT NULL, open_id TEXT, display_name TEXT, scope TEXT,
  access_enc TEXT NOT NULL, access_expires_at INTEGER NOT NULL, refresh_enc TEXT NOT NULL, refresh_expires_at INTEGER NOT NULL,
  connected_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS tiktok_posts (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL DEFAULT (datetime('now')),
  kind TEXT NOT NULL, video_path TEXT NOT NULL, caption TEXT, privacy TEXT, publish_id TEXT, status TEXT, error TEXT);

-- Instagram Reels (PromoVote's own account), created on first use by src/instagram.js. Off until the owner presses Start.
CREATE TABLE IF NOT EXISTS instagram_auth (id TEXT PRIMARY KEY, ig_id TEXT NOT NULL, username TEXT, token_enc TEXT NOT NULL,
  expires_at INTEGER NOT NULL DEFAULT 0, refresh_try_at INTEGER NOT NULL DEFAULT 0, bad INTEGER NOT NULL DEFAULT 0, connected_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS instagram_settings (id TEXT PRIMARY KEY, running INTEGER NOT NULL DEFAULT 0, hour INTEGER NOT NULL DEFAULT 18, note TEXT,
  misses INTEGER NOT NULL DEFAULT 0, ig_id TEXT);
CREATE TABLE IF NOT EXISTS instagram_queue (id INTEGER PRIMARY KEY AUTOINCREMENT, r2_key TEXT NOT NULL UNIQUE, sha256 TEXT UNIQUE,
  cover_key TEXT, caption TEXT NOT NULL, is_ai INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')),
  status TEXT NOT NULL DEFAULT 'waiting', manual INTEGER NOT NULL DEFAULT 0, post_day TEXT, wait_until INTEGER NOT NULL DEFAULT 0,
  tries INTEGER NOT NULL DEFAULT 0, container_id TEXT, container_at INTEGER, publish_at INTEGER, publish_tries INTEGER NOT NULL DEFAULT 0, media_id TEXT, permalink TEXT,
  done_at INTEGER, error TEXT);
