// Duel (founder request 2026-10-16): a home tab with two promos at once, stacked; the viewer picks the one
// that blows up first. The whole half is the choice, with a button that
// says so; sound is its own button. Each video starts at its own top, under the header, so its title shows. 7 duels a session. Picks are just for fun: they never change calls, points, charts or
// Hit Score, and nobody is ever shown that their promo "lost".
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';
import { Text } from '@/ui/Text';

import { api, type Promo } from '@/lib/api';
import { t } from '@/lib/i18n';
import { duelText, infoShade, MAX_TEXT, PICK_TEXT, SMALL_WIDTH, videoBox } from '@/lib/reel-layout';
import { D, F } from '@/lib/theme';
import { useRoom } from '@/lib/use-room';
import { duelBeside } from '@/lib/window-shape';
import { ErrorView } from './ErrorView';
import { Fade } from './Fade';
import { Icon } from './Icon';
import { Button } from './Pill';
import { DuelSkeleton } from './Skeleton';
import { Chevrons, Paper } from './Ticket';

const ROUNDS = 7;
const tap = () => { if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); };
const shuffle = <T,>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Up to 7 pairs, each promo used once, the two sides from different creators when possible.
function makePairs(all: Promo[], blocked: string[]): [Promo, Promo][] {
  const pool = shuffle(all.filter((p) => (p.video.mp4 || p.video.hls) && !blocked.includes(p.creator.handle)));
  const pairs: [Promo, Promo][] = [];
  while (pool.length >= 2 && pairs.length < ROUNDS) {
    const a = pool.shift()!;
    let j = pool.findIndex((p) => p.creator.handle !== a.creator.handle);
    if (j < 0) j = 0;
    const b = pool.splice(j, 1)[0];
    pairs.push(Math.random() < 0.5 ? [a, b] : [b, a]);
  }
  return pairs;
}

export function DuelView({ active, topInset, bottomInset, blocked }: { active: boolean; topInset: number; bottomInset: number; blocked: string[] }) {
  const [all, setAll] = useState<Promo[] | null>(null);
  const [pairs, setPairs] = useState<[Promo, Promo][]>([]);
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [sound, setSound] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(false);
  // After a pick the next duel comes by itself (founder: no extra buttons).
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  // A failed request shows the error view with "Try again" (bumps attempt); "nothing" only for a real empty answer.
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    api.explore({}).then((r) => { if (alive) { setAll(r.promos); setPairs(makePairs(r.promos, blocked)); } }).catch(() => { if (alive) setError(true); });
    return () => { alive = false; };
    // Pairs are made once per visit to the tab; a block made elsewhere applies from the next session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const pair = pairs[round];
  const pick = (p: Promo) => {
    if (!pair || picked) return;
    tap();
    setPicked(p.id);
    api.duel(pair[0].id, pair[1].id, p.id).catch(() => {});
    timer.current = setTimeout(next, 1100);
  };
  const next = () => {
    setPicked(null); setSound(null);
    if (round + 1 < pairs.length) setRound(round + 1); else setDone(true);
  };
  const again = () => { if (all) setPairs(makePairs(all, blocked)); setRound(0); setPicked(null); setSound(null); setDone(false); };

  const { width, height } = useRoom();
  // Next to each other where the window is wide enough for it; then both videos show whole.
  const beside = duelBeside(width, height);
  const [box, setBox] = useState(0);
  const [seamH, setSeamH] = useState(48);
  const pad = { paddingTop: topInset, paddingBottom: bottomInset + 10 };
  if (error) return <View style={[styles.root, styles.center, pad]}><ErrorView onDark onRetry={() => { setError(false); setAll(null); setAttempt((n) => n + 1); }} /></View>;
  if (!all) return <View style={styles.root}><DuelSkeleton top={topInset + HEADER} bottom={bottomInset} /></View>;
  if (done || !pair) {
    return (
      <View style={[styles.root, styles.center, pad]}>
        {pair ? <Chevrons size={72} color={D.lime} /> : null}
        <Text style={styles.endT} accessibilityRole="header" maxFontSizeMultiplier={1.6}>{pair ? t('d_done_t') : t('nothing')}</Text>
        {pair ? <Text style={styles.endB}>{t('d_done_b')}</Text> : null}
        <View style={{ maxWidth: 320, width: '100%', marginTop: 12 }}>
          {pair ? <Button onDark label={t('d_again')} onPress={again} /> : <Button onDark label={t('drop_end_discover')} onPress={() => router.navigate('/explore')} />}
        </View>
      </View>
    );
  }
  const halves = Math.max(0, box - topInset - HEADER - seamH);
  const seam = (
    <View style={styles.seam} onLayout={(e) => setSeamH(Math.round(e.nativeEvent.layout.height))}>
      <Dashes /><Text style={styles.ask} accessibilityRole="header" maxFontSizeMultiplier={1.6}>{t('d_sub')}</Text><Dashes />
    </View>
  );
  const at = picked ? pair.findIndex((p) => p.id === picked) : -1;
  return (
    <View key="duel" style={styles.root} onLayout={(e) => setBox(Math.round(e.nativeEvent.layout.height))}>
      <Animated.View key={round} entering={round ? FadeIn.duration(220) : undefined} style={{ flex: 1, paddingTop: topInset + HEADER }}>
        {beside ? seam : null}
        <View style={beside ? styles.pairRow : styles.pair}>
        {pair.map((p, i) => (
          <Half key={p.id} beside={beside} promo={p} top={i === 0} active={active} halves={halves} bottom={i === 0 && !beside ? 14 : bottomInset + 14}
            sound={sound === p.id} state={at < 0 ? 'open' : at === i ? 'picked' : 'other'}
            onSound={() => setSound(sound === p.id ? null : p.id)} onPick={() => pick(p)}>
            {i === 0 || beside ? null : seam}
          </Half>
        ))}
        </View>
      </Animated.View>
      <View style={[styles.bars, { top: topInset }]} accessible accessibilityLabel={t('d_progress').replace('{n}', String(round + 1)).replace('{total}', String(pairs.length))}>
        {pairs.map((_, i) => <View key={i} style={[styles.bar, i < round && styles.barDone, i === round && styles.barNow]} />)}
      </View>
    </View>
  );
}

/** Under this width the button has no chevrons: "explodiert" would break inside the word (closed iPhone Duo, German). */
const PICK_MARK_MIN = 260;
/** One half of the tear line, on each side of the question. */
function Dashes() {
  return (
    <View style={{ flex: 1, minWidth: 12 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height={2}><Line x1="0" y1="1" x2="100%" y2="1" stroke="rgba(255,255,255,0.45)" strokeWidth={2} strokeDasharray="8 6" /></Svg>
    </View>
  );
}

/** The screen's header over the halves: the segments here, back and title from app/duel. */
const HEADER = 54;
const GROW = { duration: 300, easing: Easing.out(Easing.cubic) };
/** Share of the height the picked half takes; the other one keeps the rest and dims. Nobody is told that a promo lost. */
const PICKED = 1.36, OTHER = 0.64;
const PAIR_GAP = 3;

function Half({ promo, beside, top, active, halves, bottom, sound, state, onSound, onPick, children }: {
  promo: Promo; top: boolean; active: boolean;
  /** Both videos next to each other. */
  beside: boolean;
  /** Height of both halves together. */
  halves: number;
  /** Space to keep free at the bottom. */
  bottom: number;
  sound: boolean; state: 'open' | 'picked' | 'other'; onSound: () => void; onPick: () => void;
  /** The seam, above the lower half. */
  children?: ReactNode;
}) {
  const { width: roomW, fontScale } = useRoom();
  const width = beside ? Math.floor((roomW - PAIR_GAP) / 2) : roomW, half = beside ? halves : halves / 2;
  const source = Platform.OS === 'web' ? promo.video.webm || promo.video.mp4 : promo.video.hls || promo.video.mp4;
  const player = useVideoPlayer(source ? { uri: source } : null, (p) => { p.loop = true; p.muted = true; });
  // expo-video players are configured by setting properties (see expo-video docs).
  // eslint-disable-next-line react-hooks/immutability
  useEffect(() => { player.muted = !sound; }, [sound, player]);
  useEffect(() => { if (active) player.play(); else player.pause(); }, [active, player]);

  // 0 open, 1 picked, -1 the other one. The video keeps its size and only the window over it moves, so nothing jumps.
  const p = useSharedValue(0);
  useEffect(() => { p.set(withTiming(state === 'picked' ? 1 : state === 'other' ? -1 : 0, GROW)); }, [p, state]);
  const grow = useAnimatedStyle(() => ({ flexGrow: interpolate(p.get(), [-1, 0, 1], [OTHER, 1, PICKED]) }));
  const dim = useAnimatedStyle(() => ({ opacity: interpolate(p.get(), [-1, 0], [0.72, 0], 'clamp') }));
  // Height of the text with the space under it, for the scrim behind it.
  const [textH, setTextH] = useState(112 + bottom);
  const [buttonH, setButtonH] = useState(52);
  const [shape, setShape] = useState(9 / 16);
  const videoH = Math.round(Math.max(width / shape, half * PICKED));
  // Next to each other: edge to edge or whole, as in the feed, and always in the middle while its window grows.
  const whole = videoBox(width, half, shape);
  const video = beside ? { position: 'absolute' as const, left: '50%' as const, marginLeft: -Math.round(whole.width / 2), top: shape < 1 ? 0 : whole.top, width: whole.width, height: whole.height }
    : { position: 'absolute' as const, left: 0, top: 0, width, height: videoH };
  // The same disclosure as on the reel (CEO 2026-12-22): it wraps instead of being cut and never steps back.
  const founder = promo.creator.founderOwned ? t('founder_made') : '';
  const [noteH, setNoteH] = useState(15);
  const fit = duelText({ free: half - bottom - 10, button: buttonH + 10, fontScale, note: founder ? noteH : 0 });
  const open = state === 'open';
  return (
    <>
      {children}
      <Animated.View style={[styles.half, grow]}>
        {beside && promo.video.poster ? <Image source={{ uri: promo.video.poster }} style={[StyleSheet.absoluteFill, { opacity: 0.5 }]} contentFit="cover" blurRadius={40} /> : null}
        {promo.video.poster ? <Image source={{ uri: promo.video.poster }} style={video} contentFit="cover"
          onLoad={(e) => { const { width: w, height: h } = e.source; if (w > 0 && h > 0 && Math.abs(w / h - shape) > 0.02) setShape(w / h); }} /> : null}
        <VideoView player={player} style={video} contentFit="cover" nativeControls={false} surfaceType="textureView" />
        <Fade {...infoShade({ up: 44, icons: textH + 20, text: textH })} style={[styles.shade, { height: textH + 64 }]} />
        <Pressable onPress={onPick} disabled={!open} style={({ pressed }) => [StyleSheet.absoluteFill, styles.tap, { paddingBottom: bottom }, pressed && styles.pressed]}
          accessibilityRole="button" accessibilityState={{ selected: state === 'picked', disabled: !open }} accessibilityLabel={`${t('d_pick')}: ${promo.creator.name}. ${founder ? `${founder}. ` : ''}${promo.title}`}>
          {({ pressed }) => (
          <View onLayout={(e) => setTextH(Math.round(e.nativeEvent.layout.height) + bottom)}>
          {fit.who ? <Text style={styles.who} numberOfLines={1} maxFontSizeMultiplier={MAX_TEXT}>{promo.creator.name}</Text> : null}
          {fit.lines ? <Text style={[styles.name, (fit.big || fit.lines === 1 || half < 260) && styles.nameSmall]} numberOfLines={fit.lines} maxFontSizeMultiplier={MAX_TEXT}>{promo.title}</Text> : null}
          {founder ? <Text style={styles.founder} maxFontSizeMultiplier={1.5} onLayout={(e) => setNoteH(Math.round(e.nativeEvent.layout.height))}>{founder}</Text> : null}
          {/* The same button in both halves. A tap anywhere in the half presses it. */}
          <View style={[styles.pick, !open && { opacity: 0 }, pressed && styles.pickDown]} onLayout={(e) => setButtonH(Math.round(e.nativeEvent.layout.height))}>
            <Paper down torn="right" radius={12} color={pressed ? '#E0B800' : D.lime} dash="#6B5900"
              head={<View style={styles.pickMain}><Text style={[styles.pickT, width < SMALL_WIDTH && styles.pickSmall]} maxFontSizeMultiplier={PICK_TEXT}>{t('d_pick')}</Text></View>}>
              {width >= PICK_MARK_MIN ? <View style={styles.pickMark}><Chevrons size={24} /></View> : null}
            </Paper>
          </View>
          </View>
          )}
        </Pressable>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: D.bg }, dim]} pointerEvents="none" />
        {open ? (
          <Pressable onPress={onSound} style={[styles.sound, { bottom: bottom + Math.round((buttonH - 48) / 2) }]} accessibilityRole="button" accessibilityLabel={`${sound ? t('sound_off') : t('sound_on')}: ${promo.title}`}>
            <Icon name={sound ? 'sound' : 'mute'} size={24} />
          </Pressable>
        ) : null}
        {state === 'picked' ? <Stamp tilt={top ? -7 : 6} bottom={textH} /> : null}
      </Animated.View>
    </>
  );
}

/** A torn piece of yellow ticket that lands on the picked half. */
function Stamp({ tilt, bottom }: { tilt: number; bottom: number }) {
  const still = useReducedMotion();
  const p = useSharedValue(still ? 1 : 0);
  useEffect(() => { if (!still) p.set(withDelay(90, withSpring(1, { damping: 14, stiffness: 260, mass: 0.7 }))); }, [p, still]);
  const land = useAnimatedStyle(() => ({
    opacity: interpolate(p.get(), [0, 0.35], [0, 1], 'clamp'),
    transform: [{ scale: interpolate(p.get(), [0, 1], [1.9, 1]) }, { rotate: `${interpolate(p.get(), [0, 1], [tilt * 2.4, tilt])}deg` }],
  }));
  return (
    <View style={[StyleSheet.absoluteFill, styles.stampBox, { paddingBottom: bottom }]} pointerEvents="none">
      <Animated.View style={[{ maxWidth: '86%' }, land]}>
        <Paper down hug torn="right" radius={10} color={D.lime} dash="#6B5900" head={<View style={styles.stampMark}><Chevrons size={34} /></View>}>
          <Text style={styles.stampT} maxFontSizeMultiplier={1.5}>{t('d_called')}</Text>
        </Paper>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: D.bg },
  center: { alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 32 },
  pair: { flex: 1 },
  pairRow: { flex: 1, flexDirection: 'row', gap: PAIR_GAP },
  half: { flexShrink: 1, flexBasis: 0, minHeight: 0, overflow: 'hidden', backgroundColor: D.surface },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  // The same thin segments as the feed.
  bars: { position: 'absolute', left: 16, right: 16, height: 10, flexDirection: 'row', alignItems: 'center', gap: 4 },
  bar: { flex: 1, height: 3, borderRadius: 1.5, backgroundColor: 'rgba(255,255,255,0.38)' },
  barDone: { backgroundColor: D.lime },
  barNow: { height: 5, borderRadius: 2.5, backgroundColor: '#fff' },
  seam: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  ask: { color: '#fff', ...F.display, letterSpacing: -0.4, fontSize: 20, lineHeight: 25, textAlign: 'center', flexShrink: 1, maxWidth: '86%' },
  tap: { justifyContent: 'flex-end', paddingHorizontal: 16 },
  pressed: { backgroundColor: 'rgba(255,214,10,0.14)' },
  who: { color: D.text2, fontWeight: '600', fontSize: 15, lineHeight: 19 },
  name: { color: '#fff', ...F.display, letterSpacing: -0.6, fontSize: 26, lineHeight: 30, marginTop: 1 },
  nameSmall: { fontSize: 20, lineHeight: 24, letterSpacing: -0.4 },
  founder: { color: D.text2, fontSize: 12, lineHeight: 15, marginTop: 2 },
  // The right side of the row belongs to the sound button.
  pick: { marginTop: 10, marginRight: 48 },
  pickDown: { transform: [{ scale: 0.96 }] },
  pickMain: { flexGrow: 1, minHeight: 52, justifyContent: 'center', alignItems: 'center', paddingVertical: 8, paddingLeft: 12, paddingRight: 4 },
  pickT: { color: D.ink, ...F.display, letterSpacing: -0.4, fontSize: 20, lineHeight: 24, textAlign: 'center' },
  pickSmall: { fontSize: 17, lineHeight: 21, letterSpacing: -0.3 },
  pickMark: { justifyContent: 'center', paddingLeft: 6, paddingRight: 16 },
  sound: { position: 'absolute', right: 8, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  stampBox: { alignItems: 'center', justifyContent: 'center' },
  stampMark: { paddingLeft: 18, paddingRight: 8, paddingVertical: 14, justifyContent: 'center' },
  stampT: { color: D.ink, ...F.display, letterSpacing: -0.8, fontSize: 30, lineHeight: 36, paddingLeft: 8, paddingRight: 22, paddingVertical: 14, flexShrink: 1 },
  endT: { color: D.text, fontSize: 32, lineHeight: 36, textAlign: 'center', ...F.display },
  endB: { color: D.text2, fontSize: 15, lineHeight: 21, textAlign: 'center', maxWidth: 320 },
});
