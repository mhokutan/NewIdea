// Clock and battery on the screens that keep one color in both themes: white on the navy ones (feed, chain, duel, creator
// player), dark on the white invite page. Mac test 1.3.0: setStatusBarStyle in a focus effect lost to the <StatusBar> of
// the root layout, which is applied a moment later at start, and the clock was dark on navy. A mounted <StatusBar> goes
// on top of the root's own and gives the bar back when the screen loses the focus.
import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export function ScreenBar({ clock }: { clock: 'light' | 'dark' }) {
  return useIsFocused() ? <StatusBar style={clock} /> : null;
}
