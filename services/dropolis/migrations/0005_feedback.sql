-- dropolis-db, migration 0005 (owner decision 2026-12-09): in-game feedback, replies shown in the game.
-- APPLIED on the live dropolis-db on 2026-12-10 (owner yes) with the D1 tool, recorded by hand in d1_migrations. Design: docs/GERI-BILDIRIM-TASARIM.md in the game repo.
-- category: idea, bug, question, complaint. text: at most 1000 characters (checked by the Worker). diag: small JSON
-- (app version, platform, device, language, mission, level, quality). Rows go with the account (DELETE /v1/me).
create table feedback (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  category text not null check (category in ('idea', 'bug', 'question', 'complaint')),
  text text not null,
  app_version text,
  platform text,
  lang text,
  mission integer,
  diag text,
  created_at text not null,
  status text not null default 'new' check (status in ('new', 'answered', 'closed')),
  reply text,
  reply_lang text,
  replied_at text,
  reply_seen_at text,
  reply_by text
);
create index feedback_user on feedback(user_id, created_at);
create index feedback_status on feedback(status, created_at);
