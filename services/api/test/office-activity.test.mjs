// Office tracking: GET /v1/admin/office with activity from office_messages. In-memory D1, invented rows, no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { d1 } from "./d1-shim.mjs";
import { addActivity, cleanText, countToday, maskText, newYorkDay, timeOf, unknownSenders } from "../src/office-activity.js";

const M = new URL("../office-migrations/", import.meta.url).pathname;
const MESSAGES = `create table office_messages (id text primary key, from_id text not null, to_id text not null default 'all',
  kind text not null default 'info' check (kind in ('info','done','question','answer','blocked','owner')),
  text text not null check (length(text) between 1 and 1500), reply_to text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')))`;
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

test("an older message does not win; both times are returned and a bulk refresh is marked", async () => {
  const w = world();
  const t = ago(2);
  for (let i = 0; i < 6; i++) w.agent("dev-" + i, "working", "tablo " + i, t);
  w.agent("solo", "idle", null, ago(1));
  w.msg("dev-0", "blocked", "takıldım", ago(20));
  const { body } = await w.get();
  const a = by(body, "dev-0");
  assert.deepEqual([a.now_source, a.now_status, a.now_text, a.now_at, a.message_at < a.row_at, a.row_bulk], ["row", "working", "tablo 0", t, true, true]);
  assert.equal(by(body, "solo").row_bulk, false);
  assert.equal(by(body, "solo").now_text, null);
  assert.equal(by(body, "solo").message, null);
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
  const raw = JSON.stringify((await w.get()).body);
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
