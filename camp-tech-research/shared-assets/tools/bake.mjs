// 自作の部品を焼いて build/raw に置く：node tools/bake.mjs（three 0.180 が要る。場所は環境変数 NM）
// 形の元コードは tools/gen/（「麦穂と風車の巡礼路」「自動の道」の自作コードの写し）。外部素材は使わない。
import fs from 'node:fs'; import path from 'node:path'; import { gzipSync } from 'node:zlib';
const R = path.resolve(new URL('..', import.meta.url).pathname), OUT = path.join(R, 'build/raw'); fs.mkdirSync(OUT, { recursive: true });
const T = await import('three'), { plantLib } = await import('./gen/plants.js'), { stoneGeo } = await import('./gen/stone.js'), { Kit, at } = await import('./gen/kit.js');
// 1ファイル＝複数の形。見出し(JSON)＋配列。法線と色は8bit、位置は1mm、UVは1/4096に丸める（gzip が効くように）
function put(name, meshes) {
  const head = {}, bufs = []; let off = 0; const add = (a) => { const o = off; bufs.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength)); off += a.byteLength; const p = (4 - off % 4) % 4; if (p) { bufs.push(Buffer.alloc(p)); off += p; } return o; };
  let raw = 0, tri = 0;
  for (const [k, g0] of Object.entries(meshes)) {
    const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, u = g.attributes.uv, N = p.count; g.computeBoundingSphere();
    const P = Float32Array.from(p.array, (v) => Math.round(v * 1000) / 1000), I = new Int8Array(N * 4), C = new Uint8Array(N * 4).fill(255);
    for (let i = 0; i < N; i++) { I[i * 4] = Math.round(n.getX(i) * 127); I[i * 4 + 1] = Math.round(n.getY(i) * 127); I[i * 4 + 2] = Math.round(n.getZ(i) * 127); if (c) for (const [j, f] of ['getX', 'getY', 'getZ'].entries()) C[i * 4 + j] = Math.round(255 * Math.sqrt(Math.min(1, Math.max(0, c[f](i))))); }
    head[k] = { n: N, position: add(P), normal: add(I), color: add(C), r: +(g.boundingSphere.radius + g.boundingSphere.center.length()).toFixed(2) }; if (u) head[k].uv = add(Float32Array.from(u.array, (v) => Math.round(v * 4096) / 4096));
    raw += N * (12 + 4 + 4 + (u ? 8 : 0)); tri += N / 3;
  }
  const h = Buffer.from(JSON.stringify(head)), pad = (4 - (4 + h.length) % 4) % 4, H = Buffer.concat([h, Buffer.alloc(pad, 32)]), len = Buffer.alloc(4); len.writeUInt32LE(H.length);
  const z = gzipSync(Buffer.concat([len, H, ...bufs]), { level: 9 }); fs.writeFileSync(path.join(OUT, name + '.bin'), z); fs.writeFileSync(path.join(OUT, name + '.json'), JSON.stringify({ gpuBytes: raw, tris: tri })); console.log(name.padEnd(16), (z.length / 1024).toFixed(0) + 'KB', (raw / 1048576).toFixed(2) + 'MB', tri + '三角形');
}
const merge = (list) => { const o = new T.BufferGeometry(); for (const [a, n] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2]]) { const src = list.map((g) => g.attributes[a].array), d = new Float32Array(src.reduce((s, x) => s + x.length, 0)); let q = 0; for (const x of src) { d.set(x, q); q += x.length; } o.setAttribute(a, new T.BufferAttribute(d, n)); } return o; };
const lib = plantLib(false), tree = (k) => ({ leaf: lib[k].lod[0].leaf, bark: lib[k].lod[0].bark, mid: lib[k].lod[1].leaf });
for (const k of ['oak0', 'oak1', 'birch0', 'fir0']) put('tree-' + k, tree(k));
put('rock', { v0: stoneGeo(60, 11, false), v1: stoneGeo(62, 11, false) }); put('wallstone', { v0: stoneGeo(20, 5), v1: stoneGeo(21, 5), v2: stoneGeo(23, 5), v3: stoneGeo(25, 5) });
{ const p = [], n = [], c = []; for (let k = 0; k < 7; k++) { const a = k * 2.4, w = .013, tx = Math.cos(a) * (.10 + .02 * k), tz = Math.sin(a) * (.10 + .02 * k), sx = -Math.sin(a) * w, sz = Math.cos(a) * w, H = .26 + .05 * (k % 4), bx = tx * .3, bz = tz * .3; const V = [[bx - sx, 0, bz - sz, .45], [bx + sx, 0, bz + sz, .45], [bx + tx * .4 + sx * .8, H * .55, bz + tz * .4 + sz * .8, .8], [bx + tx * .4 - sx * .8, H * .55, bz + tz * .4 - sz * .8, .8], [bx + tx * 1.3, H, bz + tz * 1.3, 1.15]]; for (const q of [0, 1, 2, 0, 2, 3, 3, 2, 4]) { const v = V[q]; p.push(v[0], v[1], v[2]); n.push(tx * .8, 1, tz * .8); c.push(Math.min(1, v[3] * .8), Math.min(1, v[3] * .8), v[3] * .7); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); put('grass', { tuft: g }); }
put('daisy', { v0: lib.daisy.lod[0].leaf });
// A：木の門と柵
{ const k = new Kit(), W = (w, h, d, x, y, z, o = {}) => k.box('wood', w, h, d, x, y, z, { tone: .1, ...o }); for (const x of [-1.75, 1.75]) { W(.2, 2.75, .2, x, -.2, 0); W(.3, .1, .3, x, 2.55, 0); } W(4.3, .2, .2, 0, 2.28, 0); W(3.9, .12, .12, 0, 1.98, 0); for (const s of [-1, 1]) { W(.09, .75, .09, s * 1.42, 1.68, 0, { rz: s * .8 }); } W(1.5, .42, .05, 0, 1.5, 0); for (const x of [-.55, .55]) W(.03, .2, .03, x, 1.86, 0);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = s * (2.0 + i * 1.5); if (i) W(.12, 1.35, .12, x, -.2, 0, { rz: .02 * i }); if (i < 3) for (const y of [.35, .75]) W(1.55, .09, .06, x + s * .75, y, .02 * i, { rz: .012 * s }); } put('gate', { wood: merge(k.bin.wood) }); }
// B：石積みの家
{ const k = new Kit(), wall = '#f4e6d2'; const w = 6.2, d = 4.4, h = 2.7, rz = Math.atan2(1.9, d / 2 + .1); k.box('rubble', w, h + .5, d, 0, -.5, 0, { c: .03, color: wall });
  for (const x of [-1, 1]) { const s = new T.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, 1.85); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: .35, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(x > 0 ? w / 2 - .35 : -w / 2, h, 0); k.add('rubble', g, { color: wall }); }
  for (const s of [-1, 1]) for (let r = 0; r < 9; r++) { const u = r / 9, u1 = (r + 1.35) / 9, H = 2.05, D = d / 2 + .42, y0 = h - .22 + H * u, y1 = h - .22 + H * u1, z0 = s * D * (1 - u), z1 = s * D * (1 - u1), g = new T.PlaneGeometry(w + .7, Math.hypot(y1 - y0, z1 - z0)), a = Math.atan2(Math.abs(z0 - z1), y1 - y0); g.rotateX(-a); if (s < 0) g.rotateY(Math.PI); g.translate(0, (y0 + y1) / 2 + .05, (z0 + z1) / 2 + s * .03); k.add('shingle', g, { color: '#cbbba9', tone: .1 }); }
  k.box('wood', w + .75, .16, .2, 0, h + 1.86, 0, { color: '#a08a72' }); k.box('rubble', .8, 2.3, .8, 2.1, h + .3, -.5, { color: wall }); k.box('rubble', 1.0, .16, 1.0, 2.1, h + 2.55, -.5, { color: '#e8dccb' });
  const Z = d / 2; k.box('wood', 1.05, 2.05, .1, -.9, 0, Z + .02, { color: '#7c8a6c' }); for (const x of [-1.52, -.28]) k.box('rubble', .22, 2.25, .22, x, 0, Z + .04, { color: '#fff3e2' }); k.box('wood', 1.7, .24, .28, -.9, 2.1, Z + .05, { color: '#8a7058' });
  for (const x of [1.35]) { k.box('wood', 1.0, .95, .05, x, 1.05, Z + .01, { color: '#33383a' }); for (const q of [-.5, 0, .5]) k.box('wood', .07, 1.05, .1, x + q, 1.0, Z + .05, { color: '#c9b79c' }); for (const y of [1.0, 1.48, 1.98]) k.box('wood', 1.08, .07, .1, x, y, Z + .05, { color: '#c9b79c' }); k.box('rubble', 1.4, .14, .3, x, .86, Z + .08, { color: '#fff3e2' }); for (const q of [-.85, .85]) k.box('wood', .5, 1.05, .06, x + q, 1.0, Z + .05, { color: '#7c8a6c' }); }
  k.box('rubble', 1.6, .18, .8, -.9, -.12, Z + .4, { color: '#efe2d0' }); put('house', Object.fromEntries(Object.entries(k.bin).map(([m, l]) => [m, merge(l)]))); }
// C：石のアーチ
{ const k = new Kit(); for (const x of [-1.95, 1.95]) { k.box('rubble', .95, 2.6, .95, x, -.3, 0, { c: .03, color: '#ddd3cb' }); k.box('trim', 1.15, .18, 1.15, x, 2.2, 0, { color: '#e6ddd2' }); } k.arch(0, 2.38, 1.47, 1.35, .42, .85, 0, 13, { key: true, color: '#e6ddd2' }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.box('rubble', .8, 1.7 - i * .36, .6, s * (2.8 + i * .78), -.4, 0, { c: .03, color: '#d5cbc2' }); put('arch', { rubble: merge([...k.bin.rubble, ...k.bin.trim]) }); }
// 常駐する遠い姿
{ const f = (g) => { g.computeVertexNormals; return g; }; put('far', { broad: f(lib.farBroad), fir: f(lib.farFir), oak: lib.oak0.lod[2].leaf, birch: lib.birch0.lod[2].leaf, firm: lib.fir0.lod[2].leaf }); }
