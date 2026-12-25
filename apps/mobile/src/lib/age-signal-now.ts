// The phone's side of lib/age-signal.
import { requireOptionalNativeModule } from 'expo';
import { getRequiredRegulatoryFeaturesAsync, isEligibleForAgeFeaturesAsync, requestAgeRangeAsync, requestAgeSignalsAccessAsync } from 'expo-age-range';
import { Platform } from 'react-native';

import { ADULT, askAge, type Age, type Phone } from './age-signal';

const ios: Phone = {
  applies: async () => {
    const list = await getRequiredRegulatoryFeaturesAsync(); // iOS 26.4 and newer
    return list ? list.includes('declaredAgeRangeRequired') : isEligibleForAgeFeaturesAsync(); // 26.2; null before
  },
  shared: async () => true,
  range: () => requestAgeRangeAsync({ threshold1: ADULT }),
};
const android: Phone = {
  applies: async () => (await requireOptionalNativeModule<{ appliesAsync: () => Promise<boolean> }>('AgeSignal')?.appliesAsync()) ?? null,
  shared: async () => (await requestAgeSignalsAccessAsync()) === 'SHARED',
  range: () => requestAgeRangeAsync({ threshold1: ADULT }),
};

export const askPhoneAge = (): Promise<Age> => (Platform.OS === 'web' ? Promise.resolve('not_asked' as const) : askAge(Platform.OS === 'ios' ? ios : android));
