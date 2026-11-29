# X queue for 2026-12-01 to 2026-12-07: 10 plain posts a day, no links.
# Usage: python3 scripts/x_queue_week.py > week.sql (then apply to promovote-db, social_posts only).
import sys
HOURS = [11, 12, 13, 14, 16, 17, 18, 20, 21, 23]
DAYS = {
"2026-12-01": [
 ("pv", "December is here. Seven short promos a day, one call each. Will blow up or Not for me?"),
 ("q", "Indie devs: what is the one thing you want to ship before the year ends? #indiedev"),
 ("he", "Hauling Empire 2.5.5: the sea trip card shows where your truck is, the time left and what comes next. Search Hauling Empire on the App Store."),
 ("pol", "Poleris now works with Siri. Ask for your affirmation or start your ritual by voice. Search Poleris on the App Store."),
 ("q", "Players: do you play more in winter? Be honest. #gaming"),
 ("dro", "Dropolis now fits foldable phones. Open or close the screen and the city view adjusts. Search Dropolis on Google Play."),
 ("pv", "On PromoVote, paying never buys a chart spot, and Team picks are never paid."),
 ("dov", "Dovelet 1.1: join with a link. Faster to connect, and today's question sits on your widget. Search Dovelet on the App Store."),
 ("q", "Founders: what did you learn in November that you wish you knew in January? #startup"),
 ("ni", "Nicheable: a calm planner for a busy December. Undated pages, so you start when you are ready. Find Nicheable on Etsy."),
],
"2026-12-02": [
 ("q", "This or that: play online with others or solo at your own pace? #mobilegames"),
 ("pv", "Make your call, then wait seven days. The crowd decides if you spotted a hit early."),
 ("he", "Hauling Empire: play solo or online. Online is free with Apple or Google sign in. Search Hauling Empire on the App Store or Google Play."),
 ("dro", "Dropolis: every rocket brings new colonists. Let the robots build and grow your colony on Mars. Search Dropolis on Google Play."),
 ("q", "Makers: what is your favorite free tool this year? #buildinpublic"),
 ("pol", "Poleris: write a letter to your future self. It opens in 21 days. Search Poleris on the App Store."),
 ("pv", "Your Scout Score shows how often your calls are right. It has no cash value, only bragging rights."),
 ("dov", "Dovelet: shared photos show up on both of your home screens. Search Dovelet on the App Store or Google Play."),
 ("q", "Indie devs: how do you pick a name for your game? #gamedev"),
 ("ni", "Nicheable's college grade tracker: see where you stand before finals week. Find Nicheable on Etsy."),
],
"2026-12-03": [
 ("pv", "Short promos, real calls. Today's Drop ends after seven, so it fits in a coffee break."),
 ("q", "Players: what makes you delete a game in the first five minutes? #gaming"),
 ("pol", "Poleris: pick a deck for love, career, health, confidence or calm, or write your own words. Search Poleris on the App Store."),
 ("he", "In Hauling Empire, tapping a truck now keeps you in the list. A separate button shows it on the map. Search Hauling Empire on the App Store."),
 ("q", "Founders: how many hours a week do you spend on marketing? #startup"),
 ("dov", "Dovelet: set a reminder for your partner, and if they allow it, their phone rings at the time you pick. Search Dovelet on the App Store."),
 ("dro", "Dropolis: houses, shops and parks. Build it your way and grow a tiny town into a skyline. Search Dropolis on Google Play."),
 ("pv", "Follow the creators you like. Their new promos land in Following, newest first."),
 ("q", "This or that: dark mode or light mode? #indiedev"),
 ("ni", "Nicheable: printable pages for plans, habits and goals, plain and simple. Find Nicheable on Etsy."),
],
"2026-12-04": [
 ("q", "Indie devs: what is your best tip for a first store page? #indiedev"),
 ("pv", "Creators share short promos on PromoVote. Scouts make the calls. Nobody can buy a call."),
 ("he", "Hauling Empire: deck space on Ro-Ro ferries is limited in the shared world, with no priority for money or Pro. Search Hauling Empire on the App Store."),
 ("dro", "Dropolis: real streets with sidewalks and trees, and Mars with craters and hills. Search Dropolis on Google Play."),
 ("q", "Players: which do you prefer, short sessions or long ones? #mobilegames"),
 ("pol", "Poleris: try box breathing or 4-7-8 breathing, then wind down with sleep sounds. Search Poleris on the App Store."),
 ("pv", "Friday plan: finish today's drop, then see how last week's calls turned out."),
 ("dov", "Dovelet: share your mood for 24 hours, and see theirs on your home screen. Search Dovelet on the App Store."),
 ("q", "Makers: what is one feature you removed and nobody missed? #buildinpublic"),
 ("ni", "Nicheable's rental tax tracker: one page for a host's income and costs before tax season. Find Nicheable on Etsy."),
],
"2026-12-05": [
 ("pv", "Weekend scouts: seven promos, seven calls. Your weekly streak needs calls on only three days."),
 ("q", "Players: what are you playing this weekend? #gaming"),
 ("dro", "Dropolis: pack orders, send couriers and watch the town grow. Search Dropolis on Google Play."),
 ("he", "Hauling Empire: bigger companies get a higher cloud save limit, so very large fleets save safely. Search Hauling Empire on the App Store."),
 ("q", "Indie devs: weekend crunch or weekend off? #indiedev"),
 ("pol", "Poleris: write your intention, turn it into small tasks, and mark it Manifested when it comes true. Search Poleris on the App Store."),
 ("pv", "Find gifts from creators on PromoVote. Real perks, never tied to your calls or follows."),
 ("dov", "Dovelet: one touch buzzes their phone. A small hello, any distance. Search Dovelet on the App Store or Google Play."),
 ("q", "Founders: one small win from this week? Share it. #startup"),
 ("ni", "Nicheable: digital planners that work on E-Ink tablets. Find Nicheable on Etsy."),
],
"2026-12-06": [
 ("q", "This or that: a game with a timer or a game with no pressure? #gamedev"),
 ("pv", "Swipe left on a promo to see more from the same creator. Your calls stay one tap at a time."),
 ("he", "Hauling Empire 2.5.4 added one button for your first sea delivery. Search Hauling Empire on the App Store."),
 ("dov", "Dovelet is free to start: widget, touch, chat and reminders, with 100 shared photos. Search Dovelet on the App Store."),
 ("q", "Players: what is the best tutorial you ever played? #mobilegames"),
 ("dro", "Dropolis: tap a plus to build and let the robots do the work. Search Dropolis on Google Play."),
 ("pv", "Wrong calls lose nothing on PromoVote. Right calls grow your Scout Score."),
 ("pol", "Poleris: when you finish your ritual, you see tomorrow's affirmation right away. Search Poleris on the App Store."),
 ("q", "Makers: what is the oldest bug still in your app? #buildinpublic"),
 ("ni", "Nicheable: one page for every plan, from classes to rentals. Find Nicheable on Etsy."),
],
"2026-12-07": [
 ("pv", "New week, new drop. Call it before the crowd: Will blow up or Not for me."),
 ("q", "Indie devs: what is on your list for this week? Keep it to three. #indiedev"),
 ("he", "Hauling Empire: start small with loads nearby, and the map grows with you. Search Hauling Empire on the App Store or Google Play."),
 ("pol", "Poleris is now in Korean, with a one tap mood check in. Search Poleris on the App Store."),
 ("q", "Players: one game you think more people should know about? #gaming"),
 ("dro", "Dropolis: new warehouse props in the Parcel Depot, and lighter couriers for older phones. Search Dropolis on Google Play."),
 ("pv", "PromoVote keeps the feed short on purpose. Seven promos, then you are done for the day."),
 ("dov", "Dovelet: end the connection, block, report or delete your account any time. You stay in control. Search Dovelet on the App Store."),
 ("q", "Founders: what would you build if you started again today? #startup"),
 ("ni", "Nicheable: undated pages, so a missed week never wastes paper. Find Nicheable on Etsy."),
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
