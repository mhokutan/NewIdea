// The chain popup waits while this sheet is up (lib/chain-intro holdIntro), and a moment longer: iOS is still closing it.
import { useEffect } from 'react';

import { holdIntro } from './chain-intro';

export const HOLD_AFTER_MS = 700;
export function useHoldIntro(visible: boolean) {
  useEffect(() => {
    if (!visible) return;
    const free = holdIntro();
    return () => { setTimeout(free, HOLD_AFTER_MS); };
  }, [visible]);
}
