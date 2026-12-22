// Chain race announcement (1.1.0): the one time intro popup, the weekly feed strip and the profile status note.
// Only the decisions live here, pure and without React or native modules, so node --test runs them
// (apps/mobile/tests/chain-intro.test.mjs). Rules in docs/zincir/duyuru-ve-hatirlatma.md.

/** Seen flag for the intro popup, one per install and season. A new season gets a new key (chain_intro_s2). */
export const INTRO_KEY = 'chain_intro_s1';
/** Last time the feed strip was shown (ISO time). */
export const STRIP_KEY = 'chain_strip_last';
/** What the viewer last saw of their chain (JSON snapshot), for the profile note. */
export const NOTE_KEY = 'chain_note_seen';
export const WEEK_MS = 7 * 864e5;

export type Flags = { chainIntro: boolean; chainRace: boolean; seasonEndsAt: string | null };
export const FLAGS_OFF: Flags = { chainIntro: false, chainRace: false, seasonEndsAt: null };

/** The server answer, read defensively: anything unexpected means off. */
export function readFlags(body: unknown): Flags {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const end = typeof b.seasonEndsAt === 'string' && Number.isFinite(Date.parse(b.seasonEndsAt)) ? b.seasonEndsAt : null;
  return { chainIntro: b.chainIntro === true, chainRace: b.chainRace === true, seasonEndsAt: end };
}

/** The popup opens by itself once: the server switch is on and this install never saw it. */
export function shouldShowIntro(flags: Flags, seen: string | null | undefined): boolean {
  return flags.chainIntro && flags.chainRace && !(seen && seen.trim());
}

const INVITE_RE = /^[A-Z2-9]{8,16}$/;
const isInvite = (code: string | null | undefined) => INVITE_RE.test((code || '').trim());

/** Main button: an invite waiting on this phone wins ("take your seat"), else the chain screen. A guest goes straight
 * to sign in (UI review 1.1.2, PV-2: the chain screen had nothing to show a guest). */
export function introAction(pendingInvite: string | null | undefined, guest = false): { label: 'z_intro_take' | 'z_intro_start'; href: string } {
  const code = (pendingInvite || '').trim();
  if (isInvite(code)) return { label: 'z_intro_take', href: `/z/${code}` };
  return { label: 'z_intro_start', href: chainHref(guest) };
}

/** How the popup's main button moves (third audit G1): only the Chain tab goes through toChainTab; the invite screen
 * (/z/<code>) and sign in are root stack screens and are pushed. */
export function introMove(href: string): 'chain-tab' | 'push' {
  return href === '/chain' ? 'chain-tab' : 'push';
}

/** Where "Start your chain" (popup, strip, drop end card, profile card) leads: sign in for a guest, else the chain. */
export function chainHref(guest: boolean): '/sign-in' | '/chain' {
  return guest ? '/sign-in' : '/chain';
}

// ---- when the popup may open (UI review 1.1.2, PV-1 and PV-7)
// Not on the first app open: a new person first watches and calls. The popup waits for the 3rd call or the 2nd
// session, whichever comes first, and opens only over a playing feed (never over a gray loading screen, a sign in
// sheet or another screen). Someone who came in through an invite link ("take your seat") gets it right away.

/** Sessions on this install: how many, and when the app was last in front (ms). */
export const SESSION_KEY = 'pv_sessions_v1';
/** Away for this long and the next open is a new session. */
export const SESSION_GAP_MS = 30 * 60e3;
export const INTRO_AFTER_CALLS = 3;
export const INTRO_AFTER_SESSIONS = 2;
/** After a sign in or "keep your calls" sheet closes, the popup waits this long, so two asks never come back to back. */
export const INTRO_QUIET_MS = 20e3;

export type Sessions = { n: number; last: number };
export function readSessions(raw: string | null | undefined): Sessions | null {
  try {
    const o = raw ? JSON.parse(raw) : null;
    if (!o || typeof o.n !== 'number' || typeof o.last !== 'number' || !Number.isFinite(o.n) || !Number.isFinite(o.last) || o.n < 1) return null;
    return { n: Math.floor(o.n), last: o.last };
  } catch { return null; }
}
/** The app came to the front (a cold start or back from the background): a new session after SESSION_GAP_MS away. */
export function openSession(prev: Sessions | null, nowMs: number): Sessions {
  if (!prev) return { n: 1, last: nowMs };
  const away = nowMs - prev.last;
  return { n: away >= SESSION_GAP_MS ? prev.n + 1 : prev.n, last: nowMs };
}
/** The app went to the background: remember when, so the gap is measured from here. */
export function leaveSession(prev: Sessions | null, nowMs: number): Sessions {
  return { n: prev?.n ?? 1, last: nowMs };
}

export type IntroMoment = {
  flags: Flags;
  /** The seen flag of this install (INTRO_KEY). */
  seen: string | null | undefined;
  /** Invite code waiting on this phone (came in through promovote.com/z/<code>). */
  invite: string | null | undefined;
  /** Calls this viewer has made (a guest's kept calls included). */
  calls: number;
  /** Session number on this install (1 on the first open). */
  sessions: number;
  /** The feed is in front and a promo (not the loading screen) is on screen. */
  feedVisible: boolean;
  /** A sign in, "keep your calls" or onboarding sheet is open. */
  sheetOpen: boolean;
  /** ms since such a sheet closed (Infinity when none did). */
  sinceSheetMs: number;
  /** A guest's last free call was made and the "keep your calls" sheet is about to open (Mac test 1.1.2, U2). */
  keepPending?: boolean;
};
/** May the popup open now? The server switch is the gate, then once per install, then the moment. */
export function introDue(m: IntroMoment): boolean {
  if (!shouldShowIntro(m.flags, m.seen)) return false;
  // Right away, but only over the feed: never over sign in, the profile steps or a sheet (browser run 2026-12-21).
  if (isInvite(m.invite)) return m.feedVisible && !m.sheetOpen;
  if (!m.feedVisible || m.sheetOpen || m.keepPending || m.sinceSheetMs < INTRO_QUIET_MS) return false;
  return m.calls >= INTRO_AFTER_CALLS || m.sessions >= INTRO_AFTER_SESSIONS;
}

/** What the screens tell the popup (memory only, this app run). The feed sets `visible`; lib/gate sets the sheet. */
// keepAt: when a guest made the last free call; the "keep your calls" sheet comes 0.9 s later, and until it has opened
// and closed the popup waits (Mac test 1.1.2, U2: the popup won that gap, and on iOS the sheet then never showed).
// introOpen: the popup is up; the keep sheet waits for it to close (iOS shows one modal at a time).
export const introSignals: { feedVisible: boolean; sheetOpen: boolean; sheetClosedAt: number; keepAt: number; introOpen: boolean } = { feedVisible: false, sheetOpen: false, sheetClosedAt: 0, keepAt: 0, introOpen: false };
/** The keep sheet counts as pending for at most this long (if it never opens, the popup is not blocked forever). */
export const KEEP_PENDING_MS = 10e3;
export function setFeedVisible(on: boolean) { introSignals.feedVisible = on; }
export function setSheetOpen(on: boolean, nowMs: number) {
  if (introSignals.sheetOpen && !on) { introSignals.sheetClosedAt = nowMs; introSignals.keepAt = 0; }
  introSignals.sheetOpen = on;
}
// Menus over the feed (list menu, "...", gift): the popup would be swallowed by iOS and still count as seen. Each one holds
// the popup while it is up; a count, because one may open while another one is still closing.
let holds = 0;
export function holdIntro(): () => void { holds++; let on = true; return () => { if (on) { on = false; holds--; } }; }
export const sheetUp = () => introSignals.sheetOpen || holds > 0;

/** Called right at the guest's last free call, before the keep sheet's delay. */
export function markKeepPending(nowMs: number) { introSignals.keepAt = nowMs; }
export function keepPending(nowMs: number): boolean { return introSignals.keepAt > 0 && nowMs - introSignals.keepAt < KEEP_PENDING_MS; }

/** Feed strip: at most once a week, only while the race is on, only for a signed in scout without a chain.
 * Creators never see it; guests get the popup and the chain screen asks them to sign in. */
export function shouldShowStrip(p: { flags: Flags; isScout: boolean; hasChain: boolean | null; lastShown: string | null | undefined; nowMs: number }): boolean {
  if (!p.flags.chainRace || !p.isScout || p.hasChain !== false) return false;
  const last = p.lastShown ? Date.parse(p.lastShown) : NaN;
  if (!Number.isFinite(last)) return true;
  if (last > p.nowMs) return false; // clock went back: wait
  return p.nowMs - last >= WEEK_MS;
}

// ---- profile status note
export type NoteSnapshot = { at: string; closeFor: number | null; season: string | null };
export type NoteInput = {
  live: number;
  next: number | null;
  lately: { kind: 'joined' | 'counted'; at: string }[];
  seasonId: string | null;
  seasonEndsAt: string | null;
};
export type Note =
  | { key: 'z_note_counted_1' | 'z_note_counted_n'; vars: { n: number } }
  | { key: 'z_note_close'; vars: { n: number; m: number } }
  | { key: 'z_note_season' | 'z_note_season_1'; vars: { n: number } };

/** The note's input from a /v1/me/chain answer (null without a chain). */
export function noteInputFrom(r: { chain: null | { live: number; tier: { next: number | null } }; lately?: { kind: 'joined' | 'counted'; at: string }[]; season?: { id: string; endsAt?: string | null } }): NoteInput | null {
  if (!r.chain) return null;
  return { live: r.chain.live, next: r.chain.tier?.next ?? null, lately: r.lately || [], seasonId: r.season?.id || null, seasonEndsAt: r.season?.endsAt || null };
}

export function readSnapshot(raw: string | null | undefined): NoteSnapshot | null {
  try {
    const o = raw ? JSON.parse(raw) : null;
    if (!o || typeof o !== 'object' || typeof o.at !== 'string' || !Number.isFinite(Date.parse(o.at))) return null;
    return { at: o.at, closeFor: typeof o.closeFor === 'number' ? o.closeFor : null, season: typeof o.season === 'string' ? o.season : null };
  } catch { return null; }
}

const closeGap = (d: NoteInput) => (d.next !== null && d.next > d.live && d.next - d.live <= 2 ? d.next - d.live : 0);
const daysLeft = (d: NoteInput, nowMs: number) => {
  if (!d.seasonEndsAt) return 0;
  const left = Date.parse(d.seasonEndsAt) - nowMs;
  return left > 0 && left <= WEEK_MS ? Math.max(1, Math.ceil(left / 864e5)) : 0;
};

/** One line under the chain card when something changed since the chain was last seen. Without a snapshot (first
 * look) nothing is said; the caller stores a baseline. Priority: a friend counted, the next mark is close (within 2),
 * the season has 7 days or less left. Each mark and each season is told once. */
export function chainNote(prev: NoteSnapshot | null, d: NoteInput, nowMs: number): Note | null {
  if (!prev) return null;
  const since = Date.parse(prev.at);
  const counted = d.lately.filter((e) => e.kind === 'counted' && Date.parse(e.at) > since).length;
  if (counted) return { key: counted === 1 ? 'z_note_counted_1' : 'z_note_counted_n', vars: { n: counted } };
  const gap = closeGap(d);
  if (gap && prev.closeFor !== d.next) return { key: 'z_note_close', vars: { n: gap, m: d.next! } };
  const days = daysLeft(d, nowMs);
  if (days && d.seasonId && prev.season !== d.seasonId) return { key: days === 1 ? 'z_note_season_1' : 'z_note_season', vars: { n: days } };
  return null;
}

/** What to remember once the viewer saw the chain (opened the chain screen, or a first look as the baseline). */
export function seenSnapshot(prev: NoteSnapshot | null, d: NoteInput, nowMs: number): NoteSnapshot {
  return {
    at: new Date(nowMs).toISOString(),
    closeFor: closeGap(d) ? d.next : prev?.closeFor ?? null,
    season: daysLeft(d, nowMs) && d.seasonId ? d.seasonId : prev?.season ?? null,
  };
}

/** Invite code kept while this app run came in through an invite link (in memory, and on the phone: PENDING_INVITE_KEY). The popup listens, because the
 * invite screen may set it a moment after the popup opened. */
export const pendingInvite: { code: string | null } = { code: null };
const inviteListeners = new Set<() => void>();
export function setPendingInvite(code: string | null) {
  if (pendingInvite.code === code) return;
  pendingInvite.code = code;
  inviteListeners.forEach((l) => l());
}
/** The pending invite is also kept on the phone (CEO 2026-12-16, after Mac retest R8l): closing the app, Android back
 * out of a cold invite link or signing in no longer forget it. Kept 48 hours (an invite runs out after 48 hours). */
export const PENDING_INVITE_KEY = 'pv_pending_invite';
export const PENDING_INVITE_MS = 48 * 3600e3;
export function storeInvite(code: string | null, nowMs: number): string {
  const c = (code || '').trim().toUpperCase();
  return isInvite(c) ? JSON.stringify({ code: c, at: nowMs }) : '';
}
export function restoreInvite(raw: string | null | undefined, nowMs: number): string | null {
  try {
    const o = raw ? JSON.parse(raw) : null;
    if (!o || typeof o.code !== 'string' || typeof o.at !== 'number' || !isInvite(o.code)) return null;
    return nowMs - o.at >= 0 && nowMs - o.at < PENDING_INVITE_MS ? o.code : null;
  } catch { return null; }
}
export function onPendingInvite(l: () => void): () => void {
  inviteListeners.add(l);
  return () => { inviteListeners.delete(l); };
}

// ---- race news push (opt in from Settings, 1.1.0)
/** The "Race news" switch: phones only, scouts only (creators never get race news), while the race is on. Someone who
 * already turned it on keeps the switch to turn it off, even when the race is off. */
export function showRaceNewsSwitch(p: { platform: string; isScout: boolean; raceOn: boolean; isOn: boolean; pushReady?: boolean }): boolean {
  if (p.platform === 'web' || !p.isScout) return false;
  if (p.pushReady === false && !p.isOn) return false; // Android build without the Firebase file: no token possible
  return p.raceOn || p.isOn;
}
/** What this phone remembers while race news is on: the token and the account (user id, never changes) that turned
 * it on. A plain token string (an early test build) reads as a token without owner. */
export type RaceNewsStored = { token: string; owner: string };
const TOKEN_RE = /^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$/;
export function readRaceNews(raw: string | null | undefined): RaceNewsStored | null {
  const v = (raw || '').trim();
  if (!v) return null;
  if (TOKEN_RE.test(v)) return { token: v, owner: '' };
  try {
    const o = JSON.parse(v);
    return o && typeof o.token === 'string' && o.token && typeof o.owner === 'string' ? { token: o.token, owner: o.owner } : null;
  } catch { return null; }
}
/** At app start, once the account is known (`me` is the signed in user id; unknown or signed out: nothing happens).
 * Off stays off. A token another account (or an old build) turned on is removed on the server and on the phone,
 * never sent for the account signed in now. Permission taken away in the phone settings removes it too. Otherwise
 * the token (it can change) is sent again with the time zone. */
export function raceNewsSync(p: { stored: RaceNewsStored | null; me: string | null | undefined; permission: 'granted' | 'denied' | 'undetermined' | string; current: string | null | undefined }): 'none' | 'register' | 'remove' {
  if (!p.stored || !p.me) return 'none';
  if (p.me !== p.stored.owner) return 'remove';
  if (p.permission !== 'granted') return 'remove';
  return p.current ? 'register' : 'none';
}

/** Screen reader focus on the intro title: when to move it there, in ms after the popup window is shown (Modal onShow)
 * and the title is laid out. Android TalkBack puts its own first focus on the new window a moment after it appears,
 * so one early call loses (Mac mini test 2, 2026-12-10, bug 1: focus landed on the sentence); a second call a
 * second later wins. Only two calls, so a fast swipe to the buttons is not pulled back for long. iOS VoiceOver keeps the first one. Web has no such call. */
export function introFocusDelays(os: string): number[] {
  if (os === 'android') return [200, 1000];
  if (os === 'ios') return [300];
  return [];
}

/** The intro title and its sentence as ONE screen reader element (Mac mini test 3, 2026-12-10: TalkBack still put
 * its first focus on the sentence in 6 of 8 opens, whatever the timers did). With one element there is no sentence
 * to land on: wherever the first focus goes in the top block, the title is read first, then the sentence. The
 * header role stays on iOS (VoiceOver keeps the first focus we give it); on Android no header role, so TalkBack
 * treats the block like any other first element. */
export function introA11y(title: string, sentence: string, os: string): { label: string; role: 'header' | undefined } {
  const a = String(title || '').trim(), b = String(sentence || '').trim();
  const label = !a ? b : !b ? a : `${a}${/[.!?:]$/.test(a) ? '' : '.'} ${b}`;
  return { label, role: os === 'ios' ? 'header' : undefined };
}

// ---- pending invite: keep and offer
// The pending race invite, kept and offered (CEO 2026-12-16, after Mac retest p+). No React, no native modules: the
// popup host (ui/chain/ChainIntro) drives it with the phone storage, the tests drive it with a fake storage across
// several "app launches" (tests/invite-offer.test.mjs).
//
// Keep: the code from an invite link is written to the phone (PENDING_INVITE_KEY) the moment it is set, and read back
// at every launch (48 hours, the invite's own life; the first time is kept, the clock never restarts).
// Offer: while an invite is pending the popup offers "Take your seat" once per app launch and account (a guest who
// signs in gets it again), even when the popup was already seen on this install (the once per install rule is only
// for "Start your chain"). Never over the invite screen, never over a sheet, only with the feed in front.
export type KeyStore = { get: (k: string) => Promise<string | null>; set: (k: string, v: string) => Promise<unknown> };

/** Starts the keeper for one app launch. Returns the stop function and a promise that settles once restored. */
export function startInviteKeeper(store: KeyStore, now: () => number): { stop: () => void; ready: Promise<void> } {
  let alive = true;
  let restored: string | null = null;
  const off = onPendingInvite(() => {
    if (pendingInvite.code && pendingInvite.code === restored) return; // a restored code keeps its first time
    restored = null;
    store.set(PENDING_INVITE_KEY, storeInvite(pendingInvite.code, now())).catch(() => {});
  });
  // Mac retest p+ third round: on a cold start from an invite link the invite screen (in the Stack, rendered before
  // the popup host) set the code BEFORE this keeper listened, so it was never written and a restart lost it. A code
  // already in memory is written now.
  if (pendingInvite.code) store.set(PENDING_INVITE_KEY, storeInvite(pendingInvite.code, now())).catch(() => {});
  const ready = store.get(PENDING_INVITE_KEY).then((raw) => {
    const code = restoreInvite(raw, now());
    if (alive && code && !pendingInvite.code) { restored = code; setPendingInvite(code); }
  }).catch(() => {});
  return { stop: () => { alive = false; off(); }, ready };
}

export type OfferState = {
  flags: Flags; invite: string | null; who: string; offered: string | null;
  feedVisible: boolean; sheetOpen: boolean; onInviteScreen: boolean; open: boolean;
};
/** The key of one offer: the invite and the account (a guest is ''). */
export const offerKey = (invite: string, who: string) => `${invite}|${who}`;
/** May the popup offer the pending invite now? */
export function inviteOfferDue(s: OfferState): boolean {
  if (!s.flags.chainIntro || !s.flags.chainRace || !s.invite) return false;
  if (s.open || s.onInviteScreen || s.sheetOpen || !s.feedVisible) return false;
  return s.offered !== offerKey(s.invite, s.who);
}
