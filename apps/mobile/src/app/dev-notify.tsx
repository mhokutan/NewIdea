// Test hook for the Mac rounds (R8g and R8n, CEO 2026-12-16): promovote://dev-notify?s=8 schedules a local race news
// notification (data.url = '/chain') after s seconds, shown even with the app in front, so the tester can open a
// creator page or a form and then tap it. Only in test builds (lib/test-device IS_TEST_BUILD: __DEV__ or
// EXPO_PUBLIC_TEST_DEVICE=1); a store build sends the link straight to the feed and schedules nothing.
import * as Notifications from 'expo-notifications';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { APP_NAME } from '@/lib/brand.js';
import { IS_TEST_BUILD } from '@/lib/test-device';

export default function DevNotify() {
  const { s } = useLocalSearchParams<{ s?: string }>();
  useEffect(() => {
    if (!IS_TEST_BUILD) return;
    const secs = Math.min(Math.max(Number(s) || 8, 2), 120);
    Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });
    Notifications.requestPermissionsAsync()
      .then(() => Notifications.scheduleNotificationAsync({
        content: { title: `${APP_NAME} test`, body: 'Race news test (dev-notify)', data: { url: '/chain' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: secs },
      }))
      .catch(() => {});
    const id = setTimeout(() => { if (router.canGoBack()) router.back(); else router.replace('/'); }, 0);
    return () => clearTimeout(id);
  }, [s]);
  if (!IS_TEST_BUILD) return <Redirect href="/" />;
  return <View style={{ flex: 1 }} />;
}
