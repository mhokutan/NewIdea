// GET /v1/config values (src/config.js). Run: node --test services/dropolis/test/config.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { liveConfig, LIVE_CONFIG } from "../src/config.js";

const SQL = readFileSync(join(resolve(import.meta.dirname, ".."), "migrations/0006_restores_config.sql"), "utf8");
function d1() {
  const raw = new DatabaseSync(":memory:");
  raw.exec("create table users (id text primary key)");
  raw.exec(SQL);
  return { raw, prepare: (sql) => ({ all: async () => ({ results: raw.prepare(sql).all() }) }) };
}

const DEFAULTS = { community: false, shop: true, shopIos: true, shopAndroid: true, feedback: true };
test("defaults: shop (both stores) and feedback on, community off", async () => {
  assert.deepEqual(LIVE_CONFIG, DEFAULTS);
  assert.deepEqual(await liveConfig(d1()), DEFAULTS);
});
test("a live_config row turns a switch without a deploy; only known keys", async () => {
  const db = d1();
  db.raw.exec("insert into live_config (key, value, updated_at) values ('shopAndroid', 0, 'now'), ('feedback', 0, 'now')");
  assert.deepEqual(await liveConfig(db), { ...DEFAULTS, shopAndroid: false, feedback: false });
  assert.throws(() => db.raw.exec("insert into live_config (key, value, updated_at) values ('adsPerDay', 1, 'now')"));
});
test("table missing or D1 failing: null, so the endpoint answers 503 (fail closed, sixth audit M2)", async () => {
  assert.equal(await liveConfig({ prepare: () => ({ all: async () => { throw new Error("no such table: live_config"); } }) }), null);
});
