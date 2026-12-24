// The space left and right of a whole video (lib/reel-layout videoBox): the outer part of its poster, blurred and
// stretched outward, so the color runs from the edge of the video to the edge of the screen without a line. Over the first
// few points of the video the same color fades out (lib/reel-layout softEdge; the app has no soft mask). Only images, no
// second player: the layers of the fade wait for the picture under them, so they come from the cache, and only the reel on
// screen has them.
import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { sideFadeWidth, softEdge } from '@/lib/reel-layout';
import { Fade } from './Fade';

const BLUR = 40;
/** Blurred pictures get lighter at their own edge: that part stays outside the frame. */
const OUT = 48;

const STEPS = 16;

export function VideoSides({ uri, side, width, height, video, active }: { uri: string; side: number; width: number; height: number; video: number; active: boolean }) {
  const [ready, setReady] = useState(false);
  const strip = (right: boolean, from: number, w: number, opacity: number) => (
    <View key={`${right}${from}${w}`} style={[styles.strip, { width: w, opacity }, right ? { right: from } : { left: from }]}>
      <Image source={{ uri }} blurRadius={BLUR} contentFit="fill" onLoad={from ? undefined : () => setReady(true)}
        style={[styles.image, { width: width * 2.4, height: height + 2 * OUT }, right ? { right: -OUT - from } : { left: -OUT - from }]} />
    </View>
  );
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[false, true].map((right) => [
        strip(right, 0, side, 1),
        ...(ready && active ? softEdge({ width: sideFadeWidth(video), steps: STEPS, max: 1 }).map((s) => strip(right, side, s.width, s.opacity)) : []),
      ])}
      {/* A little darker toward the edge of the screen, nothing at the video. */}
      <Fade across colors={['rgba(5,12,30,0.4)', 'rgba(5,12,30,0)']} style={[styles.strip, { left: 0, width: side }]} />
      <Fade across colors={['rgba(5,12,30,0)', 'rgba(5,12,30,0.4)']} style={[styles.strip, { right: 0, width: side }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { position: 'absolute', top: 0, bottom: 0, overflow: 'hidden' },
  image: { position: 'absolute', top: -OUT },
});
