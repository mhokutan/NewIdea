// Daily "Today's Drop is ready" reminder. Local only (no push server, no token leaves the phone).
// Asked after the first finished drop, never at launch. One scheduled reminder at most, at 6 pm local time.
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { t } from './i18n';

const ID = 'daily-drop';

export async function reminderOn(): Promise<boolean> {
  if (Platform.OS === 'web') return true; // nothing to offer on web
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    return all.some((n) => n.identifier === ID);
  } catch { return true; }
}

// One at a time, in the order of the taps: on, off and the check at start never overlap.
// `tap` counts the taps on and off: the last one wins, also when an earlier "on" still waited for the permission.
const line: { last: Promise<unknown>; tap: number } = { last: Promise.resolve(), tap: 0 };
const inLine = <T>(job: () => Promise<T>): Promise<T> => { const p = line.last.then(job, job); line.last = p.catch(() => {}); return p; };

async function schedule() {
  if (Platform.OS === 'android') {
    // eslint-disable-next-line import/namespace -- expo-notifications 58 exports this enum in a form the rule cannot read; TypeScript checks it
    await Notifications.setNotificationChannelAsync('daily', { name: t('reminder_channel'), importance: Notifications.AndroidImportance.DEFAULT });
  }
  // The same identifier replaces the one before. Not cancelled first: stopped in between, the reminder would be gone.
  await Notifications.scheduleNotificationAsync({
    identifier: ID,
    content: { title: t('reminder_t'), body: t('reminder_p') },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: 18, minute: 0, channelId: 'daily' },
  });
}

/** Android removes the alarm when the app is force stopped, but the library still lists the reminder, so the setting
 * looked on and nothing came. At each start a listed reminder is set again. Never asks for permission. */
export const keepReminder = () => inLine(keep);
async function keep(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    if (!all.some((n) => n.identifier === ID)) return;
    if ((await Notifications.getPermissionsAsync()).status !== 'granted') return;
    await schedule();
  } catch { /* the next start tries again */ }
}

/** `later`: another tap came meanwhile and that one counts, so there is nothing to say about this one. */
export type ReminderResult = 'on' | 'denied' | 'later' | 'failed';

/** Asks permission and schedules the daily reminder. The answer says what happened, so the screen can tell the person. */
export async function turnOnReminder(): Promise<ReminderResult> {
  if (Platform.OS === 'web') return 'failed';
  const mine = ++line.tap;
  try {
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
    if (mine !== line.tap) return 'later';
    if (status !== 'granted') return 'denied';
    // The question is asked outside the line: Android may never answer it (screen gone meanwhile), and "off" must still work.
    return await inLine(async () => { if (mine !== line.tap) return 'later'; await schedule(); return 'on'; });
  } catch { return 'failed'; }
}

export const turnOffReminder = () => { line.tap++; return inLine(turnOff); };
async function turnOff() {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(ID).catch(() => {});
}
