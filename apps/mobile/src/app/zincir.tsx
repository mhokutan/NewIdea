// promovote.com/zincir opened as a universal link (iOS) or app link (Android) lands here and goes to the chain screen.
// The site only lists /zincir for the app (AASA) once a build with this route is live, so older apps never get it.
import { Redirect } from 'expo-router';

export default function ZincirLink() {
  return <Redirect href="/chain" />;
}
