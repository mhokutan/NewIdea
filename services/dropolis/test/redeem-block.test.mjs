// GET /v1/referral says why a friend's code can not be used (redeemBlock, invite audit D4). Run from the repo root:
//   node --test services/dropolis/test/redeem-block.test.mjs
// Starts dropolis-api locally (wrangler dev) on a fresh local dropolis-db with the migrations. Never touches live data.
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
const STATE = mkdtempSync(join(tmpdir(), "dropolis-redeem-"));
const GAME = "http://127.0.0.1:8795";
const ENV = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
let proc;

const sql = (command) => {
  const r = spawnSync(WRANGLER, ["d1", "execute", "dropolis-db", "--local", "--persist-to", STATE, "--json", "--command", command], { cwd: GAME_DIR, env: ENV, encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  return JSON.parse(r.stdout)[0].results;
};
async function call(path, { token, method = "GET", body } = {}) {
  const opts = { method, body: body ? JSON.stringify(body) : undefined,
    headers: { "User-Agent": "Mozilla/5.0 (Linux; Android 14) Dropolis/1.0", "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) } };
  let r;
  try { r = await fetch(GAME + path, opts); } catch { await new Promise((ok) => setTimeout(ok, 1500)); r = await fetch(GAME + path, opts); }
  return { status: r.status, ...(await r.json().catch(() => ({}))) };
}
const guest = (deviceId) => call("/v1/auth/guest", { method: "POST", body: { deviceId } });

before(async () => {
  execFileSync(WRANGLER, ["d1", "migrations", "apply", "dropolis-db", "--local", "--persist-to", STATE], { cwd: GAME_DIR, stdio: "ignore", env: ENV });
  proc = spawn(WRANGLER, ["dev", "--local", "--ip", "127.0.0.1", "--port", "8795", "--persist-to", STATE, "--inspector-port", "0"], { cwd: GAME_DIR, detached: true, env: ENV, stdio: ["ignore", "pipe", "pipe"] });
  await new Promise((ok, bad) => {
    let log = "";
    const t = setTimeout(() => bad(new Error("worker did not start: " + log.slice(-800))), 90000);
    const on = (b) => { log += b; if (/Ready on/.test(log)) { clearTimeout(t); ok(); } };
    proc.stdout.on("data", on); proc.stderr.on("data", on);
  });
});
after(() => {
  try { process.kill(-proc.pid, "SIGTERM"); } catch { /* already gone */ }
  rmSync(STATE, { recursive: true, force: true });
});

test("a new player can redeem: canRedeem true, redeemBlock empty", async () => {
  const a = await guest("rb-device-a");
  const r = await call("/v1/referral", { token: a.token });
  assert.equal(r.status, 200);
  assert.equal(r.canRedeem, true);
  assert.equal(r.redeemBlock, "");
});

test("after a redeem: already_redeemed; another account on that phone: device_used; an old account: too_old", async () => {
  const inviter = await guest("rb-device-inviter");
  const code = (await call("/v1/referral", { token: inviter.token })).code;
  const b = await guest("rb-device-b");
  assert.equal((await call("/v1/referral/redeem", { token: b.token, method: "POST", body: { code } })).gems, 10);
  const after = await call("/v1/referral", { token: b.token });
  assert.equal(after.canRedeem, false);
  assert.equal(after.redeemBlock, "already_redeemed");

  // A second account on the same phone (the device that already redeemed).
  const c = await guest("rb-device-c");
  sql(`update users set device_id = 'rb-device-b' where id = '${c.user.id}'`);
  const onPhone = await call("/v1/referral", { token: c.token });
  assert.equal(onPhone.canRedeem, false);
  assert.equal(onPhone.redeemBlock, "device_used");

  // A player older than the redeem window.
  const d = await guest("rb-device-d");
  sql(`update users set created_at = '2020-01-01T00:00:00.000Z' where id = '${d.user.id}'`);
  const old = await call("/v1/referral", { token: d.token });
  assert.equal(old.canRedeem, false);
  assert.equal(old.redeemBlock, "too_old");
});
