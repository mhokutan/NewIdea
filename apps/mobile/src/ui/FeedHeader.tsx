// The home feed's header (design study 2026-12): the title opens a menu with the four lists that used to be tabs, next
// to it Duel and sound, under it today's progress. It has its own space above the video, so the text inside a promo
// never runs into it. With large text the title gets its own row.
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { FEED_MENU, menuHelper, type DropProgress, type FeedTab } from '@/lib/feed-menu';
import { t } from '@/lib/i18n';
import { MAX_TEXT } from '@/lib/reel-layout';
import { C, D, F, themed } from '@/lib/theme';
import { Icon } from './Icon';
import { Sheet } from './Sheet';
import { Text } from './Text';

/** Moves the screen reader (web: the keyboard focus) to a view. */
function focusOn(v: View | null) {
  if (!v) return;
  if (Platform.OS === 'web') (v as unknown as { focus?: () => void }).focus?.();
  else AccessibilityInfo.sendAccessibilityEvent(v, 'focus');
}

function Bars({ p, small }: { p: DropProgress | null; small?: boolean }) {
  const bars = p?.bars ?? Array.from({ length: 7 }, () => ({ called: false, now: false }));
  return (
    <View style={[styles.bars, small && styles.barsSmall]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {bars.map((b, i) => <View key={i} style={[small ? menuStyles.bar : styles.bar, b.called ? styles.called : b.now ? styles.now : null, b.called && b.now && styles.calledNow]} />)}
    </View>
  );
}

export function FeedHeader({ tab, onTab, progress, rowHidden, following, muted, onMuted }: {
  tab: FeedTab; onTab: (next: FeedTab) => void;
  /** Today's Drop so far, null while unknown. */
  progress: DropProgress | null;
  /** No progress row on the end card, which has its own counter. */
  rowHidden: boolean;
  /** Creators this viewer follows. */
  following: number;
  muted: boolean; onMuted: () => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const big = fontScale >= 1.3;
  const [menu, setMenu] = useState(false);
  const title = useRef<View>(null);
  const row = useRef<View>(null);
  const now = FEED_MENU.find((x) => x.id === tab) ?? FEED_MENU[0];
  const pick = (id: FeedTab) => { setMenu(false); onTab(id); };
  const count = progress?.at ? `${progress.at} / ${progress.size}` : '';
  const counter = tab === 'drop' && !rowHidden ? (
    <View style={[styles.progress, big && { flex: 1 }]} accessible={!!count} accessibilityLabel={count}>
      <Bars p={progress} />
      {count ? <Text style={styles.counter} numberOfLines={1} maxFontSizeMultiplier={MAX_TEXT}>{count}</Text> : null}
    </View>
  ) : null;
  const tools = (
    <>
      <Pressable onPress={() => router.push('/duel')} style={styles.duel} accessibilityRole="link" accessibilityLabel={t('d_title')}>
        <Text style={styles.duelText} numberOfLines={1} maxFontSizeMultiplier={MAX_TEXT}>{t('d_title')}</Text>
        <Icon name="link" size={14} color={D.text2} />
      </Pressable>
      <Pressable onPress={onMuted} style={styles.sound} accessibilityRole="button" accessibilityLabel={muted ? t('sound_on') : t('sound_off')}>
        <Icon name={muted ? 'mute' : 'sound'} size={22} />
      </Pressable>
    </>
  );
  return (
    <View style={styles.head} pointerEvents="box-none">
      <View style={styles.row} pointerEvents="box-none">
        <Pressable ref={title} onPress={() => setMenu(true)} style={[styles.pick, big && { flex: 1 }]} accessibilityRole="button" accessibilityLabel={t(now.label)} aria-expanded={menu}>
          <Text style={[styles.pickText, width < 360 && styles.pickSmall]} numberOfLines={big ? 2 : 1} maxFontSizeMultiplier={MAX_TEXT}>{t(now.label)}</Text>
          <Icon name="expand" size={18} />
        </Pressable>
        {big ? null : <View style={{ flex: 1 }} pointerEvents="none" />}
        {big ? null : tools}
      </View>
      {big ? <View style={styles.row} pointerEvents="box-none">{counter ?? <View style={{ flex: 1 }} pointerEvents="none" />}{tools}</View> : counter}

      <Sheet visible={menu} title={t('tab_feed')} closeButton actions={[]} onClose={() => setMenu(false)}
        onShow={() => focusOn(row.current)} onDismissed={() => focusOn(title.current)}>
        <View accessibilityRole="radiogroup">
          {FEED_MENU.map((x) => {
            const on = x.id === tab;
            const done = x.id === 'drop' && progress ? `${progress.called} / ${progress.size}` : '';
            return (
              <Pressable key={x.id} ref={on ? row : undefined} onPress={() => pick(x.id)} accessibilityRole="radio" aria-checked={on}
                accessibilityLabel={[t(x.label), t(menuHelper(x.id, following)), done].filter(Boolean).join(', ')} android_ripple={{ color: C.line }}
                style={({ pressed }) => [menuStyles.item, on && menuStyles.itemOn, pressed && { opacity: 0.7 }]}>
                <View style={menuStyles.mark}>{on ? <Icon name="done" size={18} color={C.accent} /> : null}</View>
                <View style={{ flex: 1 }}>
                  <Text style={menuStyles.label} maxFontSizeMultiplier={MAX_TEXT}>{t(x.label)}</Text>
                  <Text style={menuStyles.helper} maxFontSizeMultiplier={MAX_TEXT}>{t(menuHelper(x.id, following))}</Text>
                  {done && big ? <View style={menuStyles.doneBig}><Bars p={progress} small /><Text style={menuStyles.done} maxFontSizeMultiplier={MAX_TEXT}>{done}</Text></View> : null}
                </View>
                {done && !big ? <View style={menuStyles.doneBox}><Bars p={progress} small /><Text style={menuStyles.done}>{done}</Text></View> : null}
              </Pressable>
            );
          })}
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: 12, paddingBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 },
  pick: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  pickText: { color: '#fff', ...F.display, letterSpacing: -0.3, fontSize: 20, lineHeight: 24, flexShrink: 1 },
  pickSmall: { fontSize: 17, lineHeight: 21 },
  duel: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, minWidth: 44, paddingHorizontal: 6, flexShrink: 0 },
  duelText: { color: D.text2, fontSize: 14, lineHeight: 18, fontWeight: '600' },
  sound: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 16 },
  counter: { flexShrink: 0, color: D.muted, fontSize: 13, lineHeight: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  bars: { flex: 1, flexDirection: 'row', gap: 4 },
  barsSmall: { flex: 0, flexBasis: 'auto', width: 58, gap: 2 },
  bar: { flex: 1, height: 8, borderRadius: 2, backgroundColor: D.surface2 },
  called: { backgroundColor: D.lime },
  now: { backgroundColor: '#fff' },
  // Called and on screen: yellow with a white frame.
  calledNow: { borderWidth: 2, borderColor: '#fff' },
});
const menuStyles = themed(() => ({
  item: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 10, borderRadius: 14 },
  itemOn: { backgroundColor: C.surface2 },
  mark: { width: 22, alignItems: 'center' },
  label: { color: C.text, fontWeight: '700', fontSize: 17, lineHeight: 22 },
  helper: { color: C.text2, fontSize: 13, lineHeight: 18 },
  doneBox: { alignItems: 'flex-end', gap: 5 },
  doneBig: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  done: { color: C.text, fontSize: 13, lineHeight: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  bar: { flex: 1, height: 6, borderRadius: 2, backgroundColor: C.line },
}));
