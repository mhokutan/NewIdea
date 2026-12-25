// Extends app.json. Google sign in is added only when its iOS URL scheme exists
// (the reversed iOS OAuth client id from Google Cloud, set as GOOGLE_IOS_URL_SCHEME in EAS env).
import type { ConfigContext, ExpoConfig } from 'expo/config';
import { withAppDelegate, WarningAggregator, type ConfigPlugin } from 'expo/config-plugins';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { withName } = require('./src/lib/brand.js') as { withName: (s: string) => string };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { addWindowBackground } = require('./plugins/window-background.js') as { addWindowBackground: (s: string) => string | null };

// Server push ships in 1.1.0 (race news, opt in; founder 2026-12-09). The earlier plugin that removed the iOS push
// entitlement (aps-environment) is gone: expo-notifications adds it, so the App ID needs the Push Notifications
// capability and the EAS provisioning profile must include it before the next iOS build (docs/zincir/anahtar-kurulum-rehberi.md).
// Store builds (EAS_BUILD_PROFILE=production) use the production APNs environment.
// Android needs the Firebase file google-services.json for FCM; it is never in the repo: the build workflow writes it
// from a repository secret and passes its path in GOOGLE_SERVICES_JSON. Without it the build still works, the app just
// hides the race news switch on Android (extra.pushAndroid false).
const withPushSetup = (config: ExpoConfig): ExpoConfig => {
  const production = process.env.EAS_BUILD_PROFILE === 'production';
  const plugins = (config.plugins || []).map((p) => {
    if (!production) return p;
    if (p === 'expo-notifications') return ['expo-notifications', { mode: 'production' }] as [string, object];
    if (Array.isArray(p) && p[0] === 'expo-notifications') return ['expo-notifications', { ...(p[1] as object), mode: 'production' }] as [string, object];
    return p;
  });
  const gs = process.env.GOOGLE_SERVICES_JSON;
  return {
    ...config,
    plugins,
    android: { ...config.android, ...(gs ? { googleServicesFile: gs } : {}) },
    extra: { ...config.extra, pushAndroid: !!gs },
  };
};

// iOS dark launch showed about 4 s of black before the splash (Mac mini test 2026-12-08, bug 9). With the scene life
// cycle (enableSceneSupport) the scene delegate makes the window with no background color, which is black until
// React Native paints it. The app window now starts with the splash color (navy in dark, white in light).
const withWindowBackground: ConfigPlugin = (config) => withAppDelegate(config, (c) => {
  const out = addWindowBackground(c.modResults.contents);
  if (out === null) WarningAggregator.addWarningIOS('window-background', 'AppDelegate didFinishLaunching not found; the window keeps the default (black) background.');
  else c.modResults.contents = out;
  return c;
});

export default (ctx: ConfigContext): ExpoConfig => {
  // The app's name comes from one place, src/lib/brand.js: app.json writes {app}.
  const config = JSON.parse(withName(JSON.stringify(ctx.config))) as ConfigContext['config'];
  // The iPhone's permission texts per language: the files are read here so {app} is filled in them too.
  config.locales = Object.fromEntries(Object.entries(config.locales || {}).map(([l, file]) =>
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    [l, JSON.parse(withName(JSON.stringify(require(String(file)))))]));
  const plugins = [...(config.plugins || [])];
  const iosUrlScheme = process.env.GOOGLE_IOS_URL_SCHEME;
  if (iosUrlScheme) plugins.push(['@react-native-google-signin/google-signin', { iosUrlScheme }]);
  // Age signal (lib/age-signal): the iPhone needs this entitlement, so it is only there when the switch is on.
  if (process.env.EXPO_PUBLIC_AGE_SIGNAL === '1') config.ios = { ...config.ios, entitlements: { ...config.ios?.entitlements, 'com.apple.developer.declared-age-range': true } };
  return withWindowBackground(withPushSetup({ ...(config as ExpoConfig), plugins }));
};
