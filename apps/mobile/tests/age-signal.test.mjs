import { test } from "node:test"; import assert from "node:assert/strict"; import { existsSync, readFileSync } from "node:fs";
import { ageOf, askAge, closedFor } from "../src/lib/age-signal.ts";
const src = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const phone = (o = {}) => { const calls = []; const f = (n, v) => async () => { calls.push(n); if (v instanceof Error) throw v; return v; };
  return { calls, applies: f("applies", o.applies ?? true), shared: f("shared", o.shared ?? true), range: f("range", o.range ?? { lowerBound: null, upperBound: null }) }; };
test("every range: under 13, 13 to 15, 16 to 17, 18 and older, and no answer", () => {
  for (const r of [[0, 12], [null, 12], [13, 15], [16, 17], [null, 17], [0, 18], [null, 18]]) assert.equal(ageOf({ lowerBound: r[0], upperBound: r[1] }), "minor", String(r));
  for (const r of [[18, null], [21, null], [18, 18]]) assert.equal(ageOf({ lowerBound: r[0], upperBound: r[1] }), "adult", String(r));
  for (const r of [[null, null], [13, null], [null, 25]]) assert.equal(ageOf({ lowerBound: r[0], upperBound: r[1] }), "unknown", String(r));
});
test("where the system says it does not apply, or cannot say, nothing is asked", async () => {
  for (const applies of [false, null]) { const p = { ...phone(), applies: async () => applies }; assert.equal(await askAge(p), "not_asked"); assert.deepEqual(p.calls, []); }
});
test("no sharing, a refusal or an error means unknown, and only a minor closes the app", async () => {
  const no = phone({ shared: false }); assert.equal(await askAge(no), "unknown"); assert.deepEqual(no.calls, ["applies", "shared"]);
  for (const o of [{ applies: new Error() }, { shared: new Error() }, { range: new Error() }]) assert.equal(await askAge(phone(o)), "unknown");
  assert.equal(await askAge(phone({ range: { lowerBound: 13, upperBound: 15 } })), "minor"); assert.equal(await askAge(phone({ range: { lowerBound: 18, upperBound: null } })), "adult");
  assert.deepEqual(["not_asked", "unknown", "adult", "minor"].map(closedFor), [false, false, false, true]);
});
test("off by default, first in the app, and the answer stays on the phone", () => {
  assert.match(src("src/lib/age-signal.ts"), /AGE_SIGNAL = process\.env\.EXPO_PUBLIC_AGE_SIGNAL === '1'/); assert.doesNotMatch(src("eas.json"), /AGE_SIGNAL/);
  assert.match(src("src/app/_layout.tsx"), /export default function RootLayout\(\) \{\s+return <AgeGate><App \/><\/AgeGate>;/);
  for (const f of ["src/lib/age-signal.ts", "src/lib/age-signal-now.ts"]) assert.doesNotMatch(src(f), /api\.|fetch\(|console\.|setLocal|setItem/, f);
  assert.doesNotMatch(src("src/ui/AgeGate.tsx"), /api\.event|console\./); assert.ok(existsSync(new URL("../modules/age-signal/expo-module.config.json", import.meta.url)));
});
