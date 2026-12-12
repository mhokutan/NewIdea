// Keyboard math for the shared form container (ui/KeyboardSafe.tsx). No React, no native modules, so node --test runs
// it (apps/mobile/tests/mac-test-5.test.mjs). Mac mini test 5 (2026-12-11): on small phones the keyboard covered the
// sign in "Send code", the chain name field and the feedback "Send". Values are in points (dp on Android).

export type KbFrame = { screenY?: number; height?: number };
export type Rect = { x: number; y: number; width: number; height: number };

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/**
 * Top edge of the keyboard in window coordinates, or null when no keyboard covers the screen.
 * iOS: screenY as given; a frame at or below the bottom (hardware keyboard, the frame change of a dismissal) is none.
 * Android: with edge to edge the window is not resized and the reported height may leave out the navigation bar, so
 * the higher (smaller) of screenY and screen minus height wins: covering a little too much only scrolls a little further.
 */
export function keyboardTop(frame: KbFrame | null | undefined, screenHeight: number, ios: boolean): number | null {
  if (!frame || !(screenHeight > 0)) return null;
  const h = num(frame.height) && frame.height > 0 ? frame.height : 0;
  const y = num(frame.screenY) && frame.screenY > 0 ? frame.screenY : Infinity;
  if (ios) return h > 0 && y < screenHeight ? y : null;
  if (!h && y === Infinity) return null;
  const top = Math.max(0, Math.min(screenHeight, Math.min(y, h ? screenHeight - h : Infinity)));
  return top < screenHeight ? top : null;
}

/** Extra bottom room for the scroll content while the keyboard is up, from the screen bottom (Android, edge to edge). */
export function bottomPad(top: number | null, screenHeight: number): number {
  if (top === null || !(screenHeight > 0)) return 0;
  return Math.max(0, Math.round(screenHeight - top));
}

/**
 * How much of the scroll view the keyboard covers. A page sheet (iOS modal) ends at the bottom of the screen, but its
 * views may be measured from the top of the sheet, not of the screen; so in a sheet the scroll view's bottom is taken
 * as the window bottom, which makes the cover the keyboard height whatever the sheet offset is.
 */
export function coveredBy(o: { viewBottom: number; windowHeight: number; keyboardTop: number | null; sheet: boolean }): number {
  if (o.keyboardTop === null || !num(o.keyboardTop)) return 0;
  const bottom = o.sheet ? o.windowHeight : o.viewBottom;
  return num(bottom) ? Math.max(0, bottom - o.keyboardTop) : 0;
}

/**
 * How far to scroll down so the anchor (the field and its action button) ends `margin` above the keyboard, without
 * pushing the top of the focused field out of the scroll view. All positions are relative to the top of the scroll
 * view (so a sheet offset cancels out); `visible` is the height of the scroll view that the keyboard leaves free.
 * 0 when nothing needs to move.
 *
 * The top of the field stays at least `margin` inside the view (Mac mini test 6, small Android feedback): a scroll that
 * moves the focused field's top above the view is undone by Android's ScrollView, which scrolls a focused child whose
 * top is out of view back to its top edge (ReactScrollView keeps the platform's focus scrolling), so "Send" ended under
 * the keyboard again. A group must therefore fit in the free space from the field down (tests/mac-test-6 guards the
 * groups). Only a field taller than the free space itself may leave its top: then its lower part (where the caret is)
 * keeps `minVisible` points in view.
 */
export function revealDelta(o: { anchorBottom: number; inputTop: number; inputBottom: number; visible: number; margin?: number; minVisible?: number }): number {
  const margin = o.margin ?? 12, minVisible = o.minVisible ?? 48;
  if (![o.anchorBottom, o.inputTop, o.inputBottom, o.visible].every(num)) return 0;
  const need = o.anchorBottom + margin - o.visible;
  if (need <= 0) return 0;
  const tall = o.inputBottom - o.inputTop + 2 * margin > o.visible;
  const keepTop = tall ? Math.max(o.inputTop, o.inputBottom - minVisible) : o.inputTop;
  return Math.max(0, Math.round(Math.min(need, keepTop - margin)));
}

/** Does a group fit above the keyboard with its field's top in view? (height from the field's top to the group's bottom) */
export function groupFits(fieldTopToGroupBottom: number, visible: number, margin = 12): boolean {
  return num(fieldTopToGroupBottom) && num(visible) && fieldTopToGroupBottom + 2 * margin <= visible;
}

/** The group (field plus its button) that holds the focused field, or null: then the field itself is the anchor. */
export function groupFor(input: Rect, groups: Rect[]): Rect | null {
  const cx = input.x + input.width / 2;
  let best: Rect | null = null;
  for (const g of groups) {
    if (!(g.width > 0) || !(g.height > 0)) continue;
    const inside = cx >= g.x && cx <= g.x + g.width && input.y >= g.y - 0.5 && input.y + input.height <= g.y + g.height + 0.5;
    if (inside && (!best || g.height < best.height)) best = g; // the tightest group wins when groups nest
  }
  return best;
}

/**
 * The whole decision for the current keyboard frame from ONE measurement snapshot (window coordinates), so the answer
 * does not depend on which event came first (Mac mini test 7, KOK-NEDEN.md):
 * * `pad`: the bottom padding that makes room for the keyboard. iOS: the part of the scroll view the keyboard covers
 *   (a page sheet counts from the screen bottom); Android (edge to edge, the window is not resized): screen minus top.
 * * `scroll`: an absolute content offset (the scroll view's top minus the content container's top is the offset in this
 *   same snapshot), or null when the field and its group are already above the keyboard. Scrolling there and measuring
 *   again gives null: a fixed point.
 */
export function revealPlan(o: {
  view: Rect; content: Rect; input: Rect; group: Rect | null;
  keyboardTop: number | null; windowHeight: number; screenHeight: number; sheet: boolean; android: boolean;
  margin?: number;
}): { pad: number; scroll: number | null } {
  const { view, content, input, group } = o;
  if (o.keyboardTop === null) return { pad: 0, scroll: null };
  const covered = coveredBy({ viewBottom: view.y + view.height, windowHeight: o.windowHeight, keyboardTop: o.keyboardTop, sheet: o.sheet });
  const pad = o.android ? bottomPad(o.keyboardTop, o.screenHeight) : Math.max(0, Math.round(covered));
  const offset = view.y - content.y;
  const d = revealDelta({
    anchorBottom: (group ? group.y + group.height : input.y + input.height) - view.y,
    inputTop: input.y - view.y, inputBottom: input.y + input.height - view.y,
    visible: view.height - covered, margin: o.margin,
  });
  return { pad, scroll: d >= 1 && num(offset) ? Math.max(0, Math.round(offset + d)) : null };
}
