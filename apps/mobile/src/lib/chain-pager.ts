// Page math for the chain screen's side by side pager (app/chain.tsx). No React, no native modules, so node --test
// runs it (apps/mobile/tests/chain-pager.test.mjs). Mac mini test 4 (2026-12-11): on iOS a tap on a bottom tab
// opened the next tab, because two things moved the pager at once (see app/chain.tsx). Now a tap sets the page and
// scrolls; only a scroll the user dragged sets the page from the offset, through these helpers.

/** The page for a horizontal offset: rounded to the nearest page (iOS reports offsets like 374.99997) and kept in range. */
export function pageIndex(offsetX: number, width: number, count: number): number {
  if (!(width > 0) || !(count > 0) || !Number.isFinite(offsetX)) return 0;
  return Math.min(count - 1, Math.max(0, Math.round(offsetX / width)));
}

/** The page when the offset rests on one (within `tol` points), else null: a drag released mid page is not an answer yet. */
export function restingPage(offsetX: number, width: number, count: number, tol = 1): number | null {
  if (!(width > 0) || !(count > 0) || !Number.isFinite(offsetX)) return null;
  const i = pageIndex(offsetX, width, count);
  return Math.abs(offsetX - i * width) <= tol ? i : null;
}

/** The first page from the `v` link parameter (promovote://chain?v=2): a whole number from 0 to count - 1, else 0. */
export function startPage(v: unknown, count: number): number {
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n < count ? n : 0;
}

/** Height of the chain drawing on the CHAIN page: the visible page height minus the block under it (rank, legend,
 * counts, invite button), so the invite button is whole on the first view, between `min` and `max`. Until both are
 * measured it is `max`. Mac mini test 4: on iPhone SE in es, de and fr the counts take two lines and the lower half
 * of "SEND AN INVITE" was hidden behind the tab bar with the fixed 420. */
export function heroHeight(view: number, foot: number, max = 420, min = 250): number {
  if (!(view > 0) || !(foot > 0)) return max;
  return Math.round(Math.min(max, Math.max(min, view - foot)));
}
