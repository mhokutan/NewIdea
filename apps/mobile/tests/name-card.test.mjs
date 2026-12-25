import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { nameCard, OLD_KEYS } from "../src/lib/name-card.ts"; import brand from "../src/lib/brand.js";
const src = (p) => readFileSync(new URL("../src/" + p, import.meta.url), "utf8");
// What the released apps leave on a phone (read from the code 1.1.0 and 1.1.1 were built from).
const phone = (o) => (k) => o[k] ?? null;
const RELEASED = {
  "1.1.0, only opened": { pv_device: "id" },
  "1.1.1, only opened (Android)": { pv_device: "id", pv_install_source_v1: "1" },
  "1.1.1, guest with a kept call": { pv_device: "id", pv_guest_calls_v1: "[]" },
  "1.1.1, signed in": { pv_device: "id", promovote_cookie: "{\"a\":1}", promovote_session_data: "{}", pv_me_last: "{}" },
  "1.1.1, signed out": { pv_device: "id", promovote_cookie: "{}", pv_me_last: "" },
  "a session but no device id": { promovote_cookie: "{\"a\":1}" },
};
test("the new name card shows after an update from 1.1.0 or 1.1.1, once", () => {
  for (const [who, kept] of Object.entries(RELEASED)) {
    assert.equal(nameCard(phone(kept)), "show", who);
    assert.equal(nameCard(phone({ ...kept, pv_name_card: "shown" })), "done", who + ", next start");
  }
});
test("a new person never sees it: not on the first start and not on the second, when 1.3.0 has written its own keys", () => {
  assert.equal(nameCard(phone({})), "new");
  assert.equal(nameCard(phone({ pv_name_card: "new", pv_device: "id", pv_sessions_v1: "{\"n\":1}", promovote_cookie: "{}" })), "done");
});
test("the keys are the ones the app writes, and they are read before anything can write them", () => {
  assert.match(src("lib/api.ts"), new RegExp(`setItemAsync\\('${OLD_KEYS[0]}'`)); assert.match(src("lib/auth.ts"), /storagePrefix: 'promovote'/);
  assert.match(src("lib/store.ts"), /ACTIVITY_SEEN = 'pv_activity_seen'/);
  const now = src("lib/name-card-now.ts"); assert.match(now, /SecureStore\.getItem\(key\)/); assert.match(now, /^export const nameCardNow = nameCard\(read\);/m);
  assert.doesNotMatch(now, /await|Async|\.then/); assert.match(now, /SecureStore\.setItem\(NAME_CARD, 'new'\)/);
});
test("the card waits for the feed and other sheets, is marked before it opens, and has its texts in six languages", () => {
  const c = src("ui/NameCard.tsx");
  assert.match(c, /if \(!introSignals\.feedVisible \|\| introSignals\.introOpen \|\| sheetUp\(\)\) return;/);
  assert.ok(c.indexOf("setLocal(NAME_CARD, 'shown')") < c.indexOf("setOpen(true)"));
  for (const k of ["name_card_t", "name_card_p"]) assert.equal((src("lib/i18n.ts").match(new RegExp(k + ': "', "g")) || []).length, 6, k);
  assert.equal(brand.withName("{old} {app}"), `${brand.OLD_NAME} ${brand.APP_NAME}`); assert.equal(brand.OLD_NAME, "PromoVote");
});
