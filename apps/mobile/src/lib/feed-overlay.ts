// What sits on top of the video in the home feed (UI 1.2, design PV-1/5): the tabs, the sound button, the drop counter
// and at most ONE small extra line. Before this, a scout could see the score strip, a "new for you" note and the chain
// strip at once, and a guest saw "Make your call. Results in 7 days.", which repeats the call bar under the video.
// Pure (no React, no native modules) so node --test runs it (tests/ui-12.test.mjs).

export type TopLine = 'chain' | 'picks_note' | 'fresh' | 'nothing_new' | 'score' | null;

export type TopLineInput = {
  tab: 'drop' | 'following' | 'new' | 'picks';
  /** Index of the item on screen. */
  active: number;
  /** Promos in today's drop (0 when unknown or another tab). */
  dropSize: number;
  /** A promo is on screen (not the end card, not loading). */
  onPromo: boolean;
  /** The weekly chain race strip wants to show (lib/chain-intro shouldShowStrip said yes). */
  chainStrip: boolean;
  /** -1 first visit, 0 nothing new today, n new promos in today's drop. */
  fresh: number;
  /** The viewer is a scout with a real score or a resolved call (not the empty guest hint). */
  scoreKnown: boolean;
};

/**
 * The one extra line, by priority: the chain strip (once a week, dismissible, only near the start), the Team picks
 * note (trust: never paid), "n new for you" or "nothing new" on the first drop promo, then the scout's own score.
 * Never a hint that only repeats the call bar.
 */
export function topLine(p: TopLineInput): TopLine {
  if (!p.onPromo) return null;
  if (p.chainStrip && p.active <= 2) return 'chain';
  if (p.tab === 'picks') return p.active === 0 ? 'picks_note' : null;
  if (p.tab !== 'drop' || p.dropSize <= 0 || p.active >= p.dropSize) return null;
  if (p.active === 0 && p.fresh > 0) return 'fresh';
  if (p.active === 0 && p.fresh === 0) return 'nothing_new';
  return p.scoreKnown ? 'score' : null;
}
