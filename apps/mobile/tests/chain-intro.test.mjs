// Run: node --test apps/mobile/tests/chain-intro.test.mjs
// Chain race announcement: intro popup, weekly feed strip, profile status note (docs/zincir/duyuru-ve-hatirlatma.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readRaceNews, raceNewsSync, showRaceNewsSwitch, onPendingInvite, pendingInvite, setPendingInvite, chainNote, FLAGS_OFF, INTRO_KEY, introAction, readFlags, readSnapshot, seenSnapshot, shouldShowIntro, shouldShowStrip, WEEK_MS } from "../src/lib/chain-intro.ts";

const ON = { chainIntro: true, chainRace: true, seasonEndsAt: null };
const NOW = Date.parse("2026-12-20T15:00:00Z");
const iso = (ms) => new Date(ms).toISOString();

test("flags: anything unexpected is off", () => {
  assert.deepEqual(readFlags(null), FLAGS_OFF);
  assert.deepEqual(readFlags({ chainIntro: "1", chainRace: 1 }), FLAGS_OFF);
  assert.deepEqual(readFlags({ chainIntro: true, chainRace: true, seasonEndsAt: "nope" }), ON);
  assert.equal(readFlags({ chainIntro: true, chainRace: true, seasonEndsAt: "2027-03-20T00:00:00.000Z" }).seasonEndsAt, "2027-03-20T00:00:00.000Z");
});

test("popup: only with both switches on, and only once per install", () => {
  assert.equal(INTRO_KEY, "chain_intro_s1", "versioned per season");
  assert.equal(shouldShowIntro(ON, null), true);
  assert.equal(shouldShowIntro(ON, ""), true);
  assert.equal(shouldShowIntro(ON, "2026-12-20T15:00:00Z"), false, "seen: never by itself again");
  assert.equal(shouldShowIntro({ ...ON, chainIntro: false }, null), false, "intro switch off (app review)");
  assert.equal(shouldShowIntro({ ...ON, chainRace: false }, null), false, "race off");
  assert.equal(shouldShowIntro(FLAGS_OFF, null), false, "no answer from the server");
});

test("popup button: a waiting invite is 'take your seat', else the chain screen", () => {
  assert.deepEqual(introAction("K7QX4M2PZA"), { label: "z_intro_take", href: "/z/K7QX4M2PZA" });
  assert.deepEqual(introAction(null), { label: "z_intro_start", href: "/chain" });
  assert.deepEqual(introAction("../evil"), { label: "z_intro_start", href: "/chain" }, "only real codes");
});

test("feed strip: scouts without a chain, at most once a week", () => {
  const base = { flags: ON, isScout: true, hasChain: false, lastShown: null, nowMs: NOW };
  assert.equal(shouldShowStrip(base), true);
  assert.equal(shouldShowStrip({ ...base, isScout: false }), false, "never creators or guests");
  assert.equal(shouldShowStrip({ ...base, hasChain: true }), false);
  assert.equal(shouldShowStrip({ ...base, hasChain: null }), false, "unknown (race off or offline)");
  assert.equal(shouldShowStrip({ ...base, flags: { ...ON, chainRace: false } }), false);
  assert.equal(shouldShowStrip({ ...base, lastShown: iso(NOW - WEEK_MS + 60e3) }), false, "6 days 23 hours");
  assert.equal(shouldShowStrip({ ...base, lastShown: iso(NOW - WEEK_MS) }), true, "a week later");
  assert.equal(shouldShowStrip({ ...base, lastShown: iso(NOW + 864e5) }), false, "clock went back");
  assert.equal(shouldShowStrip({ ...base, lastShown: "garbage" }), true);
});

const d = (o = {}) => ({ live: 40, next: 100, lately: [], seasonId: "s1", seasonEndsAt: null, ...o });

test("profile note: nothing on a first look, the baseline is stored", () => {
  assert.equal(chainNote(null, d({ lately: [{ kind: "counted", at: iso(NOW) }] }), NOW), null);
  const snap = seenSnapshot(null, d(), NOW);
  assert.deepEqual(snap, { at: iso(NOW), closeFor: null, season: null });
  assert.deepEqual(readSnapshot(JSON.stringify(snap)), snap);
  assert.equal(readSnapshot("{bad"), null);
  assert.equal(readSnapshot(JSON.stringify({ at: "x" })), null);
});

test("profile note: a friend counted since last seen", () => {
  const prev = { at: iso(NOW - 864e5), closeFor: null, season: null };
  const lately = [{ kind: "counted", at: iso(NOW - 3600e3) }, { kind: "joined", at: iso(NOW - 3600e3) }, { kind: "counted", at: iso(NOW - 2 * 864e5) }];
  assert.deepEqual(chainNote(prev, d({ lately }), NOW), { key: "z_note_counted_1", vars: { n: 1 } });
  lately.push({ kind: "counted", at: iso(NOW - 60e3) });
  assert.deepEqual(chainNote(prev, d({ lately }), NOW), { key: "z_note_counted_n", vars: { n: 2 } });
  // After the chain screen was opened the note is gone.
  assert.equal(chainNote(seenSnapshot(prev, d({ lately }), NOW), d({ lately }), NOW + 1000), null);
});

test("profile note: next mark within 2, told once per mark", () => {
  const prev = { at: iso(NOW - 864e5), closeFor: null, season: null };
  assert.equal(chainNote(prev, d({ live: 97 }), NOW), null, "3 to go is not close");
  assert.deepEqual(chainNote(prev, d({ live: 98 }), NOW), { key: "z_note_close", vars: { n: 2, m: 100 } });
  assert.deepEqual(chainNote(prev, d({ live: 99 }), NOW), { key: "z_note_close", vars: { n: 1, m: 100 } });
  const seen = seenSnapshot(prev, d({ live: 98 }), NOW);
  assert.equal(seen.closeFor, 100);
  assert.equal(chainNote(seen, d({ live: 99 }), NOW), null, "same mark: once");
  assert.deepEqual(chainNote(seen, d({ live: 998, next: 1000 }), NOW), { key: "z_note_close", vars: { n: 2, m: 1000 } }, "next mark again");
  assert.equal(chainNote(prev, d({ live: 5, next: null }), NOW), null, "all marks reached");
});

test("profile note: 7 days left in the season, once per season", () => {
  const prev = { at: iso(NOW - 864e5), closeFor: null, season: null };
  assert.equal(chainNote(prev, d({ seasonEndsAt: iso(NOW + 8 * 864e5) }), NOW), null);
  assert.deepEqual(chainNote(prev, d({ seasonEndsAt: iso(NOW + 7 * 864e5) }), NOW), { key: "z_note_season", vars: { n: 7 } });
  assert.deepEqual(chainNote(prev, d({ seasonEndsAt: iso(NOW + 3600e3) }), NOW), { key: "z_note_season_1", vars: { n: 1 } });
  assert.equal(chainNote(prev, d({ seasonEndsAt: iso(NOW - 1) }), NOW), null, "season over");
  const seen = seenSnapshot(prev, d({ seasonEndsAt: iso(NOW + 5 * 864e5) }), NOW);
  assert.equal(chainNote(seen, d({ seasonEndsAt: iso(NOW + 5 * 864e5) }), NOW + 864e5), null);
  // A friend counting still wins over the season line.
  assert.equal(chainNote(prev, d({ seasonEndsAt: iso(NOW + 864e5), lately: [{ kind: "counted", at: iso(NOW) }] }), NOW).key, "z_note_counted_1");
});

test("every new text exists in all 6 languages, numbers through placeholders", () => {
  const src = readFileSync(new URL("../src/lib/i18n.ts", import.meta.url), "utf8");
  const blocks = src.split(/^const (?:en|es|tr|pt|de|fr)\b/m).slice(1);
  assert.equal(blocks.length, 6);
  const keys = ["z_intro_t", "z_intro_p", "z_intro_start", "z_intro_take", "z_intro_later", "z_strip", "z_strip_close", "z_note_counted_1", "z_note_counted_n", "z_note_close", "z_note_season", "z_note_season_1"];
  for (const b of blocks) for (const k of keys) assert.match(b, new RegExp(`\\b${k}: "[^"]+"`), k);
  for (const b of blocks) {
    assert.match(b, /z_note_close: "[^"]*\{n\}[^"]*\{m\}|z_note_close: "[^"]*\{m\}[^"]*\{n\}/);
    assert.match(b, /z_intro_p: "[^"]*\{k\}/, "the finish is {k}, never a typed number");
  }
  assert.ok(!/[\u2013\u2014]/.test(src), "no en or em dashes");
});

test("a waiting invite is announced to the popup, also after it opened", () => {
  let heard = 0;
  const off = onPendingInvite(() => heard++);
  setPendingInvite("K7QX4M2PZA");
  assert.equal(pendingInvite.code, "K7QX4M2PZA");
  setPendingInvite("K7QX4M2PZA");
  assert.equal(heard, 1, "same code: no news");
  setPendingInvite(null);
  assert.equal(heard, 2);
  off();
  setPendingInvite("ABCDEFGH");
  assert.equal(heard, 2, "unsubscribed");
  setPendingInvite(null);
});

test("race news switch: phones, scouts, race on; whoever turned it on can always turn it off", () => {
  const b = { platform: "ios", isScout: true, raceOn: true, isOn: false };
  assert.equal(showRaceNewsSwitch(b), true);
  assert.equal(showRaceNewsSwitch({ ...b, platform: "web" }), false);
  assert.equal(showRaceNewsSwitch({ ...b, isScout: false }), false, "never creators or guests");
  assert.equal(showRaceNewsSwitch({ ...b, raceOn: false }), false);
  assert.equal(showRaceNewsSwitch({ ...b, raceOn: false, isOn: true }), true, "off must stay reachable");
  assert.equal(showRaceNewsSwitch({ ...b, platform: "android", pushReady: false }), false, "Android build without Firebase");
  assert.equal(showRaceNewsSwitch({ ...b, platform: "android", pushReady: true }), true);
});

test("race news at app start: off stays off, another account's token is removed, permission taken away removes it", () => {
  const st = { token: "T1", owner: "u-ann" };
  assert.equal(raceNewsSync({ stored: null, me: "u-ann", permission: "granted", current: "T2" }), "none", "never turns itself on");
  assert.equal(raceNewsSync({ stored: st, me: null, permission: "granted", current: "T1" }), "none", "account unknown (offline start): keep everything");
  assert.equal(raceNewsSync({ stored: st, me: "u-bob", permission: "granted", current: "T1" }), "remove", "never for someone who did not opt in");
  assert.equal(raceNewsSync({ stored: { token: "T1", owner: "" }, me: "u-ann", permission: "granted", current: "T1" }), "remove", "old build value");
  assert.equal(raceNewsSync({ stored: st, me: "u-ann", permission: "denied", current: null }), "remove");
  assert.equal(raceNewsSync({ stored: st, me: "u-ann", permission: "undetermined", current: null }), "remove");
  assert.equal(raceNewsSync({ stored: st, me: "u-ann", permission: "granted", current: "T1" }), "register");
  assert.equal(raceNewsSync({ stored: st, me: "u-ann", permission: "granted", current: "T2" }), "register", "token changed");
  assert.equal(raceNewsSync({ stored: st, me: "u-ann", permission: "granted", current: null }), "none", "no token right now: try next start");
  assert.deepEqual(readRaceNews(JSON.stringify(st)), st);
  assert.deepEqual(readRaceNews("ExponentPushToken[abc_DEF-1]"), { token: "ExponentPushToken[abc_DEF-1]", owner: "" });
  assert.equal(readRaceNews(JSON.stringify({ owner: "u-ann" })), null);
  assert.equal(readRaceNews(""), null);
});

test("race news texts in all 6 languages, the card says what, how often and how to turn it off", () => {
  const src = readFileSync(new URL("../src/lib/i18n.ts", import.meta.url), "utf8");
  const blocks = src.split(/^const (?:en|es|tr|pt|de|fr)\b/m).slice(1);
  for (const b of blocks) for (const k of ["race_news", "race_news_label_on", "race_news_label_off", "race_news_card_p", "race_news_turn_on", "race_news_not_now"]) assert.match(b, new RegExp(`\\b${k}: "[^"]+"`), k);
  const en = blocks[0].match(/race_news_card_p: "([^"]+)"/)[1];
  assert.match(en, /once a week/);
  assert.match(en, /never at night/);
  assert.match(en, /Turn it off any time/);
});
