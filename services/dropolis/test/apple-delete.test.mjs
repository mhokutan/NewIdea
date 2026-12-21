// DELETE /v1/me with Sign in with Apple (src/appleRevoke.js). Run from the repo root:
//   node --test services/dropolis/test/apple-delete.test.mjs
// Starts dropolis-api locally (wrangler dev) on a fresh local dropolis-db and checks that a delete always deletes: a
// guest, an Apple player from an old game version (no body) and an Apple player with a code while the Sign in with
// Apple key is not set yet. Apple itself is faked in test/apple-revoke.test.mjs. Never touches the live database.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "../../..");
const GAME_DIR = join(ROOT, "services/dropolis");
// WRANGLER env var: a wrangler binary when services/api has no node_modules (cloud sessions, audits).
const WRANGLER = process.env.WRANGLER || join(ROOT, "services/api/node_modules/.bin/wrangler");
const STATE = mkdtempSync(join(tmpdir(), "dropolis-d1-"));
const GAME = "http://127.0.0.1:8797";
const ENV = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
const procs = [];

function startWorker(dir, port, vars) {
  const args = ["dev", "--local", "--ip", "127.0.0.1", "--port", String(port), "--persist-to", STATE, "--inspector-port", "0"];
  for (const [k, v] of Object.entries(vars)) args.push("--var", `${k}:${v}`);
  const p = spawn(WRANGLER, args, { cwd: dir, detached: true, env: ENV, stdio: ["ignore", "pipe", "pipe"] });
  procs.push(p);
  return new Promise((ok, bad) => {
    let log = "";
    const t = setTimeout(() => bad(new Error("worker did not start: " + log.slice(-800))), 90000);
    const on = (b) => { log += b; if (/Ready on/.test(log)) { clearTimeout(t); ok(); } };
    p.stdout.on("data", on); p.stderr.on("data", on);
  });
}
const sql = (command) => {
  const r = spawnSync(WRANGLER, ["d1", "execute", "dropolis-db", "--local", "--persist-to", STATE, "--json", "--command", command], { cwd: GAME_DIR, env: ENV, encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  return JSON.parse(r.stdout)[0].results;
};
const UA = "Mozilla/5.0 (Linux; Android 14) Dropolis/1.0";
async function call(path, { token, method = "GET", body, headers = {} } = {}) {
  const opts = {
    method, body: body ? JSON.stringify(body) : undefined,
    headers: { "User-Agent": UA, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
  };
  // The local dev server can drop the very first connection or a kept alive socket; try once more then.
  let r;
  try { r = await fetch(GAME + path, opts); } catch { await new Promise((ok) => setTimeout(ok, 1500)); r = await fetch(GAME + path, opts); }
  const j = await r.json().catch(() => ({}));
  return { status: r.status, ...j };
}
const guest = async (deviceId) => call("/v1/auth/guest", { method: "POST", body: { deviceId }, headers: { "X-Dropolis-Test": "1" } });
const linkApple = (userId, sub) => sql(`insert into identities (provider, subject, user_id, email, created_at) values ('apple', '${sub}', '${userId}', null, '2026-12-21T10:00:00Z')`);
const left = (id) => sql(`select (select count(*) from users where id = '${id}') + (select count(*) from identities where user_id = '${id}') as n`)[0].n;

before(async () => {
  execFileSync(WRANGLER, ["d1", "migrations", "apply", "dropolis-db", "--local", "--persist-to", STATE], { cwd: GAME_DIR, stdio: "ignore", env: ENV });
  await startWorker(GAME_DIR, 8797, {});
});
after(() => {
  for (const p of procs) { try { process.kill(-p.pid, "SIGTERM"); } catch { /* already gone */ } }
  rmSync(STATE, { recursive: true, force: true });
});

test("a guest delete answers apple none", async () => {
  const g = await guest("apple-del-1");
  const r = await call("/v1/me", { token: g.token, method: "DELETE" });
  assert.deepEqual([r.status, r.deleted, r.apple], [200, true, "none"]);
  assert.equal(left(g.user.id), 0);
});

test("an Apple player on an old game version (no body) is still deleted", async () => {
  const g = await guest("apple-del-2");
  linkApple(g.user.id, "sub-old-app");
  const r = await call("/v1/me", { token: g.token, method: "DELETE" });
  assert.deepEqual([r.status, r.deleted, r.apple], [200, true, "no_code"]);
  assert.equal(left(g.user.id), 0);
});

test("an Apple player with a code while the key is not set is still deleted", async () => {
  const g = await guest("apple-del-3");
  linkApple(g.user.id, "sub-new-app");
  const r = await call("/v1/me", { token: g.token, method: "DELETE", body: { appleCode: "c-1" } });
  assert.deepEqual([r.status, r.deleted, r.apple], [200, true, "not_configured"]);
  assert.equal(left(g.user.id), 0);
});
