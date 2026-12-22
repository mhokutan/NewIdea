// How a reel (the ticket: video on top, call buttons under the perforated line) fits small phones and large text
// (design study 2026-12, up to 200% text and 320 points wide). Text grows, icons and gutters do not. Lines that do not fit
// move to the "..." sheet. The founder disclosure is not one of them: it always stays on the reel.
// Pure (no React, no native modules) so node --test runs it (tests/call-ticket.test.mjs).

/** Text in the reel grows up to this. */
export const MAX_TEXT = 2;

export type ReelLayout = {
  big: boolean; huge: boolean; short: boolean;
  /** The two answers under each other (large text) instead of side by side. Same size either way. */
  stacked: boolean;
  keyIcon: boolean; keyMin: number;
  ask: boolean; wait: boolean; safe: boolean; title: boolean; follow: boolean;
  founder: true;
  /** Save, share and more in a row instead of a column. */
  railRow: boolean;
  /** Something above is hidden, so the "..." sheet lists it. */
  hidden: boolean;
};

/** body: height left for the ticket, without the header and the tab bar. */
export function reelLayout(p: { width: number; body: number; fontScale: number }): ReelLayout {
  const scale = p.fontScale > 0 ? p.fontScale : 1;
  const big = scale >= 1.3, huge = scale >= 1.6;
  const short = p.body < 510, tiny = p.body < 445;
  const tight = big && short;
  const ask = !tight, wait = !tight && !huge, safe = !tight && !huge && !tiny, title = !tight, follow = !tight && !huge;
  return {
    big, huge, short, stacked: big, keyIcon: !(big && p.width < 350),
    keyMin: tight ? 48 : big ? 56 : tiny ? 54 : 66,
    ask, wait, safe, title, follow, founder: true, railRow: big,
    hidden: !(ask && wait && safe && title && follow),
  };
}

export type Box = { left: number; top: number; width: number; height: number };

/** Where the video sits in its frame: as wide as the ticket and from its top, so the promo's own title is never cut or
 * under a control; a landscape video is centered. On a wide screen (tablet) the whole video shows. */
export function videoBox(frameW: number, frameH: number, aspect: number): Box {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 9 / 16;
  const full = Math.round(frameW / a);
  if (frameW > 500 && full > frameH) {
    const w = Math.round(frameH * a);
    return { left: Math.round((frameW - w) / 2), top: 0, width: w, height: frameH };
  }
  return { left: 0, top: full < frameH ? Math.round((frameH - full) / 2) : 0, width: frameW, height: full };
}

/** After a call the video shrinks to a strip above the ticket; the creator lines on it stay in full. */
export function artMinHeight(p: { info: number; short: boolean }): number {
  return Math.max(p.short ? 100 : 120, p.info + 36);
}
