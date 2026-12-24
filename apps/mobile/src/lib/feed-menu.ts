// The title menu of the home feed (it replaced the four top tabs) and the drop progress under the title.
// Pure (no React, no native modules) so node --test runs it (tests/call-ticket.test.mjs).
import type { TopLine } from './feed-overlay';

export type FeedTab = 'drop' | 'following' | 'new' | 'picks';

export const FEED_MENU = [
  { id: 'drop', label: 'home_drop' },
  { id: 'following', label: 'home_following' },
  { id: 'new', label: 'home_new' },
  { id: 'picks', label: 'home_picks' },
] as const satisfies readonly { id: FeedTab; label: string }[];

/** The short line under a menu row. Following says how to start when nobody is followed yet; the row still opens. */
export function menuHelper(tab: FeedTab, followingCount: number) {
  if (tab === 'following') return followingCount > 0 ? 'menu_following' : 'menu_following_none';
  return ({ drop: 'menu_drop', new: 'menu_new', picks: 'menu_picks' } as const)[tab];
}

export type DropProgress = { size: number; called: number; at: number | null; bars: { called: boolean; now: boolean }[] };

/** Today's Drop so far: which promos were called and which one is on screen. Null while the drop is unknown. */
export function dropProgress(ids: string[], calls: Record<string, unknown>, active: number): DropProgress | null {
  if (!ids.length) return null;
  const bars = ids.map((id, i) => ({ called: !!calls[id], now: i === active }));
  return { size: ids.length, called: bars.filter((b) => b.called).length, at: active >= 0 && active < ids.length ? active + 1 : null, bars };
}

/** The ids of today's drop without blocked creators, the same promos the feed still shows, so positions match. */
export function visibleDrop(drop: { id: string; handle: string }[], blocked: string[]): string[] {
  return drop.filter((x) => !blocked.includes(x.handle)).map((x) => x.id);
}

/** The one extra line (lib/feed-overlay topLine) sits above the video since the ticket design, so it costs video height:
 * on a small screen the less useful ones step back. The Team picks note (never paid) always stays. */
export function bannerFor(line: TopLine, p: { short: boolean; big: boolean }): TopLine {
  if (line === 'score' || line === 'fresh' || line === 'nothing_new') return p.short || p.big ? null : line;
  if (line === 'picks_note') return line;
  return stripRoom(p) ? line : null;
}

/** Room for the chain strip. The strip is stored as shown only where this is true. */
export function stripRoom(p: { short: boolean; big: boolean }): boolean {
  return !(p.short && p.big);
}
