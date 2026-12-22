// Run: node --test tests/handle-next.test.mjs
// CEO 2026-12-21: a failed username check never blocks Next; Create's 409 handle_unavailable sends back to the username.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { handleLetsNext, handleStatus, handleTakenAtCreate, keepNewer, mayRename } from '../src/lib/handle-check.ts';

test('Next is on for a free name and when the check itself failed, off for taken, format and checking', () => {
  for (const s of ['ok', 'error', 'stopped']) assert.equal(handleLetsNext(s), true, s);
  for (const s of ['bad', 'format', 'checking', 'idle']) assert.equal(handleLetsNext(s), false, s);
});
test('only 409 handle_unavailable at Create means "taken"', () => {
  assert.equal(handleTakenAtCreate({ status: 409, code: 'handle_unavailable' }), true);
  assert.equal(handleTakenAtCreate({ status: 409, code: 'already_onboarded' }), false);
  assert.equal(handleTakenAtCreate({ status: 400, code: 'handle_unavailable' }), false);
  assert.equal(handleTakenAtCreate(null), false);
});
test('the form uses both, keeps what was typed and sends one Create at a time', () => {
  const src = readFileSync(new URL('../src/ui/Onboarding.tsx', import.meta.url), 'utf8');
  assert.match(src, /basics: !!name\.trim\(\) && handleLetsNext\(handleState\) && birthOk/);
  assert.match(src, /handleTakenAtCreate\([^)]*\)\) \{\s*api\.event\('onb_fail'\);\s*refusedName\.current = handle;\s*setHandleResult\(\(r\) => keepNewer\(r, handle, handleNow\.current\)\);\s*setStep\('basics'\);/);
  assert.match(src, /if \(sending\.current\) return; sending\.current = true;/);
});
test('while Create is on its way the app never changes the name, and never after Create refused it', () => {
  const f = { edited: false, base: 'appreview', tries: 0, sending: false, refused: null, handle: 'appreview' };
  assert.equal(mayRename(f), true);
  assert.equal(mayRename({ ...f, sending: true }), false);
  assert.equal(mayRename({ ...f, refused: 'appreview' }), false);
  assert.equal(mayRename({ ...f, refused: 'other' }), true);
  assert.equal(mayRename({ ...f, edited: true }), false);
  assert.equal(mayRename({ ...f, base: 'ab' }), false);
  assert.equal(mayRename({ ...f, tries: 4 }), false);
});
test('while Create runs "taken" may be our own new name: it shows as checking until Create answers', () => {
  const bad = { for: 'deniz', state: 'bad' };
  assert.equal(handleStatus('deniz', bad, true), 'checking');
  assert.equal(handleStatus('deniz', bad, false), 'bad');
  assert.equal(handleStatus('deniz', { for: 'deniz', state: 'ok' }, true), 'ok');
});
test('a late refusal of an old name never replaces the answer about the name in the field', () => {
  const free = { for: 'fox', state: 'ok' };
  assert.equal(keepNewer(free, 'deniz', 'fox'), free);
  assert.equal(keepNewer(null, 'deniz', 'fox'), null, 'its own check is still on the way');
  assert.deepEqual(keepNewer({ for: 'deniz', state: 'ok' }, 'deniz', 'deniz'), { for: 'deniz', state: 'bad' });
});
