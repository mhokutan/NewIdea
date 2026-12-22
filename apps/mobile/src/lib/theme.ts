// PromoVote colors, shared with the website (web/landing/public/styles.css). Light and dark themes
// (founder request 2026-10-07): the app follows the phone setting, or the choice in Settings.
// Brand colors B (founder 2026-12-08, docs/RENKLER.md): navy and white, yellow only as accent. Earlier: black, white, one yellow. The app itself is
// monochrome, color comes from the videos. Yellow (`lime`, kept as the key name) only on the call button, story ring,
// picks, progress and the logo. Generic buttons and selected states are black or white. No purple, no neon.
// The video feed and the creator player always use the dark palette (D), because text sits on video.
// UI 1.2 (owner decision 2026-12-14): the app keeps the device setting (system, light, dark); DARK is the navy palette of
// the design hand-off (bg #0B1B3A, section #132A55, secondary action #1A3566, divider #284777, text #FFFFFF, #DCE3EF,
// #B6C2D9, yellow #FFD60A with #0B1B3A on it, error #FF8A80). Every text pair stays at 4.5:1 or more
// (tests/ui-12-theme.test.mjs).
import * as SecureStore from 'expo-secure-store';
import { Appearance, Platform, StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

import { FONT_600, FONT_700 } from './fonts';

export type Scheme = 'light' | 'dark';
export type SchemePref = 'system' | Scheme;

const DARK = {
  bg: '#0B1B3A', // B: navy page
  surface: '#132A55',
  surface2: '#1A3566',
  line: '#284777',
  text: '#FFFFFF',
  text2: '#DCE3EF',
  muted: '#B6C2D9',
  lime: '#FFD60A', // accent fill only (call win, story ring, tiers, picks); text on it is always ink
  accent: '#FFD60A', // yellow as text or icon only on navy
  ink: '#0B1B3A',
  pink: '#FF8A80',
  violet: '#FFD60A',
  danger: '#FF8A80',
};
type Palette = typeof DARK;
const LIGHT: Palette = {
  bg: '#FFFFFF',
  surface: '#F4F6FA',
  surface2: '#E6ECF7',
  line: '#DDE3EE',
  text: '#0B1B3A',
  text2: '#2A3A57',
  muted: '#51607A',
  lime: '#FFD60A',
  accent: '#1D3B7A', // yellow text fails on white (1.4:1); navy instead
  ink: '#0B1B3A',
  pink: '#B42318',
  violet: '#1D3B7A',
  danger: '#B42318',
};

/** Fixed dark palette for screens drawn over video. */
export const D: Palette = DARK;

const PREF_KEY = 'pv_theme';
const readPref = (): SchemePref => {
  try {
    const v = Platform.OS === 'web' ? globalThis.localStorage?.getItem(PREF_KEY) : SecureStore.getItem(PREF_KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch { return 'system'; }
};
const resolve = (pref: SchemePref): Scheme => (pref === 'system' ? (Appearance.getColorScheme() === 'light' ? 'light' : 'dark') : pref);

// Module state lives in an object: the React Compiler mishandles reassigned module level variables.
export const theme = { pref: readPref() as SchemePref, scheme: 'dark' as Scheme };
theme.scheme = resolve(theme.pref);

/** Current palette. Values are swapped in place when the theme changes; the root then remounts the app. */
export const C: Palette = { ...(theme.scheme === 'light' ? LIGHT : DARK) };

const listeners = new Set<() => void>();
function apply() {
  const next = resolve(theme.pref);
  if (next === theme.scheme && C.bg === (next === 'light' ? LIGHT : DARK).bg) return;
  theme.scheme = next;
  Object.assign(C, next === 'light' ? LIGHT : DARK);
  listeners.forEach((l) => l());
}
export function setThemePref(pref: SchemePref) {
  theme.pref = pref;
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(PREF_KEY, pref);
    else SecureStore.setItem(PREF_KEY, pref);
  } catch {}
  apply();
}
export function onThemeChange(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }
Appearance.addChangeListener(() => { if (theme.pref === 'system') apply(); });

/**
 * Styles that follow the theme. Use like StyleSheet.create: `const styles = themed(() => ({ ... }))`, then
 * `styles.box` as usual. The sheet is built from the current palette, once per scheme.
 */
type AnyStyle = ViewStyle | TextStyle | ImageStyle;
export function themed<const T extends Record<string, AnyStyle>>(make: () => T): T {
  const cache: Partial<Record<Scheme, T>> = {};
  return new Proxy({} as T, {
    get: (_, key) => {
      const sheet = (cache[theme.scheme] ||= StyleSheet.create(make()));
      return sheet[key as keyof T];
    },
  });
}

/** A text field: a filled place without a frame. Call it inside `themed`. */
export const field = () => ({ backgroundColor: C.surface, color: C.text, fontSize: 16, borderRadius: 16, paddingHorizontal: 16, minHeight: 52 });

export const R = { sm: 10, md: 14, lg: 22 };

// One font family (owner decision 2026-12-14, UI 1.2): Instrument Sans 400, 600 and 700 everywhere (lib/fonts,
// ui/Text). Titles use the 700 file, smaller bold labels the 600 file. fontWeight stays normal: the weight is in the file,
// and Android would fake a bolder one on top otherwise.
export const F = {
  display: { fontFamily: FONT_700, fontWeight: 'normal' as const, letterSpacing: -0.4 },
  displayBold: { fontFamily: FONT_600, fontWeight: 'normal' as const, letterSpacing: -0.2 },
};

// The narrow title comes from lib/window-shape titleSize(width) at render: the window can change while the app runs.
// Type sizes from the design (UI 1.2, TASARIM.md): page title 32/36, 26/29 on a narrow phone (under 360 points); body
// 15/21, 14/19 small. Text still scales with the system setting (no fixed heights around it).
export const TYPE = {
  title: { fontSize: 32, lineHeight: 36 },
  body: { fontSize: 15, lineHeight: 21 },
};
