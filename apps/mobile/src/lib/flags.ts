// Server switches for the app (GET /v1/app/flags): is the chain race open for this viewer, may the intro popup
// open, when does the season end. One request per app run, again when the app comes back to the front or the
// account changes. Any failure means everything off (the race features simply stay hidden).
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { api } from './api';
import { FLAGS_OFF, readFlags, type Flags } from './chain-intro';

const box: { flags: Flags; at: number; loading: Promise<Flags> | null } = { flags: FLAGS_OFF, at: 0, loading: null };
const listeners = new Set<(f: Flags) => void>();
const FRESH_MS = 10 * 60e3;

export function loadFlags(force = false): Promise<Flags> {
  if (box.loading) return box.loading;
  if (!force && box.at && Date.now() - box.at < FRESH_MS) return Promise.resolve(box.flags);
  box.loading = api.appFlags().then(readFlags).catch(() => FLAGS_OFF).then((f) => {
    box.flags = f; box.at = Date.now(); box.loading = null;
    listeners.forEach((l) => l(f));
    return f;
  });
  return box.loading;
}

export function useFlags(): Flags {
  const [f, setF] = useState(box.flags);
  useEffect(() => {
    listeners.add(setF);
    loadFlags();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') loadFlags(); });
    return () => { listeners.delete(setF); sub.remove(); };
  }, []);
  return f;
}
