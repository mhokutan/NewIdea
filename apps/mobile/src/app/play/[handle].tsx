// One creator's promos as a vertical player (opened from the creator page grid). iOS edge back works as usual.
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View, type ListViewToken } from 'react-native';
import { Text } from '@/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { setStatusBarStyle } from 'expo-status-bar';

import { api, type Promo } from '@/lib/api';
import { t } from '@/lib/i18n';
import { D, theme } from '@/lib/theme';
import { useKeepPage } from '@/lib/use-keep-page';
import { Icon } from '@/ui/Icon';
import { PromoReel } from '@/ui/PromoReel';

export default function CreatorPlayer() {
  const { handle, start } = useLocalSearchParams<{ handle: string; start?: string }>();
  const insets = useSafeAreaInsets();
  const [promos, setPromos] = useState<Promo[] | null>(null);
  const [name, setName] = useState('');
  const [height, setHeight] = useState(0);
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(true);
  const listRef = useRef<FlatList<Promo>>(null);
  useFocusEffect(useCallback(() => { setStatusBarStyle('light'); return () => setStatusBarStyle(theme.scheme === 'light' ? 'dark' : 'light'); }, []));

  useEffect(() => {
    let alive = true;
    api.profile(handle).then((r) => {
      if (!alive) return;
      const list = r.profile.promos || [];
      const i = Math.max(0, list.findIndex((p) => p.slug === start || p.id === start));
      setName(r.profile.name);
      setPromos([...list.slice(i), ...list.slice(0, i)]);
    }).catch(() => { if (alive) setPromos([]); });
    return () => { alive = false; };
  }, [handle, start]);

  const { moving, list: keep } = useKeepPage(listRef, height, active, setActive);
  const onViewable = useCallback(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    const first = viewableItems.find((x) => x.isViewable);
    if (first?.index != null && !moving(first.index)) setActive(first.index);
  }, [moving]);
  const onSeen = useCallback(() => {}, []);

  return (
    <View style={[styles.root, { paddingLeft: insets.left, paddingRight: insets.right }]} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      {!promos || !height ? <View style={styles.center}><ActivityIndicator color={D.lime} /></View> : !promos.length ? (
        <View style={styles.center}><Text style={styles.msg}>{t('no_promos')}</Text></View>
      ) : (
        <FlatList
          ref={listRef}
          data={promos}
          keyExtractor={(p) => p.id}
          extraData={height}
          renderItem={({ item, index }) => <PromoReel promo={item} active={index === active} far={Math.abs(index - active) > 1} folding={!!keep} height={height} muted={muted} onSeen={onSeen} topInset={insets.top + 54} bottomInset={insets.bottom}
            onNext={index + 1 < promos.length ? () => listRef.current?.scrollToIndex({ index: index + 1, animated: true }) : undefined} />}
          pagingEnabled
          snapToInterval={height}
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
          windowSize={keep?.windowSize ?? 3}
          maxToRenderPerBatch={keep?.maxToRenderPerBatch ?? 2}
          initialNumToRender={2}
        />
      )}
      {/* The bar has its own space above the video (topInset), like the feed header. */}
      <View style={[styles.top, { paddingTop: insets.top + 4, paddingLeft: insets.left + 12, paddingRight: insets.right + 12 }]}>
        <Pressable onPress={() => router.back()} style={styles.round} accessibilityRole="button" accessibilityLabel={t('back')}><Icon name="back" size={20} /></Pressable>
        <Text style={styles.title} numberOfLines={1} maxFontSizeMultiplier={1.3}>{name}{promos?.length ? `  ·  ${active + 1} / ${promos.length}` : ''}</Text>
        <Pressable onPress={() => setMuted(!muted)} style={styles.round} accessibilityRole="button" accessibilityLabel={muted ? t('sound_on') : t('sound_off')}>
          <Icon name={muted ? 'mute' : 'sound'} size={20} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: D.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: D.bg },
  msg: { color: D.text2, fontSize: 15 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 12, paddingBottom: 6, flexDirection: 'row', alignItems: 'center', gap: 10 },
  round: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, color: '#fff', fontSize: 15, fontWeight: '800' },
});
