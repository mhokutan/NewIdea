// Rewrites incoming system links before Expo Router reads them (lib/scheme-link, tested). Only promovote://?v= links
// with no host or path change; never throws (a throw here can crash the app at launch).
import { rewriteSchemeLink } from '@/lib/scheme-link';

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try { return rewriteSchemeLink(path); } catch { return path; }
}
