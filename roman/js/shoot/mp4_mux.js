// [2026-12-16] 撮影ツール：H.264 の映像だけの MP4 を組み立てる（音なし）。WebCodecs の VideoEncoder（format 'avc'）の出力をそのまま入れる。
// 本人「PVのようなものを撮りたい」→ 1コマずつ描いて書き出す動画の入れ物。外部の部品は使わない（ビルドなし・CDN なし）。
//   const mux = new Mp4Mux({ width, height, timescale: 60000 });
//   mux.setConfig(description);                         // avcC（decoderConfig.description）
//   mux.add(bytes, isKey, duration);                    // 1コマずつ（duration は timescale の単位）
//   const u8 = mux.finish();                            // ftyp + moov + mdat（moov が先なので、読み込み途中でも再生が始まる）

const enc = new TextEncoder();
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const u16 = (n) => [(n >>> 8) & 255, n & 255];
const fourcc = (s) => [...enc.encode(s)];
const MATRIX = [0x00010000, 0, 0, 0, 0x00010000, 0, 0, 0, 0x40000000].flatMap(u32);

/** 箱（size + type + 中身）。中身は数の配列か Uint8Array の並び */
function box(type, ...parts) {
  let len = 8; for (const p of parts) len += p.length;
  const out = new Uint8Array(len); out.set(u32(len), 0); out.set(fourcc(type), 4);
  let o = 8; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
const full = (type, version, flags, ...parts) => box(type, [version, (flags >>> 16) & 255, (flags >>> 8) & 255, flags & 255], ...parts);

export class Mp4Mux {
  constructor({ width, height, timescale = 60000 } = {}) {
    this.w = width | 0; this.h = height | 0; this.ts = timescale | 0;
    this.desc = null; this.samples = []; this.bytes = 0;
  }
  setConfig(description) { if (description) this.desc = new Uint8Array(description instanceof ArrayBuffer ? description : description.buffer ? new Uint8Array(description.buffer, description.byteOffset, description.byteLength) : description); }
  add(data, key, duration) {
    const d = data instanceof Uint8Array ? data : new Uint8Array(data);
    this.samples.push({ data: d, key: !!key, dur: Math.max(1, Math.round(duration)) }); this.bytes += d.length;
  }
  get count() { return this.samples.length; }
  get duration() { let t = 0; for (const s of this.samples) t += s.dur; return t; }

  _moov(mdatStart) {
    const n = this.samples.length, dur = this.duration;
    const mvhd = full('mvhd', 0, 0, u32(0), u32(0), u32(this.ts), u32(dur), u32(0x00010000), u16(0x0100), u16(0), u32(0), u32(0), MATRIX, new Array(24).fill(0), u32(2));
    const tkhd = full('tkhd', 0, 3, u32(0), u32(0), u32(1), u32(0), u32(dur), u32(0), u32(0), u16(0), u16(0), u16(0), u16(0), MATRIX, u32(this.w << 16), u32(this.h << 16));
    const mdhd = full('mdhd', 0, 0, u32(0), u32(0), u32(this.ts), u32(dur), u16(0x55c4), u16(0));
    const hdlr = full('hdlr', 0, 0, u32(0), fourcc('vide'), u32(0), u32(0), u32(0), [...enc.encode('VideoHandler'), 0]);
    const vmhd = full('vmhd', 0, 1, u16(0), u16(0), u16(0), u16(0));
    const dinf = box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1)));
    const name = new Array(32).fill(0);
    const avc1 = box('avc1', [0, 0, 0, 0, 0, 0], u16(1), u16(0), u16(0), new Array(12).fill(0), u16(this.w), u16(this.h),
      u32(0x00480000), u32(0x00480000), u32(0), u16(1), name, u16(0x0018), u16(0xffff), box('avcC', this.desc || new Uint8Array(0)));
    const stsd = full('stsd', 0, 0, u32(1), avc1);
    const runs = []; for (const s of this.samples) { const r = runs[runs.length - 1]; if (r && r[1] === s.dur) r[0]++; else runs.push([1, s.dur]); }
    const stts = full('stts', 0, 0, u32(runs.length), runs.flatMap(([c, d]) => [...u32(c), ...u32(d)]));
    const keys = []; this.samples.forEach((s, i) => { if (s.key) keys.push(i + 1); });
    const stss = full('stss', 0, 0, u32(keys.length), keys.flatMap(u32));
    const stsc = full('stsc', 0, 0, u32(1), u32(1), u32(n), u32(1));
    const sizes = new Uint8Array(n * 4); this.samples.forEach((s, i) => sizes.set(u32(s.data.length), i * 4));
    const stsz = full('stsz', 0, 0, u32(0), u32(n), sizes);
    const stco = full('stco', 0, 0, u32(1), u32(mdatStart));
    const stbl = box('stbl', stsd, stts, stss, stsc, stsz, stco);
    const minf = box('minf', vmhd, dinf, stbl);
    const mdia = box('mdia', mdhd, hdlr, minf);
    const trak = box('trak', tkhd, mdia);
    return box('moov', mvhd, trak);
  }

  finish() {
    const ftyp = box('ftyp', fourcc('isom'), u32(512), fourcc('isom'), fourcc('iso2'), fourcc('avc1'), fourcc('mp41'));
    const moovLen = this._moov(0).length;   // 大きさは中身の位置の値によらない
    const mdatStart = ftyp.length + moovLen + 8;
    const moov = this._moov(mdatStart);
    const total = ftyp.length + moov.length + 8 + this.bytes;
    const out = new Uint8Array(total); let o = 0;
    out.set(ftyp, o); o += ftyp.length; out.set(moov, o); o += moov.length;
    out.set(u32(8 + this.bytes), o); out.set(fourcc('mdat'), o + 4); o += 8;
    for (const s of this.samples) { out.set(s.data, o); o += s.data.length; }
    return out;
  }
}
