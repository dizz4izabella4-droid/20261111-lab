// Procedural geometry builder for the "canyon" ground stage (WHITE VEIN) (G15).
// Builds 48 wall segments with 3-level LOD, plateau/basin Clipmap, 6 arches (2 unstable),
// icicles, shelves, caves, dam + sluice gate + alcove/pad, tunnel, pipes, frozen lake + floes,
// and glacier icefall backdrop. Zero per-frame allocations in update(camPos).

import {
  FLOOR_Y,
  cx,
  sOfZ,
  zOfS,
  width,
  wallH,
  rimAt,
  canyonFloor,
  halfBase,
  halfOpen,
  wallDist,
  icefallH,
  floorAt,
  hash1,
  noise,
} from './canyon_shape.js';
import { Clipmap } from '../stage_terrain.js';
import { applyStageFog } from '../stage_fog.js';

const STRATA_H = [60, 130, 185];
const STRATA_HALF = 10;

// Cross-section grid for each 200 m wall segment:
// 41 rows along s (40 intervals x 5 m) and 49 columns (48 intervals)
// Column layout (all landmarks on multiples of 4 so LOD 1 & 2 preserve exact profile):
//   0..4   : left rim lip (20 m outward to left rim edge)
//   4..20  : left wall (16 intervals, top to floor)
//   20..28 : canyon floor (8 intervals, left floor edge to right floor edge)
//   28..44 : right wall (16 intervals, floor to top)
//   44..48 : right rim lip (right rim edge to 20 m outward)
const SEG_ROWS = 41;
const SEG_COLS = 49;
const SEG_LEN = 200;
const SEG_COUNT = 48; // s = 0..9600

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

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = withColor ? new Float32Array(totalVerts * 3) : null;
  const indices = totalVerts > 65535 ? new Uint32Array(totalIdx) : new Uint16Array(totalIdx);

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
      const o3 = (vOff + i) * 3;
      const o2 = (vOff + i) * 2;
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
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (colors) out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  out.computeBoundingSphere();
  return out;
}

/**
 * Build a grid index buffer for a (rows x cols) vertex grid with given stride (1, 2, or 4).
 */
function buildGridIndices(THREE, rows, cols, stride) {
  const rSteps = Math.floor((rows - 1) / stride);
  const cSteps = Math.floor((cols - 1) / stride);
  const count = rSteps * cSteps * 6;
  const maxVert = rows * cols;
  const arr = maxVert > 65535 ? new Uint32Array(count) : new Uint16Array(count);
  let k = 0;
  for (let r = 0; r < rows - stride; r += stride) {
    const r0 = r * cols;
    const r1 = (r + stride) * cols;
    for (let c = 0; c < cols - stride; c += stride) {
      const a = r0 + c;
      const b = r0 + c + stride;
      const d = r1 + c;
      const e = r1 + c + stride;
      arr[k++] = a; arr[k++] = d; arr[k++] = b;
      arr[k++] = b; arr[k++] = d; arr[k++] = e;
    }
  }
  return new THREE.BufferAttribute(arr, 1);
}

/**
 * Compute smooth grid normals via central differences of grid neighbours.
 */
function computeGridNormals(positions, normals, rows, cols, flipSign = 1) {
  for (let r = 0; r < rows; r++) {
    const r0 = r > 0 ? r - 1 : r;
    const r1 = r < rows - 1 ? r + 1 : r;
    for (let c = 0; c < cols; c++) {
      const c0 = c > 0 ? c - 1 : c;
      const c1 = c < cols - 1 ? c + 1 : c;

      const iL = (r * cols + c0) * 3;
      const iR = (r * cols + c1) * 3;
      const iD = (r0 * cols + c) * 3;
      const iU = (r1 * cols + c) * 3;

      // Tangent along columns (right) and along rows (-Z forward)
      const tx = positions[iR] - positions[iL];
      const ty = positions[iR + 1] - positions[iL + 1];
      const tz = positions[iR + 2] - positions[iL + 2];

      const bx = positions[iU] - positions[iD];
      const by = positions[iU + 1] - positions[iD + 1];
      const bz = positions[iU + 2] - positions[iD + 2];

      // Cross product (b x t) points upward (+Y) on the floor and inward on walls
      let nx = (by * tz - bz * ty) * flipSign;
      let ny = (bz * tx - bx * tz) * flipSign;
      let nz = (bx * ty - by * tx) * flipSign;
      const len = Math.hypot(nx, ny, nz) || 1;
      const o = (r * cols + c) * 3;
      normals[o] = nx / len;
      normals[o + 1] = ny / len;
      normals[o + 2] = nz / len;
    }
  }
}

/**
 * Solve wallDist(cx + side * dist, ly, z) = 0 via 8 bisection steps around halfBase(s, t).
 * Guarantees accuracy <= 0.14 m (well inside the 0.5 m tolerance).
 */
function solveWallHalf(s, t, z, ly, side) {
  // 統合時修正：壁の位置は halfOpen(s, t) そのもの（wallDist と同じ式）。もとの二分探索は halfBase±36 m の範囲しか探さず、
  // 張り出し・亀裂・最小幅で外れた所では壁の見た目が当たり判定から最大15 mずれていた
  return Math.max(4, halfOpen(s, t));
}

function isInStrataBand(t) {
  for (let i = 0; i < STRATA_H.length; i++) {
    if (Math.abs(t - STRATA_H[i]) <= STRATA_HALF) return true;
  }
  return false;
}

/**
 * Build one 200 m canyon wall segment with 3 shared LOD index buffers.
 */
function buildWallSegment(THREE, segIdx, lodIndices, mat, pc) {
  const sStart = segIdx * SEG_LEN;
  const vCount = SEG_ROWS * SEG_COLS;
  const positions = new Float32Array(vCount * 3);
  const normals = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const colors = new Float32Array(vCount * 3);

  for (let r = 0; r < SEG_ROWS; r++) {
    const s = sStart + (r / (SEG_ROWS - 1)) * SEG_LEN;
    const z = zOfS(s);
    const cX = cx(z);
    const fl = canyonFloor(s);
    const H = wallH(s);
    const rm = rimAt(s);
    const halfTopL = solveWallHalf(s, H, z, fl + H, -1);
    const halfTopR = solveWallHalf(s, H, z, fl + H, 1);
    const halfBotL = solveWallHalf(s, 0, z, fl, -1);
    const halfBotR = solveWallHalf(s, 0, z, fl, 1);

    for (let c = 0; c < SEG_COLS; c++) {
      let x, y, t;
      let dark = 1.0;

      if (c <= 4) {
        // Left rim lip: c=0 is 20m outward, c=4 is rim edge
        const f = (4 - c) / 4; // 1 at outer lip, 0 at rim edge
        x = cX - halfTopL - 20 * f;
        y = rm + 6 * noise(x / 120, z / 120) * f;
        t = H;
      } else if (c < 20) {
        // Left wall: c=4..20 maps t from H down to 0
        const u = (c - 4) / 16;
        t = H * (1 - u);
        y = fl + t;
        const h = solveWallHalf(s, t, z, y, -1);
        x = cX - h;
        if (isInStrataBand(t)) dark = 0.75;
      } else if (c <= 28) {
        // Canyon floor: c=20..28 maps left edge to right edge
        const u = (c - 20) / 8;
        x = (cX - halfBotL) + (halfBotL + halfBotR) * u;
        y = fl;
        t = 0;
      } else if (c < 44) {
        // Right wall: c=28..44 maps t from 0 up to H
        const u = (c - 28) / 16;
        t = H * u;
        y = fl + t;
        const h = solveWallHalf(s, t, z, y, 1);
        x = cX + h;
        if (isInStrataBand(t)) dark = 0.75;
      } else {
        // Right rim lip: c=44 is rim edge, c=48 is 20m outward
        const f = (c - 44) / 4;
        x = cX + halfTopR + 20 * f;
        y = rm + 6 * noise(x / 120, z / 120) * f;
        t = H;
      }

      const idx = r * SEG_COLS + c;
      const o3 = idx * 3;
      const o2 = idx * 2;
      positions[o3] = x;
      positions[o3 + 1] = y;
      positions[o3 + 2] = z;
      uvs[o2] = c / (SEG_COLS - 1);
      uvs[o2 + 1] = s / 100;
      colors[o3] = dark;
      colors[o3 + 1] = dark;
      colors[o3 + 2] = dark;
    }
  }

  computeGridNormals(positions, normals, SEG_ROWS, SEG_COLS, 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(lodIndices[pc ? 0 : 1]);
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;

  const sMid = sStart + SEG_LEN * 0.5;
  const zMid = zOfS(sMid);
  return {
    index: segIdx,
    sStart,
    sEnd: sStart + SEG_LEN,
    center: new THREE.Vector3(cx(zMid), canyonFloor(sMid) + wallH(sMid) * 0.5, zMid),
    mesh,
    geo,
    lod: pc ? 0 : 1,
    rows: SEG_ROWS,
    cols: SEG_COLS,
  };
}

/**
 * Build one ice arch spanning from wall to wall at s, with 8 collision boxes along u.
 */
function buildArch(THREE, spec, idx, mat, pc) {
  const s = spec.s;
  const z = zOfS(s);
  const cX = cx(z);
  const fl = canyonFloor(s);
  const w = width(s) + 32; // anchor slightly into both walls
  const h = spec.height;
  const thickness = spec.thickness;
  const steps = 24;
  const radial = pc ? 8 : 6;

  const pts = [];
  const radii = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const px = cX + (u - 0.5) * w;
    const py = fl + h + 25 * Math.sin(Math.PI * u) - 25;
    const pz = z;
    pts.push(new THREE.Vector3(px, py, pz));
    const n = (noise(u * 6, idx * 3.7 + 1.1) * 2 - 1) * 3;
    radii.push(Math.max(4, thickness * 0.5 + n));
  }

  const vCount = (steps + 1) * (radial + 1);
  const positions = new Float32Array(vCount * 3);
  const normals = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const indices = [];

  const tangent = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const binorm = new THREE.Vector3();
  const norm = new THREE.Vector3();

  for (let i = 0; i <= steps; i++) {
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(steps, i + 1)];
    tangent.subVectors(pNext, pPrev).normalize();
    binorm.crossVectors(tangent, up);
    if (binorm.lengthSq() < 1e-4) binorm.set(0, 0, 1);
    else binorm.normalize();
    norm.crossVectors(binorm, tangent).normalize();

    const p = pts[i];
    const rad = radii[i];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const nx = norm.x * ca + binorm.x * sa;
      const ny = norm.y * ca + binorm.y * sa;
      const nz = norm.z * ca + binorm.z * sa;

      const vi = i * (radial + 1) + j;
      const o3 = vi * 3;
      const o2 = vi * 2;
      positions[o3] = p.x + nx * rad;
      positions[o3 + 1] = p.y + ny * rad;
      positions[o3 + 2] = p.z + nz * rad;
      normals[o3] = nx;
      normals[o3 + 1] = ny;
      normals[o3 + 2] = nz;
      uvs[o2] = i / steps;
      uvs[o2 + 1] = j / radial;
    }
  }

  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = (i + 1) * (radial + 1) + j;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = pc;
  mesh.receiveShadow = true;

  // 8 collision boxes along u
  const boxes = [];
  const boxSegs = 8;
  const segStep = steps / boxSegs;
  for (let b = 0; b < boxSegs; b++) {
    const i0 = Math.floor(b * segStep);
    const i1 = Math.min(steps, Math.ceil((b + 1) * segStep));
    let x0 = Infinity, y0 = Infinity, z0 = Infinity;
    let x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = i0; i <= i1; i++) {
      const p = pts[i];
      const r = radii[i];
      if (p.x - r < x0) x0 = p.x - r;
      if (p.y - r < y0) y0 = p.y - r;
      if (p.z - r < z0) z0 = p.z - r;
      if (p.x + r > x1) x1 = p.x + r;
      if (p.y + r > y1) y1 = p.y + r;
      if (p.z + r > z1) z1 = p.z + r;
    }
    boxes.push([x0, y0, z0, x1, y1, z1]);
  }

  return {
    index: idx,
    s,
    z,
    unstable: !!spec.unstable,
    broken: false,
    center: new THREE.Vector3(cX, fl + h, z),
    width: w,
    height: h,
    thickness,
    mesh,
    geo,
    boxes,
  };
}

/**
 * Build the glacier icefall backdrop behind the basin (s = 12800..14000, 3000 m wide, 120 x 40 grid).
 */
function buildIcefall(THREE, mat, pc) {
  const cols = 121; // 120 intervals
  const rows = 41;  // 40 intervals
  const vCount = rows * cols;
  const positions = new Float32Array(vCount * 3);
  const normals = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const colors = new Float32Array(vCount * 3);

  const s0 = 12800;
  const s1 = 14000;
  const halfW = 1500;

  for (let r = 0; r < rows; r++) {
    const v = r / (rows - 1);
    const s = s0 + (s1 - s0) * v;
    const z = zOfS(s);
    const cX = cx(z);
    for (let c = 0; c < cols; c++) {
      const u = c / (cols - 1);
      const x = cX + (u - 0.5) * halfW * 2;
      const y = FLOOR_Y + icefallH(x, z);
      const idx = r * cols + c;
      const o3 = idx * 3;
      const o2 = idx * 2;
      positions[o3] = x;
      positions[o3 + 1] = y;
      positions[o3 + 2] = z;
      uvs[o2] = u * 10;
      uvs[o2 + 1] = v * 4;
      const shade = 0.88 + 0.12 * Math.min(1, (y - FLOOR_Y) / 700);
      colors[o3] = shade;
      colors[o3 + 1] = shade;
      colors[o3 + 2] = 1.0;
    }
  }

  computeGridNormals(positions, normals, rows, cols, 1);

  const lodIndices = [
    buildGridIndices(THREE, rows, cols, 1),
    buildGridIndices(THREE, rows, cols, 2),
    buildGridIndices(THREE, rows, cols, 4),
  ];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(lodIndices[pc ? 0 : 1]);
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;

  const zMid = zOfS(13400);
  return {
    mesh,
    geo,
    lodIndices,
    lod: pc ? 0 : 1,
    center: new THREE.Vector3(cx(zMid), FLOOR_Y + 350, zMid),
  };
}

/**
 * Build the frozen lake sheet (y = 40.05) covering the basin outside Hakuro's footprint,
 * plus instanced ice floes.
 */
function buildFrozenLake(THREE, mats, pc, fp) {
  const zNear = zOfS(9600);
  const zFar = zOfS(12780);
  const xMin = -1000;
  const xMax = 1000;
  const nx = 40;
  const nz = 56;
  const dx = (xMax - xMin) / nx;
  const dz = (zFar - zNear) / nz; // negative

  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let iz = 0; iz <= nz; iz++) {
    const z = zNear + iz * dz;
    for (let ix = 0; ix <= nx; ix++) {
      const x = xMin + ix * dx;
      positions.push(x, FLOOR_Y + 0.05, z);
      normals.push(0, 1, 0);
      uvs.push(ix / nx, iz / nz);
    }
  }

  const stride = nx + 1;
  for (let iz = 0; iz < nz; iz++) {
    const zc = zNear + (iz + 0.5) * dz;
    const s = sOfZ(zc);
    const halfW = width(s) * 0.5 + 80;
    const cX = cx(zc);
    for (let ix = 0; ix < nx; ix++) {
      const xc = xMin + (ix + 0.5) * dx;
      // Skip cells outside the basin width
      if (Math.abs(xc - cX) > halfW) continue;
      // Cut out Hakuro port footprint
      if (xc >= fp.x0 - 10 && xc <= fp.x1 + 10 && zc >= fp.z0 - 10 && zc <= fp.z1 + 10) continue;

      const a = iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const lakeGeo = new THREE.BufferGeometry();
  lakeGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  lakeGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  lakeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  lakeGeo.setIndex(indices);
  lakeGeo.computeBoundingSphere();

  const lakeMesh = new THREE.Mesh(lakeGeo, mats.lakeIce);
  lakeMesh.receiveShadow = true;

  // Floes: flattened 8-sided prism, 120 on PC, 40 on phone, seeded on the lake only
  const floeCount = pc ? 120 : 40;
  const floeGeo = new THREE.CylinderGeometry(0.95, 1.0, 1, 8);
  const floesMesh = new THREE.InstancedMesh(floeGeo, mats.iceClear, floeCount);
  floesMesh.receiveShadow = true;
  floesMesh.castShadow = false;

  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  let placed = 0;
  for (let attempt = 0; attempt < floeCount * 8 && placed < floeCount; attempt++) {
    const u = hash1(attempt * 1.73 + 901);
    const v = hash1(attempt * 2.41 + 1403);
    const z = zNear + v * (zFar - zNear);
    const s = sOfZ(z);
    const halfW = width(s) * 0.45;
    const x = cx(z) + (u * 2 - 1) * halfW;
    if (x >= fp.x0 - 45 && x <= fp.x1 + 45 && z >= fp.z0 - 45 && z <= fp.z1 + 45) continue;

    const r = 5 + 35 * hash1(attempt * 3.13 + 77);
    const h = 1 + 2 * hash1(attempt * 4.19 + 55);
    const yaw = hash1(attempt * 5.07 + 23) * Math.PI * 2;
    pos.set(x, FLOOR_Y + h * 0.5, z);
    quat.setFromAxisAngle(up, yaw);
    scl.set(r, h, r * (0.7 + 0.5 * hash1(attempt * 6.11 + 19)));
    m4.compose(pos, quat, scl);
    floesMesh.setMatrixAt(placed++, m4);
  }
  floesMesh.count = placed;
  floesMesh.instanceMatrix.needsUpdate = true;

  return { lakeMesh, lakeGeo, floesMesh, floeGeo };
}

/**
 * Build all static and dynamic meshes of the ice canyon stage.
 * @param {object} THREE
 * @param {object} mats - from makeMaterials()
 * @param {object} [q] - { pc, phone, portFootprint, horizonTextures, fogU }
 */
export function buildCanyon(THREE, mats, q = {}) {
  const pc = q.pc != null ? !!q.pc : !q.phone;
  const fp = q.portFootprint || { x0: -440, z0: -11920, x1: 340, z1: -10480 };

  const group = new THREE.Group();
  group.name = 'canyon_root';
  const ownedGeos = [];
  const ownedMats = [];
  const staticBoxes = [];

  // Prevent z-fighting between plateau Clipmap and canyon floor
  if (mats.snow) {
    mats.snow.polygonOffset = true;
    mats.snow.polygonOffsetFactor = 2;
    mats.snow.polygonOffsetUnits = 2;
  }

  // ---- 4a. Wall segments (48 x 200 m, 3 prebuilt LOD index buffers) ----
  const wallLodIndices = [
    buildGridIndices(THREE, SEG_ROWS, SEG_COLS, 1),
    buildGridIndices(THREE, SEG_ROWS, SEG_COLS, 2),
    buildGridIndices(THREE, SEG_ROWS, SEG_COLS, 4),
  ];
  const segments = [];
  for (let i = 0; i < SEG_COUNT; i++) {
    const seg = buildWallSegment(THREE, i, wallLodIndices, mats.ice, pc);
    segments.push(seg);
    group.add(seg.mesh);
    ownedGeos.push(seg.geo);
  }

  // ---- 4b. Basin & plateau Clipmap ----
  const clipmap = new Clipmap(THREE, floorAt, {
    size: 24000,
    res: pc ? 1024 : 512,
    levels: pc ? 6 : 5,
    cell: pc ? 4 : 6,
    center: [0, -6000],
    pc,
    material: mats.snow,
    receiveShadow: true,
    castShadow: false,
  });
  group.add(clipmap.group);

  // ---- 4c. Arches (4 in S1 + 2 unstable in S2) ----
  const archSpecs = [
    { s: 700, height: 120, thickness: 18 + 12 * hash1(11), unstable: false },
    { s: 1400, height: 160, thickness: 18 + 12 * hash1(12), unstable: false },
    { s: 2100, height: 200, thickness: 18 + 12 * hash1(13), unstable: false },
    { s: 2700, height: 140, thickness: 18 + 12 * hash1(14), unstable: false },
    { s: 3700, height: 90, thickness: 18, unstable: true },
    { s: 4600, height: 90, thickness: 18, unstable: true },
  ];
  const arches = [];
  for (let i = 0; i < archSpecs.length; i++) {
    const arch = buildArch(THREE, archSpecs[i], i, mats.iceClear, pc);
    arches.push(arch);
    group.add(arch.mesh);
    ownedGeos.push(arch.geo);
  }

  // ---- 4d. Icicles (1 InstancedMesh: 12 clusters x 30 PC / 12 phone) ----
  const conesPerCluster = pc ? 30 : 12;
  const clusterCount = 12;
  const totalIcicles = clusterCount * conesPerCluster;
  const icicleGeo = new THREE.ConeGeometry(0.08, 1, 6);
  icicleGeo.rotateX(Math.PI); // point tip downward (-Y)
  icicleGeo.translate(0, -0.5, 0); // origin at top base
  const iciclesMesh = new THREE.InstancedMesh(icicleGeo, mats.iceClear, totalIcicles);
  iciclesMesh.castShadow = false;
  iciclesMesh.receiveShadow = true;
  ownedGeos.push(icicleGeo);

  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  const icicleCenters = [];

  const overhangS = [400, 1050, 1750, 2400, 3500, 4800];
  let icIdx = 0;
  for (let cl = 0; cl < clusterCount; cl++) {
    let baseX, baseY, baseZ, spanX;
    if (cl < arches.length) {
      const a = arches[cl];
      baseX = a.center.x;
      baseY = a.center.y - a.thickness * 0.45;
      baseZ = a.center.z;
      spanX = a.width * 0.35;
    } else {
      const s = overhangS[cl - arches.length];
      const z = zOfS(s);
      const side = (cl % 2 === 0) ? -1 : 1;
      const fl = canyonFloor(s);
      const t = 110 + 40 * hash1(cl + 71);
      baseX = cx(z) + side * (halfOpen(s, t) - 6);
      baseY = fl + t;
      baseZ = z;
      spanX = 16;
    }
    icicleCenters.push(new THREE.Vector3(baseX, baseY, baseZ));
    for (let j = 0; j < conesPerCluster; j++) {
      const seed = cl * 97 + j;
      const ox = (hash1(seed + 1) * 2 - 1) * spanX;
      const oz = (hash1(seed + 2) * 2 - 1) * 8;
      const len = 6 + 14 * hash1(seed + 3);
      pos.set(baseX + ox, baseY, baseZ + oz);
      scl.set(len, len, len);
      m4.compose(pos, quat, scl);
      iciclesMesh.setMatrixAt(icIdx++, m4);
    }
  }
  iciclesMesh.instanceMatrix.needsUpdate = true;
  group.add(iciclesMesh);

  // ---- S2 Ice Shelves (6 ledges) & Ice Caves (3 mouths) ----
  const shelfS = [3300, 3700, 4100, 4500, 4900, 5300];
  const shelves = [];
  const shelfGeos = [];
  for (let i = 0; i < shelfS.length; i++) {
    const s = shelfS[i];
    const z = zOfS(s);
    const fl = canyonFloor(s);
    const side = (i % 2 === 0) ? -1 : 1;
    const h = 60 + 30 * hash1(i + 31);
    const wallX = cx(z) + side * halfOpen(s, h);
    const shelfW = 25;
    const shelfD = 40;
    const shelfH = 12;
    const sx = wallX - side * (shelfW * 0.4);
    const sy = fl + h;
    const g = new THREE.BoxGeometry(shelfW, shelfH, shelfD);
    g.translate(sx, sy - shelfH * 0.5, z);
    shelfGeos.push(g);

    const box = [
      sx - shelfW * 0.5, sy - shelfH, z - shelfD * 0.5,
      sx + shelfW * 0.5, sy, z + shelfD * 0.5,
    ];
    staticBoxes.push(box);
    shelves.push({
      index: i,
      s,
      side,
      pos: new THREE.Vector3(sx, sy, z),
      podPos: [sx, sy, z],
      box,
    });
  }
  const mergedShelvesGeo = mergeGeometries(THREE, shelfGeos, true);
  for (let i = 0; i < shelfGeos.length; i++) shelfGeos[i].dispose();
  const shelvesMesh = new THREE.Mesh(mergedShelvesGeo, mats.ice);
  shelvesMesh.receiveShadow = true;
  shelvesMesh.castShadow = pc;
  group.add(shelvesMesh);
  ownedGeos.push(mergedShelvesGeo);

  const caveS = [3600, 4400, 5100];
  const caves = [];
  const caveMat = new THREE.MeshBasicMaterial({ color: 0x091a2e, fog: false });
  const caveGlowMat = new THREE.MeshBasicMaterial({ color: 0xff2818, transparent: true, opacity: 0.45, fog: false });
  ownedMats.push(caveMat, caveGlowMat);
  const caveShellGeos = [];
  for (let i = 0; i < caveS.length; i++) {
    const s = caveS[i];
    const z = zOfS(s);
    const fl = canyonFloor(s);
    const side = (i % 2 === 0) ? 1 : -1;
    const wallX = cx(z) + side * halfOpen(s, 45);
    const cg = new THREE.BoxGeometry(16, 40, 50);
    cg.translate(wallX + side * 4, fl + 30, z);
    caveShellGeos.push(cg);

    const glowGeo = new THREE.PlaneGeometry(36, 22);
    const glowMesh = new THREE.Mesh(glowGeo, caveGlowMat);
    glowMesh.position.set(wallX - side * 5, fl + 30, z);
    glowMesh.rotation.y = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    glowMesh.visible = true;
    group.add(glowMesh);
    ownedGeos.push(glowGeo);

    caves.push({
      index: i,
      s,
      z,
      side,
      spawnPos: new THREE.Vector3(wallX - side * 18, fl + 35, z),
      glowMesh,
    });
  }
  const mergedCavesGeo = mergeGeometries(THREE, caveShellGeos, false);
  for (let i = 0; i < caveShellGeos.length; i++) caveShellGeos[i].dispose();
  const cavesMesh = new THREE.Mesh(mergedCavesGeo, caveMat);
  group.add(cavesMesh);
  ownedGeos.push(mergedCavesGeo);

  // ---- 4e. Dam at s = 8600, Sluice Gate, Alcove, and Maintenance Pad ----
  const damS = 8600;
  const zDam = zOfS(damS);
  const xDam = cx(zDam);
  const flDam = canyonFloor(damS);
  const damW = width(damS) + 60;
  const damH = 260;
  const damThick = 60;
  const gateW = 90;
  const gateH = 70;
  const halfGate = gateW * 0.5;
  const flankW = Math.max(40, (damW - gateW) * 0.5);

  const damFlankGeos = [];
  const damCenterGeos = [];
  const layerCount = 5;
  const layerH = damH / layerCount;

  for (let l = 0; l < layerCount; l++) {
    const y0 = flDam + l * layerH;
    const y1 = y0 + layerH;
    const jitter = (hash1(l * 13 + 501) * 2 - 1) * 6;
    const thick = damThick + jitter;

    // Left flank
    const lg = new THREE.BoxGeometry(flankW, layerH, thick);
    lg.translate(xDam - halfGate - flankW * 0.5, (y0 + y1) * 0.5, zDam);
    damFlankGeos.push(lg);

    // Right flank (leave alcove cutout on bottom layer at x = xDam + 70)
    const rg = new THREE.BoxGeometry(flankW, layerH, thick);
    rg.translate(xDam + halfGate + flankW * 0.5, (y0 + y1) * 0.5, zDam);
    damFlankGeos.push(rg);

    // Center column above the gate opening (breakable by thick laser)
    if (y1 > flDam + gateH) {
      const cy0 = Math.max(y0, flDam + gateH);
      const ch = y1 - cy0;
      if (ch > 1) {
        const cg = new THREE.BoxGeometry(gateW, ch, thick);
        cg.translate(xDam, cy0 + ch * 0.5, zDam);
        damCenterGeos.push(cg);
      }
    }
  }

  const damFlanksGeo = mergeGeometries(THREE, damFlankGeos, true);
  for (let i = 0; i < damFlankGeos.length; i++) damFlankGeos[i].dispose();
  const damFlanksMesh = new THREE.Mesh(damFlanksGeo, mats.ice);
  damFlanksMesh.castShadow = pc;
  damFlanksMesh.receiveShadow = true;
  group.add(damFlanksMesh);
  ownedGeos.push(damFlanksGeo);

  const damCenterGeo = mergeGeometries(THREE, damCenterGeos, true);
  for (let i = 0; i < damCenterGeos.length; i++) damCenterGeos[i].dispose();
  const damCenterMesh = new THREE.Mesh(damCenterGeo, mats.ice);
  damCenterMesh.castShadow = pc;
  damCenterMesh.receiveShadow = true;
  group.add(damCenterMesh);
  ownedGeos.push(damCenterGeo);

  const damLeftBox = [
    xDam - halfGate - flankW, flDam - 5, zDam - damThick * 0.5,
    xDam - halfGate, flDam + damH, zDam + damThick * 0.5,
  ];
  const damRightBox = [
    xDam + halfGate, flDam - 5, zDam - damThick * 0.5,
    xDam + halfGate + flankW, flDam + damH, zDam + damThick * 0.5,
  ];
  const damCenterBox = [
    xDam - halfGate, flDam + gateH, zDam - damThick * 0.5,
    xDam + halfGate, flDam + damH, zDam + damThick * 0.5,
  ];
  staticBoxes.push(damLeftBox, damRightBox);

  // Sluice gate: 6 vertical iron plates (15 x 70 x 4 m each) merged into 1 draw call
  const plateGeos = [];
  for (let p = 0; p < 6; p++) {
    const pg = new THREE.BoxGeometry(14.6, gateH, 4);
    pg.translate(xDam - halfGate + 7.5 + p * 15, flDam + gateH * 0.5, zDam);
    plateGeos.push(pg);
  }
  const gateGeo = mergeGeometries(THREE, plateGeos, false);
  for (let i = 0; i < plateGeos.length; i++) plateGeos[i].dispose();
  const gateMesh = new THREE.Mesh(gateGeo, mats.metal);
  gateMesh.castShadow = pc;
  gateMesh.receiveShadow = true;
  group.add(gateMesh);
  ownedGeos.push(gateGeo);

  const gateBoxes = [
    [xDam - halfGate, flDam, zDam - 3, xDam + halfGate, flDam + gateH, zDam + 3],
  ];

  // Alcove frame & Maintenance Pad at x = xDam + 70, floor + 18 (30 x 30 x 1 m)
  const padX = xDam + 70;
  const padZ = zDam + 46;
  const padY = flDam + 18;
  const padTop = padY + 0.5;
  const padGeo = new THREE.BoxGeometry(30, 1, 30);
  const padMesh = new THREE.Mesh(padGeo, mats.decal);
  padMesh.position.set(padX, padY, padZ);
  padMesh.receiveShadow = true;
  group.add(padMesh);
  ownedGeos.push(padGeo);

  // Alcove support ledge & side ribs (merged into metal frame)
  const metalStaticGeos = [];
  const ledgeGeo = new THREE.BoxGeometry(60, 18, 40);
  ledgeGeo.translate(padX, flDam + 9, padZ);
  metalStaticGeos.push(ledgeGeo);
  const alcoveRoofGeo = new THREE.BoxGeometry(60, 4, 40);
  alcoveRoofGeo.translate(padX, flDam + 68, padZ);
  metalStaticGeos.push(alcoveRoofGeo);

  // ---- 4f. Tunnel behind the gate (400 m long, 90 x 70 m) ----
  const tunLen = 400;
  const tunZ0 = zDam - damThick * 0.5;
  const tunZMid = tunZ0 - tunLen * 0.5;
  const tunRoof = new THREE.BoxGeometry(gateW + 12, 8, tunLen);
  tunRoof.translate(xDam, flDam + gateH + 4, tunZMid);
  metalStaticGeos.push(tunRoof);
  const tunWallL = new THREE.BoxGeometry(6, gateH, tunLen);
  tunWallL.translate(xDam - halfGate - 3, flDam + gateH * 0.5, tunZMid);
  metalStaticGeos.push(tunWallL);
  const tunWallR = new THREE.BoxGeometry(6, gateH, tunLen);
  tunWallR.translate(xDam + halfGate + 3, flDam + gateH * 0.5, tunZMid);
  metalStaticGeos.push(tunWallR);

  // ---- 4g. Pipes along the right wall (s = 6000 to port at floor + 120) ----
  const pipePts = [];
  for (let s = 6000; s <= 10800; s += 200) {
    const z = zOfS(s);
    const fl = canyonFloor(s);
    const x = cx(z) + Math.min(halfBase(s, 120) - 6, 480);
    pipePts.push(new THREE.Vector3(x, fl + 120, z));
  }
  const pipeCurve = new THREE.CatmullRomCurve3(pipePts);
  const pipeGeo = new THREE.TubeGeometry(pipeCurve, pc ? 300 : 120, 1.5, pc ? 8 : 6, false);
  metalStaticGeos.push(pipeGeo);

  const mergedMetalGeo = mergeGeometries(THREE, metalStaticGeos, false);
  for (let i = 0; i < metalStaticGeos.length; i++) metalStaticGeos[i].dispose();
  const metalStaticMesh = new THREE.Mesh(mergedMetalGeo, mats.metal);
  metalStaticMesh.receiveShadow = true;
  metalStaticMesh.castShadow = pc;
  group.add(metalStaticMesh);
  ownedGeos.push(mergedMetalGeo);

  // All amber lamps (tunnel 2 rows every 25 m + pipe every 50 m + 2 alcove pad lamps) in ONE InstancedMesh
  const lampPositions = [];
  for (let d = 25; d < tunLen; d += 25) {
    const lz = tunZ0 - d;
    lampPositions.push([xDam - halfGate + 4, flDam + gateH - 6, lz]);
    lampPositions.push([xDam + halfGate - 4, flDam + gateH - 6, lz]);
  }
  for (let s = 6000; s <= 10800; s += 50) {
    const u = (s - 6000) / (10800 - 6000);
    const pt = pipeCurve.getPoint(Math.min(1, Math.max(0, u)));
    lampPositions.push([pt.x - 2.2, pt.y + 2.2, pt.z]);
  }
  lampPositions.push([padX - 16, padTop + 12, padZ - 14]);
  lampPositions.push([padX + 16, padTop + 12, padZ - 14]);

  const lampGeo = new THREE.BoxGeometry(2.4, 1.8, 3.2);
  const lampsMesh = new THREE.InstancedMesh(lampGeo, mats.lamp, lampPositions.length);
  for (let i = 0; i < lampPositions.length; i++) {
    const lp = lampPositions[i];
    pos.set(lp[0], lp[1], lp[2]);
    scl.set(1, 1, 1);
    m4.compose(pos, quat, scl);
    lampsMesh.setMatrixAt(i, m4);
  }
  lampsMesh.instanceMatrix.needsUpdate = true;
  group.add(lampsMesh);
  ownedGeos.push(lampGeo);

  // ---- 4i. Frozen Lake & Floes ----
  const lakeBuilt = buildFrozenLake(THREE, mats, pc, fp);
  group.add(lakeBuilt.lakeMesh, lakeBuilt.floesMesh);
  ownedGeos.push(lakeBuilt.lakeGeo, lakeBuilt.floeGeo);

  // ---- 4j. Glacier Icefall Backdrop ----
  const icefall = buildIcefall(THREE, mats.ice, pc);
  group.add(icefall.mesh);
  ownedGeos.push(icefall.geo);

  // ---- Optional D2 Horizon Mountain Cards ----
  const horizonCards = [];
  if (Array.isArray(q.horizonTextures) && q.horizonTextures.length > 0) {
    const cardSpecs = [
      { x: -3400, y: 850, z: -6800, w: 6200, h: 1600, ry: 0.42 },
      { x: 3600, y: 820, z: -6500, w: 6200, h: 1550, ry: -0.45 },
      { x: 0, y: 950, z: -13800, w: 7200, h: 1700, ry: 0 },
    ];
    for (let i = 0; i < Math.min(cardSpecs.length, q.horizonTextures.length); i++) {
      const hTex = q.horizonTextures[i];
      if (!hTex) continue;
      const cs = cardSpecs[i];
      const cGeo = new THREE.PlaneGeometry(cs.w, cs.h);
      const cMat = new THREE.MeshBasicMaterial({
        map: hTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.85,
      });
      if (q.fogU) applyStageFog(cMat, q.fogU);
      const cMesh = new THREE.Mesh(cGeo, cMat);
      cMesh.position.set(cs.x, cs.y, cs.z);
      cMesh.rotation.y = cs.ry;
      group.add(cMesh);
      horizonCards.push(cMesh);
      ownedGeos.push(cGeo);
      ownedMats.push(cMat);
    }
  }

  // ---- Zero-allocation LOD & Clipmap update ----
  const cullDist = pc ? 12500 : 4800;
  const cullDist2 = cullDist * cullDist;

  function update(camPos) {
    if (!camPos) return;
    clipmap.update(camPos);

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const dx = camPos.x - seg.center.x;
      const dy = camPos.y - seg.center.y;
      const dz = camPos.z - seg.center.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      const vis = d2 <= cullDist2;
      seg.mesh.visible = vis;
      if (!vis) continue;

      let lod = d2 < 2500 * 2500 ? 0 : d2 < 5000 * 5000 ? 1 : 2;
      if (!pc && lod < 2) lod++;
      if (lod !== seg.lod) {
        seg.lod = lod;
        seg.geo.setIndex(wallLodIndices[lod]);
      }
    }

    // Icefall LOD
    {
      const dx = camPos.x - icefall.center.x;
      const dy = camPos.y - icefall.center.y;
      const dz = camPos.z - icefall.center.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      let lod = d2 < 2500 * 2500 ? 0 : d2 < 5000 * 5000 ? 1 : 2;
      if (!pc && lod < 2) lod++;
      if (lod !== icefall.lod) {
        icefall.lod = lod;
        icefall.geo.setIndex(icefall.lodIndices[lod]);
      }
    }
  }

  function dispose() {
    clipmap.dispose();
    for (let i = 0; i < ownedGeos.length; i++) ownedGeos[i].dispose();
    for (let i = 0; i < ownedMats.length; i++) ownedMats[i].dispose();
  }

  return {
    group,
    segments,
    arches,
    shelves,
    caves,
    dam: {
      s: damS,
      z: zDam,
      x: xDam,
      floor: flDam,
      flanksMesh: damFlanksMesh,
      centerMesh: damCenterMesh,
      centerBoxes: [damCenterBox],
      flankBoxes: [damLeftBox, damRightBox],
      broken: false,
    },
    gate: {
      mesh: gateMesh,
      boxes: gateBoxes,
      openY: 0,
      opened: false,
    },
    pad: {
      mesh: padMesh,
      center: new THREE.Vector3(padX, padTop, padZ),
      top: padTop,
      half: 15,
      x0: padX - 15,
      x1: padX + 15,
      z0: padZ - 15,
      z1: padZ + 15,
    },
    lake: lakeBuilt.lakeMesh,
    floes: lakeBuilt.floesMesh,
    icefall,
    clipmap,
    pipes: metalStaticMesh,
    lamps: lampsMesh,
    icicles: iciclesMesh,
    icicleCenters,
    horizonCards,
    staticBoxes,
    update,
    dispose,
  };
}
