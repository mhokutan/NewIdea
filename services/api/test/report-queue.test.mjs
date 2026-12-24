// Reports queue for the panel (src/report-queue.js): who may read it, what it never says, which reports count, closing.
import { test } from "node:test"; import assert from "node:assert/strict"; import { readdirSync } from "node:fs";
import worker from "../src/index.js"; import { d1 } from "./d1-shim.mjs";
const M = new URL("../migrations/", import.meta.url).pathname;
function world() {
  const DB = d1(readdirSync(M).filter((f) => f.endsWith(".sql")).sort().map((f) => M + f)), q = (s) => DB.sqlite.exec(s);
  const env = { DB, BETTER_AUTH_SECRET: "k9Q2x7Lp4Zr8Vw1Nc6Ty3Hb5Mj0Gd2Fs", API_URL: "https://api.test", ADMIN_API_TOKEN: "admin-token-123", REVIEW_EMAIL: "review@promovote.com" };
  const call = async (method, path, body, token = "admin-token-123") => { const r = await worker.fetch(new Request("https://api.test" + path, { method, headers: { "content-type": "application/json", ...(token ? { "X-Admin-Token": token } : {}) }, body: body && JSON.stringify(body) }), env, { waitUntil() {}, passThroughOnException() {} }); return { status: r.status, body: await r.json().catch(() => ({})) }; };
  const user = (id, email, t = 0) => q(`insert into user (id, name, email, emailVerified, createdAt, updatedAt, is_test) values ('${id}', 'SECRET-NAME', '${email}', 1, '2026-12-01', '2026-12-01', ${t})`);
  user("a", "SECRET-MAIL@x.test"); user("b", "robot@x.test", 1);
  const review = DB.sqlite.prepare("select id from user where email = 'review@promovote.com'").get().id; // made by migration 0005
  const pr = DB.sqlite.prepare("select id, creator_profile_id p, slug from promos where status = 'live' limit 1").get();
  let n = 0; const report = (who, reason, pri, { type = "promo", target = pr.id, details = null, status = "open" } = {}) => { const id = `00000000-0000-4000-8000-0000000000${10 + n}`; DB.sqlite.prepare("insert into reports (id, reporter_user_id, target_type, target_id, target_profile_id, reason, details, priority, status, created_at) values (?,?,?,?,?,?,?,?,?,?)").run(id, who, type, target, pr.p, reason, details, pri, status, `2026-12-0${1 + n++}T10:00:00Z`); return id; };
  return { review, DB, call, report, pr, row: (id) => DB.sqlite.prepare("select * from reports where id = ?").get(id) };
}
test("only with the admin token, for reading and for closing", async () => {
  const w = world(), id = w.report("a", "violence", 2);
  for (const t of [null, "wrong"]) { assert.equal((await w.call("GET", "/v1/admin/reports", null, t)).status, 401); assert.equal((await w.call("POST", "/v1/admin/reports/" + id, { action: "ok" }, t)).status, 401); }
  assert.equal(w.row(id).status, "open");
});
test("people first, urgent on top; store review and test accounts are apart; never who reported or what they wrote", async () => {
  const w = world();
  w.report(w.review, "minor", 1); w.report("b", "malicious_link", 1); const late = w.report("a", "spam_or_scam", 2, { details: "SECRET-TEXT" }); const child = w.report("a", "minor", 1); const ai = w.report("a", "other", 3, { details: "[undisclosed_ai] SECRET-TEXT" }); w.report("a", "violence", 2, { status: "dismissed" });
  const { body } = await w.call("GET", "/v1/admin/reports");
  assert.deepEqual(body.items.map((i) => i.sender), ["person", "person", "person", "review", "test"]);
  assert.deepEqual(body.items.slice(0, 3).map((i) => i.id), [child, late, ai]);
  assert.deepEqual(body.counts, { people: 3, urgent: 1, others: 2 });
  assert.equal(body.items[2].tag, "undisclosed_ai"); assert.equal(body.items[0].slug, w.pr.slug); assert.ok(body.items[0].title);
  assert.doesNotMatch(JSON.stringify(body), /SECRET|@x\.test|review@|reporter/);
});
test("a report of a deleted account still counts as a person's", async () => {
  const w = world(); w.report(null, "minor", 1); assert.deepEqual((await w.call("GET", "/v1/admin/reports")).body.counts, { people: 1, urgent: 1, others: 0 });
});
test("closing keeps the row with the decision and the time, works once, and touches nothing else", async () => {
  const w = world(), one = w.report("a", "violence", 2), two = w.report("a", "copyright", 3);
  assert.equal((await w.call("POST", "/v1/admin/reports/" + one, { action: "ok", note: "x".repeat(400) })).body.status, "dismissed");
  assert.equal((await w.call("POST", "/v1/admin/reports/" + one, { action: "done" })).status, 404, "closed once");
  assert.equal((await w.call("POST", "/v1/admin/reports/" + two, { action: "done" })).body.status, "actioned");
  assert.equal(w.row(one).status, "dismissed"); assert.equal(w.row(one).resolution_note.length, 280); assert.ok(Date.parse(w.row(one).resolved_at));
  assert.equal(w.DB.sqlite.prepare("select status from promos where id = ?").get(w.pr.id).status, "live");
  for (const bad of [{}, { action: "delete" }, { action: "toString" }, null]) assert.equal((await w.call("POST", "/v1/admin/reports/" + two, bad)).status, 400);
  assert.equal((await w.call("POST", "/v1/admin/reports/nope", { action: "ok" })).status, 404);
  assert.deepEqual((await w.call("GET", "/v1/admin/reports")).body.items, []);
});
