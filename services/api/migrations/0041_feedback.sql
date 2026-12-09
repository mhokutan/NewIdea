-- In-app feedback (Geri bildirim, 2026-12-09, Hauling Empire pattern). Docs: docs/geri-bildirim.md.
-- People send an idea, a bug, a question or a complaint from the Profile tab (guests too); the founder answers from
-- promovote.com/admin/geri-bildirim and the answer shows in the app. Never stores an email, a name or an IP.
-- Applying this to the live database needs the founder's yes on that day. Undo: rollback/0041_feedback.down.sql.
create table if not exists feedback (
  id text primary key,
  profile_id text references profiles(id) on delete cascade,   -- signed in sender; the 30 day hard delete removes the rows
  device_hash text,                      -- salted SHA-256 of the app install id (never the id itself); how a guest finds their own items
  category text not null check (category in ('idea', 'bug', 'question', 'complaint')),
  text text not null check (length(text) between 1 and 2000),
  app_version text check (app_version is null or length(app_version) <= 20),
  platform text check (platform is null or platform in ('ios', 'android', 'web')),
  os_version text check (os_version is null or length(os_version) <= 20),
  device_model text check (device_model is null or length(device_model) <= 40),
  lang text check (lang is null or length(lang) <= 5),
  status text not null default 'new' check (status in ('new', 'read', 'answered', 'closed')),
  reply text check (reply is null or length(reply) between 1 and 2000),
  replied_at text,
  reply_seen_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  check (profile_id is not null or device_hash is not null)
);
create index if not exists feedback_profile on feedback(profile_id, created_at);
create index if not exists feedback_device on feedback(device_hash, created_at);
create index if not exists feedback_status on feedback(status, created_at);
create index if not exists feedback_created on feedback(created_at);
