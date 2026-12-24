// Delete account when the answer may get lost (review 2026-12-22). The server signs the person out at once, so after a
// lost answer the next request says 401 although the deletion went through. Pure: tests/lost-answers.test.mjs.

/** true: the server answered 401 (nobody is signed in any more). */
type Failure = { signedOut: boolean; noAnswer: boolean };
export type DeleteOutcome = 'done' | 'failed' | 'signed_out';
/** Remembers a request whose answer never came, for the next tap. One per account, for a short time: much later a 401
 * can just as well be a sign in that ended by itself. */
export const LOST_MS = 10 * 60e3;
export const lostDelete: { uid: string | null; at: number } = { uid: null, at: 0 };

/** `del` asks for the deletion, `me` reads the account (null or a 401: signed out), `why` explains an error. */
export async function deleteAccountFlow(uid: string, del: () => Promise<unknown>, me: () => Promise<unknown>, why: (e: unknown) => Failure, now = Date.now()): Promise<DeleteOutcome> {
  const lostBefore = lostDelete.uid === uid && now - lostDelete.at < LOST_MS;
  try { await del(); lostDelete.uid = null; return 'done'; }
  catch (e) {
    const f = why(e);
    // Signed out with no lost request before: the sign in ended by itself and nothing was deleted. Never say "deleted".
    if (f.signedOut) { lostDelete.uid = null; return lostBefore ? 'done' : 'signed_out'; }
    if (!f.noAnswer) return 'failed';
  }
  lostDelete.uid = uid; lostDelete.at = now;
  let gone = false;
  try { gone = !(await me()); if (!gone) lostDelete.uid = null; } catch (e) { gone = why(e).signedOut; }
  if (gone) lostDelete.uid = null;
  return gone ? 'done' : 'failed';
}
