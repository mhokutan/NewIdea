// Run: node --test apps/mobile/tests/chain-draw.test.mjs (Node 22.18+ strips the TypeScript types itself)
import { test } from "node:test";
import assert from "node:assert/strict";
import { chainPath, sample, at, layout, spread, treeLayout, tierOf, short, bigSize } from "../src/lib/chain-draw.ts";

const D = (members, near, body = { count: 0, live: 0, wait: 0, fade: 0 }) => ({ members, near, you: { index: near.findIndex((x) => x.me) }, body });
const L = (n, state = "live") => Array.from({ length: n }, () => ({ state }));

test("the sampled path starts top right and has a sane length", () => {
  const s = sample(chainPath(390, 582));
  assert.ok(s.total > 700 && s.total < 1200, String(s.total));
  const p = at(s, 0);
  assert.ok(p.x > 250 && p.y < 0);
  assert.deepEqual(at(s, 1e9).x, s.pts.at(-1).x, "clamped at the end");
});

test("small chain: one link per member, my link marked, nothing summed", () => {
  const near = [...L(10), { state: "live", me: true }, ...L(5, "wait")];
  const l = layout(D(16, near), 390, 582);
  assert.equal(l.links.length, 16);
  assert.equal(l.links.filter((x) => x.small).length, 0);
  assert.equal(l.me?.me, true);
  assert.equal(l.summed, false);
});

test("links never pile up: 40 members on a small phone move the oldest into the body", () => {
  const near = [...L(19), { state: "live", me: true }, ...L(20)];
  const l = layout(D(40, near), 320, 306);
  const ends = l.links.filter((x, i, a) => i && Math.hypot(x.x - a[i - 1].x, x.y - a[i - 1].y) < 2);
  assert.equal(ends.length, 0, "no two links on the same spot");
  assert.ok(l.me, "my link stays");
});

test("big chain: body in small links with a unit from the list", () => {
  const l = layout(D(1000000, [{ state: "live", me: true }, ...L(11)], { count: 999988, live: 580000, wait: 300000, fade: 119988 }), 390, 582);
  assert.ok(l.summed);
  assert.ok([25000, 50000, 100000].includes(l.unit), String(l.unit));
  assert.ok(l.links.some((x) => x.small) && l.links.some((x) => x.state === "fade"));
});

test("new chain: one link and five empty seats", () => {
  const l = layout(D(1, [{ state: "wait", me: true }]), 390, 582);
  assert.equal(l.links.length, 1);
  assert.equal(l.empty.length, 5);
});

test("spread keeps the shares", () => {
  const s = spread(10, { count: 100, live: 50, wait: 30, fade: 20 });
  assert.equal(s.filter((x) => x === "fade").length, 2);
  assert.equal(s.filter((x) => x === "wait").length, 3);
});

test("tree: root at the bottom, children above, names fit or move below", () => {
  const n = (id, depth, status = "counted", live = true) => ({ id, name: id, depth, status, live });
  const t = { root: n("me", 0), nodes: [n("a", 1), n("b", 1, "pending", false), n("c", 2)], edges: [{ from: "me", to: "a" }, { from: "me", to: "b" }, { from: "a", to: "c" }] };
  const p = treeLayout(t, 390, 500), by = Object.fromEntries(p.map((x) => [x.id, x]));
  assert.ok(by.me.y > by.a.y && by.a.y > by.c.y);
  assert.equal(by.b.state, "wait");
  assert.equal(by.c.parent.id, "a");
});

test("tiers, short numbers and the big counter size", () => {
  assert.deepEqual(tierOf(37), { reached: 0, next: 100 });
  assert.equal(short(640000), "640K");
  assert.equal(short(1000000), "1M");
  assert.equal(bigSize("37", 390, 844), 132);
  assert.ok(bigSize("580,000", 390, 844) < 80);
});

// Mac mini test 2026-12-08, bug 7: in de, fr, pt, es the score text is taller and the links ran over it.
test("short chains keep out of the score text box", () => {
  const box = { right: 225, bottom: 262 };
  const inBox = (p) => p.x < box.right && p.y < box.bottom;
  for (const n of [1, 2, 4, 8, 12]) {
    const near = [{ state: "live", me: true }, ...L(n - 1, "wait")];
    const plain = layout(D(n, near), 375, 420), kept = layout(D(n, near), 375, 420, box);
    assert.equal([...kept.links, ...kept.empty].filter(inBox).length, 0, `${n} members`);
    assert.equal(kept.links.length, plain.links.length, "same links, only moved");
    assert.ok(kept.me, "my link is still drawn");
  }
  assert.ok([1, 2, 4, 8, 12].some((n) => { const l = layout(D(n, [{ state: "live", me: true }, ...L(n - 1)]), 375, 420); return l.links.some(inBox); }), "without the box some overlapped");
});

test("a long chain that fills the path is left as it was", () => {
  const near = [{ state: "live", me: true }, ...L(39)];
  const a = layout(D(40, near), 375, 420), b = layout(D(40, near), 375, 420, { right: 225, bottom: 262 });
  assert.equal(b.links.length, a.links.length);
});
