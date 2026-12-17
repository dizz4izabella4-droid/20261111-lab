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
export function buildDesertMonoliths(THREE, { pc = true, fogU = null, applyFog = null } = {}) {
  const P = [], C = [], rubble = [];
  for (const m of MONOLITHS) addMonolith(m, pc, P, C);
  const rockTris = P.length / 9;
  for (const m of MONOLITHS) addRubble(m, pc, P, C, rubble);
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
  return { mesh, geo, mat, boxes, rubble, rockTris, tris: P.length / 9 };
}
