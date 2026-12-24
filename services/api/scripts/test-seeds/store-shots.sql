-- LOCAL D1 ONLY (wrangler dev / --local). Never run with --remote.
-- Sample data for the store pictures of 1.3.0: 16 results, 11 right, 180 points, level 3, 4 open calls, the newest
-- result is a right call with 30 points (the yellow ticket). The 18+ app is hidden: it may not be in the pictures.
-- Replace TESTHANDLE with the scout's handle (one place), then:
--   cd services/api && npx wrangler d1 execute promovote-db --local --file scripts/test-seeds/store-shots.sql
-- Safe to run again (the dates move to today). It replaces every call of that scout.
create table if not exists shot_scout (id text);
delete from shot_scout;
insert into shot_scout select id from profiles where handle = 'TESTHANDLE' and type = 'scout';
update promos set status = 'paused' where creator_profile_id in (select id from profiles where handle = 'dovelet') and status = 'live';
delete from calls where scout_profile_id in (select id from shot_scout);
with pts(n, p, c) as (values (1,30,'w'),(2,20,'w'),(3,0,'w'),(4,5,'n'),(5,20,'w'),(6,10,'w'),(7,0,'w'),(8,30,'w'),(9,20,'w'),(10,0,'n'),(11,10,'w'),(12,5,'n'),(13,0,'w'),(14,20,'w'),(15,10,'w'),(16,0,'w')),
each as (select pr.id, p.handle, pr.lang, row_number() over (partition by p.handle order by pr.lang <> 'en', pr.id) k from promos pr join profiles p on p.id = pr.creator_profile_id where pr.status = 'live'),
pool as (select id, row_number() over (order by k, handle) n from each)
insert into calls (id, scout_profile_id, promo_id, choice, voter_ordinal, score_eligible, outcome, score_delta, is_called_it, created_at, resolved_at)
  select lower(hex(randomblob(16))), s.id, pool.id, case when pts.c = 'n' then 'not_for_me' else 'will_blow_up' end, 3 + pool.n, 1,
    case when pts.n is null then 'pending' when pts.p > 0 then 'correct' else 'incorrect' end, pts.p, coalesce(pts.p = 30, 0),
    case when pts.n is null then strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-' || (pool.n - 16) || ' hours') else strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-' || (8 * 24 + pool.n * 12) || ' hours') end,
    case when pts.n is null then null else strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-' || (pool.n * 12 - 11) || ' hours') end
  from pool join shot_scout s left join pts on pts.n = pool.n where pool.n <= 20;
insert into scout_stats (profile_id, scout_score, level, calls_resolved_wbu, calls_correct_wbu, called_it_count, current_streak_weeks, best_streak_weeks, freezes_available)
  select id, 180, 3, 13, 9, 2, 3, 3, 1 from shot_scout where true
  on conflict (profile_id) do update set scout_score = 180, level = 3, called_it_count = 2, current_streak_weeks = 3, best_streak_weeks = 3, freezes_available = 1;
drop table shot_scout;
