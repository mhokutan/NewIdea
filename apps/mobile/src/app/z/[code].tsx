// Chain race invite (promovote.com/z/<code> as a universal link on iOS, promovote://z/<code> from the web page on
// both platforms). Shows who saved the seat and takes it: scouts only, signed in, with the device id so the API can
// spot one phone with many accounts (it keeps only a salted hash).
import { useFonts } from 'expo-font';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, ApiError, type ChainInvite } from '@/lib/api';
import { setPendingInvite } from '@/lib/chain-intro';
import { fillText, isOwnInvite } from '@/lib/chain-text';
import { lang, t, tn } from '@/lib/i18n';
import { useMe } from '@/lib/use-me';
import { isProfileMissing, seatStep } from '@/lib/seat-after-sign-in';
import { Icon } from '@/ui/Icon';
import { Z } from '@/ui/chain/ChainArt';
import { ArrowButton, FONT, fmt, shareInvite, up } from '@/ui/chain/ChainViews';
import { CHAIN_FONTS } from '@/ui/chain/fonts';
import { fontGate } from '@/lib/font-gate';
import { goBack, toChainTab } from '@/ui/chain/nav';

const fill = (s: string, v: Record<string, string | number>) => fillText(s, v, lang);

export default function InviteScreen() {
  const [fontsOk, fontErr] = useFonts(CHAIN_FONTS);
  const insets = useSafeAreaInsets();
  const { code, auto } = useLocalSearchParams<{ code: string; auto?: string }>();
  const [inv, setInv] = useState<ChainInvite | null | undefined>(undefined);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [h, setH] = useState(0);
  const { me } = useMe();
  const own = !!inv && isOwnInvite(me?.profile?.handle, inv.inviterHandle);
  // gone: the server said the invite does not exist (a 4xx). A network or server error is not "gone": the pending invite
  // is kept for the popup (Mac retest p+ third round; before, an offline cold start forgot it).
  const [gone, setGone] = useState(false);
  const [tryN, setTryN] = useState(0);
  useEffect(() => { api.invite(String(code || '')).then((r) => { setGone(false); setInv(r.invite); setH(Math.max(0, Math.round((Date.parse(r.invite.expiresAt) - Date.now()) / 3600e3))); }).catch((e) => { setGone(e instanceof ApiError && e.status >= 400 && e.status < 500); setInv(null); }); }, [code, tryN]);
  // The intro popup offers "take your seat" while this invite waits (kept on the phone for 48 hours, lib/chain-intro).
  useEffect(() => { setPendingInvite(String(code || '').toUpperCase()); }, [code]);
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
  // sentence); the pending invite stays on the phone, so the screen comes back after the profile.
  const wantSeat = useRef(false);
  const [needProfile, setNeedProfile] = useState(false);
  const taking = useRef(false); // the auto take and a tap must never send two requests
  const take = async () => {
    if (taking.current) return; taking.current = true;
    setBusy(true); setMsg(null); setNeedProfile(false);
    try { await api.acceptInvite(String(code)); wantSeat.current = false; api.event('invite_accept'); setPendingInvite(null); setMsg(t('z_inv_done')); setTimeout(() => toChainTab({ fromLinkScreen: true }), 1200); }
    catch (e) {
      const err = e instanceof ApiError ? e : null;
      if (err?.status === 401) { wantSeat.current = true; router.push('/sign-in'); return; }
      wantSeat.current = false;
      if (isProfileMissing(err)) { setPendingInvite(String(code || '').toUpperCase()); setNeedProfile(true); }
      else if (err?.code === 'scout_only') setMsg(t('z_inv_scout'));
      else setMsg(t('error'));
    } finally { setBusy(false); taking.current = false; }
  };
  // Back here from the profile (me.tsx opens /z/<code>?auto=1 after onboarding): take the seat without a second tap.
  useEffect(() => { if (auto === '1') wantSeat.current = true; }, [auto]);
  useEffect(() => {
    const step = seatStep(wantSeat.current, me);
    if (step === 'wait' || !inv || !inv.open) return;
    if (step === 'take') {
      if (own) { wantSeat.current = false; return; }
      const go = setTimeout(take, 0); // next tick: take() sets state, which an effect must not do directly
      return () => clearTimeout(go);
    }
    wantSeat.current = false;
    // Shown on the next tick: the account answer just arrived and this only reacts to it.
    const id = setTimeout(() => { if (step === 'profile') { setPendingInvite(String(code || '').toUpperCase()); setNeedProfile(true); } else setMsg(t('z_inv_scout')); }, 0);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, inv, own, auto]);
  if (!fontGate(fontsOk, fontErr)) return <View style={s.root} />;
  return (
    // Scrolls when the page is taller than the screen (long chain names in de or fr on a 320 to 375 wide phone), so the
    // take or share button is never cut off at the bottom (Mac mini test 4, bottom buttons check).
    <ScrollView style={s.page} contentContainerStyle={[s.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
      <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel={t('back')} hitSlop={12} style={s.back}><Icon name="back" size={22} color={Z.page} /></Pressable>
      {inv === undefined ? <ActivityIndicator color={Z.page} style={{ marginTop: 40 }} /> : !inv && !gone ? (
        // Mac retest R9: no network is not "invite not found". The invite is kept; the viewer can try again.
        <><Text style={s.h1}>{up(t('net_err_t'))}</Text><Text style={s.p}>{t('net_err_p')}</Text><ArrowButton label={t('retry')} onPress={() => { setInv(undefined); setTryN((n) => n + 1); }} light /></>
      ) : !inv ? (
        <><Text style={s.h1}>{up(t('z_inv_missing'))}</Text></>
      ) : !inv.open ? (
        <><Text style={s.h1}>{up(fill(t('z_inv_gone'), { chain: inv.chain }))}</Text><Text style={s.p}>{t('z_inv_gone_p')}</Text></>
      ) : (
        <>
          <Text style={s.h1}>{up(own ? t('z_inv_own_t') : fill(t('z_inv_t'), { name: inv.inviter }))}</Text>
          <View style={s.pass} accessible accessibilityLabel={`${inv.chain}, ${fill(t('z_hours_left'), { n: h })}`}>
            <Text style={s.passSub}>{t('z_inv_seat')}</Text>
            <View style={s.passRow}><Text style={s.passChain} numberOfLines={2}>{up(inv.chain)}</Text><Text style={s.passH}>{fill(t('z_hours_left'), { n: h })}</Text></View>
            <View style={[s.notch, { left: -10 }]} /><View style={[s.notch, { right: -10 }]} />
          </View>
          {own ? (
            <>
              <Text style={s.p}>{fill(tn('z_inv_own_p', h), { n: h })}</Text>
              <ArrowButton label={t('z_inv_share')} onPress={() => shareInvite(`https://promovote.com/z/${encodeURIComponent(String(code))}`)} light />
            </>
          ) : (
            <>
              <Text style={s.p}>{fill(tn('z_inv_p', inv.live), { n: fmt(inv.live) })}</Text>
              {busy ? <ActivityIndicator color={Z.page} /> : <ArrowButton label={t('z_inv_take')} onPress={take} light />}
              <Text style={[s.p, { fontSize: 13 }]}>{t('z_names_shown')}</Text>
            </>
          )}
        </>
      )}
      {needProfile ? (
        <>
          <Text style={[s.p, { color: Z.page, fontFamily: FONT.b7 }]} accessibilityLiveRegion="polite">{t('z_inv_profile')}</Text>
          <ArrowButton label={t('z_inv_profile_btn')} onPress={() => router.navigate('/me')} light />
        </>
      ) : null}
      {msg ? <Text style={[s.p, { color: Z.page, fontFamily: FONT.b7 }]} accessibilityLiveRegion="polite">{msg}</Text> : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#FFFFFF' },
  root: { flexGrow: 1, backgroundColor: '#FFFFFF', paddingHorizontal: 18, gap: 14 },
  back: { width: 32, height: 32, justifyContent: 'center', marginLeft: -6 },
  // Big Shoulders Display needs a line of 1.2 x the size for İ, Ü (Mac mini test 2026-12-08, bug 3).
  h1: { fontFamily: FONT.d8, fontSize: 44, lineHeight: 53, color: Z.page },
  p: { fontFamily: FONT.b4, fontSize: 15, lineHeight: 21, color: '#51607A' },
  pass: { backgroundColor: Z.page, paddingHorizontal: 18, paddingVertical: 14, marginHorizontal: -4, transform: [{ rotate: '-2deg' }], overflow: 'hidden' },
  passSub: { fontFamily: FONT.b6, fontSize: 12.5, color: Z.muted },
  passRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, marginTop: 6 },
  passChain: { flex: 1, fontFamily: FONT.d9, fontSize: 34, lineHeight: 41, color: Z.white },
  passH: { fontFamily: FONT.d9, fontSize: 44, lineHeight: 42, color: Z.accent },
  notch: { position: 'absolute', top: '50%', marginTop: -10, width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF' },
});
