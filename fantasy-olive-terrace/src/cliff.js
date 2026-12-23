// 石灰岩の断崖：台地のへりに沿って立てる岩壁。縦の割れ目で区切った岩の塊を、段ごとに前後へずらす
import * as T from 'three';
import { hAt, vn, RIM, ss } from './land.js';
const h1 = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
function blocks(s, v, w, seed) { // 幅 w 前後の縦割れ。戻り値＝[塊ごとの出っ張り 0..1, 割れ目 0..1]
  const u = s / w + (vn(v * .35 + seed, s * .05) - .5) * .5, i = Math.floor(u); let a = 9, b = 9, k = 0; for (let j = i - 1; j <= i + 2; j++) { const c = j + .15 + .7 * h1(j + seed), d = Math.abs(u - c); if (d < a) { b = a; a = d; k = j; } else if (d < b) b = d; }
  return [h1(k * 3.1 + seed + 7), 1 - ss(0, .26, b - a), (u - k - .5) * (h1(k * 5.7 + seed) - .5) * 2];
}
export function buildCliff(scene, mats, lite) {
  const out = [], C = new T.CatmullRomCurve3(RIM.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal', .5), len = C.getLength(), all = C.getSpacedPoints(Math.round(len / (lite ? 1.1 : .62)));
  const gap = (p) => Math.hypot(p.x - 116, p.z + 88) < 13.5, runs = [[]]; for (const p of all) { if (p.z < -260 || p.x > 330) continue; if (gap(p)) { if (runs.at(-1).length) runs.push([]); continue; } runs.at(-1).push(p); }
  for (const R of runs) { if (R.length < 4) continue; const nv = lite ? 26 : 46, p = [], c = [], ix = [], off = [], W = [], RS = lite ? 1 : 2, n = R.length; let s = 0;
    for (let i = 0; i < n; i++) { const a = R[Math.max(0, i - 2)], b = R[Math.min(n - 1, i + 2)], q = R[i], l = Math.hypot(b.x - a.x, b.z - a.z), ox = -(b.z - a.z) / l, oz = (b.x - a.x) / l; if (i) s += q.distanceTo(R[i - 1]); // (ox,oz)＝崖の外向き
      const top = hAt(q.x - ox * 3, q.z - oz * 3) + .15, bot = Math.min(hAt(q.x + ox * 5, q.z + oz * 5), top) - 2, H = top - bot, end = Math.min(1, Math.min(i, n - 1 - i) / 6);
      for (let j = 0; j <= nv; j++) { const t = j / nv, y = bot + H * t, B = Math.floor((y + vn(s / 9, 3) * 4) / 6.2), [k0, e0, t0] = blocks(s, y, 6.6, 3), [k1, e1, t1] = blocks(s + 40, y, 2.5, B * 7 + 11), led = (y + vn(s / 9, 3) * 4) / 6.2 - B;
        let o = 2.9 * (1 - t) + k0 * 3.0 + k1 * 1.1 + t0 * 2.2 + t1 * .9 - e0 * 1.5 - e1 * .6 - .55 * ss(.86, 1, led) + (vn(s / 1.3, y / 1.7) - .5) * .5 + (vn(s / .6, y / .7 + 9) - .5) * .16; o *= end; o -= 1.5 * ss(.93, 1, t) * (1 + k1); if (j === nv) o = -3.4; const yy = y - (j >= nv - 1 ? k1 * .7 * (j === nv ? 0 : 1) : 0);
        p.push(q.x + ox * o, yy, q.z + oz * o); off.push(o); W.push(vn(s / 7 + 5, y / 11), k1); } }
    // 周りより引っこんだ所ほど暗く、青紫へ
    for (let i = 0; i < n; i++) for (let j = 0; j <= nv; j++) { const at = (a, b) => off[Math.max(0, Math.min(n - 1, i + a)) * (nv + 1) + Math.max(0, Math.min(nv - 2, j + b))], me = at(0, 0); let m = 0, q = 0; for (const [a, b] of [[-1, 0], [1, 0], [-2, 0], [2, 0], [-4, 0], [4, 0], [-2, 2], [2, 2], [0, 2], [0, 4], [-3, 3], [3, 3]]) { const d = at(a * RS, b * RS) - me; m += Math.max(0, Math.min(1.8, d)); q++; } const e = i * (nv + 1) + j, ao = Math.exp(-m / q * 2.3), wm = W[e * 2], b = (.94 + .12 * W[e * 2 + 1]) * 1.10; c.push(b * (.46 + .54 * ao), b * (.47 + .52 * ao - .02 * wm), b * (.57 + .42 * ao - .09 * wm)); }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); g = g.toNonIndexed(); // 面の角を立てる：面法線と平均法線の中間
    { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(p, 3)); q.setIndex(ix); q.computeVertexNormals(); const N = q.attributes.normal, f = g.clone(); f.computeVertexNormals(); const M = f.attributes.normal, o = new Float32Array(M.count * 3), v = new T.Vector3(), w = new T.Vector3(); for (let i = 0; i < M.count; i++) { v.fromBufferAttribute(M, i); w.fromBufferAttribute(N, ix[i]); v.lerp(w, .45).normalize(); o.set([v.x, v.y, v.z], i * 3); } g.setAttribute('normal', new T.BufferAttribute(o, 3)); }
    const me = new T.Mesh(g, mats.cliff); me.receiveShadow = true; me.castShadow = true; scene.add(me); out.push(R); }
  return out;
}
