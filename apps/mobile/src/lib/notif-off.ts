// What a person sees when a notification switch could not be turned on (Mac test of 1.3.0, K3: with notifications
// blocked in the phone's settings, "Turn on daily reminder" did nothing and said nothing).
import { Alert, Linking } from 'react-native';
import { t } from './i18n';
import type { ReminderResult } from './reminder';

/** The app's own page in the phone settings, where notifications can be allowed again. */
export const openPhoneSettings = () => { Linking.openSettings().catch(() => Alert.alert(t('error'))); };

/** Notifications are blocked: say so, with a way to the phone settings. */
export function sayNotificationsOff(title: string) {
  Alert.alert(title, t('remind_denied'), [
    { text: t('not_now'), style: 'cancel' },
    { text: t('phone_settings'), onPress: openPhoneSettings },
  ]);
}

/** After a tap on "Turn on daily reminder": never silent, except when a later tap already changed the answer. */
export function sayReminder(r: ReminderResult) {
  if (r === 'on') Alert.alert(t('reminder_channel'), t('remind_on'));
  else if (r === 'denied') sayNotificationsOff(t('reminder_channel'));
  else if (r === 'failed') Alert.alert(t('reminder_channel'), t('error'));
}
