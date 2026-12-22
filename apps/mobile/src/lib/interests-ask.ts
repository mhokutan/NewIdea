// Interests moved out of sign up (design ui-2026-12): asked once per account on this phone, the first time a scout
// without interests taps "Keep watching" after Today's Drop, because only that order uses them. Pure
// (tests/sign-up.test.mjs); the sheet is ui/InterestsSheet.
export const INTERESTS_ASKED_KEY = 'pv_interests_asked';
type MeLike = { user: { id: string }; profile: { type: string; interests?: string[] } | null } | null;

/** `asked`: the stored list of account ids that already saw the question. */
export function shouldAskInterests(me: MeLike, asked: string | null): boolean {
  const p = me?.profile;
  if (!me || p?.type !== 'scout' || !Array.isArray(p.interests) || p.interests.length) return false;
  return !(asked || '').split(',').includes(me.user.id);
}
export function askedNow(asked: string | null, id: string): string {
  return [...(asked || '').split(',').filter((x) => x && x !== id), id].slice(-20).join(',');
}
