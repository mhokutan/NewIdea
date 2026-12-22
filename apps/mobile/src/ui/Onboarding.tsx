// Profile setup. A scout (the default) gets ONE screen, "put your name on your ticket" (design ui-2026-12, e-kayit): name,
// username, birth date and consent; interests are asked later (ui/InterestsSheet). A link opens the creator steps:
// basics, about the business, then links and the main button. One request creates the whole profile (POST /v1/onboarding).
// What is missing and what a scout sends: lib/sign-up (tested).
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, Keyboard, Platform, Pressable, View, useWindowDimensions } from 'react-native';
import { Text, TextInput } from '@/ui/Text';

import { api, ApiError, type Promo } from '@/lib/api';
import { DATE_PICK_START, datePickNext, dialogStart, type DatePickEvent } from '@/lib/date-pick';
import { CATEGORIES, CTA_OPTIONS, ctaVisible } from '@/lib/categories';
import { errorKey, type ErrorKey } from '@/lib/error-text';
import { newestGuestCall } from '@/lib/guest-calls';
import { lang, t } from '@/lib/i18n';
import { C, F, theme, themed } from '@/lib/theme';
import { birthOk as dateOk, isUnder18, missingParts, partForCode, scoutBody, suggestHandle, type Missing, type Part } from '@/lib/sign-up';
import { useMe } from '@/lib/use-me';
import { Icon } from './Icon';
import { useReveal } from './KeyboardSafe';
import { Button, Pill } from './Pill';
import { SignUpTicket } from './SignUpTicket';
import { onbStepEvent } from '@/lib/app-events';
import { handleAnswer, handleFrom, handleLetsNext, handleRetryDelay, handleStatus, handleTakenAtCreate, keepNewer, mayRename, onboardingDoneAnyway, type HandleResult } from '@/lib/handle-check';

type Kind = 'scout' | 'creator';
type Step = 'basics' | 'about' | 'links';
const STEPS: Record<Kind, Step[]> = { scout: ['basics'], creator: ['basics', 'about', 'links'] };
const fmt = (s: string, vars: Record<string, string | number>) => Object.entries(vars).reduce((a, [k, v]) => a.replace(`{${k}}`, String(v)), s);
// Suggest the main button from the first link the creator adds.
const ctaFor = (url: string) => {
  const h = (() => { try { return new URL(url).hostname; } catch { return ''; } })();
  if (/apps\.apple\.com$/.test(h)) return 'app_store';
  if (/play\.google\.com$/.test(h)) return Platform.OS === 'ios' ? 'website' : 'google_play';
  if (/steampowered\.com$/.test(h)) return 'steam';
  if (/(etsy\.com|myshopify\.com|amazon\.)/.test(h)) return 'shop';
  if (/(twitch\.tv|kick\.com)$/.test(h)) return 'watch_live';
  if (/(youtube\.com|youtu\.be|tiktok\.com|instagram\.com)$/.test(h)) return 'watch';
  return 'website';
};
const MIN_BIRTH = new Date(1920, 0, 1);
const fixUrl = (v: string) => { const s = v.trim(); return s && !/^https?:\/\//i.test(s) ? `https://${s}` : s; };

/** onUnder18: the server refused the birth date and deleted the sign in; the parent signs out and shows <Under18>. */
export function Onboarding({ onDone, onUnder18, onLater }: { onDone: (kind: Kind) => void | Promise<void>; onUnder18: () => void; onLater: () => void }) {
  const { me } = useMe();
  const { width, fontScale } = useWindowDimensions();
  // Apple and Google give the name on first sign in; it is only a suggestion.
  const given = (me?.user.name || '').trim().slice(0, 80);
  const [kind, setKind] = useState<Kind>('scout');
  const [step, setStep] = useState<Step>('basics');
  const [name, setName] = useState(given);
  const [handle, setHandle] = useState(() => handleFrom(given));
  // Mac test 1.2.0 note (iPhone SE): the keyboard covered Next. Return on the name goes to the handle, return on the
  // handle closes the keyboard so Next and the birth date are in view.
  const handleRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [handleResult, setHandleResult] = useState<HandleResult | null>(null);
  const [handleTry, setHandleTry] = useState(0);
  const [handleEdited, setHandleEdited] = useState(false);
  const [dob, setDob] = useState<Date | null>(null);
  // Android date dialog: opened only by a tap on the date button, closed by every answer (lib/date-pick).
  const pick = useRef(DATE_PICK_START);
  const onPick = (e: DatePickEvent) => {
    const r = datePickNext(pick.current, e);
    pick.current = r.state;
    if (r.state.value !== dob) setDob(r.state.value);
    return r.openNow;
  };
  // Leaving the step (or the screen) closes a dialog that is still up: it belongs to the basics step only.
  useEffect(() => () => {
    if (Platform.OS === 'android' && pick.current.open) { DateTimePickerAndroid.dismiss('date'); pick.current = datePickNext(pick.current, { type: 'dismissed' }).state; }
  }, [step, kind]);
  // iPhone: the wheel opens under the date button. A turned date counts at once; OK takes the one it starts on (the
  // compact picker always showed a date, chosen or not).
  const [wheel, setWheel] = useState<Date | null>(null);
  const [d, setD] = useState({ day: '', month: '', year: '' });
  const [category, setCategory] = useState('');
  const [secondary, setSecondary] = useState<string[]>([]);
  const [bio, setBio] = useState('');
  const [soon, setSoon] = useState(false);
  const [links, setLinks] = useState<string[]>(['']);
  const [cta, setCta] = useState<string | null>(null);
  const [ctaPicked, setCtaPicked] = useState(false);
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  // Handle check: the clean name first, then a short number if it is taken.
  const base = useRef(handleFrom(given));
  const tries = useRef(0);
  // Audit 2026-12-17 F2, F4 (lib/handle-check): an answer only counts for the username it was asked for; failed checks
  // try again after 3, 6, 12 and 30 seconds (one timer, cleared on every change), then a Retry button.
  const fails = useRef(0);
  // One Create at a time: a double tap never sends the profile twice.
  const sending = useRef(false);
  const refusedName = useRef<string | null>(null);
  const handleNow = useRef(handle);
  useEffect(() => { handleNow.current = handle; }, [handle]);
  // Audit 2026-12-17 L5: a new username starts with a clean failure count (its own 3, 6, 12, 30 seconds).
  const failsFor = useRef(handle);
  useEffect(() => {
    if (failsFor.current !== handle) { failsFor.current = handle; fails.current = 0; }
    if (handle.length < 3) return;
    let alive = true;
    let again: ReturnType<typeof setTimeout> | undefined;
    const id = setTimeout(() => api.handle(handle).then((r) => {
      if (!alive) return;
      if (!r.available && r.reason !== 'format' && mayRename({ handle, edited: handleEdited, base: base.current, tries: tries.current, sending: sending.current, refused: refusedName.current })) {
        tries.current += 1;
        setHandle(`${base.current.slice(0, 20)}${10 + Math.floor(Math.random() * 90)}`);
        return;
      }
      fails.current = 0;
      setHandleResult({ for: handle, state: handleAnswer(r) });
    }).catch(() => {
      if (!alive) return;
      fails.current += 1;
      const wait = handleRetryDelay(fails.current);
      setHandleResult({ for: handle, state: wait === null ? 'stopped' : 'error' });
      if (wait !== null) again = setTimeout(() => setHandleTry((n) => n + 1), wait);
    }), 300);
    return () => { alive = false; clearTimeout(id); if (again) clearTimeout(again); };
  }, [handle, handleEdited, handleTry]);
  const handleState = handleStatus(handle, handleResult, busy);
  const onName = (v: string) => {
    setName(v);
    if (handleEdited) return;
    base.current = handleFrom(v);
    tries.current = 0;
    setHandle(base.current);
  };

  const web = Platform.OS === 'web';
  const birth = web ? { day: +d.day, month: +d.month, year: +d.year } : dob ? { day: dob.getDate(), month: dob.getMonth() + 1, year: dob.getFullYear() } : null;
  const birthOk = dateOk(birth);
  const cleanLinks = links.map(fixUrl).filter(Boolean);
  const linkOk = (u: string) => /^https:\/\/[^\s/]+\.[^\s]{2,}/i.test(u);

  const scout = kind === 'scout';
  const steps = STEPS[kind];
  const index = steps.indexOf(step);
  const last = index === steps.length - 1;
  const ready: Record<Step, boolean> = {
    basics: !!name.trim() && handleLetsNext(handleState) && birthOk,
    about: !!category && bio.trim().length >= 20,
    links: cleanLinks.length > 0 && cleanLinks.every(linkOk),
  };
  // Funnel (lib/app-events, CEO 2026-12-16: 11 of 11 Google accounts never finished): where people stop.
  useEffect(() => { api.event('onb_view'); }, []);
  const sent = useRef<string[]>([]); // each step once per form: going back and forth is not a new step
  useEffect(() => { const n = onbStepEvent(step); if (n && !sent.current.includes(n)) { sent.current.push(n); api.event(n); } }, [step]);
  const move = (k: Kind, to: Step) => { Keyboard.dismiss(); setErr(''); setWheel(null); setKind(k); setStep(to); };
  const go = (to: number) => move(kind, steps[to]);
  // A new step starts at its top.
  const reveal = useReveal();
  const top = useRef<View>(null);
  const seenStep = useRef(`${kind} ${step}`);
  useEffect(() => { const now = `${kind} ${step}`; if (seenStep.current === now) return; seenStep.current = now; reveal(top.current, 30); }, [kind, step, reveal]);

  // The guest's own newest saved call, drawn as a ticket. None on this phone (or none that still counts): no ticket.
  const uid = me?.user.id || '';
  const [ticket, setTicket] = useState<{ choice: 'will_blow_up' | 'not_for_me'; promo: Promo | null } | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    let end: ReturnType<typeof setTimeout> | undefined;
    newestGuestCall(uid).then((g) => {
      if (!alive) return;
      setTicket(g ? { choice: g.choice, promo: null } : null);
      if (!g) return;
      end = setTimeout(() => setTicket(null), Math.max(0, g.until - Date.now()));
      api.promo(g.promoId).then((r) => { if (alive) setTicket((x) => (x ? { ...x, promo: r.promo } : x)); }).catch(() => { /* the ticket shows the call only */ });
    }).catch(() => { if (alive) setTicket(null); });
    return () => { alive = false; if (end) clearTimeout(end); };
  }, [uid]);

  // A taken username gets one suggestion, only after the server said it is free (lib/sign-up suggestHandle).
  const [sugg, setSugg] = useState<{ for: string; handle: string } | null>(null);
  useEffect(() => {
    if (handleState !== 'bad') return;
    let alive = true;
    suggestHandle(handle, (h) => api.handle(h).then((r) => r.available)).then((h) => { if (alive && h) setSugg({ for: handle, handle: h }); });
    return () => { alive = false; };
  }, [handle, handleState]);

  // Scout screen: the button always works. What is missing is said next to its part, after the first press.
  const [tried, setTried] = useState(false);
  const [refused, setRefused] = useState<{ part: Part; key: ErrorKey; form: string } | null>(null);
  const missing = missingParts({ name, handle, handleState, birth, terms });
  const formNow = JSON.stringify([name, handle, birth, terms]);
  const partKey = (p: Part): Missing['key'] | ErrorKey | null => {
    if (refused && refused.part === p && refused.form === formNow) return refused.key;
    const m = missing.find((x) => x.part === p);
    return m && (tried || (p === 'handle' && (handleState === 'bad' || handleState === 'format'))) ? m.key : null;
  };
  const nameBox = useRef<View>(null), handleBox = useRef<View>(null), birthBox = useRef<View>(null), termsBox = useRef<View>(null);
  const goTo = (part: Part, key: Missing['key'] | ErrorKey) => {
    const box = { name: nameBox, handle: handleBox, birth: birthBox, terms: termsBox }[part];
    const label = { name: t('name'), handle: t('handle'), birth: t('birth'), terms: '' }[part];
    // After the messages are drawn (and the keyboard is gone).
    reveal(box.current, Keyboard.isVisible() ? 400 : 120);
    if (Platform.OS !== 'web') setTimeout(() => AccessibilityInfo.announceForAccessibility([label, t(key)].filter(Boolean).join('. ')), 500);
  };
  const saveTicket = () => {
    if (sending.current) return;
    setTried(true); setErr('');
    if (missing.length) { goTo(missing[0].part, missing[0].key); Keyboard.dismiss(); return; }
    Keyboard.dismiss();
    submit();
  };
  const toggle = (list: string[], id: string, max: number) => (list.includes(id) ? list.filter((x) => x !== id) : list.length < max ? [...list, id] : list);

  // The button stays busy until the profile is on screen: a second press in between would count as a second sign up.
  const finish = async () => { try { await onDone(kind); } catch { /* the profile is made; the parent reads it again */ } };
  const submit = async () => {
    if (sending.current) return; sending.current = true;
    setBusy(true); setErr('');
    api.event('onb_submit');
    try {
      await api.onboarding({
        ...scoutBody({ handle, name, birth: birth!, terms, lang }),
        ...(kind === 'creator'
          ? { accountType: kind, bio: bio.trim(), category, secondaryCategories: secondary, releaseStatus: soon ? 'soon' : 'live', links: cleanLinks.map((url) => ({ url })), primaryCta: cta }
          : {}),
      });
      api.event('onboarding_done');
      await finish();
    } catch (e) {
      // Audit 2026-12-17 F3: the profile was made but the answer was lost; the next Create gets 409 already_onboarded.
      // That is a success. A network failure keeps the form as it is (audit 2026-12-17 M1: reading the account offline
      // switched the Profile tab to the offline card and the form was lost); Create again lands on the 409 path.
      if (onboardingDoneAnyway(e instanceof ApiError ? { status: e.status, code: e.code } : null)) { api.event('onboarding_done'); await finish(); return; }
      // The name is taken after all (the check could not run, or someone took it meanwhile): back to the username step
      // with everything typed kept, and the field says "taken" in the viewer's language.
      if (handleTakenAtCreate(e instanceof ApiError ? { status: e.status, code: e.code } : null)) {
        api.event('onb_fail');
        refusedName.current = handle;
        setHandleResult((r) => keepNewer(r, handle, handleNow.current));
        setStep('basics');
        if (handleNow.current !== handle) {
          // Another name was typed meanwhile: say which one was refused, the field keeps the new one's answer.
          const said = `@${handle}: ${t('handle_taken')}`;
          setErr(said);
          if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(said);
          return;
        }
        goTo('handle', 'handle_taken');
        return;
      }
      if (isUnder18(e instanceof ApiError ? { status: e.status, code: e.code } : null)) { api.event('onb_fail'); onUnder18(); return; }
      api.event('onb_fail');
      const part = scout && e instanceof ApiError ? partForCode(e.code) : null, key = errorKey(e instanceof ApiError ? e : null);
      if (part) { setRefused({ part, key: part === 'terms' ? 'error' : key, form: formNow }); goTo(part, key); return; }
      setErr(t(key));
    } finally { setBusy(false); sending.current = false; }
  };

  const header = (title: string, sub?: string) => (
    <View ref={top} collapsable={false} style={{ gap: 6 }}>
      <Text style={styles.small}>{fmt(t('onb_step'), { n: index + 1, total: steps.length })}</Text>
      <View style={styles.progress}>{steps.map((s, i) => <View key={s} style={[styles.seg, i <= index && styles.segOn]} />)}</View>
      <Text style={styles.h1} accessibilityRole="header">{title}</Text>
      {sub ? <Text style={styles.text}>{sub}</Text> : null}
    </View>
  );

  const maxDate = new Date(); maxDate.setFullYear(maxDate.getFullYear() - 18);
  // The wheel opens below the button, past the tab bar on a small iPhone: the field goes up so that OK is in view too.
  const openWheel = () => {
    const wait = Keyboard.isVisible() ? 400 : 120;
    Keyboard.dismiss();
    setWheel(dialogStart(dob, maxDate));
    reveal(birthBox.current, wait);
  };
  const creator = kind === 'creator';
  const nameErr = scout ? partKey('name') : null, handleErr = scout ? partKey('handle') : null, birthErr = scout ? partKey('birth') : null, termsErr = scout ? partKey('terms') : null;
  const free = scout && handleState === 'ok';
  const basics = (
    <>
      <Field boxRef={nameBox} label={creator ? t('onb_business_name') : t('name')}>
        <TextInput value={name} onChangeText={onName} style={[styles.input, nameErr && styles.todo]} maxLength={80} accessibilityLabel={creator ? t('onb_business_name') : t('name')}
          returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => handleRef.current?.focus()}
          placeholder={creator ? t('onb_business_ph') : t('onb_name_ph')} placeholderTextColor={C.muted} />
        {nameErr ? <Problem text={t(nameErr)} /> : null}
      </Field>
      <Field boxRef={handleBox} label={t('handle')}>
        <View style={[styles.input, styles.row, handleErr && styles.todo]}>
          <Text style={styles.at} aria-hidden>@</Text>
          <TextInput ref={handleRef} returnKeyType="done" submitBehavior="blurAndSubmit" value={handle} onChangeText={(v) => { setHandleEdited(true); setHandle(v.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24)); }} style={[styles.inRow, fontScale >= 1.3 && { flexBasis: '75%' }]}
            autoCapitalize="none" autoCorrect={false} spellCheck={false} placeholder="yourname" placeholderTextColor={C.muted} accessibilityLabel={t('handle')} />
          {free ? <View style={styles.free}><Icon name="done" size={16} color={C.accent} /><Text style={styles.freeText}>{t('onb_free')}</Text></View> : null}
        </View>
        {handleErr ? <Problem text={t(handleErr)} /> : scout && (handleState === 'ok' || handleState === 'idle') ? null : (
          <Text style={{ color: handleState === 'ok' ? C.accent : handleState === 'bad' || handleState === 'format' ? C.danger : C.muted }}>
            {handleState === 'bad' ? t('handle_taken') : handleState === 'format' ? t('handle_format') : handleState === 'checking' ? t('handle_checking')
              : handleState === 'error' || handleState === 'stopped' ? t('net_err_p') : `${t('handle_hint')}${handle || 'yourname'}`}
          </Text>
        )}
        {scout && handleState === 'bad' && sugg?.for === handle ? (
          <Pressable onPress={() => { setHandleEdited(true); setHandle(sugg.handle); setHandleResult({ for: sugg.handle, state: 'ok' }); }} accessibilityRole="button"
            style={({ pressed }) => [styles.sugg, pressed && { opacity: 0.7 }]}>
            <Text style={styles.suggText}>{fmt(t('onb_use_handle'), { h: sugg.handle })}</Text>
          </Pressable>
        ) : null}
        {handleState === 'stopped' ? <Button label={t('retry')} ghost onPress={() => { fails.current = 0; setHandleTry((n) => n + 1); }} /> : null}
      </Field>
      <Field boxRef={birthBox} label={creator ? t('onb_owner_birth') : t('birth')}>
        {web ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput value={d.day} onChangeText={(v) => setD({ ...d, day: v })} placeholder="DD" placeholderTextColor={C.muted} keyboardType="number-pad" maxLength={2} style={[styles.input, styles.dateField, birthErr && styles.todo]} accessibilityLabel={t('day')} />
            <TextInput value={d.month} onChangeText={(v) => setD({ ...d, month: v })} placeholder="MM" placeholderTextColor={C.muted} keyboardType="number-pad" maxLength={2} style={[styles.input, styles.dateField, birthErr && styles.todo]} accessibilityLabel={t('month')} />
            <TextInput value={d.year} onChangeText={(v) => setD({ ...d, year: v })} placeholder="YYYY" placeholderTextColor={C.muted} keyboardType="number-pad" maxLength={4} style={[styles.input, styles.dateField, { flex: 1.5 }, birthErr && styles.todo]} accessibilityLabel={t('year')} />
          </View>
        ) : (
          Platform.OS === 'android' ? (
            // Never render the DateTimePicker component on Android: there it is a dialog that opens on every render (lib/date-pick).
            <DateButton date={dob} onPress={() => {
              if (!onPick({ type: 'tap' })) return;
              try {
                DateTimePickerAndroid.open({
                  value: dialogStart(dob, maxDate), mode: 'date', maximumDate: maxDate, minimumDate: MIN_BIRTH,
                  onValueChange: (_, v) => { onPick({ type: 'set', date: v }); },
                  onDismiss: () => { onPick({ type: 'dismissed' }); },
                  onNeutralButtonPress: () => { onPick({ type: 'neutralButtonPressed' }); },
                  onError: () => { onPick({ type: 'error' }); },
                });
              } catch { onPick({ type: 'error' }); }
            }} />
          ) : (
            <>
              <DateButton date={dob} open={!!wheel} onPress={() => { if (wheel) setWheel(null); else openWheel(); }} />
              {wheel ? (
                <View style={styles.dateBox}>
                  <DateTimePicker value={wheel} maximumDate={maxDate} minimumDate={MIN_BIRTH} mode="date"
                    display="spinner" themeVariant={theme.scheme} onValueChange={(_, v) => { setWheel(v); onPick({ type: 'set', date: v }); }} accessibilityLabel={t('birth')} />
                  <Button label={t('ok')} onPress={() => { onPick({ type: 'set', date: wheel }); setWheel(null); }} />
                </View>
              ) : null}
            </>
          )
        )}
        {birthErr ? <Problem text={t(birthErr)} /> : null}
        <Text style={styles.small}>{t('onb_birth_note')}</Text>
      </Field>
    </>
  );
  const consent = (
    <View ref={termsBox} collapsable={false} style={{ gap: 6 }}>
      <Pressable onPress={() => setTerms(!terms)} style={styles.check} accessibilityRole="checkbox" accessibilityState={{ checked: terms }}>
        <View style={[styles.box, scout && !terms && { borderColor: C.accent }, terms && styles.boxOn]}>{terms ? <Text style={styles.tick}>✓</Text> : null}</View>
        <Text style={[styles.text, { flex: 1, minWidth: 0 }]}>{t('terms')}</Text>
      </Pressable>
      {termsErr ? <Problem text={t(termsErr)} /> : null}
    </View>
  );
  const problem = err ? <Text style={{ color: C.danger }} accessibilityLiveRegion="polite">{err}</Text> : null;

  if (scout) return (
    <View style={{ gap: 14 }}>
      <View ref={top} collapsable={false} style={styles.topRow}>
        <Text style={styles.last} maxFontSizeMultiplier={2}>{t('onb_last')}</Text>
        <Pressable onPress={onLater} accessibilityRole="button" style={styles.later}><Text style={styles.laterText} maxFontSizeMultiplier={2}>{t('not_now')}</Text></Pressable>
      </View>
      {ticket === undefined ? null : (
        <View style={{ gap: 6 }}>
          <Text style={[styles.title, width < 360 && styles.titleSmall]} accessibilityRole="header" maxFontSizeMultiplier={1.3}>{t(ticket ? 'onb_ticket_t' : 'onb_basics_t')}</Text>
          <Text style={styles.lead} maxFontSizeMultiplier={2}>{t(ticket ? 'onb_ticket_p' : 'onb_basics_p')}</Text>
        </View>
      )}
      {ticket ? <SignUpTicket choice={ticket.choice} promo={ticket.promo} /> : null}
      {basics}
      {consent}
      {problem}
      <View style={{ gap: 8, marginTop: 6 }}>
        {tried && missing.length ? <View style={{ alignItems: 'center' }}><Problem text={t('onb_need_sum')} /></View> : null}
        <Pressable onPress={saveTicket} accessibilityRole="button" accessibilityState={{ busy }} style={({ pressed }) => [styles.save, (pressed || busy) && { opacity: 0.7 }]}>
          <Text style={styles.saveText} maxFontSizeMultiplier={2}>{busy ? '...' : t(ticket ? 'onb_keep' : 'create')}</Text>
        </Pressable>
        <Pressable onPress={() => move('creator', 'basics')} accessibilityRole="button" style={styles.biz}>
          <Text style={styles.bizText} maxFontSizeMultiplier={2}>{t('onb_biz')}</Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <View style={{ gap: 16 }}>
      {step === 'basics' ? (
        <>
          {header(t('onb_basics_creator_t'), t('onb_basics_creator_p'))}
          {basics}
        </>
      ) : null}

      {step === 'about' ? (
        <>
          {header(t('onb_about_t'), t('onb_about_p'))}
          <Field label={t('onb_category_q')}>
            <View style={styles.wrap}>{CATEGORIES.map((k) => <Pill key={k.id} label={t(k.label)} active={category === k.id} onPress={() => { setCategory(k.id); setSecondary((s) => s.filter((x) => x !== k.id)); }} />)}</View>
          </Field>
          {category ? (
            <Field label={t('cats_more')}>
              <View style={styles.wrap}>{CATEGORIES.filter((k) => k.id !== category).map((k) => <Pill key={k.id} label={t(k.label)} active={secondary.includes(k.id)} onPress={() => setSecondary((s) => toggle(s, k.id, 2))} />)}</View>
            </Field>
          ) : null}
          <Field label={t('onb_bio_creator')}>
            <TextInput value={bio} onChangeText={setBio} maxLength={300} multiline style={[styles.input, { minHeight: 110, textAlignVertical: 'top' }]}
              placeholder={t('onb_bio_creator_ph')} placeholderTextColor={C.muted} accessibilityLabel={t('onb_bio_creator')} />
            <Text style={[styles.small, { alignSelf: 'flex-end', color: bio.trim().length < 20 ? C.muted : C.lime }]}>{bio.trim().length < 20 ? fmt(t('onb_bio_min'), { n: 20 - bio.trim().length }) : `${bio.length} / 300`}</Text>
          </Field>
          <Pressable onPress={() => setSoon(!soon)} style={styles.check} accessibilityRole="checkbox" accessibilityState={{ checked: soon }}>
            <View style={[styles.box, soon && styles.boxOn]}>{soon ? <Text style={styles.tick}>✓</Text> : null}</View>
            <Text style={[styles.text, { flex: 1 }]}>{t('release_soon')}</Text>
          </Pressable>
        </>
      ) : null}

      {step === 'links' ? (
        <>
          {header(t('onb_links_t'), t('onb_links_p'))}
          {links.map((l, i) => (
            <Field key={i} label={i === 0 ? t('onb_main_link') : `${t('links')} ${i + 1}`}>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <TextInput value={l} onChangeText={(v) => {
                  setLinks((x) => x.map((y, k) => (k === i ? v : y)));
                  if (i === 0 && !ctaPicked) setCta(ctaFor(fixUrl(v)));
                }} style={[styles.input, { flex: 1, minWidth: 0, width: 0 }]} autoCapitalize="none" autoCorrect={false} keyboardType="url"
                  placeholder={i === 0 ? t('onb_main_link_ph') : 'https://'} placeholderTextColor={C.muted} accessibilityLabel={`${t('links')} ${i + 1}`} />
                {i > 0 ? <Pressable onPress={() => setLinks((x) => x.filter((_, k) => k !== i))} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('remove')} style={styles.remove}><Text style={{ color: C.muted, fontSize: 18 }}>×</Text></Pressable> : null}
              </View>
              {l && !linkOk(fixUrl(l)) ? <Text style={{ color: C.danger }}>{t('onb_link_bad')}</Text> : null}
            </Field>
          ))}
          {links.length < 8 ? <Button label={`+ ${t('add_link')}`} ghost onPress={() => setLinks((x) => [...x, ''])} /> : null}
          <Field label={t('main_button')}>
            <Text style={styles.small}>{t('onb_cta_p')}</Text>
            <View style={styles.wrap}>{CTA_OPTIONS.filter((k) => ctaVisible(k.id, Platform.OS)).map((k) => (
              <Pill key={k.id} label={t(k.label)} active={cta === k.id} onPress={() => { setCtaPicked(true); setCta(cta === k.id ? null : k.id); }} />
            ))}</View>
          </Field>
          <Text style={styles.small}>{t('onb_photo_later')}</Text>
        </>
      ) : null}

      {last ? consent : null}
      {problem}
      {last
        ? <Button label={busy ? '...' : t('create')} onPress={submit} disabled={busy || !ready[step] || !terms} />
        : <Button label={t('next')} onPress={() => go(index + 1)} disabled={!ready[step]} />}
      <Pressable onPress={() => (index === 0 ? move('scout', 'basics') : go(index - 1))} style={{ minHeight: 44, justifyContent: 'center' }} accessibilityRole="button">
        <Text style={{ color: C.muted, textAlign: 'center' }}>{t('back')}</Text>
      </Pressable>
    </View>
  );
}

/** The end for someone the server says is under 18 (design e-kayit, "yas"): one calm screen, one button. The parent has
 * already signed out; there is no way back to the date. */
export function Under18({ onOk }: { onOk: () => void }) {
  useEffect(() => { if (Platform.OS !== 'web') AccessibilityInfo.announceForAccessibility(`${t('err_under_18')} ${t('onb_young_p')}`); }, []);
  return (
    <View style={{ gap: 12, paddingTop: 24 }}>
      <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={1.3}>{t('err_under_18')}</Text>
      <Text style={styles.lead}>{t('onb_young_p')}</Text>
      <View style={{ marginTop: 20 }}><Button label={t('ok')} onPress={onOk} /></View>
    </View>
  );
}

function DateButton({ date, open, onPress }: { date: Date | null; open?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={open === undefined ? undefined : { expanded: open }}
      accessibilityLabel={`${t('birth')}: ${date ? date.toLocaleDateString(lang) : t('birth_pick')}`}
      style={({ pressed }) => [styles.input, styles.dateButton, !date && styles.todo, pressed && { opacity: 0.8 }]}>
      <Text style={[styles.dateText, !date && { fontWeight: '700' }]}>{date ? date.toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' }) : t('birth_pick')}</Text>
      <View style={{ transform: [{ rotate: '90deg' }] }}><Text style={{ color: C.text, fontSize: 20 }} allowFontScaling={false}>›</Text></View>
    </Pressable>
  );
}

/** What is wrong with the part above it: a sign and words, never color alone. */
function Problem({ text }: { text: string }) {
  return (
    <View style={styles.problem} accessible accessibilityRole="alert" accessibilityLabel={text}>
      <View style={styles.badge}><Text style={styles.badgeText} allowFontScaling={false}>!</Text></View>
      <Text style={styles.problemText}>{text}</Text>
    </View>
  );
}

function Field({ label, children, boxRef }: { label: string; children: React.ReactNode; boxRef?: React.Ref<View> }) {
  return <View ref={boxRef} collapsable={false} style={{ gap: 6 }}><Text style={styles.label}>{label}</Text>{children}</View>;
}

const styles = themed(() => ({
  h1: { color: C.text, fontSize: 24, ...F.display },
  h2: { color: C.text, fontSize: 16, ...F.display },
  text: { color: C.text2, fontSize: 14, lineHeight: 21 },
  small: { color: C.muted, fontSize: 13 },
  label: { color: C.text2, fontSize: 13, fontWeight: '600' },
  input: { backgroundColor: C.surface, color: C.text, fontSize: 15, borderRadius: 12, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, paddingVertical: 12 },
  dateField: { flex: 1, minWidth: 0, width: 0, textAlign: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, paddingVertical: 0, minHeight: 48 },
  at: { color: C.text2, fontSize: 15 },
  inRow: { flexGrow: 1, flexShrink: 1, flexBasis: 120, minWidth: 0, minHeight: 44, color: C.text, fontSize: 15, padding: 0 },
  free: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
  freeText: { color: C.accent, fontSize: 13, fontWeight: '700' },
  todo: { borderColor: C.accent, borderWidth: 2 },
  sugg: { alignSelf: 'flex-start', maxWidth: '100%', minHeight: 44, justifyContent: 'center', borderWidth: 1.5, borderColor: C.text2, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 4 },
  suggText: { color: C.text, fontSize: 14, fontWeight: '700' },
  problem: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, maxWidth: '100%' },
  badge: { width: 18, height: 18, borderRadius: 9, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: C.bg, fontSize: 13, lineHeight: 17, fontWeight: '700' },
  problemText: { color: C.accent, fontSize: 14, lineHeight: 19, fontWeight: '700', flexShrink: 1 },
  topRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8 },
  last: { color: C.muted, fontSize: 13, fontWeight: '700' },
  later: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  laterText: { color: C.text2, fontSize: 15, fontWeight: '600' },
  title: { color: C.text, fontSize: 30, lineHeight: 34, ...F.display, letterSpacing: -0.9 },
  titleSmall: { fontSize: 25, lineHeight: 29 },
  lead: { color: C.text2, fontSize: 15, lineHeight: 20 },
  save: { minHeight: 54, borderRadius: 16, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  saveText: { color: C.ink, fontSize: 17, fontWeight: '700', textAlign: 'center' },
  biz: { minHeight: 46, alignItems: 'center', justifyContent: 'center', paddingVertical: 4 },
  bizText: { color: C.text2, fontSize: 14, fontWeight: '600', textAlign: 'center', textDecorationLine: 'underline' },
  dateBox: { gap: 8 },
  dateButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 48 },
  dateText: { color: C.text, fontSize: 15, flexShrink: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  progress: { flexDirection: 'row', gap: 4 },
  seg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: C.surface2 },
  segOn: { backgroundColor: C.text },
  check: { flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 44 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: C.muted, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: C.text, borderColor: C.text },
  tick: { color: C.bg, fontWeight: '800' },
  remove: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
}));
