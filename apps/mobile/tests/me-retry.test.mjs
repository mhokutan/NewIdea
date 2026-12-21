// Run: node --test tests/me-retry.test.mjs
// Review 2026-12-21: right after sign in there is a session but no saved account yet. If that first account read fails
// (no network, server error), the app must keep trying instead of showing a guest for good.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decideMe } from '../src/lib/me-cache.ts';

test('a failed read with a session and no saved account asks for a retry', () => {
  assert.deepEqual(decideMe({ ok: false }, null, true), { me: null, offline: false, store: 'keep', retry: true });
  assert.deepEqual(decideMe({ ok: false, status: 503 }, null, true), { me: null, offline: false, store: 'keep', retry: true });
});
test('no retry without a session, after a 401 or for other 4xx answers', () => {
  assert.deepEqual(decideMe({ ok: false }, null, false), { me: null, offline: false, store: 'keep' });
  assert.deepEqual(decideMe({ ok: false, status: 401 }, null, true), { me: null, offline: false, store: 'clear' });
  assert.deepEqual(decideMe({ ok: false, status: 404 }, null, true), { me: null, offline: false, store: 'keep' });
});
test('the account read schedules the retries and the foreground also retries', () => {
  const u = readFileSync(new URL('../src/lib/use-me.ts', import.meta.url), 'utf8');
  assert.match(u, /if \(out\.retry\) scheduleRetry\(\);/);
  assert.match(u, /needRetry/);
});
