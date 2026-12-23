// 大地：湿原の島と水路、木道と土の道の線、草と花の分布、遠い丘・城の台地・雪の山
import * as T from 'three';
import { REG, FAR, WATER, SUN, U, patch, BLOOM } from './mats.js';
export { WATER };
export const EYE = 1.6, CAM = { f: 1226, h: 320, cx: 836 }; // 原画から読んだ焦点・地平線（1672×941）
export const img = (px, py, d) => new T.Vector3((px - CAM.cx) / CAM.f * d, EYE + (CAM.h - py) / CAM.f * d, -d); // 原画の点＋奥行き→世界

// 道（x, z, 高さ）。木道の床は 0、土の道は地面なり。南口 → 木道 → 花の島 → 東口／途中で分かれ、あずまや → 太鼓橋 → 風車の丘の北口
const SOUTH = [[5, 57, .5], [2.6, 48, .42], [.2, 40, .2], [-1.2, 33, -.05]];
const MAIN = [[-1.2, 33, 0], [-1.9, 26, 0], [-1.6, 18, 0], [-.7, 10, 0], [.1, 3.5, 0], [.32, 0, 0], [.42, -4, 0], [.6, -6.2, 0], [1.0, -8.3, 0], [1.6, -10.2, 0], [2.7, -13.2, 0], [5.6, -18.6, 0], [10.4, -24.0, 0], [16.4, -28.4, 0], [22.4, -32.4, 0], [26.4, -38.4, 0], [28.2, -46, 0], [32, -55, 0], [41, -64, 0], [54, -71.5, 0]];
const EAST = [[54, -71.5, -.05], [62, -75.5, .15], [72, -81, .5], [84, -88.5, .9], [97, -97, 1.3]];
const WEST = [[3.6, -15.0, 0], [-.4, -16.4, 0], [-4.6, -16.7, 0], [-8.2, -17.7, 0], [-10.5, -20.4, 0], [-11.2, -24.2, 0], [-10.2, -28.8, 0], [-9.2, -34, 0], [-8.4, -41, 0], [-6.6, -48, 0], [-5.4, -52, .06], [-4.6, -55, .42], [-4.2, -58, .62], [-4.4, -61, .42], [-5.4, -64, .06], [-7.4, -69, 0], [-10.4, -76, 0]];
const NORTH = [[-10.4, -76, -.05], [-13.6, -83, .1], [-17.6, -92, .35], [-22, -103, .8], [-26, -115, 1.6], [-29.6, -127, 2.6], [-33, -140, 3.6]];
const GAZ = [[-10.95, -25.2, 0], [-11.9, -26.9, 0], [-13.3, -29.3, 0]];
const spline = (P, n) => new T.CatmullRomCurve3(P.map(p => new T.Vector3(p[0], p[2], p[1])), false, 'centripetal').getSpacedPoints(n);
export const DECK = { main: { pts: spline(MAIN, 420), w: 1.42, deck: 1 }, west: { pts: spline(WEST, 260), w: 1.18, deck: 1 }, gaz: { pts: spline(GAZ, 18), w: 1.05, deck: 1 } };
export const PATHS = [DECK.main, DECK.west, DECK.gaz, { pts: spline(SOUTH, 90), w: 1.05 }, { pts: spline(EAST, 120), w: .95 }, { pts: spline(NORTH, 150), w: .9 }];
const DIRT = PATHS.filter(P => !P.deck);
// あずまや：円い石の壇と、木道から上がる三段
export const GZ = { x: -15.4, z: -33, y: .46, R: 2.95, dx: .494, dz: .870, step: 1.25 };
export const ISLE = [24.35, -38.3, 1.15]; // 花の島へ降りる縁の切れ目
export const TREE = [-4.75, -7.6];
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }; export { ss };
const hash = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const near = (L) => (x, z) => { let m = 1e9, q = null; for (const P of L) for (const p of P.pts) { const X = p.x - x, Z = p.z - z, d = X * X + Z * Z; if (d < m) { m = d; q = p; } } return [Math.sqrt(m), q.y]; };
export const pathNear = near(PATHS), dirtNear = near(DIRT), deckNear = near(PATHS.filter(P => P.deck));
export const onDeck = (x, z, m = 0) => { for (const P of PATHS) if (P.deck) { const L = P.pts, w = (P.w + m) ** 2; for (let i = 0; i < L.length; i++) { const p = L[i], X = p.x - x, Z = p.z - z; if (X * X + Z * Z < w) { if ((i === 0 || i === L.length - 1)) { const q = L[i ? i - 1 : 1], tx = p.x - q.x, tz = p.z - q.z; if (-X * tx - Z * tz > .02) continue; } return true; } } } return false; };

// 川：城の滝の下から石橋をくぐって西へ
const RIV = [[330, -860], [270, -640], [180, -470], [110, -330], [62, -262], [44, -240], [6, -222], [-60, -228], [-140, -262], [-260, -250], [-520, -330], [-900, -300]];
export const RIVER = new T.CatmullRomCurve3(RIV.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal').getPoints(90).map(p => [p.x, p.z]);
export const rivD = (x, z) => { let m = 1e9; for (let i = 1; i < RIVER.length; i++) m = Math.min(m, segD(x, z, RIVER[i - 1], RIVER[i])); return m; };
// 手で決めた島（＋）と池（−）：x, z, 半径x, 半径z
const LANDS = [[-5.0, -6.2, 4.6, 3.0], [-3.4, -3.2, 3.4, 4.4], [-7.5, -2, 5, 6], [-1.0, -8.6, 1.5, 3.6], [2.9, -5.2, 1.6, 4.2], [3.4, -1.5, 2.6, 4], [-5.4, -14.6, 4.2, 1.1], [-.4, -13.6, 2.6, 1.0], [-10.4, -14.6, 2.6, 2.6], [-14.6, -21, 3.2, 5.5], [-16.0, -32, 6.4, 5.4], [2.6, -19.4, 2.8, 1.5], [8.6, -13.6, 1.7, .8], [11.8, -19.0, 2.9, 1.0], [13.6, -13.8, 2.4, 1.2], [18.2, -39.6, 6.4, 4.6], [22.5, -38.5, 2.6, 2.2], [-3.6, -21.5, 2.5, .8], [2.4, -25.5, 3.2, 1.0], [-3.2, -30.5, 3.4, .9], [5.0, -36.5, 4.2, 1.3], [-.5, -43, 4.4, 1.5], [18.5, -21.6, 3.4, 1.3], [27, -27, 4.2, 1.7], [-34, -170, 60, 40], [-1.2, 35, 5, 5], [55, -73.5, 5, 5], [-11, -78, 5, 5]];
const PONDS = [[-4.6, -10.8, 4.8, 2.5], [-9.6, -10.4, 3.6, 2.4], [-1.75, -10.6, 1.7, 1.5], [6.6, -9.8, 3.0, 4.4], [9.4, -16.6, 4.2, 2.2], [12.4, -11.2, 5, 2.8], [6.2, -12.4, 2.2, 3.4], [-4.5, -19.6, 5.0, 2.6], [-.5, -22.4, 5.5, 2.0], [-3, -16.6, 3, 1.1], [3.6, -29.6, 6.6, 3.2], [-4.6, -26.6, 4.2, 2.8], [-3.5, -36.4, 5, 3.6], [14.6, -24.0, 3.2, 1.7], [22, -25, 5, 2.0], [-4.2, -58, 9, 3.4], [6, -60, 9, 4], [30, -40, 4, 6], [-2, 22, 4.4, 5.5], [5, 14, 4, 4.6], [-7, 12, 4, 3.6]];
const wetN = (x, z) => vn(x / 23 + 3, z / 11 + 9) * .52 + vn(x / 9.5, z / 5.2 + 4) * .32 + vn(x / 3.6 + 8, z / 2.6) * .16;
export function wet(x, z) { // 水ぎわまでのおよその距離。陸が正、水が負
  const r = Math.hypot(x - 4, z + 45), jag = (vn(x * .8, z * .8) - .5) * .7 + (vn(x * 2.1 + 5, z * 2.1) - .5) * .3; let s = (wetN(x, z) - .505) * 17;
  if (r < 75) { for (const [a, b, p, q] of PONDS) { const X = (x - a) / p, Z = (z - b) / q, k = X * X + Z * Z; if (k < 1.9) s = Math.min(s, (Math.sqrt(k) - 1) * Math.min(p, q) + .2); } for (const [a, b, p, q] of LANDS) { const X = (x - a) / p, Z = (z - b) / q, k = X * X + Z * Z; if (k < 1) s = Math.max(s, (1 - Math.sqrt(k)) * Math.min(p, q) * 1.25); } }
  else for (const [a, b, p, q] of LANDS) { const X = (x - a) / p, Z = (z - b) / q, k = X * X + Z * Z; if (k < 1) s = Math.max(s, (1 - Math.sqrt(k)) * Math.min(p, q) * 1.25); }
  s += ss(135, 250, r) * 9 + ss(250, 500, r) * 20 + jag; if (z < -150 || r > 160) s = Math.min(s, rivD(x, z) - 11);
  if (r < 130) { const [d] = dirtNear(x, z); if (d < 7) s = Math.max(s, 4.6 - d + jag); } return s;
}
const rid = (x, z) => 1 - Math.abs(vn(x, z) * 2 - 1);
// 山の頂：原画の画素の列・奥行き・高さ・すその広さ
const PK = [[770, 3400, 470, 950], [700, 3300, 430, 760], [838, 3500, 390, 800], [925, 3650, 330, 760], [590, 3300, 300, 800], [500, 3300, 230, 800], [1012, 3900, 420, 800], [1090, 3900, 330, 700], [380, 3000, 200, 900], [200, 2900, 240, 900], [40, 2600, 230, 800], [1250, 4000, 330, 900], [1500, 3900, 330, 900],
  [420, 1750, 105, 600], [160, 1500, 95, 560], [620, 1900, 95, 640], [900, 2000, 110, 700], [1010, 1700, 80, 460], [-120, 1300, 90, 520]].map(([px, d, H, R]) => [(px - CAM.cx) / CAM.f * d, -d, H, R]);
for (let i = 0; i < 15; i++) { const a = .95 + i * .31, d = 2100 + hash(i, 7) * 1300; PK.push([Math.sin(a) * d, -Math.cos(a) * d, 230 + hash(i, 3) * 220, 950 + hash(i, 5) * 300]); }
function mount(x, z) {
  const wx = x + (vn(x / 210, z / 210) - .5) * 190 + (vn(x / 74 + 5, z / 74) - .5) * 34, wz = z + (vn(x / 210 + 40, z / 210) - .5) * 190 + (vn(x / 74 + 9, z / 74 + 7) - .5) * 34; let m = 0;
  for (const [px, pz, H, R] of PK) { const dx = wx - px, dz = wz - pz, d = Math.sqrt(dx * dx + dz * dz); if (d > R * 1.3) continue; const a = Math.atan2(dz, dx), sp = 1 + .36 * (Math.abs(Math.sin(a * 2.5 + px)) - .5) * ss(0, R * .3, d) + .14 * (Math.abs(Math.sin(a * 6.5 + pz)) - .5) * ss(R * .1, R * .5, d); const h = H * Math.pow(Math.max(0, 1 - d / (R * sp)), 1.3); m = Math.max(m, h) + Math.min(m, h) * .10; }
  return m > 0 ? m * (1 + .16 * (rid(x / 190 + 3, z / 190) - .6)) + ss(20, 160, m) * ((rid(x / 84, z / 84 + 8) - .5) * 34 + (rid(x / 37, z / 37) - .5) * 12) : 0;
}
const bump = (x, z, a, b, R, H) => { const d = Math.hypot(x - a, z - b) / R; return d < 1 ? H * (1 - ss(0, 1, d)) : 0; };
export function far0(x, z) { // 湿原のまわりの丘と山（湿原の床からの盛り上がり）
  const r = Math.hypot(x - 4, z + 45); if (r < 90) return 0; let h = 0; const d = r > 160 ? rivD(x, z) : 99, up = ss(26, 170, d);
  h += bump(x, z, -36, -176, 52, 5.6) + bump(x, z, 14, -256, 22, 5) + bump(x, z, 78, -254, 24, 5);
  h += ss(170, 560, r) * up * (5 + 20 * vn(x / 170 + 7, z / 150) * vn(x / 62, z / 58 + 4) + ss(40, 380, x) * ss(-60, -420, z) * 13 + ss(420, 1100, r) * 30 * vn(x / 230, z / 210 + 3));
  return h + mount(x, z) * ss(300, 900, r);
}
// 城の台地・町の段・水道橋の付け根・滝の落ち口
const PLAT = [[476, -1040, 118, 74, 118], [472, -1062, 74, 44, 139], [306, -1046, 112, 58, 74], [404, -1050, 84, 60, 92], [604, -1060, 96, 50, 88], [505, -1010, 60, 40, 74]];
export const inCastle = (x, z) => x > 130 && x < 860 && z > -1290 && z < -880;
export function castleH(x, z) {
  let b = -.35 + far0(x, z), h = b; const n = (vn(x / 21, z / 21) - .5) * .20 + (vn(x / 8, z / 8 + 5) - .5) * .09 + (vn(x / 58 + 9, z / 58) - .5) * .30;
  for (const [cx, cz, rx, rz, top] of PLAT) { const q = Math.hypot((x - cx) / rx, (z - cz) / rz) + n, t = top + 4 * (1 - Math.min(1, q)) + (vn(x / 30, z / 30) - .5) * 3, k = ss(1.17, .985, q), foot = Math.min(top * .45, 40) * ss(2.2, 1.1, q); h = Math.max(h, Math.min(b + foot, top - 4) * (1 - k) + t * k); }
  return h;
}
function raw(x, z, s = wet(x, z)) {
  let h; const r = Math.hypot(x - 4, z + 45);
  if (s < 0) { const d = -s; h = WATER - .10 * ss(0, .45, d) - .17 * Math.min(d, 3.4) + (vn(x * .7, z * .7) - .5) * .12 * ss(.5, 2, d); }
  else h = WATER + .15 * ss(0, .5, s) + .16 * ss(.3, 2.6, s) + (vn(x / 3.1, z / 3.1) - .5) * .14 * ss(.6, 2, s) + .10 * ss(2, 7, s);
  if (r > 90) h += (r > 700 && inCastle(x, z) ? castleH(x, z) + .35 : far0(x, z)) * ss(0, 5, s);
  if (r < 150) { const [d, y] = dirtNear(x, z); if (d < 9) h += (Math.max(h, y) - h) * ss(8.5, 1.35, d); const [q, qy] = deckNear(x, z); if (q < 2.4 && d > 1.4) h = Math.min(h, h + (Math.min(h, qy - .17) - h) * ss(2.3, 1.5, q)); }
  { const X = x - GZ.x, Z = z - GZ.z, d = Math.hypot(X, Z); if (d < 8) h += (Math.max(h, -.14) - h) * ss(7.5, 3.4, d); }
  { const d = Math.hypot(x - TREE[0] + .5, z - TREE[1]); if (d < 3.2) h += .34 * ss(3.2, .5, d); }
  return h;
}
const HN = 480, HG = new Float32Array(HN * HN), SG = new Float32Array(HN * HN);
const bil = (G, x, z) => { const u = Math.max(0, Math.min(HN - 1.001, (x - REG.x) / REG.s * HN - .5)), v = Math.max(0, Math.min(HN - 1.001, (z - REG.z) / REG.s * HN - .5)), i = u | 0, j = v | 0, f = u - i, g = v - j, q = j * HN + i; return (G[q] * (1 - f) + G[q + 1] * f) * (1 - g) + (G[q + HN] * (1 - f) + G[q + HN + 1] * f) * g; };
const inReg = (x, z) => x > REG.x + .5 && z > REG.z + .5 && x < REG.x + REG.s - .5 && z < REG.z + REG.s - .5;
export const hAt = (x, z) => inReg(x, z) ? bil(HG, x, z) : raw(x, z);
export const sAt = (x, z) => inReg(x, z) ? bil(SG, x, z) : wet(x, z);
export const platY = (x, z) => { const X = x - GZ.x, Z = z - GZ.z, d = Math.hypot(X, Z); if (d < GZ.R) return GZ.y; const u = X * GZ.dx + Z * GZ.dz, v = Math.abs(X * GZ.dz - Z * GZ.dx); return u > 0 && u < GZ.R + GZ.step + .1 && v < 1.05 ? GZ.y * Math.max(0, 1 - Math.max(0, u - GZ.R + .1) / (GZ.step)) : -9; };
export const groundAt = (x, z) => { let h = Math.max(hAt(x, z), platY(x, z)); if (onDeck(x, z, .10)) h = Math.max(h, deckNear(x, z)[1]); return h; };

export function buildLand(lite) {
  for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) { const x = REG.x + (i + .5) / HN * REG.s, z = REG.z + (j + .5) / HN * REG.s, s = wet(x, z); SG[j * HN + i] = s; HG[j * HN + i] = raw(x, z, s); }
  { const h = new Uint16Array(HN * HN); for (let i = 0; i < h.length; i++) h[i] = T.DataUtils.toHalfFloat(HG[i]); const t = new T.DataTexture(h, HN, HN, T.RedFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; U.uH.value = t; }
  // 分布図：R＝土の道、G＝花の群れ、B＝草の丈、A＝木もれ日
  const N = 1024, k = REG.s / N, D = new Float32Array(N * N).fill(9), E = new Float32Array(N * N).fill(9);
  for (const P of PATHS) for (let s = 1; s < P.pts.length; s++) { const a = P.pts[s - 1], b = P.pts[s], q = 5, G = P.deck ? E : D; const i0 = Math.max(0, ((Math.min(a.x, b.x) - q - REG.x) / k) | 0), i1 = Math.min(N - 1, ((Math.max(a.x, b.x) + q - REG.x) / k) | 0), j0 = Math.max(0, ((Math.min(a.z, b.z) - q - REG.z) / k) | 0), j1 = Math.min(N - 1, ((Math.max(a.z, b.z) + q - REG.z) / k) | 0), A = [a.x, a.z], B = [b.x, b.z]; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = segD(REG.x + (i + .5) * k, REG.z + (j + .5) * k, A, B) - P.w, c = j * N + i; if (d < G[c]) G[c] = d; } }
  const S = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = j * N + i, x = REG.x + (i + .5) * k, z = REG.z + (j + .5) * k, d = D[c], e = E[c], s = sAt(x, z), gz = Math.hypot(x - GZ.x, z - GZ.z) - GZ.R - .1, tr = Math.hypot(x - TREE[0], z - TREE[1]);
    const path = ss(.46, -.46, d + (vn(x * 1.1, z * 1.1) - .5) * .40), ok = ss(-.02, .5, s + (vn(x * 2, z * 2) - .5) * .4) * ss(.02, .28, e) * ss(-.05, .3, gz) * ss(.5, 1.1, tr) * (platY(x, z) > 0 ? 0 : 1);
    let gr = d < -.02 ? 0 : (.34 + .28 * vn(x * .33, z * .33) + .24 * vn(x * .9, z * .9) + .34 * ss(2.2, .4, s) * vn(x * .5 + 9, z * .5)) * ok * ss(-.02, .5, d);
    const band = vn(x / 7 + 3, z / 3.6) * .52 + vn(x / 2.6, z / 1.7 + 9) * .32 + vn(x / .8, z / .8) * .16, fl = ss(.44, .68, band) * ss(.12, .6, d) * ok * ss(.2, .9, s);
    const da = Math.max(ss(1.1, .30, Math.hypot((x - 1.2) / 3.9, (z + 3.7) / 3.5)) * .55, ss(1.05, .3, Math.hypot((x - TREE[0] - 1.6) / 5.2, (z - TREE[1] - .3) / 4.6)) * .58);
    S[c * 4] = path * 255; S[c * 4 + 1] = fl * 255; S[c * 4 + 2] = Math.min(1, gr) * 255; S[c * 4 + 3] = da * 255;
  }
  const t = new T.DataTexture(S, N, N, T.RGBAFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; U.uSplat.value = t;
  const ix = (x, z) => { const i = Math.floor((x - REG.x) / k), j = Math.floor((z - REG.z) / k); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
  return { at: (x, z) => { const c = ix(x, z); return c < 0 ? [0, 0, 0, 0] : S.subarray(c * 4, c * 4 + 4); }, dist: (x, z) => { const c = ix(x, z); return c < 0 ? 9 : Math.min(D[c], E[c]); } };
}
function farMap() { // 丘の牧草地のつぎはぎ（色の差は小さく、生け垣で区切る）
  const N = 2048, k = FAR.s / N, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), px = (x) => (x - FAR.x) / k, pz = (z) => (z - FAR.z) / k;
  g.fillStyle = '#a0c257'; g.fillRect(0, 0, N, N); const cols = ['#a9cb5c', '#9fc355', '#b3d062', '#95bb50', '#a6c75a', '#bcd46a', '#9ac056'];
  const cw = 120, ch = 74, P = (i, j) => [px(FAR.x + i * cw + (hash(i, j) - .5) * 80 + j * 12), pz(FAR.z + j * ch + (hash(i + 77, j) - .5) * 46 - i * 8)];
  g.lineJoin = 'round'; for (let j = -3; j < 34; j++) for (let i = -9; i < 16; i++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; g.beginPath(); q.forEach((p, n) => g[n ? 'lineTo' : 'moveTo'](...p)); g.closePath(); g.fillStyle = cols[(hash(i + 5, j + 9) * 7) | 0]; g.fill(); if (hash(i + 31, j) < .6) { g.strokeStyle = '#6f9f48'; g.lineWidth = 1.5 + hash(i, j + 3) * 3; g.stroke(); } }
  const t = new T.CanvasTexture(cv); t.flipY = false; t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
const mesh = (p, ix) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setIndex(new T.BufferAttribute(new Uint32Array(ix), 1)); g.computeVertexNormals(); return g; };
const RC = [4, -45], RI = 150;
export function landMesh(scene, tx, lite) {
  const axis = (a, b, lo, hi, s, m) => { const o = []; for (let v = a; v <= b + 1e-6; v += s) o.push(v); let g = s, v = b; while (v < hi) { g = Math.min(g * 1.05, m); v += g; o.push(v); } g = s; v = a; while (v > lo) { g = Math.min(g * 1.05, m); v -= g; o.unshift(v); } return o; };
  const q = lite ? .62 : .40, m0 = lite ? 1.9 : 1.15, X = axis(-13, 15, RC[0] - RI, RC[0] + RI, q, m0), Z = axis(-36, 2, RC[1] - RI, RC[1] + RI, q, m0), nx = X.length, nz = Z.length, p = [], ix = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) p.push(X[i], hAt(X[i], Z[j]), Z[j]);
  const inr = (a) => Math.hypot(p[a * 3] - RC[0], p[a * 3 + 2] - RC[1]) < RI, deep = (a) => p[a * 3 + 1] < WATER - .5; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx; if (inr(a) || inr(b) || inr(a + 1) || inr(b + 1)) ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const map = farMap(), un = { uMap: { value: map }, uDirt: { value: tx.dirt }, uDirtN: { value: tx.dirt_n }, uPeb: { value: tx.pebble }, uPebN: { value: tx.pebble_n } };
  const m = patch(new T.MeshLambertMaterial(), { uniforms: un, fpars: 'uniform sampler2D uMap, uDirt, uDirtN, uPeb, uPebN; float gP, gG;' + BLOOM, wrap: .22, map: `{
    vec2 w = vWP.xz, u = spUv(w); float dist = length(vWP - cameraPosition), inr = step(0.,u.x)*step(0.,u.y)*step(u.x,1.)*step(u.y,1.); vec4 sp = texture2D(uSplat, u)*inr; vec3 n0 = texture2D(uNoise, w/57.).rgb, n1 = texture2D(uNoise, w/6.3).rgb, n2 = texture2D(uNoise, w.yx/1.45).rgb, n3 = texture2D(uNoise, w/vec2(23.,15.)).rgb; float dep = ${WATER.toFixed(2)} - vWP.y;
    vec3 c = mix(C3(.52,.66,.24), C3(.68,.76,.33), smoothstep(.2,.85,n0.g)); c = mix(c, C3(.43,.60,.24), smoothstep(.55,.95,n3.r)*.55); c = mix(c, C3(.77,.80,.38), smoothstep(.6,.95,n3.g)*.45); c *= .80 + .22*n1.g + .18*n2.g;
    float nk = 1. - smoothstep(20., 62., dist); c = mix(c, C3(.30,.42,.12), sp.b*nk*.62);
    float fk = smoothstep(7., 24., dist)*(1. - smoothstep(150., 260., dist)); vec3 sn = texture2D(uNoise, w/mix(1.9, 5.5, smoothstep(20., 70., dist))).rgb; float fl = max(sp.g, (1. - inr)*.4*smoothstep(.45,.7,n3.b)); c = mix(c, bloomCol(w, sn.r), fl*fk*(smoothstep(.60,.90,sn.b)*.66 + .08));
    c = mix(c, C3(.36,.35,.20), smoothstep(-.13,-.03,dep + (n2.r - .5)*.06)*.8); // 水ぎわの黒い土
    vec3 fm = texture2D(uMap, (w - vec2(${FAR.x}.,${FAR.z}.) + (n1.rg - .5)*2.6)/${FAR.s}.).rgb*(.72 + .3*n0.g); c = mix(c, fm, smoothstep(100., 145., length(w - vec2(${RC[0]}.,${RC[1]}.)))*.8*step(dep, -.1));
    float e = sp.r + (n1.g - .5)*.24 + (n2.g - .5)*.30; gP = smoothstep(.42,.60,e)*step(dep,.02); gG = smoothstep(.02,.30, dep + (n1.g - .5)*.16);
    vec3 d = texture2D(uDirt, w/4.).rgb; vec3 d2 = texture2D(uDirt, mat2(.77,.64,-.64,.77)*w/9.1).rgb; d = mix(d, d2, .32); d *= .90 + .24*n1.r; d = mix(d, C3(.62,.56,.36), .35*smoothstep(.80,.48,e)); c = mix(c*(1. - .30*smoothstep(.10,.42,e)*(1. - gP)*step(dist,60.)), d*vec3(1.04,1.00,.96), gP);
    if (dep > -.02) { vec3 b = texture2D(uPeb, w/2.4).rgb, b2 = texture2D(uPeb, mat2(.8,.6,-.6,.8)*w/6.7 + .3).rgb; b = mix(b, b2, .38)*C3(.74,.73,.66)*(.80 + .3*n1.r); vec3 mud = C3(.45,.46,.33)*(.75 + .5*n2.g); b = mix(b, mud, smoothstep(.35,.62,n0.b*.5 + n1.b*.5)*.75); b = mix(b, C3(.36,.46,.18)*(.6 + .8*n2.r), smoothstep(.60,.78,n3.r*.5 + n2.b*.5)*.7); // 小石・泥・水草
      float a1 = texture2D(uNoise, w/2.9 + vec2(uT*.021,uT*.013)).r, a2 = texture2D(uNoise, w.yx/2.3 - vec2(uT*.017,-uT*.019)).r; float ca = pow(1. - min(1., abs(a1 - a2)*2.6), 7.); b *= 1. + ca*1.0*smoothstep(.02,.25,dep)*(1. - smoothstep(10.,34.,dist)); c = mix(c, b, gG); }
    diffuseColor.rgb = c; }`, nrm: `{ float k = 1. - smoothstep(9., 40., length(vOff)); vec2 t = (texture2D(uDirtN, vWP.xz/4.).xy*2. - 1.)*gP*1.1 + (texture2D(uPebN, vWP.xz/2.4).xy*2. - 1.)*gG*.8; normal = normalize(normal + (viewMatrix*vec4(t.x, 0., -t.y, 0.)).xyz*k); }` });
  const me = new T.Mesh(mesh(p, ix), m); me.receiveShadow = true; me.layers.set(1); scene.add(me);
  const jx = [], K = 3; for (let j = 0; j < nz - 1; j += K) for (let i = 0; i < nx - 1; i += K) { const J = Math.min(j + K, nz - 1), I = Math.min(i + K, nx - 1), a = j * nx + i, b = J * nx + i, c = j * nx + I, d = J * nx + I; if ([a, b, c, d].some(k => inr(k) && p[k * 3 + 1] > WATER - .4)) jx.push(a, b, c, c, b, d); } // 水面の映り込み用
  const g2 = new T.BufferGeometry(); for (const k in me.geometry.attributes) g2.setAttribute(k, me.geometry.attributes[k]); g2.setIndex(jx); const m2 = new T.Mesh(g2, m); m2.receiveShadow = true; m2.layers.set(3); scene.add(m2);
  // 丘と山：視点を中心にした扇形の網（原画の向きだけ細かい）
  const A = []; { let a = -.80; const f = lite ? .0085 : .0056, b = lite ? .032 : .019; while (a < .80) { A.push(a); a += f; } while (a < 2 * Math.PI - .80) { A.push(a); a += b; } A.push(2 * Math.PI - .80); }
  const R = []; { let r = RI - 14; while (r < 4900) { R.push(r); r += (r < 700 ? 4 + (r - 130) * .013 : r < 1250 ? 11.5 : 11.5 + (r - 1250) * .0075) * (lite ? 1.9 : 1); } }
  const P2 = [], I2 = [], na = A.length; for (let j = 0; j < R.length; j++) for (let i = 0; i < na; i++) { const a = A[i], x = RC[0] + Math.sin(a) * R[j], z = RC[1] - Math.cos(a) * R[j]; let h = i === na - 1 ? P2[(j * na) * 3 + 1] : raw(x, z); if (i < na - 1) { h -= 3 * ss(RI, RI - 10, R[j]); if (inCastle(x, z)) h = -.35 + far0(x, z) - 7; } P2.push(x, h, z); }
  for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < na - 1; i++) { const a = j * na + i, b = a + na; I2.push(a, a + 1, b, a + 1, b + 1, b); }
  const fm = patch(new T.MeshLambertMaterial(), { wrap: .20, uniforms: un, fpars: 'uniform sampler2D uMap;', map: `{ vec2 w = vWP.xz; vec3 N = normalize(vWN); vec3 a = texture2D(uNoise, w/310.).rgb, b = texture2D(uNoise, w/74.).rgb; vec3 c = texture2D(uMap, (w - vec2(${FAR.x}.,${FAR.z}.))/${FAR.s}.).rgb*(.60 + .32*b.g);
    float H = vWP.y; float al = smoothstep(40., 110., H); c = mix(c, mix(C3(.40,.53,.25), C3(.60,.68,.34), a.g), al); float wd = smoothstep(.50,.62, a.r*.75 + b.r*.35 - al*.12)*(1. - smoothstep(150., 260., H))*smoothstep(330., 900., length(vOff)); c = mix(c, C3(.24,.38,.20)*(.6 + .8*b.b), wd*.80);
    float hi = smoothstep(120., 300., H + 90.*(a.g - .5)); float s = N.y + (b.g - .5)*.22 - hi*.26; float rk = 1. - smoothstep(.62,.76,s); vec3 an = abs(N); vec2 q = an.x > an.z ? vec2(w.y, H) : vec2(w.x, H); vec3 t = texture2D(uNoise, q/vec2(210., 420.)).rgb, t2 = texture2D(uNoise, q/vec2(52., 150.)).rgb; vec3 r = mix(C3(.56,.55,.56), C3(.90,.86,.80), t.g*.7 + t2.g*.3); r *= .80 + .30*t2.r; r = mix(r, C3(.42,.55,.26), smoothstep(.62,.80,t2.b)*.6*(1. - hi)); c = mix(c, r, rk);
    float fd = smoothstep(1500., 2300., length(vOff)); c = mix(c, C3(.36,.46,.64)*(.66 + .45*t.g), fd*smoothstep(50., 130., H)*.85); float ns = texture2D(uNoise, q/vec2(1100., 1900.)).g*.65 + texture2D(uNoise, q.yx/vec2(700., 430.)).b*.35; float sw = smoothstep(215., 262., H + 190.*(ns - .5) + (N.y - .6)*130.)*fd; c = mix(c, vec3(1.10,1.12,1.18), sw); // 雪
    float lt = dot(N, uSun); c *= mix(vec3(.38,.50,.80), vec3(1.20,1.15,1.03), smoothstep(-.05,.78,lt + (t2.g - .5)*.18*rk)); diffuseColor.rgb = c; }` });
  scene.add(new T.Mesh(mesh(P2, I2), fm));
  { const s = lite ? 7 : 3.8, x0 = 134, x1 = 856, z0 = -1286, z1 = -884, nx = Math.ceil((x1 - x0) / s) + 1, nz = Math.ceil((z1 - z0) / s) + 1, p = [], ix = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * s, z = z0 + j * s, e = Math.min(x - x0, x1 - x, z - z0, z1 - z); p.push(x, castleH(x, z) - 7.5 * ss(10, 0, e), z); } for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx; ix.push(a, b, a + 1, a + 1, b, b + 1); } scene.add(new T.Mesh(mesh(p, ix), fm)); }
}
