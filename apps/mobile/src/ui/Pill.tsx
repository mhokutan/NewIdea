import { Pressable, useWindowDimensions } from 'react-native';
import { buttonHeight } from '@/lib/window-shape';
import { C, D, F, themed } from '@/lib/theme';
import { Text } from '@/ui/Text';

// Button height from the design (UI 1.2): 50, 46 on a narrow phone (under 360 points wide), from lib/window-shape at render.

export function Pill({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!active }} android_ripple={{ color: C.line, borderless: false }}
      style={({ pressed }) => [styles.pill, active && styles.on, pressed && { opacity: 0.8 }]}>
      <Text style={[styles.text, active && styles.textOn]} maxFontSizeMultiplier={1.4}>{label}</Text>
    </Pressable>
  );
}

// Buttons are black or white (brand 2026-10-16); only the call button uses the brand yellow.
// onDark: the button sits on the always dark video feed, so it stays white (ghost: white outline) in the light theme too.
export function Button({ label, onPress, ghost, disabled, onDark }: { label: string; onPress?: () => void; ghost?: boolean; disabled?: boolean; onDark?: boolean }) {
  const { width } = useWindowDimensions();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} android_ripple={{ color: 'rgba(0,0,0,0.12)' }}
      style={({ pressed }) => [styles.btn, { minHeight: buttonHeight(width) }, onDark && !ghost && { backgroundColor: D.text }, ghost && styles.ghost, ghost && onDark && { backgroundColor: D.surface2 }, (pressed || disabled) && { opacity: 0.6 }]}>
      <Text style={[styles.btnText, onDark && !ghost && { color: D.bg }, ghost && { color: onDark ? '#fff' : C.text }]} maxFontSizeMultiplier={1.4}>{label}</Text>
    </Pressable>
  );
}

const styles = themed(() => ({
  pill: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center', overflow: 'hidden', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 14, backgroundColor: C.surface },
  on: { backgroundColor: C.text },
  text: { color: C.text, fontWeight: '600', fontSize: 15, lineHeight: 20 },
  textOn: { color: C.bg },
  btn: { overflow: 'hidden', justifyContent: 'center', backgroundColor: C.text, borderRadius: 16, paddingVertical: 11, paddingHorizontal: 18, alignItems: 'center' },
  ghost: { backgroundColor: C.surface2 },
  btnText: { color: C.bg, ...F.display, letterSpacing: -0.1, fontSize: 16, lineHeight: 21, textAlign: 'center' },
}));
