import { NativeTabs } from 'expo-router/unstable-native-tabs';

import { t } from '@/lib/i18n';
import { C } from '@/lib/theme';

export default function TabsLayout() {
  return (
    // labelVisibilityMode "labeled": Android shows all 4 labels, not only the selected one, like iOS (UI review 1.1.2,
    // PV-20: the Duel icon alone was not clear). iOS ignores it.
    <NativeTabs backgroundColor={C.bg} indicatorColor={C.surface2} tintColor={C.text} labelStyle={{ color: C.muted, selected: { color: C.text } }} labelVisibilityMode="labeled">
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t('tab_feed')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'play.rectangle', selected: 'play.rectangle.fill' }} md="smart_display" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="duel">
        <NativeTabs.Trigger.Label>{t('d_title')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'rectangle.split.1x2', selected: 'rectangle.split.1x2.fill' }} md="splitscreen" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="explore">
        <NativeTabs.Trigger.Label>{t('tab_explore')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="magnifyingglass" md="search" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="me">
        <NativeTabs.Trigger.Label>{t('tab_me')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }} md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
