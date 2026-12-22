// Small values kept on this device (SecureStore on phones, localStorage on web). Never required to work.
import * as FileSystem from 'expo-file-system/legacy';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { NOTE_KEY } from './chain-intro';
import { chainOwnerAction, NO_OWNER } from './chain-text';

/** Never stops the app, but a development build says it: a key that the phone refuses was silent for weeks (2026-12). */
const warn = (what: string, key: string, e: unknown) => { if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn(`${what} ${key}`, e); };

export async function getLocal(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return globalThis.localStorage?.getItem(key) ?? null;
    return await SecureStore.getItemAsync(key);
  } catch (e) { warn('read failed', key, e); return null; }
}

export async function setLocal(key: string, value: string) {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(key, value);
    else await SecureStore.setItemAsync(key, value);
  } catch (e) { warn('write failed', key, e); }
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
/** Last good chain answers for the offline chain screen and the profile card, and the last seen "live through you"
 * for the signature moment. All of it belongs to one account and is cleared on sign out (lib/use-me). */
export const CHAIN_CACHE = 'pv_chain_cache';
export const CHAIN_CARD = 'pv_chain_card';
export const CHAIN_SEEN = 'pv_chain_seen';
/** The user id the chain copies above belong to (re-audit F3): a different or no account clears them first. */
export const CHAIN_OWNER = 'pv_chain_owner';

/** The same copy in memory for this app run (typed by the chain screen). `gen` goes up on every sign out, so an
 * answer that was still on its way for the old account is never saved; `seen` undefined means not read yet. */
export const chainMem: { data: unknown; tree: unknown; board: unknown; at: string | null; seen: number | null | undefined; gen: number } = { data: null, tree: null, board: null, at: null, seen: undefined, gen: 0 };
export async function clearChainCopy() {
  Object.assign(chainMem, { data: null, tree: null, board: null, at: null, seen: undefined, gen: chainMem.gen + 1 });
  await Promise.all([setBig(CHAIN_CACHE, null), setBig(CHAIN_CARD, null), setLocal(CHAIN_SEEN, ''), setLocal(NOTE_KEY, ''), setLocal(CHAIN_OWNER, NO_OWNER)]);
}
/** Keep the chain copies only for the account now on the phone (re-audit F3). A session that ends without the sign
 * out button (a 401, a guest) or another account clears them, so the Chain tab and the profile card can never fall
 * back to the previous account's chain when the network fails. `id` null = no account (guest or signed out). */
// Called only on a definite answer (lib/use-me): an account, a 401, or the server saying there is no account.
export async function chainCopyFor(id: string | null) {
  const owner = (await getLocal(CHAIN_OWNER).catch(() => '')) || '';
  const act = chainOwnerAction(owner, id);
  if (act === 'clear') await clearChainCopy();
  if (id && (act === 'clear' || act === 'claim')) await setLocal(CHAIN_OWNER, id);
}
