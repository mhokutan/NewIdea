// Run: node --test apps/mobile/tests/invite-offer-process.test.mjs
// Mac retest p+ third round (CEO 2026-12-16): every launch is a NEW node process that loads the modules from scratch
// and reads the storage from a file on disk; each process ends with process.exit, like a force stop. Flows (a) and (b)
// start the way the phone does: the invite link opens the app cold, and the invite screen sets the code before the
// popup host has started the keeper.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const helper = fileURLToPath(new URL("./helpers/invite-launch.mjs", import.meta.url));
function phone() {
  const store = join(mkdtempSync(join(tmpdir(), "pv-phone-")), "store.json");
  let now = Date.UTC(2026, 11, 16, 12);
  return {
    tick: (ms) => { now += ms; },
    launch: (step = {}) => JSON.parse(execFileSync(process.execPath, [helper], { env: { ...process.env, STORE: store, NOW: String(now), STEP: JSON.stringify(step) }, encoding: "utf8" })),
  };
}

test("(a) cold invite link, back, Later, force stop, open: the seat is offered again", () => {
  const p = phone();
  const first = p.launch({ link: "ABCD2345", linkBeforeHost: true });
  assert.deepEqual(first, { pending: "ABCD2345", due: true }, "offered in the same launch");
  p.tick(60e3);
  assert.deepEqual(p.launch({}), { pending: "ABCD2345", due: true }, "after the restart");
});

test("(b) force stop while the invite screen is open, open: offered", () => {
  const p = phone();
  p.launch({ link: "WXYZ6789", linkBeforeHost: true });
  assert.deepEqual(p.launch({}), { pending: "WXYZ6789", due: true });
});

test("a link opened while the app runs (host already started) is kept too", () => {
  const p = phone();
  p.launch({ link: "WARM2345" });
  assert.deepEqual(p.launch({}), { pending: "WARM2345", due: true });
});

test("48 hours after the link: nothing after a restart", () => {
  const p = phone();
  p.launch({ link: "LATE2345", linkBeforeHost: true });
  p.tick(48 * 3600e3 + 1);
  assert.deepEqual(p.launch({}), { pending: null, due: false });
});

test("Later only closes, a network error on the invite screen keeps the pending invite", async () => {
  const { readFileSync } = await import("node:fs");
  const h = readFileSync(new URL("../src/ui/chain/ChainIntro.tsx", import.meta.url), "utf8");
  assert.match(h, /onLater=\{close\}/, "Later closes the popup for this launch only");
  assert.match(h, /const close = \(\) => \{ setOpen\(false\); setShown\(false\); \};/, "close never clears the invite");
  const z = readFileSync(new URL("../src/app/z/[code].tsx", import.meta.url), "utf8");
  assert.match(z, /setGone\(e instanceof ApiError && e\.status >= 400 && e\.status < 500\)/);
  assert.match(z, /if \(\(inv === null && gone\) \|\| \(inv && \(!inv\.open \|\| own\)\)\) setPendingInvite\(null\);/);
});
