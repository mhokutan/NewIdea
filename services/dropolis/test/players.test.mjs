// Real player rule (migration 0007 view player_class, src/players.js). Run from the repo root:
//   node --test services/dropolis/test/players.test.mjs
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { weeklyPlayers, eventsSayTest, fromApple } from "../src/players.js";

const DIR = join(resolve(import.meta.dirname, ".."), "migrations");
let raw, env;
const d1 = (r) => ({ prepare: (sql) => ({ bind: (...a) => ({ all: async () => ({ results: r.prepare(sql).all(...a) }) }) }) });
beforeEach(() => {
  raw = new DatabaseSync(":memory:");
  for (const f of readdirSync(DIR).filter((n) => /^000[1-8].*\.sql$/.test(n)).sort()) raw.exec(readFileSync(join(DIR, f), "utf8"));
  env = { DB: d1(raw) };
});
const json = (data, status = 200) => new Response(JSON.stringify(data), { status });
const fail = (status, code) => json({ error: { code } }, status);
let n = 0;
function player({ created = "2026-12-08T10:00:00Z", isTest = 0, events = [] } = {}) {
  const id = `p${++n}`;
  raw.prepare("insert into users (id, device_id, name, avatar, country, created_at, last_seen, is_test) values (?, ?, null, null, null, ?, ?, ?)").run(id, `d${n}`, created, created, isTest);
  for (const [day, props] of events) raw.prepare("insert into event_batches (user_id, day, received_at, payload) values (?, ?, ?, ?)").run(id, day, `${day}T10:00:00Z`, JSON.stringify([{ name: "session_start", at: day, props }]));
  return id;
}
const kind = (id) => raw.prepare("select kind from player_class where id = ?").get(id).kind;
const A = (v = "1.0.5", extra = {}) => ({ platform: "android", app_version: v, device_model: "SM-A515F", ...extra });

test("player_class: each grey reason and a real player", () => {
  const real = player({ events: [["2026-12-08", A()], ["2026-12-09", A()]] });
  const flag = player({ isTest: 1, events: [["2026-12-08", A()]] });
  const evFlag = player({ events: [["2026-12-08", A("1.0.5", { is_test: 1 })]] });
  const emu = player({ events: [["2026-12-08", A("1.0.5", { device_model: "sdk_gphone64_arm64" })]] });
  const sim = player({ events: [["2026-12-08", { platform: "ios", app_version: "1.0.5", device_model: "iPhone99,7" }]] });
  const team = player({ events: [["2026-12-08", A()]] });
  raw.prepare("insert into team_users (user_id, added_at) values (?, 'now')").run(team);
  const early = player({ created: "2026-12-06T10:00:00Z", events: [["2026-12-06", A("1.0.5")]] }); // 1.0.5 public 12-07
  const unknownV = player({ events: [["2026-12-08", A("1.0.6")]] }); // 1.0.6 has no public date yet
  const ios = player({ events: [["2026-12-08", { platform: "ios", app_version: "1.0.5", device_model: "iPhone15,2" }]] });
  const silent = player();
  assert.deepEqual([real, flag, evFlag, emu, sim, team, early, unknownV, ios, silent].map(kind),
    ["real", "test_flag", "test_flag", "emulator", "emulator", "team", "not_public", "not_public", "not_public", "no_events"]);
});

test("weekly endpoint: real and back on 2+ days per platform, grey split by reason", async () => {
  player({ events: [["2026-12-08", A()], ["2026-12-09", A()]] });
  player({ events: [["2026-12-10", A()]] });
  player({ events: [["2026-12-08", A("1.0.5", { device_model: "sdk_gphone64_x86_64" })]] });
  player();
  const url = new URL("https://t/v1/admin/players/weekly?weeks=520");
  const r = await (await weeklyPlayers(env, url, { json, fail })).json();
  const android = r.weeks.find((w) => w.platform === "android" && w.week === "2026-12-07");
  assert.deepEqual([android.new_real, android.back_2_days, android.grey.emulator], [2, 1, 1]);
  const unknown = r.weeks.find((w) => w.platform === "unknown");
  assert.equal(unknown.grey.no_events, 1);
});

test("weekly endpoint: 503 when the view is missing", async () => {
  const bare = new DatabaseSync(":memory:");
  const r = await weeklyPlayers({ DB: d1(bare) }, new URL("https://t/x"), { json, fail });
  assert.equal(r.status, 503);
});

test("events and Apple network mark test accounts", () => {
  assert.equal(eventsSayTest([{ name: "x", props: { is_test: 1 } }]), true);
  assert.equal(eventsSayTest([{ name: "x", props: { device_model: "sdk_gphone64_arm64" } }]), true);
  assert.equal(eventsSayTest([{ name: "x", props: { device_model: "Android SDK built for x86" } }]), true);
  assert.equal(eventsSayTest([{ name: "x", props: { device_model: "SM-A515F" } }, { name: "y" }]), false);
  assert.equal(fromApple("17.58.1.2"), true);
  assert.equal(fromApple("170.1.2.3"), false);
  assert.equal(fromApple("2a01::1"), false);
});

test("0007 runs twice", () => {
  raw.exec(readFileSync(join(DIR, "0007_real_players.sql"), "utf8"));
  assert.equal(raw.prepare("select count(*) as n from public_releases").get().n, 5);
});
