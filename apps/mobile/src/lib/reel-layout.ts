// How a reel (the ticket: the video edge to edge, call buttons under the tear line) fits small phones and large text
// (design study 2026-12, up to 200% text and 320 points wide). Text grows, icons and gutters do not. Lines that do not fit
// move to the "..." sheet. The founder disclosure is not one of them: it always stays on the reel.
// Pure (no React, no native modules) so node --test runs it (tests/call-ticket.test.mjs).

/** Text in the reel grows up to this. */
export const MAX_TEXT = 2;

export type ReelLayout = {
  big: boolean; huge: boolean; short: boolean;
  /** The two answers under each other (large text, or a narrow screen where the longest word would not fit next to its
   * icon) instead of side by side. Same size either way. */
  stacked: boolean;
  keyIcon: boolean; keyMin: number;
  ask: boolean; wait: boolean; safe: boolean; title: boolean; follow: boolean;
  founder: true;
  /** Save, share and more in a row instead of a column. */
  railRow: boolean;
  /** Something above is hidden, so the "..." sheet lists it. */
  hidden: boolean;
};

/** Width of the longest word in an answer, in font sizes (German "explodieren": 5.7 in the button font). */
const LONGEST_WORD = 5.8;
/** Screens narrower than this get slightly smaller answers (text 16, icon 18). */
export const SMALL_WIDTH = 360;

/** Room for the text of an answer when both are side by side: ui/Ticket's margins, padding, icon and gap taken off. */
function wordFits(width: number, scale: number) {
  const small = width < SMALL_WIDTH;
  const room = (width - 40 - 8) / 2 - 12 - (small ? 18 : 20) - 8;
  return room >= LONGEST_WORD * (small ? 16 : 17) * scale;
}

/** Save, share and more on the video. After a call with large text only "more" fits next to the creator lines; its sheet
 * then lists save and share. "More" holds report and block, so it never goes away. */
export function railShows(p: { torn: boolean; big: boolean }): 'all' | 'more' {
  return p.torn && p.big ? 'more' : 'all';
}

/** body: height left for the ticket, without the header and the tab bar. */
export function reelLayout(p: { width: number; body: number; fontScale: number }): ReelLayout {
  const scale = p.fontScale > 0 ? p.fontScale : 1;
  const big = scale >= 1.3, huge = scale >= 1.6;
  const short = p.body < 510, tiny = p.body < 445;
  const tight = big && short;
  const stacked = big || !wordFits(p.width, scale);
  const ask = !tight, wait = !tight && !huge, safe = !tight && !huge && !tiny, title = !tight, follow = !tight && !huge;
  return {
    big, huge, short, stacked, keyIcon: !(big && p.width < 350),
    keyMin: tight ? 48 : stacked ? (tiny ? 50 : 56) : tiny ? 54 : short ? 58 : 66,
    ask, wait, safe, title, follow, founder: true, railRow: big,
    hidden: !(ask && wait && safe && title && follow),
  };
}

export type Box = { left: number; top: number; width: number; height: number };

/** The most of a video's height that full width may cut. App promos have their key text at the top and at the bottom. */
export const MAX_CUT = 0.2;

/** Where the video sits in its frame, which starts under the header, always from its top. Edge to edge while that cuts at
 * most MAX_CUT of its height (at the bottom); otherwise the whole video, smaller and centered, with its own blurred colors
 * left and right. A landscape or square video is as wide as the screen and centered. On a tablet the whole video shows. */
export function videoBox(frameW: number, frameH: number, aspect: number): Box {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 9 / 16;
  const full = Math.round(frameW / a);
  if (full > frameH && (frameW > 500 || (a < 1 && full - frameH > full * MAX_CUT))) {
    const w = Math.round(frameH * a);
    return { left: Math.round((frameW - w) / 2), top: 0, width: w, height: frameH };
  }
  return { left: 0, top: full < frameH ? Math.round((frameH - full) / 2) : 0, width: frameW, height: full };
}

/** A soft edge out of plain layers (there is no soft mask in the app): `steps` layers from the same edge, each a little
 * wider than the one before, whose opacities add up to `max` at the edge and to nothing `width` points further. */
export function softEdge(p: { width: number; steps: number; max: number }): { width: number; opacity: number }[] {
  const left = (i: number) => { const x = (i + 0.5) / p.steps; return i >= p.steps ? 1 : 1 - p.max * (1 - x * x * (3 - 2 * x)); };
  return Array.from({ length: p.steps }, (_, i) => ({ width: ((i + 1) * p.width) / p.steps, opacity: 1 - left(i) / left(i + 1) }));
}
/** How far the color beside a whole video fades over the video's own edge: a twelfth of its width (many app promos have
 * blurred bars of that width baked in). */
export const sideFadeWidth = (videoW: number) => Math.max(16, Math.round(videoW / 12));

/** After a call the ticket lies over the lower part of the video; the creator lines above it stay in full. */
export function artMinHeight(p: { info: number; short: boolean }): number {
  return Math.max(p.short ? 60 : 80, p.info + 36);
}

/** The one helper line next to the question: until the first call that a wrong one costs nothing, then how long a result
 * takes. The other one is in the "..." sheet. None where the screen has no room for a second line. */
export function askHelper(p: { room: boolean; firstCall: boolean }): 'call_safe' | 'call_wait' | null {
  return !p.room ? null : p.firstCall ? 'call_safe' : 'call_wait';
}

/** Height of the feed header (ui/FeedHeader: segments, then the title row; with large text Duel and sound get their own
 * row). The feed starts from it and then measures; the video starts below. */
export function headerHeight(p: { inset: number; width: number; fontScale: number }): number {
  const scale = Math.min(MAX_TEXT, p.fontScale > 0 ? p.fontScale : 1);
  const title = Math.max(44, Math.ceil((p.width < SMALL_WIDTH ? 21 : 27) * scale));
  return p.inset + 2 + 10 + title + (scale >= 1.3 ? Math.max(44, Math.ceil(19 * scale)) : 0);
}

/** The label of the duel button grows less than the title, so the title keeps its two lines. */
export const PICK_TEXT = 1.4;
/** The text in one half of the duel: `free` is the height without the space kept at its bottom, `button` the height of the
 * button with the space over it. Two title lines come first; on the smallest screens with the largest text the creator's
 * name steps back (it stays in the label a screen reader says). `note` is the height of the founder disclosure: it always
 * shows, so its room is taken first. Line heights are the ones of ui/DuelView. */
export function duelText(p: { free: number; button: number; fontScale: number; note?: number }): { lines: 0 | 1 | 2; who: boolean; big: boolean } {
  const scale = Math.min(MAX_TEXT, p.fontScale > 0 ? p.fontScale : 1), big = scale >= 1.3;
  const line = (big ? 24 : 30) * scale, room = p.free - p.button - (p.note ?? 0);
  // No room for one line (the largest text on a small phone): the title steps back too, never cut in half.
  const lines = room >= 2 * line ? 2 : room >= line ? 1 : 0;
  return { lines, who: lines > 0 && room >= lines * line + 19 * scale, big };
}

/** Darkness of the scrim over a video: where the icons start (3:1 for white icons on white) and where the text starts
 * (4.5:1 for the grey and yellow lines on white). No darker than that, so the video stays bright. */
export const SHADE = { icons: 0.58, text: 0.72, edge: 0.88 };
const shade = (a: number) => `rgba(5,12,30,${a})`;

/** The scrim behind the creator lines, from the bottom up: `text` high the lines, `icons` high the icons next to them,
 * and `up` more where it fades out. */
export function infoShade(p: { up: number; icons: number; text: number }): { colors: [string, string, string, string]; locations: [number, number, number, number] } {
  const all = p.up + Math.max(p.icons, p.text), text = Math.max(0.1, 1 - (p.text + 14) / all);
  // Never a hard edge: with both starting at the same height the first step moves up into the fade.
  return { colors: [shade(0), shade(SHADE.icons), shade(SHADE.text), shade(SHADE.edge)], locations: [0, Math.min(p.up / all, text * 0.62), text, 1] };
}
