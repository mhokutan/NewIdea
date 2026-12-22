// Parts of the call ticket (design study 2026-12): the sharp double chevron of the logo (up for Will blow up, down for
// Not for me), the tear line, the torn off paper and its motion, and the answer button. Both answers use the same
// CallKey, so their size, weight and layout can never differ; only the color (solid white, solid yellow) does.
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Line, Path } from 'react-native-svg';

import { MAX_TEXT } from '@/lib/reel-layout';
import { D, F } from '@/lib/theme';
import { ticketPath, type Side } from '@/lib/ticket-shape';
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

/** The tear line between the video and the answers: dashes on the edge and a notch bitten into each side of the video.
 * It has no height of its own, so the video keeps every point. */
export function Seam() {
  const r = 9;
  const notch = { position: 'absolute' as const, top: -r, width: 2 * r, height: 2 * r, borderRadius: r, backgroundColor: D.bg };
  return (
    <View style={{ height: 0, zIndex: 1 }} pointerEvents="none" {...hidden}>
      <Svg width="100%" height={2} style={{ position: 'absolute', top: -1 }}><Line x1="16" y1="1" x2="100%" y2="1" stroke="rgba(255,255,255,0.5)" strokeWidth={2} strokeDasharray="8 6" /></Svg>
      <View style={[notch, { left: -r }]} />
      <View style={[notch, { right: -r }]} />
    </View>
  );
}

/** A torn off piece of ticket (lib/ticket-shape): `head`, the tear line with its notches, then `children`; across, or
 * down when `down` is set. `hug`: the ticket is as wide as its text, so the head keeps its own width (a phone gives a
 * flexible head no width there and the text slid over the icon). Real cut outs, so whatever lies behind the ticket shows through them. */
export function Paper({ color, dash, torn, radius = 18, down, hug, head, children, style }: {
  color: string; dash: string; torn?: Side; radius?: number; down?: boolean; hug?: boolean; head: ReactNode; children?: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const r = 8;
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [part, setPart] = useState(0);
  const at = part + r;
  const size = (e: LayoutChangeEvent) => { const { width: w, height: h } = e.nativeEvent.layout; if (Math.abs(w - box.w) > 0.5 || Math.abs(h - box.h) > 0.5) setBox({ w, h }); };
  // A plain sheet of the same color for the first frame, until the size is known.
  const d = ticketPath({ ...box, radius, torn, notch: children && part > 0 ? { across: !down, at, r } : undefined });
  return (
    <View style={[down && { flexDirection: 'row' }, !d && { backgroundColor: color, borderRadius: radius }, style]} onLayout={size}>
      {d ? (
        <Svg width={box.w} height={box.h} style={StyleSheet.absoluteFill} pointerEvents="none" {...hidden}>
          <Path d={d} fill={color} />
          {children && part > 0 ? (
            <Line x1={down ? at : r + 8} y1={down ? r + 8 : at} x2={down ? at : box.w - r - 8} y2={down ? box.h - r - 8 : at} stroke={dash} strokeWidth={2} strokeDasharray="8 6" />
          ) : null}
        </Svg>
      ) : null}
      <View style={down ? (hug ? { flexShrink: 0 } : { flex: 1, minWidth: 0 }) : null} onLayout={(e) => { const l = e.nativeEvent.layout, v = down ? l.width : l.height; if (Math.abs(v - part) > 0.5) setPart(v); }}>{head}</View>
      {children ? <><View style={down ? { width: 2 * r } : { height: 2 * r }} />{children}</> : null}
    </View>
  );
}

/** The tear: the piece sits where it was attached, gives a little under the pull, then comes off and settles at its
 * angle. `play` false (or less motion on the phone): it is simply there. */
export function TearOff({ play, from, angle, children, style }: { play: boolean; from: number; angle: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const still = useReducedMotion();
  const p = useSharedValue(play && !still ? 0 : 2);
  useEffect(() => {
    if (!play || still) { p.set(2); return; }
    p.set(0);
    p.set(withSequence(withTiming(1, { duration: 170, easing: Easing.out(Easing.quad) }), withSpring(2, { damping: 13, stiffness: 150, mass: 0.8 })));
  }, [p, play, still]);
  const look = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(p.get(), [0, 1, 2], [from, from + 9, 0]) },
      { rotate: `${interpolate(p.get(), [0, 1, 2], [0, angle > 0 ? -1.6 : 1.6, angle])}deg` },
    ],
  }));
  return <Animated.View style={[style, look]}>{children}</Animated.View>;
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
      style={[wide ? styles.keyWide : styles.keyHalf, dimmed && styles.dimmed]}>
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
  keyHalf: { flex: 1, flexBasis: 0, minWidth: 0 },
  keyWide: { alignSelf: 'stretch' },
  key: { flexGrow: 1, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, paddingVertical: 4 },
  keyDown: { transform: [{ scale: 0.96 }] },
  keyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, maxWidth: '100%' },
  // Both icons keep their size whatever the text needs.
  keyIcon: { flexShrink: 0 },
  keyText: { color: D.ink, ...F.display, letterSpacing: -0.2, fontSize: 17, lineHeight: 20, textAlign: 'center', flexShrink: 1 },
  keyTextSmall: { fontSize: 16, lineHeight: 18 },
  dimmed: { opacity: 0.45 },
});
