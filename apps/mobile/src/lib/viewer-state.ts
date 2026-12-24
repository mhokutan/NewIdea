// What the signed in scout already did (calls, saves, follows), loaded from /v1/me/state and kept in sync
// locally, so buttons show the right state everywhere and after a restart.
import { useEffect, useState } from 'react';
import { api, type Call, type ViewerState } from './api';
import { keepWithTaps } from './viewer-keep';

const EMPTY: ViewerState = { calls: {}, saves: [], following: [], blocked: [] };
const kept = keepWithTaps(EMPTY);
let state: ViewerState = EMPTY;
// True once the signed in state arrived (or there is nobody signed in), so screens that pick content by it can wait.
// uid: whose state this is. gen: goes up on sign out and on each read, so a late answer never lands on another account.
// read: the account whose state really arrived at least once; `loaded` is also true after a failed read or signed out.
const meta: { loaded: boolean; read: string | null; uid: string | null; gen: number } = { loaded: false, read: null, uid: null, gen: 0 };
export const viewerStateLoaded = () => meta.loaded;
/** Counts in the state are this account's real ones, not the empty start or what a failed read left. */
export const viewerStateReadFor = (uid: string | null | undefined) => !!uid && meta.read === uid && meta.uid === uid;
const listeners = new Set<() => void>();
const emit = () => { state = kept.now(); listeners.forEach((l) => l()); };

/** False when the read failed: the same account keeps what it had, and the caller asks again later. 'old': a newer read
 * or a sign out came in between, and this answer says nothing. */
export async function loadViewerState(uid: string): Promise<boolean | 'old'> {
  const my = ++meta.gen;
  const mine = kept.readStart();
  const got = await api.state().catch(() => null);
  kept.readEnd(mine);
  if (my !== meta.gen) return 'old';
  // A tap made after the sign in, before the first answer, belongs to this account too.
  kept.read(got, meta.uid === uid || meta.uid === null, mine);
  meta.read = got || meta.read === uid ? uid : null;
  meta.uid = uid; meta.loaded = true;
  emit();
  return !!got;
}
export function clearViewerState() { meta.gen++; kept.clear(); meta.uid = null; meta.read = null; meta.loaded = true; emit(); }

const without = (list: string[], x: string) => list.filter((y) => y !== x);
const put = (list: string[], x: string, on: boolean) => (on ? [x, ...without(list, x)] : without(list, x));

export function setCall(promoId: string, call: Call | null) {
  kept.confirm((s) => {
    const calls = { ...s.calls };
    if (call) calls[promoId] = call; else delete calls[promoId];
    return { ...s, calls };
  });
  emit();
}
/** Shows the tap at once, sends it, and takes it back when the server did not take it (then it throws). */
async function send<R>(key: string, f: (s: ViewerState) => ViewerState, request: () => Promise<R>): Promise<R> {
  const tap = kept.tap(key, f);
  emit();
  try { const r = await request(); tap.ok(); return r; } catch (e) { tap.undo(); throw e; } finally { emit(); }
}
export const savedNow = (promoId: string) => state.saves.includes(promoId);
export const sendSave = <R>(promoId: string, on: boolean, request: () => Promise<R>) => send(`save ${promoId}`, (s) => ({ ...s, saves: put(s.saves, promoId, on) }), request);
export const sendFollow = <R>(handle: string, on: boolean, request: () => Promise<R>) => send(`follow ${handle}`, (s) => ({ ...s, following: put(s.following, handle, on) }), request);
export function setBlocked(handle: string) {
  kept.drop(`follow ${handle}`);
  kept.confirm((s) => ({ ...s, blocked: put(s.blocked, handle, true), following: without(s.following, handle) }));
  emit();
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
