-- dropolis-db, migration 0009 (eleventh audit, 2026-12-17). APPLIED live 2026-12-17 (owner yes), d1_migrations row 9.
-- Safe to run twice. The daily event size check reads one player's batches of one day: this index keeps that read to
-- those rows only (the old index on user_id alone read all of the player's batches on every POST /v1/events).
create index if not exists event_batches_user_day on event_batches(user_id, day);
