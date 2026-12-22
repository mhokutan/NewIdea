# Browser runs of the app against the real API code (local, empty database)
Never touches live data. The web build is only a test target; the app ships for phones.
1. `cd services/api`, `wrangler d1 migrations apply promovote-db --local --persist-to $E2E_DIR/e2e-db-1`, then `wrangler dev --local --port 8788 --persist-to $E2E_DIR/e2e-db-1` with the vars DEV_LOG_OTP=1, API_URL=http://localhost:8788, a test BETTER_AUTH_SECRET, CHAINS_ON=1, CHAIN_INTRO_ON=1, CHAIN_SEASON_START, output to `$E2E_DIR/api-dev.log`.
2. `EXPO_PUBLIC_API_URL=http://localhost:8788 EXPO_PUBLIC_EMAIL_LOGIN=1 npx expo export -p web --output-dir $E2E_DIR/web-e2e-new` (the older version to `web-e2e-old`).
3. `E2E_DIR=... node scripts/web-flow/first-run-and-invite.mjs`, `upgrade.mjs`, `languages.mjs`.
4. Call ticket (release after 1.2.0): `E2E_DIR=... WEB_DIR=<export> MEDIA=<repo>/web/landing/public/media node scripts/web-flow/ticket.mjs` (guest, signed in, menu, six languages at 390 and 320; `PART=guest|scout|langs`). Large text: `large-text.sh <copy folder> <output folder>` makes an export that follows a simulated text size, then `BIG=1 PART=langs`. In that export the icon font looks half size: real phones scale the glyph, the simulation does not.
5. Metro caches the API address: give each export with another `EXPO_PUBLIC_API_URL` its own `TMPDIR`.
