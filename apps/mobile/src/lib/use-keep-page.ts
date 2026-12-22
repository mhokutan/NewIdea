// A full height pager (feed, creator player) stays on the same promo when the window changes its height (fold, unfold,
// Split View): the list keeps its old offset otherwise and stops between two promos.
import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react';
import type { FlatList } from 'react-native';

import { keepOffset } from './window-shape';

/** Returns a check for onViewableItemsChanged: true while the list is being put back, so the page in view is not changed. */
export function useKeepPage<T>(list: RefObject<FlatList<T> | null>, height: number, active: number) {
  const before = useRef(height);
  const page = useRef(active);
  const until = useRef(0);
  useLayoutEffect(() => {
    const offset = keepOffset(before.current, height, page.current);
    if (height > 0) before.current = height;
    if (offset === null) return;
    until.current = Date.now() + 500;
    const go = () => list.current?.scrollToOffset({ offset, animated: false });
    go();
    // Once more when the taller or shorter pages are laid out: a list clamps an offset past its old end.
    const a = requestAnimationFrame(go), b = setTimeout(go, 120);
    return () => { cancelAnimationFrame(a); clearTimeout(b); };
  }, [height, list]);
  useLayoutEffect(() => { page.current = active; }, [active]);
  return useCallback(() => Date.now() < until.current, []);
}
