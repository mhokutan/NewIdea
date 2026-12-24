// Clock and battery on the screens that keep one color in both themes: white on the navy ones (feed, chain, duel, creator
// player), dark on the white invite page. A mounted <StatusBar> goes on top of the root's own and gives the bar back
// when the screen loses the focus; setStatusBarStyle in a focus effect lost to the root's at start (Mac test 1.3.0).
// Android, and iOS while one of our sheets is open. The iOS screens themselves take it from app/_layout (lib/clock-color).
import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export function ScreenBar({ clock }: { clock: 'light' | 'dark' }) {
  return useIsFocused() ? <StatusBar style={clock} /> : null;
}
