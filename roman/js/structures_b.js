import * as THREE from 'three';

export const STRUCTURE_NAMES = ['carrier', 'asteroids', 'wreck'];

const GRID_TILE_SIZE = 100;
// [Claude追記] 傾いた船体の当たり判定を埋める立方体の一辺(m)
const VOX = 12; // 100m per texture repeat (100m bold, 10m thin)

/**
 * Deterministic PRNG (mulberry32). Fixed-seed PRNG only.
 * @param {number} seed
 * @returns {() => number}
 */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randRange(rng, min, max) {
  return min + (max - min) * rng();
}

function randInt(rng, min, max) {
  return Math.floor(randRange(rng, min, max + 1));
}

let sharedGridTexture = null;

/**
 * Creates a single shared grayscale grid texture (100m bold lines, 10m thin lines).
 * Uses HTMLCanvasElement in browser environments and falls back to DataTexture in Node.js.
 * @returns {THREE.Texture}
 */
function getGridTexture() {
  if (sharedGridTexture) {
    return sharedGridTexture;
  }

  const size = 500; // 5px per meter -> 50px per 10m, 500px per 100m
  const minorStep = 50; // 10m

  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    // 10m thin lines
    ctx.strokeStyle = '#c4c9d1';
    ctx.lineWidth = 2;
    for (let i = minorStep; i < size; i += minorStep) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }

    // 100m bold lines along tile boundary
    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 6;
    ctx.strokeRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    sharedGridTexture = tex;
    return tex;
  }

  // Headless Node.js fallback with identical 100m bold / 10m thin grid
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const yBold = y < 3 || y >= size - 3;
    const yThin = !yBold && (y % minorStep === 0 || y % minorStep === minorStep - 1);
    for (let x = 0; x < size; x++) {
      const xBold = x < 3 || x >= size - 3;
      const xThin = !xBold && (x % minorStep === 0 || x % minorStep === minorStep - 1);

      let r = 255;
      let g = 255;
      let b = 255;
      if (xBold || yBold) {
        r = 107;
        g = 114;
        b = 128; // #6b7280
      } else if (xThin || yThin) {
        r = 196;
        g = 201;
        b = 209; // #c4c9d1
      }
      const idx = (y * size + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  sharedGridTexture = tex;
  return tex;
}

/**
 * Creates a MeshStandardMaterial with grayscale color (#6b7280-#d1d5db) and shared grid texture.
 * @param {string|number} colorHex
 * @returns {THREE.MeshStandardMaterial}
 */
function createGrayMaterial(colorHex) {
  return new THREE.MeshStandardMaterial({
    color: colorHex,
    map: getGridTexture(),
    roughness: 0.85,
    metalness: 0.15,
  });
}

/**
 * Creates a BoxGeometry whose UVs are scaled to world dimensions (1.0 UV = 100m).
 * @param {number} w
 * @param {number} h
 * @param {number} d
 * @returns {THREE.BoxGeometry}
 */
function createWorldUVBoxGeometry(w, h, d) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  // BoxGeometry face order: +X (0..3), -X (4..7), +Y (8..11), -Y (12..15), +Z (16..19), -Z (20..23)
  const faceScales = [
    [d / GRID_TILE_SIZE, h / GRID_TILE_SIZE], // +X
    [d / GRID_TILE_SIZE, h / GRID_TILE_SIZE], // -X
    [w / GRID_TILE_SIZE, d / GRID_TILE_SIZE], // +Y
    [w / GRID_TILE_SIZE, d / GRID_TILE_SIZE], // -Y
    [w / GRID_TILE_SIZE, h / GRID_TILE_SIZE], // +Z
    [w / GRID_TILE_SIZE, h / GRID_TILE_SIZE], // -Z
  ];
  for (let f = 0; f < 6; f++) {
    const [su, sv] = faceScales[f];
    const base = f * 4;
    for (let v = 0; v < 4; v++) {
      uv.setXY(base + v, uv.getX(base + v) * su, uv.getY(base + v) * sv);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Adds an axis-aligned box mesh and its exact matching collision box.
 */
function addAxisAlignedBox(group, boxes, x0, y0, z0, x1, y1, z1, material) {
  const w = x1 - x0;
  const h = y1 - y0;
  const d = z1 - z0;
  const geo = createWorldUVBoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  group.add(mesh);
  boxes.push({ b: [x0, y0, z0, x1, y1, z1] });
  return mesh;
}

/**
 * Computes bounds enclosing all meshes in the group and all collision boxes.
 */
function computeBounds(group, boxes) {
  group.updateMatrixWorld(true);
  const box3 = new THREE.Box3().setFromObject(group);
  for (let i = 0; i < boxes.length; i++) {
    const [x0, y0, z0, x1, y1, z1] = boxes[i].b;
    box3.expandByPoint(new THREE.Vector3(x0, y0, z0));
    box3.expandByPoint(new THREE.Vector3(x1, y1, z1));
  }
  return {
    min: [box3.min.x, box3.min.y, box3.min.z],
    max: [box3.max.x, box3.max.y, box3.max.z],
  };
}

/**
 * Computes the maximum-volume axis-aligned bounding box (AABB) strictly inscribed inside
 * an oriented bounding box (OBB) with center c, local half-extents (hx, hy, hz), and
 * world rotation matrix R (upper-left 3x3 of Matrix4).
 *
 * Necessary & sufficient containment condition for AABB [c - a, c + a] inside OBB:
 *   M * a <= h,  a >= 0,  where M[i][j] = |(R^T)[i][j]| = |R[j][i]|.
 * Maximizing sum_j ln(a_j) subject to A * a <= 1 (A[i][j] = M[i][j] / h[i]) is strictly concave
 * and solved globally via multiplicative KKT / MM updates, followed by exact feasibility scaling.
 *
 * @param {THREE.Vector3} center
 * @param {number} hx
 * @param {number} hy
 * @param {number} hz
 * @param {THREE.Matrix4} worldMatrix
 * @returns {[number, number, number, number, number, number]}
 */
function computeMaxInscribedAABB(center, hx, hy, hz, worldMatrix) {
  const e = worldMatrix.elements;
  // Column-major elements of Matrix4:
  // col 0 (local X axis in world): (e[0], e[1], e[2])
  // col 1 (local Y axis in world): (e[4], e[5], e[6])
  // col 2 (local Z axis in world): (e[8], e[9], e[10])
  const c0Len = Math.hypot(e[0], e[1], e[2]) || 1;
  const c1Len = Math.hypot(e[4], e[5], e[6]) || 1;
  const c2Len = Math.hypot(e[8], e[9], e[10]) || 1;

  // Row i of M is |col i of R|, i.e. row i of |R^T|
  const M = [
    [Math.abs(e[0]) / c0Len, Math.abs(e[1]) / c0Len, Math.abs(e[2]) / c0Len],
    [Math.abs(e[4]) / c1Len, Math.abs(e[5]) / c1Len, Math.abs(e[6]) / c1Len],
    [Math.abs(e[8]) / c2Len, Math.abs(e[9]) / c2Len, Math.abs(e[10]) / c2Len],
  ];
  const h = [hx, hy, hz];

  // Normalized constraint matrix A[i][j] = M[i][j] / h[i]
  const A = [
    [M[0][0] / h[0], M[0][1] / h[0], M[0][2] / h[0]],
    [M[1][0] / h[1], M[1][1] / h[1], M[1][2] / h[1]],
    [M[2][0] / h[2], M[2][1] / h[2], M[2][2] / h[2]],
  ];

  // Multiplicative MM iterations on dual simplex weights w_0 + w_1 + w_2 = 1
  const w = [1 / 3, 1 / 3, 1 / 3];
  const a = [0, 0, 0];

  for (let iter = 0; iter < 80; iter++) {
    for (let j = 0; j < 3; j++) {
      const denom = 3 * (w[0] * A[0][j] + w[1] * A[1][j] + w[2] * A[2][j]);
      a[j] = denom > 0 ? 1 / denom : 0;
    }
    let wSum = 0;
    for (let i = 0; i < 3; i++) {
      const ci = A[i][0] * a[0] + A[i][1] * a[1] + A[i][2] * a[2];
      w[i] *= ci;
      wSum += w[i];
    }
    if (wSum > 0) {
      w[0] /= wSum;
      w[1] /= wSum;
      w[2] /= wSum;
    }
  }

  // Final primal recovery and strict feasibility projection with tiny floating-point safety margin
  for (let j = 0; j < 3; j++) {
    const denom = 3 * (w[0] * A[0][j] + w[1] * A[1][j] + w[2] * A[2][j]);
    a[j] = denom > 0 ? 1 / denom : 0;
  }

  let maxRatio = 0;
  for (let i = 0; i < 3; i++) {
    const ratio = A[i][0] * a[0] + A[i][1] * a[1] + A[i][2] * a[2];
    if (ratio > maxRatio) maxRatio = ratio;
  }

  const safety = (1 - 1e-6) / (maxRatio || 1);
  const ax = a[0] * safety;
  const ay = a[1] * safety;
  const az = a[2] * safety;

  return [
    center.x - ax,
    center.y - ay,
    center.z - az,
    center.x + ax,
    center.y + ay,
    center.z + az,
  ];
}

/**
 * Slices a slender rotated OBB along its local Z-axis into `segments` sub-OBBs
 * and appends the exact max-volume inscribed AABB of each sub-OBB.
 * Every generated AABB is guaranteed 100% strictly inside the parent OBB while
 * providing collision coverage along the full length of long hulls and barrels.
 */
function pushSegmentedInscribedAABBs(boxes, mesh, hx, hy, hz, segments) {
  const count = Math.max(1, segments);
  const segHz = hz / count;
  const localPos = new THREE.Vector3();
  const worldCenter = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    const zLocal = -hz + segHz * (2 * i + 1);
    localPos.set(0, 0, zLocal);
    worldCenter.copy(localPos).applyMatrix4(mesh.matrixWorld);
    const aabb = computeMaxInscribedAABB(worldCenter, hx, hy, segHz, mesh.matrixWorld);
    boxes.push({ b: aabb });
  }
}

/**
 * [Claude追記] 傾いた箱(OBB)の当たり判定を「中に完全に収まる小さな立方体（ボクセル）」で埋め、
 * 隣り合うものを大きな軸平行の箱にまとめる。どの箱もOBBの内側にある（はみ出さない）。
 * 1つの大きな内接箱だけだと、傾いた船体の見た目の中を深く（最大44m）すり抜けられたため。
 */
function pushVoxelInscribedAABBs(boxes, mesh, hx, hy, hz, vox) {
  mesh.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(mesh.matrixWorld).invert();
  const bb = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(), new THREE.Vector3(hx * 2, hy * 2, hz * 2)).applyMatrix4(mesh.matrixWorld);
  const ox = bb.min.x, oy = bb.min.y, oz = bb.min.z;
  const nx = Math.ceil((bb.max.x - ox) / vox), ny = Math.ceil((bb.max.y - oy) / vox), nz = Math.ceil((bb.max.z - oz) / vox);
  const eps = 1e-6, p = new THREE.Vector3();
  const inside = (x, y, z) => { p.set(x, y, z).applyMatrix4(inv); return Math.abs(p.x) <= hx - eps && Math.abs(p.y) <= hy - eps && Math.abs(p.z) <= hz - eps; };
  // 格子点が内側か（立方体の8隅がすべて内側なら、その立方体は内側）
  const P = new Uint8Array((nx + 1) * (ny + 1) * (nz + 1));
  const pi = (i, j, k) => (i * (ny + 1) + j) * (nz + 1) + k;
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) for (let k = 0; k <= nz; k++) P[pi(i, j, k)] = inside(ox + i * vox, oy + j * vox, oz + k * vox) ? 1 : 0;
  const V = new Uint8Array(nx * ny * nz), vi = (i, j, k) => (i * ny + j) * nz + k;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
    let ok = 1; for (let c = 0; c < 8 && ok; c++) ok = P[pi(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))];
    V[vi(i, j, k)] = ok;
  }
  // まとめる（z→x→y の順に伸ばす）
  let n = 0;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
    if (!V[vi(i, j, k)]) continue;
    let k1 = k; while (k1 + 1 < nz && V[vi(i, j, k1 + 1)]) k1++;
    const rowOk = (a, b) => { for (let kk = k; kk <= k1; kk++) if (!V[vi(a, b, kk)]) return false; return true; };
    let i1 = i; while (i1 + 1 < nx && rowOk(i1 + 1, j)) i1++;
    let j1 = j; for (;;) { if (j1 + 1 >= ny) break; let ok = true; for (let a = i; a <= i1 && ok; a++) ok = rowOk(a, j1 + 1); if (!ok) break; j1++; }
    for (let a = i; a <= i1; a++) for (let b = j; b <= j1; b++) for (let kk = k; kk <= k1; kk++) V[vi(a, b, kk)] = 0;
    boxes.push({ b: [ox + i * vox, oy + j * vox, oz + k * vox, ox + (i1 + 1) * vox, oy + (j1 + 1) * vox, oz + (k1 + 1) * vox] });
    n++;
  }
  return n;
}

/**
 * 4-1. carrier (Mother ship ALBATROSS exterior)
 */
function buildCarrier() {
  const group = new THREE.Group();
  group.name = 'carrier';
  const boxes = [];

  const matHull = createGrayMaterial('#8a919c');
  const matDeck = createGrayMaterial('#b8bec7');
  const matIsland = createGrayMaterial('#9ca3af');
  const matProtrusion = createGrayMaterial('#6b7280');

  // Hull: 1800 (Z: -900..+900) x 120 (Y: -60..+60) x 300 (X: -150..+150), centered at origin.
  // Hangar mouth at rear (+Z): width 100 (X: -50..+50), height 50 (Y: -60+35=-25 to -60+85=+25),
  // depth 300 from rear end forward (Z: +600..+900), closed at Z=+600.
  // Decomposed into 5 exact non-overlapping boxes with zero intrusion into the hangar cavity:
  // 1. Forward solid hull (closes the back of the hangar at Z=+600)
  addAxisAlignedBox(group, boxes, -150, -60, -900, 150, 60, 600, matHull);
  // 2. Aft bottom hull (below hangar floor Y=-25)
  addAxisAlignedBox(group, boxes, -150, -60, 600, 150, -25, 900, matHull);
  // 3. Aft top hull (above hangar ceiling Y=+25)
  addAxisAlignedBox(group, boxes, -150, 25, 600, 150, 60, 900, matHull);
  // 4. Aft port wall (-X side of hangar, X=-150..-50)
  addAxisAlignedBox(group, boxes, -150, -25, 600, -50, 25, 900, matHull);
  // 5. Aft starboard wall (+X side of hangar, X=+50..+150)
  addAxisAlignedBox(group, boxes, 50, -25, 600, 150, 25, 900, matHull);

  // Flight deck: on top of hull (Y: 60..64), length 1800 (Z: -900..+900), width 400 (X: -200..+200)
  addAxisAlignedBox(group, boxes, -200, 60, -900, 200, 64, 900, matDeck);

  // Bridge (Island): width 60, height 90, depth 80.
  // Placed at starboard (+X) edge of flight deck (X: 140..200), centered at Z=0 (Z: -40..+40), on deck (Y: 64..154).
  addAxisAlignedBox(group, boxes, 140, 64, -40, 200, 154, 40, matIsland);

  // Side protrusion blocks: 40m cubes spaced every 80m along Z, 2 vertical rows on both hull sides.
  // Port side: X in [-190, -150]; Starboard side: X in [150, 190].
  // Two rows in Y: lower [-50, -10] (center -30), upper [10, 50] (center +30).
  // Z centers: -840 to +840 step 80 (22 positions, all within [-860, +860] inside hull Z [-900, +900]).
  const rowCentersY = [-30, 30];
  const sideCentersX = [-170, 170];
  const zPositions = [];
  for (let z = -840; z <= 840; z += 80) {
    zPositions.push(z);
  }

  const totalProtrusions = sideCentersX.length * rowCentersY.length * zPositions.length;
  const protrusionGeo = createWorldUVBoxGeometry(40, 40, 40);
  const protrusionInst = new THREE.InstancedMesh(protrusionGeo, matProtrusion, totalProtrusions);
  protrusionInst.castShadow = false;
  protrusionInst.receiveShadow = false;

  const dummy = new THREE.Object3D();
  let idx = 0;
  for (let sx = 0; sx < sideCentersX.length; sx++) {
    const cx = sideCentersX[sx];
    for (let ry = 0; ry < rowCentersY.length; ry++) {
      const cy = rowCentersY[ry];
      for (let zi = 0; zi < zPositions.length; zi++) {
        const cz = zPositions[zi];
        dummy.position.set(cx, cy, cz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        protrusionInst.setMatrixAt(idx++, dummy.matrix);
        boxes.push({ b: [cx - 20, cy - 20, cz - 20, cx + 20, cy + 20, cz + 20] });
      }
    }
  }
  protrusionInst.instanceMatrix.needsUpdate = true;
  protrusionInst.computeBoundingBox();
  group.add(protrusionInst);

  const bounds = computeBounds(group, boxes);
  // Spawn: rear (+Z) side, 400m behind rear end (+900), on centerline (X=0, Y=hull center 0, Z=1300)
  const spawn = [0, 0, 1300];

  return { group, boxes, bounds, spawn };
}

/**
 * Creates a displaced IcosahedronGeometry(r, 1) with per-unique-vertex radial scale in [0.9, 1.0]
 * and world-scale triplanar UVs.
 * Also guarantees that flat triangle chords never dip inside the 0.5*r collision cube's 8 corners
 * (keeping all vertex scales strictly inside [0.9, 1.0]).
 */
function createAsteroidGeometry(r, rng) {
  const geo = new THREE.IcosahedronGeometry(r, 1);
  const pos = geo.attributes.position;
  const origCoords = new Float32Array(pos.count * 3);
  const keys = new Array(pos.count);
  const scaleMap = new Map();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    origCoords[i * 3] = x;
    origCoords[i * 3 + 1] = y;
    origCoords[i * 3 + 2] = z;
    const key = `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`;
    keys[i] = key;
    if (!scaleMap.has(key)) {
      scaleMap.set(key, randRange(rng, 0.9, 1.0));
    }
  }

  // Verify flat triangle chords around the 8 corners of the 0.5*r collision cube:
  // On IcosahedronGeometry(r, 1), a flat face chord has radial factor ~0.934..0.950.
  // If all 3 vertices of a corner-facing triangle roll near 0.90, 0.90 * 0.934 = 0.841 < 0.866.
  // Raise only the vertices of any clipping face (capped at 1.0) so the 0.5*r cube is 100% strictly inside.
  const half = 0.5 * r;
  const cornerDist = half * Math.sqrt(3);
  const ray = new THREE.Ray(new THREE.Vector3(0, 0, 0), new THREE.Vector3());
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const hit = new THREE.Vector3();

  for (let pass = 0; pass < 3; pass++) {
    let adjusted = false;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          ray.direction.set(sx, sy, sz).normalize();
          for (let i = 0; i < pos.count; i += 3) {
            const s0 = scaleMap.get(keys[i]);
            const s1 = scaleMap.get(keys[i + 1]);
            const s2 = scaleMap.get(keys[i + 2]);
            vA.set(origCoords[i * 3] * s0, origCoords[i * 3 + 1] * s0, origCoords[i * 3 + 2] * s0);
            vB.set(
              origCoords[(i + 1) * 3] * s1,
              origCoords[(i + 1) * 3 + 1] * s1,
              origCoords[(i + 1) * 3 + 2] * s1
            );
            vC.set(
              origCoords[(i + 2) * 3] * s2,
              origCoords[(i + 2) * 3 + 1] * s2,
              origCoords[(i + 2) * 3 + 2] * s2
            );
            if (ray.intersectTriangle(vA, vB, vC, false, hit)) {
              const hitDist = hit.length();
              if (hitDist <= cornerDist * 1.002) {
                const factor = (cornerDist * 1.005) / hitDist;
                for (let k = 0; k < 3; k++) {
                  const key = keys[i + k];
                  const nextScale = Math.min(1.0, scaleMap.get(key) * factor);
                  scaleMap.set(key, nextScale);
                }
                adjusted = true;
              }
              break;
            }
          }
        }
      }
    }
    if (!adjusted) break;
  }

  for (let i = 0; i < pos.count; i++) {
    const s = scaleMap.get(keys[i]);
    pos.setXYZ(i, origCoords[i * 3] * s, origCoords[i * 3 + 1] * s, origCoords[i * 3 + 2] * s);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();

  // Triplanar world-dimension UVs (100m = 1.0 UV)
  const uv = geo.attributes.uv;
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i < pos.count; i += 3) {
    vA.fromBufferAttribute(pos, i);
    vB.fromBufferAttribute(pos, i + 1);
    vC.fromBufferAttribute(pos, i + 2);
    e1.subVectors(vB, vA);
    e2.subVectors(vC, vA);
    normal.crossVectors(e1, e2);

    const ax = Math.abs(normal.x);
    const ay = Math.abs(normal.y);
    const az = Math.abs(normal.z);

    for (let k = 0; k < 3; k++) {
      const vi = i + k;
      const vx = pos.getX(vi);
      const vy = pos.getY(vi);
      const vz = pos.getZ(vi);
      if (ax >= ay && ax >= az) {
        uv.setXY(vi, vz / GRID_TILE_SIZE, vy / GRID_TILE_SIZE);
      } else if (ay >= ax && ay >= az) {
        uv.setXY(vi, vx / GRID_TILE_SIZE, vz / GRID_TILE_SIZE);
      } else {
        uv.setXY(vi, vx / GRID_TILE_SIZE, vy / GRID_TILE_SIZE);
      }
    }
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * 4-2. asteroids (Asteroid belt)
 */
function buildAsteroids() {
  const rng = mulberry32(0xa57e01d5);
  const group = new THREE.Group();
  group.name = 'asteroids';
  const boxes = [];

  const grayPalette = ['#6b7280', '#7b828e', '#8a919c', '#9ca3af', '#aeb4be', '#c4c9d1', '#d1d5db'];
  const materials = grayPalette.map((hex) => createGrayMaterial(hex));

  const placed = [];
  const targetCount = 120;
  const maxRetries = 50;

  for (let i = 0; i < targetCount; i++) {
    let accepted = null;
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const r = randRange(rng, 15, 90);
      const cx = randRange(rng, -1000 + r, 1000 - r);
      const cy = randRange(rng, -300 + r, 300 - r);
      const cz = randRange(rng, -3000 + r, 3000 - r);

      let ok = true;
      for (let j = 0; j < placed.length; j++) {
        const p = placed[j];
        const minDist = r + p.r + 60;
        const dx = cx - p.x;
        const dy = cy - p.y;
        const dz = cz - p.z;
        if (dx * dx + dy * dy + dz * dz < minDist * minDist) {
          ok = false;
          break;
        }
      }
      if (ok) {
        accepted = { x: cx, y: cy, z: cz, r };
        break;
      }
    }

    if (!accepted) {
      continue;
    }

    placed.push(accepted);
    const geo = createAsteroidGeometry(accepted.r, rng);
    const mat = materials[placed.length % materials.length];
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(accepted.x, accepted.y, accepted.z);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    group.add(mesh);

    // [Claude追記] 当たり判定：中心の立方体（半辺0.5r）に、3方向の十字の板を足す（計4箱）。
    // 1箱だけだと見た目の岩に最大27mめり込めたため。板の隅は半径0.83rの球の内側＝見た目の内側に収まる
    // （頂点は0.9r以上、面の中央は約0.934倍まで凹む → 0.9×0.934≒0.84r）。check_b.mjs が全隅を光線で確認する。
    const half = 0.5 * accepted.r, rho = 0.83 * accepted.r, sa = 0.42 * rho, sc = Math.sqrt(rho * rho - 2 * sa * sa);
    const X = accepted.x, Y = accepted.y, Z = accepted.z;
    for (const [hx, hy, hz] of [[half, half, half], [sc, sa, sa], [sa, sc, sa], [sa, sa, sc]]) {
      boxes.push({ b: [X - hx, Y - hy, Z - hz, X + hx, Y + hy, Z + hz] });
    }
    mesh.userData.r = accepted.r; mesh.userData.boxCount = 4;
  }

  const bounds = computeBounds(group, boxes);
  const spawn = [0, 0, -3200];

  return { group, boxes, bounds, spawn };
}

/**
 * 4-3. wreck (Wrecked fleet debris field)
 */
function buildWreck() {
  const rng = mulberry32(0x7e4ec006);
  const group = new THREE.Group();
  group.name = 'wreck';
  const boxes = [];

  const matHullA = createGrayMaterial('#7b828e');
  const matHullB = createGrayMaterial('#8a919c');
  const matBridge = createGrayMaterial('#9ca3af');
  const matBarrel = createGrayMaterial('#6b7280');
  const matDebris = createGrayMaterial('#b8bec7');

  const shipCenters = [];
  const shipCount = 6;
  const minShipDist = 300;

  for (let s = 0; s < shipCount; s++) {
    // Ship dimensions: length 400..700 (Z), height 50..90 (Y), width 80..140 (X)
    const hullLen = randRange(rng, 400, 700);
    const hullH = randRange(rng, 50, 90);
    const hullW = randRange(rng, 80, 140);

    // Random orientation: Y 0..360 deg, X and Z ±20 deg
    const rotY = randRange(rng, 0, Math.PI * 2);
    const rotX = randRange(rng, (-20 * Math.PI) / 180, (20 * Math.PI) / 180);
    const rotZ = randRange(rng, (-20 * Math.PI) / 180, (20 * Math.PI) / 180);

    // Build ship parts in local space first so we know exact rotated extents
    const shipGroup = new THREE.Group();
    shipGroup.name = `wreck_ship_${s}`;
    shipGroup.rotation.set(rotX, rotY, rotZ, 'YXZ');

    const shipParts = [];

    // 1. Hull box
    const hullGeo = createWorldUVBoxGeometry(hullW, hullH, hullLen);
    const hullMesh = new THREE.Mesh(hullGeo, s % 2 === 0 ? matHullA : matHullB);
    hullMesh.castShadow = false;
    hullMesh.receiveShadow = false;
    shipGroup.add(hullMesh);
    const hullSegments = Math.max(4, Math.min(8, Math.round(hullLen / Math.min(hullW, hullH))));
    shipParts.push({
      mesh: hullMesh,
      hx: hullW * 0.5,
      hy: hullH * 0.5,
      hz: hullLen * 0.5,
      segments: hullSegments,
      vox: VOX, // [Claude追記]
    });

    // 2. Bridge block: width 30 x height 40 x depth 50 on top of hull
    const bridgeW = 30;
    const bridgeH = 40;
    const bridgeD = 50;
    const bridgeGeo = createWorldUVBoxGeometry(bridgeW, bridgeH, bridgeD);
    const bridgeMesh = new THREE.Mesh(bridgeGeo, matBridge);
    const bridgeZ = randRange(rng, -hullLen * 0.25, hullLen * 0.25);
    const bridgeX = randRange(rng, -hullW * 0.2, hullW * 0.2);
    bridgeMesh.position.set(bridgeX, hullH * 0.5 + bridgeH * 0.5, bridgeZ);
    bridgeMesh.castShadow = false;
    bridgeMesh.receiveShadow = false;
    shipGroup.add(bridgeMesh);
    shipParts.push({
      mesh: bridgeMesh,
      hx: bridgeW * 0.5,
      hy: bridgeH * 0.5,
      hz: bridgeD * 0.5,
      segments: 1,
      vox: VOX, // [Claude追記]
    });

    // 3. Broken turret barrels: 3..6 rods, thickness 8 (8x8), length 60..120
    // Anchored firmly on/into the hull top deck so no barrel ever floats in mid-air
    const barrelCount = randInt(rng, 3, 6);
    for (let b = 0; b < barrelCount; b++) {
      const barrelLen = randRange(rng, 60, 120);
      const barrelThick = 8;
      const barrelGeo = createWorldUVBoxGeometry(barrelThick, barrelThick, barrelLen);
      const barrelMesh = new THREE.Mesh(barrelGeo, matBarrel);
      const bx = randRange(rng, -hullW * 0.35, hullW * 0.35);
      const bz = randRange(rng, -hullLen * 0.4, hullLen * 0.4);
      const pitch = randRange(rng, -0.35, 0.35);
      const yaw = randRange(rng, 0, Math.PI * 2);
      // Place center at hull top surface so the barrel always intersects/sprouts from the hull
      barrelMesh.position.set(bx, hullH * 0.5, bz);
      barrelMesh.rotation.set(pitch, yaw, 0, 'YXZ');
      barrelMesh.castShadow = false;
      barrelMesh.receiveShadow = false;
      shipGroup.add(barrelMesh);
      shipParts.push({
        mesh: barrelMesh,
        hx: barrelThick * 0.5,
        hy: barrelThick * 0.5,
        hz: barrelLen * 0.5,
        segments: 5,
      });
    }

    // Measure rotated local bounding box so placement stays strictly inside X ±600, Y ±300, Z ±3000
    shipGroup.position.set(0, 0, 0);
    shipGroup.updateMatrixWorld(true);
    const localBounds = new THREE.Box3().setFromObject(shipGroup);
    const minCx = Math.min(0, -600 - localBounds.min.x);
    const maxCx = Math.max(0, 600 - localBounds.max.x);
    const minCy = Math.min(0, -300 - localBounds.min.y);
    const maxCy = Math.max(0, 300 - localBounds.max.y);
    const minCz = Math.min(0, -3000 - localBounds.min.z);
    const maxCz = Math.max(0, 3000 - localBounds.max.z);

    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let attempt = 0; attempt < 200; attempt++) {
      cx = randRange(rng, minCx, maxCx);
      cy = randRange(rng, minCy, maxCy);
      cz = randRange(rng, minCz, maxCz);
      let ok = true;
      for (let j = 0; j < shipCenters.length; j++) {
        const dx = cx - shipCenters[j].x;
        const dy = cy - shipCenters[j].y;
        const dz = cz - shipCenters[j].z;
        if (dx * dx + dy * dy + dz * dz < minShipDist * minShipDist) {
          ok = false;
          break;
        }
      }
      if (ok) break;
    }
    shipCenters.push({ x: cx, y: cy, z: cz });
    shipGroup.position.set(cx, cy, cz);
    group.add(shipGroup);

    // Update world matrices and compute exact max-volume inscribed AABBs for every rotated part
    shipGroup.updateMatrixWorld(true);
    for (let p = 0; p < shipParts.length; p++) {
      const part = shipParts[p];
      if (part.vox) {
        part.mesh.userData.collisionSegments = pushVoxelInscribedAABBs(boxes, part.mesh, part.hx, part.hy, part.hz, part.vox);
      } else {
        part.mesh.userData.collisionSegments = part.segments;
        pushSegmentedInscribedAABBs(boxes, part.mesh, part.hx, part.hy, part.hz, part.segments);
      }
    }
  }

  // Surrounding debris: 80 axis-aligned boxes, side length 5..25m, no rotation
  const debrisCount = 80;
  const debrisPalette = ['#9ca3af', '#aeb4be', '#b8bec7', '#c4c9d1', '#d1d5db'];
  const debrisMaterials = debrisPalette.map((hex) => createGrayMaterial(hex));

  for (let d = 0; d < debrisCount; d++) {
    const sx = randRange(rng, 5, 25);
    const sy = randRange(rng, 5, 25);
    const sz = randRange(rng, 5, 25);
    const cx = randRange(rng, -600 + sx * 0.5, 600 - sx * 0.5);
    const cy = randRange(rng, -300 + sy * 0.5, 300 - sy * 0.5);
    const cz = randRange(rng, -3000 + sz * 0.5, 3000 - sz * 0.5);
    const mat = d % 2 === 0 ? matDebris : debrisMaterials[d % debrisMaterials.length];
    addAxisAlignedBox(
      group,
      boxes,
      cx - sx * 0.5,
      cy - sy * 0.5,
      cz - sz * 0.5,
      cx + sx * 0.5,
      cy + sy * 0.5,
      cz + sz * 0.5,
      mat
    );
  }

  const bounds = computeBounds(group, boxes);
  const spawn = [0, 0, -3200];

  return { group, boxes, bounds, spawn };
}

/**
 * Builds one of the 3 megastructures by name.
 * @param {'carrier'|'asteroids'|'wreck'} name
 * @returns {{
 *   group: THREE.Group,
 *   boxes: Array<{b: [number, number, number, number, number, number]}>,
 *   bounds: {min: [number, number, number], max: [number, number, number]},
 *   spawn: [number, number, number]
 * }}
 */
export function buildStructure(name) {
  switch (name) {
    case 'carrier':
      return buildCarrier();
    case 'asteroids':
      return buildAsteroids();
    case 'wreck':
      return buildWreck();
    default:
      throw new Error(`Unknown structure name: ${name}`);
  }
}