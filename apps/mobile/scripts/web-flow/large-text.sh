#!/usr/bin/env bash
# Web export that follows globalThis.__fontScale like a phone's text size setting. The web build has no such setting, so
# this works on a COPY of the app: ui/Text scales font size and line height (with its maxFontSizeMultiplier) and
# useWindowDimensions reports the scale. Test only, never shipped. Usage: large-text.sh <copy folder> <output folder>
set -euo pipefail
app=$(cd "$(dirname "$0")/../.." && pwd); copy=$1; out=$2
mkdir -p "$copy"
for f in "$app"/*; do case "$(basename "$f")" in node_modules|dist|ios|android) ;; *) cp -r "$f" "$copy/" ;; esac; done
[ -e "$copy/node_modules" ] || cp -al "$app/node_modules" "$copy/node_modules"
python3 -I - "$copy/src/ui/Text.tsx" <<'P'
import sys
p = sys.argv[1]; s = open(p, encoding='utf-8').read()
fn = """
const scaled = (style: any, max?: number | null, off?: boolean) => { const f: any = StyleSheet.flatten(style) || {}; const k = off ? 1 : Math.min((globalThis as any).__fontScale || 1, max || 99);
  return k === 1 ? null : { ...(f.fontSize ? { fontSize: f.fontSize * k } : {}), ...(f.lineHeight ? { lineHeight: f.lineHeight * k } : {}) }; };
"""
a = "const InText = createContext(false);\n"; assert a in s; s = s.replace(a, a + fn)
b = "style={keep ? style : [style, { fontFamily: familyFor(flat.fontWeight), fontWeight: 'normal' }]} {...rest} />\n    </InText"; assert b in s
s = s.replace(b, "style={[keep ? style : [style, { fontFamily: familyFor(flat.fontWeight), fontWeight: 'normal' }], scaled(style, rest.maxFontSizeMultiplier, rest.allowFontScaling === false)]} {...rest} />\n    </InText")
open(p, 'w', encoding='utf-8').write(s)
P
cd "$copy" && npx expo export -p web --output-dir "$out"
sed -i -E 's/fontScale:1([,}])/fontScale:globalThis.__fontScale||1\1/g' "$out"/_expo/static/js/web/*.js
grep -o 'fontScale:globalThis.__fontScale||1' "$out"/_expo/static/js/web/*.js | wc -l
