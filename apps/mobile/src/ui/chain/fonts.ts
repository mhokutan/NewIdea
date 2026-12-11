// Chain race fonts (Big Shoulders Display and Instrument Sans). Loaded by the root layout together with the brand
// font, before the splash screen goes away, so every chain screen (also one opened cold from a link) draws its text in
// these fonts from the first frame. Mac mini test 2 (2026-12-10, bug 2): loaded later inside the chain screen, Android
// kept the system font on the bottom tabs that were not touched (SEATS, BRANCH).
export const FONT = { d7: 'BigShoulders-700', d8: 'BigShoulders-800', d9: 'BigShoulders-900', b4: 'InstrumentSans-400', b6: 'InstrumentSans-600', b7: 'InstrumentSans-700' };

export const CHAIN_FONTS = {
  [FONT.d7]: require('@expo-google-fonts/big-shoulders-display/BigShouldersDisplay_700Bold.ttf'),
  [FONT.d8]: require('@expo-google-fonts/big-shoulders-display/BigShouldersDisplay_800ExtraBold.ttf'),
  [FONT.d9]: require('@expo-google-fonts/big-shoulders-display/BigShouldersDisplay_900Black.ttf'),
  [FONT.b4]: require('@expo-google-fonts/instrument-sans/400Regular/InstrumentSans_400Regular.ttf'),
  [FONT.b6]: require('@expo-google-fonts/instrument-sans/600SemiBold/InstrumentSans_600SemiBold.ttf'),
  [FONT.b7]: require('@expo-google-fonts/instrument-sans/700Bold/InstrumentSans_700Bold.ttf'),
};
