// Account gate for scout actions (call, save, follow). Instead of failing silently it opens a sheet:
// guests sign in, signed in users without a profile finish onboarding, creators learn they cannot vote.
// The action the user wanted is kept and runs as soon as they are a scout.
import { router, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { introSignals, setSheetOpen } from './chain-intro';
import { t } from './i18n';
import { useMe } from './use-me';
import { guestCallCount, showGuestCalls, syncGuestCalls } from './guest-calls';
import { STATE_RETRY_MS, stateIsOld } from './viewer-keep';
import { clearViewerState, loadViewerState } from './viewer-state';
import { Sheet } from '@/ui/Sheet';

// waiting: signed in, but the account could not be read yet (use-me): Try again, never "Sign in".
type Reason = 'guest' | 'onboarding' | 'creator' | 'keep' | 'waiting';
// Module state lives in plain objects: the React Compiler mishandles reassigned module level variables.
const queue: { action: (() => void) | null; needsScout: boolean; from: string | null } = { action: null, needsScout: true, from: null };
const host: { open: ((r: Reason | null) => void) | null } = { open: null };
const current: { loading: boolean; isScout: boolean; hasProfile: boolean; reason: Reason | null } = { loading: true, isScout: false, hasProfile: false, reason: 'guest' };

const SYNC_RETRY_MS = [15e3, 60e3, 300e3];

/** Runs the action for scouts, otherwise explains what is needed and keeps the action for later. */
export function asScout(action: () => void) {
  if (current.isScout) return action();
  // Still loading the session: keep the tap and decide once we know who this is.
  if (current.loading) { queue.action = action; queue.needsScout = true; return; }
  if (current.reason !== 'creator') { queue.action = action; queue.needsScout = true; }
  host.open?.(current.reason);
}

/** True for someone who is not signed in (calls without sign in, see guest-calls.ts). */
export function isGuestNow() {
  return !current.loading && current.reason === 'guest';
}

/** After the last free guest call: a soft sheet that says sign in keeps the calls. Nothing is queued. */
export function askToKeepCalls(waited = 0) {
  // iOS shows one modal at a time: if the chain intro popup is up, open after it closes (checked twice a second, 2 min max).
  if (introSignals.introOpen && waited < 120e3) { setTimeout(() => askToKeepCalls(waited + 500), 500); return; }
  // Gate 1.2.0 (Android sign up study 2026-12-21): a kept empty step, so signing in from this sheet without a profile
  // opens "Finish your profile" right away (before, the queue was empty and the new account landed on the feed with no
  // word about the profile). Once a scout, it only brings the viewer back to where they were.
  queue.action = () => {}; queue.needsScout = true;
  host.open?.('keep');
}

/** A plain "Sign in" button: an empty step waits, so a new account hears that the profile is still missing. Unlike a
 * call it does not need a scout, so a creator sees no sheet about voting. */
export function goSignIn() {
  queue.action = () => {}; queue.needsScout = false; queue.from = null;
  router.push('/sign-in');
}

/** The sign in screen was closed without a sign in: the tap that led there is over. Kept, it would send itself when the
 * person signs in later from somewhere else, and a call cannot be taken back (review 2026-12-22). */
export function dropWaitingTap() { queue.action = null; queue.from = null; }

/** Same for actions any finished account can do (follow, report, block). */
export function asMember(action: () => void) {
  if (current.hasProfile) return action();
  queue.action = action; queue.needsScout = false;
  if (current.loading) return;
  host.open?.(current.reason === 'creator' ? 'guest' : current.reason);
}

export function GateHost() {
  const { loading, me, isScout, offline, waiting, refresh } = useMe();
  const pathname = usePathname();
  const [reason, setReason] = useState<Reason | null>(null);
  // The sheet keeps its last content while it slides away, and the next screen opens only after it is gone.
  const [shown, setShown] = useState<Reason>('guest');
  const next = useRef<(() => void) | null>(null);
  const where = useRef(pathname);
  useEffect(() => { where.current = pathname; }, [pathname]);
  // The chain intro popup never opens over this sheet, nor right after it (lib/chain-intro introDue).
  useEffect(() => { setSheetOpen(!!reason, Date.now()); }, [reason]);
  const handle = me?.profile?.handle;
  const uid = me?.user.id;
  const hasProfile = !!me?.profile;
  const lastUid = useRef<string | undefined>(undefined);

  useEffect(() => {
    host.open = (r) => {
      if (r) { setShown(r); queue.from = where.current; }
      setReason(r);
    };
    return () => { host.open = null; };
  }, []);
  useEffect(() => {
    Object.assign(current, { loading, isScout, hasProfile, reason: !me ? (waiting ? 'waiting' : 'guest') : me.needsOnboarding ? 'onboarding' : isScout ? null : 'creator' });
    if (loading) return;
    // Signed out (or another account): a tap that waited for the previous person is over.
    if (lastUid.current && lastUid.current !== uid) { queue.action = null; queue.from = null; }
    lastUid.current = uid;
    if (!queue.action) return;
    // A tap made while loading, or while signed in without a profile, now gets its answer.
    if (hasProfile && (isScout || !queue.needsScout)) return;
    if (current.reason === 'creator' && queue.needsScout) { queue.action = null; setTimeout(() => host.open?.('creator'), 500); return; }
    // The profile form is already on screen: no sheet over it.
    if (current.reason === 'onboarding' && where.current === '/me') return;
    if (current.reason) { const r = current.reason; setTimeout(() => { if (r === current.reason) host.open?.(r); }, 500); }
  }, [me, isScout, loading, hasProfile, uid, waiting]);
  useEffect(() => {
    if (loading || waiting) return;
    // Guests see the calls they made without signing in; a new scout gets them saved to the account.
    // Offline with the last known account: read again once the account answers (offline goes false).
    if (!handle) { clearViewerState(); showGuestCalls().catch(() => {}); return; }
    // A kept call that could not be sent is tried again after 15 seconds, 1 and 5 minutes and whenever the app comes
    // back (review 2026-12-22: before, one failed request left it waiting until it was dropped after 24 hours).
    let alive = true, round = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sync = () => {
      if (!alive || !uid || !current.isScout || offline) return;
      clearTimeout(timer);
      syncGuestCalls(uid).catch(() => 0).then(() => {
        if (alive && guestCallCount() && round < SYNC_RETRY_MS.length) timer = setTimeout(sync, SYNC_RETRY_MS[round++]);
      });
    };
    // The state read (calls, saves, follows, blocks) is asked again the same way when it fails.
    let missing = false, stateRound = 0, readAt = Date.now();
    let stateTimer: ReturnType<typeof setTimeout> | undefined;
    const read = () => {
      if (!alive || !uid) return;
      clearTimeout(stateTimer);
      loadViewerState(uid).then((ok) => {
        if (!alive || ok === 'old') return;
        missing = !ok;
        if (ok) { readAt = Date.now(); stateRound = 0; }
        if (missing && stateRound < STATE_RETRY_MS.length) stateTimer = setTimeout(read, STATE_RETRY_MS[stateRound++]);
        sync();
      });
    };
    read();
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      if (missing || stateIsOld(readAt, Date.now())) read(); else if (guestCallCount()) sync();
    });
    return () => { alive = false; clearTimeout(timer); clearTimeout(stateTimer); sub.remove(); };
  }, [handle, loading, offline, uid, waiting]);
  // Signed in and onboarded: go back to where the tap happened and run the call, save or follow.
  useEffect(() => {
    const a = queue.action;
    if (!a || !hasProfile || loading) return;
    queue.action = null;
    if (queue.needsScout && !isScout) return;
    const from = queue.from;
    queue.from = null;
    queueMicrotask(() => {
      host.open?.(null);
      if (from && from !== where.current) router.navigate(from as never);
      setTimeout(a, from && from !== where.current ? 350 : 0);
    });
  }, [isScout, hasProfile, loading]);

  const close = (then?: () => void) => {
    if (!then) queue.action = null;
    next.current = then || null;
    setReason(null);
  };
  const runNext = () => { const n = next.current; next.current = null; n?.(); };
  const content = {
    guest: { title: t('gate_guest_t'), text: t('gate_guest_p'), actions: [
      { label: t('sign_in'), tone: 'primary' as const, onPress: () => close(() => router.push('/sign-in')) },
      { label: t('not_now'), onPress: () => close() },
    ] },
    onboarding: { title: t('gate_onb_t'), text: t('gate_onb_p'), actions: [
      { label: t('finish_profile'), tone: 'primary' as const, onPress: () => close(() => router.navigate('/me')) },
      { label: t('not_now'), onPress: () => close() },
    ] },
    waiting: { title: t('net_err_t'), text: t('net_err_p'), actions: [
      { label: t('retry'), tone: 'primary' as const, onPress: () => close(() => { refresh(); }) },
      { label: t('not_now'), onPress: () => close() },
    ] },
    creator: { title: t('gate_creator_t'), text: t('gate_creator_p'), actions: [{ label: t('ok'), onPress: () => close() }] },
    keep: { title: t('gate_keep_t'), text: t('gate_keep_p'), actions: [
      { label: t('sign_in'), tone: 'primary' as const, onPress: () => close(() => router.push('/sign-in')) },
      { label: t('not_now'), onPress: () => close() },
    ] },
  }[shown];
  return <Sheet visible={!!reason} title={content.title} text={content.text} actions={content.actions} onClose={() => close()} onDismissed={runNext} />;
}
