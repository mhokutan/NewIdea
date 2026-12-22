// The room a screen has right now: the window without the space the system keeps at its left and right (the status bar at
// the side of an open iPhone Duo; 0 on a phone held upright). Read at every render, so a fold is seen at once.
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function useRoom() {
  const { width, height, fontScale } = useWindowDimensions();
  const { left, right } = useSafeAreaInsets();
  return { width: width - left - right, height, fontScale, sides: { paddingLeft: left, paddingRight: right } };
}
