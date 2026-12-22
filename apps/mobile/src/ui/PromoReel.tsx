// One full screen promo in the vertical feed. Plays only while it is the active item.
// PromoVote's own layout: a bottom call bar (Not for me / Will blow up) that turns into a call ticket after
// voting; save, share and the menu (report, block) stay on the right. UI 1.2 (design PV-3): right after a call the bar
// becomes a card with the choice, the real result date from the API, the crowd split (only from 5 calls) and "Next";
// a call that failed to save shows a retry, never a confirmation (lib/call-card, tested).
import { useEventListener } from 'expo';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { Link, router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { AccessibilityInfo, ActivityIndicator, Platform, Pressable, Share, StyleSheet, View } from 'react-native';
import { Text } from '@/ui/Text';

import { openExternal } from '@/lib/links';
import { api, ApiError, type Call, type Promo } from '@/lib/api';
import { call as readCall } from '@/lib/api-parse';
import { askToKeepCalls, asMember, asScout, isGuestNow } from '@/lib/gate';
import { markKeepPending } from '@/lib/chain-intro';
import { addGuestCall, guestCallCount, GUEST_FREE_CALLS } from '@/lib/guest-calls';
import { barMode, sameCallPct, ticketLines } from '@/lib/call-card';
import { fillText } from '@/lib/chain-text';
import { compact } from '@/lib/format';
import { lang, outcomeText, t, tn } from '@/lib/i18n';
import { useMe } from '@/lib/use-me';
import { showCallHint } from '@/lib/call-hint';
import { FONT_600 } from '@/lib/fonts';
import { D, F } from '@/lib/theme';
import { setBlocked, setCall, setFollowing, setSaved, useViewerState } from '@/lib/viewer-state';
import { Avatar } from './Avatar';
import { Icon, type IconName } from './Icon';
import { PerkSheet } from './PerkSheet';
import { ReportMenu } from './ReportMenu';
import { ctaLabel, ctaVisible } from '@/lib/categories';
import { Fade } from './Fade';

const tap = () => { if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); };
const shortDate = (iso: string) => new Date(iso).toLocaleDateString(lang, { day: 'numeric', month: 'short' });
const longDate = (iso: string) => new Date(iso).toLocaleDateString(lang, { day: 'numeric', month: 'long' });
const pctText = (n: number) => { try { return new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 0 }).format(n / 100); } catch { return `${n}%`; } };

export function PromoReel({ promo, active, height, muted, onSeen, bottomInset = 0, onNext }: {
  promo: Promo; active: boolean; height: number; muted: boolean; onSeen: (id: string) => void; bottomInset?: number;
  /** "Next" on the post-call card; the card has no Next button without it. */
  onNext?: () => void;
}) {
  const vs = useViewerState();
  const call: Call | undefined = vs.calls[promo.id];
  const saved = vs.saves.includes(promo.id);
  // Save count (our likes): the server count, corrected for a save or unsave made on this screen.
  const [saveDelta, setSaveDelta] = useState(0);
  const saveCount = Math.max(0, (promo.saves || 0) + saveDelta);
  const { me } = useMe();
  const source = Platform.OS === 'web' ? promo.video.webm || promo.video.mp4 : promo.video.hls || promo.video.mp4;
  const player = useVideoPlayer(source ? { uri: source } : null, (p) => {
    p.loop = true; p.muted = true;
    p.timeUpdateEventInterval = 0.5; // timeUpdate never fires without this, and views would not be counted
  });
  const [paused, setPaused] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  // The call being saved, a call that failed to save (retry), and a call made here just now ('saved' on the server,
  // 'kept' on this phone for a guest). Leaving the reel folds the card back into the one line ticket.
  const [saving, setSaving] = useState<Call['choice'] | null>(null);
  const [failed, setFailed] = useState<Call['choice'] | null>(null);
  const [just, setJust] = useState<'saved' | 'kept' | null>(null);
  const [wasActive, setWasActive] = useState(active);
  if (active !== wasActive) { setWasActive(active); if (!active) { setJust(null); setFailed(null); } }
  // Height of the call bar or card: the creator info and the right rail sit above it.
  const [barH, setBarH] = useState(44);
  const [menu, setMenu] = useState(false);
  const [note, setNote] = useState('');
  const [gift, setGift] = useState(false);
  const watched = useRef(0);
  const reported = useRef(false);
  const finished = useRef(false);
  const lastTime = useRef(0);

  // expo-video players are configured by setting properties (see expo-video docs).
  // eslint-disable-next-line react-hooks/immutability
  useEffect(() => { player.muted = muted; }, [muted, player]);
  useEffect(() => {
    if (active && !paused) player.play(); else player.pause();
    if (!active) { watched.current = 0; reported.current = false; finished.current = false; lastTime.current = 0; }
  }, [active, paused, player]);

  // Loading and recovery (founder request 2026-10-09): a spinner while the active video is not playing yet, and a
  // reload after an error or a stall, so a slow network never looks like a frozen app.
  const [status, setStatus] = useState(player.status);
  const [playing, setPlaying] = useState(player.playing);
  const retries = useRef(0);
  useEventListener(player, 'statusChange', ({ status: st }) => setStatus(st));
  useEventListener(player, 'playingChange', ({ isPlaying }) => setPlaying(isPlaying));
  useEffect(() => {
    if (!active || paused || playing || !source) return;
    // Error: reload the source after 3 s. Stalled while ready (no progress): ask to play again after 6 s.
    const wait = status === 'error' ? 3000 : 6000;
    const id = setTimeout(() => {
      if (retries.current >= 4) return;
      retries.current += 1;
      if (status === 'error') player.replaceAsync({ uri: source }).then(() => player.play()).catch(() => {});
      else player.play();
    }, wait);
    return () => clearTimeout(id);
  }, [active, paused, playing, status, source, player]);
  useEffect(() => { if (playing) retries.current = 0; }, [playing]);
  const loading = active && !paused && !playing && !!source;
  // Shown only after 0.7 s, so a normal start never flashes a spinner.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(loading), loading ? 700 : 0);
    return () => clearTimeout(id);
  }, [loading]);

  // A view counts after 3 seconds on screen, once per promo per session. A second report marks the view as finished
  // when the video reaches its end (near the last half second, or it loops back to the start after playing most of
  // it). Before 2026-11-10 only the 3 s report was sent, so "finished" was always 0 in creator stats.
  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    if (!active) return;
    const dur = player.duration || 0;
    const looped = lastTime.current > 0 && currentTime + 1 < lastTime.current && dur > 0 && lastTime.current >= dur * 0.8;
    lastTime.current = currentTime;
    watched.current = Math.max(watched.current, currentTime);
    if (!reported.current && watched.current >= 3) {
      reported.current = true;
      onSeen(promo.id);
      api.view(promo.id, Math.floor(watched.current), false).catch(() => {});
    }
    if (reported.current && !finished.current && dur > 0 && (looped || currentTime >= dur - 0.6)) {
      finished.current = true;
      api.view(promo.id, Math.ceil(dur), true).catch(() => {});
    }
  });

  const flash = (msg: string) => { setNote(msg); AccessibilityInfo.announceForAccessibility(msg); setTimeout(() => setNote(''), 2600); };
  const c = promo.creator;
  // Android viewers get the Google Play button when the creator is on Play (the App Store link otherwise).
  const cta = Platform.OS === 'android' && promo.ctaAndroid ? promo.ctaAndroid : promo.cta;
  // iOS (route A after the 3.2.2(i) review, 2026-10-29): no store button on the reel. The store link lives one level
  // deeper on the creator page, like a link in bio; the reel is for watching and calling.
  const reelLink = Platform.OS !== 'ios' && !!cta?.url && ctaVisible(cta.kind, Platform.OS);

  // Guests get GUEST_FREE_CALLS calls without signing in; they are kept on the phone and saved at sign in.
  const guestVote = async (choice: Call['choice']) => {
    const n = await addGuestCall(promo.id, choice);
    api.event(n === 1 ? 'guest_first_call' : 'guest_call');
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    AccessibilityInfo.announceForAccessibility(t('called'));
    setJust('kept');
    if (n >= GUEST_FREE_CALLS) { markKeepPending(Date.now()); setTimeout(() => askToKeepCalls(), 900); }
  };
  const vote = (choice: Call['choice']) => {
    tap();
    if (isGuestNow() && (call || guestCallCount() < GUEST_FREE_CALLS)) { guestVote(choice).catch(() => flash(t('error'))); return; }
    asScout(async () => {
      if (busy) return;
      setBusy(true);
      setFailed(null);
      // No confirmation before the server saved the call: the buttons wait, then the card shows the real result date.
      setSaving(choice);
      const first = Object.keys(vs.calls).length === 0;
      try {
        const r = await api.vote(promo.id, choice);
        setCall(promo.id, r.call);
        setJust('saved');
        api.event(first ? 'first_call' : 'call');
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        AccessibilityInfo.announceForAccessibility(`${t('call_saved_t')}. ${t('result_on')} ${shortDate(r.call.resolvesAt)}`);
      } catch (e) {
        const was = e instanceof ApiError && e.code === 'already_voted' ? readCall((e.body as { call?: unknown } | undefined)?.call) : null;
        if (was) { setCall(promo.id, was); flash(t('already_called')); }
        else { setFailed(choice); AccessibilityInfo.announceForAccessibility(t('call_failed')); }
      } finally { setBusy(false); setSaving(null); }
    });
  };
  const toggleSave = () => {
    tap();
    asScout(async () => {
      const on = !saved;
      setSaved(promo.id, on);
      setSaveDelta((d) => d + (on ? 1 : -1));
      flash(on ? t('saved_toast') : t('unsaved_toast'));
      try { await api.save(promo.id, on); } catch { setSaved(promo.id, !on); setSaveDelta((d) => d - (on ? 1 : -1)); flash(t('error')); }
    });
  };
  const share = () => {
    tap();
    const url = `https://promovote.com/?v=${promo.slug}`;
    api.event('share');
    Share.share(Platform.OS === 'ios' ? { message: promo.title, url } : { message: `${promo.title} ${url}` }).catch((e) => console.warn('share_failed', e));
  };
  const openCta = () => {
    if (!cta?.url) return;
    tap();
    api.click(promo.id).catch(() => {});
    openExternal(cta.url);
  };
  // Ticket line: the result once the call resolved, otherwise the result date, rank and crowd split.
  const done = !!call?.outcome && call.outcome !== 'pending';
  const late = call ? outcomeText(call.outcome, call.points, call.resolvesAt, call.finalBy) : null;
  const sub = !call ? '' : late
    ? late
    : `${t('result_on')} ${shortDate(call.resolvesAt)}${call.split && call.split.total >= 5 ? `  ·  ${pctText(call.split.blowUpPct)} ${t('say_blow_up')}` : ''}`;
  // PV-3: "You are scout #N on this promo" as the main line, and from the next day, while the split is hidden, "N
  // scouts called after you" (lib/call-card ticketLines, tested). Read at render: the day changes, the call stays.
  const [now] = useState(() => Date.now());
  const extra = ticketLines(call, now);
  const scoutLine = extra.scout !== null ? fillText(t('call_scout_n'), { n: extra.scout }, lang) : '';
  const afterLine = extra.after !== null ? fillText(tn('call_after', extra.after), { n: extra.after }, lang) : '';
  const hint = showCallHint({ signedIn: !!me, callsMade: Object.keys(vs.calls).length, hasCallHere: !!call });
  // Its real height (2 lines, 3 on a small phone in a long language): the texts above move up by it, nothing is cut.
  const [hintH, setHintH] = useState(34);
  const mode = barMode({ hasCall: !!call, saving: !!saving, failed: !!failed, justCalled: !!just, resolved: done || !!late });
  const same = just === 'saved' ? sameCallPct(call) : null;
  // Short screens (iPhone SE): a tighter card, and the description waits until the card folds, so the creator block
  // never runs into the top overlay. Creator, Follow, title, Save and Share always stay.
  const short = height < 700;
  const hideDesc = mode === 'card' && short && !open;
  const cardLine = call ? fillText(t(just === 'kept' ? 'call_kept_p' : 'call_saved_p'), { choice: t(call.choice), date: longDate(call.resolvesAt) }, lang) : '';
  // Notify me at launch = follow the creator (followers hear about the launch). Tapping again does nothing.
  const following = vs.following.includes(c.handle);
  const notifyMe = () => {
    tap();
    if (following) return;
    asMember(async () => {
      setFollowing(c.handle, true);
      try { await api.follow(c.handle, true); flash(t('notify_toast')); } catch { setFollowing(c.handle, false); flash(t('error')); }
    });
  };
  // Follow from the reel: a pill next to the creator name, hidden once followed or on your own promos.
  // Following never earns points, badges or perks (CLAUDE.md).
  const canFollow = !following && me?.profile?.handle !== c.handle && cta?.kind !== 'notify';
  const follow = () => {
    tap();
    asMember(async () => {
      setFollowing(c.handle, true);
      try { await api.follow(c.handle, true); flash(t('following_toast').replace('{name}', c.name)); } catch { setFollowing(c.handle, false); flash(t('error')); }
    });
  };
  const showAndroidSoon = Platform.OS === 'android' && c.androidStatus === 'soon';
  const bottom = 14 + bottomInset;
  return (
    <View style={{ height, backgroundColor: '#000' }}>
      {/* The whole video always fits. Spare space shows a blurred, dimmed copy of the poster, like Reels and TikTok. */}
      {promo.video.poster ? (
        <>
          <Image source={{ uri: promo.video.poster }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={40} />
          <View style={[StyleSheet.absoluteFill, styles.dim]} />
          <Image source={{ uri: promo.video.poster }} style={StyleSheet.absoluteFill} contentFit="contain" />
        </>
      ) : null}
      <VideoView player={player} style={styles.video} contentFit="contain" nativeControls={false} surfaceType="textureView" />
      {/* The video area is also the reel summary for VoiceOver and TalkBack, with every action in the actions rotor. */}
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setPaused(!paused)} accessibilityRole="button"
        accessibilityLabel={`${c.name}. ${promo.title}.${call ? ` ${t('called')}: ${t(call.choice)}. ${sub}` : ''}`}
        accessibilityHint={paused ? t('play') : t('pause')}
        accessibilityActions={[
          { name: 'activate', label: paused ? t('play') : t('pause') },
          ...(!call ? [{ name: 'blow_up', label: t('will_blow_up') }, { name: 'not_for_me', label: t('not_for_me') }] : []),
          { name: 'save', label: saved ? t('saved') : t('save') },
          { name: 'share', label: t('share') },
          { name: 'creator', label: c.name },
          ...(reelLink && cta ? [{ name: 'cta', label: t(ctaLabel(cta.kind)) }] : []),
          { name: 'more', label: t('more_actions') },
        ]}
        onAccessibilityAction={(e) => {
          const a = e.nativeEvent.actionName;
          if (a === 'activate') setPaused(!paused);
          else if (a === 'blow_up') vote('will_blow_up');
          else if (a === 'not_for_me') vote('not_for_me');
          else if (a === 'save') toggleSave();
          else if (a === 'share') share();
          else if (a === 'creator') router.push(`/creator/${c.handle}`);
          else if (a === 'cta') openCta();
          else if (a === 'more') setMenu(true);
        }} />
      {paused ? <View style={styles.paused} pointerEvents="none"><Icon name="play" size={34} /></View> : null}
      {loading && slow ? <View style={styles.paused} pointerEvents="none" accessibilityLabel={t('loading')}><ActivityIndicator color="#fff" size="large" /></View> : null}

      <Fade colors={['rgba(6,6,10,0)', 'rgba(6,6,10,0.82)', 'rgba(6,6,10,0.96)']} locations={[0, 0.45, 1]} style={[styles.shade, open && styles.shadeOpen]} />

      <View style={[styles.info, { bottom: bottom + barH + 20 + (hint ? hintH + 4 : 0) }]} pointerEvents="box-none">
        <View style={styles.whoRow}>
          <Link href={`/creator/${c.handle}`} asChild>
            <Pressable style={styles.who} accessibilityRole="link" hitSlop={6}>
              <Avatar uri={c.avatar} mono={c.mono} size={40} />
              <View style={{ flexShrink: 1 }}>
                <Text maxFontSizeMultiplier={1.35} style={styles.whoName} numberOfLines={1}>{c.name}</Text>
                <Text maxFontSizeMultiplier={1.35} style={styles.whoKind} numberOfLines={1}>{c.founderOwned ? t('founder_made') : c.kind}</Text>
              </View>
            </Pressable>
          </Link>
          {canFollow ? (
            <Pressable onPress={follow} style={({ pressed }) => [styles.followPill, pressed && styles.pressed]} accessibilityRole="button"
              accessibilityLabel={`${t('follow')} ${c.name}`} hitSlop={8}>
              <Text maxFontSizeMultiplier={1.3} style={styles.followText}>{t('follow')}</Text>
            </Pressable>
          ) : null}
        </View>
        {promo.hasPerk ? (
          <Pressable onPress={() => { tap(); setGift(true); }} style={({ pressed }) => [styles.gift, pressed && styles.pressed]} accessibilityRole="button" hitSlop={4}>
            <Icon name="ticket" size={14} color={D.ink} />
            <Text maxFontSizeMultiplier={1.35} style={styles.giftText}>{t('gift')}</Text>
          </Pressable>
        ) : null}
        {promo.aiGenerated ? (
          <View style={styles.ai} accessible accessibilityLabel={t('made_with_ai')}>
            <Text maxFontSizeMultiplier={1.3} style={styles.aiText}>{t('made_with_ai')}</Text>
          </View>
        ) : null}
        {/* Collapsed by default so the video stays visible. Tapping the text opens the full details. */}
        <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={4}>
          <Text maxFontSizeMultiplier={1.35} style={styles.title} numberOfLines={open ? undefined : 1}>{promo.title}</Text>
          {promo.description && !hideDesc ? <Text maxFontSizeMultiplier={1.35} style={styles.desc} numberOfLines={open ? undefined : 1}>{promo.description}</Text> : null}
          {!hideDesc ? <Text maxFontSizeMultiplier={1.35} style={styles.more}>{open ? t('less') : t('more')}</Text> : null}
        </Pressable>
        {open && promo.tags.length ? (
          <View style={styles.tags}>
            {promo.tags.map((tag) => (
              <Link key={tag} href={{ pathname: '/explore', params: { tag } }} style={styles.hashtag}>#{tag}</Link>
            ))}
          </View>
        ) : null}
        {open && (c.releaseStatus === 'soon' || showAndroidSoon) ? (
          <View style={styles.chips}>
            {c.releaseStatus === 'soon' ? <Text maxFontSizeMultiplier={1.35} style={styles.chip}>{t('soon')}</Text> : null}
            {showAndroidSoon ? <Text maxFontSizeMultiplier={1.35} style={styles.chip}>{t('android_soon')}</Text> : null}
          </View>
        ) : null}
        {cta?.kind === 'notify' && !cta.url ? (
          <Pressable onPress={notifyMe} style={({ pressed }) => [styles.cta, following && styles.ctaDone, pressed && styles.pressed]} accessibilityRole="button" android_ripple={{ color: 'rgba(0,0,0,0.12)' }}>
            <Text maxFontSizeMultiplier={1.35} style={[styles.ctaText, following && { color: '#fff' }]}>{following ? t('notify_on') : t('cta_notify')}</Text>
          </Pressable>
        ) : null}
        {reelLink && cta ? (
          <Pressable onPress={openCta} style={({ pressed }) => [styles.cta, pressed && styles.pressed]} accessibilityRole="link">
            <Text maxFontSizeMultiplier={1.35} style={styles.ctaText}>{t(ctaLabel(cta.kind))}</Text>
            <Icon name="link" size={14} color={D.ink} />
          </Pressable>
        ) : null}
      </View>

      <View style={[styles.rail, { bottom: bottom + barH + 32 }]}>
        <RailButton icon={saved ? 'saved' : 'save'} label={saveCount ? compact(saveCount) : saved ? t('saved') : t('save')} a11y={`${saved ? t('saved') : t('save')}${saveCount ? `, ${saveCount}` : ''}`} on={saved} onPress={toggleSave} />
        <RailButton icon="share" label={t('share')} onPress={share} />
        <RailButton icon="more" label={t('more_actions')} onPress={() => { tap(); setMenu(true); }} />
      </View>

      {/* New guest, no call yet: what the two buttons are for (lib/call-hint). */}
      {hint ? <Text maxFontSizeMultiplier={1.2} numberOfLines={4} onLayout={(e) => setHintH(Math.round(e.nativeEvent.layout.height))} style={[styles.hint, { bottom: bottom + barH + 8 }]} accessibilityRole="text">{t('call_hint')}</Text> : null}
      {/* Call bar: the core PromoVote action, always Not for me then Will blow up. After a call it becomes a card (just
          now) or a ticket (earlier) with the result date. */}
      <View style={[styles.callBar, { bottom }]} onLayout={(e) => setBarH(Math.round(e.nativeEvent.layout.height))}>
        {mode === 'card' && call ? (
          <Animated.View entering={FadeInDown.springify().damping(16)} style={[styles.card, short && styles.cardShort]} accessibilityLiveRegion="polite">
            <View accessible accessibilityLabel={`${t(just === 'kept' ? 'call_kept_t' : 'call_saved_t')}. ${cardLine}${just === 'saved' && scoutLine ? ` ${scoutLine}` : ''}${same !== null ? ` ${t('call_same')}: ${pctText(same)}` : ''}`}>
              <View style={styles.cardHead}>
                <Icon name="done" size={18} color={D.lime} />
                <Text maxFontSizeMultiplier={1.35} style={styles.cardTitle}>{t(just === 'kept' ? 'call_kept_t' : 'call_saved_t')}</Text>
              </View>
              <Text maxFontSizeMultiplier={1.35} style={styles.cardSub}>{cardLine}</Text>
              {just === 'saved' && scoutLine ? <Text maxFontSizeMultiplier={1.35} style={styles.cardScout}>{scoutLine}</Text> : null}
              {/* The crowd split only from 5 calls; below that the whole line is left out, never an empty bar. */}
              {same !== null ? (
                <View style={[styles.split, short && styles.splitShort]}>
                  <View style={styles.splitRow}>
                    <Text maxFontSizeMultiplier={1.35} style={styles.splitLabel}>{t('call_same')}</Text>
                    <Text maxFontSizeMultiplier={1.35} style={styles.splitPct}>{pctText(same)}</Text>
                  </View>
                  <View style={styles.splitBar}><View style={[styles.splitFill, { width: `${same}%` }]} /></View>
                </View>
              ) : null}
            </View>
            {onNext ? (
              <Pressable onPress={() => { tap(); onNext(); }} style={({ pressed }) => [styles.next, pressed && styles.pressed]} accessibilityRole="button" android_ripple={{ color: 'rgba(0,0,0,0.12)' }}>
                <Text maxFontSizeMultiplier={1.35} style={styles.nextText}>{t('call_next')}</Text>
                <Icon name="next" size={18} color={D.ink} />
              </Pressable>
            ) : null}
          </Animated.View>
        ) : mode === 'ticket' && call ? (
          <Animated.View entering={FadeInDown.springify().damping(16)} style={[styles.ticket, done && call.outcome === 'correct' && styles.ticketWin]} accessible accessibilityLabel={`${t('called')}: ${t(call.choice)}. ${sub}${scoutLine ? `. ${scoutLine}` : ''}${afterLine ? ` ${afterLine}` : ''}`}>
            <View style={[styles.ticketIcon, call.choice === 'will_blow_up' ? styles.ticketUp : styles.ticketDown]}>
              <Icon name={call.choice === 'will_blow_up' ? 'chevrons' : 'down'} size={18} color={call.choice === 'will_blow_up' ? D.ink : '#fff'} />
            </View>
            <View style={{ flex: 1 }}>
              <Text maxFontSizeMultiplier={1.35} style={styles.ticketTitle} numberOfLines={1}>{t('called')}: {t(call.choice)}</Text>
              <Text maxFontSizeMultiplier={1.35} style={[styles.ticketSub, done && call.outcome === 'correct' && { color: D.lime, fontWeight: '700' }]} numberOfLines={1}>{sub}</Text>
              {scoutLine ? <Text maxFontSizeMultiplier={1.35} style={styles.ticketScout} numberOfLines={2}>{scoutLine}</Text> : null}
              {afterLine ? <Text maxFontSizeMultiplier={1.35} style={styles.ticketSub} numberOfLines={2}>{afterLine}</Text> : null}
            </View>
          </Animated.View>
        ) : mode === 'failed' && failed ? (
          <View style={styles.failRow} accessibilityLiveRegion="assertive">
            <Text maxFontSizeMultiplier={1.35} style={styles.failText}>{t('call_failed')}</Text>
            <Pressable onPress={() => vote(failed)} style={({ pressed }) => [styles.retry, pressed && styles.pressed]} accessibilityRole="button" android_ripple={{ color: 'rgba(0,0,0,0.12)' }}>
              <Text maxFontSizeMultiplier={1.35} style={styles.retryText}>{t('retry')}</Text>
            </Pressable>
            <Pressable onPress={() => setFailed(null)} style={styles.failX} accessibilityRole="button" accessibilityLabel={t('cancel')} hitSlop={4}>
              <Icon name="close" size={16} color="#fff" />
            </Pressable>
          </View>
        ) : (
          <>
            <Pressable onPress={() => vote('not_for_me')} disabled={busy} accessibilityRole="button" accessibilityLabel={t('not_for_me')} accessibilityState={{ disabled: busy, busy: saving === 'not_for_me' }} android_ripple={{ color: 'rgba(255,255,255,0.15)' }}
              style={({ pressed }) => [styles.callBtn, styles.callNo, pressed && styles.pressed, saving === 'will_blow_up' && styles.dimmed]}>
              {saving === 'not_for_me' ? <ActivityIndicator color="#fff" /> : <Text maxFontSizeMultiplier={1.35} style={styles.callNoText}>{t('not_for_me')}</Text>}
            </Pressable>
            <Pressable onPress={() => vote('will_blow_up')} disabled={busy} accessibilityRole="button" accessibilityLabel={t('will_blow_up')} accessibilityState={{ disabled: busy, busy: saving === 'will_blow_up' }} android_ripple={{ color: 'rgba(0,0,0,0.15)' }}
              style={({ pressed }) => [styles.callBtn, styles.callYes, pressed && styles.pressed, saving === 'not_for_me' && styles.dimmed]}>
              {saving === 'will_blow_up' ? <ActivityIndicator color={D.ink} /> : (<>
                <Icon name="chevrons" size={18} color={D.ink} />
                <Text maxFontSizeMultiplier={1.35} style={styles.callYesText}>{t('will_blow_up')}</Text>
              </>)}
            </Pressable>
          </>
        )}
      </View>

      {note ? <View style={[styles.toast, { bottom: bottom + 70 }]} pointerEvents="none"><Text maxFontSizeMultiplier={1.35} style={styles.toastText}>{note}</Text></View> : null}

      {promo.hasPerk ? <PerkSheet handle={c.handle} name={c.name} visible={gift} onClose={() => setGift(false)} onReopen={() => setGift(true)} /> : null}
      <ReportMenu visible={menu} onClose={() => setMenu(false)} onReopen={() => setMenu(true)} kind="promo" id={promo.id} handle={c.handle}
        onBlocked={() => { setBlocked(c.handle); flash(t('blocked_toast')); }} onError={() => flash(t('error'))} />
    </View>
  );
}

function RailButton({ icon, label, a11y, onPress, on }: { icon: IconName; label: string; a11y?: string; onPress: () => void; on?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.railBtn, pressed && styles.pressed]} accessibilityRole="button"
      accessibilityLabel={a11y || label} accessibilityState={{ selected: !!on }} hitSlop={6} android_ripple={{ color: 'rgba(255,255,255,0.2)', borderless: true }}>
      <View style={styles.railIcon}>
        <Icon name={icon} size={28} color={on ? D.lime : '#fff'} />
      </View>
      <View style={styles.railLabelPill}><Text maxFontSizeMultiplier={1.35} style={styles.railLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{label}</Text></View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dim: { backgroundColor: 'rgba(0,0,0,0.45)' },
  // Explicit size: on web the <video> element ignores left/right/top/bottom and would draw at its natural size.
  video: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  paused: { position: 'absolute', top: '50%', left: '50%', width: 76, height: 76, marginLeft: -38, marginTop: -38, borderRadius: 38, backgroundColor: 'rgba(10,10,10,0.55)', alignItems: 'center', justifyContent: 'center' },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '62%' },
  shadeOpen: { height: '80%' },
  pressed: { transform: [{ scale: 0.94 }], opacity: 0.85 },
  info: { position: 'absolute', left: 16, right: 84 },
  ai: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3, backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  aiText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  whoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  followPill: { minHeight: 28, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.75)', backgroundColor: 'rgba(10,10,10,0.35)' },
  followText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'flex-start', minHeight: 44 },
  whoName: { color: '#fff', fontWeight: '700', fontSize: 15 },
  whoKind: { color: '#d1d1d6', fontSize: 13 },
  gift: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: D.lime, borderRadius: 99, paddingHorizontal: 10, minHeight: 28, marginTop: 6 },
  giftText: { color: D.ink, fontWeight: '800', fontSize: 12 },
  title: { color: '#fff', ...F.display, fontSize: 16, marginTop: 8, marginBottom: 2 },
  desc: { color: D.text2, fontSize: 13, lineHeight: 20 },
  more: { color: '#fff', fontSize: 13, fontWeight: '700', marginTop: 2, opacity: 0.85 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
  hashtag: { color: '#fff', fontFamily: FONT_600, fontSize: 13, paddingVertical: 11, paddingRight: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  chip: { color: '#fff', fontSize: 12, fontWeight: '600', paddingVertical: 5, paddingHorizontal: 10, borderRadius: 99, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', overflow: 'hidden' },
  cta: { alignSelf: 'flex-start', marginTop: 10, borderRadius: 12, backgroundColor: '#fff', minHeight: 44, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
  ctaDone: { backgroundColor: 'rgba(28,28,30,0.82)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' },
  ctaText: { color: D.ink, fontWeight: '700', fontSize: 13 },
  rail: { position: 'absolute', right: 8, gap: 12, alignItems: 'center' },
  hint: { position: 'absolute', left: 16, right: 84, color: '#fff', fontSize: 13, lineHeight: 17, fontWeight: '600', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4 },
  railBtn: { width: 56, alignItems: 'center', gap: 2 },
  railIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 6, shadowOffset: { width: 0, height: 1 } },
  // Long words in de, es, fr, pt shrink to fit instead of being cut (Mac test 2026-11-17).
  railLabelPill: { paddingHorizontal: 2, maxWidth: 64 },
  railLabel: { color: '#fff', fontSize: 11, fontWeight: '600', textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4 },
  callBar: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', gap: 10, minHeight: 44 },
  callBtn: { flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  callNo: { backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.28)' },
  callNoText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  callYes: { backgroundColor: D.lime },
  callYesText: { color: D.ink, fontWeight: '800', fontSize: 14 },
  ticket: { flex: 1, minHeight: 44, borderRadius: 12, backgroundColor: 'rgba(28,28,30,0.9)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12 },
  ticketIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  ticketWin: { borderColor: D.lime },
  ticketUp: { backgroundColor: D.lime },
  ticketDown: { backgroundColor: 'rgba(255,255,255,0.15)' },
  ticketTitle: { color: '#fff', ...F.display, fontSize: 13 },
  ticketSub: { color: '#c7c7cc', fontSize: 12, marginTop: 1 },
  ticketScout: { color: '#fff', fontSize: 13, fontWeight: '700', marginTop: 2 },
  cardScout: { color: '#fff', fontSize: 14, lineHeight: 19, fontWeight: '700', marginTop: 4 },
  dimmed: { opacity: 0.45 },
  card: { flex: 1, borderRadius: 18, backgroundColor: 'rgba(11,27,58,0.94)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', padding: 14, gap: 12 },
  cardShort: { padding: 12, gap: 8 },
  splitShort: { marginTop: 8, paddingVertical: 8, gap: 6 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { color: '#fff', ...F.display, fontSize: 18, flexShrink: 1 },
  cardSub: { color: D.text2, fontSize: 14, lineHeight: 19, marginTop: 4 },
  split: { marginTop: 12, backgroundColor: D.surface, borderRadius: 13, paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  splitRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  splitLabel: { color: '#fff', fontSize: 14, fontWeight: '700', flexShrink: 1 },
  splitPct: { color: '#fff', fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  splitBar: { height: 6, borderRadius: 3, backgroundColor: D.line, overflow: 'hidden' },
  splitFill: { height: 6, borderRadius: 3, backgroundColor: D.lime },
  next: { minHeight: 46, borderRadius: 13, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16 },
  nextText: { color: D.ink, fontWeight: '800', fontSize: 15 },
  failRow: { flex: 1, minHeight: 44, borderRadius: 12, backgroundColor: 'rgba(28,28,30,0.94)', borderWidth: 1, borderColor: D.danger, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, paddingLeft: 12 },
  failText: { color: '#fff', fontSize: 13, fontWeight: '700', flexGrow: 1, flexShrink: 1, flexBasis: 140, paddingVertical: 8 },
  retry: { minHeight: 44, borderRadius: 10, backgroundColor: '#fff', paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  retryText: { color: D.ink, fontWeight: '800', fontSize: 14 },
  failX: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  toast: { position: 'absolute', alignSelf: 'center', backgroundColor: 'rgba(28,28,30,0.95)', borderRadius: 99, paddingHorizontal: 16, paddingVertical: 9 },
  toastText: { color: '#fff', fontWeight: '600', fontSize: 13 },
});
