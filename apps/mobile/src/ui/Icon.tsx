// Cross platform icons: SF Symbols on iOS, Material Symbols on Android and web.
import { SymbolView } from 'expo-symbols';
import { Platform, useWindowDimensions } from 'react-native';

const MAP = {
  play: { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' },
  fire: { ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' },
  down: { ios: 'hand.thumbsdown.fill', android: 'thumb_down', web: 'thumb_down' },
  save: { ios: 'bookmark', android: 'bookmark', web: 'bookmark' },
  saved: { ios: 'bookmark.fill', android: 'bookmark_added', web: 'bookmark_added' },
  share: { ios: 'arrowshape.turn.up.right.fill', android: 'share', web: 'share' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  sound: { ios: 'speaker.wave.2.fill', android: 'volume_up', web: 'volume_up' },
  mute: { ios: 'speaker.slash.fill', android: 'volume_off', web: 'volume_off' },
  link: { ios: 'arrow.up.right', android: 'arrow_outward', web: 'arrow_outward' },
  back: { ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' },
  check: { ios: 'checkmark.seal.fill', android: 'verified', web: 'verified' },
  chevrons: { ios: 'chevron.up.2', android: 'keyboard_double_arrow_up', web: 'keyboard_double_arrow_up' },
  more: { ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' },
  ticket: { ios: 'ticket.fill', android: 'confirmation_number', web: 'confirmation_number' },
  star: { ios: 'star.fill', android: 'star', web: 'star' },
  gift: { ios: 'gift.fill', android: 'redeem', web: 'redeem' },
  bell: { ios: 'bell.fill', android: 'notifications', web: 'notifications' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  done: { ios: 'checkmark', android: 'check', web: 'check' },
  expand: { ios: 'chevron.down', android: 'keyboard_arrow_down', web: 'keyboard_arrow_down' },
  next: { ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' },
} as const;
export type IconName = keyof typeof MAP;

/** On Android and web expo-symbols draws the icon as a font glyph in a box of `size`; the system text size scales the
 * glyph but not the box, so large text cut icons in half (Mac test 1.2.0, T3). Icons keep their size: divide by it. */
export function iconGlyphSize(size: number, os: string, fontScale: number): number {
  return os === 'ios' || !(fontScale > 0) ? size : size / fontScale;
}

// Icons are decoration, the button around them has the words. Without this VoiceOver reads the symbol's own English name
// first ("Two upward chevrons, Scout"), in every language.
const QUIET = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;

export function Icon({ name, size = 22, color = '#fff' }: { name: IconName; size?: number; color?: string }) {
  const { fontScale } = useWindowDimensions();
  const glyph = iconGlyphSize(size, Platform.OS, fontScale);
  if (glyph === size) return <SymbolView {...QUIET} name={MAP[name] as any} tintColor={color} size={size} />;
  // Same outer box as before, the glyph drawn smaller so the scaled font fills exactly that box.
  return <SymbolView {...QUIET} name={MAP[name] as any} tintColor={color} size={glyph} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} />;
}
