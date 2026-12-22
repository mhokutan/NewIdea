// Calls without signing in (founder 2026-11-17, Fable analysis item 3): a guest can make GUEST_FREE_CALLS calls.
// They are kept on the phone (SecureStore), shown on the reel like real calls, and sent to the account as soon as the
// person signs in as a scout. Sign in is only needed to keep calls and earn Scout Score: after the last free call a
// soft sheet says so, and the next call asks for sign in like before.
// A guest call older than 24 hours is dropped and never sent, so nobody can wait for results before keeping a call.
import * as SecureStore from 'expo-secure-store';

import { api, ApiError, type Call } from './api';
import { call as readCall } from './api-parse';
import { guestOwnerStep, retryLater, sendAll, singleFlight } from './guest-sync';
import { setCall } from './viewer-state';

export const GUEST_FREE_CALLS = 3;
const KEY = 'pv_guest_calls_v1';
const OWNER_KEY = 'pv_guest_calls_owner_v1'; // the account the kept calls are going to (guest-sync guestOwnerStep)
const MAX_AGE_MS = 24 * 3600 * 1000;

type GuestCall = { promoId: string; choice: Call['choice']; at: number };
// Module state lives in a plain object: the React Compiler mishandles reassigned module level variables.
// `run` counts sign outs: a sync that started before one never writes its leftovers back.
const mem: { list: GuestCall[]; loaded: boolean; run: number } = { list: [], loaded: false, run: 0 };

const fresh = (g: GuestCall) => Date.now() - g.at < MAX_AGE_MS;
const asCall = (g: GuestCall): Call => ({ choice: g.choice, rank: null, resolvesAt: new Date(g.at + 7 * 864e5).toISOString() });

async function load() {
  if (!mem.loaded) {
    try {
      const raw = await SecureStore.getItemAsync(KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      mem.list = Array.isArray(parsed) ? parsed.filter((g) => g && typeof g.promoId === 'string' && typeof g.at === 'number') : [];
    } catch { mem.list = []; }
    mem.loaded = true;
  }
  mem.list = mem.list.filter(fresh);
  return mem.list;
}
async function save() {
  try { await SecureStore.setItemAsync(KEY, JSON.stringify(mem.list.slice(-GUEST_FREE_CALLS * 2))); } catch { /* keeps working in memory */ }
}

/** Calls this guest made in the last 24 hours (sync read; load() runs at start through showGuestCalls). */
export function guestCallCount() {
  return mem.list.filter(fresh).length;
}

/** Records a guest call, shows it on the reel and returns how many guest calls there are now. */
export async function addGuestCall(promoId: string, choice: Call['choice']) {
  await load();
  mem.list = [...mem.list.filter((g) => g.promoId !== promoId), { promoId, choice, at: Date.now() }];
  setCall(promoId, asCall(mem.list[mem.list.length - 1]));
  await save();
  return guestCallCount();
}

/** For guests: puts the kept calls back on the reels after a restart. */
export async function showGuestCalls() {
  for (const g of await load()) setCall(g.promoId, asCall(g));
}

/** After sign in as a scout: sends the kept calls to the account, then forgets them. Returns how many were saved.
 * A call that could not be sent (no connection, server error) stays kept and is tried again at the next sign in
 * check or app start, until it is 24 hours old. Overlapping runs (sign in plus a session refresh) share one run, so
 * a call is never sent twice at the same time. */
/** Forgets kept guest calls (sign out: they never move to the next account on this phone). */
export async function clearGuestCalls() {
  mem.run++; mem.list = []; mem.loaded = true;
  try { await SecureStore.deleteItemAsync(KEY); await SecureStore.deleteItemAsync(OWNER_KEY); } catch { /* nothing kept */ }
}

const syncOnce = singleFlight(async () => {
  const account = pendingAccount.id, run = mem.run, alive = () => mem.run === run;
  const list = await load();
  if (!list.length) return 0;
  let owner: string | null = null;
  try { owner = await SecureStore.getItemAsync(OWNER_KEY); } catch { /* none */ }
  if (guestOwnerStep(owner, account) === 'drop') { await clearGuestCalls(); return 0; }
  if (!alive()) return 0;
  if (!owner) { try { await SecureStore.setItemAsync(OWNER_KEY, account); } catch { /* kept in memory only */ } }
  let already = 0; // calls the account had before: nothing new saved, but the profile's numbers may be older
  const { saved, kept } = await sendAll(list, async (g) => {
    try {
      const r = await api.vote(g.promoId, g.choice);
      if (alive()) setCall(g.promoId, r.call);
      return 'saved';
    } catch (e) {
      const was = e instanceof ApiError && e.code === 'already_voted' ? readCall((e.body as { call?: unknown } | undefined)?.call) : null;
      if (was) already++;
      if (was && alive()) setCall(g.promoId, was);
      return retryLater(e instanceof ApiError ? e.status : null) ? 'retry' : 'settled';
    }
  }, alive);
  if (!kept) { try { await SecureStore.deleteItemAsync(OWNER_KEY); } catch { /* nothing kept */ } return saved; }
  mem.list = kept;
  // Not sent yet: they stay on the reels and wait for the next try (lib/gate).
  for (const g of kept) setCall(g.promoId, asCall(g));
  if (kept.length) await save();
  else { try { await SecureStore.deleteItemAsync(KEY); await SecureStore.deleteItemAsync(OWNER_KEY); } catch { /* nothing kept */ } }
  if (saved) api.event('guest_sync');
  if (saved || already) for (const fn of listeners) fn();
  return saved;
});
const pendingAccount: { id: string } = { id: '' };
const listeners = new Set<() => void>();
/** Called after kept calls were saved to the account. Returns the unsubscribe function. */
export function onGuestSync(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** Sends the kept guest calls to this signed in scout account (its user id). */
export function syncGuestCalls(accountId: string) {
  pendingAccount.id = accountId;
  return syncOnce();
}
