// When the "new name" card shows (ui/NameCard). Pure: tests/name-card.test.mjs.
export const NAME_CARD = 'pv_name_card';
/** What earlier versions really leave on the phone. `pv_device` is written on the first start by every version since
 * 1.0 and stays after a sign out; the session (Better Auth, prefix in lib/auth) and the bell are there in case that
 * write once failed. `pv_sessions_v1` is only written since 1.3.0, so it says nothing about 1.1.1. */
export const OLD_KEYS = ['pv_device', 'promovote_cookie', 'promovote_session_data', 'pv_activity_seen'] as const;
/** `read` must run before this start writes anything (lib/name-card-now). */
export function nameCard(read: (key: string) => string | null): 'show' | 'new' | 'done' {
  if (read(NAME_CARD)) return 'done';
  return OLD_KEYS.some((k) => read(k)) ? 'show' : 'new';
}
