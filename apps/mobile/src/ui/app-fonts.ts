// The app's one font family, Instrument Sans 400, 600 and 700 (SIL OFL, license in assets/fonts/InstrumentSans-OFL.txt),
// loaded by the root layout before the splash hides. Names in lib/fonts (pure, tested).
import { FONT_400, FONT_600, FONT_700 } from '@/lib/fonts';

export const APP_FONTS = {
  [FONT_400]: require('@expo-google-fonts/instrument-sans/400Regular/InstrumentSans_400Regular.ttf'),
  [FONT_600]: require('@expo-google-fonts/instrument-sans/600SemiBold/InstrumentSans_600SemiBold.ttf'),
  [FONT_700]: require('@expo-google-fonts/instrument-sans/700Bold/InstrumentSans_700Bold.ttf'),
};
