-- Undo of migrations/0040_chains.sql. Run by hand only with the founder's yes, then delete the 0040_chains row from
-- d1_migrations so wrangler stays in sync. Removes every chain, member, invite and count.
drop table if exists chain_flags;
drop table if exists chain_daily;
drop table if exists chain_requests;
drop table if exists chain_invites;
drop table if exists chain_members;
drop table if exists chains;
drop index if exists calls_created;
