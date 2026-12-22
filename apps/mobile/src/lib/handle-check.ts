// The username check in the profile steps (audit 2026-12-17 F2, F4). Pure: tests/ui-12 runs it.
export type HandleState = 'idle' | 'checking' | 'ok' | 'bad' | 'format' | 'error' | 'stopped';
export type HandleResult = { for: string; state: Exclude<HandleState, 'idle' | 'checking'> };

/** What the field shows. An answer for another (older) username never counts: until the answer for the current one
 * comes, the field says checking and Next stays off. */
export function handleStatus(handle: string, result: HandleResult | null): HandleState {
  if (handle.length < 3) return 'idle';
  if (!result || result.for !== handle) return 'checking';
  return result.state;
}

/** Too short to ask the server (two letter names, names in another script give an empty one): say the rule instead of
 * the neutral link line, so a closed Next always has a visible reason (review 2026-12-22). */
export function handleTooShort(handle: string, name: string): boolean {
  return handle.length < 3 && (handle.length > 0 || name.trim().length > 0);
}

/** The server answer as a state: a name that breaks the rules is a format problem, not "taken". */
export function handleAnswer(r: { available: boolean; reason: string | null }): 'ok' | 'bad' | 'format' {
  return r.available ? 'ok' : r.reason === 'format' ? 'format' : 'bad';
}

/** Wait before the next automatic try after `fails` failed checks: 3, 6, 12, 30 seconds, then null (the viewer taps
 * Retry). */
export const HANDLE_RETRY_MS = [3000, 6000, 12000, 30000];
export function handleRetryDelay(fails: number): number | null {
  return fails >= 1 && fails <= HANDLE_RETRY_MS.length ? HANDLE_RETRY_MS[fails - 1] : null;
}

/** A failed profile Create that really means "done": the server already has the profile (409 already_onboarded). */
export function onboardingDoneAnyway(e: { status: number; code?: string | null } | null): boolean {
  return !!e && e.status === 409 && e.code === 'already_onboarded';
}

/** Next on the username: on with a free name, and also when the check itself failed (no network or a server error,
 * CEO 2026-12-21): the server checks the name again at Create and answers 409 handle_unavailable if it is taken. A
 * "taken", "format" or still "checking" answer keeps Next off. */
export function handleLetsNext(state: HandleState): boolean {
  return state === 'ok' || state === 'error' || state === 'stopped';
}

/** Create said the username is taken (someone took it meanwhile, or the check could not run): back to the username step. */
export function handleTakenAtCreate(e: { status: number; code?: string | null } | null): boolean {
  return !!e && e.status === 409 && e.code === 'handle_unavailable';
}

/** The username suggested from a display name. Handles start with a letter (server rule), so leading digits and symbols
 * are dropped. Letters that do not split into a base letter and a mark (ı, ß, ø, ł...) are spelled out first. */
const SPELL: Record<string, string> = { ı: 'i', ß: 'ss', ø: 'o', ł: 'l', đ: 'd', ð: 'd', æ: 'ae', œ: 'oe', þ: 'th' };
export function handleFrom(v: string): string {
  return v.toLowerCase().replace(/[ıßøłđðæœþ]/g, (c) => SPELL[c]).normalize('NFKD').replace(/[^a-z0-9]/g, '').replace(/^[^a-z]+/, '').slice(0, 20);
}
