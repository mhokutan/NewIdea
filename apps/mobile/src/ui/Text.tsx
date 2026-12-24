// Text and TextInput with the app's one font family (UI 1.2, owner decision 2026-12-14). Use these instead of the
// react-native ones. A style without a fontFamily gets the Instrument Sans file for its fontWeight (lib/fonts
// familyFor), with fontWeight reset to normal so Android and iOS never fake a bolder weight on top. A nested Text
// without its own fontWeight inherits from its parent, as in React Native.
import { createContext, forwardRef, useContext, type ComponentRef } from 'react';
import { StyleSheet, Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps } from 'react-native';

import { familyFor } from '@/lib/fonts';

const InText = createContext(false);

export const Text = forwardRef<ComponentRef<typeof RNText>, TextProps>(function Text({ style, ...rest }, ref) {
  const inside = useContext(InText);
  const flat = StyleSheet.flatten(style) || {};
  const keep = !!flat.fontFamily || (inside && flat.fontWeight == null);
  return (
    <InText.Provider value>
      <RNText ref={ref} style={keep ? style : [style, { fontFamily: familyFor(flat.fontWeight), fontWeight: 'normal' }]} {...rest} />
    </InText.Provider>
  );
});

export const TextInput = forwardRef<ComponentRef<typeof RNTextInput>, TextInputProps>(function TextInput({ style, ...rest }, ref) {
  const flat = StyleSheet.flatten(style) || {};
  return <RNTextInput ref={ref} style={flat.fontFamily ? style : [style, { fontFamily: familyFor(flat.fontWeight), fontWeight: 'normal' }]} {...rest} />;
});
