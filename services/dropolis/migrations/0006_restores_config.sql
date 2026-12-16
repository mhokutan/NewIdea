-- dropolis-db, migration 0006 (Dropolis 1.2, audit 2026-12-16). APPLIED on the live dropolis-db on 2026-12-16 (owner
-- yes in the server session) with the D1 tool, d1_migrations row 6.
-- Safe to run twice (if not exists). Applied with the D1 tool, also run:
--   insert into d1_migrations (name) values ('0006_restores_config.sql');
-- purchase_restores: a one time item (Starter Pack, City Card) given to another game account of the same store buyer
-- (reinstall, new phone), without gems. One row per (purchase, account): first and last time and how many times.
-- purchase_key: Android the purchase token, iOS the original transaction id. At most 5 accounts per purchase
-- (the Worker checks; the ledger owner counts as one).
create table if not exists purchase_restores (
  platform text not null check (platform in ('ios', 'android')),
  purchase_key text not null,
  user_id text not null references users(id) on delete cascade,
  product_id text not null,
  transaction_id text not null,
  client_transaction_id text not null,
  sandbox integer not null default 0,
  created_at text not null,
  last_at text not null,
  times integer not null default 1,
  primary key (platform, purchase_key, user_id)
);
create index if not exists purchase_restores_user on purchase_restores(user_id);
create index if not exists purchase_restores_tx on purchase_restores(platform, transaction_id);

-- live_config: remote switches for GET /v1/config without a deploy (one SQL line). Only known keys are read:
-- shop (both stores), shopIos, shopAndroid, feedback, community (booleans stored as 0 / 1). A missing row uses the
-- Worker's default.
create table if not exists live_config (
  key text primary key check (key in ('shop', 'shopIos', 'shopAndroid', 'feedback', 'community')),
  value integer not null check (value in (0, 1)),
  updated_at text not null
);

-- purchase_acks: Android one time items the server acknowledged with Google (or found acknowledged). A repeat verify
-- without a row here tries the acknowledge again. Gem packs are never acknowledged by the server (the game consumes).
create table if not exists purchase_acks (
  platform text not null,
  transaction_id text not null,
  acked_at text not null,
  primary key (platform, transaction_id)
);
