// Date of birth picker state for profile setup (ui/Onboarding). Mac mini test 6 (2026-12-11, small Android): the
// picker opened by itself on step 2, "Cancel" and the back button did not close it, only "OK" did, and it opened again
// while typing the name.
//
// Cause: on Android the <DateTimePicker> component is not a view but an imperative dialog. It calls
// DateTimePickerAndroid.open() in an effect on mount and again every time `value` or the `onChange` function changes.
// Onboarding rendered it on step 2 (so it opened by itself), with an inline onChange (a new function on every render,
// so each letter typed in the name opened it again), and a dismiss (Cancel, back) calls onChange with the old value,
// which the screen took as a picked date and re-rendered, so the dialog came straight back. Only "OK" with the same
// value looked like it closed.
//
// Now on Android the screen shows a plain button and opens the dialog itself, once per tap, through this state:
// it opens only on an explicit tap, never on render or focus, never twice at once, and every way out of the dialog
// (set, dismissed by Cancel or back, neutral button, an error) closes it; only "set" changes the date.
// No React and no native modules here, so node --test runs it (apps/mobile/tests/mac-test-6.test.mjs).

export type DatePick = { open: boolean; value: Date | null };
/** Events: the person taps the date button; the dialog answers (DateTimePickerAndroid action types). */
export type DatePickEvent =
  | { type: 'tap' }
  | { type: 'set'; date: Date | null | undefined }
  | { type: 'dismissed' }
  | { type: 'neutralButtonPressed' }
  | { type: 'error' }
  | { type: 'render' } | { type: 'focus' } | { type: 'typing' };

export const DATE_PICK_START: DatePick = { open: false, value: null };

/** The next state, and whether the dialog must be opened now (only on a tap while it is closed). */
export function datePickNext(s: DatePick, e: DatePickEvent): { state: DatePick; openNow: boolean } {
  switch (e.type) {
    case 'tap':
      return s.open ? { state: s, openNow: false } : { state: { ...s, open: true }, openNow: true };
    case 'set': {
      const ok = e.date instanceof Date && Number.isFinite(e.date.getTime());
      return { state: { open: false, value: ok ? e.date! : s.value }, openNow: false };
    }
    case 'dismissed':
    case 'neutralButtonPressed':
    case 'error':
      return { state: { ...s, open: false }, openNow: false };
    default:
      // Render, focus and typing never open the dialog.
      return { state: s, openNow: false };
  }
}

/** Today where the person is, as 2027-01-05: the server counts the age by it (at most a day from its own). */
export const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The date the dialog starts on: the picked one, else the latest allowed (18 years ago). */
export function dialogStart(value: Date | null, maxDate: Date): Date {
  return value && value.getTime() <= maxDate.getTime() ? value : maxDate;
}
