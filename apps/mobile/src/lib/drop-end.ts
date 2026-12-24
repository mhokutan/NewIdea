// The end of Today's Drop card gives a reason to come back (UI review 1.1.2, PV-9): how many calls today, when the
// first result comes, when the next drop lands. Only data the app already has; a value it does not know is left out,
// never guessed. Pure (no React, no native modules) so node --test runs it (tests/drop-end.test.mjs).

/** A call's result comes this many days after it was made (server CALL_DAYS; resolvesAt = made + 7 days). */
export const CALL_DAYS = 7;
const DAY_MS = 864e5;

export type CallLike = { resolvesAt: string; outcome?: string };

/** Local calendar day of a moment, as a number (20261214). */
export function localDay(ms: number): number {
  const d = new Date(ms);
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}
function tomorrowOf(ms: number): number {
  const d = new Date(ms);
  d.setDate(d.getDate() + 1);
  return localDay(d.getTime());
}

/** Calls made today (local day). The made time is resolvesAt minus CALL_DAYS, the same rule as the server. */
export function callsMadeToday(calls: CallLike[], nowMs: number): number {
  const today = localDay(nowMs);
  return calls.filter((c) => {
    const at = Date.parse(c.resolvesAt) - CALL_DAYS * DAY_MS;
    return Number.isFinite(at) && at <= nowMs && localDay(at) === today;
  }).length;
}

/** When the earliest open call gets its result (ms), or null when no call is waiting. */
export function firstResultAt(calls: CallLike[], nowMs: number): number | null {
  let best: number | null = null;
  for (const c of calls) {
    if (c.outcome && c.outcome !== 'pending') continue;
    const at = Date.parse(c.resolvesAt);
    if (!Number.isFinite(at) || at <= nowMs) continue;
    if (best === null || at < best) best = at;
  }
  return best;
}

/** The next drop: the server picks a new one at each UTC midnight (`day` of /v1/drop is the UTC date). Null when the
 * day is unknown or already over (an old cached answer). */
export function nextDropAt(day: string | null | undefined, nowMs: number): number | null {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const next = Date.parse(`${day}T00:00:00Z`) + DAY_MS;
  return Number.isFinite(next) && next > nowMs ? next : null;
}

export type EndKey =
  | 'drop_today_calls' | 'drop_done_zero' | 'drop_first_result' | 'drop_next_today' | 'drop_next_tomorrow'
  | 'drop_done_guest' | 'drop_done_guest_kept';
/** One sentence: a text key, the count for plural forms, and the moment to fill in as {date} or {time}. */
export type EndLine = { key: EndKey; n?: number; at?: number };

/**
 * The sentences of the end card, in order. Signed in: calls today (or the "watched it all" line), the first result,
 * the next drop. A guest follows the one guest rule (3 calls kept on this phone, they count after sign in as a Scout):
 * their kept calls, then the next drop; no result date, because a guest call has no result until it counts.
 */
export function dropEndLines(p: { guest: boolean; guestCalls: number; callsToday: number; firstResultMs: number | null; nextDropMs: number | null; nowMs: number }): EndLine[] {
  const out: EndLine[] = [];
  if (p.guest) out.push(p.guestCalls > 0 ? { key: 'drop_done_guest_kept', n: p.guestCalls } : { key: 'drop_done_guest' });
  else {
    out.push(p.callsToday > 0 ? { key: 'drop_today_calls', n: p.callsToday } : { key: 'drop_done_zero' });
    if (p.firstResultMs !== null && p.firstResultMs > p.nowMs) out.push({ key: 'drop_first_result', at: p.firstResultMs });
  }
  if (p.nextDropMs !== null && p.nextDropMs > p.nowMs) {
    const d = localDay(p.nextDropMs);
    if (d === localDay(p.nowMs)) out.push({ key: 'drop_next_today', at: p.nextDropMs });
    else if (d === tomorrowOf(p.nowMs)) out.push({ key: 'drop_next_tomorrow', at: p.nextDropMs });
  }
  return out;
}

/** The end card as data (UI 1.2, design PV-9/16): a big N of size counter, a short title, one sentence, the "New drop"
 * and "First result" rows (each left out when unknown) and whether the chain line may show. */
export type DropEndCard = {
  /** Promos of today's drop the viewer called (a guest's kept calls count too: they show on the reel). */
  done: number;
  size: number;
  title: 'drop_end_all_t' | 'drop_done_t';
  line: EndLine | { key: 'drop_end_all_p' | 'drop_done_calls' | 'drop_done_new'; n: number; size?: number };
  next: { at: number; day: 'today' | 'tomorrow' } | null;
  first: number | null;
  /** The optional chain invite line: signed in, and only after the 3rd call ever (design: never before). */
  chain: boolean;
};

export function dropEndCard(p: {
  guest: boolean; guestCalls: number; dropIds: string[]; calls: Record<string, CallLike | undefined>; totalCalls: number;
  firstResultMs: number | null; nextDropMs: number | null; nowMs: number;
}): DropEndCard {
  const ids = [...new Set(p.dropIds.filter(Boolean))];
  const size = ids.length;
  const done = ids.filter((id) => !!p.calls[id]).length;
  const all = size > 0 && done === size;
  let line: DropEndCard['line'];
  if (p.guest) line = p.guestCalls > 0 ? { key: 'drop_done_guest_kept', n: p.guestCalls } : { key: 'drop_done_guest' };
  else if (all) line = { key: 'drop_end_all_p', n: size };
  else if (done > 0) line = { key: 'drop_done_calls', n: done, size };
  else {
    // Mac test 1.2.0 note: a scout who called earlier today and then got new promos (a reinstall, a new pool) read
    // "make a call next time". Calls made today (a call resolves CALL_DAYS after it is made) get their own line.
    const today = localDay(p.nowMs);
    const madeToday = Object.values(p.calls).filter((c) => !!c && Number.isFinite(Date.parse(c.resolvesAt)) && localDay(Date.parse(c.resolvesAt) - CALL_DAYS * 864e5) === today).length;
    line = madeToday > 0 ? { key: 'drop_done_new', n: madeToday } : { key: 'drop_done_zero' };
  }
  let next: DropEndCard['next'] = null;
  if (p.nextDropMs !== null && p.nextDropMs > p.nowMs) {
    const d = localDay(p.nextDropMs);
    if (d === localDay(p.nowMs)) next = { at: p.nextDropMs, day: 'today' };
    else if (d === tomorrowOf(p.nowMs)) next = { at: p.nextDropMs, day: 'tomorrow' };
  }
  // A guest call has no result until it counts, so a guest never gets a result date.
  const first = !p.guest && p.firstResultMs !== null && p.firstResultMs > p.nowMs ? p.firstResultMs : null;
  return { done, size, title: all ? 'drop_end_all_t' : 'drop_done_t', line, next, first, chain: !p.guest && p.totalCalls >= 3 };
}

/** A short month like "dez." (pt), "Dez." (de) or "déc." (fr) ends with its own dot; at the end of a sentence that
 * gave "21 de dez.." (Mac test 1.1.2, U7). Two dots before a space or the end become one; an ellipsis stays. */
export function oneDot(text: string): string {
  return text.replace(/\.+(?=\s|$)/g, (dots) => (dots.length === 2 ? '.' : dots));
}
