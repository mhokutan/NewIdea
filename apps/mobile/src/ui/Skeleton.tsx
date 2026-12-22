// Loading in the shape of what comes: blocks that breathe slowly, still when the phone asks for less motion.
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { t } from '@/lib/i18n';
import { reelLayout } from '@/lib/reel-layout';
import { C, D } from '@/lib/theme';
import { Seam } from './Ticket';

export function Skeleton({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const still = useReducedMotion();
  const p = useSharedValue(1);
  useEffect(() => { if (!still) p.set(withRepeat(withTiming(0.55, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true)); }, [p, still]);
  const look = useAnimatedStyle(() => ({ opacity: p.get() }));
  return (
    <View style={style} accessible accessibilityRole="progressbar" accessibilityLabel={t('loading')}>
      <Animated.View style={[{ flexGrow: 1 }, look]}>{children}</Animated.View>
    </View>
  );
}

export function Block({ w, h, r = 6, dark, style }: { w: number | `${number}%`; h: number; r?: number; dark?: boolean; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ width: w, height: h, borderRadius: r, backgroundColor: dark ? D.surface2 : C.surface2 }, style]} />;
}

/** The feed before its first promo: the picture, who and what, and the two answers under the tear line. */
export function FeedSkeleton({ top, bottom }: { top: number; bottom: number }) {
  const { width, height, fontScale } = useWindowDimensions();
  const L = reelLayout({ width, body: height - top - bottom, fontScale });
  return (
    <Skeleton style={{ flex: 1, backgroundColor: D.bg, paddingTop: top, paddingBottom: bottom }}>
      <View style={styles.art}>
        <View style={styles.row}><Block dark w={36} h={36} r={11} /><Block dark w={120} h={14} /></View>
        <Block dark w="78%" h={24} />
        <Block dark w="38%" h={12} />
      </View>
      <Seam />
      <View style={styles.stub}>
        <Block dark w={130} h={17} />
        <View style={L.stacked ? { gap: 8 } : styles.keys}>
          <Block dark w="100%" h={L.keyMin} r={16} style={styles.key} />
          <Block dark w="100%" h={L.keyMin} r={16} style={styles.key} />
        </View>
      </View>
    </Skeleton>
  );
}

/** The duel before its first pair: two halves and the seam. */
export function DuelSkeleton({ top, bottom }: { top: number; bottom: number }) {
  const half = (pad: number) => (
    <View style={[styles.half, { paddingBottom: pad }]}><Block dark w={90} h={13} /><Block dark w="66%" h={24} /><Block dark w="84%" h={52} r={12} /></View>
  );
  return <Skeleton style={{ flex: 1, backgroundColor: D.bg, paddingTop: top }}>{half(16)}<View style={{ height: 48, backgroundColor: D.bg }} />{half(bottom + 16)}</Skeleton>;
}

/** The scout's page before the numbers: score, ticket, stats and rows. */
export function ScoutSkeleton() {
  return (
    <Skeleton>
      <Block w={110} h={14} />
      <Block w={190} h={82} r={12} style={{ marginTop: 14 }} />
      <Block w="100%" h={4} style={{ marginTop: 20 }} />
      <Block w={220} h={13} style={{ marginTop: 14 }} />
      <Block w="100%" h={128} r={16} style={{ marginTop: 26 }} />
      {[0, 1, 2].map((i) => (
        <View key={i} style={[styles.row, { marginTop: i ? 18 : 30 }]}>
          <Block w={60} h={80} r={10} />
          <View style={{ flex: 1, gap: 10 }}><Block w="80%" h={15} /><Block w="45%" h={12} /></View>
        </View>
      ))}
    </Skeleton>
  );
}

const styles = StyleSheet.create({
  art: { flexGrow: 1, flexShrink: 1, flexBasis: 0, backgroundColor: D.surface, justifyContent: 'flex-end', paddingHorizontal: 16, paddingBottom: 22, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  stub: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 14, gap: 14 },
  keys: { flexDirection: 'row', gap: 8 },
  key: { flexShrink: 1 },
  half: { flexGrow: 1, flexShrink: 1, flexBasis: 0, backgroundColor: D.surface, justifyContent: 'flex-end', paddingHorizontal: 16, gap: 11 },
});
