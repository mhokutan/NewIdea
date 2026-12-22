-- LOCAL D1 ONLY (wrangler dev --local). NEVER run with --remote: it replaces the calls of the sample scout.
-- PromoVote 1.2.0 store shots, sample scout "Nova Pine" (every local scout profile with that display name).
-- For 03-bilet: no calls yet, 180 points on the strip, and every NEW call gets the date 2027-01-20, so the ticket says
-- "result on 27 January". The date comes from the server's row, not from the phone. Run magaza-1.2.0-profil.sql AFTER the
-- 03 shots (it removes the trigger again).
drop trigger if exists shots_call_date;
delete from calls where scout_profile_id in (select id from profiles where display_name = 'Nova Pine' and type = 'scout');
delete from scout_stats where profile_id in (select id from profiles where display_name = 'Nova Pine' and type = 'scout');
-- 180 points = level 3 (100 to 224), 45 points to level 4. A streak of 3 weeks has no saved week yet (the first comes at 4).
insert into scout_stats (profile_id, scout_score, level, calls_resolved_wbu, calls_correct_wbu, called_it_count, current_streak_weeks, best_streak_weeks, freezes_available)
  select id, 180, 3, 12, 9, 2, 3, 3, 0 from profiles where display_name = 'Nova Pine' and type = 'scout';
create trigger shots_call_date after insert on calls begin
  update calls set created_at = '2027-01-20T14:41:00.000Z' where id = new.id;
end;
