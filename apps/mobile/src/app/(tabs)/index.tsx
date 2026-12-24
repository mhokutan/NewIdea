// Home feed: vertical promos in four lists (founder decision 2026-10-07), picked in the title menu (ui/FeedHeader; they
// were top tabs until 1.2.0).
// Today's Drop: the same 7 promos for everyone today, a progress counter and an end card, then optional
// "keep watching" into the fair rotation (same rules as the website). New and Team picks are server lists.
// Team picks are chosen by the PromoVote team and never paid. Charts live in Explore.
// Following (founder request 2026-10-07): new promos from followed creators, newest first, no ranking and no Boost.
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { FlatList, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type ListViewToken } from 'react-native';
import { Text } from '@/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, type Promo, type ScoutSummary } from '@/lib/api';
import { nextRound } from '@/lib/fair-queue';
import { chainHref, setFeedVisible, STRIP_KEY, shouldShowStrip } from '@/lib/chain-intro';
import { dropEndCard, firstResultAt, nextDropAt } from '@/lib/drop-end';
import { topLine } from '@/lib/feed-overlay';
import { bannerFor, dropProgress, stripRoom, visibleDrop, type FeedTab as Tab } from '@/lib/feed-menu';
import { headerHeight, reelLayout } from '@/lib/reel-layout';
import { fillText, groupNum } from '@/lib/chain-text';
import { useFlags } from '@/lib/flags';
import { getLocal, setLocal } from '@/lib/store';
import { lang, t, tn } from '@/lib/i18n';
import { D, F } from '@/lib/theme';
import { openPhoneSettings, sayReminder } from '@/lib/notif-off';
import { reminderOn, turnOnReminder } from '@/lib/reminder';
import { goSignIn } from '@/lib/gate';
import { guestCallCount } from '@/lib/guest-calls';
import { useKeepPage } from '@/lib/use-keep-page';
import { useRoom } from '@/lib/use-room';
import { useMe } from '@/lib/use-me';
import { useViewerState, useViewerStateLoaded } from '@/lib/viewer-state';
import { Button } from '@/ui/Pill';
import { Icon } from '@/ui/Icon';
import { ScreenBar } from '@/ui/ScreenBar';
import { PromoReel } from '@/ui/PromoReel';
import { ResultReveal } from '@/ui/ResultReveal';
import { FeedHeader } from '@/ui/FeedHeader';
import { FeedSkeleton } from '@/ui/Skeleton';
import { ErrorView } from '@/ui/ErrorView';

type Item = { key: string; promo: Promo; end?: false } | { key: string; end: true; promo?: undefined };
// On web, NativeTabs draws the app menu as a floating bar at the top; keep the feed header below it.
const WEB_MENU = Platform.OS === 'web' ? 64 : 0;
// On iOS the native tab bar floats over the screen (about 49 pt plus the home indicator), so the call bar
// and buttons are lifted above it. Android's bottom navigation sits below the content.
const TAB_BAR = Platform.OS === 'ios' ? 49 : 0;
const EMPTY: Record<Tab, Parameters<typeof t>[0]> = { drop: 'new_empty', following: 'following_empty', new: 'new_empty', picks: 'featured_empty' };

export default function Feed() {
  const { v } = useLocalSearchParams<{ v?: string }>();
  const insets = useSafeAreaInsets();
  const { width, fontScale, sides } = useRoom();
  const [tab, setTab] = useState<Tab>('drop');
  // Today's drop as shown (a linked promo included): progress in the header, kept while another list is open.
  const [dropAll, setDropAll] = useState<{ id: string; handle: string }[]>([]);
  // Height of the header, measured (it grows with large text); a close first guess until then. The video starts under it.
  const [headH, setHeadH] = useState(headerHeight({ inset: insets.top + WEB_MENU, width, fontScale }));
  // UTC date of today's drop (/v1/drop `day`), for "new drop at" on the end card.
  const [dropDay, setDropDay] = useState('');
  const [all, setAll] = useState<Promo[] | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState(false);
  const [height, setHeight] = useState(0);
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(true);
  const [focused, setFocused] = useState(true);
  useFocusEffect(useCallback(() => {
    setFocused(true);
    return () => { setFocused(false); };
  }, []));
  const vs = useViewerState();
  const { me, loading: meLoading, waiting, refresh: readAccount } = useMe();
  const blocked = vs.blocked;
  const dropIds = visibleDrop(dropAll, blocked);
  const dropSize = dropIds.length;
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
      if (tab === 'drop') { api.event('drop_view'); setDropAll(list.map((p) => ({ id: p.id, handle: p.creator.handle }))); if (list.length) mapped.push({ key: 'drop-end', end: true }); }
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

  // Folding or unfolding the phone changes the height of every page: the same promo stays in view.
  const listRef = useRef<FlatList<Item>>(null);
  const { moving, list: keep } = useKeepPage(listRef, height, active, setActive);
  const onViewable = useCallback(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    const first = viewableItems.find((x) => x.isViewable);
    if (first?.index != null && !moving(first.index)) setActive(first.index);
  }, [moving]);

  // Keep watching: add the next fair round and glide to its first promo (the end card stays behind it).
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
  const onEnd = !!shownItems[active]?.end;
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
  // A call that got its result changes the numbers too, not only a new call.
  const callCount = Object.keys(vs.calls).length, resolvedCount = Object.values(vs.calls).filter((c) => c.outcome && c.outcome !== 'pending').length;
  useEffect(() => {
    if (!isScout || !focused) return;
    let alive = true;
    api.scout().then((r) => { if (alive) setScout(r); }).catch(() => {});
    return () => { alive = false; };
  }, [isScout, focused, callCount, resolvedCount, scoutFor]);
  const fill = (key: Parameters<typeof t>[0], vars: Record<string, number>) => Object.entries(vars).reduce((a, [k, n]) => a.replace(`{${k}}`, String(n)), t(key));
  // The scout's own numbers only. The old guest hint ("Make your call. Results in 7 days.") repeated the call bar and
  // is gone (UI 1.2, PV-1/5).
  const scoreKnown = isScout && !!scout && (!!scout.score || !!scout.resolved);
  const stripText = !scoreKnown || !scout ? ''
    : [fill('strip_score', { n: scout.score }),
      scout.streak?.weeks ? fill('strip_streak', { n: scout.streak.weeks }) : '',
      scout.resolved ? fill('strip_right', { n: scout.right, m: scout.resolved }) : ''].filter(Boolean).join('  ·  ');
  // At most one small line besides the header and the counter (lib/feed-overlay, tested). It belongs to its promo and
  // sits between the header and the video; small screens drop the less useful ones.
  const room = reelLayout({ width, body: height - headH - bottomInset, fontScale });
  const chain = useChainStrip(isScout, height > 0 && stripRoom(room));
  const banner = (index: number) => {
    const line = bannerFor(topLine({ tab, active: index, dropSize, onPromo: true, chainStrip: chain.show, fresh, scoreKnown }), room);
    if (!line) return null;
    return (
      <View style={styles.banner}>
        {line === 'score' ? (
          <Pressable onPress={() => router.navigate('/me')} style={styles.strip} accessibilityRole="button">
            <Icon name="chevrons" size={14} color={D.lime} />
            <Text style={styles.stripText} numberOfLines={1} maxFontSizeMultiplier={1.2}>{stripText}</Text>
          </Pressable>
        ) : null}
        {line === 'picks_note' ? <Text style={styles.note} maxFontSizeMultiplier={1.6}>{t('featured_note')}</Text> : null}
        {line === 'fresh' ? <Text style={styles.note} maxFontSizeMultiplier={1.6}>{t('drop_fresh').replace('{n}', String(fresh))}</Text> : null}
        {line === 'nothing_new' ? <Text style={styles.note} maxFontSizeMultiplier={1.6}>{t('drop_nothing_new')}</Text> : null}
        {/* Never over the end card, which has its own chain line (UI review 1.1.2, PV-9: the message showed twice). */}
        {line === 'chain' ? <ChainStrip onGo={chain.go} onClose={chain.hide} /> : null}
      </View>
    );
  };
  // "Next video" on the post-call card: glide to the next item (the end card after the 7th promo).
  const next = (i: number) => { if (i + 1 < shownItems.length) listRef.current?.scrollToIndex({ index: i + 1, animated: true }); };

  if (error) {
    // A failed request (no connection, server error, an answer the app cannot read): the shared error view, never the
    // end card or an empty text (UI review 1.1.2, PV-16).
    return <ErrorView onDark style={styles.center} onRetry={() => { setError(false); setAll(null); setItems([]); setAttempt((n) => n + 1); }} />;
  }
  return (
    <GestureDetector gesture={swipe}>
    <View style={[styles.root, sides]} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      <ScreenBar clock="light" />
      {!all || !height ? (
        <FeedSkeleton top={headH} bottom={bottomInset} />
      ) : !items.length ? (
        <View style={styles.center}>
          <Text style={styles.msg}>{t(tab === 'following' && !me?.profile ? (me ? 'gate_onb_t' : waiting ? 'net_err_p' : 'following_guest') : EMPTY[tab])}</Text>
          {tab !== 'following' ? (
            <View style={{ width: 260, marginTop: 18 }}><Button onDark label={t('drop_end_discover')} onPress={() => router.navigate('/explore')} /></View>
          ) : (
            <View style={{ width: 220, marginTop: 18 }}>
              {me?.profile
                ? <Button onDark label={t('find_creators')} onPress={() => router.navigate('/explore')} />
                : me ? <Button onDark label={t('finish_profile')} onPress={() => router.navigate('/me')} />
                : waiting ? <Button onDark label={t('retry')} onPress={() => { readAccount(); }} />
                : <Button onDark label={t('sign_in')} onPress={goSignIn} />}
            </View>
          )}
        </View>
      ) : (
        <FlatList
          ref={listRef}
          key={`${tab}-${v || 'feed'}`}
          data={shownItems}
          keyExtractor={(i) => i.key}
          extraData={height}
          renderItem={({ item, index }) => item.end ? (
            <EndCard active={focused && index === active} height={height} day={dropDay} guest={!me && !waiting} drop={shownItems.slice(0, index).map((i) => i.promo?.id || '')}
              top={fontScale >= 1.3 ? headH : insets.top + WEB_MENU + 68} bottom={bottomInset + 16} onMore={keepWatchingNow} onExplore={() => router.navigate('/explore')} />
          ) : (
            <PromoReel promo={item.promo} active={focused && index === active} far={Math.abs(index - active) > 1} folding={!!keep} height={height} muted={muted} onSeen={onSeen} topInset={headH} bottomInset={bottomInset} banner={banner(index)} onNext={() => next(index)} />
          )}
          // iPhone Duo: the clock is at the side and our header lies where iOS takes a tap as "back to the top".
          scrollsToTop={false}
          pagingEnabled
          snapToInterval={height}
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
          onEndReached={() => { if (tab === 'drop' && items.length > dropAll.length + 1) keepWatching(); }}
          onEndReachedThreshold={2}
          windowSize={keep?.windowSize ?? 3}
          initialNumToRender={2}
          maxToRenderPerBatch={keep?.maxToRenderPerBatch ?? 2}
        />
      )}
      <ResultReveal enabled={focused} />
      {/* The header has its own space on plain navy: the video starts under it (topInset), so a promo's own title is never
          under ours. On the end card the segments go away (the card has its own counter), and the measured height stays. */}
      <View style={[styles.top, sides, { paddingTop: insets.top + 2 + WEB_MENU }]} pointerEvents="box-none" onLayout={(e) => setHeadH(Math.round(e.nativeEvent.layout.height))}>
        <FeedHeader tab={tab} onTab={selectTab} progress={dropProgress(dropIds, vs.calls, tab === 'drop' ? active : -1)} rowHidden={onEnd}
          following={me?.profile ? vs.following.length : 0} muted={muted} onMuted={() => setMuted(!muted)} />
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
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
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
          {guest ? <Button onDark ghost label={t('sign_in')} onPress={goSignIn} /> : null}
          {remind === 'offer' ? <Button onDark ghost label={t('remind_me')} onPress={() => turnOnReminder().then((r) => { if (r === 'on' || r === 'denied') setRemind(r); if (r === 'on') api.event('reminder_on'); if (r === 'failed') sayReminder(r); })} /> : null}
          {remind === 'on' ? <Text style={styles.endNote}>{t('remind_on')}</Text> : null}
          {remind === 'denied' ? <><Text style={styles.endNote}>{t('remind_denied')}</Text><Button onDark ghost label={t('phone_settings')} onPress={openPhoneSettings} /></> : null}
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
// so the strip counts as the one extra line over the video (lib/feed-overlay). Where a small screen has no room for it
// (lib/feed-menu stripRoom), it is not stored or counted as shown.
function useChainStrip(isScout: boolean, room: boolean) {
  const flags = useFlags();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!flags.chainRace || !isScout || !room) return;
    let alive = true;
    Promise.all([getLocal(STRIP_KEY), api.myChain().then((r) => !!r.chain).catch(() => null)]).then(([last, hasChain]) => {
      if (!alive || !shouldShowStrip({ flags, isScout, hasChain, lastShown: last, nowMs: Date.now() })) return;
      setLocal(STRIP_KEY, new Date().toISOString());
      setShow(true);
      api.event('chain_strip_view');
    });
    return () => { alive = false; };
  }, [flags, isScout, room]);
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

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: D.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: D.bg, padding: 32 },
  msg: { color: D.text, fontSize: 20, lineHeight: 26, ...F.display, textAlign: 'center', maxWidth: 320 },
  top: { position: 'absolute', top: 0, left: 0, right: 0 },
  banner: { flexDirection: 'row', paddingHorizontal: 10 },
  // 44 to touch, 28 of layout: the rest reaches over the top edge of the video.
  strip: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, flexShrink: 1, minHeight: 44, marginBottom: -16, paddingHorizontal: 6 },
  stripText: { color: '#fff', fontSize: 13, fontWeight: '700', flexShrink: 1, fontVariant: ['tabular-nums'] },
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
  note: { flex: 1, color: D.text2, fontSize: 13, lineHeight: 17, fontWeight: '600', paddingHorizontal: 6, paddingBottom: 11 },
  chainStrip: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chainStripMain: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, minHeight: 44, paddingLeft: 6, paddingVertical: 8 },
  chainStripText: { color: '#fff', fontSize: 13, lineHeight: 18, fontWeight: '600', flexShrink: 1 },
  chainStripX: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
