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

export const SEATS = 5;
export const INVITE_HOURS = 48;
export const PENDING_DAYS = 7;
export const LIVE_DAYS = 7;
export const TIERS = [100, 1000, 10000, 100000, 1000000];
const COUNT_CALLS = 3, COUNT_DAYS = 2, ACCOUNT_DAYS = 3;

const iso = (ms) => new Date(ms).toISOString();
const on = (c) => c.env.CHAINS_ON === "1";
// Invite codes: 10 characters from an alphabet without look alike letters.
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function code() {
  const b = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(b, (x) => ALPHA[x % ALPHA.length]).join("");
}
const NAME_OK = (s) => typeof s === "string" && s.trim().length >= 2 && s.trim().length <= 40 && !/[<>]/.test(s);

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
    db.prepare(`select m.profile_id, p.handle, p.display_name, m.status, m.live, m.joined_at, m.counted_at from chain_members m join profiles p on p.id = m.profile_id
      where m.inviter_profile_id = ? and (m.status = 'counted' or m.joined_at > ?) order by m.joined_at`).bind(profileId, pendingSince),
  ]);
  const open = invites.results, people = members.results;
  return { used: open.length + people.length, free: Math.max(0, SEATS - open.length - people.length), open, people };
}

async function memberOf(db, profileId) {
  return db.prepare("select m.*, c.name as chain_name, c.owner_profile_id from chain_members m join chains c on c.id = m.chain_id where m.profile_id = ?").bind(profileId).first();
}

// Live, counted and all members per chain, straight from chain_members (the hourly job keeps it fresh).
async function chainTotals(db, chainId) {
  return db.prepare("select count(*) as members, sum(status = 'counted') as counted, sum(status = 'counted' and live = 1) as live from chain_members where chain_id = ?").bind(chainId).first();
}

// How many people came in below a member (their branch), and how many of them are live.
async function branchOf(db, profileId) {
  return db.prepare(
    `with recursive t(id) as (select profile_id from chain_members where inviter_profile_id = ?
       union all select m.profile_id from chain_members m join t on m.inviter_profile_id = t.id)
     select count(*) as members, coalesce(sum(m.status = 'counted' and m.live = 1), 0) as live from t join chain_members m on m.profile_id = t.id`,
  ).bind(profileId).first();
}

export function mountChains(app, { viewer, requireProfile, fail }) {
  // The switch: with CHAINS_ON off, nothing of the race exists.
  app.use("/v1/chains/*", async (c, next) => (on(c) ? next() : fail(c, 404, "not_found", "Not found.")));
  app.use("/v1/chains", async (c, next) => (on(c) ? next() : fail(c, 404, "not_found", "Not found.")));
  app.use("/v1/invites/*", async (c, next) => (on(c) ? next() : fail(c, 404, "not_found", "Not found.")));
  app.use("/v1/me/chain", async (c, next) => (on(c) ? next() : fail(c, 404, "not_found", "Not found.")));

  // Start a chain. Scouts and creators can; one chain per person, and a member of a chain cannot start another.
  app.post("/v1/chains", async (c) => {
    const [v, err] = await requireProfile(c);
    if (err) return err;
    const db = c.env.DB;
    const b = await c.req.json().catch(() => ({}));
    if (!NAME_OK(b.name)) return fail(c, 400, "bad_name", "Pick a chain name of 2 to 40 characters.");
    if (await memberOf(db, v.profile.id)) return fail(c, 409, "already_in_chain", "You are already in a chain.");
    const id = crypto.randomUUID();
    let flag = null;
    if (typeof b.flagHandle === "string" && b.flagHandle) {
      flag = await db.prepare("select id from profiles where handle = ? and type = 'creator' and status = 'active'").bind(b.flagHandle.toLowerCase()).first();
      if (!flag) return fail(c, 404, "flag_not_found", "That creator was not found.");
    }
    try {
      await db.batch([
        db.prepare("insert into chains (id, name, owner_profile_id, flag_profile_id) values (?, ?, ?, ?)").bind(id, b.name.trim(), v.profile.id, flag?.id || null),
        db.prepare("insert into chain_members (profile_id, chain_id, depth, status, member_no) values (?, ?, 0, 'pending', null)").bind(v.profile.id, id),
      ]);
    } catch {
      return fail(c, 409, "already_in_chain", "You are already in a chain.");
    }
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
    const k = code(), exp = iso(Date.now() + INVITE_HOURS * 3600e3);
    await db.prepare("insert into chain_invites (code, chain_id, inviter_profile_id, expires_at) values (?, ?, ?, ?)").bind(k, m.chain_id, v.profile.id, exp).run();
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
       from chain_invites i join chains c on c.id = i.chain_id join profiles p on p.id = i.inviter_profile_id where i.code = ?`,
    ).bind(c.req.param("code")).first();
    if (!r) return fail(c, 404, "not_found", "Invite not found.");
    const open = !r.used_by && !r.revoked_at && r.expires_at > iso(Date.now());
    const totals = await chainTotals(c.env.DB, r.chain_id);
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
    const inv = await db.prepare("select * from chain_invites where code = ? and used_by is null and revoked_at is null and expires_at > ?").bind(c.req.param("code"), t).first();
    if (!inv) return fail(c, 410, "invite_closed", "This invite was used, taken back or ran out.");
    if (inv.inviter_profile_id === v.profile.id) return fail(c, 400, "own_invite", "You cannot use your own invite.");
    const parent = await memberOf(db, inv.inviter_profile_id);
    const used = await db.batch([
      db.prepare("update chain_invites set used_by = ?, used_at = ? where code = ? and used_by is null").bind(v.profile.id, t, inv.code),
      db.prepare("insert or ignore into chain_members (profile_id, chain_id, inviter_profile_id, depth) values (?, ?, ?, ?)").bind(v.profile.id, inv.chain_id, inv.inviter_profile_id, (parent?.depth ?? 0) + 1),
    ]);
    if (!used[0].meta.changes || !used[1].meta.changes) return fail(c, 409, "invite_closed", "This invite was just used.");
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
    await db.prepare("insert or ignore into chain_requests (id, chain_id, profile_id) values (?, ?, ?)").bind(crypto.randomUUID(), chain.id, v.profile.id).run();
    return c.json({ ok: true }, 201);
  });
  app.post("/v1/chains/requests/:id/:answer", async (c) => {
    const [v, err] = await requireProfile(c);
    if (err) return err;
    const db = c.env.DB, answer = c.req.param("answer");
    if (!["accept", "decline"].includes(answer)) return fail(c, 400, "bad_answer", "Accept or decline.");
    const req = await db.prepare("select r.*, c.owner_profile_id from chain_requests r join chains c on c.id = r.chain_id where r.id = ? and r.status = 'pending'").bind(c.req.param("id")).first();
    if (!req || req.owner_profile_id !== v.profile.id) return fail(c, 404, "not_found", "Request not found.");
    const t = iso(Date.now());
    if (answer === "decline") {
      await db.prepare("update chain_requests set status = 'declined', decided_at = ? where id = ?").bind(t, req.id).run();
      return c.json({ ok: true });
    }
    if (!(await seatsOf(db, v.profile.id)).free) return fail(c, 409, "no_free_seat", "All your seats are taken.");
    if (await memberOf(db, req.profile_id)) {
      await db.prepare("update chain_requests set status = 'declined', decided_at = ? where id = ?").bind(t, req.id).run();
      return fail(c, 409, "already_in_chain", "This person already joined a chain.");
    }
    await db.batch([
      db.prepare("update chain_requests set status = 'accepted', decided_at = ? where id = ?").bind(t, req.id),
      db.prepare("insert or ignore into chain_members (profile_id, chain_id, inviter_profile_id, depth) values (?, ?, ?, 1)").bind(req.profile_id, req.chain_id, v.profile.id),
    ]);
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
      db.prepare(`select count(*) + 1 as rank from (select chain_id, sum(status = 'counted' and live = 1) as live from chain_members group by chain_id)
        where live > (select coalesce(sum(status = 'counted' and live = 1), 0) from chain_members where chain_id = ?)`).bind(m.chain_id).first(),
    ]);
    const requests = m.owner_profile_id === v.profile.id
      ? (await db.prepare("select r.id, p.handle, p.display_name, r.created_at from chain_requests r join profiles p on p.id = r.profile_id where r.chain_id = ? and r.status = 'pending' order by r.created_at limit 20").bind(m.chain_id).all()).results
      : [];
    const live = totals?.live || 0;
    return c.json({
      chain: { id: m.chain_id, name: m.chain_name, owner: m.owner_profile_id === v.profile.id, members: totals?.members || 0, counted: totals?.counted || 0, live, tier: tierOf(live), rank: rank?.rank || 1 },
      me: { status: m.status, live: !!m.live, memberNo: m.member_no, depth: m.depth, countsFrom: { calls: COUNT_CALLS, days: COUNT_DAYS } },
      seats: { total: SEATS, free: seats.free, open: seats.open.map((i) => ({ code: i.code, expiresAt: i.expires_at, url: `https://promovote.com/z/${i.code}` })), people: seats.people.map((p) => ({ handle: p.handle, name: p.display_name, status: p.status, live: !!p.live, joinedAt: p.joined_at })) },
      branch: { members: branch?.members || 0, live: branch?.live || 0 },
      requests,
    });
  });

  // The race: chains by live members.
  app.get("/v1/chains/leaderboard", async (c) => {
    const { results } = await c.env.DB.prepare(
      `select c.id, c.name, fp.handle as flag, count(m.profile_id) as members, coalesce(sum(m.status = 'counted' and m.live = 1), 0) as live
       from chains c left join chain_members m on m.chain_id = c.id left join profiles fp on fp.id = c.flag_profile_id
       where c.status = 'active' group by c.id order by live desc, members desc, c.created_at limit 50`,
    ).all();
    c.header("Cache-Control", "public, max-age=60");
    return c.json({ tiers: TIERS, chains: results.map((r, i) => ({ rank: i + 1, ...r, tier: tierOf(r.live) })) });
  });
}

// All seats of one inviter filled within 10 minutes goes to review (never deleted).
async function flagFastBranch(db, inviterId, chainId) {
  const since = iso(Date.now() - 10 * 60e3);
  const r = await db.prepare("select count(*) as n from chain_members where inviter_profile_id = ? and joined_at > ?").bind(inviterId, since).first();
  if ((r?.n || 0) >= SEATS) {
    await db.batch([
      db.prepare("update chain_members set status = 'review', live = 0 where inviter_profile_id = ? and joined_at > ? and status = 'pending'").bind(inviterId, since),
      db.prepare("insert into chain_flags (chain_id, profile_id, reason) values (?, ?, 'fast_branch')").bind(chainId, inviterId),
    ]);
  }
}

// Hourly: who counts, who is live, member numbers, and a daily row per chain. Set based, a few queries per run.
export async function countChains(env, nowMs = Date.now()) {
  if (env.CHAINS_ON !== "1") return 0;
  const db = env.DB;
  const t = iso(nowMs), oldEnough = iso(nowMs - ACCOUNT_DAYS * 864e5), liveSince = iso(nowMs - LIVE_DAYS * 864e5);
  await db.batch([
    // Counted: 3 calls on 2 different UTC days since joining, account at least 3 days old. Review members never count.
    db.prepare(
      `update chain_members set status = 'counted', counted_at = ?
       where status = 'pending' and profile_id in (
         select m.profile_id from chain_members m join profiles p on p.id = m.profile_id join calls ca on ca.scout_profile_id = m.profile_id
         where m.status = 'pending' and p.type = 'scout' and p.status = 'active' and p.created_at <= ? and ca.created_at >= m.joined_at
         group by m.profile_id having count(*) >= ${COUNT_CALLS} and count(distinct substr(ca.created_at, 1, 10)) >= ${COUNT_DAYS})`,
    ).bind(t, oldEnough),
    // Last call and live flag for counted members.
    db.prepare(
      `update chain_members set last_call_at = (select max(created_at) from calls where scout_profile_id = chain_members.profile_id),
         live = (status = 'counted' and coalesce((select max(created_at) from calls where scout_profile_id = chain_members.profile_id), '') >= ?)`,
    ).bind(liveSince),
    // Numbered founder badge: order of counting inside the chain, given once.
    db.prepare(
      `update chain_members set member_no = (select count(*) from chain_members x where x.chain_id = chain_members.chain_id and x.counted_at is not null
         and (x.counted_at < chain_members.counted_at or (x.counted_at = chain_members.counted_at and x.profile_id <= chain_members.profile_id)))
       where counted_at is not null and member_no is null`,
    ),
    db.prepare(
      `insert into chain_daily (chain_id, day, members, counted, live)
       select chain_id, ?, count(*), sum(status = 'counted'), sum(status = 'counted' and live = 1) from chain_members group by chain_id
       on conflict (chain_id, day) do update set members = excluded.members, counted = excluded.counted, live = excluded.live`,
    ).bind(t.slice(0, 10)),
  ]);
  return 1;
}
