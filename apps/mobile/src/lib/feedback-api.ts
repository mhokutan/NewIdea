// Geri bildirim (in-app feedback): calls to the API and the small diagnostics that go with a message.
// Signed in people are known by their session; guests by a random feedback id made for this only. It is kept on the
// phone (SecureStore; localStorage on web) and sent only to the feedback routes, in a body or a header, never in a URL,
// so it cannot be matched with the view counting id. The API keeps only a salted hash.
import * as Application from 'expo-application';
import * as Crypto from 'expo-crypto';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { ApiError, call } from './api';
import { parseFbMine, parseFbSend, parseOk } from './api-parse';
import type { Diag, FbCategory } from './feedback-text';
import { lang } from './i18n';
import { getLocal, setLocal } from './store';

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

const FEEDBACK_ID = 'pv_feedback_id';
// One promise per app run, so the Profile row and the screen asking at the same time never make two ids.
let idOnce: Promise<string> | null = null;
function feedbackId(): Promise<string> {
  idOnce ||= (async () => {
    let id = await getLocal(FEEDBACK_ID);
    if (!id || !/^[a-f0-9-]{36}$/i.test(id)) { id = Crypto.randomUUID(); await setLocal(FEEDBACK_ID, id); }
    return id;
  })();
  return idOnce;
}

export const feedbackApi = {
  send: async (category: FbCategory, text: string) =>
    call('/v1/feedback', { method: 'POST', body: JSON.stringify({ category, text, deviceId: await feedbackId(), ...diagnostics() }) }, parseFbSend),
  mine: async () => call('/v1/feedback/mine', { headers: { 'X-Feedback-Device': await feedbackId() } }, parseFbMine),
  seen: async (id: string) => call(`/v1/feedback/${encodeURIComponent(id)}/seen`, { method: 'POST', body: JSON.stringify({ deviceId: await feedbackId() }) }, parseOk),
};

/** HTTP status of a failed call, or null when the request never got an answer (offline). */
export const failStatus = (e: unknown): number | null => (e instanceof ApiError ? e.status : null);
export const failCode = (e: unknown): string | undefined => (e instanceof ApiError ? e.code : undefined);
