// Run: node --test apps/mobile/tests/call-ticket.test.mjs
// The call ticket (release after 1.2.0): what the torn off ticket says, how the reel reflows on small phones and large
// text, and the title menu that replaced the top tabs. Pure helpers directly, the screens by their source text.
process.env.TZ = "America/New_York";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dayTrack, ticketDates, ticketWhen } from "../src/lib/call-ticket.ts";
import { artMinHeight, railShows, reelLayout, videoBox } from "../src/lib/reel-layout.ts";
import { bannerFor, dropProgress, FEED_MENU, menuHelper, stripRoom, visibleDrop } from "../src/lib/feed-menu.ts";

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
const early = "2026-12-28T15:00:00.000Z", late = "2027-01-11T15:00:00.000Z";

// ---- dates
test("dates come from the server only; an unknown or impossible one is left out", () => {
  assert.deepEqual(ticketDates({ resolvesAt: early, finalBy: late }), { early: Date.parse(early), late: Date.parse(late) });
  assert.deepEqual(ticketDates({ resolvesAt: early }), { early: Date.parse(early), late: null }, "POST /v1/calls has no finalBy");
  assert.deepEqual(ticketDates({ resolvesAt: "", finalBy: late }), { early: null, late: null }, "a latest date alone says too little");
  assert.deepEqual(ticketDates({ resolvesAt: early, finalBy: early }), { early: Date.parse(early), late: null });
  assert.deepEqual(ticketDates({ resolvesAt: early, finalBy: "soon" }), { early: Date.parse(early), late: null });
  assert.deepEqual(ticketDates(null), { early: null, late: null });
});

test("the date sentence: both dates, the earliest only, or nothing", () => {
  assert.equal(ticketWhen({ early: 1, late: 2 }), "call_range");
  assert.equal(ticketWhen({ early: 1, late: null }), "call_early");
  assert.equal(ticketWhen({ early: null, late: null }), null);
});

test("the day track: today, the wait, then the days the result can come", () => {
  const t = dayTrack({ early: Date.parse(early), late: Date.parse(late) });
  assert.equal(t.length, 22);
  assert.equal(t[0], "today");
  assert.deepEqual([t[6], t[7], t[21]], ["wait", "open", "open"]);
  assert.equal(dayTrack({ early: Date.parse(early), late: null }), null, "no latest date, no track");
  assert.equal(dayTrack({ early: Date.parse(early), late: Date.parse(early) + 90 * 864e5 }), null, "an odd range is not drawn");
});

// ---- layout
const L = (o) => reelLayout({ width: 390, body: 647, fontScale: 1, ...o });
test("normal text: two buttons side by side, everything shown", () => {
  const l = L({});
  assert.deepEqual([l.big, l.short, l.stacked, l.keyIcon], [false, false, false, true]);
  assert.deepEqual([l.ask, l.wait, l.safe, l.title, l.follow], [true, true, true, true, true]);
  assert.equal(l.keyMin, 66);
  assert.equal(l.hidden, false);
});

test("a small phone keeps both icons and gets lower buttons", () => {
  const l = L({ width: 320, body: 383 });
  assert.deepEqual([l.short, l.stacked, l.keyIcon, l.keyMin, l.safe], [true, false, true, 54, false]);
  assert.equal(l.hidden, true, "the line about points moves to the ... sheet");
});

test("large text stacks the buttons; 200% hides the secondary lines", () => {
  const b = L({ fontScale: 1.3 });
  assert.deepEqual([b.big, b.huge, b.stacked, b.railRow, b.wait], [true, false, true, true, true]);
  const h = L({ fontScale: 2 });
  assert.deepEqual([h.huge, h.stacked, h.ask, h.wait, h.safe, h.follow, h.title], [true, true, true, false, false, false, true]);
  const s = L({ width: 320, body: 340, fontScale: 2 });
  assert.deepEqual([s.ask, s.title, s.follow, s.keyIcon], [false, false, false, false]);
  assert.ok(s.keyMin >= 44 && s.hidden);
});

test("the answers stack as soon as the longest word no longer fits next to its icon", () => {
  // German "explodieren" is the longest word: 5.7 times the font size. Icons never shrink to make room for it.
  const stacked = (width, fontScale) => L({ width, fontScale }).stacked;
  assert.deepEqual([320, 360, 375, 390, 412].map((w) => stacked(w, 1)), [false, false, false, false, false]);
  assert.deepEqual([320, 360, 375, 390].map((w) => stacked(w, 1.15)), [true, false, false, false]);
  assert.deepEqual([320, 360, 375, 390].map((w) => stacked(w, 1.25)), [true, true, false, false]);
  assert.ok(L({ width: 320, body: 383, fontScale: 1.15 }).keyMin < 66, "two rows of lower buttons");
  assert.match(src("ui/Ticket.tsx"), /keyIcon: \{ flexShrink: 0 \}/);
});

test("after a call the ... button (report, block, hidden lines) stays at every text size", () => {
  assert.equal(railShows({ torn: false, big: true }), "all");
  assert.equal(railShows({ torn: true, big: false }), "all");
  assert.equal(railShows({ torn: true, big: true }), "more");
  const reel = src("ui/PromoReel.tsx");
  assert.doesNotMatch(reel, /torn && L\.big \? null/);
  assert.match(reel, /rail === 'more' \? \[\{ label: saved \? t\('saved'\) : t\('save'\), run: toggleSave \}, \{ label: t\('share'\), run: share \}\]/, "save and share move to the sheet");
});

test("the founder disclosure is never one of the hidden lines, at any size", () => {
  for (const width of [320, 390]) for (const body of [300, 383, 647]) for (const fontScale of [1, 1.3, 2, 3]) {
    assert.equal(reelLayout({ width, body, fontScale }).founder, true);
  }
  const reel = src("ui/PromoReel.tsx");
  assert.match(reel, /c\.founderOwned \? <Text[^\n]*styles\.founder[^\n]*>\{t\('founder_made'\)\}/);
  assert.doesNotMatch(reel, /styles\.founder[^\n]*numberOfLines/, "the disclosure wraps, it is never cut");
});

test("the video keeps its shape and starts at the top of its frame", () => {
  assert.deepEqual(videoBox(374, 560, 9 / 16), { left: 0, top: 0, width: 374, height: 665 }, "edge to edge");
  assert.deepEqual(videoBox(374, 500, 9 / 16), { left: 47, top: 0, width: 281, height: 500 }, "the whole video");
  const wide = videoBox(374, 500, 16 / 9);
  assert.equal(wide.width, 374);
  assert.ok(wide.top > 0 && wide.height < 500, "a landscape video is centered, never cut");
  const tablet = videoBox(800, 900, 9 / 16);
  assert.deepEqual([tablet.height, tablet.top], [900, 0], "on a tablet the whole video shows");
  assert.ok(tablet.left > 0);
  assert.equal(videoBox(374, 560, 0).height, 665, "unknown shape: a phone video");
});

test("after a call the creator lines stay in full, as tall as they are", () => {
  assert.equal(artMinHeight({ info: 20, short: true }), 60);
  assert.equal(artMinHeight({ info: 120, short: true }), 156);
  assert.equal(artMinHeight({ info: 20, short: false }), 80);
});

// ---- title menu
test("the menu holds the four old tabs in the same order", () => {
  assert.deepEqual(FEED_MENU.map((x) => [x.id, x.label]), [["drop", "home_drop"], ["following", "home_following"], ["new", "home_new"], ["picks", "home_picks"]]);
  assert.equal(menuHelper("following", 0), "menu_following_none");
  assert.equal(menuHelper("following", 2), "menu_following");
  assert.equal(menuHelper("drop", 0), "menu_drop");
  assert.equal(menuHelper("new", 0), "menu_new");
  assert.equal(menuHelper("picks", 0), "menu_picks");
});

test("drop progress: called promos, the one on screen, no number before the drop is known", () => {
  const p = dropProgress(["a", "b", "c"], { a: {}, x: {} }, 1);
  assert.deepEqual(p, { size: 3, called: 1, at: 2, bars: [{ called: true, now: false }, { called: false, now: true }, { called: false, now: false }] });
  assert.equal(dropProgress(["a", "b"], {}, 2).at, null, "the end card has no position");
  assert.equal(dropProgress([], {}, 0), null);
});

test("a blocked creator's promos leave the progress like they leave the feed", () => {
  const drop = [{ id: "a", handle: "x" }, { id: "b", handle: "y" }, { id: "c", handle: "z" }];
  assert.deepEqual(visibleDrop(drop, []), ["a", "b", "c"]);
  // The first promo's creator is blocked: the promo now on screen (index 0) is b, and it was called.
  const p = dropProgress(visibleDrop(drop, ["x"]), { b: {} }, 0);
  assert.deepEqual(p, { size: 2, called: 1, at: 1, bars: [{ called: true, now: true }, { called: false, now: false }] });
});

test("the chain strip counts as shown only where it can be drawn", () => {
  for (const short of [true, false]) for (const big of [true, false]) {
    assert.equal(stripRoom({ short, big }), bannerFor("chain", { short, big }) === "chain");
  }
  assert.match(src("app/(tabs)/index.tsx"), /useChainStrip\(isScout, height > 0 && stripRoom\(room\)\)/);
});

test("the extra line steps back on small screens, the Team picks note never does", () => {
  const roomy = { short: false, big: false };
  for (const l of ["chain", "picks_note", "fresh", "nothing_new", "score"]) assert.equal(bannerFor(l, roomy), l);
  assert.equal(bannerFor("score", { short: true, big: false }), null);
  assert.equal(bannerFor("score", { short: false, big: true }), null);
  for (const l of ["fresh", "nothing_new"]) assert.equal(bannerFor(l, { short: true, big: false }), null, "on a short screen the height goes to the video");
  assert.equal(bannerFor("chain", { short: true, big: false }), "chain");
  assert.equal(bannerFor("picks_note", { short: true, big: true }), "picks_note");
  assert.equal(bannerFor(null, roomy), null);
});

test("the menu uses the shared sheet, a tap on the current row only closes it", () => {
  const m = src("ui/FeedHeader.tsx");
  assert.match(m, /import \{ Sheet \} from '\.\/Sheet'/);
  assert.match(m, /accessibilityRole="radio"/);
  assert.match(m, /aria-checked=\{on\}/);
  assert.match(m, /aria-expanded=\{menu\}/);
  const feed = src("app/(tabs)/index.tsx");
  assert.match(feed, /if \(next === tab\) return;/);
  assert.doesNotMatch(feed, /tablist/);
});

// ---- the two answers
test("both answers come from one component, so size and weight cannot differ", () => {
  const reel = src("ui/PromoReel.tsx");
  assert.equal((reel.match(/<CallKey /g) || []).length, 2);
  const key = src("ui/Ticket.tsx");
  assert.match(key, /keyText: \{[^}]*fontSize: 17/);
  assert.doesNotMatch(key, /callYesText|callNoText/);
  assert.doesNotMatch(reel + key, /withRepeat|Animated\.loop/, "nothing nudges one of the buttons");
});

test("a call made earlier says both dates when the server sent both", () => {
  assert.doesNotMatch(src("ui/PromoReel.tsx"), /finalBy: undefined/);
});

test("opening the details keeps the same title button (screen reader and keyboard focus)", () => {
  const box = src("ui/PromoReel.tsx").split("function InfoBox")[1].split("\n}")[0];
  assert.equal((box.match(/<ScrollView /g) || []).length, 1);
  assert.doesNotMatch(box, /\? <ScrollView /);
  assert.match(box, /scrollEnabled=\{scroll\}/, "closed details never catch a swipe");
});

test("a guest's ticket is honest: kept on this phone, no scout number, no date", () => {
  const reel = src("ui/PromoReel.tsx");
  assert.match(reel, /kept \? t\('call_kept_p'\)|t\('call_kept_p'\)/);
  assert.match(reel, /const kept = !me && !!call && call\.rank === null;/);
  assert.match(reel, /const when = kept \? null : ticketWhen\(dates\);/);
});

// ---- texts
const I18N = src("lib/i18n.ts");
const blocks = I18N.split(/^const (?:en|es|tr|pt|de|fr)\b/m).slice(1);
const val = (b, k) => (b.match(new RegExp(`\\b${k}: "([^"]+)"`)) || [])[1];
const NEW = ["call_ask", "call_wait", "call_safe", "call_range", "call_early", "call_today", "call_at_early", "call_at_late", "call_split_wait",
  "menu_drop", "menu_following", "menu_following_none", "menu_new", "menu_picks"];
test("new texts in all 6 languages, same placeholders, no dashes", () => {
  assert.equal(blocks.length, 6);
  for (const k of NEW) {
    const ph = (val(blocks[0], k)?.match(/\{\w+\}/g) || []).sort().join();
    for (const b of blocks) {
      assert.ok(val(b, k), k);
      assert.equal((val(b, k).match(/\{\w+\}/g) || []).sort().join(), ph, k);
      assert.doesNotMatch(val(b, k), /[\u2013\u2014]/);
    }
  }
});
test("a result is never promised in exactly 7 days (calls wait up to 21 days for more scouts)", () => {
  for (const b of blocks) {
    assert.match(val(b, "call_wait"), /7/);
    for (const k of ["call_wait", "call_early", "call_range"]) assert.match(val(b, k), /earliest|como pronto|en erken|no mínimo|a partir de|frühestens|au plus tôt/i, `${k}: ${val(b, k)}`);
  }
});

test("no app text promises a result in exactly 7 days (gate_keep_p, drop_done_zero, value_result)", () => {
  for (const key of ["gate_keep_p", "drop_done_zero", "value_result"]) {
    const lines = [...I18N.matchAll(new RegExp(`${key}: "([^"]+)"`, "g"))].map((m) => m[1]);
    assert.equal(lines.length, 6, key);
    for (const l of lines) assert.match(l, /from 7 days on|earliest|como pronto|en erken|no mínimo|frühestens|au plus tôt/i, `${key}: ${l}`);
  }
});
