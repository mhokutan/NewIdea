// Test builds tell the API they are tests (docs/gercek-kullanici.md), so the admin counts only real people.
// Development builds (__DEV__) and builds made with EXPO_PUBLIC_TEST_DEVICE=1 (the Mac mini test builds, the
// development and preview EAS profiles) send "X-PromoVote-Test: 1". Store builds (production profile) never set the
// variable and are not __DEV__, so they send nothing.
export function testHeaders(dev: boolean, flag: string | undefined): Record<string, string> {
  return dev || flag === '1' ? { 'X-PromoVote-Test': '1' } : {};
}

declare const __DEV__: boolean | undefined;
export const TEST_HEADERS: Record<string, string> = testHeaders(typeof __DEV__ !== 'undefined' && !!__DEV__, process.env.EXPO_PUBLIC_TEST_DEVICE);

/** Test builds only (same rule as the header): test hooks such as app/dev-notify are inert in store builds. */
export const IS_TEST_BUILD = Object.keys(TEST_HEADERS).length > 0;
