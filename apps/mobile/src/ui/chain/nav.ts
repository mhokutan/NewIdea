// Back from a chain page (invite link screen): back when there is a screen to go back to, else the feed.
import { router } from 'expo-router';
import { useEffect } from 'react';

import { backTarget, chainTabMove } from '@/lib/chain-text';

export function goBack() { if (backTarget(router.canGoBack()) === 'back') router.back(); else router.replace('/'); }

// To the Chain tab without stacking a second copy of the tabs (lib/chain-text chainTabMove).
// Call it after the commit (in a timeout, not straight in a mount effect): canDismiss() reads a store the navigation
// container updates after the child effects (re-audit F1).
export function toChainTab(opts: { v?: string; fromLinkScreen?: boolean } = {}) {
  const href = (opts.v ? { pathname: '/chain', params: { v: opts.v } } : '/chain') as never;
  const move = chainTabMove(router.canDismiss(), opts.fromLinkScreen, openForms.size > 0);
  if (move === 'dismiss-then-tab') { router.dismissAll(); setTimeout(() => router.navigate(href), 0); }
  else if (move === 'replace') router.replace(href);
  else if (move === 'back') router.back();
  else if (move === 'tab') router.navigate(href);
}

// Screens with a form the viewer fills in (edit profile, upload, feedback) register while they are open (third audit
// G5), so a chain link or notification never closes them. useFormOpen() in each such screen.
const openForms = new Set<symbol>();
export function useFormOpen() {
  useEffect(() => { const k = Symbol('form'); openForms.add(k); return () => { openForms.delete(k); }; }, []);
}

// From the invite screen to the Profile tab ("Finish my profile", 1.2.0): the same moves as toChainTab, so the old invite
// screen does not stay in the stack under the one that opens again after the profile (audit 2026-12-21, finding 7).
export function toProfileTab() {
  const move = chainTabMove(router.canDismiss(), true, openForms.size > 0);
  if (move === 'dismiss-then-tab') { router.dismissAll(); setTimeout(() => router.navigate('/me'), 0); }
  else if (move === 'replace') router.replace('/me');
  else if (move === 'back') { router.back(); setTimeout(() => router.navigate('/me'), 0); }
  else router.navigate('/me');
}
