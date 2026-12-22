// Who sits at the meeting table of the 3D office. Pure logic without a browser, used by admin-office.js and tested by
// tests/office-meeting.test.mjs. Messages are rows of office_messages: { id, from_id, reply_to, text, created_at }.
export const WINDOW_MS = 60 * 60 * 1000; // who wrote in this time sits at the table
export const FALLBACK = 10; // nobody wrote for that long: the writers of the last 10 messages
const SKEW_MS = 10 * 60 * 1000; // a clock this far ahead still counts as now; further ahead the row is not trusted

// KARAKTER lines and the KARAKTER STİL NOTU (Design Studio style note) are data only.
export const isKarakter = (m) => /^\s*KARAKTER(\s*:|\s+ST)/i.test(m?.text || "");
// Oldest first; with the same time a reply comes after its message.
export const byAge = (a, b) => (Date.parse(a.created_at) || 0) - (Date.parse(b.created_at) || 0) || (a.reply_to ? 1 : 0) - (b.reply_to ? 1 : 0);

// known: ids that have a person in the office. seated: who sits now (keeps the chair in a tie). guests: readers who came
// for a message and wrote nothing themselves. listeners: people who only take a chair that is free. excused: Map id -> time of the last message of a writer who gave the chair
// to a guest; that person comes back only with a new message.
// Returns { ids (newest writer first, guests last), speaker, message (the newest one), excused }.
export function meetingPlan({ messages, known = new Set(), now = Date.now(), max = 8, seated = [], guests = [], listeners = [], excused = new Map() }) {
  const list = (messages || []).filter((m) => m && known.has(m.from_id) && !isKarakter(m) && Date.parse(m.created_at) <= now + SKEW_MS).sort((a, b) => byAge(b, a));
  const recent = list.filter((m) => now - Date.parse(m.created_at) <= WINDOW_MS);
  const last = new Map(); // writer -> time of their newest message
  for (const m of recent.length ? recent : list.slice(0, FALLBACK)) if (!last.has(m.from_id)) last.set(m.from_id, Date.parse(m.created_at));
  const speaker = list[0]?.from_id ?? null;
  const writers = [...last.keys()].filter((id) => id === speaker || !(last.get(id) <= excused.get(id)))
    .sort((a, b) => (b === speaker) - (a === speaker) || last.get(b) - last.get(a) || seated.includes(b) - seated.includes(a));
  const extra = [...new Set(guests)].filter((id) => known.has(id) && !writers.includes(id)).slice(0, Math.max(0, max - 1));
  const out = new Map([...excused].filter(([id, t]) => last.get(id) <= t));
  const room = Math.max(1, max - extra.length);
  if (extra.length) for (const id of writers.slice(room, max)) out.set(id, last.get(id));
  const ids = [...writers.slice(0, room), ...extra];
  const free = [...new Set(listeners)].filter((id) => known.has(id) && !writers.includes(id) && !extra.includes(id)).slice(0, Math.max(0, max - ids.length));
  return { ids: [...ids, ...free], speaker, message: list[0] || null, excused: out };
}
