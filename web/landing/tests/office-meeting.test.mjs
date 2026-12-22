// Who sits at the meeting table of the 3D office (public/office-meeting.js, pure logic, no browser and no server).
// Run from the repo root: node --test web/landing/tests/office-meeting.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { byAge, isKarakter, meetingPlan, threads } from "../public/office-meeting.js";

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

test("a reader who has not written sits too: free chairs first, then the longest silent writers make room", () => {
  assert.deepEqual(plan([msg("a", 0, { to_id: "b" })], { guests: ["b"] }).ids, ["a", "b"]);
  assert.deepEqual(plan([msg("a", 0)], { guests: ["a", "nobody"] }).ids, ["a"], "a writer or an unknown id is not a guest");
  const list = [msg("a", 0), msg("b", 5), msg("c", 9)];
  assert.deepEqual(plan(list, { max: 3, guests: ["d"] }).ids, ["a", "b", "d"]);
  assert.deepEqual(plan(list, { max: 3 }).ids, ["a", "b", "c"], "the guest went back, so c gets the chair again");
  assert.deepEqual(plan(list, { max: 8, guests: ["d", "e", "f", "g", "h"] }).ids.length, 8, "free chairs are for every reader");
  // Listeners of a message to everyone only take free chairs, nobody leaves for them.
  assert.deepEqual(plan(list, { max: 4, listeners: ["d", "e", "a", "nobody"] }).ids, ["a", "b", "c", "d"]);
  assert.deepEqual(plan(list, { max: 3, listeners: ["d", "e"] }).ids, ["a", "b", "c"]);
  // The speaker always keeps the chair.
  assert.deepEqual(plan(list, { max: 1, guests: ["d", "e"] }).ids, ["a"]);
});

test("one person writes to many silent readers: writers keep most chairs, and all are back when the readers left", () => {
  for (const max of [8, 6]) {
    const list = IDS.slice(0, max).map((id, i) => msg(id, 10 + i)), readers = ["r1", "r2", "r3", "r4", "r5", "r6", "r7"], all = new Set([...IDS, ...readers]), guests = [];
    let seated = plan(list, { max }).ids;
    readers.forEach((r, i) => {
      list.unshift(msg("a", 7 - i, { to_id: r }));
      guests.push(r);
      const p = plan(list, { known: all, max, seated, guests });
      assert.equal(p.ids.length, max);
      assert.deepEqual(p.ids.filter((id) => all.has(id) && !guests.includes(id)), IDS.slice(0, Math.max(max - 2, max - guests.length)), "at most 2 writers make room");
      assert.deepEqual(p.ids.slice(-Math.min(2, guests.length)), guests.slice(-2), "the readers of the newest messages sit");
      seated = p.ids;
    });
    assert.deepEqual(plan(list, { known: all, max, seated }).ids, IDS.slice(0, max), "the same as after a reload");
  }
});

test("a time without a zone is UTC, as in the rest of the page", () => {
  const plain = (min) => new Date(NOW - min * MIN).toISOString().slice(0, 19).replace("T", " ");
  assert.deepEqual(plan([msg("a", 0, { created_at: plain(59) }), msg("b", 0, { created_at: plain(61) }), msg("c", 5)]).ids, ["c", "a"]);
});

test("threads: every reply under the message its thread began with, oldest first; loops and missing parents show too", () => {
  const m = (id, reply_to, min) => ({ id, reply_to, text: id, created_at: new Date(NOW - min * MIN).toISOString() });
  const show = (list) => threads(list).map((t) => [t.root.id, ...t.replies.map((r) => r.id)].join(">"));
  assert.deepEqual(show([m("other", null, 1), m("r3", "r2", 2), m("r2", "r1", 3), m("r1", "top", 4), m("side", "top", 2.5), m("top", null, 9)]), ["other", "top>r1>r2>side>r3"]);
  assert.deepEqual(show([m("r2", "r1", 3), m("r1", "gone", 4)]), ["r1>r2"]);
  const loop = [m("x", "y", 1), m("y", "x", 2), m("z", "y", 0), m("self", "self", 3)];
  assert.deepEqual(threads(loop).flatMap((t) => [t.root.id, ...t.replies.map((r) => r.id)]).sort(), ["self", "x", "y", "z"]);
  assert.deepEqual(threads([]), []);
});
