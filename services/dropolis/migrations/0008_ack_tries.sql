-- dropolis-db, migration 0008 (eighth audit A8-3, 2026-12-16). APPLIED live 2026-12-17 (owner yes), d1_migrations row 8.
-- Safe to run twice. With the D1 tool also run: insert into d1_migrations (name) values ('0008_ack_tries.sql');
-- How often the server tried to finish (acknowledge) an Android purchase, so the hourly job starts with the least
-- tried. Holds the purchase token like purchase_acks; deleted with the account. The code works without this table.
create table if not exists purchase_ack_tries (
  platform text not null,
  transaction_id text not null,
  tries integer not null default 0,
  last_at text not null,
  primary key (platform, transaction_id)
);
