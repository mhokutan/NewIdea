// Chain race intro popup (1.1.0): once per install, on the first app open while the server says so
// (GET /v1/app/flags chainIntro, Worker var CHAIN_INTRO_ON). Direction 1 look: navy card, a chain of links, the
// display font. Closing it in any way (Later, the main button, Android back) means it never opens by itself again:
// the seen flag is written the moment it opens. Rules: docs/zincir/duyuru-ve-hatirlatma.md.
import { useFonts } from 'expo-font';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, findNodeHandle, Modal, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg from 'react-native-svg';

import { CHAIN_FONTS } from '@/app/chain';
import { api } from '@/lib/api';
import { INTRO_KEY, introAction, onPendingInvite, pendingInvite, shouldShowIntro } from '@/lib/chain-intro';
import { fillText } from '@/lib/chain-text';
import { loadFlags, useFlags } from '@/lib/flags';
import { syncRaceNews } from '@/lib/push';
import { lang, t } from '@/lib/i18n';
import { getLocal, setLocal } from '@/lib/store';
import { useMe } from '@/lib/use-me';
import { Link, Z } from './ChainArt';
import { ArrowButton, FONT, up } from './ChainViews';

// A short chain on a gentle wave: live links, two waiting, and the viewer's own (yellow) link at the end.
const STATES = ['live', 'live', 'live', 'live', 'live', 'live', 'wait', 'live', 'wait', 'live'] as const;
function IntroChain({ width }: { width: number }) {
  const step = 21, n = Math.max(6, Math.min(STATES.length + 1, Math.floor((width - 30) / step))), h = 64;
  const x0 = (width - (n - 1) * step) / 2;
  const pts = Array.from({ length: n }, (_, i) => {
    const x = x0 + i * step, a = (i / (n - 1)) * Math.PI * 1.4;
    return { x, y: h / 2 + Math.sin(a) * 14, ang: (Math.atan(Math.cos(a) * 14 * ((Math.PI * 1.4) / ((n - 1) * step))) * 180) / Math.PI };
  });
  return (
    <Svg width={width} height={h} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {/* Links alternate face on and side on; the viewer's own (last) link is always a face on one. */}
      {pts.map((p, i) => <Link key={i} id={`in${i}`} x={p.x} y={p.y} ang={p.ang} i={i + ((n - 1) % 2)} state={i === n - 1 ? 'live' : STATES[i % STATES.length]} me={i === n - 1} />)}
    </Svg>
  );
}

export function ChainIntroCard({ onGo, onLater, invite }: { onGo: () => void; onLater: () => void; invite: string | null }) {
  const { width } = useWindowDimensions();
  const title = useRef<Text>(null);
  const action = introAction(invite);
  // The drawing follows the card's real inner width (measured), with the window as the first guess.
  const [inner, setInner] = useState(Math.min(width - 32, 420) - 40);
  // Screen readers start on the title (the modal traps focus on iOS through accessibilityViewIsModal).
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const id = setTimeout(() => { const h = title.current && findNodeHandle(title.current); if (h) AccessibilityInfo.setAccessibilityFocus(h); }, 350);
    return () => clearTimeout(id);
  }, []);
  return (
    <View style={s.card} accessibilityViewIsModal>
      <View onLayout={(e) => { const w = Math.round(e.nativeEvent.layout.width); if (w > 0 && Math.abs(w - inner) > 1) setInner(w); }}>
        <IntroChain width={inner} />
      </View>
      <Text ref={title} style={s.title} accessibilityRole="header">{up(t('z_intro_t'))}</Text>
      <Text style={s.p}>{fillText(t('z_intro_p'), {}, lang)}</Text>
      <ArrowButton label={t(action.label)} onPress={onGo} />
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
  const { me, loading } = useMe();
  const [open, setOpen] = useState(false);
  const [calm, setCalm] = useState(false);
  const decided = useRef(false);
  const [invite, setInvite] = useState(pendingInvite.code);
  useEffect(() => onPendingInvite(() => setInvite(pendingInvite.code)), []);
  // The review account sees the race while it is off for everyone else, so the answer depends on who is signed in.
  const who = me?.user?.id || '';
  useEffect(() => { if (!loading) loadFlags(true); }, [who, loading]);
  // Race news: keep the server's copy of this phone in step with the account signed in now (lib/push). Only with a
  // known account: an offline start (me unknown) changes nothing.
  const userId = me?.user?.id || null;
  useEffect(() => { if (userId) syncRaceNews(userId); }, [userId]);
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(setCalm).catch(() => {}); }, []);
  useEffect(() => {
    // Not over account creation; after it the next check opens it.
    if (decided.current || loading || me?.needsOnboarding || !shouldShowIntro(flags, null)) return;
    let alive = true;
    getLocal(INTRO_KEY).then((seen) => {
      if (!alive || decided.current || !shouldShowIntro(flags, seen)) return;
      decided.current = true;
      setLocal(INTRO_KEY, new Date().toISOString());
      setInvite(pendingInvite.code);
      setOpen(true);
      api.event('chain_intro_view');
    });
    return () => { alive = false; };
  }, [flags, loading, me?.needsOnboarding]);
  const close = () => setOpen(false);
  const go = () => {
    const a = introAction(invite);
    setOpen(false);
    api.event('chain_intro_go');
    setTimeout(() => router.navigate(a.href as '/chain'), calm ? 0 : 200);
  };
  return (
    <Modal visible={open} transparent animationType={calm ? 'none' : 'fade'} onRequestClose={close} statusBarTranslucent>
      <View style={s.backdrop}>
        <ChainIntroCard onGo={go} onLater={close} invite={invite} />
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(4,10,24,0.72)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  card: { width: '100%', maxWidth: 420, backgroundColor: Z.page, borderRadius: 6, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 10, gap: 12, borderWidth: 1, borderColor: Z.line },
  // Big Shoulders Display needs a line of 1.2 x the size for İ, Ü (Mac mini test 2026-12-08, bug 3).
  title: { fontFamily: FONT.d8, fontSize: 36, lineHeight: 44, color: Z.white },
  p: { fontFamily: FONT.b4, fontSize: 16, lineHeight: 22, color: Z.muted },
  later: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  laterText: { fontFamily: FONT.b6, fontSize: 15, color: Z.muted, textDecorationLine: 'underline' },
});
