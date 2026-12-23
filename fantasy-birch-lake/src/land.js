// 大地：湖の輪郭、岸と湖底、道、石橋の路面、白樺の植わる場所、遠い山
import * as T from 'three';
import { REG, WATER, SUN, U, patch } from './mats.js';
import { rngOf } from './kit.js';
export const EYE = 1.6; export { WATER };
// 石橋：A（手前の岸）→B（向こう岸）。s は A からの距離、路面は中央が高い
export const BR = (() => { const A = [7, -21.6], B = [-12, -30.2], L = Math.hypot(B[0] - A[0], B[1] - A[1]), d = [(B[0] - A[0]) / L, (B[1] - A[1]) / L]; return { A, B, L, d, yaw: Math.atan2(-d[1], d[0]), half: 1.22, ext: 1.7, y: (s) => { const t = Math.min(1, Math.abs(2 * s / L - 1)); return -1.15 + .85 * (1 - t * t); }, at: (x, z) => { const X = x - A[0], Z = z - A[1]; return [X * d[0] + Z * d[1], X * d[1] - Z * d[0]]; } }; })();
// 道（x, z, 高さ）：南口→湖畔→石橋の手前／橋の向こう→白樺林→北西口／橋の手前→東岸→東口
const SOUTH = [[-1.5, 56, 2.0], [-1, 47, 1.8], [2.8, 36, 1.4], [4.6, 26, 1.0], [3.0, 14, .45], [.8, 5, .08], [.4, 0, 0], [1.5, -5, -.12], [4.4, -10, -.5], [8.0, -13.8, -.92], [10.6, -17.2, -1.14], [10.4, -19.7, -1.17], [8.7, -20.9, -1.15], [6.2, -22, -1.1]];
const WEST = [[-11.4, -29.9, -1.1], [-14.2, -31.4, -1.12], [-18.2, -35.2, -1.0], [-23.6, -43.4, -.75], [-27.6, -54, -.6], [-32.6, -68, -.3], [-41, -84, .4], [-55, -98, 1.2], [-71, -109, 2.0], [-84, -120, 2.5], [-93, -129, 2.8]];
const EAST = [[10.7, -17.8, -1.15], [13.6, -19.4, -1.0], [18, -21.6, -.8], [28, -28.6, -.7], [43, -35.6, -.5], [60, -41, .1], [78, -49.5, .9], [92, -58, 1.6]];
const spline = (P, n) => new T.CatmullRomCurve3(P.map(p => new T.Vector3(p[0], p[2], p[1])), false, 'centripetal').getSpacedPoints(n);
export const PATHS = [{ pts: spline(SOUTH, 180), w: .98 }, { pts: spline(WEST, 230), w: .92 }, { pts: spline(EAST, 170), w: .80 }, { pts: Array.from({ length: 43 }, (_, i) => { const s = BR.L * i / 42; return new T.Vector3(BR.A[0] + BR.d[0] * s, BR.y(s), BR.A[1] + BR.d[1] * s); }), w: 1, bridge: 1 }];
// 湖の岸（時計まわり）と、橋の下から西へ流れ出る川
const SHORE = [[7.7, -23.6], [12, -27.6], [20, -32.4], [31, -37.6], [48, -44.6], [72, -53], [108, -70], [150, -96], [188, -140], [204, -200], [180, -262], [130, -306], [62, -332], [-10, -344], [-78, -322], [-122, -272], [-128, -215], [-104, -165], [-72, -128], [-49, -103], [-34.6, -82], [-26.6, -66], [-21.6, -53], [-17.6, -44], [-13.6, -36], [-12.2, -32.3], [-12.9, -28.4], [-17.5, -26.6], [-25, -25.4], [-29, -21.5], [-24, -16.6], [-14, -12.6], [-7.2, -9.2], [-1.6, -8.4], [2.2, -10.8], [5.0, -14.8], [6.5, -19.2]];
const RIV = [[-20, -21], [-40, -18.4], [-62, -25], [-86, -17], [-122, -22], [-210, -6], [-420, -40]];
const poly = (() => { const c = new T.CatmullRomCurve3(SHORE.map(([x, z]) => new T.Vector3(x, 0, z)), true, 'centripetal'), o = []; for (let i = 0; i < SHORE.length; i++) for (let k = 0; k < 5; k++) { const p = c.getPoint((i + k / 5) / SHORE.length); o.push([p.x, p.z]); } return o; })();
export const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
export function shoreD(x, z) { // 岸までの距離。陸が正、水が負
  let m = 1e9, ins = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[j], b = poly[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))), X = x - a[0] - dx * t, Z = z - a[1] - dz * t, d = X * X + Z * Z; if (d < m) m = d; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) ins = !ins; }
  let s = Math.sqrt(m) * (ins ? -1 : 1); if (x < 0 && z > -60) { let r = 1e9; for (let i = 1; i < RIV.length; i++) r = Math.min(r, segD(x, z, RIV[i - 1], RIV[i])); s = Math.min(s, r - 4.4); }
  return s + (vn(x * .55, z * .55) - .5) * .9 + (vn(x * 1.7 + 4, z * 1.7) - .5) * .3;
}
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export function pathNear(x, z) { let m = 1e9, y = 0; for (const P of PATHS) if (!P.bridge) for (const p of P.pts) { const X = p.x - x, Z = p.z - z, d = X * X + Z * Z; if (d < m) { m = d; y = p.y; } } return [Math.sqrt(m), y]; }
function raw(x, z, s = shoreD(x, z)) {
  if (s < 0) { const d = -s; return WATER - .12 * ss(0, .5, d) - .155 * Math.min(d, 7) - ss(8, 40, d) * 5 + (vn(x * .6, z * .6) - .5) * .26 * ss(.5, 3, d); }
  let h = WATER + .26 * ss(0, 1.5, s) + .85 * ss(.8, 9, s) + .028 * Math.min(s, 60) + (vn(x / 9, z / 9) - .5) * .8 * ss(3, 12, s) + (vn(x / 38 + 3, z / 38) - .5) * 5 * ss(16, 60, s) + ss(60, 260, s) * (8 + vn(x / 90, z / 90 + 7) * 30);
  if (s < 90) { const [d, y] = pathNear(x, z); h += (y - h) * ss(7.5, 1.3, d) * ss(-.2, 1.5 + 2.3 * ss(3, 7, Math.min(Math.hypot(x - BR.A[0], z - BR.A[1]), Math.hypot(x - BR.B[0], z - BR.B[1]))), s); } return h;
}
const HN = 420, HG = new Float32Array(HN * HN), SG = new Float32Array(HN * HN);
const bil = (G, x, z) => { const u = Math.max(0, Math.min(HN - 1.001, (x - REG.x) / REG.s * HN - .5)), v = Math.max(0, Math.min(HN - 1.001, (z - REG.z) / REG.s * HN - .5)), i = u | 0, j = v | 0, f = u - i, g = v - j, q = j * HN + i; return (G[q] * (1 - f) + G[q + 1] * f) * (1 - g) + (G[q + HN] * (1 - f) + G[q + HN + 1] * f) * g; };
const inReg = (x, z) => x > REG.x + .5 && z > REG.z + .5 && x < REG.x + REG.s - .5 && z < REG.z + REG.s - .5;
export const hAt = (x, z) => inReg(x, z) ? bil(HG, x, z) : raw(x, z);
export const sAt = (x, z) => inReg(x, z) ? bil(SG, x, z) : shoreD(x, z);
export const onBridge = (x, z, m = 0) => { const [s, c] = BR.at(x, z); return s > -BR.ext + .2 && s < BR.L + BR.ext - .2 && Math.abs(c) < BR.half + m; };
export const groundAt = (x, z) => { const h = hAt(x, z); if (!onBridge(x, z)) return h; const s = BR.at(x, z)[0]; return Math.max(h, BR.y(s) + .03); };

// 白樺：手前の額縁は手で置き、残りは岸と道をよけて散らす  [x, z, 高さ, 樹冠の半径, 道からの近さ, 種]
export const TREES = [], SPRUCE = [];
function plant() {
  const r = rngOf(71), D = (x, z) => pathNear(x, z)[0];
  for (const t of [[-3.55, -5.1, 10.5, 2.5], [-4.7, -7.0, 11.5, 2.7], [-6.6, -5.6, 10, 2.5], [-8.9, -7.6, 11, 2.6], [5.0, -7.2, 10.5, 2.5], [6.9, -9.0, 11.5, 2.7], [8.9, -8.2, 10, 2.5], [13.2, -14.6, 11, 2.7], [13.4, -23.2, 10.5, 2.5], [17.4, -26.4, 11.5, 2.7], [-15.6, -28.9, 10.5, 2.5], [-18.6, -30.6, 11.5, 2.6], [-16.4, -38.6, 11, 2.5], [-3.6, 5.6, 11, 2.6], [5.2, 2.2, 10.5, 2.6], [-20.8, -49.0, 11, 2.5]]) TREES.push([...t, 0]);
  const free = (x, z, q) => TREES.every(t => Math.hypot(t[0] - x, t[1] - z) > q) && SPRUCE.every(t => Math.hypot(t[0] - x, t[1] - z) > q);
  for (let i = 0; i < 9000 && TREES.length < 210; i++) { const x = -88 + r() * 178, z = -140 + r() * 196, s = sAt(x, z); if (s < 2.4) continue; const d = D(x, z); if (d < 2.0 || d > 34) continue; const a = Math.atan2(x, -z) * 57.3, q = Math.hypot(x, z); if (q < 21 && a > -31 && a < 33) continue; if (r() > ss(.30, .62, vn(x / 13 + 3, z / 13 + 8)) * (d < 12 ? 1 : .55)) continue; if (!free(x, z, d < 9 ? 2.5 : 3.6)) continue; if (d > 15 && r() < .55) SPRUCE.push([x, z, 9 + r() * 7]); else TREES.push([x, z, 8.5 + r() * 4.5, 2.1 + r() * .9, d]); }
}
export function buildLand(lite) {
  for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) { const x = REG.x + (i + .5) / HN * REG.s, z = REG.z + (j + .5) / HN * REG.s, s = shoreD(x, z); SG[j * HN + i] = s; HG[j * HN + i] = raw(x, z, s); }
  { const h = new Uint16Array(HN * HN); for (let i = 0; i < h.length; i++) h[i] = T.DataUtils.toHalfFloat(HG[i]); const t = new T.DataTexture(h, HN, HN, T.RedFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; U.uH.value = t; }
  plant();
  // 分布図：R＝道、G＝岸の小石、B＝草の丈、A＝木もれ日
  const N = 1024, k = REG.s / N, D = new Float32Array(N * N).fill(9), box = (x0, x1, z0, z1, fn) => { for (let j = Math.max(0, ((z0 - REG.z) / k) | 0); j <= Math.min(N - 1, ((z1 - REG.z) / k) | 0); j++) for (let i = Math.max(0, ((x0 - REG.x) / k) | 0); i <= Math.min(N - 1, ((x1 - REG.x) / k) | 0); i++) fn(REG.x + (i + .5) * k, REG.z + (j + .5) * k, j * N + i); };
  for (const P of PATHS) if (!P.bridge) for (let s = 1; s < P.pts.length; s++) { const a = P.pts[s - 1], b = P.pts[s], q = 5, A = [a.x, a.z], B = [b.x, b.z]; box(Math.min(a.x, b.x) - q, Math.max(a.x, b.x) + q, Math.min(a.z, b.z) - q, Math.max(a.z, b.z) + q, (x, z, c) => { const d = segD(x, z, A, B) - P.w; if (d < D[c]) D[c] = d; }); }
  const SH = new Float32Array(N * N); for (const [x, z, h, R] of TREES) { const H = hAt(x, z) + h * .62, cx = x - SUN.x / SUN.y * H, cz = z - SUN.z / SUN.y * H, q = R * 1.5; box(cx - q, cx + q, cz - q, cz + q, (X, Z, c) => { SH[c] = Math.max(SH[c], ss(q, q * .35, Math.hypot(X - cx, Z - cz))); }); }
  const S = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = j * N + i, x = REG.x + (i + .5) * k, z = REG.z + (j + .5) * k, d = D[c], s = sAt(x, z), n = vn(x * .9, z * .9);
    const gr = d < -.12 || s < .55 ? 0 : (.30 + .34 * vn(x * .45, z * .45) + .26 * ss(.15, 1.2, d) * vn(x * 1.7 + 5, z * 1.7) + .34 * ss(.6, 1.6, s) * ss(4.6, 2.4, s) * vn(x * .4 + 7, z * .4)) * ss(.55, 1.3, s + (n - .5) * .8);
    S[c * 4] = ss(.55, -.55, d) * 255; S[c * 4 + 1] = ss(2.3, .7, s + (n - .5) * 1.8) * 255; S[c * 4 + 2] = Math.min(1, gr) * 255; S[c * 4 + 3] = SH[c] * .60 * 255; }
  const t = new T.DataTexture(S, N, N, T.RGBAFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; U.uSplat.value = t;
  const ix = (x, z) => { const i = Math.floor((x - REG.x) / k), j = Math.floor((z - REG.z) / k); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
  return { at: (x, z) => { const c = ix(x, z); return c < 0 ? [0, 0, 0, 0] : S.subarray(c * 4, c * 4 + 4); }, dist: (x, z) => { const c = ix(x, z); return c < 0 ? 9 : D[c]; } };
}
export function landMesh(scene, tx, lite) {
  const cap = (v, g) => Math.min(g * 1.10, v > -108 && v < 104 ? (lite ? 2.2 : 1.5) : 22); // 歩く範囲は細かく、外は粗く
  const axis = (a, b, lo, hi, s) => { const o = []; for (let v = a; v <= b + 1e-6; v += s) o.push(v); let g = s, v = b; while (v < hi) { g = cap(v, g); v += g; o.push(v); } g = s; v = a; while (v > lo) { g = cap(v < -108 && v > -152 && lo < -700 ? 0 : v, g); v -= g; o.unshift(v); } return o; };
  const q = lite ? 1.1 : .68, X = axis(-36, 32, -700, 700, q), Z = axis(-62, 14, -760, 620, q), nx = X.length, nz = Z.length, p = new Float32Array(nx * nz * 3), ix = new Uint32Array((nx - 1) * (nz - 1) * 6);
  let o = 0; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { p[o++] = X[i]; p[o++] = hAt(X[i], Z[j]); p[o++] = Z[j]; }
  o = 0; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx; ix[o++] = a; ix[o++] = b; ix[o++] = a + 1; ix[o++] = a + 1; ix[o++] = b; ix[o++] = b + 1; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex(new T.BufferAttribute(ix, 1)); g.computeVertexNormals();
  const m = patch(new T.MeshLambertMaterial(), { uniforms: { uDirt: { value: tx.dirt }, uDirtN: { value: tx.dirt_n }, uPeb: { value: tx.pebble }, uPebN: { value: tx.pebble_n } }, fpars: 'uniform sampler2D uDirt, uDirtN, uPeb, uPebN; float gP, gG;', wrap: .16, map: `{
    vec2 w = vWP.xz, u = spUv(w); float dist = length(vWP - cameraPosition), inr = step(0.,u.x)*step(0.,u.y)*step(u.x,1.)*step(u.y,1.); vec4 sp = texture2D(uSplat, u)*inr; vec3 n0 = texture2D(uNoise, w/61.).rgb, n1 = texture2D(uNoise, w/6.3).rgb, n2 = texture2D(uNoise, w.yx/1.45).rgb;
    float fo = smoothstep(60., 130., length(w)); vec3 c = mix(C3(.46,.60,.26), C3(.36,.50,.22), fo); c *= .74 + .30*n0.g + .24*n1.g; c = mix(c, c*vec3(1.30,1.10,.80), smoothstep(.55,.9,n0.r)*.6); c = mix(c, c*vec3(.74,.90,.70), smoothstep(.6,.95,n1.r)*.6);
    float nearK = 1. - smoothstep(26., 74., dist); c = mix(c, C3(.31,.43,.17), sp.b*nearK*.7); c = mix(c, C3(.56,.50,.27)*(.75 + .45*n2.g), smoothstep(.62,.95,n2.r*.5 + n1.b*.5 + sp.a*.35)*nearK*.40*(1.-fo));
    float dep = ${WATER.toFixed(2)} - vWP.y, e = sp.r + (n1.g - .5)*.22 + (n2.g - .5)*.26; gP = smoothstep(.44,.60,e)*step(dep,.05); gG = max(smoothstep(.40,.62, sp.g + (n2.g - .5)*.5), smoothstep(-.22,-.06, dep + (n1.g - .5)*.1)); gP *= 1. - gG*smoothstep(-.3,0.,dep);
    vec3 d = texture2D(uDirt, w/4.).rgb, d2 = texture2D(uDirt, mat2(.77,.64,-.64,.77)*w/9.1).rgb; d = mix(d, d2, .32)*(.93 + .20*n1.r); d = mix(d, C3(.60,.50,.33), .30*smoothstep(.80,.50,e)); d = mix(vec3(dot(d, vec3(.33))), d, .72)*vec3(1.10,1.08,.98);
    vec3 b = texture2D(uPeb, w/2.4).rgb, b2 = texture2D(uPeb, mat2(.8,.6,-.6,.8)*w/6.7 + .3).rgb; b = mix(b, b2, .38 + .3*smoothstep(8.,30.,dist))*(.86 + .26*n1.r); b = mix(b, C3(.80,.75,.62), .22*n0.g);
    b *= mix(1., .74, smoothstep(-.10,.0,dep)); // 水ぎわの濡れ色
    c *= vec3(.80,.76,.72); c *= 1. - .25*smoothstep(.12,.44,e)*(1. - gP)*step(dist,60.); c = mix(c, b, gG); c = mix(c, d, gP);
    if (dep > 0.) { float a1 = texture2D(uNoise, w/2.9 + vec2(uT*.021,uT*.013)).r, a2 = texture2D(uNoise, w.yx/2.3 - vec2(uT*.017,-uT*.019)).r; float ca = pow(1. - min(1., abs(a1 - a2)*2.6), 7.); c = mix(c, c*vec3(.86,.92,.74), smoothstep(.45,.8,n0.r)*.5); c *= 1. + ca*1.1*smoothstep(.02,.25,dep)*exp(-dep*.7)*(1. - smoothstep(10.,34.,dist)); }
    diffuseColor.rgb = c; }`, nrm: `{ float k = 1. - smoothstep(9., 34., length(vOff)); vec2 t = (texture2D(uDirtN, vWP.xz/4.).xy*2. - 1.)*gP*.95 + (texture2D(uPebN, vWP.xz/2.4).xy*2. - 1.)*gG*1.1*(1. - gP); normal = normalize(normal + (viewMatrix*vec4(t.x, 0., -t.y, 0.)).xyz*k); }` });
  const me = new T.Mesh(g, m); me.receiveShadow = true; scene.add(me); hills(scene, lite);
}
function hills(scene, lite) { // 混交林の丘と、その奥の青い山なみ
  const A = lite ? 300 : 560, R = lite ? 34 : 60, p = [], ix = [], c = [], col = new T.Color(), f1 = new T.Color('#4c7440'), f2 = new T.Color('#7d9c4c'), f3 = new T.Color('#9b9a96'), f4 = new T.Color('#e4e6ea');
  const fb = (x, z) => vn(x, z) * .52 + vn(x * 2.1 + 7, z * 2.1) * .27 + vn(x * 4.3, z * 4.3 + 3) * .14 + vn(x * 9.1, z * 9.1) * .07, rid = (x, z) => 1 - Math.abs(fb(x, z) * 2 - 1), pk = (a, b, w) => Math.exp(-(((a - b) / w) ** 2));
  for (let j = 0; j <= R; j++) { const u = j / R, r = 400 + 2900 * Math.pow(u, 1.3); for (let i = 0; i <= A; i++) { const a0 = i / A * Math.PI * 2, x = Math.sin(a0) * r, z = -Math.cos(a0) * r, a = a0 > Math.PI ? a0 - 2 * Math.PI : a0;
    const side = .62 + .62 * pk(a, -.16, .20) + .34 * pk(a, .20, .13) + .42 * pk(a, .62, .22) + .30 * pk(a, -.72, .25) + .3 * pk(Math.abs(a), 2.4, .7); // 左寄りに主峰、右へ低くつづく
    const n1 = fb(x / 250 + 3, z / 250), n2 = rid(x / 560 + 4, z / 560 + 2), n3 = rid(x / 230 + 9, z / 230); let h = -8 + ss(420, 760, r) * (22 + 74 * n1 * n1 * 1.6) * (1 - .35 * ss(900, 1300, r)) + ss(1200, 2500, r) * (330 * n2 * n2 + 120 * n3 * n3) * side;
    h += ss(430, 700, r) * (vn(x / 22, z / 22) - .5) * 9 * ss(1700, 1000, r); if (j === 0) h = -30; p.push(x, h, z); const hi = ss(150, 300, h + (vn(x / 70, z / 70) - .5) * 120); col.lerpColors(f1, f2, ss(.45, .75, fb(x / 120, z / 120)) * .75).lerp(f3, hi).lerp(f4, ss(300, 440, h + (vn(x / 60, z / 60) - .5) * 160) * .75); c.push(col.r, col.g, col.b); } }
  for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
  scene.add(new T.Mesh(g, patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { wrap: .16, map: `{ vec2 w = vWP.xz; float a = texture2D(uNoise, w/210.).g, b = texture2D(uNoise, vec2(w.x + w.y*.4, vWP.y*1.6 + w.y*.3)/62.).b, k = 1. - smoothstep(120., 260., vWP.y); diffuseColor.rgb = vColor*mix(.82 + .3*a, .30 + .60*a + .75*b, k); }` })));
}
