// Geri bildirim (in-app feedback): calls to the API and the small diagnostics that go with a message.
// Signed in people are known by their session; guests by the random install id (the API keeps only a salted hash).
import * as Application from 'expo-application';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { ApiError, call, deviceId } from './api';
import type { Diag, FbCategory, FbItem } from './feedback-text';
import { lang } from './i18n';

/** App version, platform and OS version, device model and language. Nothing that names the person. */
export function diagnostics(): Diag {
  const platform = Platform.OS === 'ios' || Platform.OS === 'android' || Platform.OS === 'web' ? Platform.OS : null;
  const model = (Device.modelName || '').replace(/[^\p{L}\p{N} ._,()+-]/gu, '').slice(0, 40) || null;
  return {
    appVersion: Application.nativeApplicationVersion || null,
    platform,
    osVersion: Platform.OS === 'web' ? null : (Device.osVersion || String(Platform.Version || '')).slice(0, 20) || null,
    deviceModel: Platform.OS === 'web' ? null : model,
    lang,
  };
}

export const feedbackApi = {
  send: async (category: FbCategory, text: string) =>
    call<{ ok: true; item: FbItem }>('/v1/feedback', { method: 'POST', body: JSON.stringify({ category, text, deviceId: await deviceId(), ...diagnostics() }) }),
  mine: async () => call<{ items: FbItem[]; unseen: number }>(`/v1/feedback/mine?device=${encodeURIComponent(await deviceId())}`),
  seen: async (id: string) => call<{ ok: true }>(`/v1/feedback/${encodeURIComponent(id)}/seen`, { method: 'POST', body: JSON.stringify({ deviceId: await deviceId() }) }),
};

/** HTTP status of a failed call, or null when the request never got an answer (offline). */
export const failStatus = (e: unknown): number | null => (e instanceof ApiError ? e.status : null);
export const failCode = (e: unknown): string | undefined => (e instanceof ApiError ? e.code : undefined);
