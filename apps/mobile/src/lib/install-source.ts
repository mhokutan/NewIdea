// Where an Android install came from (CEO and founder 2026-11-17: the Hauling Empire card opens 20 Nov, measure it).
// Google Play passes the store link's referrer (the card uses utm_source=hauling_empire) to the app; we read it once
// on the first open and count one event. iOS cannot read this: installs from the card show in App Store Connect,
// App Analytics, campaign "he-ingame". Only the source name leaves the phone, never the full referrer.
// The Google Play link of an invite page also carries the invite code (web/landing/public/z.js, referrer z=<code>), so an
// invite survives the install: the first open shows it. iPhone has no such way; there the code is typed in.
import * as Application from 'expo-application';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { api } from './api';
import { cleanInviteCode } from './invite-code';

const KEY = 'pv_install_source_v1';

export function sourceEvent(referrer: string): 'install_from_he' | 'install_from_other' | 'install_organic' {
  const src = (new URLSearchParams(referrer).get('utm_source') || '').toLowerCase();
  if (src === 'hauling_empire' || src === 'haulingempire') return 'install_from_he';
  if (src && src !== 'google-play' && src !== '(not set)') return 'install_from_other';
  return 'install_organic';
}

/** The invite code in the store link, only when the link came from an invite page; else null. */
export function inviteFromReferrer(referrer: string): string | null {
  const q = new URLSearchParams(referrer);
  return q.get('utm_source') === 'invite' ? cleanInviteCode(q.get('z') || '') : null;
}

/** Once per install: counts where it came from and answers with the invite code it came with, or null. */
export async function reportInstallSource(): Promise<string | null> {
  if (Platform.OS !== 'android') return null;
  try {
    if (await SecureStore.getItemAsync(KEY)) return null;
    const referrer = await Application.getInstallReferrerAsync();
    api.event(sourceEvent(referrer || ''));
    // Written first: an invite is shown once, never again at every start.
    await SecureStore.setItemAsync(KEY, '1');
    return inviteFromReferrer(referrer || '');
  } catch { return null; /* try again on the next open */ }
}
