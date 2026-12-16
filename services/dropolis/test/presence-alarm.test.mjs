// The Presence Durable Object runs the hourly acknowledge job with an alarm (no cron). Run from the repo root:
//   node --test services/dropolis/test/presence-alarm.test.mjs
// index.js imports app-ads.txt, which Node can not load, so the test registers a tiny loader for .txt files.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { DatabaseSync } from "node:sqlite";

let Presence, JOB_EVERY_MS;
before(async () => {
  register("data:text/javascript," + encodeURIComponent(`export async function load(url, ctx, next) {
    if (url.endsWith(".txt")) return { format: "module", source: "export default ''", shortCircuit: true };
    return next(url, ctx);
  }`));
  ({ Presence } = await import("../src/index.js"));
  ({ JOB_EVERY_MS } = Presence);
});

function fakeCtx() {
  const raw = new DatabaseSync(":memory:");
  let alarm = null;
  return {
    get alarmAt() { return alarm; },
    storage: {
      sql: { exec: (sql, ...a) => { const st = raw.prepare(sql); return /^\s*select/i.test(sql) ? { one: () => st.get(...a) } : (st.run(...a), {}); } },
      getAlarm: async () => alarm,
      setAlarm: async (t) => { alarm = t; },
    },
  };
}

test("a heartbeat sets the hourly alarm once; the alarm runs the job and sets the next one while players are around", async () => {
  const ctx = fakeCtx();
  let runs = 0;
  // env without the Google key: retryAcknowledgements returns at once; we count calls through DB access instead
  const env = { DB: { prepare() { runs += 1; return { bind: () => ({ all: async () => ({ results: [] }) }) }; } }, GOOGLE_PLAY_SERVICE_ACCOUNT: "x" };
  const p = new Presence(ctx, env);
  const before = Date.now();
  await p.fetch(new Request("https://presence/beat", { method: "POST", body: "u1" }));
  const first = ctx.alarmAt;
  assert.ok(first >= before + JOB_EVERY_MS - 1000 && first <= Date.now() + JOB_EVERY_MS);
  await p.fetch(new Request("https://presence/beat", { method: "POST", body: "u2" }));
  assert.equal(ctx.alarmAt, first, "a second heartbeat does not move the alarm");
  await ctx.storage.setAlarm(null);
  await p.alarm();
  assert.equal(runs, 1, "the job ran");
  assert.ok(ctx.alarmAt > Date.now(), "next alarm set: players seen in the last hour");
});

test("no players in the last hour: the alarm runs once and stops", async () => {
  const ctx = fakeCtx();
  const p = new Presence(ctx, { DB: null });
  await p.alarm(); // no key: the job returns at once, a failure would be caught
  assert.equal(ctx.alarmAt, null);
});

test("the entry module exports only the default handler and Durable Object classes (workerd refuses anything else)", async () => {
  const mod = await import("../src/index.js");
  for (const [name, value] of Object.entries(mod)) {
    const ok = name === "default" ? typeof value === "object" && typeof value.fetch === "function" : typeof value === "function";
    assert.ok(ok, `export ${name} is a ${typeof value}`);
  }
});
