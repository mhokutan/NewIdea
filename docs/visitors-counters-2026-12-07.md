# Visit counters: check and plan (2026-12-07)

Asked by the CEO for the founder. Read only on live data (Cloudflare D1 read through the connector); no deploy.

## (a) Why `site_visits` (miaperatransportation.com) is empty

* The code works. Locally (wrangler dev on the current branch) a browser style POST to `/api/sv` with
  `Origin: https://miaperatransportation.com` writes one `site_visits` row, and `/api/v` writes one `visits` row.
* Live: promovote-landing 0cd8f8a2 (2026-12-05 15:44) and the current ba8b997f (2026-12-06) contain `/api/sv`; the
  miaperatransportation Worker was deployed 2026-12-05 15:46 (b05ca7c2) with `run_worker_first`, so its HTML pages
  carry the counter script. The page has no Content Security Policy that could block the call.
* So the most likely reason is simply that nobody has opened miaperatransportation.com since 2026-12-05 15:46 in a
  normal browser (crawlers, headless browsers and `navigator.webdriver` are not counted by design).
* This session cannot open either site (the network proxy refuses them), so it cannot prove the live path end to
  end. Proof: check 7 of the desktop box `docs/prompts/mac-test-1.0.3.md` opens both sites once in Safari on the
  Mac simulator; one new row must appear in `visits` and one in `site_visits`.

## (b) Did `visits` stop after the 2026-12-06 deploy?

Not shown by the data. The last row is 2026-12-05 15:43 UTC, but gaps of several days are normal on this site:
2026-11-20 to 11-25 had no row at all, and the busiest recent day had 6 visitors. The `/api/v` code did not change
in 397b7cf or later, and the local test writes a row. The desktop check 7 above settles it.

Daily visitors since 2026-11-15 (unique per day): 11-15 19, 11-19 1, 11-26 1, 11-27 5, 11-28 4, 11-30 5, 12-01 2,
12-02 6, 12-03 2, 12-05 1.

## (c) Separating bots (proposal, not built)

Already left out today: known bot words in the User-Agent (`BOT_UA`: bot, crawl, spider, headless, lighthouse,
preview, curl, python and others), `navigator.webdriver` (automation), and the founder's admin browser. What is
missing is data centre traffic and one-hit visitors. Proposal for `visits` and `site_visits`:

1. Add `asn` (integer) and `kind` (text: `human`, `datacenter`, `suspect`) columns. The Worker already gets
   `request.cf.asn` and `request.cf.asOrganization` on the free plan; no IP is stored.
2. `kind = 'datacenter'` when the ASN belongs to a hosting network (AWS 16509/14618, Google Cloud 396982/15169,
   Microsoft 8075, DigitalOcean 14061, Hetzner 24940, OVH 16276, Linode/Akamai 63949, Oracle 31898, Alibaba 45102,
   Tencent 132203, Contabo 51167). Keep the list in one constant.
3. `kind = 'suspect'` when the page was visible for less than 2 seconds: send the beacon a second time after 10
   seconds visible (`engaged = 1`), and count a "real person" as a visitor with at least one engaged view.
4. The admin page shows three numbers: all, human, engaged human. Charts and reports use engaged human.
   Effort: one migration (2 columns), about 30 lines in `src/index.js` and `public/v.js`, the same in the mia Worker
   script. Needs the founder's yes for the deploy.

## (d) Almost nobody comes from search: short plan

1. Search Console: verify promovote.com and miaperatransportation.com as Domain properties (DNS TXT record in
   Cloudflare; the founder or the CEO with DNS edit rights adds the record Google shows). Submit the sitemaps.
   Bing Webmaster Tools can import from Search Console in one click.
2. promovote.com sitemap (`web/landing/public/sitemap.xml`): 13 URLs, last change 2026-10-09, and the 5 creator pages
   (`/@haulingempire`, `/@poleris`, `/@nicheable`, `/@dropolis`, `/@dovelet`) are missing. Generate it in `build.py`
   with every creator page and a fresh lastmod on each build.
3. Titles and descriptions: the home title is good. Give each creator page its own title and description from
   `promos.json` (name, what it is, "watch promos and make your call"), and add Open Graph images per creator so
   shared links show a picture. Keep the words Apple flagged ("discover", "new apps") out of the app store texts, not
   the website.
4. Content that can rank: one page per weekly promo set ("New indie games this week") and the Duel share pages with
   their own titles. Link them from the home page so crawlers find them.
5. miaperatransportation.com: add `robots.txt` and `sitemap.xml` to `services/mia-site/public`, a clearer title
   ("Mia Pera Transportation | Truckload freight across the US") and a Google Business Profile for local search.
6. Measure: Search Console impressions and clicks weekly in the CEO report; the visit counter `ref` column shows
   google.com when search starts to work.
