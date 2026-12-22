// Who sits at the meeting table of the 3D office (public/office-meeting.js, pure logic, no browser and no server).
// Run from the repo root: node --test web/landing/tests/office-meeting.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { byAge, isKarakter, meetingPlan } from "../public/office-meeting.js";

const NOW = Date.parse("2026-12-22T12:00:00.000Z"), MIN = 60000;
const IDS = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l"];
const known = new Set(IDS);
let n = 0;
const msg = (from, minutesAgo, more = {}) => ({ id: "m" + ++n, from_id: from, to_id: "all", kind: "info", text: "Örnek", reply_to: null, created_at: new Date(NOW - minutesAgo * MIN).toISOString(), ...more });
// The API sends the newest first; the plan must not depend on it.
const plan = (messages, more = {}) => meetingPlan({ messages, known, now: NOW, ...more });

test("no messages: nobody sits, nobody speaks, nothing throws", () => {
  for (const messages of [[], undefined, null, [null], [{}]]) {
    const p = plan(messages);
    assert.deepEqual([p.ids, p.speaker, p.message], [[], null, null]);
  }
  assert.deepEqual(meetingPlan({}).ids, []);
});

test("writers of the last 60 minutes sit, newest first, once each; the newest one speaks", () => {
  const p = plan([msg("a", 50), msg("b", 5), msg("a", 2), msg("c", 30)]);
  assert.deepEqual(p.ids, ["a", "b", "c"]);
  assert.equal(p.speaker, "a");
  assert.equal(p.message.created_at, new Date(NOW - 2 * MIN).toISOString());
});

test("window edge: exactly 60 minutes still sits, one millisecond more does not", () => {
  assert.deepEqual(plan([msg("a", 1), msg("b", 60)]).ids, ["a", "b"]);
  assert.deepEqual(plan([msg("a", 1), msg("b", 60 + 1 / MIN)]).ids, ["a"]);
});

test("fallback: nobody wrote for an hour, the writers of the last 10 messages sit", () => {
  const list = [msg("a", 61), msg("b", 70), ...Array.from({ length: 8 }, (_, i) => msg("a", 80 + i)), msg("c", 100)];
  const p = plan(list);
  assert.deepEqual(p.ids, ["a", "b"], "c wrote the 11th message");
  assert.equal(p.speaker, "a");
  // One fresh message ends the fallback: the others walk back.
  assert.deepEqual(plan([msg("d", 0), ...list]).ids, ["d"]);
});

test("cap: 8 people, or 6 on a phone; the longest silent one gives the chair to a newcomer", () => {
  const list = IDS.slice(0, 9).map((id, i) => msg(id, i + 1));
  assert.deepEqual(plan(list).ids, IDS.slice(0, 8));
  assert.deepEqual(plan(list, { max: 6 }).ids, IDS.slice(0, 6));
  const next = plan([msg("l", 0), ...list], { seated: IDS.slice(0, 8) });
  assert.deepEqual(next.ids, ["l", ...IDS.slice(0, 7)], "h was silent the longest");
  assert.equal(next.speaker, "l");
  assert.deepEqual(plan([msg("a", 90), msg("b", 91), msg("c", 92)], { max: 2 }).ids, ["a", "b"], "the fallback has the cap too");
});

test("tie at the cap: who already sits keeps the chair; a reply is newer than its message", () => {
  const list = [msg("a", 1), msg("b", 5), msg("c", 5)];
  assert.deepEqual(plan(list, { max: 2 }).ids, ["a", "b"]);
  assert.deepEqual(plan(list, { max: 2, seated: ["c"] }).ids, ["a", "c"]);
  const q = msg("a", 3), r = msg("b", 3, { reply_to: q.id });
  assert.equal(plan([q, r]).speaker, "b");
  assert.equal(plan([r, q]).speaker, "b");
  assert.deepEqual([r, q].sort(byAge).map((m) => m.id), [q.id, r.id], "oldest first, the reply last");
});

test("KARAKTER lines are data: they never seat anyone, never speak and do not fill the last 10", () => {
  for (const t of ["KARAKTER: ad=Deniz", " karakter : x", "KARAKTER STİL NOTU: ..."]) assert.ok(isKarakter({ text: t }), t);
  for (const t of ["Karakterler hazır", "Yeni KARAKTER: x", "", null]) assert.ok(!isKarakter({ text: t }), String(t));
  assert.deepEqual(plan([msg("b", 0, { text: "KARAKTER: ad=Deniz" }), msg("a", 5)]).ids, ["a"]);
  assert.deepEqual(plan([msg("b", 0, { text: "KARAKTER: ad=Deniz" })]).ids, []);
  assert.deepEqual(plan([...Array.from({ length: 12 }, () => msg("b", 70, { text: "KARAKTER: x" })), msg("a", 90)]).ids, ["a"]);
});

test("unknown writers (the owner, a removed session) are skipped", () => {
  const p = plan([msg("owner", 0), msg("gone-session", 1), msg("a", 2)]);
  assert.deepEqual([p.ids, p.speaker], [["a"], "a"]);
  assert.deepEqual(plan([msg("owner", 0)]).ids, []);
  // Only the owner wrote in the last hour: the room still shows the last people who talked.
  assert.deepEqual(plan([...Array.from({ length: 12 }, () => msg("owner", 1)), msg("a", 90)]).ids, ["a"]);
});

test("clock skew: a few minutes in the future counts as now, a broken date never counts", () => {
  assert.deepEqual(plan([msg("a", -3), msg("b", 1)]).ids, ["a", "b"]);
  assert.deepEqual(plan([msg("a", -10), msg("b", 1)]).ids, ["a", "b"]);
  assert.deepEqual(plan([msg("a", -60 * 24), msg("b", 1)]).ids, ["b"], "a day ahead would never leave");
  assert.deepEqual(plan([msg("a", 0, { created_at: "yarın" }), msg("c", 0, { created_at: null }), msg("b", 1)]).ids, ["b"]);
});

test("a reader who has not written sits too; at a full table the longest silent writer leaves and stays away", () => {
  assert.deepEqual(plan([msg("a", 0, { to_id: "b" })], { guests: ["b"] }).ids, ["a", "b"]);
  assert.deepEqual(plan([msg("a", 0)], { guests: ["a", "nobody"] }).ids, ["a"], "a writer or an unknown id is not a guest");
  const list = [msg("a", 0), msg("b", 5), msg("c", 9)];
  const full = plan(list, { max: 3, guests: ["d"] });
  assert.deepEqual(full.ids, ["a", "b", "d"]);
  assert.deepEqual([...full.excused.keys()], ["c"]);
  // The guest went back: c does not run in and out, only a new message brings c again.
  assert.deepEqual(plan(list, { max: 3, excused: full.excused }).ids, ["a", "b"]);
  assert.deepEqual(plan([msg("c", -1), ...list], { max: 3, excused: full.excused }).ids, ["c", "a", "b"]);
  // Listeners of a message to everyone only take free chairs, nobody leaves for them.
  assert.deepEqual(plan(list, { max: 4, listeners: ["d", "e", "a", "nobody"] }).ids, ["a", "b", "c", "d"]);
  const nobodyOut = plan(list, { max: 3, listeners: ["d", "e"] });
  assert.deepEqual([nobodyOut.ids, nobodyOut.excused.size], [["a", "b", "c"], 0]);
  // The speaker always keeps the chair.
  assert.deepEqual(plan(list, { max: 1, guests: ["d", "e"] }).ids, ["a"]);
});
