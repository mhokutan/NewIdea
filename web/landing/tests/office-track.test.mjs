// Tracking rules of the office page (public/office-track.js, src/app-versions.js). Pure functions, invented data, no
// network. Run: node --test web/landing/tests/office-track.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { INFO_STALE_MS, ageText, appsView, askKey, groupPeople, normalizeAgents, nowLabel, peopleAsking, peopleView, summaryOf, summaryView, toHtml, waitView, waitingItems } from "../public/office-track.js";
import { appLines, appleVersions, buildLines, newest } from "../src/app-versions.js";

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

test("app versions: live, missing, none, unknown; Android only from our own data", async () => {
  assert.equal(newest(["1.9.0", "1.10", "57", "1.10.0-beta", null]), "1.10");
  const res = (o, ok = true) => async () => ({ ok, json: async () => o });
  assert.equal(await appleVersions(res({}, false)), null);
  assert.equal(await appleVersions(async () => { throw new Error("timeout"); }), null);
  assert.equal(await appleVersions(res({ nope: 1 })), null);
  const apple = await appleVersions(res({ results: [{ trackId: 6819894584, version: "9.1.0", currentVersionReleaseDate: at(48 * H) }] }));
  const facts = { reviews: [{ product_id: "dropolis", version: "0.9.2", at: at(H) }, { product_id: "dropolis", version: "0.10.0", at: at(2 * H) }, { product_id: "poleris", version: "88", at: at(H) }], seen: [{ version: "9.2.0" }] };
  const by = Object.fromEntries(buildLines(apple, facts).map((x) => [x.key, x]));
  assert.deepEqual([by.promovote.ios.state, by.promovote.ios.version, by.poleris.ios.state, by.dropolis.ios.state], ["live", "9.1.0", "missing", "none"]);
  assert.deepEqual([by.dropolis.android.version, by.poleris.android.state, by.promovote.android.seen], ["0.10.0", "unknown", "9.2.0"]);
  assert.equal(buildLines(null, facts).find((x) => x.key === "poleris").ios.state, "unknown");
  // A version without a dot is a version; an unreadable one is "unknown", never "not in the store".
  const odd = Object.fromEntries(buildLines(await appleVersions(res({ results: [{ trackId: 6819894584, version: "3" }, { trackId: 6792844860, version: "beta" }] })), facts).map((x) => [x.key, x.ios]));
  assert.deepEqual([odd.promovote.state, odd.promovote.version, odd.poleris.state, odd.haulingempire.state], ["live", "3", "unknown", "missing"]);
  assert.match(toHtml(appsView([{ key: "poleris", name: "P", ios: odd.poleris, android: {} }])), /bilinmiyor.*yayında, sürüm okunamadı/);
  assert.equal(await appleVersions(res({ resultCount: 0, results: [] })), null, "nothing at all proves nothing");
  const html = toHtml(appsView(Object.values(by)));
  assert.match(html, /en az 0\.10\.0/);
  assert.match(html, /bilinmiyor[\s\S]*9\.2\.0 görüldü, test olabilir/);
});

test("app versions: cached for an hour, a failure for 5 minutes, nothing throws without a database", async () => {
  const store = new Map(), age = [];
  const cache = { match: async (k) => store.get(k)?.clone(), put: async (k, r) => { store.set(k, r); age.push(r.headers.get("Cache-Control")); } };
  let calls = 0;
  const fetcher = async () => { calls++; return { ok: true, json: async () => ({ results: [{ trackId: 6819894584, version: "9.1.0" }] }) }; };
  const a = await appLines({}, { fetcher, cache });
  assert.deepEqual(await appLines({}, { fetcher, cache }), a);
  assert.equal(calls, 1);
  store.clear();
  await appLines({}, { fetcher: async () => { throw new Error("x"); }, cache });
  store.clear();
  await appLines({}, { fetcher: async () => ({ ok: true, json: async () => ({ results: [] }) }), cache });
  assert.deepEqual(age, ["max-age=3600", "max-age=300", "max-age=300"]);
});
