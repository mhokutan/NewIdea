// Chain race invite (promovote.com/z/<code> as a universal link on iOS, promovote://z/<code> from the web page on
// both platforms). Shows who saved the seat and takes it: scouts only, signed in, with the device id so the API can
// spot one phone with many accounts (it keeps only a salted hash).
import { useFonts } from 'expo-font';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, ApiError, type ChainInvite } from '@/lib/api';
import { lang, t } from '@/lib/i18n';
import { Icon } from '@/ui/Icon';
import { Z } from '@/ui/chain/ChainArt';
import { ArrowButton, FONT } from '@/ui/chain/ChainViews';
import { CHAIN_FONTS } from '../chain';

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));

export default function InviteScreen() {
  useFonts(CHAIN_FONTS);
  const insets = useSafeAreaInsets();
  const { code } = useLocalSearchParams<{ code: string }>();
  const [inv, setInv] = useState<ChainInvite | null | undefined>(undefined);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [h, setH] = useState(0);
  useEffect(() => { api.invite(String(code || '')).then((r) => { setInv(r.invite); setH(Math.max(0, Math.round((Date.parse(r.invite.expiresAt) - Date.now()) / 3600e3))); }).catch(() => setInv(null)); }, [code]);

  const take = async () => {
    setBusy(true); setMsg(null);
    try { await api.acceptInvite(String(code)); setMsg(t('z_inv_done')); setTimeout(() => router.replace('/chain'), 1200); }
    catch (e) {
      if (e instanceof ApiError && e.status === 401) router.push('/sign-in');
      else if (e instanceof ApiError && e.code === 'scout_only') setMsg(t('z_inv_scout'));
      else setMsg(e instanceof ApiError ? e.message : t('error'));
    } finally { setBusy(false); }
  };
  return (
    <View style={[s.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
      <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" accessibilityLabel={t('back')} hitSlop={12} style={s.back}><Icon name="back" size={22} color={Z.page} /></Pressable>
      {inv === undefined ? <ActivityIndicator color={Z.page} style={{ marginTop: 40 }} /> : !inv ? (
        <><Text style={s.h1}>{t('z_inv_missing').toLocaleUpperCase(lang)}</Text></>
      ) : !inv.open ? (
        <><Text style={s.h1}>{fill(t('z_inv_gone'), { chain: inv.chain }).toLocaleUpperCase(lang)}</Text><Text style={s.p}>{t('z_inv_gone_p')}</Text></>
      ) : (
        <>
          <Text style={s.h1}>{fill(t('z_inv_t'), { name: inv.inviter }).toLocaleUpperCase(lang)}</Text>
          <View style={s.pass} accessible accessibilityLabel={`${inv.chain}, ${fill(t('z_hours_left'), { n: h })}`}>
            <Text style={s.passSub}>{t('z_inv_seat')}</Text>
            <View style={s.passRow}><Text style={s.passChain} numberOfLines={2}>{inv.chain.toLocaleUpperCase(lang)}</Text><Text style={s.passH}>{fill(t('z_hours_left'), { n: h })}</Text></View>
            <View style={[s.notch, { left: -10 }]} /><View style={[s.notch, { right: -10 }]} />
          </View>
          <Text style={s.p}>{fill(t('z_inv_p'), { n: inv.live.toLocaleString(lang) })}</Text>
          {busy ? <ActivityIndicator color={Z.page} /> : <ArrowButton label={t('z_inv_take')} onPress={take} light />}
          <Text style={[s.p, { fontSize: 13 }]}>{t('z_names_shown')}</Text>
        </>
      )}
      {msg ? <Text style={[s.p, { color: Z.page, fontFamily: FONT.b7 }]} accessibilityLiveRegion="polite">{msg}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF', paddingHorizontal: 18, gap: 14 },
  back: { width: 32, height: 32, justifyContent: 'center', marginLeft: -6 },
  h1: { fontFamily: FONT.d8, fontSize: 46, lineHeight: 44, color: Z.page },
  p: { fontFamily: FONT.b4, fontSize: 15, lineHeight: 21, color: '#51607A' },
  pass: { backgroundColor: Z.page, paddingHorizontal: 18, paddingVertical: 14, marginHorizontal: -4, transform: [{ rotate: '-2deg' }], overflow: 'hidden' },
  passSub: { fontFamily: FONT.b6, fontSize: 12.5, color: Z.muted },
  passRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, marginTop: 6 },
  passChain: { flex: 1, fontFamily: FONT.d9, fontSize: 34, lineHeight: 32, color: Z.white },
  passH: { fontFamily: FONT.d9, fontSize: 44, lineHeight: 42, color: Z.accent },
  notch: { position: 'absolute', top: '50%', marginTop: -10, width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF' },
});
