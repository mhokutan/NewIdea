// Back from a chain page (invite link screen): back when there is a screen to go back to, else the feed.
import { router } from 'expo-router';

import { backTarget, chainTabMove } from '@/lib/chain-text';

export function goBack() { if (backTarget(router.canGoBack()) === 'back') router.back(); else router.replace('/'); }

// To the Chain tab without stacking a second copy of the tabs (lib/chain-text chainTabMove).
// Call it after the commit (in a timeout, not straight in a mount effect): canDismiss() reads a store the navigation
// container updates after the child effects (re-audit F1).
export function toChainTab(opts: { v?: string; fromLinkScreen?: boolean } = {}) {
  const href = (opts.v ? { pathname: '/chain', params: { v: opts.v } } : '/chain') as never;
  const move = chainTabMove(router.canDismiss(), opts.fromLinkScreen);
  if (move === 'dismiss-then-tab') { router.dismissAll(); setTimeout(() => router.navigate(href), 0); }
  else if (move === 'replace') router.replace(href);
  else router.navigate(href);
}
