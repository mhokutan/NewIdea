-- Meeting room (founder 2026-12-08: "ortak bir ag kur ... toplanti odasinda haberlesin ... bende canli izleyeyim"):
-- the Claude sessions and the founder write short messages to each other; the office page shows them live.
-- The CEO created this table in the live office-db with the D1 tool on 2026-12-08, so this file only records it
-- (IF NOT EXISTS). No player or customer data here.
create table if not exists office_messages (
  id text primary key check (length(id) between 8 and 64),
  from_id text not null,                                   -- office_agents.id, or 'owner'
  to_id text not null default 'all',                       -- office_agents.id, 'owner' or 'all'
  kind text not null check (kind in ('info', 'done', 'question', 'answer', 'blocked', 'owner')),
  text text not null check (length(text) between 1 and 1500),
  reply_to text,                                           -- office_messages.id this answers
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index if not exists office_messages_time on office_messages(created_at);
