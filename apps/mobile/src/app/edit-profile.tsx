// Edit profile (modal). Everyone: photo, name, bio. Creators also: banner, category (+2), main button and up to
// 8 links. Photos are resized on the phone before upload (logo 512 px, banner 1500 x 500).
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '@/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, ApiError, uploadErrorKey } from '@/lib/api';
import { CATEGORIES, CTA_OPTIONS, ctaVisible } from '@/lib/categories';
import { errorKey } from '@/lib/error-text';
import { t } from '@/lib/i18n';
import { middleCrop } from '@/lib/photo-crop';
import { C, F, field, themed } from '@/lib/theme';
import { refreshMe, useMe } from '@/lib/use-me';
import { Avatar } from '@/ui/Avatar';
import { Button, Pill } from '@/ui/Pill';
import { KeyboardSafeScroll } from '@/ui/KeyboardSafe';
import { useFormOpen } from '@/ui/chain/nav';

type LinkRow = { url: string; label: string };

export default function EditProfile() {
  useFormOpen(); // third audit G5: chain links and notifications never close this form
  const insets = useSafeAreaInsets();
  const { me } = useMe();
  const isCreator = me?.profile?.type === 'creator';
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState(me?.profile?.name || '');
  const [bio, setBio] = useState('');
  const [avatar, setAvatar] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [category, setCategory] = useState('');
  const [secondary, setSecondary] = useState<string[]>([]);
  const [cta, setCta] = useState<string | null>(null);
  const [soon, setSoon] = useState(false);
  const [links, setLinks] = useState<LinkRow[]>([]);
  const [interests, setInterests] = useState<string[]>([]);
  const [busy, setBusy] = useState<'' | 'avatar' | 'banner' | 'save'>('');
  const [err, setErr] = useState('');
  // Photo errors show at the top, next to the photos, not under the form (Mac test 2026-12-13: Android text was out of view).
  const [photoErr, setPhotoErr] = useState('');
  const [ok, setOk] = useState(false);

  // The form loads once per account (audit 2026-12-16, P1): a photo upload calls refreshMe(), `me` becomes a new
  // object, and a load tied to `me` overwrote every unsaved field with the server values.
  const loadedFor = useRef<string | null>(null);
  // Re-audit F8: a failed first load used to open an empty form that Save would write over the profile. Now the form
  // shows the error and a retry, and Save stays off until the profile has loaded.
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadTry, setLoadTry] = useState(0);
  useEffect(() => {
    if (!me?.profile) return;
    const handle = me.profile.handle;
    const key = `${handle}:${isCreator ? 'c' : 's'}`;
    if (loadedFor.current === key) return;
    loadedFor.current = key;
    const load = isCreator
      ? api.studio().then((s) => {
        setName(s.profile.name || ''); setBio(s.profile.bio || ''); setAvatar(s.profile.avatar); setBanner(s.profile.banner); setCategory(s.profile.category);
        setSecondary(s.profile.secondaryCategories || []); setCta(s.profile.primaryCta); setSoon(s.profile.releaseStatus === 'soon');
        setLinks(s.links.map((l) => ({ url: l.url, label: l.label || '' })));
      })
      : api.profile(handle).then((r) => { setName(r.profile.name || ''); setBio(r.profile.bio || ''); setAvatar(r.profile.avatar); setInterests(me.profile?.interests || []); });
    load.then(() => setLoadFailed(false), () => { loadedFor.current = null; setLoadFailed(true); }).finally(() => setLoaded(true));
  }, [me, isCreator, loadTry]);

  // One photo at a time: a second one picked while the first is still on its way could end up under it.
  const picking = useRef(false);
  const pick = async (kind: 'avatar' | 'banner') => {
    if (picking.current) return;
    picking.current = true;
    setBusy(kind); setPhotoErr('');
    try {
      // No crop screen for the cover on iOS: it is always square there and would cut a wide picture. The middle is used.
      // A photo that is only in iCloud is downloaded here, after the picker closed, and that can fail.
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: kind === 'avatar' || Platform.OS === 'android', aspect: kind === 'avatar' ? [1, 1] : [3, 1], quality: 1 });
      if (r.canceled || !r.assets[0]) return;
      const size = kind === 'avatar' ? { width: 512, height: 512 } : { width: 1500, height: 500 };
      // The size of the decoded photo, not the picker's numbers: those can be of the photo before it was turned.
      const photo = await ImageManipulator.manipulate(r.assets[0].uri).renderAsync();
      const img = await ImageManipulator.manipulate(photo).crop(middleCrop(photo, size)).resize(size).renderAsync();
      const out = await img.saveAsync({ compress: 0.82, format: SaveFormat.JPEG });
      const up = await api.uploadMedia(kind, out.uri);
      if (kind === 'avatar') setAvatar(up.url); else setBanner(up.url);
      // The new photo is stored at once; refresh the account so the Profile tab shows it even without Save.
      refreshMe().catch(() => {});
    } catch (e) {
      setPhotoErr(t(uploadErrorKey(e, 'photo')));
    } finally { picking.current = false; setBusy(''); }
  };

  // Cancelled while saving: the answer must not close the screen underneath.
  const open = useRef(true);
  useEffect(() => { open.current = true; return () => { open.current = false; }; }, []);
  const save = async () => {
    setBusy('save'); setErr(''); setOk(false);
    try {
      const body: Record<string, unknown> = { displayName: name, bio };
      if (!isCreator) body.interests = interests;
      if (isCreator) Object.assign(body, { category, secondaryCategories: secondary, primaryCta: cta, releaseStatus: soon ? 'soon' : 'live' });
      await api.updateMe(body);
      if (isCreator) await api.setLinks(links.filter((l) => l.url.trim()).map((l) => ({ url: l.url.trim(), label: l.label.trim() || null })));
      await refreshMe();
      setOk(true);
      setTimeout(() => { if (open.current) router.back(); }, 600);
    } catch (e) {
      setErr(t(errorKey(e instanceof ApiError ? e : null)));
    } finally { setBusy(''); }
  };

  const toggleSecondary = (id: string) => setSecondary((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length < 2 ? [...s, id] : s));

  if (!loaded) return <View style={[styles.root, { alignItems: 'center', justifyContent: 'center' }]}><ActivityIndicator color={C.accent} /></View>;
  return (
    <KeyboardSafeScroll sheet style={styles.root} contentContainerStyle={{ padding: 16, paddingTop: Platform.OS === 'ios' ? 20 : insets.top + 16, paddingBottom: insets.bottom + 40, gap: 16 }}>
        <View style={styles.top}>
          <Pressable onPress={() => router.back()} style={styles.cancelBox} accessibilityRole="button"><Text style={styles.cancel} numberOfLines={1} maxFontSizeMultiplier={1.4}>{t('cancel')}</Text></Pressable>
          <Text style={styles.title}>{t('edit_profile')}</Text>
          <View style={{ width: 84 }} />
        </View>
        {photoErr ? <Text style={{ color: C.danger, fontSize: 15 }} accessibilityRole="alert" accessibilityLiveRegion="assertive">{photoErr}</Text> : null}

        {isCreator ? (
          <Pressable onPress={() => pick('banner')} style={styles.bannerBox} accessibilityRole="button" accessibilityLabel={`${t('photo_banner')}: ${t('change_photo')}`}>
            {banner ? <Image source={{ uri: banner }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
            <View style={styles.bannerHint}>{busy === 'banner' ? <ActivityIndicator color="#fff" /> : <Text style={styles.hintText}>{t('photo_banner')}  ·  {t('change_photo')}</Text>}</View>
          </Pressable>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Pressable onPress={() => pick('avatar')} accessibilityRole="button" accessibilityLabel={`${t('photo_logo')}: ${t('change_photo')}`}>
            <Avatar uri={avatar} mono={name} size={84} radius={22} />
            {busy === 'avatar' ? <View style={styles.avatarBusy}><ActivityIndicator color="#fff" /></View> : null}
          </Pressable>
          <Button label={`${isCreator ? t('photo_logo') : t('change_photo')}`} ghost onPress={() => pick('avatar')} />
        </View>

        <Field label={t('name')}><TextInput value={name} onChangeText={setName} maxLength={80} style={styles.input} accessibilityLabel={t('name')} /></Field>
        <Field label={t('bio')}>
          <TextInput value={bio} onChangeText={setBio} maxLength={isCreator ? 300 : 160} multiline style={[styles.input, { minHeight: 96, textAlignVertical: 'top' }]} accessibilityLabel={t('bio')} />
          <Text style={styles.small}>{bio.length} / {isCreator ? 300 : 160}</Text>
        </Field>

        {!isCreator ? (
          <Field label={t('onb_interests_t')}>
            <View style={styles.wrap}>{CATEGORIES.map((k) => <Pill key={k.id} label={t(k.label)} active={interests.includes(k.id)} onPress={() => setInterests((s) => (s.includes(k.id) ? s.filter((x) => x !== k.id) : [...s, k.id]))} />)}</View>
          </Field>
        ) : null}
        {isCreator ? (
          <>
            <Field label={t('category')}>
              <View style={styles.wrap}>{CATEGORIES.map((k) => <Pill key={k.id} label={t(k.label)} active={category === k.id} onPress={() => { setCategory(k.id); setSecondary((s) => s.filter((x) => x !== k.id)); }} />)}</View>
            </Field>
            <Field label={t('cats_more')}>
              <View style={styles.wrap}>{CATEGORIES.filter((k) => k.id !== category).map((k) => <Pill key={k.id} label={t(k.label)} active={secondary.includes(k.id)} onPress={() => toggleSecondary(k.id)} />)}</View>
            </Field>
            <Field label={t('main_button')}>
              {cta ? <Text style={[styles.small, { alignSelf: 'flex-start' }]}>{t('cta_hint')}</Text> : null}
              <View style={styles.wrap}>{CTA_OPTIONS.filter((k) => ctaVisible(k.id, Platform.OS)).map((k) => <Pill key={k.id} label={t(k.label)} active={cta === k.id} onPress={() => setCta(cta === k.id ? null : k.id)} />)}</View>
            </Field>
            <Pressable onPress={() => setSoon(!soon)} style={styles.check} accessibilityRole="checkbox" accessibilityState={{ checked: soon }}>
              <View style={[styles.box, soon && { backgroundColor: C.lime, borderColor: C.lime }]}>{soon ? <Text style={{ color: C.ink, fontWeight: '800' }}>✓</Text> : null}</View>
              <Text style={[styles.text, { flex: 1 }]}>{t('release_soon')}</Text>
            </Pressable>
            <Field label={`${t('links')} (${links.length}/8)`}>
              {links.map((l, i) => (
                <View key={i} style={styles.linkRow}>
                  <View style={{ flex: 1, gap: 6 }}>
                    <TextInput value={l.url} onChangeText={(v) => setLinks((x) => x.map((y, j) => (j === i ? { ...y, url: v } : y)))} placeholder="https://" placeholderTextColor={C.muted}
                      autoCapitalize="none" autoCorrect={false} keyboardType="url" style={styles.input} accessibilityLabel={`${t('links')} ${i + 1}`} />
                    <TextInput value={l.label} onChangeText={(v) => setLinks((x) => x.map((y, j) => (j === i ? { ...y, label: v } : y)))} placeholder={t('link_label')} placeholderTextColor={C.muted}
                      maxLength={40} style={[styles.input, { paddingVertical: 9 }]} accessibilityLabel={t('link_label')} />
                  </View>
                  <Pressable onPress={() => setLinks((x) => x.filter((_, j) => j !== i))} style={styles.remove} accessibilityRole="button" accessibilityLabel={t('remove')} hitSlop={6}>
                    <Text style={{ color: C.danger, fontWeight: '700' }}>{t('remove')}</Text>
                  </Pressable>
                </View>
              ))}
              {links.length < 8 ? <Button label={`+ ${t('add_link')}`} ghost onPress={() => setLinks((x) => [...x, { url: '', label: '' }])} /> : null}
            </Field>
          </>
        ) : null}

        {err ? <Text style={{ color: C.danger }} accessibilityLiveRegion="polite">{err}</Text> : null}
        {ok ? <Text style={{ color: C.accent }} accessibilityLiveRegion="polite">{t('saved_ok')}</Text> : null}
        {loadFailed ? (
          <View style={{ gap: 8 }}>
            <Text style={{ color: C.danger, fontSize: 15 }} accessibilityRole="alert">{t('net_err_p')}</Text>
            <Button label={t('retry')} ghost onPress={() => setLoadTry((n) => n + 1)} />
          </View>
        ) : null}
        <Button label={busy === 'save' ? '...' : t('save_changes')} onPress={save} disabled={!!busy || loadFailed || !name.trim() || (isCreator && !category)} />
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
  bannerBox: { height: 120, borderRadius: 16, overflow: 'hidden', backgroundColor: C.surface2, justifyContent: 'flex-end' },
  bannerHint: { backgroundColor: 'rgba(0,0,0,0.45)', padding: 10, alignItems: 'center' },
  hintText: { color: '#fff', fontWeight: '700' },
  avatarBusy: { position: 'absolute', inset: 0, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' } as any,
  label: { color: C.text, fontSize: 15, lineHeight: 20, fontWeight: '700' },
  input: { ...field(), paddingVertical: 14 },
  small: { color: C.muted, fontSize: 13, lineHeight: 18, alignSelf: 'flex-end' },
  text: { color: C.text2, fontSize: 15, lineHeight: 21 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  check: { flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 44 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: C.muted, alignItems: 'center', justifyContent: 'center' },
  linkRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  remove: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
}));
