// Back from a chain page (invite link screen): back when there is a screen to go back to, else the feed.
import { router } from 'expo-router';

import { backTarget } from '@/lib/chain-text';

export function goBack() { if (backTarget(router.canGoBack()) === 'back') router.back(); else router.replace('/'); }
