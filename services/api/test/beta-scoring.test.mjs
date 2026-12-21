// Run: node --test test/beta-scoring.test.mjs
// Beta scoring (CEO 2026-12-21): with CALL_MIN_LATER "2" a call is scored once 2 later calls come (it was 5, and no
// live call was ever scored: the busiest promo had 3 calls). Calls that already ended void are never scored again.
// DROP_POOL "7" gives everyone the same 7 promos. In memory on the real schema (all migrations). No wrangler, no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import worker, { betaMinLater, dropPool } from "../src/index.js";
import { d1 } from "./d1-shim.mjs";

const M = new URL("../migrations/", import.meta.url).pathname;
const ago = (days) => new Date(Date.now() - days * 864e5).toISOString();

function world(vars = {}) {
  const DB = d1(readdirSync(M).filter((f) => f.endsWith(".sql")).sort().map((f) => M + f));
  const q = (sql) => DB.sqlite.exec(sql);
  const rows = (sql) => DB.sqlite.prepare(sql).all();
  const scout = (id, createdDaysAgo = 30) => {
    q(`insert into user (id, name, email, emailVerified, createdAt, updatedAt) values ('${id}', '${id}', '${id}@x.test', 1, '${ago(createdDaysAgo)}', '${ago(createdDaysAgo)}')`);
    q(`insert into profiles (id, owner_user_id, type, handle, display_name, status, created_at) values ('p-${id}', '${id}', 'scout', 'h${id}x', '${id}', 'active', '${ago(createdDaysAgo)}')`);
  };
  q(`insert into user (id, name, email, emailVerified, createdAt, updatedAt) values ('maker', 'm', 'm@x.test', 1, '${ago(60)}', '${ago(60)}')`);
  q(`insert into profiles (id, owner_user_id, type, handle, display_name, status) values ('p-maker', 'maker', 'creator', 'maker', 'maker', 'active')`);
  q(`insert into promos (id, creator_profile_id, slug, title, status) values ('promo1', 'p-maker', 'promo1', 'Promo 1', 'live')`);
  let n = 0;
  const call = (who, choice, daysAgo, outcome = "pending") => {
    n++;
    q(`insert into calls (id, scout_profile_id, promo_id, choice, voter_ordinal, is_valid, score_eligible, outcome, created_at) values ('c${n}', 'p-${who}', 'promo1', '${choice}', ${n}, 1, 1, '${outcome}', '${ago(daysAgo)}')`);
    return `c${n}`;
  };
  const env = { DB, BETTER_AUTH_SECRET: "k9Q2x7Lp4Zr8Vw1Nc6Ty3Hb5Mj0Gd2Fs", API_URL: "https://api.test", ...vars };
  const resolve = async () => {
    let job;
    await worker.scheduled({ cron: "0,7 * * * *", scheduledTime: Date.UTC(2026, 11, 21, 13, 7) }, env, { waitUntil(p) { job = p; } });
    await job;
  };
  return { DB, q, rows, scout, call, resolve };
}

test("the settings are read safely: bad values fall back, only 1 to 10 and 7 to 21", () => {
  assert.equal(betaMinLater({}), 5);
  assert.equal(betaMinLater({ CALL_MIN_LATER: "2" }), 2);
  assert.equal(betaMinLater({ CALL_MIN_LATER: "0" }), 5);
  assert.equal(betaMinLater({ CALL_MIN_LATER: "x" }), 5);
  assert.equal(betaMinLater({ CALL_MIN_LATER: "50" }), 5);
  assert.equal(dropPool({}), 21);
  assert.equal(dropPool({ DROP_POOL: "7" }), 7);
  assert.equal(dropPool({ DROP_POOL: "3" }), 21);
});

for (const [label, vars, scored] of [["old threshold 5: still waiting", {}, false], ["beta threshold 2: scored", { CALL_MIN_LATER: "2" }, true]]) {
  test(`a call with 2 later calls, ${label}; a void call is never scored again`, async () => {
    const w = world(vars);
    for (const s of ["a", "b", "c", "old"]) w.scout(s);
    const old = w.call("old", "will_blow_up", 25, "void");
    const mine = w.call("a", "will_blow_up", 8);
    w.call("b", "will_blow_up", 7.5);
    w.call("c", "will_blow_up", 7.4);
    await w.resolve();
    const r = w.rows(`select outcome, score_delta from calls where id = '${mine}'`)[0];
    if (scored) { assert.equal(r.outcome, "correct"); assert.ok(r.score_delta > 0, "points"); }
    else assert.equal(r.outcome, "pending");
    assert.deepEqual({ ...w.rows(`select outcome, coalesce(score_delta, 0) as d from calls where id = '${old}'`)[0] }, { outcome: "void", d: 0 });
  });
}

test("later calls from accounts younger than 3 days do not count (two fresh accounts cannot score you)", async () => {
  const w = world({ CALL_MIN_LATER: "2" });
  w.scout("a"); w.scout("fresh1", 1); w.scout("fresh2", 1);
  const mine = w.call("a", "will_blow_up", 8);
  w.call("fresh1", "will_blow_up", 0.5);
  w.call("fresh2", "will_blow_up", 0.4);
  await w.resolve();
  assert.equal(w.rows(`select outcome from calls where id = '${mine}'`)[0].outcome, "pending");
});

test("wrangler vars ship the beta values", () => {
  const cfg = readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8");
  assert.match(cfg, /"CALL_MIN_LATER": "2"/);
  assert.match(cfg, /"DROP_POOL": "7"/);
});

test("a later call counts only if its account was 3 days old when the call was made", async () => {
  const w = world({ CALL_MIN_LATER: "2" });
  w.scout("a");
  // Accounts made 9 days ago that called 1.5 days after they were made: old now, but new at the time of the call.
  w.scout("young1", 9); w.scout("young2", 9);
  const mine = w.call("a", "will_blow_up", 8);
  w.call("young1", "will_blow_up", 7.5);
  w.call("young2", "will_blow_up", 7.5);
  await w.resolve();
  assert.equal(w.rows(`select outcome from calls where id = '${mine}'`)[0].outcome, "pending");
});

test("same drop: every language gets the same 7 promos (DROP_POOL 7)", async () => {
  const w = world({ DROP_POOL: "7" });
  const env = { DB: w.DB, BETTER_AUTH_SECRET: "k9Q2x7Lp4Zr8Vw1Nc6Ty3Hb5Mj0Gd2Fs", API_URL: "https://api.test", DROP_POOL: "7" };
  for (let k = 0; k < 4; k++) {
    w.q(`insert into user (id, name, email, emailVerified, createdAt, updatedAt) values ('cu${k}', 'c', 'c${k}@x.test', 1, '${ago(60)}', '${ago(60)}')`);
    w.q(`insert into profiles (id, owner_user_id, type, handle, display_name, status) values ('pc${k}', 'cu${k}', 'creator', 'maker${k}x', 'Maker ${k}', 'active')`);
    w.q(`insert into creator_details (profile_id, kind, category) values ('pc${k}', 'game_dev', 'games')`);
    for (const lg of ["en", "tr", "es"]) for (let j = 0; j < 2; j++)
      w.q(`insert into promos (id, creator_profile_id, slug, title, status, lang, live_at) values ('p${k}${lg}${j}', 'pc${k}', 'p${k}${lg}${j}', 'Promo', 'live', '${lg}', '${ago(1)}')`);
  }
  const ids = async (lang) => {
    const r = await worker.fetch(new Request(`https://api.test/v1/drop?lang=${lang}`), env, { waitUntil() {}, passThroughOnException() {} });
    return (await r.json()).promos.map((p) => p.id);
  };
  const en = await ids("en"), tr = await ids("tr"), es = await ids("es");
  assert.equal(en.length, 7);
  assert.deepEqual(tr, en);
  assert.deepEqual(es, en);
});
