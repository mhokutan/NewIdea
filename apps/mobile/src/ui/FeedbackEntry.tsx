// Geri bildirim row on the Profile tab, for everyone (guests too). A small dot shows when an answer from the team
// arrived and was not opened yet; opening the feedback screen marks it seen.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/ui/Text';

import { feedbackApi } from '@/lib/feedback-api';
import { fbText, unseenCount } from '@/lib/feedback-text';
import { lang } from '@/lib/i18n';
import { C, themed } from '@/lib/theme';

export function FeedbackEntry() {
  const [unseen, setUnseen] = useState(0);
  useFocusEffect(useCallback(() => {
    let alive = true;
    feedbackApi.mine().then((r) => { if (alive) setUnseen(unseenCount(r.items)); }).catch(() => {});
    return () => { alive = false; };
  }, []));
  const label = fbText('fb_entry', lang);
  const sub = fbText('fb_entry_sub', lang);
  return (
    <Pressable onPress={() => router.push('/feedback')} accessibilityRole="button"
      accessibilityLabel={`${label}. ${sub}${unseen ? `. ${fbText('fb_entry_new', lang)}` : ''}`}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}>
      <View style={styles.icon}><Text style={styles.iconText} accessible={false}>?</Text></View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.title} maxFontSizeMultiplier={1.4}>{label}</Text>
        <Text style={styles.sub} maxFontSizeMultiplier={1.4}>{sub}</Text>
      </View>
      {unseen ? <View style={styles.dot} accessible={false} /> : null}
      <Text style={styles.arrow} accessible={false}>›</Text>
    </Pressable>
  );
}

const styles = themed(() => ({
  row: { marginTop: 24, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  icon: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center' },
  iconText: { color: C.text, fontSize: 16, fontWeight: '800' },
  title: { color: C.text, fontSize: 15, fontWeight: '700' },
  sub: { color: C.muted, fontSize: 13, marginTop: 1 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.pink },
  arrow: { color: C.muted, fontSize: 22 },
}));
