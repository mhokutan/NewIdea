// The age signal of the phone (Apple Declared Age Range, Google Play Age Signals). Off until EXPO_PUBLIC_AGE_SIGNAL=1.
// Pure: tests/age-signal.test.mjs. The phone calls are in lib/age-signal-now.
// The system says whether it applies to this person; where it does not, nothing is asked. The answer is used once to open
// or close the app: it is never stored, sent, counted or logged.
export const AGE_SIGNAL = process.env.EXPO_PUBLIC_AGE_SIGNAL === '1';
export const ADULT = 18;
/** How long the splash waits. A later answer still counts. */
export const AGE_WAIT_MS = 4000;

/** not_asked: does not apply here. unknown: no answer, a refusal or an error; the app opens as it always did and the
 * birth date is asked at sign up. */
export type Age = 'not_asked' | 'unknown' | 'adult' | 'minor';
type Range = { lowerBound: number | null; upperBound: number | null };
export type Phone = {
  /** null: the system cannot say. */
  applies: () => Promise<boolean | null>;
  /** Android asks for the person's yes first; iOS does it inside `range`. */
  shared: () => Promise<boolean>;
  range: () => Promise<Range>;
};

/** Only what the range really says. The upper end may be the last year under 18 or 18 itself. */
export function ageOf({ lowerBound, upperBound }: Range): Age {
  if (typeof lowerBound === 'number' && lowerBound >= ADULT) return 'adult';
  if (typeof upperBound === 'number' && upperBound <= ADULT) return 'minor';
  return 'unknown';
}

export async function askAge(phone: Phone): Promise<Age> {
  try {
    if ((await phone.applies()) !== true) return 'not_asked';
    if (!(await phone.shared())) return 'unknown';
    return ageOf(await phone.range());
  } catch { return 'unknown'; }
}

export const closedFor = (age: Age) => age === 'minor';
