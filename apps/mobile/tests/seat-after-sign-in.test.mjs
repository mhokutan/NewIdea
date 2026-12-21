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
import { inviteAfterProfile, seatAsked, takeRefusal, SEAT_ASK_MS } from '../src/lib/seat-after-sign-in.ts';
test('after the profile only the invite the person tapped Take on, a short time ago', () => {
  const ask = { code: 'ABCD2345', at: 1000 };
  assert.equal(inviteAfterProfile('abcd2345', 2000, ask), 'ABCD2345');
  assert.equal(inviteAfterProfile('ABCD2345', 1000 + SEAT_ASK_MS, ask), null, 'too old');
  assert.equal(inviteAfterProfile('WXYZ2345', 2000, ask), null, 'another invite kept on the phone is not an ask');
  assert.equal(inviteAfterProfile('ABCD2345', 2000, { code: null, at: 0 }), null, 'opened but never tapped');
  assert.equal(inviteAfterProfile(null, 2000, ask), null);
  assert.equal(inviteAfterProfile('ABCD1O00', 2000, { code: 'ABCD1O00', at: 1000 }), null);
});
test('a pending invite alone never counts as an ask', () => {
  assert.equal(seatAsked('ABCD2345', 5000, { code: null, at: 0 }), false);
  assert.equal(seatAsked('ABCD2345', 5000, { code: 'ABCD2345', at: 4000 }), true);
});
test('take refusals get their own words and drop dead invites', () => {
  assert.deepEqual(takeRefusal('already_in_chain'), { key: 'z_inv_member', clearPending: true, refetch: false });
  assert.deepEqual(takeRefusal('own_invite'), { key: 'z_inv_own_err', clearPending: true, refetch: false });
  assert.deepEqual(takeRefusal('scout_only'), { key: 'z_inv_scout', clearPending: true, refetch: false });
  assert.equal(takeRefusal('invite_closed').refetch, true);
  assert.deepEqual(takeRefusal('device_required'), { key: 'error', clearPending: false, refetch: false });
  assert.deepEqual(takeRefusal(undefined), { key: 'error', clearPending: false, refetch: false });
});
