// The outline of a torn ticket: rounded corners, two notches where the tear line meets the edge, and small bites along
// the side that was torn off. One shape for the call ticket in the feed, the stamp in the duel and the newest result.
// Pure (no React, no native modules) so node --test runs it (tests/ui-modern.test.mjs).

export type Side = 'top' | 'right' | 'bottom' | 'left';
export type TicketShape = {
  w: number; h: number;
  radius: number;
  /** The side that was torn off along its perforation; no bites without it. */
  torn?: Side;
  /** The tear line still on the ticket: across (y from the top) or down (x from the left), or none. */
  notch?: { across: boolean; at: number; r: number };
};

const SIDES: Side[] = ['top', 'right', 'bottom', 'left'];
const DIR = { top: [1, 0], right: [0, 1], bottom: [-1, 0], left: [0, -1] } as const;
/** A bite is a half circle this deep, one every PITCH points. */
const BITE = 3, PITCH = 12;
const n = (x: number) => Math.round(x * 100) / 100;

/** SVG path, clockwise from the top left. Empty until the size is known. */
export function ticketPath({ w, h, radius, torn, notch }: TicketShape): string {
  if (!(w > 0) || !(h > 0)) return '';
  const cap = Math.min(w, h) / 2;
  // The corners of the torn side are sharp.
  const corner = (a: Side, b: Side) => (a === torn || b === torn ? 0 : Math.min(radius, cap));
  const tl = corner('left', 'top');
  let d = `M${n(tl)} 0`;
  SIDES.forEach((side, i) => {
    const [dx, dy] = DIR[side], next = SIDES[(i + 1) % 4], [ex, ey] = DIR[next];
    const from = corner(SIDES[(i + 3) % 4], side), to = corner(side, next);
    const full = dx ? w : h, len = full - from - to;
    const line = (l: number) => { if (l > 0) d += `l${n(dx * l)} ${n(dy * l)}`; };
    const bite = (r: number) => { d += `a${n(r)} ${n(r)} 0 0 0 ${n(dx * 2 * r)} ${n(dy * 2 * r)}`; };
    if (side === torn) {
      const count = Math.max(1, Math.floor(len / PITCH)), step = len / count, r = Math.min(BITE, step / 3);
      for (let k = 0; k < count; k++) { line(step / 2 - r); bite(r); line(step / 2 - r); }
    } else if (notch && notch.across === !dx && notch.at > 0) {
      // Clockwise: the right and top sides run with the axis, the left and bottom ones against it.
      const at = (dx + dy > 0 ? notch.at : full - notch.at) - from;
      const r = notch.r;
      if (at > r && at < len - r) { line(at - r); bite(r); line(len - at - r); } else line(len);
    } else line(len);
    if (to > 0) d += `a${n(to)} ${n(to)} 0 0 1 ${n(to * (dx + ex))} ${n(to * (dy + ey))}`;
  });
  return `${d}z`;
}
