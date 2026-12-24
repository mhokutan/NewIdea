// Geri bildirim (in-app feedback), 2026-12-09, following the Hauling Empire pattern. Docs: docs/geri-bildirim.md.
// Table `feedback` (migration 0041). Everyone can send from the Profile tab: signed in people by profile, guests by a
// salted hash of a random id the app makes only for feedback (kept on the phone, never sent anywhere else, never
// stored raw). No email, no name, no IP is ever stored.
//
// Routes:
//   POST /v1/feedback              send one (category, text, small diagnostics)
//   GET  /v1/feedback/mine         own items with replies (guests send the X-Feedback-Device header, never a URL part)
//   POST /v1/feedback/:id/seen     the reply was read in the app
//   GET  /v1/admin/feedback        admin list (status, category, page), X-Admin-Token
//   POST /v1/admin/feedback/:id/reply    admin answer (sets status answered)
//   POST /v1/admin/feedback/:id/status   admin status (new, read, answered, closed)
// Limits: 5 per rolling 24 hours per profile or device, 1 per 30 seconds, guests at most GUEST_IP_PER_DAY a UTC day per
// network (table feedback_limits keyed by a daily salted hash of the IP, never the IP; rows go after 2 days) and
// together at most GUEST_DAILY_CAP a day, text 1 to 2000 characters, no links-only text, at most MAX_LINKS links.
// The profile, device, gap and cap checks run inside the insert itself, so parallel requests cannot slip past them.
// With FEEDBACK_OFFICE_ALERT = "1" (Worker var, founder's yes needed: office-db is otherwise written only by the CEO
// session) new feedback writes one short line to office-db office_messages (category, version, platform; never the
// text), at most OFFICE_PER_HOUR an hour.

import { NOT_PERSON } from "./real-users.js";
export const CATEGORIES = ["idea", "bug", "question", "complaint"];
export const STATUSES = ["new", "read", "answered", "closed"];
export const TEXT_MAX = 2000;
export const PER_DAY = 5;
export const GAP_SECONDS = 30;
export const GUEST_DAILY_CAP = 500;
export const GUEST_IP_PER_DAY = 10;
export const MAX_LINKS = 3;
export const OFFICE_PER_HOUR = 10;
export const KEEP_DAYS = 730; // older items are removed by the daily job (two years, like Hauling Empire screenshots)
const PAGE_SIZE = 30;
const MINE_MAX = 50;
const LANGS = ["en", "es", "tr", "pt", "de", "fr"];
const PLATFORMS = ["ios", "android", "web"];
const CAT_TR = { idea: "fikir", bug: "hata", question: "soru", complaint: "şikayet" };
const PLAT_TR = { ios: "iOS", android: "Android", web: "Web" };
const DEVICE_RE = /^[a-f0-9-]{16,64}$/i;
const ID_RE = /^[a-f0-9-]{36}$/;
const LINK_RE = /\bhttps?:\/\/\S+|\bwww\.\S+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|app|gg|ly|co|me|xyz|ru|cn|info|biz|link|site|online|shop|top)\b\S*/gi;
const iso = (ms) => new Date(ms).toISOString();

// Salted hash of the feedback id. Without a secret salt there is no hash (a plain SHA-256 could be recomputed).
const saltOf = (env) => env.FEEDBACK_DEVICE_SALT || env.BETTER_AUTH_SECRET || "";
const sha = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))), (b) => b.toString(16).padStart(2, "0")).join("");
export async function feedbackDeviceHash(env, id) {
  if (typeof id !== "string" || !DEVICE_RE.test(id) || !saltOf(env)) return null;
  return sha(`feedback:${saltOf(env)}:${id.toLowerCase()}`);
}
// Network key for the guest limit: changes every UTC day, so it cannot follow anyone across days.
async function ipKey(env, ip, day) {
  return ip && saltOf(env) ? sha(`feedback-ip:${saltOf(env)}:${day}:${ip}`) : null;
}

// Text as the person wrote it, minus control characters and long runs of empty lines.
export function cleanText(raw) {
  if (typeof raw !== "string") return "";
  return raw.normalize("NFC").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000B-\u001F\u007F​-‏‪-‮⁦-⁩]/g, "")
    .replace(/\n{4,}/g, "\n\n\n").trim();
}
// Why a text is refused, or null. Links-only spam and link lists are refused; one link inside real words is fine.
export function textProblem(text) {
  if (!text) return "empty";
  if (text.length > TEXT_MAX) return "too_long";
  const links = text.match(LINK_RE) || [];
  if (links.length > MAX_LINKS) return "too_many_links";
  const words = (text.replace(LINK_RE, " ").match(/[\p{L}\p{N}]/gu) || []).length;
  if (words < 2) return links.length ? "links_only" : "empty";
  return null;
}
// Diagnostics the app attaches. Anything that does not look right is dropped (null), never refused.
const short = (v, max, re) => (typeof v === "string" && v.length <= max && re.test(v) ? v : null);
export function cleanDiag(b) {
  return {
    app_version: short(b?.appVersion, 20, /^\d{1,4}(\.\d{1,4}){0,3}( \(\d{1,6}\))?$/),
    platform: PLATFORMS.includes(b?.platform) ? b.platform : null,
    os_version: short(b?.osVersion, 20, /^[A-Za-z0-9 ._-]{1,20}$/),
    device_model: short(b?.deviceModel, 40, /^[\p{L}\p{N} ._,()+\-]{1,40}$/u),
    lang: LANGS.includes(b?.lang) ? b.lang : null,
  };
}
// The one line the CEO session sees in the office (never the person's text).
export function officeLine(category, diag) {
  const parts = [CAT_TR[category] || category, `PromoVote ${diag.app_version || "?"}`];
  if (diag.platform) parts.push(PLAT_TR[diag.platform]);
  return `Yeni geri bildirim: ${parts.join(", ")}`;
}

const itemOut = (r) => ({
  id: r.id, category: r.category, text: r.text, status: r.status, createdAt: r.created_at,
  reply: r.reply || null, repliedAt: r.replied_at || null, replySeen: !!r.reply_seen_at,
});

// Removes every item of a profile (DELETE /v1/me, and the 30 day hard delete before the user row goes), plus the guest
// items sent from the same phone (same device hash), which are provably the same person's.
const missingTable = (e) => /no such table/i.test(String(e?.message || e));
export async function deleteFeedbackOf(db, profileId) {
  if (!profileId) return;
  try {
    await db.batch([
      db.prepare("delete from feedback where profile_id is null and device_hash in (select device_hash from feedback where profile_id = ? and device_hash is not null)").bind(profileId),
      db.prepare("delete from feedback where profile_id = ?").bind(profileId),
    ]);
  } catch (e) { if (!missingTable(e)) console.error("feedback_delete_failed", e?.message); }
}
export async function deleteFeedbackOfUser(db, userId) {
  const p = await db.prepare("select id from profiles where owner_user_id = ?").bind(userId).first().catch(() => null);
  if (p?.id) await deleteFeedbackOf(db, p.id);
}
// Daily job: items older than KEEP_DAYS and network counts older than 2 days go away.
export async function cleanOldFeedback(db) {
  try {
    await db.batch([
      db.prepare("delete from feedback where created_at < ?").bind(iso(Date.now() - KEEP_DAYS * 864e5)),
      db.prepare("delete from feedback_limits where day < ?").bind(iso(Date.now() - 2 * 864e5).slice(0, 10)),
    ]);
  } catch (e) { if (!missingTable(e)) console.error("feedback_clean_failed", e?.message); }
}

export function mountFeedback(app, { viewer, fail, adminOk }) {
  // Who is asking: the profile (whatever its status, so account deletion finds it), else the device (guests, and
  // accounts that have not finished sign up; the app hides the row during sign up).
  async function who(c, deviceId) {
    const v = await viewer(c);
    const profileId = v?.profile?.id || null;
    const dh = await feedbackDeviceHash(c.env, deviceId);
    return { profileId, dh };
  }
  const ready = async (db) => !!(await db.prepare("select name from sqlite_master where type = 'table' and name = 'feedback'").first().catch(() => null));

  app.post("/v1/feedback", async (c) => {
    const db = c.env.DB;
    if (!(await ready(db))) return fail(c, 503, "feedback_not_ready", "Feedback is not open yet.");
    const b = await c.req.json().catch(() => null);
    if (!b || typeof b !== "object") return fail(c, 400, "bad_body", "Send JSON.");
    if (!CATEGORIES.includes(b.category)) return fail(c, 400, "bad_category", "Choose a category.");
    if (typeof b.text === "string" && b.text.length > TEXT_MAX * 2) return fail(c, 400, "too_long", `At most ${TEXT_MAX} characters.`);
    const text = cleanText(b.text);
    const problem = textProblem(text);
    if (problem === "too_long") return fail(c, 400, "too_long", `At most ${TEXT_MAX} characters.`);
    if (problem === "links_only" || problem === "too_many_links") return fail(c, 400, problem, "Tell us in words, not only links.");
    if (problem) return fail(c, 400, "empty", "Write a few words.");
    const { profileId, dh } = await who(c, b.deviceId);
    if (!profileId && !dh) return fail(c, 400, "bad_device", "Missing device id.");
    const now = Date.now();
    // Guests: at most GUEST_IP_PER_DAY a day per network, counted atomically (a daily salted hash, never the IP).
    if (!profileId) {
      const day = iso(now).slice(0, 10);
      const key = await ipKey(c.env, c.req.header("CF-Connecting-IP"), day);
      if (key) {
        const r = await db.prepare("insert into feedback_limits (key, day, n) values (?, ?, 1) on conflict (key, day) do update set n = n + 1 where n < ?")
          .bind(key, day, GUEST_IP_PER_DAY).run();
        if (!r.meta.changes) return c.json({ error: { code: "busy", message: "Too many messages from this network today. Sign in or try again tomorrow." } }, 429);
      }
    }
    const diag = cleanDiag(b);
    const id = crypto.randomUUID();
    // One statement: the row goes in only if the limits allow it, so parallel requests cannot all pass the checks.
    // Limits count the profile and the phone together, so a second account on one phone shares them.
    const KEY = "(profile_id = ?2 or device_hash = ?3)";
    const ins = await db.prepare(`insert into feedback (id, profile_id, device_hash, category, text, app_version, platform, os_version, device_model, lang, created_at)
      select ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11
      where (select count(*) from feedback where ${KEY} and created_at >= ?12) < ?13
        and not exists (select 1 from feedback where ${KEY} and created_at > ?14)
        and (?2 is not null or (select count(*) from feedback where profile_id is null and created_at >= ?12) < ?15)`)
      .bind(id, profileId, dh, b.category, text, diag.app_version, diag.platform, diag.os_version, diag.device_model, diag.lang, iso(now),
        iso(now - 864e5), PER_DAY, iso(now - GAP_SECONDS * 1000), GUEST_DAILY_CAP).run();
    if (!ins.meta.changes) {
      const lim = await db.prepare(`select count(*) as n, max(created_at) as last from feedback where (profile_id = ?1 or device_hash = ?2) and created_at >= ?3`)
        .bind(profileId, dh, iso(now - 864e5)).first();
      if (lim?.last && Date.parse(lim.last) > now - GAP_SECONDS * 1000) return c.json({ error: { code: "too_fast", message: "Wait a moment before sending again.", retryAfter: GAP_SECONDS } }, 429);
      if ((lim?.n || 0) >= PER_DAY) return c.json({ error: { code: "daily_limit", message: `At most ${PER_DAY} messages a day.`, limit: PER_DAY } }, 429);
      return c.json({ error: { code: "busy", message: "Too many messages right now. Sign in or try again tomorrow." } }, 429);
    }
    // Team alert: one short line in the office meeting room (office-db, table office_messages). Never the text.
    if (c.env.OFFICE_DB && c.env.FEEDBACK_OFFICE_ALERT === "1") {
      try {
        const hour = await db.prepare("select count(*) as n from feedback where created_at >= ?").bind(iso(now - 36e5)).first();
        if ((hour?.n || 0) <= OFFICE_PER_HOUR) {
          await c.env.OFFICE_DB.prepare("insert into office_messages (id, from_id, to_id, kind, text) values (?, 'promovote-app', 'ceo', 'info', ?)")
            .bind(crypto.randomUUID(), officeLine(b.category, diag)).run();
        }
      } catch (e) { console.error("feedback_office_failed", e?.message); }
    }
    return c.json({ ok: true, item: { id, category: b.category, text, status: "new", createdAt: iso(now), reply: null, repliedAt: null, replySeen: false } }, 201);
  });

  app.get("/v1/feedback/mine", async (c) => {
    const db = c.env.DB;
    if (!(await ready(db))) return c.json({ items: [], unseen: 0 });
    const { profileId, dh } = await who(c, c.req.header("X-Feedback-Device"));
    if (!profileId && !dh) return fail(c, 400, "bad_device", "Missing device id.");
    // Signed in: the account's items only. Guest: this phone's guest items only (never an account's).
    const { results } = profileId
      ? await db.prepare(`select * from feedback where profile_id = ? order by created_at desc limit ${MINE_MAX}`).bind(profileId).all()
      : await db.prepare(`select * from feedback where profile_id is null and device_hash = ? order by created_at desc limit ${MINE_MAX}`).bind(dh).all();
    const items = results.map(itemOut);
    return c.json({ items, unseen: items.filter((x) => x.reply && !x.replySeen).length });
  });

  app.post("/v1/feedback/:id/seen", async (c) => {
    const db = c.env.DB;
    const id = c.req.param("id");
    if (!ID_RE.test(id) || !(await ready(db))) return fail(c, 404, "not_found", "Not found.");
    const b = await c.req.json().catch(() => ({}));
    const { profileId, dh } = await who(c, b?.deviceId);
    if (!profileId && !dh) return fail(c, 400, "bad_device", "Missing device id.");
    const r = profileId
      ? await db.prepare("update feedback set reply_seen_at = ? where id = ? and profile_id = ? and reply is not null and reply_seen_at is null").bind(iso(Date.now()), id, profileId).run()
      : await db.prepare("update feedback set reply_seen_at = ? where id = ? and profile_id is null and device_hash = ? and reply is not null and reply_seen_at is null").bind(iso(Date.now()), id, dh).run();
    if (!r.meta.changes) {
      const own = profileId
        ? await db.prepare("select id from feedback where id = ? and profile_id = ?").bind(id, profileId).first()
        : await db.prepare("select id from feedback where id = ? and profile_id is null and device_hash = ?").bind(id, dh).first();
      if (!own) return fail(c, 404, "not_found", "Not found.");
    }
    return c.json({ ok: true });
  });

  // ---------------------------------------------------------------- admin (promovote.com/admin/geri-bildirim)
  app.get("/v1/admin/feedback", async (c) => {
    if (!adminOk(c)) return fail(c, 401, "admin_only", "Not allowed.");
    const db = c.env.DB;
    if (!(await ready(db))) return c.json({ ready: false, items: [], total: 0, page: 1, pages: 1, counts: {} });
    const status = STATUSES.includes(c.req.query("status")) ? c.req.query("status") : null;
    const category = CATEGORIES.includes(c.req.query("category")) ? c.req.query("category") : null;
    const page = Math.max(1, Math.min(1000, Math.floor(+c.req.query("page") || 1)));
    // Messages of test, store review and own accounts are not shown, only counted. Guests and people whose account is
    // gone stay in the list.
    const from = `from feedback f left join profiles p on p.id = f.profile_id left join "user" u on u.id = p.owner_user_id`;
    const where = [], args = [];
    if (status) { where.push("f.status = ?"); args.push(status); }
    if (category) { where.push("f.category = ?"); args.push(category); }
    const w = `where ${[`not ${NOT_PERSON}`, ...where].join(" and ")}`, hid = `where ${[NOT_PERSON, ...where].join(" and ")}`;
    const [list, total, counts, hidden] = await db.batch([
      db.prepare(`select f.id, f.profile_id is not null as signed_in, f.category, f.text, f.app_version, f.platform, f.os_version, f.device_model, f.lang, f.status, f.reply, f.replied_at, f.reply_seen_at, f.created_at
        ${from} ${w} order by f.created_at desc limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}`).bind(...args),
      db.prepare(`select count(*) as n ${from} ${w}`).bind(...args),
      db.prepare(`select f.status, count(*) as n ${from} where not ${NOT_PERSON} group by f.status`),
      db.prepare(`select count(*) as n ${from} ${hid}`).bind(...args),
    ]);
    const n = total.results[0]?.n || 0;
    return c.json({
      ready: true, page, pages: Math.max(1, Math.ceil(n / PAGE_SIZE)), total: n, hiddenTest: hidden.results[0]?.n || 0,
      counts: Object.fromEntries(counts.results.map((r) => [r.status, r.n])),
      items: list.results.map((r) => ({
        id: r.id, account: r.signed_in ? "signed_in" : "guest", category: r.category, text: r.text, appVersion: r.app_version, platform: r.platform,
        osVersion: r.os_version, deviceModel: r.device_model, lang: r.lang, status: r.status, reply: r.reply, repliedAt: r.replied_at,
        replySeenAt: r.reply_seen_at, createdAt: r.created_at,
      })),
    });
  });

  app.post("/v1/admin/feedback/:id/reply", async (c) => {
    if (!adminOk(c)) return fail(c, 401, "admin_only", "Not allowed.");
    const id = c.req.param("id");
    if (!ID_RE.test(id)) return fail(c, 404, "not_found", "Not found.");
    const b = await c.req.json().catch(() => null);
    const reply = cleanText(b?.reply);
    if (!reply || reply.length > TEXT_MAX) return fail(c, 400, "bad_reply", `Reply must be 1 to ${TEXT_MAX} characters.`);
    // A new or changed answer shows as unread in the app again.
    const r = await c.env.DB.prepare("update feedback set reply = ?, replied_at = ?, reply_seen_at = null, status = 'answered' where id = ?").bind(reply, iso(Date.now()), id).run();
    if (!r.meta.changes) return fail(c, 404, "not_found", "Not found.");
    return c.json({ ok: true });
  });

  app.post("/v1/admin/feedback/:id/status", async (c) => {
    if (!adminOk(c)) return fail(c, 401, "admin_only", "Not allowed.");
    const id = c.req.param("id");
    if (!ID_RE.test(id)) return fail(c, 404, "not_found", "Not found.");
    const b = await c.req.json().catch(() => null);
    if (!STATUSES.includes(b?.status)) return fail(c, 400, "bad_status", "Unknown status.");
    // "answered" needs an answer: without one the item cannot claim it.
    const r = await c.env.DB.prepare("update feedback set status = ? where id = ? and (? <> 'answered' or reply is not null)").bind(b.status, id, b.status).run();
    if (!r.meta.changes) {
      const row = await c.env.DB.prepare("select reply from feedback where id = ?").bind(id).first();
      return row ? fail(c, 409, "no_reply", "Write an answer first.") : fail(c, 404, "not_found", "Not found.");
    }
    return c.json({ ok: true });
  });
}
