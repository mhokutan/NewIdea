// Race news push (1.1.0). Opt in only: the switch in Settings starts OFF; turning it on first shows what the
// notifications are (the card in the profile screen), then asks the phone for permission, then registers the Expo
// push token with the API. Turning it off deletes the token on the server. Rules: docs/zincir/duyuru-ve-hatirlatma.md.
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { api } from './api';
import { raceNewsSync, readRaceNews } from './chain-intro';
import { lang, t } from './i18n';
import { getLocal, setLocal } from './store';

/** While race news is on: the registered token and the account that turned it on (JSON, empty when off). */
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

export async function raceNewsOn(me: string | null | undefined): Promise<boolean> {
  if (Platform.OS === 'web' || !me) return false;
  return readRaceNews(await getLocal(RACE_NEWS_KEY))?.owner === me;
}

/** Called only after the person read the card and pressed "Turn on race news". `me` is the signed in handle. */
export async function turnOnRaceNews(me: string): Promise<RaceNewsResult> {
  if (Platform.OS === 'web' || !me) return 'unavailable';
  try {
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== 'granted') return 'denied';
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('race', { name: t('race_news'), importance: Notifications.AndroidImportance.DEFAULT });
    const token = await currentToken();
    if (!token) return 'unavailable';
    await register(token);
    await setLocal(RACE_NEWS_KEY, JSON.stringify({ token, owner: me }));
    api.event('race_news_on');
    return 'on';
  } catch { return 'error'; }
}

/** Off: the server forgets this phone. Returns false when the server could not be told (the switch stays on).
 * `force` (sign out): the phone forgets it in any case, so it can never be sent again for the next account. */
export async function turnOffRaceNews(force = false): Promise<boolean> {
  const stored = readRaceNews(await getLocal(RACE_NEWS_KEY));
  if (!stored) { await setLocal(RACE_NEWS_KEY, ''); return true; }
  try {
    await api.deletePush(stored.token);
    await setLocal(RACE_NEWS_KEY, '');
    api.event('race_news_off');
    return true;
  } catch {
    if (force) await setLocal(RACE_NEWS_KEY, '');
    return false;
  }
}

/** App start: send the token again (it can change; time zone and language too) or remove it when the phone's
 * permission was taken away. Never asks for permission. */
export async function syncRaceNews(me: string | null | undefined) {
  if (Platform.OS === 'web') return;
  const stored = readRaceNews(await getLocal(RACE_NEWS_KEY));
  if (!stored) return;
  const { status } = await Notifications.getPermissionsAsync().catch(() => ({ status: 'undetermined' as const }));
  const current = status === 'granted' && me === stored.owner ? await currentToken() : null;
  const step = raceNewsSync({ stored, me, permission: status, current });
  try {
    if (step === 'forget') await setLocal(RACE_NEWS_KEY, '');
    if (step === 'remove') { await api.deletePush(stored.token); await setLocal(RACE_NEWS_KEY, ''); }
    if (step === 'register' && current) {
      if (current !== stored.token) await api.deletePush(stored.token).catch(() => {});
      await register(current);
      if (current !== stored.token) await setLocal(RACE_NEWS_KEY, JSON.stringify({ token: current, owner: stored.owner }));
    }
  } catch { /* next start */ }
}
