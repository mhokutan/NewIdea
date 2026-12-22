// Help and legal block (Apple 1.2 contact info, 5.1.1 privacy policy link). Visible to guests too.
import { Linking, Pressable, View } from 'react-native';
import { Text } from '@/ui/Text';
import { t } from '@/lib/i18n';
import { openMail } from '@/lib/mail';
import { C, F, themed } from '@/lib/theme';

const LINKS: [Parameters<typeof t>[0], string][] = [
  ['help_contact', 'support@promovote.com'],
  ['help_terms', 'https://promovote.com/terms'],
  ['help_privacy', 'https://promovote.com/privacy'],
  ['help_guidelines', 'https://promovote.com/guidelines'],
];

export function LegalLinks() {
  return (
    <View style={styles.box}>
      <Text style={styles.h} accessibilityRole="header">{t('help_title')}</Text>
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
  h: { color: C.text, ...F.display, fontSize: 19, lineHeight: 24, marginBottom: 4 },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  text: { color: C.text2, fontSize: 16, lineHeight: 21, flexShrink: 1 },
  arrow: { color: C.muted, fontSize: 20 },
}));
