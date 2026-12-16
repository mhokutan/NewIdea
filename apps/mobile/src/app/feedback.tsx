// Geri bildirim (in-app feedback, 2026-12-09, Hauling Empire pattern; docs/geri-bildirim.md). Open to everyone from the
// Profile tab, guests too. Pick a category, write up to 2000 characters, see the small diagnostics that go along
// (app version, platform and OS version, device model, language; nothing that names the person), send. Below: the
// person's own messages with the team's answers; opening this screen marks new answers as seen.
// All text from people and from the team is shown as plain Text.
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text, TextInput } from '@/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { diagnostics, failCode, failStatus, feedbackApi } from '@/lib/feedback-api';
import { checkFeedback, counter, diagLine, FB_CATEGORIES, fbText, PER_DAY, sendErrorKey, TEXT_MAX, type FbCategory, type FbItem, type FbKey } from '@/lib/feedback-text';
import { lang } from '@/lib/i18n';
import { C, F, themed } from '@/lib/theme';
import { KeyboardGroup, KeyboardSafeScroll } from '@/ui/KeyboardSafe';
import { Button } from '@/ui/Pill';
import { useFormOpen } from '@/ui/chain/nav';

const tx = (k: FbKey, vars?: Record<string, string | number>) => fbText(k, lang, vars);
const shortDate = (iso: string) => { const d = new Date(iso); return isNaN(+d) ? '' : d.toLocaleDateString(lang, { day: 'numeric', month: 'short' }); };

export default function FeedbackScreen() {
  useFormOpen(); // third audit G5: chain links and notifications never close this form
  const insets = useSafeAreaInsets();
  const [category, setCategory] = useState<FbCategory | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<FbKey | null>(null);
  const [sent, setSent] = useState(false);
  const [items, setItems] = useState<FbItem[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // Answers that were new when the screen opened keep their "New answer" mark while it stays open.
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [diag] = useState(diagnostics);

  const load = useCallback(() => {
    feedbackApi.mine().then((r) => {
      setLoadFailed(false);
      const unseen = r.items.filter((x) => x.reply && !x.replySeen).map((x) => x.id);
      if (unseen.length) setFresh((s) => new Set([...s, ...unseen]));
      setItems(r.items.map((x) => (x.reply ? { ...x, replySeen: true } : x)));
      unseen.forEach((id) => { feedbackApi.seen(id).catch(() => {}); });
    }).catch(() => { setLoadFailed(true); setItems((x) => x || []); });
  }, []);
  useEffect(() => { load(); }, [load]);

  const send = async () => {
    const problem = checkFeedback(category, text);
    if (problem) { setErr(problem); return; }
    setBusy(true); setErr(null);
    try {
      const r = await feedbackApi.send(category!, text.trim());
      if (r.item) { const item = r.item; setItems((x) => [item, ...(x || [])]); } else load();
      setSent(true); setText(''); setCategory(null);
    } catch (e) {
      setErr(sendErrorKey(failStatus(e), failCode(e)));
    } finally { setBusy(false); }
  };

  const count = counter(text, lang);
  const errVars = { n: PER_DAY, max: TEXT_MAX };
  return (
    <View style={styles.root}>
      {/* The title bar stays put above the scrolling form and covers the status bar area, so text never scrolls under
          the clock and battery (Mac mini test 2, ekran 39). */}
      <View style={[styles.top, styles.bar, { paddingTop: insets.top + 8 }]}>
        <Text style={styles.h1} accessibilityRole="header" maxFontSizeMultiplier={1.4}>{tx('fb_title')}</Text>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={tx('fb_close')} hitSlop={6} style={styles.close}>
          <Text style={styles.closeText} accessible={false}>✕</Text>
        </Pressable>
      </View>
      {/* The message and "Send" scroll above the keyboard together (Mac mini test 5: on iPhone SE and small Android
          "Send" was under the keyboard). */}
      <KeyboardSafeScroll sheet style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingTop: 8, paddingBottom: insets.bottom + 40, gap: 16 }}>

        {sent ? (
          <View style={styles.card} accessibilityLiveRegion="polite">
            <Text style={styles.h2} accessibilityRole="header">{tx('fb_thanks_t')}</Text>
            <Text style={styles.text}>{tx('fb_thanks_p')}</Text>
            <Button label={tx('fb_again')} ghost onPress={() => { setSent(false); setErr(null); }} />
          </View>
        ) : (
          <View style={{ gap: 14 }}>
            <Text style={styles.text}>{tx('fb_intro')}</Text>
            <View style={{ gap: 8 }}>
              <Text style={styles.label} nativeID="fb-cat">{tx('fb_cat_label')}</Text>
              <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={tx('fb_cat_label')}>
                {FB_CATEGORIES.map((k) => {
                  const on = category === k;
                  return (
                    <Pressable key={k} onPress={() => { setCategory(k); if (err === 'fb_err_category') setErr(null); }} accessibilityRole="radio" accessibilityState={{ checked: on }}
                      hitSlop={{ top: 5, bottom: 5 }} style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && { opacity: 0.8 }]}>
                      <Text style={[styles.chipText, on && styles.chipTextOn]} maxFontSizeMultiplier={1.4}>{tx(`fb_cat_${k}` as FbKey)}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            {/* The field and "Send" stay together above the keyboard; the group holds nothing tall under the field
                (Mac mini test 6: with the diagnostics box between them the group was taller than the room left above
                the keyboard on a 360 x 640 Android, so "Send" could not be shown). The error sits above the field. */}
            <KeyboardGroup style={{ gap: 10 }}>
              {err ? <Text style={styles.err} accessibilityRole="alert" accessibilityLiveRegion="assertive">{tx(err, errVars)}</Text> : null}
              <View style={{ gap: 8 }}>
                <Text style={styles.label}>{tx('fb_text_label')}</Text>
                <TextInput value={text} onChangeText={(v) => { setText(v); if (err && err !== 'fb_err_category') setErr(null); }} multiline maxLength={TEXT_MAX + 200}
                  placeholder={tx(category ? (`fb_ph_${category}` as FbKey) : 'fb_ph_idea')} placeholderTextColor={C.muted}
                  style={[styles.input, count.over && { borderColor: C.danger }]} accessibilityLabel={tx('fb_text_label')} accessibilityHint={count.label} />
                <Text style={[styles.small, { alignSelf: 'flex-end' }, count.over && { color: C.danger, fontWeight: '700' }]} accessibilityLiveRegion="polite">{count.label}</Text>
              </View>
              <Button label={busy ? tx('fb_sending') : tx('fb_send')} onPress={send} disabled={busy} />
            </KeyboardGroup>
            <View style={styles.diag} accessible accessibilityLabel={`${tx('fb_diag_label')} ${diagLine(diag)}. ${tx('fb_diag_note')}`}>
              <Text style={styles.small}>{tx('fb_diag_label')}</Text>
              <Text style={styles.diagText}>{diagLine(diag)}</Text>
              <Text style={styles.small}>{tx('fb_diag_note')}</Text>
            </View>
          </View>
        )}

        <View style={{ gap: 10, marginTop: 8 }}>
          <Text style={styles.h2} accessibilityRole="header">{tx('fb_mine_t')}</Text>
          {items === null ? <ActivityIndicator color={C.accent} /> : !items.length ? (
            <Text style={styles.small}>{loadFailed ? tx('fb_mine_offline') : tx('fb_mine_empty')}</Text>
          ) : items.map((it) => <Message key={it.id} item={it} isNew={fresh.has(it.id)} />)}
        </View>
      </KeyboardSafeScroll>
    </View>
  );
}

function Message({ item, isNew }: { item: FbItem; isNew: boolean }) {
  const status = tx(`fb_status_${item.status}` as FbKey);
  const cat = tx(`fb_cat_${item.category}` as FbKey);
  return (
    <View style={styles.msg}>
      <View style={styles.msgHead}>
        <Text style={styles.msgCat}>{cat}</Text>
        <Text style={styles.small}>{shortDate(item.createdAt)}  ·  {status}</Text>
      </View>
      <Text style={styles.msgText}>{item.text}</Text>
      {item.reply ? (
        <View style={styles.reply}>
          <View style={styles.msgHead}>
            <Text style={styles.replyFrom}>{tx('fb_reply_from')}</Text>
            {isNew ? <Text style={styles.newTag}>{tx('fb_reply_new')}</Text> : item.repliedAt ? <Text style={styles.small}>{shortDate(item.repliedAt)}</Text> : null}
          </View>
          <Text style={styles.msgText}>{item.reply}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: C.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  bar: { paddingHorizontal: 16, paddingBottom: 10, backgroundColor: C.bg, borderBottomWidth: 1, borderBottomColor: C.line, zIndex: 1 },
  h1: { color: C.text, fontSize: 24, flexShrink: 1, ...F.display },
  h2: { color: C.text, fontSize: 17, ...F.display },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  closeText: { color: C.text, fontSize: 17, fontWeight: '700' },
  card: { backgroundColor: C.surface, borderRadius: 18, padding: 18, gap: 10, borderWidth: 1, borderColor: C.line },
  text: { color: C.text2, fontSize: 15, lineHeight: 22 },
  label: { color: C.text2, fontSize: 13, fontWeight: '600' },
  small: { color: C.muted, fontSize: 13, lineHeight: 18 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 34, justifyContent: 'center', paddingVertical: 6, paddingHorizontal: 14, borderRadius: 99, borderWidth: 1, borderColor: C.line },
  chipOn: { backgroundColor: C.text, borderColor: C.text },
  chipText: { color: C.text2, fontWeight: '600', fontSize: 14 },
  chipTextOn: { color: C.bg },
  input: { backgroundColor: C.surface, color: C.text, fontSize: 15, lineHeight: 21, borderRadius: 12, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, paddingVertical: 12, height: 120, textAlignVertical: 'top' },
  diag: { gap: 2, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, backgroundColor: C.surface2 },
  diagText: { color: C.text, fontSize: 13, fontWeight: '600' },
  err: { color: C.danger, fontSize: 14, fontWeight: '600', lineHeight: 20 },
  msg: { backgroundColor: C.surface, borderRadius: 14, padding: 14, gap: 6, borderWidth: 1, borderColor: C.line },
  msgHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  msgCat: { color: C.text, fontSize: 13, fontWeight: '800' },
  msgText: { color: C.text2, fontSize: 14, lineHeight: 20 },
  reply: { marginTop: 4, padding: 12, borderRadius: 12, backgroundColor: C.surface2, gap: 4 },
  replyFrom: { color: C.text, fontSize: 13, fontWeight: '700' },
  newTag: { color: C.pink, fontSize: 12, fontWeight: '800' },
}));
