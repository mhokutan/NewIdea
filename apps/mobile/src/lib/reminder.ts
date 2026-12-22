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

// Goes up when the reminder is turned off, so a check that is still running does not turn it on again.
const run = { off: 0 };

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
export async function keepReminder(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const off = run.off;
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    if (!all.some((n) => n.identifier === ID)) return;
    if ((await Notifications.getPermissionsAsync()).status !== 'granted' || off !== run.off) return;
    await schedule();
    if (off !== run.off) await Notifications.cancelScheduledNotificationAsync(ID);
  } catch { /* the next start tries again */ }
}

/** Asks permission and schedules the daily reminder. Returns false if the user said no. */
export async function turnOnReminder(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== 'granted') return false;
    await schedule();
    return true;
  } catch { return false; }
}

export async function turnOffReminder() {
  if (Platform.OS === 'web') return;
  run.off++;
  await Notifications.cancelScheduledNotificationAsync(ID).catch(() => {});
}
