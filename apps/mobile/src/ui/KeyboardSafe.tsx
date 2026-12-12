// The one container for every screen with a text field (Mac mini test 5, 2026-12-11: on iPhone SE and small Android
// the keyboard covered the sign in "Send code", the chain name field and the feedback "Send"). A guard test
// (tests/mac-test-5.test.mjs) fails when a file with a TextInput does not use it, or uses KeyboardAvoidingView.
//
// How it works:
// * iOS: automaticallyAdjustKeyboardInsets lets UIKit add the keyboard cover as a bottom inset and bring the focused
//   field into view, both from real window frames, so they are right in page sheet modals too (KeyboardAvoidingView
//   measured from its own frame and fell short in a sheet).
// * Android: the app is edge to edge (Expo SDK 57), so adjustResize does not shrink the window; the keyboard height
//   from the Keyboard events is added as bottom padding to the scroll content.
// * Both: once the keyboard is up, the focused field and its KeyboardGroup (the field plus its button) are scrolled
//   above it (lib/keyboard-inset, tested); again when the content grows (a multi line field) or the focus moves, and
//   once more after the keyboard and any native scroll settled (lib/keyboard-seq, Mac mini test 6). The field's top
//   never leaves the view (Android scrolls it back), so a group must fit between the field's top and the keyboard.
//   Positions are taken relative to the scroll view, so a sheet offset cancels out; `sheet` marks a screen shown as an
//   iOS page sheet, whose bottom is the screen bottom. A tap outside a field closes the keyboard
//   (keyboardShouldPersistTaps "handled"), dragging closes it too.
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dimensions, Keyboard, Platform, ScrollView, StyleSheet, TextInput, View,
  type KeyboardEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewProps, type ViewProps,
} from 'react-native';

import { bottomPad, coveredBy, groupFor, keyboardTop, revealDelta, type Rect } from '@/lib/keyboard-inset';
import { RevealSeq } from '@/lib/keyboard-seq';

type Measurable = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void; measureLayout?: (rel: unknown, ok: () => void, fail: () => void) => void };
type Ctx = { add: (v: Measurable) => () => void; changed: () => void };
const GroupCtx = createContext<Ctx | null>(null);

const IOS = Platform.OS === 'ios', ANDROID = Platform.OS === 'android';
const screenH = () => (ANDROID ? Dimensions.get('screen').height : Dimensions.get('window').height);
const win = (v: Measurable) => new Promise<Rect>((res) => v.measureInWindow((x, y, width, height) => res({ x, y, width, height })));
// Fabric calls the failure callback when `rel` is not an ancestor: a field in another screen or modal is not ours.
const inside = (v: Measurable, rel: unknown) => new Promise<boolean>((res) => (v.measureLayout ? v.measureLayout(rel, () => res(true), () => res(false)) : res(true)));
const focused = () => TextInput.State.currentlyFocusedInput() as unknown as Measurable | null;
type ScrollEv = NativeSyntheticEvent<NativeScrollEvent>;

export function KeyboardSafeScroll({ children, contentContainerStyle, sheet = false, onScroll, onScrollEndDrag, onMomentumScrollEnd, onContentSizeChange, scrollEventThrottle, ...rest }: ScrollViewProps & {
  /** The screen is presented as an iOS page sheet (presentation: 'modal'). */
  sheet?: boolean;
}) {
  const scroll = useRef<ScrollView>(null);
  const offset = useRef(0);
  const seen = useRef(0); // the offset when the last measurement came back: the scroll goes from there
  const field = useRef<Measurable | null>(null);
  const groups = useRef(new Set<Measurable>());
  const isSheet = useRef(sheet);
  useEffect(() => { isSheet.current = sheet; }, [sheet]);
  const [pad, setPad] = useState(0);
  const [up, setUp] = useState(false); // the keyboard covers this container's field: follow the offset closely

  // When to measure and scroll (lib/keyboard-seq, tested through every order of keyboard, layout and content events):
  // every event asks, runs never overlap, stale answers are dropped and the result is checked again once the keyboard
  // and any native scroll have settled (Mac mini test 6: UIKit's own scroll sometimes landed after ours on Pro Max).
  const seqRef = useRef<RevealSeq | null>(null);
  // Made on first use, from an event handler (never during render).
  const getSeq = () => seqRef.current || (seqRef.current = new RevealSeq({
    schedule: (fn, ms) => setTimeout(fn, ms),
    cancel: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
    scrollBy: (d) => scroll.current?.scrollTo({ y: seen.current + d, animated: true }),
    measure: async (kb) => {
      const node = scroll.current as unknown as Measurable | null, f = focused();
      if (!node || !f) return null;
      field.current = f; // also when it is not ours, so the focus check below does not ask again
      if (!(await inside(f, node))) return null;
      const [view, input, ...gs] = await Promise.all([win(node), win(f), ...[...groups.current].map(win)]);
      seen.current = offset.current;
      const g = groupFor(input, gs);
      const covered = coveredBy({ viewBottom: view.y + view.height, windowHeight: screenH(), keyboardTop: kb, sheet: IOS && isSheet.current });
      return revealDelta({
        anchorBottom: (g ? g.y + g.height : input.y + input.height) - view.y,
        inputTop: input.y - view.y, inputBottom: input.y + input.height - view.y,
        visible: view.height - covered,
      });
    },
  }));

  useEffect(() => {
    const seq = getSeq();
    const hide = () => { seq.hide(); field.current = null; setUp(false); if (ANDROID) setPad(0); };
    const show = async (e: KeyboardEvent) => {
      const ticket = seq.begin();
      const H = screenH(), t = keyboardTop(e.endCoordinates, H, IOS);
      if (t === null) return hide();
      // Only the container that holds the focused field makes room (another tab or the screen under a modal stays).
      const f = focused(), node = scroll.current as unknown as Measurable | null;
      const ours = !!f && !!node && (await inside(f, node));
      if (!seq.current(ticket)) return; // a hide or a newer show came while this one was checking
      if (!ours) return hide();
      field.current = f; setUp(true);
      if (ANDROID) setPad(bottomPad(t, H)); // the new content size asks for a reveal again once it is laid out
      seq.show(ticket, t);
    };
    const subs = [Keyboard.addListener('keyboardDidShow', show), Keyboard.addListener('keyboardDidHide', hide)];
    if (IOS) {
      // The final frame is known when the keyboard starts to rise: start then, check again when it is up.
      subs.push(Keyboard.addListener('keyboardWillShow', show));
      subs.push(Keyboard.addListener('keyboardDidChangeFrame', (e) => { if (seq.top !== null) show(e); }));
    }
    // The focus moved to another field while the keyboard stayed up (next field, code step): reveal that one.
    const poll = setInterval(() => { const f = focused(); if (seq.top !== null && f && f !== field.current) { field.current = f; seq.changed(16); } }, 300);
    return () => { subs.forEach((x) => x.remove()); clearInterval(poll); seq.hide(); };
  }, []);

  const ctx = useMemo<Ctx>(() => ({
    add: (v) => { groups.current.add(v); return () => { groups.current.delete(v); }; },
    changed: () => getSeq().changed(60),
  }), []);

  const base = StyleSheet.flatten(contentContainerStyle) || {};
  const own = [base.paddingBottom, base.paddingVertical, base.padding].find((v) => typeof v === 'number') as number | undefined;
  const padded = pad ? [base, { paddingBottom: (own ?? 0) + pad }] : base;
  const at = (e: ScrollEv) => { offset.current = e.nativeEvent.contentOffset.y; };

  return (
    <GroupCtx.Provider value={ctx}>
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={IOS ? 'interactive' : 'on-drag'}
        automaticallyAdjustKeyboardInsets={IOS}
        {...rest}
        // The offset is only needed around the keyboard: a light throttle and the scroll ends while it is down (Explore
        // and Profile scroll a lot), every frame while it is up (the native inset may move the content once).
        onScroll={(e) => { at(e); onScroll?.(e); }}
        onScrollEndDrag={(e) => { at(e); onScrollEndDrag?.(e); }}
        onMomentumScrollEnd={(e) => { at(e); onMomentumScrollEnd?.(e); }}
        onContentSizeChange={(w, h) => { getSeq().changed(16); onContentSizeChange?.(w, h); }}
        scrollEventThrottle={scrollEventThrottle ?? (up ? 16 : 100)}
        contentContainerStyle={padded}
      >
        {children}
      </ScrollView>
    </GroupCtx.Provider>
  );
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
