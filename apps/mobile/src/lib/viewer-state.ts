// What the signed in scout already did (calls, saves, follows), loaded from /v1/me/state and kept in sync
// locally, so buttons show the right state everywhere and after a restart.
import { useEffect, useState } from 'react';
import { api, type Call, type ViewerState } from './api';
import { keepState } from './viewer-keep';

const EMPTY: ViewerState = { calls: {}, saves: [], following: [], blocked: [] };
let state: ViewerState = EMPTY;
// True once the signed in state arrived (or there is nobody signed in), so screens that pick content by it can wait.
// uid: whose state this is. gen: goes up on sign out and on each read, so a late answer never lands on another account.
const meta: { loaded: boolean; uid: string | null; gen: number; reading: number; taps: ((s: ViewerState) => ViewerState)[] } = { loaded: false, uid: null, gen: 0, reading: 0, taps: [] };
export const viewerStateLoaded = () => meta.loaded;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** False when the read failed: the same account keeps what it had, and the caller asks again later. */
export async function loadViewerState(uid: string): Promise<boolean> {
  const my = ++meta.gen;
  if (!meta.reading++) meta.taps = [];
  const got = await api.state().catch(() => null);
  meta.reading--;
  if (my !== meta.gen) return true;
  // A block, call, save or follow made while this read was on its way is not in the answer yet: put it on top.
  state = got ? meta.taps.reduce((s, f) => f(s), got) : keepState(null, state, meta.uid === uid, EMPTY);
  meta.uid = uid; meta.loaded = true;
  emit();
  return !!got;
}
export function clearViewerState() { meta.gen++; meta.taps = []; meta.uid = null; state = EMPTY; meta.loaded = true; emit(); }

const change = (f: (s: ViewerState) => ViewerState) => { if (meta.reading) meta.taps.push(f); state = f(state); emit(); };
const without = (list: string[], x: string) => list.filter((y) => y !== x);

export function setCall(promoId: string, call: Call | null) {
  change((s) => {
    const calls = { ...s.calls };
    if (call) calls[promoId] = call; else delete calls[promoId];
    return { ...s, calls };
  });
}
export function setSaved(promoId: string, on: boolean) {
  change((s) => ({ ...s, saves: on ? [promoId, ...without(s.saves, promoId)] : without(s.saves, promoId) }));
}
export function setFollowing(handle: string, on: boolean) {
  change((s) => ({ ...s, following: on ? [handle, ...without(s.following, handle)] : without(s.following, handle) }));
}
export function setBlocked(handle: string) {
  change((s) => ({ ...s, blocked: [handle, ...without(s.blocked, handle)], following: without(s.following, handle) }));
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
