// The picture of a promo in a grid. A promo without a cover picture (it could not be made on the phone) used to be an
// empty grey box; it now shows a play sign, and its title where the grid has no text of its own.
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { C, themed } from '@/lib/theme';
import { Icon } from '@/ui/Icon';
import { Text } from '@/ui/Text';

export function Cover({ uri, title, fade }: { uri: string | null; title?: string; fade?: boolean }) {
  if (uri) return <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={fade ? 150 : undefined} />;
  return (
    <View style={styles.none} pointerEvents="none">
      <Icon name="play" size={28} color={C.muted} />
      {title ? <Text style={styles.title} numberOfLines={3} maxFontSizeMultiplier={1.3}>{title}</Text> : null}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  none: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 10, backgroundColor: C.surface2 },
  title: { color: C.text, fontSize: 13, lineHeight: 17, fontWeight: '600', textAlign: 'center' },
}));
