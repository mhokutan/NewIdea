// What the signed in scout already did (calls, saves, follows), loaded from /v1/me/state and kept in sync
// locally, so buttons show the right state everywhere and after a restart.
import { useEffect, useState } from 'react';
import { api, type Call, type ViewerState } from './api';
import { keepState } from './viewer-keep';

const EMPTY: ViewerState = { calls: {}, saves: [], following: [], blocked: [] };
let state: ViewerState = EMPTY;
// True once the signed in state arrived (or there is nobody signed in), so screens that pick content by it can wait.
// uid: whose state this is. gen: goes up on sign out and on each read, so a late answer never lands on another account.
// read: the account whose state really arrived at least once; `loaded` is also true after a failed read or signed out.
const meta: { loaded: boolean; read: string | null; uid: string | null; gen: number; reading: number; taps: ((s: ViewerState) => ViewerState)[] } = { loaded: false, read: null, uid: null, gen: 0, reading: 0, taps: [] };
export const viewerStateLoaded = () => meta.loaded;
/** Counts in the state are this account's real ones, not the empty start or what a failed read left. */
export const viewerStateReadFor = (uid: string | null | undefined) => !!uid && meta.read === uid && meta.uid === uid;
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
  state = meta.taps.reduce((s, f) => f(s), keepState(got, state, meta.uid === uid, EMPTY));
  meta.read = got || meta.read === uid ? uid : null;
  meta.uid = uid; meta.loaded = true;
  emit();
  return !!got;
}
export function clearViewerState() { meta.gen++; meta.taps = []; meta.uid = null; meta.read = null; state = EMPTY; meta.loaded = true; emit(); }

const change = (f: (s: ViewerState) => ViewerState) => { if (meta.reading) meta.taps.push(f); state = f(state); emit(); };
const without = (list: string[], x: string) => list.filter((y) => y !== x);

export function setCall(promoId: string, call: Call | null) {
  change((s) => {
    const calls = { ...s.calls };
    if (call) calls[promoId] = call; else delete calls[promoId];
    return { ...s, calls };
  });
}
/** What the state says right now. A tap can wait for sign in, so what the screen showed back then may be old: a failed
 * request goes back to this, and never removes what was there before. */
export const savedNow = (promoId: string) => state.saves.includes(promoId);
export const followsNow = (handle: string) => state.following.includes(handle);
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

/** Hook for viewerStateReadFor. */
export function useViewerStateReadFor(uid: string | null | undefined) {
  const [ok, setOk] = useState(() => viewerStateReadFor(uid));
  useEffect(() => {
    const l = () => setOk(viewerStateReadFor(uid));
    listeners.add(l);
    l();
    return () => { listeners.delete(l); };
  }, [uid]);
  return ok;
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
