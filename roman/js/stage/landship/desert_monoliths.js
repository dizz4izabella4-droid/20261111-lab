// [2026-12-17] IRON TIDE の大岩（G48 の I1・I2 をもとに、ノラ「ローポリ調で全部」「近くの物質は軽さ重視」）
// ・丸みのある赤い砂岩の一枚岩を5つ、道（z≒0）から離れた所に置く。高さ150〜320m、幅300〜560m。
// ・画像なしのローポリ：面ごとに1色（flatShading＋頂点色）、色は高さで #8E3B24〜#C9743E の縞。
// ・縦の溝：角度ごとに半径を揺らし（高さ方向はほぼ同じ）、縦に走る筋にする。
// ・全部まとめて1つの形（描画1回）。根元のがれき込みで PC 約2850 三角形、スマホ 約830。
// ・当たり判定は岩と同じ軸平行の箱（下の太い箱と、上の細い箱）。
import { groundH } from './landship_world_shape.js';

export const MONOLITHS = Object.freeze([
  Object.freeze({ x: -6200, z: 3600, w: 520, d: 360, h: 300, yaw: 20, seed: 11 }),
  Object.freeze({ x: -1900, z: 5300, w: 380, d: 300, h: 210, yaw: 70, seed: 23 }),
  Object.freeze({ x: 2600, z: 3300, w: 460, d: 340, h: 260, yaw: 130, seed: 37 }),
  Object.freeze({ x: 6400, z: 5000, w: 560, d: 380, h: 320, yaw: 160, seed: 41 }),
  Object.freeze({ x: 4700, z: -3300, w: 340, d: 280, h: 170, yaw: 95, seed: 53 }),
]);

const BAND_LO = [0x8e / 255, 0x3b / 255, 0x24 / 255];
const BAND_HI = [0xc9 / 255, 0x74 / 255, 0x3e / 255];
const SINK = 10;

function rnd(seed) {
  let a = seed | 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// [2026-12-18] 岩の根元に転がるがれき（G48 I1・I6）。岩1つにつき PC 12個（20面）・スマホ 6個（8面）、径5〜14m。
//   上向きの面は砂色、横は岩の縞の明暗。当たり判定は付けない（道から3km以上離れ、高さ約10m以下）。
export const RUBBLE = Object.freeze({ nPc: 12, nSp: 6, rMin: 5, rSpan: 9, ring0: 0.58, ringSpan: 0.32, squash: 0.6, sink: 0.3 });
const SAND = [0xd8 / 255, 0xb0 / 255, 0x7c / 255];
const ICO_T = (1 + Math.sqrt(5)) / 2;
const ICO_V = [[-1, ICO_T, 0], [1, ICO_T, 0], [-1, -ICO_T, 0], [1, -ICO_T, 0], [0, -1, ICO_T], [0, 1, ICO_T], [0, -1, -ICO_T], [0, 1, -ICO_T], [ICO_T, 0, -1], [ICO_T, 0, 1], [-ICO_T, 0, -1], [-ICO_T, 0, 1]];
const ICO_F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
const OCT_V = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const OCT_F = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [0, 4, 3], [4, 1, 3], [1, 5, 3], [5, 0, 3]];

function addRubble(m, pc, outP, outC, list) {
  const R = rnd(m.seed * 101 + 7);
  const n = pc ? RUBBLE.nPc : RUBBLE.nSp, V = pc ? ICO_V : OCT_V, F = pc ? ICO_F : OCT_F;
  const span = Math.max(m.w, m.d);
  for (let k = 0; k < n; k++) {
    const ang = R() * Math.PI * 2, dist = span * (RUBBLE.ring0 + RUBBLE.ringSpan * R());
    const x = m.x + Math.cos(ang) * dist, z = m.z + Math.sin(ang) * dist;
    const r = RUBBLE.rMin + RUBBLE.rSpan * R(), y = groundH(x, z);
    const rot = R() * Math.PI * 2, cr = Math.cos(rot), sr = Math.sin(rot);
    const pts = V.map((v) => {
      const k2 = r * (0.75 + 0.5 * R()) / Math.hypot(v[0], v[1], v[2]);
      const vx = v[0] * k2, vz = v[2] * k2;
      return [x + vx * cr - vz * sr, y + v[1] * k2 * RUBBLE.squash - r * RUBBLE.sink, z + vx * sr + vz * cr];
    });
    for (const f of F) {
      const a = pts[f[0]], b = pts[f[1]], c = pts[f[2]];
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const ky = ny / (Math.hypot(nx, ny, nz) || 1);
      const cc = ky > 0.75 ? SAND : (nx - nz > 0 ? BAND_HI : BAND_LO);
      outP.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      for (let q = 0; q < 3; q++) outC.push(cc[0], cc[1], cc[2]);
    }
    list.push({ x, y, z, r });
  }
}


// [2026-12-18] 試験版：大岩1つ（MONOLITHS[SKIRT.index]）の根元を砂になじませる。ノラ（C 経由）「ウルル（エアーズロック）を参考に…形をコピーするのではなく、岩の高さが麓でどうほどけるかを参照」。
//   ・浅く不均一な裾：岩の輪郭から外へ、角度ごとに幅（12〜30%）と高さ（2〜16m）が変わる低い斜面。全周均一の盛り土にはしない。
//   ・砂が部分的に乗る境界：角度ごとの「砂の乗り具合」で、裾の内側が岩色のまま残る所と砂に覆われる所ができる。
//   ・砂色へにじむ根元：頂点色で岩色→砂色→地面の砂の色へ（外の縁は地面より少し沈めて継ぎ目を隠す）。
//   ・小さな落石：裾の上と外に径1.5〜5mの小石（PC 16・スマホ 8）。
//   ・接地影：黒い縁取りにしないよう、茶色がかった薄い影を裾の外へ広く（太陽と反対側を少し濃く、最大 0.26）。
//   ?desertfx=old で付けない（見比べ用）。
export const SKIRT = Object.freeze({ index: 0, segPc: 44, segSp: 22, wMin: 0.12, wSpan: 0.18, hMin: 2, hSpan: 14, pebPc: 16, pebSp: 8, aoReach: 0.55, aoMax: 0.26 });
// [2026-12-19] 頂点色は明るさがそのまま（直線）の値で効くので、画像の平均をそのまま使うと白っぽくなる（C の写真：裾が砂よりかなり白い帯）。
//   地面の砂（sand_col を色の空間で直した平均 0.76,0.53,0.28）より少し暗めにして、地面と同じ明るさに見せる
const GROUND_SAND = [0.70, 0.48, 0.24];
const SKIRT_SAND = [0.66, 0.44, 0.22];

function smoothNoise(R, n, k) {   // 角度方向になめらかに変わる 0〜1（k 個の山を補間）
  const knots = Array.from({ length: k }, () => R());
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = (i / n) * k, i0 = Math.floor(t) % k, i1 = (i0 + 1) % k, f = t - Math.floor(t), w = f * f * (3 - 2 * f);
    out[i] = knots[i0] + (knots[i1] - knots[i0]) * w;
  }
  return out;
}
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** 裾の面と小石を out に足し、接地影の輪の頂点（位置・濃さ）を返す */
function addSkirt(m, pc, outP, outC) {
  const R = rnd(m.seed * 977 + 5);
  const n = pc ? SKIRT.segPc : SKIRT.segSp;
  const wid = smoothNoise(R, n, 7), hei = smoothNoise(R, n, 5), sandy = smoothNoise(R, n, 6);
  const cy = Math.cos(m.yaw * Math.PI / 180), sy = Math.sin(m.yaw * Math.PI / 180);
  const at = (a, k) => {   // 輪郭の k 倍の所（ワールド座標の x, z）
    const lx = Math.cos(a) * m.w * 0.5 * k, lz = Math.sin(a) * m.d * 0.5 * k;
    return [m.x + lx * cy - lz * sy, m.z + lx * sy + lz * cy];
  };
  const rows = [];   // [位置, 色] の 4 段：岩の中（隠れる）→ 岩の面 → 裾の中ほど → 地面に沈む縁
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const w = SKIRT.wMin + SKIRT.wSpan * wid[i], h = SKIRT.hMin + SKIRT.hSpan * hei[i] * hei[i], s = sandy[i];
    const rock = mix3(BAND_LO, BAND_HI, 0.35 * R());
    const ks = [0.8, 0.97, 1 + w * 0.45, 1 + w];
    const ys = [h, h * 0.8, h * 0.32, -1.5];
    const cs = [mix3(rock, SKIRT_SAND, s * 0.6), mix3(rock, SKIRT_SAND, 0.15 + 0.75 * s), mix3(SKIRT_SAND, GROUND_SAND, 0.5), GROUND_SAND];
    rows.push(ks.map((k, r) => { const [x, z] = at(a, k); return [[x, groundH(x, z) + ys[r], z], cs[r]]; }));
  }
  const tri = (A, B, Cc) => {
    outP.push(A[0][0], A[0][1], A[0][2], B[0][0], B[0][1], B[0][2], Cc[0][0], Cc[0][1], Cc[0][2]);
    for (const v of [A, B, Cc]) outC.push(v[1][0], v[1][1], v[1][2]);
  };
  for (let i = 0; i < n; i++) {
    const i2 = (i + 1) % n;
    for (let r = 0; r < 3; r++) { const a = rows[i][r], b = rows[i2][r], c = rows[i2][r + 1], d = rows[i][r + 1]; tri(a, b, c); tri(a, c, d); }
  }
  // 小さな落石（裾の上と少し外）
  const V = pc ? ICO_V : OCT_V, F = pc ? ICO_F : OCT_F, np = pc ? SKIRT.pebPc : SKIRT.pebSp;
  for (let k = 0; k < np; k++) {
    const a = R() * Math.PI * 2, kk = 1.02 + 0.3 * R();
    const [x, z] = at(a, kk); const r = 1.5 + 3.5 * R(), y = groundH(x, z) + 1.0;
    const pts = V.map((v) => { const k2 = r * (0.7 + 0.6 * R()) / Math.hypot(v[0], v[1], v[2]); return [x + v[0] * k2, y + v[1] * k2 * 0.6 - r * 0.25, z + v[2] * k2]; });
    for (const f of F) {
      const A = pts[f[0]], B = pts[f[1]], Cc = pts[f[2]];
      const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = Cc[0] - A[0], wy = Cc[1] - A[1], wz = Cc[2] - A[2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const ky = ny / (Math.hypot(nx, ny, nz) || 1);
      const cc = ky > 0.8 ? mix3(SKIRT_SAND, BAND_HI, 0.3) : (nx - nz > 0 ? BAND_HI : BAND_LO);
      outP.push(A[0], A[1], A[2], B[0], B[1], B[2], Cc[0], Cc[1], Cc[2]);
      for (let q = 0; q < 3; q++) outC.push(cc[0], cc[1], cc[2]);
    }
  }
  return { n, at, wid };
}

/** 接地影：裾の外へ広がる薄い茶色の輪（内側の濃さは角度で変わり、太陽と反対側を少し濃く）。地面に沿わせて少し浮かせる */
function buildSkirtShadow(THREE, m, sk, sunDir) {
  const n = sk.n, P = [], A = [], idx = [];
  const sx = sunDir ? sunDir.x : 0.5, sz = sunDir ? sunDir.z : -0.5, sl = Math.hypot(sx, sz) || 1;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k0 = 1 + (SKIRT.wMin + SKIRT.wSpan * sk.wid[i]) * 0.7;
    const [x0, z0] = sk.at(a, k0), [x1, z1] = sk.at(a, k0 + SKIRT.aoReach);
    const away = Math.max(0, -((x0 - m.x) * sx + (z0 - m.z) * sz) / (Math.hypot(x0 - m.x, z0 - m.z) * sl || 1));   // 太陽と反対側ほど 1
    const a0 = SKIRT.aoMax * (0.55 + 0.45 * away);
    P.push(x0, groundH(x0, z0) + 0.6, z0, x1, groundH(x1, z1) + 0.6, z1);
    A.push(a0, 0);
  }
  for (let i = 0; i < n; i++) { const i2 = (i + 1) % n; idx.push(i * 2, i2 * 2, i2 * 2 + 1, i * 2, i2 * 2 + 1, i * 2 + 1); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('aShade', new THREE.Float32BufferAttribute(A, 1));
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { uCol: { value: new THREE.Color(0x4a2c1a) } },
    vertexShader: 'attribute float aShade; varying float vS; void main(){ vS = aShade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uCol; varying float vS; void main(){ float s = vS * vS / max(0.0001, ' + SKIRT.aoMax.toFixed(3) + '); gl_FragColor = vec4(uCol, clamp(s, 0.0, 1.0)); }',
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'desert_monolith_skirt_shadow';
  mesh.renderOrder = 1;
  return { mesh, geo, mat, maxShade: Math.max(...A) };
}

/** 1つの岩の面（三角形の頂点の並び、ワールド座標）を out に足す */
function addMonolith(m, pc, outP, outC) {
  const R = rnd(m.seed);
  const segA = pc ? 22 : 13, segY = pc ? 7 : 4;
  const groove = new Float32Array(segA);
  for (let i = 0; i < segA; i++) groove[i] = 0.84 + R() * 0.24;
  const by = groundH(m.x, m.z) - SINK, H = m.h + SINK;
  const cy = Math.cos(m.yaw * Math.PI / 180), sy = Math.sin(m.yaw * Math.PI / 180);
  // 輪（下から上へ）。上ほど少し細く、最上段は丸く肩を落とす
  const rings = [];
  for (let j = 0; j <= segY; j++) {
    const t = j / segY;
    const shoulder = t < 0.78 ? 1 - 0.1 * t : 0.92 - Math.pow((t - 0.78) / 0.22, 1.6) * 0.34;
    const y = by + H * (t < 0.78 ? t : 0.78 + (t - 0.78) * 0.85);
    const ring = [];
    for (let i = 0; i < segA; i++) {
      const a = (i / segA) * Math.PI * 2;
      const g = groove[i] * (0.96 + R() * 0.08);
      const lx = Math.cos(a) * m.w * 0.5 * shoulder * g, lz = Math.sin(a) * m.d * 0.5 * shoulder * g;
      ring.push([m.x + lx * cy - lz * sy, y + (j > 0 && j < segY ? (R() - 0.5) * H * 0.04 : 0), m.z + lx * sy + lz * cy]);
    }
    rings.push(ring);
  }
  const topY = by + H;
  const tc = [m.x, topY, m.z];
  const col = (yMid) => {
    const t = Math.min(1, Math.max(0, (yMid - by) / H));
    const s = 0.5 + 0.5 * Math.sin(t * Math.PI * 7.0 + m.seed);
    const k = Math.min(1, 0.3 * t + 0.7 * s);
    return [BAND_LO[0] + (BAND_HI[0] - BAND_LO[0]) * k, BAND_LO[1] + (BAND_HI[1] - BAND_LO[1]) * k, BAND_LO[2] + (BAND_HI[2] - BAND_LO[2]) * k];
  };
  const tri = (a, b, c) => {
    outP.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    const cc = col((a[1] + b[1] + c[1]) / 3);
    for (let k = 0; k < 3; k++) outC.push(cc[0], cc[1], cc[2]);
  };
  for (let j = 0; j < segY; j++) {
    for (let i = 0; i < segA; i++) {
      const i2 = (i + 1) % segA;
      const a = rings[j][i], b = rings[j][i2], c = rings[j + 1][i2], d = rings[j + 1][i];
      tri(a, c, b); tri(a, d, c);
    }
  }
  const top = rings[segY];
  for (let i = 0; i < segA; i++) tri(top[i], tc, top[(i + 1) % segA]);
}

/**
 * 大岩5つをまとめた1つの形と当たり判定の箱を作る
 * @returns {{ mesh, geo, mat, boxes, tris }}
 */
export function buildDesertMonoliths(THREE, { pc = true, fogU = null, applyFog = null, withSkirt = false, sunDir = null } = {}) {
  const P = [], C = [], rubble = [];
  for (const m of MONOLITHS) addMonolith(m, pc, P, C);
  const rockTris = P.length / 9;
  for (const m of MONOLITHS) addRubble(m, pc, P, C, rubble);
  const triBeforeSkirt = P.length / 9;
  const skirtOn = withSkirt && SKIRT.index >= 0 && SKIRT.index < MONOLITHS.length;
  const sk = skirtOn ? addSkirt(MONOLITHS[SKIRT.index], pc, P, C) : null;
  const skirtTris = P.length / 9 - triBeforeSkirt;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, flatShading: true, roughness: 0.93, metalness: 0.0 });
  if (fogU && applyFog) applyFog(mat, fogU);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'desert_monoliths';
  mesh.castShadow = pc;
  mesh.receiveShadow = true;
  const boxes = [];
  for (const m of MONOLITHS) {
    const by = groundH(m.x, m.z) - SINK;
    const hw = Math.min(m.w, m.d) * 0.5 * 0.82;
    boxes.push([m.x - hw, by, m.z - hw, m.x + hw, by + (m.h + SINK) * 0.8, m.z + hw]);
    const hw2 = hw * 0.72;
    boxes.push([m.x - hw2, by + (m.h + SINK) * 0.8, m.z - hw2, m.x + hw2, by + m.h + SINK, m.z + hw2]);
  }
  const skirtShadow = sk ? buildSkirtShadow(THREE, MONOLITHS[SKIRT.index], sk, sunDir) : null;
  return { mesh, geo, mat, boxes, rubble, rockTris, skirtTris, skirtShadow, tris: P.length / 9 };
}
