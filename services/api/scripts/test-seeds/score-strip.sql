-- LOCAL D1 ONLY (wrangler dev / --local). Never run with --remote.
-- Mac retest R8j: gives a scout a score strip on the feed (score, streak, right calls).
-- Replace TESTHANDLE with the scout's handle (two places), then:
--   cd services/api && npx wrangler d1 execute promovote-db --local --file scripts/test-seeds/score-strip.sql
-- The scout needs at least 3 calls (make them in the app first). Undo: score-strip-undo.sql.
insert into scout_stats (profile_id, scout_score, level, calls_resolved_wbu, calls_correct_wbu, current_streak_weeks, best_streak_weeks)
  select id, 120, 2, 3, 2, 2, 2 from profiles where handle = 'TESTHANDLE' and type = 'scout'
  on conflict(profile_id) do update set scout_score = 120, level = 2, current_streak_weeks = 2, best_streak_weeks = 2;
update calls set outcome = case when rowid % 3 = 0 then 'incorrect' else 'correct' end,
  resolved_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), score_delta = 40
  where id in (select c.id from calls c join profiles p on p.id = c.scout_profile_id
               where p.handle = 'TESTHANDLE' and c.outcome = 'pending' order by c.created_at limit 3);
