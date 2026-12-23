// 大地：道の線、段丘（石垣で区切った棚）、谷へ下りる斜面、分布図、遠くの色地図
import * as T from 'three';
import { REG, FAR, U, patch } from './mats.js';
import { rngOf } from './kit.js';
export const EYE = 1.6, CAM = { f: 1226, h: 240, cx: 836 }; // 原画から読んだ焦点・地平線（1672×941）
export const img = (px, py, d) => new T.Vector3((px - CAM.cx) / CAM.f * d, EYE + (CAM.h - py) / CAM.f * d, -d); // 原画の点＋奥行き→世界
export const WATER = -34.6;

// ── 道（x, z, 高さ）──
// 南口 → 原画の位置 → 農園の門 → 中庭
const MAIN = [[.8, 60, 3.5], [.5, 46, 2.95], [-.2, 32, 2.3], [-.5, 18, 1.55], [-.6, 9, .95], [-.35, 3, .32], [-.35, 0, 0], [-.38, -4.3, -.74], [-.9, -7.4, -1.28], [-1.0, -9.6, -1.66], [-.35, -11.6, -2.0], [.75, -13.6, -2.38], [1.9, -15.7, -2.78], [2.35, -17.6, -3.0], [3.8, -19.2, -3.02], [6.8, -20.2, -3.02], [8.6, -22.6, -3.02], [9.9, -25.8, -3.0]];
// 門の手前から谷へ下りる道 → 北口
const DOWN = [[1.1, -14.3, -2.5], [-1.2, -16.2, -2.88], [-3.4, -20, -3.5], [-4.5, -27, -4.5], [-4.8, -35, -5.3], [-6.4, -43, -5.65], [-9.1, -51, -5.95], [-11.2, -59, -6.35], [-11.2, -67, -6.8], [-9.8, -77, -7.9], [-11.6, -90, -10.2], [-15, -104, -13.0], [-14, -120, -16.2], [-9, -136, -19.6]];
// 段丘の上へ登り、尾根を行く道 → 西口
const UP = [[-.5, 14, 1.3], [-5, 16.4, 1.95], [-12, 16.6, 3.1], [-20, 13.4, 4.4], [-27, 6.5, 5.4], [-32.6, -5, 5.9], [-36, -18, 5.4], [-38, -32, 4.3], [-42, -46, 2.7], [-50, -58, .9], [-60, -68, -1.0]];
const curve = (P) => new T.CatmullRomCurve3(P.map(p => new T.Vector3(p[0], p[2], p[1])), false, 'centripetal');
// 南の塀から先へ続いて見える道。絵だけで、歩けない
const OUT = { pts: curve([[.8, 59.5, 3.5], [.4, 66, 3.7], [-1.0, 80, 4], [-2.6, 95, 4.4], [-3.6, 106, 4.7]]).getSpacedPoints(60), w: .95 };
export const PATHS = [{ pts: curve(MAIN).getSpacedPoints(180), w: .95 }, { pts: curve(DOWN).getSpacedPoints(210), w: .64 }, { pts: curve(UP).getSpacedPoints(170), w: .60 }];

// ── 段丘の石垣（x, z, 下の高さ, 石垣の高さ）。同じ番号の点どうしが向かい合い、間が棚になる ──
export const WALLS = [
  [[-2.6, 10, 1.05, .4], [-2.6, 3, .36, 1.3], [-2.5, -3, -.52, 1.45], [-2.42, -9.4, -1.62, .72], [-4.5, -14.5, -2.6, .28], [-5.9, -21, -3.6, .5], [-6.1, -28, -4.6, .85], [-6.3, -35, -5.28, .75], [-8.2, -41.5, -5.6, .3]],
  [[-11.5, 9, 2.7, .4], [-13, 2, 2.0, 1.2], [-14, -6, 1.2, 2.05], [-15, -14, .4, 2.05], [-15.8, -22, -.5, 2.05], [-15.9, -29, -1.5, 2.05], [-14.6, -36, -2.9, 2.05], [-12.4, -42, -4.3, 1.3], [-10.9, -47, -5.3, .9]],
  [[-19, 5, 4.05, .4], [-20.5, -3, 3.4, 1.2], [-21.6, -12, 2.8, 2.05], [-22.4, -22, 2.15, 2.1], [-22.6, -32, 1.25, 2.1], [-21.6, -41, .05, 2.1], [-19.4, -49, -1.6, 2.1], [-16.6, -56, -3.3, 2.05], [-14.2, -62, -4.7, .9]],
  [[-26, -1, 5.0, .4], [-27.6, -10, 4.4, 1.1], [-28.8, -20, 3.95, 1.3], [-29.4, -31, 3.2, 1.8], [-28.8, -42, 2.1, 1.8], [-27, -52, .7, 1.8], [-24, -61, -1.3, 1.3], [-20.4, -69, -3.4, 1.2], [-17.4, -75, -5.2, .8]],
  [[-31, -4, 5.8, 0], [-34, -12, 5.6, 0], [-35, -22, 5.1, 0], [-36, -32, 4.4, 0], [-36, -43, 3.3, 0], [-34.6, -54, 1.8, 0], [-31, -64, -.2, 0], [-26, -73, -2.9, 0], [-21, -80, -5.4, 0]]];
const LN = 64, LINE = WALLS.map(P => { // 折れ線に直しておく：[x, z, 下, 上]
  const a = new T.CatmullRomCurve3(P.map(p => new T.Vector3(p[0], p[2], p[1])), false, 'centripetal'), n = P.length - 1, o = [];
  for (let i = 0; i <= LN; i++) { const u = i / LN * n, k = Math.min(n - 1, u | 0), f = u - k, q = a.getPoint(i / LN); o.push([q.x, q.z, q.y, q.y + P[k][3] * (1 - f) + P[k + 1][3] * f]); } return o; });
export const lineAt = (i, u) => { const L = LINE[i], v = Math.max(0, Math.min(1, u)) * LN, k = Math.min(LN - 1, v | 0), f = v - k; return L[k].map((a, j) => a + (L[k + 1][j] - a) * f); };
const nearL = (i, x, z) => { const L = LINE[i]; let m = 1e9, b = 0, c = 0; for (let k = 0; k < LN; k++) { const p = L[k], q = L[k + 1], dx = q[0] - p[0], dz = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz))), d = (x - p[0] - dx * t) ** 2 + (z - p[1] - dz * t) ** 2; if (d < m) { m = d; b = p[2] + (q[2] - p[2]) * t; c = p[3] + (q[3] - p[3]) * t; } } return [Math.sqrt(m), b, c]; };
const inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const BENCH = [0, 1, 2, 3].map(i => [...LINE[i], ...[...LINE[i + 1]].reverse()]);
export const benchOf = (x, z) => x > -2 || x < -37 ? -1 : BENCH.findIndex(P => inside(P, x, z));

// ── 起伏 ──
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
export const RIVER = [[760, -120], [520, -240], [300, -300], [140, -350], [40, -392], [-30, -418], [-96, -470], [-128, -570], [-110, -690], [-160, -830], [-270, -960], [-300, -1120], [-190, -1290], [-40, -1420], [-120, -1700], [-60, -2100]];
export const rivD = (x, z) => { let m = 1e9; for (let i = 1; i < RIVER.length; i++) m = Math.min(m, segD(x, z, RIVER[i - 1], RIVER[i])); return m; };
// 広い地形：南の丘から北の谷底へ
const wide = (x, z) => { const s = z + (vn(x / 90 + 4, 2.5) - .5) * 60 * ss(60, 200, Math.abs(x)), v = -34 + 37 * ss(-235, 15, s) + 5 * ss(10, 200, z); const r = Math.hypot(x, z + 30); return v + ss(110, 420, r) * ((vn(x / 150 + 9, z / 120) - .5) * 9 + (vn(x / 60, z / 55 + 4) - .5) * 3) * ss(25, 130, rivD(x, z)); };
const PTS = [
  [8, 10, 1.0], [8, 0, -.1], [8, -8, -1.55], [14, 8, .7], [14, 0, -.3], [14, -10, -2.1], [21, 6, .3], [24, -6, -1.7], [32, 0, -1.5], [30, -16, -3.2], [6, 24, 1.9], [18, 26, 1.7], [10, 42, 2.8],
  [5.4, -17.4, -3.0], [9, -16.8, -2.95], [15, -16.4, -2.95], [6, -24, -3.05], [3, -26, -3.1], [12, -29, -3.0], [5, -32, -3.1], [12, -36, -3.2], [20, -24, -3.0], [20, -34, -3.2], [.8, -22, -3.15],
  [-1.6, -22, -3.9], [0, -29, -4.4], [0, -36, -5.7], [6, -42, -5.6], [16, -46, -6.4], [30, -42, -6.2], [-1, -46, -6.5], [-3.4, -56, -7.8], [4, -58, -9.0], [14, -62, -10.4], [-4, -70, -9.4], [6, -80, -12.8], [28, -72, -11.8], [-22, -88, -9.6], [-34, -84, -7.4], [-46, -74, -3.6],
  [-2.6, -13, -2.45], [-3.2, -17.2, -3.0], [-8, 22, 2.7], [-18, 24, 4.4], [-30, 18, 5.9], [-42, 2, 6.2], [-46, -20, 5.2], [-50, -40, 3.0], [-62, -52, .4], [-8, 40, 3.4], [-28, 40, 5.6], [-54, 20, 6.4], [-60, -10, 4.8], [-16, -96, -11.6], [-4, -100, -13.8], [-24, -120, -15.8]];
for (const p of [MAIN, DOWN, UP]) for (const q of p) PTS.push(q);
for (const p of WALLS[0]) PTS.push([p[0], p[1], p[2]]); for (const W of WALLS.slice(1)) W.forEach((p, i) => { if (i % 2 === 0) PTS.push([p[0], p[1], p[2] + p[3] / 2]); });
for (const [R, n] of [[128, 18], [178, 20], [240, 18]]) for (let i = 0; i < n; i++) { const a = i / n * 6.2832, x = Math.sin(a) * R - 5, z = Math.cos(a) * R - 35; PTS.push([x, z, wide(x, z)]); }
// 薄板スプライン：打った点を通る、いちばん滑らかな起伏
const tps = (() => {
  const n = PTS.length, N = n + 3, A = Array.from({ length: N }, () => new Float64Array(N + 1)), k = (r2) => r2 > 0 ? r2 * Math.log(r2) * .5 : 0, S = .01;
  for (let i = 0; i < n; i++) { const [x, z, h] = PTS[i], X = x * S, Z = z * S; for (let j = 0; j < n; j++) A[i][j] = k((X - PTS[j][0] * S) ** 2 + (Z - PTS[j][1] * S) ** 2) + (i === j ? 2e-5 : 0); A[i][n] = 1; A[i][n + 1] = X; A[i][n + 2] = Z; A[i][N] = h; A[n][i] = 1; A[n + 1][i] = X; A[n + 2][i] = Z; }
  for (let c = 0; c < N; c++) { let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; for (let r = c + 1; r < N; r++) { const f = A[r][c] / A[c][c]; if (f) for (let q = c; q <= N; q++) A[r][q] -= f * A[c][q]; } }
  const w = new Float64Array(N); for (let r = N - 1; r >= 0; r--) { let s = A[r][N]; for (let q = r + 1; q < N; q++) s -= A[r][q] * w[q]; w[r] = s / A[r][r]; }
  const px = PTS.map(p => p[0] * S), pz = PTS.map(p => p[1] * S);
  return (x, z) => { const X = x * S, Z = z * S; let h = w[n] + w[n + 1] * X + w[n + 2] * Z; for (let i = 0; i < n; i++) { const a = X - px[i], b = Z - pz[i], r = a * a + b * b; if (r > 0) h += w[i] * r * Math.log(r) * .5; } return h; };
})();
function raw(x, z) {
  const r = Math.hypot(x + 5, z + 35), k = ss(120, 215, r); let h = k < 1 ? tps(x, z) : 0; if (k > 0) h += (wide(x, z) - h) * k;
  const b = r < 80 ? benchOf(x, z) : -1; if (b >= 0) {
    const [d0, lo, top] = nearL(b, x, z), [d1, foot] = nearL(b + 1, x, z), t = d0 / (d0 + d1 + 1e-6), flat = top + (foot - top) * t, A = LINE[b], B = LINE[b + 1];
    const e = Math.min(segD(x, z, A[0], B[0]), segD(x, z, A[LN], B[LN])), keep = ss(0, 2.6, e) * (b === 3 ? ss(1, .65, t) : 1); // 棚の両端と、いちばん上の棚の奥は斜面へなじませる
    const g = h + (flat - h) * keep; h = lo + (g - lo) * ss(.12, .50, d0); // 石垣の裏で段を上がる
  }
  if (z < -240) { const d = rivD(x, z); h += (Math.min(h, WATER - 1.8) - h) * (1 - ss(9, 30, d)); }
  return h;
}
let HN = 700, HG = null; // 高さの地図（約0.37m間隔）
export function hAt(x, z) { const u = (x - REG.x) / REG.s * HN - .5, v = (z - REG.z) / REG.s * HN - .5; if (!HG || u < 0 || v < 0 || u >= HN - 1 || v >= HN - 1) return raw(x, z); const i = u | 0, j = v | 0, f = u - i, g = v - j, q = j * HN + i; return (HG[q] * (1 - f) + HG[q + 1] * f) * (1 - g) + (HG[q + HN] * (1 - f) + HG[q + HN + 1] * f) * g; }

export const SOUTH = 57.3; // 南の塀の線（z）。ここから先は歩けない眺め
export const TREE = [-3.62, -5.35]; // 手前の大木
export const YARD = [[-1.0, -18.6], [2.3, -17.6], [8.5, -17.2], [17.5, -15.6], [21, -22], [20, -36], [8, -36.5], [1.8, -32.5], [-.2, -26.5], [-1.5, -21.5]];
export function buildLand(lite) {
  if (lite) HN = 525; const G = new Float32Array(HN * HN);
  // 起伏そのものは滑らかなので粗い目で計算し、段の部分だけ細かく計算し直す
  const q = 4, M = Math.ceil(HN / q), C = new Float32Array((M + 3) * (M + 3)), c = REG.s / HN * q; for (let j = 0; j < M + 3; j++) for (let i = 0; i < M + 3; i++) C[j * (M + 3) + i] = raw(REG.x + (i - 1) * c, REG.z + (j - 1) * c);
  const cub = (a, b, d, e, t) => b + .5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a)));
  for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) { const x = REG.x + (i + .5) / HN * REG.s, z = REG.z + (j + .5) / HN * REG.s; if (x > -40 && x < -1.6 && z > -84 && z < 14) { G[j * HN + i] = raw(x, z); continue; }
    const u = (i + .5) / q, v = (j + .5) / q, I = u | 0, J = v | 0, f = u - I, g = v - J, R = []; for (let b = 0; b < 4; b++) { const o = (J + b) * (M + 3) + I; R.push(cub(C[o], C[o + 1], C[o + 2], C[o + 3], f)); } G[j * HN + i] = cub(...R, g); }
  HG = G;
  { const h = new Uint16Array(HN * HN); for (let i = 0; i < h.length; i++) h[i] = T.DataUtils.toHalfFloat(HG[i]); const t = new T.DataTexture(h, HN, HN, T.RedFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; U.uH.value = t; }
  // 分布図：R＝道、G＝葡萄の根もとの土、B＝草の丈、A＝木もれ日
  const N = 1280, k = REG.s / N, D = new Float32Array(N * N).fill(9);
  for (const P of [...PATHS, OUT]) for (let s = 1; s < P.pts.length; s++) { const a = P.pts[s - 1], b = P.pts[s], q = 5; const i0 = Math.max(0, ((Math.min(a.x, b.x) - q - REG.x) / k) | 0), i1 = Math.min(N - 1, ((Math.max(a.x, b.x) + q - REG.x) / k) | 0), j0 = Math.max(0, ((Math.min(a.z, b.z) - q - REG.z) / k) | 0), j1 = Math.min(N - 1, ((Math.max(a.z, b.z) + q - REG.z) / k) | 0), A = [a.x, a.z], B = [b.x, b.z]; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = segD(REG.x + (i + .5) * k, REG.z + (j + .5) * k, A, B) - P.w, c = j * N + i; if (d < D[c]) D[c] = d; } }
  const S = new Uint8Array(N * N * 4), dist = (x, z) => { const i = Math.floor((x - REG.x) / k), j = Math.floor((z - REG.z) / k); return i < 0 || j < 0 || i >= N || j >= N ? 9 : D[j * N + i]; };
  const rows = vineRows(dist), V = new Float32Array(N * N); for (const R of rows) for (const m of R.mods) { const ci = (m.x - REG.x) / k, cj = (m.z - REG.z) / k; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const a = (ci + i) | 0, b = (cj + j) | 0; if (a < 0 || b < 0 || a >= N || b >= N) continue; const v = ss(.95, .15, Math.hypot(i, j) * k); if (v > V[b * N + a]) V[b * N + a] = v; } }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = j * N + i, x = REG.x + (i + .5) * k, z = REG.z + (j + .5) * k, d = D[c], yd = x > -3 && x < 22 && z < -15 && z > -37 && inside(YARD, x, z) ? 1 : 0;
    const court = yd * ss(5.4, 3.2, Math.hypot((x - 9.6) * .8, z + 24)) * .62, path = Math.max(ss(.40, -.40, d), court);
    let gr = d < -.1 ? 0 : .30 + .30 * vn(x * .55, z * .55) + .34 * ss(.1, 1.0, d) * vn(x * 1.7 + 5, z * 1.7); gr *= (1 - .45 * V[c]) * (1 - court) * (yd ? .7 : 1);
    const ex = (x + .2) / 5.4, ez = (z + 3.2) / 8.2, da = Math.max(ss(1.05, .35, Math.hypot(ex, ez)) * .50, ss(3.4, .8, Math.hypot(x - 9.6, z + 14.6)) * .4);
    S[c * 4] = path * 255; S[c * 4 + 1] = V[c] * 255; S[c * 4 + 2] = Math.min(1, gr) * 255; S[c * 4 + 3] = da * 255;
  }
  const t = new T.DataTexture(S, N, N, T.RGBAFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; U.uSplat.value = t;
  const at = (x, z) => { const i = Math.floor((x - REG.x) / k), j = Math.floor((z - REG.z) / k); return i < 0 || j < 0 || i >= N || j >= N ? [0, 0, 0, 0] : S.subarray((j * N + i) * 4, (j * N + i) * 4 + 4); };
  return { at, dist, rows };
}

// ── 葡萄の列：棚は石垣の線と石垣の線の間を等分、ほかは手で引いた線を平行に並べる ──
const LOWER = [[-3.4, -40], [-6.0, -48.5], [-8.3, -57], [-8.2, -66]], RIGHT = [[2.95, 9.5], [2.6, 2], [2.32, -2.6], [2.0, -4.4], [1.72, -5.8], [1.58, -7.2]];
function vineRows(dist) {
  const L = []; const N = [2, 2, 2, 2]; // 棚ごとの列の数。手前の縁に寄せ、奥の石垣を見せる
  for (let b = 0; b < 4; b++) { const n = N[b]; for (let k = 0; k < n; k++) { const P = []; for (let i = 1; i <= 60; i++) { const u = i / 61, a = lineAt(b, u), c = lineAt(b + 1, u), w = Math.hypot(a[0] - c[0], a[1] - c[1]), d = .85 + k * 2.0; if (d > w - 1.0) { if (P.length > 6) L.push({ P: P.slice(), z: b }); P.length = 0; continue; } const t = d / w; P.push([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]); } if (P.length > 4) L.push({ P, z: b }); } }
  for (let k = 0; k < 11; k++) L.push({ P: RIGHT.map(([x, z], i) => [x + k * 2.05, z - (i === RIGHT.length - 1 ? Math.min(6.4, k * 2.4) : 0)]), z: 'r', hero: k === 0 });
  L.push({ P: [[-2.35, -11.1], [-1.2, -12.2], [-.05, -13.35]], z: 'm' }, { P: [[-3.0, -12.4], [-1.9, -13.6], [-.95, -14.5]], z: 'm' });
  for (let k = 0; k < 8; k++) L.push({ P: LOWER.map(([x, z]) => [x + k * 2.15, z - k * .4]), z: 'l' });
  for (let k = 0; k < 5; k++) L.push({ P: [[3.6 + k * 2.2, 42 - k], [3.2 + k * 2.2, 28], [3.0 + k * 2.15, 12.4]], z: 's' });
  return L.map((R, id) => { const c = new T.CatmullRomCurve3(R.P.map(p => new T.Vector3(p[0], 0, p[1]))), len = c.getLength(), n = Math.max(2, Math.round(len)), mods = []; for (let i = 0; i < n; i++) { const p = c.getPointAt((i + .5) / n), t = c.getTangentAt((i + .5) / n); if (dist(p.x, p.z) < (R.z === 'r' || R.z === 'm' ? .55 : .8) || Math.hypot(p.x - TREE[0], p.z - TREE[1]) < .95 || Math.hypot(p.x - 10.9, p.z + 14.6) < 1.3 || (p.x > 2.6 && p.z < -14.9 && p.z > -39)) continue; mods.push({ x: p.x, z: p.z, dx: t.x, dz: t.z, i, l: len / n }); } return { ...R, id, mods }; });
}

function farMap(lite) { // 谷の畑のつぎはぎ：刈り跡、牧草、うね
  const N = 2048, k = FAR.s / N, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), px = (x) => (x - FAR.x) / k, pz = (z) => (z - FAR.z) / k;
  g.fillStyle = '#a9b562'; g.fillRect(0, 0, N, N);
  const cols = ['#ecd07c', '#e2c86c', '#b9c465', '#98b054', '#d2ca68', '#a8ba56', '#e8c272', '#8ca850', '#dccb74', '#cfa873'], cw = 92, ch = 58, P = (i, j) => [px(i * cw + (hash(i, j) - .5) * 50 + j * 18), pz(j * ch + (hash(i + 77, j) - .5) * 32 - i * 10)];
  g.lineJoin = 'round'; for (let j = -50; j < 24; j++) for (let i = -28; i < 34; i++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], h = hash(i + 5, j + 9); g.beginPath(); q.forEach((p, n) => g[n ? 'lineTo' : 'moveTo'](...p)); g.closePath(); g.fillStyle = cols[(h * 10) | 0]; g.fill();
    if (hash(i + 3, j + 21) < .42) { g.save(); g.clip(); g.strokeStyle = h < .5 ? '#a98c3f55' : '#6f8a3c66'; g.lineWidth = 1.7; for (let s = -14; s < 46; s++) { const a = s / 32; g.beginPath(); g.moveTo(q[0][0] + (q[1][0] - q[0][0]) * a, q[0][1] + (q[1][1] - q[0][1]) * a - 4); g.lineTo(q[3][0] + (q[2][0] - q[3][0]) * a, q[3][1] + (q[2][1] - q[3][1]) * a + 4); g.stroke(); } g.restore(); }
    if (hash(i + 31, j) < .75) { g.beginPath(); q.forEach((p, n) => g[n ? 'lineTo' : 'moveTo'](...p)); g.closePath(); g.strokeStyle = '#74924a'; g.lineWidth = 1.5 + hash(i, j + 3) * 3; g.stroke(); } }
  const poly = (p, c) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](px(x), pz(z))); g.closePath(); g.fill(); };
  g.filter = 'blur(5px)'; poly([[-120, 130], [-130, 0], [-100, -90], [-60, -140], [0, -165], [60, -150], [110, -80], [120, 40], [90, 130]], '#a9b252'); poly([[-60, 90], [-70, -30], [-50, -80], [-20, -100], [30, -90], [50, -40], [60, 80]], '#b3b654'); g.filter = 'none';
  const line = (P, c, w) => { g.strokeStyle = c; g.lineWidth = w / k; g.beginPath(); P.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](px(x), pz(z))); g.stroke(); };
  line(RIVER, '#7f9d55', 56); line(RIVER, '#c2b988', 30); line([[-9, -136], [4, -170], [-12, -230], [10, -300], [24, -385], [20, -450], [60, -520], [40, -700], [120, -900], [90, -1300]], '#e0cba2', 3.4); line([[20, -450], [-60, -520], [-180, -640], [-420, -760]], '#e0cba2', 3); line([[1, 60], [-4, 110], [20, 260]], '#dcc59c', 2.4); line([[-60, -68], [-110, -90], [-200, -80], [-330, -140]], '#dcc59c', 2.2);
  const t = new T.CanvasTexture(cv); t.flipY = false; t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function landMesh(scene, tx, lite) {
  const axis = (a, b, lo, hi, s) => { const o = []; for (let v = a; v <= b + 1e-6; v += s) o.push(v); let g = s, v = b; while (v < hi) { g = Math.min(g * 1.12, 46); v += g; o.push(v); } g = s; v = a; while (v > lo) { g = Math.min(g * 1.12, 46); v -= g; o.unshift(v); } return o; };
  const q = lite ? .62 : .42, X = axis(-37, 16, -1700, 1700, q), Z = axis(-80, 14, -2300, 900, q), nx = X.length, nz = Z.length, p = new Float32Array(nx * nz * 3), ix = new Uint32Array((nx - 1) * (nz - 1) * 6);
  let o = 0; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { p[o++] = X[i]; p[o++] = hAt(X[i], Z[j]); p[o++] = Z[j]; }
  o = 0; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx; ix[o++] = a; ix[o++] = b; ix[o++] = a + 1; ix[o++] = a + 1; ix[o++] = b; ix[o++] = b + 1; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex(new T.BufferAttribute(ix, 1)); g.computeVertexNormals();
  const map = farMap(lite), m = patch(new T.MeshLambertMaterial(), { uniforms: { uMap: { value: map }, uDirt: { value: tx.pave }, uDirtN: { value: tx.pave_n } }, fpars: 'uniform sampler2D uMap, uDirt, uDirtN; float gP;', wrap: .16, map: `{
    vec2 w = vWP.xz, u = spUv(w); float dist = length(vWP - cameraPosition), inr = step(0.,u.x)*step(0.,u.y)*step(u.x,1.)*step(u.y,1.); vec4 sp = texture2D(uSplat, u)*inr; vec3 n0 = texture2D(uNoise, w/61.).rgb, n1 = texture2D(uNoise, w/6.3).rgb, n2 = texture2D(uNoise, w.yx/1.45).rgb;
    vec3 c = texture2D(uMap, (w - vec2(${FAR.x}.,${FAR.z}.) + (n1.rg - .5)*2.6)/${FAR.s}.).rgb;
    c *= .84 + .20*n0.g + .16*n1.g; c = mix(c, c*vec3(.82,.93,.66), smoothstep(.48,.85,n0.r)*.7); c = mix(c, c*vec3(1.16,1.05,.88), smoothstep(.6,.95,n1.r)*.7);
    float nearK = 1. - smoothstep(30., 90., dist); c = mix(c, C3(.60,.52,.27)*(.72 + .5*n2.g), sp.g*.62*nearK); float gk = inr*(1. - smoothstep(14., 46., dist)); c = mix(c, C3(.58,.585,.245)*(.72 + .5*n2.g), gk*.60*(1. - sp.g*.6));
    float e = sp.r + (n1.g - .5)*.20 + (n2.g - .5)*.34; gP = smoothstep(.44,.58,e); vec3 d = texture2D(uDirt, w/5.).rgb; d *= .94 + .16*n1.r; c = mix(c*(1. - .30*smoothstep(.12,.44,e)*(1. - gP)*step(dist,60.)), d*vec3(1.06,1.03,1.0), gP);
    diffuseColor.rgb = c; }`, nrm: `if (gP > .01) { vec2 t = texture2D(uDirtN, vWP.xz/5.).xy*2. - 1.; normal = normalize(normal + (viewMatrix*vec4(t.x, 0., -t.y, 0.)).xyz*gP*.95*(1. - smoothstep(10., 50., length(vWP - cameraPosition)))); }` });
  const me = new T.Mesh(g, m); me.receiveShadow = true; scene.add(me); return { map };
}
