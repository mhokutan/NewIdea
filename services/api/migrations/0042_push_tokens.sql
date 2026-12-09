-- Race news push (Zincir Yarışı notifications, 1.1.0, founder 2026-12-09: notification reminders ship with 1.1.0).
-- Number 0042 because 0041 is taken by the feedback branch (feat/geri-bildirim). Applying this to the live database
-- needs the founder's yes on that day. Undo: rollback/0042_push_tokens.down.sql.
-- A row exists only after the person turned on "Race news" in the app settings and allowed notifications; turning
-- it off deletes the row. Creators never get one.
create table if not exists push_tokens (
  token text primary key check (length(token) between 20 and 200),   -- Expo push token (ExponentPushToken[...])
  profile_id text not null references profiles(id) on delete cascade,
  platform text not null check (platform in ('ios', 'android')),
  lang text not null default 'en',
  tz text,                                -- IANA time zone from the phone, for quiet hours (21:00 to 09:00)
  opt_in integer not null default 1,      -- kept for clarity; opting out deletes the row
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  last_sent_at text
);
create index if not exists push_tokens_profile on push_tokens(profile_id);
-- What the race news job last told a person: at most one a week, each mark and each season once.
create table if not exists push_race_state (
  profile_id text primary key references profiles(id) on delete cascade,
  since text not null,                    -- friends counted after this time are news
  close_for integer,                      -- the next mark we already said is close
  season_sent text,                       -- the season whose "7 days left" we already sent
  last_sent_at text
);
-- Expo receipts to check an hour later (a token that says DeviceNotRegistered is removed).
create table if not exists push_receipts (
  id text primary key,
  token text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
