// Run: node --test apps/mobile/tests/ui-112.test.mjs
// UI review for 1.1.2 (PV-1, PV-2, PV-4, PV-7, PV-9, PV-15, PV-16, PV-20): the intro popup timing, the guest chain path,
// the one guest rule, the drop end card return reason, plain sign in errors, error versus empty, Android tab labels.
// New York time for the day math (the founder's zone; the rules are the same anywhere).
process.env.TZ = "America/New_York";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  chainHref, introAction, introDue, INTRO_AFTER_CALLS, INTRO_QUIET_MS, introSignals, leaveSession, openSession, readSessions,
  SESSION_GAP_MS, setFeedVisible, setSheetOpen,
} from "../src/lib/chain-intro.ts";
import { callsMadeToday, CALL_DAYS, dropEndLines, firstResultAt, localDay, nextDropAt } from "../src/lib/drop-end.ts";
import { signInFailKey } from "../src/lib/sign-in-text.ts";

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
const ON = { chainIntro: true, chainRace: true, seasonEndsAt: null };
const base = { flags: ON, seen: null, invite: null, calls: 0, sessions: 1, feedVisible: true, sheetOpen: false, sinceSheetMs: Infinity };

test("PV-1: no popup on the first open, after the 3rd call or on the 2nd session, whichever first", () => {
  assert.equal(introDue(base), false, "first open, no calls");
  assert.equal(introDue({ ...base, calls: 2 }), false);
  assert.equal(INTRO_AFTER_CALLS, 3);
  assert.equal(introDue({ ...base, calls: 3 }), true, "3rd call");
  assert.equal(introDue({ ...base, sessions: 2 }), true, "2nd session");
  assert.equal(introDue({ ...base, calls: 9, sessions: 4 }), true);
});

test("PV-1: the server switch and once per install still gate it", () => {
  assert.equal(introDue({ ...base, calls: 3, flags: { ...ON, chainIntro: false } }), false);
  assert.equal(introDue({ ...base, calls: 3, flags: { ...ON, chainRace: false } }), false);
  assert.equal(introDue({ ...base, calls: 3, seen: "2026-12-14T10:00:00Z" }), false);
  assert.equal(introDue({ ...base, invite: "K7QX4M2PZA", seen: "2026-12-14T10:00:00Z" }), false, "seen wins over an invite");
  assert.equal(introDue({ ...base, invite: "K7QX4M2PZA", flags: { ...ON, chainIntro: false } }), false);
});

test("PV-7: only over a playing feed, never over a sheet or right after one", () => {
  const ready = { ...base, calls: 3 };
  assert.equal(introDue({ ...ready, feedVisible: false }), false, "loading screen, end card, other tab, sign in");
  assert.equal(introDue({ ...ready, sheetOpen: true }), false, "keep your calls sheet open");
  assert.equal(introDue({ ...ready, sinceSheetMs: 1000 }), false, "the sheet just closed");
  assert.equal(introDue({ ...ready, sinceSheetMs: INTRO_QUIET_MS }), true);
});

test("PV-1: an invite link keeps the popup right away, even on the first open, but only over the feed", () => {
  // Changed 2026-12-21: the link opens the invite screen itself; away from the feed the popup covered the sign in.
  assert.equal(introDue({ ...base, invite: "K7QX4M2PZA", feedVisible: false }), false);
  assert.equal(introDue({ ...base, invite: "K7QX4M2PZA", feedVisible: true }), true);
  assert.equal(introDue({ ...base, invite: "../evil", feedVisible: false }), false, "only real codes");
});

test("sessions: a new one after 30 minutes away, read defensively", () => {
  const t0 = Date.parse("2026-12-14T15:00:00Z");
  let s = openSession(null, t0);
  assert.deepEqual(s, { n: 1, last: t0 }, "first open ever");
  s = leaveSession(s, t0 + 5 * 60e3);
  s = openSession(s, t0 + 10 * 60e3);
  assert.equal(s.n, 1, "back after 5 minutes: same session");
  s = leaveSession(s, t0 + 20 * 60e3);
  s = openSession(s, t0 + 20 * 60e3 + SESSION_GAP_MS);
  assert.equal(s.n, 2, "back after 30 minutes: the 2nd session");
  assert.equal(openSession({ n: 2, last: t0 + 864e5 }, t0).n, 2, "clock went back: no new session");
  assert.deepEqual(readSessions(JSON.stringify({ n: 3, last: t0 })), { n: 3, last: t0 });
  for (const bad of [null, "", "{", "[]", JSON.stringify({ n: "2", last: t0 }), JSON.stringify({ n: 0, last: t0 })]) assert.equal(readSessions(bad), null, String(bad));
});

test("signals: the feed and the sheets tell the popup, the close time is kept", () => {
  setFeedVisible(true);
  assert.equal(introSignals.feedVisible, true);
  setFeedVisible(false);
  assert.equal(introSignals.feedVisible, false);
  setSheetOpen(true, 1000);
  assert.equal(introSignals.sheetOpen, true);
  setSheetOpen(false, 5000);
  assert.equal(introSignals.sheetClosedAt, 5000);
  setSheetOpen(false, 9000);
  assert.equal(introSignals.sheetClosedAt, 5000, "only a real close counts");
});

test("sources: the host uses introDue, the feed reports itself, the gate reports its sheet", () => {
  const host = src("ui/chain/ChainIntro.tsx");
  assert.match(host, /introDue\(/);
  assert.match(host, /SESSION_KEY/);
  assert.doesNotMatch(host, /shouldShowIntro\(flags, seen\)\) return;\s*decided\.current = true;/, "the old open at once path is gone");
  const feed = src("app/(tabs)/index.tsx");
  assert.match(feed, /setFeedVisible\(feedVisible\)/);
  assert.match(feed, /const feedVisible = focused && !error && !!all && height > 0 && onPromo/);
  assert.match(src("lib/gate.tsx"), /setSheetOpen\(!!reason, Date\.now\(\)\)/);
});

test("PV-2: a guest's Start your chain opens sign in, a scout's the chain; an invite still takes the seat", () => {
  assert.equal(chainHref(true), "/sign-in");
  assert.equal(chainHref(false), "/chain");
  assert.deepEqual(introAction(null, true), { label: "z_intro_start", href: "/sign-in" });
  assert.deepEqual(introAction(null, false), { label: "z_intro_start", href: "/chain" });
  assert.deepEqual(introAction("K7QX4M2PZA", true), { label: "z_intro_take", href: "/z/K7QX4M2PZA" });
  const chain = src("app/(tabs)/chain.tsx");
  assert.match(chain, /const mode: Mode = guest \? 'signin' : loadMode/, "a guest never waits for the server");
  assert.match(chain, /if \(guestRef\.current\) \{ setMode\('signin'\); return; \}/, "no request for a guest");
  assert.match(chain, /<StateView kind="guest">/);
  const views = src("ui/chain/ChainViews.tsx");
  assert.match(views, /kind === 'guest' \? \[t\('z_guest_t'\), t\('z_guest_p'\)\]/);
  assert.match(views, /<WaveChain /, "a small drawing, not an empty navy page");
});

// ---- PV-9: drop end card
const NOW = Date.parse("2026-12-14T15:00:00Z"); // 10:00 in New York
const madeAt = (ms) => ({ resolvesAt: new Date(ms + CALL_DAYS * 864e5).toISOString() });

test("PV-9: calls made today count by the phone's day, from resolvesAt minus 7 days", () => {
  const calls = [madeAt(NOW - 3600e3), madeAt(NOW - 2 * 3600e3), madeAt(NOW - 864e5), madeAt(Date.parse("2026-12-14T04:59:00Z"))];
  // 04:59 UTC is 23:59 on Dec 13 in New York: not today.
  assert.equal(callsMadeToday(calls, NOW), 2);
  assert.equal(callsMadeToday([], NOW), 0);
  assert.equal(callsMadeToday([{ resolvesAt: "nope" }], NOW), 0);
});

test("PV-9: the first result is the earliest open call still to come", () => {
  const calls = [
    { resolvesAt: "2026-12-20T10:00:00Z" },
    { resolvesAt: "2026-12-18T10:00:00Z", outcome: "pending" },
    { resolvesAt: "2026-12-16T10:00:00Z", outcome: "correct" },
    { resolvesAt: "2026-12-10T10:00:00Z" },
  ];
  assert.equal(firstResultAt(calls, NOW), Date.parse("2026-12-18T10:00:00Z"));
  assert.equal(firstResultAt([], NOW), null);
});

test("PV-9: the next drop is the next UTC midnight after the drop's day, unknown means left out", () => {
  assert.equal(nextDropAt("2026-12-14", NOW), Date.parse("2026-12-15T00:00:00Z"));
  assert.equal(nextDropAt("2026-12-13", NOW), null, "an old answer");
  assert.equal(nextDropAt("", NOW), null);
  assert.equal(nextDropAt(undefined, NOW), null);
  assert.equal(nextDropAt("Dec 14", NOW), null);
});

test("PV-9: signed in lines: calls today, first result, new drop (today in New York evening)", () => {
  const next = nextDropAt("2026-12-14", NOW);
  const first = Date.parse("2026-12-21T14:00:00Z");
  const lines = dropEndLines({ guest: false, guestCalls: 0, callsToday: 5, firstResultMs: first, nextDropMs: next, nowMs: NOW });
  assert.deepEqual(lines, [
    { key: "drop_today_calls", n: 5 },
    { key: "drop_first_result", at: first },
    { key: "drop_next_today", at: next },
  ], "UTC midnight is 19:00 the same day in New York");
  // After 19:00 in New York the drop day has already turned: the next is tomorrow evening.
  const late = Date.parse("2026-12-15T01:00:00Z"); // 20:00 Dec 14 New York
  const lines2 = dropEndLines({ guest: false, guestCalls: 0, callsToday: 0, firstResultMs: null, nextDropMs: nextDropAt("2026-12-15", late), nowMs: late });
  assert.deepEqual(lines2.map((l) => l.key), ["drop_done_zero", "drop_next_tomorrow"]);
});

test("PV-9: unknown values are left out, never invented", () => {
  assert.deepEqual(dropEndLines({ guest: false, guestCalls: 0, callsToday: 2, firstResultMs: null, nextDropMs: null, nowMs: NOW }), [{ key: "drop_today_calls", n: 2 }]);
  assert.equal(localDay(NOW), 20261214);
});

test("PV-9 and PV-4: a guest gets the one guest rule and the next drop, no result date", () => {
  const next = nextDropAt("2026-12-14", NOW);
  assert.deepEqual(dropEndLines({ guest: true, guestCalls: 2, callsToday: 2, firstResultMs: NOW + 5e8, nextDropMs: next, nowMs: NOW }).map((l) => l.key), ["drop_done_guest_kept", "drop_next_today"]);
  assert.deepEqual(dropEndLines({ guest: true, guestCalls: 0, callsToday: 0, firstResultMs: null, nextDropMs: null, nowMs: NOW }), [{ key: "drop_done_guest" }]);
});

test("PV-9: the race strip never shows over the end card; the card has one chain line", () => {
  const feed = src("app/(tabs)/index.tsx");
  // UI 1.2: the strip is the one extra line chosen by lib/feed-overlay topLine (only on a promo, only near the start;
  // tested in ui-12.test.mjs), and the end card data comes from dropEndCard.
  assert.match(feed, /line === 'chain' \? <ChainStrip/);
  assert.match(feed, /topLine\(\{[^}]*onPromo/);
  assert.equal((feed.match(/<ChainLine \/>/g) || []).length, 1);
  assert.match(feed, /dropEndCard\(/);
});

// ---- texts
const I18N = src("lib/i18n.ts");
const blocks = I18N.split(/^const (?:en|es|tr|pt|de|fr)\b/m).slice(1);
const val = (b, k) => (b.match(new RegExp(`\\b${k}: "([^"]+)"`)) || [])[1];
const NEW = ["net_err_t", "net_err_p", "drop_today_calls", "drop_first_result", "drop_next_today", "drop_next_tomorrow", "drop_done_guest", "drop_done_guest_kept",
  "gate_keep_t", "gate_keep_p", "gate_guest_t", "gate_guest_p", "guest_p", "z_guest_t", "z_guest_p", "apple_failed", "apple_failed_google", "apple_failed_email", "google_failed"];

test("every new or rewritten text exists in all 6 languages with its placeholders", () => {
  assert.equal(blocks.length, 6);
  for (const b of blocks) {
    for (const k of NEW) assert.ok(val(b, k), k);
    assert.match(val(b, "drop_today_calls"), /\{n\}/);
    assert.match(val(b, "drop_done_guest_kept"), /\{n\}/);
    assert.match(val(b, "drop_first_result"), /\{date\}/);
    assert.match(val(b, "drop_next_today"), /\{time\}/);
    assert.match(val(b, "drop_next_tomorrow"), /\{time\}/);
  }
  assert.ok(!/[–—]/.test(I18N), "no en or em dashes");
});

test("PV-4: guest texts follow one rule (3 calls kept on this phone, they count after sign in as a Scout), no loss language", () => {
  const SCOUT = { en: "Scout", es: "Explorador", tr: "Kaşif", pt: "Scout", de: "Scout", fr: "Scout" };
  const langs = ["en", "es", "tr", "pt", "de", "fr"];
  blocks.forEach((b, i) => {
    for (const k of ["gate_keep_p", "gate_guest_p", "guest_p", "drop_done_guest"]) {
      const v = val(b, k);
      assert.match(v, /3/, `${langs[i]} ${k} says 3 calls`);
      assert.ok(v.includes(SCOUT[langs[i]]), `${langs[i]} ${k} says Scout`);
    }
    for (const k of ["gate_keep_t", "gate_keep_p", "drop_done_guest", "drop_done_guest_kept", "guest_p", "gate_guest_p"]) {
      assert.doesNotMatch(val(b, k), /24|gone|borran|silinir|somem|weg|disparaissent|lose|kaybet/i, `${langs[i]} ${k}: no loss language`);
    }
  });
  const en = blocks[0];
  assert.match(val(en, "gate_keep_p"), /see your results from 7 days on/);
  assert.doesNotMatch(val(en, "drop_done_guest"), /Sign in to make your calls/, "a guest can call without signing in");
});

test("PV-15: Apple failure is a plain sentence that names only a way the screen offers", () => {
  assert.equal(signInFailKey("apple", { google: true, email: false }), "apple_failed_google");
  assert.equal(signInFailKey("apple", { google: false, email: true }), "apple_failed_email");
  assert.equal(signInFailKey("apple", { google: false, email: false }), "apple_failed");
  assert.equal(signInFailKey("google", { google: true, email: true }), "google_failed");
  const s = src("app/sign-in.tsx");
  assert.match(s, /setErr\(t\(signInFailKey\(provider/);
  assert.match(s, /console\.warn\(`\[sign-in\] \$\{provider\} failed:`/, "the detail goes to the log");
  assert.match(s, /signInWithApple\(\), 'apple'/);
  assert.match(val(blocks[2], "apple_failed_google"), /Apple ile giriş olmadı/);
});

test("PV-16: one error view with Try again on the feed, Explore, Duel and the chain", () => {
  const ev = src("ui/ErrorView.tsx");
  assert.match(ev, /t\('net_err_t'\)/);
  assert.match(ev, /t\('retry'\)/);
  assert.match(src("app/(tabs)/index.tsx"), /<ErrorView onDark/);
  const ex = src("app/(tabs)/explore.tsx");
  assert.match(ex, /failed \? <ErrorView onRetry=\{retry\}/);
  assert.doesNotMatch(ex, /catch\(\(\) => setPromos\(\[\]\)\)/, "a failure is never an empty grid");
  assert.match(src("ui/DuelView.tsx"), /<ErrorView onDark onRetry=/);
  assert.match(src("ui/chain/ChainViews.tsx"), /kind === 'error' \? \[t\('net_err_t'\), t\('net_err_p'\)\]/);
});

test("PV-20: Android shows all 4 tab labels", () => {
  assert.match(src("app/(tabs)/_layout.tsx"), /labelVisibilityMode="labeled"/);
});
