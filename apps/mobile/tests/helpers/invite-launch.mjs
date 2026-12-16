// One app launch in its own node process (tests/invite-offer-process.test.mjs). Fresh modules, the phone storage is
// a JSON file on disk, and the process ends with process.exit (no clean shutdown), like a force stop.
// env: STORE (file), NOW (ms), STEP (JSON: { link?: code, linkBeforeHost?: bool, who?: string })
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const intro = await import(new URL("../../src/lib/chain-intro.ts", import.meta.url));
const file = process.env.STORE;
const load = () => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {});
const store = {
  get: async (k) => load()[k] ?? null,
  set: async (k, v) => { const d = load(); d[k] = v; writeFileSync(file, JSON.stringify(d)); },
};
const now = () => Number(process.env.NOW);
const step = JSON.parse(process.env.STEP || "{}");
// A cold start from an invite link: the invite screen sits in the Stack, which the root layout renders before the
// popup host, so its effect sets the code BEFORE the host's effect starts the keeper.
if (step.link && step.linkBeforeHost) intro.setPendingInvite(step.link);
const keeper = intro.startInviteKeeper(store, now);
await keeper.ready;
if (step.link && !step.linkBeforeHost) intro.setPendingInvite(step.link);
await new Promise((r) => setTimeout(r, 20)); // let a write finish (a real phone has much longer before a force stop)
const due = intro.inviteOfferDue({
  flags: { chainIntro: true, chainRace: true, seasonEndsAt: null }, invite: intro.pendingInvite.code, who: step.who || "",
  offered: null, feedVisible: true, sheetOpen: false, onInviteScreen: false, open: false,
});
process.stdout.write(JSON.stringify({ pending: intro.pendingInvite.code, due }));
process.exit(0);
