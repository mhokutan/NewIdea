// "What are you into?" once per account on this phone, the first time a scout without interests taps "Keep watching"
// after Today's Drop (design ui-2026-12: moved out of sign up). Watching always goes on: with a choice, without one, on
// "Not now", on a tap outside, and when saving fails. When to ask: lib/interests-ask (tested).
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { api } from '@/lib/api';
import { CATEGORIES } from '@/lib/categories';
import { setSheetOpen } from '@/lib/chain-intro';
import { t } from '@/lib/i18n';
import { askedNow, INTERESTS_ASKED_KEY, shouldAskInterests } from '@/lib/interests-ask';
import { getLocal, setLocal } from '@/lib/store';
import { useMe } from '@/lib/use-me';
import { Pill } from './Pill';
import { Sheet } from './Sheet';

/** `watch(picked)` goes on to the next promos; `picked` is the new choice, or null when nothing was asked or chosen. */
export function useInterestsAsk(watch: (picked: string[] | null) => void) {
  const { me, refresh } = useMe();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const busy = useRef(false); // a double tap neither asks nor scrolls twice
  const keepWatching = async () => {
    if (!shouldAskInterests(me, null)) return watch(null);
    if (busy.current) return;
    busy.current = true;
    const asked = await getLocal(INTERESTS_ASKED_KEY);
    busy.current = false;
    if (!shouldAskInterests(me, asked)) return watch(null);
    setLocal(INTERESTS_ASKED_KEY, askedNow(asked, me!.user.id));
    setSheetOpen(true, Date.now()); // the chain intro popup waits (one modal at a time on iOS)
    setPicked([]); setOpen(true);
  };
  const done = (save: boolean) => {
    if (!open) return;
    setOpen(false);
    setSheetOpen(false, Date.now());
    const list = save && picked.length ? picked : null;
    if (list) api.updateMe({ interests: list }).then(() => refresh()).catch(() => { /* never in the way; Edit profile has it too */ });
    watch(list);
  };
  const sheet = (
    <Sheet visible={open} title={t('onb_interests_t')} text={t('onb_interests_p')} onClose={() => done(false)} actions={[
      { label: t('keep_watching'), tone: 'primary', onPress: () => done(true) },
      { label: t('not_now'), onPress: () => done(false) },
    ]}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 8 }}>
        {CATEGORIES.map((k) => <Pill key={k.id} tall label={t(k.label)} active={picked.includes(k.id)} onPress={() => setPicked((x) => (x.includes(k.id) ? x.filter((y) => y !== k.id) : [...x, k.id]))} />)}
      </View>
    </Sheet>
  );
  return { keepWatching, sheet };
}
