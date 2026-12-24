// Small pure helpers for the chain race screens (and the profile card): numbers and capitals in the viewer's
// language, text placeholders, the signature moment counts and the offline card. No React, no native modules,
// so node --test runs them (apps/mobile/tests/chain-text.test.mjs). Mac mini test 2026-12-08 fixes.

export type TextLang = 'en' | 'es' | 'tr' | 'pt' | 'de' | 'fr';

// Thousands separator per language. Written out instead of toLocaleString: Spanish leaves 4 digit numbers ungrouped
// ("1000") and phones differ in which locales they ship, but the race copy wants 1.000 / 1 000 / 1,000 everywhere.
const SEP: Record<TextLang, string> = { en: ',', es: '.', tr: '.', pt: '.', de: '.', fr: ' ' };
export function groupNum(n: number, lang: string): string {
  const v = Math.round(Number(n) || 0);
  const s = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, SEP[lang as TextLang] ?? ',');
  return v < 0 ? `-${s}` : s;
}

// Plural form for a count, CLDR rules for the six app languages (only "one" and "other" matter for our texts; the
// "many" of es, fr and pt for whole millions reads like "other"). en, es, de: one for 1; fr and pt (Brazil): one for 0
// and 1; tr: one for 1, but Turkish nouns after a number stay singular, so tr has no _one texts and keeps its base.
// Written out instead of Intl.PluralRules, which older Android engines may not ship. Mac mini test 2: "1 live links".
export function pluralCat(n: number, lang: string): 'one' | 'other' {
  const v = Math.abs(Number(n));
  if (!Number.isInteger(v)) return 'other';
  // French counts 0 as one ("0 maillon actif"). Brazilian Portuguese says "0 elos ativos" (CEO 2026-12-15, after
  // the 1.1.2 Mac test), so pt treats only 1 as one, like the other app languages.
  if (lang === 'fr') return v === 0 || v === 1 ? 'one' : 'other';
  return v === 1 ? 'one' : 'other';
}
// The text key for a count: `<key>_one` when the language says "one" and has that text, else the key itself.
export function pluralKey(key: string, n: number, lang: string, has: (k: string) => boolean): string {
  return pluralCat(n, lang) === 'one' && has(`${key}_one`) ? `${key}_one` : key;
}

// Capitals for display text. Turkish needs i to İ and ı to I; some engines ignore the locale argument, so the two
// letters are mapped first and toLocaleUpperCase does the rest.
export function upper(s: string, lang: string): string {
  let x = String(s ?? '');
  if (lang === 'tr') x = x.replace(/i/g, 'İ').replace(/ı/g, 'I');
  try { return x.toLocaleUpperCase(lang); } catch { return x.toUpperCase(); }
}

// Turkish dative ending for the race marks (100'e, 1.000'e, 10.000'e, 100.000'e, 1.000.000'a).
export function trDative(n: number): string {
  return n >= 1e6 && n % 1e6 === 0 ? "'a" : "'e";
}

// {name} style placeholders. {k} is always the race finish (1000) in the language's style, so no string hard codes it.
export function fillText(s: string, vars: Record<string, string | number> = {}, lang = 'en'): string {
  const v: Record<string, string | number> = { k: groupNum(1000, lang), ...vars };
  return String(s).replace(/\{(\w+)\}/g, (_, key) => String(v[key] ?? ''));
}

// Signature moment. The last seen "live through you" is stored as text; nothing stored means a first visit, which
// never plays (0 is a real value: the first friend counting, 0 to 1, must play).
export function readSeen(raw: string | null | undefined): number | null {
  if (raw === null || raw === undefined || String(raw).trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
export function signatureDelta(last: number | null, now: number): number {
  return last !== null && now > last ? now - last : 0;
}
// What the counters show. The API numbers already include the new links, so before the link hooks on the screen
// shows the old value and steps up to the API value once; after that (or with Reduce Motion) the API value.
export function shownCounts(live: number, mine: number, delta: number, bumped: boolean) {
  const d = bumped ? 0 : Math.max(0, delta);
  return { live: Math.max(0, live - d), mine: Math.max(0, mine - d) };
}

// Profile card: keep the last good card when the network fails, mark it offline; hide it only when the race is off.
export type CardState = { live: number | null; name: string | null; offline?: boolean } | null;
export function nextCard(prev: CardState, r: { ok: true; live: number | null; name: string | null } | { ok: false; status?: number }): CardState {
  if (r.ok) return { live: r.live, name: r.name };
  if (r.status === 404 || r.status === 403 || r.status === 401) return null;
  return prev ? { ...prev, offline: true } : null;
}

// Back arrow: a screen opened from a link has no history, so it goes to the home tab.
export function backTarget(canGoBack: boolean): 'back' | '/' {
  return canGoBack ? 'back' : '/';
}

// To the Chain tab from a screen on the root stack (invite link, /zincir). Audit 2026-12-16, P2: /chain is a tab, and
// replace from a root stack screen opened a SECOND tabs navigator (two feeds and video players, back dropped the tab
// bar, every link added one more). With screens under it (the app was already open): close the root screens, then
// switch tabs. Nothing under it: a link screen itself (cold start) replaces itself; a caller inside the tabs (the
// intro popup, a notification) just switches tabs (replace would remount the tabs and restart the feed).
// Third audit G5: dismissAll() would throw away a form the viewer is filling in (edit profile, upload, feedback). While
// such a form is open a notification does nothing and a link screen just steps back to the form ('back').
export function chainTabMove(canDismiss: boolean, fromLinkScreen = false, formOpen = false): 'dismiss-then-tab' | 'replace' | 'tab' | 'back' | 'stay' {
  if (canDismiss && formOpen) return fromLinkScreen ? 'back' : 'stay';
  return canDismiss ? 'dismiss-then-tab' : fromLinkScreen ? 'replace' : 'tab';
}

// The invite page for the person who sent it: share it instead of "take the seat".
export function isOwnInvite(myHandle: string | null | undefined, inviterHandle: string | null | undefined): boolean {
  return !!myHandle && !!inviterHandle && myHandle.toLowerCase() === inviterHandle.toLowerCase();
}

/**
 * Branch tree selection (Mac mini test 5, Z8: a tap on empty space kept the last person). A tap on a member selects
 * them; a tap on me (the root, no parent) or on empty space (null) goes back to me, which is null.
 */
export function branchSelect(tapped: { id: string; parent?: unknown } | null | undefined): string | null {
  return tapped && tapped.parent ? tapped.id : null;
}

/** The selected node in the current tree, or null (me) when it is gone after a refresh. */
export function selectedNode<T extends { id: string }>(nodes: T[], id: string | null): T | null {
  return id === null ? null : nodes.find((n) => n.id === id) || null;
}

// The race line under my chain, as text keys (Mac test 1.2.0, R1). A tie (gap 0) says "Level with X", never
// "0 links behind" or "0 ahead"; a tie on both sides names both; a shared first place does not say "You lead".
// Same on every platform: the only input is the server's race.ahead / race.behind.
export type RaceNear = { name: string; gap: number } | null | undefined;
export type RacePart = { key: 'z_tied_two'; a: string; b: string } | { key: 'z_tied'; name: string } | { key: 'z_behind'; n: number; name: string } | { key: 'z_ahead'; n: number; name: string } | { key: 'z_lead' };
// `rank` (audit 2026-12-16, P5): "You lead" only at rank 1; a chain off the board (no neighbours) gets no line.
export function raceParts(a: RaceNear, b: RaceNear, rank = 1): RacePart[] {
  if (!a && !b && rank !== 1) return []; // also rank 0: not in the race (Mac retest R8e)
  const tiedA = !!a && a.gap === 0, tiedB = !!b && b.gap === 0;
  if (a && b && tiedA && tiedB) return [{ key: 'z_tied_two', a: a.name, b: b.name }];
  const first: RacePart | null = a ? (tiedA ? { key: 'z_tied', name: a.name } : { key: 'z_behind', n: a.gap, name: a.name })
    : b && tiedB ? { key: 'z_tied', name: b.name } : rank !== 1 ? null : { key: 'z_lead' };
  if (!first) return b ? [{ key: 'z_ahead', n: b.gap, name: b.name }] : [];
  if (!b || (!a && tiedB)) return [first];
  return [first, tiedB ? { key: 'z_tied', name: b.name } : { key: 'z_ahead', n: b.gap, name: b.name }];
}

/** Who owns the saved chain copies (lib/store chainCopyFor). `owner` is the stored owner: a user id, NO_OWNER after
 * a clear (nothing to clear), or '' unknown: copies written by 1.1.x before this rule, which may belong to an account
 * that ended with a 401 (third audit G3), so they are cleared once. 'clear' drops the copies, 'claim' only writes the
 * owner (copies stay), 'keep' writes nothing (third audit G4: no storage writes when nothing changes). */
export const NO_OWNER = '-';
export function chainOwnerAction(owner: string, id: string | null): 'keep' | 'clear' | 'claim' {
  if (owner === '') return 'clear';
  if (!id) return owner === NO_OWNER ? 'keep' : 'clear';
  if (owner === id) return 'keep';
  return owner === NO_OWNER ? 'claim' : 'clear';
}
