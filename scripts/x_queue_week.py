# X queue for 2026-12-15 to 2026-12-21: 10 plain posts a day, no links.
# Usage: python3 scripts/x_queue_week.py > week.sql (then apply to promovote-db, social_posts only).
import sys
HOURS = [11, 12, 13, 14, 16, 17, 18, 20, 21, 23]
DAYS = {
"2026-12-15": [
 ("pv", "One week to the holidays. Seven promos a day, one call each, and your streak keeps going."),
 ("q", "Indie devs: are you shipping an update before the holidays or after? #indiedev"),
 ("he", "Hauling Empire: load all trucks onto ships with one tap. Search Hauling Empire on the App Store."),
 ("pol", "Poleris: gentle reminders, only if you want them. Search Poleris on the App Store."),
 ("q", "Players: which game do you play most when you travel? #mobilegames"),
 ("dro", "Dropolis: pack orders by hand or let the robots do it. Search Dropolis on Google Play."),
 ("pv", "A wrong call on PromoVote costs nothing. A right call grows your Scout Score."),
 ("dov", "Dovelet 1.4: a creature you grow together. The heart flower is free. Search Dovelet on the App Store."),
 ("q", "Founders: do you take a real break over the holidays? #startup"),
 ("ni", "Nicheable: a calm planner page for the last two weeks of the year. Find Nicheable on Etsy."),
],
"2026-12-16": [
 ("q", "This or that: holiday sale or holiday update? #gamedev"),
 ("pv", "Today's Drop is seven short promos. Watch, call, done. Results come in seven days."),
 ("he", "Hauling Empire: premium paints and vehicle looks for your trucks. Looks only, never faster. Search Hauling Empire on the App Store."),
 ("dro", "Dropolis: VIP orders and lunch rushes keep the couriers busy. Search Dropolis on Google Play."),
 ("q", "Makers: what did you learn from your worst launch? #buildinpublic"),
 ("pol", "Poleris: a calm recap of your week, right on Today. Search Poleris on the App Store."),
 ("pv", "Scouts call, creators share. Creators on PromoVote cannot vote."),
 ("dov", "Dovelet: see which note is on their screen right now. Search Dovelet on the App Store."),
 ("q", "Indie devs: one tool you could not work without this year? #indiedev"),
 ("ni", "Nicheable: plain printable pages for budget, goals and habits. Find Nicheable on Etsy."),
],
"2026-12-17": [
 ("pv", "Midweek check: how many calls did you make this week?"),
 ("q", "Players: best holiday event you ever saw in a game? #gaming"),
 ("pol", "Poleris: your ritual on the Lock Screen, with a ring that shows your day. Search Poleris on the App Store."),
 ("he", "Hauling Empire 2.5.8: management costs of your holding are capped at 30 percent. Search Hauling Empire on the App Store."),
 ("q", "Founders: what is your favorite free marketing channel? #startup"),
 ("dov", "Dovelet: while you wait for your partner to join, you get a preview for two. Search Dovelet on the App Store."),
 ("dro", "Dropolis: every building needs power. Build plants and solar farms to keep the lights on. Search Dropolis on Google Play."),
 ("pv", "Follow a creator and their new promos land in Following. No ranking, newest first."),
 ("q", "Indie devs: when did you know your idea was worth building? #gamedev"),
 ("ni", "Nicheable's E-Ink planners: write by hand on your tablet. Find Nicheable on Etsy."),
],
"2026-12-18": [
 ("q", "This or that: open world or levels? #gaming"),
 ("pv", "PromoVote is free for scouts. Watch short promos and call the next hits."),
 ("he", "Hauling Empire: waiting at the port does not make a load late for up to 24 game hours. Search Hauling Empire on the App Store."),
 ("dro", "Dropolis: goals tell you what to build next, and the first waits are shorter. Search Dropolis on Google Play."),
 ("q", "Makers: do you write a year in review? #buildinpublic"),
 ("pol", "Poleris: a Control Center button to start your ritual. Search Poleris on the App Store."),
 ("pv", "Friday: finish today's drop and see last week's results."),
 ("dov", "Dovelet: their latest note or emoji, their mood and your heart flower on your home screen. Search Dovelet on the App Store."),
 ("q", "Founders: what did you ship this week? #startup"),
 ("ni", "Nicheable's rental tax tracker: get ready for tax season early. Find Nicheable on Etsy."),
],
"2026-12-19": [
 ("pv", "Weekend scouts: seven promos are waiting for your call."),
 ("q", "Players: what will you play over the holidays? #mobilegames"),
 ("dro", "Dropolis: restaurants and parcel shops need power too. Plan your grid. Search Dropolis on Google Play."),
 ("he", "Hauling Empire: the How do I grow faster card shows up to three next steps for your company. Search Hauling Empire on the App Store."),
 ("q", "Indie devs: holiday crunch or holiday off? Honest answers. #indiedev"),
 ("pol", "Poleris: Today shows your intention and three steps for the day. Search Poleris on the App Store."),
 ("pv", "Creators on PromoVote can offer gifts. Gifts never depend on your calls."),
 ("dov", "Dovelet: share your invite code and start a space for two. Search Dovelet on the App Store or Google Play."),
 ("q", "Makers: what would you change about your app store page? #buildinpublic"),
 ("ni", "Nicheable: undated weekly pages, so you start when you are ready. Find Nicheable on Etsy."),
],
"2026-12-20": [
 ("q", "This or that: winter games or summer games? #gaming"),
 ("pv", "Call it early. Seven days later the crowd decides if you were right."),
 ("he", "Hauling Empire: Service all due sends every truck that needs service to the shop. Search Hauling Empire on the App Store."),
 ("dov", "Dovelet 1.3: Siri can send a touch, a note or the countdown for you. Search Dovelet on the App Store."),
 ("q", "Players: what is the best gift game for a friend who never plays? #mobilegames"),
 ("dro", "Dropolis: launch rockets, bring colonists, keep oxygen and food up on Mars. Search Dropolis on Google Play."),
 ("pv", "Save a promo to watch it again later. Share the ones you love."),
 ("pol", "Poleris: start 2027 with one intention. Search Poleris on the App Store."),
 ("q", "Founders: what is one goal for January? #startup"),
 ("ni", "Nicheable: The ADHD Planner, with a brain dump, a today page and a done list. Find Nicheable on Etsy."),
],
"2026-12-21": [
 ("pv", "Shortest day of the year. Seven short promos still fit in it."),
 ("q", "Indie devs: what is on your list for 2027? #indiedev"),
 ("he", "Hauling Empire: guild substitute drivers cost less and leave when your driver is back. Search Hauling Empire on the App Store."),
 ("pol", "Poleris: a 7 day New Year intentions journey. Start it this week. Search Poleris on the App Store."),
 ("q", "Players: one game that surprised you in 2026? #gaming"),
 ("dro", "Dropolis: a clearer start with a welcome line and a tour you can skip. Search Dropolis on Google Play."),
 ("pv", "Your weekly streak needs calls on just 3 days. Holidays count too."),
 ("dov", "Dovelet: a countdown to the next time you meet. Search Dovelet on the App Store or Google Play."),
 ("q", "Founders: best book you read this year? #startup"),
 ("ni", "Nicheable: a new year, a simple page. Find Nicheable on Etsy."),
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
