// The "More" menu on promos and creator pages: Report (with reasons) and Block, in one sheet whose content
// changes in place. iOS cannot stack a second modal while one closes, so a sign in step waits for onDismissed.
import { useRef, useState, type ReactNode } from 'react';

import { api } from '@/lib/api';
import { asMember } from '@/lib/gate';
import { t } from '@/lib/i18n';
import { openMail } from '@/lib/mail';
import { useMe } from '@/lib/use-me';
import { Sheet } from './Sheet';

type Key = Parameters<typeof t>[0];
const REASONS: [string, Key][] = [
  ['spam_or_scam', 'r_spam'], ['impersonation', 'r_impersonation'], ['hate_or_harassment', 'r_hate'], ['violence', 'r_violence'],
  ['nudity_or_sexual', 'r_sexual'], ['malicious_link', 'r_link'], ['copyright', 'r_copyright'], ['trademark', 'r_trademark'],
  ['minor', 'r_minor'], ['undisclosed_ai', 'r_ai'], ['other', 'r_other'],
];
const PROFILE_REASONS = new Set(['spam_or_scam', 'impersonation', 'hate_or_harassment', 'nudity_or_sexual', 'malicious_link', 'trademark', 'minor', 'other']);

export function ReportMenu({ visible, onClose, kind, id, handle, onBlocked, onError, onReopen, details }: {
  visible: boolean; onClose: () => void; kind: 'promo' | 'profile'; id: string; handle: string;
  onBlocked: () => void; onError?: () => void; onReopen?: () => void;
  /** Lines and buttons above Report on the first step (what a small reel could not show). A button runs once the sheet
   * is gone, so it may open the next one. */
  details?: { text: ReactNode; actions: { label: string; run: () => void }[] };
}) {
  const { me } = useMe();
  const [step, setStep] = useState<'menu' | 'report' | 'done'>('menu');
  const next = useRef<(() => void) | null>(null);
  const close = (then?: () => void) => { next.current = then || null; onClose(); };
  const dismissed = () => { setStep('menu'); const n = next.current; next.current = null; n?.(); };
  // Guests and users without a profile sign in first; then the menu comes back on the report step, or the block runs.
  const report = async (reason: string) => {
    if (!me?.profile) { close(() => asMember(() => { setStep('report'); onReopen?.(); })); return; }
    try { await api.report(kind, id, reason); setStep('done'); } catch { close(onError); }
  };
  // The bare request waits for the sign in (review 2026-12-22): a step that first closes this menu never ran, because
  // the menu was already closed by then, and the block was lost without a word.
  const doBlock = async () => { try { await api.block(handle); onBlocked(); } catch { onError?.(); } };
  const block = () => close(me?.profile ? doBlock : () => asMember(doBlock));

  const content = step === 'menu' ? {
    actions: [
      ...(details?.actions ?? []).map((a) => ({ label: a.label, onPress: () => close(a.run) })),
      { label: t('report'), onPress: () => setStep('report') },
      { label: `${t('block')} @${handle}`, tone: 'danger' as const, onPress: block },
      { label: t('cancel'), onPress: () => close() },
    ],
  } : step === 'report' ? {
    title: t('report_t'),
    actions: [
      ...REASONS.filter(([code]) => kind === 'promo' || PROFILE_REASONS.has(code)).map(([code, key]) => ({ label: t(key), onPress: () => report(code) })),
      ...(!me?.profile ? [{ label: t('report_email'), onPress: () => close(() => openMail('support@promovote.com', `Report ${kind} ${kind === 'promo' ? id : '@' + handle}`)) }] : []),
      { label: t('cancel'), onPress: () => close() },
    ],
  } : {
    title: t('report_thanks_t'), text: t('report_thanks_p'),
    actions: [{ label: t('ok'), onPress: () => close() }],
  };
  return <Sheet visible={visible} {...content} onClose={() => close()} onDismissed={dismissed}>{step === 'menu' ? details?.text : null}</Sheet>;
}
