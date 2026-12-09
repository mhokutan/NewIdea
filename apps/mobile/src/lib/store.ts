// Small values kept on this device (SecureStore on phones, localStorage on web). Never required to work.
import * as FileSystem from 'expo-file-system/legacy';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export async function getLocal(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return globalThis.localStorage?.getItem(key) ?? null;
    return await SecureStore.getItemAsync(key);
  } catch { return null; }
}

export async function setLocal(key: string, value: string) {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(key, value);
    else await SecureStore.setItemAsync(key, value);
  } catch {}
}

/** Last time the Activity screen was opened (ISO time), for the dot on the bell. */
export const ACTIVITY_SEEN = 'pv_activity_seen';

// Larger values (a few KB of JSON, like the last chain for the offline view): a file on phones, localStorage on web.
// SecureStore is meant for small secrets, so these never go there. Never required to work.
const fileFor = (key: string) => `${FileSystem.documentDirectory || ''}${key.replace(/[^a-z0-9_-]/gi, '_')}.json`;
export async function getBig(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return globalThis.localStorage?.getItem(key) ?? null;
    if (!FileSystem.documentDirectory) return null;
    const f = fileFor(key);
    if (!(await FileSystem.getInfoAsync(f)).exists) return null;
    return await FileSystem.readAsStringAsync(f);
  } catch { return null; }
}
export async function setBig(key: string, value: string | null) {
  try {
    if (Platform.OS === 'web') { if (value === null) globalThis.localStorage?.removeItem(key); else globalThis.localStorage?.setItem(key, value); return; }
    if (!FileSystem.documentDirectory) return;
    if (value === null) await FileSystem.deleteAsync(fileFor(key), { idempotent: true });
    else await FileSystem.writeAsStringAsync(fileFor(key), value);
  } catch {}
}
/** Last good chain answers for the offline chain screen and the profile card (cleared on sign out). */
export const CHAIN_CACHE = 'pv_chain_cache';
export const CHAIN_CARD = 'pv_chain_card';
/** The same copy in memory for this app run (typed by the chain screen). */
export const chainMem: { data: unknown; tree: unknown; board: unknown; at: string | null } = { data: null, tree: null, board: null, at: null };
