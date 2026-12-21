import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seatStep, isProfileMissing } from '../src/lib/seat-after-sign-in.ts';

test('nothing happens before the tap or before sign in', () => {
  assert.equal(seatStep(false, { profile: { type: 'scout' } }), 'wait');
  assert.equal(seatStep(true, null), 'wait');
  assert.equal(seatStep(true, undefined), 'wait');
});
test('a signed in scout takes the seat by itself', () => {
  assert.equal(seatStep(true, { needsOnboarding: false, profile: { type: 'scout' } }), 'take');
});
test('no finished profile goes to the profile first', () => {
  assert.equal(seatStep(true, { needsOnboarding: true, profile: null }), 'profile');
  assert.equal(seatStep(true, { profile: null }), 'profile');
});
test('a creator account gets the scout only note', () => {
  assert.equal(seatStep(true, { profile: { type: 'creator' } }), 'scout_only');
});
test('onboarding_required is the missing profile answer', () => {
  assert.equal(isProfileMissing({ status: 403, code: 'onboarding_required' }), true);
  assert.equal(isProfileMissing({ status: 403, code: 'scout_only' }), false);
  assert.equal(isProfileMissing(null), false);
});
import { inviteAfterProfile } from '../src/lib/seat-after-sign-in.ts';
test('after the profile only a real invite code opens the invite again', () => {
  assert.equal(inviteAfterProfile('abcd2345'), 'ABCD2345');
  assert.equal(inviteAfterProfile(null), null);
  assert.equal(inviteAfterProfile('NOPE'), null);
  assert.equal(inviteAfterProfile('ABCD1O00'), null);
});
