// When to read the account and the Profile chain card again after being offline (Mac mini test 3, 2026-12-10: the
// account came back when the network did, but the chain card above it kept "You are offline" until the tab changed).
// Pure, no React or native modules: apps/mobile/tests/mac-test-3.test.mjs.

/** The parts of expo-network's state that matter here. */
export type NetState = { isConnected?: boolean | null; isInternetReachable?: boolean | null } | null | undefined;

/** Connected, and not known to be cut off from the internet (unknown reachability counts as online: the read decides). */
export function isOnline(n: NetState): boolean {
  return !!n?.isConnected && n.isInternetReachable !== false;
}

/** The account (/v1/me) is read again only while it is the offline copy: when the network comes back, or when the
 * app comes back to the front (the network may have returned while the app was in the background). */
export function rereadMe(event: 'network' | 'foreground', offline: boolean, net?: NetState): boolean {
  if (!offline) return false;
  return event === 'foreground' ? true : isOnline(net);
}

/** The Profile chain card is read again only while its last read did not reach the server (it shows "You are
 * offline", or no card is shown yet): when the account answers again ('me_online', the account went from offline to
 * online), when the network comes back, or on app foreground. */
export function rereadChainCard(p: { event: 'me_online' | 'network' | 'foreground'; lastFailed: boolean; net?: NetState }): boolean {
  if (!p.lastFailed) return false;
  return p.event === 'network' ? isOnline(p.net) : true;
}

/** The account went from the offline copy to a server answer. */
export function cameBack(wasOffline: boolean, offline: boolean): boolean {
  return wasOffline && !offline;
}

/** After the network comes back the first read can still fail (the connection is not ready yet, and no new network
 * event follows), so the account and the chain card are tried again after these waits while they keep failing (and
 * no read is on the way, so a slow good answer is never thrown away by a newer one). */
export const RECONNECT_RETRY_MS = [3000, 10000] as const;
