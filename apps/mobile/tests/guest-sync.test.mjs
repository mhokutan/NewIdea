// Run: node --test apps/mobile/tests/guest-sync.test.mjs (Node 22.18+ strips the TypeScript types itself)
import { test } from "node:test";
import assert from "node:assert/strict";
import { retryLater, sendAll, singleFlight } from "../src/lib/guest-sync.ts";

test("final server answers are not retried, missing answers are", () => {
  for (const s of [400, 404, 409]) assert.equal(retryLater(s), false, String(s));
  for (const s of [null, 401, 403, 408, 429, 500, 503]) assert.equal(retryLater(s), true, String(s));
});

test("a failed network send keeps the call, saved and settled calls are dropped", async () => {
  const out = { a: "saved", b: "settled", c: "retry" };
  const r = await sendAll(["a", "b", "c", "d"], async (g) => { if (g === "d") throw new TypeError("Network request failed"); return out[g]; });
  assert.equal(r.saved, 1);
  assert.deepEqual(r.kept, ["c", "d"]);
});

test("overlapping syncs share one run, so no call is sent twice", async () => {
  let runs = 0, release;
  const sync = singleFlight(() => { runs++; return new Promise((res) => { release = res; }); });
  const p1 = sync(), p2 = sync();
  assert.equal(p1, p2);
  release(3);
  assert.equal(await p2, 3);
  assert.equal(runs, 1);
  sync(); release(0);
  assert.equal(runs, 2); // a later sync (next sign in check) runs again
});

// Review 2026-12-21: kept guest calls go to one account only. Once an account started to receive them, another account
// signing in later on the same phone never gets them; sign out forgets them.
import { guestOwnerStep } from '../src/lib/guest-sync.ts';
test('kept guest calls belong to the first account that receives them', () => {
  assert.equal(guestOwnerStep(null, 'u1'), 'send');
  assert.equal(guestOwnerStep('u1', 'u1'), 'send');
  assert.equal(guestOwnerStep('u1', 'u2'), 'drop');
  assert.equal(guestOwnerStep('u1', ''), 'drop');
});
test('sign out forgets kept guest calls, and the gate passes the account id', async () => {
  const { readFileSync } = await import('node:fs');
  const u = readFileSync(new URL('../src/lib/use-me.ts', import.meta.url), 'utf8');
  assert.match(u.slice(u.indexOf('export async function signOut')), /clearGuestCalls\(\)/);
  const g = readFileSync(new URL('../src/lib/gate.tsx', import.meta.url), 'utf8');
  assert.match(g, /syncGuestCalls\(uid\)/); assert.match(g, /const uid = me\?\.user\.id;/);
});

test("signing out while calls are being sent: nothing more is sent, nothing is kept for the next account", async () => {
  let run = 0; const sent = [];
  const r = await sendAll([1, 2, 3], async (g) => { sent.push(g); if (g === 1) run++; return "retry"; }, () => run === 0);
  assert.deepEqual(sent, [1]);
  assert.equal(r.kept, null);
  const last = await sendAll([1], async () => { run++; return "retry"; }, () => run === 1);
  assert.equal(last.kept, null, "sign out during the last one counts too");
  assert.deepEqual((await sendAll([1], async () => "retry")).kept, [1], "still signed in: kept for later");
});
