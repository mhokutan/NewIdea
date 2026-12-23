// Dropolis in-game feedback (owner decision 2026-12-09, design docs/GERI-BILDIRIM-TASARIM.md in mhokutan/NewRoboticGame).
// Players (guests too) send an idea, bug, question or complaint with short diagnostics; the team answers from the admin
// side and the reply shows in the game. Table `feedback` (migration 0005). Each new message also writes one line to the
// office room (office-db `office_messages`, from_id dropolis-feedback): category, language, version and the first
// 80 characters with emails and long numbers masked, never a player name or id.

export const CATEGORIES = ["idea", "bug", "question", "complaint"];
export const MAX_TEXT = 1000;
const MAX_REPLY = 2000;
const PER_MINUTE = 1, PER_DAY = 5;
const DIAG_KEYS = ["app_version", "platform", "device", "lang", "mission", "level", "quality", "os"];

// Control characters out (newline and tab stay), trimmed.
const cleanText = (s) => String(s ?? "").normalize("NFC").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f\u2028\u2029]/g, "").trim();
const short = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, "").slice(0, n);

// Only known keys, short strings or finite numbers.
function cleanDiag(d) {
  const out = {};
  if (!d || typeof d !== "object" || Array.isArray(d)) return out;
  for (const k of DIAG_KEYS) {
    const v = d[k];
    if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
    else if (typeof v === "string" && v) out[k] = short(v, 120);
  }
  return out;
}

// What the office room may see of a player's text: no emails, no long digit runs (phone, order or card numbers).
export function officeSnippet(text) {
  return text.replace(/\s+/g, " ")
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[email]")
    .replace(/\d[\d\s-]{6,}\d/g, "[number]")
    .slice(0, 80);
}

const isoMinus = (ms) => new Date(Date.now() - ms).toISOString();

export async function sendFeedback(req, env, me, { json, fail, readBody }) {
  const db = env.DB;
  const b = await readBody(req, 16 * 1024);
  if (!b || typeof b !== "object" || Array.isArray(b)) return fail(400, "bad_request", "JSON object expected.");
  if (!CATEGORIES.includes(b.category)) return fail(400, "bad_category", "category must be idea, bug, question or complaint.");
  const text = cleanText(b.text);
  if (!text) return fail(400, "empty_text", "text is required.");
  if (text.length > MAX_TEXT) return fail(400, "text_too_long", `text is at most ${MAX_TEXT} characters.`);

  const recent = await db.prepare("select sum(created_at > ?) as minute, count(*) as day from feedback where user_id = ? and created_at > ? and coalesce(reply_by, '') <> 'save-format'")
    .bind(isoMinus(60e3), me.id, isoMinus(864e5)).first();
  if ((recent?.minute || 0) >= PER_MINUTE) return fail(429, "too_fast", "One message a minute, please.");
  if ((recent?.day || 0) >= PER_DAY) return fail(429, "daily_limit", "Five messages a day, please try again tomorrow.");

  const diag = cleanDiag(b.diag);
  const id = crypto.randomUUID(), t = new Date().toISOString();
  const platform = ["ios", "android", "web"].includes(diag.platform) ? diag.platform : null;
  await db.prepare(`insert into feedback (id, user_id, category, text, app_version, platform, lang, mission, diag, created_at, status)
    values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new')`)
    .bind(id, me.id, b.category, text, diag.app_version ? short(diag.app_version, 20) : null, platform,
      diag.lang ? short(diag.lang, 10) : null, Number.isFinite(diag.mission) ? Math.floor(diag.mission) : null,
      JSON.stringify(diag), t).run();

  // Office room line. A failure here never loses the player's message. Test accounts do not ping the room.
  if (env.OFFICE_DB && me.is_test !== 1) {
    const head = [b.category, diag.lang, diag.app_version && `v${short(diag.app_version, 20)}`, platform].filter(Boolean).join(", ");
    try {
      await env.OFFICE_DB.prepare("insert into office_messages (id, from_id, to_id, kind, text) values (?, 'dropolis-feedback', 'ceo', 'info', ?)")
        .bind(crypto.randomUUID().replace(/-/g, ""), `Dropolis geri bildirim (${head}): ${officeSnippet(text)}`).run();
    } catch (e) { console.error("feedback_office_failed", e?.message); }
  }
  return json({ id, createdAt: t, status: "new" }, 201);
}

// The player's own messages with replies, newest first, at most 20. The note to update the game (saveFormat.js) is for the
// phone with the older game only: a new one neither shows it nor marks it as seen.
export async function listFeedback(env, me, { json }, upToDate = false) {
  const { results } = await env.DB.prepare(`select id, category, text, created_at, status, reply, reply_lang, replied_at, reply_seen_at
    from feedback where user_id = ? ${upToDate ? "and coalesce(reply_by, '') <> 'save-format'" : ""} order by created_at desc limit 20`).bind(me.id).all();
  return json({ items: results });
}

export async function seenFeedback(env, me, id, { json, fail }) {
  const row = await env.DB.prepare("select id, reply, reply_seen_at from feedback where id = ? and user_id = ?").bind(id, me.id).first();
  if (!row) return fail(404, "not_found", "No such message.");
  if (row.reply && !row.reply_seen_at) {
    await env.DB.prepare("update feedback set reply_seen_at = ? where id = ? and user_id = ? and reply_seen_at is null").bind(new Date().toISOString(), id, me.id).run();
  }
  return json({ ok: true });
}

// ---------- team side (admin): Bearer ADMIN_API_TOKEN, the same shared secret as promovote-api ----------
async function sameSecret(a, b) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(a)), crypto.subtle.digest("SHA-256", enc.encode(b))]);
  const u = new Uint8Array(x), v = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < u.length; i++) diff |= u[i] ^ v[i];
  return diff === 0;
}
export async function isAdmin(req, env) {
  const m = /^Bearer\s+(\S+)$/.exec(req.headers.get("Authorization") || "");
  return !!(env.ADMIN_API_TOKEN && m && await sameSecret(m[1], env.ADMIN_API_TOKEN));
}

// GET /v1/admin/feedback?status=new|answered|closed&category=...&limit=100: messages with the player's language and
// diagnostics. No names: the admin page shows the player's display name itself if it wants, from dropolis-db.
export async function adminList(env, url, { json }) {
  const where = [], args = [];
  const status = url.searchParams.get("status"), category = url.searchParams.get("category");
  if (["new", "answered", "closed"].includes(status)) { where.push("f.status = ?"); args.push(status); }
  if (CATEGORIES.includes(category)) { where.push("f.category = ?"); args.push(category); }
  const limit = Math.min(200, Math.max(1, Number(url.searchParams.get("limit")) || 100));
  const { results } = await env.DB.prepare(`select f.id, f.user_id, f.category, f.text, f.app_version, f.platform, f.lang, f.mission, f.diag,
      f.created_at, f.status, f.reply, f.reply_lang, f.replied_at, f.reply_seen_at, f.reply_by, coalesce(u.is_test, 0) as is_test
    from feedback f left join users u on u.id = f.user_id ${where.length ? "where " + where.join(" and ") : ""}
    order by f.created_at desc limit ?`).bind(...args, limit).all();
  const counts = await env.DB.prepare("select status, count(*) as n from feedback group by status").all();
  return json({ items: results.map((r) => ({ ...r, diag: safeJson(r.diag) })), counts: Object.fromEntries(counts.results.map((c) => [c.status, c.n])) });
}
const safeJson = (s) => { try { return JSON.parse(s); } catch { return null; } };

// POST /v1/admin/feedback/:id/reply { reply, replyLang, replyBy } (a new reply resets reply_seen_at so the game shows it)
// POST /v1/admin/feedback/:id/close
export async function adminReply(req, env, id, { json, fail, readBody }) {
  const b = await readBody(req, 16 * 1024);
  const reply = cleanText(b?.reply);
  if (!reply || reply.length > MAX_REPLY) return fail(400, "bad_reply", `reply is 1 to ${MAX_REPLY} characters.`);
  const lang = /^[a-z]{2}(-[A-Z]{2})?$/.test(String(b.replyLang || "")) ? b.replyLang : null;
  const by = short(b.replyBy || "team", 40);
  const r = await env.DB.prepare("update feedback set reply = ?, reply_lang = ?, reply_by = ?, replied_at = ?, reply_seen_at = null, status = 'answered' where id = ?")
    .bind(reply, lang, by, new Date().toISOString(), id).run();
  if (r.meta.changes !== 1) return fail(404, "not_found", "No such message.");
  return json({ ok: true });
}
export async function adminClose(env, id, { json, fail }) {
  const r = await env.DB.prepare("update feedback set status = 'closed' where id = ?").bind(id).run();
  if (r.meta.changes !== 1) return fail(404, "not_found", "No such message.");
  return json({ ok: true });
}
