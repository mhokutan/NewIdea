// Run: node --test apps/mobile/tests/ui-12-fonts.test.mjs
// UI 1.2 fonts (owner decision 2026-12-14): one family, Instrument Sans 400, 600 and 700, for the whole app; Geist and
// Big Shoulders are gone; sizes from the design (title 32/36 or 26/29, tab labels 13, buttons 50 or 46 high).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { APP_FAMILIES, familyFor, FONT_400, FONT_600, FONT_700 } from "../src/lib/fonts.ts";

const root = new URL("../", import.meta.url);
const src = (p) => readFileSync(new URL(`src/${p}`, root), "utf8");
const files = (dir = "src") => readdirSync(new URL(`${dir}/`, root)).flatMap((n) => {
  const p = `${dir}/${n}`;
  return statSync(new URL(p, root)).isDirectory() ? files(p) : /\.tsx?$/.test(n) ? [p] : [];
});

test("font map: three files, a weight picks one", () => {
  assert.deepEqual([...APP_FAMILIES], ["InstrumentSans-400", "InstrumentSans-600", "InstrumentSans-700"]);
  for (const [w, f] of [[undefined, FONT_400], ["normal", FONT_400], ["400", FONT_400], ["500", FONT_600], ["600", FONT_600], ["700", FONT_700], ["800", FONT_700], ["900", FONT_700], ["bold", FONT_700], [700, FONT_700], ["odd", FONT_400]]) {
    assert.equal(familyFor(w), f, String(w));
  }
});

test("the root layout loads exactly the three Instrument Sans files", () => {
  const app = readFileSync(new URL("src/ui/app-fonts.ts", root), "utf8");
  const req = [...app.matchAll(/require\('([^']+)'\)/g)].map((m) => m[1]);
  assert.deepEqual(req.map((r) => r.split("/").pop()), ["InstrumentSans_400Regular.ttf", "InstrumentSans_600SemiBold.ttf", "InstrumentSans_700Bold.ttf"]);
  assert.match(src("app/_layout.tsx"), /useFonts\(\{ \.\.\.APP_FONTS \}\)/);
  assert.ok(existsSync(new URL("assets/fonts/InstrumentSans-OFL.txt", root)), "OFL license kept with the app");
});

test("no other font family is left", () => {
  for (const f of files()) assert.doesNotMatch(readFileSync(new URL(f, root), "utf8"), /Geist|BigShoulders|big-shoulders/, f);
  assert.deepEqual(readdirSync(new URL("assets/fonts/", root)).filter((n) => /\.(ttf|otf)$/.test(n)), [], "no unused font files");
  assert.doesNotMatch(readFileSync(new URL("package.json", root), "utf8"), /big-shoulders/);
  assert.match(src("lib/theme.ts"), /display: \{ fontFamily: FONT_700/);
  assert.match(src("ui/chain/fonts.ts"), /d7: FONT_700, d8: FONT_700, d9: FONT_700/);
});

test("every Text and TextInput comes from ui/Text (so body text gets the family too)", () => {
  for (const f of files().filter((x) => x.endsWith(".tsx") && !/ui\/(Text|KeyboardSafe)\.tsx$/.test(x))) {
    const s = readFileSync(new URL(f, root), "utf8");
    const rn = (s.match(/import \{([^}]*)\} from 'react-native';/) || [])[1] || "";
    assert.doesNotMatch(rn, /\bText(Input)?\b/, f);
  }
  const t = src("ui/Text.tsx");
  assert.match(t, /familyFor\(flat\.fontWeight\), fontWeight: 'normal'/);
  assert.match(t, /inside && flat\.fontWeight == null/, "nested text inherits its parent's weight");
});

test("sizes from the design", () => {
  const th = src("lib/theme.ts");
  assert.match(th, /title: NARROW \? \{ fontSize: 26, lineHeight: 29 \} : \{ fontSize: 32, lineHeight: 36 \}/);
  assert.match(th, /body: NARROW \? \{ fontSize: 14, lineHeight: 19 \} : \{ fontSize: 15, lineHeight: 21 \}/);
  assert.match(src("ui/Pill.tsx"), /BUTTON_H = Dimensions\.get\('window'\)\.width < 360 \? 46 : 50/);
  assert.match(src("app/(tabs)/_layout.tsx"), /labelStyle=\{\{ fontFamily: FONT_600, fontSize: 13,/);
  assert.match(src("app/(tabs)/explore.tsx"), /h1: \{[^}]*\.\.\.TYPE\.title/);
  assert.match(src("app/(tabs)/index.tsx"), /endCount: \{[^}]*fontSize: 84, lineHeight: 88/);
  assert.match(src("app/(tabs)/index.tsx"), /endCountSmall: \{ fontSize: 54, lineHeight: 57 \}/);
});
