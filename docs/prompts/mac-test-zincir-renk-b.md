**YALNIZ MAC MINI. Windows'ta emülatör ya da simülatör ASLA başlatma. Bu kutu Windows'taki bir masaüstü Claude oturumundan çalışır: Mac mini'ye terminalden (SSH) bağlanırsın ve her şeyi orada çalıştırırsın. Mac mini'ye bağlanamazsan DUR, hiçbir şey başlatma ve bunu rapora yaz.** (Kurucu kuralı, 2026-12-07 ve 2026-12-08, kalıcı.)

# Desktop box: PromoVote 1.1.0 internal test on the Mac mini (chain race, colors B, icon B)

Prepared 2026-12-08. Self contained: you do not need anything from earlier sessions.
Start ONLY when the founder says the word for it (for example "zincir testi"). Local only: no store submission, no
deploy, no live database writes, no `[build ...]` or `[play ...]` marker in any commit, no secrets in the report.
The founder does NOT test on his own phone.

## 0. Connect
1. From Windows, open a terminal and connect to the Mac mini with SSH, the same way as the 2026-11-16 test
   (`docs/review/2026-11-17-mac-test/REPORT.md`). Use the host and user you already have; do not print passwords.
2. If SSH fails: stop here, write "Mac mini'ye bağlanılamadı" with the error in the report, and do nothing else.
3. Everything below runs on the Mac mini in that SSH session.

## 1. Code
```bash
cd ~ && (test -d NewIdea || git clone https://github.com/mhokutan/NewIdea.git) && cd NewIdea
git fetch origin test/zincir-renk-b && git checkout -B test/zincir-renk-b origin/test/zincir-renk-b
git log --oneline -1          # write this commit in the report
```

## 2. Local API (the live API has the race off and no chain tables)
```bash
cd ~/NewIdea/services/api && npm ci
printf 'REVIEW_CODE=123456\nBETTER_AUTH_SECRET=local-only-%s\n' "$(openssl rand -hex 16)" > .dev.vars   # local only, never the live values
npx wrangler d1 migrations apply promovote-db --local
npx wrangler dev --local --port 8787 --test-scheduled --var CHAINS_ON:1 &
curl -s localhost:8787/health | head -c 200
```
If `.dev.vars` needs more keys to start, add local dummy values only. Never copy a live secret.

## 3. App on the simulator and the emulator
```bash
cd ~/NewIdea/apps/mobile && npm ci
EXPO_PUBLIC_API_URL=http://localhost:8787 npx expo run:ios --device "iPhone SE (3rd generation)"
EXPO_PUBLIC_API_URL=http://10.0.2.2:8787 npx expo run:android      # Pixel emulator, Android 15
```
Sign in with "Continue with email" as `review@promovote.com`, code `123456` (local `.dev.vars`).
Make two more local scouts for the chain (SQL on the LOCAL database only):
`npx wrangler d1 execute promovote-db --local --command "..."` (users, sessions and profiles as in
`services/api/test/chains.test.mjs`, function `world`). Give them calls so the screens have data. If seeding takes
more than 30 minutes, stop and write what blocked you.
No touch tool on the simulator: use `xcrun simctl io booted screenshot`, `xcrun simctl openurl`, and `adb shell input`
on Android, as in the 2026-11-16 test.

## 4. Checks (PASS, FAIL or "doğrulanamadı" with the reason)
1. **Icon B and splash:** home screen icon on iPhone SE and iPhone Pro Max simulators and the Pixel emulator; small
   Settings and Spotlight sizes on iOS; Android themed (monochrome) icon on; splash in light and dark mode.
2. **Colors B:** Feed, Duel, Explore, Profile, a creator page, light and dark. Text readable, no old black theme left,
   yellow only on the call button, logo, badges and wins.
3. **Chain entry:** Profile shows the navy "Chain race" card with the local API's `CHAINS_ON:1`. Restart the local API
   without it: the card disappears for a normal scout but stays for `review@promovote.com` (review account rule).
4. **Invite:** start a chain, make an invite (share sheet opens), take it as the second scout with
   `xcrun simctl openurl booted "promovote://z/<code>"` (Android: `adb shell am start -a android.intent.action.VIEW -d "promovote://z/<code>"`).
5. **Five screens** (Chain, Seats, Branch, Race, Climb): swipe and tab bar, nothing cut off on iPhone SE, fonts are
   Big Shoulders Display and Instrument Sans. Check that the names inside the drawings (Branch tree labels, "you" on the
   chain) use Instrument Sans, not a serif fallback (react-native-svg and expo-font; expert review 2026-12-08). Branch: tap a person, the name and state show below. Race: tap another
   chain, the report sheet opens. "Race rules" opens inside the app.
6. **Signature moment:** give the invited scout 3 calls on 2 days in the local database, run the hourly job
   (`curl "http://localhost:8787/__scheduled?cron=7+*+*+*+*"`), reopen the chain screen: one link spins in and the
   number goes up once. With Reduce Motion on: no animation, the number only.
7. **States:** stop the local API (error with "Try again"); turn the network off after one good load (offline view);
   a scout without a chain (start box).
8. **Languages:** German, French, Portuguese (Brazil), Turkish, Spanish on the chain screens and the main tabs. No
   English left, nothing cut off. Turkish titles show "ZİNCİR" (dotted İ), numbers use the language's style (1.000 in
   Turkish and German). Note any wording that sounds wrong (the chain texts were translated by a model).
9. **Store screenshots (only if 1 to 8 pass):** iPhone 6.9 inch simulator (iPhone Pro Max), 6 languages, in this
   order: Feed, Duel, Explore, a creator page, Chain, Race. App screen only, no device frame. Put them in
   `store/assets/1.1.0/<lang>/`.

## 5. Report
Write `docs/review/2026-12-mac-test-zincir/REPORT.md` in Turkish, simple, no dashes: result line on top
(GEÇTİ / GEÇMEDİ), the commit you tested, the table of the 9 checks, screenshots next to it
(`docs/review/2026-12-mac-test-zincir/`). Commit and push to `test/zincir-renk-b` (no build markers). Stop the local
API at the end (`kill %1`).
