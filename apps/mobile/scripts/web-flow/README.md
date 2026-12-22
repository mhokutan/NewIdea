# Browser runs of the app against the real API code (local, empty database)
Never touches live data. The web build is only a test target; the app ships for phones.
1. `cd services/api`, `wrangler d1 migrations apply promovote-db --local --persist-to $E2E_DIR/e2e-db-1`, then `wrangler dev --local --port 8788 --persist-to $E2E_DIR/e2e-db-1` with the vars DEV_LOG_OTP=1, API_URL=http://localhost:8788, a test BETTER_AUTH_SECRET, CHAINS_ON=1, CHAIN_INTRO_ON=1, CHAIN_SEASON_START, output to `$E2E_DIR/api-dev.log`.
2. `EXPO_PUBLIC_API_URL=http://localhost:8788 EXPO_PUBLIC_EMAIL_LOGIN=1 npx expo export -p web --output-dir $E2E_DIR/web-e2e-new` (the older version to `web-e2e-old`).
3. `E2E_DIR=... node scripts/web-flow/first-run-and-invite.mjs`, `upgrade.mjs`, `languages.mjs`.
4. One screen sign up: `node scripts/web-flow/sign-up.mjs [main,taken,skip,young,young2,slow,creator]` (the API sends at most 3 codes a minute: run up to 3 scenarios, wait a minute, run the rest; young2 needs 2 codes) and `API=http://localhost:8788 node scripts/web-flow/sign-up-layout.mjs 100` or `200` (6 languages, 320 and 390 wide). Pictures go to `$E2E_DIR/flow`.
5. Two worktrees on one computer share Metro's cache in the temp folder, and the cache keeps the first `EXPO_PUBLIC_API_URL`: give each export its own `TMPDIR`.
