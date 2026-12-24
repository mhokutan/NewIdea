// The largest middle part of a photo with the shape of `size`, so a resize to it never stretches the picture. The crop
// screen of iOS is always square and may return any shape (Mac test 1.3.0: cover 2.25 times too wide, logo 1.33 times
// too tall). Whole pixels inside the photo. Pure: tests/photo-crop.test.mjs.
export type Size = { width: number; height: number };
export function middleCrop(photo: Size, size: Size): { originX: number; originY: number; width: number; height: number } {
  const w = Math.max(1, Math.floor(photo.width)), h = Math.max(1, Math.floor(photo.height)), shape = size.width / size.height;
  const width = Math.max(1, Math.min(w, Math.round(h * shape))), height = Math.max(1, Math.min(h, Math.round(w / shape)));
  return { originX: Math.floor((w - width) / 2), originY: Math.floor((h - height) / 2), width, height };
}
