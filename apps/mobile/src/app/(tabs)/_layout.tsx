import { Platform } from 'react-native';
import { NativeTabs } from 'expo-router/unstable-native-tabs';

import { t } from '@/lib/i18n';
import { C } from '@/lib/theme';
import { FONT_600 } from '@/lib/fonts';

// iOS adds the safe area to the first scroll view of a tab by itself. Explore and Profile already leave that room, so the
// title stood one status bar too low (Mac test 1.3.0). Android keeps its own wrap above the tab bar.
const OWN_INSETS = Platform.OS === 'ios';

export default function TabsLayout() {
  return (
    // Four tabs in this order: Feed, Explore, Chain, Profile (owner decision 2026-12-14, UI 1.2). Duel left the bar and
    // is a link at the top right of the feed (app/duel.tsx keeps /duel). labelVisibilityMode "labeled": Android shows
    // all 4 labels, not only the selected one, like iOS (UI review 1.1.2, PV-20). iOS ignores it.
    <NativeTabs backgroundColor={C.bg} indicatorColor={C.surface2} tintColor={C.text} labelStyle={{ fontFamily: FONT_600, fontSize: 13, color: C.muted, selected: { color: C.text } }} labelVisibilityMode="labeled">
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t('tab_feed')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'play.rectangle', selected: 'play.rectangle.fill' }} md="smart_display" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="explore" disableAutomaticContentInsets={OWN_INSETS}>
        <NativeTabs.Trigger.Label>{t('tab_explore')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="magnifyingglass" md="search" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="chain">
        <NativeTabs.Trigger.Label>{t('tab_chain')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="link" md="link" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="me" disableAutomaticContentInsets={OWN_INSETS}>
        <NativeTabs.Trigger.Label>{t('tab_me')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }} md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
