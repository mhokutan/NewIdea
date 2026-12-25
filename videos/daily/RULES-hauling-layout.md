# Hauling video layout rule (CEO, 2026-12-22)

Applies to new Hauling videos only. Old videos are not rebuilt.

1. The "OpenStreetMap" source line for the map sits in the TOP half of the video, at a readable size (app buttons cover the bottom).
2. No important text or imagery in the bottom 25% of the frame (below y=1440 on 1080x1920).

To do before the next Hauling render: change the layout in build.py for Hauling (attribution line on top, content kept above y=1440) and check it on snapshots.

## Dovelet (CEO, 2026-12-22, new videos only)
The weather and city source lines ("MET Norway", "GeoNames") sit in the TOP half of the video, at a readable size.

## All promo videos (CEO, 2026-12-22, permanent, 1080x1920)
Source: branch feat/ui-modern, docs/tasarim/video-guvenli-alan.md.
No important text, logo, button or price in the top 300 px or bottom 450 px. Background continues to the edges.
Map and data source lines inside the safe area and readable. Full width video, no blurred side strips.
Old videos are not rebuilt. Not a permission to publish.
Applied in build.py (SAFE_TOP, SAFE_BOTTOM, IMG_TOP, ATTRIB). Sample frames with the lines: videos/daily/safe-area/.
The "To do" note above is done.

### Addition (CEO, 2026-12-22): until the new PromoVote look ships
PromoVote 1.1.1 and 1.2.0 cover the lower 35 to 40 percent. Key text, map source line and logo: between y=300 and y=1150.
y=1150 to 1470: image or unimportant text only. Below 1470: no text.

## Json "social" field (CEO, 2026-12-24)
Every new video json gets "social": 1 or 2 short natural sentences in that language, at most 3 hashtags, under 280 characters,
no link, not a string of slogans, like writing to a friend. Needed from 31 Dec on; older files stay as they are. See social.py.

## Caption at the very top (CEO, 2026-12-25, new videos only)
Screen text sits at the very top of the frame (y about 120), like the old videos. The app duel screen shows
each video from its own top and covers the lower part, so lower captions were not readable there.
This replaces the "nothing in the top 300 px" rule for the caption. Map and data source lines stay as before.
Check every new batch with a duel mock (two videos stacked, header on top). Sample: safe-area/duello-ornek.jpg.
Set in build.py (.cap), gunde3/yap.py and gunde3/dovelet_sahne.py.
