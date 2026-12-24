// The ticket that tears off after a call: which result dates it may say. Only what the server sent (resolvesAt is the
// earliest day, finalBy the latest); a date that is missing or makes no sense is left out, never worked out here.
// Pure (no React, no native modules) so node --test runs it (tests/call-ticket.test.mjs).

const DAY_MS = 864e5;
/** resolvesAt is the call time plus 7 days (server CALL_DAYS, same rule as lib/call-card). */
const CALL_DAYS = 7;

export type TicketDates = { early: number | null; late: number | null };

export function ticketDates(call: { resolvesAt: string; finalBy?: string } | null | undefined): TicketDates {
  const early = call ? Date.parse(call.resolvesAt) : NaN;
  if (!Number.isFinite(early)) return { early: null, late: null };
  const late = call?.finalBy ? Date.parse(call.finalBy) : NaN;
  return { early, late: Number.isFinite(late) && late > early ? late : null };
}

/** The date sentence: both dates, only the earliest, or no sentence. */
export function ticketWhen(d: TicketDates): 'call_range' | 'call_early' | null {
  if (d.early === null) return null;
  return d.late === null ? 'call_early' : 'call_range';
}

export type TrackDay = 'today' | 'wait' | 'open';

/** One mark per day from the call to the latest result day, or null when a date is unknown or the range is odd. */
export function dayTrack(d: TicketDates): TrackDay[] | null {
  if (d.early === null || d.late === null) return null;
  const days = CALL_DAYS + Math.round((d.late - d.early) / DAY_MS);
  if (days <= CALL_DAYS || days > 31) return null;
  return Array.from({ length: days + 1 }, (_, i) => (i === 0 ? 'today' : i < CALL_DAYS ? 'wait' : 'open'));
}
