// The card under the video after a call (UI 1.2, design PV-3). Pure (no React, no native modules) so node --test runs it
// (tests/ui-12.test.mjs).

/** The server shows the crowd split only from this many calls on (same rule as the ticket since 1.0). */
export const SPLIT_MIN = 5;

type SplitCall = { choice: 'will_blow_up' | 'not_for_me'; split?: { total: number; blowUpPct: number } };

/**
 * Share of scouts who made the same call as this viewer, 0 to 100, or null. Null means the whole line is left out
 * (no empty bar, no "0%"): no split from the API, fewer than SPLIT_MIN calls, or a number that is not a percentage.
 */
export function sameCallPct(call: SplitCall | null | undefined): number | null {
  const s = call?.split;
  if (!s || !Number.isFinite(s.total) || s.total < SPLIT_MIN) return null;
  if (!Number.isFinite(s.blowUpPct) || s.blowUpPct < 0 || s.blowUpPct > 100) return null;
  const up = Math.round(s.blowUpPct);
  return call!.choice === 'will_blow_up' ? up : 100 - up;
}

/**
 * What the call bar shows. `choose`: the two buttons. `saving`: the buttons, disabled, while the request runs (no
 * confirmation yet). `failed`: a retry row, never a confirmation. `card`: the full post-call card, only for a call
 * made on this screen just now. `ticket`: the short one line ticket for a call made earlier or already resolved.
 */
export type BarMode = 'choose' | 'saving' | 'failed' | 'card' | 'ticket';

export function barMode(p: { hasCall: boolean; saving: boolean; failed: boolean; justCalled: boolean; resolved: boolean }): BarMode {
  if (p.saving) return 'saving';
  if (p.failed && !p.hasCall) return 'failed';
  if (!p.hasCall) return 'choose';
  return p.justCalled && !p.resolved ? 'card' : 'ticket';
}

/** PV-3 (owner decision 2026-12-14, threshold 5 stays): the call time is resolvesAt minus 7 days (server CALL_DAYS),
 * and "N scouts called after you" waits until 24 hours after it. */
export const CALL_DAYS_MS = 7 * 864e5;
export const AFTER_WAIT_MS = 864e5;

type TicketCall = SplitCall & { rank: number | null; resolvesAt: string; outcome?: string; after?: number };

/**
 * The honest extra lines of the ticket while the result is open: the viewer's scout number on this promo (the main
 * line), and from the next day, only while the split is still hidden (under 5 calls), how many scouts called after
 * them. Never a direction, never a share below 5. Unknown values give null (no line).
 */
export function ticketLines(call: TicketCall | null | undefined, nowMs: number): { scout: number | null; after: number | null } {
  if (!call) return { scout: null, after: null };
  const scout = typeof call.rank === 'number' && Number.isInteger(call.rank) && call.rank > 0 ? call.rank : null;
  const open = !call.outcome || call.outcome === 'pending';
  const madeAt = Date.parse(call.resolvesAt) - CALL_DAYS_MS;
  const splitShown = sameCallPct(call) !== null;
  const after = open && !splitShown && typeof call.after === 'number' && Number.isInteger(call.after) && call.after > 0
    && Number.isFinite(madeAt) && nowMs >= madeAt + AFTER_WAIT_MS ? call.after : null;
  return { scout: open ? scout : null, after };
}
