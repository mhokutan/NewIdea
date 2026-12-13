// Profile image upload checks (avatar, banner). The file bytes decide the type, never the Content-Type header:
// phones have sent a wrong or empty header, and a header can lie. Rejections are logged without personal data.
export const MEDIA_LIMITS = { avatar: 2 * 1024 * 1024, banner: 4 * 1024 * 1024 };
export const MEDIA_EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Image type from the first bytes: JPEG FF D8 FF, PNG 89 50 4E 47, WebP "RIFF....WEBP". Null for anything else. */
export function sniffImage(bytes) {
  const h = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (h.length >= 3 && h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff) return "image/jpeg";
  if (h.length >= 4 && h[0] === 0x89 && h[1] === 0x50 && h[2] === 0x4e && h[3] === 0x47) return "image/png";
  if (h.length >= 12 && String.fromCharCode(...h.slice(0, 4)) === "RIFF" && String.fromCharCode(...h.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

/** First bytes as hex, for the rejection log (12 bytes say the format, never the picture). */
export function headHex(bytes, n = 12) {
  return Array.from(new Uint8Array(bytes).slice(0, n), (b) => b.toString(16).padStart(2, "0")).join(" ");
}

/** Checks that need no body: the kind and a declared size over the limit (refused before reading). */
export function checkBeforeRead({ kind, declared }) {
  const limit = MEDIA_LIMITS[kind];
  if (!limit) return { ok: false, status: 400, code: "bad_kind", message: "Choose avatar or banner.", reason: "bad_kind" };
  if (declared > limit) return { ok: false, status: 413, code: "too_large", message: "That image is too large.", reason: "declared_too_large" };
  return { ok: true };
}

/**
 * Checks one upload. `declared` is the Content-Length header (0 or NaN when missing, then only the real size counts).
 * Returns { ok: true, type } or { ok: false, status, code, message, reason }.
 */
export function checkImageUpload({ kind, declared, body }) {
  const pre = checkBeforeRead({ kind, declared });
  if (!pre.ok) return pre;
  const limit = MEDIA_LIMITS[kind];
  const size = body ? body.byteLength : 0;
  if (!size) return { ok: false, status: 400, code: "empty", message: "The photo did not arrive. Please try again.", reason: "empty_body" };
  if (size > limit) return { ok: false, status: 413, code: "too_large", message: "That image is too large.", reason: "too_large" };
  const type = sniffImage(new Uint8Array(body, 0, Math.min(12, size)));
  if (!type) return { ok: false, status: 400, code: "bad_type", message: "Use a JPEG, PNG or WebP image.", reason: "unknown_bytes" };
  return { ok: true, type };
}

/** One log line per rejected upload: header, sizes and the first 12 bytes. No user id, no IP, no file content. */
export function logRejectedUpload(where, { kind, header, declared, body, reason }) {
  console.log(JSON.stringify({ evt: "upload_rejected", where, kind: kind || null, reason, header: (header || "").slice(0, 80), declared: declared || 0, bytes: body ? body.byteLength : 0, head: body ? headHex(body) : "" }));
}
