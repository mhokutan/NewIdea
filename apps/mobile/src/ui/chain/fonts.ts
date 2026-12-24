// Chain race fonts. Since UI 1.2 (owner decision 2026-12-14) the chain screens use the app's one family, Instrument
// Sans; the display names (d7, d8, d9) used Big Shoulders Display before and now point to the 700 weight. Loaded by the
// root layout before the splash hides (Mac mini test 2, bug 2: loaded later, Android kept the system font).
import { FONT_400, FONT_600, FONT_700 } from '@/lib/fonts';
import { APP_FONTS } from '@/ui/app-fonts';

export const FONT = { d7: FONT_700, d8: FONT_700, d9: FONT_700, b4: FONT_400, b6: FONT_600, b7: FONT_700 };

/** The same files as the root layout (a chain screen opened cold gates on them). */
export const CHAIN_FONTS = APP_FONTS;
