// Run: node --test tests/session-refresh.test.mjs
// Review 2026-12-21: the app reads its own API with the stored session cookie, but only Better Auth answers renew that
// cookie on the phone. Without a session read the cookie ran out after 30 days and the person was signed out. The app
// reads the session at start and when it comes back to the front (at most once an hour). Every Better Auth request
// gives up after 10 seconds, like the app's own API calls.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sessionRefreshDue, SESSION_REFRESH_MS } from '../src/lib/session-refresh.ts';
const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');

test('the session is read again at most once an hour', () => {
  assert.equal(SESSION_REFRESH_MS, 3600e3);
  assert.equal(sessionRefreshDue(0, 1000), true);
  assert.equal(sessionRefreshDue(1000, 1000 + 3599e3), false);
  assert.equal(sessionRefreshDue(1000, 1000 + 3600e3), true);
});
test('use-me reads the session at start and on foreground; Better Auth requests have a 10 second limit', () => {
  const u = src('lib/use-me.ts');
  assert.match(u, /refreshSession\(\)/);
  const a = src('lib/auth.ts');
  assert.match(a, /fetchOptions: \{ timeout: 10_000 \}/);
});
