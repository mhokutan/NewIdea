// Zincir Yarışı (chain race), first version. Founder 2026-12-08: "tamam bunu promovote a yapalim".
// Design and rules: docs/ZINCIR-YARISI-TASARIM.md. Everything here is behind the CHAINS_ON switch ("1" turns it on);
// with the switch off every route answers 404 and the hourly count does nothing.
//
// Rules in this file:
// * Every member has SEATS seats. A seat is taken by an open invite (48 hours) or by a member it brought in who is
//   counted, or who joined less than PENDING_DAYS days ago. An unused invite frees its seat by itself.
// * A member counts after 3 calls on 2 different UTC days since joining, with an account at least 3 days old.
//   A counted member is live while they made a call in the last 7 days. Only live members count for the race.
// * Creators can start a chain and invite, but never count (creators cannot make calls).
// * Someone who joins without an invite starts a chain or asks to join one; the chain owner accepts with a free seat.
// * Nobody is ever deleted for suspected cheating: a suspicious member is set to "review" and leaves the count.
// * No money, no purchase, no reward tied to whether a call was right.
// * Cheat guards: a salted device hash per member (same device twice in one chain goes to review), all seats filled
//   within 10 minutes goes to review, and herd calls (more than HERD_LIMIT members of one chain calling the same promo
//   in the same UTC hour) never count toward joining and flag the chain once.
import { NOT_PERSON } from "./real-users.js";

export const SEATS = 5;
export const INVITE_HOURS = 48;
export const PENDING_DAYS = 7;
export const LIVE_DAYS = 7;
export const TIERS = [100, 1000, 10000, 100000, 1000000];
const COUNT_CALLS = 3, COUNT_DAYS = 2, ACCOUNT_DAYS = 3;
export const HERD_LIMIT = 10;
export const TREE_MAX = 500;
// A member under a cheat check is shown to others as still waiting (no public shaming; expert review 2026-12-08).
// Only the person themselves and the admin page see "review".
const shownStatus = (status) => (status === "review" ? "pending" : status);

export const LINKS_ALL = 40; // up to this many members every link is one member
export const NEAR_MAX = 22;  // above it: my neighbourhood one to one, the rest summed up as the body
// Season 1 (founder 2026-12-08, "Altısı da önerin gibi"): 90 days, the first chain to 1,000 live members wins.
// Rewards are badges and the wall only; one million stays the legend goal.
export const SEASON = { id: "s1", days: 90, target: 1000 };
// Season dates come from the Worker var CHAIN_SEASON_START (YYYY-MM-DD, set on release day, docs/YAYIN-GUNU.md);
// without it the season has no dates yet and nothing counts down.
export function seasonOf(env) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(env.CHAIN_SEASON_START || ""));
  const start = m ? Date.parse(`${m[1]}-${m[2]}-${m[3]}T00:00:00Z`) : NaN;
  if (!Number.isFinite(start)) return { ...SEASON, startsAt: null, endsAt: null };
  return { ...SEASON, startsAt: iso(start), endsAt: iso(start + SEASON.days * 864e5) };
}

// The chain for drawing (design studio handoff, docs/tasarim/promovote/TESLIM.md section 6, direction 1).
// Status per member: live (counted, called in 7 days), wait (joined, not counted yet), fade (counted but quiet, or
// being checked). Up to LINKS_ALL members `near` holds everyone in order (counted first by counting order, then by
// join time). Above it `near` holds me and my branch (at most NEAR_MAX, me first) and `body` sums up everyone else,
// so the screen can draw small links of `unit` members each. The rows are chain members in chain order;
// `branchIds` are the profile ids below me, nearest first.
export function chainDrawing(rows, meId, branchIds = []) {
  const st = (r) => (r.status === "counted" ? (r.live ? "live" : "fade") : "wait"); // "review" looks like waiting
  const link = (r) => (r.profile_id === meId ? { state: st(r), me: true } : { state: st(r) });
  if (rows.length <= LINKS_ALL) {
    const near = rows.map(link);
    return { members: rows.length, near, you: { index: near.findIndex((x) => x.me) }, body: { count: 0, live: 0, wait: 0, fade: 0 } };
  }
  const byId = new Map(rows.map((r) => [r.profile_id, r]));
  const nearIds = [meId, ...branchIds].filter((id) => byId.has(id)).slice(0, NEAR_MAX), inNear = new Set(nearIds);
  const body = { count: 0, live: 0, wait: 0, fade: 0 };
  for (const r of rows) if (!inNear.has(r.profile_id)) { body.count++; body[st(r)]++; }
  const near = nearIds.map((id) => link(byId.get(id)));
  return { members: rows.length, near, you: { index: near.findIndex((x) => x.me) }, body };
}
const DEVICE_RE = /^[a-f0-9-]{16,64}$/i;

// Salted hash of the device id; the raw id is never stored. Without a valid id there is no hash (no check).
async function deviceHash(env, id) {
  if (typeof id !== "string" || !DEVICE_RE.test(id)) return null;
  const salt = env.CHAIN_DEVICE_SALT || env.BETTER_AUTH_SECRET || "";
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`chain:${salt}:${id.toLowerCase()}`));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}
// Funnel events in app_events (one per person per day per name), read by the admin page.
async function ev(db, name, profileId) {
  try { await db.prepare("insert or ignore into app_events (name, viewer_key, day) values (?, ?, ?)").bind(name, `p:${profileId}`, new Date().toISOString().slice(0, 10)).run(); } catch { /* table missing in tests */ }
}

function iso(ms) { return new Date(ms).toISOString(); }
const on = (c) => c.env.CHAINS_ON === "1";
// The race as this viewer sees it: on for everyone with CHAINS_ON, and for the review account (REVIEW_EMAIL) even
// while it is off (Apple 2.3.1, the reviewer sees what the notes describe).
// Owner preview (CEO and founder 2026-12-13): Worker secret CHAINS_PREVIEW_USER_IDS, comma separated user ids (never
// emails), opens the race for those accounts only while CHAINS_ON is off. Their chains are is_test like the reviewer's,
// so nothing of the preview reaches the public leaderboard.
export function previewIds(env) {
  return String(env.CHAINS_PREVIEW_USER_IDS || "").split(",").map((x) => x.trim()).filter(Boolean);
}
export function isPreviewViewer(env, v) {
  if (!v?.user) return false;
  if (env.REVIEW_EMAIL && v.user.email === env.REVIEW_EMAIL) return true;
  return !!v.user.id && previewIds(env).includes(v.user.id);
}
async function raceOpenFor(c, viewer) {
  if (on(c)) return true;
  if (!c.env.REVIEW_EMAIL && !previewIds(c.env).length) return false;
  const v = await viewer(c).catch(() => null);
  return isPreviewViewer(c.env, v);
}
// Invite codes: 10 characters from an alphabet without look alike letters.
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function code() {
  const b = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(b, (x) => ALPHA[x % ALPHA.length]).join("");
}
const NAME_OK = (s) => typeof s === "string" && s.trim().length >= 2 && s.trim().length <= 40 && !/[<>]/.test(s);
// Chain names may not pose as PromoVote staff (same rule as display names) and may not carry links.
const STAFF_NAME = /\b(promo ?vote|admin(istrator)?|moderator|official support|support team|trust (and|&) safety)\b/i;
// A short list of slurs and obscene words in the app languages (en, es, tr, pt, de, fr). Reports and the moderator
// rename cover the rest; this only stops the obvious ones at the door.
const BAD_WORDS = /(fuck|shit|cunt|nigg|fag|whore|slut|bitch|rape|nazi|hitler|puta|puto|mierda|pendej|maric|orospu|sik|amk|amcık|piç|yarra|göt|caralh|porra|buceta|viado|fotze|hure|schlampe|wichser|neger|putain|salope|connard|encul|pédé)/i;
const NAME_CLEAN = (s) => !STAFF_NAME.test(s) && !BAD_WORDS.test(s.replace(/[\s._-]+/g, "")) && !/(https?:|www\.|\.(com|net|org|io|app)\b)/i.test(s);

export function tierOf(live) {
  const reached = TIERS.filter((t) => live >= t);
  const next = TIERS.find((t) => live < t) || null;
  return { reached: reached.at(-1) || 0, next };
}

// Seats of one member right now.
async function seatsOf(db, profileId, nowMs = Date.now()) {
  const t = iso(nowMs), pendingSince = iso(nowMs - PENDING_DAYS * 864e5);
  const [invites, members] = await db.batch([
    db.prepare("select code, created_at, expires_at from chain_invites where inviter_profile_id = ? and used_by is null and revoked_at is null and expires_at > ? order by created_at").bind(profileId, t),
    db.prepare(`select m.profile_id, p.handle, p.display_name, m.status, m.live, m.joined_at, m.counted_at, m.last_call_at,
      (select count(*) from calls ca where ca.scout_profile_id = m.profile_id and ca.created_at >= m.joined_at) as calls from chain_members m join profiles p on p.id = m.profile_id
      where m.inviter_profile_id = ? and (m.status = 'counted' or m.joined_at > ?) order by m.joined_at`).bind(profileId, pendingSince),
  ]);
  const open = invites.results, people = members.results;
  return { used: open.length + people.length, free: Math.max(0, SEATS - open.length - people.length), open, people };
}

// Free seat test inside an INSERT, so two parallel requests can never go past SEATS (code review 2026-12-08).
const SEAT_FREE = `(select count(*) from chain_invites where inviter_profile_id = ?3 and used_by is null and revoked_at is null and expires_at > ?5)
  + (select count(*) from chain_members where inviter_profile_id = ?3 and (status = 'counted' or joined_at > ?6)) < ${SEATS}`;

async function memberOf(db, profileId) {
  return db.prepare("select m.*, c.name as chain_name, c.owner_profile_id, c.status as chain_status from chain_members m join chains c on c.id = m.chain_id where m.profile_id = ?").bind(profileId).first();
}

// Live, counted and all members per chain, straight from chain_members (the hourly job keeps it fresh).
async function chainTotals(db, chainId) {
  return db.prepare("select count(*) as members, sum(status = 'counted') as counted, sum(status = 'counted' and live = 1) as live from chain_members where chain_id = ?").bind(chainId).first();
}

// How many people came in below a member (their branch), and how many of them are live.
async function branchOf(db, profileId) {
  return db.prepare(
    `with recursive t(id, d) as (select profile_id, 1 from chain_members where inviter_profile_id = ?
       union all select m.profile_id, t.d + 1 from chain_members m join t on m.inviter_profile_id = t.id where t.d < 50)
     select count(*) as members, coalesce(sum(m.status = 'counted' and m.live = 1), 0) as live from t join chain_members m on m.profile_id = t.id`,
  ).bind(profileId).first();
}

export function mountChains(app, { viewer, requireProfile, fail, adminOk }) {
  // The switch: with CHAINS_ON off, nothing of the race exists.
  // App review (Apple 2.3.1, no hidden features): while the switch is off the race is still open for the review
  // account only (REVIEW_EMAIL), so the reviewer sees the screens the notes describe.
  const gate = async (c, next) => {
    if (await raceOpenFor(c, viewer)) return next();
    return fail(c, 404, "not_found", "Not found.");
  };
  for (const p of ["/v1/chains/*", "/v1/chains", "/v1/invites/*", "/v1/me/chain", "/v1/me/chain/*"]) app.use(p, gate);

  // App switches (1.1.0). chainRace: the race is open for this viewer. chainIntro: the one time intro popup may open;
  // it has its own Worker var CHAIN_INTRO_ON ("1" on, default off) so it can stay off during app review even with
  // the race on, and it is never on while the race is off. seasonEndsAt: the profile note's "7 days left".
  // Guests get the same answer as everyone (the popup shows to guests too). Never cached: the switches change live.
  app.get("/v1/app/flags", async (c) => {
    const race = await raceOpenFor(c, viewer);
    c.header("Cache-Control", "no-store");
    return c.json({ chainRace: race, chainIntro: race && c.env.CHAIN_INTRO_ON === "1", seasonEndsAt: race ? seasonOf(c.env).endsAt : null });
  });

  // Start a chain. Scouts and creators can; one chain per person, and a member of a chain cannot start another.
  app.post("/v1/chains", async (c) => {
    const [v, err] = await requireProfile(c);
    if (err) return err;
    const db = c.env.DB;
    const b = await c.req.json().catch(() => ({}));
    if (!NAME_OK(b.name)) return fail(c, 400, "bad_name", "Pick a chain name of 2 to 40 characters.");
    if (!NAME_CLEAN(b.name)) return fail(c, 400, "reserved_name", "Chain names cannot use PromoVote, staff words or links.");
    if (await memberOf(db, v.profile.id)) return fail(c, 409, "already_in_chain", "You are already in a chain.");
    const id = crypto.randomUUID();
    // A creator's own chain carries the creator as its flag (expert review 2026-12-08); scouts may name a creator.
    let flag = v.profile.type === "creator" ? { id: v.profile.id } : null;
    if (!flag && typeof b.flagHandle === "string" && b.flagHandle) {
      flag = await db.prepare("select id from profiles where handle = ? and type = 'creator' and status = 'active'").bind(b.flagHandle.toLowerCase()).first();
      if (!flag) return fail(c, 404, "flag_not_found", "That creator was not found.");
    }
    try {
      await db.batch([
        db.prepare("insert into chains (id, name, owner_profile_id, flag_profile_id, is_test) values (?, ?, ?, ?, ?)").bind(id, b.name.trim(), v.profile.id, flag?.id || null, (c.env.REVIEW_EMAIL && v.user?.email === c.env.REVIEW_EMAIL) || (!on(c) && isPreviewViewer(c.env, v)) ? 1 : 0),
        db.prepare("insert into chain_members (profile_id, chain_id, depth, status, member_no, device_hash) values (?, ?, 0, 'pending', null, ?)").bind(v.profile.id, id, await deviceHash(c.env, b.deviceId)),
      ]);
    } catch {
      return fail(c, 409, "already_in_chain", "You are already in a chain.");
    }
    await ev(db, "chain_start", v.profile.id);
    return c.json({ ok: true, chain: { id, name: b.name.trim() } }, 201);
  });

  // Make an invite link for a free seat.
  app.post("/v1/chains/invites", async (c) => {
    const [v, err] = await requireProfile(c);
    if (err) return err;
    const db = c.env.DB;
    const m = await memberOf(db, v.profile.id);
    if (!m) return fail(c, 409, "no_chain", "Start or join a chain first.");
    if (m.status === "review") return fail(c, 403, "in_review", "Your seats are paused while we check your branch.");
    const seats = await seatsOf(db, v.profile.id);
    if (!seats.free) return fail(c, 409, "no_free_seat", "All your seats are taken.");
    const now = Date.now(), k = code(), exp = iso(now + INVITE_HOURS * 3600e3);
    const ins = await db.prepare(`insert into chain_invites (code, chain_id, inviter_profile_id, expires_at) select ?1, ?2, ?3, ?4 where ${SEAT_FREE}`)
      .bind(k, m.chain_id, v.profile.id, exp, iso(now), iso(now - PENDING_DAYS * 864e5)).run();
    if (!ins.meta.changes) return fail(c, 409, "no_free_seat", "All your seats are taken.");
    await ev(db, "chain_invite", v.profile.id);
    return c.json({ ok: true, invite: { code: k, expiresAt: exp, url: `https://promovote.com/z/${k}` } }, 201);
  });

  // Take an invite back before it is used; the seat is free again.
  app.delete("/v1/chains/invites/:code", async (c) => {
    const [v, err] = await requireProfile(c);
    if (err) return err;
    const r = await c.env.DB.prepare("update chain_invites set revoked_at = ? where code = ? and inviter_profile_id = ? and used_by is null and revoked_at is null")
      .bind(iso(Date.now()), c.req.param("code"), v.profile.id).run();
    return r.meta.changes ? c.json({ ok: true }) : fail(c, 404, "not_found", "Invite not found.");
  });

  // Public look at an invite (the invite page shows the chain and who invites).
  app.get("/v1/invites/:code", async (c) => {
    const r = await c.env.DB.prepare(
      `select i.code, i.chain_id, i.expires_at, i.used_by, i.revoked_at, c.name as chain, p.display_name as inviter, p.handle as inviter_handle
       from chain_invites i join chains c on c.id = i.chain_id join profiles p on p.id = i.inviter_profile_id and p.status = 'active' where i.code = ?`,
    ).bind(String(c.req.param("code") || "").toUpperCase()).first();
    if (!r) return fail(c, 404, "not_found", "Invite not found.");
    const open = !r.used_by && !r.revoked_at && r.expires_at > iso(Date.now());
    const totals = await chainTotals(c.env.DB, r.chain_id);
    // Funnel: was the invite link opened at all (once per code per day; no person, no IP).
    try { await c.env.DB.prepare("insert or ignore into app_events (name, viewer_key, day) values ('chain_invite_open', ?, ?)").bind(`i:${r.code}`, new Date().toISOString().slice(0, 10)).run(); } catch { /* table missing in tests */ }
    c.header("Cache-Control", "no-store");
    return c.json({ invite: { code: r.code, open, expiresAt: r.expires_at, chain: r.chain, inviter: r.inviter, inviterHandle: r.inviter_handle, live: totals?.live || 0 } });
  });

  // Accept an invite: join the chain below the inviter. Scouts only (creators never count).
  app.post("/v1/invites/:code/accept", async (c) => {
    const [v, err] = await requireProfile(c, "scout");
    if (err) return err;
    const db = c.env.DB;
    if (await memberOf(db, v.profile.id)) return fail(c, 409, "already_in_chain", "You are already in a chain.");
    const t = iso(Date.now());
    const inv = await db.prepare("select i.* from chain_invites i join profiles p on p.id = i.inviter_profile_id and p.status = 'active' where i.code = ? and i.used_by is null and i.revoked_at is null and i.expires_at > ?").bind(String(c.req.param("code") || "").toUpperCase(), t).first();
    if (!inv) return fail(c, 410, "invite_closed", "This invite was used, taken back or ran out.");
    if (inv.inviter_profile_id === v.profile.id) return fail(c, 400, "own_invite", "You cannot use your own invite.");
    const parent = await memberOf(db, inv.inviter_profile_id);
    const b = await c.req.json().catch(() => ({}));
    const dh = await deviceHash(c.env, b.deviceId);
    if (!dh) return fail(c, 400, "device_required", "Update the app to take a seat.");
    // The member row is written only if this very request won the invite (parallel accepts get 409, no extra seat).
    const used = await db.batch([
      db.prepare("update chain_invites set used_by = ?, used_at = ? where code = ? and used_by is null").bind(v.profile.id, t, inv.code),
      db.prepare(`insert or ignore into chain_members (profile_id, chain_id, inviter_profile_id, depth, device_hash)
        select ?1, ?2, ?3, ?4, ?5 where exists (select 1 from chain_invites where code = ?6 and used_by = ?1)`).bind(v.profile.id, inv.chain_id, inv.inviter_profile_id, (parent?.depth ?? 0) + 1, dh, inv.code),
    ]);
    if (used[0].meta.changes && !used[1].meta.changes) {
      // Won the invite but could not join (joined another chain a moment ago): give the seat back.
      await db.prepare("update chain_invites set used_by = null, used_at = null where code = ? and used_by = ?").bind(inv.code, v.profile.id).run();
    }
    if (!used[0].meta.changes || !used[1].meta.changes) return fail(c, 409, "invite_closed", "This invite was just used.");
    await ev(db, "chain_join", v.profile.id);
    await flagSameDevice(db, v.profile.id, inv.chain_id, dh);
    await flagFastBranch(db, inv.inviter_profile_id, inv.chain_id);
    return c.json({ ok: true, chain: { id: inv.chain_id } }, 201);
  });

  // Ask to join a chain without an invite. The chain owner accepts if they have a free seat.
  app.post("/v1/chains/:id/requests", async (c) => {
    const [v, err] = await requireProfile(c, "scout");
    if (err) return err;
    const db = c.env.DB;
    if (await memberOf(db, v.profile.id)) return fail(c, 409, "already_in_chain", "You are already in a chain.");
    const chain = await db.prepare("select id from chains where id = ? and status = 'active'").bind(c.req.param("id")).first();
    if (!chain) return fail(c, 404, "not_found", "Chain not found.");
    const b = await c.req.json().catch(() => ({}));
    const dh = await deviceHash(c.env, b.deviceId);
    if (!dh) return fail(c, 400, "device_required", "Update the app to ask for a seat.");
    await db.prepare("insert or ignore into chain_requests (id, chain_id, profile_id, device_hash) values (?, ?, ?, ?)").bind(crypto.randomUUID(), chain.id, v.profile.id, dh).run();
    await ev(db, "chain_request", v.profile.id);
    return c.json({ ok: true }, 201);
  });
  app.post("/v1/chains/requests/:id/:answer", async (c) => {
    const [v, err] = await requireProfile(c);
    if (err) return err;
    const db = c.env.DB, answer = c.req.param("answer");
    if (!["accept", "decline"].includes(answer)) return fail(c, 400, "bad_answer", "Accept or decline.");
    const req = await db.prepare("select r.*, c.owner_profile_id, p.status as person from chain_requests r join chains c on c.id = r.chain_id join profiles p on p.id = r.profile_id where r.id = ? and r.status = 'pending'").bind(c.req.param("id")).first();
    if (!req || req.owner_profile_id !== v.profile.id) return fail(c, 404, "not_found", "Request not found.");
    const t = iso(Date.now());
    if (answer === "decline") {
      await db.prepare("update chain_requests set status = 'declined', decided_at = ? where id = ?").bind(t, req.id).run();
      return c.json({ ok: true });
    }
    // Someone who is leaving (or suspended) takes no seat; the request waits in case they come back.
    if (req.person !== "active") return fail(c, 404, "not_found", "Request not found.");
    if (!(await seatsOf(db, v.profile.id)).free) return fail(c, 409, "no_free_seat", "All your seats are taken.");
    if (await memberOf(db, req.profile_id)) {
      await db.prepare("update chain_requests set status = 'declined', decided_at = ? where id = ?").bind(t, req.id).run();
      return fail(c, 409, "already_in_chain", "This person already joined a chain.");
    }
    const now = Date.now();
    const ins = await db.prepare(`insert or ignore into chain_members (profile_id, chain_id, inviter_profile_id, depth, device_hash)
      select ?1, ?2, ?3, 1, ?4 where ${SEAT_FREE}`).bind(req.profile_id, req.chain_id, v.profile.id, req.device_hash || null, iso(now), iso(now - PENDING_DAYS * 864e5)).run();
    if (!ins.meta.changes) return fail(c, 409, "no_free_seat", "All your seats are taken.");
    await db.prepare("update chain_requests set status = 'accepted', decided_at = ? where id = ?").bind(t, req.id).run();
    await flagSameDevice(db, req.profile_id, req.chain_id, req.device_hash || null);
    await flagFastBranch(db, v.profile.id, req.chain_id);
    return c.json({ ok: true });
  });

  // My chain: the chain, its count and tier, my seats, my branch, my rank, open join requests (owner).
  app.get("/v1/me/chain", async (c) => {
    const [v, err] = await requireProfile(c);
    if (err) return err;
    const db = c.env.DB;
    const m = await memberOf(db, v.profile.id);
    c.header("Cache-Control", "no-store");
    if (!m) return c.json({ chain: null, seats: SEATS });
    const [totals, seats, branch, rank] = await Promise.all([
      chainTotals(db, m.chain_id), seatsOf(db, v.profile.id), branchOf(db, v.profile.id),
      db.prepare(`select count(*) + 1 as rank from (select chain_id, sum(status = 'counted' and live = 1) as live from chain_members where chain_id in (select id from chains where is_test = 0) group by chain_id)
        where live > (select coalesce(sum(status = 'counted' and live = 1), 0) from chain_members where chain_id = ?)`).bind(m.chain_id).first(),
    ]);
    const requests = m.owner_profile_id === v.profile.id
      ? (await db.prepare("select r.id, p.handle, p.display_name, r.created_at from chain_requests r join profiles p on p.id = r.profile_id and p.status = 'active' where r.chain_id = ? and r.status = 'pending' order by r.created_at limit 20").bind(m.chain_id).all()).results
      : [];
    const live = totals?.live || 0;
    const [order, nearQ, lately, board] = await db.batch([
      db.prepare("select profile_id, status, live from chain_members where chain_id = ? order by member_no is null, member_no, joined_at, profile_id").bind(m.chain_id),
      db.prepare(
        `with recursive t(id, d) as (select profile_id, 1 from chain_members where inviter_profile_id = ?1
           union all select m.profile_id, t.d + 1 from chain_members m join t on m.inviter_profile_id = t.id where t.d < 50)
         select t.id from t join chain_members m on m.profile_id = t.id order by t.d, m.joined_at limit ${NEAR_MAX}`,
      ).bind(v.profile.id),
      // Lately in my branch: who joined and who started to count below me, newest first.
      db.prepare(
        `with recursive t(id, d) as (select profile_id, 1 from chain_members where inviter_profile_id = ?1
           union all select m.profile_id, t.d + 1 from chain_members m join t on m.inviter_profile_id = t.id where t.d < 50)
         select * from (
           select p.handle, p.display_name as name, 'joined' as kind, m.joined_at as at, ip.handle as via from t join chain_members m on m.profile_id = t.id join profiles p on p.id = t.id left join profiles ip on ip.id = m.inviter_profile_id
           union all
           select p.handle, p.display_name, 'counted', m.counted_at, ip.handle from t join chain_members m on m.profile_id = t.id join profiles p on p.id = t.id left join profiles ip on ip.id = m.inviter_profile_id where m.counted_at is not null)
         order by at desc limit 10`,
      ).bind(v.profile.id),
      db.prepare(`select c.id, c.name, coalesce(sum(m.status = 'counted' and m.live = 1), 0) as live from chains c left join chain_members m on m.chain_id = c.id
        where c.status = 'active' and (c.is_test = 0 or c.id = ?1) group by c.id order by live desc, count(m.profile_id) desc, c.created_at limit 500`).bind(m.chain_id),
    ]);
    const idx = board.results.findIndex((r) => r.id === m.chain_id);
    // Mac retest R8e: a chain that is not in the race (closed) has no rank; "Rank 1 of 3" came from rank?.rank || 1.
    // The total counts every chain in the race, not only the 500 rows of the board (a rank of 620 "of 500" was wrong).
    const inRace = m.chain_status === "active";
    const total = inRace ? ((await db.prepare("select count(*) as n from chains where status = 'active' and (is_test = 0 or id = ?)").bind(m.chain_id).first())?.n || board.results.length) : board.results.length;
    const near = (r) => (r ? { name: r.name, gap: Math.abs(r.live - live) } : null);
    return c.json({
      chain: { id: m.chain_id, name: m.chain_name, owner: m.owner_profile_id === v.profile.id, members: totals?.members || 0, counted: totals?.counted || 0, live, tier: tierOf(live), rank: inRace ? rank?.rank || 1 : null },
      me: { status: m.status, live: !!m.live, memberNo: m.member_no, depth: m.depth, countsFrom: { calls: COUNT_CALLS, days: COUNT_DAYS } },
      seats: { total: SEATS, free: seats.free, open: seats.open.map((i) => ({ code: i.code, expiresAt: i.expires_at, url: `https://promovote.com/z/${i.code}` })), people: seats.people.map((p) => ({ handle: p.handle, name: p.display_name, status: shownStatus(p.status), live: !!p.live, joinedAt: p.joined_at, calls: Math.min(p.calls, COUNT_CALLS), lastCallAt: p.last_call_at })) },
      branch: { members: branch?.members || 0, live: branch?.live || 0 },
      drawing: { ...chainDrawing(order.results, v.profile.id, nearQ.results.map((r) => r.id)), live, nextMark: tierOf(live).next },
      season: seasonOf(c.env),
      lately: lately.results.map((r) => ({ handle: r.handle, name: r.name, kind: r.kind, at: r.at, via: r.via === v.profile.handle ? "you" : r.via })),
      // Off the 500 row board (idx -1) there are no known neighbours: both null, never the leader as "behind" (audit
      // 2026-12-16, P5); the app then says nothing instead of "You lead the race".
      race: { ahead: idx > 0 ? near(board.results[idx - 1]) : null, behind: idx >= 0 ? near(board.results[idx + 1]) : null, chains: board.results.length, total },
      requests,
    });
  });

  // My branch as a drawing: nodes and edges (me at the root, everyone who came in below me), at most TREE_MAX nodes,
  // nearest first. Handles are the ids; names come from public profiles. Pending and review people show as such.
  app.get("/v1/me/chain/tree", async (c) => {
    const [v, err] = await requireProfile(c);
    if (err) return err;
    const db = c.env.DB;
    const m = await memberOf(db, v.profile.id);
    c.header("Cache-Control", "no-store");
    if (!m) return c.json({ root: null, nodes: [], edges: [], truncated: false });
    const { results } = await db.prepare(
      `with recursive t(id, parent, d) as (select profile_id, inviter_profile_id, 1 from chain_members where inviter_profile_id = ?1
         union all select m.profile_id, m.inviter_profile_id, t.d + 1 from chain_members m join t on m.inviter_profile_id = t.id where t.d < 50)
       select t.id, t.parent, t.d, p.handle, p.display_name, m.status, m.live, m.member_no, m.joined_at, m.last_call_at
       from t join chain_members m on m.profile_id = t.id join profiles p on p.id = t.id order by t.d, m.joined_at limit ?2`,
    ).bind(v.profile.id, TREE_MAX + 1).all();
    const truncated = results.length > TREE_MAX;
    const rows = results.slice(0, TREE_MAX);
    const handle = new Map([[v.profile.id, v.profile.handle], ...rows.map((r) => [r.id, r.handle])]);
    const node = (r) => ({ id: r.handle, name: r.display_name, depth: r.d, status: shownStatus(r.status), live: !!r.live, memberNo: r.member_no, joinedAt: r.joined_at, lastCallAt: r.last_call_at });
    return c.json({
      root: { id: v.profile.handle, name: v.profile.display_name, depth: 0, status: m.status, live: !!m.live, memberNo: m.member_no },
      nodes: rows.map(node),
      edges: rows.filter((r) => handle.has(r.parent)).map((r) => ({ from: handle.get(r.parent), to: r.handle })),
      truncated,
    });
  });

  // Admin view (promovote.com/admin, shared ADMIN_API_TOKEN): totals, top chains, open flags, the funnel. Works with
  // the switch off too, so the founder can look before launch; before the migration it answers ready: false.
  app.get("/v1/admin/chains", async (c) => {
    if (!adminOk?.(c)) return fail(c, 403, "forbidden", "Forbidden.");
    const db = c.env.DB;
    try {
      const since = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
      // Chains and people of test, store review and own accounts are left out; only their number is told.
      const ours = `(c.is_test = 1 or exists (select 1 from profiles x join "user" u on u.id = x.owner_user_id where x.id = c.owner_profile_id and ${NOT_PERSON}))`;
      const mine = (id) => `exists (select 1 from profiles x join "user" u on u.id = x.owner_user_id where x.id = ${id} and ${NOT_PERSON})`;
      const [tot, top, flags, funnel, hidden] = await db.batch([
        db.prepare(`select (select count(*) from chains c where not ${ours}) as chains, count(*) as members, coalesce(sum(m.status = 'counted'), 0) as counted, coalesce(sum(m.status = 'counted' and m.live = 1), 0) as live, coalesce(sum(m.status = 'review'), 0) as review
          from chain_members m join chains c on c.id = m.chain_id where not ${ours} and not ${mine("m.profile_id")}`),
        db.prepare(`select c.id, c.name, count(m.profile_id) as members, coalesce(sum(m.status = 'counted' and m.live = 1), 0) as live, coalesce(sum(m.status = 'review'), 0) as review
          from chains c left join chain_members m on m.chain_id = c.id and not ${mine("m.profile_id")} where not ${ours} group by c.id order by live desc, members desc limit 20`),
        db.prepare(`select f.id, c.name as chain, p.handle, f.reason, f.created_at from chain_flags f join chains c on c.id = f.chain_id left join profiles p on p.id = f.profile_id where f.decision is null and not ${ours} and not ${mine("f.profile_id")} order by f.created_at desc limit 50`),
        db.prepare(`select name, day, count(*) as n from app_events where name like 'chain_%' and day >= ? and is_test = 0
          and viewer_key not in (select viewer_key from app_events where is_test = 1)
          and viewer_key not in (select 'p:' || x.id from profiles x join "user" u on u.id = x.owner_user_id where ${NOT_PERSON}) group by name, day order by day`).bind(since),
        db.prepare(`select count(*) as n from chains c where ${ours}`),
      ]);
      return c.json({ ready: true, on: on(c), totals: tot.results[0], top: top.results, flags: flags.results, funnel: funnel.results, hiddenTest: hidden.results[0]?.n || 0 });
    } catch {
      return c.json({ ready: false, on: on(c) });
    }
  });

  // Moderator: rename a chain whose name broke the rules (after a report). The owner keeps the chain and can rename
  // it later only through support; nobody is removed.
  app.post("/v1/admin/chains/:id/rename", async (c) => {
    if (!adminOk?.(c)) return fail(c, 403, "forbidden", "Forbidden.");
    const id = c.req.param("id");
    const r = await c.env.DB.prepare("update chains set name = 'Chain ' || upper(substr(id, 1, 6)) where id = ?").bind(id).run();
    return r.meta.changes ? c.json({ ok: true }) : fail(c, 404, "not_found", "Chain not found.");
  });

  // Moderator: the answer to one open flag. "clear": the people it put on hold go back to waiting (they still have to
  // make their calls to count); a person another open flag names stays on hold. "keep": only the decision is stored.
  app.post("/v1/admin/chains/flags/:id", async (c) => {
    if (!adminOk?.(c)) return fail(c, 403, "forbidden", "Forbidden.");
    const db = c.env.DB, id = Number(c.req.param("id"));
    const { decision } = await c.req.json().catch(() => ({}));
    if (!["clear", "keep"].includes(decision)) return fail(c, 400, "bad_decision", "Use clear or keep.");
    const f = Number.isInteger(id) ? await db.prepare("select id, chain_id, profile_id, reason, created_at from chain_flags where id = ? and decision is null").bind(id).first() : null;
    if (!f) return fail(c, 404, "not_found", "Flag not found.");
    // fast_branch names the inviter: the held people are the ones they invited. same_device names the person.
    // An inviter who left (account deleted) has no id any more: their held people joined in the minutes before the flag.
    const fast = f.reason.startsWith("fast_branch"), left = fast && !f.profile_id;
    const who = left ? "inviter_profile_id is null and joined_at between ?3 and ?4" : fast ? "inviter_profile_id = ?3" : "profile_id = ?3";
    const stmts = [db.prepare("update chain_flags set decision = ? where id = ? and decision is null").bind(decision, id)];
    if (decision === "clear" && (f.profile_id || left)) {
      const at = Date.parse(f.created_at) || Date.now();
      stmts.push(db.prepare(`update chain_members set status = 'pending' where chain_id = ?1 and ${who} and status = 'review'
        and not exists (select 1 from chain_flags x where x.chain_id = ?1 and (x.decision is null or x.decision = 'keep') and x.id <> ?2 and (
          (x.reason = 'same_device' and x.profile_id = chain_members.profile_id) or (x.reason = 'fast_branch' and x.profile_id = chain_members.inviter_profile_id and (x.decision is null or chain_members.joined_at <= x.created_at))))`).bind(...(left ? [f.chain_id, id, iso(at - 11 * 60e3), iso(at + 60e3)] : [f.chain_id, id, f.profile_id])));
    }
    const r = await db.batch(stmts);
    return c.json({ ok: true, freed: r[1]?.meta?.changes || 0 });
  });

  // The race: chains by live members.
  app.get("/v1/chains/leaderboard", async (c) => {
    const { results } = await c.env.DB.prepare(
      `select c.id, c.name, fp.handle as flag, count(m.profile_id) as members, coalesce(sum(m.status = 'counted' and m.live = 1), 0) as live
       from chains c left join chain_members m on m.chain_id = c.id left join profiles fp on fp.id = c.flag_profile_id and fp.status = 'active'
       where c.status = 'active' and c.is_test = 0 group by c.id order by live desc, members desc, c.created_at limit 50`,
    ).all();
    c.header("Cache-Control", "public, max-age=60");
    // Lanes: the finish line is the season target (1,000 live members); every chain gets its share of the lane and
    // the gap to the chain ahead.
    const finish = SEASON.target;
    return c.json({
      tiers: TIERS, finish, season: seasonOf(c.env),
      chains: results.map((r, i) => ({ rank: i + 1, ...r, tier: tierOf(r.live), lane: Math.min(1, r.live / finish), gapAhead: i ? results[i - 1].live - r.live : 0 })),
    });
  });
}

// The same device twice in one chain: the newcomer goes to review (never deleted).
async function flagSameDevice(db, profileId, chainId, dh) {
  if (!dh) return;
  const twin = await db.prepare("select profile_id from chain_members where chain_id = ? and device_hash = ? and profile_id <> ? limit 1").bind(chainId, dh, profileId).first();
  if (!twin) return;
  await db.batch([
    db.prepare("update chain_members set status = 'review', live = 0 where profile_id = ? and status = 'pending'").bind(profileId),
    db.prepare("insert or ignore into chain_flags (chain_id, profile_id, reason) values (?, ?, ?)").bind(chainId, profileId, "same_device"),
  ]);
}

// All seats of one inviter filled within 10 minutes goes to review (never deleted).
async function flagFastBranch(db, inviterId, chainId) {
  const since = iso(Date.now() - 10 * 60e3);
  const r = await db.prepare("select count(*) as n from chain_members where inviter_profile_id = ? and joined_at > ?").bind(inviterId, since).first();
  if ((r?.n || 0) >= SEATS) {
    await db.batch([
      db.prepare("update chain_members set status = 'review', live = 0 where inviter_profile_id = ? and joined_at > ? and status = 'pending'").bind(inviterId, since),
      db.prepare("insert or ignore into chain_flags (chain_id, profile_id, reason) values (?, ?, 'fast_branch')").bind(chainId, inviterId),
    ]);
  }
}

// Hourly: who counts, who is live, member numbers, and a daily row per chain. Set based, a few queries per run.
export async function countChains(env, nowMs = Date.now()) {
  if (env.CHAINS_ON !== "1") return 0;
  const db = env.DB;
  const t = iso(nowMs), oldEnough = iso(nowMs - ACCOUNT_DAYS * 864e5), liveSince = iso(nowMs - LIVE_DAYS * 864e5);
  const herdSince = iso(nowMs - (PENDING_DAYS + 1) * 864e5);
  // Herd calls: more than HERD_LIMIT members (or a quarter of the chain's live members, for big chains: Today's Drop
// shares 7 promos a day, so a big honest chain calls the same promo in the same hour often) of one chain calling the same promo in the same UTC hour.
  const HERD = `select m.chain_id, ca.promo_id, substr(ca.created_at, 1, 13) as h from calls ca join chain_members m on m.profile_id = ca.scout_profile_id
    where ca.created_at >= ?2 group by m.chain_id, ca.promo_id, h
    having count(distinct ca.scout_profile_id) > max(${HERD_LIMIT}, (select count(*) from chain_members x where x.chain_id = m.chain_id and x.live = 1) / 4)`;
  await db.batch([
    // Flag each herd once (open flags are unique per chain and reason).
    db.prepare(`insert or ignore into chain_flags (chain_id, reason) select chain_id, 'herd_calls:' || promo_id || '@' || h from (${HERD.replace("?2", "?1")}) hc
      where not exists (select 1 from chain_flags f where f.chain_id = hc.chain_id and f.reason = 'herd_calls:' || hc.promo_id || '@' || hc.h)`).bind(herdSince),
    // Counted: 3 calls on 2 different UTC days since joining, account at least 3 days old, herd calls left out.
    // Review members never count.
    db.prepare(
      `update chain_members set status = 'counted', counted_at = ?1
       where status = 'pending' and profile_id in (
         with herd as (${HERD})
         select m.profile_id from chain_members m join profiles p on p.id = m.profile_id join calls ca on ca.scout_profile_id = m.profile_id
         where m.status = 'pending' and p.type = 'scout' and p.status = 'active' and p.created_at <= ?3 and ca.created_at >= m.joined_at
           and not exists (select 1 from herd where herd.chain_id = m.chain_id and herd.promo_id = ca.promo_id and herd.h = substr(ca.created_at, 1, 13))
         group by m.profile_id having count(*) >= ${COUNT_CALLS} and count(distinct substr(ca.created_at, 1, 10)) >= ${COUNT_DAYS})`,
    ).bind(t, herdSince, oldEnough),
    // Last call and live flag for counted members. Only rows that change are written (D1 write budget: a full
    // rewrite every hour hits the free plan's daily writes at a few thousand members; code review 2026-12-08).
    db.prepare(
      `update chain_members set last_call_at = (select max(created_at) from calls where scout_profile_id = chain_members.profile_id),
         live = (status = 'counted' and coalesce((select max(created_at) from calls where scout_profile_id = chain_members.profile_id), '') >= ?1)
       where (status = 'counted' or live = 1) and (
         coalesce(last_call_at, '') is not coalesce((select max(created_at) from calls where scout_profile_id = chain_members.profile_id), '')
         or live is not (status = 'counted' and coalesce((select max(created_at) from calls where scout_profile_id = chain_members.profile_id), '') >= ?1))`,
    ).bind(liveSince),
    // An owner who deleted their account leaves the chain without owner: the first counted member takes over
    // (nobody is removed, the chain keeps racing).
    db.prepare(
      `update chains set owner_profile_id = (select profile_id from chain_members m where m.chain_id = chains.id
         order by m.member_no is null, m.member_no, m.joined_at limit 1) where owner_profile_id is null`,
    ),
    // Numbered founder badge: order of counting inside the chain, given once, after the highest number in the chain
    // (a count of the people who are left would give a number again after someone leaves).
    db.prepare(
      `update chain_members set member_no = j.no from (select x.profile_id as pid,
           (select coalesce(max(y.member_no), 0) from chain_members y where y.chain_id = x.chain_id) + row_number() over (partition by x.chain_id order by x.counted_at, x.profile_id) as no
         from chain_members x where x.counted_at is not null and x.member_no is null) j
       where chain_members.profile_id = j.pid`,
    ),
    db.prepare(
      `insert into chain_daily (chain_id, day, members, counted, live)
       select chain_id, ?, count(*), sum(status = 'counted'), sum(status = 'counted' and live = 1) from chain_members group by chain_id
       on conflict (chain_id, day) do update set members = excluded.members, counted = excluded.counted, live = excluded.live`,
    ).bind(t.slice(0, 10)),
  ]);
  return 1;
}
