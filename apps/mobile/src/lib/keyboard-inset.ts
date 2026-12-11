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

/** Extra bottom room for the scroll content while the keyboard is up (Android only; iOS adds a native inset). */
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
 * pushing the focused field out of the top: at least `minVisible` points of the field (all of a one line field) stay
 * in view. All positions are relative to the top of the scroll view (so a sheet offset cancels out); `visible` is the
 * height of the scroll view that the keyboard leaves free. 0 when nothing needs to move.
 */
export function revealDelta(o: { anchorBottom: number; inputTop: number; inputBottom: number; visible: number; margin?: number; minVisible?: number }): number {
  const margin = o.margin ?? 12, minVisible = o.minVisible ?? 48;
  if (![o.anchorBottom, o.inputTop, o.inputBottom, o.visible].every(num)) return 0;
  const need = o.anchorBottom + margin - o.visible;
  if (need <= 0) return 0;
  // The field's lower part must stay in view: its bottom may rise to margin + minVisible (its top for a short field).
  const keepTop = Math.max(o.inputTop, o.inputBottom - minVisible);
  return Math.max(0, Math.round(Math.min(need, keepTop - margin)));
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
