// The Android upload goes to internal testing and never sends the waiting store changes to review.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const root = new URL('../../../', import.meta.url).pathname;
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const SA = JSON.stringify({ client_email: 'a@example.test', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) });
// A pretend Google Play. MODE: holds = accepts the hold; nohold = refuses the parameter; busy = a review is running.
const fake = `globalThis.fetch = async (url, init = {}) => {
  const u = String(url), res = (s, b) => new Response(JSON.stringify(b), { status: s });
  console.log('CALL', init.method || 'GET', u.replace(/^.*applications/, ''));
  if (u.includes('oauth2')) return res(200, { access_token: 't' });
  if (u.endsWith('/edits')) return res(200, { id: 'E' });
  if (u.includes('/bundles')) return res(200, { versionCode: 21 });
  if (u.includes(':commit') && process.env.MODE === 'busy') return res(400, { error: { message: 'There are changes in review.' } });
  if (u.includes('changesNotSentForReview') && process.env.MODE === 'nohold') return res(400, { error: { message: 'Changes are sent for review automatically. The query parameter changesNotSentForReview must not be set.' } });
  return res(200, {});
};`;
const run = (MODE, extra = {}) => {
  const r = spawnSync(process.execPath, ['--import', 'data:text/javascript,' + encodeURIComponent(fake), root + '.github/scripts/play-upload.mjs', root + 'apps/mobile/package.json'],
    { encoding: 'utf8', env: { PATH: process.env.PATH, GOOGLE_PLAY_SA_JSON: SA, MODE, ...extra } });
  return { code: r.status, out: r.stdout + r.stderr, commits: r.stdout.split('\n').filter((l) => l.includes(':commit')) };
};

test('goes to internal testing and asks Play to hold everything', () => {
  const r = run('holds');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /PUT .*\/tracks\/internal/);
  assert.equal(r.commits.length, 1);
  assert.match(r.commits[0], /ERROR_IF_IN_REVIEW&changesNotSentForReview=true/);
});
test('when Play cannot hold, nothing is committed without the hold', () => {
  for (const extra of [{}, { MANAGED_PUBLISHING: 'on' }, { OVERVIEW_EMPTY: '' }, { OVERVIEW_EMPTY: 'false' }]) {
    const r = run('nohold', extra);
    assert.notEqual(r.code, 0);
    assert.equal(r.commits.length, 1);
    assert.match(r.out, /nothing was saved/);
  }
});
test('with Publishing overview checked by a person it may continue', () => {
  const r = run('nohold', { OVERVIEW_EMPTY: 'yes' });
  assert.equal(r.code, 0, r.out);
  assert.equal(r.commits.length, 2);
  assert.doesNotMatch(r.commits[1], /changesNotSentForReview/);
});
test('a running review is never cancelled', () => {
  const r = run('busy', { OVERVIEW_EMPTY: 'yes' });
  assert.notEqual(r.code, 0);
  assert.equal(r.commits.length, 1);
});
test('the build workflow uploads to internal testing only', () => {
  const y = readFileSync(root + '.github/workflows/android-build.yml', 'utf8');
  assert.match(y, /play-upload\.mjs "\$RUNNER_TEMP\/promovote\.aab" internal\n/);
  assert.match(y, /overview_empty:[\s\S]*?type: boolean\s+default: false/);
  assert.equal(y.match(/OVERVIEW_EMPTY: \$\{\{ inputs\.overview_empty && 'yes' \|\| '' \}\}/g).length, 2);
  assert.ok(y.indexOf('exit 1; }') < y.indexOf('actions/checkout'), 'stops before anything is built');
  assert.doesNotMatch(y, /MANAGED_PUBLISHING/);
});
test('the release tool stops for this app before it talks to Play; status still works', () => {
  const admin = (...args) => spawnSync(process.execPath, ['--import', 'data:text/javascript,' + encodeURIComponent(fake), root + '.github/scripts/play-admin.mjs', ...args],
    { encoding: 'utf8', env: { PATH: process.env.PATH, GOOGLE_PLAY_SA_JSON: SA, MODE: 'holds' } });
  for (const args of [['release', '21', 'alpha'], ['release-world', '21', 'production']]) {
    const r = admin(...args);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /by hand in Play Console/);
    assert.doesNotMatch(r.stdout, /CALL/);
  }
  assert.equal(admin('status').status, 0);
});
