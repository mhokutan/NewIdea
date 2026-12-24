// Chain race invite (promovote.com/z/<code> as a universal link on iOS, promovote://z/<code> from the web page on
// both platforms). Shows who saved the seat and takes it: scouts only, signed in, with the device id so the API can
// spot one phone with many accounts (it keeps only a salted hash).
import { useFonts } from 'expo-font';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, ApiError, type ChainInvite } from '@/lib/api';
import { setPendingInvite } from '@/lib/chain-intro';
import { fillText, isOwnInvite } from '@/lib/chain-text';
import { lang, t, tn } from '@/lib/i18n';
import { useMe } from '@/lib/use-me';
import { cleanInviteCode } from '@/lib/invite-code';
import { askSeat, clearSeatAsk, isProfileMissing, seatAsked, seatStep, takeRefusal } from '@/lib/seat-after-sign-in';
import { Icon } from '@/ui/Icon';
import { ScreenBar } from '@/ui/ScreenBar';
import { Paper } from '@/ui/Ticket';
import { Z } from '@/ui/chain/ChainArt';
import { ArrowButton, FONT, fmt, shareInvite } from '@/ui/chain/ChainViews';
import { CHAIN_FONTS } from '@/ui/chain/fonts';
import { fontGate } from '@/lib/font-gate';
import { goBack, toChainTab, toProfileTab } from '@/ui/chain/nav';

const fill = (s: string, v: Record<string, string | number>) => fillText(s, v, lang);

export default function InviteScreen() {
  const [fontsOk, fontErr] = useFonts(CHAIN_FONTS);
  const insets = useSafeAreaInsets();
  const { code, auto } = useLocalSearchParams<{ code: string; auto?: string }>();
  // One clean code for every use (review 2026-12-21): a link with small letters or a dot after the code is the same
  // invite, never "not found" (and never drops the invite waiting on the phone).
  const C = cleanInviteCode(String(code || '')) ?? String(code || '').toUpperCase();
  const [inv, setInv] = useState<ChainInvite | null | undefined>(undefined);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [h, setH] = useState(0);
  const { me, offline } = useMe();
  const own = !!inv && isOwnInvite(me?.profile?.handle, inv.inviterHandle);
  // gone: the server said the invite does not exist (a 4xx). A network or server error is not "gone": the pending invite
  // is kept for the popup (Mac retest p+ third round; before, an offline cold start forgot it).
  const [gone, setGone] = useState(false);
  const [tryN, setTryN] = useState(0);
  useEffect(() => { api.invite(C).then((r) => { setGone(false); setInv(r.invite); setH(Math.max(0, Math.round((Date.parse(r.invite.expiresAt) - Date.now()) / 3600e3))); }).catch((e) => { setGone(e instanceof ApiError && e.status >= 400 && e.status < 500); setInv(null); }); }, [C, tryN]);
  // The intro popup offers "take your seat" while this invite waits (kept on the phone for 48 hours, lib/chain-intro).
  useEffect(() => { setPendingInvite(C); }, [C]);
  useEffect(() => { if ((inv === null && gone) || (inv && (!inv.open || own))) setPendingInvite(null); }, [inv, own, gone]);

  // Mac retest R8l: opened from a link on a cold start this screen is the only one, and Android back left the app (the
  // pending invite lives in memory only, so it was gone). Back goes to the feed instead, where the intro popup can
  // offer the seat again.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { goBack(); return true; });
    return () => sub.remove();
  }, []);

  // 1.2.0: a guest who taps "Take your seat" signs in and the seat is taken by itself when they come back. Without a
  // finished profile they get a plain note in their language and a button to the profile (never the raw server
  // sentence); after the profile this screen opens again with ?auto=1 and takes the seat. Only a tap in this app run
  // counts as asking (lib/seat-after-sign-in, audit 2026-12-21): opening an invite or a pending one kept on the phone
  // never takes a seat by itself.
  const [needProfile, setNeedProfile] = useState(false);
  const [focused, setFocused] = useState(true);
  // Only the screen in front acts: a hidden invite screen never takes a seat when someone signs in elsewhere.
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  const taking = useRef(false); // the auto take and a tap must never send two requests
  const take = async () => {
    if (taking.current) return; taking.current = true;
    askSeat(C, Date.now());
    setBusy(true); setMsg(null); setNeedProfile(false);
    try { await api.acceptInvite(C); clearSeatAsk(); api.event('invite_accept'); setPendingInvite(null); setMsg(t('z_inv_done')); setTimeout(() => toChainTab({ fromLinkScreen: true }), 1200); }
    catch (e) {
      const err = e instanceof ApiError ? e : null;
      if (err?.status === 401) { router.push('/sign-in'); return; } // the ask stays: back from sign in, the seat is taken
      if (isProfileMissing(err)) { setPendingInvite(C); setNeedProfile(true); return; } // the ask stays for ?auto=1
      clearSeatAsk();
      const r = takeRefusal(err?.code);
      if (r.clearPending) setPendingInvite(null);
      if (r.refetch) { setInv(undefined); setTryN((n) => n + 1); } // the "seat is gone" screen
      else setMsg(t(r.key));
    } finally { setBusy(false); taking.current = false; }
  };
  const isCreator = !!me?.profile && me.profile.type !== 'scout' && !me.needsOnboarding;
  useEffect(() => { if (isCreator) setPendingInvite(null); }, [isCreator]);
  useEffect(() => {
    if (!focused || offline || !inv || !inv.open) return;
    const step = seatStep(seatAsked(C, Date.now()), me);
    if (step === 'wait') return;
    if (step === 'take') {
      if (own) { clearSeatAsk(); return; }
      const go = setTimeout(take, 0); // next tick: take() sets state, which an effect must not do directly
      return () => clearTimeout(go);
    }
    // Back from the profile with ?auto=1 the account may still read as unfinished for a moment: wait for the next one.
    if (step === 'profile' && auto === '1') return;
    if (step !== 'profile') clearSeatAsk();
    // Shown on the next tick: the account answer just arrived and this only reacts to it.
    const id = setTimeout(() => { if (step === 'profile') { setPendingInvite(C); setNeedProfile(true); } else { setPendingInvite(null); setMsg(t('z_inv_scout')); } }, 0);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, inv, own, auto, focused, offline]);
  if (!fontGate(fontsOk, fontErr)) return <View style={s.root} />;
  return (
    // Scrolls when the page is taller than the screen (long chain names in de or fr on a 320 to 375 wide phone), so the
    // take or share button is never cut off at the bottom (Mac mini test 4, bottom buttons check).
    <ScrollView style={s.page} contentContainerStyle={[s.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
      <ScreenBar clock="dark" />
      <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel={t('back')} hitSlop={12} style={s.back}><Icon name="back" size={22} color={Z.page} /></Pressable>
      {inv === undefined ? <ActivityIndicator color={Z.page} style={{ marginTop: 40 }} /> : !inv && !gone ? (
        // Mac retest R9: no network is not "invite not found". The invite is kept; the viewer can try again.
        <><Text style={s.h1}>{t('net_err_t')}</Text><Text style={s.p}>{t('net_err_p')}</Text><ArrowButton label={t('retry')} onPress={() => { setInv(undefined); setTryN((n) => n + 1); }} light /></>
      ) : !inv ? (
        <><Text style={s.h1}>{t('z_inv_missing')}</Text></>
      ) : !inv.open ? (
        <><Text style={s.h1}>{fill(t('z_inv_gone'), { chain: inv.chain })}</Text><Text style={s.p}>{t('z_inv_gone_p')}</Text></>
      ) : (
        <>
          <Text style={s.h1}>{own ? t('z_inv_own_t') : fill(t('z_inv_t'), { name: inv.inviter })}</Text>
          <View accessible accessibilityLabel={`${inv.chain}, ${fill(t('z_hours_left'), { n: h })}`} style={s.passBox}>
            <Paper down torn="left" radius={16} color={Z.page} dash="#8FA0C2" head={(
              <View style={s.pass}><Text style={s.passSub}>{t('z_inv_seat')}</Text><Text style={s.passChain} numberOfLines={2} maxFontSizeMultiplier={1.3}>{inv.chain}</Text></View>
            )}>
              <View style={s.passStub}><Text style={s.passH} maxFontSizeMultiplier={1.2}>{fill(t('z_hours_left'), { n: h })}</Text></View>
            </Paper>
          </View>
          {own ? (
            <>
              <Text style={s.p}>{fill(tn('z_inv_own_p', h), { n: h })}</Text>
              <ArrowButton label={t('z_inv_share')} onPress={() => shareInvite(`https://promovote.com/z/${encodeURIComponent(C)}`)} light />
            </>
          ) : (
            <>
              <Text style={s.p}>{fill(tn('z_inv_p', inv.live), { n: fmt(inv.live) })}</Text>
              {/* A creator account cannot take a seat: say so before a tap (audit 2026-12-21, finding 6). */}
              {busy ? <ActivityIndicator color={Z.page} /> : isCreator ? <Text style={[s.p, { color: Z.page, fontFamily: FONT.b7 }]}>{t('z_inv_scout')}</Text> : <ArrowButton label={t('z_inv_take')} onPress={take} light />}
              <Text style={[s.p, { fontSize: 13 }]}>{t('z_names_shown')}</Text>
            </>
          )}
        </>
      )}
      {needProfile ? (
        <>
          <Text style={[s.p, { color: Z.page, fontFamily: FONT.b7 }]} accessibilityLiveRegion="polite">{t('z_inv_profile')}</Text>
          <ArrowButton label={t('z_inv_profile_btn')} onPress={toProfileTab} light />
        </>
      ) : null}
      {msg ? <Text style={[s.p, { color: Z.page, fontFamily: FONT.b7 }]} accessibilityLiveRegion="polite">{msg}</Text> : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#FFFFFF' },
  root: { flexGrow: 1, backgroundColor: '#FFFFFF', paddingHorizontal: 16, gap: 14, width: '100%', maxWidth: 600, alignSelf: 'center' },
  back: { width: 44, height: 44, justifyContent: 'center', marginLeft: -2 },
  h1: { fontFamily: FONT.d8, letterSpacing: -0.6, fontSize: 32, lineHeight: 37, color: Z.page },
  p: { fontFamily: FONT.b4, fontSize: 16, lineHeight: 23, color: '#51607A' },
  passBox: { marginVertical: 6, transform: [{ rotate: '-1.4deg' }] },
  pass: { paddingLeft: 18, paddingRight: 6, paddingVertical: 18, gap: 3 },
  passSub: { fontFamily: FONT.b6, fontSize: 14, lineHeight: 19, color: Z.muted },
  passChain: { fontFamily: FONT.d9, letterSpacing: -0.5, fontSize: 26, lineHeight: 31, color: Z.white },
  passStub: { justifyContent: 'center', paddingLeft: 6, paddingRight: 18 },
  passH: { fontFamily: FONT.d9, letterSpacing: -0.8, fontSize: 30, lineHeight: 36, color: Z.accent },
});
