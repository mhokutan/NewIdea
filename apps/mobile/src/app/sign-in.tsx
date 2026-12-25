// Sign in: Apple (iOS) and Google (iOS and Android) with native sheets, both free.
// Email code sign in sits behind a "Continue with email" link. Until email sending is enabled the server
// only accepts it for the app review account; other emails get EMAIL_LOGIN_SOON.
import * as AppleAuthentication from 'expo-apple-authentication';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';
import { Text, TextInput } from '@/ui/Text';

import { APP_NAME } from '@/lib/brand.js';
import { api } from '@/lib/api';
import { authClient } from '@/lib/auth';
import { dropWaitingTap } from '@/lib/gate';
import { t } from '@/lib/i18n';
import { appleAvailable, EMAIL_LOGIN, googleAvailable, type Result, signInWithApple, signInWithGoogle } from '@/lib/social-sign-in';
import { C, F, field, themed, theme } from '@/lib/theme';
import { codeFailKey, signInFailKey } from '@/lib/sign-in-text';
import { refreshMe } from '@/lib/use-me';
import { Icon } from '@/ui/Icon';
import { KeyboardGroup, KeyboardSafeScroll } from '@/ui/KeyboardSafe';
import { Button } from '@/ui/Pill';

export default function SignIn() {
  const [apple, setApple] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [emailOpen, setEmailOpen] = useState(EMAIL_LOGIN);
  useEffect(() => { appleAvailable().then(setApple); api.event('sign_in_view'); }, []);
  // Closed in any way (Not now, swipe, Android back) without a sign in: the tap that opened it is over.
  const signedIn = useRef(false);
  const open = useRef(true);
  useEffect(() => { open.current = true; return () => { open.current = false; if (!signedIn.current) dropWaitingTap(); }; }, []);
  const google = googleAvailable();

  const done = async (r: Result, provider?: 'apple' | 'google') => {
    setBusy(false);
    // Close the modal instead of replacing it: replace stacked a second copy of the tabs (and its video
    // players) under the first one, which also broke the iOS share sheet.
    if (r.ok) {
      signedIn.current = true;
      // Dismiss first, then load the account once the modal is gone: the account update can open the
      // onboarding sheet, and iOS refuses to show a sheet while this modal is still closing.
      api.event('sign_in_done');
      api.event(provider === 'apple' ? 'sign_in_apple' : provider === 'google' ? 'sign_in_google' : 'sign_in_email'); // lib/app-events
      // Closed with "Not now" while the request was on its way: signed in anyway, but no other screen is closed for it.
      if (open.current) { if (router.canDismiss()) router.dismiss(); else router.navigate('/'); }
      setTimeout(() => { refreshMe(); }, 600);
      return;
    }
    if (r.cancelled) return;
    // Apple and Google: a plain sentence in the app language, the technical detail only in the log (PV-15).
    if (provider) {
      console.warn(`[sign-in] ${provider} failed:`, r.message || 'no message');
      setErr(t(signInFailKey(provider, { google, email: EMAIL_LOGIN })));
      return;
    }
    setErr(r.message || t('error'));
  };

  return (
    // The form scrolls above the keyboard (Mac mini test 5: on iPhone SE and small Android "Send code" was under it).
    <View style={styles.root}>
      <Pressable onPress={() => (router.canDismiss() ? router.dismiss() : router.navigate('/'))} style={styles.close} accessibilityRole="button" accessibilityLabel={t('not_now')} hitSlop={8}>
        <Text style={styles.closeText}>{t('not_now')}</Text>
      </Pressable>
      <KeyboardSafeScroll sheet style={styles.fill} contentContainerStyle={styles.scroll}>
      <View style={styles.box}>
        <Image source={require('../../assets/images/icon.png')} style={styles.logo} accessibilityIgnoresInvertColors accessibilityLabel={APP_NAME} />
        <Text style={styles.title} accessibilityRole="header">{t('sign_in_t')}</Text>
        <View style={styles.values}>
          {([['chevrons', 'value_call'], ['star', 'value_result'], ['save', 'value_save']] as const).map(([icon, key]) => (
            <View key={key} style={styles.value}>
              <View style={styles.valueIcon}><Icon name={icon} size={22} color={C.accent} /></View>
              <Text style={styles.valueText}>{t(key)}</Text>
            </View>
          ))}
        </View>
        {apple ? (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={theme.scheme === 'light' ? AppleAuthentication.AppleAuthenticationButtonStyle.BLACK : AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
            cornerRadius={16}
            style={{ height: 52 }}
            onPress={async () => { setBusy(true); setErr(''); done(await signInWithApple(), 'apple'); }}
          />
        ) : null}
        {google ? (
          <Pressable onPress={async () => { setBusy(true); setErr(''); done(await signInWithGoogle(), 'google'); }} disabled={busy}
            style={({ pressed }) => [styles.google, (pressed || busy) && { opacity: 0.7 }]} accessibilityRole="button">
            <Image source={require('../../assets/images/google-g.png')} style={{ width: 20, height: 20 }} accessibilityIgnoresInvertColors />
            <Text style={styles.googleText}>{t('with_google')}</Text>
          </Pressable>
        ) : null}
        {emailOpen ? <EmailCode onDone={done} /> : (
          <Pressable onPress={() => setEmailOpen(true)} style={styles.emailLink} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.emailLinkText}>{t('with_email')}</Text>
          </Pressable>
        )}
        {err ? <Text style={styles.err} accessibilityLiveRegion="polite">{err}</Text> : null}
        <Text style={styles.fine}>{t('legal_note')}</Text>
        <View style={styles.legal}>
          {([['help_terms', 'https://promovote.com/terms'], ['help_privacy', 'https://promovote.com/privacy']] as const).map(([k, url]) => (
            <Pressable key={k} onPress={() => Linking.openURL(url)} style={styles.legalLink} accessibilityRole="link"><Text style={styles.fineLink}>{t(k)}</Text></Pressable>
          ))}
        </View>
      </View>
      </KeyboardSafeScroll>
    </View>
  );
}

function EmailCode({ onDone }: { onDone: (r: Result) => void }) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [err, setErr] = useState('');
  const clean = email.trim().toLowerCase();
  // One request at a time: Return and the button can both send now, and a second code would void the first.
  const busy = useRef(false);
  const [sending, setSending] = useState(false);
  const once = (fn: () => Promise<void>) => async () => { if (busy.current) return; busy.current = true; setSending(true); try { await fn(); } catch { setErr(t('net_err_p')); } finally { busy.current = false; setSending(false); } };
  const send = once(async () => {
    if (!/^\S+@\S+\.\S+$/.test(clean)) return setErr(t('email_wrong'));
    const r = await authClient.emailOtp.sendVerificationOtp({ email: clean, type: 'sign-in' });
    if (r.error) return setErr(t(codeFailKey(r.error)));
    setErr(''); setStep('code');
  });
  const verify = once(async () => {
    const r = await authClient.signIn.emailOtp({ email: clean, otp: code.trim() });
    if (!r.error) { setErr(''); return onDone({ ok: true }); }
    const key = codeFailKey(r.error);
    // This code can not work any more: back to the address, one tap from a new one.
    if (key === 'code_old') { setCode(''); setStep('email'); }
    setErr(t(key));
  });
  return (
    <KeyboardGroup style={{ gap: 12, marginTop: 8 }}>
      {step === 'email' ? (
        <TextInput value={email} onChangeText={setEmail} placeholder={t('email')} placeholderTextColor={C.muted} style={styles.input}
          autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" accessibilityLabel={t('email')}
          returnKeyType="send" onSubmitEditing={send} enablesReturnKeyAutomatically />
      ) : (
        <TextInput value={code} onChangeText={setCode} placeholder={t('code')} placeholderTextColor={C.muted} style={[styles.input, styles.code]}
          keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} accessibilityLabel={t('code')}
          returnKeyType="done" onSubmitEditing={() => { if (code.trim().length === 6) verify(); }} />
      )}
      {err ? <Text style={styles.err} accessibilityLiveRegion="polite">{err}</Text> : null}
      <Button label={sending ? '...' : step === 'email' ? t('send_code') : t('verify')} onPress={step === 'email' ? send : verify} disabled={sending || (step === 'code' && code.trim().length !== 6)} ghost />
    </KeyboardGroup>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: C.bg },
  fill: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center' },
  box: { padding: 20, gap: 14, width: '100%', maxWidth: 480, alignSelf: 'center' },
  close: { position: 'absolute', top: Platform.OS === 'ios' ? 16 : 40, right: 16, minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22, backgroundColor: C.bg, zIndex: 2 },
  closeText: { color: C.text2, fontSize: 15, fontWeight: '600' },
  logo: { width: 72, height: 72, borderRadius: 18, marginBottom: 6 },
  values: { gap: 18, marginTop: 6, marginBottom: 18 },
  value: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  valueIcon: { width: 28, alignItems: 'center' },
  valueText: { color: C.text, fontSize: 16, lineHeight: 22, flex: 1 },
  title: { color: C.text, fontSize: 32, lineHeight: 37, ...F.display },
  text: { color: C.text2, fontSize: 15, lineHeight: 20, marginBottom: 6 },
  // Google branding guidelines: white button, #747775 border, standard G logo, "Continue with Google".
  google: { height: 52, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1, borderColor: '#747775', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  googleText: { color: '#1f1f1f', fontWeight: '500', fontSize: 15 },
  input: { ...field(), paddingVertical: 14 },
  code: { letterSpacing: 8, fontSize: 22, textAlign: 'center' },
  err: { color: C.danger, fontSize: 14, lineHeight: 19 },
  emailLink: { alignSelf: 'center', minHeight: 44, justifyContent: 'center' },
  emailLinkText: { color: C.text2, fontSize: 14, fontWeight: '600', textDecorationLine: 'underline' },
  legal: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, marginTop: -8 },
  legalLink: { minHeight: 44, justifyContent: 'center' },
  fineLink: { color: C.text2, fontSize: 14, lineHeight: 19, fontWeight: '600', textDecorationLine: 'underline' },
  fine: { color: C.muted, fontSize: 13, lineHeight: 18, marginTop: 6 },
}));
