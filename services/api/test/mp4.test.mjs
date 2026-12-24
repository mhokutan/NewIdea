// Uploaded videos keep only picture and sound: everything else is blanked in place and nothing moves.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanVideo } from "../src/mp4.js";

const u32 = (...n) => Buffer.concat(n.map((x) => { const b = Buffer.alloc(4); b.writeUInt32BE(x); return b; }));
const box = (type, ...parts) => { const body = Buffer.concat(parts.map((p) => Buffer.from(p, "latin1"))); return Buffer.concat([u32(body.length + 8), Buffer.from(type, "latin1"), body]); };
const track = (kind, extra = [], stbl = []) => box("trak", box("tkhd", "HEAD"), ...extra, box("mdia", box("hdlr", u32(0, 0), kind, "tail"), box("minf", box("stbl", ...stbl))));
const FTYP = box("ftyp", "qt  "), WORD = "OTHER-WORDS";
const film = (tracks, more = []) => Buffer.concat([FTYP, box("moov", box("mvhd", "MOVIE"), ...tracks, ...more), box("mdat", "PICTURES")]);

test("the extra boxes of the file, the movie and each track are blanked; size, picture and sound stay", () => {
  const src = Buffer.concat([film([track("vide", [box("udta", WORD)]), track("soun", [box("meta", WORD)])], [box("udta", box("name", WORD)), box("meta", WORD)]), box("uuid", WORD)]);
  const out = Buffer.from(src);
  assert.equal(cleanVideo(out), true);
  assert.equal(out.length, src.length);
  assert.equal(out.includes(WORD), false);
  for (const kept of ["MOVIE", "PICTURES", "HEAD", "vide", "soun"]) assert.equal(out.indexOf(kept), src.indexOf(kept), kept);
});

test("a track that is neither picture nor sound goes, with its samples", () => {
  const data = Buffer.from("PICTURES" + WORD), at = FTYP.length + 8;
  const stbl = [box("stsz", u32(0, 0, 1, WORD.length)), box("stsc", u32(0, 1, 1, 1, 1)), box("stco", u32(0, 1, at + 8))];
  const out = Buffer.concat([FTYP, box("mdat", data), box("moov", box("mvhd", "MOVIE"), track("vide"), track("meta", [], stbl))]);
  assert.equal(cleanVideo(out), true);
  assert.equal(out.includes(WORD), false);
  assert.equal(out.includes("PICTURES"), true);
});

test("a clean file is not changed", () => {
  const src = film([track("vide"), track("soun")]), out = Buffer.from(src);
  assert.equal(cleanVideo(out), true);
  assert.deepEqual(out, src);
});

test("a file that is not a readable video is refused, without a crash or a long loop", () => {
  const ok = film([track("vide")]);
  for (const bad of [Buffer.alloc(0), FTYP, Buffer.from("ftypftypftyp"), film([track("soun")]), Buffer.concat([ok, u32(4), Buffer.from("free")]), ok.subarray(0, 40)]) assert.equal(cleanVideo(Buffer.from(bad)), false);
  let seed = 7; const rnd = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  for (let i = 0; i < 3000; i++) { const b = Buffer.from(ok); for (let k = 0; k < 4; k++) b[rnd(b.length)] = rnd(256); cleanVideo(b); }
});
