// Signed in state: Better Auth session plus the PromoVote account and profile from /v1/me.
// Without network the last known account stays (marked offline) instead of falling back to a guest (lib/me-cache).
import * as Network from 'expo-network';
import { AppState, Platform } from 'react-native';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, setUnauthorizedHandler, type Me } from './api';
import { authClient } from './auth';
import { chainOwnerInput, decideMe, ME_KEY, meToStore, readStoredMe } from './me-cache';
import { RECONNECT_RETRY_MS, rereadMe } from './reconnect';
import { turnOffRaceNews } from './push';
import { googleSignOut } from './social-sign-in';
import { sessionRefreshDue } from './session-refresh';
import { clearGuestCalls } from './guest-calls';
import { setPendingInvite } from './chain-intro';
import { clearSeatAsk } from './seat-after-sign-in';
import { chainCopyFor, clearChainCopy, getLocal, setLocal } from './store';

/** waiting: signed in, but the account could not be read yet (never shown as a guest). offline: the account is the last known copy; why: no network, or the server failed (5xx). */
type State = { loading: boolean; me: Me | null; offline: boolean; why?: 'network' | 'server'; waiting?: boolean };
let state: State = { loading: true, me: null, offline: false };
const listeners = new Set<(s: State) => void>();
const set = (s: State) => { state = s; listeners.forEach((l) => l(s)); };
// Each read has a number; only the latest one may set the state (a slow failed read never overwrites a newer good
// one). A sign out takes a new number too and blocks reads until it is done, so the old account never comes back.
let seq = 0;
let signingOut = false;

// The phone keeps the session cookie in SecureStore (Better Auth Expo); the web build uses the browser's cookies.
export async function hasSession(): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  try { return !!(await authClient.getCookie()); } catch { return false; }
}

export async function refreshMe() {
  const my = ++seq;
  let r: { ok: true; me: Me | null } | { ok: false; status?: number };
  try { r = { ok: true, me: await api.me() }; }
  catch (e) { r = { ok: false, status: e instanceof ApiError ? e.status : undefined }; }
  const stored = r.ok ? null : readStoredMe<Me>(await getLocal(ME_KEY));
  const session = r.ok ? true : await hasSession();
  if (my !== seq || signingOut) return;
  const out = decideMe(r, stored, session);
  if (out.store === 'save' && out.me) setLocal(ME_KEY, meToStore(out.me));
  if (out.store === 'clear') setLocal(ME_KEY, '');
  // Chain copies belong to one account (re-audit F3). Only a definite answer touches them (third audit G4): an
  // account (another one clears them), or the server saying there is none (a 401 or no account: store 'clear').
  // Offline and the other 4xx answers ("keep for later") leave them alone.
  const owner = chainOwnerInput(out);
  if (owner !== undefined) await chainCopyFor(owner).catch(() => {});
  if (my !== seq || signingOut) return;
  set({ loading: false, me: out.me, offline: out.offline, why: out.reason, waiting: !!out.retry });
  needRetry = !!out.retry;
  if (out.me) retryRounds = 0;
  if (out.retry) scheduleRetry();
}

export async function signOut() {
  seq++; signingOut = true;
  try {
    // Race news belongs to the account: the server forgets this phone before the session ends.
    await turnOffRaceNews(true).catch(() => {});
    await authClient.signOut().catch(() => {});
    await googleSignOut();
    await clearGuestCalls().catch(() => {});
    // The offline chain copy and the last known account belong to this account only.
    await Promise.all([clearChainCopy(), setLocal(ME_KEY, '')]);
    // A waiting invite and a seat ask belong to whoever was signed in: the next account never inherits them (audit 2026-12-21).
    setPendingInvite(null); clearSeatAsk();
  } finally { signingOut = false; seq++; }
  set({ loading: false, me: null, offline: false });
}

// A 401 anywhere while an account is shown: read the account again at once (one read at a time); /v1/me answering 401
// clears it (decideMe 'clear', chain copies too) and every screen falls back to guest (Mac retest R9, privacy).
setUnauthorizedHandler(() => { if (state.me && !signingOut) readAgain(); });

let started = false;
// Renews the session cookie on the phone (lib/session-refresh): a Better Auth session read at start and on foreground,
// at most once an hour, only on phones with a stored session. Errors are ignored (the account read decides).
const sessionRead = { last: 0 };
async function refreshSession() {
  if (Platform.OS === 'web' || !sessionRefreshDue(sessionRead.last, Date.now())) return;
  if (!(await hasSession())) return;
  sessionRead.last = Date.now();
  try { await authClient.getSession(); } catch { /* offline: try at the next foreground */ sessionRead.last = 0; }
}
// A failed first read after sign in (lib/me-cache retry): read again a few times, and on the next app foreground.
let needRetry = false;
let firstRetries: ReturnType<typeof setTimeout>[] = [];
let retryRounds = 0; // at most 3 rounds (about 90 seconds); then only the next app foreground tries again
function scheduleRetry() {
  if (firstRetries.length || retryRounds >= 3) return;
  retryRounds += 1;
  firstRetries = [...RECONNECT_RETRY_MS, 30000].map((ms) => setTimeout(() => { if (needRetry) readAgain(); }, ms));
  // Free just before the last try: when that one fails fast, it can start the next round.
  setTimeout(() => { firstRetries = []; }, 29500);
}
let retries: ReturnType<typeof setTimeout>[] = [];
let pending: Promise<void> | null = null;
// One reconnect read at a time: a newer read would throw away a slow good answer (only the latest read counts).
function readAgain() {
  if (!pending) pending = refreshMe().catch(() => {}).finally(() => { pending = null; });
}
// Read the offline account again now, and a few seconds later while it stays offline (lib/reconnect, tested).
function reconnect() {
  retries.forEach(clearTimeout);
  readAgain();
  retries = RECONNECT_RETRY_MS.map((ms) => setTimeout(() => { if (state.offline || needRetry) readAgain(); }, ms));
}
// Back online, or back to the front: read the account again while it is the offline copy (Mac mini test 3).
function watchNetwork() {
  if (Platform.OS === 'web') return;
  try {
    Network.addNetworkStateListener((n) => { if (rereadMe('network', state.offline || needRetry, n)) reconnect(); });
  } catch { /* no listener on this platform */ }
  try {
    AppState.addEventListener('change', (a) => { if (a === 'active') refreshSession(); });
    AppState.addEventListener('change', (a) => { if (a === 'active' && (rereadMe('foreground', state.offline) || needRetry)) reconnect(); });
  } catch { /* no app state on this platform */ }
}
export function useMe() {
  const [s, setS] = useState(state);
  useEffect(() => {
    listeners.add(setS);
    if (!started) { started = true; refreshMe(); watchNetwork(); refreshSession(); }
    return () => { listeners.delete(setS); };
  }, []);
  const refresh = useCallback(() => refreshMe(), []);
  return { ...s, refresh, isScout: s.me?.profile?.type === 'scout', isCreator: s.me?.profile?.type === 'creator' };
}
