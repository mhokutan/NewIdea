import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { showCallHint } from '../src/lib/call-hint.ts';

test('the first screen line shows only to a guest who has not called yet', () => {
  assert.equal(showCallHint({ signedIn: false, callsMade: 0, hasCallHere: false }), true);
  assert.equal(showCallHint({ signedIn: false, callsMade: 1, hasCallHere: false }), false);
  assert.equal(showCallHint({ signedIn: false, callsMade: 0, hasCallHere: true }), false);
  assert.equal(showCallHint({ signedIn: true, callsMade: 0, hasCallHere: false }), false);
});
test('the line never promises a result in 7 days (calls wait up to 21 days for more scouts)', () => {
  const i18n = readFileSync(new URL('../src/lib/i18n.ts', import.meta.url), 'utf8');
  const lines = [...i18n.matchAll(/call_hint: "([^"]+)"/g)].map((m) => m[1]);
  assert.equal(lines.length, 6);
  for (const l of lines) {
    assert.match(l, /7/);
    assert.match(l, /earliest|como pronto|en erken|no mínimo|frühestens|au plus tôt/);
    assert.ok(!/[\u2013\u2014]/.test(l));
  }
});
