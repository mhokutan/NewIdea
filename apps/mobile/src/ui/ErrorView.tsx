// One error view for a request that failed (no connection, server error, an answer the app cannot read). UI review
// 1.1.2, PV-16: an error never looks like an empty list. Empty texts ("Nothing matches yet.") show only when the
// server answered with an empty list. The chain screen uses the same texts in its own look (ui/chain StateView).
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '@/ui/Text';

import { t } from '@/lib/i18n';
import { C, D, F } from '@/lib/theme';
import { Icon } from './Icon';
import { Button } from './Pill';

export function ErrorView({ onRetry, onDark = false, style }: { onRetry: () => void; onDark?: boolean; style?: StyleProp<ViewStyle> }) {
  const text = onDark ? D.text : C.text, text2 = onDark ? D.text2 : C.text2;
  return (
    <View style={[s.root, style]} accessibilityLiveRegion="polite">
      <Icon name="chevrons" size={44} color={onDark ? D.lime : C.accent} />
      <Text style={[s.title, { color: text }]} accessibilityRole="header">{t('net_err_t')}</Text>
      <Text style={[s.p, { color: text2 }]}>{t('net_err_p')}</Text>
      <View style={s.btn}><Button onDark={onDark} label={t('retry')} onPress={onRetry} /></View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { alignItems: 'center', justifyContent: 'center', padding: 32, gap: 8 },
  title: { ...F.display, fontSize: 24, lineHeight: 29, textAlign: 'center', marginTop: 8 },
  p: { fontSize: 15, lineHeight: 21, textAlign: 'center', maxWidth: 320 },
  btn: { width: 220, marginTop: 12 },
});
