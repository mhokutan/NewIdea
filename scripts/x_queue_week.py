# X queue for 2026-12-08 to 2026-12-14: 10 plain posts a day, no links.
# Usage: python3 scripts/x_queue_week.py > week.sql (then apply to promovote-db, social_posts only).
import sys
HOURS = [11, 12, 13, 14, 16, 17, 18, 20, 21, 23]
DAYS = {
"2026-12-08": [
 ("pv", "Tuesday drop is ready. Seven short promos, one call each. Will blow up or Not for me?"),
 ("q", "Indie devs: what is the smallest feature that made players happiest? #indiedev"),
 ("he", "Hauling Empire 2.5.8 adds a How do I grow faster card with up to three next steps. Search Hauling Empire on the App Store."),
 ("pol", "Poleris is now built around your 369 day: morning 3, afternoon 6, evening 9 on your Today screen. Search Poleris on the App Store."),
 ("q", "Players: do you like games that tell you what to do next, or games that let you figure it out? #gaming"),
 ("dro", "Dropolis 1.0.1: a login streak with rewards up to day 100. Search Dropolis on Google Play."),
 ("pv", "Check every call you made on PromoVote: your accuracy, your Scout Score and your weekly streak."),
 ("dov", "Dovelet shows their latest note, their mood and your days together right on your home screen. Search Dovelet on the App Store."),
 ("q", "Founders: what is one thing you stopped doing this year that saved you time? #startup"),
 ("ni", "Nicheable: plain planner pages for a calm end of the year. Find Nicheable on Etsy."),
],
"2026-12-09": [
 ("q", "This or that: a city builder on Mars or a trucking company on Earth? #mobilegames"),
 ("pv", "Creators on PromoVote get a profile page with logo, banner and links. Scouts make the calls."),
 ("he", "Hauling Empire 2.5.8: Service all due puts every truck that needs service in the shop with one tap. Search Hauling Empire on the App Store."),
 ("dro", "Dropolis 1.0.1 adds a season bonus crate and a new City Festival. Search Dropolis on Google Play."),
 ("q", "Makers: what is your rule for when to ship? #buildinpublic"),
 ("pol", "Poleris now gives you a calm recap of your week. Search Poleris on the App Store."),
 ("pv", "Today's Drop brings seven short promos from creators every day. Make your call on every one."),
 ("dov", "Dovelet: one tap buzzes their phone, then send a note, a thank you or an emoji. Search Dovelet on the App Store or Google Play."),
 ("q", "Indie devs: one tip for your first trailer? #gamedev"),
 ("ni", "Nicheable's college grade tracker: finals week, sorted. Find Nicheable on Etsy."),
],
"2026-12-10": [
 ("pv", "Halfway through the week. How many of your calls are right so far?"),
 ("q", "Players: what is the best update a game you love ever shipped? #gaming"),
 ("pol", "Poleris has a 7 day New Year intentions journey. Start it any day. Search Poleris on the App Store."),
 ("he", "Hauling Empire 2.5.8: guild substitute drivers cost less and leave when your own driver is back. Search Hauling Empire on the App Store."),
 ("q", "Founders: do you plan the year in December or in January? #startup"),
 ("dov", "Dovelet 1.1: shared lists for to do and shopping, on both phones. Search Dovelet on the App Store."),
 ("dro", "Dropolis: keep oxygen and food up and your Mars colony grows. Search Dropolis on Google Play."),
 ("pv", "Fair by design: paying never buys a chart spot on PromoVote, and your Scout Score has no cash value."),
 ("q", "Indie devs: Discord, X or Reddit, where do your players talk to you most? #indiedev"),
 ("ni", "Nicheable's rental tax tracker: get your host numbers ready before tax season. Find Nicheable on Etsy."),
],
"2026-12-11": [
 ("q", "This or that: one big launch or a slow quiet start? #buildinpublic"),
 ("pv", "Two promos side by side, one tap. That is Duel on PromoVote."),
 ("he", "Hauling Empire: supplier invoices can be paid as far as your cash covers, oldest due date first. Search Hauling Empire on the App Store."),
 ("dro", "Dropolis 1.0.1 adds tabs to the Daily and Lab panels. Search Dropolis on Google Play."),
 ("q", "Players: which mobile game kept you playing for a whole year? #mobilegames"),
 ("pol", "Poleris: build a vision board with photos and sketches and export it as a wallpaper. Search Poleris on the App Store."),
 ("pv", "Save a promo to come back to it later, and share the ones you love with friends."),
 ("dov", "Dovelet works for long distance and for couples who live together. It starts once you both join. Search Dovelet on the App Store."),
 ("q", "Founders: what is the best advice you ignored? #startup"),
 ("ni", "Nicheable: E-Ink planners built for the tablet, not just resized. Find Nicheable on Etsy."),
],
"2026-12-12": [
 ("pv", "Weekend drop: seven promos, seven calls, then results in a week."),
 ("q", "Players: rainy weekend game or sunny weekend game? Name one. #gaming"),
 ("dro", "Dropolis: send couriers and drones, and let the robots build. Search Dropolis on Google Play."),
 ("he", "Hauling Empire 2.5.7: Auto-HR hires drivers for trucks that have none, with a daily summary. Search Hauling Empire on the App Store."),
 ("q", "Indie devs: what do you do when a review is unfair? #indiedev"),
 ("pol", "Poleris: choose 1, 3 or 5 affirmations a day. Search Poleris on the App Store."),
 ("pv", "Creators can offer real gifts on PromoVote. They are never tied to your calls or follows."),
 ("dov", "Dovelet Memories: your photos from this day, plus a countdown to your next special day. Search Dovelet on the App Store."),
 ("q", "Makers: weekend project or weekend off? #buildinpublic"),
 ("ni", "Nicheable: undated planners, so you can start the new year whenever you want. Find Nicheable on Etsy."),
],
"2026-12-13": [
 ("q", "This or that: games with no ads, or free games with ads? #gamedev"),
 ("pv", "Call it before the crowd. Seven days later you see if you were right."),
 ("he", "Hauling Empire 2.5.7: the Loads tab opens on the most profitable loads first. Search Hauling Empire on the App Store."),
 ("dov", "Dovelet: if your partner allows it, a reminder you set rings their phone at the time you pick. Search Dovelet on the App Store."),
 ("q", "Players: do you play with sound on or off? #mobilegames"),
 ("dro", "Dropolis: building cards show what every upgrade gives before you tap. Search Dropolis on Google Play."),
 ("pv", "Follow creators on PromoVote and their new promos land in Following, newest first."),
 ("pol", "Poleris: a gratitude note in the evening and one step for tomorrow. Search Poleris on the App Store or Google Play."),
 ("q", "Founders: what will you not do again next year? #startup"),
 ("ni", "Nicheable: one simple page for budget, focus and life. Find Nicheable on Etsy."),
],
"2026-12-14": [
 ("pv", "New week, new drop on PromoVote. Seven calls, zero cost for a wrong one."),
 ("q", "Indie devs: what are you shipping before the holidays? #indiedev"),
 ("he", "Hauling Empire: the dispatcher now tries a new load at once and searches wider sooner. Search Hauling Empire on the App Store."),
 ("pol", "Poleris: export your journal and keep your words. Search Poleris on the App Store."),
 ("q", "Players: what game would you gift a friend this year? #gaming"),
 ("dro", "Dropolis: grow a tiny town into a skyline, then reach for Mars. Search Dropolis on Google Play."),
 ("pv", "PromoVote is free for scouts. Watch, call and track your Scout Score."),
 ("dov", "Dovelet 1.1: answer today's question, then see your partner's answer at the same time. Search Dovelet on the App Store."),
 ("q", "Founders: one word for 2026? #startup"),
 ("ni", "Nicheable: printable and digital planners, plain and calm. Find Nicheable on Etsy."),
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
