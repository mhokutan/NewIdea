-- Zincir Yarışı (chain race), first version (founder 2026-12-08: "tamam bunu promovote a yapalim").
-- Behind the CHAINS_ON switch (off by default). Design: docs/ZINCIR-YARISI-TASARIM.md. Undo: rollback/0040_chains.down.sql.
-- Applying this to the live database needs the founder's yes on that day.
create table if not exists chains (
  id text primary key,
  name text not null check (length(name) between 2 and 40),
  owner_profile_id text unique references profiles(id) on delete set null,  -- owner left: the hourly job hands the chain to the first counted member
  flag_profile_id text references profiles(id) on delete set null,   -- a creator the chain carries as its flag
  flag_promo_id text references promos(id) on delete set null,       -- or one promo
  season text not null default 's1',
  is_test integer not null default 0,   -- made by the App Review account; never on the leaderboard
  status text not null default 'active' check (status in ('active', 'closed')),
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create table if not exists chain_members (
  profile_id text primary key references profiles(id) on delete cascade,
  chain_id text not null references chains(id) on delete cascade,
  inviter_profile_id text references profiles(id) on delete set null,
  depth integer not null default 0,
  joined_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  counted_at text,                       -- 3 calls on 2 different UTC days after joining, account at least 3 days old
  last_call_at text,                     -- live = counted and a call in the last 7 days
  live integer not null default 0,
  member_no integer,                     -- order of counting inside the chain (the numbered founder badge)
  status text not null default 'pending' check (status in ('pending', 'counted', 'review')),
  device_hash text                       -- salted SHA-256 of the app device id (never the id itself); same device twice in one chain goes to review
);
create index if not exists chain_members_chain on chain_members(chain_id, status);
create index if not exists chain_members_inviter on chain_members(inviter_profile_id);
create index if not exists chain_members_device on chain_members(chain_id, device_hash);
create table if not exists chain_invites (
  code text primary key check (length(code) between 8 and 16),
  chain_id text not null references chains(id) on delete cascade,
  inviter_profile_id text not null references profiles(id) on delete cascade,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  expires_at text not null,              -- 48 hours; an unused invite frees its seat by itself
  used_by text references profiles(id) on delete set null,
  used_at text,
  revoked_at text
);
create index if not exists chain_invites_inviter on chain_invites(inviter_profile_id, created_at);
create table if not exists chain_requests (
  id text primary key,
  chain_id text not null references chains(id) on delete cascade,
  profile_id text not null references profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  device_hash text,                      -- same salted hash as chain_members, carried over when the owner accepts
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  decided_at text,
  unique (chain_id, profile_id)
);
create table if not exists chain_daily (
  chain_id text not null references chains(id) on delete cascade,
  day text not null,
  members integer not null,
  counted integer not null,
  live integer not null,
  primary key (chain_id, day)
);
create table if not exists chain_flags (
  id integer primary key autoincrement,
  chain_id text not null references chains(id) on delete cascade,
  profile_id text references profiles(id) on delete set null,
  reason text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  decision text
);
create unique index if not exists chain_flags_once on chain_flags(chain_id, reason, coalesce(profile_id, '')) where decision is null;

-- The hourly herd check reads calls by time.
create index if not exists calls_created on calls(created_at);
