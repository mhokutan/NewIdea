// Chain race screens: chain, seats, branch, race, climb, and the state screens. Look (1.3): plain navy, one big yellow
// number, five real ticket seats, sentence case, no boxes.
// Data from api.myChain / chainTree / chainBoard. Every text is plain React Native Text, never HTML.
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Alert, Animated, Easing, Pressable, RefreshControl, ScrollView, Share, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { Text } from '@/ui/Text';

import { api, type ChainBoard, type ChainTree, type MyChain } from '@/lib/api';
import { bigSize, short, tierOf, TIERS, treeLayout, type Avoid, type PlacedNode } from '@/lib/chain-draw';
import { barShare, heroHeight, type ChainDetail } from '@/lib/chain-pager';
import { branchSelect, fillText, groupNum, raceParts, selectedNode, shownCounts, upper, type RaceNear } from '@/lib/chain-text';
import { lang, t, tn } from '@/lib/i18n';
import { F, TYPE } from '@/lib/theme';
import { titleSize } from '@/lib/window-shape';
import { Icon } from '@/ui/Icon';
import { Sheet } from '@/ui/Sheet';
import { Paper } from '@/ui/Ticket';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg from 'react-native-svg';

import { ChainDrawing, chainEnd, Link, Skeleton, TierMark, Tree, WaveChain, Z } from './ChainArt';
import { FONT } from './fonts';

export { FONT };
const fill = (s: string, v: Record<string, string | number>) => fillText(s, v, lang);
export const fmt = (n: number) => groupNum(n, lang);
export const up = (s: string) => upper(s, lang);
// Pull to refresh on the chain pages (white spinner on navy).
export type Refresh = { refreshing: boolean; onRefresh: () => void };
const pull = (r?: Refresh) => (r ? <RefreshControl refreshing={r.refreshing} onRefresh={r.onRefresh} tintColor={Z.white} colors={[Z.page]} /> : undefined);
export function ago(iso: string | null | undefined) {
  if (!iso) return '';
  const d = Math.floor((Date.now() - Date.parse(iso)) / 864e5);
  return d <= 0 ? t('z_today') : d === 1 ? t('z_yesterday') : fill(t('z_days_ago'), { n: d });
}
const hoursLeft = (iso: string) => Math.max(0, Math.round((Date.parse(iso) - Date.now()) / 3600e3));
function useSize() {
  const [s, set] = useState({ w: 0, h: 0 });
  return [s, (e: LayoutChangeEvent) => { const { width, height } = e.nativeEvent.layout; if (Math.abs(width - s.w) > 1 || Math.abs(height - s.h) > 1) set({ w: width, h: height }); }] as const;
}
function Initials({ name, size = 40, onNavy = true }: { name: string; size?: number; onNavy?: boolean }) {
  let k = 0; for (const c of name) k = (k * 31 + c.charCodeAt(0)) % 997;
  const bg = onNavy ? ['#284777', '#3A527F', '#1D3B7A'][k % 3] : ['#E6ECF7', '#DDE3EE', '#F4F6FA'][k % 3];
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: onNavy ? Z.white : Z.page, fontFamily: FONT.b7, fontSize: size * 0.4 }}>{up(name.trim()[0] || '?')}</Text></View>;
}
/** The one main action of a chain screen. light: on a white page. */
export function ArrowButton({ label, onPress, light }: { label: string; onPress: () => void; light?: boolean }) {
  const ink = light ? Z.white : Z.page;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [st.btn, light && { backgroundColor: '#1D3B7A' }, pressed && { transform: [{ scale: 0.97 }] }]}>
      <Text style={[st.btnText, { color: ink }]} maxFontSizeMultiplier={1.6}>{label}</Text>
      <Icon name="next" size={20} color={ink} />
    </Pressable>
  );
}

/* ---- 1 chain ---- */
// sig: the signature moment, `delta` new live links through me since the last visit (0 = none); a new `key` replays it.
export function ChainView({ data, onInvite, sig, refresh, onOpen }: { data: MyChain; onInvite: () => void; sig: { delta: number; key: number }; refresh?: Refresh; onOpen?: (d: ChainDetail) => void }) {
  const c = data.chain!, d = data.drawing!;
  const [size, onLayout] = useSize();
  const [text, onText] = useSize();
  // The drawing gives way so the invite button is whole on the first view (lib/chain-pager heroHeight).
  const [view, onView] = useSize();
  const [foot, onFoot] = useSize();
  // Never lower than the score text over it (two line name, big number, two or three lines in de and fr).
  // The big number is sized as before for a 420 high drawing (682 = 420 + 262), not from the hero height, so the
  // number and the hero do not size each other over several layout passes.
  const heroH = heroHeight(view.h, foot.h, 420, Math.max(250, text.h + 8));
  const [doneKey, setDoneKey] = useState(-1);
  const shown = shownCounts(c.live, data.branch?.live || 0, sig.delta, doneKey === sig.key), live = shown.live, mine = shown.mine;
  const [scale] = useState(() => new Animated.Value(1)), [spin] = useState(() => new Animated.Value(0)), [ring] = useState(() => new Animated.Value(0));
  const [anim, setAnim] = useState<null | { x: number; y: number; ang: number; i: number }>(null);
  // Keep the links out of the score text (left column), when the chain is short enough to move.
  const avoid: Avoid | null = text.w && text.h ? { right: 16 + text.w, bottom: 4 + text.h } : null;
  // Signature moment (1.2 s): a link spins in and hooks on, a yellow ring opens, the counter steps up once.
  useEffect(() => {
    // Waits until the drawing has its final height (the hero settles after the first layout), so the link lands on the chain end.
    if (!sig.delta || !size.w || !text.h || !view.h || !foot.h || doneKey === sig.key || Math.abs(size.h - heroH) > 1) return;
    let alive = true;
    const end = chainEnd(d, size.w, size.h, avoid);
    AccessibilityInfo.isReduceMotionEnabled().then((calm) => {
      if (!alive) return;
      if (calm) { setDoneKey(sig.key); return; }
      setAnim(end); spin.setValue(0); ring.setValue(0);
      Animated.timing(spin, { toValue: 1, duration: 750, easing: Easing.bezier(0.3, 0, 0.2, 1), useNativeDriver: true }).start(() => {
        if (!alive) return;
        setDoneKey(sig.key);
        Animated.parallel([
          Animated.timing(ring, { toValue: 1, duration: 450, easing: Easing.bezier(0.16, 1, 0.3, 1), useNativeDriver: true }),
          Animated.sequence([Animated.timing(scale, { toValue: 1.08, duration: 150, useNativeDriver: true }), Animated.timing(scale, { toValue: 1, duration: 150, useNativeDriver: true })]),
        ]).start();
      });
    }).catch(() => setDoneKey(sig.key));
    return () => { alive = false; };
  }, [sig.key, sig.delta, size.w, size.h, heroH, text.h, view.h, foot.h]); // eslint-disable-line react-hooks/exhaustive-deps
  const t2 = tierOf(live);
  // The season goal (the race finish, 1,000 unless the season says otherwise) and the next badge mark.
  const goal = data.season?.target && data.season.target > 0 ? data.season.target : 1000;
  const badge = t2.next ? fill(tn('z_badge_left', t2.next - live), { n: fmt(t2.next - live) }) : t('z_all_marks');
  const ev = (e: NonNullable<MyChain['lately']>[number]) => e.kind === 'counted' ? fill(t('z_ev_counted'), { name: e.name }) : e.via === 'you' ? fill(t('z_ev_seat'), { name: e.name }) : fill(t('z_ev_joined'), { name: e.name, via: e.via || '' });
  const W = size.w;
  const numSize = W ? bigSize(fmt(live), W, 682) : 132;
  return (
    <ScrollView style={st.fill} contentContainerStyle={{ paddingBottom: 26 }} showsVerticalScrollIndicator={false} refreshControl={pull(refresh)} onLayout={onView}>
      <View style={[st.hero, { height: heroH }]} onLayout={onLayout}>
        <ChainDrawing drawing={d} width={size.w} height={size.h} youLabel={t('z_you').toLocaleLowerCase(lang)} avoid={avoid} />
        {anim ? (
          <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, transform: [
            { translateX: spin.interpolate({ inputRange: [0, 0.62, 0.86, 1], outputRange: [anim.x - 60, anim.x - 18, anim.x + 3, anim.x] }) },
            { translateY: spin.interpolate({ inputRange: [0, 0.62, 0.86, 1], outputRange: [-40, anim.y - 46, anim.y + 2, anim.y] }) },
            { rotate: spin.interpolate({ inputRange: [0, 0.62, 0.86, 1], outputRange: [`${anim.ang - 200}deg`, `${anim.ang - 50}deg`, `${anim.ang + 8}deg`, `${anim.ang}deg`] }) },
            { scale: spin.interpolate({ inputRange: [0, 0.62, 0.86, 1], outputRange: [1.6, 1.25, 0.94, 1] }) },
          ], opacity: spin.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }) }}>
            <View style={{ position: 'absolute', left: -20, top: -12 }}><SvgLink i={anim.i} /></View>
            <Animated.View style={{ position: 'absolute', left: -46, top: -46, width: 92, height: 92, borderRadius: 46, borderWidth: 4, borderColor: Z.accent, opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.17, 1] }) }] }} />
          </Animated.View>
        ) : null}
        <View style={st.score} pointerEvents="none" onLayout={onText}>
          <Text style={st.name} numberOfLines={2} maxFontSizeMultiplier={1.3}>{c.name}</Text>
          <Animated.Text allowFontScaling={false} style={[st.big, { fontSize: numSize, transform: [{ scale }] }]} accessibilityLabel={`${fmt(live)} ${tn('z_live_links', live)}`}>{fmt(live)}</Animated.Text>
          {/* Right under the number it counts (CEO 2026-12-22). No plate behind it: a full width one cut the chain in two.
              Mac retest 1.2.0 (Android es, store shot 05): "enlaces activos" showed as "enlaces": Android measured the
              bold label narrower than it draws it and cut the last word. The label takes the full width of the score box
              instead of its own measured width. */}
          <Text style={[st.sub, st.liveLabel, st.plateFull, { marginTop: -Math.round(numSize * 0.13) }]} textBreakStrategy="simple" maxFontSizeMultiplier={1.6}>{tn('z_live_links', live).replace(/[,\s]+$/, '')}</Text>
          {c.members === 1 ? <Text style={[st.sub, st.plate, { color: Z.white, marginTop: 8 }]}>{t('z_start')}</Text> : null}
        </View>
      </View>
      <View style={st.foot} onLayout={onFoot}>
        <View style={st.legend}>
          <Legend kind="live" label={t('z_live')} /><Legend kind="wait" label={t('z_waiting')} /><Legend kind="fade" label={t('z_faded')} />
        </View>
        <ArrowButton label={t('z_invite')} onPress={onInvite} />
      </View>
      <View style={st.facts}>
        {/* Mac retest R8e: no rank badge for a chain outside the race (closed: rank null); "of" counts every chain in the race. */}
        {c.rank > 0 ? <View style={st.rank}><Fact n={fmt(c.rank)} label={`${t('z_rank')}, ${fill(t('z_of'), { n: Math.max(data.race?.total || data.race?.chains || 0, c.rank) })}`} /></View> : null}
        <Fact n={short(c.members, lang)} label={tn('z_joined', c.members)} />
        <Fact n={short(c.counted, lang)} label={tn('z_counted', c.counted)} />
        <Fact n={fmt(mine)} label={tn('z_through', mine)} />
      </View>
      {/* UI 1.2: the live links and the season goal together, the badge line as its own sentence. */}
      <View style={st.goal} accessible accessibilityLabel={`${t('z_season_goal')}: ${fmt(live)} / ${fmt(goal)}. ${badge}`}>
        <View style={st.goalRow}>
          <Text style={st.goalLabel}>{t('z_season_goal')}</Text>
          <Text style={st.goalValue}>{fmt(live)} / {fmt(goal)}</Text>
        </View>
        <View style={st.goalBar}><View style={[st.goalFill, { width: `${Math.round(100 * Math.min(1, live / goal))}%` }]} /></View>
        <Text style={st.badgeLine}>{badge}</Text>
      </View>
      {onOpen ? (
        <View style={st.rows}>
          <Row label={t('z_tab_branch')} value={fill(tn('z_branch_t', data.branch?.live || 0), { n: fmt(data.branch?.live || 0), m: fmt(data.branch?.members || 0) })} onPress={() => onOpen('branch')} />
          <Row label={t('z_tab_climb')} value={t2.next ? fill(t('z_race_to'), { n: fmt(t2.next) }) : t('z_all_marks')} onPress={() => onOpen('climb')} />
        </View>
      ) : null}
      <View style={st.more}>
        <Text style={st.h2} accessibilityRole="header">{t('z_lately')}</Text>
        {(data.lately || []).length ? (data.lately || []).map((e, k) => (
          <View key={k} style={st.feedRow}><Initials name={e.name} /><Text style={st.feedText}><Text style={{ fontFamily: FONT.b7, color: Z.white }}>{ev(e)}</Text>{'\n'}<Text style={{ color: Z.muted }}>{ago(e.at)}</Text></Text></View>
        )) : <Text style={st.sub}>{c.members === 1 ? t('z_start') : t('z_lately_none')}</Text>}
      </View>
    </ScrollView>
  );
}
// A row in My chain that opens Branch or Climb (they were their own tabs before UI 1.2).
function Row({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}, ${value}`} style={({ pressed }) => [st.row, pressed && { opacity: 0.8 }]}>
      <View style={{ flex: 1 }}>
        <Text style={st.rowLabel}>{label}</Text>
        <Text style={st.rowValue}>{value}</Text>
      </View>
      <View style={{ transform: [{ rotate: '180deg' }] }}><Icon name="back" size={18} color={Z.muted} /></View>
    </Pressable>
  );
}
function SvgLink({ i }: { i: number }) {
  // A single live link for the signature animation, drawn at the origin.
  return <Svg width={40} height={24}><Link id="sig" x={20} y={12} ang={0} i={i} state="live" /></Svg>;
}
function Legend({ kind, label }: { kind: 'live' | 'wait' | 'fade'; label: string }) {
  return (
    <View style={st.legendItem}>
      <View style={[st.legendPill, kind === 'live' && { backgroundColor: Z.white }, kind === 'fade' && { borderColor: Z.dim }]}>{kind === 'wait' ? <View style={st.legendHalf} /> : null}</View>
      <Text style={st.legendText}>{label}</Text>
    </View>
  );
}
function Fact({ n, label }: { n: string; label: string }) {
  return (
    <View style={st.fact} accessible accessibilityLabel={`${n} ${label}`}>
      <Text style={st.factNum} maxFontSizeMultiplier={1.4}>{n}</Text>
      <Text style={st.factLabel} maxFontSizeMultiplier={1.3}>{label}</Text>
    </View>
  );
}

/* ---- 2 seats ---- */
// Five seats, five tickets: taken (white paper), taken but not counted yet or faded (navy paper), a sent invite, and a
// dashed place for a free one. With large text the stub goes under the ticket instead of beside it.
type SeatLook = { no: number; ink: string; sub: string; paper: string; dash: string };
const TAKEN = { ink: Z.page, sub: '#51607A', paper: Z.white, dash: '#8FA0C2' }, CALM = { ink: Z.white, sub: Z.muted, paper: Z.section, dash: '#5B75A6' };
function Seat({ look, name, sub, avatar, punches, stub, label }: { look: SeatLook; name: string; sub: string; avatar?: boolean; punches?: number; stub: React.ReactNode; label?: string }) {
  const { width, fontScale } = useWindowDimensions();
  const beside = width / Math.max(1, fontScale) >= 300;
  return (
    <View accessible={!!label} accessibilityLabel={label}>
      <Paper down={beside} torn="left" radius={16} color={look.paper} dash={look.dash} head={(
        <View style={st.tkWho}>
          <Text style={[st.tkNo, { color: look.ink }]} maxFontSizeMultiplier={1.2}>{look.no}</Text>
          {avatar && width >= 360 ? <Initials name={name} size={36} onNavy={look.paper !== Z.white} /> : null}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[st.tkName, { color: look.ink }]} numberOfLines={avatar ? 1 : 2}>{name}</Text>
            <Text style={[st.tkSub, { color: look.sub }]}>{sub}</Text>
            {punches === undefined ? null : <View style={st.punch}>{[0, 1, 2].map((k) => <View key={k} style={[st.hole, { borderColor: look.ink }, k < punches && { backgroundColor: look.ink }]} />)}</View>}
          </View>
        </View>
      )}>
        <View style={[st.stub, !beside && st.stubUnder]}>{stub}</View>
      </Paper>
    </View>
  );
}
export function SeatsView({ data, onInvite, onShare, refresh }: { data: MyChain; onInvite: () => void; onShare: (url: string) => void; refresh?: Refresh }) {
  const title = titleSize(useWindowDimensions().width);
  const S = data.seats!, used = S.total - S.free;
  let no = 0;
  return (
    <ScrollView style={st.fill} contentContainerStyle={{ flexGrow: 1, paddingBottom: 26 }} showsVerticalScrollIndicator={false} refreshControl={pull(refresh)}>
      <View style={st.h}><Text style={[st.h1, title]} maxFontSizeMultiplier={1.3} accessibilityRole="header">{t('z_seats_t')}</Text><Text style={[st.sub, st.lead]}>{fill(t('z_seats_p'), { n: used })}</Text></View>
      <View style={st.seats}>
        {S.people.map((p) => {
          no++;
          const counted = p.status === 'counted', review = p.status === 'review', full = counted && p.live;
          const sub = review ? t('z_tk_review') : counted ? (p.live ? fill(t('z_tk_live'), { ago: ago(p.lastCallAt) }) : t('z_tk_fade')) : (p.calls || 0) >= 3 ? t('z_tk_days') : fill(tn('z_tk_calls', 3 - (p.calls || 0)), { n: 3 - (p.calls || 0) });
          const look = { no, ...(full ? TAKEN : CALM) }, state = review ? t('z_tk_check') : counted ? (p.live ? t('z_tk_counted') : t('z_tk_faded')) : t('z_tk_waiting');
          return <Seat key={p.handle} look={look} name={p.name} sub={sub} avatar punches={!counted && !review ? p.calls || 0 : undefined} label={`${no}. ${p.name}, ${sub}, ${state}`}
            stub={<Text style={[st.tkSt, { color: look.ink }]} maxFontSizeMultiplier={1.4}>{state}</Text>} />;
        })}
        {S.open.map((o) => {
          no++;
          const left = fill(t('z_hours_left'), { n: hoursLeft(o.expiresAt) });
          return <Seat key={o.code} look={{ no, ...CALM }} name={t('z_tk_out')} sub={t('z_tk_out_p')} stub={(
            <Pressable onPress={() => onShare(o.url)} accessibilityRole="button" accessibilityLabel={`${t('z_tk_share')}, ${left}`} style={({ pressed }) => [st.tkAct, pressed && { opacity: 0.7 }]}>
              <Text style={st.tkHours} maxFontSizeMultiplier={1.2}>{left}</Text>
              <Text style={st.tkShare} maxFontSizeMultiplier={1.4}>{t('z_tk_share')}</Text>
            </Pressable>
          )} />;
        })}
        {Array.from({ length: S.free }, (_, k) => {
          no++;
          return (
            <Pressable key={`f${k}`} onPress={onInvite} accessibilityRole="button" accessibilityLabel={`${no}. ${t('z_tk_free')}, ${t('z_tk_invite')}`} style={({ pressed }) => [st.free, pressed && { opacity: 0.7 }]}>
              <Text style={[st.tkNo, { color: Z.muted }]} maxFontSizeMultiplier={1.2}>{no}</Text>
              <View style={{ flex: 1, minWidth: 0 }}><Text style={[st.tkName, { color: Z.white }]}>{t('z_tk_free')}</Text><Text style={[st.tkSub, { color: Z.muted }]}>{t('z_tk_free_p')}</Text></View>
              <Text style={[st.tkSt, { color: Z.accent }]} maxFontSizeMultiplier={1.4}>{t('z_tk_invite')}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={st.note}>{t('z_seats_note')}</Text>
    </ScrollView>
  );
}

/* ---- 3 branch ---- */
export function BranchView({ data, tree }: { data: MyChain; tree: ChainTree | null }) {
  const title = titleSize(useWindowDimensions().width);
  const [size, onLayout] = useSize();
  const [selId, setSelId] = useState<string | null>(null);
  const b = data.branch || { members: 0, live: 0 };
  const nodes = tree?.root && size.w ? treeLayout({ root: { ...tree.root, name: t('z_you') }, nodes: tree.nodes, edges: tree.edges }, size.w, size.h) : [];
  const sel = selectedNode(nodes, selId);
  // A tap on empty space (around or inside the drawing) goes back to me (Mac mini test 5, Z8).
  const reset = () => setSelId(branchSelect(null));
  const desc = (n: PlacedNode) => n.state === 'live' ? fill(t('z_d_live'), { ago: ago(n.lastCallAt) }) : n.state === 'wait' ? t('z_d_wait') : n.status === 'review' ? t('z_d_review') : t('z_d_fade');
  const taken = (data.seats?.total || 5) - (data.seats?.free || 0);
  const seatsLine = fill(tn('z_seats_filled', taken), { n: taken });
  return (
    <View style={st.fill}>
      <View style={st.h}><Text style={[st.h1, title]} maxFontSizeMultiplier={1.3}>{fill(tn('z_branch_t', b.live), { n: fmt(b.live), m: fmt(b.members) })}</Text><Text style={[st.sub, st.lead]}>{b.members ? t('z_branch_p') : t('z_branch_none')}</Text></View>
      <Pressable style={st.fill} onLayout={onLayout} onPress={reset} accessible={false}>
        {nodes.length ? <Tree nodes={nodes} width={size.w} height={size.h} selected={sel?.id || null} onPick={(n) => setSelId(branchSelect(n))} onBackground={reset} /> : null}
      </Pressable>
      <View style={st.who3} accessibilityLiveRegion="polite">
        <Initials name={sel ? sel.name : t('z_you')} />
        <Text style={st.who3Name} numberOfLines={1}>{sel ? sel.name : t('z_you')}</Text>
        <Text style={[st.sub, { flex: 1 }]} numberOfLines={2}>{sel ? desc(sel) : seatsLine}</Text>
      </View>
    </View>
  );
}

/* ---- race ---- */
// UI 1.2 (design yaris, owner decision 2026-12-14): one row per chain in the server's order (ties keep it), a bar scaled
// to the leader, the viewer's own row yellow with a "You" label. An empty board says so; never sample rivals.
export function RaceView({ data, board, refresh, reportable = true }: { data: MyChain | null; board: ChainBoard | null; refresh?: Refresh; reportable?: boolean }) {
  const title = titleSize(useWindowDimensions().width);
  const [report, setReport] = useState<null | { id: string; name: string }>(null);
  const B = board || { finish: 1000, chains: [] }, mineId = data?.chain?.id, R = data?.race;
  // First days of the season: nobody counts yet (3 calls on 2 days, 3 day old accounts), so the bars show who joined.
  const early = B.chains.length > 0 && B.chains.every((c) => c.live === 0);
  const val = (c: (typeof B.chains)[number]) => (early ? c.members : c.live);
  const rows = B.chains.slice(0, 8), all = rows.map(val);
  // A chain name is someone's text: any other chain can be reported (Apple 1.2). The moderator renames it.
  // A sheet, not an alert: Android alerts show at most 3 buttons, so Cancel fell off (Mac mini test, bug 5).
  const send = (reason: string) => {
    const r = report; setReport(null);
    if (!r) return;
    api.report('chain', r.id, reason).then(() => Alert.alert(t('report_thanks_t'), t('report_thanks_p'))).catch(() => Alert.alert(t('error')));
  };
  const gapLine = early ? fill(tn('z_counting_starts', B.chains.reduce((x, c) => x + c.members, 0)), { n: fmt(B.chains.reduce((x, c) => x + c.members, 0)) })
    : R ? raceGapLine(R, data?.chain?.rank) : '';
  return (
    <ScrollView style={st.fill} contentContainerStyle={{ flexGrow: 1, paddingBottom: 16 }} refreshControl={pull(refresh)}>
      <View style={st.h}>
        <Text style={st.kicker}>{t('z_race_p')}</Text>
        <Text style={[st.h1, title]} maxFontSizeMultiplier={1.3} accessibilityRole="header">{fill(t('z_race_t'), {})}</Text>
        {gapLine && rows.length ? <Text style={[st.sub, st.lead]}>{gapLine}</Text> : null}
      </View>
      {rows.length ? (
        <View style={st.board}>
          {rows.map((c) => {
            const me = c.id === mineId, locked = me || !reportable, share = barShare(val(c), all);
            return (
              <Pressable key={c.id} style={st.lane} disabled={locked} onPress={() => setReport({ id: c.id, name: c.name })} accessibilityRole={locked ? undefined : 'button'} accessibilityHint={locked ? undefined : t('report')}
                accessibilityLabel={`${c.rank}. ${c.name}${me ? `, ${t('z_you')}` : ''}, ${fmt(val(c))} ${early ? tn('z_joined', val(c)) : t('z_live')}`}>
                <View style={st.laneTop}>
                  <Text style={[st.lanePos, me && { color: Z.accent }]}>{c.rank}</Text>
                  <Text style={[st.laneName, me && { color: Z.accent }]} numberOfLines={2}>{c.name}{me ? ` · ${t('z_you')}` : ''}</Text>
                  {!me && c.flag ? <Text style={st.laneFlag} numberOfLines={1} suppressHighlighting onPress={() => router.push(`/creator/${c.flag}`)} accessibilityRole="link">@{c.flag}</Text> : null}
                  <Text style={[st.laneScore, me && { color: Z.accent }]}>{fmt(val(c))}</Text>
                </View>
                <View style={st.laneBar}><View style={[st.laneFill, { width: `${Math.round(share * 100)}%`, backgroundColor: me ? Z.accent : Z.muted }]} /></View>
              </Pressable>
            );
          })}
          <Text style={[st.sub, { marginTop: 10 }]}>{t('z_race_scale')}</Text>
        </View>
      ) : (
        <Text style={[st.sub, st.gap, { marginTop: 20 }]}>{t('z_race_empty')}</Text>
      )}
      <Sheet visible={!!report} title={t('report_t')} text={report?.name} onClose={() => setReport(null)} actions={[
        { label: t('r_hate'), onPress: () => send('hate_or_harassment') },
        { label: t('r_spam'), onPress: () => send('spam_or_scam') },
        { label: t('r_other'), onPress: () => send('other') },
        { label: t('cancel'), onPress: () => setReport(null) },
      ]} />
    </ScrollView>
  );
}

/* ---- 5 climb ---- */
export function ClimbView({ data, refresh }: { data: MyChain; refresh?: Refresh }) {
  const title = titleSize(useWindowDimensions().width);
  const live = data.chain!.live, tr = tierOf(live), text = [t('z_tier_1'), t('z_tier_2'), t('z_tier_3'), t('z_tier_4'), t('z_tier_5')];
  return (
    <ScrollView style={st.fill} contentContainerStyle={{ flexGrow: 1, paddingBottom: 12 }} refreshControl={pull(refresh)}>
      <View style={st.h}><Text style={[st.h1, title]} maxFontSizeMultiplier={1.3}>{t('z_climb_t')}</Text><Text style={[st.sub, st.lead]}>{t('z_climb_p')}</Text></View>
      <View style={st.ladder}>
        <View style={st.ladderLine} />
        {[...TIERS].reverse().map((n, ri) => {
          const i = TIERS.length - 1 - ri, done = live >= n;
          return (
            <View key={n} style={st.rung}>
              <View style={st.rungMark}><TierMark level={i + 1} color={done || i === 4 ? Z.accent : Z.white} /></View>
              <View style={{ flex: 1 }}>
                <Text maxFontSizeMultiplier={1.2} style={[st.rungNum, { color: done ? Z.white : Z.fadeText }]}>{fmt(n)}</Text>
                <Text style={st.rungText}>{done ? `${t('z_reached')} ${text[i]}` : text[i]}</Text>
              </View>
            </View>
          );
        })}
        <View style={st.rung}><View style={st.rungMark}><View style={st.here} /></View><View style={{ flex: 1 }}><Text maxFontSizeMultiplier={1.2} style={[st.rungNum, { color: Z.accent }]}>{fmt(live)}</Text><Text style={st.rungText}>{fill(t('z_here'), { name: data.chain!.name })}</Text></View></View>
      </View>
      {tr.next ? (
        <View style={st.gapRow}><Text style={st.gapNum} maxFontSizeMultiplier={1.2}>{fmt(tr.next - live)}</Text><Text style={[st.sub, st.gapText]}>{fill(tn('z_links_to', tr.next - live), { n: fmt(tr.next) })}</Text></View>
      ) : <Text style={[st.sub, st.gap]}>{t('z_all_marks')}</Text>}
      <Text style={[st.sub, { marginHorizontal: 16, marginBottom: 12, fontSize: 12 }]}>{t('z_sponsor')}</Text>
    </ScrollView>
  );
}

/* ---- states ---- */
// error uses the app's one error text (UI review 1.1.2, PV-16). guest: a small chain and one sentence on how it
// works, then the caller's sign in button (PV-2: a guest used to see an empty navy page).
export function StateView({ kind, onRetry, children, ago: when }: { kind: 'loading' | 'error' | 'offline' | 'none' | 'guest'; onRetry?: () => void; children?: React.ReactNode; ago?: string }) {
  const title = titleSize(useWindowDimensions().width);
  const [size, onLayout] = useSize();
  const insets = useSafeAreaInsets();
  const T = kind === 'loading' ? [t('z_loading_t'), t('z_loading_p')] : kind === 'error' ? [t('net_err_t'), t('net_err_p')] : kind === 'offline' ? [t('z_offline_t'), fill(t('z_offline_p'), { ago: when || '' })] : kind === 'guest' ? [t('z_guest_t'), t('z_guest_p')] : [t('z_none_t'), t('z_none_p')];
  // Guest (Mac test 1.1.2, U6): drawing, text and button sit together in the middle, not at the bottom under an empty
  // navy area, and the button keeps clear of the home indicator or Android gesture bar. A signed in scout without a
  // chain ("No chain yet", with the name field and start button) and the closed race use the same layout (UI 1.2); the
  // caller keeps the keyboard container around it (app/(tabs)/chain.tsx, KeyboardSafeScroll).
  if (kind === 'guest' || kind === 'none') {
    return (
      <View style={{ flexGrow: 1, justifyContent: 'center', paddingBottom: insets.bottom + 16 }} onLayout={onLayout}>
        <View style={{ paddingHorizontal: 16, alignItems: 'center' }}><WaveChain width={Math.min(Math.max(size.w - 32, 0), 420)} idPrefix={kind === 'guest' ? 'zg' : 'zn'} /></View>
        <View style={st.state} accessibilityLiveRegion="polite">
          <Text style={[st.h1, title]} maxFontSizeMultiplier={1.3}>{T[0]}</Text>
          <Text style={[st.sub, st.lead]}>{T[1]}</Text>
          {children}
        </View>
      </View>
    );
  }
  return (
    <View style={st.fill}>
      {kind === 'loading' || kind === 'error' ? <View style={st.fill} onLayout={onLayout}><Skeleton width={size.w} height={size.h} broken={kind === 'error'} /></View>
        : <View style={{ flex: 1 }} />}
      <View style={[st.state, { paddingBottom: 16 + insets.bottom }]} accessibilityLiveRegion="polite">
        <Text style={[st.h1, title]} maxFontSizeMultiplier={1.3}>{T[0]}</Text>
        <Text style={[st.sub, st.lead]}>{T[1]}</Text>
        {children}
        {onRetry ? <ArrowButton label={t('retry')} onPress={onRetry} /> : null}
      </View>
    </View>
  );
}

// The race line under my chain (keys from lib/chain-text raceParts, tested there).
function raceGapLine(R: { ahead: RaceNear; behind: RaceNear }, rank?: number): string {
  return raceParts(R.ahead, R.behind, rank).map((p) => p.key === 'z_tied_two' ? fill(t('z_tied_two'), { a: p.a, b: p.b })
    : p.key === 'z_tied' ? fill(t('z_tied'), { name: p.name })
    : p.key === 'z_behind' ? `${fmt(p.n)} ${fill(tn('z_behind', p.n), { name: p.name })}`
    : p.key === 'z_ahead' ? fill(t('z_ahead'), { n: fmt(p.n), name: p.name })
    : t('z_lead')).join(' ');
}

export async function shareInvite(url: string) {
  // The message already holds the address. Passing url too made iOS send it twice (invite audit 2026-12-21, item 4).
  await Share.share({ message: fill(t('z_share_msg'), { url }) }).catch(() => {});
}

// Mac test 1.2.0 T3 (iPhone SE, largest accessibility text): display titles and big numbers have a growth cap so they
// never break inside a word; the live number is already sized to the screen width.
const st = StyleSheet.create({
  fill: { flex: 1 },
  hero: { minHeight: 250 },
  score: { position: 'absolute', left: 16, top: 4, right: '40%' },
  name: { fontFamily: FONT.d8, letterSpacing: -0.4, fontSize: 22, lineHeight: 27, color: Z.white },
  big: { fontFamily: FONT.d9, color: Z.accent, letterSpacing: -5, lineHeight: undefined, marginLeft: -5, marginTop: -4, includeFontPadding: false, fontVariant: ['tabular-nums'] },
  sub: { fontFamily: FONT.b6, fontSize: 13, color: Z.muted, lineHeight: 18 },
  liveLabel: { color: Z.white, fontFamily: FONT.b7, fontSize: 14, lineHeight: 19 },
  plate: { alignSelf: 'flex-start', backgroundColor: Z.page },
  plateFull: { alignSelf: 'stretch' },
  foot: { paddingHorizontal: 16, paddingBottom: 10 },
  rank: { flexShrink: 1 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4, marginBottom: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendPill: { width: 18, height: 11, borderRadius: 6, borderWidth: 2.5, borderColor: Z.white, overflow: 'hidden' },
  legendHalf: { width: 7, height: '100%', backgroundColor: Z.white },
  legendText: { fontFamily: FONT.b4, fontSize: 13, lineHeight: 17, color: Z.muted },
  facts: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 14, rowGap: 14, paddingHorizontal: 16, marginTop: 14 },
  fact: { flexShrink: 1 },
  factNum: { ...F.display, fontSize: 24, lineHeight: 29, color: Z.white, fontVariant: ['tabular-nums'] },
  factLabel: { fontFamily: FONT.b4, fontSize: 13, lineHeight: 17, color: Z.muted },
  btn: { minHeight: 56, borderRadius: 16, backgroundColor: Z.white, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 18, paddingVertical: 10 },
  btnText: { ...F.display, letterSpacing: -0.2, fontSize: 17, lineHeight: 22, textAlign: 'center', flexShrink: 1 },
  more: { paddingHorizontal: 16, paddingTop: 18 },
  h2: { ...F.display, fontSize: 19, lineHeight: 24, color: Z.white, marginBottom: 14 },
  feedRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 16 },
  feedText: { flex: 1, fontFamily: FONT.b4, fontSize: 15, lineHeight: 20, color: Z.white },
  h: { paddingHorizontal: 16, paddingTop: 6 },
  // Title size from the design (UI 1.2): 32/36, 26/29 on a narrow phone; a long word never breaks in the middle.
  h1: { fontFamily: FONT.d8, ...TYPE.title, color: Z.white },
  lead: { fontFamily: FONT.b4, fontSize: 15, lineHeight: 21, marginTop: 6 },
  seats: { paddingHorizontal: 16, marginTop: 18, gap: 10 },
  tkWho: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingLeft: 16, paddingRight: 4, paddingVertical: 12 },
  tkNo: { ...F.display, fontSize: 28, lineHeight: 34, minWidth: 20, fontVariant: ['tabular-nums'] },
  tkName: { ...F.displayBold, fontSize: 16, lineHeight: 21 },
  tkSub: { fontFamily: FONT.b4, fontSize: 13, lineHeight: 17 },
  tkSt: { fontFamily: FONT.b7, fontSize: 14, lineHeight: 18, textAlign: 'center' },
  // Grows with its longest word (Portuguese "compartilhar"); a word never breaks in the middle.
  stub: { minWidth: 84, maxWidth: 136, flexShrink: 0, justifyContent: 'center', alignItems: 'center', paddingRight: 8 },
  stubUnder: { width: '100%', maxWidth: '100%', paddingRight: 0, paddingBottom: 12, minHeight: 40 },
  tkAct: { minHeight: 56, minWidth: 64, alignItems: 'center', justifyContent: 'center' },
  tkHours: { ...F.display, fontSize: 22, lineHeight: 27, color: Z.white },
  tkShare: { fontFamily: FONT.b7, fontSize: 14, lineHeight: 18, color: Z.accent },
  punch: { flexDirection: 'row', gap: 6, marginTop: 6 },
  hole: { width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  free: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingHorizontal: 16, paddingVertical: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#5B75A6', borderRadius: 16 },
  note: { fontFamily: FONT.b4, fontSize: 13, lineHeight: 18, color: Z.muted, marginHorizontal: 16, marginTop: 16 },
  who3: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, marginBottom: 12, paddingTop: 10, minHeight: 60 },
  who3Name: { ...F.display, fontSize: 19, lineHeight: 24, color: Z.white, maxWidth: '40%' },
  kicker: { fontFamily: FONT.b4, fontSize: 14, lineHeight: 19, color: Z.muted, marginBottom: 4 },
  board: { paddingHorizontal: 16, marginTop: 18, gap: 6 },
  lane: { minHeight: 60, paddingVertical: 8, gap: 8, justifyContent: 'center' },
  laneTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lanePos: { minWidth: 20, ...F.display, fontSize: 24, lineHeight: 29, color: Z.white, fontVariant: ['tabular-nums'] },
  laneName: { flex: 1, ...F.displayBold, fontSize: 17, lineHeight: 22, color: Z.white },
  laneFlag: { fontFamily: FONT.b6, fontSize: 13, lineHeight: 18, color: Z.muted, flexShrink: 1 },
  laneScore: { ...F.display, fontSize: 24, lineHeight: 29, color: Z.white, fontVariant: ['tabular-nums'] },
  laneBar: { height: 4, borderRadius: 2, backgroundColor: Z.bar, overflow: 'hidden' },
  laneFill: { height: 4, borderRadius: 2 },
  goal: { marginTop: 22, marginHorizontal: 16, gap: 8 },
  goalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  goalLabel: { fontFamily: FONT.b7, fontSize: 15, lineHeight: 21, color: Z.white },
  goalValue: { fontFamily: FONT.b7, fontSize: 15, lineHeight: 21, color: Z.white, fontVariant: ['tabular-nums'] },
  goalBar: { height: 4, borderRadius: 2, backgroundColor: Z.bar, overflow: 'hidden' },
  goalFill: { height: 4, borderRadius: 2, backgroundColor: Z.accent },
  badgeLine: { fontFamily: FONT.b4, fontSize: 14, lineHeight: 19, color: Z.muted },
  rows: { marginHorizontal: 16, marginTop: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, paddingVertical: 8 },
  rowLabel: { ...F.displayBold, fontSize: 17, lineHeight: 22, color: Z.white },
  rowValue: { fontFamily: FONT.b4, fontSize: 14, lineHeight: 19, color: Z.muted },
  gap: { marginHorizontal: 16, marginBottom: 12, fontSize: 14 },
  gapNum: { fontFamily: FONT.d9, fontSize: 40, lineHeight: 48, color: Z.white },
  gapRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginBottom: 12 },
  gapText: { flex: 1, fontSize: 14 },
  ladder: { flex: 1, marginHorizontal: 16, marginTop: 8, justifyContent: 'space-between', paddingVertical: 6, minHeight: 330, gap: 10 },
  ladderLine: { position: 'absolute', left: 26, top: 0, bottom: 0, width: 2, borderLeftWidth: 2, borderStyle: 'dashed', borderLeftColor: '#3A527F' },
  rung: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rungMark: { width: 54, alignItems: 'center' },
  rungNum: { ...F.display, fontSize: 28, lineHeight: 34, fontVariant: ['tabular-nums'] },
  rungText: { fontFamily: FONT.b4, fontSize: 14, lineHeight: 19, color: Z.muted },
  here: { width: 18, height: 18, borderRadius: 9, backgroundColor: Z.accent, borderWidth: 5, borderColor: 'rgba(255,214,10,0.25)' },
  state: { padding: 16, gap: 14 },
});
