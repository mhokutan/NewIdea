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

/** The chain screen's segments since UI 1.2 (owner decision 2026-12-14): My chain, Invites, Race. Branch and Climb
 * open from rows inside My chain. */
export const CHAIN_SEGMENTS = ['z_seg_mine', 'z_seg_invites', 'z_seg_race'] as const;
export type ChainDetail = 'branch' | 'climb' | null;

/** Where a link opens: `v` is the old page number of the five tab screen (0 chain, 1 seats, 2 branch, 3 race, 4 climb)
 * or a name (mine, invites, race, branch, climb). Anything else opens My chain. */
export function startTarget(v: unknown): { page: number; detail: ChainDetail } {
  const k = typeof v === 'string' ? v.toLowerCase() : String(v);
  switch (k) {
    case '1': case 'invites': case 'seats': return { page: 1, detail: null };
    case '2': case 'branch': return { page: 0, detail: 'branch' };
    case '3': case 'race': return { page: 2, detail: null };
    case '4': case 'climb': return { page: 0, detail: 'climb' };
    default: return { page: 0, detail: null };
  }
}

/** Width of a race bar, 0 to 1, scaled to the leader (the largest value). Never NaN; a leader with 0 gives 0. */
export function barShare(value: number, values: number[]): number {
  const top = Math.max(0, ...values.filter((x) => Number.isFinite(x)));
  if (!(top > 0) || !Number.isFinite(value) || value <= 0) return 0;
  return Math.min(1, value / top);
}
