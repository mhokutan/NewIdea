// Signed in state: Better Auth session plus the PromoVote account and profile from /v1/me.
// Without network the last known account stays (marked offline) instead of falling back to a guest (lib/me-cache).
import * as Network from 'expo-network';
import { Platform } from 'react-native';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, type Me } from './api';
import { authClient } from './auth';
import { decideMe, ME_KEY, meToStore, readStoredMe } from './me-cache';
import { turnOffRaceNews } from './push';
import { clearChainCopy, getLocal, setLocal } from './store';

/** offline: the account is the last known copy; why: no network, or the server failed (5xx). */
type State = { loading: boolean; me: Me | null; offline: boolean; why?: 'network' | 'server' };
let state: State = { loading: true, me: null, offline: false };
const listeners = new Set<(s: State) => void>();
const set = (s: State) => { state = s; listeners.forEach((l) => l(s)); };
// Each read has a number; only the latest one may set the state (a slow failed read never overwrites a newer good
// one). A sign out takes a new number too and blocks reads until it is done, so the old account never comes back.
let seq = 0;
let signingOut = false;

// The phone keeps the session cookie in SecureStore (Better Auth Expo); the web build uses the browser's cookies.
async function hasSession(): Promise<boolean> {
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
  set({ loading: false, me: out.me, offline: out.offline, why: out.reason });
}

export async function signOut() {
  seq++; signingOut = true;
  try {
    // Race news belongs to the account: the server forgets this phone before the session ends.
    await turnOffRaceNews(true).catch(() => {});
    await authClient.signOut().catch(() => {});
    // The offline chain copy and the last known account belong to this account only.
    await Promise.all([clearChainCopy(), setLocal(ME_KEY, '')]);
  } finally { signingOut = false; seq++; }
  set({ loading: false, me: null, offline: false });
}

let started = false;
// Back online: read the account again (once per change to reachable).
function watchNetwork() {
  if (Platform.OS === 'web') return;
  try {
    Network.addNetworkStateListener((s) => { if (state.offline && s.isConnected && s.isInternetReachable !== false) refreshMe(); });
  } catch { /* no listener on this platform */ }
}
export function useMe() {
  const [s, setS] = useState(state);
  useEffect(() => {
    listeners.add(setS);
    if (!started) { started = true; refreshMe(); watchNetwork(); }
    return () => { listeners.delete(setS); };
  }, []);
  const refresh = useCallback(() => refreshMe(), []);
  return { ...s, refresh, isScout: s.me?.profile?.type === 'scout', isCreator: s.me?.profile?.type === 'creator' };
}
