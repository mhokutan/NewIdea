**YALNIZ MAC MINI. Windows'ta çalıştırma; Windows'taysan dur, hiçbir emülatör ya da simülatör başlatma ve bunu rapora yaz.** (Kurucu kuralı, 2026-12-07, kalıcı.)

# Desktop box: chain race and colors B, internal test on the Mac mini (prepared 2026-12-08)

Rule (founder, permanent): the founder does NOT test on his own phone. The desktop Claude runs this box ONLY when the
founder says one word for it (for example "zincir testi"). Local only: no store submission, no deploy, no live
database writes, no `[build ...]` marker in any commit, no secrets in the report.

Branch: `test/zincir-renk-b` (chain race from `feat/zincir` plus colors B and icon B from `feat/renk-b`).
The live API has the race switched off and has no chain tables, so this test runs a LOCAL API:

```bash
git fetch origin test/zincir-renk-b && git checkout test/zincir-renk-b
cd services/api && npm ci
npx wrangler d1 migrations apply promovote-db --local          # local SQLite only, never --remote
npx wrangler dev --local --port 8787 --test-scheduled --var CHAINS_ON:1   # local API with the race on
# second terminal
cd apps/mobile && npm ci
EXPO_PUBLIC_API_URL=http://localhost:8787 npx expo run:ios      # iPhone simulator (Android: 10.0.2.2:8787 and run:android)
```

Seed (local only): sign in is not possible on a simulator with Apple or Google, so use the review account path the
app already has (`review@promovote.com`, code from the LOCAL `.dev.vars` you create yourself; never the live secret).
Create two more local scouts with SQL on the local database (`wrangler d1 execute promovote-db --local`), put them
in chains and add a few calls so the screens have data. If this takes more than 30 minutes, stop and write what
blocked you.

## Checks (PASS, FAIL or "doğrulanamadı" with the reason)

1. Icon B and splash: home screen icon on iPhone SE and Pro Max simulator and the Pixel emulator (Android 15),
   including the small Settings and Spotlight sizes on iOS; Android themed (monochrome) icon on; splash in light and
   dark mode. Screenshot each.
2. Colors B: Feed, Duel, Explore, Profile, a creator page in light and dark. Text readable, no black left from the
   old theme, yellow only on the call button, logo, badges and wins.
3. Chain entry: Profile shows the navy "Chain race" card only when the local API has `CHAINS_ON=1` (restart the
   local API without it: the card disappears).
4. Start a chain, make an invite (share sheet opens), take it with the second scout through
   `xcrun simctl openurl booted "promovote://z/<code>"` (Android: `adb shell am start -a android.intent.action.VIEW -d "promovote://z/<code>"`).
5. The five screens (Chain, Seats, Branch, Race, Climb): swipe and tab bar, no text cut off on iPhone SE, fonts are
   Big Shoulders Display and Instrument Sans. Branch: tap a person, name and state show below.
6. Signature moment: give the invited scout 3 calls on 2 days in the local database, run the hourly count (call
   `countChains` through the local cron: `curl "http://localhost:8787/__scheduled?cron=7+*+*+*+*"`), open the
   chain screen: the link spins in once and the number goes up. With "Reduce Motion" on: no animation, number only.
7. States: stop the local API (error with "Try again"), turn the network off after one good load (offline view),
   a scout without a chain (start box).
8. Languages: German, French, Portuguese (Brazil), Turkish, Spanish on the chain screens. No English left, no text
   cut off. Note any wording that sounds wrong (the translations were made by a model).

## Report

Write `docs/review/2026-12-mac-test-zincir/REPORT.md` (Turkish, no dashes): a result line on top (GEÇTİ / GEÇMEDİ),
the table of the 8 checks, screenshots next to it, and push to `test/zincir-renk-b`.
