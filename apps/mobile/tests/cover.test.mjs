import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL("../src/" + p, import.meta.url), "utf8");
test("a creator with no promos is sent to the upload button, by its real name, in all six languages", () => {
  const s = read("lib/i18n.ts"), all = (k) => [...s.matchAll(new RegExp(k + ': "([^"]*)"', "g"))].map((m) => m[1]);
  const lines = all("no_promos_owner"), names = all("up_new");
  assert.equal(lines.length, 6); assert.equal(names.length, 6);
  lines.forEach((l, i) => { assert.ok(l.includes(names[i]), l); assert.ok(!l.includes("@"), l); });
});
test("no grid shows an empty box for a promo without a cover picture", () => {
  for (const f of ["app/creator/[handle].tsx", "app/(tabs)/me.tsx", "app/(tabs)/explore.tsx"]) {
    const s = read(f); assert.ok(s.includes("<Cover uri="), f); assert.ok(!/video\.poster \? <Image/.test(s), f);
  }
});
