// 大地：石積みの岸、川、荷揚げの坂、浅瀬の渡り、対岸の草地、遠い丘。高さは全部この式から決まる
import * as T from 'three';
import { REG, FAR, WATER, U, patch } from './mats.js';
export { WATER };
export const EYE = 1.7, CAM = { f: 1150, h: 425, cx: 836 }; // 原画から読んだ焦点・地平線（1672×941）
export const img = (px, py, d) => new T.Vector3((px - CAM.cx) / CAM.f * d, EYE + (CAM.h - py) / CAM.f * d, -d); // 原画の点＋奥行き→世界
export const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };

// ── 川：両岸の x を z の関数で持つ（z は大きい順）──
const table = (P) => { const Q = [...P].sort((a, b) => a[0] - b[0]), n = Q.length, m = Q.map((_, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); }); return (z) => { if (z <= Q[0][0]) return Q[0][1]; if (z >= Q[n - 1][0]) return Q[n - 1][1]; let i = 1; while (Q[i][0] < z) i++; const a = Q[i - 1], b = Q[i], h = b[0] - a[0], t = (z - a[0]) / h, t2 = t * t, t3 = t2 * t; return a[1] * (2 * t3 - 3 * t2 + 1) + m[i - 1] * h * (t3 - 2 * t2 + t) + b[1] * (3 * t2 - 2 * t3) + m[i] * h * (t3 - t2); }; };
export const xW = table([[400, -30], [200, -6], [120, 3], [60, 8.6], [30, 10], [10, 8.2], [3, 6.4], [0, 5.3], [-1.6, 4.4], [-3.9, 2.9], [-6.2, 1.6], [-7.6, 1.12], [-9, .95], [-12, 1.2], [-16, 2.3], [-21, 3.8], [-27, 5.3], [-34, 6.4], [-40, 7], [-46, 7.4], [-54, 8], [-62, 9], [-75, 11], [-100, 15], [-150, 21], [-207, 30], [-300, 56], [-420, 64], [-600, 10], [-900, -160]]);
export const xE = table([[400, 60], [200, 48], [120, 45], [60, 42], [30, 39], [0, 35.5], [-30, 32.6], [-56, 31.4], [-63, 31.2], [-75, 32], [-100, 35], [-155, 43], [-207, 57], [-300, 88], [-420, 98], [-600, 44], [-900, -120]]);
export const FORD = [[10.4, -62.2], [14, -63], [19, -63.6], [24, -63.4], [28.6, -62.8], [32.4, -61.6]]; // 平たい石を並べた渡り
export const fordD = (x, z) => { let m = 1e9; for (let i = 1; i < FORD.length; i++) m = Math.min(m, segD(x, z, FORD[i - 1], FORD[i])); return m; };
const quay = (z) => ss(-57, -45, z) * ss(60, 50, z); // 1＝石積みの岸、0＝自然の岸
export const MILL = { x: 224, z: -330 }, CASTLE = { x: 292, z: -760 };
function hills(x, z) { // 遠くの丘。原画の稜線の位置に置く
  const g = (cx, cz, h, r0, r1, k = 1) => h * ss(r1, r0, Math.hypot((x - cx) * k, z - cz)); const n = (vn(x / 70 + 9, z / 70) - .5) * 2, n2 = (vn(x / 23, z / 23 + 5) - .5) * 2;
  let h = 0; h = Math.max(h, g(MILL.x + 20, MILL.z, 47, 14, 215)); h = Math.max(h, g(CASTLE.x, CASTLE.z, 105, 70, 330, .74)); h = Math.max(h, g(470, -190, 58, 20, 260)); h = Math.max(h, g(300, 160, 40, 10, 210)); h = Math.max(h, g(-30, -350, 30, 8, 110)); h = Math.max(h, g(-190, -170, 44, 20, 165)); h = Math.max(h, g(-170, 110, 36, 20, 140)); h = Math.max(h, g(-160, -560, 80, 30, 300)); h = Math.max(h, g(70, -930, 60, 30, 330)); h = Math.max(h, g(700, -700, 90, 40, 380)); h = Math.max(h, g(0, 420, 40, 40, 240));
  return h + (n * 5 + n2 * 1.6) * ss(4, 30, h) ;
}
export function raw(x, z) {
  const w = xW(z), e = xE(z), q = quay(z), sW = w - x, sE = x - e; let h;
  if (sW > 0) { // 西岸：石畳の岸と、その奥の庭・丘
    const back = .085 * Math.max(0, -x - 15) * ss(-15, -40, x) * 1.0 + (vn(x / 14, z / 14) - .5) * .5 * ss(-13, -20, x), nat = Math.min(WATER + .02 + .20 * ss(0, 1.4, sW) + .078 * sW, .0) + (vn(x / 5, z / 5) - .5) * .12 * ss(3, 7, sW);
    h = nat + (0 - nat) * q + back; if (q > .02) { const bed = WATER - 1.2; h += (bed - h) * q * ss(.62, .40, sW); }
  } else if (sE > 0) h = WATER - .10 + .62 * ss(0, 2.2, sE) + .034 * Math.min(sE, 60) + (vn(x / 8, z / 8 + 3) - .5) * .5 * ss(2, 9, sE) + (vn(x / 30, z / 30) - .5) * 2.2 * ss(14, 50, sE);
  else { const a = -sW, b = -sE, dq = 1.2 * q + (1 - q) * Math.min(1.1, .02 + .14 * a), d = Math.min(dq, .10 + .16 * b, 1.35), f = ss(6.5, 2.5, Math.abs(z + 63)); h = WATER - (d + (Math.min(d, .13) - d) * f) - (vn(x * .7, z * .7) - .5) * .10 * (1 - f * .6);
    const rd = Math.hypot((x - 4.9) / 2.6, (z + 3.6) / 3.4); h += (WATER - .10 - h) * ss(1, .45, rd); } // 石垣の下の葦の浅場
  const far = Math.max(sW, sE); if (far > 24) h += hills(x, z) * ss(24, 110, far) * (sW > 0 ? ss(-26, -95, x) : 1);
  return h;
}
let HN = 560, HG = null; // 高さの地図（約0.32m間隔）
export function hAt(x, z) { const u = (x - REG.x) / REG.s * HN - .5, v = (z - REG.z) / REG.s * HN - .5; if (!HG || u < 0 || v < 0 || u >= HN - 1 || v >= HN - 1) return raw(x, z); const i = u | 0, j = v | 0, f = u - i, g = v - j, q = j * HN + i; return (HG[q] * (1 - f) + HG[q + 1] * f) * (1 - g) + (HG[q + HN] * (1 - f) + HG[q + HN + 1] * f) * g; }

// ── 桟橋（x0, x1, z0, z1, 上面の高さ）と、足を置ける高さ ──
export const DOCKS = [[.1, 5.1, -14.4, -11.5, -.12], [3.2, 9.0, -26.9, -24.7, -.12], [8.4, 13.6, 20.2, 22.3, -.12]];
export const onDeck = (x, z, m = 0) => DOCKS.find(d => x > d[0] - .9 - m && x < d[1] + m && z > d[2] - m && z < d[3] + m) || (x > 9.6 && x < 33 && fordD(x, z) < .85 + m ? FORD : null);
export function groundAt(x, z) { const d = onDeck(x, z), h = hAt(x, z); if (!d) return Math.max(h, q0(x, z) ? 0 : -99); return d === FORD ? Math.max(h, WATER + .09) : (xW(z) - x > .9 ? 0 : d[4]); }
const q0 = (x, z) => z > -44 && z < 48 && xW(z) - x < 1.2 && xW(z) - x > -.1; // 縁石の上

// ── 道（x, z）。高さは地面に従う ──
const MAIN = [[5.0, 64], [5.4, 46], [6.0, 32], [4.6, 18], [2.4, 7], [0, 0], [-.7, -5], [-1.1, -9], [-.75, -12.6], [.55, -15.6], [1.35, -18.5], [2.3, -22], [3.75, -26.6], [4.1, -33], [3.9, -40], [4.0, -47], [5.4, -54], [8.0, -59.6], FORD[0]];
const EAST = [FORD[0], ...FORD.slice(1), [36.6, -57.5], [39.6, -49], [40.8, -38], [40.2, -26], [39.6, -13], [42, -1], [49, 8], [60, 12.6], [74, 14]];
const WEST = [[3.9, -40], [.5, -41.3], [-5, -41.4], [-14, -43], [-24, -46], [-36, -48.6], [-47, -50], [-58, -51]];
const curve = (P) => new T.CatmullRomCurve3(P.map(p => new T.Vector3(p[0], 0, p[1])), false, 'centripetal');
export const PATHS = [{ pts: curve(MAIN).getSpacedPoints(230), w: 1.7 }, { pts: curve(EAST).getSpacedPoints(190), w: .85 }, { pts: curve(WEST).getSpacedPoints(120), w: 1.25 }];
export const TREE = [4.55, 1.15]; // 手前の大木

export function buildLand(lite) {
  if (lite) HN = 420; const G = new Float32Array(HN * HN); for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) G[j * HN + i] = raw(REG.x + (i + .5) / HN * REG.s, REG.z + (j + .5) / HN * REG.s); HG = G;
  { const h = new Uint16Array(HN * HN); for (let i = 0; i < h.length; i++) h[i] = T.DataUtils.toHalfFloat(HG[i]); const t = new T.DataTexture(h, HN, HN, T.RedFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; U.uH.value = t; }
  // 分布図：R＝石畳、G＝土と砂利、B＝草の丈、A＝木もれ日
  const N = 1024, k = REG.s / N, D = PATHS.map(() => new Float32Array(N * N).fill(9));
  PATHS.forEach((P, n) => { for (let s = 1; s < P.pts.length; s++) { const a = P.pts[s - 1], b = P.pts[s], q = 5, i0 = Math.max(0, ((Math.min(a.x, b.x) - q - REG.x) / k) | 0), i1 = Math.min(N - 1, ((Math.max(a.x, b.x) + q - REG.x) / k) | 0), j0 = Math.max(0, ((Math.min(a.z, b.z) - q - REG.z) / k) | 0), j1 = Math.min(N - 1, ((Math.max(a.z, b.z) + q - REG.z) / k) | 0), A = [a.x, a.z], B = [b.x, b.z]; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = segD(REG.x + (i + .5) * k, REG.z + (j + .5) * k, A, B) - P.w, c = j * N + i; if (d < D[n][c]) D[n][c] = d; } } });
  const S = new Uint8Array(N * N * 4), dist = (x, z) => { const i = Math.floor((x - REG.x) / k), j = Math.floor((z - REG.z) / k); return i < 0 || j < 0 || i >= N || j >= N ? 9 : Math.min(D[0][j * N + i], D[1][j * N + i], D[2][j * N + i]); };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = j * N + i, x = REG.x + (i + .5) * k, z = REG.z + (j + .5) * k, w = xW(z), sW = w - x, sE = x - xE(z);
    // 広場：建物の前から岸まで。南は道幅へすぼまり、北は荷揚げの坂へ続く
    const west = z > 26 ? 6.4 : z > 12 ? 6.4 + (26 - z) / 14 * 6 : z > -39.5 ? 14 : z > -46 ? 12 : 7.4, plaza = sW > -.2 && z < 52 ? ss(west + .5, west - .3, sW + (vn(x * .8, z * .8) - .5) * .8) * ss(-60.6, -59.4, z + (vn(x, z) - .5) * 1.2) * (x < -9 ? 0 : 1) : 0;
    const lane = ss(.35, -.35, D[2][c]) , pv = Math.max(plaza, lane, ss(.3, -.3, D[0][c]) * (sW > 0 ? 1 : 0) * ss(-60.6, -59.4, z));
    const shore = Math.max(ss(1.9, .4, sE + (vn(x * .6, z * .6) - .5) * 1.4) * (sE > -1 ? 1 : 0), sW > 0 && z < -46 ? ss(2.8, .5, sW + (vn(x * .6, z * .6) - .5) * 1.6) : 0), dirt = Math.max(ss(.35, -.35, D[1][c]) * (sE > -2 || sW > -2 ? 1 : 0), shore, sW < 0 && sE < 0 ? 1 : 0) * (1 - pv);
    let gr = sW < .2 && sE < 1 ? 0 : (.26 + .30 * vn(x * .5, z * .5) + .30 * vn(x * 1.7 + 5, z * 1.7)) * ss(.0, .7, Math.min(D[1][c], D[2][c])) * (1 - pv) * (1 - shore); if (sW > 0 && x < -9.0 && x > -14 && z > -39 && z < 16) gr *= .7;
    const da = Math.max(ss(1.1, .5, Math.hypot((x - 1.4) / 4.6, (z + 1.4) / 5.4)) * .74, ss(1, .3, Math.hypot((x - 1.8) / 5, (z - 16) / 5)) * .5, ss(1, .3, Math.hypot((x - 1.5) / 4.5, (z - 32) / 5)) * .5, ss(1, .4, Math.hypot((x + 4) / 2.6, (z + 41) / 3)) * .4);
    S[c * 4] = pv * 255; S[c * 4 + 1] = dirt * 255; S[c * 4 + 2] = Math.min(1, gr) * 255; S[c * 4 + 3] = da * 255;
  }
  const t = new T.DataTexture(S, N, N, T.RGBAFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; U.uSplat.value = t;
  const at = (x, z) => { const i = Math.floor((x - REG.x) / k), j = Math.floor((z - REG.z) / k); return i < 0 || j < 0 || i >= N || j >= N ? [0, 0, 0, 0] : S.subarray((j * N + i) * 4, (j * N + i) * 4 + 4); };
  return { at, dist };
}

function farMap() { // 遠くの草地と畑のつぎはぎ
  const N = 2048, k = FAR.s / N, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), px = (x) => (x - FAR.x) / k, pz = (z) => (z - FAR.z) / k;
  g.fillStyle = '#a4bd62'; g.fillRect(0, 0, N, N);
  const cols = ['#b4c96a', '#a2bf5c', '#c3cc72', '#94b454', '#d3cf80', '#a9c263', '#8fb052', '#b9c768', '#9dbb5a', '#c9c878'], cw = 104, ch = 70, P = (i, j) => [px(i * cw + (hash(i, j) - .5) * 56 + j * 18), pz(j * ch + (hash(i + 77, j) - .5) * 38 - i * 10)];
  g.lineJoin = 'round'; for (let j = -42; j < 22; j++) for (let i = -26; i < 30; i++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], h = hash(i + 5, j + 9); g.beginPath(); q.forEach((p, n) => g[n ? 'lineTo' : 'moveTo'](...p)); g.closePath(); g.fillStyle = cols[(h * 10) | 0]; g.fill(); if (hash(i + 31, j) < .6) { g.strokeStyle = '#7d9f4c'; g.lineWidth = 1.2 + hash(i, j + 3) * 2.4; g.stroke(); } }
  g.filter = 'blur(6px)'; g.fillStyle = '#a5be60'; g.fillRect(px(-170), pz(-330), 360 / k, 520 / k); g.filter = 'none';
  const line = (P, c, w) => { g.strokeStyle = c; g.lineWidth = w / k; g.beginPath(); P.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](px(x), pz(z))); g.stroke(); };
  line([[74, 14], [110, -20], [128, -70], [112, -120], [120, -190], [170, -260], [214, -322]], '#e6d6b2', 3); line([[128, -70], [220, -60], [380, -90]], '#e0cfa8', 2.6); line([[-58, -51], [-110, -60], [-200, -30]], '#dccba4', 2.6);
  const t = new T.CanvasTexture(cv); t.flipY = false; t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function landMesh(scene, tx, lite) {
  const axis = (a, b, lo, hi, s) => { const o = []; for (let v = a; v <= b + 1e-6; v += s) o.push(v); let g = s, v = b; while (v < hi) { g = Math.min(g * 1.10, 24); v += g; o.push(v); } g = s; v = a; while (v > lo) { g = Math.min(g * 1.10, 24); v -= g; o.unshift(v); } return o; };
  const q = lite ? .52 : .36, X = axis(-6, 46, -1500, 1500, q), Z = axis(-72, 30, -1500, 800, q * 1.15), nx = X.length, nz = Z.length, p = new Float32Array(nx * nz * 3), ix = new Uint32Array((nx - 1) * (nz - 1) * 6);
  let o = 0; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { p[o++] = X[i]; p[o++] = hAt(X[i], Z[j]); p[o++] = Z[j]; }
  o = 0; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx; ix[o++] = a; ix[o++] = b; ix[o++] = a + 1; ix[o++] = a + 1; ix[o++] = b; ix[o++] = b + 1; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex(new T.BufferAttribute(ix, 1)); g.computeVertexNormals();
  const map = farMap(), W = WATER.toFixed(2), m = patch(new T.MeshLambertMaterial(), { uniforms: { uMap: { value: map }, uPave: { value: tx.pave }, uPaveN: { value: tx.pave_n }, uRock: { value: tx.rock } }, fpars: 'uniform sampler2D uMap, uPave, uPaveN, uRock; float gP;', wrap: .16, map: `{
    vec2 w = vWP.xz, u = spUv(w); float dist = length(vWP - cameraPosition), inr = step(0.,u.x)*step(0.,u.y)*step(u.x,1.)*step(u.y,1.); vec4 sp = texture2D(uSplat, u)*inr; vec3 n0 = texture2D(uNoise, w/61.).rgb, n1 = texture2D(uNoise, w/6.3).rgb, n2 = texture2D(uNoise, w.yx/1.45).rgb;
    vec3 c = texture2D(uMap, (w - vec2(${FAR.x}.,${FAR.z}.) + (n1.rg - .5)*2.6)/${FAR.s}.).rgb;
    c *= .84 + .20*n0.g + .16*n1.g; c = mix(c, c*vec3(.80,.94,.68), smoothstep(.45,.85,n0.r)*.7); c = mix(c, c*vec3(1.14,1.05,.86), smoothstep(.6,.95,n1.r)*.6);
    float gk = inr*(1. - smoothstep(16., 50., dist)); c = mix(c, C3(.56,.62,.27)*(.72 + .5*n2.g), gk*.55);
    float steep = smoothstep(.88,.70,normalize(vWN).y)*step(6.,vWP.y); c = mix(c, C3(.80,.77,.70)*(.65 + .55*texture2D(uNoise, vec2(w.x + w.y, vWP.y*2.2)/37.).g), steep*.75);
    float e = sp.g + (n1.g - .5)*.24 + (n2.g - .5)*.34, gD = max(smoothstep(.42,.60,e), (1. - inr)*smoothstep(.25,-.05,vWP.y - (${W}))); vec3 peb = texture2D(uRock, w/1.1).rgb, d = C3(.80,.72,.58)*(.80 + .26*n1.r + .20*n2.b); float st = smoothstep(.52,.66,texture2D(uNoise, w/.62).g); d = mix(d, peb*(.72 + .5*n2.r), st*.65);
    float wet = smoothstep(.10,-.04, vWP.y - (${W}))*smoothstep(-.9,-.5,vWP.y - (${W}) + (1. - inr)*0.); d *= mix(1., .74, smoothstep(.12,-.02, vWP.y - (${W}))); d = mix(d, d*vec3(.82,.98,.80), smoothstep(-.3,-1.1, vWP.y - (${W}))); c = mix(c, d, gD);
    gP = smoothstep(.42,.56,sp.r + (n2.g - .5)*.20); vec3 pv = texture2D(uPave, w/3.2).rgb*vec3(.80,.755,.755)*(.86 + .24*n1.r)*(.92 + .12*n0.b); c = mix(c, pv, gP);
    diffuseColor.rgb = c; }`, nrm: `if (gP > .01) { vec2 t = texture2D(uPaveN, vWP.xz/3.2).xy*2. - 1.; normal = normalize(normal + (viewMatrix*vec4(t.x, 0., -t.y, 0.)).xyz*gP*1.1*(1. - smoothstep(12., 55., length(vWP - cameraPosition)))); }` });
  const me = new T.Mesh(g, m); me.receiveShadow = true; scene.add(me); return { map };
}
