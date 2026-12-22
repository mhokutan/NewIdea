// Who sits at the meeting table of the 3D office. Pure logic without a browser, used by admin-office.js and tested by
// tests/office-meeting.test.mjs. Messages are rows of office_messages: { id, from_id, reply_to, text, created_at }.
import { timeOf } from "./office-track.js?v=6";
export const WINDOW_MS = 60 * 60 * 1000; // who wrote in this time sits at the table
export const FALLBACK = 10; // nobody wrote for that long: the writers of the last 10 messages
const GUESTS = 2; // so many readers get a chair at a full table, the writers keep the rest
const SKEW_MS = 10 * 60 * 1000; // a clock this far ahead still counts as now; further ahead the row is not trusted

// KARAKTER lines and the KARAKTER STİL NOTU (Design Studio style note) are data only.
export const isKarakter = (m) => /^\s*KARAKTER(\s*:|\s+ST)/i.test(m?.text || "");
// Oldest first; with the same time a reply comes after its message.
export const byAge = (a, b) => (timeOf(a.created_at) || 0) - (timeOf(b.created_at) || 0) || (a.reply_to ? 1 : 0) - (b.reply_to ? 1 : 0);

// Threads for the list and the panel: [{ root, replies }] in the order of the list, every reply (also a reply to a reply)
// under the message its thread began with, oldest first. A message whose parent is not in the list begins a thread.
export function threads(list) {
  const byId = new Map(list.map((m) => [m.id, m]));
  const rootOf = (m) => {
    const seen = new Set([m.id]);
    let r = m;
    while (r.reply_to && byId.has(r.reply_to)) { r = byId.get(r.reply_to); if (seen.has(r.id)) return m; seen.add(r.id); } // a loop: on its own
    return r;
  };
  const out = new Map();
  const at = (root) => { if (!out.has(root.id)) out.set(root.id, { root, replies: [] }); return out.get(root.id); };
  const roots = list.map(rootOf);
  list.forEach((m, i) => { if (roots[i] === m) at(m); });
  for (let i = list.length - 1; i >= 0; i--) if (roots[i] !== list[i]) at(roots[i]).replies.push(list[i]); // the API sends the newest first
  for (const t of out.values()) t.replies.sort(byAge);
  return [...out.values()];
}

// known: ids that have a person in the office. seated: who sits now (keeps the chair in a tie). guests: readers who came
// for a message and wrote nothing themselves, the newest last; they take the free chairs, and at a full table the newest
// GUESTS of them get the chairs of the longest silent writers for as long as they stay. listeners: people who only take a
// chair that is free. Without guests and listeners the answer is what a page reload shows.
// Returns { ids (newest writer first, guests last), speaker, message (the newest one) }.
export function meetingPlan({ messages, known = new Set(), now = Date.now(), max = 8, seated = [], guests = [], listeners = [] }) {
  const list = (messages || []).filter((m) => m && known.has(m.from_id) && !isKarakter(m) && timeOf(m.created_at) !== null && timeOf(m.created_at) <= now + SKEW_MS).sort((a, b) => byAge(b, a));
  const recent = list.filter((m) => now - timeOf(m.created_at) <= WINDOW_MS);
  const last = new Map(); // writer -> time of their newest message
  for (const m of recent.length ? recent : list.slice(0, FALLBACK)) if (!last.has(m.from_id)) last.set(m.from_id, timeOf(m.created_at));
  const speaker = list[0]?.from_id ?? null;
  const writers = [...last.keys()].sort((a, b) => (b === speaker) - (a === speaker) || last.get(b) - last.get(a) || seated.includes(b) - seated.includes(a));
  const chairs = Math.max(0, Math.min(max - 1, Math.max(GUESTS, max - writers.length)));
  const came = [...new Set(guests)].filter((id) => known.has(id) && !writers.includes(id)), extra = came.slice(Math.max(0, came.length - chairs));
  const ids = [...writers.slice(0, max - extra.length), ...extra];
  const free = [...new Set(listeners)].filter((id) => known.has(id) && !writers.includes(id) && !extra.includes(id)).slice(0, Math.max(0, max - ids.length));
  return { ids: [...ids, ...free], speaker, message: list[0] || null };
}
