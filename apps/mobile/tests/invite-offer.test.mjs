// Run: node --test apps/mobile/tests/invite-offer.test.mjs
// Mac retest p+ (CEO 2026-12-16): the pending invite must survive closing the app, Android back and signing in, and the
// popup offers it again even after it was seen. This drives the same keeper and offer rule the popup host uses
// (lib/chain-intro) across several simulated app launches with one fake phone storage.
import { test } from "node:test";
import assert from "node:assert/strict";

const intro = await import("../src/lib/chain-intro.ts");
const { startInviteKeeper, inviteOfferDue, offerKey } = intro;
const FLAGS = { chainIntro: true, chainRace: true, seasonEndsAt: null };

function phone() {
  const disk = new Map();
  const store = { get: async (k) => disk.get(k) ?? null, set: async (k, v) => { disk.set(k, v); } };
  let clock = Date.UTC(2026, 11, 16, 12);
  let keeper = null;
  const settle = () => new Promise((r) => setTimeout(r, 0));
  return {
    disk, now: () => clock, tick: (ms) => { clock += ms; },
    // A cold start: memory is empty, the keeper reads the phone.
    async launch() {
      keeper?.stop(); intro.setPendingInvite(null); // the app process is gone (stopped first, so nothing is written)
      keeper = startInviteKeeper(store, () => clock); await keeper.ready; await settle();
      return { offered: null };
    },
    // The invite link lands: the invite screen sets the code (app/z/[code].tsx).
    async openInviteLink(code) { intro.setPendingInvite(code.toUpperCase()); await settle(); },
    async takeSeat() { intro.setPendingInvite(null); await settle(); },
    stop() { keeper?.stop(); keeper = null; intro.setPendingInvite(null); },
  };
}
const due = (run, who, over = {}) => inviteOfferDue({
  flags: FLAGS, invite: intro.pendingInvite.code, who, offered: run.offered,
  feedVisible: true, sheetOpen: false, onInviteScreen: false, open: false, ...over,
});
const offer = (run, who) => { run.offered = offerKey(intro.pendingInvite.code, who); };

test("(a) invite, back, close the app, open: the seat is offered again", async () => {
  const p = phone();
  let run = await p.launch();
  await p.openInviteLink("abcd2345");
  assert.equal(due(run, "u1", { onInviteScreen: true }), false, "never over the invite screen");
  assert.equal(due(run, "u1"), true, "back on the feed: offered");
  offer(run, "u1");
  assert.equal(due(run, "u1"), false, "once per launch");
  run = await p.launch(); // closed and opened (the popup was already seen: no matter)
  assert.equal(intro.pendingInvite.code, "ABCD2345", "restored from the phone");
  assert.equal(due(run, "u1"), true, "offered again after the restart");
  p.stop();
});

test("(b) close the app while the invite screen is open, open: offered", async () => {
  const p = phone();
  let run = await p.launch();
  await p.openInviteLink("WXYZ6789");
  run = await p.launch();
  assert.equal(intro.pendingInvite.code, "WXYZ6789");
  assert.equal(due(run, ""), true);
  p.stop();
});

test("(c) guest: invite, back, sign in: offered again for the account", async () => {
  const p = phone();
  const run = await p.launch();
  await p.openInviteLink("GUES7234");
  assert.equal(due(run, ""), true, "guest gets it");
  offer(run, "");
  assert.equal(due(run, ""), false);
  assert.equal(due(run, "u9"), true, "after signing in the same launch: offered to the account");
  p.stop();
});

test("taken, expired or never: no offer, nothing restored", async () => {
  const p = phone();
  let run = await p.launch();
  await p.openInviteLink("TAKE2345");
  await p.takeSeat();
  run = await p.launch();
  assert.equal(intro.pendingInvite.code, null, "a taken seat is not offered again");
  assert.equal(due(run, "u1"), false);
  await p.openInviteLink("LATE2345");
  p.tick(48 * 3600e3 + 1);
  run = await p.launch();
  assert.equal(intro.pendingInvite.code, null, "gone after 48 hours");
  // A restored code keeps its first time: two restarts do not stretch the 48 hours.
  await p.openInviteLink("KEEP2345");
  p.tick(30 * 3600e3); run = await p.launch();
  assert.equal(intro.pendingInvite.code, "KEEP2345");
  p.tick(19 * 3600e3); run = await p.launch();
  assert.equal(intro.pendingInvite.code, null, "49 hours after the link");
  assert.equal(inviteOfferDue({ flags: { ...FLAGS, chainIntro: false }, invite: "KEEP2345", who: "", offered: null, feedVisible: true, sheetOpen: false, onInviteScreen: false, open: false }), false, "switch off");
  p.stop();
});

test("the popup host uses the keeper and the offer rule", async () => {
  const { readFileSync } = await import("node:fs");
  const h = readFileSync(new URL("../src/ui/chain/ChainIntro.tsx", import.meta.url), "utf8");
  assert.match(h, /startInviteKeeper\(\{ get: getLocal, set: setLocal \}, Date\.now\)\.stop/);
  assert.match(h, /if \(code && inviteOfferDue\(\{/);
  assert.match(h, /offeredInvite\.current = offerKey\(code, who\);/);
  assert.doesNotMatch(h, /if \(!mayOpen \|\| decided\.current\) return;/, "seen no longer blocks the invite offer");
});
