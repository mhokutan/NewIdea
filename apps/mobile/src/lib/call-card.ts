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
