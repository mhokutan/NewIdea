// The app's window can change while it runs (iPhone Duo folds and unfolds, Split View, iPhone Mirroring), so every size is
// read from the window at render, never once at start. Apple's screenshot sizes give the Duo about 466 x 678 points closed
// and 669 x 951 or 951 x 669 open; the rules below look only at the room, never at a device name.
// Pure (no React, no native modules) so node --test runs it (tests/window-shape.test.mjs).

/** Reading pages (profile, chain, forms) stay this wide and sit in the middle. */
export const PAGE_MAX = 600;
export const PAGE = { width: '100%', maxWidth: PAGE_MAX, alignSelf: 'center' } as const;
/** Width of such a page's content box. */
export const pageWidth = (width: number) => Math.min(width, PAGE_MAX);

/** Page title: 26/29 on a narrow window (under 360 points), else 32/36. */
export const NARROW = 360;
export const titleSize = (width: number) => (width < NARROW ? { fontSize: 26, lineHeight: 29 } : { fontSize: 32, lineHeight: 36 });
export const buttonHeight = (width: number) => (width < NARROW ? 46 : 50);

/** Columns of the Explore grid: 3 on an open iPhone Duo both ways (CEO 2026-12-22). */
export const gridColumns = (width: number) => (width >= 1100 ? 4 : width >= 600 ? 3 : 2);

/** The answers stand to the right of the video instead of under it: a wide window that is also low. */
export const REEL_SIDE = 340;
export const reelBeside = (width: number, height: number) => width >= 700 && width > height;

/** The two duel videos next to each other instead of one over the other: tall videos then show whole. Not on a normal tall
 * phone, where half the width would be too narrow. */
export const duelBeside = (width: number, height: number) => width >= 440 && height > 0 && height / width < 1.7;

/** List settings for the moment between the new page height and the corrected offset. Until the offset is reported back,
 * the list looks for its pages at the old one; with 3 pages mounted, the page on screen fell out from the 6th promo on and
 * its video started again. Wide enough for the distance, and mounted in one go; null when the height is the same.
 * Every mounted promo has a video player, so there is a limit: far down a long list the video may still start again. */
const FOLD_MAX = 4;
export function foldWindow(before: number, now: number, index: number): { windowSize: number; maxToRenderPerBatch: number } | null {
  if (!(before > 0 && now > 0) || before === now) return null;
  const away = Math.min(FOLD_MAX, Math.ceil((Math.max(0, index) * Math.abs(now - before)) / Math.min(before, now)));
  const windowSize = 2 * (away + 2) + 1;
  return { windowSize, maxToRenderPerBatch: 2 * windowSize };
}

/** Offset that keeps page `index` of a full height pager in view after its height changed; null when nothing changed. */
export function keepOffset(before: number, now: number, index: number): number | null {
  return before > 0 && now > 0 && before !== now ? Math.max(0, index) * now : null;
}
