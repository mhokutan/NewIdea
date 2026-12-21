// Run: node --test tests/handle-next.test.mjs
// CEO 2026-12-21: a failed username check never blocks Next; Create's 409 handle_unavailable sends back to the username.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { handleLetsNext, handleTakenAtCreate } from '../src/lib/handle-check.ts';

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
  assert.match(src, /handleTakenAtCreate\([^)]*\)\) \{\s*api\.event\('onb_fail'\);\s*setHandleResult\(\{ for: handle, state: 'bad' \}\);\s*setStep\('basics'\);/);
  assert.match(src, /if \(sending\.current\) return; sending\.current = true;/);
});
