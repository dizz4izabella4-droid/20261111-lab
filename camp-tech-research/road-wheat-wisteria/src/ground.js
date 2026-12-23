// 街道の地面：麦の原本の起伏＋中庭の平場＋凍結した街道の切り盛り。
// 麦の大地の網の目を何マスか抜き、同じ外周にぴったり合う細かい網の目を入れる（縁では原本の面の高さと向きに一致させる）
import { World } from 'gen:world'; import { ss, lerp } from 'gen:util'; import { raw, fillH, hAt as wheatH } from 'wheat:land'; import * as T from 'three';
import { COURT, padD, w2c } from './frame.js'; import { ROAD, pave } from './design.js';
export const natural = (x, z) => lerp(COURT.y, raw(x, z), ss(0, 42, padD(x, z)));
export const wheatRaw = raw; let G = null;
const axis = (a, b, lo, hi, s) => { const o = []; for (let v = a; v <= b + 1e-6; v += s) o.push(v); let g = s, v = b; while (v < hi) { g = Math.min(g * 1.13, 28); v += g; o.push(v); } g = s; v = a; while (v > lo) { g = Math.min(g * 1.13, 28); v -= g; o.unshift(v); } return o; }; // 原本 landMesh と同じ目盛り
export function init(lite) {
  if (G) return G; fillH(); const q = lite ? 1.7 : 1.1, X = axis(-22, 48, -640, 700, q), Z = axis(-104, 24, -940, 560, q), nx = X.length, nz = Z.length, W = new World({ seed: 1, relief: [[-9, -9, 0], [9, -9, 0], [0, 9, 0]], nodes: [] }, { WC: ROAD }), near = (x, z) => W.index.near(x, z);
  // 抜くマス：街道から44m以内と、中庭の平場のまわり
  const jt = Z.findIndex((z) => z > -153), cut = new Set(), quads = []; const hit = (i, j) => { if (j >= jt) return 0; for (let b = 0; b <= 3; b++) for (let a = 0; a <= 3; a++) { const x = lerp(X[i], X[i + 1], a / 3), z = lerp(Z[j], Z[j + 1], b / 3); if (padD(x, z) < 44) return 1; let m = 1e9; for (let k = 0; k < ROAD.pts.length; k += 8) m = Math.min(m, Math.hypot(x - ROAD.pts[k][0], z - ROAD.pts[k][2])); if (m < 30) return 1; } return 0; };
  for (let j = 0; j < jt; j++) if (Z[j + 1] > -520) for (let i = 0; i < nx - 1; i++) if (X[i + 1] > -130 && X[i] < 130 && hit(i, j)) { cut.add(j * nx + i); quads.push([i, j]); }
  // 原本の面（マスの角の高さと法線）
  const i0 = Math.min(...quads.map(q => q[0])) - 1, i1 = Math.max(...quads.map(q => q[0])) + 2, j0 = Math.min(...quads.map(q => q[1])) - 1, j1 = Math.max(...quads.map(q => q[1])) + 2, w = i1 - i0 + 1, h = j1 - j0 + 1, p = [], ix = []; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) p.push(X[i], wheatH(X[i], Z[j]), Z[j]); for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + w; ix.push(a, b, a + 1, a + 1, b, b + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const N = g.attributes.normal.array;
  const loc = (A, v, o) => { let a = 0, b = A.length - 2; while (a < b) { const m = a + b + 1 >> 1; if (A[m] <= v) a = m; else b = m - 1; } return a; };
  const coarse = (x, z, n) => { const i = loc(X, x), j = loc(Z, z), u = (x - X[i]) / (X[i + 1] - X[i]), v = (z - Z[j]) / (Z[j + 1] - Z[j]), a = (j - j0) * w + i - i0, b = a + w, t = u + v <= 1 ? [[a, 1 - u - v], [a + 1, u], [b, v]] : [[b + 1, u + v - 1], [b, 1 - u], [a + 1, 1 - v]]; if (n) { let X = 0, Y = 0, Z = 0; for (const [q, k] of t) { X += N[q * 3] * k; Y += N[q * 3 + 1] * k; Z += N[q * 3 + 2] * k; } return [X, Y, Z]; } return t.reduce((s, [q, k]) => s + p[q * 3 + 1] * k, 0); };
  const inR = (x, z) => cut.has(loc(Z, z) * nx + loc(X, x)), E = []; for (const [i, j] of quads) for (const [a, b, e] of [[i - 1, j, [X[i], Z[j], X[i], Z[j + 1]]], [i + 1, j, [X[i + 1], Z[j], X[i + 1], Z[j + 1]]], [i, j - 1, [X[i], Z[j], X[i + 1], Z[j]]], [i, j + 1, [X[i], Z[j + 1], X[i + 1], Z[j + 1]]]]) if (!cut.has(b * nx + a)) E.push(e);
  const edge = (x, z) => { let m = 1e9; for (const [a, b, c, d] of E) m = Math.min(m, Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - z, 0, z - d))); return m; };
  return G = { X, Z, nx, nz, quads, near, coarse, inR, edge, W };
}
// 敷石の板の下になる所は少し沈める（板と重ならないように）
const under = (x, z) => { const [a, b] = w2c(x, z); return (a > -16.4 && a < 10.4 && b > -25.6 && b < 9.4) || (a > -14.2 && a < 2.7 && b > -43.7 && b < -24) ? -.12 : -.055; };
export function fine(x, z) { let h = natural(x, z) + lerp(under(x, z), 0, ss(0, 10, padD(x, z))); const q = G.near(x, z); if (q) { const D = q.y - h, sh = .9 + Math.abs(D) * 2.3, [, b] = w2c(x, z); if (b < -44) h = lerp(h, q.y - .012, ss(q.w + sh, q.w + .15, q.fd)); } return h; } // 切り盛りの式は auto-road の World.ground と同じ
export function ground(x, z) { if (x < G.X[0] || !G.inR(x, z)) return wheatH(x, z); const e = G.edge(x, z); return e > 9 ? fine(x, z) : lerp(G.coarse(x, z), fine(x, z), ss(0, 9, e)); }
// 抜いたマスを埋める網の目を、32mほどの帯に分けて返す
export function patches(lite, hAt) {
  const step = lite ? 1.7 : 1.15, out = new Map(); for (const [i, j] of G.quads) { const k = Math.floor((G.Z[j] + G.Z[j + 1]) / 2 / 48); (out.get(k) || out.set(k, []).get(k)).push([i, j]); }
  const tiles = []; for (const qs of out.values()) { const pos = [], nor = [], pav = [], ix = [], id = new Map(); const put = (x, z) => { const k = Math.round(x * 512) + ',' + Math.round(z * 512); let v = id.get(k); if (v !== undefined) return v; v = pos.length / 3; id.set(k, v); const e = G.edge(x, z), y = e < 1e-6 ? G.coarse(x, z) : ground(x, z); pos.push(x, y, z); const d = .55, n = [ground(x - d, z) - ground(x + d, z), 2 * d, ground(x, z - d) - ground(x, z + d)], l = Math.hypot(...n), c = G.coarse(x, z, 1), t = ss(0, 9, e); let m = n.map((q, i) => lerp(c[i], q / l, t)); const L = Math.hypot(...m); nor.push(...m.map(q => q / L)); const q = G.near(x, z); pav.push(q ? pave(ROAD.S[Math.round(q.s)]) * ss(q.w + 3.2, q.w + 1.4, q.d) : 0); return v; };
    for (const [i, j] of qs) { const x0 = G.X[i], x1 = G.X[i + 1], z0 = G.Z[j], z1 = G.Z[j + 1], a = Math.ceil((x1 - x0) / step), b = Math.ceil((z1 - z0) / step), I = []; for (let v = 0; v <= b; v++) for (let u = 0; u <= a; u++) I.push(put(u === a ? x1 : x0 + (x1 - x0) * u / a, v === b ? z1 : z0 + (z1 - z0) * v / b)); for (let v = 0; v < b; v++) for (let u = 0; u < a; u++) { const p = v * (a + 1) + u, q = p + a + 1; ix.push(I[p], I[q], I[p + 1], I[p + 1], I[q], I[q + 1]); } }
    tiles.push({ position: new Float32Array(pos), normal: new Float32Array(nor), aPave: new Float32Array(pav), index: new Uint32Array(ix) }); }
  return tiles;
}
