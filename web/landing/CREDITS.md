# Credits: 3D models on promovote.com/admin/office

Files live in `public/office/models/`. The furniture and the people are **our own work**. A model that is neither our own
nor CC0 is never added.

## Furniture: own work (2026-12-22)

Modeled in Blender by our own team for this page: `ofis_masa_bos.glb`,
`ofis_masa_ceo_bos.glb`, `ofis_koltuk_siyah.glb`, `kanepe.glb`, `berjer_krem.glb`, `sehpa.glb`, `bitki_a.glb`,
`bitki_b.glb`, `kitaplik.glb`, `kitaplik_alcak.glb`, `mutfak_ada.glb`, `bar_tabure.glb`, `sarkit.glb`,
`toplanti_masasi.glb`. Sizes are meters. Only the storage was changed for the web: positions as 16 bit and normals as
8 bit numbers (KHR_mesh_quantization), unused texture coordinates removed; same shapes, colors and wood textures. The
files ending in `_hafif` are light versions of our own models for phones (fewer triangles, made with meshoptimizer). The
cream, yellow and brown office chairs and the orange armchair are the same files with another cloth color, set in
`public/admin-office.js`.

## People: own work (2026-12-22)

Modeled, rigged and animated in Blender by our own team for this page: `kisi_erkek_a.glb` to `kisi_erkek_c.glb` and
`kisi_kadin_a.glb` to `kisi_kadin_c.glb` (six people, 1.73 m, one shared skeleton, 11 clips, no textures). Skin, hair and
clothes get their colors in `public/admin-office.js`; the badge, glasses, headphones, phone, tablet and cup are drawn in
code. The Kenney Mini Characters (CC0) used until 2026-12-22 are no longer in the project.

Code: three.js 0.160.0 (MIT, `public/vendor/three-LICENSE.txt`) with its GLTFLoader, BufferGeometryUtils,
SkeletonUtils and OrbitControls from the same release (imports pointed at the vendored file).

Total model size: about 1.3 MB (limit 5 MB); a phone or a computer loads about 1.0 to 1.1 MB of it.

Walls, glass, rugs, windows, screens, keyboards, lamps, the garden, the envelope and the signs are drawn in code (three.js
shapes and canvas textures). The Quaternius furniture (CC0) used until 2026-12-22 is no longer in the project.
