// Run: node --test apps/mobile/tests/mac-test-2.test.mjs
// Mac mini test 2026-12-10, round 2 (docs/review/2026-12-mac-test-zincir-2/REPORT.md): bugs 1 to 4.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pluralCat, pluralKey } from "../src/lib/chain-text.ts";
import { introFocusDelays } from "../src/lib/chain-intro.ts";
import { decideMe, meToStore, readStoredMe, ME_KEY } from "../src/lib/me-cache.ts";
import { fontGate } from "../src/lib/font-gate.ts";

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
const LANGS = ["en", "es", "tr", "pt", "de", "fr"];
const PLURAL_KEYS = ["z_live_links", "z_drop_line", "z_tk_calls", "z_seats_filled", "z_links_to", "z_inv_p", "z_inv_own_p", "z_counting_starts", "z_behind", "z_branch_t"];

// The six dictionaries as text blocks ("const en = {" up to the next one).
function blocks() {
  const s = src("lib/i18n.ts");
  const end = s.indexOf("const DICTS");
  const marks = [...s.matchAll(/^const (en|es|tr|pt|de|fr)\b/gm)].map((m) => [m.index, m[1]]);
  return Object.fromEntries(marks.map(([a, l], i) => [l, s.slice(a, i + 1 < marks.length ? marks[i + 1][0] : end)]));
}
const val = (block, key) => { const m = block.match(new RegExp(`\\b${key}: "((?:[^"\\\\]|\\\\.)*)"`)); return m ? m[1] : null; };

/* ---- bug 4: "1 live links" ---- */
test("bug 4: plural rule matches CLDR (Intl.PluralRules) for the six languages", () => {
  for (const l of LANGS) {
    const pr = new Intl.PluralRules(l);
    for (let n = 0; n <= 1200; n++) {
      // One chosen exception: Brazilian Portuguese plural for 0 ("0 elos ativos"), CEO 2026-12-15; CLDR pt says one.
      const want = l === "pt" && n === 0 ? "other" : pr.select(n) === "one" ? "one" : "other";
      assert.equal(pluralCat(n, l), want, `${l} ${n}`);
    }
    assert.equal(pluralCat(1000000, l), "other", l);
  }
  assert.equal(pluralCat(1, "en"), "one");
  assert.equal(pluralCat(0, "fr"), "one");
  assert.equal(pluralCat(0, "pt"), "other", "Brazilian: 0 elos ativos (2026-12-15)");
  assert.equal(pluralCat(1, "pt"), "one");
  assert.equal(pluralCat(0, "fr"), "one", "French: 0 maillon actif");
  assert.equal(pluralCat(0, "en"), "other");
  assert.equal(pluralCat(1.5, "en"), "other");
});

test("bug 4: pluralKey takes <key>_one only when the language has it", () => {
  const has = (set) => (k) => set.includes(k);
  assert.equal(pluralKey("z_live_links", 1, "en", has(["z_live_links_one"])), "z_live_links_one");
  assert.equal(pluralKey("z_live_links", 2, "en", has(["z_live_links_one"])), "z_live_links");
  assert.equal(pluralKey("z_live_links", 1, "tr", has([])), "z_live_links");
  assert.equal(pluralKey("z_live_links", 0, "fr", has(["z_live_links_one"])), "z_live_links_one");
  assert.equal(pluralKey("z_live_links", 0, "de", has(["z_live_links_one"])), "z_live_links");
});

test("bug 4: every count text has a singular in en, es, pt, de, fr with the same placeholders; tr keeps one form", () => {
  const b = blocks();
  for (const k of PLURAL_KEYS) {
    for (const l of ["en", "es", "pt", "de", "fr"]) {
      const base = val(b[l], k), one = val(b[l], `${k}_one`);
      assert.ok(base, `${l} ${k}`);
      assert.ok(one, `${l} ${k}_one`);
      const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
      assert.equal(ph(one), ph(base), `${l} ${k} placeholders`);
    }
    assert.equal(val(b.tr, `${k}_one`), null, `tr ${k}_one not needed`);
    assert.ok(val(b.tr, k), `tr ${k}`);
  }
  // The texts the report saw.
  assert.equal(val(b.en, "z_live_links_one"), "live link, ");
  assert.equal(val(b.de, "z_live_links_one"), "aktives Glied, ");
  assert.equal(val(b.fr, "z_live_links_one"), "maillon actif, ");
  assert.equal(val(b.es, "z_live_links_one"), "eslabón activo, ");
  assert.equal(val(b.pt, "z_live_links_one"), "elo ativo, ");
  // No em or en dashes.
  for (const l of LANGS) assert.ok(!/[\u2013\u2014]/.test(b[l]), l);
});

test("bug 4: the chain screens and the profile card read count texts through tn()", () => {
  const files = ["ui/chain/ChainViews.tsx", "app/z/[code].tsx", "app/(tabs)/me.tsx", "app/(tabs)/index.tsx"].map(src).join("\n");
  for (const k of PLURAL_KEYS) assert.ok(!files.includes(`t('${k}')`), `${k} still read without its count`);
  assert.match(src("app/(tabs)/me.tsx"), /tn\('z_live_links', state\.live\)/);
  assert.match(src("lib/i18n.ts"), /export const tn = \(key: Key, n: number\)/);
});

test("bug 4: feedback title bar sits outside the scrolling form", () => {
  const s = src("app/feedback.tsx");
  // The form scrolls in the shared keyboard container since Mac mini test 5 (ui/KeyboardSafe).
  const bar = s.indexOf("tx('fb_title')"), scroll = s.indexOf("<KeyboardSafeScroll");
  assert.ok(bar > 0 && scroll > bar, "the title is above (outside) the scrolling form");
  assert.match(s, /styles\.bar, \{ paddingTop: insets\.top \+ 8 \}/);
  assert.match(s, /bar: \{[^}]*backgroundColor: C\.bg/);
});

/* ---- bug 3: offline start shows a signed in person as a guest ---- */
const ME = { user: { id: "u1", email: "a@b.c" }, account: { type: "scout", language: "en" }, profile: { handle: "deniz", name: "Deniz", type: "scout", status: "active" }, needsOnboarding: false };

test("bug 3: a network error never signs out", () => {
  assert.deepEqual(decideMe({ ok: false }, ME, true), { me: ME, offline: true, store: "keep", reason: "network" });
  assert.deepEqual(decideMe({ ok: false, status: 503 }, ME, true), { me: ME, offline: true, store: "keep", reason: "server" });
  assert.deepEqual(decideMe({ ok: false, status: 500 }, ME, true).offline, true);
});
test("bug 3: only the server's 401 means signed out, and it forgets the copy", () => {
  assert.deepEqual(decideMe({ ok: false, status: 401 }, ME, true), { me: null, offline: false, store: "clear" });
});
test("bug 3: no stored session or no copy is a guest; another 4xx is no account", () => {
  assert.deepEqual(decideMe({ ok: false }, ME, false), { me: null, offline: false, store: "keep" });
  // Review 2026-12-21: a session with no saved account (just signed in) is not shown as an account, but is read again.
  assert.deepEqual(decideMe({ ok: false }, null, true), { me: null, offline: false, store: "keep", retry: true });
  assert.deepEqual(decideMe({ ok: false, status: 403 }, ME, true), { me: null, offline: false, store: "keep" });
});
test("bug 3: a good answer is saved for the next offline start, without the email", () => {
  assert.deepEqual(decideMe({ ok: true, me: ME }, null, true), { me: ME, offline: false, store: "save" });
  const raw = meToStore(ME);
  assert.ok(!raw.includes("a@b.c"));
  const back = readStoredMe(raw);
  assert.equal(back.user.id, "u1");
  assert.equal(back.profile.handle, "deniz");
  assert.equal(readStoredMe(""), null);
  assert.equal(readStoredMe("{bad"), null);
  assert.equal(readStoredMe(JSON.stringify({ user: {} })), null);
  assert.equal(ME_KEY, "pv_me_last");
});
test("bug 3: use-me keeps the copy, clears it on sign out, and the profile shows an offline card", () => {
  const u = src("lib/use-me.ts");
  assert.match(u, /decideMe\(/);
  assert.match(u, /setLocal\(ME_KEY, ''\)/);
  assert.match(u, /addNetworkStateListener/);
  // Only the latest read sets the state, and none while a sign out runs (review finding).
  assert.match(u, /if \(my !== seq \|\| signingOut\) return;/);
  const m = src("app/(tabs)/me.tsx");
  assert.match(m, /else if \(offline\) body =/);
  assert.ok(m.indexOf("else if (offline)") < m.indexOf("else if (me.needsOnboarding)"));
  assert.match(src("lib/gate.tsx"), /\[handle, loading, offline, uid, waiting\]/);
});

/* ---- bug 2: chain fonts on a cold start from a link ---- */
test("bug 2: font gate waits for load or failure", () => {
  assert.equal(fontGate(false, null), false);
  assert.equal(fontGate(false, undefined), false);
  assert.equal(fontGate(true, null), true);
  assert.equal(fontGate(false, new Error("x")), true);
});
test("bug 2: the root layout loads the chain fonts before the splash hides; chain routes gate on them", () => {
  const l = src("app/_layout.tsx");
  // UI 1.2: one family; the chain screens gate on the same files (CHAIN_FONTS = APP_FONTS).
  assert.match(l, /useFonts\(\{ \.\.\.APP_FONTS \}\)/);
  assert.match(l, /const ready = fontGate\(fontsLoaded, fontError\)/);
  assert.match(l, /if \(ready\) SplashScreen\.hideAsync\(\)/);
  for (const f of ["app/(tabs)/chain.tsx", "app/z/[code].tsx"]) {
    const s = src(f);
    assert.match(s, /if \(!fontGate\(fontsOk, fontErr\)\) return <View style=\{s\.root\} \/>;/, f);
  }
  // Every segment label uses one style (one font family). UI 1.2: the segments sit at the top, not in a bottom bar.
  const c = src("app/(tabs)/chain.tsx");
  assert.match(c, /<Text style=\{\[s\.tabText, cur === i && s\.tabTextOn\]\}/);
  assert.match(c, /tabText: \{ fontFamily: FONT\.b6/);
});

/* ---- bug 1: TalkBack focus on the intro title ---- */
test("bug 1: focus moves twice on Android, after the window shows", () => {
  const a = introFocusDelays("android");
  assert.ok(a.length >= 2 && a[a.length - 1] >= 1000, "a later second call wins over TalkBack's own first focus");
  assert.deepEqual(introFocusDelays("ios").length, 1);
  assert.deepEqual(introFocusDelays("web"), []);
});
test("bug 1: title block is the first focusable, focus starts after onShow", () => {
  const s = src("ui/chain/ChainIntro.tsx");
  // Round 3: the title and the sentence became one element (tests/mac-test-3.test.mjs).
  assert.match(s, /<View ref=\{title\} style=\{s\.top\} accessible accessibilityRole=\{a11y\.role\} accessibilityLabel=\{a11y\.label\}/);
  assert.match(s, /onShow=\{\(\) => setShown\(true\)\}/);
  assert.match(s, /accessibilityViewIsModal/);
  assert.match(s, /importantForAccessibility="no" accessible=\{false\}/);
  // The drawing above the title is hidden from screen readers.
  assert.ok(s.indexOf('importantForAccessibility="no-hide-descendants">') < s.indexOf("<View ref={title}"));
});
