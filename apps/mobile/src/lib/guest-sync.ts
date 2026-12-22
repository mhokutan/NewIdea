// The pure part of the guest call sync (see guest-calls.ts), without Expo imports so `node --test` can run it
// (tests/guest-sync.test.mjs).

/** What happened to one kept call: saved to the account, settled (already called, promo gone), or try again later. */
export type SendOutcome = 'saved' | 'settled' | 'retry';

/** A failed send is tried again later only when the server never decided: no connection (status null), the session
 * changed under us (401, 403), too many requests (408, 429) or a server error. 400, 404 and 409 are final answers. */
export function retryLater(status: number | null) {
  return status === null || status === 401 || status === 403 || status === 408 || status === 429 || status >= 500;
}

/** Sends each kept call once. Returns how many were saved and the calls to keep for the next try. */
export async function sendAll<T>(list: T[], send: (g: T) => Promise<SendOutcome>) {
  let saved = 0;
  const kept: T[] = [];
  for (const g of list) {
    let r: SendOutcome;
    try { r = await send(g); } catch { r = 'retry'; }
    if (r === 'saved') saved++;
    else if (r === 'retry') kept.push(g);
  }
  return { saved, kept };
}

/** Wraps an async job so calls made while it runs share the same run instead of starting a second one. */
export function singleFlight<R>(job: () => Promise<R>) {
  const s: { p: Promise<R> | null } = { p: null };
  return () => {
    if (!s.p) s.p = job().finally(() => { s.p = null; });
    return s.p;
  };
}

/** The kept call to show as a ticket at sign up: the newest one that still counts for this account, or null. */
export function newestKept<T extends { at: number }>(list: T[], owner: string | null, account: string, nowMs: number, maxAgeMs: number): T | null {
  if (guestOwnerStep(owner, account) === 'drop') return null;
  return list.filter((g) => nowMs - g.at < maxAgeMs).reduce<T | null>((a, g) => (!a || g.at > a.at ? g : a), null);
}

/** Kept guest calls go to one account (review 2026-12-21): the first account that starts receiving them owns them; a
 * different account signing in later on the same phone never gets them ('drop'). */
export function guestOwnerStep(owner: string | null, account: string): 'send' | 'drop' {
  if (!owner) return 'send';
  return owner === account ? 'send' : 'drop';
}
