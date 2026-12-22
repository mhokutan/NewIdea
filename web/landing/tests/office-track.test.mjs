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

test("summary: two honest numbers for today, unknown stays unknown", () => {
  const agents = N([row("a", "working", 4 * 60e3)]);
  const s = (done_today, ok) => toHtml(summaryView(summaryOf({ ok, agents, tasks: [], done_today }, NOW), NOW, ["yeni-oturum"]));
  assert.match(s({ cards: 2, messages: 5 }), /<b>2<\/b> kart.*<b>5<\/b> &quot;bitti&quot; mesajı.*4 dk önce.*yeni-oturum/s);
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
  const html = toHtml(appsView(Object.values(by)));
  assert.match(html, /en az 0\.10\.0/);
  assert.match(html, /bilinmiyor[\s\S]*9\.2\.0 görüldü, test olabilir/);
});

test("app versions: cached for an hour, a failure for 5 minutes, nothing throws without a database", async () => {
  const store = new Map(), age = [];
  const cache = { match: async (k) => store.get(k)?.clone(), put: async (k, r) => { store.set(k, r); age.push(r.headers.get("Cache-Control")); } };
  let calls = 0;
  const fetcher = async () => { calls++; return { ok: true, json: async () => ({ results: [] }) }; };
  const a = await appLines({}, { fetcher, cache });
  assert.deepEqual(await appLines({}, { fetcher, cache }), a);
  assert.equal(calls, 1);
  store.clear();
  await appLines({}, { fetcher: async () => { throw new Error("x"); }, cache });
  assert.deepEqual(age, ["max-age=3600", "max-age=300"]);
});
