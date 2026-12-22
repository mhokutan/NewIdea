// Tracking rules of the office page (public/office-track.js). Pure functions, invented data, no
// network. Run: node --test web/landing/tests/office-track.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { INFO_STALE_MS, ageText, askKey, groupPeople, normalizeAgents, nowLabel, peopleAsking, peopleView, summaryOf, summaryView, toHtml, waitView, waitingItems } from "../public/office-track.js";

const NOW = Date.UTC(2026, 0, 15, 12, 0, 0);
const at = (ms) => new Date(NOW - ms).toISOString();
const H = 3600e3;
const row = (id, status, age, extra = {}) => ({ id, role: "Rol " + id, status, last_action: "iş " + id, needs_owner: null, updated_at: at(age), ...extra });
// The new API answer for a person whose own message is newer than the row.
const said = (id, rowStatus, kind, text, age, extra = {}) => row(id, rowStatus, 100 * H, { message: { kind, text, created_at: at(age) }, now_text: text, now_at: at(age), now_source: "message",
  now_status: { info: "working", done: "idle", blocked: "blocked", owner: "waiting_owner" }[kind] || rowStatus, ...extra });
const N = (list) => normalizeAgents(list, NOW);

test("the 6 hour boundary: exactly 6 h is fresh, one ms more is old, and old is never working", () => {
  assert.equal(INFO_STALE_MS, 6 * H);
  const [a, b, c, d, e] = N([row("a", "working", 6 * H), row("b", "working", 6 * H + 1), row("c", "offline", 9 * H), row("d", "working", 0, { updated_at: "bozuk" }), row("e", "working", -5 * H)]);
  assert.deepEqual([a.status, a.stale, b.status, b.stale, c.status, c.stale, d.status, e.status], ["working", false, "stale", true, "offline", true, "stale", "stale"]);
  assert.equal(summaryOf({ agents: [a, b, c, d, e] }, NOW).working, 1);
  const html = toHtml(peopleView([b], NOW));
  assert.match(html, /bilgi eski/);
  assert.match(html, /Son bilinen:/);
  assert.doesNotMatch(html, /Çalışıyor/);
});

test("own message: Şu an, Son biten, and the old API answer still works", () => {
  const [w, d, q, old] = N([said("a", "offline", "info", "test yazıyor", 4 * 60e3), said("b", "working", "done", "test bitti", 60e3), said("c", "idle", "question", "hangisi?", 60e3), row("d", "working", 60e3)]);
  assert.deepEqual([w.status, nowLabel(w)], ["working", "Şu an"]);
  assert.deepEqual([d.status, nowLabel(d)], ["idle", "Son biten"]);
  assert.equal(q.status, "idle");
  assert.deepEqual([old.status, old.now_text, old.now_source], ["working", "iş d", "row"]);
  const html = toHtml(peopleView([w, d, q, old], NOW));
  for (const s of ["Şu an:</b> test yazıyor", "Son biten:</b> test bitti", "Soru: hangisi?", "4 dk önce · kendi mesajı", "1 dk önce · CEO tablosu"]) assert.ok(html.includes(s), s);
});

test("what waits for the owner: cards and own asks, one rule for the counter and the list", () => {
  const agents = N([row("a", "waiting_owner", H), row("b", "idle", H, { needs_owner: "Yükleme için evet" }), said("c", "working", "owner", "Renk seçimi için evet", H, { needs_owner: "eski istek" }), row("d", "waiting_owner", 9 * H), row("e", "waiting_owner", H), row("f", "working", H)]);
  const tasks = [
    { id: "t-1", title: "Kart", status: "waiting_owner", assignee_id: "e", priority: 1, created_at: at(H), project: "store" },
    { id: "t-2", title: "Cevaplı", status: "waiting_owner", assignee_id: "f", owner_answer: "yes", created_at: at(H) },
    { id: "t-3", title: "Süren", status: "doing", assignee_id: "f", created_at: at(H) },
  ];
  assert.deepEqual(peopleAsking(agents, tasks).map((a) => a.id), ["a", "b", "c", "d"], "e has a card, an old ask still waits");
  const items = waitingItems(agents, tasks);
  assert.equal(items.length, 5);
  assert.equal(items[0].id, "t-1", "priority first");
  assert.equal(summaryOf({ agents, tasks }, NOW).waiting, items.length);
  assert.equal(items.find((x) => x.id === "ask:c").title, "Renk seçimi için evet");
  // An ask answered in this browser leaves both; a new ask from the same person is a new one.
  const done = { [askKey(agents[2])]: { answer: "yes" } };
  assert.equal(summaryOf({ agents, tasks }, NOW, done).waiting, 4);
  const again = N([said("c", "working", "owner", "Başka bir istek", 60e3)]);
  assert.equal(waitingItems(again, [], done).length, 1);
  assert.match(toHtml(waitView(Array.from({ length: 8 }, (_, i) => ({ ...items[0], id: "x" + i })), NOW)), /3 iş daha/);
});

test("a refresh of the whole table does not make anybody look active", () => {
  const bulk = { row_bulk: true, now_source: "row", now_status: "working", row_at: at(2 * 60e3), now_at: at(2 * 60e3) };
  // What the API answers after a refresh of all rows 2 minutes ago (services/api/src/office-activity.js).
  const msg = (id, kind, text, age) => said(id, "working", kind, text, age, { row_bulk: true, updated_at: at(2 * 60e3), row_at: at(2 * 60e3), message_at: at(age) });
  const people = N([msg("a", "owner", "Evet?", 3 * 60e3), msg("b", "blocked", "cihaz yok", 3 * 60e3), msg("c", "done", "bitti", 9 * 24 * H), msg("d", "info", "yazıyor", 3 * 60e3),
    row("e", "working", 2 * 60e3, bulk), row("f", "idle", 2 * 60e3, { ...bulk, now_status: "idle" }), row("g", "waiting_owner", 2 * 60e3, { ...bulk, now_status: "waiting_owner" })]);
  assert.deepEqual(people.map((a) => a.status), ["waiting_owner", "blocked", "stale", "working", "stale", "idle", "waiting_owner"]);
  assert.deepEqual(people.map((a) => a.unproven), [false, false, false, false, true, false, false]);
  const s = summaryOf({ agents: people, tasks: [] }, NOW);
  assert.deepEqual([s.working, s.waiting, s.old, s.unproven], [1, 2, 1, 1]);
  assert.match(toHtml(summaryView(s, NOW)), /1 kişi teyitsiz, yalnız tabloda/);
  const html = toHtml(peopleView([people[4]], NOW));
  assert.match(html, /Tabloda çalışıyor.*Tabloda:<\/b> iş e.*2 dk önce · CEO tablosu, toplu güncelleme/s);
  assert.doesNotMatch(html, /bilgi eski|chip-g/);
  // Only refreshed rows without any own sign: no freshness from them.
  assert.equal(summaryOf({ agents: [people[4]], tasks: [] }, NOW).last, null);
  // Closed by the table later: an old message does not reopen it, but a message newer than the row does not look closed.
  assert.equal(N([msg("h", "info", "x", 9 * H)].map((a) => ({ ...a, status: "offline" })))[0].status, "offline");
  assert.equal(N([said("i", "offline", "info", "x", 9 * H, { row_at: at(100 * H) })])[0].status, "stale");
});

test("a request does not come back after the owner answered its card", () => {
  const agents = (x) => N([said("a", "working", "owner", "Evet?", H, x)]);
  const card = (o) => [{ id: "t-1", title: "Evet?", assignee_id: "a", status: "waiting_owner", owner_answer: null, answered_at: null, created_at: at(50 * 60e3), updated_at: at(50 * 60e3), ...o }];
  const ids = (tasks, x) => waitingItems(agents(x), tasks).map((i) => i.id);
  assert.deepEqual(ids(card({})), ["t-1"], "open card: only the card");
  assert.deepEqual(ids(card({ owner_answer: "yes", answered_at: at(10 * 60e3) })), [], "answered");
  assert.deepEqual(ids(card({ status: "doing", owner_answer: "no", answered_at: at(10 * 60e3) })), [], "answered and moved on");
  assert.deepEqual(ids(card({ status: "done", updated_at: at(5 * 60e3) })), [], "finished without the button");
  assert.deepEqual(ids([], { message: { kind: "owner", text: "Evet?", created_at: at(H), closed: true } }), [], "the card left the board");
  // These do not answer this request.
  assert.deepEqual(ids(card({ owner_answer: "yes", answered_at: at(2 * H), created_at: at(3 * H) })), ["ask:a"], "answer older than the request");
  assert.deepEqual(ids(card({ status: "done", created_at: at(9 * H), updated_at: at(5 * 60e3) })), ["ask:a"], "ordinary older work finished");
  assert.deepEqual(ids(card({ owner_answer: "yes", answered_at: at(10 * 60e3), assignee_id: "b" })), ["ask:a"], "another person's card");
  // The row's own request stays until the CEO clears it, and the list says the same as the counter.
  const both = normalizeAgents([said("a", "idle", "owner", "Evet?", H, { needs_owner: "Tablodaki istek" })], NOW, card({ owner_answer: "yes", answered_at: at(10 * 60e3) }));
  assert.deepEqual(waitingItems(both, []).map((i) => i.title), ["Tablodaki istek"]);
  const html = toHtml(peopleView(normalizeAgents([said("a", "working", "owner", "Evet?", H)], NOW, card({ owner_answer: "yes", answered_at: at(10 * 60e3) })), NOW));
  assert.match(html, /İsteği cevaplandı.*Son isteği:<\/b> Evet\?/s);
  assert.doesNotMatch(html, /Senden/);
});

test("summary: two honest numbers for today, unknown stays unknown", () => {
  const agents = N([row("a", "working", 4 * 60e3)]);
  const s = (done_today, ok) => toHtml(summaryView(summaryOf({ ok, agents, tasks: [], done_today }, NOW), NOW, ["yeni-oturum"]));
  assert.match(s({ cards: 2, messages: 5 }), /<b>2<\/b> kart.*<b>5<\/b> &quot;bitti&quot; mesajı.*Kart: bugün güncellenen.*4 dk önce.*yeni-oturum/s);
  assert.match(s(null), /<b>\?<\/b> kart/);
  assert.match(s({ cards: 2, messages: null }), /<b>2<\/b> kart.*<b>\?<\/b>/s);
  assert.match(s(null, false), /okunamadı/);
  assert.doesNotMatch(s(null, false), /Şu an çalışan/);
});

test("people: grouped by department, waiting, blocked, working, idle, closed, old", () => {
  const g = groupPeople(N([row("hauling-a", "idle", H), row("hauling-b", "working", 7 * H), row("hauling-c", "blocked", H), row("hauling-d", "offline", H), row("hauling-e", "working", H), row("store-x", "waiting_owner", H), row("ceo", "idle", H)]));
  assert.deepEqual(g.map((x) => x.key), ["store", "hauling", "ceo"]);
  assert.deepEqual(g[1].people.map((a) => a.id), ["hauling-c", "hauling-e", "hauling-a", "hauling-d", "hauling-b"]);
});

test("ages in words", () => {
  assert.deepEqual([0, 59e3, 60e3, 59 * 60e3, H, 47 * H, 49 * H].map((x) => ageText(NOW - x, NOW)), ["az önce", "az önce", "1 dk önce", "59 dk önce", "1 saat önce", "47 saat önce", "2 gün önce"]);
  assert.equal(ageText(null, NOW), "zamanı bilinmiyor");
});

test("text from the data is always escaped", () => {
  const bad = '<img src=x onerror="a()">';
  const html = toHtml(peopleView(N([row("a", "waiting_owner", 0, { role: bad, last_action: bad, needs_owner: bad, model: bad })]), NOW)) + toHtml(waitView([{ id: bad, title: bad, who: bad, project: bad }], NOW)) + toHtml(summaryView(summaryOf({ agents: [] }, NOW), NOW, [bad]));
  assert.ok(!html.includes("<img"));
  assert.ok(html.includes("&lt;img src=x onerror=&quot;a()&quot;&gt;"));
});

test("at the meeting table: a mark beside the real status, the numbers do not change", () => {
  const list = N([row("hauling-a", "working", H), row("hauling-b", "idle", H)]);
  const html = toHtml(peopleView(list, NOW, null, ["hauling-a"]));
  assert.equal(html.match(/toplantıda/g).length, 1);
  assert.match(html, /data-id="hauling-a".*toplantıda.*Çalışıyor.*data-id="hauling-b"/s);
  assert.doesNotMatch(toHtml(peopleView(list, NOW)), /toplantıda/);
  assert.equal(summaryOf({ agents: list }, NOW).working, 1);
});

test("nothing of three.js is loaded before the list: only await import(), never a static import", () => {
  const src = readFileSync(new URL("../public/admin-office.js", import.meta.url), "utf8");
  const stat = [...src.matchAll(/^import\s[^;]*?from\s+"([^"]+)"/gm)].map((m) => m[1].split("?")[0]);
  assert.deepEqual(stat.sort(), ["/office-meeting.js", "/office-track.js"]);
  assert.equal([...src.matchAll(/import\("\/vendor\/three-/g)].length, 5);
  // office-meeting.js takes only the time function from office-track.js; the same address as the page, so it loads once.
  for (const [f, only] of [["office-track.js", []], ["office-meeting.js", ["./office-track.js"]]]) {
    const text = readFileSync(new URL("../public/" + f, import.meta.url), "utf8");
    assert.deepEqual([...text.matchAll(/^import\s[^;]*?from\s+"([^"?]+)/gm)].map((m) => m[1]), only);
    assert.doesNotMatch(text, /import\(/);
    for (const v of text.matchAll(/office-track\.js(\?v=\d+)/g)) assert.ok(src.includes("/office-track.js" + v[1]), "one version of office-track.js");
  }
});

test("an answer belongs to one request, not to its words", () => {
  const row = (ask_id) => N([{ id: "a", role: "Rol", status: "waiting_owner", needs_owner: "Onay bekliyor: …", ask_id, updated_at: at(60e3) }]);
  const done = { [askKey(row("aaaa")[0])]: { answer: "yes" } };
  assert.equal(waitingItems(row("aaaa"), [], done).length, 0, "answered");
  assert.equal(waitingItems(row("bbbb"), [], done).length, 1, "same words, another request: it waits");
  assert.equal(waitingItems(row(undefined), [], done).length, 1, "an answer to a known request never covers an unknown one");
  const msg = (id) => N([{ ...said("a", "working", "owner", "Onay bekliyor: …", 60e3), message: { kind: "owner", text: "Onay bekliyor: …", created_at: at(60e3), ask_id: id } }]);
  assert.notEqual(askKey(msg("m-1")[0]), askKey(msg("m-2")[0]));
});

test("the open answer box and the note to the CEO name the request", async () => {
  const page = (await import("node:fs")).readFileSync(new URL("../public/admin-office.js", import.meta.url), "utf8");
  assert.match(page, /const req = id \+ "\|" \+ \(t\.fromAgent \? askKey\(t\.agent\) \+ "\|" : ""\);/);
  assert.equal(page.split("box.dataset.card?.startsWith(req)").length - 1, 2);
  assert.match(page, /İstek no: \$\{t\.agent\.ask_id\}/);
});
