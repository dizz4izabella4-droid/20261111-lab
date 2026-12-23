// 大地：段丘のへり、谷、台地（メサ）、道、オリーブの植わる場所
import * as T from 'three';
import { REG, SUN, U, patch } from './mats.js';
import { rngOf } from './kit.js';
export const EYE = 1.6;
// 原画（1672×941）の画素位置と奥行き → 世界座標。水平線は y=400
export const F = 1225.7, HZ = 400, img = (px, py, d) => new T.Vector3((px - 836) / F * d, EYE - (py - HZ) / F * d, -d);
// 道（x, z, 高さ）。南口→はじめの眺め→並木→断崖の下→切り通し→台地の遺跡→東口／並木→谷へ下りる西口／段の上のオリーブ畑をまわる輪
const MAIN = [[-6, 56, .5], [-3, 44, .35], [.2, 32, .2], [1.2, 20, .1], [.4, 9, 0], [.1, 0, 0], [.55, -2.4, 0], [1.05, -4.2, 0], [1.6, -6.2, 0], [2.25, -8.8, -.02], [3.5, -12, -.08], [4.7, -16, -.24], [5.4, -20, -.42], [7.4, -26, -.68], [11.4, -33, -.7], [18.5, -42, -.2], [29, -51, 1.1], [43, -58, 3.4], [58, -62, 6.1], [74, -62.5, 8.9], [90, -64.5, 11.8], [104, -72, 14.6], [113, -84, 17.4], [116, -98, 20.1], [112, -111, 22.8], [102, -121, 25.2], [90, -129.5, 27.0], [79, -137, 28.2], [71, -143, 28.8]];
const EAST = [[90, -129.5, 27.0], [97, -137, 27.4], [108, -143, 27.6], [121, -147, 27.4], [134, -149, 27.2], [150, -151, 27]];
const WEST = [[5.3, -19.4, -.40], [2.2, -26, -1.0], [-3, -34, -2.3], [-11, -43, -4.7], [-22, -51, -7.6], [-35, -57, -10.6], [-49, -61, -13.6], [-63, -66, -16.6], [-80, -73, -20]];
const LOOP = [[11.4, -33, -.7], [19, -30, .5], [26.5, -22, 1.3], [30, -9, 1.7], [28, 5, 1.7], [20, 15, 1.25], [10.5, 21, .6], [1.2, 21, .1]];
const spline = (P, n) => new T.CatmullRomCurve3(P.map(p => new T.Vector3(p[0], p[2], p[1])), false, 'centripetal').getSpacedPoints(n);
export const PATHS = [{ pts: spline(MAIN, 560), w: 1.0, stone: 1 }, { pts: spline(EAST, 100), w: .85, stone: .5 }, { pts: spline(WEST, 190), w: .62 }, { pts: spline(LOOP, 160), w: .62 }];
export const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const fb = (x, z) => vn(x, z) * .55 + vn(x * 2.1 + 7, z * 2.1) * .28 + vn(x * 4.3, z * 4.3 + 3) * .17;
export const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
// 道の点は16m区画に分けて探す（16m以遠は「遠い」とだけ返す）
const bk = new Map(); for (const P of PATHS) for (const p of P.pts) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = (Math.floor(p.x / 16) + i) * 4096 + Math.floor(p.z / 16) + j; (bk.get(k) || bk.set(k, []).get(k)).push(p); }
export function pathNear(x, z) { const l = bk.get(Math.floor(x / 16) * 4096 + Math.floor(z / 16)); if (!l) return [99, 0]; let m = 1e9, y = 0; for (const p of l) { const X = p.x - x, Z = p.z - z, d = X * X + Z * Z; if (d < m) { m = d; y = p.y; } } return [Math.sqrt(m), y]; }
const lerpT = (Tb) => (v) => { let i = 1; while (i < Tb.length - 1 && Tb[i][0] > v) i++; const [a, p] = Tb[i - 1], [b, q] = Tb[i], t = Math.max(0, Math.min(1, (a - v) / (a - b))); return p + (q - p) * t; };
export const wallX = lerpT([[30, 7], [18, 5.0], [12, 4.4], [5, 4.0], [0, 3.72], [-4.9, 3.34], [-7.7, 3.02], [-10, 3.9], [-14, 6.4], [-20, 8.4], [-34, 15]]); // 石垣（段のへり）の x
export const lipX = lerpT([[3000, -400], [400, -70], [60, -17], [20, -11.5], [5, -8.4], [-8, -6.4], [-20, -3.4], [-34, -.5], [-60, 3], [-100, 9], [-150, 16], [-200, 22], [-420, 40], [-1200, 340], [-4000, 2600]]); // ここより西は谷へ落ちる
// 台地のへり（崖の線）
export const RIM = [[70, -420], [44, -230], [30, -190], [27, -168], [32, -153], [41, -146], [47, -134], [60, -127], [68, -114], [82, -107], [91, -97], [102, -92], [116, -88], [130, -80], [152, -70], [200, -52], [420, -30]];
const poly = [...RIM, [900, -30], [900, -420]];
export function mesaD(x, z) { let m = 1e18, ins = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[j], b = poly[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))), X = x - a[0] - dx * t, Z = z - a[1] - dz * t, d = X * X + Z * Z; if (d < m) m = d; if ((a[1] > z) !== (b[1] > z) && x < dx * (z - a[1]) / dz + a[0]) ins = !ins; } return Math.sqrt(m) * (ins ? 1 : -1); }
const bump = (x, z, cx, cz, r) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
export const CASTLE = img(492, 393, 1220);
function raw(x, z) {
  const s = lipX(z) - x, r = Math.hypot(x, z), v = ss(60, 300, s); let h;
  const wx = wallX(z), wd = z > 15 ? .8 + (z - 15) * 1.1 : z < -7.8 ? .8 + (-7.8 - z) * 1.2 : .8;
  h = .74 * ss(0, Math.min(wd, 9), x - wx) * ss(60, 30, z) + 2.6 * ss(6, 90, x) - .8 * ss(-9, -28, z) * ss(-64, -40, z) - .9 * ss(1.5, -5, x) * ss(-7, -18, z) * ss(-70, -40, z);
  h += (vn(x / 8, z / 8) - .5) * .5 + (vn(x / 34 + 3, z / 34) - .5) * 3 * ss(25, 70, r) + (vn(x / 150, z / 150 + 5) - .4) * 40 * ss(160, 600, r) * ss(0, -70, s);
  h += -10 * ss(-1, 24, s) - 84 * ss(6, 270, s) + v * ((vn(x / 190 + 2, z / 190) - .5) * 54 + (vn(x / 62, z / 62) - .5) * 16); // 谷
  if (r > 300) { h += 62 * bump(x, z, -58, -700, 118) + 40 * bump(x, z, -190, -760, 90) + 74 * bump(x, z, 60, -1000, 260); const c = bump(x, z, CASTLE.x, CASTLE.z, 150); h += (CASTLE.y - 1 - h) * Math.min(1, c * 1.22); h += ss(1500, 5200, r) * (60 + 560 * Math.pow(fb(x / 1500 + 4, z / 1500), 1.6) + 70 * fb(x / 300, z / 300)); }
  if (x > -30 && z < 0) { const m = mesaD(x, z), e = ss(40, 95, x), out = Math.max(0, -m), top = 27 + (vn(x / 24, z / 24) - .5) * 2.4 * ss(0, 14, m) + 1.8 * bump(x, z, 70, -147, 20) - 2.2 * ss(260, 420, x); const tal = (8.5 + 6.5 * e) * Math.exp(-out / (21 + 18 * e)) * ss(120, 40, out); h += tal * (.85 + .3 * vn(x / 13, z / 13)); h += (top - h) * ss(0, 2.4, m); }
  const [d, y] = pathNear(x, z), k = ss(4, 14, y) , w0 = 5 + 8 * Math.max(k, ss(-1.5, -5, y)); return h + (y - h) * ss(w0, 1.1 + k, d);
}
const HN = 726, HG = new Float32Array(HN * HN);
const inReg = (x, z) => x > REG.x + .5 && z > REG.z + .5 && x < REG.x + REG.s - .5 && z < REG.z + REG.s - .5;
export const hAt = (x, z) => { if (!inReg(x, z)) return raw(x, z); const u = (x - REG.x) / REG.s * HN - .5, v = (z - REG.z) / REG.s * HN - .5, i = u | 0, j = v | 0, f = u - i, g = v - j, q = j * HN + i; return (HG[q] * (1 - f) + HG[q + 1] * f) * (1 - g) + (HG[q + HN] * (1 - f) + HG[q + HN + 1] * f) * g; };
export const slope = (x, z, e = .4) => Math.hypot(hAt(x + e, z) - hAt(x - e, z), hAt(x, z + e) - hAt(x, z - e)) / (2 * e);

// オリーブ  [x, z, 大きさ, 型, 向き]。大きさ1で高さ約3.4m
export const TREES = [], HERO = { x: -3.15, z: -5.8 };
function plant() {
  const r = rngOf(77), D = (x, z) => pathNear(x, z)[0], free = (x, z, q) => TREES.every(t => Math.hypot(t[0] - x, t[1] - z) > q), add = (x, z, s, k = (r() * 4) | 0, a = r() * 6.28) => TREES.push([x, z, s, k, a]);
  for (const t of [[5.9, -11, .98, 0, .2], [-1.25, -16, .80, 1, .4], [1.75, -22.5, .80, 2, 2.4], [3.35, -19.4, .76, 3, 1.0], [9.4, -25.4, .84, 1, 2.2], [9.6, -15.4, .92, 2, .8], [7.9, -5.6, 1.05, 3, 3.1], [8.2, 1.6, 1.0, 1, 5], [-5.6, 6.8, 1.05, 2, 1], [7.4, 9.6, 1.0, 0, 3], [-4.4, 15.4, 1.0, 3, 2], [-4.6, 25, 1.05, 1, 4], [5.6, 27, 1.0, 2, .5], [-6.4, 35.5, 1.0, 0, 1.5], [2.6, 39, 1.05, 3, 4], [.2, -28.4, .72, 0, 4]]) add(...t);
  // 並木：道の両側に間をおいて
  const M = PATHS[0].pts; let L = 0, nx = 0; for (let i = 1; i < M.length; i++) { const p = M[i], b = M[i - 1]; L += p.distanceTo(b); if (p.z > -26 || p.x > 62 || L < nx) continue; nx = L + 5.6 + r() * 1.8; const dx = (p.x - b.x), dz = (p.z - b.z), l = Math.hypot(dx, dz); for (const s of [-1, 1]) { const o = 3.1 + r() * 1.1, x = p.x - dz / l * s * o, z = p.z + dx / l * s * o; if (D(x, z) > 2.4 && free(x, z, 3.6)) add(x, z, .88 + r() * .34); } }
  // 段の上と裾の畑：ゆるい列
  for (let j = -13; j < 14; j++) for (let i = -14; i < 22; i++) { const x = 4 + i * 6.6 + (j % 2) * 3.1 + (r() - .5) * 2.4, z = -18 + j * 6.2 + (r() - .5) * 2.2, d = D(x, z), wx = wallX(z); if (!inReg(x, z) || z > 46 || d < 2.5 || slope(x, z, 1) > .42 || r() < .16 || !free(x, z, 4.6)) continue; if (Math.abs(x - wx) < 1.6 && z > -10 && z < 16) continue; if (mesaD(x, z) > -9) continue;
    const px = 836 + x / -z * F, view = z < -4 && px > 150 && px < 1240; if (view && (EYE - hAt(x, z) - 3.6) / -z * F < 30 && -z < 95) continue; if (Math.hypot(x, z + 3) < 7 || Math.hypot(x - HERO.x, z - HERO.z) < 5) continue; if (x < lipX(z) - 45) continue; add(x, z, .85 + r() * .4); }
  for (const t of [[62, -139, .95], [84, -150, 1.05], [97, -127, .9], [109, -134, 1.0], [118, -139, .95], [128, -141, 1], [103, -152, 1.05], [124, -158, 1.1], [138, -157, 1], [143, -146.5, 1.05], [141, -141, 1], [146, -157, .95], [131, -161, 1.1]]) add(...t);
}
export function buildLand(lite) {
  for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) HG[j * HN + i] = raw(REG.x + (i + .5) / HN * REG.s, REG.z + (j + .5) / HN * REG.s);
  { const h = new Uint16Array(HN * HN); for (let i = 0; i < h.length; i++) h[i] = T.DataUtils.toHalfFloat(HG[i]); const t = new T.DataTexture(h, HN, HN, T.RedFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 2; t.needsUpdate = true; U.uH.value = t; }
  plant();
  // 分布図：R＝踏み跡、G＝草の青さ、B＝草の丈、A＝木もれ日
  const N = 1024, k = REG.s / N, D = new Float32Array(N * N).fill(9), box = (x0, x1, z0, z1, fn) => { for (let j = Math.max(0, ((z0 - REG.z) / k) | 0); j <= Math.min(N - 1, ((z1 - REG.z) / k) | 0); j++) for (let i = Math.max(0, ((x0 - REG.x) / k) | 0); i <= Math.min(N - 1, ((x1 - REG.x) / k) | 0); i++) fn(REG.x + (i + .5) * k, REG.z + (j + .5) * k, j * N + i); };
  for (const P of PATHS) for (let s = 1; s < P.pts.length; s++) { const a = P.pts[s - 1], b = P.pts[s], q = 5, A = [a.x, a.z], B = [b.x, b.z]; box(Math.min(a.x, b.x) - q, Math.max(a.x, b.x) + q, Math.min(a.z, b.z) - q, Math.max(a.z, b.z) + q, (x, z, c) => { const d = segD(x, z, A, B) - P.w; if (d < D[c]) D[c] = d; }); }
  const SH = new Float32Array(N * N), shade = (x, z, Y, R) => { const cx = x - SUN.x / SUN.y * Y, cz = z - SUN.z / SUN.y * Y, q = R * 1.3; box(cx - q, cx + q, cz - q, cz + q, (X, Z, c) => { SH[c] = Math.max(SH[c], ss(q, q * .45, Math.hypot(X - cx, Z - cz))); }); };
  for (const [x, z, s] of TREES) shade(x, z, 2.1 * s, 1.9 * s); shade(HERO.x, HERO.z, 3.9, 3.4); shade(-1.0, -4.9, 3.0, 2.4); shade(.7, -3.4, 2.6, 1.5);
  const S = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = j * N + i, x = REG.x + (i + .5) * k, z = REG.z + (j + .5) * k, d = D[c], n = vn(x * .35, z * .35), hi = vn(x / 7 + 2, z / 7), st = slope(x, z, .5);
    const nearK = ss(7, 3, Math.hypot(x + .2, z + 3)), lush = Math.max(ss(1.5, .1, d) * (.35 + .5 * n), .85 * ss(.52, .78, hi), .55 * SH[c] * n, nearK * .7, ss(1.3, .3, Math.abs(x - wallX(z))) * (z < 15 && z > -9 ? .6 : 0));
    const gr = d < -.10 ? 0 : (.30 + .34 * vn(x * .45, z * .45) + .30 * ss(.1, 1.2, d) * vn(x * 1.7 + 5, z * 1.7)) * ss(1.0, .55, st) * (d < .12 ? .55 : 1);
    S[c * 4] = ss(.45, -.40, d) * 255; S[c * 4 + 1] = Math.min(1, lush) * 255; S[c * 4 + 2] = Math.min(1, gr) * 255; S[c * 4 + 3] = SH[c] * .62 * 255; }
  const t = new T.DataTexture(S, N, N, T.RGBAFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; U.uSplat.value = t;
  const ix = (x, z) => { const i = Math.floor((x - REG.x) / k), j = Math.floor((z - REG.z) / k); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
  return { at: (x, z) => { const c = ix(x, z); return c < 0 ? [0, 0, 0, 0] : S.subarray(c * 4, c * 4 + 4); }, dist: (x, z) => { const c = ix(x, z); return c < 0 ? 9 : D[c]; } };
}
const GROUND = (far) => `{
    vec2 w = vWP.xz, u = spUv(w); float dist = length(vWP - cameraPosition), inr = step(0.,u.x)*step(0.,u.y)*step(u.x,1.)*step(u.y,1.); vec4 sp = texture2D(uSplat, u)*inr; vec3 n0 = texture2D(uNoise, w/61.).rgb, n1 = texture2D(uNoise, w/6.3).rgb, n2 = texture2D(uNoise, w.yx/1.45).rgb, nf = texture2D(uNoise, w/420.).rgb; float up = normalize(vWN).y;
    float lu = mix(smoothstep(.42,.72,n0.g*.6 + n1.r*.4), sp.g, inr); vec3 c = mix(C3(.86,.74,.47), C3(.62,.66,.34), lu); c *= .80 + .22*n1.g + .16*n2.r; c = mix(c, C3(.90,.83,.68), smoothstep(.62,.9,n1.b*.5 + n2.g*.5)*.55*inr); // 乾いた草と白い土
    float fo = smoothstep(150., 420., length(w)); vec3 g = mix(C3(.56,.63,.35), C3(.78,.76,.47), smoothstep(.42,.66,nf.r*.6 + n0.r*.4)); g = mix(g, C3(.30,.42,.23), smoothstep(.50,.62,nf.g*.45 + n0.b*.35 + texture2D(uNoise, w/150.).b*.20)*.9); c = mix(c, g, fo);
    float tr = smoothstep(.35,.65, sp.r + (n1.g - .5)*.3 + (n2.g - .5)*.3); vec3 so = mix(C3(.70,.60,.45), C3(.84,.75,.60), n2.r)*(.86 + .2*n1.r); so = mix(so, C3(.52,.55,.27), smoothstep(.45,.70,n2.b*.6 + n1.r*.4)*.7); c = mix(c, so, tr);
    vec3 b3 = pow(abs(normalize(vWN)), vec3(4.)); b3 /= b3.x + b3.y + b3.z; vec3 q = vWP/${far ? '38.' : '6.'}; vec3 rk = texture2D(uLime, q.zy).rgb*b3.x + texture2D(uLime, q.xz).rgb*b3.y + texture2D(uLime, q.xy).rgb*b3.z; rk *= vec3(1.08,1.05,1.02);
    float st = smoothstep(${far ? '.90,.80' : '.86,.74'}, up + (n1.g - .5)*.10 + (n0.b - .5)*.10); c = mix(c, rk, st*(1. - tr));
    ${far ? `c = mix(c, C3(.62,.78,.92), smoothstep(-103.5,-105., vWP.y));` : ''} diffuseColor.rgb = c; }`;
export function landMesh(scene, tx, lite) {
  const m = (far) => patch(new T.MeshLambertMaterial(), { uniforms: { uLime: { value: tx.lime } }, fpars: 'uniform sampler2D uLime;', wrap: .16, map: GROUND(far) });
  const cap = (v, g, a, b) => Math.min(g * 1.10, v > a && v < b ? (lite ? 2.3 : 1.35) : 14), axis = (a, b, lo, hi, s, A, B) => { const o = []; for (let v = a; v <= b + 1e-6; v += s) o.push(v); let g = s, v = b; while (v < hi) { g = cap(v, g, A, B); v += g; o.push(v); } g = s; v = a; while (v > lo) { g = cap(v, g, A, B); v -= g; o.unshift(v); } return o; };
  const q = lite ? .75 : .42, X = axis(-10, 12, -430, 430, q, -90, 150), Z = axis(-24, 14, -430, 330, q, -190, 50), nx = X.length, nz = Z.length, p = new Float32Array(nx * nz * 3), ix = []; let o = 0;
  for (const z of Z) for (const x of X) { p[o++] = x; p[o++] = hAt(x, z); p[o++] = z; }
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const me = new T.Mesh(g, m(false)); me.receiveShadow = true; scene.add(me); }
  // 谷と遠い山なみ：原点からの同心円。原画の向きだけ細かく
  const Rn = lite ? 60 : 104, A = []; for (let a = -Math.PI; a < Math.PI - 1e-6; a += (a > -.75 && a < .3 ? .0052 : .022) * (lite ? 1.7 : 1)) A.push(a); A.push(Math.PI); const na = A.length, P = [], I = [];
  for (let j = 0; j <= Rn; j++) { const r = 372 * Math.pow(9000 / 372, j / Rn); for (const a of A) { const x = Math.sin(a) * r, z = -Math.cos(a) * r; P.push(x, Math.max(-104.8, raw(x, z)) - (r < 430 ? 3 : 0), z); } }
  for (let j = 0; j < Rn; j++) for (let i = 0; i < na - 1; i++) { const a = j * na + i, b = a + na; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); scene.add(new T.Mesh(g, m(true)));
}
