// Run: node --test test/store-info.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { APPS, playMonths } from "../src/stats.js";
import { appleInfo } from "../src/store-info.js";

const ans = (list) => ({ data: list.map(([b, v], i) => ({ type: "apps", id: "a" + i, attributes: { bundleId: b }, relationships: { appStoreVersions: { data: v.map((_, k) => ({ type: "appStoreVersions", id: `${i}-${k}` })) } } })), included: list.flatMap(([, v], i) => v.map(([n, s], k) => ({ type: "appStoreVersions", id: `${i}-${k}`, attributes: { versionString: n, appStoreState: s } }))) });

test("the version people have, and the next one with its state", () => {
  const r = appleInfo(ans([["com.promovote.dropolis", [["1.3.1", "WAITING_FOR_REVIEW"], ["1.2.0", "READY_FOR_SALE"], ["1.1.0", "REPLACED_WITH_NEW_VERSION"]]], ["com.mhokutan.cakelane", [["1.0.0", "IN_REVIEW"]]], ["com.other.app", [["9", "READY_FOR_SALE"]]]]));
  assert.deepEqual(r, [{ product: "dropolis", live: "1.2.0", next: "1.3.1", state: "WAITING_FOR_REVIEW" }, { product: "cakelane", live: null, next: "1.0.0", state: "IN_REVIEW" }]);
});
test("1.10 is newer than 1.9, an empty answer gives nothing", () => {
  assert.equal(appleInfo(ans([["com.miapera.poleris", [["1.9", "READY_FOR_SALE"], ["1.10", "READY_FOR_SALE"]]]]))[0].live, "1.10"); assert.deepEqual(appleInfo({}), []); assert.deepEqual(appleInfo(null), []);
});
test("the report job stays under 50 requests, also in the first days of a month", () => {
  const months = ["202701", "202612"];
  for (const hour of [1, 13]) { const files = APPS.reduce((t, a, i) => t + 3 + (playMonths(i, months, hour).length - 1) * 2, 0); assert.ok(2 + 7 + files + 1 <= 45, `${files} files at ${hour}`); }
  APPS.forEach((a, i) => { assert.equal(playMonths(i, months, 1).length + playMonths(i, months, 13).length, 3, "both months within a day"); assert.equal(playMonths(i, ["202701"], 1).length, 1); });
});
