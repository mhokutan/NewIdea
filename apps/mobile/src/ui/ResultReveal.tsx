// "Right call" reveal: when calls resolved since the last visit, the feed greets the scout once with the result,
// in the shape of the call ticket (the variable reward of the loop). Counts are kept on the device only.
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, Share, View } from 'react-native';
import { Text } from '@/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, type ScoutSummary } from '@/lib/api';
import { t } from '@/lib/i18n';
import { introSignals, setSheetOpen, sheetUp } from '@/lib/chain-intro';
import { getLocal, setLocal } from '@/lib/store';
import { C, F, R, themed } from '@/lib/theme';
import { useMe } from '@/lib/use-me';
import { useViewerState, useViewerStateReadFor, viewerStateReadFor } from '@/lib/viewer-state';
import { useHoldIntro } from '@/lib/use-hold-intro';
import { PAGE } from '@/lib/window-shape';
import { Button } from './Pill';
import { ResultTicket } from './ScoutResults';

// SecureStore takes only letters, digits, ".", "-" and "_" in a key (tests/result-seen.test.mjs).
const seenKey = (handle: string) => `pv_results_seen.${handle}`;
type Seen = { right: number; total: number };
type Result = ScoutSummary['results'][number];

export function ResultReveal({ enabled }: { enabled: boolean }) {
  const insets = useSafeAreaInsets();
  const { me } = useMe();
  const vs = useViewerState();
  const [news, setNews] = useState<{ right: number; total: number; top: Result | null } | null>(null);
  const next = useRef<(() => void) | null>(null);
  const calls = Object.values(vs.calls);
  const total = calls.filter((c) => c.outcome && c.outcome !== 'pending').length;
  const right = calls.filter((c) => c.outcome === 'correct').length;
  const handle = me?.profile?.handle;
  // Only counts that really came from the server: zeros from a failed or unfinished read would make old results look new.
  const uid = me?.user?.id;
  const loaded = useViewerStateReadFor(uid);

  useEffect(() => {
    if (!enabled || !handle || !loaded || !viewerStateReadFor(uid)) return;
    let alive = true;
    getLocal(seenKey(handle)).then(async (raw) => {
      if (!alive) return;
      const seen = (() => { try { return raw ? (JSON.parse(raw) as Seen) : null; } catch { return null; } })();
      // First time on this device: remember where we are (zero for a new scout), so the next result is revealed.
      if (!seen) { setLocal(seenKey(handle), JSON.stringify({ right, total })); return; }
      if (total <= seen.total) return;
      const fresh = total - seen.total;
      const summary = await api.scout().catch(() => null);
      // Closed meanwhile: it was shown already. Another sheet or the chain popup is up: iOS shows one at a time and would
      // swallow the second, so this one waits for the next visit to the feed (lib/chain-intro introSignals).
      const still = await getLocal(seenKey(handle));
      if (!alive || still !== raw || introSignals.introOpen || sheetUp()) return;
      const recent = (summary?.results || []).slice(0, fresh);
      setNews({ right: Math.max(0, right - seen.right), total: fresh, top: recent.find((r) => r.outcome === 'correct') || recent[0] || null });
    });
    return () => { alive = false; };
  }, [enabled, handle, uid, loaded, total, right]);

  const close = (then?: () => void) => {
    if (handle) setLocal(seenKey(handle), JSON.stringify({ right, total }));
    next.current = then || null;
    setNews(null);
  };
  const dismissed = () => { const n = next.current; next.current = null; n?.(); };
  // Android and web have no onDismiss: run the next step as soon as the sheet hides.
  const open = !!news;
  // The chain popup waits while this sheet is up, as it does for the sign in sheet.
  useEffect(() => {
    if (!open) return;
    setSheetOpen(true, Date.now());
    return () => setSheetOpen(false, Date.now());
  }, [open]);
  useHoldIntro(open); // and a moment longer, while iOS still closes it
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open && Platform.OS !== 'ios') dismissed();
    wasOpen.current = open;
  });
  const share = () => {
    const top = news?.top;
    if (!top) return;
    const url = `https://promovote.com/?v=${top.promo.slug}`;
    const message = t('reveal_share').replace('{title}', top.promo.title);
    Share.share(Platform.OS === 'ios' ? { message, url } : { message: `${message} ${url}` }).catch(() => {});
  };

  const top = news?.top;
  const won = top?.outcome === 'correct';
  const title = news?.right ? t('reveal_right_t').replace('{n}', String(news.right)) : t('reveal_t');
  return (
    <Modal visible={!!news} transparent animationType="slide" onRequestClose={() => close()} statusBarTranslucent
      onDismiss={Platform.OS === 'ios' ? dismissed : undefined}
      onShow={() => { api.event('reveal_view'); }}>
      <View style={styles.stage}>
      <Pressable style={styles.backdrop} onPress={() => close()} accessibilityRole="button" accessibilityLabel={t('close')} />
      <View style={[styles.sheet, PAGE, { paddingBottom: insets.bottom + 16 }]} accessibilityViewIsModal>
        <View style={styles.grab} />
        <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={1.35}>{title}</Text>
        {/* The same torn ticket as on the profile, yellow only for a right call. It says the outcome and the points. */}
        {top ? <ResultTicket ticket={{ result: top, win: won && top.points > 0, points: won ? top.points : 0 }} play onOpen={() => close(() => router.push({ pathname: '/play/[handle]', params: { handle: top.promo.creator.handle, start: top.promo.slug } }))} />
          : <Text style={styles.text}>{(news?.right ? t('reveal_right_p') : t('reveal_p')).replace('{n}', String(news?.total ?? 0))}</Text>}
        {news && news.total > 1 ? <Text style={styles.small}>{t('reveal_more').replace('{n}', String(news.total))}</Text> : null}
        <View style={{ gap: 10, marginTop: 14 }}>
          <Button label={t('reveal_see')} onPress={() => close(() => router.navigate('/me'))} />
          {won ? <Button label={t('share')} ghost onPress={share} /> : null}
          <Pressable onPress={() => close()} style={styles.later} accessibilityRole="button"><Text style={styles.laterText}>{t('not_now')}</Text></Pressable>
        </View>
      </View>
      </View>
    </Modal>
  );
}

const styles = themed(() => ({
  stage: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: R.lg, borderTopRightRadius: R.lg, paddingHorizontal: 20, paddingTop: 10 },
  grab: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.line, marginBottom: 18 },
  title: { color: C.text, fontSize: 28, lineHeight: 33, ...F.display },
  small: { color: C.muted, fontSize: 14, lineHeight: 19, marginTop: 14 },
  text: { color: C.text2, fontSize: 15, lineHeight: 21, marginTop: 8 },
  later: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  laterText: { color: C.text2, fontSize: 15, fontWeight: '600' },
}));
