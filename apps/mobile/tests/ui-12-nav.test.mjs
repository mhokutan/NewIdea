// Run: node --test apps/mobile/tests/ui-12-nav.test.mjs
// UI 1.2 owner decisions of 2026-12-14: four tabs (Feed, Explore, Chain, Profile), Duel as a link on the feed, the chain
// screen as a tab with three segments (My chain, Invites, Race), the race bars.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { barShare, CHAIN_SEGMENTS, startTarget } from "../src/lib/chain-pager.ts";
import { chainHref } from "../src/lib/chain-intro.ts";

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
const has = (p) => existsSync(new URL(`../src/${p}`, import.meta.url));

// ---- navigation
test("four tabs in order: Feed, Explore, Chain, Profile; labels always shown on Android", () => {
  const l = src("app/(tabs)/_layout.tsx");
  const names = [...l.matchAll(/<NativeTabs\.Trigger name="(\w+)">/g)].map((m) => m[1]);
  assert.deepEqual(names, ["index", "explore", "chain", "me"]);
  assert.match(l, /labelVisibilityMode="labeled"/, "PV-20");
  assert.match(l, /t\('tab_chain'\)/);
});

test("Duel left the tab bar but keeps its own /duel route", () => {
  assert.equal(has("app/(tabs)/duel.tsx"), false);
  assert.equal(has("app/duel.tsx"), true);
  assert.match(src("app/duel.tsx"), /<DuelView /);
  assert.match(src("app/duel.tsx"), /accessibilityLabel=\{t\('back'\)\}/, "a way back from the standalone screen");
  assert.match(src("app/_layout.tsx"), /<Stack\.Screen name="duel" \/>/);
});

test("the feed has a small Duel text link with an arrow icon, at least 44 high", () => {
  // Since the ticket design the link sits in the feed header (ui/FeedHeader), on every list.
  assert.match(src("app/(tabs)/index.tsx"), /<FeedHeader /);
  const f = src("ui/FeedHeader.tsx");
  assert.match(f, /router\.push\('\/duel'\)[^\n]*accessibilityRole="link"/);
  assert.match(f, /t\('d_title'\)[\s\S]{0,120}<Icon name="link"/);
  assert.match(f, /duel: \{[^}]*minHeight: 44/);
});

test("the chain is a tab and every old link still reaches it", () => {
  assert.equal(has("app/chain.tsx"), false, "one /chain route only");
  assert.equal(has("app/(tabs)/chain.tsx"), true);
  assert.doesNotMatch(src("app/_layout.tsx"), /<Stack\.Screen name="chain"/);
  assert.equal(chainHref(false), "/chain", "intro popup, strip, drop end card, profile card");
  assert.equal(chainHref(true), "/sign-in");
  assert.match(src("app/z/[code].tsx"), /toChainTab\(\{ fromLinkScreen: true \}\)/, "invite accepted: to the Chain tab without a second tabs navigator (audit P2)");
  assert.match(src("app/z/[code].tsx"), /import \{ goBack(, toChainTab)?(, toProfileTab)? \} from '@\/ui\/chain\/nav'/);
  assert.match(src("app/_layout.tsx"), /toChainTab\(\)/, "race news notification (re-audit F2)");
});

test("PV-2: a guest on the Chain tab gets the guest view, never the name field", () => {
  const c = src("app/(tabs)/chain.tsx");
  assert.match(c, /const mode: Mode = guest \? 'signin' : loadMode;/);
  assert.match(c, /<StateView kind="guest">/);
});

// ---- chain segments
test("three segments: My chain, Invites, Race, picked at the top", () => {
  assert.deepEqual([...CHAIN_SEGMENTS], ["z_seg_mine", "z_seg_invites", "z_seg_race"]);
  const c = src("app/(tabs)/chain.tsx");
  assert.match(c, /\(showTabs \? \[0, 1, 2\] : \[0\]\)\.map/);
  assert.ok(c.indexOf('accessibilityRole="tablist"') < c.indexOf("\n      <ScrollView"), "segments above the pager");
  assert.match(c, /detail === 'branch' \? <BranchView/);
  assert.match(c, /detail === 'climb' \? <ClimbView/);
});

test("old ?v= page numbers and names open the same content", () => {
  assert.deepEqual(startTarget("0"), { page: 0, detail: null });
  assert.deepEqual(startTarget("1"), { page: 1, detail: null });
  assert.deepEqual(startTarget("2"), { page: 0, detail: "branch" });
  assert.deepEqual(startTarget("3"), { page: 2, detail: null });
  assert.deepEqual(startTarget("4"), { page: 0, detail: "climb" });
  assert.deepEqual(startTarget("race"), { page: 2, detail: null });
  assert.deepEqual(startTarget("invites"), { page: 1, detail: null });
  for (const bad of [undefined, null, "", "9", "-1", "../x"]) assert.deepEqual(startTarget(bad), { page: 0, detail: null }, String(bad));
});

test("My chain: live links with the season goal together, the badge line its own sentence, rows to Branch and Climb", () => {
  const v = src("ui/chain/ChainViews.tsx");
  assert.match(v, /t\('z_season_goal'\)[\s\S]{0,200}\{fmt\(live\)\} \/ \{fmt\(goal\)\}/);
  assert.match(v, /<Text style=\{st\.badgeLine\}>\{badge\}<\/Text>/);
  assert.match(v, /onOpen\('branch'\)/);
  assert.match(v, /onOpen\('climb'\)/);
  assert.doesNotMatch(v, /z_to_mark/, "no longer glued to the live links line");
});

test("race bars follow the leader, never NaN", () => {
  assert.equal(barShare(52, [52, 37, 29]), 1);
  assert.equal(barShare(37, [52, 37, 29]), 37 / 52);
  assert.equal(barShare(0, [0, 0]), 0);
  assert.equal(barShare(5, []), 0);
  assert.equal(barShare(NaN, [3]), 0);
});

test("race: own row yellow with You, server order kept, honest empty state", () => {
  const v = src("ui/chain/ChainViews.tsx");
  const race = v.slice(v.indexOf("export function RaceView"), v.indexOf("/* ---- 5 climb"));
  assert.doesNotMatch(race, /\.sort\(/, "ties keep the server's order");
  assert.match(race, /me \? ` · \$\{t\('z_you'\)\}` : ''/);
  assert.match(race, /me \? Z\.accent : Z\.muted/);
  assert.match(race, /barShare\(val\(c\), all\)/);
  assert.match(race, /t\('z_race_empty'\)/);
  assert.doesNotMatch(race, /sample|fake|demo/i);
});

// ---- texts
const I18N = src("lib/i18n.ts");
const blocks = I18N.split(/^const (?:en|es|tr|pt|de|fr)\b/m).slice(1);
const val = (b, k) => (b.match(new RegExp(`\\b${k}: "([^"]+)"`)) || [])[1];
test("new navigation and chain texts exist in all 6 languages with their placeholders", () => {
  for (const k of ["tab_chain", "z_seg_mine", "z_seg_invites", "z_seg_race", "z_season_goal", "z_badge_left", "z_race_scale", "z_race_empty"]) {
    const ph = ((val(blocks[0], k) || "").match(/\{\w+\}/g) || []).sort().join();
    for (const b of blocks) {
      const v = val(b, k);
      assert.ok(v, k);
      assert.equal((v.match(/\{\w+\}/g) || []).sort().join(), ph, k);
      assert.doesNotMatch(v, /[–—]/, k);
    }
  }
  assert.equal(val(blocks[2], "z_seg_mine"), "Zincirim");
  assert.equal(val(blocks[2], "z_seg_invites"), "Davetler");
});

test("no chain yet: the same centered layout as the guest view, inside the unchanged keyboard container", () => {
  const v = src("ui/chain/ChainViews.tsx");
  assert.match(v, /if \(kind === 'guest' \|\| kind === 'none'\) \{/);
  assert.match(v, /justifyContent: 'center', paddingBottom: insets\.bottom \+ 16/, "bottom safe area");
  const c = src("app/(tabs)/chain.tsx");
  assert.match(c, /if \(mode === 'none'\) return \(\n\s*<KeyboardSafeScroll style=\{s\.fill\} contentContainerStyle=\{\{ flexGrow: 1 \}\}>\n\s*<StateView kind="none">\n\s*<KeyboardGroup style=\{\{ gap: 12 \}\}>/,
    "field and button stay together in the keyboard group");
});
