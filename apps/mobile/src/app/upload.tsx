// Upload a promo (modal, creators only; founder decision 2026-10-16). Pick a 10 to 30 s video, add a title, the
// main button, the AI question and the rights confirmation, then it goes to our review queue (never straight live).
// iOS exports the pick as H.264 (High, not the all-keyframe IFrame preset); Android sends the file as it is, so the
// 50 MB cap is checked on disk before upload.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { createVideoPlayer, useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Platform, Pressable, View } from 'react-native';
import { Text, TextInput } from '@/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, ApiError, fileSize, type Link, type UploadQuota, uploadErrorKey } from '@/lib/api';
import { openExternal } from '@/lib/links';
import { ctaLabel, ctaVisible } from '@/lib/categories';
import { errorKey } from '@/lib/error-text';
import { lang as appLang, t } from '@/lib/i18n';
import { C, F, field, themed } from '@/lib/theme';
import { Button, Pill } from '@/ui/Pill';
import { KeyboardSafeScroll } from '@/ui/KeyboardSafe';
import { useFormOpen } from '@/ui/chain/nav';

const MIN_MS = 10000, MAX_MS = 30500, MAX_BYTES = 50 * 1024 * 1024;
const LANGS = [['en', 'English'], ['es', 'Español'], ['tr', 'Türkçe'], ['pt', 'Português'], ['de', 'Deutsch'], ['fr', 'Français']] as const;
// Which profile link platforms can back each main button (same table as the API's CTA_PLATFORMS).
const CTA_FROM: Record<string, string[]> = {
  app_store: ['app_store'], google_play: ['google_play'], steam: ['steam'], itch: ['itch'], etsy: ['etsy'],
  shop: ['shopify', 'amazon', 'etsy', 'website'], watch: ['youtube', 'tiktok', 'instagram'], watch_live: ['twitch', 'kick', 'youtube'], website: ['website'],
};
const fmt = (s: string, vars: Record<string, string | number>) => Object.entries(vars).reduce((a, [k, v]) => a.replace(`{${k}}`, String(v)), s);

type Picked = { uri: string; durationMs: number; width?: number; height?: number };

/** Resolves when the player can play, rejects with player_not_ready after ms (or on a load error). */
function waitReady(p: ReturnType<typeof createVideoPlayer>, ms: number): Promise<void> {
  if (p.status === 'readyToPlay') return Promise.resolve();
  return new Promise((resolve, reject) => {
    const done = (ok: boolean) => { clearTimeout(timer); sub.remove(); if (ok) resolve(); else reject(new Error('player_not_ready')); };
    const sub = p.addListener('statusChange', ({ status }) => { if (status === 'readyToPlay') done(true); else if (status === 'error') done(false); });
    const timer = setTimeout(() => done(false), ms);
    // The status may have changed between the first check and the listener.
    if (p.status === 'readyToPlay') done(true);
  });
}

export default function UploadScreen() {
  useFormOpen(); // third audit G5: chain links and notifications never close this form
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ fix?: string }>();
  const fixId = typeof params.fix === 'string' ? params.fix : null;
  const [video, setVideo] = useState<Picked | null>(null);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [cta, setCta] = useState<string | null>(null);
  // Changed by hand: only then an existing promo gets a new button or language. A stored button can be one this phone
  // cannot offer (a Steam link is kept as "website", Google Play is hidden on iPhone), so it is never cleared by itself.
  const [ctaTouched, setCtaTouched] = useState(false);
  const [langTouched, setLangTouched] = useState(false);
  const [vlang, setVlang] = useState<string>(LANGS.some(([l]) => l === appLang) ? appLang : 'en');
  const [ai, setAi] = useState<boolean | null>(null);
  const [rights, setRights] = useState(false);
  const [links, setLinks] = useState<Link[]>([]);
  const [quota, setQuota] = useState<UploadQuota | null>(null);
  const [busy, setBusy] = useState(false);
  const [posterMissing, setPosterMissing] = useState(false);
  const [err, setErr] = useState('');
  // About the picked video: shown right under its button, where the creator is looking, not at the end of the page.
  const [videoErr, setVideoErr] = useState('');
  const badVideo = (msg: string) => { setVideoErr(msg); AccessibilityInfo.announceForAccessibility(msg); };
  const [done, setDone] = useState(false);
  // Draft made by an earlier try that failed during the video upload; reused so retries do not pile up drafts.
  const [draftId, setDraftId] = useState<string | null>(null);

  useEffect(() => {
    api.studio().then((s) => { setLinks(s.links); if (!fixId && s.profile.primaryCta) setCta(s.profile.primaryCta); }).catch(() => {});
    api.myPromos().then((r) => {
      setQuota(r.quota);
      const f = fixId ? r.promos.find((p) => p.id === fixId) : null;
      if (f) { setTitle(f.title); setDesc(f.description || ''); setAi(f.aiGenerated); setVlang(f.lang); setCta(f.ctaKind); }
    }).catch(() => {});
  }, [fixId]);

  const ctaChoices = useMemo(() => Object.keys(CTA_FROM).filter((k) => ctaVisible(k, Platform.OS) && links.some((l) => CTA_FROM[k].includes(l.platform))), [links]);
  // A saved main button without a matching profile link falls back to no button.
  const ctaPick = cta && ctaChoices.includes(cta) ? cta : null;

  const player = useVideoPlayer(video?.uri ?? null, (p) => { p.loop = true; p.muted = true; });
  // expo-video 58 keeps the player when the video changes and does not run the setup again.
  useEffect(() => { if (video) player.play(); }, [video, player]);

  const pick = async () => {
    setErr(''); setVideoErr('');
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'], allowsEditing: true, videoMaxDuration: 30, quality: 1,
      videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720,
      videoQuality: ImagePicker.UIImagePickerControllerQualityType.High,
    });
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    const ms = a.duration ?? 0;
    if (!ms || ms < MIN_MS) return badVideo(t('up_short'));
    if (ms > MAX_MS) return badVideo(t('up_long'));
    const bytes = a.fileSize ?? (await fileSize(a.uri));
    if (bytes && bytes > MAX_BYTES) return badVideo(t('up_big'));
    setVideo({ uri: a.uri, durationMs: ms, width: a.width, height: a.height });
  };

  // A poster from the first second keeps the feed from showing a black frame while the video loads.
  // iOS loads a new player's source in the background: generateThumbnailsAsync returns [] until the player has an item
  // (expo-video VideoModule.swift, "guard let asset = player.ref.currentItem?.asset else { return [] }"), which left
  // iOS promos without a poster (Mac test 2026-12-13, Y5). So wait for readyToPlay first, at most 10 s.
  const makePoster = async (uri: string): Promise<{ uri: string | null; why: string }> => {
    const p = createVideoPlayer(uri);
    try {
      await waitReady(p, 10000);
      const [thumb] = await p.generateThumbnailsAsync([1]);
      if (!thumb) return { uri: null, why: 'no_frame' };
      const img = await ImageManipulator.manipulate(thumb).resize({ width: 720 }).renderAsync();
      const out = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.75 });
      return { uri: out.uri, why: '' };
    } catch (e) {
      return { uri: null, why: e instanceof Error && e.message === 'player_not_ready' ? 'not_ready' : 'error' };
    } finally { p.release(); }
  };

  const noQuota = !fixId && quota !== null && quota.left <= 0;
  const ready = !!video && title.trim().length >= 3 && ai !== null && rights && !busy && !noQuota;

  // What the last submit carried: when its answer is lost and the next try says "already sent", only the very same
  // content counts as done. Changed since: the creator hears that the changes did not go.
  const submitted = useRef<string | null>(null);
  const send = async () => {
    if (!video || ai === null) return;
    setBusy(true); setErr('');
    const now = JSON.stringify([title.trim(), desc.trim(), ai, video.uri, ctaPick, vlang]);
    try {
      let id = fixId || draftId;
      if (id) await api.updatePromo(id, { title: title.trim(), description: desc.trim() || null, aiGenerated: ai, ...(ctaTouched ? { ctaKind: ctaPick } : {}), ...(langTouched ? { lang: vlang } : {}) });
      if (!id) { id = (await api.createPromo({ title: title.trim(), description: desc.trim() || undefined, lang: vlang, ctaKind: ctaPick, aiGenerated: ai, rightsConfirmed: true })).id; setDraftId(id); }
      await api.uploadPromoVideo(id, video.uri, video.durationMs, video.width, video.height);
      // The poster is optional: a failure never blocks the promo, but it is counted (no content, only the step name)
      // and the creator is told after sending, so a gray box is never silent.
      const poster = await makePoster(video.uri);
      let posterOk = false;
      if (poster.uri) posterOk = await api.uploadPromoPoster(id, poster.uri).then(() => true, () => false);
      if (!posterOk) { api.event(poster.uri ? 'poster_upload_failed' : 'poster_make_failed'); setPosterMissing(true); }
      submitted.current = now;
      await api.submitPromo(id);
      setDone(true);
    } catch (e) {
      const key = uploadErrorKey(e, 'video');
      // Known upload problems get a translated text; other server answers (quota, review rules) come from lib/error-text.
      // The earlier send reached the server but its answer was lost: the promo is already in review.
      if (e instanceof ApiError && e.code === 'not_editable' && draftId && !fixId && submitted.current === now) { setDone(true); return; }
      setErr(t(key === 'up_failed' && e instanceof ApiError && e.status !== 0 ? errorKey(e) : key));
    } finally { setBusy(false); }
  };

  const top = Platform.OS === 'ios' ? 20 : insets.top + 16;
  if (done) {
    return (
      <View style={[styles.root, { padding: 24, paddingTop: top + 40, gap: 16, alignItems: 'center' }]}>
        <Text style={[styles.title, { fontSize: 24, textAlign: 'center' }]} accessibilityRole="header">{t('up_done_t')}</Text>
        <Text style={[styles.text, { textAlign: 'center' }]}>{t('up_done_p')}</Text>
        {posterMissing ? <Text style={[styles.text, { textAlign: 'center' }]}>{t('up_poster_missing')}</Text> : null}
        <View style={{ alignSelf: 'stretch' }}><Button label={t('up_back')} onPress={() => router.back()} /></View>
      </View>
    );
  }

  return (
    <KeyboardSafeScroll sheet style={styles.root} contentContainerStyle={{ padding: 16, paddingTop: top, paddingBottom: insets.bottom + 40, gap: 16 }}>
        <View style={styles.top}>
          <Pressable onPress={() => router.back()} style={styles.cancelBox} accessibilityRole="button"><Text style={styles.cancel} numberOfLines={1} maxFontSizeMultiplier={1.4}>{t('cancel')}</Text></Pressable>
          <Text style={styles.title} accessibilityRole="header">{t('up_t')}</Text>
          <View style={{ width: 84 }} />
        </View>

        {quota ? <Text style={styles.small}>{noQuota ? fmt(t('up_none_left'), { limit: quota.limit }) : fmt(t('up_left'), { n: quota.left, limit: quota.limit })}</Text> : null}

        {video ? (
          <View style={styles.preview}>
            <VideoView player={player} style={{ width: '100%', height: '100%' }} contentFit="cover" nativeControls={false} allowsVideoFrameAnalysis={false} />
          </View>
        ) : null}
        <Button label={video ? t('up_change') : t('up_pick')} ghost={!!video} onPress={pick} disabled={busy || noQuota} />
        {videoErr ? <Text style={{ color: C.danger }}>{videoErr}</Text> : null}
        <Text style={styles.small}>{t('up_rules')}</Text>
        <Text style={styles.small}>{t('up_safe')}</Text>

        <Field label={t('up_title')}><TextInput value={title} onChangeText={setTitle} maxLength={60} style={styles.input} accessibilityLabel={t('up_title')} /></Field>
        <Field label={t('up_desc')}><TextInput value={desc} onChangeText={setDesc} maxLength={280} multiline style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]} accessibilityLabel={t('up_desc')} /></Field>

        <Field label={t('up_cta')}>
          <View style={styles.wrap}>
            <Pill label={t('up_cta_none')} active={ctaPick === null && !(fixId && cta && !ctaTouched)} onPress={() => { setCta(null); setCtaTouched(true); }} />
            {ctaChoices.map((k) => <Pill key={k} label={t(ctaLabel(k))} active={ctaPick === k} onPress={() => { setCta(k); setCtaTouched(true); }} />)}
          </View>
          <Text style={styles.small}>{t('up_cta_hint')}</Text>
        </Field>

        <Field label={t('up_lang')}>
          <View style={styles.wrap}>{LANGS.map(([id, name]) => <Pill key={id} label={name} active={vlang === id} onPress={() => { setVlang(id); setLangTouched(true); }} />)}</View>
        </Field>

        <Field label={t('up_ai')}>
          <View style={styles.wrap}>
            <Pill label={t('up_ai_no')} active={ai === false} onPress={() => setAi(false)} />
            <Pill label={t('up_ai_yes')} active={ai === true} onPress={() => setAi(true)} />
          </View>
        </Field>

        <Pressable onPress={() => setRights(!rights)} style={styles.check} accessibilityRole="checkbox" accessibilityState={{ checked: rights }}>
          <View style={[styles.box, rights && { backgroundColor: C.lime, borderColor: C.lime }]}>{rights ? <Text style={{ color: C.ink, fontWeight: '800' }}>✓</Text> : null}</View>
          <Text style={[styles.text, { flex: 1 }]}>{t('up_rights')}</Text>
        </Pressable>
        <Pressable onPress={() => openExternal('https://promovote.com/guidelines')} accessibilityRole="link" style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={[styles.text, { color: C.accent, textDecorationLine: 'underline' }]}>{t('up_guidelines')}</Text>
        </Pressable>

        {err ? <Text style={{ color: C.danger }}>{err}</Text> : null}
        {busy ? <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><ActivityIndicator color={C.accent} /><Text style={styles.text}>{t('up_sending')}</Text></View> : null}
        <Button label={t('up_send')} onPress={send} disabled={!ready} />
    </KeyboardSafeScroll>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <View style={{ gap: 8 }}><Text style={styles.label}>{label}</Text>{children}</View>;
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: C.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cancelBox: { minHeight: 44, minWidth: 84, justifyContent: 'center' },
  cancel: { color: C.text2, fontSize: 15, lineHeight: 20, fontWeight: '600' },
  title: { color: C.text, fontSize: 18, lineHeight: 23, flexShrink: 1, textAlign: 'center', ...F.display },
  label: { color: C.text, fontSize: 15, lineHeight: 20, fontWeight: '700' },
  input: { ...field(), paddingVertical: 14 },
  text: { color: C.text2, fontSize: 15, lineHeight: 21 },
  small: { color: C.muted, fontSize: 13, lineHeight: 18 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  preview: { alignSelf: 'center', width: 200, height: 356, borderRadius: 18, overflow: 'hidden', backgroundColor: C.surface },
  check: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', minHeight: 44 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: C.line, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
}));
