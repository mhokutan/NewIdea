import { test } from "node:test";
import assert from "node:assert/strict";
import { sniffImage, checkImageUpload, checkBeforeRead, headHex, logRejectedUpload, MEDIA_LIMITS } from "../src/media.js";

const jpeg = () => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 2, 3]).buffer;
const png = () => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]).buffer;
const webp = () => new TextEncoder().encode("RIFF\x10\x00\x00\x00WEBPVP8 ").buffer;
const heic = () => new Uint8Array([0, 0, 0, 0x18, ...new TextEncoder().encode("ftypheic"), 0, 0, 0, 0]).buffer;

// The header is never read by the check: empty, octet-stream and wrong headers all pass with a real JPEG body.
for (const header of ["", "application/octet-stream", "image/png", "text/plain"]) {
  test(`JPEG body with header "${header}" is accepted as JPEG`, () => {
    const r = checkImageUpload({ kind: "avatar", declared: 15, body: jpeg() });
    assert.deepEqual(r, { ok: true, type: "image/jpeg" });
  });
}

test("PNG and WebP bodies are recognised", () => {
  assert.equal(checkImageUpload({ kind: "avatar", declared: 0, body: png() }).type, "image/png");
  assert.equal(checkImageUpload({ kind: "banner", declared: 0, body: webp() }).type, "image/webp");
});

test("missing Content-Length is fine when the real body is small", () => {
  assert.equal(checkImageUpload({ kind: "avatar", declared: 0, body: jpeg() }).ok, true);
  assert.equal(checkImageUpload({ kind: "avatar", declared: NaN, body: jpeg() }).ok, true);
});

test("HEIC body is refused with bad_type", () => {
  const r = checkImageUpload({ kind: "avatar", declared: 16, body: heic() });
  assert.equal(r.ok, false); assert.equal(r.code, "bad_type"); assert.equal(r.status, 400); assert.equal(r.reason, "unknown_bytes");
});

test("over 2 MB avatar is refused, by header before reading and by real size", () => {
  const pre = checkBeforeRead({ kind: "avatar", declared: MEDIA_LIMITS.avatar + 1 });
  assert.equal(pre.status, 413); assert.equal(pre.reason, "declared_too_large");
  const big = new Uint8Array(MEDIA_LIMITS.avatar + 1); big.set([0xff, 0xd8, 0xff]);
  const r = checkImageUpload({ kind: "avatar", declared: 0, body: big.buffer });
  assert.equal(r.status, 413); assert.equal(r.reason, "too_large");
  // A banner may be up to 4 MB.
  assert.equal(checkImageUpload({ kind: "banner", declared: 0, body: big.buffer }).ok, true);
});

test("empty body gets its own clear error", () => {
  for (const body of [new ArrayBuffer(0), null]) {
    const r = checkImageUpload({ kind: "avatar", declared: 0, body });
    assert.equal(r.ok, false); assert.equal(r.code, "empty"); assert.equal(r.reason, "empty_body");
  }
});

test("unknown kind is refused", () => {
  assert.equal(checkImageUpload({ kind: "cover", declared: 0, body: jpeg() }).code, "bad_kind");
});

test("text body (for example a 404 page or [object Blob]) is refused", () => {
  const r = checkImageUpload({ kind: "avatar", declared: 0, body: new TextEncoder().encode("[object Blob]").buffer });
  assert.equal(r.code, "bad_type");
});

test("sniffImage needs the full signature", () => {
  assert.equal(sniffImage(new Uint8Array([0xff, 0xd8])), null);
  assert.equal(sniffImage(new TextEncoder().encode("RIFF1234WAVE")), null);
});

test("rejection log holds only header, sizes and first 12 bytes", () => {
  const lines = []; const orig = console.log; console.log = (s) => lines.push(s);
  try { logRejectedUpload("me/media", { kind: "avatar", header: "application/octet-stream", declared: 16, body: heic(), reason: "unknown_bytes" }); }
  finally { console.log = orig; }
  const o = JSON.parse(lines[0]);
  assert.deepEqual(Object.keys(o).sort(), ["bytes", "declared", "evt", "head", "header", "kind", "reason", "where"]);
  assert.equal(o.head, headHex(heic())); assert.equal(o.head.split(" ").length, 12); assert.equal(o.bytes, 16);
});
