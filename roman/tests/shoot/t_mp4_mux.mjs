// [2026-12-16] 撮影ツールの MP4 組み立て（js/shoot/mp4_mux.js）の試験。
// ffmpeg があれば：H.264 を作って avcC と長さ付きの塊に直し、組み立てた MP4 を ffprobe・ffmpeg で読めるか確かめる。
// ffmpeg が無いときは、箱の並びと大きさだけ確かめる。使い方：node tests/shoot/t_mp4_mux.mjs [roman フォルダー]
import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
const root = path.resolve(process.argv[2] || '.');
const { Mp4Mux } = await import(pathToFileURL(path.join(root, 'js/shoot/mp4_mux.js')).href);
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('NG', m); } else console.log('ok', m); };

function walk(u8, start, end, out = [], depth = 0) {
  let o = start;
  while (o + 8 <= end) {
    const size = (u8[o] << 24 >>> 0) + (u8[o + 1] << 16) + (u8[o + 2] << 8) + u8[o + 3];
    const type = String.fromCharCode(...u8.slice(o + 4, o + 8));
    if (size < 8 || o + size > end) { out.push({ type: 'BAD', o }); return out; }
    out.push({ type, size, depth });
    const kids = { moov: 8, trak: 8, mdia: 8, minf: 8, dinf: 8, stbl: 8, stsd: 16, avc1: 86, dref: 16 };
    if (kids[type] != null) walk(u8, o + kids[type], o + size, out, depth + 1);
    o += size;
  }
  if (o !== end) out.push({ type: 'BAD-END', o });
  return out;
}

// 1. 作り物の中身で箱の並び
{
  const m = new Mp4Mux({ width: 64, height: 36, timescale: 60000 });
  m.setConfig(new Uint8Array([1, 0x64, 0, 0x28, 0xff, 0xe0, 0x00]));
  for (let i = 0; i < 10; i++) m.add(new Uint8Array(20 + i), i % 5 === 0, 1000);
  const u8 = m.finish(); const list = walk(u8, 0, u8.length);
  ok(!list.some((b) => b.type.startsWith('BAD')), '箱の大きさが全部つじつまが合う');
  const names = list.map((b) => b.type).join(',');
  for (const t of ['ftyp', 'moov', 'mvhd', 'tkhd', 'mdhd', 'hdlr', 'vmhd', 'stsd', 'avc1', 'avcC', 'stts', 'stss', 'stsc', 'stsz', 'stco', 'mdat']) ok(names.includes(t), `箱 ${t} がある`);
  ok(names.indexOf('moov') < names.indexOf('mdat'), 'moov が mdat より前');
  ok(m.duration === 10000, '長さ＝10コマ×1000');
}

// 2. ffmpeg で作った本物の H.264 を入れて、読めるか
const has = spawnSync('ffmpeg', ['-version']).status === 0 && spawnSync('ffprobe', ['-version']).status === 0;
if (!has) console.log('skip ffmpeg が無いので本物の映像の試験は省く');
else {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mux-'));
  const raw = path.join(dir, 'a.h264');
  const r = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=60', '-frames:v', '90', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-g', '30', '-bf', '0', '-x264-params', 'aud=1', '-f', 'h264', raw]);
  ok(r.status === 0, 'ffmpeg で H.264 を作れる');
  const b = fs.readFileSync(raw);
  // Annex B を NAL に分ける
  const nals = []; let i = 0, s = -1;
  while (i + 3 < b.length) {
    const sc = b[i] === 0 && b[i + 1] === 0 && (b[i + 2] === 1 || (b[i + 2] === 0 && b[i + 3] === 1));
    if (sc) { if (s >= 0) nals.push(b.subarray(s, i)); i += b[i + 2] === 1 ? 3 : 4; s = i; } else i++;
  }
  if (s >= 0) nals.push(b.subarray(s));
  const clean = nals.map((n) => { let e = n.length; while (e > 0 && n[e - 1] === 0) e--; return n.subarray(0, e); });
  const sps = clean.find((n) => (n[0] & 31) === 7), pps = clean.find((n) => (n[0] & 31) === 8);
  const avcC = new Uint8Array([1, sps[1], sps[2], sps[3], 0xff, 0xe1, sps.length >> 8, sps.length & 255, ...sps, 1, pps.length >> 8, pps.length & 255, ...pps]);
  // 区切り（AUD）ごとに1コマ
  const frames = []; let cur = null;
  for (const n of clean) { const t = n[0] & 31; if (t === 9) { if (cur) frames.push(cur); cur = { nals: [], key: false }; continue; } if (!cur) cur = { nals: [], key: false }; if (t === 7 || t === 8) continue; if (t === 5) cur.key = true; cur.nals.push(n); }
  if (cur) frames.push(cur);
  const m = new Mp4Mux({ width: 320, height: 180, timescale: 60000 }); m.setConfig(avcC);
  for (const f of frames) { const len = f.nals.reduce((a, n) => a + 4 + n.length, 0); const u = new Uint8Array(len); let o = 0; for (const n of f.nals) { u.set([n.length >>> 24, (n.length >> 16) & 255, (n.length >> 8) & 255, n.length & 255], o); u.set(n, o + 4); o += 4 + n.length; } m.add(u, f.key, 1000); }
  const out = path.join(dir, 'out.mp4'); fs.writeFileSync(out, m.finish());
  const pr = spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,width,height,nb_read_frames,avg_frame_rate', '-of', 'csv=p=0', out], { encoding: 'utf8' });
  ok(pr.status === 0 && pr.stdout.trim() === 'h264,320,180,60/1,90', `ffprobe で読める（${pr.stdout.trim()}${pr.stderr.trim()}）`);
  const dec = spawnSync('ffmpeg', ['-v', 'error', '-i', out, '-f', 'null', '-'], { encoding: 'utf8' });
  ok(dec.status === 0 && !dec.stderr.trim(), `最後まで書き崩れなく再生できる${dec.stderr.trim() ? '（' + dec.stderr.trim().slice(0, 200) + '）' : ''}`);
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log(fail ? `FAILED ${fail}` : 'ALL_PASSED');
process.exit(fail ? 1 : 0);
