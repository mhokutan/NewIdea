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

// ---- the ask (audit 2026-12-21, finding 1): a seat is only ever taken by itself when the person tapped "Take your
// seat" in this app run, a short time ago. Opening an invite, typing a code or a pending invite kept on the phone is
// not an ask. In memory only: a killed app forgets it, and then a new tap is needed. Sign out clears it.
export const SEAT_ASK_MS = 30 * 60e3;
export const seatAsk: { code: string | null; at: number } = { code: null, at: 0 };
const norm = (c: string | null | undefined) => (c || '').trim().toUpperCase();
export function askSeat(code: string, nowMs: number) { seatAsk.code = norm(code) || null; seatAsk.at = nowMs; }
export function clearSeatAsk() { seatAsk.code = null; seatAsk.at = 0; }
export function seatAsked(code: string | null | undefined, nowMs: number, ask: { code: string | null; at: number } = seatAsk): boolean {
  const c = norm(code);
  return !!c && ask.code === c && nowMs - ask.at >= 0 && nowMs - ask.at < SEAT_ASK_MS;
}

/** After onboarding: reopen /z/<code>?auto=1 only for the invite this person asked for (tapped Take) a short time ago. */
export function inviteAfterProfile(code: string | null | undefined, nowMs: number, ask: { code: string | null; at: number } = seatAsk): string | null {
  const c = norm(code);
  return /^[A-Z2-9]{8,16}$/.test(c) && seatAsked(c, nowMs, ask) ? c : null;
}

/** Server refusals of a take, in the viewer's words. clearPending: the invite can never be taken by this account. */
export function takeRefusal(code: string | undefined): { key: 'z_inv_scout' | 'z_inv_member' | 'z_inv_own_err' | 'error'; clearPending: boolean; refetch: boolean } {
  if (code === 'scout_only') return { key: 'z_inv_scout', clearPending: true, refetch: false };
  if (code === 'already_in_chain') return { key: 'z_inv_member', clearPending: true, refetch: false };
  if (code === 'own_invite') return { key: 'z_inv_own_err', clearPending: true, refetch: false };
  if (code === 'invite_closed') return { key: 'error', clearPending: true, refetch: true };
  return { key: 'error', clearPending: false, refetch: false };
}
