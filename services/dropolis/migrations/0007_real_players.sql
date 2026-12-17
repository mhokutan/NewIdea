-- dropolis-db, migration 0007 (CEO request 2026-12-16): the "real player" rule in one place on the server.
-- APPLIED on the live dropolis-db on 2026-12-17 (owner yes) with the D1 tool, d1_migrations row 7. Safe to run twice. With the D1 tool also run:
--   insert into d1_migrations (name) values ('0007_real_players.sql');
-- Rule (game repo docs/inceleme/GERCEK-OYUNCU-KURALI.md): a player is real unless one of these is true:
--   test_flag   users.is_test = 1, or any of the player's events says is_test = 1
--   emulator    an event's device_model is virtual (sdk_gphone*, "Android SDK built for*", *mulator*, iPhone99,*)
--   team        the player is in team_users (our own phones)
--   not_public  the first event's app version was not public on that platform when the player was created
--               (App Review, TestFlight, Play pre-launch robots, internal testing, our own checks of a new build)
-- Players with no events at all are "no_events" (they never got past the first screen; not counted as real).
-- "real" can be faked by a modified client (it rests on what the game reports): these numbers are for the team only
-- and never trigger a reward or a payment.
-- Add a public_releases row right after this migration for every store version already public (Android 1.0.6!) and
-- on every new release; a version without a row makes its players "not_public".

-- When each version became public in each store (the desktop session adds a row on every release).
create table if not exists public_releases (
  platform text not null check (platform in ('android', 'ios')),
  version text not null,
  public_from text not null,
  primary key (platform, version)
);
-- First fill from the rule document (dates close, the desktop corrects them from Play Console and App Store Connect).
insert or ignore into public_releases (platform, version, public_from) values
  ('android', '1.0.0', '2026-11-08'), ('android', '1.0.1', '2026-11-14'), ('android', '1.0.2', '2026-11-19'),
  ('android', '1.0.4', '2026-12-03'), ('android', '1.0.5', '2026-12-07T04:00');

-- Our own phones (user ids only; no names). Filled by the desktop or the CEO, or by the hidden switch in the game.
create table if not exists team_users (
  user_id text primary key references users(id) on delete cascade,
  added_at text not null
);

-- One row per player with its class. Read by GET /v1/admin/players/weekly and by the promovote.com admin page
-- (binding DROPOLIS_DB): every count of "players" should read this view, never users alone.
drop view if exists player_class;
create view player_class as
with ev as (
  select b.user_id, b.day,
         json_extract(j.value, '$.props.platform') as p,
         json_extract(j.value, '$.props.device_model') as m,
         json_extract(j.value, '$.props.app_version') as v,
         json_extract(j.value, '$.props.is_test') as t
  -- a malformed batch never breaks the view (tenth audit A10-2)
  from event_batches b, json_each(case when json_valid(b.payload) then b.payload else '[]' end) j
),
per as (
  select u.id, u.created_at, u.is_test,
         max(ev.p) as platform,
         coalesce(max(ev.t = 1 or ev.t = 'true'), 0) as ev_test,
         count(distinct ev.day) as days,
         coalesce(max(ev.m like 'sdk_gphone%' or ev.m like 'Android SDK built for%' or ev.m like '%mulator%' or ev.m like 'iPhone99,%'), 0) as virt,
         -- the version of the player's EARLIEST batch (ninth audit A9-4: min() on text put 1.0.10 before 1.0.6)
         (select json_extract(j2.value, '$.props.app_version') from event_batches b2, json_each(case when json_valid(b2.payload) then b2.payload else '[]' end) j2
           where b2.user_id = u.id and json_extract(j2.value, '$.props.app_version') is not null
           order by b2.id, cast(j2.key as integer) limit 1) as first_v,
         count(ev.user_id) as n_events
  from users u left join ev on ev.user_id = u.id
  group by u.id
)
select id, created_at,
  -- one of android, ios, web, other (ninth audit A9-6: the client's text is not shown as is)
  case lower(coalesce(platform, '')) when 'android' then 'android' when 'ios' then 'ios' when 'web' then 'web' else 'other' end as platform,
  days, first_v,
  case
    when is_test = 1 or ev_test = 1 then 'test_flag'
    when virt = 1 then 'emulator'
    when id in (select user_id from team_users) then 'team'
    when n_events = 0 then 'no_events'
    when not exists (select 1 from public_releases r where r.platform = lower(per.platform) and r.version = per.first_v and r.public_from <= per.created_at) then 'not_public'
    else 'real'
  end as kind
from per;
