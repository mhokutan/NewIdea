// Signed in state: Better Auth session plus the PromoVote account and profile from /v1/me.
import { useCallback, useEffect, useState } from 'react';
import { api, type Me } from './api';
import { authClient } from './auth';
import { turnOffRaceNews } from './push';
import { clearChainCopy } from './store';

type State = { loading: boolean; me: Me | null };
let state: State = { loading: true, me: null };
const listeners = new Set<(s: State) => void>();
const set = (s: State) => { state = s; listeners.forEach((l) => l(s)); };

export async function refreshMe() {
  try {
    set({ loading: false, me: await api.me() });
  } catch {
    set({ loading: false, me: null });
  }
}

export async function signOut() {
  // Race news belongs to the account: the server forgets this phone before the session ends.
  await turnOffRaceNews(true).catch(() => {});
  await authClient.signOut().catch(() => {});
  // The offline chain copy belongs to this account only.
  await clearChainCopy();
  set({ loading: false, me: null });
}

let started = false;
export function useMe() {
  const [s, setS] = useState(state);
  useEffect(() => {
    listeners.add(setS);
    if (!started) { started = true; refreshMe(); }
    return () => { listeners.delete(setS); };
  }, []);
  const refresh = useCallback(() => refreshMe(), []);
  return { ...s, refresh, isScout: s.me?.profile?.type === 'scout', isCreator: s.me?.profile?.type === 'creator' };
}
