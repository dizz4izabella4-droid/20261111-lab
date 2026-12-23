// build/raw → 配信物：node tools/pack.mjs。部品（中身のハッシュ名）・個別パック・目録 v1/v2 を作る
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
const R = path.resolve(new URL('..', import.meta.url).pathname), RAW = path.join(R, 'build/raw'), A = path.join(R, 'assets'); fs.rmSync(A, { recursive: true, force: true }); for (const d of ['blobs', 'packs']) fs.mkdirSync(path.join(A, d), { recursive: true });
const sha = (b) => createHash('sha256').update(b).digest('hex');
const G = 'tools/gen（麦穂と風車の巡礼路・自動の道の自作コード）', W = 'fantasy-wheat-pilgrimage/assets', B = '本研究 tools/bake.mjs', P = '本研究 tools/paint.py';
const DEF = { // id: [元ファイル, 種類, 出どころ, 失敗時の代わり]
  'tree.oak0': ['tree-oak0.bin', G, 'far'], 'tree.oak1': ['tree-oak1.bin', G, 'far'], 'tree.birch0': ['tree-birch0.bin', G, 'far'], 'tree.fir0': ['tree-fir0.bin', G, 'far'],
  rock: ['rock.bin', G, 'skip'], wallstone: ['wallstone.bin', G, 'skip'], grass: ['grass.bin', B, 'skip'], daisy: ['daisy.bin', G, 'skip'], gate: ['gate.bin', B, 'skip'], house: ['house.bin', B, 'skip'], arch: ['arch.bin', B, 'skip'],
  'tex.bark': ['tex-bark.webp', W, 'flat'], 'tex.bark_n': ['tex-bark_n.webp', W, 'flat'], 'tex.rock': ['tex-rock.webp', W, 'flat'], 'tex.rock_n': ['tex-rock_n.webp', W, 'flat'], 'tex.dirt': ['tex-dirt.webp', W, 'flat'], 'tex.dirt_n': ['tex-dirt_n.webp', W, 'flat'],
  'tex.wood': ['tex-wood.webp', W, 'flat'], 'tex.rubble': ['tex-rubble.webp', W, 'flat'], 'tex.shingle': ['tex-shingle.webp', W, 'flat'], 'tex.litter': ['tex-litter.webp', P, 'flat'] };
const COMMON = ['tree.oak0', 'tree.oak1', 'rock', 'wallstone', 'grass', 'tex.bark', 'tex.bark_n', 'tex.rock', 'tex.rock_n', 'tex.dirt', 'tex.dirt_n'];
const SEC = { A: { name: '緑の牧草道', need: [...COMMON, 'daisy', 'gate', 'tex.wood'] }, B: { name: '石積みの家', need: [...COMMON, 'tree.birch0', 'house', 'tex.wood', 'tex.rubble', 'tex.shingle'] }, C: { name: '紅葉の坂', need: [...COMMON, 'tree.fir0', 'arch', 'tex.rubble', 'tex.litter'] } };
const webpSize = async (b) => { const { default: sharp } = await import('/opt/npm-tools/node_modules/sharp/dist/index.mjs').catch(() => import('/opt/npm-tools/node_modules/sharp/lib/index.js')); const m = await sharp(b).metadata(); return [m.width, m.height]; };
async function manifest(version, over, file, previous) {
  const assets = {}, bytes = {};
  for (const [id, [f0, from, fallback]] of Object.entries(DEF)) {
    const f = over[id] || f0, b = fs.readFileSync(path.join(RAW, f)), h = sha(b), ext = f.split('.').pop(), name = `blobs/${id.replace('.', '-')}.${h.slice(0, 16)}.${ext}`; bytes[id] = b; fs.writeFileSync(path.join(A, name), b);
    const a = assets[id] = { kind: ext === 'bin' ? 'mesh' : 'texture', file: name, sha256: h, bytes: b.length, fallback, license: 'self-made', source: over[id] ? P : from };
    if (a.kind === 'mesh') Object.assign(a, JSON.parse(fs.readFileSync(path.join(RAW, f0.replace('.bin', '.json'))))); else { const [w, hh] = await webpSize(b); a.size = [w, hh]; a.gpuBytes = Math.round(w * hh * 4 * 4 / 3); if (/_n$/.test(id)) a.colorSpace = 'linear'; }
  }
  const sections = {}; for (const [s, d] of Object.entries(SEC)) { // 個別パック：同じ部品を区画ごとに丸ごと入れた従来型
    const list = []; let off = 0; for (const id of d.need) { list.push({ id, sha256: assets[id].sha256, off, len: bytes[id].length }); off += bytes[id].length; }
    const h = Buffer.from(JSON.stringify(list)), len = Buffer.alloc(4); len.writeUInt32LE(h.length); const pk = Buffer.concat([len, h, ...d.need.map((id) => bytes[id])]), H = sha(pk), pf = `packs/${s}.${H.slice(0, 16)}.pack`; fs.writeFileSync(path.join(A, pf), pk);
    sections[s] = { name: d.name, need: d.need, pack: { file: pf, sha256: H, bytes: pk.length } }; }
  const far = fs.readFileSync(path.join(RAW, 'far.bin')), fh = sha(far), ff = `blobs/far.${fh.slice(0, 16)}.bin`; fs.writeFileSync(path.join(A, ff), far);
  const m = { schema: 'camp-shared-assets/1', version, built: '2026-12-23', resident: { far: { kind: 'mesh', file: ff, sha256: fh, bytes: far.length } }, assets, sections, previous };
  fs.writeFileSync(path.join(A, file), JSON.stringify(m, null, 1)); return m;
}
const hashes = (m) => [...new Set([...Object.values(m.assets), ...Object.values(m.sections).map((s) => s.pack), ...Object.values(m.resident)].map((a) => a.sha256))].sort();
const m1 = await manifest(1, {}, 'manifest.json', null), m2 = await manifest(2, { 'tex.rock': 'tex-rock-v2.webp' }, 'manifest-v2.json', { version: 1, keep: hashes(m1) });
const cnt = {}; for (const s of Object.values(m1.sections)) for (const id of s.need) cnt[id] = (cnt[id] || 0) + 1; const KB = (n) => (n / 1024).toFixed(0) + 'KB';
const uniq = Object.keys(cnt).reduce((a, id) => a + m1.assets[id].bytes, 0), all = Object.keys(cnt).reduce((a, id) => a + m1.assets[id].bytes * cnt[id], 0); console.log('部品', Object.keys(m1.assets).length, '重複なし', KB(uniq), '重複あり', KB(all), 'パック', Object.values(m1.sections).map((s) => KB(s.pack.bytes)).join(' '));
const old = new Set(hashes(m1)); const nb = Object.values(m2.assets).filter((a) => !old.has(a.sha256)).reduce((s, a) => s + a.bytes, 0), np = Object.values(m2.sections).filter((s) => !old.has(s.pack.sha256)).reduce((s, a) => s + a.pack.bytes, 0); console.log('v1→v2 差分 部品', KB(nb), 'パック', KB(np));
