-- Undo 0042_push_tokens.sql (only with the founder's yes). Drops the race news push tables.
drop table if exists push_receipts;
drop table if exists push_race_state;
drop table if exists push_tokens;
