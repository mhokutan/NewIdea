// Defensive reading of every API answer (Mac mini test 6, 2026-12-11: a server that answered 200 with an empty body
// crashed the app on Explore, "Cannot read property 'map' of undefined" at r.hashtags.map). Every parser here takes
// whatever came back (undefined, null, {}, a string, an HTML error page parsed as nothing, wrong types) and returns the
// shape the screens expect: required fields get a safe default (empty list, 0, '' or null), optional fields are kept
// only when they have the right type, unknown fields are dropped, list items that cannot be shown (no id) are left out.
// When an answer is useless as a whole (no signed in user in /v1/me, no profile, no invite) the parser throws
// BadResponse, which callers already treat like a failed request: their error or empty state shows.
// No React and no native modules here, so node --test runs it (apps/mobile/tests/api-parse.test.mjs).
import type {
  ActivityItem, Call, ChainBoard, ChainInvite, ChainTree, Creator, Link, Me, MyChain, MyPromo, Perk, Profile, Promo,
  ScoutSummary, Studio, UploadQuota, ViewerState, WalletItem,
} from './api';
import type { FbItem } from './feedback-text';

/** Thrown when an answer cannot be used at all. status 502 so callers treat it like a server failure. */
export class BadResponse extends Error {
  status = 502;
  code = 'bad_response';
  constructor(what: string) { super(`Bad response: ${what}`); this.name = 'BadResponse'; }
}

type O = Record<string, unknown>;
export const obj = (v: unknown): O => (v && typeof v === 'object' && !Array.isArray(v) ? (v as O) : {});
const isObj = (v: unknown): v is O => !!v && typeof v === 'object' && !Array.isArray(v);
export const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);
export const strN = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const strU = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
export const num = (v: unknown, d = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
export const numN = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const numU = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
export const bool = (v: unknown): boolean => v === true;
const boolU = (v: unknown): boolean | undefined => (typeof v === 'boolean' ? v : undefined);
/** A list: each item through `f`, items `f` turns down (null) left out. Anything that is not an array is []. */
export function list<T>(v: unknown, f: (x: unknown) => T | null): T[] {
  if (!Array.isArray(v)) return [];
  const out: T[] = [];
  for (const x of v) { const y = f(x); if (y !== null && y !== undefined) out.push(y); }
  return out;
}
const strs = (v: unknown): string[] => list(v, (x) => (typeof x === 'string' ? x : null));
const oneOf = <T extends string>(v: unknown, all: readonly T[], d: T): T => (all.includes(v as T) ? (v as T) : d);
const oneOfN = <T extends string>(v: unknown, all: readonly T[]): T | null => (all.includes(v as T) ? (v as T) : null);
/** Drop undefined keys, so the result has only fields that came with the right type. */
function clean<T extends object>(o: T): T {
  for (const k of Object.keys(o) as (keyof T)[]) if (o[k] === undefined) delete o[k];
  return o;
}

/* ---- shared pieces ---- */
const CHOICES = ['will_blow_up', 'not_for_me'] as const;

export function creator(v: unknown): Creator | null {
  const o = obj(v), handle = str(o.handle);
  if (!handle) return null;
  return clean({
    handle, name: str(o.name, handle), avatar: strN(o.avatar), mono: strN(o.mono), kind: strN(o.kind),
    category: str(o.category), verified: bool(o.verified), releaseStatus: strU(o.releaseStatus),
    androidStatus: o.androidStatus === null ? null : strU(o.androidStatus), iosStatus: o.iosStatus === null ? null : strU(o.iosStatus),
    founderOwned: boolU(o.founderOwned), aiPersona: boolU(o.aiPersona),
  });
}

const cta = (v: unknown): { kind: string; url: string | null } | null => {
  if (!isObj(v) || typeof v.kind !== 'string') return null;
  return { kind: v.kind, url: strN(v.url) };
};

/** A promo, or null when it cannot be shown (no id or no creator). */
export function promo(v: unknown): Promo | null {
  const o = obj(v), id = str(o.id), c = creator(o.creator);
  if (!id || !c) return null;
  const vid = obj(o.video);
  const android = isObj(o.ctaAndroid) && typeof o.ctaAndroid.kind === 'string' && typeof o.ctaAndroid.url === 'string'
    ? { kind: o.ctaAndroid.kind, url: o.ctaAndroid.url } : o.ctaAndroid === null ? null : undefined;
  return clean({
    id, slug: str(o.slug, id), lang: str(o.lang, 'en'), title: str(o.title), description: strN(o.description), tags: strs(o.tags),
    video: { mp4: strN(vid.mp4), webm: strN(vid.webm), poster: strN(vid.poster), hls: strN(vid.hls), durationMs: num(vid.durationMs) },
    cta: cta(o.cta), ctaAndroid: android, hasPerk: bool(o.hasPerk), liveAt: str(o.liveAt), creator: c,
    saves: numU(o.saves), pinned: boolU(o.pinned), views: o.views === null ? null : numU(o.views), aiGenerated: boolU(o.aiGenerated),
  });
}
export const promos = (v: unknown): Promo[] => list(v, promo);

const link = (v: unknown): Link | null => {
  const o = obj(v);
  return typeof o.url === 'string' && o.url ? { platform: str(o.platform, 'website'), url: o.url, label: strN(o.label) } : null;
};

/* ---- feed, drop, home, explore ---- */
/** The list an answer is about. The server always sends it (an empty list when there is nothing); an answer without
 * it is broken, not empty, so the screen shows its error view with "Try again" and never "Nothing matches yet."
 * (UI review 1.1.2, PV-16). Items inside are still read one by one (a bad item is left out). */
function needList(o: O, key: string): unknown[] {
  const v = o[key];
  if (!Array.isArray(v)) throw new BadResponse(key);
  return v;
}
export const parseFeed = (b: unknown): { promos: Promo[] } => ({ promos: promos(needList(obj(b), 'promos')) });
export function parsePromoOne(b: unknown): { promo: Promo } {
  const p = promo(obj(b).promo);
  if (!p) throw new BadResponse('promo');
  return { promo: p };
}
export function parseDrop(b: unknown): { day: string; size: number; promos: Promo[] } {
  const o = obj(b);
  return { day: str(o.day), size: Math.max(0, Math.round(num(o.size))), promos: promos(needList(o, 'promos')) };
}
export function parseHome(b: unknown): { promos: Promo[]; progress?: { scouts: number; goal: number } } {
  const o = obj(b), p = isObj(o.progress) ? { scouts: num(o.progress.scouts), goal: num(o.progress.goal) } : undefined;
  return clean({ promos: promos(needList(o, 'promos')), progress: p });
}
export const parseExplore = parseFeed;
export const parseHashtags = (b: unknown): { hashtags: { tag: string; count: number }[] } =>
  ({ hashtags: list(needList(obj(b), 'hashtags'), (x) => { const o = obj(x); return typeof o.tag === 'string' && o.tag ? { tag: o.tag, count: num(o.count) } : null; }) });
export const parseCreators = (b: unknown): { creators: Creator[] } => ({ creators: list(needList(obj(b), 'creators'), creator) });

/* ---- profile, me, scout, state ---- */
export function parseProfile(b: unknown): { profile: Profile } {
  const o = obj(obj(b).profile), handle = str(o.handle);
  if (!handle) throw new BadResponse('profile');
  const st = isObj(o.stats) ? clean({
    score: numU(o.stats.score), level: numU(o.stats.level), calledIt: numU(o.stats.calledIt),
    followers: o.stats.followers === null ? null : numU(o.stats.followers), saves: numU(o.stats.saves), calls: numU(o.stats.calls), promos: numU(o.stats.promos),
  }) : o.stats === null ? null : undefined;
  const viewer = isObj(o.viewer) ? { following: bool(o.viewer.following), isMe: bool(o.viewer.isMe) } : undefined;
  return {
    profile: clean({
      handle, type: oneOf(o.type, ['scout', 'creator'] as const, 'scout'), name: str(o.name, handle), bio: strN(o.bio), avatar: strN(o.avatar),
      banner: strN(o.banner), mono: strN(o.mono), verified: bool(o.verified), kind: strU(o.kind), category: strU(o.category),
      releaseStatus: strU(o.releaseStatus), androidStatus: o.androidStatus === null ? null : strU(o.androidStatus),
      iosStatus: o.iosStatus === null ? null : strU(o.iosStatus), founderOwned: boolU(o.founderOwned), aiPersona: boolU(o.aiPersona),
      followers: o.followers === null ? null : numU(o.followers), links: list(o.links, link), promos: promos(o.promos),
      newCreator: boolU(o.newCreator), stats: st, viewer, primaryCta: o.primaryCta === null ? null : cta(o.primaryCta) ?? undefined,
    }),
  };
}

/** /v1/me: without a signed in user id the answer is unusable (the app would think it is signed in as nobody). */
export function parseMe(b: unknown): Me {
  const o = obj(b), u = obj(o.user), id = str(u.id);
  if (!id) throw new BadResponse('me');
  const a = isObj(o.account) ? { type: oneOf(o.account.type, ['scout', 'creator'] as const, 'scout'), language: str(o.account.language, 'en') } : null;
  const p = isObj(o.profile) && typeof o.profile.handle === 'string' && o.profile.handle
    ? clean({ handle: o.profile.handle, name: str(o.profile.name, o.profile.handle), type: oneOf(o.profile.type, ['scout', 'creator'] as const, 'scout'),
      status: str(o.profile.status, 'active'), interests: Array.isArray(o.profile.interests) ? strs(o.profile.interests) : undefined, avatar: strN(o.profile.avatar) })
    : null;
  return { user: { id, email: str(u.email), name: strN(u.name) }, account: a, profile: p, needsOnboarding: bool(o.needsOnboarding) };
}

export function call(v: unknown): Call | null {
  const o = obj(v), choice = oneOfN(o.choice, CHOICES);
  if (!choice) return null;
  return clean({
    choice, rank: numN(o.rank), resolvesAt: str(o.resolvesAt),
    outcome: oneOfN(o.outcome, ['pending', 'correct', 'incorrect', 'void'] as const) ?? undefined,
    split: isObj(o.split) ? { total: num(o.split.total), blowUpPct: num(o.split.blowUpPct) } : undefined,
    points: numU(o.points), finalBy: strU(o.finalBy),
    // PV-3: valid calls on the same promo made after this one. Older API answers have none: unknown, nothing shown.
    after: typeof o.after === 'number' && Number.isInteger(o.after) && o.after >= 0 ? o.after : undefined,
  });
}

export function parseState(b: unknown): ViewerState {
  const o = obj(b), calls: Record<string, Call> = {};
  for (const [k, v] of Object.entries(obj(o.calls))) { const c = call(v); if (c) calls[k] = c; }
  return { calls, saves: strs(o.saves), following: strs(o.following), blocked: strs(o.blocked) };
}

export function parseScout(b: unknown): ScoutSummary {
  const o = obj(b);
  const open = list(o.open, (x) => {
    const e = obj(x), p = promo(e.promo), choice = oneOfN(e.choice, CHOICES);
    return p && choice ? clean({ promo: p, choice, rank: numN(e.rank), resolvesAt: str(e.resolvesAt), finalBy: strU(e.finalBy) }) : null;
  });
  const results = list(o.results, (x) => {
    const e = obj(x), p = promo(e.promo), choice = oneOfN(e.choice, CHOICES), outcome = oneOfN(e.outcome, ['correct', 'incorrect', 'void'] as const);
    return p && choice && outcome ? { promo: p, choice, outcome, points: num(e.points), resolvedAt: strN(e.resolvedAt) } : null;
  });
  const s = isObj(o.streak) ? { weeks: num(o.streak.weeks), best: num(o.streak.best), freezes: num(o.streak.freezes), daysThisWeek: num(o.streak.daysThisWeek), daysNeeded: num(o.streak.daysNeeded, 3) } : undefined;
  return clean({
    score: num(o.score), level: num(o.level, 1), nextLevelAt: num(o.nextLevelAt), streakWeeks: num(o.streakWeeks), resolved: num(o.resolved),
    right: num(o.right), calledIt: num(o.calledIt), open, accuracy: numN(o.accuracy), streak: s, results, saved: promos(o.saved),
    following: list(o.following, (x) => { const e = obj(x), h = str(e.handle); return h ? { handle: h, name: str(e.name, h), avatar: strN(e.avatar), mono: strN(e.mono) } : null; }),
  });
}

/* ---- creator side ---- */
const stat = (v: unknown) => {
  const o = obj(v);
  return { views: num(o.views), completion: num(o.completion), avgSeconds: num(o.avgSeconds), clicks: num(o.clicks), ctr: num(o.ctr), saves: num(o.saves), follows: num(o.follows), linkTaps: num(o.linkTaps) };
};
export function parseStudio(b: unknown): Studio {
  const o = obj(b), p = obj(o.profile), ch = obj(o.checklist), st = obj(o.stats), c = obj(o.calls);
  return {
    profile: {
      name: str(p.name), bio: strN(p.bio), avatar: strN(p.avatar), banner: strN(p.banner), followers: num(p.followers), category: str(p.category),
      secondaryCategories: strs(p.secondaryCategories), primaryCta: strN(p.primaryCta), releaseStatus: str(p.releaseStatus),
    },
    links: list(o.links, link),
    checklist: { logo: bool(ch.logo), banner: bool(ch.banner), bio: bool(ch.bio), links: bool(ch.links), promo: bool(ch.promo) },
    stats: { d7: stat(st.d7), d28: stat(st.d28), saves: num(st.saves), followers: num(st.followers) },
    calls: { total: num(c.total), blowUpPct: numN(c.blowUpPct) },
    promos: promos(o.promos),
  };
}

export function perk(v: unknown): Perk | null {
  const o = obj(v), id = str(o.id);
  if (!id) return null;
  return {
    id, kind: oneOf(o.kind, ['code', 'discount', 'beta_invite'] as const, 'code'), title: str(o.title), description: strN(o.description),
    redeemUrl: strN(o.redeemUrl), endsAt: str(o.endsAt), stockLeft: numN(o.stockLeft), status: str(o.status),
  };
}
export const parseCreatorPerk = (b: unknown): { perk: Perk | null } => ({ perk: perk(obj(b).perk) });
export function parseMyPerks(b: unknown): { wallet: WalletItem[]; own: (Perk & { claims: number })[] } {
  const o = obj(b);
  return {
    wallet: list(o.wallet, (x) => {
      const p = perk(x), e = obj(x), c = obj(e.creator), h = str(c.handle);
      return p && h ? { ...p, creator: { handle: h, name: str(c.name, h), avatar: strN(c.avatar) }, claimedAt: str(e.claimedAt), code: strN(e.code) } : null;
    }),
    own: list(o.own, (x) => { const p = perk(x); return p ? { ...p, claims: num(obj(x).claims) } : null; }),
  };
}
export function parseClaimPerk(b: unknown): { ok: true; perk: Perk; code: string | null } {
  const o = obj(b), p = perk(o.perk);
  if (!p) throw new BadResponse('perk');
  return { ok: true, perk: p, code: strN(o.code) };
}

const PROMO_STATUS = ['draft', 'in_review', 'live', 'rejected', 'paused'] as const;
export function myPromo(v: unknown): MyPromo | null {
  const o = obj(v), id = str(o.id);
  if (!id) return null;
  const vid = isObj(o.video) && typeof o.video.mp4 === 'string' ? { mp4: o.video.mp4, poster: strN(o.video.poster), durationMs: num(o.video.durationMs) } : null;
  return {
    id, title: str(o.title), description: strN(o.description), lang: str(o.lang, 'en'), status: oneOf(o.status, PROMO_STATUS, 'draft'),
    ctaKind: strN(o.ctaKind), aiGenerated: bool(o.aiGenerated), rejectionNote: strN(o.rejectionNote), canFix: bool(o.canFix),
    video: vid, createdAt: str(o.createdAt), submittedAt: strN(o.submittedAt), liveAt: strN(o.liveAt),
  };
}
export function parseMyPromos(b: unknown): { quota: UploadQuota; promos: MyPromo[] } {
  const o = obj(b), q = obj(o.quota), limit = num(q.limit), used = num(q.used);
  return { quota: { used, limit, left: num(q.left, Math.max(0, limit - used)) }, promos: list(o.promos, myPromo) };
}

/* ---- activity ---- */
export function parseActivity(b: unknown): { items: ActivityItem[] } {
  return {
    items: list(obj(b).items, (x): ActivityItem | null => {
      const o = obj(x), at = str(o.at);
      if (o.kind === 'result') {
        const p = promo(o.promo), choice = oneOfN(o.choice, CHOICES);
        return p && choice ? { kind: 'result', at, outcome: str(o.outcome), choice, points: num(o.points), promo: p } : null;
      }
      if (o.kind === 'new_promo') { const p = promo(o.promo); return p ? { kind: 'new_promo', at, promo: p } : null; }
      if (o.kind === 'week_followers' || o.kind === 'week_saves' || o.kind === 'week_calls') return { kind: o.kind, at, n: num(o.n) };
      return null;
    }),
  };
}

/* ---- chain race ---- */
const LINK_STATES = ['live', 'wait', 'fade'] as const;
const MEMBER = ['pending', 'counted', 'review'] as const;
const gap = (v: unknown) => (isObj(v) && typeof v.name === 'string' ? { name: v.name, gap: num(v.gap) } : null);

/**
 * GET /v1/me/chain. Without a usable chain (no id) the answer means "no chain yet" (chain: null). With one, the parts
 * the chain screens read without a check (drawing, seats) always exist, with empty defaults.
 */
export function parseMyChain(b: unknown): MyChain {
  const o = obj(b), c = obj(o.chain);
  // "No chain" is the server saying chain: null. Anything else without a chain id is a broken answer: the error view,
  // never the "start a chain" field (UI review 1.1.2, PV-16).
  if (o.chain !== null && !str(c.id)) throw new BadResponse('chain');
  const requests = list(o.requests, (x) => { const e = obj(x), id = str(e.id); return id ? { id, handle: str(e.handle), display_name: str(e.display_name), created_at: str(e.created_at) } : null; });
  const season = isObj(o.season) && typeof o.season.id === 'string'
    ? clean({ id: o.season.id, days: num(o.season.days), target: num(o.season.target), startsAt: o.season.startsAt === null ? null : strU(o.season.startsAt), endsAt: o.season.endsAt === null ? null : strU(o.season.endsAt) })
    : undefined;
  if (!str(c.id)) return clean({ chain: null, season, requests: Array.isArray(o.requests) ? requests : undefined });
  const tier = obj(c.tier), me = obj(o.me), seats = obj(o.seats), br = obj(o.branch), d = obj(o.drawing), body = obj(d.body), race = obj(o.race);
  return clean({
    chain: { id: str(c.id), name: str(c.name), owner: bool(c.owner), members: num(c.members), counted: num(c.counted), live: num(c.live), rank: num(c.rank), tier: { reached: num(tier.reached), next: numN(tier.next) } },
    me: isObj(o.me) ? { status: oneOf(me.status, MEMBER, 'pending'), live: bool(me.live), memberNo: numN(me.memberNo), depth: num(me.depth) } : undefined,
    seats: {
      total: num(seats.total), free: num(seats.free),
      open: list(seats.open, (x) => { const e = obj(x), code = str(e.code); return code ? { code, expiresAt: str(e.expiresAt), url: str(e.url) } : null; }),
      people: list(seats.people, (x) => {
        const e = obj(x), h = str(e.handle);
        return h ? { handle: h, name: str(e.name, h), status: oneOf(e.status, MEMBER, 'pending'), live: bool(e.live), joinedAt: str(e.joinedAt), calls: num(e.calls), lastCallAt: strN(e.lastCallAt) } : null;
      }),
    },
    branch: { members: num(br.members), live: num(br.live) },
    drawing: {
      members: num(d.members),
      near: list(d.near, (x) => { const e = obj(x), s = oneOfN(e.state, LINK_STATES); return s ? clean({ state: s, me: boolU(e.me) }) : null; }),
      you: { index: num(obj(d.you).index) }, body: { count: num(body.count), live: num(body.live), wait: num(body.wait), fade: num(body.fade) },
      live: num(d.live), nextMark: numN(d.nextMark),
    },
    lately: list(o.lately, (x) => {
      const e = obj(x), h = str(e.handle), kind = oneOfN(e.kind, ['joined', 'counted'] as const);
      return h && kind ? { handle: h, name: str(e.name, h), kind, at: str(e.at), via: strN(e.via) } : null;
    }),
    race: isObj(o.race) ? { ahead: gap(race.ahead), behind: gap(race.behind), chains: num(race.chains), total: num(race.total) } : undefined,
    season, requests: Array.isArray(o.requests) ? requests : undefined,
  });
}

export function parseChainTree(b: unknown): ChainTree {
  const o = obj(b);
  const node = (x: unknown) => {
    const e = obj(x), id = str(e.id);
    return id ? { id, name: str(e.name), depth: num(e.depth), status: str(e.status), live: bool(e.live), lastCallAt: strN(e.lastCallAt) } : null;
  };
  const r = node(o.root);
  return {
    root: r ? { id: r.id, name: r.name, depth: r.depth, status: r.status, live: r.live } : null,
    nodes: list(o.nodes, node),
    edges: list(o.edges, (x) => { const e = obj(x); return typeof e.from === 'string' && typeof e.to === 'string' ? { from: e.from, to: e.to } : null; }),
    truncated: bool(o.truncated),
  };
}

export function parseChainBoard(b: unknown): ChainBoard {
  const o = obj(b);
  return {
    finish: num(o.finish, 1000),
    chains: list(o.chains, (x) => {
      const e = obj(x), id = str(e.id);
      return id ? { id, rank: num(e.rank), name: str(e.name), flag: strN(e.flag), members: num(e.members), live: num(e.live), gapAhead: num(e.gapAhead) } : null;
    }),
  };
}

export function parseInvite(b: unknown): { invite: ChainInvite } {
  const o = obj(obj(b).invite), code = str(o.code);
  if (!code) throw new BadResponse('invite');
  return { invite: { code, open: bool(o.open), expiresAt: str(o.expiresAt), chain: str(o.chain), inviter: str(o.inviter), inviterHandle: str(o.inviterHandle), live: num(o.live) } };
}
export function parseChainInvite(b: unknown): { ok: true; invite: { code: string; expiresAt: string; url: string } } {
  const o = obj(obj(b).invite), url = str(o.url);
  if (!url) throw new BadResponse('chain invite');
  return { ok: true, invite: { code: str(o.code), expiresAt: str(o.expiresAt), url } };
}

/* ---- small answers of actions ---- */
export function parseVote(b: unknown): { ok: true; call: Call } {
  const c = call(obj(b).call);
  if (!c) throw new BadResponse('call');
  return { ok: true, call: c };
}
export function parseFollow(b: unknown): { ok: true; following: boolean; followers: number | null } {
  const o = obj(b);
  return { ok: true, following: bool(o.following), followers: numN(o.followers) };
}
export function parseHandle(b: unknown): { available: boolean; reason: string | null } {
  const o = obj(b);
  return { available: bool(o.available), reason: strN(o.reason) };
}
/** An answer whose only use is "it worked" plus one id: the id must be there. */
export function withId(what: string) {
  return (b: unknown): { ok: true; id: string } => {
    const id = str(obj(b).id);
    if (!id) throw new BadResponse(what);
    return { ok: true, id };
  };
}
/** The profile exists once the answer is 2xx: a broken body must not make it look failed (a retry would get 409). */
export function parseOnboarding(b: unknown): { ok: true; handle: string } {
  return { ok: true, handle: str(obj(b).handle) };
}
export function parseStartChain(b: unknown): { ok: true; chain: { id: string; name: string } } {
  const c = obj(obj(b).chain);
  return { ok: true, chain: { id: str(c.id), name: str(c.name) } };
}
export const parseOk = (_b: unknown): { ok: true } => ({ ok: true });
export function parseLinks(b: unknown): { ok: true; links: Link[] } { return { ok: true, links: list(obj(b).links, link) }; }
export function parseUploaded(b: unknown): { ok: true; url: string } {
  const url = str(obj(b).url);
  if (!url) throw new BadResponse('upload');
  return { ok: true, url };
}
export function parseDuel(b: unknown): { ok: true; counted: boolean } { return { ok: true, counted: bool(obj(b).counted) }; }
export function parseSubmit(b: unknown): { ok: true; status: string } { return { ok: true, status: str(obj(b).status, 'in_review') }; }

/* ---- feedback ---- */
const FB_CATS = ['idea', 'bug', 'question', 'complaint'] as const;
const FB_STATUS = ['new', 'read', 'answered', 'closed'] as const;
export function fbItem(v: unknown): FbItem | null {
  const o = obj(v), id = str(o.id), text = str(o.text);
  if (!id) return null;
  return {
    id, category: oneOf(o.category, FB_CATS, 'idea'), text, status: oneOf(o.status, FB_STATUS, 'new'), createdAt: str(o.createdAt),
    reply: strN(o.reply), repliedAt: strN(o.repliedAt), replySeen: bool(o.replySeen),
  };
}
export function parseFbMine(b: unknown): { items: FbItem[]; unseen: number } {
  const o = obj(b);
  return { items: list(o.items, fbItem), unseen: num(o.unseen) };
}
/** The message is stored once the answer is 2xx: without a readable item the screen reloads the list instead. */
export function parseFbSend(b: unknown): { ok: true; item: FbItem | null } {
  return { ok: true, item: fbItem(obj(b).item) };
}

/**
 * The body of a response as JSON, or undefined: an empty body, an HTML error page or any other text is not JSON.
 * The parsers above then give their defaults.
 */
export function readJson(text: string | null | undefined): unknown {
  if (typeof text !== 'string' || !text.trim()) return undefined;
  try { return JSON.parse(text); } catch { return undefined; }
}

/** Error code and message from a failed answer of any shape. */
export function errorOf(body: unknown): { code: string; message: string } {
  const e = obj(obj(body).error);
  return { code: str(e.code) || 'error', message: str(e.message) || 'Request failed' };
}
