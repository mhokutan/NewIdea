// Duel (founder request 2026-10-16; out of the tab bar since UI 1.2, owner decision 2026-12-14): opened from the
// small "Duel" link at the top right of the feed, and by /duel links. Opens straight into two promos at once, edge
// to edge, no card or start button. Logic and rules live in ui/DuelView.
import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '@/lib/i18n';
import { D, F, theme } from '@/lib/theme';
import { useViewerState } from '@/lib/viewer-state';
import { DuelView } from '@/ui/DuelView';
import { Icon } from '@/ui/Icon';

export default function DuelScreen() {
  const insets = useSafeAreaInsets();
  const vs = useViewerState();
  const [focused, setFocused] = useState(true);
  useFocusEffect(useCallback(() => {
    setFocused(true); setStatusBarStyle('light');
    return () => { setFocused(false); setStatusBarStyle(theme.scheme === 'light' ? 'dark' : 'light'); };
  }, []));
  // A cold /duel link has nothing to go back to: the feed instead.
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <View style={[s.root, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <DuelView active={focused} topInset={insets.top + 2} bottomInset={insets.bottom} blocked={vs.blocked} />
      {/* Under the segments, above the videos. */}
      <View style={[s.top, { top: insets.top + 12, left: insets.left, right: insets.right }]} pointerEvents="box-none">
        <Pressable onPress={back} accessibilityRole="button" accessibilityLabel={t('back')} style={s.back}>
          <Icon name="back" size={22} color={D.text} />
        </Pressable>
        <Text style={s.title} accessibilityRole="header" maxFontSizeMultiplier={1.4}>{t('d_title')}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: D.bg },
  top: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 6, minHeight: 44 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { color: D.text, fontSize: 22, lineHeight: 27, ...F.display },
});
