# Credits: 3D models on promovote.com/admin/office

Files live in `public/office/models/`. The furniture is **our own work**; the people are **CC0 1.0** (public domain
dedication; crediting is not required, we credit anyway). A model that is neither our own nor CC0 is never added.

## Furniture: own work (2026-12-22)

Modeled in Blender by our own team for this page: `ofis_masa_bos.glb`,
`ofis_masa_ceo_bos.glb`, `ofis_koltuk_siyah.glb`, `kanepe.glb`, `berjer_krem.glb`, `sehpa.glb`, `bitki_a.glb`,
`bitki_b.glb`, `kitaplik.glb`, `kitaplik_alcak.glb`, `mutfak_ada.glb`, `bar_tabure.glb`, `sarkit.glb`,
`toplanti_masasi.glb`. Sizes are meters. Only the storage was changed for the web: positions as 16 bit and normals as
8 bit numbers (KHR_mesh_quantization), unused texture coordinates removed; same shapes, colors and wood textures. The
files ending in `_hafif` are light versions of our own models for phones (fewer triangles, made with meshoptimizer). The
cream, yellow and brown office chairs and the orange armchair are the same files with another cloth color, set in
`public/admin-office.js`.

## People: CC0

| File(s) | Original | Author | License (where it was checked) | What we changed |
|---|---|---|---|---|
| `mini_male_a.glb` to `mini_male_c.glb`, `mini_female_a.glb` to `mini_female_c.glb` | Mini Characters 1.0, https://kenney.nl/assets/mini-characters | Kenney (www.kenney.nl) | CC0; the pack's License.txt reads "Creative Commons Zero, CC0". Taken from the CC0 copy in the npm package `@netforge/asset-library-files` 0.2.0 (its NOTICE lists the pack and the license check) | meshopt compression removed with glTF Transform 4.1.1 (no WebAssembly needed on the page); geometry and the 32 animations unchanged |

Code: three.js 0.160.0 (MIT, `public/vendor/three-LICENSE.txt`) with its GLTFLoader, BufferGeometryUtils,
SkeletonUtils and OrbitControls from the same release (imports pointed at the vendored file).

Total model size: about 1.2 MB (limit 5 MB); a phone or a computer loads about 1.0 MB of it.

Walls, glass, rugs, windows, screens, keyboards, lamps, the garden, the envelope and the signs are drawn in code (three.js
shapes and canvas textures). The Quaternius furniture (CC0) used until 2026-12-22 is no longer in the project.
