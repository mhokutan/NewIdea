// One font family for the whole app: Instrument Sans 400, 600 and 700 (owner decision 2026-12-14, UI 1.2; SIL OFL,
// files from @expo-google-fonts/instrument-sans, loaded in app/_layout.tsx through ui/app-fonts). Each weight is its own
// family name, because Android does not pick a weight from one family loaded at run time. Pure, so node --test reads it.

export const FONT_400 = 'InstrumentSans-400';
export const FONT_600 = 'InstrumentSans-600';
export const FONT_700 = 'InstrumentSans-700';
export const APP_FAMILIES = [FONT_400, FONT_600, FONT_700] as const;

/** The file for a style's fontWeight: 700 and up (and 'bold') use 700, 500 and 600 use 600, everything else 400. */
export function familyFor(weight: unknown): string {
  const w = weight === 'bold' ? 700 : weight === 'normal' || weight == null ? 400 : Number(weight);
  if (!Number.isFinite(w)) return FONT_400;
  return w >= 700 ? FONT_700 : w >= 500 ? FONT_600 : FONT_400;
}
