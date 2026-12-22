// Help and legal block (Apple 1.2 contact info, 5.1.1 privacy policy link). Visible to guests too.
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/ui/Text';
import { upper } from '@/lib/chain-text';
import { lang, t } from '@/lib/i18n';
import { openMail } from '@/lib/mail';
import { C, themed } from '@/lib/theme';

const LINKS: [Parameters<typeof t>[0], string][] = [
  ['help_contact', 'support@promovote.com'],
  ['help_terms', 'https://promovote.com/terms'],
  ['help_privacy', 'https://promovote.com/privacy'],
  ['help_guidelines', 'https://promovote.com/guidelines'],
];

export function LegalLinks() {
  return (
    <View style={styles.box}>
      <Text style={styles.h}>{upper(t('help_title'), lang)}</Text>
      {LINKS.map(([key, url]) => (
        <Pressable key={key} onPress={() => (url.startsWith('https://') ? Linking.openURL(url) : openMail(url))} accessibilityRole="link" style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
          <Text style={styles.text}>{t(key)}</Text>
          <Text style={styles.arrow}>›</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = themed(() => ({
  box: { marginTop: 28, gap: 2 },
  h: { color: C.muted, fontSize: 13, fontWeight: '700', letterSpacing: 0.6, marginBottom: 6 },
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  text: { flexShrink: 1, minWidth: 0, color: C.text, fontSize: 15 },
  arrow: { color: C.muted, fontSize: 20 },
}));
