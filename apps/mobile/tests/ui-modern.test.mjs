// Run: node --test apps/mobile/tests/ui-modern.test.mjs
// The edge to edge look of the feed, the duel and the scout's results (release after 1.2.0): the torn ticket shape, the
// scrims that carry text on video, the one helper line, the score that counts up, and the rules the look must keep.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ticketPath } from "../src/lib/ticket-shape.ts";
import { countUp, newestTicket, resultKey, rightWord } from "../src/lib/result-hero.ts";
import { askHelper, duelText, headerHeight, infoShade, MAX_CUT, reelLayout, SHADE, sideFadeWidth, softEdge, videoBox } from "../src/lib/reel-layout.ts";

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

// Walks a path of M, l and a commands: the end point and how often it bit into the paper (sweep 0).
function walk(d) {
  let x = 0, y = 0, bites = 0, minX = 0, minY = 0, maxX = 0, maxY = 0;
  for (const [, c, args] of d.matchAll(/([Mla])([^Mlaz]*)/g)) {
    const v = args.trim().split(/\s+/).map(Number);
    assert.ok(v.every(Number.isFinite), d);
    if (c === "M") [x, y] = v; else if (c === "l") { x += v[0]; y += v[1]; } else { x += v[5]; y += v[6]; if (v[4] === 0) bites++; }
    minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  }
  return { x, y, bites, minX, minY, maxX, maxY };
}

test("the ticket outline closes, stays in its box and has bites only on the torn side and two notches", () => {
  for (const torn of [undefined, "top", "right", "bottom", "left"]) for (const across of [true, false]) {
    const w = 358, h = 128, d = ticketPath({ w, h, radius: 16, torn, notch: { across, at: 60, r: 8 } }), e = walk(d);
    const start = d.match(/^M([\d.]+)/)[1];
    assert.ok(Math.abs(e.x - start) < 0.5 && Math.abs(e.y) < 0.5, `${torn} ${across} ends at ${e.x} ${e.y}`);
    assert.ok(e.minX > -0.5 && e.minY > -0.5 && e.maxX < w + 0.5 && e.maxY < h + 0.5);
    const side = torn === "top" || torn === "bottom" ? w - 0 : h;
    if (!torn) assert.equal(e.bites, 2);
    else assert.ok(e.bites >= Math.floor((side - 32) / 12), String(e.bites));
  }
  assert.equal(ticketPath({ w: 0, h: 10, radius: 4 }), "", "not measured yet");
  assert.equal(walk(ticketPath({ w: 100, h: 40, radius: 8, notch: { across: true, at: 39, r: 8 } })).bites, 0, "no room for a notch");
});

// ---- contrast on video
const lum = (c) => { const f = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
/** The scrim over a white video, its worst case. */
const over = (a) => [5, 12, 30].map((v) => v * a + 255 * (1 - a));
const WHITE = [255, 255, 255], TEXT2 = [0xdc, 0xe3, 0xef], YELLOW = [0xff, 0xd6, 0x0a];

test("text on video reaches 4.5:1 and icons 3:1 even over a white picture", () => {
  for (const c of [WHITE, TEXT2, YELLOW]) assert.ok(ratio(c, over(SHADE.text)) >= 4.5, `${c} ${ratio(c, over(SHADE.text)).toFixed(2)}`);
  assert.ok(ratio(WHITE, over(SHADE.icons)) >= 4.5, "icons and the small save count");
});

test("the scrim under the creator lines has its stops in order and is dark at the first line", () => {
  for (const [up, icons, text] of [[96, 156, 134], [96, 134, 156], [56, 174, 70], [70, 130, 96], [48, 340, 280]]) {
    const { colors, locations: l } = infoShade({ up, icons, text });
    assert.equal(colors.length, 4);
    assert.ok(l[0] === 0 && l[0] < l[1] && l[1] < l[2] && l[2] < l[3] && l[3] === 1, l.join());
    const all = up + Math.max(icons, text);
    assert.ok(l[2] * all <= all - text, "full strength above the first line");
    assert.ok(l[1] * all <= up + 0.01, "the icons start on the scrim");
  }
});

// ---- header and video
test("the header and the video never overlap, at every width and text size", () => {
  for (let width = 320; width <= 430; width += 5) for (const fontScale of [0.85, 1, 1.15, 1.3, 1.6, 2, 3]) for (const inset of [0, 24, 47, 59]) for (const line of [0, 28, 44]) {
    const head = headerHeight({ inset, width, fontScale });
    assert.ok(head >= inset + 56, "segments and a 44 point row fit");
    for (const aspect of [9 / 16, 3 / 4, 1, 16 / 9, 0]) for (const frameH of [200, 445, 630]) {
      const box = videoBox(width, frameH, aspect), top = head + line + box.top;
      assert.ok(top >= head + line, `${width} ${fontScale} ${aspect}`);
      if (box.height > frameH) assert.deepEqual([box.top, box.left], [0, 0], "only the bottom is ever cut");
    }
  }
  // The frame really starts under the measured header, in the feed and in the creator player.
  assert.match(src("ui/PromoReel.tsx"), /<View style=\{\{ height, backgroundColor: D\.bg, paddingTop: topInset, paddingBottom: bottomInset \}\}>/);
  assert.match(src("app/(tabs)/index.tsx"), /topInset=\{headH\}/);
  assert.match(src("app/(tabs)/index.tsx"), /setHeadH\(Math\.round\(e\.nativeEvent\.layout\.height\)\)/);
  assert.match(src("app/play/[handle].tsx"), /topInset=\{insets\.top \+ 54\}/);
});

test("a tall video loses at most 20 percent of its height, or it shows whole and centered", () => {
  let whole = 0, wide = 0;
  for (let width = 320; width <= 430; width += 5) for (let screen = 568; screen <= 932; screen += 14) for (const fontScale of [1, 1.15, 1.3, 1.6, 2]) {
    // The frame as the feed builds it: header, tab bar and the two answers taken off.
    const head = headerHeight({ inset: 24, width, fontScale }), body = screen - head - 64;
    const L = reelLayout({ width, body, fontScale }), stub = 55 + (L.stacked ? 2 * L.keyMin + 6 : L.keyMin);
    const frame = Math.max(80, body - stub);
    for (const a of [9 / 16, 9 / 19.5, 4 / 5]) {
      const b = videoBox(width, frame, a);
      assert.ok(Math.abs(b.width / b.height - a) < 0.02, "never stretched");
      if (b.height > frame) { wide++; assert.ok((b.height - frame) / b.height <= MAX_CUT + 0.002 && b.width === width); }
      else if (b.width < width) { whole++; assert.ok(b.height === frame && b.top === 0 && Math.abs(2 * b.left + b.width - width) <= 1, "whole, centered, from the top"); }
    }
    // Landscape and square as before: as wide as the screen.
    for (const a of [1, 16 / 9]) assert.deepEqual([videoBox(width, frame, a).left, videoBox(width, frame, a).width], [0, width]);
  }
  assert.ok(whole > 0 && wide > 0, "both cases happen");
  assert.deepEqual(videoBox(390, 555, 9 / 16), { left: 0, top: 0, width: 390, height: 693 }, "19.9 percent");
  assert.equal(videoBox(390, 553, 9 / 16).height, 553, "20.2 percent");
});

test("the size of the video does not change when a call tears the ticket off", () => {
  assert.match(src("ui/PromoReel.tsx"), /if \(\(!torn \|\| beside\) && [^\n]*setRest\(\{ h, page: height, beside \}\);/);
  assert.match(src("ui/PromoReel.tsx"), /videoBox\(vidW, restH \|\|/);
});

test("duel: both halves start under the header, each video at its own top", () => {
  const d = src("ui/DuelView.tsx");
  assert.match(d, /paddingTop: topInset \+ HEADER/);
  assert.match(d, /: \{ position: 'absolute' as const, left: 0, top: 0, width, height: videoH \}/);
});

test("the sides of a whole video fade out without a step: layers from one edge that add up", () => {
  for (const [width, steps, max] of [[24, 16, 1], [26, 13, SHADE.icons]]) {
    const l = softEdge({ width, steps, max });
    assert.equal(l.length, steps);
    assert.equal(l.at(-1).width, width);
    // What shows in each step, from the edge inward: the layers that reach that far, on top of each other.
    const seen = l.map((_, i) => 1 - l.slice(i).reduce((a, x) => a * (1 - x.opacity), 1));
    assert.ok(seen[0] > max * 0.98 && seen[0] <= max && seen.at(-1) < 0.02, seen.join());
    for (let i = 1; i < steps; i++) assert.ok(seen[i - 1] > seen[i] && seen[i - 1] - seen[i] < 0.12, "always a small step down");
  }
  assert.equal(sideFadeWidth(286), 24);
  assert.equal((src("ui/VideoSides.tsx").match(/VideoView|useVideoPlayer/g) || []).length, 0, "no second player");
});

// ---- texts
test("the upload tip: the bottom fifth, in all 6 languages, in the app's own words", () => {
  const all = [...src("lib/i18n.ts").matchAll(/up_safe: "([^"]+)"/g)].map((m) => m[1]);
  assert.equal(all.length, 6);
  const words = [[/bottom fifth/, /buttons/], [/quinta parte de abajo/, /botones/], [/en alt beşte birine/, /butonlar/], [/quinto de baixo/, /botões/], [/unterste Fünftel/, /Buttons/], [/cinquième du bas/, /boutons/]];
  all.forEach((x, i) => { for (const w of words[i]) assert.match(x, w); assert.doesNotMatch(x, /[\u2013\u2014]/); assert.ok(x.length <= 110, x); });
  assert.match(src("app/upload.tsx"), /t\('up_rules'\)[^\n]*\n[^\n]*t\('up_safe'\)/, "right under the rules");
});

test("one helper line at a time: nothing to lose until the first call, then how long it takes", () => {
  assert.equal(askHelper({ room: true, firstCall: true }), "call_safe");
  assert.equal(askHelper({ room: true, firstCall: false }), "call_wait");
  assert.equal(askHelper({ room: false, firstCall: true }), null);
  const reel = src("ui/PromoReel.tsx");
  assert.match(reel, /!call && helper !== 'call_wait' \?/, "the other one is in the ... sheet");
  assert.match(reel, /!call && helper !== 'call_safe' \?/);
});

test("duel text: two title lines first, the creator's name steps back where both do not fit", () => {
  const at = (free, fontScale, button = 62) => duelText({ free, button, fontScale });
  assert.deepEqual(at(330, 1), { lines: 2, who: true, big: false });
  assert.deepEqual(at(200, 1), { lines: 2, who: true, big: false }, "320 x 568");
  assert.deepEqual(at(250, 2, 88), { lines: 2, who: true, big: true }, "390 x 844 at 200%");
  assert.deepEqual(at(190, 2, 88), { lines: 2, who: false, big: true });
  assert.deepEqual(at(140, 2, 88), { lines: 1, who: false, big: true });
});

// ---- results
const R = (o) => ({ outcome: "correct", points: 30, resolvedAt: "2027-01-19T09:07:00.000Z", promo: { id: "a" }, ...o });
test("the newest result is the ticket: a win with its points, anything else calm", () => {
  assert.equal(newestTicket([]), null);
  assert.deepEqual([newestTicket([R(), R({ points: 5 })]).win, newestTicket([R()]).points], [true, 30]);
  assert.deepEqual([newestTicket([R({ points: 0 })]).win, newestTicket([R({ points: 0 })]).points], [true, 0], "right beyond the first 7 of a day");
  for (const outcome of ["incorrect", "void"]) assert.deepEqual([newestTicket([R({ outcome, points: 0 })]).win, newestTicket([R({ outcome, points: 0 })]).points], [false, 0]);
  assert.notEqual(resultKey(R()), resultKey(R({ resolvedAt: "2027-01-20T09:07:00.000Z" })));
});

test("the score counts from before the new points to exactly the score, never past it", () => {
  assert.equal(countUp(180, 30, 0), 150);
  assert.equal(countUp(180, 30, 1), 180);
  assert.equal(countUp(180, 30, 2), 180);
  let last = 0;
  for (let p = 0; p <= 1.001; p += 0.05) { const n = countUp(180, 30, p); assert.ok(n >= last && n <= 180); last = n; }
  assert.equal(countUp(180, 0, 0.4), 180, "nothing gained: it stands still");
});

test("'Right call' without its number reads right in all 6 languages", () => {
  const all = [...src("lib/i18n.ts").matchAll(/outcome_right: "([^"]+)"/g)].map((m) => rightWord(m[1]));
  assert.deepEqual(all, ["Right call", "Acertaste", "Doğru tahmin", "Previsão certa", "Richtig!", "Bien vu !"]);
});

// ---- rules
test("duel: the whole half is the choice and says so, sound is its own button, nobody is told they lost", () => {
  const d = src("ui/DuelView.tsx");
  assert.match(d, /onPress=\{onPick\}[\s\S]{0,300}accessibilityLabel=\{`\$\{t\('d_pick'\)\}: \$\{promo\.creator\.name\}\. \$\{founder \? `\$\{founder\}\. ` : ''\}\$\{promo\.title\}`\}/);
  assert.match(d, /onPress=\{onSound\}[\s\S]{0,200}t\('sound_off'\) : t\('sound_on'\)/);
  assert.match(d, /sound: \{[^}]*width: 48, height: 48/);
  assert.equal((d.match(/styles\.pickBox/g) || []).length, 1, "one button for both halves, so they are equal");
  assert.match(d, /pickBox: \{[^}]*minHeight: 52/);
  assert.doesNotMatch(d, /Paper|torn=/, "a plain button and label, not a betting slip");
  assert.match(d, /pressed && styles\.pickDown/);
  assert.match(d, /setTimeout\(next, 1100\)/);
  assert.match(d, /api\.duel\(pair\[0\]\.id, pair\[1\]\.id, p\.id\)/);
  assert.doesNotMatch(d, /t\('[a-z_]*(lost|lose|loser)[a-z_]*'\)/);
});

test("motion stands still when the phone asks for less", () => {
  for (const f of ["ui/Ticket.tsx", "ui/PromoReel.tsx", "ui/DuelView.tsx", "ui/ScoutResults.tsx", "ui/Skeleton.tsx"]) assert.match(src(f), /useReducedMotion\(\)/, f);
});

test("the scout score keeps 'no cash value' next to it", () => {
  assert.match(src("app/(tabs)/me.tsx"), /t\('scout_score'\)\}<\/Text>\{`  ·  \$\{t\('score_note'\)\}`\}/);
});

// ---- Explore and Chain in the same look (owner's yes 2026-12-22, for 1.3.0)
test("Explore: pictures edge to edge, words with a line instead of boxes, the skeleton instead of a spinner", () => {
  const ex = src("app/(tabs)/explore.tsx");
  assert.match(ex, /colW = \(width - GAP \* \(count - 1\)\) \/ count;/);
  assert.doesNotMatch(ex, /ActivityIndicator|<Pill|borderWidth/);
  assert.match(ex, /word: \{ minHeight: 44, minWidth: 44/);
  // Link asChild takes one style object: a list crashed the whole screen on the web build.
  assert.match(ex, /<Pressable style=\{fontScale > 1\.15 \? styles\.storyBig : styles\.story\} accessibilityRole="link"/);
  assert.match(ex, /segBtn: \{ minHeight: 44/);
  assert.equal((ex.match(/accessibilityState=\{\{ selected: /g) || []).length, 2, "tabs and words say which one is picked");
});

test("Chain: sentence case, no fixed height around growing text, the invite button before the numbers", () => {
  const v = src("ui/chain/ChainViews.tsx"), c = src("app/(tabs)/chain.tsx");
  assert.doesNotMatch(v, /<Text[^\n]*\{up\(t\(/, "titles are written as in the texts, not in capitals");
  assert.match(v, /btn: \{ minHeight: 56/);
  const chain = v.slice(v.indexOf("export function ChainView("), v.indexOf("/* ---- 2 seats"));
  assert.ok(chain.indexOf("t('z_invite')") < chain.indexOf("tn('z_joined'"));
  assert.match(c, /tab: \{ minHeight: 44/);
  assert.match(c, /<View style=\{\[s\.tabLine, cur === i && s\.tabLineOn\]\} \/>/);
});

test("Chain seats: the free seat is one button, a ticket's stub goes under it with large text", () => {
  const v = src("ui/chain/ChainViews.tsx"), seats = v.slice(v.indexOf("/* ---- 2 seats"), v.indexOf("/* ---- 3 branch"));
  assert.match(seats, /<Pressable key=\{`f\$\{k\}`\} onPress=\{onInvite\} accessibilityRole="button"/);
  assert.match(seats, /<Paper down=\{beside\}/);
  assert.match(v, /tkAct: \{ minHeight: 56, minWidth: 64/);
});

// ---- the other screens in the same look (owner's yes 2026-12-22, for 1.3.0)
test("shared parts: fields and choices without frames, everything to tap at least 44 high", () => {
  const th = src("lib/theme.ts"), pill = src("ui/Pill.tsx"), sheet = src("ui/Sheet.tsx");
  assert.match(th, /export const field = \(\) => \(\{[^}]*minHeight: 52 \}\)/);
  assert.match(pill, /pill: \{ minHeight: 44, minWidth: 44/);
  assert.doesNotMatch(pill, /borderColor/);
  assert.match(sheet, /btn: \{ minHeight: 52/);
  for (const f of ["app/edit-profile.tsx", "app/upload.tsx", "app/perk.tsx", "app/sign-in.tsx", "ui/Onboarding.tsx"]) assert.match(src(f), /input: \{ \.\.\.field\(\)/, f);
  for (const f of ["app/edit-profile.tsx", "app/upload.tsx", "app/perk.tsx"]) assert.match(src(f), /cancelBox: \{ minHeight: 44/, f);
  assert.match(src("app/sign-in.tsx"), /legalLink: \{ minHeight: 44/);
});

test("results: the sheet shows the same ticket as the profile, yellow only for a right call with points", () => {
  const r = src("ui/ResultReveal.tsx");
  assert.match(r, /<ResultTicket ticket=\{\{ result: top, win: won && top\.points > 0, points: won \? top\.points : 0 \}\}/);
  assert.match(r, /t\('not_now'\)/, "it can always be closed");
});

test("errors never look empty: activity and the creator page use the shared error view with a way back", () => {
  assert.match(src("app/activity.tsx"), /error \? \(\s*<ErrorView onRetry=\{load\}/);
  const c = src("app/creator/[handle].tsx");
  assert.match(c, /if \(error\) return [^\n]*<ErrorView[^\n]*router\.back\(\)/);
});

test("a ticket as wide as its text keeps room for its icon on a phone", () => {
  assert.match(src("ui/Ticket.tsx"), /hug \? \{ flexShrink: 0 \}/);
});

test("links on the video: the touch area fits inside the ScrollView around them and is 44 high", () => {
  const p = src("ui/PromoReel.tsx");
  const slop = p.match(/LINK_SLOP = \{ top: (\d+), bottom: (\d+)/), pad = p.match(/infoPad: \{ paddingTop: (\d+), paddingBottom: (\d+)/), high = p.match(/ link: \{[^}]*minHeight: (\d+)/);
  assert.ok(+slop[1] <= +pad[1] && +slop[2] <= +pad[2]);
  assert.ok(+high[1] + +slop[1] + +slop[2] >= 44);
});

test("duel: the founder's own promos say so in both halves, and the line never steps back", () => {
  const d = src("ui/DuelView.tsx");
  assert.match(d, /founder = promo\.creator\.founderOwned \? t\('founder_made'\) : ''/);
  assert.match(d, /\{founder \? <Text style=\{styles\.founder\}/);
  const line = d.match(/\{founder \? <Text[^\n]*/)[0];
  assert.doesNotMatch(line, /numberOfLines|fit\./);
  assert.equal(duelText({ free: 150, button: 62, fontScale: 1 }).who, true);
  assert.equal(duelText({ free: 150, button: 62, fontScale: 1, note: 30 }).lines, 1, "the disclosure takes its room first");
  assert.equal(duelText({ free: 110, button: 62, fontScale: 2, note: 36 }).lines, 0, "no room for a line: none, not half of one");
});

test("the card after a call is a plain card too", () => {
  const f = src("ui/PromoReel.tsx"); assert.doesNotMatch(f, /<Paper|torn=/); assert.match(f, /<View style=\{\[styles\.slip, \{ backgroundColor: yes \? D\.lime : '#fff' \}\]\}>/);
});

test("the newest result is a plain card, and no ticket icon greets a new person", () => {
  const r = src("ui/ScoutResults.tsx");
  assert.doesNotMatch(r, /<Paper|torn=/); assert.match(r, /styles\.card, \{ backgroundColor: win \? C\.lime : C\.surface \}/);
  for (const f of ["app/sign-in.tsx", "ui/Onboarding.tsx"]) assert.doesNotMatch(src(f), /['"]ticket['"]/, f);
});

test("Portuguese and German name a call without the words sports betting uses", () => {
  const s = src("lib/i18n.ts"), dict = (l) => { const a = s.search(new RegExp(`^const ${l}\\b`, "m")); return s.slice(a, s.indexOf("\n};", a)); };
  assert.doesNotMatch(dict("pt"), /palpit|apost/i);
  // "tippe auf" and "Tippe" are the German words for touching the screen.
  assert.doesNotMatch(dict("de").replace(/\btippe (auf|bei)\b/gi, ""), /tipp|\bwett(e|en)\b/i);
});
