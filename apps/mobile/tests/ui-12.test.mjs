// Run: node --test apps/mobile/tests/ui-12.test.mjs
// UI 1.2 safe items from the 2026-12-14 design hand-off: feed overlays (PV-1/5), the post-call card (PV-3), the drop end
// card (PV-9/16) and Explore contrast (PV-18/23). Pure helpers are tested directly, the screens by their source text.
// New York time for the day math (the founder's zone; the rules are the same anywhere).
process.env.TZ = "America/New_York";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { topLine } from "../src/lib/feed-overlay.ts";
import { barMode, sameCallPct, SPLIT_MIN } from "../src/lib/call-card.ts";
import { dropEndCard, nextDropAt } from "../src/lib/drop-end.ts";

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

// ---- PV-1/5 feed overlays
const drop = { tab: "drop", active: 1, dropSize: 7, onPromo: true, chainStrip: false, fresh: -1, scoreKnown: false };

test("PV-1/5: a guest sees no extra line on the drop (the old hint repeated the call bar)", () => {
  assert.equal(topLine(drop), null);
  assert.equal(topLine({ ...drop, active: 0 }), null, "first visit, nothing new to say");
});

test("PV-1/5: at most one line, by priority", () => {
  assert.equal(topLine({ ...drop, active: 0, fresh: 5, scoreKnown: true, chainStrip: true }), "chain");
  assert.equal(topLine({ ...drop, active: 0, fresh: 5, scoreKnown: true }), "fresh");
  assert.equal(topLine({ ...drop, active: 0, fresh: 0, scoreKnown: true }), "nothing_new");
  assert.equal(topLine({ ...drop, active: 3, fresh: 5, scoreKnown: true }), "score");
  assert.equal(topLine({ ...drop, active: 3, chainStrip: true }), null, "chain only near the start");
  assert.equal(topLine({ ...drop, active: 3, chainStrip: true, scoreKnown: true }), "score");
  assert.equal(topLine({ ...drop, tab: "picks", active: 0, dropSize: 0 }), "picks_note");
  assert.equal(topLine({ ...drop, tab: "picks", active: 1, dropSize: 0, scoreKnown: true }), null);
  assert.equal(topLine({ ...drop, tab: "new", dropSize: 0, scoreKnown: true }), null);
});

test("PV-1/5: nothing over the end card or a loading screen", () => {
  assert.equal(topLine({ ...drop, onPromo: false, chainStrip: true, scoreKnown: true }), null);
  assert.equal(topLine({ ...drop, active: 7, scoreKnown: true }), null, "end card index");
});

test("PV-1/5: the feed renders only the chosen line and no longer shows the guest hint", () => {
  const feed = src("app/(tabs)/index.tsx");
  assert.doesNotMatch(feed, /strip_guest/);
  for (const k of ["score", "picks_note", "fresh", "nothing_new", "chain"]) assert.match(feed, new RegExp(`line === '${k}'`), k);
  assert.doesNotMatch(feed, /fresh > 0 && active === 0 \?/, "old stacked notes are gone");
});

test("PV-1/5: the two call buttons keep their order, Not for me then Will blow up", () => {
  const reel = src("ui/PromoReel.tsx");
  const no = reel.indexOf("vote('not_for_me')}");
  const yes = reel.indexOf("vote('will_blow_up')}");
  assert.ok(no > 0 && yes > no);
  assert.match(reel, /styles\.title/, "title stays on the reel");
  assert.match(reel, /whoName/, "creator stays on the reel");
});

// ---- PV-3 post-call card
test("PV-3: the crowd split only from 5 calls, as the same call share", () => {
  assert.equal(SPLIT_MIN, 5);
  assert.equal(sameCallPct({ choice: "will_blow_up" }), null, "no split from the API");
  assert.equal(sameCallPct({ choice: "will_blow_up", split: { total: 4, blowUpPct: 75 } }), null);
  assert.equal(sameCallPct({ choice: "will_blow_up", split: { total: 5, blowUpPct: 64 } }), 64);
  assert.equal(sameCallPct({ choice: "not_for_me", split: { total: 9, blowUpPct: 64 } }), 36);
  assert.equal(sameCallPct({ choice: "will_blow_up", split: { total: 9, blowUpPct: NaN } }), null);
  assert.equal(sameCallPct({ choice: "will_blow_up", split: { total: 9, blowUpPct: 140 } }), null);
  assert.equal(sameCallPct(null), null);
});

test("PV-3: a failed save shows a retry, never a confirmation", () => {
  const base = { hasCall: false, saving: false, failed: false, justCalled: false, resolved: false };
  assert.equal(barMode(base), "choose");
  assert.equal(barMode({ ...base, saving: true }), "saving");
  assert.equal(barMode({ ...base, failed: true }), "failed");
  assert.equal(barMode({ ...base, hasCall: true, justCalled: true }), "card");
  assert.equal(barMode({ ...base, hasCall: true }), "ticket", "a call made earlier");
  assert.equal(barMode({ ...base, hasCall: true, justCalled: true, resolved: true }), "ticket");
});

test("PV-3: the reel waits for the server before it confirms, and uses the API result date", () => {
  const reel = src("ui/PromoReel.tsx");
  const vote = reel.slice(reel.indexOf("const vote = "), reel.indexOf("const toggleSave"));
  assert.doesNotMatch(vote, /setCall\(promo\.id, \{ choice/, "no optimistic ticket before the API answers");
  assert.ok(vote.indexOf("await api.vote(") < vote.indexOf("setJust('saved')"));
  assert.match(vote, /setFailed\(choice\)/);
  assert.doesNotMatch(vote, /setCall\(promo\.id, null\)/);
  assert.match(reel, /setJust\('saved'\)/);
  assert.match(reel, /const dates = ticketDates\(call\);/, "dates only from resolvesAt and finalBy (lib/call-ticket)");
  assert.match(reel, /same !== null \?/, "split line only with a number");
  assert.match(reel, /onNext \?/, "Next only when the list gives one");
});

test("PV-3: Next is wired in the feed and the creator player", () => {
  assert.match(src("app/(tabs)/index.tsx"), /onNext=\{\(\) => next\(index\)\}/);
  assert.match(src("app/play/[handle].tsx"), /onNext=\{index \+ 1 < promos\.length/);
});

// ---- PV-9/16 drop end card
const NOW = Date.parse("2026-12-14T15:00:00Z"); // 10:00 in New York
const ids = ["a", "b", "c", "d", "e", "f", "g"];
const call = { resolvesAt: "2026-12-21T15:00:00Z" };
const end = (o) => dropEndCard({ guest: false, guestCalls: 0, dropIds: ids, calls: {}, totalCalls: 0, firstResultMs: null, nextDropMs: null, nowMs: NOW, ...o });

test("PV-9: the counter is the real number of drop promos called", () => {
  const all = end({ calls: Object.fromEntries(ids.map((i) => [i, call])), totalCalls: 7 });
  assert.deepEqual([all.done, all.size, all.title, all.line.key], [7, 7, "drop_end_all_t", "drop_end_all_p"]);
  const some = end({ calls: { a: call, c: call, x: call }, totalCalls: 3 });
  assert.deepEqual([some.done, some.size, some.title, some.line.key, some.line.n, some.line.size], [2, 7, "drop_done_t", "drop_done_calls", 2, 7], "a call outside the drop does not count");
  assert.equal(end({}).line.key, "drop_done_zero");
  assert.equal(end({ dropIds: ["a", "a", "", "b"] }).size, 2, "no double or empty ids");
});

test("PV-9: rows only with real values; the new drop is the next UTC midnight in local time", () => {
  const next = nextDropAt("2026-12-14", NOW);
  assert.equal(next, Date.parse("2026-12-15T00:00:00Z"));
  const c = end({ nextDropMs: next, firstResultMs: Date.parse(call.resolvesAt) });
  assert.deepEqual(c.next, { at: next, day: "today" }, "19:00 today in New York");
  assert.equal(c.first, Date.parse(call.resolvesAt));
  const late = Date.parse("2026-12-15T04:30:00Z"); // 23:30 in New York, still Dec 14 there and Dec 15 in UTC
  assert.equal(dropEndCard({ guest: false, guestCalls: 0, dropIds: ids, calls: {}, totalCalls: 0, firstResultMs: null, nextDropMs: nextDropAt("2026-12-15", late), nowMs: late }).next.day, "tomorrow");
  const none = end({ nextDropMs: nextDropAt("", NOW), firstResultMs: NOW - 1 });
  assert.equal(none.next, null, "unknown day: no time");
  assert.equal(none.first, null, "a past date is not a result to wait for");
});

test("PV-9: a guest gets the guest rule, no result date, no chain line", () => {
  const g = end({ guest: true, guestCalls: 2, firstResultMs: Date.parse(call.resolvesAt), totalCalls: 9 });
  assert.equal(g.line.key, "drop_done_guest_kept");
  assert.equal(g.first, null);
  assert.equal(g.chain, false);
});

test("PV-9: the chain line only after the 3rd call", () => {
  assert.equal(end({ totalCalls: 2 }).chain, false);
  assert.equal(end({ totalCalls: 3 }).chain, true);
});

test("PV-16: an empty or failed drop never opens the end card", () => {
  const feed = src("app/(tabs)/index.tsx");
  assert.match(feed, /if \(list\.length\) mapped\.push\(\{ key: 'drop-end', end: true \}\)/);
  assert.match(feed, /if \(error\) \{[\s\S]{0,400}<ErrorView/);
  assert.match(feed, /t\('drop_end_discover'\)[^\n]*onExplore/, "primary action goes to Explore");
});

// ---- PV-18/23 Explore
test("PV-18/23: tile text sits on an opaque surface under the image, two columns", () => {
  const ex = src("app/(tabs)/explore.tsx");
  assert.doesNotMatch(ex, /<Fade/, "no gradient text over the picture");
  assert.match(ex, /styles\.tileImg/);
  assert.match(ex, /styles\.tileText/);
  assert.match(ex, /tile: \{ backgroundColor: C\.bg \}/, "no box since 1.3: the text sits on the page color");
  assert.match(ex, /tileTitle: \{ color: C\.text,/, "theme text color, not white on a light surface");
  assert.match(ex, /const cols: \{ p: Promo; h: number \}\[\]\[\] = Array\.from\(\{ length: count \}, \(\) => \[\]\)/, 'two on a phone: tests/window-shape');
});

// ---- texts
const I18N = src("lib/i18n.ts");
const blocks = I18N.split(/^const (?:en|es|tr|pt|de|fr)\b/m).slice(1);
const val = (b, k) => (b.match(new RegExp(`\\b${k}: "([^"]+)"`)) || [])[1];
const NEW = ["drop_end_all_t", "drop_end_all_p", "drop_end_next", "drop_end_first", "drop_end_today_at", "drop_end_tomorrow_at", "drop_end_discover",
  "call_saved_t", "call_early", "call_kept_t", "call_kept_p", "call_same", "call_next", "call_failed"];

test("every new text exists in all 6 languages with its placeholders", () => {
  assert.equal(blocks.length, 6);
  for (const k of NEW) {
    const en = val(blocks[0], k);
    assert.ok(en, `en ${k}`);
    const ph = (en.match(/\{\w+\}/g) || []).sort().join();
    for (const b of blocks) {
      const v = val(b, k);
      assert.ok(v, `${k} missing in a language`);
      assert.equal((v.match(/\{\w+\}/g) || []).sort().join(), ph, `${k} placeholders`);
    }
  }
});

test("Turkish says tanıtım for a promo, never video, in the new texts", () => {
  const tr = blocks[2];
  for (const k of NEW) assert.doesNotMatch(val(tr, k), /video/i, k);
  assert.match(val(tr, "drop_end_discover"), /tanıtım/);
  assert.match(val(tr, "call_next"), /tanıtım/);
});

test("no em or en dash in the changed files", () => {
  for (const f of ["lib/i18n.ts", "lib/feed-overlay.ts", "lib/call-card.ts", "lib/drop-end.ts", "ui/PromoReel.tsx", "app/(tabs)/index.tsx", "app/(tabs)/explore.tsx", "app/play/[handle].tsx"]) {
    assert.doesNotMatch(src(f), /[–—]/, f);
  }
});

// ---- found while checking the web build at 320, 390 and 430
test("web build: the keyboard container never calls native only APIs on web", () => {
  const k = src("ui/KeyboardSafe.tsx");
  assert.match(k, /Platform\.OS === 'web' \? null : TextInput\.State\.currentlyFocusedInput\(\)/);
  assert.match(k, /Platform\.OS === 'web' \? null : Keyboard\.metrics\(\)/);
});

test("320 wide: the card is tighter, labels wrap instead of cutting", () => {
  const feed = src("app/(tabs)/index.tsx");
  // Segments instead of a counter (its number stays in the label for screen readers). The header has its own space above
  // the video: no scrim, nothing over the promo's own text.
  assert.match(src("ui/FeedHeader.tsx"), /accessible=\{!!count\} accessibilityLabel=\{count\}/);
  assert.doesNotMatch(feed, /<Fade/);
  assert.match(feed, /topInset=\{headH\}/);
  const reel = src("ui/PromoReel.tsx");
  assert.match(reel, /const showTitle = L\.title && !torn;/, "after a call the video is a strip, the ticket tells the rest");
  assert.match(reel, /styles\.whoName/, "creator name never hidden");
  assert.match(src("app/(tabs)/explore.tsx"), /styles\.segText[^\n]*numberOfLines=\{2\}/);
});

// Mac test 1.2.0 (iPhone SE): the end card's inner scroll must start at the top, with no automatic iOS insets.
test("drop end card scroll starts at its top on iOS", () => {
  const s = readFileSync(new URL("../src/app/(tabs)/index.tsx", import.meta.url), "utf8");
  assert.match(s, /\}, \[active, overflow, height\]\);/);
  // Scroll turns on once the card has settled (not on touch: Android lost the first swipe), and the area clips below the tabs.
  assert.match(s, /scrollEnabled=\{overflow && settled && active\}/);
  assert.doesNotMatch(s, /onTouchStart=\{\(\) => \{ if \(active && overflow\)/);
  assert.match(s, /setSettled\(true\); \}, 400\)/);
  assert.match(s, /style=\{\{ height: inner, overflow: 'hidden' \}\}/);
  assert.match(s, /<EndCard active=\{focused && index === active\}/);
  assert.match(s, /contentOffset=\{\{ x: 0, y: 0 \}\} automaticallyAdjustContentInsets=\{false\} contentInsetAdjustmentBehavior="never" bounces=\{false\}/);
});

// Mac test 1.2.0 T3 (Android font scale 2.0): drop end card, Explore search, icons.
test("large text: end card top block, counter not scaled, one line search, icons keep their box", async () => {
  const s = readFileSync(new URL("../src/app/(tabs)/index.tsx", import.meta.url), "utf8");
  assert.match(s, /<View style=\{\{ height: top \}\} \/>/);
  assert.doesNotMatch(s, /paddingTop: top, paddingBottom: bottom/);
  assert.match(s, /styles\.endCount, small && styles\.endCountSmall\]\} allowFontScaling=\{false\}/);
  const ex = readFileSync(new URL("../src/app/(tabs)/explore.tsx", import.meta.url), "utf8");
  assert.match(ex, /style=\{styles\.input\} numberOfLines=\{1\} multiline=\{false\}/);
  assert.match(ex, /placeholder=\{fontScale > 1\.3 \|\| width < 375 \? t\('search_short'\) : t\('search'\)\}/);
  const { iconGlyphSize } = await import("../src/ui/Icon.tsx").catch(() => ({}));
  if (iconGlyphSize) {
    assert.equal(iconGlyphSize(22, "android", 2), 11);
    assert.equal(iconGlyphSize(22, "ios", 2), 22);
    assert.equal(iconGlyphSize(22, "web", 1), 22);
  } else {
    assert.match(readFileSync(new URL("../src/ui/Icon.tsx", import.meta.url), "utf8"), /return os === 'ios' \|\| !\(fontScale > 0\) \? size : size \/ fontScale;/);
  }
});

// Mac test 1.2.0 T3 (iPhone SE, accessibility XXXL): chain title and profile guest title never break inside a word.
test("largest text: chain header and guest profile title capped", () => {
  const c = readFileSync(new URL("../src/app/(tabs)/chain.tsx", import.meta.url), "utf8");
  assert.match(c, /accessibilityRole="header" numberOfLines=\{1\} maxFontSizeMultiplier=\{1\.6\}>\{t\('tab_chain'\)\}/);
  assert.match(c, /numberOfLines=\{1\} maxFontSizeMultiplier=\{1\.3\}>\{t\('z_rules'\)\}/);
  const m = readFileSync(new URL("../src/app/(tabs)/me.tsx", import.meta.url), "utf8");
  assert.match(m, /styles\.h1\} maxFontSizeMultiplier=\{1\.6\}>\{t\('guest_t'\)\}/);
  const e = readFileSync(new URL("../src/app/(tabs)/explore.tsx", import.meta.url), "utf8");
  assert.match(e, /styles\.storyName\} numberOfLines=\{1\} maxFontSizeMultiplier=\{1\.4\}/);
});

// Mac test 1.2.0 T3 (iPhone SE, accessibility XXXL): chain display titles and numbers are capped.
test("largest text: chain display titles capped", () => {
  const v = readFileSync(new URL("../src/ui/chain/ChainViews.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(v, /<Text style=\{st\.h1\}>/);
  assert.match(v, /<Animated\.Text allowFontScaling=\{false\} style=\{\[st\.big,/);
  const i = readFileSync(new URL("../src/ui/chain/ChainIntro.tsx", import.meta.url), "utf8");
  assert.match(i, /<Text style=\{s\.title\} maxFontSizeMultiplier=\{1\.3\}>/);
});

// Mac test 1.2.0 T3 (iPhone SE, accessibility XXXL): the centered guest and closed chain views scroll when they overflow.
test("largest text: guest chain view scrolls", () => {
  const c = readFileSync(new URL("../src/app/(tabs)/chain.tsx", import.meta.url), "utf8");
  // The guest view holds the invite code field since 1.2.0, so its scroll view is the keyboard safe one.
  assert.match(c, /<KeyboardSafeScroll style=\{s\.fill\} contentContainerStyle=\{\{ flexGrow: 1 \}\}><StateView kind="guest">/);
  assert.match(c, /<ScrollView style=\{s\.fill\} contentContainerStyle=\{\{ flexGrow: 1 \}\}><StateView kind="none"><Text style=\{s\.small\}>/);
  const v = readFileSync(new URL("../src/ui/chain/ChainViews.tsx", import.meta.url), "utf8");
  assert.match(v, /<View style=\{\{ flexGrow: 1, justifyContent: 'center', paddingBottom: insets\.bottom \+ 16 \}\} onLayout=\{onLayout\}>/);
});

// Mac test 1.2.0 note: a tie at 0 read "0 links behind X".
test("race line: a tie says level, never 0 links behind or 0 ahead", async () => {
  const { raceParts } = await import("../src/lib/chain-text.ts");
  const n = (name, gap) => ({ name, gap });
  // Mac retest R1 data: Fatma 1, Gece 0, me 0, Kuzey 0 -> ahead Gece (0), behind Kuzey (0).
  assert.deepEqual(raceParts(n("Gece", 0), n("Kuzey", 0)), [{ key: "z_tied_two", a: "Gece", b: "Kuzey" }]);
  // Behind state (iOS showed it): me 1, Fatma 2, Gece 0.
  assert.deepEqual(raceParts(n("Fatma", 1), n("Gece", 1)), [{ key: "z_behind", n: 1, name: "Fatma" }, { key: "z_ahead", n: 1, name: "Gece" }]);
  assert.deepEqual(raceParts(n("A", 0), n("B", 3)), [{ key: "z_tied", name: "A" }, { key: "z_ahead", n: 3, name: "B" }]);
  assert.deepEqual(raceParts(n("A", 2), n("B", 0)), [{ key: "z_behind", n: 2, name: "A" }, { key: "z_tied", name: "B" }]);
  assert.deepEqual(raceParts(null, n("B", 0)), [{ key: "z_tied", name: "B" }]);
  assert.deepEqual(raceParts(null, n("B", 4)), [{ key: "z_lead" }, { key: "z_ahead", n: 4, name: "B" }]);
  assert.deepEqual(raceParts(n("A", 5), null), [{ key: "z_behind", n: 5, name: "A" }]);
  assert.deepEqual(raceParts(null, null), [{ key: "z_lead" }]);
  const v = readFileSync(new URL("../src/ui/chain/ChainViews.tsx", import.meta.url), "utf8");
  assert.match(v, /: R \? raceGapLine\(R, data\?\.chain\?\.rank\) : '';/);
  // Audit P5: "You lead" only at rank 1; off the board (no neighbours, rank 620) no line at all.
  assert.deepEqual(raceParts(null, null, 620), []);
  assert.deepEqual(raceParts(null, null, 0), [], "Mac retest R8e: a closed chain (rank null) never leads");
  assert.match(readFileSync(new URL("../src/ui/chain/ChainViews.tsx", import.meta.url), "utf8"), /\{c\.rank > 0 \? <View style=\{st\.rank\}>/);
  assert.deepEqual(raceParts(null, n("B", 4), 3), [{ key: "z_ahead", n: 4, name: "B" }]);
  assert.deepEqual(raceParts(null, n("B", 4), 1), [{ key: "z_lead" }, { key: "z_ahead", n: 4, name: "B" }]);
  assert.doesNotMatch(v, /Platform\.OS[^\n]*race/i);
  const i = readFileSync(new URL("../src/lib/i18n.ts", import.meta.url), "utf8");
  assert.equal((i.match(/z_tied: "/g) || []).length, 6);
  assert.equal((i.match(/z_tied_two: "/g) || []).length, 6);
});

// Mac test 1.2.0 notes, fixed before the store package (CEO 2026-12-15).
test("drop end: calls made earlier today get their own line, not 'make a call next time'", async () => {
  const { dropEndCard, CALL_DAYS } = await import("../src/lib/drop-end.ts");
  const now = new Date(2026, 11, 15, 15, 0).getTime();
  const madeAt = new Date(2026, 11, 15, 9, 0).getTime();
  const calls = { a: { resolvesAt: new Date(madeAt + CALL_DAYS * 864e5).toISOString() }, b: { resolvesAt: new Date(madeAt + CALL_DAYS * 864e5).toISOString() } };
  const base = { guest: false, guestCalls: 0, dropIds: ["x", "y"], totalCalls: 2, firstResultMs: null, nextDropMs: null, nowMs: now };
  assert.deepEqual(dropEndCard({ ...base, calls }).line, { key: "drop_done_new", n: 2 });
  const old = { a: { resolvesAt: new Date(madeAt - 3 * 864e5 + CALL_DAYS * 864e5).toISOString() } };
  assert.deepEqual(dropEndCard({ ...base, calls: old }).line, { key: "drop_done_zero" });
  const i = readFileSync(new URL("../src/lib/i18n.ts", import.meta.url), "utf8");
  assert.equal((i.match(/drop_done_new: "/g) || []).length, 6);
});

test("creator page: the name starts under the cover; onboarding return keys close the keyboard", () => {
  const c = readFileSync(new URL("../src/app/creator/[handle].tsx", import.meta.url), "utf8");
  assert.match(c, /head: \{ flexDirection: 'row', alignItems: 'flex-start', gap: 14, marginTop: -48 \}/);
  assert.match(c, /identity: \{ flex: 1, paddingTop: 56 \}/);
  const o = readFileSync(new URL("../src/ui/Onboarding.tsx", import.meta.url), "utf8");
  assert.match(o, /returnKeyType="next" submitBehavior="submit" onSubmitEditing=\{\(\) => handleRef\.current\?\.focus\(\)\}/);
  assert.match(o, /ref=\{handleRef\} returnKeyType="done" submitBehavior="blurAndSubmit"/);
});

// Mac retest 1.2.0 (Android es, store shot 05): the live links label keeps its last word.
test("chain score label: full width of the score box on Android", () => {
  assert.match(readFileSync(new URL("../src/ui/chain/ChainViews.tsx", import.meta.url), "utf8"), /plateFull: \{ alignSelf: 'stretch' \}/);
  const v = readFileSync(new URL("../src/ui/chain/ChainViews.tsx", import.meta.url), "utf8");
  assert.match(v, /st\.liveLabel, st\.plateFull, \{ marginTop: -Math\.round\(numSize \* 0\.13\) \}\]\} textBreakStrategy="simple" maxFontSizeMultiplier=\{1\.6\}>\{tn\('z_live_links'/);
});

// Route A (store/route-a-metadata.md, CEO 2026-12-16, both stores): app text never uses the banned words "watch ads",
// "ad network", "earn", "For you", "discover", "new apps", "indie games" or their es, tr, pt, de, fr forms.
// Audit 2026-12-16, P4: the dictionaries are loaded and every string value is walked (escaped quotes and backticks no
// longer hide text), the locales/*.json system texts are read too, and the only exceptions are two exact values:
// the Explore tab in tr ("Keşfet") and de ("Entdecken"), approved since 1.0.2. An English "Discover" tab would fail.
// Re-audit F7: Unicode word edges (\b is ASCII only, so "Ganá" slipped through), Turkish keşif forms, and text with
// spaces, soft hyphens, zero width or other dashes inside a word ("for  you", "dis\u00ADcover") is squashed first.
const W = (x) => `(?<!\\p{L})(?:${x})(?!\\p{L})`;
const BANNED_RE = new RegExp([
  "watch(?:ing)? ads", "ad network", W("earn(?:s|ed|ing)?"), W("for you"), "discover", "new apps", "indie",
  "ver anuncios", "red publicitaria", W("gan(?:ar|as|a|á|aste|aron|ancias?|ó|é|e|amos)"), W("para ti"), "apps? nuevas", "nuevas apps", "juegos indie",
  "reklam izle", "reklam ağı", "kazan", "senin için", "yeni uygulama", "keşf", "keşif",
  "assistir an", "rede de an", W("ganh\\p{L}*"), "para você", "novos apps", "apps novos", "jogos indie", "descobr",
  "werbung ansehen", "werbenetzwerk", "verdien", "für dich", "neue apps", "entdeck",
  "regarder des pub", "réseau publicitaire", W("gagn\\p{L}*"), W("pour toi"), "nouvelles apps", "jeux ind", "découvr", "descubr",
].join("|"), "iu");
const SQUASHED_RE = /foryou|discover|newapps|indiegame|watchads|adnetwork|paraustedes|parati|pourtoi|fürdich/iu;
const norm = (v) => v.normalize("NFC").replace(/[\u00AD\u200B-\u200D\u2060]/g, "").replace(/[\s\u2010-\u2015-]+/g, " ");
const BANNED = { test: (v) => BANNED_RE.test(norm(v)) || SQUASHED_RE.test(norm(v).replace(/ /g, "")) };
const ALLOWED = { tr: { tab_explore: "Keşfet" }, de: { tab_explore: "Entdecken" } };
async function loadDicts() {
  const { mkdtempSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const dir = mkdtempSync(join(tmpdir(), "pv-dicts-"));
  const chainText = fileURLToPath(new URL("../src/lib/chain-text.ts", import.meta.url));
  let i18n = readFileSync(new URL("../src/lib/i18n.ts", import.meta.url), "utf8")
    .replace("import { getLocales } from 'expo-localization';", "const getLocales = () => [{ languageCode: 'en' }];")
    .replace("from './chain-text'", `from ${JSON.stringify(chainText)}`)
    .replace("from './brand.js'", `from ${JSON.stringify(fileURLToPath(new URL("../src/lib/brand.js", import.meta.url)))}`);
  i18n += "\nexport const __DICTS = DICTS;\n";
  writeFileSync(join(dir, "i18n.ts"), i18n);
  const { __DICTS } = await import(join(dir, "i18n.ts"));
  const { FB_TEXTS } = await import("../src/lib/feedback-text.ts");
  return { app: __DICTS, feedback: FB_TEXTS };
}
function bannedHits(dicts) {
  const hits = [];
  const walk = (v, path, lang) => {
    if (typeof v === "string") {
      const key = path[path.length - 1];
      if (ALLOWED[lang]?.[key] === v) return;
      if (BANNED.test(v)) hits.push(`${path.join(".")}: ${v}`);
    } else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, [...path, k], lang ?? k);
  };
  for (const [name, d] of Object.entries(dicts)) for (const [lang, x] of Object.entries(d)) walk(x, [name, lang], lang);
  return hits;
}
test("app text: no banned store words in any language", async () => {
  const { readdirSync } = await import("node:fs");
  const dicts = await loadDicts();
  assert.ok(Object.keys(dicts.app.en).length > 300, "the app dictionaries were loaded");
  const locales = Object.fromEntries(readdirSync(new URL("../locales/", import.meta.url)).filter((f) => f.endsWith(".json"))
    .map((f) => [f.slice(0, -5), JSON.parse(readFileSync(new URL(`../locales/${f}`, import.meta.url), "utf8"))]));
  assert.deepEqual(bannedHits({ ...dicts, locales }), []);
  // The guard itself (mutations the audit used): each of these must be caught.
  const caught = (d) => bannedHits({ app: d }).length > 0;
  assert.ok(caught({ en: { tab_explore: "Discover" } }), "the tab exception is per language and exact");
  assert.ok(caught({ tr: { tab_explore: "Keşfet ve bul" } }), "only the exact approved value passes");
  assert.ok(caught({ en: { x: "It's what you'll discover" } }), "text after an escaped quote");
  assert.ok(caught({ en: { x: `${"a"} new apps` } }), "template text");
  assert.ok(caught({ fr: { nested: { y: "Gagne des points" } } }), "nested values");
  for (const s of ["Discover new promos", "Indie game hunter", "earn Scout Score", "For you", "Bir keşif yap", "Keşifler burada", "Ganá puntos", "¿Qué ganaste?", "Tus ganancias", "for  you", "for\u00A0you", "dis\u00ADcover", "dis-cover", "for\u200Byou", "Gagnez des points"]) assert.ok(BANNED.test(s), s);
  for (const s of ["Kaşif Puanı", "Keşfet"]) assert.ok(s === "Keşfet" ? BANNED.test(s) : !BANNED.test(s), s);
  for (const s of ["Organizar", "learn more", "Kaşifler"]) assert.ok(!BANNED.test(s), s);
  assert.ok(!caught({ tr: { tab_explore: "Keşfet" }, de: { tab_explore: "Entdecken" } }), "the two approved tabs pass");
});

// Audit 2026-12-16: P1 edit profile form loads once per account; P2 links to the Chain tab never stack a second tabs
// navigator; P3 a new account clears the Chain tab first; P7 a ?v= link while the tab is open moves the page.
test("audit 2026-12-16: profile form, chain links, account switch, ?v= while open", async () => {
  const e = readFileSync(new URL("../src/app/edit-profile.tsx", import.meta.url), "utf8");
  assert.match(e, /if \(loadedFor\.current === key\) return;\s*loadedFor\.current = key;/);
  const { chainTabMove } = await import("../src/lib/chain-text.ts");
  assert.equal(chainTabMove(true), "dismiss-then-tab");
  assert.equal(chainTabMove(false, true), "replace", "a link screen on a cold start replaces itself");
  assert.equal(chainTabMove(false), "tab", "inside the tabs (intro popup, notification): just switch tabs");
  // Re-audit F1: the link screen moves after the commit, never straight in its mount effect.
  assert.match(readFileSync(new URL("../src/app/zincir.tsx", import.meta.url), "utf8"), /setTimeout\(\(\) => toChainTab\(\{ fromLinkScreen: true \}\), 0\)/);
  // Re-audit F2: the race news notification and the intro popup use the same path.
  assert.match(readFileSync(new URL("../src/app/_layout.tsx", import.meta.url), "utf8"), /setTimeout\(\(\) => toChainTab\(\), 50\)/);
  assert.doesNotMatch(readFileSync(new URL("../src/app/_layout.tsx", import.meta.url), "utf8"), /router\.navigate\('\/chain'\)/);
  // Third audit G1: the pending invite opens its own screen again; only /chain goes through toChainTab.
  const { introMove, introAction } = await import("../src/lib/chain-intro.ts");
  assert.equal(introMove(introAction("ABCD2345").href), "push", "take your seat opens the invite");
  assert.equal(introAction("ABCD2345").href, "/z/ABCD2345");
  assert.equal(introMove(introAction(null, true).href), "push", "guest: sign in");
  assert.equal(introMove(introAction(null, false).href), "chain-tab");
  assert.match(readFileSync(new URL("../src/ui/chain/ChainIntro.tsx", import.meta.url), "utf8"), /introMove\(a\.href\) === 'chain-tab' \? toChainTab\(\) : router\.push\(a\.href as never\)/);
  // Re-audit F3: chain copies belong to one account.
  const { chainOwnerAction, NO_OWNER, chainTabMove: move } = await import("../src/lib/chain-text.ts");
  assert.equal(chainOwnerAction("u1", "u1"), "keep", "same account: no storage writes (G4)");
  assert.equal(chainOwnerAction("u1", "u2"), "clear", "another account");
  assert.equal(chainOwnerAction("u1", null), "clear", "a session that ended with 401 or no account");
  assert.equal(chainOwnerAction("", "u1"), "clear", "G3: unknown owner (1.1.x copies) is cleared once");
  assert.equal(chainOwnerAction("", null), "clear");
  assert.equal(chainOwnerAction(NO_OWNER, null), "keep", "already empty: nothing to do (G4)");
  assert.equal(chainOwnerAction(NO_OWNER, "u1"), "claim", "empty copies: only the owner is written");
  const { chainOwnerInput } = await import("../src/lib/me-cache.ts");
  assert.equal(chainOwnerInput({ me: { user: { id: "u1" } }, store: "save" }), "u1");
  assert.equal(chainOwnerInput({ me: { user: { id: "u1" } }, store: "keep" }), "u1", "offline with the stored account");
  assert.equal(chainOwnerInput({ me: null, store: "clear" }), null, "401 or no account");
  assert.equal(chainOwnerInput({ me: null, store: "keep" }), undefined, "G4: other 4xx, keep for later");
  assert.match(readFileSync(new URL("../src/lib/use-me.ts", import.meta.url), "utf8"), /const owner = chainOwnerInput\(out\);\s*if \(owner !== undefined\) await chainCopyFor\(owner\)/);
  // G5: an open form is never closed by a chain link or notification.
  assert.equal(move(true, false, true), "stay", "notification while a form is open");
  assert.equal(move(true, true, true), "back", "link screen over a form steps back to it");
  assert.equal(move(true, false, false), "dismiss-then-tab");
  for (const f of ["edit-profile", "upload", "feedback"]) assert.match(readFileSync(new URL(`../src/app/${f}.tsx`, import.meta.url), "utf8"), /useFormOpen\(\);/, f);
  // Re-audit F4, F5, F6, F8.
  const ch = readFileSync(new URL("../src/app/(tabs)/chain.tsx", import.meta.url), "utf8");
  assert.match(ch, /\} catch \(e\) \{\s*if \(gen !== cache\.gen\) return;/);
  // G2: the generation is checked again after each wait in the failure path; no chain clears the memory copy.
  assert.match(ch, /const raw = await getBig\(CHAIN_CACHE\)[^\n]*\n\s*if \(gen !== cache\.gen\) return;/);
  assert.match(ch, /const net = await Network\.getNetworkStateAsync\(\)[^\n]*\n\s*if \(gen !== cache\.gen\) return;/);
  assert.match(ch, /if \(!me\.chain\) \{ Object\.assign\(cache, \{ data: null, tree: null, at: null \}\);/);
  assert.match(ch, /if \(!showTabs\) \{ pendingV\.current = target; return; \}/);
  const feed = readFileSync(new URL("../src/app/(tabs)/index.tsx", import.meta.url), "utf8");
  assert.match(feed, /if \(stripFor !== scoutFor\) \{ setStripFor\(scoutFor\); setScout\(null\); \}/);
  const meTab = readFileSync(new URL("../src/app/(tabs)/me.tsx", import.meta.url), "utf8");
  assert.match(meTab, /<ScoutHome key=\{me\.user\.id\}/);
  assert.match(meTab, /<ChainEntry key=\{me\.user\.id\} \/>/);
  const ep = readFileSync(new URL("../src/app/edit-profile.tsx", import.meta.url), "utf8");
  assert.match(ep, /loadedFor\.current = null; setLoadFailed\(true\);/);
  assert.match(ep, /disabled=\{!!busy \|\| loadFailed \|\|/);
  const nav = readFileSync(new URL("../src/ui/chain/nav.ts", import.meta.url), "utf8");
  assert.match(nav, /router\.dismissAll\(\); setTimeout\(\(\) => router\.navigate\(href\), 0\); \}/);
  const z = readFileSync(new URL("../src/app/z/[code].tsx", import.meta.url), "utf8");
  assert.doesNotMatch(z, /router\.replace\('\/chain'\)/);
  assert.match(z, /toChainTab\(\{ fromLinkScreen: true \}\)/);
  const zin = readFileSync(new URL("../src/app/zincir.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(zin, /Redirect/);
  assert.match(zin, /toChainTab\(\{ fromLinkScreen: true \}\)/);
  const c = readFileSync(new URL("../src/app/(tabs)/chain.tsx", import.meta.url), "utf8");
  assert.match(c, /const who = me\?\.user\?\.id \?\? null;/);
  assert.match(c, /setData\(null\); setTree\(null\); setBoard\(null\); setDetail\(null\); setMode\('loading'\)/);
  assert.match(c, /if \(lastV\.current === params\.v\) return;/);
});

// Mac retest R8l: the intro popup never opens over the invite screen, and Android back from a cold invite link goes
// to the feed (the pending invite stays for the popup) instead of leaving the app.
test("invite screen: no intro popup over it, Android back stays in the app", () => {
  const i = readFileSync(new URL("../src/ui/chain/ChainIntro.tsx", import.meta.url), "utf8");
  assert.match(i, /member === undefined \|\| onInviteScreen\.current\) return;/);
  assert.match(i, /onInviteScreen\.current = pathname\.startsWith\('\/z\/'\)/);
  const z = readFileSync(new URL("../src/app/z/[code].tsx", import.meta.url), "utf8");
  assert.match(z, /addEventListener\('hardwareBackPress', \(\) => \{ goBack\(\); return true; \}\)/);
});

// CEO 2026-12-16: the pending invite is kept on the phone for 48 hours (closing the app, Android back, sign in).
test("pending invite: stored and restored for 48 hours", async () => {
  const { storeInvite, restoreInvite, PENDING_INVITE_MS } = await import("../src/lib/chain-intro.ts");
  const t0 = Date.UTC(2026, 11, 16, 10);
  const raw = storeInvite("abcd2345", t0);
  assert.equal(restoreInvite(raw, t0 + 3600e3), "ABCD2345");
  assert.equal(restoreInvite(raw, t0 + PENDING_INVITE_MS), null, "expired after 48 hours");
  assert.equal(storeInvite(null, t0), "", "taken or invalid: removed");
  assert.equal(restoreInvite("", t0), null);
  assert.equal(restoreInvite("{broken", t0), null);
  assert.equal(restoreInvite(JSON.stringify({ code: "<script>", at: t0 }), t0), null, "only invite codes");
  // The host wiring and the launches are covered end to end in tests/invite-offer.test.mjs.
});

// Mac test hook (R8g, R8n): promovote://dev-notify schedules a local race news notification in test builds only.
test("dev-notify is inert in store builds", async () => {
  const { testHeaders } = await import("../src/lib/test-device.ts");
  assert.equal(Object.keys(testHeaders(false, undefined)).length, 0, "store build: no test flag");
  const f = readFileSync(new URL("../src/app/dev-notify.tsx", import.meta.url), "utf8");
  assert.match(f, /if \(!IS_TEST_BUILD\) return;/);
  assert.match(f, /if \(!IS_TEST_BUILD\) return <Redirect href="\/" \/>;/);
  assert.match(f, /data: \{ url: '\/chain' \}/);
});

// Mac retest R9: (1) no network on a cold invite link is not "invite not found"; (2) privacy: a 401 anywhere clears
// the account at once (Profile header, score and calls of the previous account never stay).
test("R9: invite screen network error and 401 clears the account", async () => {
  const z = readFileSync(new URL("../src/app/z/[code].tsx", import.meta.url), "utf8");
  assert.match(z, /!inv && !gone \? \(/, "network error has its own state");
  assert.match(z, /\{t\('net_err_t'\)\}<\/Text><Text style=\{s\.p\}>\{t\('net_err_p'\)\}<\/Text><ArrowButton label=\{t\('retry'\)\}/);
  assert.match(z, /\) : !inv \? \(\s*<><Text style=\{s\.h1\}>\{t\('z_inv_missing'\)\}/, "not found only after a 4xx");
  const api = readFileSync(new URL("../src/lib/api.ts", import.meta.url), "utf8");
  assert.match(api, /if \(res\.status === 401 && cookie\) \{ try \{ onUnauthorized\?\.\(\); \}/);
  const um = readFileSync(new URL("../src/lib/use-me.ts", import.meta.url), "utf8");
  assert.match(um, /setUnauthorizedHandler\(\(\) => \{ if \(state\.me && !signingOut\) readAgain\(\); \}\);/);
  const { decideMe, chainOwnerInput } = await import("../src/lib/me-cache.ts");
  const out = decideMe({ ok: false, status: 401 }, { user: { id: "A" } }, true);
  assert.equal(out.me, null, "a 401 never keeps the stored account");
  assert.equal(out.store, "clear");
  assert.equal(chainOwnerInput(out), null, "chain copies cleared too");
  const me = readFileSync(new URL("../src/app/(tabs)/me.tsx", import.meta.url), "utf8");
  assert.match(me, /else if \(!me\) body = \(/, "no account: the guest card, nothing of the previous one");
  const i18n = readFileSync(new URL("../src/lib/i18n.ts", import.meta.url), "utf8");
  for (const k of ["net_err_t", "net_err_p", "retry"]) assert.equal((i18n.match(new RegExp(`\\b${k}: `, "g")) || []).length, 6, `${k} in 6 languages`);
});

// CEO 2026-12-16 (first read of real usage): the 1.2 event set, every name on the API allow list; one device id per run.
test("app events: names on the API allow list, screen and step mapping, one device id", async () => {
  const { NEW_EVENTS, screenEvent, platformEvent, onbStepEvent } = await import("../src/lib/app-events.ts");
  const api = readFileSync(new URL("../../../services/api/src/index.js", import.meta.url), "utf8");
  const list = api.slice(api.indexOf("const APP_EVENTS"), api.indexOf("]);", api.indexOf("const APP_EVENTS")));
  for (const n of [...NEW_EVENTS, "app_open", "sign_in_done", "onboarding_done", "first_call", "chain_invite_share"]) assert.match(list, new RegExp(`"${n}"`), n);
  assert.equal(screenEvent("/"), "tab_feed");
  assert.equal(screenEvent("/me"), "tab_profile");
  assert.equal(screenEvent("/z/ABCD2345"), "invite_view");
  assert.equal(screenEvent("/creator/x"), null);
  assert.equal(platformEvent("android"), "platform_android");
  assert.equal(onbStepEvent("basics"), "onb_step_basics");
  assert.equal(onbStepEvent("type"), null);
  const a = readFileSync(new URL("../src/lib/api.ts", import.meta.url), "utf8");
  assert.match(a, /if \(!devicePromise\) devicePromise = readDeviceId\(\)/, "concurrent first requests share one id");
  assert.match(a, /Device\.isDevice === false \|\| TEST_LAB\) \? \{ 'X-PromoVote-Test': '1' \} : \{\}/, "emulators are marked as tests");
  const o = readFileSync(new URL("../src/ui/Onboarding.tsx", import.meta.url), "utf8");
  assert.match(o, /handleState === 'error' \|\| handleState === 'stopped' \? t\('net_err_p'\)/, "a failed handle check is visible");
  assert.match(o, /api\.event\('onb_fail'\);/);
  assert.doesNotMatch(api, /like to discover/, "route A: the API error text too");
});

// Audit 2026-12-17 (75563e9): F1 call time limit, F2 handle retry backoff, F3 409 already_onboarded is success,
// F4 stale handle answers ignored and a format answer is not "taken".
test("audit 2026-12-17: time limit, handle check, profile create", async () => {
  const api = readFileSync(new URL("../src/lib/api.ts", import.meta.url), "utf8");
  assert.match(api, /export const CALL_TIMEOUT_MS = 10_000;/);
  assert.match(api, /const timer = setTimeout\(\(\) => ctrl\.abort\(\), CALL_TIMEOUT_MS\);/);
  assert.match(api, /signal: init\.signal \?\? ctrl\.signal,/);
  assert.match(api, /\} finally \{ clearTimeout\(timer\); \}/);
  const h = await import("../src/lib/handle-check.ts");
  assert.equal(h.handleStatus("ab", null), "idle");
  assert.equal(h.handleStatus("alice", null), "checking", "no answer yet: Next stays off");
  assert.equal(h.handleStatus("alice2", { for: "alice", state: "ok" }), "checking", "an old answer never counts");
  assert.equal(h.handleStatus("alice", { for: "alice", state: "ok" }), "ok");
  assert.equal(h.handleAnswer({ available: false, reason: "format" }), "format");
  assert.equal(h.handleAnswer({ available: false, reason: null }), "bad");
  assert.deepEqual([1, 2, 3, 4, 5].map(h.handleRetryDelay), [3000, 6000, 12000, 30000, null], "then Retry");
  assert.equal(h.onboardingDoneAnyway({ status: 409, code: "already_onboarded" }), true);
  assert.equal(h.onboardingDoneAnyway({ status: 409, code: "handle_unavailable" }), false);
  assert.equal(h.onboardingDoneAnyway(null), false);
  const o = readFileSync(new URL("../src/ui/Onboarding.tsx", import.meta.url), "utf8");
  assert.match(o, /return \(\) => \{ alive = false; clearTimeout\(id\); if \(again\) clearTimeout\(again\); \};/, "one timer, cleared on change");
  assert.match(o, /basics: !!name\.trim\(\) && handleLetsNext\(handleState\) && birthOk,/);
  assert.match(o, /handleState === 'stopped' \? <Button label=\{t\('retry'\)\}/);
  const i18n = readFileSync(new URL("../src/lib/i18n.ts", import.meta.url), "utf8");
  for (const k of ["handle_checking", "handle_format"]) assert.equal((i18n.match(new RegExp(`\\b${k}: `, "g")) || []).length, 6, k);
});

// Audit 2026-12-17 (105efce): M1 a network failure on Create keeps the form; L5 a new username resets the failure
// count; an account without a finished profile can still delete itself, sign out and see the legal pages (6 languages).
test("audit 2026-12-17 second pass: form kept offline, retry count per username, delete before the profile", () => {
  const o = readFileSync(new URL("../src/ui/Onboarding.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(o, /if \(!\(e instanceof ApiError\)\) onDone\(\);/, "no account read after a network failure");
  assert.match(o, /if \(failsFor\.current !== handle\) \{ failsFor\.current = handle; fails\.current = 0; \}/);
  const me = readFileSync(new URL("../src/app/(tabs)/me.tsx", import.meta.url), "utf8");
  assert.match(me, /\{me\?\.needsOnboarding && !offline \? \(\s*<View[^>]*>\s*<QuietAction label=\{t\('sign_out'\)\}[^\n]*\n\s*<QuietAction label=\{t\('delete_account'\)\} danger onPress=\{confirmDelete\} \/>/);
  assert.match(me, /\) : null\}\s*<LegalLinks \/>/, "legal links for everyone");
  const i18n = readFileSync(new URL("../src/lib/i18n.ts", import.meta.url), "utf8");
  for (const k of ["sign_out", "delete_account", "delete_q", "delete_done"]) assert.equal((i18n.match(new RegExp(`\\b${k}: `, "g")) || []).length, 6, k);
});
