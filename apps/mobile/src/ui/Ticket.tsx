// Parts of the call ticket (design study 2026-12): the sharp double chevron of the logo (up for Will blow up, down for
// Not for me), the perforated line with its two notches, and the answer button. Both answers use the same CallKey, so
// their size, weight and layout can never differ; only the color (solid white, solid yellow) does.
import { ActivityIndicator, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';

import { MAX_TEXT } from '@/lib/reel-layout';
import { D, F } from '@/lib/theme';
import { Text } from './Text';

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;

export function Chevrons({ down, size = 20, color = D.ink, color2 = color }: { down?: boolean; size?: number; color?: string; color2?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" {...hidden}>
      <Path d={down ? 'M8 8 32 32 56 8' : 'M8 33 32 9 56 33'} fill="none" stroke={color} strokeWidth={10} strokeLinejoin="miter" />
      <Path d={down ? 'M8 31 32 55 56 31' : 'M8 56 32 32 56 56'} fill="none" stroke={color2} strokeWidth={10} strokeLinejoin="miter" />
    </Svg>
  );
}

/** The tear line: dashes and a notch on each side in the page color. */
export function Perforation({ color, dash, small }: { color: string; dash: string; small?: boolean }) {
  const h = small ? 12 : 18;
  const notch = { position: 'absolute' as const, top: 0, width: h, height: h, borderRadius: h / 2, backgroundColor: D.bg };
  return (
    <View style={{ height: h, backgroundColor: color, justifyContent: 'center', paddingHorizontal: 16 }} {...hidden}>
      <Svg width="100%" height={2}><Line x1="0" y1="1" x2="100%" y2="1" stroke={dash} strokeWidth={2} strokeDasharray="8 6" /></Svg>
      <View style={[notch, { left: -h / 2 }]} />
      <View style={[notch, { right: -h / 2 }]} />
    </View>
  );
}

export function CallKey({ yes, label, icon, minHeight, wide, small, busy, dimmed, disabled, onPress, onTextHeight }: {
  yes: boolean; label: string; icon: boolean; minHeight: number;
  /** Full width, one under the other (large text). */
  wide: boolean; small: boolean; busy: boolean; dimmed: boolean; disabled: boolean; onPress: () => void;
  /** Height the text needs: stacked buttons take the taller one, so they stay the same size. */
  onTextHeight: (h: number) => void;
}) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, busy }}
      style={[wide ? styles.keyWide : styles.keyHalf, { backgroundColor: yes ? '#B89900' : '#8FA0C4' }, dimmed && styles.dimmed]}>
      {({ pressed }) => (
        <View style={[styles.key, { minHeight, backgroundColor: yes ? D.lime : '#fff' }, pressed && styles.keyDown]}>
          <View style={styles.keyRow} onLayout={(e: LayoutChangeEvent) => { if (!busy) onTextHeight(Math.ceil(e.nativeEvent.layout.height)); }}>
            {busy ? <ActivityIndicator color={D.ink} /> : (
              <>
                {icon ? <View style={styles.keyIcon}><Chevrons down={!yes} size={small ? 18 : 20} /></View> : null}
                <Text maxFontSizeMultiplier={MAX_TEXT} style={[styles.keyText, small && styles.keyTextSmall]}>{label}</Text>
              </>
            )}
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The darker edge under the button; it goes in when pressed. The outer size never changes.
  keyHalf: { flex: 1, flexBasis: 0, minWidth: 0, borderRadius: 18, paddingBottom: 5 },
  keyWide: { alignSelf: 'stretch', borderRadius: 18, paddingBottom: 5 },
  key: { flexGrow: 1, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, paddingVertical: 4 },
  keyDown: { transform: [{ translateY: 4 }] },
  keyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, maxWidth: '100%' },
  // Both icons keep their size whatever the text needs.
  keyIcon: { flexShrink: 0 },
  keyText: { color: D.ink, ...F.display, letterSpacing: -0.2, fontSize: 17, lineHeight: 20, textAlign: 'center', flexShrink: 1 },
  keyTextSmall: { fontSize: 16, lineHeight: 18 },
  dimmed: { opacity: 0.45 },
});
