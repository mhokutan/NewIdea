import { Dimensions, Pressable } from 'react-native';
import { C, D, themed } from '@/lib/theme';
import { Text } from '@/ui/Text';

// Button height from the design (UI 1.2): 50, 46 on a narrow phone (under 360 points wide).
export const BUTTON_H = Dimensions.get('window').width < 360 ? 46 : 50;

/** tall: 44 high, for a choice that is the main thing on screen. */
export function Pill({ label, active, onPress, tall }: { label: string; active?: boolean; onPress?: () => void; tall?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!active }} android_ripple={{ color: C.line, borderless: false }}
      style={({ pressed }) => [styles.pill, tall && { minHeight: 44 }, active && styles.on, pressed && { opacity: 0.8 }]}>
      <Text style={[styles.text, active && styles.textOn]} maxFontSizeMultiplier={1.4}>{label}</Text>
    </Pressable>
  );
}

// Buttons are black or white (brand 2026-10-16); only the call button uses the brand yellow.
// onDark: the button sits on the always dark video feed, so it stays white (ghost: white outline) in the light theme too.
export function Button({ label, onPress, ghost, disabled, onDark }: { label: string; onPress?: () => void; ghost?: boolean; disabled?: boolean; onDark?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} android_ripple={{ color: 'rgba(0,0,0,0.12)' }}
      style={({ pressed }) => [styles.btn, onDark && !ghost && { backgroundColor: D.text }, ghost && styles.ghost, ghost && onDark && { borderColor: 'rgba(255,255,255,0.22)' }, (pressed || disabled) && { opacity: 0.6 }]}>
      <Text style={[styles.btnText, onDark && !ghost && { color: D.bg }, ghost && { color: onDark ? '#fff' : C.text }]} maxFontSizeMultiplier={1.4}>{label}</Text>
    </Pressable>
  );
}

const styles = themed(() => ({
  pill: { minHeight: 34, justifyContent: 'center', overflow: 'hidden', paddingVertical: 6, paddingHorizontal: 14, borderRadius: 99, borderWidth: 1, borderColor: C.line },
  on: { backgroundColor: C.text, borderColor: C.text },
  text: { color: C.text2, fontWeight: '600', fontSize: 13 },
  textOn: { color: C.bg },
  btn: { overflow: 'hidden', minHeight: BUTTON_H, justifyContent: 'center', backgroundColor: C.text, borderRadius: 12, paddingVertical: 11, paddingHorizontal: 16, alignItems: 'center' },
  ghost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.line },
  btnText: { color: C.bg, fontWeight: '700', fontSize: 15 },
}));
