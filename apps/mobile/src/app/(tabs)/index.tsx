// Home feed: vertical promos with tabs (founder decision 2026-10-07).
// Today's Drop: the same 7 promos for everyone today, a progress counter and an end card, then optional
// "keep watching" into the fair rotation (same rules as the website). New and Team picks are server lists.
// Team picks are chosen by the PromoVote team and never paid. Charts live in Explore.
// Following (founder request 2026-10-07): new promos from followed creators, newest first, no ranking and no Boost.
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { ActivityIndicator, FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ViewToken } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { setStatusBarStyle } from 'expo-status-bar';

import { api, type Promo, type ScoutSummary } from '@/lib/api';
import { nextRound } from '@/lib/fair-queue';
import { chainHref, setFeedVisible, STRIP_KEY, shouldShowStrip } from '@/lib/chain-intro';
import { callsMadeToday, dropEndLines, firstResultAt, nextDropAt, oneDot, type EndLine } from '@/lib/drop-end';
import { fillText, groupNum } from '@/lib/chain-text';
import { useFlags } from '@/lib/flags';
import { getLocal, setLocal } from '@/lib/store';
import { lang, t, tn } from '@/lib/i18n';
import { D, theme, F } from '@/lib/theme';
import { reminderOn, turnOnReminder } from '@/lib/reminder';
import { guestCallCount } from '@/lib/guest-calls';
import { useMe } from '@/lib/use-me';
import { useViewerState, useViewerStateLoaded } from '@/lib/viewer-state';
import { Button } from '@/ui/Pill';
import { Icon } from '@/ui/Icon';
import { PromoReel } from '@/ui/PromoReel';
import { ResultReveal } from '@/ui/ResultReveal';
import { Fade } from '@/ui/Fade';
import { ErrorView } from '@/ui/ErrorView';

type Item = { key: string; promo: Promo; end?: false } | { key: string; end: true; promo?: undefined };
// On web, NativeTabs draws the app menu as a floating bar at the top; keep the home tabs below it.
const WEB_MENU = Platform.OS === 'web' ? 64 : 0;
// On iOS the native tab bar floats over the screen (about 49 pt plus the home indicator), so the call bar
// and buttons are lifted above it. Android's bottom navigation sits below the content.
const TAB_BAR = Platform.OS === 'ios' ? 49 : 0;
type Tab = 'drop' | 'following' | 'new' | 'picks';

const TABS: { id: Tab; label: Parameters<typeof t>[0] }[] = [
  { id: 'drop', label: 'home_drop' },
  { id: 'following', label: 'home_following' },
  { id: 'new', label: 'home_new' },
  { id: 'picks', label: 'home_picks' },
];
const EMPTY: Record<Tab, Parameters<typeof t>[0]> = { drop: 'new_empty', following: 'following_empty', new: 'new_empty', picks: 'featured_empty' };

export default function Feed() {
  const { v } = useLocalSearchParams<{ v?: string }>();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('drop');
  const [dropSize, setDropSize] = useState(0);
  // UTC date of today's drop (/v1/drop `day`), for "new drop at" on the end card.
  const [dropDay, setDropDay] = useState('');
  const [all, setAll] = useState<Promo[] | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState(false);
  const [height, setHeight] = useState(0);
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(true);
  const [focused, setFocused] = useState(true);
  // The feed is always dark (video), so the status bar stays light here even in the light theme.
  useFocusEffect(useCallback(() => {
    setFocused(true); setStatusBarStyle('light');
    return () => { setFocused(false); setStatusBarStyle(theme.scheme === 'light' ? 'dark' : 'light'); };
  }, []));
  const vs = useViewerState();
  const { me, loading: meLoading } = useMe();
  const blocked = vs.blocked;
  const callsNow = useRef(vs.calls);
  useEffect(() => { callsNow.current = vs.calls; }, [vs.calls]);
  // -1 = first visit (no calls yet), 0 = nothing new for this scout today, n = new promos in today's drop.
  const [fresh, setFresh] = useState(-1);
  const vsLoaded = useViewerStateLoaded();
  const stateReady = !meLoading && (!me?.profile || vsLoaded);
  const bottomInset = TAB_BAR ? TAB_BAR + insets.bottom : 0;
  const seen = useRef<Record<string, number>>({});
  const interestsRef = useRef<string[]>([]);
  useEffect(() => { interestsRef.current = me?.profile?.interests || []; }, [me]);
  const round = useRef(0);

  const append = useCallback((pool: Promo[], first?: Promo) => {
    setItems((prev) => {
      const last = prev[prev.length - 1]?.promo?.creator.handle;
      let next = nextRound(pool, seen.current, lang, last, interestsRef.current);
      if (first) next = [first, ...next.filter((p) => p.id !== first.id)];
      round.current += 1;
      return [...prev, ...next.map((p) => ({ key: `${round.current}-${p.id}`, promo: p }))];
    });
  }, []);

  // Loads the selected tab. A deep link (?v=slug) plays first.
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    // Signed in: wait for the viewer's calls so "uncalled first" is right on a normal app open.
    if (!stateReady) return;
    let alive = true;
    const load = tab === 'drop'
      ? Promise.all([api.drop(), api.feed()]).then(([d, f]) => {
        // The server sends a pool of up to 21. Returning scouts get the ones they have not called yet first,
        // so tomorrow's drop is not mostly yesterday's promos.
        const uncalled = d.promos.filter((p) => !callsNow.current[p.id]);
        const pick = [...uncalled, ...d.promos.filter((p) => callsNow.current[p.id])].slice(0, d.size || 7);
        setFresh(Object.keys(callsNow.current).length ? Math.min(uncalled.length, d.size || 7) : -1);
        setDropDay(d.day);
        return { drop: pick, pool: f.promos };
      })
      : tab === 'following' && !me?.profile
        ? Promise.resolve({ drop: [] as Promo[], pool: [] as Promo[] })
        : api.home(tab === 'picks' ? 'featured' : tab === 'following' ? 'following' : 'new').then((r) => ({ drop: r.promos, pool: r.promos }));
    load.then(({ drop, pool }) => {
      if (!alive) return;
      setAll(pool);
      setActive(0);
      const linked = v ? pool.find((p) => p.slug === v || p.id === v) : undefined;
      const list = linked ? [linked, ...drop.filter((p) => p.id !== linked.id)] : drop;
      const mapped: Item[] = list.map((p) => ({ key: `${tab}-${p.id}`, promo: p }));
      if (tab === 'drop') { api.event('drop_view'); setDropSize(list.length); mapped.push({ key: 'drop-end', end: true }); }
      setItems(mapped);
    }).catch(() => { if (alive) setError(true); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v, attempt, tab, stateReady, tab === 'following' ? vs.following.length : 0]);

  // Resets the list right away so the old tab never flashes while the new one loads.
  const selectTab = (next: Tab) => {
    if (next === tab) return;
    setAll(null);
    setItems([]);
    setActive(0);
    setTab(next);
  };

  const onViewable = useCallback(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const first = viewableItems.find((x) => x.isViewable);
    if (first?.index != null) setActive(first.index);
  }, []);

  // Keep watching: add the next fair round and glide to its first promo (the end card stays behind it).
  const listRef = useRef<FlatList<Item>>(null);
  const scrollTo = useRef<number | null>(null);
  const keepWatching = () => { if (all) append(all); };
  const keepWatchingNow = () => {
    const data = blocked.length ? items.filter((i) => !i.promo || !blocked.includes(i.promo.creator.handle)) : items;
    scrollTo.current = data.findIndex((i) => i.end) + 1;
    keepWatching();
  };
  useEffect(() => {
    const i = scrollTo.current;
    if (i == null || i <= 0 || i >= items.length) return;
    scrollTo.current = null;
    requestAnimationFrame(() => listRef.current?.scrollToIndex({ index: i, animated: true }));
  }, [items.length]);
  const shownItems = blocked.length ? items.filter((i) => !i.promo || !blocked.includes(i.promo.creator.handle)) : items;
  const onPromo = !!shownItems[active]?.promo;
  // The chain intro popup opens only over a playing feed (lib/chain-intro introDue): this screen in front, the list
  // loaded and a promo on screen, never the loading screen, an error or the end card.
  const feedVisible = focused && !error && !!all && height > 0 && onPromo;
  useEffect(() => { setFeedVisible(feedVisible); }, [feedVisible]);
  useEffect(() => () => setFeedVisible(false), []);

  // Swipe left on a promo plays the same creator's other promos (founder rule, CLAUDE.md); tabs change by tap.
  // Vertical moves fail the gesture right away, and the screen edges are left to the system back gesture.
  const swipe = Gesture.Pan().runOnJS(true).activeOffsetX([-24, 24]).failOffsetY([-14, 14]).hitSlop({ left: -24, right: -24 }).onEnd((e) => {
    if (!(e.translationX < -60 || e.velocityX < -600)) return;
    const item = items.filter((x) => !x.promo || !blocked.includes(x.promo.creator.handle))[active];
    if (!item?.promo) return;
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    router.push({ pathname: '/play/[handle]', params: { handle: item.promo.creator.handle, start: item.promo.slug } });
  });

  const onSeen = useCallback((id: string) => { seen.current[id] = (seen.current[id] || 0) + 1; }, []);

  // Scout strip on Today's Drop (route A, 2026-10-29): the call game is visible from the first second, with the
  // scout's score, streak and right calls. Refreshed on focus and after each new call. Creators cannot vote: no strip.
  const isScout = me?.profile?.type === 'scout';
  const [scout, setScout] = useState<ScoutSummary | null>(null);
  const callCount = Object.keys(vs.calls).length;
  useEffect(() => {
    if (!isScout || !focused) return;
    let alive = true;
    api.scout().then((r) => { if (alive) setScout(r); }).catch(() => {});
    return () => { alive = false; };
  }, [isScout, focused, callCount]);
  const fill = (key: Parameters<typeof t>[0], vars: Record<string, number>) => Object.entries(vars).reduce((a, [k, n]) => a.replace(`{${k}}`, String(n)), t(key));
  const stripText = !isScout || !scout || (!scout.score && !scout.resolved)
    ? t('strip_guest')
    : [fill('strip_score', { n: scout.score }),
      scout.streak?.weeks ? fill('strip_streak', { n: scout.streak.weeks }) : '',
      scout.resolved ? fill('strip_right', { n: scout.right, m: scout.resolved }) : ''].filter(Boolean).join('  ·  ');
  const showStrip = tab === 'drop' && dropSize > 0 && active < dropSize && me?.profile?.type !== 'creator';

  if (error) {
    // A failed request (no connection, server error, an answer the app cannot read): the shared error view, never the
    // end card or an empty text (UI review 1.1.2, PV-16).
    return <ErrorView onDark style={styles.center} onRetry={() => { setError(false); setAll(null); setItems([]); setAttempt((n) => n + 1); }} />;
  }
  return (
    <GestureDetector gesture={swipe}>
    <View style={styles.root} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      {!all || !height ? (
        <View style={styles.center}><ActivityIndicator color={D.lime} /></View>
      ) : !items.length ? (
        <View style={styles.center}>
          <Text style={styles.msg}>{t(tab === 'following' && !me?.profile ? 'following_guest' : EMPTY[tab])}</Text>
          {tab === 'following' ? (
            <View style={{ width: 220, marginTop: 18 }}>
              {me?.profile
                ? <Button onDark label={t('find_creators')} onPress={() => router.navigate('/explore')} />
                : <Button onDark label={t('sign_in')} onPress={() => router.push('/sign-in')} />}
            </View>
          ) : null}
        </View>
      ) : (
        <FlatList
          ref={listRef}
          key={`${tab}-${v || 'feed'}`}
          data={shownItems}
          keyExtractor={(i) => i.key}
          renderItem={({ item, index }) => item.end ? (
            <EndCard height={height} day={dropDay} guest={!me} onMore={keepWatchingNow} onExplore={() => router.navigate('/explore')} />
          ) : (
            <PromoReel promo={item.promo} active={focused && index === active} height={height} muted={muted} onSeen={onSeen} bottomInset={bottomInset} />
          )}
          pagingEnabled
          snapToInterval={height}
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
          onEndReached={() => { if (tab === 'drop' && items.length > dropSize + 1) keepWatching(); }}
          onEndReachedThreshold={2}
          windowSize={3}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
        />
      )}
      <ResultReveal enabled={focused} />
      <Fade colors={['rgba(0,0,0,0.82)', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']} locations={[0, 0.55, 1]} style={[styles.scrim, { height: insets.top + WEB_MENU + 150 }]} />
      <View style={[styles.top, { paddingTop: insets.top + 6 + WEB_MENU }]} pointerEvents="box-none">
        <View style={styles.bar} pointerEvents="box-none">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexShrink: 1 }} contentContainerStyle={styles.tabs} accessibilityRole="tablist">
            {TABS.map((x) => {
              const on = x.id === tab;
              return (
                <Pressable
                  key={x.id}
                  onPress={() => selectTab(x.id)}
                  style={styles.tab}
                  hitSlop={6}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                >
                  <Text style={[styles.tabText, on && styles.tabOn]} maxFontSizeMultiplier={1.3}>{t(x.label)}</Text>
                  <View style={[styles.dot, on && styles.dotOn]} />
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={{ flexGrow: 1, minWidth: 6 }} />
          <Pressable onPress={() => setMuted(!muted)} style={styles.sound} accessibilityRole="button" accessibilityLabel={muted ? t('sound_on') : t('sound_off')}>
            <Icon name={muted ? 'mute' : 'sound'} size={20} />
          </Pressable>
        </View>
        {tab === 'drop' && dropSize > 0 && active < dropSize ? (
          <View style={styles.stripRow} pointerEvents="box-none">
            {showStrip ? (
              <Pressable onPress={() => router.navigate(isScout ? '/me' : '/sign-in')} style={styles.strip} accessibilityRole="button" hitSlop={4}>
                <Icon name="chevrons" size={14} color={D.lime} />
                <Text style={styles.stripText} numberOfLines={1} maxFontSizeMultiplier={1.2}>{stripText}</Text>
              </Pressable>
            ) : null}
            <View style={{ flexGrow: 1 }} />
            <Text style={styles.counter} accessibilityLabel={`${active + 1} / ${dropSize}`} maxFontSizeMultiplier={1.2}>{active + 1} / {dropSize}</Text>
          </View>
        ) : null}
        {tab === 'picks' && items.length > 0 && active === 0 ? <Text style={styles.note} maxFontSizeMultiplier={1.3}>{t('featured_note')}</Text> : null}
        {tab === 'drop' && fresh > 0 && active === 0 ? <Text style={styles.note} maxFontSizeMultiplier={1.3}>{t('drop_fresh').replace('{n}', String(fresh))}</Text> : null}
        {tab === 'drop' && fresh === 0 && active === 0 ? <Text style={styles.note} maxFontSizeMultiplier={1.3}>{t('drop_nothing_new')}</Text> : null}
        {/* Never over the end card, which has its own chain line (UI review 1.1.2, PV-9: the message showed twice). */}
        {active <= 2 && onPromo ? <ChainStrip isScout={isScout} /> : null}
      </View>
    </View>
    </GestureDetector>
  );
}

// Shown after the 7th promo of Today's Drop: a finite day, then optional endless watching. It gives a reason to come
// back (UI review 1.1.2, PV-9): calls today, the first result date, the next drop time (lib/drop-end, tested); a
// value the app does not know is left out.
function EndCard({ height, day, guest, onMore, onExplore }: {
  height: number; day: string; guest: boolean; onMore: () => void; onExplore: () => void;
}) {
  useEffect(() => { api.event('drop_complete'); }, []);
  const vs = useViewerState();
  // After a finished drop (signed in), offer the daily reminder once. Local notification only.
  const [remind, setRemind] = useState<'hidden' | 'offer' | 'on' | 'denied'>('hidden');
  useEffect(() => {
    if (guest || Platform.OS === 'web') return;
    let alive = true;
    reminderOn().then((on) => { if (alive && !on) setRemind('offer'); });
    return () => { alive = false; };
  }, [guest]);
  // The moment the card was reached: enough for "today" and "tomorrow" on this card.
  const [now] = useState(() => Date.now());
  const calls = Object.values(vs.calls);
  const lines = dropEndLines({
    guest, guestCalls: guest ? guestCallCount() : 0, callsToday: callsMadeToday(calls, now),
    firstResultMs: firstResultAt(calls, now), nextDropMs: nextDropAt(day, now), nowMs: now,
  });
  const text = lines.map(endText).join(' ');
  return (
    <View style={[styles.end, { height }]}>
      <Icon name="chevrons" size={44} color={D.lime} />
      <Text style={styles.endTitle} accessibilityRole="header">{t('drop_done_t')}</Text>
      <Text style={styles.endText}>{text}</Text>
      <View style={{ width: '100%', maxWidth: 320, gap: 10, marginTop: 18 }}>
        {guest ? <Button onDark label={t('sign_in')} onPress={() => router.push('/sign-in')} /> : null}
        {remind === 'offer' ? <Button onDark label={t('remind_me')} onPress={() => turnOnReminder().then((ok) => { setRemind(ok ? 'on' : 'denied'); if (ok) api.event('reminder_on'); })} /> : null}
        {remind === 'on' ? <Text style={styles.endText}>{t('remind_on')}</Text> : null}
        {remind === 'denied' ? <Text style={styles.endText}>{t('remind_denied')}</Text> : null}
        {!guest ? <ChainLine /> : null}
        <Button onDark label={t('keep_watching')} ghost={guest || remind === 'offer'} onPress={onMore} />
        <Button onDark label={t('tab_explore')} ghost onPress={onExplore} />
      </View>
    </View>
  );
}

function endText(l: EndLine): string {
  const at = l.at ?? 0;
  return oneDot(fillText(l.n !== undefined ? tn(l.key, l.n) : t(l.key), {
    n: l.n ?? 0,
    date: new Date(at).toLocaleDateString(lang, { day: 'numeric', month: 'short' }),
    time: new Date(at).toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' }),
  }, lang));
}

// Chain race line on the drop end card (expert review 2026-12-08): only the viewer's own state, never a friend's
// name. Hidden while the race is off (the API answers 404).
function ChainLine() {
  const [txt, setTxt] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    api.myChain().then((r) => { if (alive) setTxt(r.chain ? fillText(tn('z_drop_line', r.chain.live), { name: r.chain.name, n: groupNum(r.chain.live, lang) }, lang) : t('z_drop_start')); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  if (!txt) return null;
  return (
    <Pressable onPress={() => router.push(chainHref(false))} accessibilityRole="button" style={({ pressed }) => [{ minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }, pressed && { opacity: 0.8 }]}>
      <Icon name="chevrons" size={18} color={D.lime} />
      <Text style={{ flex: 1, color: '#fff', fontSize: 14, fontWeight: '600' }}>{txt}</Text>
    </Pressable>
  );
}

// Chain race strip (1.1.0): a scout without a chain sees it at most once a week while the race is on; never creators,
// never guests (they get the intro popup). Dismissible; rules in lib/chain-intro (tested).
function ChainStrip({ isScout }: { isScout: boolean }) {
  const flags = useFlags();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!flags.chainRace || !isScout) return;
    let alive = true;
    Promise.all([getLocal(STRIP_KEY), api.myChain().then((r) => !!r.chain).catch(() => null)]).then(([last, hasChain]) => {
      if (!alive || !shouldShowStrip({ flags, isScout, hasChain, lastShown: last, nowMs: Date.now() })) return;
      setLocal(STRIP_KEY, new Date().toISOString());
      setShow(true);
      api.event('chain_strip_view');
    });
    return () => { alive = false; };
  }, [flags, isScout]);
  if (!show || !flags.chainRace || !isScout) return null;
  return (
    <View style={styles.chainStrip}>
      <Pressable onPress={() => { setShow(false); api.event('chain_strip_go'); router.push(chainHref(!isScout)); }} accessibilityRole="button" style={styles.chainStripMain}>
        <Icon name="chevrons" size={16} color={D.lime} />
        <Text style={styles.chainStripText} maxFontSizeMultiplier={1.3}>{t('z_strip')}</Text>
      </Pressable>
      <Pressable onPress={() => setShow(false)} accessibilityRole="button" accessibilityLabel={t('z_strip_close')} style={styles.chainStripX} hitSlop={4}>
        <Icon name="close" size={16} color="#fff" />
      </Pressable>
    </View>
  );
}

const shadow = { textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4 } as const;
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: D.bg, padding: 32 },
  msg: { color: D.text2, fontSize: 15, lineHeight: 21, textAlign: 'center', maxWidth: 320 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 12 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tabs: { gap: 10, paddingHorizontal: 2, alignItems: 'center' },
  tab: { alignItems: 'center', paddingVertical: 6 },
  tabText: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600', ...shadow },
  tabOn: { color: '#fff', fontWeight: '800' },
  dot: { marginTop: 5, width: 18, height: 3, borderRadius: 2, backgroundColor: 'transparent' },
  dotOn: { backgroundColor: D.lime },
  sound: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(28,28,30,0.72)', alignItems: 'center', justifyContent: 'center' },
  stripRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  strip: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, minHeight: 30, backgroundColor: 'rgba(28,28,30,0.72)', borderRadius: 99, paddingHorizontal: 10 },
  stripText: { color: '#fff', fontSize: 13, fontWeight: '700', flexShrink: 1, fontVariant: ['tabular-nums'] },
  counter: { marginRight: 4, color: '#fff', fontSize: 13, fontWeight: '700', backgroundColor: 'rgba(28,28,30,0.72)', borderRadius: 99, paddingHorizontal: 10, paddingVertical: 5, overflow: 'hidden', fontVariant: ['tabular-nums'] },
  end: { alignItems: 'center', justifyContent: 'center', backgroundColor: D.bg, padding: 32, gap: 8 },
  endTitle: { color: D.text, fontSize: 26, ...F.display, textAlign: 'center', marginTop: 8 },
  endText: { color: D.text2, fontSize: 15, lineHeight: 21, textAlign: 'center', maxWidth: 320 },
  note: { alignSelf: 'flex-start', marginTop: 8, marginLeft: 4, maxWidth: 320, color: '#fff', fontSize: 12, fontWeight: '600', backgroundColor: 'rgba(10,10,10,0.78)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, overflow: 'hidden' },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0 },
  chainStrip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', maxWidth: 360, marginTop: 8, marginLeft: 4, backgroundColor: '#0B1B3A', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' },
  chainStripMain: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, minHeight: 44, paddingLeft: 12, paddingVertical: 8 },
  chainStripText: { color: '#fff', fontSize: 13, lineHeight: 18, fontWeight: '600', flexShrink: 1 },
  chainStripX: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
