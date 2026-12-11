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

type State = { loading: boolean; me: Me | null; offline: boolean };
let state: State = { loading: true, me: null, offline: false };
const listeners = new Set<(s: State) => void>();
const set = (s: State) => { state = s; listeners.forEach((l) => l(s)); };
let gen = 0; // goes up on sign out, so a read that was on its way never puts the old account back

// The phone keeps the session cookie in SecureStore (Better Auth Expo); the web build uses the browser's cookies.
async function hasSession(): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  try { return !!(await authClient.getCookie()); } catch { return false; }
}

export async function refreshMe() {
  const g = gen;
  let r: { ok: true; me: Me | null } | { ok: false; status?: number };
  try { r = { ok: true, me: await api.me() }; }
  catch (e) { r = { ok: false, status: e instanceof ApiError ? e.status : undefined }; }
  const stored = r.ok ? null : readStoredMe<Me>(await getLocal(ME_KEY));
  const session = r.ok ? true : await hasSession();
  if (g !== gen) return;
  const out = decideMe(r, stored, session);
  if (out.store === 'save' && out.me) setLocal(ME_KEY, meToStore(out.me));
  if (out.store === 'clear') setLocal(ME_KEY, '');
  set({ loading: false, me: out.me, offline: out.offline });
}

export async function signOut() {
  gen++;
  // Race news belongs to the account: the server forgets this phone before the session ends.
  await turnOffRaceNews(true).catch(() => {});
  await authClient.signOut().catch(() => {});
  // The offline chain copy and the last known account belong to this account only.
  await Promise.all([clearChainCopy(), setLocal(ME_KEY, '')]);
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
