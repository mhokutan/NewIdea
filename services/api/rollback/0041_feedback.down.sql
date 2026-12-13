-- Undo of migrations/0041_feedback.sql. Run by hand only with the founder's yes, then delete the 0041_feedback row from
-- d1_migrations so wrangler stays in sync. Removes every feedback item and reply.
drop table if exists feedback_limits;
drop table if exists feedback;
