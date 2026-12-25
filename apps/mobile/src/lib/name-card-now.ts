// Asked once, while the app's files load. This start's own device id is only written after an answer from the phone, so
// it can not be there yet: what we find is from an earlier version. Read without waiting, or a new person could look
// like an old one.
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { NAME_CARD, nameCard } from './name-card';

const web = Platform.OS === 'web';
const read = (key: string) => { try { return web ? globalThis.localStorage?.getItem(key) ?? null : SecureStore.getItem(key); } catch { return null; } };

export const nameCardNow = nameCard(read);
// A new person is marked at once: on the second start the device id is there, and the card must still stay away.
if (nameCardNow === 'new') { try { if (web) globalThis.localStorage?.setItem(NAME_CARD, 'new'); else SecureStore.setItem(NAME_CARD, 'new'); } catch { /* never stops the app */ } }
