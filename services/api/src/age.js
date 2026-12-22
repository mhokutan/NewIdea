// Full years on a day. The day is the one where the person is: with the server's own (UTC) day, somebody in Istanbul was
// still 17 for the first three hours of the 18th birthday. The phone sends it; it counts only when it can be true
// somewhere on Earth right now (UTC-12 to UTC+14), else the server's day is used.
export function birthdayToday(sent, nowMs) {
  const own = new Date(nowMs).toISOString().slice(0, 10);
  if (typeof sent !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(sent)) return own;
  const first = new Date(nowMs - 12 * 36e5).toISOString().slice(0, 10), last = new Date(nowMs + 14 * 36e5).toISOString().slice(0, 10);
  return sent >= first && sent <= last ? sent : own;
}
export function ageOn(dob, day) {
  const [y, m, d] = day.split("-").map(Number);
  const before = m < dob.getUTCMonth() + 1 || (m === dob.getUTCMonth() + 1 && d < dob.getUTCDate());
  return y - dob.getUTCFullYear() - (before ? 1 : 0);
}
