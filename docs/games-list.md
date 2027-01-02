# Our games list (format v1)

One file for the "Our other games" button in every game: `https://promovote.com/games/v1.json`
Example: `docs/games-list.example.json`. Source: `web/landing/src/games.js`. About 3 KB, readable from any origin, cached 5 minutes.

## Fields
| Field | Meaning |
|---|---|
| `v` | Always `1` here. New fields may be added: ignore what you do not know. A breaking change gets a new address. |
| `on` | Main switch. `false`: hide the button and the card. `games` is then empty. |
| `games[].id` | Short id, letters a to z. Also the source id, see below. |
| `games[].order` | 1 is first. Show in this order. |
| `games[].name` | Name, the same in every language. |
| `games[].line` | One short line (at most 34 characters) in `en tr es de fr pt ar ru`. Unknown language: use `en`. |
| `games[].icon` | 160 x 160 JPEG. A changed icon gets a new file name, so it may be cached for long. |
| `games[].ios`, `games[].android` | `{ "url": "...", "age": 13 }` and `{ "url": "...", "rating": "everyone" }` when the game is in that store now, `null` when it is not. |
| `ios.age` | App Store age rating as a number: `4`, `9`, `13`, `16`, `18`. `null`: not known. |
| `android.rating` | Google Play rating in the US, youngest first: `everyone`, `everyone10`, `teen`, `mature17`. `null`: not known. |

The App Store page says 13+ for Hauling Empire; older systems and Apple's lookup address still show the old scale (12+). The list uses the page.

## What a game does
1. Read the file once per start, after the first screen is ready. Time limit 4 seconds, no retry loop, never wait for it.
2. Keep the last good file on the device. If reading fails, use that one, then the copy shipped in the game. No copy: no button.
3. A good file has `v === 1` and an array in `games`. Anything else counts as a failed read. `on: false` is a good file: save it and hide the button.
4. Show only games with a link for this phone (`ios` on iPhone and iPad, `android` on Android), and never the game itself. Never show the name of the other store. Nothing left: no button.
   **Age:** hide a game whose age is above your own, and a game whose age is missing, `null` or a word you do not know. Your own age is written in your code, the same as in your store page; it is not read from this list (you may not be in it yet). iPhone compares `ios.age`, Android compares the place of `android.rating` in the order above.
5. On a tap, replace `{from}` in the address with the id of the game the player is in, then open it outside the game:
   `url.replace("{from}", "cakelane")`
6. Open only addresses that start with `https://apps.apple.com/` or `https://play.google.com/store/apps/details?id=`.
7. Write name and line as plain text (`textContent`), never as HTML.
8. `ar` is right to left: set `dir="rtl"` on the row.
9. If the game has a content security policy, allow `https://promovote.com` for `connect-src` and `img-src`.

Ids: `haulingempire`, `dropolis`, `cakelane`, `slidelow`, `otherleft`, `sneakymug`. A game that is not in a store yet gets its id here on the day it comes out.

## Counting
The address carries only the name of the game the player came from. Installs by source: Google Play Console (install referrer
`utm_source`). App Store links are plain for now, so Apple installs are not split by source. Nothing about the player
is sent, and this file sets no cookie.

## Changing the list
* A game comes out in a store: fill in its `ios` or `android` in `games.js`, with the age read from its store page (check all ages again when a rating changes), update the example, run `node --test tests/games.test.mjs`, deploy the site.
* Everything off at once: add `GAMES_LIST` with the value `off` to the site Worker (Cloudflare, Settings, Variables and Secrets, type Secret); delete it to turn the list on again. Games follow within about 5 minutes, on their next start.
