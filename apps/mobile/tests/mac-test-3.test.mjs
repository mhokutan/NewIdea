// Run: node --test apps/mobile/tests/mac-test-3.test.mjs
// Mac mini test 2026-12-10, round 3 (docs/review/2026-12-mac-test-zincir-3/REPORT.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cameBack, isOnline, RECONNECT_RETRY_MS, rereadChainCard, rereadMe } from "../src/lib/reconnect.ts";
import { introA11y } from "../src/lib/chain-intro.ts";
import { pluralKey } from "../src/lib/chain-text.ts";

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
const LANGS = ["en", "es", "tr", "pt", "de", "fr"];
function blocks() {
  const s = src("lib/i18n.ts");
  const end = s.indexOf("const DICTS");
  const marks = [...s.matchAll(/^const (en|es|tr|pt|de|fr)\b/gm)].map((m) => [m.index, m[1]]);
  return Object.fromEntries(marks.map(([a, l], i) => [l, s.slice(a, i + 1 < marks.length ? marks[i + 1][0] : end)]));
}
const val = (block, key) => { const m = block.match(new RegExp(`\\b${key}: "((?:[^"\\\\]|\\\\.)*)"`)); return m ? m[1] : null; };

/* ---- check 3: the Profile chain card keeps "You are offline" after the network is back ---- */
test("check 3: online means connected and not known to be unreachable", () => {
  assert.equal(isOnline({ isConnected: true, isInternetReachable: true }), true);
  assert.equal(isOnline({ isConnected: true, isInternetReachable: null }), true);
  assert.equal(isOnline({ isConnected: true }), true);
  assert.equal(isOnline({ isConnected: true, isInternetReachable: false }), false);
  assert.equal(isOnline({ isConnected: false, isInternetReachable: true }), false);
  assert.equal(isOnline(null), false);
  assert.equal(isOnline(undefined), false);
});

test("check 3: the account is read again only while offline, on reconnect and on foreground", () => {
  assert.equal(rereadMe("network", true, { isConnected: true, isInternetReachable: true }), true);
  assert.equal(rereadMe("network", true, { isConnected: false }), false);
  assert.equal(rereadMe("network", true, { isConnected: true, isInternetReachable: false }), false);
  assert.equal(rereadMe("foreground", true), true);
  assert.equal(rereadMe("foreground", false), false);
  assert.equal(rereadMe("network", false, { isConnected: true, isInternetReachable: true }), false);
});

test("check 3: the chain card is read again when the account comes back, the network returns or the app is in front", () => {
  const up = { isConnected: true, isInternetReachable: true };
  // The report's case: the account answered again, the card still said offline.
  assert.equal(rereadChainCard({ event: "me_online", lastFailed: true }), true);
  assert.equal(rereadChainCard({ event: "network", lastFailed: true, net: up }), true);
  assert.equal(rereadChainCard({ event: "foreground", lastFailed: true }), true);
  // Still no network: no read.
  assert.equal(rereadChainCard({ event: "network", lastFailed: true, net: { isConnected: false } }), false);
  // A card whose last read worked (or the race is off) is left alone (no extra reads).
  for (const event of ["me_online", "network", "foreground"]) assert.equal(rereadChainCard({ event, lastFailed: false, net: up }), false, event);
});

test("check 3: came back means offline before and online now", () => {
  assert.equal(cameBack(true, false), true);
  assert.equal(cameBack(false, false), false);
  assert.equal(cameBack(true, true), false);
  assert.equal(cameBack(false, true), false);
});

test("check 3: retries after a reconnect are few and short", () => {
  assert.ok(RECONNECT_RETRY_MS.length >= 1 && RECONNECT_RETRY_MS.length <= 3);
  assert.ok(RECONNECT_RETRY_MS.every((ms, i) => ms > 0 && ms <= 15000 && (i === 0 || ms > RECONNECT_RETRY_MS[i - 1])));
});

test("check 3: use-me and the Profile card listen to the network and the app foreground", () => {
  const u = src("lib/use-me.ts");
  assert.match(u, /Network\.addNetworkStateListener\(\(n\) => \{ if \(rereadMe\('network', state\.offline \|\| needRetry, n\)\) reconnect\(\); \}\)/);
  assert.match(u, /AppState\.addEventListener\('change', \(a\) => \{ if \(a === 'active' && \(rereadMe\('foreground', state\.offline\) \|\| needRetry\)\) reconnect\(\); \}\)/);
  const m = src("app/(tabs)/me.tsx");
  assert.match(m, /useFocusEffect\(load\);/);
  assert.match(m, /rereadChainCard\(\{ event: 'me_online', lastFailed: failed\.current \}\)\) retry\(\)/);
  assert.match(m, /rereadChainCard\(\{ event: 'network', lastFailed: failed\.current, net: n \}\)\) retry\(\)/);
  assert.match(m, /rereadChainCard\(\{ event: 'foreground', lastFailed: failed\.current \}\)\) retry\(\)/);
  // Review: a failed read with no card yet also counts, a saved copy put back after a failure is marked offline,
  // retries never start a second read while one is on the way, and timers are cleared.
  assert.match(m, /failed\.current = !gone;/);
  assert.match(m, /failed\.current \? \{ \.\.\.saved, offline: true \} : saved/);
  assert.match(m, /if \(failed\.current && !busy\.current\) load\(\)/);
  assert.match(m, /return \(\) => all\.current\.forEach\(clearTimeout\)/);
  assert.match(u, /if \(!pending\) pending = refreshMe\(\)/);
  assert.match(u, /if \(state\.offline \|\| needRetry\) readAgain\(\)/);
  // Listeners are removed when the card goes away.
  assert.match(m, /return \(\) => \{ net\?\.remove\(\); app\.remove\(\); \};/);
  // Only the latest read changes the card.
  assert.match(m, /my !== reads\.current/);
});

/* ---- check 1: TalkBack first focus on the sentence ---- */
test("check 1: title and sentence are one screen reader element, title read first", () => {
  const a = introA11y("The chain race is on", "Invite 5 friends.", "android");
  assert.equal(a.label, "The chain race is on. Invite 5 friends.");
  assert.equal(a.role, undefined);
  assert.equal(introA11y("The chain race is on", "Invite 5 friends.", "ios").role, "header");
  assert.equal(introA11y("Ready?", "Go.", "ios").label, "Ready? Go.");
  assert.equal(introA11y("", "Go.", "ios").label, "Go.");
  assert.equal(introA11y("Title", "", "android").label, "Title");
  const s = src("ui/chain/ChainIntro.tsx");
  // The sentence is inside the focus target, so TalkBack has no separate sentence to land on.
  const open = s.indexOf("<View ref={title}"), close = s.indexOf("</View>", open);
  assert.ok(open > 0 && s.indexOf("{sentence}</Text>", open) < close && s.indexOf("{heading}</Text>", open) < s.indexOf("{sentence}</Text>", open));
  // No other text in the card is focusable before the buttons.
  assert.equal((s.match(/\{sentence\}/g) || []).length, 1);
});

/* ---- Android, 6 languages: "2 se unió", "2 entrou", "2 a rejoint" under the big number ---- */
test("6 languages: joined, counted and through-you labels follow the count", () => {
  const b = blocks();
  const keys = ["z_joined", "z_counted", "z_through"];
  for (const l of ["en", "es", "pt", "de", "fr"]) for (const k of keys) { assert.ok(val(b[l], k), `${l} ${k}`); assert.ok(val(b[l], `${k}_one`), `${l} ${k}_one`); }
  for (const k of keys) assert.ok(val(b.tr, k), `tr ${k}`);
  const want = {
    es: { z_joined: ["se unió", "se unieron"], z_counted: ["contado", "contados"], z_through: ["activo gracias a ti", "activos gracias a ti"] },
    pt: { z_joined: ["entrou", "entraram"], z_counted: ["contado", "contados"], z_through: ["ativo por você", "ativos por você"] },
    fr: { z_joined: ["a rejoint", "ont rejoint"], z_counted: ["compté", "comptés"], z_through: ["actif grâce à toi", "actifs grâce à toi"] },
  };
  for (const [l, ks] of Object.entries(want)) for (const [k, [one, other]] of Object.entries(ks)) {
    const pick = (n) => val(b[l], pluralKey(k, n, l, (x) => !!val(b[l], x)));
    assert.equal(pick(1), one, `${l} ${k} 1`);
    assert.equal(pick(2), other, `${l} ${k} 2`);
  }
  // French 0 is singular (CLDR): "0 a rejoint".
  assert.equal(val(b.fr, pluralKey("z_joined", 0, "fr", (x) => !!val(b.fr, x))), "a rejoint");
  const v = src("ui/chain/ChainViews.tsx");
  assert.match(v, /tn\('z_joined', c\.members\)/);
  assert.match(v, /tn\('z_counted', c\.counted\)/);
  assert.match(v, /tn\('z_through', mine\)/);
  for (const l of LANGS) assert.ok(!/[–—]/.test(b[l]), l);
});
