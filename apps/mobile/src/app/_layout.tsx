import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider, usePathname, useSegments } from 'expo-router';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { api } from '@/lib/api';
import { pendingInvite } from '@/lib/chain-intro';
import { reportInstallSource } from '@/lib/install-source';
import { keepReminder } from '@/lib/reminder';
import { GateHost } from '@/lib/gate';
import { C, onThemeChange, theme } from '@/lib/theme';
import { ChainIntroHost } from '@/ui/chain/ChainIntro';
import { AgeGate } from '@/ui/AgeGate';
import { NameCard } from '@/ui/NameCard';
import { APP_FONTS } from '@/ui/app-fonts';
import { clockColor } from '@/lib/clock-color';
import { fontGate } from '@/lib/font-gate';
import { toChainTab } from '@/ui/chain/nav';
import { platformEvent, screenEvent } from '@/lib/app-events';

SplashScreen.preventAutoHideAsync();

// With the app open a notification stays quiet, as before: expo-notifications 58 would show a banner with sound, so
// "Today's Drop is ready" would slide over the drop someone is watching.
if (Platform.OS !== 'web') Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }) });


// The gate is outside: nothing below runs, not even the first counter, while the app is closed (lib/age-signal).
export default function RootLayout() {
  return <AgeGate><App /></AgeGate>;
}

function App() {
  // The app font, before the splash hides (a chain screen opened cold from a link draws
  // its tabs in the right font; Mac mini test 2, bug 2). If loading fails the app still opens with the system font.
  // One family since UI 1.2: Instrument Sans 400, 600, 700 (ui/app-fonts); the chain screens use the same files.
  const [fontsLoaded, fontError] = useFonts({ ...APP_FONTS });
  const ready = fontGate(fontsLoaded, fontError);
  useEffect(() => { if (ready) SplashScreen.hideAsync(); }, [ready]);
  const fromStore = useRef<Promise<string | null> | null>(null);
  useEffect(() => { api.event('app_open'); const pe = platformEvent(Platform.OS); if (pe) api.event(pe); fromStore.current = reportInstallSource(); keepReminder(); }, []);
  // Installed from an invite page: that invite opens by itself. Not when a link already opened one.
  useEffect(() => { if (ready) fromStore.current?.then((code) => { if (code && !pendingInvite.code) setTimeout(() => router.push({ pathname: '/z/[code]', params: { code } }), 50); }); }, [ready]);
  // Tabs and the invite screen seen (lib/app-events): one request per name and app run, the server keeps one a day.
  const path = usePathname();
  const sentScreens = useRef(new Set<string>());
  useEffect(() => {
    const n = screenEvent(path);
    if (n && !sentScreens.current.has(n)) { sentScreens.current.add(n); api.event(n); }
  }, [path]);
  // A race news notification opens the chain screen (also when it started the app).
  // Waits for the first render of the navigator (ready); the launch response is cleared once used, and a response
  // that comes both ways (launch and listener) is handled once.
  const handled = useRef(new Set<string>());
  useEffect(() => {
    if (Platform.OS === 'web' || !ready) return;
    const open = (r: Notifications.NotificationResponse | null) => {
      if (r?.notification.request.content.data?.url !== '/chain') return;
      const id = r.notification.request.identifier;
      if (handled.current.has(id)) return;
      handled.current.add(id);
      Notifications.clearLastNotificationResponseAsync().catch(() => {});
      // Re-audit F2: from a root stack screen navigate('/chain') pushed a second tabs route; same path as the links.
      setTimeout(() => toChainTab(), 50);
    };
    Notifications.getLastNotificationResponseAsync().then(open).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [ready]);
  // Light or dark: the whole tree remounts with the new palette (styles are built per scheme in lib/theme.ts).
  const [scheme, setScheme] = useState(theme.scheme);
  useEffect(() => onThemeChange(() => setScheme(theme.scheme)), []);
  // iOS: the clock follows the screen of react-native-screens on top, and a <StatusBar> is not asked (Mac test 1.3.0), so
  // the color is an option of each screen here; lib/clock-color keeps the list. The tabs are one screen: the open tab
  // decides, also while a sheet is over it. Android takes it from ui/ScreenBar.
  const segments = useSegments() as string[];
  const open = segments[0] === '(tabs)' ? segments[1] ?? 'index' : null;
  const [tab, setTab] = useState(open ?? 'index');
  if (open && open !== tab) setTab(open);
  const clock = (screen: string) => (Platform.OS === 'ios' ? { statusBarStyle: clockColor(screen, scheme) } : {});
  if (!ready) return null;
  const base = scheme === 'light' ? DefaultTheme : DarkTheme;
  const navTheme = { ...base, colors: { ...base.colors, background: C.bg, card: C.bg, primary: C.text, text: C.text, border: C.line } };
  return (
    <GestureHandlerRootView key={scheme} style={{ flex: 1, backgroundColor: C.bg }}>
    <ThemeProvider value={navTheme}>
      <StatusBar style={scheme === 'light' ? 'dark' : 'light'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, ...clock('') }}>
        <Stack.Screen name="(tabs)" options={clock(tab)} />
        <Stack.Screen name="creator/[handle]" />
        <Stack.Screen name="play/[handle]" options={clock('play/[handle]')} />
        <Stack.Screen name="sign-in" options={{ presentation: 'modal' }} />
        <Stack.Screen name="edit-profile" options={{ presentation: 'modal' }} />
        <Stack.Screen name="perk" options={{ presentation: 'modal' }} />
        <Stack.Screen name="upload" options={{ presentation: 'modal' }} />
        <Stack.Screen name="feedback" options={{ presentation: 'modal' }} />
        <Stack.Screen name="activity" />
        <Stack.Screen name="duel" options={clock('duel')} />
        <Stack.Screen name="z/[code]" options={clock('z/[code]')} />
      </Stack>
      <GateHost />
      <ChainIntroHost />
      <NameCard />
    </ThemeProvider>
    </GestureHandlerRootView>
  );
}
