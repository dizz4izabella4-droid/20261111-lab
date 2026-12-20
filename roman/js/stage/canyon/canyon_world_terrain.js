// Layer 2 (world): Geometry helpers, wall segments, glacier icefall, and frozen lake for "canyon".
// Reads all numbers from canyon_config.js and pure shape functions from canyon_world_shape.js.

import { CONFIG, TIER } from './canyon_config.js';
import {
  FLOOR_Y,
  cx,
  sOfZ,
  zOfS,
  width,
  wallH,
  rimAt,
  canyonFloor,
  halfOpen,
  icefallH,
  hash1,
  noise,
} from './canyon_world_shape.js';

const W = CONFIG.world;
const SEG = W.segments;
const IFG = W.icefall;
const LK = W.lake;
const LKS = LK.seeds;
const FL = CONFIG.shape.floor;
const WL = CONFIG.shape.wall;
const V3S = W.vec3Stride;
const V2S = W.vec2Stride;

/**
 * Self-contained BufferGeometry merger (normalises indexed/non-indexed geos with position, normal, uv, optional color).
 */
export function mergeGeometries(THREE, geos, withColor = false) {
  const valid = [];
  let totalVerts = 0;
  let totalIdx = 0;

  for (let i = 0; i < geos.length; i++) {
    const g = geos[i];
    if (!g || !g.attributes || !g.attributes.position) continue;
    const vCount = g.attributes.position.count;
    const iCount = g.index ? g.index.count : vCount;
    valid.push(g);
    totalVerts += vCount;
    totalIdx += iCount;
  }
  if (valid.length === 0) return new THREE.BufferGeometry();

  const positions = new Float32Array(totalVerts * V3S);
  const normals = new Float32Array(totalVerts * V3S);
  const uvs = new Float32Array(totalVerts * V2S);
  const colors = withColor ? new Float32Array(totalVerts * V3S) : null;
  const indices = totalVerts > W.u16Max ? new Uint32Array(totalIdx) : new Uint16Array(totalIdx);

  let vOff = 0;
  let iOff = 0;
  for (let gi = 0; gi < valid.length; gi++) {
    const g = valid[gi];
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    const c = g.attributes.color;
    const vc = p.count;

    for (let i = 0; i < vc; i++) {
      const o3 = (vOff + i) * V3S;
      const o2 = (vOff + i) * V2S;
      positions[o3] = p.getX(i);
      positions[o3 + 1] = p.getY(i);
      positions[o3 + 2] = p.getZ(i);
      if (n) {
        normals[o3] = n.getX(i);
        normals[o3 + 1] = n.getY(i);
        normals[o3 + 2] = n.getZ(i);
      } else {
        normals[o3 + 1] = 1;
      }
      if (u) {
        uvs[o2] = u.getX(i);
        uvs[o2 + 1] = u.getY(i);
      }
      if (colors) {
        if (c) {
          colors[o3] = c.getX(i);
          colors[o3 + 1] = c.getY(i);
          colors[o3 + 2] = c.getZ(i);
        } else {
          colors[o3] = 1;
          colors[o3 + 1] = 1;
          colors[o3 + 2] = 1;
        }
      }
    }

    if (g.index) {
      const idx = g.index;
      for (let i = 0; i < idx.count; i++) {
        indices[iOff++] = idx.getX(i) + vOff;
      }
    } else {
      for (let i = 0; i < vc; i++) {
        indices[iOff++] = vOff + i;
      }
    }
    vOff += vc;
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, V3S));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, V3S));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, V2S));
  if (colors) out.setAttribute('color', new THREE.BufferAttribute(colors, V3S));
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  out.computeBoundingSphere();
  return out;
}

/**
 * Build a grid index buffer for a (rows x cols) vertex grid with given stride (1, 2, or 4).
 */
/** flip：三角形の表裏を逆にする（[2026-12-19] 谷の壁だけで使う。既定 false は今までどおり。氷の滝も同じ関数） */
export function buildGridIndices(THREE, rows, cols, stride, flip = false) {
  const rSteps = Math.floor((rows - 1) / stride);
  const cSteps = Math.floor((cols - 1) / stride);
  const count = rSteps * cSteps * W.triIdxPerQuad;
  const maxVert = rows * cols;
  const arr = maxVert > W.u16Max ? new Uint32Array(count) : new Uint16Array(count);
  let k = 0;
  for (let r = 0; r < rows - stride; r += stride) {
    const r0 = r * cols;
    const r1 = (r + stride) * cols;
    for (let c = 0; c < cols - stride; c += stride) {
      const a = r0 + c;
      const b = r0 + c + stride;
      const d = r1 + c;
      const e = r1 + c + stride;
      if (flip) { arr[k++] = a; arr[k++] = b; arr[k++] = d; arr[k++] = b; arr[k++] = e; arr[k++] = d; }
      else { arr[k++] = a; arr[k++] = d; arr[k++] = b; arr[k++] = b; arr[k++] = d; arr[k++] = e; }
    }
  }
  return new THREE.BufferAttribute(arr, 1);
}

/**
 * Compute smooth grid normals via central differences of grid neighbours.
 */
export function computeGridNormals(positions, normals, rows, cols, flipSign = 1) {
  for (let r = 0; r < rows; r++) {
    const r0 = r > 0 ? r - 1 : r;
    const r1 = r < rows - 1 ? r + 1 : r;
    for (let c = 0; c < cols; c++) {
      const c0 = c > 0 ? c - 1 : c;
      const c1 = c < cols - 1 ? c + 1 : c;

      const iL = (r * cols + c0) * V3S;
      const iR = (r * cols + c1) * V3S;
      const iD = (r0 * cols + c) * V3S;
      const iU = (r1 * cols + c) * V3S;

      const tx = positions[iR] - positions[iL];
      const ty = positions[iR + 1] - positions[iL + 1];
      const tz = positions[iR + 2] - positions[iL + 2];

      const bx = positions[iU] - positions[iD];
      const by = positions[iU + 1] - positions[iD + 1];
      const bz = positions[iU + 2] - positions[iD + 2];

      let nx = (by * tz - bz * ty) * flipSign;
      let ny = (bz * tx - bx * tz) * flipSign;
      let nz = (bx * ty - by * tx) * flipSign;
      const len = Math.hypot(nx, ny, nz) || 1;
      const o = (r * cols + c) * V3S;
      normals[o] = nx / len;
      normals[o + 1] = ny / len;
      normals[o + 2] = nz / len;
    }
  }
}

// [2026-12-17] 本人「ポリゴン剥き出し」→ 壁の頂点を少しだけ前後にずらし、面ごとの向きの違い（ローポリの面）を見せる。
//   s と t だけで決まるので、隣り合う区画の境目の頂点は同じ位置になり隙間はできない。当たり判定（solveWallHalf）は変えない
const FACET_JITTER_M = 0.45;   // 当たり判定との差は 0.5m 以内（canyon.test (2)）
function facetJitter(s, t, side) {
  const v = Math.sin(Math.round(s * 10) * 12.9898 + Math.round(t * 10) * 78.233 + side * 37.719) * 43758.5453;
  return (v - Math.floor(v) - 0.5) * 2 * FACET_JITTER_M;
}

export function solveWallHalf(s, t) {
  return Math.max(WL.minHalf, halfOpen(s, t));
}

export function isInStrataBand(t) {
  for (let i = 0; i < W.strataH.length; i++) {
    if (Math.abs(t - W.strataH[i]) <= W.strataHalf) return true;
  }
  return false;
}

/**
 * Build one 200 m canyon wall segment with 3 shared LOD index buffers.
 */
export function buildWallSegment(THREE, segIdx, lodIndices, mat, pc, inward = false) {
  const tier = pc ? TIER.pc : TIER.phone;
  const sStart = segIdx * SEG.len;
  const vCount = SEG.rows * SEG.cols;
  const positions = new Float32Array(vCount * V3S);
  const normals = new Float32Array(vCount * V3S);
  const uvs = new Float32Array(vCount * V2S);
  const colors = new Float32Array(vCount * V3S);

  for (let r = 0; r < SEG.rows; r++) {
    const s = sStart + (r / (SEG.rows - 1)) * SEG.len;
    const z = zOfS(s);
    const cX = cx(z);
    const fl = canyonFloor(s);
    const H = wallH(s);
    const rm = rimAt(s);
    const halfTopL = solveWallHalf(s, H);
    const halfTopR = solveWallHalf(s, H);
    const halfBotL = solveWallHalf(s, 0);
    const halfBotR = solveWallHalf(s, 0);

    for (let c = 0; c < SEG.cols; c++) {
      let x, y, t;
      let dark = 1;

      if (c <= SEG.rimLipCols) {
        const f = (SEG.rimLipCols - c) / SEG.rimLipCols;
        x = cX - halfTopL - SEG.rimLipWidth * f;
        y = rm + FL.rimNoiseAmp * noise(x / FL.rimNoiseScale, z / FL.rimNoiseScale) * f;
        t = H;
      } else if (c < SEG.leftWallEndCol) {
        const u = (c - SEG.rimLipCols) / SEG.wallIntervals;
        t = H * (1 - u);
        y = fl + t;
        const h = solveWallHalf(s, t);
        x = cX - h - facetJitter(s, t, 1);
        if (isInStrataBand(t)) dark = W.strataDark;
      } else if (c <= SEG.floorEndCol) {
        const u = (c - SEG.leftWallEndCol) / SEG.floorIntervals;
        x = (cX - halfBotL) + (halfBotL + halfBotR) * u;
        y = fl;
        t = 0;
      } else if (c < SEG.rightWallEndCol) {
        const u = (c - SEG.floorEndCol) / SEG.wallIntervals;
        t = H * u;
        y = fl + t;
        const h = solveWallHalf(s, t);
        x = cX + h + facetJitter(s, t, 2);
        if (isInStrataBand(t)) dark = W.strataDark;
      } else {
        const f = (c - SEG.rightWallEndCol) / SEG.rimLipCols;
        x = cX + halfTopR + SEG.rimLipWidth * f;
        y = rm + FL.rimNoiseAmp * noise(x / FL.rimNoiseScale, z / FL.rimNoiseScale) * f;
        t = H;
      }

      const idx = r * SEG.cols + c;
      const o3 = idx * V3S;
      const o2 = idx * V2S;
      positions[o3] = x;
      positions[o3 + 1] = y;
      positions[o3 + 2] = z;
      uvs[o2] = c / (SEG.cols - 1);
      uvs[o2 + 1] = s / SEG.uvScaleS;
      colors[o3] = dark;
      colors[o3 + 1] = dark;
      colors[o3 + 2] = dark;
    }
  }

  computeGridNormals(positions, normals, SEG.rows, SEG.cols, inward ? -1 : 1);   // [2026-12-19] inward：光の向きも谷の内側へ（三角形の並びは lodIndices 側で反転）

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, V3S));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, V3S));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, V2S));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, V3S));
  geo.setIndex(lodIndices[tier.initialLod]);
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;

  const sMid = sStart + SEG.len * 0.5;
  const zMid = zOfS(sMid);
  return {
    index: segIdx,
    sStart,
    sEnd: sStart + SEG.len,
    center: new THREE.Vector3(cx(zMid), canyonFloor(sMid) + wallH(sMid) * 0.5, zMid),
    mesh,
    geo,
    lod: tier.initialLod,
    rows: SEG.rows,
    cols: SEG.cols,
  };
}

/**
 * Build the glacier icefall backdrop behind the basin (s = 12800..14000, 3000 m wide, 120 x 40 grid).
 */
export function buildIcefall(THREE, mat, pc) {
  const tier = pc ? TIER.pc : TIER.phone;
  const cols = IFG.cols;
  const rows = IFG.rows;
  const vCount = rows * cols;
  const positions = new Float32Array(vCount * V3S);
  const normals = new Float32Array(vCount * V3S);
  const uvs = new Float32Array(vCount * V2S);
  const colors = new Float32Array(vCount * V3S);

  for (let r = 0; r < rows; r++) {
    const v = r / (rows - 1);
    const s = IFG.s0 + (IFG.s1 - IFG.s0) * v;
    const z = zOfS(s);
    const cX = cx(z);
    for (let c = 0; c < cols; c++) {
      const u = c / (cols - 1);
      const x = cX + (u - 0.5) * IFG.halfW * 2;
      const y = FLOOR_Y + icefallH(x, z);
      const idx = r * cols + c;
      const o3 = idx * V3S;
      const o2 = idx * V2S;
      positions[o3] = x;
      positions[o3 + 1] = y;
      positions[o3 + 2] = z;
      uvs[o2] = u * IFG.uvU;
      uvs[o2 + 1] = v * IFG.uvV;
      const shade = IFG.shadeBase + IFG.shadeSpan * Math.min(1, (y - FLOOR_Y) / IFG.shadeH);
      colors[o3] = shade;
      colors[o3 + 1] = shade;
      colors[o3 + 2] = 1;
    }
  }

  computeGridNormals(positions, normals, rows, cols, 1);

  const lodIndices = [
    buildGridIndices(THREE, rows, cols, W.lodStrides[0]),
    buildGridIndices(THREE, rows, cols, W.lodStrides[1]),
    buildGridIndices(THREE, rows, cols, W.lodStrides[2]),
  ];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, V3S));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, V3S));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, V2S));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, V3S));
  geo.setIndex(lodIndices[tier.initialLod]);
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;

  const zMid = zOfS(IFG.sMid);
  return {
    mesh,
    geo,
    lodIndices,
    lod: tier.initialLod,
    center: new THREE.Vector3(cx(zMid), FLOOR_Y + IFG.centerYOff, zMid),
  };
}

/**
 * Build the frozen lake sheet (y = 40.05) covering the basin outside Hakuro's footprint,
 * plus instanced ice floes.
 */
export function buildFrozenLake(THREE, mats, pc, fp) {
  const tier = pc ? TIER.pc : TIER.phone;
  const zNear = zOfS(LK.sNear);
  const zFar = zOfS(LK.sFar);
  const dx = (LK.xMax - LK.xMin) / LK.nx;
  const dz = (zFar - zNear) / LK.nz;

  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let iz = 0; iz <= LK.nz; iz++) {
    const z = zNear + iz * dz;
    for (let ix = 0; ix <= LK.nx; ix++) {
      const x = LK.xMin + ix * dx;
      positions.push(x, FLOOR_Y + LK.yOffset, z);
      normals.push(0, 1, 0);
      uvs.push(ix / LK.nx, iz / LK.nz);
    }
  }

  const stride = LK.nx + 1;
  for (let iz = 0; iz < LK.nz; iz++) {
    const zc = zNear + (iz + 0.5) * dz;
    const s = sOfZ(zc);
    const halfW = width(s) * 0.5 + LK.widthPad;
    const cX = cx(zc);
    for (let ix = 0; ix < LK.nx; ix++) {
      const xc = LK.xMin + (ix + 0.5) * dx;
      if (Math.abs(xc - cX) > halfW) continue;
      if (xc >= fp.x0 - LK.fpPad && xc <= fp.x1 + LK.fpPad && zc >= fp.z0 - LK.fpPad && zc <= fp.z1 + LK.fpPad) continue;

      const a = iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const lakeGeo = new THREE.BufferGeometry();
  lakeGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, V3S));
  lakeGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, V3S));
  lakeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, V2S));
  lakeGeo.setIndex(indices);
  lakeGeo.computeBoundingSphere();

  const lakeMesh = new THREE.Mesh(lakeGeo, mats.lakeIce);
  lakeMesh.receiveShadow = true;

  const floeCount = tier.floeCount;
  const floeGeo = new THREE.CylinderGeometry(LK.floeTopR, 1, 1, LK.floeSegs);
  const floesMesh = new THREE.InstancedMesh(floeGeo, mats.iceClear, floeCount);
  floesMesh.receiveShadow = true;
  floesMesh.castShadow = false;

  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  let placed = 0;
  for (let attempt = 0; attempt < floeCount * LK.floeAttemptMult && placed < floeCount; attempt++) {
    const u = hash1(attempt * LKS.uMult + LKS.uOff);
    const v = hash1(attempt * LKS.vMult + LKS.vOff);
    const z = zNear + v * (zFar - zNear);
    const s = sOfZ(z);
    const halfW = width(s) * LK.floeWidthFactor;
    const x = cx(z) + (u * 2 - 1) * halfW;
    if (x >= fp.x0 - LK.floeFpPad && x <= fp.x1 + LK.floeFpPad && z >= fp.z0 - LK.floeFpPad && z <= fp.z1 + LK.floeFpPad) continue;

    const r = LK.floeRBase + LK.floeRSpan * hash1(attempt * LKS.rMult + LKS.rOff);
    const h = LK.floeHBase + LK.floeHSpan * hash1(attempt * LKS.hMult + LKS.hOff);
    const yaw = hash1(attempt * LKS.yawMult + LKS.yawOff) * Math.PI * 2;
    pos.set(x, FLOOR_Y + h * 0.5, z);
    quat.setFromAxisAngle(up, yaw);
    scl.set(r, h, r * (LK.floeZScaleBase + LK.floeZScaleSpan * hash1(attempt * LKS.zsMult + LKS.zsOff)));
    m4.compose(pos, quat, scl);
    floesMesh.setMatrixAt(placed++, m4);
  }
  floesMesh.count = placed;
  floesMesh.instanceMatrix.needsUpdate = true;

  return { lakeMesh, lakeGeo, floesMesh, floeGeo };
}
