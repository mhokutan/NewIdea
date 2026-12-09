// Extends app.json. Google sign in is added only when its iOS URL scheme exists
// (the reversed iOS OAuth client id from Google Cloud, set as GOOGLE_IOS_URL_SCHEME in EAS env).
import type { ConfigContext, ExpoConfig } from 'expo/config';
import { withAppDelegate, withEntitlementsPlist, WarningAggregator, type ConfigPlugin } from 'expo/config-plugins';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { addWindowBackground } = require('./plugins/window-background.js') as { addWindowBackground: (s: string) => string | null };

// expo-notifications adds the iOS push entitlement on its own. The app only schedules local reminders for now,
// so the entitlement is removed and the provisioning profile does not need the Push capability.
// Remove this plugin when server push ("your call resolved") ships.
const withoutPush: ConfigPlugin = (config) => withEntitlementsPlist(config, (c) => {
  delete c.modResults['aps-environment'];
  return c;
});

// iOS dark launch showed about 4 s of black before the splash (Mac mini test 2026-12-08, bug 9). With the scene life
// cycle (enableSceneSupport) the scene delegate makes the window with no background color, which is black until
// React Native paints it. The app window now starts with the splash color (navy in dark, white in light).
const withWindowBackground: ConfigPlugin = (config) => withAppDelegate(config, (c) => {
  const out = addWindowBackground(c.modResults.contents);
  if (out === null) WarningAggregator.addWarningIOS('window-background', 'AppDelegate didFinishLaunching not found; the window keeps the default (black) background.');
  else c.modResults.contents = out;
  return c;
});

export default ({ config }: ConfigContext): ExpoConfig => {
  const plugins = [...(config.plugins || [])];
  const iosUrlScheme = process.env.GOOGLE_IOS_URL_SCHEME;
  if (iosUrlScheme) plugins.push(['@react-native-google-signin/google-signin', { iosUrlScheme }]);
  return withWindowBackground(withoutPush({ ...(config as ExpoConfig), plugins }));
};
