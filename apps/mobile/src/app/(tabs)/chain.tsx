// Chain race (Zincir Yarışı), direction 1 "Scoreboard" (founder decisions 2026-12-08). A tab since UI 1.2 (owner
// decision 2026-12-14): three segments side by side, My chain, Invites, Race, picked at the top; Branch and Climb open
// from rows inside My chain. /chain links still land here (?v= old page numbers map through lib/chain-pager
// startTarget). The API keeps the race switched off (404) until it opens; then this screen shows "not open".
import { useFonts } from 'expo-font';
import * as WebBrowser from 'expo-web-browser';
import * as Network from 'expo-network';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Alert, BackHandler, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '@/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, ApiError, type ChainBoard, type ChainTree, type MyChain } from '@/lib/api';
import { obj, parseChainBoard, parseChainTree, parseMyChain, readJson } from '@/lib/api-parse';
import { NOTE_KEY, noteInputFrom, readSnapshot, seenSnapshot } from '@/lib/chain-intro';
import { CHAIN_SEGMENTS, pageIndex, restingPage, startTarget, type ChainDetail } from '@/lib/chain-pager';
import { readSeen, signatureDelta } from '@/lib/chain-text';
import { errorKey } from '@/lib/error-text';
import { lang, t } from '@/lib/i18n';
import { useRoom } from '@/lib/use-room';
import { PAGE, titleSize } from '@/lib/window-shape';
import { useMe } from '@/lib/use-me';
import { InviteCodeEntry } from '@/ui/chain/InviteCodeEntry';

// Race rules in the app language (the page picks ?lang= first; in app browsers may not send the phone language).
const RULES_URL = `https://promovote.com/zincir-kurallar?lang=${lang}`;
import { CHAIN_CACHE, CHAIN_SEEN, chainMem, getBig, getLocal, setBig, setLocal } from '@/lib/store';
import { theme, TYPE } from '@/lib/theme';
import { Icon } from '@/ui/Icon';
import { KeyboardGroup, KeyboardSafeScroll } from '@/ui/KeyboardSafe';
import { Z } from '@/ui/chain/ChainArt';
import { CHAIN_FONTS } from '@/ui/chain/fonts';
import { fontGate } from '@/lib/font-gate';
import { asMember } from '@/lib/gate';
import { ago, ArrowButton, BranchView, ChainView, ClimbView, FONT, RaceView, SeatsView, shareInvite, StateView } from '@/ui/chain/ChainViews';

// Last good answer for the offline view: in memory for this run and in a file for a start without network
// (cleared on sign out, lib/use-me).
const cache = chainMem as { data: MyChain | null; tree: ChainTree | null; board: ChainBoard | null; at: string | null; seen: number | null | undefined; gen: number };
let busy = 0; // loads on their way; a background refresh skips while one runs
const POLL_MS = 30000; // light refresh while the screen is open (someone may take a seat)

type Mode = 'loading' | 'ok' | 'none' | 'error' | 'offline' | 'closed' | 'signin';
const TABS = CHAIN_SEGMENTS;
// The web menu floats at the top; the iOS tab bar floats over the bottom (Android's sits below the screen).
const WEB_MENU = Platform.OS === 'web' ? 64 : 0;
const TAB_BAR = Platform.OS === 'ios' ? 49 : 0;

export default function ChainScreen() {
  // Already loaded by the root layout before the splash hides; the gate only covers a failed or slow load.
  const [fontsOk, fontErr] = useFonts(CHAIN_FONTS);
  const insets = useSafeAreaInsets();
  const { width, sides } = useRoom();
  const params = useLocalSearchParams<{ v?: string }>();
  const [loadMode, setMode] = useState<Mode>('loading');
  const [data, setData] = useState<MyChain | null>(cache.data);
  const [tree, setTree] = useState<ChainTree | null>(cache.tree);
  const [board, setBoard] = useState<ChainBoard | null>(cache.board);
  const [cur, setCur] = useState(() => startTarget(params.v).page);
  // Branch or Climb opened from a row in My chain (a link with the old page 2 or 4 opens them directly).
  const [detail, setDetail] = useState<ChainDetail>(() => startTarget(params.v).detail);
  const openDetail = (d: ChainDetail) => { setDetail(d); if (d === 'branch') api.event('chain_tree_view'); };
  // Android back closes the detail first (the tab itself has nowhere to go back to).
  useEffect(() => {
    if (!detail) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setDetail(null); return true; });
    return () => sub.remove();
  }, [detail]);
  const [sig, setSig] = useState({ delta: 0, key: 0 });
  const [refreshing, setRefreshing] = useState(false);
  const [name, setName] = useState('');
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  // One writer per source (Mac mini test 4, 2026-12-11: on iOS a tap on SEATS opened BRANCH). The pager used to get
  // its position twice for one tap: scrollTo({ animated: true }) and a contentOffset prop that followed `cur`. On iOS
  // (Fabric) a changed contentOffset prop is written straight into the UIScrollView while the animated scroll is
  // still running; the animation most likely carries on from there and overshoots in the direction of travel
  // (clamped at the first and last page, which matches the report: CHAIN always right, CLIMB to SEATS gave CHAIN),
  // and the end of that animation came back as onMomentumScrollEnd, which set `cur` to the page it overshot to.
  // Now: the start offset is fixed at mount and never changes, a tap sets the page and then scrolls, and the end of
  // that tap scroll changes nothing when it lands on the tapped page. Other scrolls (a drag, VoiceOver moving to the
  // next page) set the page from the offset, so the bar always shows the page in view (lib/chain-pager, tested).
  const [startOffset] = useState(() => ({ x: startTarget(params.v).page * width, y: 0 }));
  const curRef = useRef(cur);
  const tapTarget = useRef<number | null>(null); // the page a tab tap is scrolling to
  const placed = useRef(false); // the pager got its first layout
  const select = (i: number) => { if (i === curRef.current) return; curRef.current = i; setCur(i); };
  // A new window width (split view, rotation) keeps the same page in view; skipped on the first render.
  const lastWidth = useRef(width);
  useEffect(() => {
    if (lastWidth.current === width) return;
    lastWidth.current = width;
    pager.current?.scrollTo({ x: curRef.current * width, animated: false });
  }, [width]);
  const [pageH, setPageH] = useState(0);
  // A guest gets the sign in view at once, without asking the server (UI review 1.1.2, PV-2 and PV-16: a broken
  // answer once showed a guest the chain name field). A signed in account without a profile finishes it first.
  // waiting: signed in, but the account could not be read yet. Never the guest view: the page asks the server itself and
  // shows the connection error with Try again.
  const { me, loading: meLoading, waiting, refresh: readAccount } = useMe();
  const guest = !meLoading && !me && !waiting;
  const guestRef = useRef(guest);
  useEffect(() => { guestRef.current = guest; }, [guest]);
  const mode: Mode = guest ? 'signin' : loadMode;
  const modeRef = useRef<Mode>('loading');
  useEffect(() => { modeRef.current = mode; }, [mode]);

  // quiet: a refresh in the background (polling, pull) keeps what is on screen if it fails.
  const load = useCallback(async (quiet = false) => {
    if (quiet && busy) return;
    if (guestRef.current) { setMode('signin'); return; }
    if (!quiet) setMode((m) => (m === 'ok' || m === 'offline' ? m : 'loading'));
    const gen = cache.gen;
    busy++;
    try {
      const [me, lb] = await Promise.all([api.myChain(), api.chainBoard()]);
      if (gen !== cache.gen) return; // signed out meanwhile (re-audit F4: checked before the board is written too)
      setBoard(lb); cache.board = lb;
      // Third audit G2: an account without a chain also drops the chain copy kept in memory.
      if (!me.chain) { Object.assign(cache, { data: null, tree: null, at: null }); setData(me); setTree(null); setMode('none'); setBig(CHAIN_CACHE, null); return; }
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
      if (gen !== cache.gen) return; // re-audit F4: a late failure for the previous account changes nothing
      if (e instanceof ApiError && e.status === 404) return setMode('closed');
      if (e instanceof ApiError && (e.status === 401 || e.code === 'onboarding_required')) return setMode('signin');
      if (e instanceof ApiError && e.status === 403) return setMode('closed');
      if (!cache.data) {
        // The saved copy goes through the same parsers as an answer (an old or damaged copy never crashes the screen).
        const raw = await getBig(CHAIN_CACHE).then((x) => obj(readJson(x))).catch(() => ({} as Record<string, unknown>));
        if (gen !== cache.gen) return; // third audit G2: a sign out or account change while the file was read
        // An unreadable copy is no copy (parseMyChain throws on a broken answer).
        let data: MyChain | null = null;
        try { data = parseMyChain(raw.data); } catch { data = null; }
        if (data?.chain) {
          const saved = { data, tree: raw.tree ? parseChainTree(raw.tree) : null, board: raw.board ? parseChainBoard(raw.board) : null, at: typeof raw.at === 'string' ? raw.at : null };
          Object.assign(cache, saved); setTree(saved.tree); setBoard((b) => b || saved.board);
        }
      }
      const net = await Network.getNetworkStateAsync().catch(() => null);
      if (gen !== cache.gen) return;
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
  // Audit 2026-12-16, P3 (privacy): the tab stays mounted, so after a sign out and a sign in with another account it
  // showed the previous account's chain (names, rank, invite links) until the new answer came. A new account (or a
  // sign out, which bumps the cache generation) clears everything on screen first.
  const who = me?.user?.id ?? null;
  const shownFor = useRef<{ who: string | null; gen: number }>({ who, gen: cache.gen });
  useEffect(() => {
    const was = shownFor.current;
    if (was.who === who && was.gen === cache.gen) return;
    shownFor.current = { who, gen: cache.gen };
    if (was.who === null && was.gen === cache.gen) {
      // The first answer for the same session, nothing to hide. Signed in from this tab: the page asked before the
      // account was known and shows the guest view or an error, so it asks again.
      if (who && (modeRef.current === 'signin' || modeRef.current === 'error')) load();
      return;
    }
    // The first account of this start is no change of account: a link to Branch or Climb stays open.
    const before = was.who;
    const id = setTimeout(() => { setData(null); setTree(null); setBoard(null); setDetail(null); setMode('loading'); if (before === null) setDetail(startTarget(params.v).detail); if (who) load(); }, 0);
    return () => clearTimeout(id);
  }, [who]); // eslint-disable-line react-hooks/exhaustive-deps
  // Signed in, but the account could not be read yet: the sign in view from before the sign in must not stay.
  useEffect(() => { if (waiting && modeRef.current === 'signin') load(); }, [waiting, load]);
  const onRefresh = useCallback(async () => { setRefreshing(true); await load(true); setRefreshing(false); }, [load]);
  const refresh = { refreshing, onRefresh };

  // A tap on the tab in view only makes sure the page sits straight (no target: its end event, if any, just follows the page).
  const go = (i: number) => { const move = i !== curRef.current; select(i); tapTarget.current = move ? i : null; pager.current?.scrollTo({ x: i * width, animated: true }); };
  const share = async (url: string) => { api.event('chain_invite_share'); await shareInvite(url); };
  const invite = async () => {
    if (!data?.seats?.free) { if (cur !== 1) go(1); else Alert.alert(t('z_no_free')); return; }
    try { const r = await api.chainInvite(); await share(r.invite.url); load(); }
    catch (e) { Alert.alert(t(errorKey(e instanceof ApiError ? e : null))); }
  };
  const starting = useRef(false); // Return and the button can both start: one request at a time
  const start = async () => {
    if (starting.current) return;
    starting.current = true;
    try { await api.startChain(name.trim()); setName(''); load(); }
    catch (e) {
      const err = e instanceof ApiError ? e : null;
      Alert.alert(t(errorKey(err, 'chain')));
      // The chain may exist already (an earlier answer got lost): look, and show it instead of the empty name form.
      if (!err || err.status === 0 || err.code === 'already_in_chain') load(true);
    }
    finally { starting.current = false; }
  };

  const showTabs = mode === 'ok' || mode === 'loading' || mode === 'error' || mode === 'offline';
  // Without tabs the pager holds one page: put it in view (a promovote://chain?v=3 link or a swipe while loading left
  // the offset on page 3, and the single page sat off screen) and start over on CHAIN when the tabs come back.
  const [hadTabs, setHadTabs] = useState(showTabs);
  if (hadTabs !== showTabs) { setHadTabs(showTabs); if (!showTabs) setCur(0); }
  // Audit 2026-12-16, P7: a link that arrives while the tab is open (promovote://chain?v=3) moves to its page too,
  // not only the first mount. Re-audit F5: while the pages are hidden (guest, no chain, race closed) the target waits
  // and is applied when the pages come back, so the single page is never scrolled out of view.
  const lastV = useRef(params.v);
  const pendingV = useRef<ReturnType<typeof startTarget> | null>(null);
  const goTo = (target: ReturnType<typeof startTarget>) => {
    select(target.page); setDetail(target.detail);
    pager.current?.scrollTo({ x: target.page * width, animated: false });
  };
  useEffect(() => {
    if (showTabs) {
      const p = pendingV.current; pendingV.current = null;
      if (p) { const id = setTimeout(() => goTo(p), 0); return () => clearTimeout(id); }
      return;
    }
    tapTarget.current = null; curRef.current = 0;
    pager.current?.scrollTo({ x: 0, animated: false });
  }, [showTabs]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (lastV.current === params.v) return;
    lastV.current = params.v;
    if (params.v === undefined) return;
    const target = startTarget(params.v);
    if (!showTabs) { pendingV.current = target; return; }
    const id = setTimeout(() => goTo(target), 0);
    return () => clearTimeout(id);
  }, [params.v]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = mode === 'offline' ? cache.data : data;
  const page = (i: number) => {
    if (mode === 'ok' || (mode === 'offline' && shown?.chain)) {
      const d = shown!;
      const mine = detail === 'branch' ? <BranchView key="b" data={d} tree={mode === 'offline' ? cache.tree : tree} />
        : detail === 'climb' ? <ClimbView key="l" data={d} refresh={refresh} />
        : <ChainView key="c" data={d} onInvite={invite} sig={sig} refresh={refresh} onOpen={openDetail} />;
      return [
        detail ? (
          <View key="m" style={s.fill}>
            <Pressable onPress={() => setDetail(null)} accessibilityRole="button" style={s.detailBack}>
              <Icon name="back" size={20} color={Z.white} />
              <Text style={s.detailBackText} numberOfLines={1}>{t('z_seg_mine')}</Text>
            </Pressable>
            {mine}
          </View>
        ) : mine,
        <SeatsView key="s" data={d} onInvite={invite} onShare={share} refresh={refresh} />,
        <RaceView key="r" data={d} board={board} refresh={refresh} />,
      ][i];
    }
    // Without my own chain id (still loading or failed) no lane can be reported, so nobody reports their own chain.
    if (i === 2) return <RaceView data={mode === 'none' ? data : null} board={board} refresh={refresh} reportable={mode === 'none'} />;
    if (i !== 0) return <StateView kind={mode === 'error' ? 'error' : 'loading'} />;
    // The name field and the start button scroll above the keyboard (Mac mini test 5: on iPhone SE and small Android
    // both were under it in all 6 languages).
    if (mode === 'none') return (
      <KeyboardSafeScroll style={s.fill} contentContainerStyle={{ flexGrow: 1 }}>
        <StateView kind="none">
          <KeyboardGroup style={{ gap: 12 }}>
            <TextInput value={name} onChangeText={setName} placeholder={t('z_name')} placeholderTextColor={Z.muted} maxLength={40} style={s.input} accessibilityLabel={t('z_name')}
              returnKeyType="go" onSubmitEditing={() => { if (name.trim()) start(); }} />
            <ArrowButton label={t('z_start_btn')} onPress={start} />
          </KeyboardGroup>
          <Text style={s.small}>{t('z_creator_note')}</Text>
          <InviteCodeEntry />
        </StateView>
      </KeyboardSafeScroll>
    );
    // Mac test 1.2.0 T3 (iPhone SE, largest accessibility text): the centered guest and closed views scroll when they do
    // not fit, so the top starts under the header and the button stays reachable.
    if (mode === 'signin') return <KeyboardSafeScroll style={s.fill} contentContainerStyle={{ flexGrow: 1 }}><StateView kind="guest"><ArrowButton label={me?.needsOnboarding ? t('finish_profile') : t('sign_in')} onPress={() => (me?.needsOnboarding ? router.navigate('/me') : asMember(() => { load(); }))} /><InviteCodeEntry /></StateView></KeyboardSafeScroll>;
    if (mode === 'closed') return <ScrollView style={s.fill} contentContainerStyle={{ flexGrow: 1 }}><StateView kind="none"><Text style={s.small}>{t('soon')}</Text></StateView></ScrollView>;
    return <StateView kind={mode === 'error' ? 'error' : 'loading'} onRetry={mode === 'error' ? () => { if (waiting) readAccount(); load(); } : undefined} />;
  };

  if (!fontGate(fontsOk, fontErr)) return <View style={s.root} />;
  return (
    <View style={[s.root, sides, { paddingTop: insets.top + WEB_MENU, paddingBottom: TAB_BAR ? TAB_BAR + insets.bottom : 0 }]}>
      <View style={[PAGE, s.top]}>
        {/* Mac test 1.2.0 T3 (iPhone SE, largest accessibility text): the title broke letter by letter next to Race rules. */}
        <Text style={[s.brand, titleSize(width)]} accessibilityRole="header" numberOfLines={1} maxFontSizeMultiplier={1.6}>{t('tab_chain')}</Text>
        <Pressable onPress={() => WebBrowser.openBrowserAsync(RULES_URL).catch(() => Linking.openURL(RULES_URL))} accessibilityRole="link" style={s.rulesBtn}>
          <Text style={s.rules} adjustsFontSizeToFit minimumFontScale={0.75} numberOfLines={1} maxFontSizeMultiplier={1.3}>{t('z_rules')}</Text>
          <Icon name="link" size={14} color={Z.white} />
        </Pressable>
      </View>
      {showTabs ? (
        <View style={[PAGE, s.tabs, width < 360 && { columnGap: 15 }]} accessibilityRole="tablist">
          {TABS.map((k, i) => (
            <Pressable key={k} onPress={() => { if (i === 0 && cur === 0) setDetail(null); go(i); }} accessibilityRole="tab" accessibilityState={{ selected: cur === i }} style={s.tab}>
              <Text style={[s.tabText, cur === i && s.tabTextOn]} numberOfLines={2} maxFontSizeMultiplier={1.4}>{t(k)}</Text>
              <View style={[s.tabLine, cur === i && s.tabLineOn]} />
            </Pressable>
          ))}
        </View>
      ) : null}
      {mode === 'offline' ? <Text style={[s.small, { paddingHorizontal: 16, opacity: 1 }]} accessibilityLiveRegion="polite"><Text style={s.offline}>{t('z_offline_t')}. </Text>{t('z_offline_p').replace('{ago}', ago(cache.at))}</Text> : null}
      <ScrollView
        ref={pager} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEnabled={showTabs}
        onScrollBeginDrag={() => { tapTarget.current = null; }}
        // The end of a drag: iOS tells where paging will stop (a release that pages back sends no momentum end);
        // elsewhere only a drag released right on a page is an answer. A drag that goes on settles in the momentum end.
        onScrollEndDrag={(e) => {
          const aim = (e.nativeEvent as { targetContentOffset?: { x: number } }).targetContentOffset;
          const r = aim ? pageIndex(aim.x, width, TABS.length) : restingPage(e.nativeEvent.contentOffset.x, width, TABS.length);
          if (r !== null) select(r);
        }}
        // A tap scroll that was cut short by the next tap (Android sends a momentum end at the halfway offset) changes
        // nothing; any other scroll end sets the page in view.
        onMomentumScrollEnd={(e) => {
          const p = pageIndex(e.nativeEvent.contentOffset.x, width, TABS.length), aim = tapTarget.current;
          if (aim !== null && p !== aim) return;
          tapTarget.current = null;
          if (aim === null) select(p);
        }}
        contentOffset={startOffset}
        style={[s.fill, mode === 'offline' && { opacity: 0.55 }]}
        onLayout={(e) => {
          setPageH(e.nativeEvent.layout.height);
          // The pager can mount after the font gate, later than the effects above: put the page in view once here.
          if (!placed.current) { placed.current = true; pager.current?.scrollTo({ x: (showTabs ? curRef.current : 0) * width, animated: false }); }
        }}
      >
        {(showTabs ? [0, 1, 2] : [0]).map((i) => <View key={i} style={{ width, height: pageH || undefined }}><View style={[PAGE, s.fill]}>{page(i)}</View></View>)}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: Z.page },
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 4 },
  brand: { fontFamily: FONT.d7, ...TYPE.title, color: Z.white, flexShrink: 0 },
  rulesBtn: { marginLeft: 'auto', minHeight: 44, minWidth: 44, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 4, flexShrink: 1 },
  offline: { fontFamily: FONT.b7, fontSize: 13, color: Z.accent },
  rules: { fontFamily: FONT.b6, fontSize: 15, color: Z.white, flexShrink: 1 },
  small: { fontFamily: FONT.b4, fontSize: 13, color: Z.muted, lineHeight: 18 },
  input: { minHeight: 52, borderRadius: 16, backgroundColor: Z.section, color: Z.white, paddingHorizontal: 16, fontFamily: FONT.b6, fontSize: 16 },
  // Words with a line under the picked one, as on the profile and in Explore; the row wraps before a word breaks.
  tabs: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, paddingHorizontal: 16, marginBottom: 4 },
  tab: { minHeight: 44, justifyContent: 'center', paddingVertical: 8 },
  tabText: { fontFamily: FONT.b6, fontSize: 16, lineHeight: 21, color: Z.muted },
  tabTextOn: { fontFamily: FONT.b7, color: Z.white },
  tabLine: { position: 'absolute', left: 0, right: 0, bottom: 3, height: 3 },
  tabLineOn: { backgroundColor: Z.white },
  detailBack: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 12, alignSelf: 'flex-start' },
  detailBackText: { fontFamily: FONT.b6, fontSize: 15, color: Z.white },
});
