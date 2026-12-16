// The small event set for 1.2 (CEO 2026-12-16, after the first read of real usage): counts only, one per name, person
// or device and day on the server (app_events), never personal data. Pure: tests/ui-12 checks the names against the
// API allow list (services/api/src/index.js APP_EVENTS).
//   app_open + platform_ios | platform_android   the app started (the version is sent with every event)
//   tab_feed | tab_explore | tab_chain | tab_profile   a tab was seen
//   sign_in_apple | sign_in_google | sign_in_email   the sign in method that worked (sign_in_done stays)
//   onb_view, onb_step_basics, onb_step_interests, onb_step_about, onb_step_links, onb_submit, onb_fail,
//   onboarding_done   the profile steps
//   first_call   the first call (already sent)
//   invite_view, chain_invite_share, invite_accept   the invite screen, an invite sent, a seat taken
export const NEW_EVENTS = [
  'platform_ios', 'platform_android', 'tab_feed', 'tab_explore', 'tab_chain', 'tab_profile',
  'sign_in_apple', 'sign_in_google', 'sign_in_email',
  'onb_view', 'onb_step_basics', 'onb_step_interests', 'onb_step_about', 'onb_step_links', 'onb_submit', 'onb_fail',
  'invite_view', 'invite_accept',
] as const;
export type NewEvent = (typeof NEW_EVENTS)[number];

/** The event for a screen path, or null (tabs and the invite screen only). */
export function screenEvent(path: string): NewEvent | null {
  if (path === '/' || path === '/index') return 'tab_feed';
  if (path === '/explore') return 'tab_explore';
  if (path === '/chain') return 'tab_chain';
  if (path === '/me') return 'tab_profile';
  if (path.startsWith('/z/')) return 'invite_view';
  return null;
}
export function platformEvent(os: string): NewEvent | null {
  return os === 'ios' ? 'platform_ios' : os === 'android' ? 'platform_android' : null;
}
/** onb_step_<step> for the steps after the account type, else null. */
export function onbStepEvent(step: string): NewEvent | null {
  const n = `onb_step_${step}`;
  return (NEW_EVENTS as readonly string[]).includes(n) ? (n as NewEvent) : null;
}
