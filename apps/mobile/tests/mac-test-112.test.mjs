// Run: node --test apps/mobile/tests/mac-test-112.test.mjs
// Mac test 1.1.2 (docs/review/2026-12-mac-test-ui-1.1.2/REPORT.md): U2 the chain intro popup opened in the gap before
// the guest "keep your calls" sheet (iOS then never showed the sheet), U6 the guest chain screen sat at the bottom.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { introDue, introSignals, keepPending, KEEP_PENDING_MS, markKeepPending, setSheetOpen, INTRO_QUIET_MS } from "../src/lib/chain-intro.ts";

const ON = { chainIntro: true, chainRace: true, seasonEndsAt: null };
const base = { flags: ON, seen: null, invite: null, calls: 3, sessions: 1, feedVisible: true, sheetOpen: false, sinceSheetMs: Infinity };
const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

test("U2: the popup waits while the keep sheet is pending, open, and for the quiet time after it", () => {
  introSignals.keepAt = 0; introSignals.sheetOpen = false; introSignals.sheetClosedAt = 0;
  const t0 = 1_000_000;
  markKeepPending(t0);
  assert.equal(keepPending(t0 + 100), true);
  assert.equal(introDue({ ...base, keepPending: keepPending(t0 + 100) }), false, "3rd call made, sheet not yet open");
  setSheetOpen(true, t0 + 900);
  assert.equal(introDue({ ...base, sheetOpen: true, keepPending: keepPending(t0 + 1000) }), false, "sheet open");
  setSheetOpen(false, t0 + 5000);
  assert.equal(keepPending(t0 + 5001), false, "closing the sheet clears pending");
  assert.equal(introDue({ ...base, sinceSheetMs: 1000 }), false, "quiet time after the sheet");
  assert.equal(introDue({ ...base, sinceSheetMs: INTRO_QUIET_MS }), true, "then it may open");
  markKeepPending(t0);
  assert.equal(keepPending(t0 + KEEP_PENDING_MS), false, "pending never blocks forever");
  introSignals.keepAt = 0;
});

test("U2: the guest's last free call marks pending before the delay; the keep sheet waits for an open popup", () => {
  assert.match(src("ui/PromoReel.tsx"), /if \(n >= GUEST_FREE_CALLS\) \{ markKeepPending\(Date\.now\(\)\); setTimeout\(\(\) => askToKeepCalls\(\), 900\); \}/);
  assert.match(src("lib/gate.tsx"), /if \(introSignals\.introOpen && waited < 120e3\) \{ setTimeout\(\(\) => askToKeepCalls\(waited \+ 500\), 500\); return; \}/);
  assert.match(src("ui/chain/ChainIntro.tsx"), /useEffect\(\(\) => \{ introSignals\.introOpen = open; \}, \[open\]\);/);
  assert.match(src("ui/chain/ChainIntro.tsx"), /keepPending: keepPending\(now\)/);
});

test("U6: guest chain view is centered with the bottom inset, and Sign in opens the shared sign in sheet", () => {
  const v = src("ui/chain/ChainViews.tsx");
  // UI 1.2: "No chain yet" shares the centered layout (kind === 'guest' || kind === 'none').
  assert.match(v, /if \(kind === 'guest'( \|\| kind === 'none')?\) \{[\s\S]*?justifyContent: 'center', paddingBottom: insets\.bottom \+ 16/);
  assert.doesNotMatch(v, /justifyContent: 'flex-end', paddingHorizontal: 16 \}\]\} onLayout=\{onLayout\}><WaveChain/);
  assert.match(src("app/(tabs)/chain.tsx"), /asMember\(\(\) => \{ load\(\); \}\)/);
});

test("note 2: the intro popup closes when a deep link moves to another screen", () => {
  const c = src("ui/chain/ChainIntro.tsx");
  assert.match(c, /const pathname = usePathname\(\);/);
  assert.match(c, /if \(pathname !== openedAt\.current\) close\(\);/);
});

import { oneDot } from "../src/lib/drop-end.ts";
test("U7: no double dot after a short month in pt, de, fr", () => {
  assert.equal(oneDot("Primeiro resultado: 21 de dez.."), "Primeiro resultado: 21 de dez.");
  assert.equal(oneDot("Erstes Ergebnis: 21. Dez.. Neuer Drop morgen um 19:00."), "Erstes Ergebnis: 21. Dez. Neuer Drop morgen um 19:00.");
  assert.equal(oneDot("Premier résultat : 21 déc.."), "Premier résultat : 21 déc.");
  assert.equal(oneDot("First result Dec 21."), "First result Dec 21.");
  assert.equal(oneDot("Wait..."), "Wait...", "an ellipsis stays");
  for (const [l, want] of [["pt-BR", /dez\.$/], ["de", /Dez\.$/], ["fr", /déc\.$/]]) {
    const d = new Date(Date.UTC(2026, 11, 21, 15)).toLocaleDateString(l, { day: "numeric", month: "short" });
    assert.match(d, want, `${l} short month really ends with a dot (${d})`);
    assert.doesNotMatch(oneDot(`X ${d}.`), /\.\.$/);
  }
  // 1.2 shows the date in its own row (long month, no sentence dot), so the card needs no oneDot there.
});

test("Android note 2: a member of a chain never gets the start your chain popup", () => {
  const c = src("ui/chain/ChainIntro.tsx");
  assert.match(c, /let member: boolean \| undefined = who && !pendingInvite\.code \? undefined : false;/);
  assert.match(c, /member = !!r\.chain; if \(member\) \{ decided\.current = true; setLocal\(INTRO_KEY/);
  assert.match(c, /seen === undefined \|\| member === undefined( \|\| onInviteScreen\.current)?\) return;/);
});

test("signing in from 'Keep your calls' without a profile goes on to 'Finish your profile' (Android sign up study 2026-12-21)", () => {
  const g = src("lib/gate.tsx");
  const keep = g.slice(g.indexOf("export function askToKeepCalls"), g.indexOf("host.open?.('keep')"));
  assert.match(keep, /queue\.action = \(\) => \{\}; queue\.needsScout = true;/);
  assert.ok(!/queue\.action = null/.test(keep), "the queue is not emptied");
  // The account effect opens the onboarding sheet whenever an action waits and the account has no profile.
  assert.match(g, /if \(!queue\.action\) return;/);
  assert.match(g, /if \(current\.reason\) \{ const r = current\.reason; setTimeout\(\(\) => \{ if \(r === current\.reason\) host\.open\?\.\(r\); \}, 500\); \}/);
});
