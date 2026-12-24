// Run: node --test tests/invite-sign-in.test.mjs
// Found by the browser run 2026-12-21: a guest who tapped "Take the seat" got the race popup over the sign in screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { introDue, INTRO_QUIET_MS } from '../src/lib/chain-intro.ts';
import { handleFrom } from '../src/lib/handle-check.ts';

const base = { flags: { chainIntro: true, chainRace: true, seasonEndsAt: null }, seen: null, invite: 'ABCD2345', calls: 0, sessions: 1, feedVisible: true, sheetOpen: false, sinceSheetMs: INTRO_QUIET_MS, keepPending: false };
test('a waiting invite opens the popup right away over the feed, never over sign in or a sheet', () => {
  assert.equal(introDue(base), true);
  assert.equal(introDue({ ...base, feedVisible: false }), false);
  assert.equal(introDue({ ...base, sheetOpen: true }), false);
});
test('the suggested username keeps letters that have no simple form', () => {
  assert.equal(handleFrom('Ayşe Yılmaz'), 'ayseyilmaz');
  assert.equal(handleFrom('Işık Öz'), 'isikoz');
  assert.equal(handleFrom('İrem Çağ'), 'iremcag');
  assert.equal(handleFrom('Jörg Weiß'), 'jorgweiss');
  assert.equal(handleFrom('Łukasz Bjørn'), 'lukaszbjorn');
  assert.equal(handleFrom('42 Alex'), 'alex');
});
