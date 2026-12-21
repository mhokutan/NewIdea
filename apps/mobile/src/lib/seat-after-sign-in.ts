// Invite screen (/z/<code>): what to do once a guest who tapped "Take your seat" comes back from sign in (1.2.0,
// docs/urun/DAVET-BAGLANTILARI-2026-12-21.md items 2 and 3). Pure, so node --test runs it (tests/seat-after-sign-in.test.mjs).

export type SeatMe = { needsOnboarding?: boolean; profile?: { type?: string | null } | null } | null | undefined;
export type SeatStep = 'wait' | 'take' | 'profile' | 'scout_only';

/** wantSeat: the viewer tapped "Take your seat" and was sent to sign in. Nothing happens until they are signed in. */
export function seatStep(wantSeat: boolean, me: SeatMe): SeatStep {
  if (!wantSeat || !me) return 'wait';
  if (me.needsOnboarding || !me.profile) return 'profile';
  if (me.profile.type && me.profile.type !== 'scout') return 'scout_only';
  return 'take';
}

/** Server answers that mean "this account has no finished profile yet": never show the raw server sentence. */
export function isProfileMissing(err: { status?: number; code?: string } | null | undefined): boolean {
  return !!err && err.code === 'onboarding_required';
}

/** After onboarding: the invite code waiting on this phone, if it looks like one, to open /z/<code>?auto=1. */
export function inviteAfterProfile(code: string | null | undefined): string | null {
  const c = (code || '').trim().toUpperCase();
  return /^[A-Z2-9]{8,16}$/.test(c) ? c : null;
}
