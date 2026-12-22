// The top of the scout's results: which result becomes the ticket, what it says, and the score counting up to it once.
// Pure (no React, no native modules) so node --test runs it (tests/ui-modern.test.mjs).

type Res = { outcome: string; points: number; resolvedAt: string | null; promo: { id: string } };

/** The newest result (the server sends the newest first) as a ticket: a win in yellow, anything else calm and neutral.
 * A right call beyond the first 7 of a day is still a win, without a number. */
export function newestTicket<T extends Res>(results: T[]): { result: T; win: boolean; points: number } | null {
  const result = results[0];
  if (!result) return null;
  const win = result.outcome === 'correct';
  return { result, win, points: win && result.points > 0 ? result.points : 0 };
}

/** One name per result, kept on the phone so the score counts up once for it. */
export function resultKey(r: Res): string {
  return `${r.promo.id}|${r.resolvedAt ?? ''}`;
}

/** The score while it counts up: starts before the newest points, ends exactly on the score (progress 0 to 1). */
export function countUp(score: number, gained: number, progress: number): number {
  const p = Math.min(1, Math.max(0, progress)), eased = 1 - (1 - p) ** 3;
  return p >= 1 ? score : Math.round(score - Math.max(0, gained) * (1 - eased));
}

/** "Right call" out of "Right call. +{n} points", for the places that show the number on its own. */
export function rightWord(outcomeRight: string): string {
  return outcomeRight.split('+')[0].trim().replace(/\.$/, '');
}
