**YALNIZ MAC MINI. Windows'ta çalıştırma; Windows'taysan dur, hiçbir emülatör ya da simülatör başlatma ve bunu rapora yaz.** (Kurucu kuralı, 2026-12-07, kalıcı.)

# Desktop box: PromoVote 1.0.3 test on the Mac mini (2026-12-07)

Rule (founder 2026-12-07, permanent): the founder does NOT test on his own phone. This box replaces the old "founder
phone test". The desktop Claude runs it ONLY when the founder says one word for it (for example "test"). Read only:
no store submission, no deploy, no database writes, no secrets in the report.

Builds: iOS 1.0.3 is on TestFlight (GitHub run 46768243860), Android 1.0.3 on Play closed testing alpha
(run 46772292078). Branch `claude/gracious-pasteur-nu8ssc`. If TestFlight cannot be installed on the simulator,
build the same commit for the simulator (`xcodebuild -sdk iphonesimulator CODE_SIGNING_ALLOWED=NO`, as in
`docs/review/2026-11-17-mac-test/REPORT.md`) and the Android release APK for the emulator.

Install Maestro (mobile.dev) only if the founder said yes to new software; without it use `xcrun simctl` and `adb`.

## Checks (write PASS, FAIL or "doğrulanamadı" with the reason for each)

1. Cold start: iPhone SE and iPhone Pro Max simulator (newest iOS), Pixel emulator (Android 15). The app opens to
   Today's Drop with no crash (iOS scene support is new in 1.0.3).
2. Guest calls: without signing in, make 3 calls. The ticket shows after each; after the 3rd the "Keep your calls"
   sheet shows; the 4th call asks to sign in. Close and reopen the app: the 3 calls are still on the tickets.
   The drop end card says "Sign in to keep your 3 calls".
3. Links: open `https://promovote.com/@haulingempire` from Safari (iOS) and Chrome (Android), once with the app
   closed and once with it in the background. The app opens on that creator page. (`xcrun simctl openurl`,
   `adb shell am start -a android.intent.action.VIEW -d <url>`.)
4. Daily reminder: finish a drop, turn the reminder on, move the simulator clock or wait for the next 18:00; the
   local notification shows. If time cannot be moved, check that the notification is scheduled and write that.
5. Languages: set the device language to German, French and Portuguese (Brazil) in turn. Main screen, Duel,
   Explore, Profile, sign in screen: no English left except brand names, no text cut off.
6. Sign in with Apple and Google: on a simulator these usually cannot finish. Write "doğrulanamadı" unless it works.
7. Visit counters (live, read only): open `https://promovote.com/` and `https://miaperatransportation.com/` once
   each in Safari on the simulator and stay 5 seconds. The CEO then checks that one new row appeared in
   `visits` and in `site_visits` (D1 promovote-waitlist). This proves both counters work live.

## Report

Write `docs/review/2026-12-mac-test-1.0.3/REPORT.md` (Turkish, no dashes) with a result line on top
(GEÇTİ / GEÇMEDİ), the table of the 7 checks, screenshots next to it, and push to the branch.

## Not (2026-12-07)

Bu kutu bugün hiçbir yerde çalıştırılmadı. Bu bulut oturumu (Linux) hiçbir bilgisayarda emülatör ya da simülatör başlatmadı; bugün Windows'ta açılan emülatör bu oturumun bir görevinden gelmedi.
