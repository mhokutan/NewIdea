// One screen sign up for a scout (design ui-2026-12, e-kayit): what is still missing, in words, what is sent, and the
// username suggestion. Pure, so node --test runs it (tests/sign-up.test.mjs). The screen is ui/Onboarding.
import type { HandleState } from './handle-check';

export type Birth = { day: number; month: number; year: number };
export type Part = 'name' | 'handle' | 'birth' | 'terms';
export type Missing = { part: Part; key: 'err_name' | 'handle_taken' | 'handle_format' | 'err_birth' | 'onb_need_birth' | 'onb_need_terms' };

/** The server's username rule (services/api HANDLE_RE): the test keeps the two the same. */
export const HANDLE_RE = /^[a-z][a-z0-9_]{2,23}$/;
export function handleFormatOk(h: string): boolean {
  return HANDLE_RE.test(h) && !h.includes('__') && !h.endsWith('_');
}

/** A date that exists. The age is the server's decision, never made here. */
export function birthOk(b: Birth | null): boolean {
  if (!b || ![b.day, b.month, b.year].every(Number.isInteger) || b.year <= 1900) return false;
  const d = new Date(Date.UTC(b.year, b.month - 1, b.day));
  return d.getUTCFullYear() === b.year && d.getUTCMonth() === b.month - 1 && d.getUTCDate() === b.day;
}

/** What still needs an answer, in the order of the screen. A username check that failed or still runs is not missing:
 * the server checks the name again at Create (409 handle_unavailable brings the person back to the field). */
export function missingParts(f: { name: string; handle: string; handleState: HandleState; birth: Birth | null; terms: boolean }): Missing[] {
  const out: Missing[] = [];
  if (!f.name.trim()) out.push({ part: 'name', key: 'err_name' });
  if (f.handleState === 'bad') out.push({ part: 'handle', key: 'handle_taken' });
  else if (f.handleState === 'format' || !handleFormatOk(f.handle)) out.push({ part: 'handle', key: 'handle_format' });
  if (!birthOk(f.birth)) out.push({ part: 'birth', key: !f.birth || (!f.birth.day && !f.birth.month && !f.birth.year) ? 'onb_need_birth' : 'err_birth' });
  if (!f.terms) out.push({ part: 'terms', key: 'onb_need_terms' });
  return out;
}

/** The request for a scout. bio, links and interests are left out completely: an empty list is refused by the server. */
export function scoutBody(f: { handle: string; name: string; birth: Birth; terms: boolean; lang: string }) {
  return {
    accountType: 'scout' as const, handle: f.handle, displayName: f.name.trim(),
    birthDay: f.birth.day, birthMonth: f.birth.month, birthYear: f.birth.year, acceptTerms: f.terms, language: f.lang,
  };
}

/** The part of the screen a refused Create is about, or null for the line above the button. */
export function partForCode(code: string | null | undefined): Part | null {
  if (code === 'bad_name' || code === 'reserved_name') return 'name';
  if (code === 'bad_handle' || code === 'handle_unavailable') return 'handle';
  if (code === 'bad_birth_date') return 'birth';
  return code === 'terms_required' ? 'terms' : null;
}

export function isUnder18(e: { status: number; code?: string | null } | null): boolean {
  return !!e && e.status === 403 && e.code === 'under_18';
}

/** One username close to the taken one that `free` (GET /v1/handles) said is available, or null: no suggestion is
 * ever shown without that answer. */
export async function suggestHandle(taken: string, free: (h: string) => Promise<boolean>, random: () => number = Math.random): Promise<string | null> {
  const base = taken.replace(/_\d*$/, '').replace(/_+$/, '').slice(0, 19).replace(/_+$/, '');
  for (const size of [10, 100, 1000, 10000]) {
    const h = `${base}_${Math.floor(size / 10 + random() * (size - size / 10))}`;
    if (h === taken || !handleFormatOk(h)) continue;
    try { if (await free(h)) return h; } catch { return null; }
  }
  return null;
}
