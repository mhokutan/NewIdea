-- Gerçek kullanıcı (founder request 2026-12-11, docs/gercek-kullanici.md): the admin counts only real people.
-- NOT APPLIED on the live promovote-db yet. Apply only with the founder's go:
--   npx wrangler d1 migrations apply promovote-db --remote
-- Until it is applied the API keeps working (every write that uses these columns falls back to the old form) and the
-- admin page says the counts wait for this migration.
--
-- "user".is_test: set to 1 by the API when a signed in request carries the header "X-PromoVote-Test: 1" (development
-- and Mac mini test builds of the app) or a HeadlessChrome User-Agent. Never set back to 0. Same rule as Dropolis
-- (services/dropolis/migrations/0003_is_test.sql).
alter table "user" add column is_test integer not null default 0;

-- app_events: the same test mark for guest devices, and the app version that sent the event (released versions are a
-- list on the admin side, RELEASED_VERSIONS). Rows written before this migration have app_version null and count as
-- a released version.
alter table app_events add column is_test integer not null default 0;
alter table app_events add column app_version text;
create index app_events_test on app_events(viewer_key) where is_test = 1;
create index app_events_day on app_events(day);
