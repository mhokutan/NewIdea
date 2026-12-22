// Office tracking: GET /v1/admin/office with activity from office_messages. In-memory D1, invented rows, no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { d1 } from "./d1-shim.mjs";
import { addActivity, bulkRows, cleanText, countToday, maskText, newYorkDay, officeActivity, timeOf, unknownSenders } from "../src/office-activity.js";

const M = new URL("../office-migrations/", import.meta.url).pathname;
const MESSAGES = `create table office_messages (id text primary key, from_id text not null, to_id text not null default 'all',
  kind text not null default 'info' check (kind in ('info','done','question','answer','blocked','owner')),
  text text not null check (length(text) between 1 and 1500), reply_to text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
  create index if not exists office_messages_time on office_messages(created_at)`;
const ago = (min) => new Date(Date.now() - min * 60000).toISOString();

function world({ messages = true, files = ["0001_office.sql", "0002_office_mail.sql", "0003_office_tasks.sql", "0004_office_task_stage.sql", "0005_office_skills.sql"] } = {}) {
  const OFFICE_DB = d1(files.map((f) => M + f));
  const db = OFFICE_DB.sqlite;
  if (messages) db.exec(MESSAGES);
  let n = 0;
  return {
    db,
    agent: (id, status, action, at, needs = null) => db.prepare("insert into office_agents (id, role, status, last_action, needs_owner, updated_at) values (?, ?, ?, ?, ?, ?)").run(id, "Rol " + id, status, action, needs, at),
    msg: (from, kind, text, at) => db.prepare("insert into office_messages (id, from_id, kind, text, created_at) values (?, ?, ?, ?, ?)").run("m-" + String(++n).padStart(8, "0"), from, kind, text, at),
    get: async (token = "admin-token-123") => {
      const r = await worker.fetch(new Request("https://api.test/v1/admin/office", { headers: { "X-Admin-Token": token } }),
        { OFFICE_DB, DB: d1([]), BETTER_AUTH_SECRET: "x".repeat(40), API_URL: "https://api.test", ADMIN_API_TOKEN: "admin-token-123" }, { waitUntil() {}, passThroughOnException() {} });
      return { status: r.status, body: await r.json() };
    },
  };
}
const by = (body, id) => body.agents.find((a) => a.id === id);

test("a newer message wins and sets the status by its kind", async () => {
  const w = world();
  const want = { info: "working", done: "idle", blocked: "blocked", owner: "waiting_owner", question: "blocked", answer: "blocked" };
  for (const kind of Object.keys(want)) {
    w.agent("dev-" + kind, kind in { question: 1, answer: 1 } ? "blocked" : "offline", "eski iş", ago(60));
    w.msg("dev-" + kind, "info", "daha eski mesaj", ago(30));
    w.msg("dev-" + kind, kind, "yeni mesaj " + kind, ago(5));
  }
  const { status, body } = await w.get();
  assert.equal(status, 200);
  for (const [kind, st] of Object.entries(want)) {
    const a = by(body, "dev-" + kind);
    assert.equal(a.now_status, st, kind);
    assert.equal(a.now_text, "yeni mesaj " + kind);
    assert.equal(a.now_source, "message");
    assert.equal(a.now_at, a.message_at);
    assert.equal(a.message.kind, kind);
    assert.ok(a.row_at < a.message_at);
    assert.equal(a.last_action, "eski iş", "the row stays as it was");
  }
});

test("an older message does not win over a row that was updated alone; both times are returned", async () => {
  const w = world(), t = ago(2);
  w.agent("solo", "working", "tablo", t);
  w.msg("solo", "blocked", "takıldım", ago(20));
  w.agent("bos", "idle", null, ago(1));
  const { body } = await w.get();
  const a = by(body, "solo");
  assert.deepEqual([a.now_source, a.now_status, a.now_text, a.now_at, a.message_at < a.row_at, a.row_bulk], ["row", "working", "tablo", t, true, false]);
  assert.deepEqual([by(body, "bos").now_text, by(body, "bos").message], [null, null]);
});

test("a refresh of the whole table is no news: the own message decides text, status and time", async () => {
  const w = world();
  // One UPDATE per row: the times differ by milliseconds.
  const t = Date.now() - 2 * 60000, at = (i) => new Date(t + i * 40).toISOString();
  ["ask", "stuck", "old", "info", "soru", "wait", "sessiz"].forEach((id, i) => w.agent("dev-" + id, id === "wait" ? "waiting_owner" : "working", "tablo " + id, at(i)));
  w.agent("solo", "idle", "tek", ago(60));
  const nine = ago(9 * 1440), three = ago(3);
  w.msg("dev-ask", "owner", "Simge için evet", three);
  w.msg("dev-stuck", "blocked", "cihaz yok", three);
  w.msg("dev-old", "done", "bitti", nine);
  w.msg("dev-info", "info", "yazıyor", three);
  w.msg("dev-soru", "question", "hangisi?", three);
  w.msg("dev-wait", "info", "devam", three);
  const { body } = await w.get();
  const got = Object.fromEntries(body.agents.map((a) => [a.id, [a.row_bulk, a.now_source, a.now_status, a.now_text, a.now_at]]));
  assert.deepEqual(got["dev-ask"], [true, "message", "waiting_owner", "Simge için evet", three]);
  assert.deepEqual(got["dev-stuck"], [true, "message", "blocked", "cihaz yok", three]);
  assert.deepEqual(got["dev-old"], [true, "message", "idle", "bitti", nine]);
  assert.deepEqual(got["dev-info"], [true, "message", "working", "yazıyor", three]);
  assert.equal(got["dev-soru"][2], "working");
  assert.equal(got["dev-wait"][2], "waiting_owner", "a request on the row stays open");
  assert.deepEqual(got["dev-sessiz"], [true, "row", "working", "tablo sessiz", at(6)]);
  assert.equal(got.solo[0], false);
});

test("bulk: 5 rows inside 10 seconds, not 4, not spread out", () => {
  const rows = (...sec) => sec.map((s, i) => ({ id: "a" + i, updated_at: new Date(Date.UTC(2026, 0, 1) + s * 1000).toISOString() }));
  assert.equal(bulkRows(rows(0, 1, 2, 3)).size, 0);
  assert.equal(bulkRows(rows(0, 2.5, 5, 7.5, 10)).size, 5);
  assert.equal(bulkRows(rows(0, 3, 6, 9, 12)).size, 0);
  assert.deepEqual([...bulkRows([...rows(100, 0, 1, 2, 3, 4), { id: "x", updated_at: "bozuk" }])].sort(), ["a1", "a2", "a3", "a4", "a5"]);
});

test("messages are read through the time index, never by scanning the table", async () => {
  const w = world(), seen = [];
  const shim = { prepare: (sql) => ({ bind: (...args) => ({ all: async () => { if (/office_messages/.test(sql)) seen.push(w.db.prepare("explain query plan " + sql).all(...args).map((r) => r.detail).join(" | ")); return { results: w.db.prepare(sql).all(...args) }; } }) }) };
  await officeActivity(shim, [], Date.now());
  assert.equal(seen.length, 2);
  for (const p of seen) { assert.match(p, /SEARCH office_messages USING INDEX office_messages_time/); assert.doesNotMatch(p, /SCAN|TEMP B-TREE/); }
});

test("an old message outside the read window is not read, the newest per sender is found among many", async () => {
  const w = world();
  w.agent("dev", "idle", "satır", ago(60 * 24 * 60)); w.agent("eski", "idle", "satır", ago(60 * 24 * 60));
  w.msg("eski", "owner", "çok eski", ago(31 * 1440));
  w.msg("dev", "owner", "29 günlük istek", ago(29 * 1440));
  for (let i = 0; i < 300; i++) w.msg("baska", "info", "x" + i, ago(300 - i));
  const { body } = await w.get();
  assert.equal(by(body, "dev").now_status, "waiting_owner");
  assert.equal(by(body, "eski").message, null);
});

test("an owner request is closed by a card that was answered or finished later, also when that card left the board", async () => {
  const w = world(), card = (id, who, status, answer, created, answered, updated) => w.db.prepare("insert into office_tasks (id, title, assignee_id, status, owner_answer, answered_at, created_at, updated_at) values (?, 'K', ?, ?, ?, ?, ?, ?)").run("t-000000" + id, who, status, answer, answered, created, updated);
  const day = 1440;
  for (const id of ["a", "b", "c", "d", "e"]) { w.agent(id + "-dev", "idle", "satır", ago(40 * day)); w.msg(id + "-dev", "owner", "evet?", ago(20 * day)); }
  card(1, "a-dev", "done", "yes", ago(19 * day), ago(18 * day), ago(17 * day)); // answered after the request
  card(2, "b-dev", "done", null, ago(19 * day), null, ago(17 * day)); // opened for it, finished without the button
  card(3, "c-dev", "done", null, ago(30 * day), null, ago(17 * day)); // ordinary older work that finished
  card(4, "d-dev", "done", "yes", ago(30 * day), ago(21 * day), ago(17 * day)); // answered before the request
  const { body } = await w.get();
  assert.deepEqual(["a", "b", "c", "d", "e"].map((id) => by(body, id + "-dev").message.closed), [true, true, false, false, false]);
});

test("table missing: the old answer plus the row as the source", async () => {
  const w = world({ messages: false });
  w.agent("ceo", "working", "Plan", ago(3));
  const { status, body } = await w.get();
  assert.equal(status, 200);
  assert.equal(by(body, "ceo").now_text, "Plan");
  assert.deepEqual(body.unknown_senders, []);
  assert.equal(body.done_today.messages, null);
  assert.equal(body.done_today.cards, 0);
  for (const k of ["mail", "tasks", "notes", "skill_use"]) assert.ok(Array.isArray(body[k]), k);
  const old = world({ messages: false, files: ["0001_office.sql"] });
  old.agent("ceo", "idle", "x", ago(3));
  const r = await old.get();
  assert.equal(r.status, 200);
  assert.equal(r.body.tasks, null);
  assert.equal(r.body.done_today.cards, null);
});

test("unknown senders are listed, the founder is not; wrong token gets nothing", async () => {
  const w = world();
  w.agent("ceo", "working", "Plan", ago(3));
  w.msg("yeni-oturum", "info", "merhaba", ago(1));
  w.msg("owner", "owner", "bugün başlat", ago(1));
  w.msg("ceo", "info", "ok", ago(1));
  assert.deepEqual((await w.get()).body.unknown_senders, ["yeni-oturum"]);
  assert.equal((await w.get("wrong")).status, 401);
});

test("a message from the future is ignored, other time formats are read as UTC", async () => {
  const w = world();
  w.agent("dev", "idle", "satır", ago(60));
  w.msg("dev", "info", "gerçek", ago(10).slice(0, 19).replace("T", " "));
  w.msg("dev", "blocked", "yanlış saat", ago(-300));
  const a = by((await w.get()).body, "dev");
  assert.equal(a.now_text, "gerçek");
  assert.equal(a.now_status, "working");
  assert.ok(Math.abs(Date.parse(a.now_at) - (Date.now() - 600000)) < 5000);
  assert.equal(timeOf("yarın"), null);
  assert.equal(timeOf("2026-01-02 03:04:05"), Date.UTC(2026, 0, 2, 3, 4, 5));
  assert.equal(addActivity([{ id: "x", status: "idle", updated_at: "bozuk" }], [])[0].now_at, null);
});

test("secrets, emails, links, phones and long numbers are masked before the cut", async () => {
  const bad = ["kisi@example.com", "https://ornek.test/x?a=1", "sk-live-abc12345", "ghp_abcdefgh1234", "Zx9".repeat(12), "a1b2c3d4e5f6a7b8", "123456789", "+1 201 555 0142", "(201) 555-0142", "0532 000 11 22", "201.555.0142"];
  for (const s of bad) {
    const out = maskText(`Oyuncu ${s} yazdı 2026-12-21 10:30`);
    assert.ok(!out.includes(s) && out.includes("…"), out);
    assert.ok(out.includes("2026-12-21 10:30"), out);
  }
  for (const [t, v] of [["şifre: elma", "elma"], ["password=hunter", "hunter"], ["token abc123", "abc123"], ["2026-12-21 201 555 0142", "0142"]]) assert.ok(!maskText(t).includes(v), maskText(t));
  for (const v of ["kart 4111 1111 1111 1111", "TC 123 456 789 01", "no 123.456.789", "no 123-456-789", "IBAN TR12 0006 4000 0011 2345 6789 01", "IBAN GB00 TEST 0000 0000 0000 00", "ali @ example.com", "ali (at) example.com", "SK_live_ABCdef123", "Ghp_abcdefgh1234", "kod ABCD-EFGH-IJKL-MNOP", "kod AB12-CD34-EF56", "www.x.com/a?token=abc", "x.com/a?token=abc"]) {
    const out = maskText(v + " tamam");
    for (const part of v.split(/[ ?]/).filter((x) => /\d{3}|example|live|abcd|EFGH|CD34|x\.com|token/i.test(x))) assert.ok(!out.includes(part), v + " -> " + out);
    assert.match(out, /tamam$/);
  }
  assert.equal(maskText("1 2 3 4 5 6 7 8 9"), "…");
  for (const t of ["Skorlamalar ve skorlaması düzeldi", "21.12.2026 10:30 itibarıyla 15 kişi", "2.5.2 (18), 9.1.0 (24), 107/107", "sürümler 1.0.3 1.0.4 1.1.2 2.5.10", "iOS 26.1 ve Android 16, 390x844", "feat/ofis-takip dalı, office-track.js", "@dropolis hesabı"]) assert.equal(maskText(t), t);
  for (const t of ["a@".repeat(750), "a.".repeat(750), "1 ".repeat(750), "AB12-".repeat(300), "TR12 ".repeat(300), " ".repeat(1500)]) { const t0 = performance.now(); maskText(t); assert.ok(performance.now() - t0 < 100, t.slice(0, 6)); }
  const ok = "2.5.2 (build 18) hazır, 107/107 test geçti, 3 anahtar kelime, saat 14:05, %80, 1.200 indirme";
  assert.equal(maskText(ok), ok);
  // A key that starts just before the cut must not leave its first half.
  const long = "a ".repeat(135) + "Zx9".repeat(12);
  assert.ok(!/Zx9/.test(cleanText(long)));
  assert.equal([...cleanText("ş ".repeat(400))].length <= 280, true);
  const w = world();
  w.agent("dev", "working", "mail kisi@example.com", ago(5), "ara: +1 201 555 0142");
  w.msg("dev", "info", "anahtar sk-live-abc12345 " + "uzun ".repeat(100), ago(1));
  w.msg("x@example.com", "info", "x", ago(1));
  // The meeting room list ("messages") shows the owner the full text on purpose; everything else is masked.
  const { messages, ...rest } = (await w.get()).body;
  assert.equal(messages.length, 2);
  const raw = JSON.stringify(rest);
  for (const s of ["example.com", "sk-live", "555"]) assert.ok(!raw.includes(s), s);
});

test("finished today: New York day, cards and messages apart, right on both clock change days", async () => {
  // 2026-03-08 has 23 hours, 2026-11-01 has 25 hours in New York.
  assert.equal(newYorkDay(Date.UTC(2026, 2, 8, 4, 59)), "2026-03-07");
  assert.equal(newYorkDay(Date.UTC(2026, 2, 8, 5, 0)), "2026-03-08");
  assert.equal(newYorkDay(Date.UTC(2026, 2, 9, 3, 59)), "2026-03-08");
  assert.equal(newYorkDay(Date.UTC(2026, 2, 9, 4, 0)), "2026-03-09");
  assert.equal(newYorkDay(Date.UTC(2026, 10, 1, 4, 0)), "2026-11-01");
  assert.equal(newYorkDay(Date.UTC(2026, 10, 2, 4, 59)), "2026-11-01");
  assert.equal(newYorkDay(Date.UTC(2026, 10, 2, 5, 0)), "2026-11-02");
  const now = Date.UTC(2026, 10, 2, 4, 50);
  assert.equal(countToday(["2026-11-01T04:00:00.000Z", "2026-11-01T03:59:59.000Z", "2026-11-02T04:49:00Z", "bozuk", null], now), 2);
  const w = world();
  const t = new Date().toISOString();
  w.db.exec(`insert into office_tasks (id, title, status, updated_at) values ('t-000001', 'A', 'done', '${t}'), ('t-000002', 'B', 'doing', '${t}'), ('t-000003', 'C', 'done', '${ago(60 * 25.5)}')`);
  w.msg("dev", "done", "bitti", t); w.msg("dev", "done", "bu da bitti", t); w.msg("dev", "info", "sürüyor", t);
  assert.deepEqual((await w.get()).body.done_today, { day: newYorkDay(Date.now()), cards: 1, messages: 2 });
});

test("unknownSenders keeps ids short and unique", () => {
  assert.deepEqual(unknownSenders([{ id: "a" }], [{ from_id: "b" }, { from_id: "b" }, { from_id: "a" }, { from_id: "owner" }]), ["b"]);
});

test("each request has its own id, also when the masked texts are the same", async () => {
  const w = world(), text = (n) => `Onay bekliyor: https://example.test/${n}`;
  w.agent("ses-a", "waiting_owner", "x", ago(5), text(1));
  w.msg("ses-b", "owner", text(1), ago(4)); w.agent("ses-b", "idle", "x", ago(60));
  const one = (await w.get()).body, rowOne = by(one, "ses-a"), msgOne = by(one, "ses-b");
  assert.match(rowOne.ask_id, /^[0-9a-f]{16}$/);
  assert.equal(by((await w.get()).body, "ses-a").ask_id, rowOne.ask_id, "the same request keeps its id");
  w.db.prepare("update office_agents set needs_owner = ? where id = 'ses-a'").run(text(2));
  w.msg("ses-b", "owner", text(2), ago(1));
  const two = (await w.get()).body;
  assert.equal(by(two, "ses-a").needs_owner, rowOne.needs_owner, "the page sees the same words");
  assert.notEqual(by(two, "ses-a").ask_id, rowOne.ask_id);
  assert.equal(by(two, "ses-b").message.text, msgOne.message.text);
  assert.notEqual(by(two, "ses-b").message.ask_id, msgOne.message.ask_id, "a message request has the message's id");
  w.agent("ses-c", "working", "x", ago(1)); assert.equal(by((await w.get()).body, "ses-c").ask_id, null, "no request, no id");
});
