-- LOCAL D1 ONLY (wrangler dev --local). NEVER run with --remote: it replaces the calls of the sample scout.
-- PromoVote 1.2.0 store shots, sample scout "Nova Pine" (every local scout profile with that display name).
-- For 07-profil-sonuclar and 01-akis: 16 results, 11 right, 69%, 2 early hits, 4 open calls, sum exactly 180.
-- One right call pays 10, 20 or 30: 2 x 30 + 3 x 20 + 6 x 10 = 180. Wrong calls pay 0. Device date: 2027-01-20.
drop trigger if exists shots_call_date;
delete from calls where scout_profile_id in (select id from profiles where display_name = 'Nova Pine' and type = 'scout');
delete from scout_stats where profile_id in (select id from profiles where display_name = 'Nova Pine' and type = 'scout');
-- 180 points = level 3 (100 to 224), 45 points to level 4. A streak of 3 weeks has no saved week yet (the first comes at 4).
insert into scout_stats (profile_id, scout_score, level, calls_resolved_wbu, calls_correct_wbu, called_it_count, current_streak_weeks, best_streak_weeks, freezes_available)
  select id, 180, 3, 12, 9, 2, 3, 3, 0 from profiles where display_name = 'Nova Pine' and type = 'scout';
with r(slug, choice, outcome, points, mult, early, called, resolved, ordinal) as (values
  ('dropolis-parcel-to-mars', 'will_blow_up', 'correct', 30, 3, 1, '2027-01-12T15:00:00.000Z', '2027-01-19T15:52:00.000Z', 2),
  ('dovelet-home-screen', 'will_blow_up', 'correct', 20, 2, 0, '2027-01-12T14:00:00.000Z', '2027-01-19T14:52:00.000Z', 5),
  ('nicheable-taxes-january', 'will_blow_up', 'incorrect', 0, 1, 0, '2027-01-11T15:00:00.000Z', '2027-01-18T15:52:00.000Z', 9),
  ('poleris-two-minutes', 'will_blow_up', 'correct', 20, 2, 0, '2027-01-11T14:00:00.000Z', '2027-01-18T14:52:00.000Z', 4),
  ('hauling-empire-run-the-company', 'will_blow_up', 'correct', 30, 3, 1, '2027-01-09T15:00:00.000Z', '2027-01-16T15:52:00.000Z', 1),
  ('nicheable-new-plan', 'not_for_me', 'correct', 10, 1, 0, '2027-01-07T15:00:00.000Z', '2027-01-14T15:52:00.000Z', 12),
  ('hauling-empire-start-small', 'will_blow_up', 'correct', 10, 1, 0, '2027-01-07T14:00:00.000Z', '2027-01-14T14:52:00.000Z', 11),
  ('nicheable-plan-track', 'not_for_me', 'incorrect', 0, 1, 0, '2027-01-05T15:00:00.000Z', '2027-01-12T15:52:00.000Z', 8),
  ('hauling-empire-depot-day', 'will_blow_up', 'correct', 20, 2, 0, '2027-01-04T15:00:00.000Z', '2027-01-11T15:52:00.000Z', 6),
  ('poleris-calm', 'will_blow_up', 'correct', 10, 1, 0, '2027-01-04T14:00:00.000Z', '2027-01-11T14:52:00.000Z', 10),
  ('nicheable-simple-pages', 'will_blow_up', 'incorrect', 0, 1, 0, '2027-01-01T15:00:00.000Z', '2027-01-08T15:52:00.000Z', 7),
  ('hauling-empire-first-truck', 'will_blow_up', 'correct', 10, 1, 0, '2027-01-01T14:00:00.000Z', '2027-01-08T14:52:00.000Z', 14),
  ('nicheable-grades-trips', 'not_for_me', 'correct', 10, 1, 0, '2026-12-30T15:00:00.000Z', '2027-01-06T15:52:00.000Z', 9),
  ('hauling-empire-deliveries', 'will_blow_up', 'incorrect', 0, 1, 0, '2026-12-30T14:00:00.000Z', '2027-01-06T14:52:00.000Z', 13),
  ('poleris-21-day', 'will_blow_up', 'correct', 10, 1, 0, '2026-12-28T15:00:00.000Z', '2027-01-04T15:52:00.000Z', 12),
  ('hauling-empire-depot-night', 'not_for_me', 'incorrect', 0, 1, 0, '2026-12-28T14:00:00.000Z', '2027-01-04T14:52:00.000Z', 15),
  ('hauling-empire-ipad', 'will_blow_up', 'pending', null, null, 0, '2027-01-20T14:00:00.000Z', null, 2),
  ('poleris', 'will_blow_up', 'pending', null, null, 0, '2027-01-19T15:00:00.000Z', null, 3),
  ('nicheable-planners', 'not_for_me', 'pending', null, null, 0, '2027-01-18T15:00:00.000Z', null, 4),
  ('hauling-empire-border-night', 'will_blow_up', 'pending', null, null, 0, '2027-01-16T15:00:00.000Z', null, 5)
)
insert into calls (id, scout_profile_id, promo_id, choice, voter_ordinal, is_valid, score_eligible, outcome, multiplier, score_delta, is_called_it, created_at, resolved_at)
  select lower(hex(randomblob(16))), p.id, pr.id, r.choice, r.ordinal, 1, 1, r.outcome, r.mult, r.points, r.early, r.called, r.resolved
  from r join promos pr on pr.slug = r.slug join profiles p on p.display_name = 'Nova Pine' and p.type = 'scout';
