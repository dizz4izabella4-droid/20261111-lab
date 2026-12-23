// 大地：道の線、なだらかな起伏、畑と草の分布、遠くの丘
import * as T from 'three';
import { REG, FAR, U, patch } from './mats.js';
import { rngOf } from './kit.js';
export const EYE = 1.6, CAM = { f: 1226, h: 360, cx: 836 }; // 原画から読んだ焦点・地平線（1672×941）
export const img = (px, py, d) => new T.Vector3((px - CAM.cx) / CAM.f * d, EYE + (CAM.h - py) / CAM.f * d, -d); // 原画の点＋奥行き→世界

// 道（x, z, 高さ）。南口 → 丘の風車 → 北口。両端が次の景色へのつなぎ口
const MAIN = [[-3.2, 46, -1.1], [-2.6, 38, -.8], [-.9, 28, -.45], [.4, 16, -.1], [.5, 6, 0], [.35, 0, 0], [.35, -5, 0], [1.45, -9.8, 0], [3.7, -13.6, 0], [7.6, -19.6, .0], [14.0, -29, .12], [18.0, -35, .6], [20.6, -42, 1.55], [21.8, -52, 2.7], [21.4, -61, 3.8], [17.4, -69.5, 4.15], [16.2, -80, 4.0], [20.2, -97, 4.2], [26.4, -117, 5.0], [28.6, -132, 5.6], [27.4, -146, 5.3], [25, -158, 4.4]];
// 西口（川と村へ下りる草の道）
const WEST = [[.3, 18.5, -.15], [-6, 19.5, -.8], [-16, 17, -2.0], [-27, 9, -3.7], [-36, -4, -5.8], [-43, -18, -8.0], [-50, -32, -10.2], [-58, -46, -12.2], [-64, -58, -13.4]];
const spline = (P, n) => { const c = new T.CatmullRomCurve3(P.map(p => new T.Vector3(p[0], p[2], p[1])), false, 'centripetal'); return c.getSpacedPoints(n); };
export const PATHS = [{ pts: spline(MAIN, 190), w: 1.16 }, { pts: spline(WEST, 100), w: .72 }, { pts: spline([[21.6, -60.6, 0], [23.4, -64.2, 0], [25.0, -66.8, 0]], 8), w: .95 }]; // 3本目は風車への登り口
export const MILL = { x: 27.2, z: -70.5, r: 7.4, up: .95, a: Math.atan2(-61.5 + 70.5, 21.4 - 27.2) }; // 石積みの台。a＝道へ開く向き
const RIV = [[-190, -470], [-142, -340], [-114, -262], [-84, -200], [-62, -150], [-72, -104], [-104, -66], [-150, -20], [-210, 40], [-330, 90]];
const PTS = [
  [-3.9, -5.7, -.05], [-8, -5, -.55], [-8.5, -11, -1.75], [-9.5, -18, -3.7], [-7, -24, -3.0], [-20, -20, -6], [-18, 0, -2.3], [-20, 34, -2.4], [5, -36, -1.9], [6, -45, -2.3], [-5, -45, -5.2], [-20, -60, -8.6], [-30, -32, -7.8], [-45, 28, -5.6], [-40, 52, -5], [9, -38, -1.05], [10.5, -30, -.75], [13, -55, -.65], [8, -70, -1.0], [2, -70, -3.4], [5, -100, .2], [13, -98, 2.7], [-3, -112, -3], [4, -128, .5],
  [27.2, -70.5, 4.4], [33, -66, 4.0], [31, -78, 4.0], [39, -72, 2.6], [30, -55, 2.3],
  [8, -5, .05], [15, -10, .1], [26, -24, -.1], [27, -38, .1], [40, -30, -.3], [40, -56, 1.0], [60, -20, -.7], [94, -150, 4], [119, -210, 11], [60, -100, .6], [46, -120, 3.2], [40, -140, 5.2], [30, 0, .2], [30, 34, -.3], [90, -30, -1.5], [90, 40, -3], [12, 60, -1.8], [-14, 64, -2.8],
  [-16, -150, -9.3], [-35, -150, -11.0], [-48, -170, -12.6], [-3, -150, -9.0], [-60, -100, -14.5], [-74, -146, -15], [-104, -200, -14.5], [-60, -215, -14], [-90, -30, -13], [-100, 60, -10], [-200, -200, -14], [-200, 0, -12], [-150, -400, -11], [0, -300, -9], [100, -350, -2], [36.5, -172, 7.2], [28, -200, 4], [70, -190, 6.5], [180, -200, 5], [150, -260, 5], [200, 0, -5], [200, -420, -4], [0, 130, -5], [150, 150, -7], [-150, 200, -9], [0, -600, -8], [-400, -300, -9], [-400, -700, -7], [300, -700, -7], [400, 0, -9], [420, -300, -7], [0, 400, -9], [-420, 200, -10], [400, 350, -9], [-300, 450, -9], [0, -950, -8], [-650, -950, -7], [650, -950, -7], [-650, 300, -9], [700, 300, -9]];
for (const p of [MAIN, WEST]) for (const q of p) PTS.push(q);
// 薄板スプライン：打った点を通る、いちばん滑らかな起伏
const tps = (() => {
  const n = PTS.length, N = n + 3, A = Array.from({ length: N }, () => new Float64Array(N + 1)), k = (r2) => r2 > 0 ? r2 * Math.log(r2) * .5 : 0, S = .01;
  for (let i = 0; i < n; i++) { const [x, z, h] = PTS[i], X = x * S, Z = z * S; for (let j = 0; j < n; j++) A[i][j] = k((X - PTS[j][0] * S) ** 2 + (Z - PTS[j][1] * S) ** 2) + (i === j ? 2e-5 : 0); A[i][n] = 1; A[i][n + 1] = X; A[i][n + 2] = Z; A[i][N] = h; A[n][i] = 1; A[n + 1][i] = X; A[n + 2][i] = Z; }
  for (let c = 0; c < N; c++) { let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; for (let r = c + 1; r < N; r++) { const f = A[r][c] / A[c][c]; if (f) for (let q = c; q <= N; q++) A[r][q] -= f * A[c][q]; } }
  const w = new Float64Array(N); for (let r = N - 1; r >= 0; r--) { let s = A[r][N]; for (let q = r + 1; q < N; q++) s -= A[r][q] * w[q]; w[r] = s / A[r][r]; }
  const px = PTS.map(p => p[0] * S), pz = PTS.map(p => p[1] * S);
  return (x, z) => { const X = x * S, Z = z * S; let h = w[n] + w[n + 1] * X + w[n + 2] * Z; for (let i = 0; i < n; i++) { const a = X - px[i], b = Z - pz[i], r = a * a + b * b; if (r > 0) h += w[i] * r * Math.log(r) * .5; } return h; };
})();
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
export const rivD = (x, z) => { let m = 1e9; for (let i = 1; i < RIV.length; i++) m = Math.min(m, segD(x, z, RIV[i - 1], RIV[i])); return m; };
export const WATER = -17.4;
function raw(x, z) {
  let h = tps(x, z); const r = Math.hypot(x, z + 50); if (r > 130) h += ss(130, 420, r) * ((vn(x / 150 + 9, z / 120) - .5) * 26 + (vn(x / 60, z / 55 + 4) - .5) * 7) * ss(30, 130, rivD(x, z));
  if (x < -30) { const d = rivD(x, z); h = h + (Math.min(h, WATER - 1.8) - h) * (1 - ss(7, 24, d)); }
  const mx = x - MILL.x, mz = z - MILL.z, md = Math.hypot(mx, mz); if (md < 14) { let da = Math.atan2(mz, mx) - MILL.a; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da))); const ramp = ss(.42, .26, da); h += MILL.up * (ramp * ss(10.6, 6.6, md) + (1 - ramp) * ss(7.35, 6.7, md)); }
  return h;
}
const HN = 300, HG = new Float32Array(HN * HN);
export function hAt(x, z) { const u = (x - REG.x) / REG.s * HN - .5, v = (z - REG.z) / REG.s * HN - .5; if (u < 0 || v < 0 || u >= HN - 1 || v >= HN - 1) return raw(x, z); const i = u | 0, j = v | 0, f = u - i, g = v - j, q = j * HN + i; return (HG[q] * (1 - f) + HG[q + 1] * f) * (1 - g) + (HG[q + HN] * (1 - f) + HG[q + HN + 1] * f) * g; }

// 麦畑の区画（世界座標）
const WHEAT = [
  [[-3.1, -6.6], [-.2, -9.0], [1.2, -11.8], [4, -16.2], [8, -22.5], [14, -32.5], [16.6, -37], [14.5, -40.5], [8, -40.5], [0, -36.5], [-8, -29], [-13.5, -20], [-13, -12], [-8, -7.4]],
  [[1.95, 9], [1.9, -2.4], [1.95, -5.2], [2.1, -7], [2.95, -9.1], [4.0, -11], [7.3, -15.9], [14, -24], [20, -31], [24, -37], [31, -43], [46, -42], [54, -22], [50, 6], [32, 14], [10, 13]],
  [[2, -72], [10, -60], [17.5, -62.5], [12.8, -72], [12, -82], [14, -92], [6, -92]],
  [[36, -48], [62, -50], [86, -46], [92, -12], [58, -14]], [[33, -100], [50, -100], [58, -132], [38, -136]], [[-7, 24], [-7, 43], [-26, 44], [-30, 22]], [[4, 19], [3, 43], [30, 46], [36, 20]]];
const TREE = [-3.95, -5.7];
export function buildLand(lite) {
  for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) HG[j * HN + i] = raw(REG.x + (i + .5) / HN * REG.s, REG.z + (j + .5) / HN * REG.s);
  { const h = new Uint16Array(HN * HN); for (let i = 0; i < h.length; i++) h[i] = T.DataUtils.toHalfFloat(HG[i]); const t = new T.DataTexture(h, HN, HN, T.RedFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; U.uH.value = t; }
  // 分布図：R＝道、G＝麦、B＝草の丈、A＝木もれ日
  const N = 1024, k = REG.s / N, D = new Float32Array(N * N).fill(9);
  for (const P of PATHS) for (let s = 1; s < P.pts.length; s++) { const a = P.pts[s - 1], b = P.pts[s], q = 5; const i0 = Math.max(0, ((Math.min(a.x, b.x) - q - REG.x) / k) | 0), i1 = Math.min(N - 1, ((Math.max(a.x, b.x) + q - REG.x) / k) | 0), j0 = Math.max(0, ((Math.min(a.z, b.z) - q - REG.z) / k) | 0), j1 = Math.min(N - 1, ((Math.max(a.z, b.z) + q - REG.z) / k) | 0), A = [a.x, a.z], B = [b.x, b.z]; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = segD(REG.x + (i + .5) * k, REG.z + (j + .5) * k, A, B) - P.w, c = j * N + i; if (d < D[c]) D[c] = d; } }
  const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.fillStyle = '#fff';
  for (const p of WHEAT) { g.beginPath(); p.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo']((x - REG.x) / k, (z - REG.z) / k)); g.closePath(); g.fill(); }
  const W0 = g.getImageData(0, 0, N, N).data, S = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = j * N + i, x = REG.x + (i + .5) * k, z = REG.z + (j + .5) * k, d = D[c]; let w = 0, m = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = Math.min(N - 1, Math.max(0, j + b)) * N + Math.min(N - 1, Math.max(0, i + a)); w += W0[q * 4]; m++; } w /= m * 255;
    const td = Math.hypot(x - TREE[0], z - TREE[1]), md = Math.hypot(x - MILL.x, z - MILL.z); w *= ss(.40, .75, d + (vn(x * 1.3, z * 1.3) - .5) * .5) * ss(1.2, 2.2, td);
    const path = Math.max(ss(.55, -.55, d), md < MILL.r ? .5 * ss(MILL.r, MILL.r - 1.2, md) + .35 * ss(6.2, 4.6, md) : 0);
    const gr = d < -.1 ? 0 : (.34 + .34 * vn(x * .55, z * .55) + .30 * ss(.2, 1.3, d) * vn(x * 1.7 + 5, z * 1.7)) * (md < MILL.r - .5 ? .5 * ss(5.4, 6.6, md) : 1);
    const ex = (x - 1.2) / 6.0, ez = (z + 2.6) / 7.2, da = ss(1.05, .35, Math.hypot(ex, ez)) * .60;
    S[c * 4] = path * 255; S[c * 4 + 1] = w * 255; S[c * 4 + 2] = Math.min(1, gr) * 255 * (1 - w * ss(1.2, 2.8, d) * .97); S[c * 4 + 3] = da * 255;
  }
  const t = new T.DataTexture(S, N, N, T.RGBAFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; U.uSplat.value = t;
  const at = (x, z) => { const i = Math.floor((x - REG.x) / k), j = Math.floor((z - REG.z) / k); return i < 0 || j < 0 || i >= N || j >= N ? [0, 0, 0, 0] : S.subarray((j * N + i) * 4, (j * N + i) * 4 + 4); };
  return { at, dist: (x, z) => { const i = Math.floor((x - REG.x) / k), j = Math.floor((z - REG.z) / k); return i < 0 || j < 0 || i >= N || j >= N ? 9 : D[j * N + i]; } };
}
function farMap() { // 谷の畑のつぎはぎ
  const N = 2048, k = FAR.s / N, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), r = rngOf(31), px = (x) => (x - FAR.x) / k, pz = (z) => (z - FAR.z) / k;
  g.fillStyle = '#a8bb5c'; g.fillRect(0, 0, N, N);
  const cols = ['#edcf66', '#e0c860', '#b4c45a', '#93b048', '#c8c85c', '#a4bb4c', '#e6bf62', '#84a844', '#d8cc66', '#c99a6a'];
  const cw = 78, ch = 46, P = (i, j) => { const x = i * cw + (hash(i, j) - .5) * 40 + j * 16, z = j * ch + (hash(i + 77, j) - .5) * 26 - i * 9; return [px(x), pz(z)]; };
  g.lineJoin = 'round'; for (let j = -34; j < 14; j++) for (let i = -22; i < 24; i++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; g.beginPath(); q.forEach((p, n) => g[n ? 'lineTo' : 'moveTo'](...p)); g.closePath(); g.fillStyle = cols[(hash(i + 5, j + 9) * (hash(i, j + 50) < .1 ? 10 : 9)) | 0]; g.fill(); if (hash(i + 31, j) < .7) { g.strokeStyle = '#7f9c4c'; g.lineWidth = 2 + hash(i, j + 3) * 3.5; g.stroke(); } }
  // 歩く範囲のまわりは草の丘
  const poly = (p, c) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](px(x), pz(z))); g.closePath(); g.fill(); };
  g.filter = 'none'; poly([[-60, 70], [-75, 0], [-62, -55], [-24, -90], [-16, -132], [6, -178], [40, -205], [78, -190], [70, -130], [110, -60], [115, 40], [60, 72]], '#a3b954'); poly([[88, -120], [160, -150], [170, -230], [120, -262], [84, -220]], '#a9bd58');
  for (const w of WHEAT) poly(w, '#e5cd70'); poly([[78, -150], [140, -165], [135, -185], [84, -178]], '#dccb70');
  g.strokeStyle = '#8aa556'; g.lineWidth = 46 / k; g.lineJoin = 'round'; g.beginPath(); RIV.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](px(x), pz(z))); g.stroke(); g.strokeStyle = '#c9bd8c'; g.lineWidth = 24 / k; g.stroke();
  g.strokeStyle = '#d9bf98'; g.lineWidth = 2.6 / k; g.beginPath(); [[-64, -58], [-58, -80], [-45, -110], [-36, -140], [-46, -160], [-66, -172], [-98, -178], [-150, -190], [-260, -230]].forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](px(x), pz(z))); g.stroke();
  g.strokeStyle = '#d9bf98'; g.lineWidth = 2.2 / k; g.beginPath(); [[26, -157], [18, -185], [16, -240], [40, -330], [30, -460]].forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](px(x), pz(z))); g.stroke(); g.beginPath(); [[-3, 46], [-8, 80], [4, 148]].forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](px(x), pz(z))); g.stroke();
  const t = new T.CanvasTexture(cv); t.flipY = false; t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function landMesh(scene, tx, lite) {
  const axis = (a, b, lo, hi, s) => { const o = []; for (let v = a; v <= b + 1e-6; v += s) o.push(v); let g = s, v = b; while (v < hi) { g = Math.min(g * 1.13, 28); v += g; o.push(v); } g = s; v = a; while (v > lo) { g = Math.min(g * 1.13, 28); v -= g; o.unshift(v); } return o; };
  const q = lite ? 1.7 : 1.1, X = axis(-22, 48, -640, 700, q), Z = axis(-104, 24, -940, 560, q), nx = X.length, nz = Z.length, p = new Float32Array(nx * nz * 3), ix = new Uint32Array((nx - 1) * (nz - 1) * 6);
  let o = 0; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { p[o++] = X[i]; p[o++] = hAt(X[i], Z[j]); p[o++] = Z[j]; }
  o = 0; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx; ix[o++] = a; ix[o++] = b; ix[o++] = a + 1; ix[o++] = a + 1; ix[o++] = b; ix[o++] = b + 1; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex(new T.BufferAttribute(ix, 1)); g.computeVertexNormals();
  const map = farMap(), m = patch(new T.MeshLambertMaterial(), { uniforms: { uMap: { value: map }, uDirt: { value: tx.dirt }, uDirtN: { value: tx.dirt_n } }, fpars: 'uniform sampler2D uMap, uDirt, uDirtN; float gP;', wrap: .16, map: `{
    vec2 w = vWP.xz, u = spUv(w); float dist = length(vWP - cameraPosition), inr = step(0.,u.x)*step(0.,u.y)*step(u.x,1.)*step(u.y,1.); vec4 sp = texture2D(uSplat, u)*inr; vec3 n0 = texture2D(uNoise, w/61.).rgb, n1 = texture2D(uNoise, w/6.3).rgb, n2 = texture2D(uNoise, w.yx/1.45).rgb;
    vec3 c = texture2D(uMap, (w - vec2(${FAR.x}.,${FAR.z}.) + (n1.rg - .5)*2.6)/${FAR.s}.).rgb; float gold = smoothstep(.10,.34, c.r - c.g*.72 - c.b*.3);
    c *= .84 + .20*n0.g + .16*n1.g; c = mix(c, c*vec3(.80,.92,.62), smoothstep(.48,.85,n0.r)*(1.-gold)*.75); c = mix(c, c*vec3(1.16,1.06,.92), smoothstep(.6,.95,n1.r)*(1.-gold)*.7);
    float ear = texture2D(uNoise, w*vec2(.055,.34)).g; c *= mix(1., .80 + .42*ear, gold*.9);
    float nearK = 1. - smoothstep(26., 74., dist); c = mix(c, C3(.33,.39,.14), sp.g*nearK*.80); float gk = (1. - sp.g)*inr*(1. - smoothstep(14., 46., dist)); c = mix(c, C3(.55,.575,.235)*(.72 + .5*n2.g), gk*.70);
    float e = sp.r + (n1.g - .5)*.22 + (n2.g - .5)*.26; gP = smoothstep(.44,.60,e); vec3 d = texture2D(uDirt, w/4.).rgb; vec3 d2 = texture2D(uDirt, mat2(.77,.64,-.64,.77)*w/9.1).rgb; d = mix(d, d2, .32); d *= .93 + .20*n1.r; d = mix(d, C3(.60,.50,.33), .30*smoothstep(.80,.50,e)); c *= mix(vec3(.74,.66,.62), vec3(.68), gold); c = mix(c*(1. - .28*smoothstep(.12,.44,e)*(1. - gP)*step(dist,60.)), d*vec3(1.13,1.10,1.08), gP);
    diffuseColor.rgb = c; }`, nrm: `if (gP > .01) { vec2 t = texture2D(uDirtN, vWP.xz/4.).xy*2. - 1.; normal = normalize(normal + (viewMatrix*vec4(t.x, 0., -t.y, 0.)).xyz*gP*.95*(1. - smoothstep(10., 50., vOff.x*vOff.x*.02 + abs(vOff.z)))); }` });
  const me = new T.Mesh(g, m); me.receiveShadow = true; scene.add(me);
  hills(scene, lite, map); return { nx, nz };
}
function hills(scene, lite, map) { // 森のある山なみ。輪に並べ、手前ほど低い
  const A = lite ? 260 : 420, R = lite ? 26 : 40, p = [], ix = [], c = [], col = new T.Color(), f1 = new T.Color('#577f3e'), f2 = new T.Color('#9db35a'), f3 = new T.Color('#46703f');
  const fb = (x, z) => vn(x, z) * .55 + vn(x * 2.1 + 7, z * 2.1) * .28 + vn(x * 4.3, z * 4.3 + 3) * .17, rid = (x, z) => 1 - Math.abs(fb(x, z) * 2 - 1);
  for (let j = 0; j <= R; j++) { const u = j / R, r = 430 + 2500 * Math.pow(u, 1.45); for (let i = 0; i <= A; i++) { const a = i / A * Math.PI * 2, x = Math.sin(a) * r, z = -Math.cos(a) * r, X = Math.sin(a) * 7, Z = Math.cos(a) * 7; let az = a > Math.PI ? a - 2 * Math.PI : a;
    const side = .52 + .48 * ss(.18, -.12, az) * ss(-1.6, -.5, az) + .22 * ss(.9, 1.8, Math.abs(az)); // 原画：左の山が高く、中央から右は低い
    const n1 = rid(x / 330 + 3, z / 330), n2 = rid(x / 640 + 9, z / 640 + 2); let h = -16 + ss(520, 900, r) * 38 * n1 * n1 * (1 - .5 * ss(1100, 1500, r)) + ss(1050, 1900, r) * (112 * n2 * n2 * side + 34 * n1 * side) + ss(1900, 2800, r) * 62 * (.35 + fb(X * .5, Z * .5 + r / 900)) ;
    h += ss(560, 800, r) * (vn(x / 34, z / 34) - .5) * 9; if (j === 0) h = -40; p.push(x, h, z); const m = fb(x / 120, z / 120); col.lerpColors(f1, f2, ss(.50, .62, m) * ss(60, 15, h)).lerp(f3, ss(.4, .8, vn(x / 40, z / 40)) * .5); c.push(col.r, col.g, col.b); } }
  for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
  scene.add(new T.Mesh(g, patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { wrap: .22, uniforms: { uMap: { value: map } }, fpars: 'uniform sampler2D uMap;', map: `{ vec2 w = vWP.xz; float fo = smoothstep(.42,.54, texture2D(uNoise, w/900.).r*.62 + texture2D(uNoise, w/260.).g*.2 + (vWP.y + 6.)/95.); vec3 fl = texture2D(uMap, (w - vec2(-700.,-1250.))/1400.).rgb*.70; float a = texture2D(uNoise, w/210.).g, b = texture2D(uNoise, (w + vWP.y*2.)/70.).b; vec3 fr = C3(.36,.50,.27)*(.45 + .7*a + .5*b); diffuseColor.rgb = mix(fl*(.8 + .3*a), fr, max(fo, smoothstep(.86,.9,b)*.8)); }` })));
}
export const RIVER = RIV;
