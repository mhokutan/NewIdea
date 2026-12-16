// Back from a chain page (invite link screen): back when there is a screen to go back to, else the feed.
import { router } from 'expo-router';

import { backTarget, chainTabMove } from '@/lib/chain-text';

export function goBack() { if (backTarget(router.canGoBack()) === 'back') router.back(); else router.replace('/'); }

// To the Chain tab without stacking a second copy of the tabs (lib/chain-text chainTabMove).
export function toChainTab(v?: string) {
  const href = (v ? { pathname: '/chain', params: { v } } : '/chain') as never;
  if (chainTabMove(router.canDismiss()) === 'dismiss-then-tab') { router.dismissAll(); setTimeout(() => router.navigate(href), 0); }
  else router.replace(href);
}
