// Profile tab: guest card, onboarding in short steps, then the scout profile or the creator studio.
// Scouts see Scout Score (reputation only), open calls with result dates, saved promos and who they follow.
// Creators see a setup checklist, free stats and their promos. Settings (edit, sign out, delete) sit behind a gear.
import { Image } from 'expo-image';
import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from '@/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import * as Clipboard from 'expo-clipboard';
import * as Network from 'expo-network';
import { openExternal } from '@/lib/links';
import { api, ApiError, type MyPromo, type Perk, type ScoutSummary, type Studio, type UploadQuota, type WalletItem } from '@/lib/api';
import { CATEGORIES } from '@/lib/categories';
import { compact } from '@/lib/format';
import { lang, outcomeText, t, tn } from '@/lib/i18n';
import { C, F, themed, setThemePref, theme, type SchemePref } from '@/lib/theme';
import { ACTIVITY_SEEN, CHAIN_CARD, chainMem, getBig, getLocal, setBig, setLocal } from '@/lib/store';
import { fillText, groupNum, nextCard, trDative, upper, type CardState } from '@/lib/chain-text';
import { chainNote, NOTE_KEY, noteInputFrom, readSnapshot, seenSnapshot, pendingInvite, showRaceNewsSwitch } from '@/lib/chain-intro';
import { levelProgress } from '@/lib/level';
import { inviteAfterProfile } from '@/lib/seat-after-sign-in';
import { useFlags } from '@/lib/flags';
import { onGuestSync } from '@/lib/guest-calls';
import { pushReady, raceNewsOn, turnOffRaceNews, turnOnRaceNews } from '@/lib/push';
import { cameBack, RECONNECT_RETRY_MS, rereadChainCard } from '@/lib/reconnect';
import { reminderOn, turnOffReminder, turnOnReminder } from '@/lib/reminder';
import { signOut, useMe } from '@/lib/use-me';
import { deleteAccountFlow } from '@/lib/delete-account';
import { goSignIn } from '@/lib/gate';
import { Avatar } from '@/ui/Avatar';
import { Icon } from '@/ui/Icon';
import { KeyboardSafeScroll } from '@/ui/KeyboardSafe';
import { FeedbackEntry } from '@/ui/FeedbackEntry';
import { LegalLinks } from '@/ui/LegalLinks';
import { Button, Pill } from '@/ui/Pill';
import { Onboarding } from '@/ui/Onboarding';
import { Sheet } from '@/ui/Sheet';

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(lang, { day: 'numeric', month: 'short' });
const fmt = (s: string, vars: Record<string, string | number>) => Object.entries(vars).reduce((a, [k, v]) => a.replace(`{${k}}`, String(v)), s);

export default function MeScreen() {
  const insets = useSafeAreaInsets();
  const { loading, me, offline, why, waiting, refresh } = useMe();
  const [settings, setSettings] = useState(false);
  const next = useRef<(() => void) | null>(null);
  const closeSettings = (then?: () => void) => { next.current = then || null; setSettings(false); };
  const [reminder, setReminder] = useState(false);
  const [themeSheet, setThemeSheet] = useState(false);
  const pickTheme = (pref: SchemePref) => { setThemeSheet(false); setTimeout(() => { setThemePref(pref); setTimeout(() => router.navigate('/me'), 60); }, 350); };
  // Race news (1.1.0): its own switch, off until turned on; the card explains it before the phone asks.
  const flags = useFlags();
  const [raceNews, setRaceNews] = useState(false);
  const [newsCard, setNewsCard] = useState(false);
  const newsNext = useRef<(() => void) | null>(null);
  const showNews = showRaceNewsSwitch({ platform: Platform.OS, isScout: me?.profile?.type === 'scout', raceOn: flags.chainRace, isOn: raceNews, pushReady });
  const closeNewsCard = (then?: () => void) => { newsNext.current = then || null; setNewsCard(false); };
  const myId = me?.user?.id || '';
  const [onbStep, setOnbStep] = useState('type');
  const startNews = () => turnOnRaceNews(myId).then((r) => {
    if (r === 'on') setRaceNews(true);
    else Alert.alert(t('race_news'), r === 'denied' ? t('remind_denied') : t('error'));
  });
  const stopNews = () => turnOffRaceNews().then((ok) => { if (ok) setRaceNews(false); else Alert.alert(t('race_news'), t('error')); });
  const openSettings = () => { reminderOn().then(setReminder).catch(() => {}); raceNewsOn(me?.user?.id).then(setRaceNews).catch(() => {}); setSettings(true); };
  useEffect(() => { refresh(); }, [refresh]);
  // Offline at start: try the account again each time the tab comes back into view.
  useFocusEffect(useCallback(() => { if (offline) refresh(); }, [offline, refresh]));

  let body;
  if (loading) body = <ActivityIndicator color={C.accent} style={{ marginTop: 80 }} />;
  // Signed in, but the account could not be read yet: say so instead of showing the guest card (review 2026-12-22).
  else if (!me && waiting) body = (
    <View style={styles.card} accessibilityLiveRegion="polite">
      <Text style={styles.h1} maxFontSizeMultiplier={1.6}>{t('net_err_t')}</Text>
      <Text style={styles.text}>{t('net_err_p')}</Text>
      <Button label={t('retry')} ghost onPress={refresh} />
    </View>
  );
  else if (!me) body = (
    <View style={styles.card}>
      {/* Mac test 1.2.0 T3 (iPhone SE, largest accessibility text): the title broke inside a word. */}
      <Text style={styles.h1} maxFontSizeMultiplier={1.6}>{t('guest_t')}</Text>
      <Text style={styles.text} maxFontSizeMultiplier={2}>{t('guest_p')}</Text>
      <Button label={t('sign_in')} onPress={goSignIn} />
    </View>
  );
  // No network at start: the last known account stays signed in (lib/me-cache, Mac mini test 2 bug 3). The scout and
  // creator pages need the network, so a short offline card stands in for them until the account answers again.
  else if (offline) body = (
    <View style={styles.card} accessibilityLiveRegion="polite">
      {me.profile ? <Text style={styles.h1} numberOfLines={1}>{me.profile.name || `@${me.profile.handle}`}</Text> : null}
      {me.profile ? <Text style={styles.text} numberOfLines={1}>@{me.profile.handle}</Text> : null}
      <Text style={[styles.text, { fontWeight: '700' }]}>{why === 'server' ? t('error') : t('z_offline_t')}</Text>
      <Text style={styles.text}>{t('me_offline_p')}</Text>
      <Button label={t('retry')} ghost onPress={refresh} />
      <Button label={t('sign_out')} ghost onPress={async () => { await signOut(); refresh(); }} />
    </View>
  );
  // 1.2.0: someone sent here by an invite ("finish your profile first") goes back to it and the seat is taken.
  else if (me.needsOnboarding) body = <Onboarding onStep={setOnbStep} onDone={async () => { const c = inviteAfterProfile(pendingInvite.code, Date.now()); await refresh(); if (c) router.push(`/z/${c}?auto=1`); }} />;
  // Re-audit F6: keyed by account, so another account never sees the previous one's numbers while its own load.
  else if (me.profile?.type === 'creator') body = <CreatorHome key={me.user.id} onSettings={openSettings} />;
  else body = <ScoutHome key={me.user.id} onSettings={openSettings} />;

  const confirmDelete = () => {
    Alert.alert(t('delete_account'), t('delete_q'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete_account'), style: 'destructive', onPress: async () => {
        const r = await deleteAccountFlow(me?.user.id || '', api.deleteAccount, api.me,
          (e) => ({ signedOut: e instanceof ApiError && e.status === 401, noAnswer: !(e instanceof ApiError) || e.status === 0 }));
        if (r === 'failed') { Alert.alert(t('delete_account'), t('delete_failed')); return; }
        Alert.alert(t('delete_account'), t(r === 'done' ? 'delete_done' : 'err_signed_out'));
        await signOut();
      } },
    ]);
  };

  return (
    // Onboarding has the text fields of this tab; the shared container keeps them above the keyboard.
    <KeyboardSafeScroll topKey={me?.needsOnboarding ? onbStep : me?.profile ? 'home' : 'guest'} style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 120 }}>
      {me?.profile && !me.needsOnboarding ? <ChainEntry key={me.user.id} /> : null}
      {body}
      {loading || me?.needsOnboarding ? null : <FeedbackEntry />}
      {/* Audit 2026-12-17 (store review risk): a signed in account that has not finished its profile can still delete
          the account, sign out and read the privacy and terms pages; before, all of it was hidden until the profile. */}
      {me?.needsOnboarding && !offline ? (
        <View style={{ gap: 8, marginTop: 24 }}>
          <Button label={t('sign_out')} ghost onPress={async () => { await signOut(); refresh(); }} />
          <Button label={t('delete_account')} ghost onPress={confirmDelete} />
        </View>
      ) : null}
      <LegalLinks />
      <Sheet visible={settings} title={t('settings')} onClose={() => closeSettings()}
        onDismissed={() => { const n = next.current; next.current = null; n?.(); }} actions={[
        { label: t('edit_profile'), tone: 'primary', onPress: () => closeSettings(() => router.push('/edit-profile')) },
        ...(Platform.OS !== 'web' ? [{ label: reminder ? t('reminder_off') : t('reminder_turn_on'), onPress: () => closeSettings(() => { (reminder ? turnOffReminder() : turnOnReminder()).catch(() => {}); }) }] : []),
        ...(showNews ? [{ label: raceNews ? t('race_news_label_on') : t('race_news_label_off'), onPress: () => closeSettings(() => (raceNews ? stopNews() : setNewsCard(true))) }] : []),
        { label: `${t('appearance')}: ${t(theme.pref === 'light' ? 'theme_light' : theme.pref === 'dark' ? 'theme_dark' : 'theme_system')}`, onPress: () => closeSettings(() => setThemeSheet(true)) },
        { label: t('sign_out'), onPress: () => closeSettings(async () => { await signOut(); refresh(); }) },
        { label: t('delete_account'), tone: 'danger', onPress: () => closeSettings(confirmDelete) },
        { label: t('cancel'), onPress: () => closeSettings() },
      ]} />
      <Sheet visible={newsCard} title={t('race_news')} text={t('race_news_card_p')} onClose={() => closeNewsCard()}
        onDismissed={() => { const n = newsNext.current; newsNext.current = null; n?.(); }} actions={[
        { label: t('race_news_turn_on'), tone: 'primary', onPress: () => closeNewsCard(startNews) },
        { label: t('race_news_not_now'), onPress: () => closeNewsCard() },
      ]} />
      <Sheet visible={themeSheet} title={t('appearance')} onClose={() => setThemeSheet(false)} actions={(['system', 'light', 'dark'] as const).map((k) => ({
        label: `${theme.pref === k ? '✓  ' : ''}${t(k === 'light' ? 'theme_light' : k === 'dark' ? 'theme_dark' : 'theme_system')}`,
        tone: theme.pref === k ? 'primary' as const : undefined,
        onPress: () => pickTheme(k),
      }))} />
    </KeyboardSafeScroll>
  );
}

// ------------------------------------------------------------------ chain race entry
// Shown only while the race is on: the API answers 404 on /v1/me/chain when it is switched off.
function ChainEntry() {
  // The last good card stays when the network fails (marked offline, it still opens the offline chain view); it goes
  // away only when the race is off (404) or the account cannot see it (Mac mini test 2026-12-08).
  const [state, setState] = useState<CardState>(null);
  // One line when something changed since the chain screen was last opened (lib/chain-intro, tested).
  const [note, setNote] = useState<string | null>(null);
  const answered = useRef(false); // once the API answered, the saved copy is never put back
  // The last read did not reach the server (no network, 5xx), with or without a card on screen: the card is read
  // again when the account or the network comes back, or the app comes to the front (Mac mini test 3, lib/reconnect).
  const failed = useRef(false);
  const busy = useRef(false); // a read is on the way: reconnect events do not start another one
  useEffect(() => {
    getBig(CHAIN_CARD).then((x) => {
      let saved: CardState = null;
      try { const o = x ? JSON.parse(x) : null; if (o && typeof o === 'object' && 'live' in o) saved = { live: typeof o.live === 'number' ? o.live : null, name: typeof o.name === 'string' ? o.name : null }; } catch {}
      // A read that already failed marks the saved copy offline, so it is read again on reconnect.
      if (saved && !answered.current) setState((s) => s || (failed.current ? { ...saved, offline: true } : saved));
    }).catch(() => {});
  }, []);
  // Each read has a number; only the latest one may change the card (focus, reconnect and foreground can overlap).
  const reads = useRef(0);
  const load = useCallback(() => {
    const gen = chainMem.gen, my = ++reads.current;
    const stale = () => gen !== chainMem.gen || my !== reads.current; // signed out meanwhile, or a newer read
    busy.current = true;
    api.myChain().then((r) => {
      if (stale()) return;
      answered.current = true; failed.current = false;
      const next = nextCard(null, { ok: true, live: r.chain?.live ?? null, name: r.chain?.name ?? null });
      setState(next); setBig(CHAIN_CARD, JSON.stringify(next));
      const input = noteInputFrom(r);
      if (!input) { setNote(null); return; }
      getLocal(NOTE_KEY).then((raw) => {
        if (stale()) return;
        const prev = readSnapshot(raw), now = Date.now();
        if (!prev) setLocal(NOTE_KEY, JSON.stringify(seenSnapshot(null, input, now)));
        const n = chainNote(prev, input, now);
        setNote(n ? fillText(t(n.key), { ...n.vars, n: groupNum(n.vars.n, lang), ...('m' in n.vars ? { m: groupNum(n.vars.m, lang), dat: trDative(n.vars.m) } : {}) }, lang) : null);
      });
    }).catch((e) => {
      if (stale()) return;
      const status = e instanceof ApiError ? e.status : undefined;
      const gone = status === 404 || status === 403 || status === 401;
      if (gone) { answered.current = true; setBig(CHAIN_CARD, null); setNote(null); }
      failed.current = !gone;
      setState((prev) => nextCard(prev, { ok: false, status: gone ? status : undefined }));
    }).finally(() => { if (my === reads.current) busy.current = false; });
  }, []);
  useFocusEffect(load);
  // "You are offline" on the card goes away by itself (Mac mini test 3): the card is read again when the account
  // answers again, when the network comes back and when the app comes back to the front (lib/reconnect, tested).
  // The first read after a reconnect can still fail (no new network event follows), so it is tried again a few
  // seconds later while it keeps failing, as the account is (lib/use-me).
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const retry = useCallback(() => {
    timers.current.forEach(clearTimeout);
    if (!busy.current) load();
    timers.current = RECONNECT_RETRY_MS.map((ms) => setTimeout(() => { if (failed.current && !busy.current) load(); }, ms));
  }, [load]);
  useEffect(() => { const all = timers; return () => all.current.forEach(clearTimeout); }, []);
  const { offline: meOffline } = useMe();
  const wasOffline = useRef(meOffline);
  useEffect(() => {
    const back = cameBack(wasOffline.current, meOffline);
    wasOffline.current = meOffline;
    if (back && rereadChainCard({ event: 'me_online', lastFailed: failed.current })) retry();
  }, [meOffline, retry]);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let net: { remove: () => void } | null = null;
    try { net = Network.addNetworkStateListener((n) => { if (rereadChainCard({ event: 'network', lastFailed: failed.current, net: n })) retry(); }); } catch { /* no listener */ }
    const app = AppState.addEventListener('change', (a) => { if (a === 'active' && rereadChainCard({ event: 'foreground', lastFailed: failed.current })) retry(); });
    return () => { net?.remove(); app.remove(); };
  }, [retry]);
  if (!state) return null;
  const entryP = fillText(t('z_entry_p'), {}, lang);
  return (
    <Pressable onPress={() => router.push('/chain')} accessibilityRole="button" accessibilityLabel={`${state.name || t('z_entry')}. ${state.live !== null ? `${groupNum(state.live, lang)} ${tn('z_live_links', state.live).replace(/[, ]+$/, '')}` : entryP}${note && !state.offline ? `. ${note}` : ''}`} style={({ pressed }) => [chainStyles.card, pressed && { opacity: 0.85 }]}>
      <View style={{ flex: 1 }}>
        <Text style={chainStyles.title}>{upper(state.name || t('z_entry'), lang)}</Text>
        <Text style={chainStyles.sub}>{state.live !== null ? `${groupNum(state.live, lang)} ${tn('z_live_links', state.live).replace(/[, ]+$/, '')}` : entryP}</Text>
        {state.offline ? <Text style={[chainStyles.sub, { color: '#FFD60A' }]}>{t('z_offline_t')}</Text> : note ? <Text style={chainStyles.note}>{note}</Text> : null}
      </View>
      <Icon name="chevrons" size={22} color="#FFD60A" />
    </Pressable>
  );
}
// Fixed navy card in both themes (colors B, docs/RENKLER.md).
const chainStyles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#0B1B3A', borderRadius: 14, padding: 16, marginBottom: 16, minHeight: 64 },
  title: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', letterSpacing: 0.5 },
  sub: { color: '#B6C2D9', fontSize: 13, marginTop: 2 },
  note: { color: '#FFD60A', fontSize: 13, fontWeight: '600', marginTop: 6 },
});

// ------------------------------------------------------------------ header shared by both profiles
function Header({ name, handle, avatar, sub, onSettings }: { name: string; handle: string; avatar: string | null; sub: string; onSettings: () => void }) {
  return (
    <View style={styles.header}>
      <Avatar uri={avatar} mono={name} size={64} radius={18} />
      <View style={{ flex: 1 }}>
        <Text style={styles.h1} numberOfLines={1}>{name}</Text>
        <Text style={styles.text} numberOfLines={1}>@{handle}  ·  {sub}</Text>
      </View>
      <Bell />
      <Pressable onPress={onSettings} style={styles.gear} accessibilityRole="button" accessibilityLabel={t('settings')} hitSlop={6}>
        <Icon name="more" size={20} color={C.text} />
      </Pressable>
    </View>
  );
}

// Bell: opens Activity. The dot shows when a result or a new promo from a followed creator arrived since the last visit.
function Bell() {
  const [dot, setDot] = useState(false);
  useFocusEffect(useCallback(() => {
    let alive = true;
    Promise.all([api.activity(), getLocal(ACTIVITY_SEEN)]).then(([r, seen]) => {
      const newest = r.items.find((i) => i.kind === 'result' || i.kind === 'new_promo')?.at;
      if (alive) setDot(!!newest && (!seen || newest > seen));
    }).catch(() => {});
    return () => { alive = false; };
  }, []));
  return (
    <Pressable onPress={() => router.push('/activity')} style={styles.gear} accessibilityRole="button" accessibilityLabel={dot ? `${t('activity')}, ${t('act_new')}` : t('activity')} hitSlop={6}>
      <Icon name="bell" size={20} color={C.text} />
      {dot ? <View style={styles.bellDot} /> : null}
    </Pressable>
  );
}

// A read that failed: say so with a way to try again, never zeros or an endless spinner (review 2026-12-22).
function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={{ gap: 10 }} accessibilityLiveRegion="polite">
      <Text style={styles.text}>{t('net_err_p')}</Text>
      <Button label={t('retry')} ghost onPress={onRetry} />
    </View>
  );
}

// ------------------------------------------------------------------ scout
function ScoutHome({ onSettings }: { onSettings: () => void }) {
  const { me } = useMe();
  const p = me!.profile!;
  const { width } = useWindowDimensions();
  const [data, setData] = useState<ScoutSummary | null>(null);
  const [tab, setTab] = useState<'open' | 'saved' | 'following' | 'gifts'>('open');
  const [wallet, setWallet] = useState<WalletItem[] | null>(null);
  const [walletFailed, setWalletFailed] = useState(false);
  const loadWallet = useCallback(() => { setWalletFailed(false); api.myPerks().then((r) => setWallet(r.wallet)).catch(() => setWalletFailed(true)); }, []);
  const [failed, setFailed] = useState(false);
  const loadScout = useCallback(() => { setFailed(false); api.scout().then(setData).catch(() => setFailed(true)); }, []);
  useFocusEffect(useCallback(() => {
    loadScout();
    loadWallet();
  }, [loadScout, loadWallet]));
  // Calls made before sign in reach the account a moment after this page opened: read the numbers again then.
  useEffect(() => onGuestSync(() => { api.scout().then(setData).catch(() => {}); }), []);

  const progress = data ? levelProgress(data.score, data.level, data.nextLevelAt) : 0;
  const tileW = (width - 32 - 16) / 3;
  return (
    <View style={{ gap: 16 }}>
      {/* Mac test 1.2.0, Y1: the scout's own photo (from /v1/me) was never passed, so the tab kept the letter. */}
      <Header name={p.name} handle={p.handle} avatar={p.avatar ?? null} sub={t('scout')} onSettings={onSettings} />
      <View style={styles.scoreCard}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <View>
            <Text style={styles.label}>{t('scout_score')}</Text>
            <Text style={styles.score}>{data?.score ?? '-'}</Text>
          </View>
          <Text style={styles.levelChip}>{t('level')} {data?.level ?? '-'}</Text>
        </View>
        <View style={styles.bar}><View style={[styles.barFill, { width: `${Math.round(progress * 100)}%` }]} /></View>
        <Text style={styles.small}>{data ? fmt(t('to_next'), { n: Math.max(0, data.nextLevelAt - data.score), l: data.level + 1 }) : ' '}</Text>
        <Text style={styles.small}>{t('score_note')}</Text>
        {data?.streak ? (
          <View style={styles.streak} accessible accessibilityLabel={`${fmt(tn('streak_weeks', data.streak.weeks), { n: data.streak.weeks })}. ${fmt(t('streak_week'), { n: Math.min(data.streak.daysThisWeek, data.streak.daysNeeded), m: data.streak.daysNeeded })}`}>
            <Text style={styles.streakText}>{fmt(tn('streak_weeks', data.streak.weeks), { n: data.streak.weeks })}{data.streak.freezes ? `  ·  ${fmt(t('streak_freezes'), { n: data.streak.freezes })}` : ''}</Text>
            <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
              {Array.from({ length: data.streak.daysNeeded }, (_, i) => <View key={i} style={[styles.streakDot, i < data.streak!.daysThisWeek && styles.streakDotOn]} />)}
              <Text style={styles.small}>  {fmt(t('streak_week'), { n: Math.min(data.streak.daysThisWeek, data.streak.daysNeeded), m: data.streak.daysNeeded })}</Text>
            </View>
          </View>
        ) : null}
        <View style={styles.statRow}>
          <Stat n={data?.open.length ?? '-'} label={t('open_calls')} />
          <Stat n={data?.right ?? '-'} label={t('right_calls')} />
          <Stat n={data?.calledIt ?? '-'} label={t('called_it')} />
        </View>
      </View>

      <View style={styles.segment} accessibilityRole="tablist">
        {(['open', 'saved', 'following', 'gifts'] as const).map((k) => (
          <Pressable key={k} onPress={() => setTab(k)} style={[styles.segBtn, tab === k && styles.segOn]} accessibilityRole="tab" accessibilityState={{ selected: tab === k }}>
            <Text style={[styles.segText, tab === k && { color: C.bg }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{t(k === 'open' ? 'tab_calls' : k === 'saved' ? 'tab_saved' : k === 'gifts' ? 'tab_gifts' : 'tab_following')}</Text>
          </Pressable>
        ))}
      </View>

      {!data && failed ? <LoadFailed onRetry={() => { loadScout(); loadWallet(); }} /> : !data ? <ActivityIndicator color={C.accent} /> : tab === 'open' ? (<>
        {data.results.length ? <Text style={styles.h2}>{t('tab_results')}{data.accuracy != null ? `  ·  ${t('accuracy')} ${data.accuracy}%` : ''}</Text> : null}
        {data.results.map((o) => (
          <Pressable key={'r' + o.promo.id} onPress={() => router.push({ pathname: '/play/[handle]', params: { handle: o.promo.creator.handle, start: o.promo.slug } })} style={[styles.callRow, o.outcome === 'correct' && { borderColor: C.lime }]} accessibilityRole="button">
            {o.promo.video.poster ? <Image source={{ uri: o.promo.video.poster }} style={styles.callThumb} contentFit="cover" /> : <View style={styles.callThumb} />}
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle} numberOfLines={1}>{o.promo.title}</Text>
              <Text style={styles.small} numberOfLines={1}>{t(o.choice)}</Text>
              <Text style={[styles.small, o.outcome === 'correct' && { color: C.accent, fontWeight: '700' }]} numberOfLines={2}>
                {outcomeText(o.outcome, o.points, o.resolvedAt || '', undefined)}
              </Text>
            </View>
          </Pressable>
        ))}
        {data.results.length && data.open.length ? <Text style={styles.h2}>{t('open_calls')}</Text> : null}
        {data.open.length ? data.open.map((o) => (
          <Pressable key={o.promo.id} onPress={() => router.push({ pathname: '/play/[handle]', params: { handle: o.promo.creator.handle, start: o.promo.slug } })} style={styles.callRow} accessibilityRole="button">
            {o.promo.video.poster ? <Image source={{ uri: o.promo.video.poster }} style={styles.callThumb} contentFit="cover" /> : <View style={styles.callThumb} />}
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle} numberOfLines={1}>{o.promo.title}</Text>
              <Text style={styles.small} numberOfLines={1}>{o.promo.creator.name}</Text>
              <Text style={[styles.small, { color: o.choice === 'will_blow_up' ? C.accent : C.text2 }]}>{t(o.choice)}  ·  {outcomeText('pending', 0, o.resolvesAt, o.finalBy) || `${t('result_on')} ${shortDate(o.resolvesAt)}`}</Text>
            </View>
          </Pressable>
        )) : data.results.length ? null : <Empty text={t('no_open_calls')} />}
      </>) : tab === 'gifts' ? (
        walletFailed && !wallet?.length ? <LoadFailed onRetry={loadWallet} /> : !wallet ? <ActivityIndicator color={C.accent} /> : wallet.length ? (<>
          {/* The list is from an earlier read: a code taken since then is missing until a new read works. */}
          {walletFailed ? <LoadFailed onRetry={loadWallet} /> : null}
          {wallet.map((w) => <WalletRow key={w.id} item={w} />)}
        </>) : <Empty text={t('no_gifts')} />
      ) : tab === 'saved' ? (
        data.saved.length ? (
          <View style={styles.grid}>
            {data.saved.map((pr) => (
              <Pressable key={pr.id} onPress={() => router.push({ pathname: '/play/[handle]', params: { handle: pr.creator.handle, start: pr.slug } })} style={[styles.tile, { width: tileW, height: tileW * 16 / 9 }]} accessibilityRole="button" accessibilityLabel={pr.title}>
                {pr.video.poster ? <Image source={{ uri: pr.video.poster }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
              </Pressable>
            ))}
          </View>
        ) : <Empty text={t('no_saved')} />
      ) : (
        data.following.length ? data.following.map((f) => (
          <Link key={f.handle} href={`/creator/${f.handle}`} asChild>
            <Pressable style={styles.followRow} accessibilityRole="link">
              <Avatar uri={f.avatar} mono={f.mono} size={44} radius={12} />
              <Text style={styles.rowTitle}>{f.name}</Text>
            </Pressable>
          </Link>
        )) : <Empty text={t('no_following')} />
      )}
    </View>
  );
}

function WalletRow({ item }: { item: WalletItem }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => { if (!item.code) return; await Clipboard.setStringAsync(item.code); setCopied(true); setTimeout(() => setCopied(false), 1800); };
  const ended = item.status !== 'active' || new Date(item.endsAt) < new Date();
  return (
    <View style={[styles.callRow, { alignItems: 'flex-start' }]}>
      <Avatar uri={item.creator.avatar} mono={item.creator.name} size={44} radius={12} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.small}>{item.creator.name}</Text>
        <Text style={styles.rowTitle}>{item.title}</Text>
        {item.code ? (
          <Pressable onPress={copy} style={styles.walletCode} accessibilityRole="button" accessibilityLabel={`${t('your_code')} ${item.code}. ${t('copy')}`}>
            <Text style={styles.walletCodeText} selectable>{item.code}</Text>
            <Text style={{ color: C.accent, fontWeight: '700' }}>{copied ? t('copied') : t('copy')}</Text>
          </Pressable>
        ) : null}
        <Text style={styles.small}>{ended ? t('gift_none') : fmt(t('gift_ends'), { date: shortDate(item.endsAt) })}</Text>
        {item.redeemUrl && !ended ? <Pressable onPress={() => openExternal(item.redeemUrl)} accessibilityRole="link" hitSlop={8}><Text style={{ color: C.accent, fontWeight: '700' }}>{t('open_link')} ›</Text></Pressable> : null}
      </View>
    </View>
  );
}

// ------------------------------------------------------------------ creator studio
function CreatorHome({ onSettings }: { onSettings: () => void }) {
  const { me } = useMe();
  const p = me!.profile!;
  const { width } = useWindowDimensions();
  const [data, setData] = useState<Studio | null>(null);
  const [range, setRange] = useState<'d7' | 'd28'>('d7');
  const [gift, setGift] = useState<(Perk & { claims: number }) | null | undefined>(undefined);
  const [uploads, setUploads] = useState<{ quota: UploadQuota; promos: MyPromo[] } | null>(null);
  const loadUploads = useCallback(() => { api.myPromos().then(setUploads).catch(() => {}); }, []);
  // "Offer a gift" only after a good read: a new gift ends the running one, so a failed read must not look like "none".
  const [giftFailed, setGiftFailed] = useState(false);
  const loadGift = useCallback(() => {
    setGiftFailed(false);
    api.myPerks().then((r) => setGift(r.own.find((k) => k.status === 'active' && new Date(k.endsAt) > new Date()) || null)).catch(() => setGiftFailed(true));
  }, []);
  useFocusEffect(useCallback(() => { api.studio().then(setData).catch(() => {}); loadGift(); loadUploads(); }, [loadGift, loadUploads]));
  const endGift = () => {
    if (!gift) return;
    Alert.alert(t('perk_end'), gift.title, [
      { text: t('cancel'), style: 'cancel' },
      { text: t('perk_end'), style: 'destructive', onPress: () => { api.endPerk(gift.id).then(loadGift).catch(() => Alert.alert(t('error'))); } },
    ]);
  };

  const steps: [boolean, Parameters<typeof t>[0], () => void][] = data ? [
    [data.checklist.logo, 'setup_logo', () => router.push('/edit-profile')],
    [data.checklist.banner, 'setup_banner', () => router.push('/edit-profile')],
    [data.checklist.bio, 'setup_bio', () => router.push('/edit-profile')],
    [data.checklist.links, 'setup_links', () => router.push('/edit-profile')],
    [data.checklist.promo || !!uploads?.promos.length, 'setup_promo', () => router.push('/upload')],
  ] : [];
  const doneCount = steps.filter(([d]) => d).length;
  const s = data?.stats[range];
  const tileW = (width - 32 - 16) / 3;
  const cat = CATEGORIES.find((c) => c.id === data?.profile.category);

  return (
    <View style={{ gap: 16 }}>
      {data?.profile.banner ? <Image source={{ uri: data.profile.banner }} style={styles.banner} contentFit="cover" /> : null}
      <Header name={p.name} handle={p.handle} avatar={data?.profile.avatar ?? null} sub={cat ? t(cat.label) : t('creator')} onSettings={onSettings} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Button label={t('edit_profile')} onPress={() => router.push('/edit-profile')} /></View>
        <View style={{ flex: 1 }}><Button label={t('view_page')} ghost onPress={() => router.push(`/creator/${p.handle}`)} /></View>
      </View>
      {data ? (
        // Same totals scouts see on the public page: followers, saves and calls (never the Will blow up split).
        <View style={styles.totals}>
          {([[data.profile.followers, 'stat_followers'], [data.stats.saves, 'stat_saves'], [data.calls.total, 'stat_calls']] as const).map(([n, k]) => (
            <View key={k} style={styles.total} accessible accessibilityLabel={`${n} ${t(k)}`}>
              <Text style={styles.totalN} maxFontSizeMultiplier={1.3}>{compact(n)}</Text>
              <Text style={styles.statL} numberOfLines={1} maxFontSizeMultiplier={1.3}>{t(k)}</Text>
              {k === 'stat_followers' && data.stats.d7.follows ? <Text style={styles.delta}>{t('this_week_plus').replace('{n}', String(data.stats.d7.follows))}</Text> : null}
            </View>
          ))}
        </View>
      ) : null}

      {data && doneCount < steps.length ? (
        <View style={styles.card}>
          <Text style={styles.h2}>{t('setup_t')}  ·  {doneCount}/{steps.length}</Text>
          <View style={styles.bar}><View style={[styles.barFill, { width: `${Math.round((100 * doneCount) / steps.length)}%` }]} /></View>
          {steps.map(([done, label, go]) => (
            <Pressable key={label} onPress={done ? undefined : go} style={styles.checkRow} accessibilityRole="button" accessibilityState={{ checked: done }}>
              <View style={[styles.checkDot, done && { backgroundColor: C.lime, borderColor: C.lime }]}>{done ? <Text style={{ color: C.ink, fontWeight: '800' }}>✓</Text> : null}</View>
              <Text style={[styles.text, done && { color: C.muted, textDecorationLine: 'line-through' }]}>{t(label)}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <View style={styles.card}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={styles.h2}>{t('stats_t')}</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Pill label={t('last7')} active={range === 'd7'} onPress={() => setRange('d7')} />
            <Pill label={t('last28')} active={range === 'd28'} onPress={() => setRange('d28')} />
          </View>
        </View>
        {!data ? <ActivityIndicator color={C.accent} /> : !data.stats.d28.views && !data.promos.length ? (
          <Text style={styles.text}>{t('stats_zero')}</Text>
        ) : (
          <>
            <View style={styles.statGrid}>
              <Stat n={s?.views ?? 0} label={t('st_views')} />
              <Stat n={`${s?.completion ?? 0}%`} label={t('st_completion')} />
              <Stat n={s?.avgSeconds ?? 0} label={t('st_avg')} />
              <Stat n={s?.clicks ?? 0} label={t('st_clicks')} />
              <Stat n={`${s?.ctr ?? 0}%`} label={t('st_ctr')} />
              <Stat n={s?.saves ?? 0} label={t('st_saves')} />
              <Stat n={s?.follows ?? 0} label={t('st_follows')} />
              <Stat n={s?.linkTaps ?? 0} label={t('st_link_taps')} />
            </View>
            <Text style={styles.small}>
              {data.calls.blowUpPct != null ? fmt(t('calls_split'), { p: data.calls.blowUpPct, n: data.calls.total }) : fmt(t('calls_wait'), { n: data.calls.total })}
            </Text>
          </>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.h2}>{gift ? t('perk_active') : t('perk_t')}</Text>
        {giftFailed && !gift ? <LoadFailed onRetry={loadGift} /> : gift === undefined ? <ActivityIndicator color={C.accent} /> : gift ? (
          <>
            <Text style={styles.rowTitle}>{gift.title}</Text>
            <Text style={styles.small}>
              {fmt(t('perk_claims'), { n: gift.claims })}  ·  {fmt(t('gift_ends'), { date: shortDate(gift.endsAt) })}
              {gift.stockLeft != null ? `  ·  ${fmt(t('gift_left'), { n: gift.stockLeft })}` : ''}
            </Text>
            <Button label={t('perk_end')} ghost onPress={endGift} />
          </>
        ) : (
          <>
            <Text style={styles.text}>{t('perk_p')}</Text>
            <Button label={t('perk_t')} onPress={() => router.push('/perk')} />
          </>
        )}
      </View>

      <View style={styles.card}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={styles.h2}>{t('my_uploads')}</Text>
          {uploads ? <Text style={styles.small}>{fmt(t('up_left'), { n: uploads.quota.left, limit: uploads.quota.limit })}</Text> : null}
        </View>
        <Button label={t('up_new')} onPress={() => router.push('/upload')} disabled={!!uploads && uploads.quota.left <= 0} />
        {uploads?.promos.filter((u) => u.status !== 'live').map((u) => (
          <View key={u.id} style={styles.upRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.rowTitle} numberOfLines={1}>{u.title}</Text>
              <Text style={[styles.small, { color: u.status === 'rejected' ? C.danger : u.status === 'in_review' ? C.accent : C.muted }]}>{t(`st_${u.status}` as Parameters<typeof t>[0])}</Text>
              {u.status === 'rejected' && u.rejectionNote ? <Text style={styles.small}>{u.rejectionNote}</Text> : null}
            </View>
            {u.canFix ? <Pill label={t('up_fix')} onPress={() => router.push({ pathname: '/upload', params: { fix: u.id } })} /> : null}
            {u.status !== 'in_review' ? <Pill label={t('up_delete')} onPress={() => Alert.alert(t('up_delete_q'), u.title, [
              { text: t('cancel'), style: 'cancel' },
              { text: t('up_delete'), style: 'destructive', onPress: () => { api.deletePromo(u.id).then(loadUploads).catch(() => Alert.alert(t('error'))); } },
            ])} /> : null}
          </View>
        ))}
      </View>

      {data?.promos.length ? (
        <>
          <Text style={styles.h2}>{t('your_promos')}</Text>
          <View style={styles.grid}>
            {data.promos.map((pr) => (
              <Pressable key={pr.id} onPress={() => router.push({ pathname: '/play/[handle]', params: { handle: pr.creator.handle, start: pr.slug } })} style={[styles.tile, { width: tileW, height: tileW * 16 / 9 }]} accessibilityRole="button" accessibilityLabel={pr.title}>
                {pr.video.poster ? <Image source={{ uri: pr.video.poster }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}

function Stat({ n, label }: { n: number | string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statN}>{n}</Text>
      <Text style={styles.statL} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>{label}</Text>
    </View>
  );
}
function Empty({ text }: { text: string }) {
  return <View style={styles.empty}><Text style={[styles.text, { textAlign: 'center' }]}>{text}</Text></View>;
}

// ------------------------------------------------------------------ onboarding: type, then details


const styles = themed(() => ({
  upRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.line },
  card: { backgroundColor: C.surface, borderRadius: 18, padding: 18, gap: 10, borderWidth: 1, borderColor: C.line },
  h1: { color: C.text, fontSize: 24, ...F.display },
  h2: { color: C.text, fontSize: 16, ...F.display },
  text: { color: C.text2, fontSize: 14, lineHeight: 21 },
  small: { color: C.muted, fontSize: 13, lineHeight: 18 },
  label: { color: C.text2, fontSize: 13, fontWeight: '600' },
  input: { backgroundColor: C.surface, color: C.text, fontSize: 15, borderRadius: 12, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, paddingVertical: 12 },
  dateField: { flex: 1, minWidth: 0 },
  dateBox: { alignSelf: 'flex-start', backgroundColor: C.surface, borderRadius: 12, padding: 6 },
  check: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingVertical: 4 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: C.muted, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  gear: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  banner: { height: 120, borderRadius: 16, marginBottom: -4 },
  scoreCard: { backgroundColor: C.surface, borderRadius: 20, padding: 18, gap: 6, borderWidth: 1, borderColor: 'rgba(255,214,10,0.25)' },
  score: { color: C.accent, fontSize: 40, ...F.display },
  levelChip: { color: C.text, backgroundColor: C.surface2, borderWidth: 1, borderColor: C.line, fontWeight: '800', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99, overflow: 'hidden', marginBottom: 10 },
  bar: { height: 6, borderRadius: 3, backgroundColor: C.line, overflow: 'hidden', marginVertical: 4 },
  barFill: { height: 6, borderRadius: 3, backgroundColor: C.lime },
  statRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  bellDot: { position: 'absolute', top: 9, right: 9, width: 9, height: 9, borderRadius: 5, backgroundColor: C.pink, borderWidth: 1.5, borderColor: C.bg },
  delta: { color: C.accent, fontSize: 11, fontWeight: '700' },
  totals: { flexDirection: 'row', paddingVertical: 12, borderRadius: 14, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  total: { flex: 1, alignItems: 'center', gap: 2 },
  totalN: { color: C.text, fontSize: 18, ...F.display },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { flexGrow: 1, flexBasis: '30%', backgroundColor: C.surface2, borderRadius: 14, padding: 12, gap: 2 },
  statN: { color: C.text, fontSize: 20, ...F.display },
  statL: { color: C.muted, fontSize: 12 },
  streak: { marginTop: 4, gap: 6 },
  streakText: { color: C.text, fontSize: 13, fontWeight: '700' },
  streakDot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.5, borderColor: C.muted },
  streakDotOn: { backgroundColor: C.lime, borderColor: C.lime },
  walletCode: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.lime, borderRadius: 10, paddingHorizontal: 12, minHeight: 44, marginTop: 4 },
  walletCodeText: { color: C.text, fontSize: 15, fontWeight: '800', letterSpacing: 1.5 },
  segment: { flexDirection: 'row', backgroundColor: C.surface, borderRadius: 14, padding: 4, gap: 4 },
  // Each tab is as wide as its word, then the row shares what is left, so long words (Pronósticos, Gespeichert)
  // never break or get cut (Mac mini test 2026-12-08, bug 8).
  segBtn: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minHeight: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  typeIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,214,10,0.12)', alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: C.text },
  segText: { color: C.text2, fontWeight: '700', fontSize: 13, textAlign: 'center' },
  callRow: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: C.surface, borderRadius: 14, padding: 10, borderWidth: 1, borderColor: 'transparent' },
  callThumb: { width: 54, height: 72, borderRadius: 10, backgroundColor: C.surface2 },
  rowTitle: { color: C.text, fontSize: 14, fontWeight: '700' },
  followRow: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 6, minHeight: 48 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { borderRadius: 12, overflow: 'hidden', backgroundColor: C.surface },
  empty: { padding: 24, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', borderColor: C.line },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  checkDot: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: C.muted, alignItems: 'center', justifyContent: 'center' },
}));
