// Run: node --test test/osm-credit.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { d1 } from "./d1-shim.mjs";
const M = new URL("../migrations/", import.meta.url).pathname, F = (f) => readFileSync(new URL("../scripts/" + f, import.meta.url), "utf8"), C = " Map data © OpenStreetMap contributors.";
test("map credit: every live Hauling promo in every language, once, never too long, nobody else", () => {
  const db = d1(readdirSync(M).filter((f) => f.endsWith(".sql")).sort().map((f) => M + f)).sqlite;
  const long = "x".repeat(215) + " Search Hauling Empire on the App Store.";
  const one = db.prepare("select id from promos where creator_profile_id = (select id from profiles where handle = 'haulingempire') limit 1").get().id;
  db.prepare("update promos set description = ?, i18n = json_object('title', json_object('en', 't'), 'desc', json_object('en', ?)) where id = ?").run(long, long, one);
  const all = () => db.prepare("select pr.id, p.handle, pr.status, pr.description d, pr.i18n from promos pr join profiles p on p.id = pr.creator_profile_id order by pr.id").all();
  const before = all(); db.exec(F("osm-credit.sql")); const after = all(); let n = 0;
  after.forEach((r, i) => {
    if (r.handle !== "haulingempire" || r.status !== "live") return assert.deepEqual(r, before[i]);
    n++; const a = JSON.parse(r.i18n), b = JSON.parse(before[i].i18n);
    assert.deepEqual(a.title, b.title); assert.deepEqual(Object.keys(a.desc), Object.keys(b.desc));
    for (const t of [r.d, ...Object.values(a.desc)]) { assert.ok(t.endsWith(C)); assert.ok(t.length <= 280, String(t.length)); }
  });
  assert.ok(n > 5); db.exec(F("osm-credit.sql")); assert.deepEqual(all(), after, "again changes nothing");
  db.exec(F("osm-credit-undo.sql")); all().forEach((r, i) => { if (r.id !== one) { assert.equal(r.d, before[i].d); assert.deepEqual(JSON.parse(r.i18n), JSON.parse(before[i].i18n)); } });
});
