// Home feed: vertical promos with tabs (founder decision 2026-10-07).
// Today's Drop: the same 7 promos for everyone today, a progress counter and an end card, then optional
// "keep watching" into the fair rotation (same rules as the website). New and Team picks are server lists.
// Team picks are chosen by the PromoVote team and never paid. Charts live in Explore.
// Following (founder request 2026-10-07): new promos from followed creators, newest first, no ranking and no Boost.
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { ActivityIndicator, FlatList, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type ViewToken } from 'react-native';
import { Text } from '@/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { setStatusBarStyle } from 'expo-status-bar';

import { api, type Promo, type ScoutSummary } from '@/lib/api';
import { nextRound } from '@/lib/fair-queue';
import { chainHref, setFeedVisible, STRIP_KEY, shouldShowStrip } from '@/lib/chain-intro';
import { dropEndCard, firstResultAt, nextDropAt } from '@/lib/drop-end';
import { topLine } from '@/lib/feed-overlay';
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
import { useInterestsAsk } from '@/ui/InterestsSheet';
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
      // The end card follows a real drop only: an empty answer shows the empty text, an error the error view (PV-16).
      if (tab === 'drop') { api.event('drop_view'); setDropSize(list.length); if (list.length) mapped.push({ key: 'drop-end', end: true }); }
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
  // The first "Keep watching" asks a new scout for interests once; a fresh choice counts in this round already.
  const interests = useInterestsAsk((picked) => { if (picked) interestsRef.current = picked; keepWatchingNow(); });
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
  // Re-audit F6: the feed tab stays mounted; a sign out or another account drops the previous scout's numbers.
  const scoutFor = me?.user?.id ?? null;
  const [stripFor, setStripFor] = useState(scoutFor);
  if (stripFor !== scoutFor) { setStripFor(scoutFor); setScout(null); }
  const callCount = Object.keys(vs.calls).length;
  useEffect(() => {
    if (!isScout || !focused) return;
    let alive = true;
    api.scout().then((r) => { if (alive) setScout(r); }).catch(() => {});
    return () => { alive = false; };
  }, [isScout, focused, callCount, scoutFor]);
  const fill = (key: Parameters<typeof t>[0], vars: Record<string, number>) => Object.entries(vars).reduce((a, [k, n]) => a.replace(`{${k}}`, String(n)), t(key));
  // The scout's own numbers only. The old guest hint ("Make your call. Results in 7 days.") repeated the call bar and
  // is gone (UI 1.2, PV-1/5).
  const scoreKnown = isScout && !!scout && (!!scout.score || !!scout.resolved);
  const stripText = !scoreKnown || !scout ? ''
    : [fill('strip_score', { n: scout.score }),
      scout.streak?.weeks ? fill('strip_streak', { n: scout.streak.weeks }) : '',
      scout.resolved ? fill('strip_right', { n: scout.right, m: scout.resolved }) : ''].filter(Boolean).join('  ·  ');
  const chain = useChainStrip(isScout);
  // At most one small line over the video besides the tabs and the counter (lib/feed-overlay, tested).
  const line = topLine({ tab, active, dropSize, onPromo, chainStrip: chain.show, fresh, scoreKnown });
  // "Next video" on the post-call card: glide to the next item (the end card after the 7th promo).
  const next = (i: number) => { if (i + 1 < shownItems.length) listRef.current?.scrollToIndex({ index: i + 1, animated: true }); };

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
            <EndCard active={focused && index === active} height={height} day={dropDay} guest={!me} drop={shownItems.slice(0, index).map((i) => i.promo?.id || '')}
              top={insets.top + 6 + WEB_MENU + 52} bottom={bottomInset + 16} onMore={interests.keepWatching} onExplore={() => router.navigate('/explore')} />
          ) : (
            <PromoReel promo={item.promo} active={focused && index === active} height={height} muted={muted} onSeen={onSeen} bottomInset={bottomInset} onNext={() => next(index)} />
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
      {interests.sheet}
      {/* The top scrim only over video; the end card has its own solid background (UI 1.2). */}
      {onPromo ? <Fade colors={['rgba(0,0,0,0.82)', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']} locations={[0, 0.55, 1]} style={[styles.scrim, { height: insets.top + WEB_MENU + 150 }]} /> : null}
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
        {/* Over promos only: the end card and the empty and loading screens have their own content up here. */}
        {onPromo ? (
          <View style={styles.stripRow} pointerEvents="box-none">
            {line === 'score' ? (
              <Pressable onPress={() => router.navigate('/me')} style={styles.strip} accessibilityRole="button" hitSlop={4}>
                <Icon name="chevrons" size={14} color={D.lime} />
                <Text style={styles.stripText} numberOfLines={1} maxFontSizeMultiplier={1.2}>{stripText}</Text>
              </Pressable>
            ) : null}
            <View style={{ flexGrow: 1 }} />
            {/* Duel left the tab bar (owner decision 2026-12-14): a small text link on every feed tab, next to the
                counter; the screen stays at /duel. */}
            <Pressable onPress={() => router.push('/duel')} style={styles.duel} accessibilityRole="link" hitSlop={4}>
              <Text style={styles.duelText} numberOfLines={1} maxFontSizeMultiplier={1.3}>{t('d_title')}</Text>
              <Icon name="link" size={14} color="#fff" />
            </Pressable>
            {tab === 'drop' && dropSize > 0 && active < dropSize ? (
              <Text style={styles.counter} numberOfLines={1} accessibilityLabel={`${active + 1} / ${dropSize}`} maxFontSizeMultiplier={1.2}>{active + 1} / {dropSize}</Text>
            ) : null}
          </View>
        ) : null}
        {line === 'picks_note' ? <Text style={styles.note} numberOfLines={2} maxFontSizeMultiplier={1.3}>{t('featured_note')}</Text> : null}
        {line === 'fresh' ? <Text style={styles.note} numberOfLines={2} maxFontSizeMultiplier={1.3}>{t('drop_fresh').replace('{n}', String(fresh))}</Text> : null}
        {line === 'nothing_new' ? <Text style={styles.note} numberOfLines={2} maxFontSizeMultiplier={1.3}>{t('drop_nothing_new')}</Text> : null}
        {/* Never over the end card, which has its own chain line (UI review 1.1.2, PV-9: the message showed twice). */}
        {line === 'chain' ? <ChainStrip onGo={chain.go} onClose={chain.hide} /> : null}
      </View>
    </View>
    </GestureDetector>
  );
}

// Shown after the 7th promo of Today's Drop: a finite day, then optional endless watching. It gives a reason to come
// back (UI review 1.1.2, PV-9; look from UI 1.2, design PV-9/16): a big N of 7 counter, the new drop time and the first
// result date as rows (lib/drop-end dropEndCard, tested); a value the app does not know is left out, never guessed.
// It only follows a loaded drop: a failed request shows the error view instead (PV-16).
function EndCard({ active, height, day, guest, drop, top, bottom, onMore, onExplore }: {
  active: boolean; height: number; day: string; guest: boolean; drop: string[]; top: number; bottom: number; onMore: () => void; onExplore: () => void;
}) {
  useEffect(() => { api.event('drop_complete'); }, []);
  const vs = useViewerState();
  const { width } = useWindowDimensions();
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
  const calls = Object.values(vs.calls).filter((c): c is NonNullable<typeof c> => !!c);
  const card = dropEndCard({
    guest, guestCalls: guest ? guestCallCount() : 0, dropIds: drop, calls: vs.calls, totalCalls: calls.length,
    firstResultMs: firstResultAt(calls, now), nextDropMs: nextDropAt(day, now), nowMs: now,
  });
  const small = width < 360 || height < 640;
  const time = (ms: number) => new Date(ms).toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' });
  const date = (ms: number) => new Date(ms).toLocaleDateString(lang, { day: 'numeric', month: 'long' });
  const sub = fillText('size' in card.line && card.line.size !== undefined ? t(card.line.key) : card.line.n !== undefined ? tn(card.line.key, card.line.n) : t(card.line.key),
    { n: card.line.n ?? 0, size: ('size' in card.line && card.line.size) || card.size }, lang);
  const label = `${date(now)} / ${t('home_drop')}`.toLocaleUpperCase(lang);
  // Large text: the card scrolls instead of cutting text (only then, so the feed swipe stays as it is).
  const [overflow, setOverflow] = useState(false);
  // Mac test 1.2.0 (iPhone SE, Android large text): a fast swipe in the feed carried its momentum into this card's own
  // scroll and pushed it to the end, so the date and counter sat under the tabs. The card's scroll stays off while the
  // feed is still moving and turns on once the card has settled as the active page (turning it on at touch lost the
  // first swipe on Android). Every time the card becomes the active page it starts at its top again.
  const scroller = useRef<ScrollView>(null);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!active) { const off = setTimeout(() => setSettled(false), 0); return () => clearTimeout(off); }
    scroller.current?.scrollTo({ y: 0, animated: false });
    // Once more after the feed has settled on this page (a late momentum frame), then the card may scroll.
    const id = setTimeout(() => { scroller.current?.scrollTo({ y: 0, animated: false }); setSettled(true); }, 400);
    return () => clearTimeout(id);
  }, [active, overflow, height]);
  const inner = height - top;
  return (
    <View style={{ height, backgroundColor: D.bg }}>
      {/* Mac test 1.2.0 (iPhone SE, Android large text): the space under the tabs is outside the scroll area and the
          area clips, so scrolled text never slides under the tabs or the status bar. */}
      <View style={{ height: top }} />
      <ScrollView ref={scroller} style={{ height: inner, overflow: 'hidden' }} scrollEnabled={overflow && settled && active} nestedScrollEnabled showsVerticalScrollIndicator={overflow}
        contentOffset={{ x: 0, y: 0 }} automaticallyAdjustContentInsets={false} contentInsetAdjustmentBehavior="never" bounces={false}
        onContentSizeChange={(_, h) => setOverflow(h > inner + 1)}
        contentContainerStyle={[styles.end, { minHeight: inner, paddingBottom: bottom }]}>
        <View accessible accessibilityLabel={`${t('home_drop')}: ${card.done} / ${card.size}`}>
          <Text style={styles.endLabel} maxFontSizeMultiplier={1.3}>{label}</Text>
          <Text style={[styles.endCount, small && styles.endCountSmall]} allowFontScaling={false}>
            {card.done}<Text style={styles.endSlash}> / </Text>{card.size}
          </Text>
        </View>
        {card.size > 0 && card.size <= 12 ? (
          <View style={styles.endBars} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            {Array.from({ length: card.size }, (_, i) => <View key={i} style={[styles.endBar, i < card.done && styles.endBarOn]} />)}
          </View>
        ) : null}
        <Text style={[styles.endTitle, small && styles.endTitleSmall]} accessibilityRole="header" maxFontSizeMultiplier={1.4}>{t(card.title)}</Text>
        <Text style={styles.endText}>{sub}</Text>
        {card.next || card.first !== null ? (
          <View style={styles.endRows}>
            {card.next ? (
              <View style={styles.endRow}>
                <Text style={styles.endRowLabel}>{t('drop_end_next')}</Text>
                <Text style={styles.endRowValue}>{fillText(t(card.next.day === 'today' ? 'drop_end_today_at' : 'drop_end_tomorrow_at'), { time: time(card.next.at) }, lang)}</Text>
              </View>
            ) : null}
            {card.next && card.first !== null ? <View style={styles.endRule} /> : null}
            {card.first !== null ? (
              <View style={styles.endRow}>
                <Text style={styles.endRowLabel}>{t('drop_end_first')}</Text>
                <Text style={styles.endRowValue}>{date(card.first)}</Text>
              </View>
            ) : null}
          </View>
        ) : null}
        <View style={{ flexGrow: 1, minHeight: small ? 12 : 20 }} />
        <View style={{ gap: 10 }}>
          <Button onDark label={t('drop_end_discover')} onPress={onExplore} />
          {guest ? <Button onDark ghost label={t('sign_in')} onPress={() => router.push('/sign-in')} /> : null}
          {remind === 'offer' ? <Button onDark ghost label={t('remind_me')} onPress={() => turnOnReminder().then((ok) => { setRemind(ok ? 'on' : 'denied'); if (ok) api.event('reminder_on'); })} /> : null}
          {remind === 'on' ? <Text style={styles.endNote}>{t('remind_on')}</Text> : null}
          {remind === 'denied' ? <Text style={styles.endNote}>{t('remind_denied')}</Text> : null}
          <Button onDark ghost label={t('keep_watching')} onPress={onMore} />
          {card.chain ? <ChainLine /> : null}
        </View>
      </ScrollView>
    </View>
  );
}

// Chain line on the drop end card (expert review 2026-12-08): only the viewer's own state, never a friend's name.
// One plain link line (UI 1.2), shown after the 3rd call. Hidden while the race is off (the API answers 404).
function ChainLine() {
  const [txt, setTxt] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    api.myChain().then((r) => { if (alive) setTxt(r.chain ? fillText(tn('z_drop_line', r.chain.live), { name: r.chain.name, n: groupNum(r.chain.live, lang) }, lang) : t('z_drop_start')); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  if (!txt) return null;
  return (
    <Pressable onPress={() => router.push(chainHref(false))} accessibilityRole="link" style={({ pressed }) => [styles.endChain, pressed && { opacity: 0.7 }]}>
      <Text style={styles.endChainText}>{txt}</Text>
      <Icon name="link" size={16} color="#fff" />
    </Pressable>
  );
}

// Chain race strip (1.1.0): a scout without a chain sees it at most once a week while the race is on; never creators,
// never guests (they get the intro popup). Dismissible; rules in lib/chain-intro (tested). The state lives in the feed
// so the strip counts as the one extra line over the video (lib/feed-overlay).
function useChainStrip(isScout: boolean) {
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
  const on = show && flags.chainRace && isScout;
  return {
    show: on,
    hide: () => setShow(false),
    go: () => { setShow(false); api.event('chain_strip_go'); router.push(chainHref(!isScout)); },
  };
}

function ChainStrip({ onGo, onClose }: { onGo: () => void; onClose: () => void }) {
  return (
    <View style={styles.chainStrip}>
      <Pressable onPress={onGo} accessibilityRole="button" style={styles.chainStripMain}>
        <Icon name="chevrons" size={16} color={D.lime} />
        <Text style={styles.chainStripText} maxFontSizeMultiplier={1.3}>{t('z_strip')}</Text>
      </Pressable>
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('z_strip_close')} style={styles.chainStripX} hitSlop={4}>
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
  duel: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: 6, flexShrink: 0 },
  duelText: { color: '#fff', fontSize: 14, fontWeight: '600', ...shadow },
  sound: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(28,28,30,0.72)', alignItems: 'center', justifyContent: 'center' },
  stripRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  strip: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, minHeight: 30, backgroundColor: 'rgba(28,28,30,0.72)', borderRadius: 99, paddingHorizontal: 10 },
  stripText: { color: '#fff', fontSize: 13, fontWeight: '700', flexShrink: 1, fontVariant: ['tabular-nums'] },
  counter: { flexShrink: 0, marginRight: 4, color: '#fff', fontSize: 13, fontWeight: '700', backgroundColor: 'rgba(28,28,30,0.72)', borderRadius: 99, paddingHorizontal: 10, paddingVertical: 5, overflow: 'hidden', fontVariant: ['tabular-nums'] },
  end: { paddingHorizontal: '5%', backgroundColor: D.bg, width: '100%', maxWidth: 520, alignSelf: 'center' },
  endLabel: { color: D.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.8 },
  endCount: { color: D.text, fontSize: 84, lineHeight: 88, ...F.display, letterSpacing: -2, fontVariant: ['tabular-nums'], marginTop: 6 },
  endCountSmall: { fontSize: 54, lineHeight: 57 },
  endSlash: { color: D.lime },
  endBars: { flexDirection: 'row', gap: 6, marginTop: 10 },
  endBar: { flex: 1, height: 6, borderRadius: 3, backgroundColor: D.line },
  endBarOn: { backgroundColor: D.lime },
  endTitle: { color: D.text, fontSize: 32, lineHeight: 36, ...F.display, marginTop: 20 },
  endTitleSmall: { fontSize: 26, lineHeight: 29, marginTop: 14 },
  endText: { color: D.text2, fontSize: 15, lineHeight: 21, marginTop: 6 },
  endNote: { color: D.text2, fontSize: 14, lineHeight: 19, textAlign: 'center' },
  endRows: { marginTop: 16, backgroundColor: D.surface, borderRadius: 18, paddingHorizontal: 18 },
  endRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, paddingVertical: 14 },
  endRowLabel: { color: D.text2, fontSize: 15 },
  endRowValue: { color: D.text, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  endRule: { height: StyleSheet.hairlineWidth, backgroundColor: D.line },
  endChain: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 8 },
  endChainText: { color: '#fff', fontSize: 14, fontWeight: '700', textAlign: 'center', flexShrink: 1 },
  note: { alignSelf: 'flex-start', marginTop: 8, marginLeft: 4, maxWidth: 320, color: '#fff', fontSize: 12, fontWeight: '600', backgroundColor: 'rgba(10,10,10,0.78)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, overflow: 'hidden' },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0 },
  chainStrip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', maxWidth: 360, marginTop: 8, marginLeft: 4, backgroundColor: '#0B1B3A', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' },
  chainStripMain: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, minHeight: 44, paddingLeft: 12, paddingVertical: 8 },
  chainStripText: { color: '#fff', fontSize: 13, lineHeight: 18, fontWeight: '600', flexShrink: 1 },
  chainStripX: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
