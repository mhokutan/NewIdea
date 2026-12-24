// Run: node --test apps/mobile/tests/ui-12-theme.test.mjs
// UI 1.2 theme (owner decision 2026-12-14): the device setting stays (system, light, dark), DARK is the navy palette of
// the design, LIGHT stays as it was, and every text color reaches 4.5:1 on every surface it can sit on.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const theme = readFileSync(new URL("../src/lib/theme.ts", import.meta.url), "utf8");
function palette(name) {
  const body = theme.match(new RegExp(`const ${name}[^=]*= \\{([\\s\\S]*?)\\n\\};`))[1];
  return Object.fromEntries([...body.matchAll(/(\w+): '(#[0-9A-Fa-f]{6})'/g)].map((m) => [m[1], m[2].toUpperCase()]));
}
const DARK = palette("DARK"), LIGHT = palette("LIGHT");
const lum = (h) => {
  const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

test("DARK is the navy palette of the design", () => {
  assert.deepEqual(
    { bg: DARK.bg, surface: DARK.surface, surface2: DARK.surface2, line: DARK.line, text: DARK.text, text2: DARK.text2, muted: DARK.muted, lime: DARK.lime, ink: DARK.ink, danger: DARK.danger },
    { bg: "#0B1B3A", surface: "#132A55", surface2: "#1A3566", line: "#284777", text: "#FFFFFF", text2: "#DCE3EF", muted: "#B6C2D9", lime: "#FFD60A", ink: "#0B1B3A", danger: "#FF8A80" },
  );
});

test("LIGHT stays as it was", () => {
  assert.deepEqual(
    { bg: LIGHT.bg, surface: LIGHT.surface, text: LIGHT.text, text2: LIGHT.text2, muted: LIGHT.muted, accent: LIGHT.accent, danger: LIGHT.danger },
    { bg: "#FFFFFF", surface: "#F4F6FA", text: "#0B1B3A", text2: "#2A3A57", muted: "#51607A", accent: "#1D3B7A", danger: "#B42318" },
  );
});

test("the device setting decides (system, light, dark), no app wide switch was added", () => {
  assert.match(theme, /pref === 'system' \? \(Appearance\.getColorScheme\(\) === 'light' \? 'light' : 'dark'\) : pref/);
  assert.match(theme, /export const D: Palette = DARK;/, "screens over video keep the dark palette");
});

test("every text color reaches 4.5:1 on every surface, in both palettes", () => {
  for (const [name, P] of [["dark", DARK], ["light", LIGHT]]) {
    for (const fg of ["text", "text2", "muted", "accent", "danger"]) {
      for (const bg of ["bg", "surface", "surface2"]) {
        const r = ratio(P[fg], P[bg]);
        assert.ok(r >= 4.5, `${name} ${fg} on ${bg}: ${r.toFixed(2)}`);
      }
    }
    assert.ok(ratio(P.ink, P.lime) >= 4.5, `${name} ink on yellow`);
  }
});

test("chain screen colors used for text reach 4.5:1 on navy", () => {
  const art = readFileSync(new URL("../src/ui/chain/ChainArt.tsx", import.meta.url), "utf8");
  const Z = Object.fromEntries([...art.match(/export const Z = \{([^}]*)\}/)[1].matchAll(/(\w+): '(#[0-9A-Fa-f]{6})'/g)].map((m) => [m[1], m[2]]));
  for (const fg of ["white", "muted", "fadeText", "accent"]) {
    for (const bg of ["page", "section"]) assert.ok(ratio(Z[fg], Z[bg]) >= 4.5, `${fg} on ${bg}`);
  }
});
