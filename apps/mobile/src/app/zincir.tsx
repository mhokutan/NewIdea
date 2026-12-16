// promovote.com/zincir opened as a universal link (iOS) or app link (Android) lands here and goes to the chain screen.
// The site only lists /zincir for the app (AASA) once a build with this route is live, so older apps never get it.
// Audit 2026-12-16, P2: with the app already open this screen sits on the root stack over the tabs; it closes itself
// and switches to the Chain tab instead of opening a second tabs navigator (ui/chain/nav toChainTab).
import { useEffect } from 'react';
import { View } from 'react-native';

import { toChainTab } from '@/ui/chain/nav';

export default function ZincirLink() {
  useEffect(() => { toChainTab(); }, []);
  return <View style={{ flex: 1, backgroundColor: '#0B1B3A' }} />;
}
