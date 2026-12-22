// The guest's own saved call as a ticket on the sign up screen (design ui-2026-12, e-kayit). Only what the phone and the
// server know: the call, and the promo's title and picture once they are read. Yellow for "Will blow up", white for
// "Not for me": same size, same weight.
import { Image } from 'expo-image';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import type { Promo } from '@/lib/api';
import { upper } from '@/lib/chain-text';
import { lang, t } from '@/lib/i18n';
import { D } from '@/lib/theme';
import { Icon } from './Icon';
import { Text } from './Text';

export function SignUpTicket({ choice, promo }: { choice: 'will_blow_up' | 'not_for_me'; promo: Promo | null }) {
  const { width, fontScale } = useWindowDimensions();
  const yes = choice === 'will_blow_up';
  // Large text on a narrow phone: the words need the room of the picture.
  const poster = promo?.video.poster && !(width < 360 && fontScale >= 1.3) ? promo.video.poster : null;
  return (
    <View style={[s.slip, { backgroundColor: yes ? D.lime : '#FFFFFF' }]} accessible
      accessibilityLabel={[t(choice), promo?.title, t('onb_ticket_24')].filter(Boolean).join('. ')}>
      {poster ? <Image source={{ uri: poster }} style={s.art} contentFit="cover" /> : null}
      {poster ? <View style={s.perf}>{Array.from({ length: 60 }, (_, i) => <View key={i} style={s.dash} />)}</View> : null}
      <View style={s.body}>
        <View style={s.head}>
          <View style={yes ? undefined : { transform: [{ rotate: '180deg' }] }}><Icon name="chevrons" size={18} color={D.ink} /></View>
          <Text style={s.choice} maxFontSizeMultiplier={1.6}>{upper(t(choice), lang)}</Text>
        </View>
        {promo?.title ? <Text style={s.promo} maxFontSizeMultiplier={2}>{promo.title}</Text> : null}
        <Text style={s.note} maxFontSizeMultiplier={2}>{t('onb_ticket_24')}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  slip: { flexDirection: 'row', minHeight: 88, borderRadius: 16, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: D.line, transform: [{ rotate: '-1deg' }], marginVertical: 4 },
  art: { width: 58, alignSelf: 'stretch' },
  perf: { width: 3, alignSelf: 'stretch', overflow: 'hidden', gap: 4, height: 0, minHeight: '100%' },
  dash: { width: 3, height: 6, backgroundColor: D.ink },
  body: { flex: 1, minWidth: 0, paddingHorizontal: 12, paddingVertical: 10, gap: 2, justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  choice: { color: D.ink, fontSize: 18, fontWeight: '700', letterSpacing: -0.3, flexShrink: 1 },
  promo: { color: D.ink, fontSize: 14, lineHeight: 18, fontWeight: '700' },
  note: { color: D.ink, fontSize: 13, lineHeight: 17, fontWeight: '600' },
});
