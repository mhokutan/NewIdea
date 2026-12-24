// Office tracking (promovote.com/admin/office): what each session does now, from two sources that already exist.
//   row      office_agents (last_action, updated_at), written by the CEO session, often for everybody at once
//   message  the session's own newest line in office_messages (kind info, done, question, answer, blocked, owner)
// The newer one wins, but a refresh of the whole table at once is no news about one person: then the own message wins
// even when it is older. Read only: nothing here writes. When office_messages is missing the answer is the row alone.
// Pure functions first (tests: test/office-activity.test.mjs), the two reads at the end.

export const TEXT_MAX = 280;
const FUTURE_MS = 10 * 60 * 1000; // a time further ahead than this is a wrong clock, not news
const BULK_ROWS = 5, BULK_MS = 10 * 1000; // this many rows inside this time = one refresh of the whole table
const DAY_MS = 24 * 3600 * 1000;
const READ_DAYS = 30, READ_ROWS = 1000; // newest messages read per answer; a session silent for longer has only its row

// ---- text filter ----
// The same rule as the office page (emails, links, long tokens, 7 or more digits), plus numbers written in groups
// (phone, card, IBAN), "password: x" pairs, keys with a known start and codes in groups. Dates stay readable.
// Always mask BEFORE cutting a text.
const DATE = /((?<![\w-])\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?Z?)?(?![\w@-])|(?<![\w.-])(?:0?[1-9]|[12]\d|3[01])\.(?:0?[1-9]|1[0-2])\.20\d{2}(?![\w@-]|\.\d))/;
const MASKS = [
  /\S+@\S+/g,
  /[\w.+-]+\s{0,3}(?:@|[([]at[)\]])\s{0,3}[\w-]+(?:\.[\w-]+)+/gi,
  /https?:\/\/\S+/gi,
  /(?<![\p{L}\d])www\.\S+/giu,
  /(?<![\w.-])[\w-]+(?:\.[\w-]+)+[^\s?]*\?\S+/g,
  /(?<![\p{L}\d])(?:api[ _-]?key|key|token|secret|password|passcode|şifresi|şifre|parola|anahtarı|anahtar|bearer)(?:\s*[:=]\s*|\s+(?=\S*\d))\S+/giu,
  /(?<![A-Za-z0-9])(?:sk|pk|rk|whsec|gh[opsur]|github_pat|xox[a-z]|glpat|cfut)[-_][A-Za-z0-9][A-Za-z0-9_.-]{7,}/gi,
  /(?<![A-Za-z0-9])(?:AKIA|AIza|eyJ)[A-Za-z0-9_.-]{8,}/gi,
  /(?<![A-Za-z0-9])[A-Z]{2}\d{2}(?:[ -]?[A-Z0-9]{4}){2,7}(?:[ -]?[A-Z0-9]{1,3})?(?![A-Za-z0-9])/g,
  /(?<![A-Za-z0-9-])[A-Z0-9]{4,}(?:-[A-Z0-9]{4,}){2,}(?![A-Za-z0-9])/g,
  /(?<![A-Za-z0-9_-])[A-Za-z0-9_-]{28,}(?![A-Za-z0-9_-])/g,
  /(?<![A-Za-z0-9])(?=[A-Za-z]*\d)(?=\d*[A-Za-z])[A-Za-z0-9]{16,}(?![A-Za-z0-9])/g,
  /\+\d[\d\s().-]{6,}\d/g,
  /(?<!\d)0?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}(?!\d)/g,
  /(?<![\d.])(?=\d(?:[ .-]?\d){8})\d{2,}(?:[ .-]\d{2,})+/g,
  /(?<!\d)\d(?: \d){8,}(?!\d)/g,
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

const realTime = (v, now) => { const t = timeOf(v); return t !== null && t <= now + FUTURE_MS ? t : null; };
// Ids of the rows that were written together (separate UPDATE statements differ by milliseconds or seconds).
export function bulkRows(rows) {
  const list = rows.map((a) => ({ id: a.id, t: timeOf(a.updated_at) })).filter((x) => x.t !== null).sort((x, y) => x.t - y.t);
  const ids = new Set();
  for (let i = 0; i + BULK_ROWS <= list.length; i++) {
    if (list[i + BULK_ROWS - 1].t - list[i].t <= BULK_MS) for (let k = i; k < i + BULK_ROWS; k++) ids.add(list[k].id);
  }
  return ids;
}
// The owner's request in a message is closed when a card of the same person was answered after it, or was opened after
// it and is finished. (The page has the same rule for the cards on the board; here also cards that left the board.)
export function requestClosed(id, at, cards) {
  return at !== null && cards.some((t) => t.assignee_id === id && (t.owner_answer ? timeOf(t.answered_at || t.updated_at) > at : t.status === "done" && timeOf(t.created_at) > at));
}

// One id per request, made from the text before it is masked: two requests that look the same on the page stay two, and
// an answer belongs to one of them only. A request in a message has the message's own id.
export async function rowAskIds(rows) {
  const out = new Map(), enc = new TextEncoder();
  await Promise.all(rows.map(async (a) => {
    if (!a.needs_owner && a.status !== "waiting_owner") return;
    const raw = JSON.stringify([a.id, a.needs_owner || "", a.needs_owner ? "" : a.last_action || ""]);
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(raw)));
    out.set(a.id, [...h.slice(0, 8)].map((x) => x.toString(16).padStart(2, "0")).join(""));
  }));
  return out;
}

// rows: office_agents. latest: each sender's newest message { from_id, kind, text, created_at }. cards: answered or
// finished office_tasks.
export function addActivity(rows, latest, now = Date.now(), cards = [], askIds = new Map()) {
  const bySender = new Map(latest.map((m) => [m.from_id, m]));
  const bulk = bulkRows(rows);
  return rows.map((a) => {
    const m = bySender.get(a.id) || null, row_bulk = bulk.has(a.id);
    const rowT = realTime(a.updated_at, now), msgT = m ? realTime(m.created_at, now) : null;
    const newer = msgT !== null && (rowT === null || msgT > rowT);
    const byMessage = newer || (msgT !== null && row_bulk);
    const message = m ? { kind: m.kind, text: cleanText(m.text), created_at: m.created_at, ...(m.kind === "owner" ? { closed: requestClosed(a.id, msgT, cards), ask_id: m.id ?? null } : {}) } : null;
    const at = byMessage ? msgT : rowT;
    const action = a.last_action ? cleanText(a.last_action) : null;
    const rowAsks = !newer && a.status === "waiting_owner"; // the refresh repeats an open request: it stays open
    return {
      ...a,
      last_action: a.last_action ? maskText(a.last_action) : a.last_action,
      needs_owner: a.needs_owner ? maskText(a.needs_owner) : a.needs_owner,
      message,
      ask_id: askIds.get(a.id) ?? null, // the request on the row itself
      now_text: byMessage ? message.text : action,
      now_at: at === null ? null : new Date(at).toISOString(),
      now_status: (byMessage && !rowAsks && FROM_KIND[m.kind]) || a.status,
      now_source: byMessage ? "message" : "row",
      row_at: rowT === null ? null : new Date(rowT).toISOString(),
      message_at: msgT === null ? null : new Date(msgT).toISOString(),
      row_bulk, // the row's time is a refresh of the whole table, no proof that this person works now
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
// Newest message per sender. The rows come newest first, but by text ("2026-01-01 10:00" sorts before "2026-01-01T09"),
// so the real times decide.
function newestPerSender(rows, now) {
  const best = new Map();
  for (const m of rows) {
    const t = realTime(m.created_at, now), b = best.get(m.from_id);
    if (t !== null && (!b || t > b.t)) best.set(m.from_id, { m, t });
  }
  return [...best.values()].map((x) => x.m);
}
// Everything the office answer adds: agents with activity, unknown senders, finished today (two separate counts;
// null = that table is missing). cards = done cards whose last update is today: a card has no finish time of its own.
// The page asks every 30 seconds and messages only grow, so they are read through the index on created_at: plain day
// texts as bounds (they fit every time format, one day of room for time zones), the exact check in JS.
export async function officeActivity(db, agents, now = Date.now()) {
  const day = (ms) => new Date(ms).toISOString().slice(0, 10);
  const since = now - 26 * 3600 * 1000, until = day(now + 2 * DAY_MS); // a New York day has up to 25 h
  const [recent, cards, reports] = await Promise.all([
    rowsOr(null, db.prepare("select id, from_id, kind, text, created_at from office_messages where created_at >= ? and created_at < ? order by created_at desc, rowid desc limit ?").bind(day(now - READ_DAYS * DAY_MS), until, READ_ROWS)),
    rowsOr(null, db.prepare("select updated_at as at from office_tasks where status = 'done' and julianday(updated_at) >= julianday(?)").bind(new Date(since).toISOString())),
    rowsOr(null, db.prepare("select created_at as at from office_messages where created_at >= ? and created_at < ? and kind = 'done' and from_id != 'owner'").bind(day(since - DAY_MS), until)),
  ]);
  const latest = newestPerSender(recent || [], now);
  const closers = latest.some((m) => m.kind === "owner")
    ? await rowsOr([], db.prepare("select assignee_id, status, owner_answer, answered_at, created_at, updated_at from office_tasks where assignee_id is not null and (owner_answer is not null or status = ?)").bind("done")) : [];
  const count = (rows) => (rows ? countToday(rows.map((r) => r.at), now) : null);
  return {
    agents: addActivity(agents, latest, now, closers, await rowAskIds(agents)),
    unknown_senders: unknownSenders(agents, latest),
    done_today: { day: newYorkDay(now), cards: count(cards), messages: count(reports) },
  };
}
