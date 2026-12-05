# promovote.com: are real visitors coming? (check of 2026-12-05)

Read only. No personal data. Asked by the founder through the CEO session.

## What this session could NOT see

* **Cloudflare zone analytics (visitors, page views, countries, referrers, bots) for promovote.com and
  miaperatransportation.com: could not see.** Both zones are visible on the account, but the API token in this
  session has no "Zone Analytics Read" permission (Cloudflare answered `authz`). The Cloudflare connector of this
  session also needs a new sign in.
* **Our own cookieless counter (D1 `promovote-waitlist`, table `visits`), the waitlist and the duel picks: could not
  see.** The token has no D1 access (Authentication error) and the admin pages need the admin login.
* Worker request logs, Search Console: no access from this session.
* So there are no numbers here for daily unique visitors, page views, countries, sources, top pages or bot share.
  Nothing below is an estimate of those.

## What this session could see (public API, api.promovote.com, totals since launch)

| Creator | Followers | Saves | Calls (votes) | Promos |
|---|---|---|---|---|
| Hauling Empire | 3 | 0 | 5 | 30 |
| Poleris | 1 | 0 | 3 | 25 |
| Dropolis | 0 | 2 | 5 | 19 |
| Nicheable | 0 | 1 | 2 | 7 |
| Dovelet | 0 | 0 | 2 | 19 |
| **Total** | **4** | **3** | **17** | **100** |

* Charts are still closed: they open when 20 different scouts make calls in 7 days, and the API says `open: false`.
* These are app actions (signed in scouts), all time, not website visits. Some of them can be the founder's own or
  test accounts; the public API does not tell them apart.
* The jobs run: the call resolver ran today 15:07 UTC, the daily job 04:17 UTC (`/health`).

## How to get the visitor numbers

1. Easiest: open `promovote.com/admin/visitors` (14 days, our own counter; bots, headless browsers and the admin's
   own browser are already left out, no IP stored) and `promovote.com/admin/bekleme` (waitlist count).
2. Cloudflare dashboard > promovote.com > Analytics & Logs > Web Traffic (requests, unique visitors, countries) and
   Security > Bots (bot share). Same for miaperatransportation.com.
3. For this session to read them itself: give the API token "Zone Analytics Read" and "D1 Read" permissions, or sign
   the Cloudflare connector in again.

## Short answer

From this session the website visitor count cannot be seen. In the app, since launch there are 17 calls, 3 saves and
4 follows in total, and charts have not opened (fewer than 20 scouts in a week). So real use is very small so far.
