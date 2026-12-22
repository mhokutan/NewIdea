// Small typed client for https://api.promovote.com (services/api).
import * as Application from 'expo-application';
import * as Crypto from 'expo-crypto';
import { requireOptionalNativeModule } from 'expo';
import * as Device from 'expo-device';
import * as FileSystem from 'expo-file-system/legacy';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { API_URL, authClient } from './auth';
import { lang } from './i18n';
import * as P from './api-parse';
import { errorOf, readJson } from './api-parse';
import { TEST_HEADERS } from './test-device';

export type Creator = {
  handle: string; name: string; avatar: string | null; mono: string | null; kind: string | null;
  category: string; verified: boolean; releaseStatus?: string; androidStatus?: string | null;
  iosStatus?: string | null; founderOwned?: boolean; aiPersona?: boolean;
};
export type Promo = {
  id: string; slug: string; lang: string; title: string; description: string | null; tags: string[];
  video: { mp4: string | null; webm: string | null; poster: string | null; hls: string | null; durationMs: number };
  cta: { kind: string; url: string | null } | null; ctaAndroid?: { kind: string; url: string } | null; hasPerk: boolean; liveAt: string; creator: Creator;
  saves?: number; pinned?: boolean; views?: number | null; aiGenerated?: boolean;
};
export type Profile = {
  handle: string; type: 'scout' | 'creator'; name: string; bio: string | null; avatar: string | null;
  banner: string | null; mono: string | null; verified: boolean; kind?: string; category?: string;
  releaseStatus?: string; androidStatus?: string | null; iosStatus?: string | null; founderOwned?: boolean; aiPersona?: boolean; followers?: number | null;
  links?: Link[]; promos?: Promo[]; newCreator?: boolean; stats?: { score?: number; level?: number; calledIt?: number; followers?: number | null; saves?: number; calls?: number; promos?: number } | null;
  viewer?: { following: boolean; isMe: boolean }; primaryCta?: { kind: string; url: string | null } | null;
};
export type Me = {
  user: { id: string; email: string; name?: string | null };
  account: { type: 'scout' | 'creator'; language: string } | null;
  profile: { handle: string; name: string; type: 'scout' | 'creator'; status: string; interests?: string[]; avatar?: string | null } | null;
  needsOnboarding: boolean;
};

export type Call = {
  choice: 'will_blow_up' | 'not_for_me'; rank: number | null; resolvesAt: string;
  outcome?: 'pending' | 'correct' | 'incorrect' | 'void'; split?: { total: number; blowUpPct: number };
  points?: number; finalBy?: string;
  /** PV-3: valid calls on this promo made after mine (missing on older API answers: unknown). */
  after?: number;
};
export type ViewerState = { calls: Record<string, Call>; saves: string[]; following: string[]; blocked: string[] };

export type Perk = { id: string; kind: 'code' | 'discount' | 'beta_invite'; title: string; description: string | null; redeemUrl: string | null; endsAt: string; stockLeft: number | null; status: string };
export type WalletItem = Perk & { creator: { handle: string; name: string; avatar: string | null }; claimedAt: string; code: string | null };
export type Link = { platform: string; url: string; label: string | null };
export type ScoutSummary = {
  score: number; level: number; nextLevelAt: number; streakWeeks: number; resolved: number; right: number; calledIt: number;
  open: { promo: Promo; choice: Call['choice']; rank: number | null; resolvesAt: string; finalBy?: string }[];
  accuracy: number | null;
  streak?: { weeks: number; best: number; freezes: number; daysThisWeek: number; daysNeeded: number };
  results: { promo: Promo; choice: Call['choice']; outcome: 'correct' | 'incorrect' | 'void'; points: number; resolvedAt: string | null }[];
  saved: Promo[]; following: { handle: string; name: string; avatar: string | null; mono: string | null }[];
};
type Stat = { views: number; completion: number; avgSeconds: number; clicks: number; ctr: number; saves: number; follows: number; linkTaps: number };
export type Studio = {
  profile: { name: string; bio: string | null; avatar: string | null; banner: string | null; followers: number; category: string;
    secondaryCategories: string[]; primaryCta: string | null; releaseStatus: string };
  links: Link[]; checklist: { logo: boolean; banner: boolean; bio: boolean; links: boolean; promo: boolean };
  stats: { d7: Stat; d28: Stat; saves: number; followers: number }; calls: { total: number; blowUpPct: number | null }; promos: Promo[];
};

export type MyPromo = {
  id: string; title: string; description: string | null; lang: string; status: 'draft' | 'in_review' | 'live' | 'rejected' | 'paused';
  ctaKind: string | null; aiGenerated: boolean; rejectionNote: string | null; canFix: boolean;
  video: { mp4: string; poster: string | null; durationMs: number } | null; createdAt: string; submittedAt: string | null; liveAt: string | null;
};
export type UploadQuota = { used: number; limit: number; left: number };

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public body?: any) { super(message); }
}

/**
 * One request. `parse` turns the answer into the shape the screens expect, whatever came back (lib/api-parse: an empty
 * body, null, an HTML error page or wrong types never reach a screen; Mac mini test 6 crashed on Explore). An answer
 * that is unusable as a whole becomes ApiError 502 "bad_response", like a server failure.
 */
// Mac retest R9 (iOS, privacy): when the server ended the session (any 401), the Profile tab kept the previous
// account's header, score and calls until another sign in. A 401 on a request that carried a session now tells
// lib/use-me, which reads the account again; its 401 answer clears the account and the screens go back to guest.
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: (() => void) | null) { onUnauthorized = fn; }

// An emulator or simulator is never a real user (CEO 2026-12-16): its requests carry the same test mark as test builds,
// so the admin counts only real phones (services/api/src/real-users.js isTestRequest).
// Google's test phones (Play's pre-launch check) are real devices, so they need their own sign (modules/test-lab).
const TEST_LAB = Platform.OS === 'android' && requireOptionalNativeModule<{ isTestLab?: boolean }>('TestLab')?.isTestLab === true;
const EMULATOR_HEADERS: Record<string, string> = Platform.OS !== 'web' && (Device.isDevice === false || TEST_LAB) ? { 'X-PromoVote-Test': '1' } : {};

/** No API call waits longer than this (audit 2026-12-17 F1). Uploads use their own path and limits. */
export const CALL_TIMEOUT_MS = 10_000;

export async function call<T>(path: string, init: RequestInit = {}, parse?: (body: unknown) => T): Promise<T> {
  // Native apps send the stored session cookie; the web build relies on the browser's own cookies.
  const cookie = Platform.OS === 'web' ? '' : await authClient.getCookie().catch(() => '');
  // Audit 2026-12-17 F1: React Native's fetch (OkHttp on Android) has no time limit, so a captive portal or a lost
  // packet left a request (the username check) waiting forever. Every call gives up after CALL_TIMEOUT_MS; the
  // caller sees the same failure as no network.
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), CALL_TIMEOUT_MS);
  let res: Response, text: string;
  try {
    res = await fetch(API_URL + path + (path.includes('?') ? '&' : '?') + 'lang=' + lang, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...TEST_HEADERS, ...EMULATOR_HEADERS, ...(cookie ? { Cookie: cookie } : {}), ...(init.headers || {}) },
      credentials: Platform.OS === 'web' ? 'include' : 'omit',
      signal: init.signal ?? ctrl.signal,
    });
    text = await res.text().catch(() => '');
  } finally { clearTimeout(timer); }
  const body = readJson(text);
  if (!res.ok) {
    if (res.status === 401 && cookie) { try { onUnauthorized?.(); } catch { /* never breaks the request */ } }
    const e = errorOf(body); throw new ApiError(res.status, e.code, e.message, body);
  }
  if (!parse) return body as T;
  // Any parser failure (BadResponse, or a slip in a parser) is a failed request, never a crash. The message may reach
  // the screen (some show ApiError messages), so it is the plain failure text.
  try { return parse(body); } catch { throw new ApiError(502, 'bad_response', 'Request failed', body); }
}

export type ActivityItem =
  | { kind: 'result'; at: string; outcome: string; choice: 'will_blow_up' | 'not_for_me'; points: number; promo: Promo }
  | { kind: 'new_promo'; at: string; promo: Promo }
  | { kind: 'week_followers' | 'week_saves' | 'week_calls'; at: string; n: number };
// Chain race (Zincir Yarışı). The API answers 404 on every route while the race is switched off (CHAINS_ON).
export type ChainLinkState = 'live' | 'wait' | 'fade';
export type MyChain = {
  chain: null | { id: string; name: string; owner: boolean; members: number; counted: number; live: number; rank: number; tier: { reached: number; next: number | null } };
  me?: { status: 'pending' | 'counted' | 'review'; live: boolean; memberNo: number | null; depth: number };
  seats?: { total: number; free: number; open: { code: string; expiresAt: string; url: string }[]; people: { handle: string; name: string; status: 'pending' | 'counted' | 'review'; live: boolean; joinedAt: string; calls: number; lastCallAt: string | null }[] };
  branch?: { members: number; live: number };
  drawing?: { members: number; near: { state: ChainLinkState; me?: boolean }[]; you: { index: number }; body: { count: number; live: number; wait: number; fade: number }; live: number; nextMark: number | null };
  lately?: { handle: string; name: string; kind: 'joined' | 'counted'; at: string; via: string | null }[];
  race?: { ahead: { name: string; gap: number } | null; behind: { name: string; gap: number } | null; chains: number; total?: number };
  season?: { id: string; days: number; target: number; startsAt?: string | null; endsAt?: string | null };
  requests?: { id: string; handle: string; display_name: string; created_at: string }[];
};
export type ChainTree = { root: { id: string; name: string; depth: number; status: string; live: boolean } | null; nodes: { id: string; name: string; depth: number; status: string; live: boolean; lastCallAt: string | null }[]; edges: { from: string; to: string }[]; truncated: boolean };
export type ChainBoard = { finish: number; chains: { id: string; rank: number; name: string; flag: string | null; members: number; live: number; gapAhead: number }[] };
export type ChainInvite = { code: string; open: boolean; expiresAt: string; chain: string; inviter: string; inviterHandle: string; live: number };

export const api = {
  myChain: () => call('/v1/me/chain', {}, P.parseMyChain),
  appFlags: () => call<unknown>('/v1/app/flags'),
  registerPush: (b: { token: string; platform: 'ios' | 'android'; lang: string; tz: string | null }) => call('/v1/me/push', { method: 'POST', body: JSON.stringify(b) }, P.parseOk),
  deletePush: (token: string) => call('/v1/me/push', { method: 'DELETE', body: JSON.stringify({ token }) }, P.parseOk),
  chainTree: () => call('/v1/me/chain/tree', {}, P.parseChainTree),
  chainBoard: () => call('/v1/chains/leaderboard', {}, P.parseChainBoard),
  startChain: async (name: string) => call('/v1/chains', { method: 'POST', body: JSON.stringify({ name, deviceId: await deviceId() }) }, P.parseStartChain),
  chainInvite: () => call('/v1/chains/invites', { method: 'POST' }, P.parseChainInvite),
  invite: (code: string) => call(`/v1/invites/${encodeURIComponent(code)}`, {}, P.parseInvite),
  acceptInvite: async (code: string) => call(`/v1/invites/${encodeURIComponent(code)}/accept`, { method: 'POST', body: JSON.stringify({ deviceId: await deviceId() }) }, P.parseStartChain),
  feed: () => call('/v1/feed', {}, P.parseFeed),
  drop: () => call('/v1/drop', {}, P.parseDrop),
  home: (tab: 'following' | 'new' | 'top' | 'featured') => call('/v1/home?tab=' + tab, {}, P.parseHome),
  explore: (p: { q?: string; cat?: string; tag?: string }) =>
    call('/v1/explore?' + new URLSearchParams(Object.entries(p).filter(([, v]) => v) as [string, string][]), {}, P.parseExplore),
  hashtags: () => call('/v1/hashtags', {}, P.parseHashtags),
  creators: (cat?: string) => call('/v1/creators' + (cat ? '?cat=' + cat : ''), {}, P.parseCreators),
  profile: (handle: string) => call('/v1/profiles/' + encodeURIComponent(handle), {}, P.parseProfile),
  me: () => call('/v1/me', {}, P.parseMe),
  scout: () => call('/v1/me/scout', {}, P.parseScout),
  creatorPerk: (handle: string) => call('/v1/creators/' + encodeURIComponent(handle) + '/perk', {}, P.parseCreatorPerk),
  claimPerk: (id: string) => call('/v1/perks/' + encodeURIComponent(id) + '/claim', { method: 'POST' }, P.parseClaimPerk),
  myPerks: () => call('/v1/me/perks', {}, P.parseMyPerks),
  createPerk: (b: Record<string, unknown>) => call('/v1/me/perks', { method: 'POST', body: JSON.stringify(b) }, P.parseOk),
  endPerk: (id: string) => call('/v1/me/perks/' + id, { method: 'DELETE' }),
  studio: () => call('/v1/me/studio', {}, P.parseStudio),
  activity: () => call('/v1/me/activity', {}, P.parseActivity),
  updateMe: (b: Record<string, unknown>) => call('/v1/me', { method: 'PATCH', body: JSON.stringify(b) }, P.parseOk),
  setLinks: (links: { url: string; label?: string | null }[]) => call('/v1/me/links', { method: 'PUT', body: JSON.stringify({ links }) }, P.parseLinks),
  uploadMedia: (kind: 'avatar' | 'banner', uri: string) => uploadMedia(kind, uri),
  onboarding: (b: Record<string, unknown>) => call('/v1/onboarding', { method: 'POST', body: JSON.stringify(b) }, P.parseOnboarding),
  handle: (h: string) => call('/v1/handles/' + encodeURIComponent(h), {}, P.parseHandle),
  follow: (h: string, on: boolean, source: 'feed' | 'profile' | 'explore' = 'feed') => call('/v1/follows/' + encodeURIComponent(h), { method: on ? 'POST' : 'DELETE', body: JSON.stringify({ source }) }, P.parseFollow),
  state: () => call('/v1/me/state', {}, P.parseState),
  vote: (promoId: string, choice: 'will_blow_up' | 'not_for_me') => call('/v1/calls', { method: 'POST', body: JSON.stringify({ promoId, choice }) }, P.parseVote),
  block: (handle: string) => call('/v1/blocks/' + encodeURIComponent(handle), { method: 'POST' }),
  save: (promoId: string, on: boolean) => call('/v1/saves/' + encodeURIComponent(promoId), { method: on ? 'POST' : 'DELETE' }),
  view: async (promoId: string, seconds: number, completed: boolean) =>
    call('/v1/events/view', { method: 'POST', body: JSON.stringify({ promoId, seconds, completed, deviceId: await deviceId() }) }),
  /** Funnel step, fire and forget (one row per step per viewer per day on the server). */
  event: (name: string) => { deviceId().then((d) => call('/v1/events/app', { method: 'POST', body: JSON.stringify({ name, deviceId: d, appVersion: Application.nativeApplicationVersion || null }) })).catch(() => {}); },
  linkTap: async (handle: string, url: string) => call('/v1/events/link', { method: 'POST', body: JSON.stringify({ handle, url, deviceId: await deviceId() }) }),
  click: async (promoId: string) => call('/v1/events/click', { method: 'POST', body: JSON.stringify({ promoId, deviceId: await deviceId() }) }),
  duel: async (a: string, b: string, pick: string) => call('/v1/duel', { method: 'POST', body: JSON.stringify({ a, b, pick, deviceId: await deviceId() }) }, P.parseDuel),
  report: (targetType: string, targetId: string, reason: string) => call('/v1/reports', { method: 'POST', body: JSON.stringify({ targetType, targetId, reason }) }),
  deleteAccount: () => call('/v1/me', { method: 'DELETE' }),
  myPromos: () => call('/v1/me/promos', {}, P.parseMyPromos),
  createPromo: (b: { title: string; description?: string; lang: string; ctaKind?: string | null; aiGenerated: boolean; rightsConfirmed: true }) =>
    call('/v1/me/promos', { method: 'POST', body: JSON.stringify(b) }, P.withId('promo')),
  uploadPromoVideo: (id: string, uri: string, durationMs: number, width?: number, height?: number) =>
    uploadFile(`/v1/me/promos/${id}/video?duration_ms=${Math.round(durationMs)}${width ? `&width=${Math.round(width)}` : ''}${height ? `&height=${Math.round(height)}` : ''}`, uri, 'video/mp4'),
  uploadPromoPoster: (id: string, uri: string) => uploadFile(`/v1/me/promos/${id}/poster`, uri, 'image/jpeg'),
  updatePromo: (id: string, b: { title: string; description?: string | null; aiGenerated: boolean; lang?: string; ctaKind?: string | null }) => call(`/v1/me/promos/${id}`, { method: 'PATCH', body: JSON.stringify(b) }, P.parseOk),
  submitPromo: (id: string) => call(`/v1/me/promos/${id}/submit`, { method: 'POST' }, P.parseSubmit),
  deletePromo: (id: string) => call(`/v1/me/promos/${id}`, { method: 'DELETE' }, P.parseOk),
};

// Uploads a resized JPEG from the photo picker (avatar or banner). Same path as videos: on phones the file goes
// straight from disk with FileSystem.uploadAsync (the Blob path through fetch sent bytes the server could not read).
async function uploadMedia(kind: 'avatar' | 'banner', uri: string) {
  const { status, text } = await sendFile('POST', `/v1/me/media?kind=${kind}`, uri, 'image/jpeg');
  const body = readJson(text);
  if (status < 200 || status >= 300) { const e = errorOf(body); throw new ApiError(status, e.code, e.message, body); }
  try { return P.parseUploaded(body); } catch { throw new ApiError(502, 'bad_response', 'Upload failed', body); }
}

// Uploads a local file (video or poster) with PUT. The body is the raw file, not a form.
async function uploadFile(path: string, uri: string, type: string) {
  const { status, text } = await sendFile('PUT', path, uri, type);
  const body = readJson(text);
  if (status < 200 || status >= 300) { const e = errorOf(body); throw new ApiError(status, e.code, e.message, body); }
  // The file is stored once the status is 2xx; a broken body must not make the upload look failed.
  return { ok: true as const, url: P.str(P.obj(body).url) };
}

/** Thrown before any request when the picked or converted file cannot be read on the device. */
export const FILE_UNREADABLE = 'file_unreadable';

// Sends one local file as the raw request body. On phones the file is streamed from disk (a 50 MB video never sits
// in JS memory); the web build reads it into a Blob, and a failed read stops here instead of sending the wrong bytes.
async function sendFile(method: 'POST' | 'PUT', path: string, uri: string, type: string): Promise<{ status: number; text: string }> {
  const cookie = Platform.OS === 'web' ? '' : await authClient.getCookie().catch(() => '');
  const headers: Record<string, string> = { 'Content-Type': type, ...TEST_HEADERS, ...EMULATOR_HEADERS, ...(cookie ? { Cookie: cookie } : {}) };
  if (Platform.OS === 'web') {
    const src = await fetch(uri).catch(() => null);
    const blob = src && src.ok ? await src.blob().catch(() => null) : null;
    if (!blob || !blob.size) throw new ApiError(0, FILE_UNREADABLE, 'File could not be read');
    const res = await fetch(API_URL + path, { method, body: blob, credentials: 'include', headers }).catch(() => null);
    if (!res) throw new ApiError(0, NETWORK_FAILED, 'Upload failed');
    return { status: res.status, text: await res.text().catch(() => '') };
  }
  const info = await FileSystem.getInfoAsync(uri).catch(() => null);
  if (!info || !info.exists || (typeof info.size === 'number' && info.size <= 0)) throw new ApiError(0, FILE_UNREADABLE, 'File could not be read');
  // FOREGROUND session: the default BACKGROUND session on iOS never fails while the server or the network is down, it
  // keeps retrying (Expo docs), so the spinner never stopped (Mac test 2026-12-13, Y9). A stall timer cancels the task.
  const task = FileSystem.createUploadTask(API_URL + path, uri, {
    httpMethod: method, uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT, headers,
    sessionType: FileSystem.FileSystemSessionType.FOREGROUND,
  }, () => arm());
  const limit = uploadStallMs(info && typeof info.size === 'number' ? info.size : 0);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stalled = false;
  // Restarted on every progress event, so a slow but moving upload is never cut; only a stall ends it.
  const arm = () => { if (timer) clearTimeout(timer); timer = setTimeout(() => { stalled = true; task.cancelAsync().catch(() => {}); }, limit); };
  arm();
  try {
    const res = await task.uploadAsync();
    if (stalled || !res) throw new ApiError(0, UPLOAD_TIMEOUT, 'Upload timed out');
    return { status: res.status, text: res.body };
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(0, stalled ? UPLOAD_TIMEOUT : NETWORK_FAILED, 'Upload failed');
  } finally { if (timer) clearTimeout(timer); }
}

/** No progress for this long ends a phone upload: 20 s for photos and posters, 45 s for files over 5 MB. */
export function uploadStallMs(bytes: number): number { return bytes > 5 * 1024 * 1024 ? 45000 : 20000; }
export const UPLOAD_TIMEOUT = 'upload_timeout';
export const NETWORK_FAILED = 'network_failed';

/** Text for a failed photo or video upload in the app language (server messages are English only). */
export function uploadErrorKey(e: unknown, what: 'photo' | 'video'): 'photo_failed' | 'photo_bad_type' | 'photo_too_large' | 'photo_unreadable' | 'up_failed' | 'up_big' | 'up_bad_video' | 'up_unreadable' | 'upload_offline' {
  const code = e instanceof ApiError ? e.code : '';
  if (code === UPLOAD_TIMEOUT || code === NETWORK_FAILED) return 'upload_offline';
  if (what === 'photo') {
    if (code === 'bad_type') return 'photo_bad_type';
    if (code === 'too_large') return 'photo_too_large';
    if (code === FILE_UNREADABLE || code === 'empty') return 'photo_unreadable';
    return 'photo_failed';
  }
  if (code === 'bad_type') return 'up_bad_video';
  if (code === 'too_large') return 'up_big';
  if (code === FILE_UNREADABLE) return 'up_unreadable';
  return 'up_failed';
}

/** Size of a local file in bytes (null when unknown, for example on the web). */
export async function fileSize(uri: string): Promise<number | null> {
  if (Platform.OS === 'web') return null;
  const info = await FileSystem.getInfoAsync(uri).catch(() => null);
  return info && info.exists && typeof info.size === 'number' ? info.size : null;
}

// Random id for guest view counting. Not linked to the person. Android: a reinstall makes a new one. iOS: the id lives
// in the Keychain (SecureStore), which usually survives a reinstall, so it stays (audit 2026-12-17).
// CEO 2026-12-16 (99 guest devices for about 6 installs): the first requests of a fresh install all ran at once, each
// found no stored id and made its own, so one phone counted as several devices. Now one read and one id per run.
let devicePromise: Promise<string> | null = null;
function deviceId(): Promise<string> {
  if (!devicePromise) devicePromise = readDeviceId().catch((e) => { devicePromise = null; throw e; });
  return devicePromise;
}
async function readDeviceId(): Promise<string> {
  if (Platform.OS === 'web') return Crypto.randomUUID();
  let id = await SecureStore.getItemAsync('pv_device');
  if (!id) { id = Crypto.randomUUID(); await SecureStore.setItemAsync('pv_device', id); }
  return id;
}
