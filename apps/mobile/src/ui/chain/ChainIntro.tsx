// Chain race intro popup (1.1.0): once per install while the server says so (GET /v1/app/flags chainIntro, Worker
// var CHAIN_INTRO_ON). Since 1.1.2 (UI review PV-1, PV-7) not on the first app open: after the 3rd call or on the 2nd
// session, whichever comes first, and only over a playing feed; an invite link still opens it right away
// (lib/chain-intro introDue, tested). Direction 1 look: navy card, a chain of links, the display font. Closing it in
// any way (Later, the main button, Android back) means it never opens by itself again: the seen flag is written the
// moment it opens. Rules: docs/zincir/duyuru-ve-hatirlatma.md.
import { useFonts } from 'expo-font';
import { toChainTab } from '@/ui/chain/nav';
import { router, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, findNodeHandle, Modal, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from '@/ui/Text';

import { CHAIN_FONTS } from './fonts';
import { api } from '@/lib/api';
import { INTRO_KEY, introA11y, introAction, introDue, introMove, introFocusDelays, introSignals, keepPending, leaveSession, inviteOfferDue, offerKey, onPendingInvite, openSession, pendingInvite, startInviteKeeper, readSessions, SESSION_KEY, shouldShowIntro } from '@/lib/chain-intro';
import { fillText } from '@/lib/chain-text';
import { loadFlags, useFlags } from '@/lib/flags';
import { syncRaceNews } from '@/lib/push';
import { lang, t } from '@/lib/i18n';
import { getLocal, setLocal } from '@/lib/store';
import { useMe } from '@/lib/use-me';
import { useViewerState } from '@/lib/viewer-state';
import { KeyboardSafeScroll } from '@/ui/KeyboardSafe';
import { WaveChain, Z } from './ChainArt';
import { ArrowButton, FONT, up } from './ChainViews';
import { InviteCodeEntry } from './InviteCodeEntry';

// Moves the screen reader to one element (sendAccessibilityEvent where it exists, setAccessibilityFocus otherwise).
function focusOn(el: View | null) {
  if (!el) return;
  try {
    if (typeof AccessibilityInfo.sendAccessibilityEvent === 'function') { AccessibilityInfo.sendAccessibilityEvent(el as never, 'focus'); return; }
  } catch { /* fall through */ }
  const h = findNodeHandle(el);
  if (h) AccessibilityInfo.setAccessibilityFocus(h);
}

/** shown: the popup window is on screen (Modal onShow); the title takes the screen reader focus only after that. */
export function ChainIntroCard({ onGo, onLater, invite, guest = false, shown = true }: { onGo: () => void; onLater: () => void; invite: string | null; guest?: boolean; shown?: boolean }) {
  const { width } = useWindowDimensions();
  const title = useRef<View>(null);
  const [laid, setLaid] = useState(false);
  const action = introAction(invite, guest);
  const heading = up(t('z_intro_t')), sentence = fillText(t('z_intro_p'), {}, lang);
  // Read as words, not capitals: the label uses the title as written.
  const a11y = introA11y(t('z_intro_t'), sentence, Platform.OS);
  // The drawing follows the card's real inner width (measured), with the window as the first guess.
  const [inner, setInner] = useState(Math.min(width - 32, 420) - 40);
  // Screen readers start on the title (Mac mini test 2, bug 1). The title block (title plus sentence, one element)
  // is the first element that can take focus (the drawing is hidden from them), the dimmed page behind is out of reach (accessibilityViewIsModal on iOS,
  // the backdrop not important on Android), and the focus is moved there after the window is shown and the title is
  // laid out, twice on Android because TalkBack sets its own first focus a moment later (lib/chain-intro, tested).
  useEffect(() => {
    if (!shown || !laid) return;
    let alive = true;
    const ids = introFocusDelays(Platform.OS).map((ms) => setTimeout(() => {
      if (!alive) return;
      AccessibilityInfo.isScreenReaderEnabled().then((on) => { if (on && alive) focusOn(title.current); }).catch(() => {});
    }, ms));
    return () => { alive = false; ids.forEach(clearTimeout); };
  }, [shown, laid]);
  return (
    <View style={s.card} accessibilityViewIsModal>
      <View onLayout={(e) => { const w = Math.round(e.nativeEvent.layout.width); if (w > 0 && Math.abs(w - inner) > 1) setInner(w); }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <WaveChain width={inner} />
      </View>
      {/* Title and sentence are one screen reader element, the title read first (lib/chain-intro introA11y, Mac mini test 3). */}
      <View ref={title} style={s.top} accessible accessibilityRole={a11y.role} accessibilityLabel={a11y.label} onLayout={() => setLaid(true)}>
        <Text style={s.title} maxFontSizeMultiplier={1.3}>{heading}</Text>
        <Text style={s.p}>{sentence}</Text>
      </View>
      <ArrowButton label={t(action.label)} onPress={onGo} />
      {/* No invite waiting: someone who installed from the store types the code; opening it closes the popup. */}
      {invite ? null : <InviteCodeEntry onOpened={onLater} />}
      <Pressable onPress={onLater} accessibilityRole="button" accessibilityLabel={t('z_intro_later')} style={({ pressed }) => [s.later, pressed && { opacity: 0.7 }]} hitSlop={4}>
        <Text style={s.laterText}>{t('z_intro_later')}</Text>
      </Pressable>
    </View>
  );
}

/** Mounted once in the root layout. */
export function ChainIntroHost() {
  useFonts(CHAIN_FONTS);
  const flags = useFlags();
  const { me, loading, offline, waiting } = useMe();
  const [open, setOpen] = useState(false);
  // The keep your calls sheet waits while this popup is up (lib/gate askToKeepCalls).
  useEffect(() => { introSignals.introOpen = open; }, [open]);
  const [shown, setShown] = useState(false);
  const [calm, setCalm] = useState(false);
  const decided = useRef(false);
  const [invite, setInvite] = useState(pendingInvite.code);
  useEffect(() => onPendingInvite(() => setInvite(pendingInvite.code)), []);
  // The pending invite survives closing the app and signing in (lib/invite-offer, tested across launches).
  useEffect(() => startInviteKeeper({ get: getLocal, set: setLocal }, Date.now).stop, []);
  // The review account sees the race while it is off for everyone else, so the answer depends on who is signed in.
  const who = me?.user?.id || '';
  useEffect(() => { if (!loading) loadFlags(true); }, [who, loading]);
  // Race news: keep the server's copy of this phone in step with the account signed in now (lib/push). Only with a
  // known account that the server just confirmed: an offline start (last known account, lib/me-cache) changes nothing.
  const userId = offline ? null : me?.user?.id || null;
  useEffect(() => { if (userId) syncRaceNews(userId); }, [userId]);
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(setCalm).catch(() => {}); }, []);
  // Sessions on this install (lib/chain-intro): counted at start and each time the app comes back after a while.
  const sessions = useRef(1);
  useEffect(() => {
    let alive = true;
    getLocal(SESSION_KEY).then((raw) => {
      if (!alive) return;
      const next = openSession(readSessions(raw), Date.now());
      sessions.current = next.n;
      setLocal(SESSION_KEY, JSON.stringify(next));
    });
    const sub = AppState.addEventListener('change', (st) => {
      getLocal(SESSION_KEY).then((raw) => {
        const prev = readSessions(raw);
        const next = st === 'active' ? openSession(prev, Date.now()) : leaveSession(prev, Date.now());
        sessions.current = next.n;
        setLocal(SESSION_KEY, JSON.stringify(next));
      });
    });
    return () => { alive = false; sub.remove(); };
  }, []);
  const vs = useViewerState();
  const calls = useRef(0);
  useEffect(() => { calls.current = Object.keys(vs.calls).length; }, [vs.calls]);
  // waiting: signed in, but the account could not be read yet. Not a guest, and no popup until it is known.
  const guest = !loading && !me && !waiting;
  // Checked once a second while it may still open: the moment depends on the feed, the sheets and the calls, which
  // change outside React. Not over account creation; after it the next check opens it.
  const mayOpen = !loading && !waiting && !me?.needsOnboarding && shouldShowIntro(flags, null);
  // Mac retest R8l: with a pending invite the popup opened over the invite screen itself and "Take your seat" pushed
  // a second copy of it. It never opens while the invite screen is in view; it waits until the viewer leaves it.
  const onInviteScreen = useRef(false);
  const offeredInvite = useRef<string | null>(null); // this launch: the invite and account already offered
  useEffect(() => {
    if (!mayOpen) return;
    let alive = true;
    // The seen flag is read once; only this popup writes it.
    let seen: string | null | undefined;
    getLocal(INTRO_KEY).then((v) => { seen = v; if (v && v.trim()) decided.current = true; });
    // Someone already in a chain does not need the "start your chain" popup (Mac test 1.1.2, Android note 2): a signed
    // in account asks once; in a chain means never for this install. A guest or an error answer keeps the old rule.
    let member: boolean | undefined = who && !pendingInvite.code ? undefined : false;
    if (member === undefined) api.myChain().then((r) => { member = !!r.chain; if (member) { decided.current = true; setLocal(INTRO_KEY, new Date().toISOString()); } }).catch(() => { member = false; });
    const check = () => {
      if (!alive || seen === undefined || member === undefined || onInviteScreen.current) return;
      // A pending invite is offered once per launch and account, even after the popup was seen (CEO 2026-12-16).
      const code = pendingInvite.code;
      if (code && inviteOfferDue({
        flags, invite: code, who, offered: offeredInvite.current, feedVisible: introSignals.feedVisible,
        sheetOpen: introSignals.sheetOpen, onInviteScreen: onInviteScreen.current, open: introSignals.introOpen,
      })) {
        offeredInvite.current = offerKey(code, who);
        setLocal(INTRO_KEY, new Date().toISOString());
        setInvite(code); setOpen(true);
        api.event('chain_intro_view');
        return;
      }
      if (decided.current) return;
      const now = Date.now();
      const due = introDue({
        flags, seen, invite: pendingInvite.code, calls: calls.current, sessions: sessions.current,
        feedVisible: introSignals.feedVisible, sheetOpen: introSignals.sheetOpen, sinceSheetMs: now - introSignals.sheetClosedAt, keepPending: keepPending(now),
      });
      if (!due) return;
      decided.current = true;
      setLocal(INTRO_KEY, new Date().toISOString());
      setInvite(pendingInvite.code);
      setOpen(true);
      api.event('chain_intro_view');
    };
    check();
    const id = setInterval(check, 1000);
    return () => { alive = false; clearInterval(id); };
  }, [flags, mayOpen, who]);
  // onShow is the signal; the timer only covers a platform that never sends it.
  useEffect(() => { if (!open) return; const id = setTimeout(() => setShown(true), 600); return () => clearTimeout(id); }, [open]);
  const close = () => { setOpen(false); setShown(false); };
  // A deep link or notification that moves to another screen while the popup is up closes it, so it never sits over
  // the new screen (Mac test 1.1.2, note 2). It was already marked seen when it opened.
  const pathname = usePathname();
  useEffect(() => { onInviteScreen.current = pathname.startsWith('/z/'); }, [pathname]);
  const openedAt = useRef<string | null>(null);
  useEffect(() => {
    if (!open) { openedAt.current = null; return; }
    if (openedAt.current === null) { openedAt.current = pathname; return; }
    if (pathname !== openedAt.current) close();
  }, [open, pathname]);
  const go = () => {
    const a = introAction(invite, guest);
    setOpen(false); setShown(false);
    api.event('chain_intro_go');
    // Third audit G1: the pending invite (/z/<code>) and sign in are pushed; only the Chain tab goes through toChainTab.
    setTimeout(() => (introMove(a.href) === 'chain-tab' ? toChainTab() : router.push(a.href as never)), calm ? 0 : 200);
  };
  return (
    <Modal visible={open} transparent animationType={calm ? 'none' : 'fade'} onRequestClose={close} onShow={() => setShown(true)} statusBarTranslucent>
      <View style={s.backdrop} importantForAccessibility="no" accessible={false}>
        {/* The code field stays above the keyboard. */}
        <KeyboardSafeScroll style={s.scroll} contentContainerStyle={s.center}>
          <ChainIntroCard onGo={go} onLater={close} invite={invite} guest={guest} shown={shown} />
        </KeyboardSafeScroll>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(4,10,24,0.72)' },
  scroll: { flex: 1 },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  card: { width: '100%', maxWidth: 420, backgroundColor: Z.page, borderRadius: 6, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 10, gap: 12, borderWidth: 1, borderColor: Z.line },
  // Big Shoulders Display needs a line of 1.2 x the size for İ, Ü (Mac mini test 2026-12-08, bug 3).
  top: { gap: 12 },
  title: { fontFamily: FONT.d8, fontSize: 36, lineHeight: 44, color: Z.white },
  p: { fontFamily: FONT.b4, fontSize: 16, lineHeight: 22, color: Z.muted },
  later: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  laterText: { fontFamily: FONT.b6, fontSize: 15, color: Z.muted, textDecorationLine: 'underline' },
});
