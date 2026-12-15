// Explore in app style (docs/04 section 2.1): search, creator circles, hashtags and a two column masonry grid.
// Tapping a tile opens it in the feed. Route A (2026-10-29, after the 3.2.2(i) review): creators lead; the charts
// and the category pills live in a second segment, not at the top. UI 1.2 (design PV-18/23): a page title, and the
// title and creator of each tile on an opaque surface under the image, never on top of the picture.
import { Image } from 'expo-image';
import { Link, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text, TextInput } from '@/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, type Creator, type Promo } from '@/lib/api';
import { EXPLORE_CATEGORIES } from '@/lib/categories';
import { t } from '@/lib/i18n';
import { C, F, themed, TYPE } from '@/lib/theme';
import { Avatar } from '@/ui/Avatar';
import { Icon } from '@/ui/Icon';
import { KeyboardSafeScroll } from '@/ui/KeyboardSafe';
import { Pill } from '@/ui/Pill';
import { ErrorView } from '@/ui/ErrorView';

const CATS = [{ id: 'all', label: 'all' as const }, ...EXPLORE_CATEGORIES];
// On web, NativeTabs draws the app menu as a floating bar at the top (same offset as the feed); the search field sat
// under it before.
const WEB_MENU = Platform.OS === 'web' ? 64 : 0;
// Room the text block under each image takes when the columns are balanced (two title lines and the creator line).
const TEXT_H = 62;

export default function Explore() {
  const params = useLocalSearchParams<{ tag?: string; cat?: string }>();
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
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
        .then((r) => { if (alive) { setFailed(false); setPromos(r.promos); } })
        .catch(() => { if (alive) { setFailed(true); setPromos(null); } });
    }, 200);
    return () => { alive = false; clearTimeout(id); };
  }, [q, cat, tag, attempt]);

  // Two columns, every third image in a column is tall, so the grid feels like Instagram Explore. The text sits under
  // the image, so a column's height is the image plus the text block.
  const colW = (width - 16 * 2 - 8) / 2;
  const columns = useMemo(() => {
    const cols: { p: Promo; h: number }[][] = [[], []];
    const heights = [0, 0];
    (promos || []).forEach((p, i) => {
      const c = heights[0] <= heights[1] ? 0 : 1;
      const h = (i % 3 === 0 ? 1.5 : 1.05) * colW;
      cols[c].push({ p, h });
      heights[c] += h + TEXT_H + 8;
    });
    return cols;
  }, [promos, colW]);

  return (
    <KeyboardSafeScroll style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top + 12 + WEB_MENU, paddingBottom: 40 }}>
      <View style={styles.pad}>
        <Text style={styles.h1} accessibilityRole="header" maxFontSizeMultiplier={1.4}>{t('tab_explore')}</Text>
        <View style={styles.search}>
          <Icon name="search" size={18} color={C.muted} />
          <TextInput value={q} onChangeText={setQ} placeholder={fontScale > 1.3 ? t('search_short') : t('search')} placeholderTextColor={C.muted} style={styles.input} numberOfLines={1} multiline={false} maxFontSizeMultiplier={1.6}
            returnKeyType="search" autoCorrect={false} autoCapitalize="none" accessibilityLabel={t('search')} />
        </View>
      </View>

      <View style={[styles.pad, styles.segment]} accessibilityRole="tablist">
        {(['creators', 'charts'] as const).map((m) => (
          <Pressable key={m} onPress={() => pickMode(m)} style={[styles.segBtn, mode === m && styles.segOn]} accessibilityRole="tab" accessibilityState={{ selected: mode === m }}>
            <Text style={[styles.segText, mode === m && { color: C.bg }]} numberOfLines={2} maxFontSizeMultiplier={1.4}>{t(m === 'creators' ? 'ex_creators' : 'ex_charts')}</Text>
          </Pressable>
        ))}
      </View>

      {mode === 'creators' ? (<>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {creators.map((c) => (
          <Link key={c.handle} href={`/creator/${c.handle}`} asChild>
            <Pressable style={styles.story} accessibilityRole="link" accessibilityLabel={c.name}>
              <Avatar uri={c.avatar} mono={c.mono} size={64} radius={18} />
              <Text style={styles.storyName} numberOfLines={1} maxFontSizeMultiplier={1.4}>{c.name}</Text>
            </Pressable>
          </Link>
        ))}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.row, { paddingTop: 0 }]}>
        {tags.map((k) => (
          <Pressable key={k} onPress={() => setTag(tag === k ? '' : k)} style={[styles.tag, tag === k && styles.tagOn]} accessibilityRole="button" accessibilityState={{ selected: tag === k }} hitSlop={5}>
            <Text style={[styles.tagText, tag === k && { color: C.bg }]}>#{k}</Text>
          </Pressable>
        ))}
      </ScrollView>

      </>) : (<>
      {/* Charts: real ranks only. Until enough scouts call promos this week, an honest progress card. */}
      <View style={[styles.pad, { marginTop: 14 }]}>
        <View style={styles.charts}>
          <Text style={styles.h2}>{t('home_top')}</Text>
          {charts && charts.promos.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, marginTop: 10 }}>
              {charts.promos.slice(0, 10).map((p, i) => (
                <Pressable key={p.id} onPress={() => router.push({ pathname: '/play/[handle]', params: { handle: p.creator.handle, start: p.slug } })} style={styles.rank} accessibilityRole="button" accessibilityLabel={`${i + 1}. ${p.title}`}>
                  <Text style={styles.rankNo}>{i + 1}</Text>
                  <Text style={styles.rankTitle} numberOfLines={2}>{p.title}</Text>
                  {p.creator.founderOwned ? <Text style={styles.rankFounder} numberOfLines={1}>{t('founder_made')}</Text> : null}
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            <>
              <Text style={styles.chartsText}>{t('charts_progress').replace('{goal}', String(charts?.progress?.goal ?? 50)).replace('{n}', String(charts?.progress?.scouts ?? 0))}</Text>
              <View style={styles.bar}><View style={[styles.barFill, { width: `${Math.min(100, Math.round(100 * (charts?.progress?.scouts ?? 0) / (charts?.progress?.goal ?? 50)))}%` }]} /></View>
              <Text style={[styles.chartsText, { fontSize: 13 }]}>{t('charts_soon')}</Text>
            </>
          )}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {CATS.map((k) => <Pill key={k.id} label={t(k.label)} active={cat === k.id} onPress={() => setCat(k.id)} />)}
      </ScrollView>

      </>)}

      <View style={[styles.pad, styles.grid]}>
        {failed ? <ErrorView onRetry={retry} style={{ flex: 1 }} /> : promos === null ? <ActivityIndicator color={C.accent} style={{ marginTop: 40, flex: 1 }} /> : promos.length === 0 ? (
          <Text style={styles.empty}>{t('nothing')}</Text>
        ) : columns.map((col, ci) => (
          <View key={ci} style={{ width: colW, gap: 8 }}>
            {col.map(({ p, h }) => (
              <Pressable key={p.id} onPress={() => router.push({ pathname: '/play/[handle]', params: { handle: p.creator.handle, start: p.slug } })}
                style={({ pressed }) => [styles.tile, pressed && { opacity: 0.85 }]} accessibilityRole="button" accessibilityLabel={`${p.title}, ${p.creator.name}`}>
                <View style={[styles.tileImg, { height: h }]}>
                  {p.video.poster ? <Image source={{ uri: p.video.poster }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : null}
                </View>
                <View style={styles.tileText}>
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

const styles = themed(() => ({
  pad: { paddingHorizontal: 16 },
  segment: { flexDirection: 'row', gap: 8, marginTop: 14 },
  h1: { color: C.text, ...F.display, ...TYPE.title, marginBottom: 12 },
  segBtn: { flex: 1, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, paddingHorizontal: 8, paddingVertical: 4 },
  segOn: { backgroundColor: C.text, borderColor: C.text },
  segText: { color: C.text2, fontWeight: '700', fontSize: 13, textAlign: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.surface, borderRadius: 14, paddingHorizontal: 14, borderWidth: 1, borderColor: C.line },
  input: { flex: 1, color: C.text, fontSize: 15, paddingVertical: 13 },
  row: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4, gap: 8 },
  story: { width: 76, alignItems: 'center', gap: 6 },
  storyName: { color: C.text2, fontSize: 12, fontWeight: '600' },
  tag: { minHeight: 34, justifyContent: 'center', paddingVertical: 7, paddingHorizontal: 12, borderRadius: 10, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  tagOn: { backgroundColor: C.text, borderColor: C.text },
  tagText: { color: C.text2, fontWeight: '600', fontSize: 13 },
  grid: { flexDirection: 'row', gap: 8, marginTop: 14 },
  empty: { color: C.text2, paddingVertical: 28 },
  // Opaque surface under the image: the text never sits on the picture, in the light and the dark theme.
  tile: { borderRadius: 14, overflow: 'hidden', backgroundColor: C.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  tileImg: { backgroundColor: C.surface2 },
  tileText: { paddingHorizontal: 10, paddingTop: 8, paddingBottom: 10, gap: 2 },
  tileTitle: { color: C.text, fontSize: 14, lineHeight: 19, fontWeight: '700' },
  tileWho: { color: C.text2, fontSize: 12, lineHeight: 16, fontWeight: '600' },
  charts: { padding: 16, borderRadius: 18, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  bar: { height: 6, borderRadius: 3, backgroundColor: C.line, marginTop: 10, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3, backgroundColor: C.lime },
  rank: { width: 150, padding: 12, borderRadius: 14, backgroundColor: C.surface2, gap: 4 },
  rankNo: { color: C.accent, fontSize: 20, ...F.display },
  rankFounder: { color: C.muted, fontSize: 11, marginTop: 2 },
  rankTitle: { color: C.text, fontSize: 13, fontWeight: '700' },
  h2: { color: C.text, fontSize: 18, ...F.display },
  chartsText: { color: C.text2, fontSize: 14, marginTop: 6 },
}));
