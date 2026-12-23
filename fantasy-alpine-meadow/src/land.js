// 大地：道の線、高原の起伏、草と花の分布、谷・城の台地・山なみ
import * as T from 'three';
import { REG, FAR, U, patch, BLOOM } from './mats.js';
export const EYE = 1.6, CAM = { f: 1226, h: 330, cx: 836 }; // 原画から読んだ焦点・地平線（1672×941）
export const img = (px, py, d) => new T.Vector3((px - CAM.cx) / CAM.f * d, EYE + (CAM.h - py) / CAM.f * d, -d); // 原画の点＋奥行き→世界

// 道（x, z, 高さ）。南口 → 大木 → 小屋 → 稜線 → 北口。両端が次の景色へのつなぎ口
const MAIN = [[6.4, 54, -6.6], [4.8, 45, -5.3], [2.2, 34, -3.9], [-.5, 24, -2.6], [-1.1, 14, -1.3], [-.4, 6, -.35], [0, 0, 0], [-.1, -3.2, 0], [-.44, -5.3, -.04], [-.62, -7.4, -.18], [-1.2, -11, -.55], [-2.15, -13.5, -.62], [-3.05, -15.5, -.55], [-3.6, -17.6, -.42], [-3.3, -19.9, -.28], [-2.5, -23, -.08], [-1.6, -27.5, .2], [-1.6, -31, .4], [-2.8, -36, .7], [-4.6, -43, 1.1], [-4.9, -52, 1.75], [-3.8, -66, 2.85], [-2.4, -76, 3.3], [.6, -87, 2.2], [4.2, -98, .2], [9.6, -108, -2.7], [17, -117, -5.9], [23.6, -127, -8.6], [26.4, -139, -11.0], [25.6, -150, -13.0], [23, -160, -14.6]];
// 東口（谷の針葉樹へ下りる牛道）
const EAST = [[-.5, 22.6, -2.45], [8, 21.5, -3.9], [18, 17, -6.7], [28, 8, -10.1], [37, -3, -13.4], [46, -15, -17.0], [56, -28, -21.0], [66, -40, -25.0], [76, -50, -29.0], [84, -58, -32.2], [90, -66, -35]];
const spline = (P, n) => new T.CatmullRomCurve3(P.map(p => new T.Vector3(p[0], p[2], p[1])), false, 'centripetal').getSpacedPoints(n);
export const PATHS = [{ pts: spline(MAIN, 230), w: .74 }, { pts: spline(EAST, 120), w: .58 }, { pts: spline([[-3.35, -19.6, 0], [-4.3, -19.6, 0], [-5.0, -20.1, 0]], 5), w: .42 }]; // 3本目は小屋の戸口へ
export const HUT = { x: -6.55, z: -22.3, y: .1, a: .74, w: 4.0, l: 5.0 }; // a＝妻面（戸口）の向き
export const TREE = [-5.35, -8.1];
// 川：滝の下から谷を抜けて南東へ
const RIV = [[494, -1066], [420, -900], [331, -745], [318, -663], [261, -588], [233, -490], [226, -441], [206, -396], [189, -372], [190, -349], [189, -323], [172, -292], [178, -230], [205, -150], [235, -50], [252, 80], [240, 300], [270, 720], [300, 1500]];
export const RIVER = new T.CatmullRomCurve3(RIV.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal').getPoints(110).map(p => [p.x, p.z]);
const PTS = [
  [-5.35, -8.1, 1.2], [-3.4, -7.2, .34], [-7.6, -6, 1.7], [-3, -3, .32], [-2.2, -5, .22], [-2.5, -9.2, -.12], [-1.5, -2.6, .22], [-2.1, -3.3, .3], [-5, 3, .8], [-9, 0, 2.0], [-12, -5, 3.0], [-12, 10, 1.9], [-14, -14, 3.6], [-7.5, -14, 1.3], [-10.5, -19, 1.9],
  [-6.55, -22.3, .1], [-8.6, -21.0, .3], [-4.2, -20.4, -.18], [-4.0, -24.5, .1], [-8.2, -24.4, .3], [-10.6, -26, 1.4], [-6, -29, 1.0], [-20, -30, 5.6], [-23, -80, 9.4], [-36, -80, 13.0], [-54, -80, 17.6], [-11.2, -78, 5.5], [-30, -55, 10.2], [-16, -45, 4.6], [-25, -10, 8], [-40, -30, 15], [-60, 0, 20], [-40, 22, 8.5], [-30, 42, 2.5], [-60, 60, 7], [-90, -50, 30], [-90, 30, 25], [-90, -120, 27], [-40, -130, 9], [-50, -160, 8], [-15, -110, 1.5], [-10, -140, -8], [-5, -165, -14], [-22, -100, 6.5],
  [1.5, -6.5, -.55], [1.9, -3.7, -.27], [3.5, -3, -.72], [4, 1, -.8], [6, -10, -2.0], [10, -20, -3.9], [.35, -12.5, -.85], [4, -16, -1.75], [4, -30, -1.0], [4, -50, .25], [8, -70, -.2], [3.5, -76, 2.2], [7.9, -38, -2.9], [18, -40, -5.7], [18.4, -28, -5.7], [18, -60, -3.9], [26, -60, -8], [14, -90, -3.6], [30, -90, -12.5], [42, -110, -18], [40, -40, -14], [60, -60, -24], [60, -100, -27], [60, -140, -31], [92, -100, -40], [100, -150, -45], [40, -160, -23], [36, -130, -14.5], [14, -130, -9],
  [30, 30, -7.6], [60, 20, -17], [92, 0, -30], [112, -40, -42], [100, 45, -28], [20, 45, -7.6], [50, 50, -15], [8, 10, -2.1], [15, 3, -4.0], [25, -8, -7.9], [-10, 40, -2.6], [-5, 62, -6], [20, 72, -11], [-40, 85, -3], [60, 90, -20], [-10, 24, -.9], [-120, -40, 38], [-60, -200, 4], [30, -210, -30], [120, -200, -52], [140, 0, -48], [0, 130, -18], [-110, 110, 12]];
for (const p of [MAIN, EAST]) for (const q of p) PTS.push(q);
// 薄板スプライン：打った点を通る、いちばん滑らかな起伏
const tps = (() => {
  const n = PTS.length, N = n + 3, A = Array.from({ length: N }, () => new Float64Array(N + 1)), k = (r2) => r2 > 0 ? r2 * Math.log(r2) * .5 : 0, S = .01;
  for (let i = 0; i < n; i++) { const [x, z, h] = PTS[i], X = x * S, Z = z * S; for (let j = 0; j < n; j++) A[i][j] = k((X - PTS[j][0] * S) ** 2 + (Z - PTS[j][1] * S) ** 2) + (i === j ? 2e-5 : 0); A[i][n] = 1; A[i][n + 1] = X; A[i][n + 2] = Z; A[i][N] = h; A[n][i] = 1; A[n + 1][i] = X; A[n + 2][i] = Z; }
  for (let c = 0; c < N; c++) { let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; for (let r = c + 1; r < N; r++) { const f = A[r][c] / A[c][c]; if (f) for (let q = c; q <= N; q++) A[r][q] -= f * A[c][q]; } }
  const w = new Float64Array(N); for (let r = N - 1; r >= 0; r--) { let s = A[r][N]; for (let q = r + 1; q < N; q++) s -= A[r][q] * w[q]; w[r] = s / A[r][r]; }
  const px = PTS.map(p => p[0] * S), pz = PTS.map(p => p[1] * S);
  return (x, z) => { const X = x * S, Z = z * S; let h = w[n] + w[n + 1] * X + w[n + 2] * Z; for (let i = 0; i < n; i++) { const a = X - px[i], b = Z - pz[i], r = a * a + b * b; if (r > 0) h += w[i] * r * Math.log(r) * .5; } return h; };
})();
export const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
export const rivD = (x, z) => { let m = 1e9; for (let i = 1; i < RIVER.length; i++) m = Math.min(m, segD(x, z, RIVER[i - 1], RIVER[i])); return m; };
export const waterY = (z) => -60 + 14 * ss(-290, -745, z) + 4 * ss(-745, -1060, z);
const rid = (x, z) => 1 - Math.abs(vn(x, z) * 2 - 1);

// 山の頂：原画の画素の列・奥行き・高さ・すその広さ
const PK = [[803, 2900, 610, 1180], [700, 2750, 400, 760], [528, 2500, 400, 800], [945, 2950, 440, 760], [1190, 3900, 580, 1050], [1070, 3700, 400, 900], [1310, 3850, 420, 850], [1585, 3700, 440, 1000], [1760, 3300, 430, 1000], [330, 2300, 400, 800], [90, 2100, 430, 900],
  [655, 1750, 235, 620], [800, 1850, 190, 520], [915, 1750, 130, 460], [440, 1500, 190, 520]].map(([px, d, H, R]) => [(px - CAM.cx) / CAM.f * d, -d, H, R]);
for (let i = 0; i < 15; i++) { const a = .95 + i * .31, d = 2100 + hash(i, 7) * 1300; PK.push([Math.sin(a) * d, -Math.cos(a) * d, 330 + hash(i, 3) * 260, 950 + hash(i, 5) * 300]); }
function mount(x, z) {
  const wx = x + (vn(x / 210, z / 210) - .5) * 190 + (vn(x / 74 + 5, z / 74) - .5) * 34, wz = z + (vn(x / 210 + 40, z / 210) - .5) * 190 + (vn(x / 74 + 9, z / 74 + 7) - .5) * 34; let m = 0;
  for (const [px, pz, H, R] of PK) { const dx = wx - px, dz = wz - pz, d = Math.sqrt(dx * dx + dz * dz); if (d > R * 1.3) continue; const a = Math.atan2(dz, dx), sp = 1 + .36 * (Math.abs(Math.sin(a * 2.5 + px)) - .5) * ss(0, R * .3, d) + .14 * (Math.abs(Math.sin(a * 6.5 + pz)) - .5) * ss(R * .1, R * .5, d); const h = H * Math.pow(Math.max(0, 1 - d / (R * sp)), 1.35); m = Math.max(m, h) + Math.min(m, h) * .10; }
  return m > 0 ? m * (1 + .16 * (rid(x / 190 + 3, z / 190) - .6)) + ss(20, 160, m) * ((rid(x / 84, z / 84 + 8) - .5) * 34 + (rid(x / 37, z / 37) - .5) * 12) : 0;
}
// 谷と山（歩く範囲の外）
export function far0(x, z) {
  const d = rivD(x, z), W = waterY(z), east = ss(-60, 260, x - 200) * ss(700, -300, z + 200 - z * 0); let h = W + 1.6 - 5 * (1 - ss(9, 18, d));
  const n = vn(x / 170 + 7, z / 150), n2 = vn(x / 62, z / 58 + 4), up = ss(24, 210, d); h += up * (6 + 30 * n * n + 7 * n2);
  h += ss(90, 520, d) * (x > 200 + (z < -300 ? (-z - 300) * .25 : 0) ? 34 + 46 * vn(x / 230, z / 210 + 3) : 10 + 20 * vn(x / 190 + 3, z / 170));
  h += ss(-40, -620, x) * 150 * (.6 + .5 * vn(x / 240, z / 240)) * ss(-1500, -700, z); // 西の高み
  { const c = vn(x / 95 + 20, z / 80 + 11); h += ss(.60, .67, c) * ss(45, 95, d) * 13 * ss(300, 420, Math.hypot(x, z)); } // 低い岩の段
  return h + mount(x, z);
}
// 城の台地・町の台地・滝の落ち口
const PLAT = [[588, -1120, 158, 84, 57], [332, -1092, 118, 58, 37], [492, -1128, 62, 50, 9]];
export const inCastle = (x, z) => x > 130 && x < 860 && z > -1290 && z < -930;
export function castleH(x, z) {
  let b = far0(x, z), h = b; const n = (vn(x / 21, z / 21) - .5) * .20 + (vn(x / 8, z / 8 + 5) - .5) * .09 + (vn(x / 58 + 9, z / 58) - .5) * .30;
  for (const [cx, cz, rx, rz, top] of PLAT) { const q = Math.hypot((x - cx) / rx, (z - cz) / rz) + n; const t = top + 5 * (1 - Math.min(1, q)) + (vn(x / 30, z / 30) - .5) * 3; const k = ss(1.17, .985, q), foot = 26 * ss(2.0, 1.1, q); h = Math.max(h, Math.min(b + foot, top - 4) * (1 - k) + t * k); }
  return h;
}
const R0 = 105, R1 = 185, RC = [4, -52];
function raw(x, z) { const r = Math.hypot(x - RC[0], z - RC[1]), k = ss(R0, R1, r); let h = 0; if (k < 1) h = tps(x, z) + (vn(x / 7, z / 7) - .5) * .34 * ss(2, 8, r > 95 ? 9 : pathNear(x, z)); if (k > 0) h = h * (1 - k) + (inCastle(x, z) ? castleH(x, z) : far0(x, z)) * k; return h; }
export const PN = PATHS.flatMap(P => P.pts.filter((_, i) => i % 2 === 0)); export const pathNear = (x, z) => { let m = 1e9; for (const p of PN) { const a = p.x - x, b = p.z - z, d = a * a + b * b; if (d < m) m = d; } return Math.sqrt(m); };
const HN = 320, HG = new Float32Array(HN * HN);
export function hAt(x, z) { const u = (x - REG.x) / REG.s * HN - .5, v = (z - REG.z) / REG.s * HN - .5; if (u < 0 || v < 0 || u >= HN - 1 || v >= HN - 1) return raw(x, z); const i = u | 0, j = v | 0, f = u - i, g = v - j, q = j * HN + i; return (HG[q] * (1 - f) + HG[q + 1] * f) * (1 - g) + (HG[q + HN] * (1 - f) + HG[q + HN + 1] * f) * g; }

export function buildLand(lite) {
  for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) HG[j * HN + i] = raw(REG.x + (i + .5) / HN * REG.s, REG.z + (j + .5) / HN * REG.s);
  { const h = new Uint16Array(HN * HN); for (let i = 0; i < h.length; i++) h[i] = T.DataUtils.toHalfFloat(HG[i]); const t = new T.DataTexture(h, HN, HN, T.RedFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; U.uH.value = t; }
  // 分布図：R＝道、G＝花の群れ、B＝草の丈、A＝木もれ日
  const N = 1024, k = REG.s / N, D = new Float32Array(N * N).fill(9);
  for (const P of PATHS) for (let s = 1; s < P.pts.length; s++) { const a = P.pts[s - 1], b = P.pts[s], q = 5; const i0 = Math.max(0, ((Math.min(a.x, b.x) - q - REG.x) / k) | 0), i1 = Math.min(N - 1, ((Math.max(a.x, b.x) + q - REG.x) / k) | 0), j0 = Math.max(0, ((Math.min(a.z, b.z) - q - REG.z) / k) | 0), j1 = Math.min(N - 1, ((Math.max(a.z, b.z) + q - REG.z) / k) | 0), A = [a.x, a.z], B = [b.x, b.z]; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = segD(REG.x + (i + .5) * k, REG.z + (j + .5) * k, A, B) - P.w, c = j * N + i; if (d < D[c]) D[c] = d; } }
  const S = new Uint8Array(N * N * 4), cs = Math.cos(HUT.a), sn = Math.sin(HUT.a);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = j * N + i, x = REG.x + (i + .5) * k, z = REG.z + (j + .5) * k, d = D[c], hx = x - HUT.x, hz = z - HUT.z, lz = hx * sn + hz * cs, lx = hx * cs - hz * sn, hut = Math.max(Math.abs(lx) - HUT.w / 2, Math.abs(lz) - HUT.l / 2), tr = Math.hypot(x - TREE[0], z - TREE[1]);
    const path = ss(.46, -.46, d + (vn(x * 1.1, z * 1.1) - .5) * .40), up = ss(-14, -34, hAt(x, z)); // up：下るほど丈が伸びる
    let gr = d < -.02 ? 0 : (.36 + .26 * vn(x * .30, z * .30) + .26 * vn(x * .9, z * .9) + .26 * ss(.05, .8, d) * ss(3.2, .8, d)) * (.80 + .35 * up); gr *= ss(-.05, .25, hut) * ss(.5, 1.1, tr);
    // 花：斜面に沿った帯になって咲く
    const wv = (vn(x / 9, z / 9 + 30) - .5) * 5, u = x * .82 + z * .57, v = -x * .57 + z * .82 + wv, band = vn(u / 10 + 3, v / 4.6) * .55 + vn(u / 3.6, v / 1.9 + 9) * .30 + vn(x / .9, z / .9) * .15; const fl = ss(.43, .66, band) * ss(.12, .6, d) * ss(.1, .5, hut);
    const da = Math.max(ss(1.1, .35, Math.hypot((x + .1) / 4.4, (z + 4.6) / 6.6)) * .56, ss(1.05, .3, Math.hypot((x - TREE[0]) / 5.4, (z - TREE[1] + .5) / 5.4)) * .62);
    S[c * 4] = path * 255; S[c * 4 + 1] = fl * 255; S[c * 4 + 2] = Math.min(1, gr) * 255; S[c * 4 + 3] = da * 255;
  }
  const t = new T.DataTexture(S, N, N, T.RGBAFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; U.uSplat.value = t;
  const ix = (x, z) => { const i = Math.floor((x - REG.x) / k), j = Math.floor((z - REG.z) / k); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
  return { at: (x, z) => { const c = ix(x, z); return c < 0 ? [0, 0, 0, 0] : S.subarray(c * 4, c * 4 + 4); }, dist: (x, z) => { const c = ix(x, z); return c < 0 ? 9 : D[c]; } };
}
function farMap() { // 谷の牧草地のつぎはぎ
  const N = 2048, k = FAR.s / N, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), px = (x) => (x - FAR.x) / k, pz = (z) => (z - FAR.z) / k;
  g.fillStyle = '#8fb052'; g.fillRect(0, 0, N, N);
  const cols = ['#a9c65a', '#98ba52', '#b7cc62', '#86ab4a', '#a2bf58', '#c2cf6c', '#7fa548', '#93b552', '#cdd07a'];
  const cw = 92, ch = 60, P = (i, j) => [px(FAR.x + i * cw + (hash(i, j) - .5) * 52 + j * 12), pz(FAR.z + j * ch + (hash(i + 77, j) - .5) * 34 - i * 8)];
  g.lineJoin = 'round'; for (let j = -3; j < 40; j++) for (let i = -9; i < 18; i++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; g.beginPath(); q.forEach((p, n) => g[n ? 'lineTo' : 'moveTo'](...p)); g.closePath(); g.fillStyle = cols[(hash(i + 5, j + 9) * 9) | 0]; g.fill(); if (hash(i + 31, j) < .8) { g.strokeStyle = '#5f8a42'; g.lineWidth = 1.5 + hash(i, j + 3) * 3; g.stroke(); } }
  const line = (P, c, w) => { g.strokeStyle = c; g.lineWidth = w / k; g.beginPath(); P.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](px(x), pz(z))); g.stroke(); };
  line(RIVER, '#7ea04e', 56); line(RIVER, '#c4bd8e', 33); line([[233 - 250, -420], [150, -486], [195, -491], [280, -495], [360, -520], [470, -600], [520, -760], [430, -880]], '#d8c79c', 4);
  const t = new T.CanvasTexture(cv); t.flipY = false; t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
const mesh = (p, ix) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setIndex(new T.BufferAttribute(new Uint32Array(ix), 1)); g.computeVertexNormals(); return g; };
export function landMesh(scene, tx, lite) {
  const axis = (a, b, lo, hi, s) => { const o = []; for (let v = a; v <= b + 1e-6; v += s) o.push(v); let g = s, v = b; while (v < hi) { g = Math.min(g * 1.09, 5); v += g; o.push(v); } g = s; v = a; while (v > lo) { g = Math.min(g * 1.09, 5); v -= g; o.unshift(v); } return o; };
  const q = lite ? 1.35 : .85, X = axis(-14, 22, RC[0] - 172, RC[0] + 172, q), Z = axis(-84, 14, RC[1] - 172, RC[1] + 172, q), nx = X.length, nz = Z.length, p = [], ix = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) p.push(X[i], hAt(X[i], Z[j]), Z[j]);
  const inr = (a) => Math.hypot(p[a * 3] - RC[0], p[a * 3 + 2] - RC[1]) < 172; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx; if (inr(a) || inr(b) || inr(a + 1) || inr(b + 1)) ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const map = farMap(), un = { uMap: { value: map }, uDirt: { value: tx.dirt }, uDirtN: { value: tx.dirt_n }, uRock: { value: tx.rock } };
  const m = patch(new T.MeshLambertMaterial(), { uniforms: un, fpars: 'uniform sampler2D uMap, uDirt, uDirtN, uRock; float gP;' + BLOOM, wrap: .22, map: `{
    vec2 w = vWP.xz, u = spUv(w); float dist = length(vWP - cameraPosition), inr = step(0.,u.x)*step(0.,u.y)*step(u.x,1.)*step(u.y,1.); vec4 sp = texture2D(uSplat, u)*inr; vec3 n0 = texture2D(uNoise, w/57.).rgb, n1 = texture2D(uNoise, w/6.3).rgb, n2 = texture2D(uNoise, w.yx/1.45).rgb, n3 = texture2D(uNoise, w/vec2(23.,15.)).rgb;
    vec3 c = mix(C3(.50,.61,.24), C3(.67,.72,.33), smoothstep(.2,.85,n0.g)); c = mix(c, C3(.43,.57,.25), smoothstep(.55,.95,n3.r)*.55); c = mix(c, C3(.76,.78,.36), smoothstep(.6,.95,n3.g)*.45); c *= .80 + .22*n1.g + .18*n2.g;
    float nk = 1. - smoothstep(20., 62., dist); c = mix(c, C3(.30,.42,.12), sp.b*nk*.62);
    // 遠くの花：群れの中の色の粒
    float fk = smoothstep(7., 24., dist)*(1. - smoothstep(120., 220., dist)); vec3 sn = texture2D(uNoise, w/mix(1.9, 5.5, smoothstep(20., 70., dist))).rgb; c = mix(c, bloomCol(w, sn.r), sp.g*fk*(smoothstep(.60,.90,sn.b)*.66 + .06));
    float st = 1. - smoothstep(.72,.84, normalize(vWN).y + (n1.r - .5)*.10); vec3 rk = texture2D(uRock, (w + vWP.y*.7)/3.).rgb; c = mix(c, vec3(dot(rk, vec3(.33)))*vec3(.62,.64,.70), st*.8);
    vec3 fm = texture2D(uMap, (w - vec2(${FAR.x}.,${FAR.z}.) + (n1.rg - .5)*2.6)/${FAR.s}.).rgb*(.72 + .3*n0.g); c = mix(c, fm, smoothstep(105., 160., length(w - vec2(${RC[0]}.,${RC[1]}.)))*.8);
    float e = sp.r + (n1.g - .5)*.24 + (n2.g - .5)*.30; gP = smoothstep(.42,.60,e); vec3 d = texture2D(uDirt, w/4.).rgb; vec3 d2 = texture2D(uDirt, mat2(.77,.64,-.64,.77)*w/9.1).rgb; d = mix(d, d2, .32); d *= .90 + .24*n1.r; d = mix(d, C3(.62,.56,.36), .35*smoothstep(.80,.48,e)); c = mix(c*(1. - .30*smoothstep(.10,.42,e)*(1. - gP)*step(dist,60.)), d*vec3(1.04,1.00,.96), gP);
    diffuseColor.rgb = c; }`, nrm: `if (gP > .01) { vec2 t = texture2D(uDirtN, vWP.xz/4.).xy*2. - 1.; normal = normalize(normal + (viewMatrix*vec4(t.x, 0., -t.y, 0.)).xyz*gP*1.15*(1. - smoothstep(10., 50., length(vOff)))); }` });
  const me = new T.Mesh(mesh(p, ix), m); me.receiveShadow = true; scene.add(me);
  // 谷と山：視点を中心にした扇形の網（原画の向きだけ細かい）
  const A = []; { let a = -.80; const f = lite ? .0085 : .0054, b = lite ? .030 : .017; while (a < .80) { A.push(a); a += f; } while (a < 2 * Math.PI - .80) { A.push(a); a += b; } A.push(2 * Math.PI - .80); }
  const R = []; { let r = 140; while (r < 4700) { R.push(r); r += (r < 700 ? 5 + (r - 140) * .012 : r < 1250 ? 11.5 : 11.5 + (r - 1250) * .0075) * (lite ? 1.9 : 1); } }
  const P2 = [], I2 = [], na = A.length; for (let j = 0; j < R.length; j++) for (let i = 0; i < na; i++) { const a = A[i], x = RC[0] + Math.sin(a) * R[j], z = RC[1] - Math.cos(a) * R[j]; let h = i === na - 1 ? P2[(j * na) * 3 + 1] : raw(x, z); if (i < na - 1) { h -= 5 * ss(186, 158, R[j]); if (inCastle(x, z)) h = far0(x, z) - 7; } P2.push(x, h, z); }
  for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < na - 1; i++) { const a = j * na + i, b = a + na; I2.push(a, a + 1, b, a + 1, b + 1, b); }
  const fm = patch(new T.MeshLambertMaterial(), { wrap: .20, uniforms: un, fpars: 'uniform sampler2D uMap;', map: `{ vec2 w = vWP.xz; vec3 N = normalize(vWN); vec3 a = texture2D(uNoise, w/310.).rgb, b = texture2D(uNoise, w/74.).rgb; vec3 c = texture2D(uMap, (w - vec2(${FAR.x}.,${FAR.z}.))/${FAR.s}.).rgb*(.60 + .32*b.g);
    float H = vWP.y; float al = smoothstep(22., 75., H); c = mix(c, mix(C3(.40,.53,.25), C3(.60,.68,.34), a.g), al); float wd = smoothstep(.50,.62, a.r*.75 + b.r*.35 - al*.12)*(1. - smoothstep(150., 260., H))*smoothstep(330., 900., length(vOff)); c = mix(c, C3(.21,.34,.20)*(.6 + .8*b.b), wd*.88);
    float hi = smoothstep(170., 430., H + 90.*(a.g - .5)); float s = N.y + (b.g - .5)*.22 - hi*.26; float rk = 1. - smoothstep(.62,.76,s); vec3 an = abs(N); vec2 q = an.x > an.z ? vec2(w.y, H) : vec2(w.x, H); vec3 t = texture2D(uNoise, q/vec2(210., 420.)).rgb, t2 = texture2D(uNoise, q/vec2(52., 150.)).rgb; vec3 r = mix(C3(.55,.55,.60), C3(.88,.85,.82), t.g*.7 + t2.g*.3); r *= .84 + .26*t2.r; c = mix(c, r, rk);
    float lt = dot(N, uSun); c *= mix(vec3(.38,.48,.74), vec3(1.20,1.15,1.03), smoothstep(-.05,.78,lt + (t2.g - .5)*.18*rk)); diffuseColor.rgb = c; }` });
  scene.add(new T.Mesh(mesh(P2, I2), fm));
  // 城の台地だけの細かい網
  { const s = lite ? 7 : 3.6, x0 = 134, x1 = 856, z0 = -1286, z1 = -934, nx = Math.ceil((x1 - x0) / s) + 1, nz = Math.ceil((z1 - z0) / s) + 1, p = [], ix = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * s, z = z0 + j * s, e = Math.min(x - x0, x1 - x, z - z0, z1 - z); p.push(x, castleH(x, z) - 7.5 * ss(10, 0, e), z); } for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx; ix.push(a, b, a + 1, a + 1, b, b + 1); } scene.add(new T.Mesh(mesh(p, ix), fm)); }
  return { near: ix.length / 3, far: I2.length / 3 };
}
