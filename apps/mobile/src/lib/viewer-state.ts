// What the signed in scout already did (calls, saves, follows), loaded from /v1/me/state and kept in sync
// locally, so buttons show the right state everywhere and after a restart.
import { useEffect, useState } from 'react';
import { api, type Call, type ViewerState } from './api';
import { keepState } from './viewer-keep';

const EMPTY: ViewerState = { calls: {}, saves: [], following: [], blocked: [] };
let state: ViewerState = EMPTY;
// True once the signed in state arrived (or there is nobody signed in), so screens that pick content by it can wait.
// uid: whose state this is. gen: goes up on sign out and on each read, so a late answer never lands on another account.
const meta: { loaded: boolean; uid: string | null; gen: number } = { loaded: false, uid: null, gen: 0 };
export const viewerStateLoaded = () => meta.loaded;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** False when the read failed: the same account keeps what it had, and the caller asks again later. */
export async function loadViewerState(uid: string): Promise<boolean> {
  const my = ++meta.gen;
  const got = await api.state().catch(() => null);
  if (my !== meta.gen) return true;
  state = keepState(got, state, meta.uid === uid, EMPTY);
  meta.uid = uid; meta.loaded = true;
  emit();
  return !!got;
}
export function clearViewerState() { meta.gen++; meta.uid = null; state = EMPTY; meta.loaded = true; emit(); }

export function setCall(promoId: string, call: Call | null) {
  const calls = { ...state.calls };
  if (call) calls[promoId] = call; else delete calls[promoId];
  state = { ...state, calls }; emit();
}
export function setSaved(promoId: string, on: boolean) {
  const saves = state.saves.filter((x) => x !== promoId);
  state = { ...state, saves: on ? [promoId, ...saves] : saves }; emit();
}
export function setFollowing(handle: string, on: boolean) {
  const following = state.following.filter((x) => x !== handle);
  state = { ...state, following: on ? [handle, ...following] : following }; emit();
}

export function setBlocked(handle: string) {
  state = { ...state, blocked: [handle, ...state.blocked.filter((x) => x !== handle)], following: state.following.filter((x) => x !== handle) }; emit();
}

/** True once the signed in state arrived. A hook (not a plain read) so the React Compiler re-renders on change. */
export function useViewerStateLoaded() {
  const [loaded, setLoaded] = useState(meta.loaded);
  useEffect(() => {
    const l = () => setLoaded(meta.loaded);
    listeners.add(l);
    l();
    return () => { listeners.delete(l); };
  }, []);
  return loaded;
}

export function useViewerState() {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);
  return state;
}
