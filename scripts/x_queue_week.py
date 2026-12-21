# X queue for 2026-12-22 to 2026-12-28: 10 plain posts a day, no links.
# Usage: python3 scripts/x_queue_week.py > week.sql (then apply to promovote-db, social_posts only).
import sys
HOURS = [11, 12, 13, 14, 16, 17, 18, 20, 21, 23]
DAYS = {
"2026-12-22": [
 ("pv", "Holiday week on PromoVote: Today's Drop still has seven fresh promos every day."),
 ("q", "Indie devs: what is the one feature you cut this year and do not miss? #indiedev"),
 ("he", "Hauling Empire 2.5.10: big fleets are grouped by type now. Search Hauling Empire on the App Store."),
 ("pol", "Poleris 2.10: a new Today screen with your intention and one clear next step. Search Poleris on the App Store."),
 ("q", "Players: cozy game or hard game for a long winter night? #mobilegames"),
 ("dro", "Dropolis: goals tell you what to build next, so the start feels clearer. Search Dropolis on Google Play."),
 ("pv", "Not for me or Will blow up. Two buttons, one call per promo."),
 ("dov", "Dovelet: their latest note or emoji on your home screen. Search Dovelet on the App Store."),
 ("q", "Founders: what will you stop doing in 2027? #startup"),
 ("ni", "Nicheable: a rental tax tracker page to get January in order. Find Nicheable on Etsy."),
],
"2026-12-23": [
 ("q", "Gamers: which trailer this year made you install a game right away? #gaming"),
 ("pv", "On PromoVote the promo is the post. Creators have profiles, scouts make the calls."),
 ("he", "Hauling Empire 2.5.10: find any vehicle fast by its plate. Search Hauling Empire on the App Store."),
 ("dro", "Dropolis: shorter waits at the start, so your city grows sooner. Search Dropolis on Google Play."),
 ("q", "Makers: do you plan your launches around holidays or ignore them? #buildinpublic"),
 ("pol", "Poleris 2.10: the morning ritual now takes 4 short steps. Search Poleris on the App Store."),
 ("pv", "Results of a call come in seven days. Right calls grow your Scout Score."),
 ("dov", "Dovelet: see your partner's mood next to their last note. Search Dovelet on the App Store."),
 ("q", "Indie devs: biggest lesson from your first store review? #gamedev"),
 ("ni", "Nicheable: monthly planner pages you can print as many times as you like. Find Nicheable on Etsy."),
],
"2026-12-24": [
 ("pv", "Christmas Eve. Seven promos, a few calls, then back to the family."),
 ("q", "Players: what game are you playing over the holidays? #mobilegames"),
 ("pol", "Poleris: start 2027 with one intention, and see it on Today every day. Search Poleris on the App Store."),
 ("he", "Hauling Empire: refill truck stops with your own idle tankers. Search Hauling Empire on the App Store."),
 ("q", "Founders: are you working today, even a little? Be honest. #startup"),
 ("dov", "Dovelet: a small heart flower you grow together. Search Dovelet on the App Store."),
 ("dro", "Dropolis: a city game where couriers, robots and power plants keep things moving. Search Dropolis on Google Play."),
 ("pv", "Following shows new promos from creators you follow. Newest first, no ranking."),
 ("q", "Indie devs: which screenshot from this year are you most proud of? #indiedev"),
 ("ni", "Nicheable: plain planner pages, no clutter, for a calm new year. Find Nicheable on Etsy."),
],
"2026-12-25": [
 ("pv", "Merry Christmas from PromoVote. Today's Drop is waiting when you have a quiet minute."),
 ("q", "Players: best gift you ever got that was a game? #gaming"),
 ("he", "Hauling Empire: your own truck in its own paint on the delivery screen. Search Hauling Empire on the App Store."),
 ("pol", "Poleris: a sunrise moment after each ritual. Search Poleris on the App Store."),
 ("q", "Makers: what are you grateful for in your work this year? #buildinpublic"),
 ("dro", "Dropolis: build plants and solar farms so every building has power. Search Dropolis on Google Play."),
 ("pv", "Creators share, scouts call. On PromoVote creators cannot vote."),
 ("dov", "Dovelet: waiting for your partner? A preview for two shows what you will share. Search Dovelet on the App Store."),
 ("q", "Indie devs: are you taking today fully off? #indiedev"),
 ("ni", "Nicheable: E-Ink planners for writing by hand on your tablet. Find Nicheable on Etsy."),
],
"2026-12-26": [
 ("q", "This or that: holiday sale or new year update? #gamedev"),
 ("pv", "Weekend tip: three days with calls keeps your weekly streak alive."),
 ("pol", "Poleris 2.10: an account is optional now, so the start is gentler. Search Poleris on the App Store."),
 ("he", "Hauling Empire: holding management costs are capped at 30 percent. Search Hauling Empire on the App Store."),
 ("q", "Players: do you read patch notes or just play? #mobilegames"),
 ("dov", "Dovelet: one app for two people, with notes, moods and a shared creature. Search Dovelet on the App Store."),
 ("dro", "Dropolis: VIP orders and lunch rushes keep your couriers busy. Search Dropolis on Google Play."),
 ("pv", "Explore on PromoVote: creators, categories and hashtags in one place."),
 ("q", "Founders: one tool you started using this year and kept? #startup"),
 ("ni", "Nicheable: grade and trip planner pages for the next school term. Find Nicheable on Etsy."),
],
"2026-12-27": [
 ("pv", "Sunday drop: seven short promos. Which one blows up?"),
 ("q", "Indie devs: what is on your roadmap for January? #indiedev"),
 ("he", "Hauling Empire 2.5.9: big fleets get short truck cards that are easier to tap. Search Hauling Empire on the App Store."),
 ("pol", "Poleris: your 2027 vision board as a card you can share. Search Poleris on the App Store."),
 ("q", "Players: which game do you want a sequel to in 2027? #gaming"),
 ("dro", "Dropolis: pack orders by hand or let the robots take over. Search Dropolis on Google Play."),
 ("pv", "A wrong call costs nothing on PromoVote. Skip is free too."),
 ("dov", "Dovelet: put your partner's last note on your home screen. Search Dovelet on the App Store."),
 ("q", "Makers: monthly goals or yearly goals? #buildinpublic"),
 ("ni", "Nicheable: a simple budget page to start the year. Find Nicheable on Etsy."),
],
"2026-12-28": [
 ("q", "Founders: what was your best week of 2026 and why? #startup"),
 ("pv", "Last week of 2026. Make your calls and see how your Scout Score ends the year."),
 ("pol", "Poleris: New Year intentions, and a calm recap of your week. Search Poleris on the App Store."),
 ("he", "Hauling Empire: grow from one truck to ships and a holding group. Search Hauling Empire on the App Store."),
 ("q", "Players: how many hours did you play this holiday? #mobilegames"),
 ("dov", "Dovelet: share your invite code and your partner joins your space. Search Dovelet on the App Store."),
 ("dro", "Dropolis: set clear goals and watch the city grow. Search Dropolis on Google Play."),
 ("pv", "Duel on PromoVote: two promos side by side. Pick the one that blows up."),
 ("q", "Indie devs: one word for your 2026? #gamedev"),
 ("ni", "Nicheable: habit and goal pages for a fresh start in January. Find Nicheable on Etsy."),
],
}
q = lambda s: "'" + s.replace("'", "''") + "'"
out = []
for day, posts in DAYS.items():
    assert len(posts) == 10, day
    for h, (tag, body) in zip(HOURS, posts):
        assert len(body) <= 280 and "http" not in body and "www." not in body and ".com" not in body, body
        out.append(f"INSERT INTO social_posts (id, network, body, scheduled_at, status) VALUES ({q(f'{day}-{h:02d}00-{tag}')}, 'x', {q(body)}, '{day}T{h:02d}:00:00.000Z', 'queued');")
print("\n".join(out))
