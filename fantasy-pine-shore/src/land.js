// 大地：弓なりの浜の輪郭、砂浜と海底、砂丘、道、松の植わる場所、遠い岬
import * as T from 'three';
import { REG, FAR, WATER, SUN, U, patch } from './mats.js';
import { rngOf } from './kit.js';
export const EYE = 1.6; export { WATER };
// 道（x, z, 高さ）。南口→松林→はじめの眺め→砂丘の踏み跡→浜／浜→岩の岬／砂丘→北口／松林→西口／浜の右手→松林へ戻る輪
const SOUTH = [[-27, 64, 2.5], [-20, 52, 2.3], [-8, 40, 1.9], [1.5, 29, 1.5], [4.6, 18, 1.0], [2.6, 8, .4], [.4, 0, 0], [-.3, -3.7, -.04], [-1.3, -7.2, -.07], [-3.3, -13.6, -.13], [-6.1, -20.4, -.40], [-8.6, -27.5, -.95], [-9.8, -37, -1.62], [-10.6, -48, -1.92]];
const BEACH = [[-10.6, -48, -1.92], [-13.6, -62, -2.0], [-18.6, -80, -2.0], [-20.8, -100, -2.0], [-17.8, -122, -1.98], [-9, -139, -2.0], [1, -149.5, -1.95], [9.5, -156, -1.7]];
const NORTH = [[-18.6, -119, -1.98], [-24, -131, -1.5], [-29, -145, -.3], [-29, -161, .7], [-23, -178, 1.1], [-20, -196, 1.4], [-24, -214, 1.7]];
const WEST = [[-8.4, -27.0, -.92], [-13.6, -30, -.45], [-22, -32.6, .4], [-34, -35.5, 1.3], [-49, -33.6, 1.9], [-64, -36, 2.3], [-80, -40, 2.6]];
const LOOP = [[-9.9, -38.5, -1.68], [-3, -36.4, -2.0], [6, -26.6, -2.12], [14, -17.4, -2.05], [23, -8.2, -1.95], [28.6, 1, -1.0], [25.4, 9.6, .15], [16, 15, .85], [4.7, 17.4, .98]];
const spline = (P, n) => new T.CatmullRomCurve3(P.map(p => new T.Vector3(p[0], p[2], p[1])), false, 'centripetal').getSpacedPoints(n);
export const PATHS = [{ pts: spline(SOUTH, 240), w: .95 }, { pts: spline(BEACH, 220), w: .85, open: 1 }, { pts: spline(NORTH, 190), w: .78 }, { pts: spline(WEST, 150), w: .78 }, { pts: spline(LOOP, 190), w: .72, open: 1 }];
// 波打ち際（海が左回りの内側）。手前右の浜 → 弓なりの浜 → 岩の岬 → 遠い岬の崖 → 沖
const SHORE = [[1500, 1900], [620, 720], [300, 330], [170, 160], [104, 70], [70, 30], [48, 6], [34, -9], [22.5, -20], [13.6, -28.4], [9.4, -32.4], [5.2, -41], [.6, -54], [-5, -70], [-8.8, -86], [-9.8, -106], [-6, -128], [3, -144], [13, -152], [24, -158.5], [32, -164.5], [31, -172], [20, -182], [6, -200], [-3, -236], [6, -300], [38, -400], [70, -520], [92, -640], [128, -704], [200, -712], [270, -734], [312, -790], [304, -880], [250, -1010], [120, -1300], [60, -1900], [40, -4000]];
const poly = (() => { const c = new T.CatmullRomCurve3(SHORE.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal'), o = [], n = SHORE.length - 1; for (let i = 0; i <= n; i++) for (let k = 0; k < (i === n ? 1 : 5); k++) { const p = c.getPoint((i + k / 5) / n); o.push([p.x, p.z]); } o.push([5000, -4000], [5000, 1900]); return o; })();
const NC = poly.length - 2; // 沖の閉じ線は「岸」に数えない
export const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
export function shoreD(x, z) { // 岸までの距離。陸が正、海が負
  let m = 1e18, ins = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[j], b = poly[i], dx = b[0] - a[0], dz = b[1] - a[1]; if (i > 0 && i < NC) { const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))), X = x - a[0] - dx * t, Z = z - a[1] - dz * t, d = X * X + Z * Z; if (d < m) m = d; } if ((a[1] > z) !== (b[1] > z) && x < dx * (z - a[1]) / dz + a[0]) ins = !ins; }
  return Math.sqrt(m) * (ins ? -1 : 1) + (vn(x / 9, z / 9) - .5) * 1.1;
}
export const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export function pathNear(x, z) { let m = 1e9, y = 0; for (const P of PATHS) for (const p of P.pts) { const X = p.x - x, Z = p.z - z, d = X * X + Z * Z; if (d < m) { m = d; y = p.y; } } return [Math.sqrt(m), y]; }
const bump = (x, z, cx, cz, r) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
function raw(x, z, s = shoreD(x, z)) {
  if (s < 0) { const d = -s; return WATER - .058 * Math.min(d, 26) - ss(16, 130, d) * 8 + (vn(x / 7, z / 7) - .5) * .22 * ss(2, 10, d); }
  let h = WATER + .088 * Math.min(s, 11) + 2.15 * ss(8, 29, s) + .016 * Math.min(Math.max(s - 29, 0), 120);
  h += (vn(x / 11 + 4, z / 8) - .42) * 2.0 * ss(12, 24, s) * ss(-24, -50, z) + (vn(x / 5, z / 5) - .5) * .5 * ss(11, 18, s); // 浜の奥の砂丘
  h += (vn(x / 30 + 3, z / 30) - .4) * 3.4 * ss(26, 70, s) + ss(90, 380, s) * (6 + vn(x / 110, z / 110 + 7) * 26);
  h += 1.45 * bump(x, z, -9.5, -10, 6.6) + 2.3 * bump(x, z, 13, 6, 7.5) + .9 * bump(x, z, -5, 10, 6) + 2.5 * Math.exp(-(((s - 31) / 6.5) ** 2)) * ss(6, 15, z) * ss(4, 11, x); // 道の左の松の土手、海を隠す右の砂丘
  const [d, y] = s < 70 || z < 70 ? pathNear(x, z) : [99, 0]; return h + (y - h) * ss(5.0, 1.0, d) * ss(4, 9, s);
}
const HN = 540, HG = new Float32Array(HN * HN), SG = new Float32Array(HN * HN);
const bil = (G, x, z) => { const u = Math.max(0, Math.min(HN - 1.001, (x - REG.x) / REG.s * HN - .5)), v = Math.max(0, Math.min(HN - 1.001, (z - REG.z) / REG.s * HN - .5)), i = u | 0, j = v | 0, f = u - i, g = v - j, q = j * HN + i; return (G[q] * (1 - f) + G[q + 1] * f) * (1 - g) + (G[q + HN] * (1 - f) + G[q + HN + 1] * f) * g; };
const inReg = (x, z) => x > REG.x + .5 && z > REG.z + .5 && x < REG.x + REG.s - .5 && z < REG.z + REG.s - .5;
export const hAt = (x, z) => inReg(x, z) ? bil(HG, x, z) : raw(x, z);
export const sAt = (x, z) => inReg(x, z) ? bil(SG, x, z) : shoreD(x, z);

// 松  [x, z, 高さ, 樹冠の半径, 傾く向き(rad, 0=+x 時計まわり), 傾き(m), 根元の太さ, 道からの近さ]
export const TREES = [];
function plant() {
  const r = rngOf(71), D = (x, z) => pathNear(x, z)[0];
  for (const t of [[-3.55, -5.7, 11, 3.0, 0, 1.4, .36], [-5.9, -12.2, 12, 2.9, .1, 1.7, .30], [-5.75, -14.6, 11, 2.7, .2, 1.8, .24], [-6.0, -17.2, 8.2, 2.5, .1, 2.6, .17], [-9.4, -22.6, 9.5, 2.6, .2, 1.4, .17], [-9.0, -15.4, 11.5, 2.9, 0, .7, .22], [-9.6, -9.6, 12, 3.0, .1, .8, .27], [-12.4, -18.5, 11, 2.9, 0, .8, .22], [-7.2, -4.4, 12, 3, 3, .6, .27], [4.05, -6.3, 9.5, 2.7, .1, .6, .245], [-4.6, 3.4, 11.5, 3, .4, .8, .27], [5.4, 3.6, 11, 2.9, 2.8, .9, .27], [7.6, 11.6, 11, 2.9, 2.6, .8, .25], [-1.6, 12.4, 11.5, 3, .2, .7, .27], [-3.2, 20.5, 12, 3, 0, .8, .28], [8.8, 21.4, 11, 3, 3, .7, .26]]) TREES.push([...t, 0]);
  const free = (x, z, q) => TREES.every(t => Math.hypot(t[0] - x, t[1] - z) > q);
  for (let i = 0; i < 14000 && TREES.length < 250; i++) { const x = -90 + r() * 170, z = -112 + r() * 180, s = sAt(x, z); if (s < 25) continue; const d = D(x, z); if (d < 2.1 || d > 36) continue; const a = Math.atan2(x, -z) * 57.3; if (z < -4 && a > -26 && a < 75) continue; if (z < -48 && s < 40) continue;
    if (r() > ss(.22, .50, vn(x / 14 + 3, z / 14 + 8)) * (d < 12 ? 1 : .6)) continue; if (!free(x, z, d < 9 ? 3.0 : 4.0)) continue; const sea = s < 40 ? 1.6 : .6; TREES.push([x, z, 9 + r() * 4, 2.6 + r() * .8, 2.4 + r() * 1.4, sea * (.4 + r()), .19 + r() * .10, d]); }
}
export function buildLand(lite) {
  for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) { const x = REG.x + (i + .5) / HN * REG.s, z = REG.z + (j + .5) / HN * REG.s, s = shoreD(x, z); SG[j * HN + i] = s; HG[j * HN + i] = raw(x, z, s); }
  const tex2 = (n, a, b) => { const h = new Uint16Array(n * n * 2); for (let i = 0; i < n * n; i++) { h[i * 2] = T.DataUtils.toHalfFloat(a[i]); h[i * 2 + 1] = T.DataUtils.toHalfFloat(b[i]); } const t = new T.DataTexture(h, n, n, T.RGFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; };
  U.uH.value = tex2(HN, HG, SG); // R＝高さ、G＝岸までの距離
  { const n = 128, a = new Float32Array(n * n), b = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const s = shoreD(FAR.x + (i + .5) / n * FAR.s, FAR.z + (j + .5) / n * FAR.s), c = j * n + i; b[c] = s; a[c] = s < 0 ? WATER - .058 * Math.min(-s, 26) - ss(16, 130, -s) * 8 : WATER + .1 * s; } U.uF.value = tex2(n, a, b); }
  plant();
  // 分布図：R＝踏み跡、G＝砂、B＝草の丈、A＝木もれ日
  const N = 1024, k = REG.s / N, D = new Float32Array(N * N).fill(9), box = (x0, x1, z0, z1, fn) => { for (let j = Math.max(0, ((z0 - REG.z) / k) | 0); j <= Math.min(N - 1, ((z1 - REG.z) / k) | 0); j++) for (let i = Math.max(0, ((x0 - REG.x) / k) | 0); i <= Math.min(N - 1, ((x1 - REG.x) / k) | 0); i++) fn(REG.x + (i + .5) * k, REG.z + (j + .5) * k, j * N + i); };
  for (const P of PATHS) for (let s = 1; s < P.pts.length; s++) { const a = P.pts[s - 1], b = P.pts[s], q = 5, A = [a.x, a.z], B = [b.x, b.z]; box(Math.min(a.x, b.x) - q, Math.max(a.x, b.x) + q, Math.min(a.z, b.z) - q, Math.max(a.z, b.z) + q, (x, z, c) => { const d = segD(x, z, A, B) - P.w; if (d < D[c]) D[c] = d; }); }
  const SH = new Float32Array(N * N); for (const [x, z, h, R, la, ll] of TREES) { const Y = h * .68, H = hAt(x, z) + Y, cx = x + Math.cos(la) * ll * .7 - SUN.x / SUN.y * H, cz = z + Math.sin(la) * ll * .7 - SUN.z / SUN.y * H, q = R * 1.45; box(cx - q, cx + q, cz - q, cz + q, (X, Z, c) => { SH[c] = Math.max(SH[c], ss(q, q * .35, Math.hypot(X - cx, Z - cz))); }); }
  // 手前の横枝の影
  { const [cx, cz] = [-.6 - SUN.x / SUN.y * 3.1, -5.6 - SUN.z / SUN.y * 3.1]; box(cx - 4, cx + 4, cz - 3, cz + 3, (X, Z, c) => { SH[c] = Math.max(SH[c], ss(1.3, .5, Math.hypot((X - cx) / 2.6, (Z - cz) / 1.5))); }); }
  const S = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = j * N + i, x = REG.x + (i + .5) * k, z = REG.z + (j + .5) * k, d = D[c], s = sAt(x, z), n = vn(x * .35, z * .35), n2 = vn(x * 1.3 + 9, z * 1.3), hi = vn(x / 7 + 2, z / 7);
    const op = ss(-3, 1.5, x + .22 * z) * ss(-2.6, -5.5, z) * ss(9, 5, x), edge = (z < -30 ? 17 + hi * 9 : 19 + hi * 5) + 10 * op; // ここより海側は砂
    const sand = Math.max(ss(edge + 3.5, edge - 2.5, s + (n - .5) * 7 + (n2 - .5) * 2.5), z < -44 ? ss(62, 34, s) * ss(.40, .62, vn(x / 6 + 20, z / 6)) * .8 : 0);
    const gr = d < -.05 || s < 9 ? 0 : (.24 + .30 * vn(x * .45, z * .45) + .30 * ss(.1, 1.1, d) * vn(x * 1.7 + 5, z * 1.7)) * (1 - ss(.35, .75, sand)) * (1 - .30 * SH[c]);
    S[c * 4] = ss(.50, -.50, d) * 255; S[c * 4 + 1] = Math.min(1, sand) * 255; S[c * 4 + 2] = Math.min(1, gr) * 255; S[c * 4 + 3] = SH[c] * .66 * 255; }
  const t = new T.DataTexture(S, N, N, T.RGBAFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; U.uSplat.value = t;
  const ix = (x, z) => { const i = Math.floor((x - REG.x) / k), j = Math.floor((z - REG.z) / k); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
  return { at: (x, z) => { const c = ix(x, z); return c < 0 ? [0, 0, 0, 0] : S.subarray(c * 4, c * 4 + 4); }, dist: (x, z) => { const c = ix(x, z); return c < 0 ? 9 : D[c]; } };
}
function heightMesh(X, Z, f, m) { const nx = X.length, nz = Z.length, p = new Float32Array(nx * nz * 3), ix = []; let o = 0; for (const z of Z) for (const x of X) { p[o++] = x; p[o++] = f(x, z); p[o++] = z; }
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx; if (Math.max(p[a * 3 + 1], p[b * 3 + 1], p[a * 3 + 4], p[b * 3 + 4]) < WATER - 5) continue; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const me = new T.Mesh(g, m); me.receiveShadow = true; return me; }
export function landMesh(scene, tx, lite) {
  const cap = (v, g) => Math.min(g * 1.10, v > -216 && v < 100 ? (lite ? 2.3 : 1.5) : 16); // 歩く範囲は細かく、外は粗く
  const axis = (a, b, lo, hi, s) => { const o = []; for (let v = a; v <= b + 1e-6; v += s) o.push(v); let g = s, v = b; while (v < hi) { g = cap(v, g); v += g; o.push(v); } g = s; v = a; while (v > lo) { g = cap(v, g); v -= g; o.unshift(v); } return o; };
  const q = lite ? 1.0 : .62, X = axis(-24, 22, -620, 460, q), Z = axis(-44, 12, -560, 520, q);
  const m = patch(new T.MeshLambertMaterial(), { uniforms: { uSand: { value: tx.sand }, uSandN: { value: tx.sand_n } }, fpars: 'uniform sampler2D uSand, uSandN; float gS, gW;', wrap: .18, map: `{
    vec2 w = vWP.xz, u = spUv(w); float dist = length(vWP - cameraPosition), inr = step(0.,u.x)*step(0.,u.y)*step(u.x,1.)*step(u.y,1.); vec4 sp = texture2D(uSplat, u)*inr; vec3 n0 = texture2D(uNoise, w/61.).rgb, n1 = texture2D(uNoise, w/6.3).rgb, n2 = texture2D(uNoise, w.yx/1.45).rgb;
    float fo = smoothstep(60., 150., length(w)); vec3 c = mix(C3(.53,.62,.29), C3(.42,.56,.26), fo); c *= .74 + .30*n0.g + .24*n1.g; c = mix(c, c*vec3(1.35,1.12,.80), smoothstep(.55,.9,n0.r)*.6); c = mix(c, c*vec3(.70,.88,.68), smoothstep(.6,.95,n1.r)*.6);
    float nearK = 1. - smoothstep(26., 74., dist); c = mix(c, C3(.42,.53,.22), sp.b*nearK*.7);
    float lit = smoothstep(.50,.92,n2.r*.45 + n1.b*.45 + sp.a*.55)*(1.-fo); c = mix(c, C3(.66,.52,.35)*(.72 + .5*n2.g), lit*nearK*.55); // 落ち松葉
    float dep = ${WATER.toFixed(2)} - vWP.y; float sd = max(sp.g, (1. - inr)*smoothstep(-1.9,-1.1,dep)); sd = max(sd, smoothstep(-1.3,-1.,dep));
    float e = max(sp.r, sd) + (n1.g - .5)*.26 + (n2.g - .5)*.30; gS = smoothstep(.36,.62,e); float tr = smoothstep(.45,.70, sp.r + (n2.g-.5)*.3);
    vec3 b = texture2D(uSand, w/4.).rgb, b2 = texture2D(uSand, mat2(.77,.64,-.64,.77)*w/9.7).rgb; b = mix(b, b2, .35)*(.93 + .13*n1.r); b = mix(b, C3(.99,.95,.875), .46*(1. - sp.a)); b = mix(b, b*C3(.985,.965,.955), tr*(.35 + .65*smoothstep(0.,.1,sp.a))); b = mix(b, C3(.70,.56,.42), smoothstep(.62,.95,n2.b*.5 + n1.g*.35 + sp.a*.45)*sp.a*nearK*.55*(1. - .6*tr));
    c *= vec3(.92,.90,.82); c *= 1. - .22*smoothstep(.10,.36,e)*(1. - gS)*step(dist,60.); c = mix(c, b, gS);
    gW = smoothstep(-.30,-.13, dep + (n1.g - .5)*.10); c *= mix(vec3(1.), vec3(.83,.79,.74), gW); // 波が引いたあとの濡れ色
    if (dep > 0.) { float a1 = texture2D(uNoise, w/2.9 + vec2(uT*.021,uT*.013)).r, a2 = texture2D(uNoise, w.yx/2.3 - vec2(uT*.017,-uT*.019)).r; float ca = pow(1. - min(1., abs(a1 - a2)*2.6), 6.); c *= 1. + ca*.85*smoothstep(.05,.35,dep)*exp(-dep*.6)*(1. - smoothstep(16.,60.,dist)); c *= 1. + .10*sin(w.x*3.1 + w.y*2.2 + n0.r*30.)*(1. - smoothstep(6.,24.,dist)); }
    diffuseColor.rgb = c; }`, nrm: `{ float k = 1. - smoothstep(10., 40., length(vOff)); vec2 t = (texture2D(uSandN, vWP.xz/4.).xy*2. - 1.)*gS*1.5*(1. - gW*.85); normal = normalize(normal + (viewMatrix*vec4(t.x, 0., -t.y, 0.)).xyz*k); }`,
    end: `{ vec3 v = normalize(vOff); float F = gW*(1. - smoothstep(-.02,.02,${WATER.toFixed(2)} - vWP.y))*(.05 + .75*pow(1. - max(-v.y, 0.), 5.)); gl_FragColor.rgb = mix(gl_FragColor.rgb, skyCol(vec3(v.x, abs(v.y), v.z)), F); }` });
  scene.add(heightMesh(X, Z, hAt, m)); headland(scene, lite); hills(scene, lite);
}
// 遠い岬：城の立つ丘と白い崖
export const CASTLE = { x: 206, z: -806, y: 66 }, GATE = { x: 100, z: -742, y: 27 };
const headS = new Map();
export function headH(x, z) {
  const key = x * 7919 + z, s = headS.get(key) ?? shoreD(x, z); headS.set(key, s); if (s < -14) return WATER - 6;
  const n = vn(x / 60, z / 60), n2 = vn(x / 22 + 5, z / 22), n3 = vn(x / 9, z / 9 + 3), E = ss(200, 262, x), cw = 92 - 68 * E; // 東は切り立つ
  let h = 8 + 12 * n + 62 * Math.min(1, 1.10 * Math.exp(-(((x - 206) / (x < 206 ? 125 : 84)) ** 2) - ((z + 824) / 92) ** 2)) + 12 * bump(x, z, 268, -786, 44) + 24 * bump(x, z, 70, -850, 130) + 40 * bump(x, z, 30, -1000, 170) + 34 * bump(x, z, -160, -960, 160) + 26 * bump(x, z, -330, -880, 170) + 30 * ss(-1000, -1250, z) * n; h += (n2 - .5) * 5 + (n3 - .5) * 1.6;
  const e = ss(-3, cw, s + (n2 - .5) * 30 * E + (vn(x / 12 + 3, z / 12) - .5) * 20 * E), st = E * .55, stair = e + Math.sin(e * 12.6) * .045 * st; return WATER - 4 + (h + 6) * Math.min(1, stair + .13 * ss(-3, 6, s) * (1 - e));
}
function headland(scene, lite) {
  const st = lite ? 8.5 : 5, X = [], Z = []; for (let x = -640; x < 330; x += x > 90 ? st : st * 2) X.push(x); for (let z = -1340; z < -470; z += z > -960 && z < -680 ? st : st * 2) Z.push(z);
  const m = patch(new T.MeshLambertMaterial(), { wrap: .20, map: `{ vec2 w = vWP.xz; float a = texture2D(uNoise, w/260.).r, b = texture2D(uNoise, w/70.).g, d = texture2D(uNoise, w.yx/23.).b, up = normalize(vWN).y; vec3 c = mix(C3(.48,.63,.29), C3(.66,.73,.38), smoothstep(.45,.75,a)); c = mix(c, C3(.30,.46,.23), smoothstep(.50,.72,b*.6 + d*.4)*.85);
    float al = w.x*.9 + w.y*.45, str = texture2D(uNoise, vec2(al/90., vWP.y/330.)).r*.5 + texture2D(uNoise, vec2(al/60. + vWP.y/200., vWP.y/150.)).g*.5; vec3 r = mix(C3(.70,.66,.66), C3(.99,.945,.87), smoothstep(.22,.62,str)); r = mix(r, C3(.52,.60,.34), smoothstep(.62,.8,b)*.6*up);
    float th = mix(.40, .68, smoothstep(200., 262., w.x + (b - .5)*70. + (str - .5)*60.)); c = mix(r, c, smoothstep(th, th + .13, up + (d - .5)*.20)); /* 崖は東側、手前は草の斜面 */ c = mix(c, C3(.95,.90,.80), smoothstep(${(WATER + 3.4).toFixed(2)}, ${(WATER + 1).toFixed(2)}, vWP.y)); diffuseColor.rgb = c; }` });
  scene.add(heightMesh(X, Z, headH, m));
}
function hills(scene, lite) { // 内陸の青い丘と、沖へのびる低い岬
  const A = lite ? 300 : 520, R = lite ? 24 : 40, p = [], ix = [], c = [], col = new T.Color(), f1 = new T.Color('#5c8a48'), f2 = new T.Color('#8fae58');
  const fb = (x, z) => vn(x, z) * .55 + vn(x * 2.1 + 7, z * 2.1) * .28 + vn(x * 4.3, z * 4.3 + 3) * .17;
  for (let j = 0; j <= R; j++) { const u = j / R, r = 480 + 3000 * Math.pow(u, 1.25); for (let i = 0; i <= A; i++) { const a0 = i / A * Math.PI * 2, x = Math.sin(a0) * r, z = -Math.cos(a0) * r, a = a0 > Math.PI ? a0 - 2 * Math.PI : a0;
    const cape = r > 1700 ? ss(.60, .44, a) * ss(.62, .56, a) : 0, land = a < 0 ? ss(2.35, 2.2, -a) + ss(2.6, 2.75, -a) : Math.max(ss(.12, .05, a), ss(2.62, 2.75, a)); const inl = a < 0 ? 1 : land; const n = fb(x / 420 + 3, z / 420), n1 = fb(x / 130, z / 130);
    let h = inl * (6 + ss(600, 1500, r) * (60 + 210 * n * n) * (1 - .5 * ss(-.35, 0, a) * ss(.4, 0, a)) + 16 * n1) + cape * ss(1700, 2500, r) * (14 + 62 * n1) * ss(.60, .40, a); h = inl + cape > .02 ? h - 5 : -40; if (j === 0) h = -40; p.push(x, h, z); col.lerpColors(f1, f2, ss(.4, .7, fb(x / 160, z / 160))); c.push(col.r, col.g, col.b); } }
  for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; if (Math.max(p[a * 3 + 1], p[b * 3 + 1], p[a * 3 + 4], p[b * 3 + 4]) < -20) continue; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
  scene.add(new T.Mesh(g, patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { wrap: .16, map: `{ vec2 w = vWP.xz; float a = texture2D(uNoise, w/310.).g, b = texture2D(uNoise, vec2(w.x + w.y*.4, vWP.y*1.6 + w.y*.3)/92.).b; diffuseColor.rgb = vColor*(.50 + .45*a + .45*b); }` })));
}
