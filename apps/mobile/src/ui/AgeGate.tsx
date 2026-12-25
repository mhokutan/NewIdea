// Before anything else in the app (lib/age-signal): no request, no counter and no video until the phone has answered.
// With the switch off the app is drawn at once and nothing is asked.
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState, type ReactNode } from 'react';
import { Alert, ScrollView, View } from 'react-native';

import { AGE_SIGNAL, AGE_WAIT_MS, closedFor } from '@/lib/age-signal';
import { askPhoneAge } from '@/lib/age-signal-now';
import { api, ApiError } from '@/lib/api';
import { deleteAccountFlow } from '@/lib/delete-account';
import { t } from '@/lib/i18n';
import { openMail } from '@/lib/mail';
import { turnOffRaceNews } from '@/lib/push';
import { turnOffReminder } from '@/lib/reminder';
import { C, F, themed } from '@/lib/theme';
import { hasSession, signOut } from '@/lib/use-me';
import { Button } from '@/ui/Pill';
import { Text } from '@/ui/Text';

export function AgeGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'wait' | 'open' | 'closed'>(AGE_SIGNAL ? 'wait' : 'open');
  useEffect(() => {
    if (!AGE_SIGNAL) return;
    let alive = true;
    const id = setTimeout(() => setState((s) => (s === 'wait' ? 'open' : s)), AGE_WAIT_MS);
    askPhoneAge().then((age) => { if (!alive) return; clearTimeout(id); setState(closedFor(age) ? 'closed' : 'open'); });
    return () => { alive = false; clearTimeout(id); };
  }, []);
  if (state === 'wait') return null; // the splash is still up
  return state === 'closed' ? <Closed /> : children;
}

function Closed() {
  const [account, setAccount] = useState(false);
  useEffect(() => {
    SplashScreen.hideAsync();
    turnOffReminder();
    hasSession().then((yes) => { setAccount(yes); if (yes) turnOffRaceNews(true, true); });
  }, []);
  const remove = () => Alert.alert(t('delete_account'), t('delete_q'), [
    { text: t('cancel'), style: 'cancel' },
    { text: t('delete_account'), style: 'destructive', onPress: async () => {
      const r = await deleteAccountFlow('age-gate', api.deleteAccount, api.me,
        (e) => ({ signedOut: e instanceof ApiError && e.status === 401, noAnswer: !(e instanceof ApiError) || e.status === 0 }));
      Alert.alert(t('delete_account'), t(r === 'failed' ? 'delete_failed' : r === 'done' ? 'delete_done' : 'err_signed_out'));
      if (r !== 'failed') { await signOut(); setAccount(false); }
    } },
  ]);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={styles.box}>
      <Text style={styles.title} accessibilityRole="header">{t('age_closed_t')}</Text>
      <Text style={styles.text}>{t('age_closed_p')}</Text>
      <View style={styles.buttons}>
        <Button label={t('help_contact')} ghost onPress={() => openMail('support@promovote.com')} />
        {account ? <Button label={t('delete_account')} ghost onPress={remove} /> : null}
      </View>
    </ScrollView>
  );
}

const styles = themed(() => ({
  box: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 12, width: '100%', maxWidth: 480, alignSelf: 'center' },
  title: { color: C.text, fontSize: 28, lineHeight: 33, ...F.display },
  text: { color: C.text2, fontSize: 16, lineHeight: 23 },
  buttons: { gap: 10, marginTop: 16 },
}));
