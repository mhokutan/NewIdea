// The parts of the scout's page with results (tabs/me ScoutHome): one big score that counts up once per new result, the
// newest result as a plain card (yellow for a right call, calm for anything else), and plain rows for the rest.
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import type { Promo, ScoutSummary } from '@/lib/api';
import { lang, outcomeText, t } from '@/lib/i18n';
import { countUp, resultKey, rightWord } from '@/lib/result-hero';
import { getLocal, setLocal } from '@/lib/store';
import { C, F, themed } from '@/lib/theme';
import { Button } from './Pill';
import { Text } from './Text';
import { Chevrons, TearOff } from './Ticket';

type Result = ScoutSummary['results'][number];
type Choice = Result['choice'];
const SEEN = 'pv_result_shown';
const MAX = 1.6;

export const pctText = (n: number) => { try { return new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 0 }).format(n / 100); } catch { return `${n}%`; } };
const openPromo = (p: Promo) => router.push({ pathname: '/play/[handle]', params: { handle: p.creator.handle, start: p.slug } });

/** True once per new result on this phone (then the score counts up and the ticket tears in), null until known. */
export function useNewResult(handle: string, newest: Result | null, loaded: boolean): boolean | null {
  const [fresh, setFresh] = useState<boolean | null>(null);
  const key = newest ? resultKey(newest) : '';
  useEffect(() => {
    if (!loaded) return;
    let alive = true;
    getLocal(`${SEEN}.${handle}`).then((was) => {
      if (!alive) return;
      // Only a change that this phone saw is new: the first look just remembers where we are ("none" before the first
      // result), so an old result is not greeted after an update or a new sign in.
      const now = key || 'none';
      setFresh(!!key && !!was && was !== now);
      if (was !== now) setLocal(`${SEEN}.${handle}`, now);
    });
    return () => { alive = false; };
  }, [handle, key, loaded]);
  return fresh;
}

const COUNT_MS = 900;
/** The one big number. A screen reader always gets the real score, not the numbers in between. */
export function Score({ score, gained, play }: { score: number; gained: number; play: boolean }) {
  const still = useReducedMotion();
  const run = play && gained > 0 && !still;
  const [p, setP] = useState(run ? 0 : 1);
  useEffect(() => {
    if (!run) return;
    let id = 0, from = 0;
    const step = (now: number) => {
      from ||= now + 260; // the ticket comes off first
      const x = Math.max(0, (now - from) / COUNT_MS);
      setP(Math.min(1, x));
      if (x < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [run, score]);
  const shown = countUp(score, gained, run ? p : 1);
  return (
    <Text style={[styles.score, String(score).length > 5 && styles.scoreLong]} allowFontScaling={false} numberOfLines={1} accessibilityLabel={String(score)}>{shown}</Text>
  );
}

/** The newest result. Right: a yellow card with the points. Otherwise the same card without color. A plain rounded card,
 * no torn side, notches or tear line: together with "Right call" that shape read like a betting slip (2026-12-23). */
export function ResultTicket({ ticket, play, onOpen }: { ticket: { result: Result; win: boolean; points: number }; play: boolean; onOpen?: () => void }) {
  const { result, win, points } = ticket;
  // Narrow phones and large text: a smaller picture and number, so no word breaks.
  const { width, fontScale } = useWindowDimensions();
  const small = width / Math.min(1.4, fontScale) < 375;
  const ink = win ? C.ink : C.text, sub = win ? C.ink : C.text2;
  const promo = result.promo;
  const said = outcomeText(result.outcome, result.points, '', undefined) || '';
  const body = (
    <View style={styles.ticketMain}>
      {promo.video.poster ? <Image source={{ uri: promo.video.poster }} style={[styles.ticketThumb, small && styles.ticketThumbSmall]} contentFit="cover" /> : null}
      <View style={styles.ticketText}>
        <Text style={[styles.ticketHead, { color: ink }, small && styles.ticketHeadSmall, !win && styles.ticketCalm]} maxFontSizeMultiplier={1.4}>{points ? rightWord(t('outcome_right')) : said}</Text>
        <Text style={[styles.ticketTitle, { color: sub }]} numberOfLines={2} maxFontSizeMultiplier={1.4}>{promo.title}</Text>
        <Called choice={result.choice} color={sub} />
      </View>
    </View>
  );
  return (
    <TearOff play={play} from={-26} angle={0} style={styles.ticketBox}>
      <Pressable onPress={onOpen ?? (() => openPromo(promo))} accessibilityRole="button" accessibilityLabel={`${said} ${promo.title}. ${t(result.choice)}`} style={({ pressed }) => pressed && { opacity: 0.85 }}>
        <View style={[styles.card, { backgroundColor: win ? C.lime : C.surface }]}>
          {body}
          {points ? <View style={styles.stub}><Text style={[styles.points, small && styles.pointsSmall]} allowFontScaling={false}>+{points}</Text></View> : null}
        </View>
      </Pressable>
    </TearOff>
  );
}

function Called({ choice, color }: { choice: Choice; color: string }) {
  return (
    <View style={styles.called}>
      <View style={{ flexShrink: 0 }}><Chevrons down={choice === 'not_for_me'} size={13} color={color} /></View>
      <Text style={[styles.calledText, { color }]} maxFontSizeMultiplier={MAX}>{t(choice)}</Text>
    </View>
  );
}

/** A promo in a list: picture, title, what was called, one line. No box; space separates the rows. */
export function PromoRow({ promo, choice, line, points, label }: { promo: Promo; choice: Choice; line: string; points?: number; label?: string }) {
  return (
    <Pressable onPress={() => openPromo(promo)} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      {promo.video.poster ? <Image source={{ uri: promo.video.poster }} style={styles.thumb} contentFit="cover" /> : <View style={styles.thumb} />}
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={styles.rowTitle} numberOfLines={2} maxFontSizeMultiplier={MAX}>{promo.title}</Text>
        <Called choice={choice} color={C.text2} />
        {line ? <Text style={styles.rowLine} maxFontSizeMultiplier={MAX}>{line}</Text> : null}
      </View>
      {points ? <Text style={styles.rowPoints} maxFontSizeMultiplier={1.3}>+{points}</Text> : null}
    </Pressable>
  );
}

export function ResultRow({ item }: { item: Result }) {
  const said = outcomeText(item.outcome, item.points, item.resolvedAt || '', undefined) || '';
  const points = item.outcome === 'correct' ? item.points : 0;
  // The number on the right already says "right call"; every other outcome says it in words.
  return <PromoRow promo={item.promo} choice={item.choice} points={points} line={points ? '' : said} label={`${item.promo.title}. ${t(item.choice)}. ${said}`} />;
}

export function SectionTitle({ title, side }: { title: string; side: string }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionT} accessibilityRole="header" maxFontSizeMultiplier={MAX}>{title}</Text>
      {side ? <Text style={styles.sectionS} maxFontSizeMultiplier={MAX}>{side}</Text> : null}
    </View>
  );
}

export function QuietStat({ n, label }: { n: number | string; label: string }) {
  return (
    <View style={{ flexShrink: 1 }} accessible accessibilityLabel={`${label}: ${n}`}>
      <Text style={styles.statN} maxFontSizeMultiplier={1.4}>{n}</Text>
      <Text style={styles.statL} maxFontSizeMultiplier={1.3}>{label}</Text>
    </View>
  );
}

/** Nothing here yet: one sentence and one way on. */
export function EmptyLine({ text, action, onPress }: { text: string; action: string; onPress: () => void }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyText} maxFontSizeMultiplier={MAX}>{text}</Text>
      <View style={{ alignSelf: 'flex-start' }}><Button label={action} onPress={onPress} /></View>
    </View>
  );
}

const styles = themed(() => ({
  score: { color: C.accent, ...F.display, fontSize: 104, lineHeight: 108, letterSpacing: -5, fontVariant: ['tabular-nums' as const], marginLeft: -4, paddingRight: 8 },
  scoreLong: { fontSize: 76, lineHeight: 82, letterSpacing: -3 },
  ticketBox: { marginTop: 24 },
  card: { flexDirection: 'row', borderRadius: 16, overflow: 'hidden' },
  ticketMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14, paddingRight: 4, paddingVertical: 14 },
  ticketThumb: { width: 60, height: 100, borderRadius: 8, backgroundColor: C.surface2 },
  ticketThumbSmall: { width: 48, height: 80 },
  ticketHeadSmall: { fontSize: 18, lineHeight: 22, letterSpacing: -0.4 },
  pointsSmall: { fontSize: 36, lineHeight: 42, letterSpacing: -1.4 },
  ticketText: { flex: 1, gap: 4 },
  ticketHead: { ...F.display, letterSpacing: -0.6, fontSize: 22, lineHeight: 26 },
  ticketCalm: { fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  ticketTitle: { fontSize: 14, lineHeight: 18, fontWeight: '600' },
  stub: { justifyContent: 'center', paddingLeft: 14, paddingRight: 16 },
  points: { color: C.ink, ...F.display, fontSize: 46, lineHeight: 52, letterSpacing: -2, fontVariant: ['tabular-nums' as const] },
  called: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  calledText: { fontSize: 14, lineHeight: 18, fontWeight: '600', flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  thumb: { width: 60, height: 80, borderRadius: 10, backgroundColor: C.surface2 },
  rowTitle: { color: C.text, ...F.displayBold, fontSize: 16, lineHeight: 20 },
  rowLine: { color: C.muted, fontSize: 13, lineHeight: 18 },
  rowPoints: { color: C.accent, ...F.display, fontSize: 24, lineHeight: 28, letterSpacing: -0.8, fontVariant: ['tabular-nums' as const] },
  section: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12, marginTop: 4 },
  sectionT: { color: C.text, ...F.display, fontSize: 19, lineHeight: 24 },
  sectionS: { color: C.muted, fontSize: 14, lineHeight: 18, fontWeight: '600' },
  statN: { color: C.text, ...F.display, fontSize: 24, lineHeight: 29, fontVariant: ['tabular-nums' as const] },
  statL: { color: C.muted, fontSize: 13, lineHeight: 17 },
  empty: { gap: 16, paddingVertical: 10 },
  emptyText: { color: C.text, ...F.displayBold, fontSize: 18, lineHeight: 24, maxWidth: 320 },
}));
