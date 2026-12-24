// After an update: one card that says the app has a new name, so nobody thinks a strange app replaced the old one. Once
// per phone, only for people who had the app before; a new person never knew the old name. Over the feed only, and never
// over another sheet (iOS shows one at a time).
import { useEffect, useState } from 'react';

import { introSignals, SESSION_KEY, sheetUp } from '@/lib/chain-intro';
import { t } from '@/lib/i18n';
import { NAME_CARD, nameCard } from '@/lib/name-card';
import { getLocal, setLocal } from '@/lib/store';
import { Sheet } from '@/ui/Sheet';

// Read when this file loads, before ui/chain/ChainIntro counts this start: an earlier start means an earlier install.
const before = getLocal(SESSION_KEY);

export function NameCard() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let alive = true, id: ReturnType<typeof setInterval> | undefined;
    Promise.all([before, getLocal(NAME_CARD)]).then(([was, seen]) => {
      const now = nameCard(was, seen);
      if (!alive || now === 'done') return;
      if (now === 'new') { setLocal(NAME_CARD, 'new'); return; }
      id = setInterval(() => {
        if (!introSignals.feedVisible || introSignals.introOpen || sheetUp()) return;
        clearInterval(id);
        setLocal(NAME_CARD, 'shown');
        setOpen(true);
      }, 1000);
    });
    return () => { alive = false; clearInterval(id); };
  }, []);
  const close = () => setOpen(false);
  return <Sheet visible={open} title={t('name_card_t')} text={t('name_card_p')} onClose={close} actions={[{ label: t('ok'), tone: 'primary', onPress: close }]} />;
}
