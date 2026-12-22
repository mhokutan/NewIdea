// One full screen promo in the vertical feed. Plays only while it is the active item.
// The reel is a ticket (design study 2026-12, the release after 1.2.0): the video under the screen's header, the tear
// line, and the two answers under it, always the same size and weight. Everything on the video is bare text and icons on
// one soft scrim, no boxes. Right after a call the lower part tears off as a ticket in the color of the answer (yellow or
// white) with the result dates the server gave, and "Next promo". A call made earlier shows as a short line. A call that failed to save shows a retry, never a confirmation (lib/call-card, tested).
// Small phones and large text: lib/reel-layout decides what stays; the rest is in the "..." sheet. The founder
// disclosure always stays on the reel.
import { useEventListener } from 'expo';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { Link, router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef, useState, type ReactNode, type ComponentRef } from 'react';
import Animated, { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { AccessibilityInfo, ActivityIndicator, Platform, Pressable, ScrollView, Share, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '@/ui/Text';

import { openExternal } from '@/lib/links';
import { api, ApiError, type Call, type Promo } from '@/lib/api';
import { call as readCall } from '@/lib/api-parse';
import { askToKeepCalls, asMember, asScout, isGuestNow } from '@/lib/gate';
import { markKeepPending } from '@/lib/chain-intro';
import { addGuestCall, guestCallCount, GUEST_FREE_CALLS } from '@/lib/guest-calls';
import { barMode, sameCallPct, ticketLines } from '@/lib/call-card';
import { dayTrack, ticketDates, ticketWhen, type TrackDay } from '@/lib/call-ticket';
import { fillText } from '@/lib/chain-text';
import { oneDot } from '@/lib/drop-end';
import { compact } from '@/lib/format';
import { lang, outcomeText, t, tn } from '@/lib/i18n';
import { useMe } from '@/lib/use-me';
import { FONT_600 } from '@/lib/fonts';
import { artMinHeight, askHelper, infoShade, MAX_TEXT, railShows, reelLayout, SHADE, SMALL_WIDTH, softEdge, videoBox } from '@/lib/reel-layout';
import { C, D, F } from '@/lib/theme';
import { useRoom } from '@/lib/use-room';
import { REEL_SIDE, reelBeside } from '@/lib/window-shape';
import { setBlocked, setCall, setFollowing, setSaved, useViewerState, followsNow, savedNow } from '@/lib/viewer-state';
import { Avatar } from './Avatar';
import { Icon, type IconName } from './Icon';
import { PerkSheet } from './PerkSheet';
import { ReportMenu } from './ReportMenu';
import { VideoSides } from './VideoSides';
import { CallKey, Chevrons, Paper, Seam, TearOff } from './Ticket';
import { ctaLabel, ctaVisible } from '@/lib/categories';
import { Fade } from './Fade';

const tap = () => { if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); };
const shortDate = (iso: string) => new Date(iso).toLocaleDateString(lang, { day: 'numeric', month: 'short' });
const longDate = (iso: string) => new Date(iso).toLocaleDateString(lang, { day: 'numeric', month: 'long' });
/** The result dates in words, only the ones the server gave; empty when it gave none. */
function whenText(call: Call, date = longDate) {
  const d = ticketDates(call), key = ticketWhen(d);
  if (!key || d.early === null) return '';
  const early = date(new Date(d.early).toISOString());
  return oneDot(fillText(t(key), { date: early, early, late: d.late === null ? '' : date(new Date(d.late).toISOString()) }, lang));
}
const pctText = (n: number) => { try { return new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 0 }).format(n / 100); } catch { return `${n}%`; } };

export function PromoReel({ promo, active, far = false, folding = false, height, muted, onSeen, topInset = 0, bottomInset = 0, banner: line, onNext }: {
  promo: Promo; active: boolean;
  /** Not next to the promo on screen / the phone folds: a promo mounted only for that moment loads no video, or a dozen
   * would start at once (lib/window-shape foldWindow). */
  far?: boolean; folding?: boolean;
  height: number; muted: boolean; onSeen: (id: string) => void;
  /** Height of the screen's own header, which the video starts under, and of a tab bar that floats over the reel. */
  topInset?: number; bottomInset?: number;
  /** The one extra line (score, note, chain strip) between the header and the video. */
  banner?: ReactNode;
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
  const [poster, setPoster] = useState(folding && far);
  if (poster && !far) setPoster(false);
  const player = useVideoPlayer(source && !poster ? { uri: source } : null, (p) => {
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
  const { width: roomW, height: roomH, fontScale } = useRoom();
  // A wide, low window (an open iPhone Duo on its side): the answers stand next to the video, which stays whole and big.
  const beside = reelBeside(roomW, roomH);
  const width = beside ? REEL_SIDE : roomW;
  // The frame the video sits in and the creator lines on it, measured: the call part under it has no fixed height.
  const [art, setArt] = useState({ w: 0, h: 0 });
  // Its height without the torn off ticket: a call never changes the size of the video.
  // The video area without a ticket, and the page height it was measured at: a fold while the ticket shows moves both.
  const [rest, setRest] = useState({ h: 0, page: 0, beside: false });
  const restH = rest.h > 0 && rest.beside === beside ? Math.max(0, rest.h + height - rest.page) : 0;
  const [infoH, setInfoH] = useState(0);
  const [aspect, setAspect] = useState(9 / 16);
  const [keyH, setKeyH] = useState({ no: 0, yes: 0 });
  const [slip, setSlip] = useState({ view: 0, content: 0 });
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
        AccessibilityInfo.announceForAccessibility(`${t('call_saved_t')}. ${whenText(r.call)}`);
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
      const on = !saved, was = savedNow(promo.id), step = was === on ? 0 : on ? 1 : -1;
      setSaved(promo.id, on);
      setSaveDelta((d) => d + step);
      flash(on ? t('saved_toast') : t('unsaved_toast'));
      try { await api.save(promo.id, on); } catch { setSaved(promo.id, was); setSaveDelta((d) => d - step); flash(t('error')); }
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
  // A call kept on this phone: no scout number and no result date, it counts only after sign in.
  const kept = !me && !!call && call.rank === null;
  const sub = !call ? '' : kept ? t('call_kept_t') : late
    ? late
    : [whenText(call, shortDate), call.split && call.split.total >= 5 ? `${pctText(call.split.blowUpPct)} ${t('say_blow_up')}` : ''].filter(Boolean).join('\n');
  // PV-3: "You are scout #N on this promo" as the main line, and from the next day, while the split is hidden, "N
  // scouts called after you" (lib/call-card ticketLines, tested). Read at render: the day changes, the call stays.
  const [now] = useState(() => Date.now());
  const extra = ticketLines(call, now);
  const scoutLine = extra.scout !== null ? fillText(t('call_scout_n'), { n: extra.scout }, lang) : '';
  const afterLine = extra.after !== null ? fillText(tn('call_after', extra.after), { n: extra.after }, lang) : '';
  const mode = barMode({ hasCall: !!call, saving: !!saving, failed: !!failed, justCalled: !!just, resolved: done || !!late });
  const same = just === 'saved' ? sameCallPct(call) : null;
  const dates = ticketDates(call);
  const when = kept ? null : ticketWhen(dates);
  const fit = reelLayout({ width, body: height - topInset - bottomInset, fontScale });
  // Beside the video the two answers have the whole column: one under the other, same size.
  const L = beside ? { ...fit, stacked: true } : fit;
  // The two date track needs room and both dates; otherwise one sentence says it.
  const track = when === 'call_range' && !L.short && !L.big ? dayTrack(dates) : null;
  const torn = mode === 'card';
  // Large text needs the height for the torn off ticket; otherwise the line stays, so the video never jumps.
  const banner = L.big && torn ? null : line;
  const rail = railShows({ torn, big: L.big });
  // Right after a call the video is a strip: only who made it stays on it (the ticket tells the rest).
  const showTitle = L.title && !torn;
  const showFollow = L.follow && !torn;
  const vidW = art.w || (beside ? roomW - REEL_SIDE : roomW);
  const box = videoBox(vidW, restH || art.h || Math.round(vidW / aspect), aspect);
  // Room on each side of a whole video; from 44 points on the icons stand there and need no scrim over the video.
  const side = box.left, aside = side >= 44;
  const boxStyle = { left: box.left, top: box.top, width: box.width, height: box.height };
  // Save, share and more stand next to the creator lines, on the same scrim; a row above them when the height is short.
  const railRow = L.railRow || (art.h > 0 && art.h - (torn ? 26 : 0) < 190);
  // Opened details scroll inside the video area: the icons follow the part that shows, so they never leave the frame.
  // A row of icons over the text needs its own room there (Report and Block are in it).
  const infoMax = Math.max(80, art.h - 16 - (railRow ? 52 : 0));
  const infoShown = open ? Math.min(infoH, infoMax) : infoH;
  const railBottom = (torn ? 26 : 8) + (rail === 'more' ? Math.max(0, infoShown - 48) : railRow ? infoShown + 4 : 0);
  // Notify me at launch = follow the creator (followers hear about the launch). Tapping again does nothing.
  const following = vs.following.includes(c.handle);
  const notifyMe = () => {
    tap();
    if (following) return;
    asMember(async () => {
      const was = followsNow(c.handle);
      setFollowing(c.handle, true);
      try { await api.follow(c.handle, true); flash(t('notify_toast')); } catch { setFollowing(c.handle, was); flash(t('error')); }
    });
  };
  // Follow from the reel: a pill next to the creator name, hidden once followed or on your own promos.
  // Following never earns points, badges or perks (CLAUDE.md).
  const canFollow = !following && me?.profile?.handle !== c.handle && cta?.kind !== 'notify';
  const follow = () => {
    tap();
    asMember(async () => {
      const was = followsNow(c.handle);
      setFollowing(c.handle, true);
      try { await api.follow(c.handle, true); flash(t('following_toast').replace('{name}', c.name)); } catch { setFollowing(c.handle, was); flash(t('error')); }
    });
  };
  const showAndroidSoon = Platform.OS === 'android' && c.androidStatus === 'soon';
  const keyMin = Math.max(L.keyMin, L.stacked ? Math.max(keyH.no, keyH.yes) + 8 : 0);
  const accentInk = call?.choice === 'will_blow_up' ? D.lime : '#fff';
  const tight = L.big && L.short;
  const canOpen = !!promo.description || promo.tags.length > 0;
  const showMore = showTitle && !L.big && canOpen;
  const extras = promo.aiGenerated || (!tight && !torn && (showMore || (!L.big && canFollow) || promo.hasPerk || (cta?.kind === 'notify' && !cta.url) || reelLink));
  // Large text and the strip after a call keep the creator on their own line.
  const compactInfo = showTitle && !L.big;
  const helper = askHelper({ room: L.wait, firstCall: Object.keys(vs.calls).length === 0 });
  // The scrim reaches over the taller of the creator lines and the icons, plus a soft start above them.
  const railH = railRow ? infoH + (rail === 'all' ? 48 : 0) : 148;
  const onShade = Math.max(infoH, aside && !railRow ? 0 : railH) + (torn ? 26 : 8);
  const shadeUp = aside && !railRow ? 36 : L.big || torn ? 56 : 96;
  const notify = cta?.kind === 'notify' && !cta.url ? (
    <Pressable onPress={notifyMe} style={({ pressed }) => [styles.link, pressed && styles.pressed]} accessibilityRole="button" hitSlop={LINK_SLOP}>
      {following ? <Icon name="done" size={14} /> : null}
      <Text maxFontSizeMultiplier={1.35} style={styles.linkText}>{following ? t('notify_on') : t('cta_notify')}</Text>
    </Pressable>
  ) : null;
  const store = reelLink && cta ? (
    <Pressable onPress={openCta} style={({ pressed }) => [styles.link, pressed && styles.pressed]} accessibilityRole="link" hitSlop={LINK_SLOP}>
      <Text maxFontSizeMultiplier={1.35} style={styles.linkText}>{t(ctaLabel(cta.kind))}</Text>
      <Icon name="link" size={13} />
    </Pressable>
  ) : null;
  // What the reel could not show at this size, on top of the "..." sheet.
  const details = L.hidden || rail === 'more' || !call ? {
    text: (
      <View style={{ gap: 8, marginBottom: 6 }}>
        {!showTitle ? <Text maxFontSizeMultiplier={MAX_TEXT} style={[styles.dTitle, { color: C.text }]}>{promo.title}</Text> : null}
        {!showTitle && promo.description ? <Text maxFontSizeMultiplier={MAX_TEXT} style={[styles.dText, { color: C.text2 }]}>{promo.description}</Text> : null}
        {!call && helper !== 'call_wait' ? <Text maxFontSizeMultiplier={MAX_TEXT} style={[styles.dText, { color: C.text2 }]}>{t('call_wait')}</Text> : null}
        {!call && helper !== 'call_safe' ? <Text maxFontSizeMultiplier={MAX_TEXT} style={[styles.dText, { color: C.text2 }]}>{t('call_safe')}</Text> : null}
        {call && tight && scoutLine ? <Text maxFontSizeMultiplier={MAX_TEXT} style={[styles.dText, { color: C.text2 }]}>{scoutLine}</Text> : null}
        {call && tight && afterLine ? <Text maxFontSizeMultiplier={MAX_TEXT} style={[styles.dText, { color: C.text2 }]}>{afterLine}</Text> : null}
      </View>
    ),
    actions: [
      ...(rail === 'more' ? [{ label: saved ? t('saved') : t('save'), run: toggleSave }, { label: t('share'), run: share }] : []),
      ...(!showFollow && canFollow ? [{ label: `${t('follow')} ${c.name}`, run: follow }] : []),
      ...(tight && promo.hasPerk ? [{ label: t('gift'), run: () => setGift(true) }] : []),
      ...(tight && cta?.kind === 'notify' && !cta.url && !following ? [{ label: t('cta_notify'), run: notifyMe }] : []),
      ...(tight && reelLink && cta ? [{ label: t(ctaLabel(cta.kind)), run: openCta }] : []),
    ],
  } : undefined;
  return (
    <View style={{ height, backgroundColor: D.bg, paddingTop: topInset, paddingBottom: bottomInset }}>
      {banner ? <View style={styles.banner} pointerEvents="box-none">{banner}</View> : null}
      <View style={beside ? styles.bodyRow : styles.body}>
      <View style={[styles.art, { minHeight: torn && !beside ? artMinHeight({ info: infoH, short: L.short }) : 0 }]}
        onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; if (Math.abs(w - art.w) > 1 || Math.abs(h - art.h) > 1) setArt({ w, h }); if ((!torn || beside) && (h !== rest.h || height !== rest.page || beside !== rest.beside)) setRest({ h, page: height, beside }); }}>
      {/* The video starts at the top of its frame, under the header, edge to edge or whole (lib/reel-layout videoBox), so a
          promo's own title is never under ours. Spare space shows its own blurred colors (ui/VideoSides). */}
      {promo.video.poster ? (
        <>
          <Image source={{ uri: promo.video.poster }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={40} />
          <View style={[StyleSheet.absoluteFill, styles.dim]} />
          <Image source={{ uri: promo.video.poster }} style={[styles.video, boxStyle]} contentFit="contain"
            onLoad={(e) => { const { width: w, height: h } = e.source; if (w > 0 && h > 0 && Math.abs(w / h - aspect) > 0.02) setAspect(w / h); }} />
        </>
      ) : null}
      <VideoView player={player} style={[styles.video, boxStyle]} contentFit="contain" nativeControls={false} surfaceType="textureView" />
      {side > 0 && promo.video.poster ? <VideoSides uri={promo.video.poster} side={side} width={vidW} height={box.height} video={box.width} active={active} /> : null}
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

      {/* One soft scrim carries the text and icons on the video: 4.5:1 over a white video from the first line on (tests/ui-modern). */}
      <Fade {...infoShade({ up: shadeUp, icons: onShade, text: infoH + (torn ? 26 : 8) })} style={[styles.shade, { height: onShade + shadeUp }]} />
      {/* Behind the icons on the side, with a soft edge toward the video. */}
      {aside && !railRow ? (
        <View style={[styles.sideShade, { width: side + 20, height: railH + (torn ? 26 : 8) + 44 }]} pointerEvents="none">
          {softEdge({ width: 26, steps: 13, max: SHADE.icons }).map((x) => (
            <Fade key={x.width} colors={ICON_SHADE} locations={[0, 0.25, 1]} style={[styles.sideDark, { width: side - 6 + x.width, opacity: x.opacity }]} />
          ))}
        </View>
      ) : null}

      <InfoBox scroll={open} maxHeight={infoMax} style={[styles.info, torn && styles.infoTorn, !railRow && rail === 'all' && styles.infoRail]} onHeight={setInfoH}>
        {/* Normal text: title and creator next to the logo, so our lines cover as little of the video as they can. */}
        {compactInfo ? (
          <View style={styles.block}>
            <Link href={`/creator/${c.handle}`} asChild>
              <Pressable accessibilityElementsHidden importantForAccessibility="no-hide-descendants" hitSlop={4}><Avatar uri={c.avatar} mono={c.mono} size={36} /></Pressable>
            </Link>
            <View style={{ flex: 1 }}>
              <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={{ top: 12, bottom: 2 }}>
                <Text maxFontSizeMultiplier={MAX_TEXT} style={styles.titleLow} numberOfLines={open ? undefined : 2}>{promo.title}</Text>
              </Pressable>
              <Link href={`/creator/${c.handle}`} asChild>
                <Pressable style={styles.by} accessibilityRole="link" hitSlop={{ top: 2, bottom: 4 }}>
                  <Text maxFontSizeMultiplier={MAX_TEXT} style={styles.byName} numberOfLines={1}>{c.name}</Text>
                  {/* A disclosure: it wraps instead of being cut and never leaves the reel. */}
                  {c.founderOwned ? <Text maxFontSizeMultiplier={MAX_TEXT} style={styles.founder}>{t('founder_made')}</Text>
                    : c.kind ? <Text maxFontSizeMultiplier={MAX_TEXT} style={styles.whoKind} numberOfLines={1}>{c.kind}</Text> : null}
                </Pressable>
              </Link>
            </View>
          </View>
        ) : (
        <View style={[styles.whoRow, L.big && { flexWrap: 'wrap' }, rail === 'more' && styles.whoRowRail]}>
          <Link href={`/creator/${c.handle}`} asChild>
            <Pressable style={StyleSheet.flatten([styles.who, L.big && { flexBasis: '100%' }])} accessibilityRole="link" hitSlop={6}>
              {tight ? null : <Avatar uri={c.avatar} mono={c.mono} size={36} />}
              <View style={{ flexShrink: 1 }}>
                <Text maxFontSizeMultiplier={MAX_TEXT} style={styles.whoName} numberOfLines={1}>{c.name}</Text>
                {/* A disclosure: it wraps instead of being cut and never leaves the reel. */}
                {c.founderOwned ? <Text maxFontSizeMultiplier={MAX_TEXT} style={styles.founder}>{t('founder_made')}</Text>
                  : !tight && c.kind ? <Text maxFontSizeMultiplier={MAX_TEXT} style={styles.whoKind} numberOfLines={1}>{c.kind}</Text> : null}
              </View>
            </Pressable>
          </Link>
          {canFollow && showFollow ? (
            <Pressable onPress={follow} style={({ pressed }) => [styles.follow, pressed && styles.pressed]} accessibilityRole="button"
              accessibilityLabel={`${t('follow')} ${c.name}`}>
              <Text maxFontSizeMultiplier={1.6} style={styles.followText}>{t('follow')}</Text>
            </Pressable>
          ) : null}
        </View>
        )}
        {/* Collapsed by default so the video stays visible. Tapping the text opens the full details. */}
        {compactInfo ? (open && promo.description ? <Text maxFontSizeMultiplier={MAX_TEXT} style={styles.desc}>{promo.description}</Text> : null) : showTitle ? (
          <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={4} style={styles.titleBox}>
            <Text maxFontSizeMultiplier={L.short ? 1.6 : MAX_TEXT} style={[styles.title, (L.short || L.big) && styles.titleShort]} numberOfLines={open ? undefined : L.short && L.big ? 1 : 2}>{promo.title}</Text>
            {open && promo.description ? <Text maxFontSizeMultiplier={MAX_TEXT} style={styles.desc}>{promo.description}</Text> : null}
            {open && L.big ? <Text maxFontSizeMultiplier={1.35} style={[styles.linkText, { marginTop: 4 }]}>{t('less')}</Text> : null}
          </Pressable>
        ) : null}
        {open && showTitle && promo.tags.length ? (
          <View style={styles.tags}>
            {promo.tags.map((tag) => (
              <Link key={tag} href={{ pathname: '/explore', params: { tag } }} style={styles.hashtag}>#{tag}</Link>
            ))}
          </View>
        ) : null}
        {open && showTitle && (c.releaseStatus === 'soon' || showAndroidSoon) ? (
          <View style={styles.chips}>
            {c.releaseStatus === 'soon' ? <Text maxFontSizeMultiplier={1.35} style={styles.chip}>{t('soon')}</Text> : null}
            {showAndroidSoon ? <Text maxFontSizeMultiplier={1.35} style={styles.chip}>{t('android_soon')}</Text> : null}
          </View>
        ) : null}
        {/* One quiet row of plain text links. The AI label is a disclosure: it stays at every size. */}
        {extras ? (
          <View style={styles.extras}>
            {compactInfo && canFollow ? (
              <Pressable onPress={follow} style={({ pressed }) => [styles.link, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={`${t('follow')} ${c.name}`} hitSlop={LINK_SLOP}>
                <Text maxFontSizeMultiplier={1.35} style={[styles.linkText, { color: '#fff' }]}>{t('follow')}</Text>
              </Pressable>
            ) : null}
            {showMore && !torn ? (
              <Pressable onPress={() => setOpen(!open)} style={({ pressed }) => [styles.link, pressed && styles.pressed]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" hitSlop={LINK_SLOP}>
                <Text maxFontSizeMultiplier={1.35} style={styles.linkText}>{t(open ? 'less' : 'more')}</Text>
              </Pressable>
            ) : null}
            {promo.aiGenerated ? (
              <View style={styles.ai} accessible accessibilityLabel={t('made_with_ai')}>
                <Text maxFontSizeMultiplier={1.3} style={styles.aiText}>{t('made_with_ai')}</Text>
              </View>
            ) : null}
            {promo.hasPerk && !tight && !torn ? (
              <Pressable onPress={() => { tap(); setGift(true); }} style={({ pressed }) => [styles.link, pressed && styles.pressed]} accessibilityRole="button" hitSlop={LINK_SLOP}>
                <Icon name="ticket" size={15} color={D.lime} />
                <Text maxFontSizeMultiplier={1.35} style={[styles.linkText, { color: D.lime }]}>{t('gift')}</Text>
              </Pressable>
            ) : null}
            {!tight && !torn ? notify : null}
            {!tight && !torn ? store : null}
          </View>
        ) : null}
      </InfoBox>

      <View style={[styles.rail, railRow && styles.railRow, { bottom: railBottom }]}>
        {rail === 'all' ? (
          <>
          <RailButton icon={saved ? 'saved' : 'save'} count={saveCount ? compact(saveCount) : ''} label={`${saved ? t('saved') : t('save')}${saveCount ? `, ${saveCount}` : ''}`} on={saved} onPress={toggleSave} />
          <RailButton icon="share" label={t('share')} onPress={share} />
          </>
        ) : null}
        <RailButton icon="more" label={t('more_actions')} onPress={() => { tap(); setMenu(true); }} />
      </View>
      {torn && call && !L.short && !L.big ? (
        <Rise down={call.choice === 'not_for_me'} color={accentInk} bottom={railH + 50} />
      ) : null}
      </View>

      <View style={beside ? styles.aside : styles.under}>
      {torn && call ? (
        <>
          <ScrollView style={[styles.slipScroll, beside && { marginTop: 0 }]} contentContainerStyle={styles.slipPad} nestedScrollEnabled bounces={false} showsVerticalScrollIndicator={false}
            scrollEnabled={slip.content > slip.view + 1} onLayout={(e) => { const h = e.nativeEvent.layout.height; setSlip((x) => ({ ...x, view: h })); }}
            onContentSizeChange={(_, h) => setSlip((x) => ({ ...x, content: h }))}>
            <TearOff play from={30} angle={call.choice === 'will_blow_up' ? -1.2 : 1.2}>
              <View accessibilityLiveRegion="polite"><Slip call={call} kept={just === 'kept'} small={L.short} scoutLine={just === 'saved' ? scoutLine : ''}
                lines={just === 'kept' ? [t('call_kept_p').replace('{choice}', t(call.choice))] : [whenText(call)]}
                track={track} early={dates.early} late={dates.late} /></View>
            </TearOff>
              {/* The crowd split only from 5 calls, never before the viewer's own call; below that no empty bar. */}
              {same !== null ? (
                <View style={styles.split} accessible accessibilityLabel={`${t('call_same')}: ${pctText(same)}`}>
                  <View style={styles.splitRow}>
                    <Text maxFontSizeMultiplier={MAX_TEXT} style={styles.splitLabel}>{t('call_same')}</Text>
                    <Text maxFontSizeMultiplier={MAX_TEXT} style={styles.splitPct}>{pctText(same)}</Text>
                  </View>
                  <View style={styles.splitBar}><View style={[styles.splitFill, { width: `${same}%` }]} /></View>
                </View>
              ) : just === 'saved' && !(L.short && !L.big) ? <Text maxFontSizeMultiplier={MAX_TEXT} style={styles.splitWait}>{t('call_split_wait')}</Text> : null}
          </ScrollView>
          {onNext ? (
            <Pressable onPress={() => { tap(); onNext(); }} style={({ pressed }) => [styles.next, L.short && styles.nextShort, tight && { paddingHorizontal: 6 }, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={t('call_next')} android_ripple={{ color: 'rgba(0,0,0,0.12)' }}>
              <Text maxFontSizeMultiplier={MAX_TEXT} style={styles.nextText}>{t('call_next')}</Text>
              {tight ? null : <Icon name="next" size={20} color={D.ink} />}
            </Pressable>
          ) : null}
        </>
      ) : (
        <>
          {beside ? null : <Seam />}
          <View style={[styles.stub, tight && styles.stubTight]}>
            {mode === 'ticket' && call ? (
              <View style={styles.earlier} accessible accessibilityLabel={`${t('called')}: ${t(call.choice)}. ${oneDot(`${sub}. `)}${scoutLine}${afterLine ? ` ${afterLine}` : ''}`}>
                <View style={[styles.earlierIcon, { backgroundColor: accentInk }]}><Chevrons down={call.choice === 'not_for_me'} size={20} /></View>
                <View style={{ flex: 1 }}>
                  <Text maxFontSizeMultiplier={MAX_TEXT} style={styles.earlierTitle}>{t('called')}: {t(call.choice)}</Text>
                  <Text maxFontSizeMultiplier={MAX_TEXT} style={[styles.earlierSub, done && call.outcome === 'correct' && { color: D.lime, fontWeight: '700' }]}>{sub}</Text>
                  {scoutLine && !tight ? <Text maxFontSizeMultiplier={MAX_TEXT} style={styles.earlierSub}>{scoutLine}</Text> : null}
                  {afterLine && !tight ? <Text maxFontSizeMultiplier={MAX_TEXT} style={styles.earlierSub}>{afterLine}</Text> : null}
                </View>
              </View>
            ) : mode === 'failed' && failed ? (
              <View style={styles.failRow} accessibilityLiveRegion="assertive">
                <Text maxFontSizeMultiplier={1.6} style={styles.failText}>{t('call_failed')}</Text>
                <Pressable onPress={() => vote(failed)} style={({ pressed }) => [styles.retry, pressed && styles.pressed]} accessibilityRole="button" android_ripple={{ color: 'rgba(0,0,0,0.12)' }}>
                  <Text maxFontSizeMultiplier={1.6} style={styles.retryText}>{t('retry')}</Text>
                </Pressable>
                <Pressable onPress={() => setFailed(null)} style={styles.failX} accessibilityRole="button" accessibilityLabel={t('cancel')} hitSlop={4}>
                  <Icon name="close" size={16} color="#fff" />
                </Pressable>
              </View>
            ) : (
              <>
                {L.ask ? (
                  <View style={styles.ask}>
                    <Text maxFontSizeMultiplier={MAX_TEXT} style={styles.askText} accessibilityRole="header">{t('call_ask')}</Text>
                    {helper ? <Text maxFontSizeMultiplier={MAX_TEXT} style={styles.waitText}>{t(helper)}</Text> : null}
                  </View>
                ) : null}
                {/* The core action, always Not for me then Will blow up, both from CallKey: same size and weight. */}
                <View style={L.stacked ? styles.keysStacked : styles.keys}>
                  <CallKey yes={false} label={t('not_for_me')} icon={L.keyIcon} minHeight={keyMin} wide={L.stacked} small={width < SMALL_WIDTH} disabled={busy}
                    busy={saving === 'not_for_me'} dimmed={saving === 'will_blow_up'} onPress={() => vote('not_for_me')} onTextHeight={(no) => setKeyH((k) => ({ ...k, no }))} />
                  <CallKey yes label={t('will_blow_up')} icon={L.keyIcon} minHeight={keyMin} wide={L.stacked} small={width < SMALL_WIDTH} disabled={busy}
                    busy={saving === 'will_blow_up'} dimmed={saving === 'not_for_me'} onPress={() => vote('will_blow_up')} onTextHeight={(yes) => setKeyH((k) => ({ ...k, yes }))} />
                </View>
              </>
            )}
          </View>
        </>
      )}
      </View>
      </View>

      {note ? <View style={[styles.toast, { top: topInset + (banner ? 44 : 10) }]} pointerEvents="none"><Text maxFontSizeMultiplier={1.35} style={styles.toastText}>{note}</Text></View> : null}

      {promo.hasPerk ? <PerkSheet handle={c.handle} name={c.name} visible={gift} onClose={() => setGift(false)} onReopen={() => setGift(true)} /> : null}
      <ReportMenu visible={menu} details={details} onClose={() => setMenu(false)} onReopen={() => setMenu(true)} kind="promo" id={promo.id} handle={c.handle}
        onBlocked={() => { setBlocked(c.handle); flash(t('blocked_toast')); }} onError={() => flash(t('error'))} />
    </View>
  );
}

function RailButton({ icon, label, count, onPress, on }: { icon: IconName; label: string; count?: string; onPress: () => void; on?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.railBtn, pressed && styles.pressed]} accessibilityRole="button"
      accessibilityLabel={label} accessibilityState={{ selected: !!on }} android_ripple={{ color: 'rgba(255,255,255,0.2)', borderless: true }}>
      <Icon name={icon} size={26} color={on ? D.lime : '#fff'} />
      {count ? <Text maxFontSizeMultiplier={1.2} style={styles.railCount} numberOfLines={1}>{count}</Text> : null}
    </Pressable>
  );
}

/** The creator block on the video. Opened details scroll inside the video area, closed ones never catch a swipe or a tap
 * next to the text. One ScrollView for both, so the button that was pressed stays and keeps its focus. */
function InfoBox({ scroll, maxHeight, style, onHeight, children }: { scroll: boolean; maxHeight: number; style: StyleProp<ViewStyle>; onHeight: (h: number) => void; children: ReactNode }) {
  const inner = <View onLayout={(e) => onHeight(Math.round(e.nativeEvent.layout.height))} pointerEvents="box-none">{children}</View>;
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => { if (!scroll) ref.current?.scrollTo({ y: 0, animated: false }); }, [scroll]);
  return (
    <ScrollView ref={ref} style={[style, scroll ? { maxHeight } : styles.boxNone]} contentContainerStyle={[styles.infoPad, !scroll && styles.boxNone]} scrollEnabled={scroll}
      nestedScrollEnabled bounces={false} showsVerticalScrollIndicator={false}>{inner}</ScrollView>
  );
}

/** The moment of the call: the chevrons shoot up over the video (down for Not for me) and are gone. */
function Rise({ down, color, bottom }: { down: boolean; color: string; bottom: number }) {
  const still = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => { if (!still) p.set(withDelay(120, withTiming(1, { duration: 850, easing: Easing.out(Easing.cubic) }))); }, [p, still]);
  const look = useAnimatedStyle(() => ({
    opacity: interpolate(p.get(), [0, 0.12, 0.6, 1], [0, 1, 1, 0]),
    transform: [{ translateY: interpolate(p.get(), [0, 1], down ? [-70, 20] : [40, -90]) }, { scale: interpolate(p.get(), [0, 0.25, 1], [0.7, 1, 1]) }],
  }));
  if (still) return null;
  return (
    <Animated.View style={[styles.rise, { bottom }, look]} pointerEvents="none">
      <Chevrons down={down} size={104} color={color} color2="#fff" />
    </Animated.View>
  );
}

/** The torn off part: the same layout for both answers, yellow for Will blow up and white for Not for me. */
function Slip({ call, kept, small, scoutLine, lines, track, early, late }: {
  call: Call; kept: boolean; small: boolean; scoutLine: string; lines: string[]; track: TrackDay[] | null; early: number | null; late: number | null;
}) {
  const yes = call.choice === 'will_blow_up';
  const paper = yes ? D.lime : '#fff';
  const title = t(kept ? 'call_kept_t' : 'call_saved_t');
  const text = lines.filter(Boolean);
  const day = (ms: number | null) => (ms === null ? '' : shortDate(new Date(ms).toISOString()));
  return (
    <View accessible accessibilityLabel={`${title}: ${t(call.choice)}. ${scoutLine ? `${scoutLine} ` : ''}${text.join(' ')}`}>
      <Paper torn="top" color={paper} dash={yes ? '#6B5900' : '#5B6B8C'} head={(
        <View style={[styles.slipTop, small && styles.slipTopSmall]}>
          <Chevrons down={!yes} size={small ? 26 : 44} />
          <Text maxFontSizeMultiplier={1.3} style={[styles.slipTitle, small && styles.slipTitleSmall]}>{t(call.choice)}</Text>
        </View>
      )}>
      <View style={[styles.slipBody, small && styles.slipBodySmall]}>
        <View style={styles.slipOk}>
          <Icon name="done" size={16} color={D.ink} />
          <Text maxFontSizeMultiplier={MAX_TEXT} style={styles.slipOkText}>{title}</Text>
        </View>
        {scoutLine ? <Text maxFontSizeMultiplier={MAX_TEXT} style={[styles.slipRank, small && styles.slipRankSmall]}>{scoutLine}</Text> : null}
        {track ? (
          <>
            <View style={styles.track}>
              {track.map((d, i) => <View key={i} style={[styles.trackDay, d === 'today' ? styles.trackToday : d === 'open' ? styles.trackOpen : null]} />)}
            </View>
            <View style={styles.labels}>
              <Text maxFontSizeMultiplier={1.3} style={[styles.labelDay, { width: `${(7 / track.length) * 100}%` }]}>{t('call_today')}</Text>
              <View style={{ flex: 1 }}>
                <Text maxFontSizeMultiplier={1.3} style={styles.labelDay}>{day(early)}</Text>
                <Text maxFontSizeMultiplier={1.3} style={styles.labelWord}>{t('call_at_early')}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text maxFontSizeMultiplier={1.3} style={styles.labelDay}>{day(late)}</Text>
                <Text maxFontSizeMultiplier={1.3} style={styles.labelWord}>{t('call_at_late')}</Text>
              </View>
            </View>
          </>
        ) : null}
        {/* The track already names both dates. */}
        {track ? null : text.map((x) => <Text key={x} maxFontSizeMultiplier={MAX_TEXT} style={[styles.slipText, small && styles.slipTextSmall]}>{x}</Text>)}
      </View>
      </Paper>
    </View>
  );
}

const ICON_SHADE = ['rgba(5,12,30,0)', 'rgb(5,12,30)', 'rgb(5,12,30)'] as const;
const LINK_SLOP = { top: 4, bottom: 4, left: 6, right: 6 };
const styles = StyleSheet.create({
  dim: { backgroundColor: 'rgba(5,12,30,0.3)' },
  art: { flex: 1, flexBasis: 0, minHeight: 0, overflow: 'hidden', backgroundColor: D.surface },
  // Explicit size: on web the <video> element ignores left/right/top/bottom and would draw at its natural size.
  video: { position: 'absolute' },
  paused: { position: 'absolute', top: '50%', left: '50%', width: 76, height: 76, marginLeft: -38, marginTop: -38, borderRadius: 38, backgroundColor: 'rgba(10,10,10,0.55)', alignItems: 'center', justifyContent: 'center' },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sideShade: { position: 'absolute', right: 0, bottom: 0 },
  sideDark: { position: 'absolute', top: 0, bottom: 0, right: 0 },
  // Above the video, so a tap target may reach a little over its top edge.
  banner: { zIndex: 1 },
  pressed: { transform: [{ scale: 0.94 }], opacity: 0.85 },
  info: { position: 'absolute', left: 16, right: 16, bottom: 0 },
  // Room for the icons next to the creator lines.
  infoRail: { right: 58 },
  // Above the part of the strip the slip lies on.
  infoTorn: { bottom: 22 },
  extras: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16 },
  // LINK_SLOP makes them 44 to touch. A phone ignores a touch outside the ScrollView around them, so the slop has to
  // fit in its padding (infoPad).
  link: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 36 },
  infoPad: { paddingTop: 12, paddingBottom: 4 },
  linkText: { color: D.text2, fontSize: 14, lineHeight: 18, fontWeight: '600' },
  ai: { minHeight: 36, justifyContent: 'center' },
  aiText: { color: D.text2, fontSize: 13, lineHeight: 17, fontWeight: '600' },
  whoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  // The "..." button lies next to the creator lines on the short strip.
  whoRowRail: { paddingRight: 56 },
  boxNone: { pointerEvents: 'box-none' },
  follow: { minHeight: 44, minWidth: 44, justifyContent: 'center', paddingHorizontal: 6 },
  followText: { color: '#fff', fontWeight: '700', fontSize: 15, lineHeight: 19 },
  who: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  whoName: { color: '#fff', fontWeight: '700', fontSize: 15, lineHeight: 19 },
  whoKind: { color: D.text2, fontSize: 12, lineHeight: 15 },
  founder: { color: D.text2, fontSize: 12, lineHeight: 15 },
  block: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titleLow: { color: '#fff', ...F.display, letterSpacing: -0.4, fontSize: 20, lineHeight: 24 },
  by: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 5 },
  byName: { color: '#fff', fontWeight: '700', fontSize: 13, lineHeight: 16 },
  titleBox: { minHeight: 44, justifyContent: 'center', paddingTop: 2 },
  title: { color: '#fff', ...F.display, letterSpacing: -0.6, fontSize: 26, lineHeight: 30 },
  titleShort: { fontSize: 21, lineHeight: 25, letterSpacing: -0.4 },
  desc: { color: D.text2, fontSize: 15, lineHeight: 21, marginTop: 6 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 4 },
  hashtag: { color: '#fff', fontFamily: FONT_600, fontSize: 13, paddingVertical: 11, paddingRight: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  chip: { color: '#fff', fontSize: 12, fontWeight: '600', paddingVertical: 5, paddingHorizontal: 10, borderRadius: 99, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', overflow: 'hidden' },
  rail: { position: 'absolute', right: 8, alignItems: 'center' },
  railRow: { flexDirection: 'row' },
  railBtn: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  railCount: { color: '#fff', fontSize: 12, lineHeight: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  rise: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  // The video and, under it or to its right, the call. One tree for both, so folding the phone never restarts a video.
  body: { flex: 1 },
  bodyRow: { flex: 1, flexDirection: 'row' },
  under: { flexShrink: 1, minHeight: 0 },
  aside: { width: REEL_SIDE, justifyContent: 'center' },
  stub: { paddingHorizontal: 16, paddingTop: 13, paddingBottom: 10 },
  stubTight: { paddingHorizontal: 10, paddingTop: 12, paddingBottom: 6 },
  ask: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 10, marginBottom: 9 },
  askText: { color: '#fff', ...F.display, letterSpacing: -0.3, fontSize: 19, lineHeight: 23 },
  waitText: { color: D.muted, fontSize: 13, lineHeight: 17 },
  keys: { flexDirection: 'row', gap: 8 },
  keysStacked: { gap: 6 },
  earlier: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66 },
  earlierIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  earlierTitle: { color: '#fff', ...F.display, fontSize: 16, lineHeight: 20 },
  earlierSub: { color: D.text2, fontSize: 13, lineHeight: 17, marginTop: 1 },
  // The padding leaves room for the turned corners; the negative margin lays the slip over the video.
  slipScroll: { flexGrow: 0, flexShrink: 1, marginTop: -30 },
  slipPad: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 14 },
  slipTop: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 8 },
  slipTopSmall: { gap: 10, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 0 },
  slipTitle: { color: D.ink, ...F.display, letterSpacing: -1.2, fontSize: 38, lineHeight: 42, flexShrink: 1 },
  slipTitleSmall: { fontSize: 24, lineHeight: 28, letterSpacing: -0.6 },
  slipBody: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 16 },
  slipBodySmall: { paddingHorizontal: 16, paddingTop: 0, paddingBottom: 10 },
  slipOk: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  slipOkText: { color: D.ink, fontWeight: '700', fontSize: 14, lineHeight: 18, flexShrink: 1 },
  slipRank: { color: D.ink, fontWeight: '700', fontSize: 17, lineHeight: 21, marginTop: 2 },
  slipRankSmall: { fontSize: 14, lineHeight: 18 },
  slipText: { color: D.ink, fontWeight: '600', fontSize: 14, lineHeight: 18, marginTop: 8 },
  slipTextSmall: { fontSize: 13, lineHeight: 17, marginTop: 2 },
  track: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 22, marginTop: 12 },
  trackDay: { flex: 1, height: 12, borderRadius: 2, backgroundColor: 'rgba(11,27,58,0.2)' },
  trackOpen: { backgroundColor: 'rgba(11,27,58,0.55)' },
  trackToday: { height: 22, backgroundColor: D.ink },
  labels: { flexDirection: 'row', marginTop: 6 },
  labelDay: { color: D.ink, fontWeight: '700', fontSize: 14, lineHeight: 17 },
  labelWord: { color: D.ink, fontWeight: '600', fontSize: 12, lineHeight: 15 },
  split: { marginTop: 18, paddingHorizontal: 4, gap: 8 },
  splitRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  splitLabel: { color: '#fff', fontSize: 14, fontWeight: '700', flexShrink: 1 },
  splitPct: { color: '#fff', fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  splitBar: { height: 6, borderRadius: 3, backgroundColor: D.line, overflow: 'hidden' },
  splitFill: { height: 6, borderRadius: 3, backgroundColor: D.lime },
  splitWait: { color: D.muted, fontSize: 13, lineHeight: 18, textAlign: 'center', marginTop: 14 },
  next: { minHeight: 56, borderRadius: 16, marginHorizontal: 16, marginBottom: 14, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 6 },
  nextShort: { minHeight: 48 },
  nextText: { color: D.ink, ...F.display, letterSpacing: -0.2, fontSize: 17, lineHeight: 20, flexShrink: 1, textAlign: 'center' },
  failRow: { minHeight: 66, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', alignContent: 'center', gap: 8 },
  failText: { color: D.danger, fontSize: 14, fontWeight: '700', flexGrow: 1, flexShrink: 1, flexBasis: 140, paddingVertical: 8 },
  retry: { minHeight: 44, borderRadius: 10, backgroundColor: '#fff', paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  retryText: { color: D.ink, fontWeight: '800', fontSize: 14 },
  failX: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dTitle: { ...F.display, fontSize: 19, lineHeight: 23 },
  dText: { fontSize: 15, lineHeight: 20 },
  toast: { position: 'absolute', alignSelf: 'center', backgroundColor: 'rgba(28,28,30,0.95)', borderRadius: 99, paddingHorizontal: 16, paddingVertical: 9 },
  toastText: { color: '#fff', fontWeight: '600', fontSize: 13 },
});
