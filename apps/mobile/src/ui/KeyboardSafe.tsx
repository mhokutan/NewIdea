// The one container for every screen with a text field (Mac mini test 5, 2026-12-11: on iPhone SE and small Android
// the keyboard covered the sign in "Send code", the chain name field and the feedback "Send"). A guard test
// (tests/mac-test-5.test.mjs) fails when a file with a TextInput does not use it, or uses KeyboardAvoidingView.
//
// How it works (round 8, after Mac mini test 7: docs/review/2026-12-mac-test-zincir-7/KOK-NEDEN.md):
// * One owner on both platforms. iOS: automaticallyAdjustKeyboardInsets is OFF (UIKit moved the same offset as we did,
//   at its own moment, and our target was relative to a JS copy of that offset). The keyboard cover is added as bottom
//   padding to the scroll content, on Android too (edge to edge: adjustResize does not shrink the window).
// * The keyboard state is only the current frame (lib/keyboard-seq): every show and frame change event sets it, only a
//   hide event clears it. Whether the focused field is ours is asked in every run, so a focus that the JS side learns
//   after the keyboard events (fresh process) is picked up by the focus poll.
// * A run measures one snapshot (scroll view, content container, focused field, KeyboardGroups) and gets the padding
//   and an absolute scroll target from it (lib/keyboard-inset revealPlan): same snapshot, same answer, so the order of
//   events does not matter. It runs again on every keyboard frame, on the view's own layout, on content size and group
//   layout changes, on a focus move, and once more after things settle, until two checks in a row need nothing.
// * The field's top never leaves the view (Android scrolls it back), so a group must fit between the field's top and
//   the keyboard. Positions are taken relative to the scroll view, so a sheet offset cancels out; `sheet` marks a screen
//   shown as an iOS page sheet, whose bottom is the screen bottom. A tap outside a field closes the keyboard
//   (keyboardShouldPersistTaps "handled"), dragging closes it too.
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo, Dimensions, Keyboard, LayoutAnimation, Platform, ScrollView, StyleSheet, TextInput, View,
  type KeyboardEvent, type KeyboardEventName, type ScrollViewProps, type ViewProps,
} from 'react-native';

import { groupFor, keyboardTop, revealPlan, type Rect } from '@/lib/keyboard-inset';
import { RevealSeq, type KbEvent } from '@/lib/keyboard-seq';

type Measurable = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void; measureLayout?: (rel: unknown, ok: () => void, fail: () => void) => void };
type Ctx = { add: (v: Measurable) => () => void; changed: () => void; reveal: (v: Measurable | null, waitMs?: number) => void };
const GroupCtx = createContext<Ctx | null>(null);

const IOS = Platform.OS === 'ios', ANDROID = Platform.OS === 'android';
const screenH = () => Dimensions.get('screen').height;
const windowH = () => Dimensions.get('window').height;
const win = (v: Measurable) => new Promise<Rect>((res) => v.measureInWindow((x, y, width, height) => res({ x, y, width, height })));
// Fabric calls the failure callback when `rel` is not an ancestor: a field in another screen or modal is not ours.
const inside = (v: Measurable, rel: unknown) => new Promise<boolean>((res) => (v.measureLayout ? v.measureLayout(rel, () => res(true), () => res(false)) : res(true)));
// react-native-web's TextInput.State has no currentlyFocusedInput (it threw every 300 ms from the focus poll in the web
// build). The browser moves the page for its own keyboard, so on web there is nothing to measure.
const focused = () => (Platform.OS === 'web' ? null : TextInput.State.currentlyFocusedInput() as unknown as Measurable | null);
// iOS sends will and did events for show, hide and frame changes; Android only the did events.
const EVENTS: KbEvent[] = IOS ? ['willShow', 'didShow', 'willChangeFrame', 'didChangeFrame', 'willHide', 'didHide'] : ['didShow', 'didHide'];
const rnName = (e: KbEvent) => `keyboard${e[0].toUpperCase()}${e.slice(1)}` as KeyboardEventName;

export function KeyboardSafeScroll({ children, contentContainerStyle, sheet = false, onLayout, onContentSizeChange, ...rest }: ScrollViewProps & {
  /** The screen is presented as an iOS page sheet (presentation: 'modal'). */
  sheet?: boolean;
}) {
  const scroll = useRef<ScrollView>(null);
  const field = useRef<Measurable | null>(null);
  const groups = useRef(new Set<Measurable>());
  const isSheet = useRef(sheet);
  useEffect(() => { isSheet.current = sheet; }, [sheet]);
  const [pad, setPad] = useState(0);

  const seqRef = useRef<RevealSeq | null>(null);
  // Made on first use, from an event handler or effect (never during render).
  const getSeq = () => seqRef.current || (seqRef.current = new RevealSeq({
    schedule: (fn, ms) => setTimeout(fn, ms),
    cancel: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
    scrollTo: (y) => scroll.current?.scrollTo({ y, animated: true }),
    // iOS: the padding moves the layout (a centered form re-centers); animate it with the keyboard instead of a jump.
    setPad: (p) => { if (IOS) LayoutAnimation.configureNext(LayoutAnimation.create(250, 'easeInEaseOut', 'opacity')); setPad(p); },
    measure: async (kb) => {
      const f = focused();
      field.current = f; // the focus poll asks again only when the focus moves
      const node = scroll.current as unknown as Measurable | null;
      // The content container (the ScrollView ref has getInnerViewRef at runtime; the typings only list the node).
      const content = (scroll.current as unknown as { getInnerViewRef?: () => unknown } | null)?.getInnerViewRef?.() as Measurable | null | undefined;
      if (!node || !content) return null;
      if (!f) return null; // not known yet (the poll asks again once it is) or between two fields: change nothing
      if (!(await inside(f, node))) return { pad: 0, scroll: null }; // another screen's field: no room, no scroll
      const [view, box, input, ...gs] = await Promise.all([win(node), win(content), win(f), ...[...groups.current].map(win)]);
      return revealPlan({
        view, content: box, input, group: groupFor(input, gs), keyboardTop: kb,
        windowHeight: windowH(), screenHeight: screenH(), sheet: IOS && isSheet.current, android: ANDROID,
      });
    },
  }));

  useEffect(() => {
    const seq = getSeq();
    const subs = EVENTS.map((name) => Keyboard.addListener(rnName(name), (e: KeyboardEvent) => {
      const H = ANDROID ? screenH() : windowH();
      seq.event(name, keyboardTop(e?.endCoordinates, H, IOS));
    }));
    // The focus moved (next field, code step, or the JS side learned it after the keyboard events): check again.
    const poll = setInterval(() => { const f = focused(); if (seq.top !== null && f && f !== field.current) { field.current = f; seq.changed(16); } }, 300);
    // Mounted while the keyboard is already up (a step change, a new screen): start from the current frame.
    // react-native-web has no Keyboard.metrics (it threw here and blanked the web build).
    const m = Platform.OS === 'web' ? null : Keyboard.metrics(), t0 = m ? keyboardTop(m, ANDROID ? screenH() : windowH(), IOS) : null;
    if (t0 !== null) seq.frame(t0);
    return () => { subs.forEach((x) => x.remove()); clearInterval(poll); seq.hide(); };
  }, []);

  const ctx = useMemo<Ctx>(() => ({
    add: (v) => { groups.current.add(v); return () => { groups.current.delete(v); }; },
    changed: () => getSeq().changed(60),
    reveal: (v, waitMs = 0) => {
      if (!v) return;
      setTimeout(async () => {
        const node = scroll.current as unknown as Measurable | null;
        const content = (scroll.current as unknown as { getInnerViewRef?: () => unknown } | null)?.getInnerViewRef?.() as Measurable | null | undefined;
        if (!node || !content) return;
        const calm = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false);
        const [view, box, r] = await Promise.all([win(node), win(content), win(v)]);
        if (r.height > 0) scroll.current?.scrollTo({ y: Math.max(0, r.y - box.y - view.height * 0.25), animated: !calm });
      }, waitMs);
    },
  }), []);

  const base = StyleSheet.flatten(contentContainerStyle) || {};
  const own = [base.paddingBottom, base.paddingVertical, base.padding].find((v) => typeof v === 'number') as number | undefined;
  const padded = pad ? [base, { paddingBottom: (own ?? 0) + pad }] : base;

  return (
    <GroupCtx.Provider value={ctx}>
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={IOS ? 'interactive' : 'on-drag'}
        {...rest}
        // One owner: UIKit's own keyboard inset and scroll stay off whatever a caller passes (KOK-NEDEN.md).
        automaticallyAdjustKeyboardInsets={false}
        onLayout={(e) => { getSeq().changed(16); onLayout?.(e); }}
        onContentSizeChange={(w, h) => { getSeq().changed(16); onContentSizeChange?.(w, h); }}
        contentContainerStyle={padded}
      >
        {children}
      </ScrollView>
    </GroupCtx.Provider>
  );
}

const noReveal = () => {};
/** Scrolls a view of this container into sight, a quarter down from the top (sign up: the first missing part). Without
 * motion when the phone asks for that. Outside the container it does nothing. */
export function useReveal(): (v: View | null, waitMs?: number) => void {
  return (useContext(GroupCtx)?.reveal ?? noReveal) as (v: View | null, waitMs?: number) => void;
}

/** A field and the button that sends it: kept above the keyboard together while the field has focus. */
export function KeyboardGroup({ children, onLayout, ...rest }: ViewProps) {
  const ctx = useContext(GroupCtx);
  const ref = useRef<View>(null);
  useEffect(() => {
    const v = ref.current as unknown as Measurable | null;
    if (!ctx || !v) return;
    return ctx.add(v);
  }, [ctx]);
  return <View ref={ref} collapsable={false} {...rest} onLayout={(e) => { ctx?.changed(); onLayout?.(e); }}>{children}</View>;
}
