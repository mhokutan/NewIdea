// A creator's video keeps only its picture, its sound and what a player needs. Everything else a camera or an editor
// writes into the file is blanked in place: the box is renamed to "free" and its bytes are set to zero. No box changes
// its size, so nothing in the file moves and the video plays exactly as before.
const EXTRA = new Set(["udta", "meta", "uuid", "XMP_"]);
const KEEP_TRACKS = new Set(["vide", "soun"]);

/** Blanks the extra boxes of an MP4 or MOV file in place. Returns false when the file cannot be read as one.
 * @param {Uint8Array} b */
export function cleanVideo(b) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const name = (p) => String.fromCharCode(b[p], b[p + 1], b[p + 2], b[p + 3]);
  function boxes(from, to) {
    const out = [];
    for (let p = from; p < to;) {
      if (to - p < 8) { if (to - p === 4 && dv.getUint32(p) === 0) break; return null; } // QuickTime may end a list with 4 zero bytes
      let size = dv.getUint32(p), head = 8;
      if (size === 1) { if (to - p < 16) return null; size = dv.getUint32(p + 8) * 2 ** 32 + dv.getUint32(p + 12); head = 16; }
      else if (size === 0) size = to - p; // runs to the end
      if (size < head || p + size > to) return null;
      out.push({ type: name(p + 4), at: p, body: p + head, end: p + size });
      p += size;
    }
    return out;
  }
  const blank = (x) => { b.set([0x66, 0x72, 0x65, 0x65], x.at + 4); b.fill(0, x.body, x.end); };
  const top = boxes(0, b.length);
  if (!top || top.filter((x) => x.type === "moov").length !== 1) return false;
  const moov = boxes(top.find((x) => x.type === "moov").body, top.find((x) => x.type === "moov").end);
  if (!moov) return false;
  const extra = [...top, ...moov].filter((x) => EXTRA.has(x.type));
  let pictures = 0;
  for (const trak of moov.filter((x) => x.type === "trak")) {
    const inside = boxes(trak.body, trak.end), mdia = inside?.find((x) => x.type === "mdia"), parts = mdia && boxes(mdia.body, mdia.end);
    const hdlr = parts?.find((x) => x.type === "hdlr");
    if (!hdlr || hdlr.end - hdlr.body < 12) return false;
    const kind = name(hdlr.body + 8);
    if (kind === "vide") pictures++;
    if (!KEEP_TRACKS.has(kind)) { blankSamples(trak, parts); extra.push(trak); continue; }
    extra.push(...inside.filter((x) => EXTRA.has(x.type)), ...parts.filter((x) => EXTRA.has(x.type)));
  }
  if (!pictures) return false;
  extra.forEach(blank);
  return true;

  // The other tracks (camera data over time) also have samples in the media part of the file: zero those bytes too.
  function blankSamples(trak, parts) {
    const minf = parts.find((x) => x.type === "minf"), stbl = minf && boxes(minf.body, minf.end)?.find((x) => x.type === "stbl");
    const t = Object.fromEntries((stbl && boxes(stbl.body, stbl.end) || []).map((x) => [x.type, x]));
    const co = t.stco || t.co64; if (!t.stsz || !t.stsc || !co) return;
    const u = (p) => (p + 4 <= b.length ? dv.getUint32(p) : 0);
    const same = u(t.stsz.body + 4), count = u(t.stsz.body + 8), runs = u(t.stsc.body + 4), chunks = u(co.body + 4), wide = co.type === "co64";
    if (chunks * (wide ? 8 : 4) > co.end - co.body || runs * 12 > t.stsc.end - t.stsc.body || (!same && count * 4 > t.stsz.end - t.stsz.body)) return;
    let s = 0, r = 0;
    for (let c = 1; c <= chunks && s < count; c++) {
      while (r + 1 < runs && u(t.stsc.body + 8 + (r + 1) * 12) <= c) r++;
      let n = u(t.stsc.body + 8 + r * 12 + 4), len = 0;
      if (same) { n = Math.min(n, count - s); len = n * same; s += n; } else for (; n > 0 && s < count; n--) len += u(t.stsz.body + 12 + 4 * s++);
      const q = co.body + 8 + (c - 1) * (wide ? 8 : 4), off = wide ? u(q) * 2 ** 32 + u(q + 4) : u(q);
      const mdat = top.find((x) => x.type === "mdat" && off >= x.body && off + len <= x.end);
      if (mdat) b.fill(0, off, off + len);
    }
  }
}
