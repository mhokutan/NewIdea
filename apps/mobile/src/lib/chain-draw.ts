// Chain race drawing math (direction 1 "Scoreboard", founder pick 2026-12-08). Pure functions, no React: the same
// rules as the web preview (web/landing/public/zincir.js) and the design studio handoff (TESLIM.md section 6).
// react-native-svg has no getPointAtLength, so the curve is sampled here into a polyline with lengths.

export type LinkState = 'live' | 'wait' | 'fade';
export type Drawing = {
  members: number;
  near: { state: LinkState; me?: boolean }[];
  you: { index: number };
  body: { count: number; live: number; wait: number; fade: number };
};
export type Pt = { x: number; y: number };
export type Placed = { x: number; y: number; ang: number; i: number; state: LinkState; me: boolean; small: boolean };

type Seg = [Pt, Pt, Pt, Pt]; // cubic: start, c1, c2, end

// The path: from the top right, an S down to the bottom right. On a short stage (under 330 px, small phones) a curve
// that stays on the right and leaves at the bottom middle, so it never runs under the score block or the rank.
export function chainPath(W: number, H: number): Seg[] {
  const P = (x: number, y: number): Pt => ({ x: W * x, y: H * y });
  if (H < 330) {
    const a = { x: W * 0.72, y: -10 }, c1 = P(0.99, 0.18), c2 = P(0.99, 0.45), b = P(0.8, 0.6);
    const s2 = P(0.4, 0.8), e = P(0.5, 1.04), r1 = { x: 2 * b.x - c2.x, y: 2 * b.y - c2.y };
    return [[a, c1, c2, b], [b, r1, s2, e]];
  }
  const a = { x: W * 0.66, y: -10 }, c1 = P(0.97, 0.1), c2 = P(0.99, 0.34), b = P(0.7, 0.44);
  const s1 = P(0.28, 0.58), m = P(0.36, 0.76), s2 = P(0.7, 0.93), e = P(0.93, 0.82);
  const r1 = { x: 2 * b.x - c2.x, y: 2 * b.y - c2.y }, r2 = { x: 2 * m.x - s1.x, y: 2 * m.y - s1.y };
  return [[a, c1, c2, b], [b, r1, s1, m], [m, r2, s2, e]];
}
// SVG path data for the same curve (for drawing a guide or tests).
export function pathData(segs: Seg[]): string {
  return segs.map((s, i) => `${i ? '' : `M ${s[0].x} ${s[0].y} `}C ${s[1].x} ${s[1].y}, ${s[2].x} ${s[2].y}, ${s[3].x} ${s[3].y}`).join(' ');
}

export type Sampled = { pts: Pt[]; len: number[]; total: number };
export function sample(segs: Seg[], perSeg = 120): Sampled {
  const pts: Pt[] = [], len: number[] = [];
  let total = 0;
  for (const [p0, p1, p2, p3] of segs) {
    for (let k = pts.length ? 1 : 0; k <= perSeg; k++) {
      const t = k / perSeg, u = 1 - t;
      const p = {
        x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
        y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
      };
      if (pts.length) total += Math.hypot(p.x - pts[pts.length - 1].x, p.y - pts[pts.length - 1].y);
      pts.push(p); len.push(total);
    }
  }
  return { pts, len, total };
}
// Point and angle (degrees) at a length along the sampled path; clamped to the ends like getPointAtLength.
export function at(s: Sampled, l: number): { x: number; y: number; ang: number } {
  const L = Math.max(0, Math.min(s.total, l));
  let lo = 0, hi = s.len.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (s.len[mid] < L) lo = mid; else hi = mid; }
  const a = s.pts[lo], b = s.pts[hi], f = s.len[hi] === s.len[lo] ? 0 : (L - s.len[lo]) / (s.len[hi] - s.len[lo]);
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, ang: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI };
}

export const UNITS = [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 500000];
const STEP = 21, SMALL = 9.5;

// Spread the body states over its links evenly (every fifth link faded when a fifth of the body is).
export function spread(n: number, b: Drawing['body']): LinkState[] {
  const out: [number, LinkState][] = [];
  for (const k of ['live', 'wait', 'fade'] as const) {
    const c = Math.round((n * (b[k] || 0)) / Math.max(1, b.count));
    for (let j = 0; j < c; j++) out.push([(j + 0.5) / c, k]);
  }
  out.sort((x, y) => x[0] - y[0]);
  return Array.from({ length: n }, (_, i) => out[i]?.[1] || 'live');
}

export type Layout = { links: Placed[]; empty: Placed[]; me: Placed | null; end: { x: number; y: number; ang: number; i: number }; unit: number; summed: boolean };
// Where every link goes. `near` is one link per member; what does not fit one to one moves into the body (oldest
// first, never my own link); the body is drawn full size while it fits, else in small links of `unit` members.
// A new chain (one member) gets five dashed empty seat links after it.
// A box in the top left (the score text) that the links should stay out of: x < right and y < bottom.
export type Avoid = { right: number; bottom: number };
// Move the run of links [l, l + need] off the part of the path that runs through the box: after it when there is
// room, else before it, else leave it (a long chain fills the whole path). Mac mini test 2026-12-08, bug 7.
export function avoidBox(s: Sampled, l: number, need: number, box: Avoid | null | undefined): number {
  if (!box || box.right <= 0 || box.bottom <= 0) return l;
  let enter = -1, exit = -1;
  for (let k = 0; k < s.pts.length; k++) {
    const p = s.pts[k], inside = p.x < box.right + 14 && p.y < box.bottom + 14 && p.y > -14;
    if (inside) { if (enter < 0) enter = s.len[k]; exit = s.len[k]; } else if (enter >= 0) break;
  }
  if (enter < 0) return l;
  const span = Math.max(0, need - STEP), lo = enter - 12, hi = exit + 12;
  if (l + span <= lo || l >= hi) return l;
  const after = s.total - 20 - hi - span;
  if (after >= 0) return hi + Math.min(after / 2, 3 * STEP);
  if (lo - 8 >= span) return Math.max(8, lo - span - Math.min((lo - 8 - span) / 2, 3 * STEP));
  return l;
}

export function layout(d0: Drawing, W: number, H: number, avoid?: Avoid | null): Layout {
  const s = sample(chainPath(W, H)), len = s.total;
  const d: Drawing = { ...d0, near: d0.near.slice(), body: { ...d0.body } };
  const empties = d.members === 1 ? 5 : 0;
  const cap = Math.floor((len - 30) / STEP) - empties;
  while (d.near.length > Math.max(3, cap - (d.body.count || d.near.length > cap ? 5 : 0))) {
    const k = d.near[0].me ? 1 : 0, [x] = d.near.splice(k, 1);
    d.body.count++; d.body[x.state] = (d.body[x.state] || 0) + 1;
  }
  const full = (d.body.count + d.near.length + empties) * STEP <= len - 30;
  let unit = 1, nb = 0;
  if (d.body.count && !full) {
    const room = Math.max(40, len - 30 - d.near.length * STEP);
    unit = UNITS.find((u) => Math.ceil(d.body.count / u) * SMALL <= room) || UNITS[UNITS.length - 1];
    nb = Math.ceil(d.body.count / unit);
  }
  const need = full ? (d.body.count + d.near.length + empties) * STEP : nb * SMALL + (d.near.length + empties) * STEP;
  let l = avoidBox(s, Math.max(8, Math.min(len * 0.45, (len - need) / 2)), need, avoid);
  const links: Placed[] = [];
  let i = 0;
  if (full) for (const st of spread(d.body.count, d.body)) { links.push({ ...at(s, l), i: i++, state: st, me: false, small: false }); l += STEP; }
  else {
    for (const st of spread(nb, d.body)) { links.push({ ...at(s, l), i: Math.round(l / SMALL), state: st, me: false, small: true }); l += SMALL; }
    if (nb) l += STEP - SMALL;
  }
  let me: Placed | null = null, last = -1;
  for (const it of d.near) {
    const p: Placed = { ...at(s, l), i: full ? i++ : i++, state: it.state, me: !!it.me, small: false };
    links.push(p); if (p.me) me = p; last = l; l += STEP;
  }
  const empty: Placed[] = [];
  for (let k = 0; k < empties; k++) { empty.push({ ...at(s, l), i: i++, state: 'fade', me: false, small: false }); l += STEP; }
  const e = at(s, last >= 0 ? last + STEP : l);
  return { links, empty, me, end: { ...e, i }, unit, summed: nb > 0 && !full && unit > 1 };
}

// Branch tree: me at the bottom, everyone below me growing upwards. Up to `maxDepth` levels and `maxNodes` people;
// leaves spread evenly, parents sit over their children. `label` says whether a name fits beside the node.
export type TreeNode = { id: string; name: string; depth: number; status: string; live: boolean; lastCallAt?: string | null };
export type TreeIn = { root: TreeNode; nodes: TreeNode[]; edges: { from: string; to: string }[] };
export type PlacedNode = TreeNode & { x: number; y: number; parent: PlacedNode | null; kids: PlacedNode[]; label: boolean; state: LinkState };
export function treeLayout(t: TreeIn, W: number, H: number, maxDepth = 3, maxNodes = 24): PlacedNode[] {
  const st = (n: TreeNode): LinkState => (n.status === 'counted' ? (n.live ? 'live' : 'fade') : n.status === 'review' ? 'fade' : 'wait');
  const mk = (n: TreeNode): PlacedNode => ({ ...n, x: 0, y: 0, parent: null, kids: [], label: true, state: st(n) });
  const root = mk(t.root), by = new Map<string, PlacedNode>([[root.id, root]]);
  let shown = 0;
  for (const n of t.nodes) { if (n.depth > maxDepth || shown >= maxNodes) continue; by.set(n.id, mk(n)); shown++; }
  for (const e of t.edges) { const p = by.get(e.from), k = by.get(e.to); if (p && k && k !== root) { k.parent = p; p.kids.push(k); } }
  const leaves = (n: PlacedNode): number => (n.kids.length ? n.kids.reduce((a, c) => a + leaves(c), 0) : 1);
  const depth = (n: PlacedNode): number => 1 + (n.kids.length ? Math.max(...n.kids.map(depth)) : 0);
  const NL = leaves(root), D = depth(root);
  let leaf = 0;
  const place = (n: PlacedNode, d: number) => {
    n.y = H - 46 - (D > 1 ? d * ((H - 70) / (D - 1)) : 0);
    if (n.kids.length) { n.kids.forEach((c) => place(c, d + 1)); n.x = (n.kids[0].x + n.kids[n.kids.length - 1].x) / 2; }
    else n.x = NL > 1 ? 26 + leaf++ * ((W - 96) / (NL - 1)) : W / 2;
  };
  place(root, 0);
  const all: PlacedNode[] = [], rows = new Map<number, PlacedNode[]>();
  const walk = (n: PlacedNode, d: number) => { all.push(n); (rows.get(d) || rows.set(d, []).get(d)!).push(n); n.kids.forEach((c) => walk(c, d + 1)); };
  walk(root, 0);
  for (const row of rows.values()) {
    row.sort((a, b) => a.x - b.x);
    row.forEach((n, i) => { const right = n.x > W - 70; n.label = right ? !row[i - 1] || n.x - row[i - 1].x >= 70 : !row[i + 1] || row[i + 1].x - n.x >= 70; });
  }
  return all;
}

export const TIERS = [100, 1000, 10000, 100000, 1000000];
export const tierOf = (live: number) => ({ reached: TIERS.filter((t) => live >= t).pop() || 0, next: TIERS.find((t) => live < t) || null });
// Short form for small numbers in a row (640K, 1.2M); the big counter keeps every digit.
export const short = (n: number, locale = 'en-US') => (n >= 1e6 ? `${+(n / 1e6).toFixed(n < 1e7 ? 1 : 0)}M` : n >= 1e5 ? `${Math.round(n / 1e3)}K` : n.toLocaleString(locale));
// Big counter size: 132, smaller as the number gets longer (studio handoff section 2).
// 0.62: a bold Instrument Sans digit is about 0.62 em wide (Big Shoulders, before UI 1.2, was 0.47).
export const bigSize = (text: string, W: number, H: number) => Math.round(Math.min(H < 600 ? 84 : W <= 340 ? 104 : 132, (W * 0.56) / (text.length * 0.62)));
