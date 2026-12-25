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

/** While race news is on: the registered token and the account (user id) that turned it on (JSON, empty when off). */
export const RACE_NEWS_KEY = 'pv_race_news';
/** A token the server still has to forget (sign out without network); retried at the next start with any account. */
const PENDING_DELETE = 'pv_race_news_del';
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

/** Called only after the person read the card and pressed "Turn on race news". `me` is the signed in user id. */
export async function turnOnRaceNews(me: string): Promise<RaceNewsResult> {
  if (Platform.OS === 'web' || !me) return 'unavailable';
  try {
    // Android 13 and up: the channel exists before the permission question and before the token (Expo's rule), so
    // the system prompt shows and the token can be made. A channel alone shows nothing to the person.
    // eslint-disable-next-line import/namespace -- expo-notifications 58 exports this enum in a form the rule cannot read; TypeScript checks it
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('race', { name: t('race_news'), importance: Notifications.AndroidImportance.DEFAULT });
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== 'granted') return 'denied';
    const token = await currentToken();
    if (!token) return 'unavailable';
    await register(token);
    await setLocal(RACE_NEWS_KEY, JSON.stringify({ token, owner: me }));
    // A delete still waiting from an earlier sign out must not remove this fresh registration at the next start.
    if ((await getLocal(PENDING_DELETE)) === token) await setLocal(PENDING_DELETE, '');
    api.event('race_news_on');
    return 'on';
  } catch { return 'error'; }
}

/** Off: the server forgets this phone. Returns false when the server could not be told (the switch stays on).
 * `force` (sign out): the phone stops treating it as on in any case, and keeps the token to tell the server at the
 * next start, so it is never sent for the next account and never left on the server. */
export async function turnOffRaceNews(force = false, quiet = false): Promise<boolean> {
  const stored = readRaceNews(await getLocal(RACE_NEWS_KEY));
  if (!stored) { await setLocal(RACE_NEWS_KEY, ''); return true; }
  try {
    await api.deletePush(stored.token);
    await setLocal(RACE_NEWS_KEY, '');
    if (!quiet) api.event('race_news_off');
    return true;
  } catch {
    if (force) { await setLocal(PENDING_DELETE, stored.token); await setLocal(RACE_NEWS_KEY, ''); }
    return false;
  }
}

/** App start: send the token again (it can change; time zone and language too) or remove it when the phone's
 * permission was taken away. Never asks for permission. */
export async function syncRaceNews(me: string | null | undefined) {
  if (Platform.OS === 'web' || !me) return;
  // A delete that failed at sign out: any signed in account may tell the server to forget this phone's token.
  const pending = await getLocal(PENDING_DELETE);
  if (pending) { try { await api.deletePush(pending); await setLocal(PENDING_DELETE, ''); } catch { /* next start */ } }
  const stored = readRaceNews(await getLocal(RACE_NEWS_KEY));
  if (!stored) return;
  const { status } = await Notifications.getPermissionsAsync().catch(() => ({ status: 'undetermined' as const }));
  const current = status === 'granted' && me === stored.owner ? await currentToken() : null;
  const step = raceNewsSync({ stored, me, permission: status, current });
  try {
    if (step === 'remove') { await api.deletePush(stored.token); await setLocal(RACE_NEWS_KEY, ''); }
    if (step === 'register' && current) {
      // The new token first, then the old one goes: the server keeps counting news without a gap.
      await register(current);
      if (current !== stored.token) {
        await setLocal(RACE_NEWS_KEY, JSON.stringify({ token: current, owner: stored.owner }));
        await api.deletePush(stored.token).catch(() => {});
      }
    }
  } catch { /* next start */ }
}
