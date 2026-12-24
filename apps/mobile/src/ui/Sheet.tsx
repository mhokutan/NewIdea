// Bottom sheet used for sign in prompts, the promo menu and confirmations.
// iOS cannot present a new modal (sign in, edit profile) while this one is still closing, so navigation
// after a sheet goes through onDismissed, which fires once the sheet is fully gone.
import { useEffect, useRef, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Text } from '@/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '@/lib/i18n';
import { C, R, F, themed } from '@/lib/theme';
import { useHoldIntro } from '@/lib/use-hold-intro';
import { PAGE } from '@/lib/window-shape';
import { Icon } from './Icon';

export type SheetAction = { label: string; onPress: () => void; tone?: 'primary' | 'danger' | 'plain' };

export function Sheet({ visible, title, text, actions, onClose, onDismissed, children, closeButton, onShow }: {
  visible: boolean; title?: string; text?: string; actions: SheetAction[]; onClose: () => void; onDismissed?: () => void;
  /** Own content above the buttons; `closeButton` adds an X next to the title. */
  children?: ReactNode; closeButton?: boolean; onShow?: () => void;
}) {
  useHoldIntro(visible);
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const was = useRef(visible);
  const dismissed = useRef(onDismissed);
  useEffect(() => { dismissed.current = onDismissed; });
  // Android and web have no onDismiss; there the next screen can open right away.
  useEffect(() => {
    if (was.current && !visible && Platform.OS !== 'ios') dismissed.current?.();
    was.current = visible;
  }, [visible]);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent onShow={onShow}
      onDismiss={Platform.OS === 'ios' ? () => dismissed.current?.() : undefined}>
      <View style={styles.stage}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('close')} />
      <View style={[styles.sheet, PAGE, { paddingBottom: insets.bottom + 16 }]} accessibilityViewIsModal>
        <View style={styles.grab} />
        {closeButton ? (
          <View style={styles.head}>
            <Text style={[styles.title, { flex: 1 }]} accessibilityRole="header">{title}</Text>
            <Pressable onPress={onClose} style={styles.x} accessibilityRole="button" accessibilityLabel={t('close')}><Icon name="close" size={20} color={C.text} /></Pressable>
          </View>
        ) : title ? <Text style={styles.title} accessibilityRole="header">{title}</Text> : null}
        {text ? <Text style={styles.text}>{text}</Text> : null}
        <ScrollView style={{ maxHeight: height * 0.7 }} contentContainerStyle={{ marginTop: 8 }} bounces={false}>
          {children}
          {actions.map((a) => (
            <Pressable key={a.label} onPress={a.onPress} accessibilityRole="button" android_ripple={{ color: C.line }}
              style={({ pressed }) => [styles.btn, a.tone === 'primary' && styles.primary, pressed && { opacity: 0.7 }]}>
              <Text maxFontSizeMultiplier={1.4} style={[styles.btnText, a.tone === 'primary' && styles.primaryText, a.tone === 'danger' && { color: C.danger }]}>{a.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      </View>
    </Modal>
  );
}

const styles = themed(() => ({
  stage: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: { backgroundColor: C.surface, borderTopLeftRadius: R.lg, borderTopRightRadius: R.lg, paddingHorizontal: 20, paddingTop: 10, gap: 6 },
  grab: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.line, marginBottom: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  x: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  title: { color: C.text, fontSize: 22, lineHeight: 27, ...F.display },
  text: { color: C.text2, fontSize: 15, lineHeight: 21 },
  btn: { minHeight: 52, justifyContent: 'center', paddingVertical: 8 },
  primaryText: { color: C.bg, ...F.display, letterSpacing: -0.1, fontSize: 16 },
  primary: { backgroundColor: C.text, borderRadius: 16, alignItems: 'center', paddingHorizontal: 18, marginBottom: 6 },
  btnText: { color: C.text, fontSize: 17, lineHeight: 22, fontWeight: '600' },
}));
