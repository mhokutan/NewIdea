-- LOCAL D1 ONLY. Undo score-strip.sql for TESTHANDLE.
delete from scout_stats where profile_id = (select id from profiles where handle = 'TESTHANDLE');
update calls set outcome = 'pending', resolved_at = null, score_delta = null
  where scout_profile_id = (select id from profiles where handle = 'TESTHANDLE') and score_delta = 40;
