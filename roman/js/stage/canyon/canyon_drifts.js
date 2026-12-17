// [2026-12-17] WHITE VEIN の雪の吹き溜まり（G48 W1・W2 をもとに、ノラ「ローポリ調で全部」「近くの物質は軽さ重視」）
// ・渓谷の壁の根元に、風で削られた雪の土手を並べる。長さ18〜40m・高さ3〜6m（波に見えないよう巻き込みは付けない）。
// ・画像なしのローポリ：flatShading＋頂点色（日向 #E9EFF6、陰になりやすい壁側の下は #C9D6E4）。
// ・全部まとめて1つの形（描画1回）。吹き溜まりと氷の小岩で PC 約3400・スマホ 約900 三角形。
// ・低いので当たり判定は付けない（吹き溜まりは高さ6m以下・壁際、小岩は高さ約3m以下）。
import { S_END, cx, zOfS, canyonFloor, halfOpen, hash1 } from './canyon_world_shape.js';

export const DRIFT = Object.freeze({
  s0: 300, s1: S_END - 600, stepPc: 230, stepSp: 420,
  skip: Object.freeze([[8350, 8900]]),          // ダムのまわりは置かない
  lenMin: 18, lenSpan: 22, hMin: 3, hSpan: 3, wMin: 9, wSpan: 7, inset: 1.5,
});

// [2026-12-18] 吹き溜まりの外側に転がる氷の小岩（G48 W1）。1〜3個、径1.5〜4m、上面は雪色、横は氷の青灰。
export const BOULDER = Object.freeze({ chance: 0.6, max: 3, rMin: 1.5, rSpan: 2.5, squash: 0.62, sink: 0.3 });
const ICE_LIT = [0x8f / 255, 0xb2 / 255, 0xd0 / 255];
const ICE_SHADE = [0x5e / 255, 0x82 / 255, 0xa6 / 255];
const ICO_T = (1 + Math.sqrt(5)) / 2;
const ICO_V = [[-1, ICO_T, 0], [1, ICO_T, 0], [-1, -ICO_T, 0], [1, -ICO_T, 0], [0, -1, ICO_T], [0, 1, ICO_T], [0, -1, -ICO_T], [0, 1, -ICO_T], [ICO_T, 0, -1], [ICO_T, 0, 1], [-ICO_T, 0, -1], [-ICO_T, 0, 1]];
const ICO_F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
const OCT_V = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const OCT_F = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [0, 4, 3], [4, 1, 3], [1, 5, 3], [5, 0, 3]];

/** でこぼこの低い多面体（PC 20面・スマホ 8面）。面ごとに上向きなら雪色、横向きは日向／陰の氷色 */
function addBoulder(P, C, x, y, z, r, seed, pc) {
  const V = pc ? ICO_V : OCT_V, F = pc ? ICO_F : OCT_F;
  const rot = hash1(seed * 3 + 1) * Math.PI * 2, cr = Math.cos(rot), sr = Math.sin(rot);
  const pts = V.map((v, i) => {
    const l = Math.hypot(v[0], v[1], v[2]);
    const k = r * (0.75 + 0.5 * hash1(seed * 17 + i)) / l;
    const vx = v[0] * k, vz = v[2] * k;
    return [x + vx * cr - vz * sr, y + v[1] * k * BOULDER.squash - r * BOULDER.sink, z + vx * sr + vz * cr];
  });
  for (const f of F) {
    const a = pts[f[0]], b = pts[f[1]], c = pts[f[2]];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const ky = ny / (Math.hypot(nx, ny, nz) || 1);
    const cc = ky > 0.72 ? LIT : (nx + nz > 0 ? ICE_LIT : ICE_SHADE);
    P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let n = 0; n < 3; n++) C.push(cc[0], cc[1], cc[2]);
  }
}

const LIT = [0xe9 / 255, 0xef / 255, 0xf6 / 255];
const SHADE = [0xc9 / 255, 0xd6 / 255, 0xe4 / 255];

/** 1つの土手：長さ方向 nL、幅方向 nW の格子。壁側（v=0）が高く、外へなだらかに下がり、両端は尾を引く */
function addDrift(P, C, x, y, z, side, len, h, w, seed, pc) {
  const nL = pc ? 6 : 4, nW = pc ? 4 : 3;
  const pts = [];
  for (let i = 0; i <= nL; i++) {
    const u = i / nL;
    const along = Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.25)), 0.8);   // 片側は長い尾
    const row = [];
    for (let j = 0; j <= nW; j++) {
      const v = j / nW;
      const prof = v < 0.25 ? 1 - Math.pow((0.25 - v) / 0.25, 3) * 0.15 : Math.pow(1 - (v - 0.25) / 0.75, 1.4);
      const jit = (hash1(seed * 31 + i * 7 + j) - 0.5) * 0.18;
      const yy = y - 0.5 + h * along * prof * (1 + jit);
      row.push([x - side * v * w, yy, z - len * 0.5 + u * len]);
    }
    pts.push(row);
  }
  const tri = (a, b, c, k) => {
    P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    const cc = k ? SHADE : LIT;
    for (let n = 0; n < 3; n++) C.push(cc[0], cc[1], cc[2]);
  };
  for (let i = 0; i < nL; i++) {
    for (let j = 0; j < nW; j++) {
      const a = pts[i][j], b = pts[i + 1][j], c = pts[i + 1][j + 1], d = pts[i][j + 1];
      const k = j === 0 && hash1(seed + i) < 0.5;
      if (side > 0) { tri(a, c, b, k); tri(a, d, c, false); } else { tri(a, b, c, k); tri(a, c, d, false); }
    }
  }
}

export function buildSnowDrifts(THREE, { pc = true, fogU = null, applyFog = null } = {}) {
  const P = [], C = [], list = [], boulders = [], BP = [], BC = [];
  const step = pc ? DRIFT.stepPc : DRIFT.stepSp;
  let n = 0;
  for (let s = DRIFT.s0; s < DRIFT.s1; s += step, n++) {
    if (DRIFT.skip.some(([a, b]) => s > a && s < b)) continue;
    const r = hash1(n + 913);
    if (r < 0.2) continue;
    const ss = s + (hash1(n + 77) - 0.5) * step * 0.5;
    const side = hash1(n + 405) < 0.5 ? -1 : 1;
    const z = zOfS(ss), y = canyonFloor(ss);
    const x = cx(z) + side * (halfOpen(ss, 1.5) - DRIFT.inset);
    const len = DRIFT.lenMin + DRIFT.lenSpan * hash1(n + 11);
    const h = DRIFT.hMin + DRIFT.hSpan * hash1(n + 23);
    const w = DRIFT.wMin + DRIFT.wSpan * hash1(n + 37);
    addDrift(P, C, x, y, z, side, len, h, w, n, pc);
    list.push({ s: ss, side, x, y, z, len, h, w });
    if (hash1(n + 611) < BOULDER.chance) {
      const m = 1 + Math.floor(hash1(n + 613) * BOULDER.max);
      for (let q = 0; q < m; q++) {
        const sd = n * 5 + q;
        const r = BOULDER.rMin + BOULDER.rSpan * hash1(sd + 701);
        const bx = x - side * w * (0.75 + 0.45 * hash1(sd + 703));
        const bz = z + (hash1(sd + 707) - 0.5) * len * 0.9;
        addBoulder(BP, BC, bx, y, bz, r, sd, pc);
        boulders.push({ x: bx, y, z: bz, r });
      }
    }
  }
  const driftTris = P.length / 9;
  for (let i = 0; i < BP.length; i++) P.push(BP[i]);   // 小岩は吹き溜まりの後ろにまとめる（同じ形・描画1回のまま）
  for (let i = 0; i < BC.length; i++) C.push(BC[i]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, flatShading: true, roughness: 0.96, metalness: 0 });
  if (fogU && applyFog) applyFog(mat, fogU);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'canyon_snow_drifts';
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return { mesh, geo, mat, list, boulders, driftTris, tris: P.length / 9 };
}
