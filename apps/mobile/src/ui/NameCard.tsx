// After an update: one card that says the app has a new name, so nobody thinks a strange app replaced the old one. Once
// per phone, only for people who had the app before; a new person never knew the old name. Over the feed only, and never
// over another sheet (iOS shows one at a time).
import { useEffect, useState } from 'react';

import { introSignals, sheetUp } from '@/lib/chain-intro';
import { t } from '@/lib/i18n';
import { NAME_CARD } from '@/lib/name-card';
import { nameCardNow } from '@/lib/name-card-now';
import { setLocal } from '@/lib/store';
import { Sheet } from '@/ui/Sheet';

export function NameCard() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (nameCardNow !== 'show') return;
    const id = setInterval(() => {
      if (!introSignals.feedVisible || introSignals.introOpen || sheetUp()) return;
      clearInterval(id);
      setLocal(NAME_CARD, 'shown');
      setOpen(true);
    }, 1000);
    return () => clearInterval(id);
  }, []);
  const close = () => setOpen(false);
  return <Sheet visible={open} title={t('name_card_t')} text={t('name_card_p')} onClose={close} actions={[{ label: t('ok'), tone: 'primary', onPress: close }]} />;
}
