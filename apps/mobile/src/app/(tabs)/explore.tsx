// Explore in app style (docs/04 section 2.1): search, creator circles, hashtags and a two column masonry grid.
// Tapping a tile opens it in the feed. Route A (2026-10-29, after the 3.2.2(i) review): creators lead; the charts
// and the category pills live in a second segment, not at the top. UI 1.2 (design PV-18/23): a page title, and the
// title and creator of each tile on an opaque surface under the image, never on top of the picture. Look (1.3): pictures
// from edge to edge, words instead of boxes, one yellow number while the charts are closed.
import { Link, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { Cover } from '@/ui/Cover';
import { Text, TextInput } from '@/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, type Creator, type Promo } from '@/lib/api';
import { EXPLORE_CATEGORIES } from '@/lib/categories';
import { searchCreators } from '@/lib/creator-search';
import { t } from '@/lib/i18n';
import { C, F, themed, TYPE } from '@/lib/theme';
import { useRoom } from '@/lib/use-room';
import { gridColumns, titleSize } from '@/lib/window-shape';
import { Avatar } from '@/ui/Avatar';
import { Icon } from '@/ui/Icon';
import { KeyboardSafeScroll } from '@/ui/KeyboardSafe';
import { ErrorView } from '@/ui/ErrorView';
import { Block, Skeleton } from '@/ui/Skeleton';

const CATS = [{ id: 'all', label: 'all' as const }, ...EXPLORE_CATEGORIES];
// On web, NativeTabs draws the app menu as a floating bar at the top (same offset as the feed); the search field sat
// under it before.
const WEB_MENU = Platform.OS === 'web' ? 64 : 0;
// Room the text block under each image takes when the columns are balanced (two title lines and the creator line).
const TEXT_H = 82;
const GAP = 4;

export default function Explore() {
  const params = useLocalSearchParams<{ tag?: string; cat?: string }>();
  const insets = useSafeAreaInsets();
  const { width, fontScale, sides } = useRoom();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>(params.cat || 'all');
  const [mode, setMode] = useState<'creators' | 'charts'>(params.cat ? 'charts' : 'creators');
  const pickMode = (m: 'creators' | 'charts') => { setMode(m); if (m === 'creators') setCat('all'); };
  const [tag, setTag] = useState<string>(params.tag || '');
  const [promos, setPromos] = useState<Promo[] | null>(null);
  const [creators, setCreators] = useState<Creator[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [charts, setCharts] = useState<{ promos: Promo[]; progress?: { scouts: number; goal: number } } | null>(null);
  // The grid request failed (no connection, server error, a broken answer): the shared error view, never "Nothing
  // matches yet." (UI review 1.1.2, PV-16). "Try again" asks for everything on this screen again.
  const [failed, setFailed] = useState(false);
  // The words the promos on screen answer, so the creators change together with the grid and not one letter earlier.
  const [asked, setAsked] = useState('');
  const [attempt, setAttempt] = useState(0);
  const retry = () => { setFailed(false); setPromos(null); setAttempt((n) => n + 1); };

  // A hashtag tapped in the feed arrives as a route param; adopt it when it changes.
  const [paramTag, setParamTag] = useState(params.tag);
  if (params.tag !== paramTag) { setParamTag(params.tag); setTag(params.tag || ''); }
  useEffect(() => { api.home('top').then(setCharts).catch(() => {}); }, [attempt]);
  useEffect(() => {
    api.hashtags().then((r) => setTags(r.hashtags.map((h) => h.tag))).catch(() => {});
  }, [attempt]);
  useEffect(() => {
    api.creators(cat === 'all' ? undefined : cat).then((r) => setCreators(r.creators)).catch(() => {});
  }, [cat, attempt]);
  useEffect(() => {
    let alive = true;
    const id = setTimeout(() => {
      api.explore({ q, cat: cat === 'all' ? '' : cat, tag })
        .then((r) => { if (alive) { setFailed(false); setPromos(r.promos); setAsked(q); } })
        .catch(() => { if (alive) { setFailed(true); setPromos(null); setAsked(q); } });
    }, 200);
    return () => { alive = false; clearTimeout(id); };
  }, [q, cat, tag, attempt]);

  // Two columns on a phone, three or four on a wide window (lib/window-shape); every third image in a column is tall, so the grid feels like Instagram Explore. The text sits under
  // the image, so a column's height is the image plus the text block.
  const who = useMemo(() => searchCreators(creators, asked, promos), [creators, asked, promos]);
  const count = gridColumns(width), colW = (width - GAP * (count - 1)) / count;
  const columns = useMemo(() => {
    const cols: { p: Promo; h: number }[][] = Array.from({ length: count }, () => []);
    const heights = cols.map(() => 0);
    (promos || []).forEach((p, i) => {
      const c = heights.indexOf(Math.min(...heights));
      const h = (i % 3 === 0 ? 1.55 : 1.2) * colW;
      cols[c].push({ p, h });
      heights[c] += h + TEXT_H;
    });
    return cols;
  }, [promos, colW, count]);

  return (
    <KeyboardSafeScroll wide style={[{ flex: 1, backgroundColor: C.bg }, sides]} contentContainerStyle={{ paddingTop: insets.top + 12 + WEB_MENU, paddingBottom: 40 + (Platform.OS === 'ios' ? 49 + insets.bottom : 0) }}>
      <View style={styles.pad}>
        <Text style={[styles.h1, titleSize(width)]} accessibilityRole="header" maxFontSizeMultiplier={1.4}>{t('tab_explore')}</Text>
        <View style={styles.search}>
          <Icon name="search" size={18} color={C.muted} />
          <TextInput value={q} onChangeText={setQ} placeholder={fontScale > 1.3 || width < 375 ? t('search_short') : t('search')} placeholderTextColor={C.muted} style={styles.input} numberOfLines={1} multiline={false} maxFontSizeMultiplier={1.6}
            returnKeyType="search" autoCorrect={false} autoCapitalize="none" accessibilityLabel={t('search')} />
        </View>
      </View>

      <View style={[styles.pad, styles.segment]} accessibilityRole="tablist">
        {(['creators', 'charts'] as const).map((m) => (
          <Pressable key={m} onPress={() => pickMode(m)} style={styles.segBtn} accessibilityRole="tab" accessibilityState={{ selected: mode === m }}>
            <Text style={[styles.segText, mode === m && { color: C.text }]} numberOfLines={2} maxFontSizeMultiplier={1.4}>{t(m === 'creators' ? 'ex_creators' : 'ex_charts')}</Text>
            <View style={[styles.segLine, mode === m && { backgroundColor: C.text }]} />
          </Pressable>
        ))}
      </View>

      {mode === 'creators' ? (<>
      {who.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {who.map((c) => (
          <Link key={c.handle} href={`/creator/${c.handle}`} asChild>
            <Pressable style={fontScale > 1.15 ? styles.storyBig : styles.story} accessibilityRole="link" accessibilityLabel={c.name}>
              <Avatar uri={c.avatar} mono={c.mono} size={72} radius={20} />
              <Text style={styles.storyName} numberOfLines={1} maxFontSizeMultiplier={1.4}>{c.name}</Text>
            </Pressable>
          </Link>
        ))}
      </ScrollView> : null}

      <Words items={tags.map((k) => ({ id: k, label: `#${k}` }))} on={tag} onPick={(k) => setTag(tag === k ? '' : k)} />

      </>) : (<>
      {/* Charts: real ranks only. Until enough scouts call promos this week, an honest progress number. */}
      {charts && charts.promos.length ? (<>
        <Text style={[styles.pad, styles.h2]} accessibilityRole="header">{t('home_top')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.ranks}>
          {charts.promos.slice(0, 10).map((p, i) => (
            <Pressable key={p.id} onPress={() => router.push({ pathname: '/play/[handle]', params: { handle: p.creator.handle, start: p.slug } })} style={({ pressed }) => [styles.rank, pressed && { opacity: 0.8 }]} accessibilityRole="button" accessibilityLabel={`${i + 1}. ${p.title}`}>
              <View style={styles.rankImg}><Cover uri={p.video.poster} fade /></View>
              <Text style={[styles.rankNo, i === 0 && { color: C.accent }]} allowFontScaling={false}>{i + 1}</Text>
              <Text style={styles.rankTitle} numberOfLines={2} maxFontSizeMultiplier={1.4}>{p.title}</Text>
              {p.creator.founderOwned ? <Text style={styles.rankFounder} maxFontSizeMultiplier={1.4}>{t('founder_made')}</Text> : null}
            </Pressable>
          ))}
        </ScrollView>
      </>) : (
        <View style={[styles.pad, styles.soon]}>
          <Text style={styles.h2} accessibilityRole="header">{t('home_top')}</Text>
          <Text style={styles.count} allowFontScaling={false} accessibilityLabel={`${charts?.progress?.scouts ?? 0} / ${charts?.progress?.goal ?? 50}`}>{charts?.progress?.scouts ?? 0}<Text style={styles.countOf}>{` / ${charts?.progress?.goal ?? 50}`}</Text></Text>
          <View style={styles.bar}><View style={[styles.barFill, { width: `${Math.min(100, Math.round(100 * (charts?.progress?.scouts ?? 0) / (charts?.progress?.goal ?? 50)))}%` }]} /></View>
          <Text style={styles.chartsText}>{t('charts_progress').replace('{goal}', String(charts?.progress?.goal ?? 50)).replace('{n}', String(charts?.progress?.scouts ?? 0))}</Text>
          <Text style={styles.chartsNote}>{t('charts_soon')}</Text>
        </View>
      )}

      <Words items={CATS.map((k) => ({ id: k.id, label: t(k.label) }))} on={cat} onPick={setCat} />

      </>)}

      <View style={styles.grid}>
        {failed ? <ErrorView onRetry={retry} style={{ flex: 1 }} /> : promos === null ? <GridSkeleton w={colW} count={count} /> : promos.length === 0 ? (
          <Text style={styles.empty}>{t('nothing')}</Text>
        ) : columns.map((col, ci) => (
          <View key={ci} style={{ width: colW }}>
            {col.map(({ p, h }) => (
              <Pressable key={p.id} onPress={() => router.push({ pathname: '/play/[handle]', params: { handle: p.creator.handle, start: p.slug } })}
                style={({ pressed }) => [styles.tile, pressed && { opacity: 0.85 }]} accessibilityRole="button" accessibilityLabel={`${p.title}, ${p.creator.name}`}>
                <View style={[styles.tileImg, { height: h }]}>
                  <Cover uri={p.video.poster} fade />
                </View>
                <View style={[styles.tileText, { paddingLeft: ci ? 12 : 16 }]}>
                  <Text style={styles.tileTitle} numberOfLines={2} maxFontSizeMultiplier={1.5}>{p.title}</Text>
                  <Text style={styles.tileWho} numberOfLines={1} maxFontSizeMultiplier={1.5}>{p.creator.name}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        ))}
      </View>

    </KeyboardSafeScroll>
  );
}

/** One row of words that scrolls sideways; the picked one is white with a line under it, like the tabs. */
function Words({ items, on, onPick }: { items: { id: string; label: string }[]; on: string; onPick: (id: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.words}>
      {items.map((x) => (
        <Pressable key={x.id} onPress={() => onPick(x.id)} style={styles.word} accessibilityRole="button" accessibilityState={{ selected: on === x.id }}>
          <Text style={[styles.wordText, on === x.id && { color: C.text }]} maxFontSizeMultiplier={1.6}>{x.label}</Text>
          <View style={[styles.segLine, on === x.id && { backgroundColor: C.text }]} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

/** The grid before the first answer: the same two columns, breathing slowly. */
function GridSkeleton({ w, count }: { w: number; count: number }) {
  return (
    <Skeleton style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', gap: GAP }}>
        {[[1.55, 1.2], [1.2, 1.2], [1.2, 1.55], [1.55, 1.2]].slice(0, count).map((col, c) => (
          <View key={c} style={{ width: w }}>
            {col.map((k, i) => <View key={i} style={{ height: k * w + TEXT_H }}><Block w={w} h={k * w} r={0} /><Block w="70%" h={14} style={{ marginTop: 12, marginLeft: c ? 12 : 16 }} /><Block w="40%" h={11} style={{ marginTop: 8, marginLeft: c ? 12 : 16 }} /></View>)}
          </View>
        ))}
      </View>
    </Skeleton>
  );
}

const styles = themed(() => ({
  pad: { paddingHorizontal: 16 },
  // Each tab is as wide as its words and the row wraps, so a long word never breaks (same as the profile).
  segment: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, marginTop: 8 },
  h1: { color: C.text, ...F.display, ...TYPE.title, marginBottom: 12 },
  segBtn: { minHeight: 44, justifyContent: 'center', paddingVertical: 8, flexShrink: 1 },
  segText: { color: C.muted, fontWeight: '700', fontSize: 16, lineHeight: 21 },
  segLine: { position: 'absolute', left: 0, right: 0, bottom: 3, height: 3 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.surface, borderRadius: 16, paddingHorizontal: 14 },
  input: { flex: 1, color: C.text, fontSize: 16, paddingVertical: 13 },
  row: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 2, gap: 6 },
  story: { width: 92, alignItems: 'center', gap: 7 },
  storyBig: { width: 118, alignItems: 'center', gap: 7 },
  storyName: { color: C.text2, fontSize: 12, fontWeight: '600' },
  words: { paddingHorizontal: 16, gap: 18, paddingTop: 4 },
  word: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  wordText: { color: C.muted, fontWeight: '600', fontSize: 15, lineHeight: 20 },
  grid: { flexDirection: 'row', gap: GAP, marginTop: 8 },
  empty: { color: C.text, ...F.displayBold, fontSize: 18, lineHeight: 24, paddingVertical: 28, paddingHorizontal: 16 },
  // Opaque page color under the image: the text never sits on the picture, in the light and the dark theme.
  tile: { backgroundColor: C.bg },
  tileImg: { backgroundColor: C.surface2, overflow: 'hidden' },
  tileText: { paddingRight: 10, paddingTop: 10, paddingBottom: 18, gap: 2 },
  tileTitle: { color: C.text, fontSize: 15, lineHeight: 19, fontWeight: '700' },
  tileWho: { color: C.muted, fontSize: 13, lineHeight: 17 },
  soon: { marginTop: 16 },
  count: { color: C.accent, ...F.display, fontSize: 84, lineHeight: 92, letterSpacing: -4, fontVariant: ['tabular-nums' as const], marginLeft: -3 },
  countOf: { color: C.muted, ...F.display, fontSize: 32, letterSpacing: -0.8 },
  bar: { height: 4, borderRadius: 2, backgroundColor: C.line, marginTop: 6, overflow: 'hidden' },
  barFill: { height: 4, borderRadius: 2, backgroundColor: C.accent },
  ranks: { paddingHorizontal: 16, gap: 14, paddingTop: 12, paddingBottom: 4 },
  rank: { width: 132 },
  rankImg: { width: 132, height: 176, borderRadius: 12, backgroundColor: C.surface2, overflow: 'hidden' },
  rankNo: { color: C.text, ...F.display, fontSize: 44, lineHeight: 50, letterSpacing: -2, marginTop: 4, fontVariant: ['tabular-nums' as const] },
  rankFounder: { color: C.muted, fontSize: 12, lineHeight: 16, marginTop: 2 },
  rankTitle: { color: C.text, fontSize: 14, lineHeight: 18, fontWeight: '700' },
  h2: { color: C.text, fontSize: 19, lineHeight: 24, ...F.display, marginTop: 12 },
  chartsText: { color: C.text, fontSize: 15, lineHeight: 21, marginTop: 14 },
  chartsNote: { color: C.muted, fontSize: 13, lineHeight: 18, marginTop: 4 },
}));
