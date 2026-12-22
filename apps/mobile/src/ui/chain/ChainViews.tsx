// Chain race screens (direction 1 "Scoreboard"): chain, seats, branch, race, climb, and the state screens.
// Data from api.myChain / chainTree / chainBoard. Every text is plain React Native Text, never HTML.
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Alert, Animated, Easing, Pressable, RefreshControl, ScrollView, Share, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Text } from '@/ui/Text';

import { api, type ChainBoard, type ChainTree, type MyChain } from '@/lib/api';
import { bigSize, short, tierOf, TIERS, treeLayout, type Avoid, type PlacedNode } from '@/lib/chain-draw';
import { barShare, heroHeight, type ChainDetail } from '@/lib/chain-pager';
import { branchSelect, fillText, groupNum, raceParts, selectedNode, shownCounts, upper, type RaceNear } from '@/lib/chain-text';
import { lang, t, tn } from '@/lib/i18n';
import { theme, TYPE } from '@/lib/theme';
import { Icon } from '@/ui/Icon';
import { Sheet } from '@/ui/Sheet';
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
// Light or dark surface for the seats sheet (colors B, docs/RENKLER.md).
const sheet = () => (theme.scheme === 'dark' ? { bg: '#132A55', text: '#FFFFFF', muted: '#B6C2D9', line: '#284777', primary: '#FFFFFF' } : { bg: '#FFFFFF', text: '#0B1B3A', muted: '#51607A', line: '#DDE3EE', primary: '#1D3B7A' });

function useSize() {
  const [s, set] = useState({ w: 0, h: 0 });
  return [s, (e: LayoutChangeEvent) => { const { width, height } = e.nativeEvent.layout; if (Math.abs(width - s.w) > 1 || Math.abs(height - s.h) > 1) set({ w: width, h: height }); }] as const;
}
function Initials({ name, size = 40, onNavy = true }: { name: string; size?: number; onNavy?: boolean }) {
  let k = 0; for (const c of name) k = (k * 31 + c.charCodeAt(0)) % 997;
  const bg = onNavy ? ['#284777', '#3A527F', '#1D3B7A'][k % 3] : ['#E6ECF7', '#DDE3EE', '#F4F6FA'][k % 3];
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: onNavy ? Z.white : Z.page, fontFamily: FONT.b7, fontSize: size * 0.4 }}>{up(name.trim()[0] || '?')}</Text></View>;
}
export function ArrowButton({ label, onPress, light }: { label: string; onPress: () => void; light?: boolean }) {
  // The primary button ends in an arrow (the logo's chevron); drawn with two views, no clip paths needed.
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [st.btnWrap, pressed && { transform: [{ translateX: 4 }] }]}>
      <View style={[st.btn, light && { backgroundColor: '#1D3B7A' }]}><Text style={[st.btnText, light && { color: Z.white }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{up(label)}  »</Text></View>
      <View style={[st.btnTip, light && { borderLeftColor: '#1D3B7A' }]} />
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
          <Text style={st.name} numberOfLines={2} maxFontSizeMultiplier={1.3}>{up(c.name)}</Text>
          <Animated.Text allowFontScaling={false} style={[st.big, { fontSize: W ? bigSize(fmt(live), W, 682) : 132, transform: [{ scale }] }]} accessibilityLabel={`${fmt(live)} ${tn('z_live_links', live)}`}>{fmt(live)}</Animated.Text>
          {/* Mac retest 1.2.0 (Android es, store shot 05): "enlaces activos" showed as "enlaces": Android measured the
              bold label narrower than it draws it (a 302 px box on a Pixel 9 Pro XL) and cut the last word. The label
              takes the full width of the score box instead of its own measured width; the drawing already keeps out of
              that box. */}
          <Text style={[st.sub, st.plate, st.plateFull, { color: Z.white, fontFamily: FONT.b7 }]} textBreakStrategy="simple">{tn('z_live_links', live).replace(/[,\s]+$/, '')}</Text>
          {c.members === 1 ? <Text style={[st.sub, st.plate, { color: Z.white, marginTop: 8 }]}>{t('z_start')}</Text> : null}
        </View>
      </View>
      <View style={st.foot} onLayout={onFoot}>
        {/* Mac retest R8e: no rank badge for a chain outside the race (closed: rank null); "of" counts every chain in the race. */}
        {c.rank > 0 ? <View style={st.rank}><Text style={st.rankLabel}>{t('z_rank')}</Text><Text style={st.rankNum} maxFontSizeMultiplier={1.2}>{c.rank}</Text><Text style={st.rankLabel}>{fill(t('z_of'), { n: Math.max(data.race?.total || data.race?.chains || 0, c.rank) })}</Text></View> : null}
        <View style={st.legend}>
          <Legend kind="live" label={t('z_live')} /><Legend kind="wait" label={t('z_waiting')} /><Legend kind="fade" label={t('z_faded')} />
        </View>
        <View style={st.facts}>
          <Fact n={short(c.members, lang)} label={tn('z_joined', c.members)} /><Fact n={short(c.counted, lang)} label={tn('z_counted', c.counted)} /><Fact n={fmt(mine)} label={tn('z_through', mine)} />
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
        <ArrowButton label={t('z_invite')} onPress={onInvite} />
      </View>
      {onOpen ? (
        <View style={st.rows}>
          <Row label={t('z_tab_branch')} value={fill(tn('z_branch_t', data.branch?.live || 0), { n: fmt(data.branch?.live || 0), m: fmt(data.branch?.members || 0) })} onPress={() => onOpen('branch')} />
          <Row label={t('z_tab_climb')} value={t2.next ? fill(t('z_race_to'), { n: fmt(t2.next) }) : t('z_all_marks')} onPress={() => onOpen('climb')} />
        </View>
      ) : null}
      <View style={st.more}>
        <Text style={st.h2}>{up(t('z_lately'))}</Text>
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
      <Text style={st.rowLabel} numberOfLines={2}>{label}</Text>
      <Text style={st.rowValue} numberOfLines={2}>{value}</Text>
      <View style={{ transform: [{ rotate: '180deg' }] }}><Icon name="back" size={16} color={Z.muted} /></View>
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
  return <Text style={st.fact}><Text style={st.factNum}>{n} </Text>{label}</Text>;
}

/* ---- 2 seats ---- */
export function SeatsView({ data, onInvite, onShare, refresh }: { data: MyChain; onInvite: () => void; onShare: (url: string) => void; refresh?: Refresh }) {
  const S = data.seats!, used = S.total - S.free, K = sheet();
  let no = 0;
  return (
    <ScrollView style={st.fill} contentContainerStyle={{ flexGrow: 1 }} refreshControl={pull(refresh)}>
      <View style={st.h}><Text style={st.h1} maxFontSizeMultiplier={1.3}>{up(t('z_seats_t'))}</Text><Text style={st.sub}>{fill(t('z_seats_p'), { n: used })}</Text></View>
      <View style={[st.sheet, { backgroundColor: K.bg }]}>
        {S.people.map((p) => {
          no++;
          const counted = p.status === 'counted', review = p.status === 'review';
          const sub = review ? t('z_tk_review') : counted ? (p.live ? fill(t('z_tk_live'), { ago: ago(p.lastCallAt) }) : t('z_tk_fade')) : (p.calls || 0) >= 3 ? t('z_tk_days') : fill(tn('z_tk_calls', 3 - (p.calls || 0)), { n: 3 - (p.calls || 0) });
          const ink = counted ? K.bg : K.text;
          return (
            <View key={p.handle} style={[st.tk, counted ? { backgroundColor: K.text, borderColor: K.text } : { borderColor: K.text }]} accessible accessibilityLabel={`${no}. ${p.name}, ${sub}`}>
              <Text style={[st.tkNo, { color: ink, borderRightColor: ink }]}>{no}</Text>
              <View style={st.tkWho}>
                <Initials name={p.name} size={36} onNavy={counted ? theme.scheme !== 'dark' : theme.scheme === 'dark'} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[st.tkName, { color: ink }]} numberOfLines={1}>{p.name}</Text>
                  <Text style={[st.tkSub, { color: counted ? ink : K.muted, opacity: counted ? 0.75 : 1 }]} numberOfLines={3}>{sub}</Text>
                  {!counted && !review ? <View style={st.punch}>{[0, 1, 2].map((k) => <View key={k} style={[st.hole, { borderColor: K.text }, k < (p.calls || 0) && { backgroundColor: K.text }]} />)}</View> : null}
                </View>
              </View>
              <Text style={[st.tkSt, { color: ink }]}>{up(review ? t('z_tk_check') : counted ? (p.live ? t('z_tk_counted') : t('z_tk_faded')) : t('z_tk_waiting'))}</Text>
            </View>
          );
        })}
        {S.open.map((o) => {
          no++;
          return (
            <View key={o.code} style={[st.tk, st.tkSent, { borderColor: K.text }]}>
              <Text style={[st.tkNo, { color: K.text, borderRightColor: K.text }]}>{no}</Text>
              <View style={st.tkWho}><View style={{ flex: 1 }}><Text style={[st.tkName, { color: K.text }]}>{t('z_tk_out')}</Text><Text style={[st.tkSub, { color: K.muted }]} numberOfLines={3}>{t('z_tk_out_p')}</Text></View></View>
              <Pressable onPress={() => onShare(o.url)} accessibilityRole="button" accessibilityLabel={`${t('z_tk_share')}, ${fill(t('z_hours_left'), { n: hoursLeft(o.expiresAt) })}`} style={st.tkAct}>
                <Text style={[st.tkHours, { color: K.text }]}>{up(fill(t('z_hours_left'), { n: hoursLeft(o.expiresAt) }))}</Text>
                <Text style={[st.tkSub, { color: K.muted, textDecorationLine: 'underline' }]}>{t('z_tk_share')}</Text>
              </Pressable>
            </View>
          );
        })}
        {Array.from({ length: S.free }, (_, k) => {
          no++;
          return (
            <View key={`f${k}`} style={[st.tk, { borderColor: K.line, borderStyle: 'dashed' }]}>
              <Text style={[st.tkNo, { color: K.muted, borderRightColor: K.line }]}>{no}</Text>
              <View style={st.tkWho}><View style={{ flex: 1 }}><Text style={[st.tkName, { color: K.muted }]}>{t('z_tk_free')}</Text><Text style={[st.tkSub, { color: K.muted }]} numberOfLines={3}>{t('z_tk_free_p')}</Text></View></View>
              <Pressable onPress={onInvite} accessibilityRole="button" style={st.tkAct}><Text style={[st.tkSt, { color: K.primary, textDecorationLine: 'underline' }]}>{up(t('z_tk_invite'))}</Text></Pressable>
            </View>
          );
        })}
        <Text style={[st.note, { color: K.muted }]}>{t('z_seats_note')}</Text>
      </View>
    </ScrollView>
  );
}

/* ---- 3 branch ---- */
export function BranchView({ data, tree }: { data: MyChain; tree: ChainTree | null }) {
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
      <View style={st.h}><Text style={st.h1} maxFontSizeMultiplier={1.3}>{up(fill(tn('z_branch_t', b.live), { n: fmt(b.live), m: fmt(b.members) }))}</Text><Text style={st.sub}>{b.members ? t('z_branch_p') : t('z_branch_none')}</Text></View>
      <Pressable style={st.fill} onLayout={onLayout} onPress={reset} accessible={false}>
        {nodes.length ? <Tree nodes={nodes} width={size.w} height={size.h} selected={sel?.id || null} onPick={(n) => setSelId(branchSelect(n))} onBackground={reset} /> : null}
      </Pressable>
      <View style={st.who3} accessibilityLiveRegion="polite">
        <Initials name={sel ? sel.name : t('z_you')} />
        <Text style={st.who3Name} numberOfLines={1}>{up(sel ? sel.name : t('z_you'))}</Text>
        <Text style={[st.sub, { flex: 1 }]} numberOfLines={2}>{sel ? desc(sel) : seatsLine}</Text>
      </View>
    </View>
  );
}

/* ---- race ---- */
// UI 1.2 (design yaris, owner decision 2026-12-14): one row per chain in the server's order (ties keep it), a bar scaled
// to the leader, the viewer's own row yellow with a "You" label. An empty board says so; never sample rivals.
export function RaceView({ data, board, refresh, reportable = true }: { data: MyChain | null; board: ChainBoard | null; refresh?: Refresh; reportable?: boolean }) {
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
        <Text style={st.h1} maxFontSizeMultiplier={1.3} accessibilityRole="header">{fill(t('z_race_t'), {})}</Text>
        {gapLine && rows.length ? <Text style={[st.sub, { marginTop: 4 }]}>{gapLine}</Text> : null}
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
                  {!me && c.flag ? <Text style={[st.sub, { textDecorationLine: 'underline' }]} numberOfLines={1} suppressHighlighting onPress={() => router.push(`/creator/${c.flag}`)} accessibilityRole="link">@{c.flag}</Text> : null}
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
  const live = data.chain!.live, tr = tierOf(live), text = [t('z_tier_1'), t('z_tier_2'), t('z_tier_3'), t('z_tier_4'), t('z_tier_5')];
  return (
    <ScrollView style={st.fill} contentContainerStyle={{ flexGrow: 1, paddingBottom: 12 }} refreshControl={pull(refresh)}>
      <View style={st.h}><Text style={st.h1} maxFontSizeMultiplier={1.3}>{up(t('z_climb_t'))}</Text><Text style={st.sub}>{t('z_climb_p')}</Text></View>
      <View style={st.ladder}>
        <View style={st.ladderLine} />
        {[...TIERS].reverse().map((n, ri) => {
          const i = TIERS.length - 1 - ri, done = live >= n;
          return (
            <View key={n} style={st.rung}>
              <View style={st.rungMark}><TierMark level={i + 1} color={done || i === 4 ? Z.accent : Z.white} /></View>
              <Text maxFontSizeMultiplier={1.2} style={[st.rungNum, { color: done ? Z.white : Z.fadeText }]}>{fmt(n)}</Text>
              <Text style={[st.sub, { flex: 1 }]}>{done ? `${t('z_reached')} ${text[i]}` : text[i]}</Text>
            </View>
          );
        })}
        <View style={st.rung}><View style={st.rungMark}><View style={st.here} /></View><Text maxFontSizeMultiplier={1.2} style={[st.rungNum, { fontSize: 20, color: Z.muted }]}>{fmt(live)}</Text><Text style={st.sub}>{fill(t('z_here'), { name: data.chain!.name })}</Text></View>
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
          <Text style={st.h1} maxFontSizeMultiplier={1.3}>{up(T[0])}</Text>
          <Text style={st.sub}>{T[1]}</Text>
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
        <Text style={st.h1} maxFontSizeMultiplier={1.3}>{up(T[0])}</Text>
        <Text style={st.sub}>{T[1]}</Text>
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
  // Big Shoulders Display: the natural line is 1.2 x the size and İ, Ü, Ç reach almost its top and bottom, so a
  // display line is never tighter than 1.2 or the marks get clipped (Mac mini test 2026-12-08, bug 3).
  name: { fontFamily: FONT.d8, fontSize: 30, lineHeight: 36, color: Z.white },
  big: { fontFamily: FONT.d9, color: Z.white, lineHeight: undefined, marginLeft: -4, includeFontPadding: false },
  sub: { fontFamily: FONT.b6, fontSize: 13, color: Z.muted, lineHeight: 18 },
  plate: { alignSelf: 'flex-start', backgroundColor: Z.page },
  plateFull: { alignSelf: 'stretch' },
  foot: { paddingHorizontal: 16, paddingBottom: 14 },
  rank: { position: 'absolute', right: 16, top: -34, alignItems: 'flex-end' },
  rankLabel: { fontFamily: FONT.b6, fontSize: 12, color: Z.muted },
  rankNum: { fontFamily: FONT.d9, fontSize: 54, lineHeight: 50, color: Z.white },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginBottom: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendPill: { width: 18, height: 11, borderRadius: 6, borderWidth: 2.5, borderColor: Z.white, overflow: 'hidden' },
  legendHalf: { width: 7, height: '100%', backgroundColor: Z.white },
  legendText: { fontFamily: FONT.b6, fontSize: 12, color: Z.muted },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, paddingRight: 70 },
  fact: { fontFamily: FONT.b4, fontSize: 14, color: Z.muted },
  factNum: { fontFamily: FONT.d8, fontSize: 22, color: Z.white },
  btnWrap: { flexDirection: 'row', marginTop: 10, height: 54 },
  btn: { flex: 1, backgroundColor: Z.white, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontFamily: FONT.d8, fontSize: 22, letterSpacing: 1.2, color: Z.page },
  btnTip: { width: 0, height: 0, borderTopWidth: 27, borderBottomWidth: 27, borderLeftWidth: 16, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: Z.white },
  more: { paddingHorizontal: 16, paddingTop: 6 },
  h2: { fontFamily: FONT.d8, fontSize: 24, color: Z.white, marginVertical: 12 },
  feedRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  feedText: { flex: 1, fontFamily: FONT.b4, fontSize: 14, lineHeight: 19, color: Z.white },
  h: { paddingHorizontal: 16, paddingTop: 6 },
  // Title size from the design (UI 1.2): 32/36, 26/29 on a narrow phone; a long word never breaks in the middle.
  h1: { fontFamily: FONT.d8, ...TYPE.title, color: Z.white },
  sheet: { flex: 1, marginTop: 14, paddingHorizontal: 16, paddingTop: 22, paddingBottom: 16, gap: 10, borderTopLeftRadius: 6, borderTopRightRadius: 6 },
  tk: { flexDirection: 'row', alignItems: 'center', minHeight: 62, borderWidth: 2.5, borderRadius: 6 },
  tkSent: { borderStyle: 'dashed', marginLeft: 26, transform: [{ rotate: '-1.2deg' }] },
  tkNo: { width: 44, alignSelf: 'stretch', textAlign: 'center', textAlignVertical: 'center', fontFamily: FONT.d9, fontSize: 26, borderRightWidth: 2, borderStyle: 'dashed', paddingTop: 10 },
  tkWho: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8, minWidth: 0 },
  tkName: { fontFamily: FONT.b7, fontSize: 16 },
  tkSub: { fontFamily: FONT.b6, fontSize: 12.5 },
  tkSt: { fontFamily: FONT.d8, fontSize: 13, letterSpacing: 0.4, paddingRight: 10, flexShrink: 0 },
  tkAct: { minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center', paddingRight: 12 },
  tkHours: { fontFamily: FONT.d9, fontSize: 22, lineHeight: 26 },
  punch: { flexDirection: 'row', gap: 5, marginTop: 3 },
  hole: { width: 13, height: 13, borderRadius: 7, borderWidth: 2 },
  note: { fontFamily: FONT.b4, fontSize: 12.5, lineHeight: 18, marginTop: 2 },
  who3: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginBottom: 12, paddingTop: 10, borderTopWidth: 2, borderTopColor: Z.white, minHeight: 56 },
  who3Name: { fontFamily: FONT.d8, fontSize: 26, color: Z.white, maxWidth: '40%' },
  kicker: { fontFamily: FONT.b6, fontSize: 13, lineHeight: 18, color: Z.muted },
  board: { paddingHorizontal: 16, marginTop: 16 },
  lane: { minHeight: 56, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Z.bar, gap: 8 },
  laneTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lanePos: { minWidth: 18, fontFamily: FONT.b7, fontSize: 16, lineHeight: 21, color: Z.white },
  laneName: { flex: 1, fontFamily: FONT.b7, fontSize: 15, lineHeight: 21, color: Z.white },
  laneScore: { fontFamily: FONT.b7, fontSize: 17, lineHeight: 22, color: Z.white, fontVariant: ['tabular-nums'] },
  laneBar: { height: 6, borderRadius: 3, backgroundColor: Z.bar, overflow: 'hidden' },
  laneFill: { height: 6, borderRadius: 3 },
  goal: { marginTop: 14, marginBottom: 4, gap: 8 },
  goalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  goalLabel: { fontFamily: FONT.b7, fontSize: 15, lineHeight: 21, color: Z.white },
  goalValue: { fontFamily: FONT.b7, fontSize: 15, lineHeight: 21, color: Z.white, fontVariant: ['tabular-nums'] },
  goalBar: { height: 6, borderRadius: 3, backgroundColor: Z.bar, overflow: 'hidden' },
  goalFill: { height: 6, borderRadius: 3, backgroundColor: Z.accent },
  badgeLine: { fontFamily: FONT.b4, fontSize: 15, lineHeight: 21, color: Z.white },
  rows: { marginHorizontal: 16, marginBottom: 6, borderRadius: 18, backgroundColor: Z.section, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Z.bar },
  rowLabel: { flex: 1, fontFamily: FONT.b7, fontSize: 15, lineHeight: 21, color: Z.white },
  rowValue: { flexShrink: 1, fontFamily: FONT.b4, fontSize: 14, lineHeight: 19, color: Z.muted, textAlign: 'right' },
  gap: { marginHorizontal: 16, marginBottom: 12, fontSize: 14 },
  gapNum: { fontFamily: FONT.d9, fontSize: 40, lineHeight: 48, color: Z.white },
  gapRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginBottom: 12 },
  gapText: { flex: 1, fontSize: 14 },
  ladder: { flex: 1, marginHorizontal: 16, marginTop: 8, justifyContent: 'space-between', paddingVertical: 6, minHeight: 330, gap: 10 },
  ladderLine: { position: 'absolute', left: 26, top: 0, bottom: 0, width: 2, borderLeftWidth: 2, borderStyle: 'dashed', borderLeftColor: '#3A527F' },
  rung: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rungMark: { width: 54, alignItems: 'center' },
  rungNum: { fontFamily: FONT.d9, fontSize: 34, lineHeight: 41 },
  here: { width: 18, height: 18, borderRadius: 9, backgroundColor: Z.white, borderWidth: 5, borderColor: 'rgba(255,255,255,0.2)' },
  state: { padding: 16, gap: 12 },
});
