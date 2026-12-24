// "Have an invite code?" (1.2.0): a link that opens one field for the code from the web invite page, then the invite
// screen (/z/<code>). The parent puts it inside KeyboardSafeScroll; the field and its button stay together.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Text, TextInput } from '@/ui/Text';

import { t } from '@/lib/i18n';
import { cleanInviteCode } from '@/lib/invite-code';
import { KeyboardGroup } from '@/ui/KeyboardSafe';
import { Z } from './ChainArt';
import { ArrowButton, FONT } from './ChainViews';

/** onOpened: called before the invite screen opens (the intro popup closes itself there). */
export function InviteCodeEntry({ onOpened }: { onOpened?: () => void }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [bad, setBad] = useState(false);
  const submit = () => {
    const c = cleanInviteCode(code);
    if (!c) { setBad(true); return; }
    setOpen(false); setCode(''); setBad(false);
    // In the intro popup: close it first and push after its fade, like the popup's own button (iOS shows one modal at a time).
    if (onOpened) { onOpened(); setTimeout(() => router.push(`/z/${c}` as never), 200); }
    else router.push(`/z/${c}` as never);
  };
  if (!open) return (
    <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={t('inv_code_q')} style={({ pressed }) => [s.link, pressed && { opacity: 0.7 }]}>
      <Text style={s.linkText}>{t('inv_code_q')}</Text>
    </Pressable>
  );
  return (
    <KeyboardGroup style={s.box}>
      <TextInput value={code} onChangeText={(v) => { setCode(v); setBad(false); }} placeholder={t('inv_code_ph')} placeholderTextColor={Z.muted}
        autoCapitalize="characters" autoCorrect={false} autoFocus maxLength={60} returnKeyType="go" onSubmitEditing={submit}
        style={s.input} accessibilityLabel={t('inv_code_ph')} />
      {bad ? <Text style={s.error} accessibilityLiveRegion="polite">{t('inv_code_bad')}</Text> : null}
      <ArrowButton label={t('inv_code_open')} onPress={submit} />
    </KeyboardGroup>
  );
}

const s = StyleSheet.create({
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontFamily: FONT.b6, fontSize: 15, color: Z.muted, textDecorationLine: 'underline', textAlign: 'center' },
  box: { alignSelf: 'stretch', marginTop: 8 },
  input: { minHeight: 52, borderRadius: 16, backgroundColor: Z.section, color: Z.white, paddingHorizontal: 16, fontFamily: FONT.b6, fontSize: 16 },
  error: { fontFamily: FONT.b6, fontSize: 14, lineHeight: 20, color: Z.white, marginTop: 8 },
});
