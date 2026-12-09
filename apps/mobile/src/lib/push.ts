// Race news push (1.1.0). Opt in only: the switch in Settings starts OFF; turning it on first shows what the
// notifications are (the card in the profile screen), then asks the phone for permission, then registers the Expo
// push token with the API. Turning it off deletes the token on the server. Rules: docs/zincir/duyuru-ve-hatirlatma.md.
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { api } from './api';
import { raceNewsSync } from './chain-intro';
import { lang, t } from './i18n';
import { getLocal, setLocal } from './store';

/** The registered token while race news is on (empty when off). One per install. */
export const RACE_NEWS_KEY = 'pv_race_news';
export type RaceNewsResult = 'on' | 'denied' | 'unavailable' | 'error';

const projectId = () => (Constants.expoConfig?.extra?.eas?.projectId as string | undefined) ?? Constants.easConfig?.projectId;
const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch { return null; } };

async function currentToken(): Promise<string | null> {
  try { return (await Notifications.getExpoPushTokenAsync({ projectId: projectId() })).data || null; } catch { return null; }
}
async function register(token: string) {
  await api.registerPush({ token, platform: Platform.OS === 'ios' ? 'ios' : 'android', lang, tz: zone() });
}

/** False only on an Android build made without google-services.json (no FCM, no token). */
export const pushReady = Platform.OS !== 'android' || Constants.expoConfig?.extra?.pushAndroid === true;

export async function raceNewsOn(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  return !!(await getLocal(RACE_NEWS_KEY));
}

/** Called only after the person read the card and pressed "Turn on race news". */
export async function turnOnRaceNews(): Promise<RaceNewsResult> {
  if (Platform.OS === 'web') return 'unavailable';
  try {
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== 'granted') return 'denied';
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('race', { name: t('race_news'), importance: Notifications.AndroidImportance.DEFAULT });
    const token = await currentToken();
    if (!token) return 'unavailable';
    await register(token);
    await setLocal(RACE_NEWS_KEY, token);
    api.event('race_news_on');
    return 'on';
  } catch { return 'error'; }
}

/** Off: the server forgets this phone. Returns false when the server could not be told (the switch stays on). */
export async function turnOffRaceNews(): Promise<boolean> {
  const token = await getLocal(RACE_NEWS_KEY);
  if (!token) return true;
  try {
    await api.deletePush(token);
    await setLocal(RACE_NEWS_KEY, '');
    api.event('race_news_off');
    return true;
  } catch { return false; }
}

/** App start: send the token again (it can change; time zone and language too) or remove it when the phone's
 * permission was taken away. Never asks for permission. */
export async function syncRaceNews() {
  if (Platform.OS === 'web') return;
  const stored = await getLocal(RACE_NEWS_KEY);
  if (!stored) return;
  const { status } = await Notifications.getPermissionsAsync().catch(() => ({ status: 'undetermined' as const }));
  const current = status === 'granted' ? await currentToken() : null;
  const step = raceNewsSync({ stored, permission: status, current });
  try {
    if (step === 'remove') { await api.deletePush(stored); await setLocal(RACE_NEWS_KEY, ''); }
    if (step === 'register' && current) {
      if (current !== stored) await api.deletePush(stored).catch(() => {});
      await register(current);
      if (current !== stored) await setLocal(RACE_NEWS_KEY, current);
    }
  } catch { /* next start */ }
}
