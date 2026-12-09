// Chain race (Zincir Yarışı), direction 1 "Scoreboard" (founder decisions 2026-12-08). Five screens side by side
// with a bottom bar: chain, seats, branch, race, climb. The API keeps the race switched off (404) until it opens;
// then this screen shows "not open" and the entry card on the profile stays hidden.
import { useFonts } from 'expo-font';
import * as WebBrowser from 'expo-web-browser';
import * as Network from 'expo-network';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { api, ApiError, type ChainBoard, type ChainTree, type MyChain } from '@/lib/api';
import { NOTE_KEY, noteInputFrom, readSnapshot, seenSnapshot } from '@/lib/chain-intro';
import { backTarget, readSeen, signatureDelta } from '@/lib/chain-text';
import { t } from '@/lib/i18n';
import { CHAIN_CACHE, CHAIN_SEEN, chainMem, getBig, getLocal, setBig, setLocal } from '@/lib/store';
import { theme } from '@/lib/theme';
import { Icon } from '@/ui/Icon';
import { Z } from '@/ui/chain/ChainArt';
import { ago, ArrowButton, BranchView, ChainView, ClimbView, FONT, RaceView, SeatsView, shareInvite, StateView, up } from '@/ui/chain/ChainViews';

export const CHAIN_FONTS = {
  [FONT.d7]: require('@expo-google-fonts/big-shoulders-display/BigShouldersDisplay_700Bold.ttf'),
  [FONT.d8]: require('@expo-google-fonts/big-shoulders-display/BigShouldersDisplay_800ExtraBold.ttf'),
  [FONT.d9]: require('@expo-google-fonts/big-shoulders-display/BigShouldersDisplay_900Black.ttf'),
  [FONT.b4]: require('@expo-google-fonts/instrument-sans/400Regular/InstrumentSans_400Regular.ttf'),
  [FONT.b6]: require('@expo-google-fonts/instrument-sans/600SemiBold/InstrumentSans_600SemiBold.ttf'),
  [FONT.b7]: require('@expo-google-fonts/instrument-sans/700Bold/InstrumentSans_700Bold.ttf'),
};
// Last good answer for the offline view: in memory for this run and in a file for a start without network
// (cleared on sign out, lib/use-me).
const cache = chainMem as { data: MyChain | null; tree: ChainTree | null; board: ChainBoard | null; at: string | null; seen: number | null | undefined; gen: number };
let busy = 0; // loads on their way; a background refresh skips while one runs
const POLL_MS = 30000; // light refresh while the screen is open (someone may take a seat)
export function goBack() { if (backTarget(router.canGoBack()) === 'back') router.back(); else router.replace('/'); }

type Mode = 'loading' | 'ok' | 'none' | 'error' | 'offline' | 'closed' | 'signin';
const TABS = ['z_tab_chain', 'z_tab_seats', 'z_tab_branch', 'z_tab_race', 'z_tab_climb'] as const;

export default function ChainScreen() {
  useFonts(CHAIN_FONTS);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ v?: string }>();
  const [mode, setMode] = useState<Mode>('loading');
  const [data, setData] = useState<MyChain | null>(cache.data);
  const [tree, setTree] = useState<ChainTree | null>(cache.tree);
  const [board, setBoard] = useState<ChainBoard | null>(cache.board);
  const [cur, setCur] = useState(Math.min(4, Math.max(0, Number(params.v) || 0)));
  const [sig, setSig] = useState({ delta: 0, key: 0 });
  const [refreshing, setRefreshing] = useState(false);
  const [name, setName] = useState('');
  const pager = useRef<ScrollView>(null);
  const [pageH, setPageH] = useState(0);
  const modeRef = useRef<Mode>('loading');
  useEffect(() => { modeRef.current = mode; }, [mode]);

  // quiet: a refresh in the background (polling, pull) keeps what is on screen if it fails.
  const load = useCallback(async (quiet = false) => {
    if (quiet && busy) return;
    if (!quiet) setMode((m) => (m === 'ok' || m === 'offline' ? m : 'loading'));
    const gen = cache.gen;
    busy++;
    try {
      const [me, lb] = await Promise.all([api.myChain(), api.chainBoard()]);
      setBoard(lb); cache.board = lb;
      if (gen !== cache.gen) return; // signed out meanwhile
      if (!me.chain) { setData(me); setMode('none'); setBig(CHAIN_CACHE, null); return; }
      const tr = await api.chainTree().catch(() => null);
      const at = new Date().toISOString();
      if (gen !== cache.gen) return;
      setData(me); setTree(tr); Object.assign(cache, { data: me, tree: tr, at });
      setBig(CHAIN_CACHE, JSON.stringify({ data: me, tree: tr, board: lb, at }));
      setMode('ok');
      // The profile note counts changes from here (lib/chain-intro).
      const ni = noteInputFrom(me);
      if (ni && !quiet) getLocal(NOTE_KEY).then((raw) => { if (gen === cache.gen) setLocal(NOTE_KEY, JSON.stringify(seenSnapshot(readSnapshot(raw), ni, Date.now()))); });
      // The moment plays once when someone in my branch started to count since the last visit, the first one
      // (0 to 1) included; a first visit ever only remembers the number.
      // The last seen value lives in memory after the first read, and is read and written in one step, so two
      // loads at the same time never both play it.
      if (cache.seen === undefined) { const stored = readSeen(await getLocal(CHAIN_SEEN).catch(() => null)); if (cache.seen === undefined) cache.seen = stored; }
      if (gen !== cache.gen) return;
      const last = cache.seen ?? null, now = me.branch?.live || 0, delta = signatureDelta(last, now);
      cache.seen = now;
      if (delta > 0) setSig((x) => ({ delta, key: x.key + 1 }));
      if (last !== now) setLocal(CHAIN_SEEN, String(now));
      if (!quiet) api.event('chain_open');
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return setMode('closed');
      if (e instanceof ApiError && (e.status === 401 || e.code === 'onboarding_required')) return setMode('signin');
      if (e instanceof ApiError && e.status === 403) return setMode('closed');
      if (!cache.data) {
        const saved = await getBig(CHAIN_CACHE).then((x) => (x ? JSON.parse(x) : null)).catch(() => null);
        if (saved?.data?.chain) { Object.assign(cache, saved); setTree(saved.tree); setBoard((b) => b || saved.board); }
      }
      const net = await Network.getNetworkStateAsync().catch(() => null);
      const offline = !(e instanceof ApiError) || (net && net.isInternetReachable === false);
      if (offline && cache.data) return setMode('offline');
      if (!quiet) setMode('error');
    } finally { busy--; }
  }, []);
  useFocusEffect(useCallback(() => {
    setStatusBarStyle('light');
    load();
    const timer = setInterval(() => { if (modeRef.current === 'ok' || modeRef.current === 'offline') load(true); }, POLL_MS);
    return () => { clearInterval(timer); setStatusBarStyle(theme.scheme === 'light' ? 'dark' : 'light'); };
  }, [load]));
  const onRefresh = useCallback(async () => { setRefreshing(true); await load(true); setRefreshing(false); }, [load]);
  const refresh = { refreshing, onRefresh };

  const go = (i: number) => { setCur(i); pager.current?.scrollTo({ x: i * width, animated: true }); if (i === 2) api.event('chain_tree_view'); };
  const share = async (url: string) => { api.event('chain_invite_share'); await shareInvite(url); };
  const invite = async () => {
    if (!data?.seats?.free) { if (cur !== 1) go(1); else Alert.alert(t('z_no_free')); return; }
    try { const r = await api.chainInvite(); await share(r.invite.url); load(); }
    catch (e) { Alert.alert(e instanceof ApiError ? e.message : t('error')); }
  };
  const start = async () => {
    try { await api.startChain(name.trim()); setName(''); load(); }
    catch (e) { Alert.alert(e instanceof ApiError ? e.message : t('error')); }
  };

  const showTabs = mode === 'ok' || mode === 'loading' || mode === 'error' || mode === 'offline';
  const shown = mode === 'offline' ? cache.data : data;
  const page = (i: number) => {
    if (mode === 'ok' || (mode === 'offline' && shown?.chain)) {
      const d = shown!;
      return [<ChainView key="c" data={d} onInvite={invite} sig={sig} refresh={refresh} />, <SeatsView key="s" data={d} onInvite={invite} onShare={share} refresh={refresh} />, <BranchView key="b" data={d} tree={mode === 'offline' ? cache.tree : tree} />, <RaceView key="r" data={d} board={board} refresh={refresh} />, <ClimbView key="l" data={d} refresh={refresh} />][i];
    }
    // Without my own chain id (still loading or failed) no lane can be reported, so nobody reports their own chain.
    if (i === 3) return <RaceView data={mode === 'none' ? data : null} board={board} refresh={refresh} reportable={mode === 'none'} />;
    if (i !== 0) return <StateView kind={mode === 'error' ? 'error' : 'loading'} />;
    if (mode === 'none') return (
      <StateView kind="none">
        <TextInput value={name} onChangeText={setName} placeholder={t('z_name')} placeholderTextColor={Z.muted} maxLength={40} style={s.input} accessibilityLabel={t('z_name')} />
        <ArrowButton label={t('z_start_btn')} onPress={start} />
        <Text style={s.small}>{t('z_creator_note')}</Text>
      </StateView>
    );
    if (mode === 'signin') return <StateView kind="none"><ArrowButton label={t('sign_in')} onPress={() => router.push('/sign-in')} /></StateView>;
    if (mode === 'closed') return <StateView kind="none"><Text style={s.small}>{t('soon')}</Text></StateView>;
    return <StateView kind={mode === 'error' ? 'error' : 'loading'} onRetry={mode === 'error' ? () => load() : undefined} />;
  };

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      <View style={s.top}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel={t('back')} hitSlop={12} style={s.back}><Icon name="back" size={22} color={Z.white} /></Pressable>
        <Text style={s.brand}>PROMOVOTE</Text>
        <Pressable onPress={() => WebBrowser.openBrowserAsync('https://promovote.com/zincir-kurallar').catch(() => Linking.openURL('https://promovote.com/zincir-kurallar'))} accessibilityRole="link" style={{ marginLeft: 'auto', minHeight: 44, minWidth: 44, justifyContent: 'center', paddingHorizontal: 4, flexShrink: 0 }}><Text style={s.rules} numberOfLines={1}>{t('z_rules')}</Text></Pressable>
      </View>
      {mode === 'offline' ? <Text style={[s.small, { paddingHorizontal: 16, opacity: 1 }]} accessibilityLiveRegion="polite"><Text style={s.offline}>{t('z_offline_t')}. </Text>{t('z_offline_p').replace('{ago}', ago(cache.at))}</Text> : null}
      <ScrollView
        ref={pager} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEnabled={showTabs}
        onMomentumScrollEnd={(e) => { const i = Math.round(e.nativeEvent.contentOffset.x / width); if (i !== cur) { setCur(i); if (i === 2) api.event('chain_tree_view'); } }}
        contentOffset={{ x: cur * width, y: 0 }}
        style={[s.fill, mode === 'offline' && { opacity: 0.55 }]}
        onLayout={(e) => setPageH(e.nativeEvent.layout.height)}
      >
        {(showTabs ? [0, 1, 2, 3, 4] : [0]).map((i) => <View key={i} style={{ width, height: pageH || undefined }}>{page(i)}</View>)}
      </ScrollView>
      {showTabs ? (
        <View style={[s.tabs, { paddingBottom: insets.bottom }]} accessibilityRole="tablist">
          {TABS.map((k, i) => (
            <Pressable key={k} onPress={() => go(i)} accessibilityRole="tab" accessibilityState={{ selected: cur === i }} style={s.tab}>
              {cur === i ? <Svg width={26} height={10} style={s.mark}><Path d="M2 1l11 7 11-7" fill="none" stroke={Z.accent} strokeWidth={3.5} /></Svg> : null}
              <Text style={[s.tabText, cur === i && { color: Z.white }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{up(t(k))}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: Z.page },
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8 },
  back: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', marginLeft: -6 },
  brand: { fontFamily: FONT.d7, fontSize: 18, letterSpacing: 1.1, color: Z.white },
  offline: { fontFamily: FONT.b7, fontSize: 13, color: Z.accent },
  rules: { fontFamily: FONT.b6, fontSize: 12, color: Z.muted, textDecorationLine: 'underline' },
  small: { fontFamily: FONT.b4, fontSize: 13, color: Z.muted, lineHeight: 18 },
  input: { height: 48, borderWidth: 2, borderColor: Z.white, color: Z.white, paddingHorizontal: 12, fontFamily: FONT.b6, fontSize: 16 },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: Z.line, backgroundColor: Z.page },
  tab: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  tabText: { fontFamily: FONT.d7, fontSize: 15, letterSpacing: 1.1, color: Z.muted },
  mark: { position: 'absolute', top: -1 },
});
