// Office tracking (promovote.com/admin/office): what each session does now, from two sources that already exist.
//   row      office_agents (last_action, updated_at), written by the CEO session, often for everybody at once
//   message  the session's own newest line in office_messages (kind info, done, question, answer, blocked, owner)
// The newer one wins. Read only: nothing here writes. When office_messages is missing the answer is the row alone.
// Pure functions first (tests: test/office-activity.test.mjs), the two reads at the end.

export const TEXT_MAX = 280;
const FUTURE_MS = 10 * 60 * 1000; // a time further ahead than this is a wrong clock, not news
const BULK_ROWS = 5; // this many rows with the very same time = one refresh of the whole table

// ---- text filter ----
// The same rule as the office page (emails, links, long tokens, 7 or more digits), plus phone numbers with spaces,
// "password: x" pairs and short keys with a known start. Dates stay readable. Always mask BEFORE cutting a text.
const DATE = /((?<![\w-])\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?Z?)?(?![\w@-]))/;
const MASKS = [
  /\S+@\S+/g,
  /https?:\/\/\S+/gi,
  /(?<![\p{L}\d])(?:api[ _-]?key|key|token|secret|password|passcode|şifresi|şifre|parola|anahtarı|anahtar|bearer)(?:\s*[:=]\s*|\s+(?=\S*\d))\S+/giu,
  /(?<![A-Za-z0-9])(?:sk|pk|rk|whsec|gh[opsur]|github_pat|xox[a-z]|AKIA|AIza|eyJ|glpat|cfut)[-_]?[A-Za-z0-9][A-Za-z0-9_.-]{7,}/g,
  /(?<![A-Za-z0-9_-])[A-Za-z0-9_-]{28,}(?![A-Za-z0-9_-])/g,
  /(?<![A-Za-z0-9])(?=[A-Za-z]*\d)(?=\d*[A-Za-z])[A-Za-z0-9]{16,}(?![A-Za-z0-9])/g,
  /\+\d[\d\s().-]{6,}\d/g,
  /(?<!\d)0?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}(?!\d)/g,
  /\d{7,}/g,
];
export function maskText(text) {
  return String(text ?? "").split(DATE)
    .map((part, i) => (i % 2 ? part : MASKS.reduce((s, re) => s.replace(re, "…"), part))).join("");
}
export function cleanText(text, max = TEXT_MAX) {
  const s = maskText(text).replace(/\s+/g, " ").trim();
  const chars = [...s];
  return chars.length > max ? chars.slice(0, max - 1).join("").trimEnd() + "…" : s;
}

// ---- time ----
// D1 writes ISO times with Z; a session may write "2026-01-01 10:00:00" (also UTC). Anything else: null.
export function timeOf(value) {
  const s = String(value ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return null;
  const iso = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(s.slice(10)) ? s : s.replace(" ", "T") + (s.length > 10 ? "Z" : "");
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : null;
}
const nyDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });
export const newYorkDay = (ms) => nyDay.format(new Date(ms));
export function countToday(values, now = Date.now()) {
  const today = newYorkDay(now);
  return values.filter((v) => { const t = timeOf(v); return t !== null && t <= now + FUTURE_MS && newYorkDay(t) === today; }).length;
}

// ---- agents ----
const FROM_KIND = { info: "working", done: "idle", blocked: "blocked", owner: "waiting_owner" }; // question, answer: keep the row

// rows: office_agents. latest: each sender's newest message { from_id, kind, text, created_at }.
export function addActivity(rows, latest, now = Date.now()) {
  const bySender = new Map(latest.map((m) => [m.from_id, m]));
  const same = new Map();
  for (const a of rows) same.set(a.updated_at, (same.get(a.updated_at) || 0) + 1);
  return rows.map((a) => {
    const m = bySender.get(a.id) || null;
    const real = (v) => { const t = timeOf(v); return t !== null && t <= now + FUTURE_MS ? t : null; };
    const rowT = real(a.updated_at), msgT = m ? real(m.created_at) : null;
    const byMessage = msgT !== null && (rowT === null || msgT > rowT);
    const message = m ? { kind: m.kind, text: cleanText(m.text), created_at: m.created_at } : null;
    const at = byMessage ? msgT : rowT;
    const action = a.last_action ? cleanText(a.last_action) : null;
    return {
      ...a,
      last_action: a.last_action ? maskText(a.last_action) : a.last_action,
      needs_owner: a.needs_owner ? maskText(a.needs_owner) : a.needs_owner,
      message,
      now_text: byMessage ? message.text : action,
      now_at: at === null ? null : new Date(at).toISOString(),
      now_status: (byMessage && FROM_KIND[m.kind]) || a.status,
      now_source: byMessage ? "message" : "row",
      row_at: rowT === null ? null : new Date(rowT).toISOString(),
      message_at: msgT === null ? null : new Date(msgT).toISOString(),
      row_bulk: same.get(a.updated_at) >= BULK_ROWS, // the row's time is a refresh of the whole table
    };
  });
}
// Senders without a row in office_agents ("owner" is the founder, not a session).
export function unknownSenders(rows, latest) {
  const known = new Set(rows.map((a) => a.id));
  return [...new Set(latest.map((m) => String(m.from_id)))].filter((id) => id !== "owner" && !known.has(id))
    .sort().slice(0, 50).map((id) => cleanText(id, 64));
}

// ---- reads ----
async function rowsOr(fallback, stmt) {
  try { return (await stmt.all()).results; } catch { return fallback; } // table not there yet
}
// Everything the office answer adds: agents with activity, unknown senders, finished today (two separate counts;
// null = that table is missing).
export async function officeActivity(db, agents, now = Date.now()) {
  const until = new Date(now + FUTURE_MS).toISOString(), since = new Date(now - 26 * 3600 * 1000).toISOString(); // a New York day has up to 25 h
  const [latest, cards, reports] = await Promise.all([
    rowsOr(null, db.prepare(`select from_id, kind, text, created_at from (
        select from_id, kind, text, created_at, row_number() over (partition by from_id order by julianday(created_at) desc, rowid desc) as n
        from office_messages where julianday(created_at) <= julianday(?)) where n = 1 limit 500`).bind(until)),
    rowsOr(null, db.prepare("select updated_at as at from office_tasks where status = 'done' and julianday(updated_at) >= julianday(?)").bind(since)),
    rowsOr(null, db.prepare("select created_at as at from office_messages where kind = 'done' and from_id != 'owner' and julianday(created_at) >= julianday(?)").bind(since)),
  ]);
  const count = (rows) => (rows ? countToday(rows.map((r) => r.at), now) : null);
  return {
    agents: addActivity(agents, latest || [], now),
    unknown_senders: unknownSenders(agents, latest || []),
    done_today: { day: newYorkDay(now), cards: count(cards), messages: count(reports) },
  };
}
