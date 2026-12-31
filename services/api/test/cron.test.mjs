// Run: node --test services/api/test/cron.test.mjs
// One trigger for minutes 0 and 7 (owner decision 2026-12-16, Cloudflare free plan limit). The job is picked from the
// UTC minute of event.scheduledTime; the steps and their order are the same as before.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cronJob, runCron, HOURLY, DAILY } from "../src/cron.js";
import worker, { cronJobs } from "../src/index.js";

const at = (h, m) => Date.UTC(2026, 11, 16, h, m, 0);

test("minute 0 runs the on the hour job, minute 7 the seven past job, daily stays daily", () => {
  assert.equal(cronJob(HOURLY, at(13, 0)), "on_the_hour");
  assert.equal(cronJob(HOURLY, at(13, 7)), "seven_past");
  assert.equal(cronJob(DAILY, at(4, 17)), "daily");
  // A rollback to the old three triggers still maps.
  assert.equal(cronJob("0 * * * *", at(13, 0)), "on_the_hour");
  assert.equal(cronJob("7 * * * *", at(13, 7)), "seven_past");
});

test("another minute or an unknown cron runs nothing and logs it", async () => {
  assert.equal(cronJob(HOURLY, at(13, 3)), null);
  assert.equal(cronJob("*/5 * * * *", at(13, 5)), null);
  const ran = [];
  const warn = console.warn; let logged = 0; console.warn = () => { logged++; };
  try {
    const out = await runCron({ cron: HOURLY, scheduledTime: at(13, 30) }, { on_the_hour: [["x", () => ran.push("x")]], seven_past: [["y", () => ran.push("y")]], daily: [] });
    assert.equal(out, null);
  } finally { console.warn = warn; }
  assert.deepEqual(ran, []);
  assert.equal(logged, 1);
});

test("the right steps in the same order; a failing step never stops the next", async () => {
  const ran = [];
  const err = console.error; const errors = []; console.error = (...a) => errors.push(a[0]);
  const jobs = {
    on_the_hour: [["social", () => ran.push("social")], ["store_stats", () => { ran.push("store_stats"); throw new Error("down"); }], ["store_reviews", () => ran.push("store_reviews")]],
    seven_past: [["resolve_calls", async () => { ran.push("resolve_calls"); throw new Error("db"); }], ["chains", () => ran.push("chains")]],
    daily: [["daily", () => ran.push("daily")]],
  };
  try {
    assert.equal(await runCron({ cron: HOURLY, scheduledTime: at(9, 0) }, jobs), "on_the_hour");
    assert.deepEqual(ran, ["social", "store_stats", "store_reviews", "store_info"]);
    ran.length = 0;
    assert.equal(await runCron({ cron: HOURLY, scheduledTime: at(9, 7) }, jobs), "seven_past");
    assert.deepEqual(ran, ["resolve_calls", "chains"]);
  } finally { console.error = err; }
  assert.deepEqual(errors, ["store_stats_failed", "resolve_calls_failed"]);
});

test("the real job lists keep the old steps and order", () => {
  const j = cronJobs({ DB: {} });
  assert.deepEqual(j.daily.map((s) => s[0]), ["daily", "streaks"]);
  assert.deepEqual(j.on_the_hour.map((s) => s[0]), ["social", "store_stats", "store_reviews", "store_info"]);
  assert.deepEqual(j.seven_past.map((s) => s[0]), ["resolve_calls", "chains", "race_push", "social", "social_stats", "store_stats"]);
  assert.equal(typeof worker.scheduled, "function");
});

test("wrangler.jsonc has two triggers: daily and 0,7", () => {
  const w = readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8");
  assert.match(w, /"triggers": \{ "crons": \["17 4 \* \* \*", "0,7 \* \* \* \*"\] \}/);
});

test("TEST_DELAY_MS slows /v1 only when set (local Mac rounds), never in wrangler.jsonc", async () => {
  const w = readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8");
  assert.doesNotMatch(w, /TEST_DELAY_MS/);
  const ctx = { waitUntil() {}, passThroughOnException() {} };
  const t0 = Date.now();
  await worker.fetch(new Request("https://api.test/v1/flags"), { TEST_DELAY_MS: "300" }, ctx).catch(() => {});
  assert.ok(Date.now() - t0 >= 280, "delayed");
  const t1 = Date.now();
  await worker.fetch(new Request("https://api.test/v1/flags"), {}, ctx).catch(() => {});
  assert.ok(Date.now() - t1 < 280, "not delayed without the var");
});
