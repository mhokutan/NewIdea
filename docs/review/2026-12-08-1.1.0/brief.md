# Expert review 1.1.0 (2026-12-08)

Gate (founder rule 2026-10-07): every expert scores at least 8/10 on retention, session time, originality and
trademark safety, plus their own domain score, before the build. Each role reviews from two angles (two experts).

What changed since 1.0.3 (reviewed 2026-11-26, `docs/review/2026-11-26-1.0.3/`):
* Chain race (new): `apps/mobile/src/app/chain.tsx`, `apps/mobile/src/app/z/[code].tsx`, `apps/mobile/src/ui/chain/`,
  `apps/mobile/src/lib/chain-draw.ts`, API `services/api/src/chains.js`. Design and rules: `docs/ZINCIR-YARISI-TASARIM.md`
  (owner decisions at the top), `web/landing/public/zincir-kurallar.html`.
* Colors B (navy and white, yellow only as accent) and icon B: `docs/RENKLER.md`, `design/brand/b/` (SIMGE-B.md,
  ana-akis/, site/, magaza/). Theme in `apps/mobile/src/lib/theme.ts` on branch `test/zincir-renk-b`.
* Screenshots: chain screens in the app (web build) `docs/zincir-onizleme/app/`, design direction 1 `docs/zincir-onizleme/y1-*.png`,
  main flow in B `design/brand/b/ana-akis/`, site in B `design/brand/b/site/`, store drafts `design/brand/b/magaza/`.
* Plan and risks: `docs/YAYIN-GUNU.md`, `docs/store/1.1.0-gonderim.md`. Independent code and store risk reviews already
  ran and their findings were fixed (see YAYIN-GUNU.md "Bağımsız inceleme sonucu").

Decisions already made (do not reopen): the race itself, badges only (no money, no Pro), 90 day season, first chain
to 1,000 live members, creators start chains but do not count, all countries, colors B, icon B, direction 1 design.
