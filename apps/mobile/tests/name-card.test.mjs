import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { nameCard } from "../src/lib/name-card.ts"; import brand from "../src/lib/brand.js";
const src = (p) => readFileSync(new URL("../src/" + p, import.meta.url), "utf8");
test("the new name card: once for people who had the app, never for a new person", () => {
  assert.equal(nameCard('{"n":4}', null), "show"); assert.equal(nameCard('{"n":4}', "shown"), "done");
  assert.equal(nameCard(null, null), "new"); assert.equal(nameCard('{"n":2}', "new"), "done", "a new person on the second start");
});
test("the card waits for the feed and other sheets, is marked before it opens, and has its texts in six languages", () => {
  const c = src("ui/NameCard.tsx");
  assert.match(c, /if \(!introSignals\.feedVisible \|\| introSignals\.introOpen \|\| sheetUp\(\)\) return;/);
  assert.ok(c.indexOf("setLocal(NAME_CARD, 'shown')") < c.indexOf("setOpen(true)"));
  assert.match(c, /^const before = getLocal\(SESSION_KEY\);/m);
  for (const k of ["name_card_t", "name_card_p"]) assert.equal((src("lib/i18n.ts").match(new RegExp(k + ': "', "g")) || []).length, 6, k);
  assert.equal(brand.withName("{old} {app}"), `${brand.OLD_NAME} ${brand.APP_NAME}`); assert.equal(brand.OLD_NAME, "PromoVote");
});
