// Signed in state when the network is down (Mac mini test 2, 2026-12-10, bug 3): a start without network showed a
// signed in scout as a guest, because a failed /v1/me read counted as "signed out". Now only the server's 401 means
// signed out; any other failure with a stored session keeps the last known account, marked offline.
// Pure, no React or native modules: apps/mobile/tests/mac-test-2.test.mjs.

/** SecureStore key of the last good /v1/me answer (without the email). Cleared on sign out and on a 401. */
export const ME_KEY = 'pv_me_last';

type MeShape = { user: { id: string; email?: string } } & Record<string, unknown>;

/** What is stored: the answer without the email address (nothing on screen needs it). */
export function meToStore<T extends MeShape>(me: T): string {
  return JSON.stringify({ ...me, user: { ...me.user, email: '' } });
}

/** The stored copy, read defensively: anything without a user id is nothing. */
export function readStoredMe<T>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw);
    return o && typeof o === 'object' && o.user && typeof o.user.id === 'string' && o.user.id ? (o as T) : null;
  } catch { return null; }
}

export type MeOutcome<T> = { me: T | null; offline: boolean; store: 'save' | 'clear' | 'keep'; reason?: 'network' | 'server'; retry?: boolean };

/**
 * The state after a /v1/me read.
 * ok: the answer, saved for the next offline start (null means a guest: nothing to keep).
 * status 401: the server says signed out, forget the copy.
 * no answer (no network, timeout) or a server error (5xx): the copy, offline, while a session is stored; with no
 * session or no copy, a guest.
 * another 4xx: the server answered and did not give an account, so no account (the copy stays for later).
 */
export function decideMe<T>(r: { ok: true; me: T | null } | { ok: false; status?: number }, stored: T | null, hasSession: boolean): MeOutcome<T> {
  if (r.ok) return r.me ? { me: r.me, offline: false, store: 'save' } : { me: null, offline: false, store: 'clear' };
  if (r.status === 401) return { me: null, offline: false, store: 'clear' };
  const unreachable = r.status === undefined || r.status >= 500;
  if (unreachable && stored && hasSession) return { me: stored, offline: true, store: 'keep', reason: r.status === undefined ? 'network' : 'server' };
  // Just signed in (a session, no saved account yet) and the read failed: no account to show yet, try again soon.
  if (unreachable && hasSession) return { me: null, offline: false, store: 'keep', retry: true };
  return { me: null, offline: false, store: 'keep' };
}

/** Which account the chain copies are checked against after a refresh (lib/store chainCopyFor, third audit G4):
 * the account's id when there is one (online or the stored one offline), null when the server said there is no
 * account (store 'clear'), undefined when the answer was not definite (leave the copies alone). */
export function chainOwnerInput(out: { me: { user?: { id?: string } } | null; store: 'save' | 'clear' | 'keep' }): string | null | undefined {
  const id = out.me?.user?.id;
  if (id) return id;
  return out.store === 'clear' ? null : undefined;
}
