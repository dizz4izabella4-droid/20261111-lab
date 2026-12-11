import * as THREE from 'three';

export const STRUCTURE_NAMES = ['orbital_cannon'];

// 固定シード疑似乱数（mulberry32、シード 3901）。
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 共通グリッドテクスチャ（1枚を共有、外部ファイル不使用・Node環境対応）
let sharedGridTexture = null;
function getSharedGridTexture() {
  if (sharedGridTexture) return sharedGridTexture;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const isMajor = x === 0 || y === 0 || x === size - 1 || y === size - 1;
      const isMinor = x === 32 || y === 32;
      const v = isMajor ? 150 : isMinor ? 195 : 235;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.needsUpdate = true;
  sharedGridTexture = tex;
  return tex;
}

// 灰色系パレット（#6b7280〜#d1d5db）
const GRAY_PALETTE = [
  0x6b7280,
  0x7c8594,
  0x9ca3af,
  0xb4bcc8,
  0xd1d5db,
];

function createStandardMaterial(colorHex, roughness = 0.88, metalness = 0.08) {
  return new THREE.MeshStandardMaterial({
    color: colorHex,
    map: getSharedGridTexture(),
    roughness,
    metalness,
  });
}

// 見た目と当たり判定を同一寸法・回転なしで1対1に追加する
function addAxisAlignedBox(group, boxes, x0, y0, z0, x1, y1, z1, material, isCore = false) {
  const sx = x1 - x0;
  const sy = y1 - y0;
  const sz = z1 - z0;
  if (!(sx > 0 && sy > 0 && sz > 0)) {
    throw new Error(`Invalid box dimensions: [${x0},${y0},${z0},${x1},${y1},${z1}]`);
  }
  const geo = new THREE.BoxGeometry(sx, sy, sz);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  group.add(mesh);
  if (isCore) {
    boxes.push({ b: [x0, y0, z0, x1, y1, z1], core: true });
  } else {
    boxes.push({ b: [x0, y0, z0, x1, y1, z1] });
  }
  return mesh;
}

// 同形状の軸平行箱を InstancedMesh でまとめて追加（当たり判定は個別に boxes へ登録）
function addAxisAlignedInstancedBoxes(group, boxes, centers, size, material) {
  if (centers.length === 0) return null;
  const [sx, sy, sz] = size;
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;
  const geo = new THREE.BoxGeometry(sx, sy, sz);
  const inst = new THREE.InstancedMesh(geo, material, centers.length);
  inst.castShadow = false;
  inst.receiveShadow = false;
  const mat4 = new THREE.Matrix4();
  for (let i = 0; i < centers.length; i++) {
    const [cx, cy, cz] = centers[i];
    mat4.makeTranslation(cx, cy, cz);
    inst.setMatrixAt(i, mat4);
    boxes.push({ b: [cx - hx, cy - hy, cz - hz, cx + hx, cy + hy, cz + hz] });
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingBox();
  inst.computeBoundingSphere();
  group.add(inst);
  return inst;
}

function computeBounds(boxes) {
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i].b;
    if (b[0] < minX) minX = b[0];
    if (b[1] < minY) minY = b[1];
    if (b[2] < minZ) minZ = b[2];
    if (b[3] > maxX) maxX = b[3];
    if (b[4] > maxY) maxY = b[4];
    if (b[5] > maxZ) maxZ = b[5];
  }
  return {
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
  };
}

function createHullMaterials() {
  return [
    createStandardMaterial(GRAY_PALETTE[0], 0.9, 0.14),
    createStandardMaterial(GRAY_PALETTE[1], 0.84, 0.18),
    createStandardMaterial(GRAY_PALETTE[2], 0.78, 0.22),
  ];
}

function buildOrbitalCannon() {
  const group = new THREE.Group();
  group.name = 'orbital_cannon';
  const boxes = [];
  const rand = mulberry32(3901);
  const hullMats = createHullMaterials();
  const coreMat = createStandardMaterial(GRAY_PALETTE[4], 0.55, 0.3);
  const pickHull = () => hullMats[Math.floor(rand() * hullMats.length)];

  // =========================================================================
  // 1. BREECH BLOCK (rear, -X side): X ∈ [-310, -60] (length 250 m)
  //    Main hull cross-section: Y ∈ [-85, +85] (170 m), Z ∈ [-95, +95] (190 m)
  //    Rear extension armor: X ∈ [-340, -310] -> total X ∈ [-340, +400] (740 m)
  // =========================================================================

  // 1a. Solid rear breech body behind the core bay: X ∈ [-310, -160]
  //     Split into 3 structural slices for visual paneling and thick-box count
  addAxisAlignedBox(group, boxes, -310, -85, -95, -260, 85, 95, hullMats[0]);
  addAxisAlignedBox(group, boxes, -260, -85, -95, -210, 85, 95, hullMats[1]);
  addAxisAlignedBox(group, boxes, -210, -85, -95, -160, 85, 95, hullMats[0]);

  // 1b. Rear armor bulkhead & recoil counterweight: X ∈ [-340, -310]
  addAxisAlignedBox(group, boxes, -340, -65, -75, -310, 65, 75, hullMats[2]);
  addAxisAlignedBox(group, boxes, -326, 65, -60, -310, 85, 60, hullMats[1]);
  addAxisAlignedBox(group, boxes, -326, -85, -60, -310, -65, 60, hullMats[1]);
  addAxisAlignedBox(group, boxes, -326, -55, 75, -310, 55, 95, hullMats[0]);
  addAxisAlignedBox(group, boxes, -326, -55, -95, -310, 55, -75, hullMats[0]);

  // 1c. Breech bottom armored keel: Y ∈ [-125, -85] (extends total height to 250 m)
  addAxisAlignedBox(group, boxes, -300, -125, -70, -220, -85, 70, hullMats[1]);
  addAxisAlignedBox(group, boxes, -220, -125, -70, -140, -85, 70, hullMats[0]);
  addAxisAlignedBox(group, boxes, -140, -125, -70, -60, -85, 70, hullMats[2]);

  // 1d. Core Bay Frame: X ∈ [-160, -60]
  //     Open shot lanes (each 84 m × 92 m, well above ≥ 40 m):
  //       Top (+Y): X ∈ [-156, -72], Z ∈ [-46, +46], Y > +36 (open to +∞)
  //       +Z side:  X ∈ [-156, -72], Y ∈ [-46, +46], Z > +36 (open to +∞)
  //       -Z side:  X ∈ [-156, -72], Y ∈ [-46, +46], Z < -36 (open to -∞)
  //     Bottom floor under core bay: Y ∈ [-85, -46], Z ∈ [-95, +95]
  addAxisAlignedBox(group, boxes, -160, -85, -95, -110, -46, 95, hullMats[1]);
  addAxisAlignedBox(group, boxes, -110, -85, -95, -60, -46, 95, hullMats[0]);

  //     Two upper longitudinal corner girders framing the open core bay
  //     (strictly outside Z ∈ [-46, +46] AND Y ∈ [-46, +46])
  addAxisAlignedBox(group, boxes, -160, 48, 50, -72, 85, 95, hullMats[2]);
  addAxisAlignedBox(group, boxes, -160, 48, -95, -72, 85, -50, hullMats[2]);

  //     Front breech collar wall at X ∈ [-72, -60] (connects breech to barrel)
  //     Left/right & top/bottom thick blocks (X thickness 12 m -> make it 16 m: [-76, -60]!)
  //     Using X ∈ [-76, -60] still leaves core bay open across X ∈ [-160, -76] (84 m wide!)
  //     Adjust upper corner girders to X ∈ [-160, -76] so zero overlap.
  //     (Re-check: we already pushed girders to -72 above, so put front collar at [-72, -56] -> wait: barrel starts at -60!)
  //     Let's keep front breech bulkhead cleanly at X ∈ [-72, -60] (12 m) or shift core bay slightly to [-160, -76] cleanly!
  //     Actually let's keep front breech bulkhead at X ∈ [-72, -60] as solid wall blocks:
  addAxisAlignedBox(group, boxes, -72, -46, -95, -60, 85, 95, hullMats[1]);

  // =========================================================================
  // 2. CORE CLUSTER (core: true, GRAY_PALETTE[4] ONLY)
  //    8 boxes inside X ∈ [-148, -80] (68 m), Y ∈ [-36, +36] (72 m), Z ∈ [-36, +36] (72 m)
  //    Pedestal support underneath: Y ∈ [-46, -36] (hullMats[0], below Y=-36 so does not block ±Z or +Y lanes)
  // =========================================================================
  addAxisAlignedBox(group, boxes, -138, -46, -24, -90, -36, 24, hullMats[0]);

  // 8 non-overlapping core boxes (each thick ≥ 16 m on all axes, total span 68 × 72 × 72 m)
  // Central reactor column (2 boxes)
  addAxisAlignedBox(group, boxes, -132, -36, -18, -96, 0, 18, coreMat, true);
  addAxisAlignedBox(group, boxes, -132, 0, -18, -96, 36, 18, coreMat, true);
  // +X / -X core lobes (2 boxes)
  addAxisAlignedBox(group, boxes, -148, -22, -16, -132, 22, 16, coreMat, true);
  addAxisAlignedBox(group, boxes, -96, -22, -16, -80, 22, 16, coreMat, true);
  // +Z / -Z core lobes (4 boxes: upper & lower pairs)
  addAxisAlignedBox(group, boxes, -130, -28, 18, -98, -4, 36, coreMat, true);
  addAxisAlignedBox(group, boxes, -130, 4, 18, -98, 28, 36, coreMat, true);
  addAxisAlignedBox(group, boxes, -130, -28, -36, -98, -4, -18, coreMat, true);
  addAxisAlignedBox(group, boxes, -130, 4, -36, -98, 28, -18, coreMat, true);

  // =========================================================================
  // 3. RADIATOR FINS (12 thin fins, thickness 6 m, gap 36 m >= 30 m)
  //    4 on Top (+Y), 4 on +Z side, 4 on -Z side of rear breech (X ∈ [-306, -174])
  //    All clear of the core bay X ∈ [-160, -72]
  // =========================================================================
  const finXs = [-303, -261, -219, -177]; // centers, thickness 6 m -> edges [-306,-300], [-264,-258], [-222,-216], [-180,-174]
  const topFinCenters = finXs.map((cx) => [cx, 105, 0]);       // Y ∈ [85, 125], Z ∈ [-80, 80]
  const posZFinCenters = finXs.map((cx) => [cx, 0, 115]);      // Z ∈ [95, 135], Y ∈ [-68, 68]
  const negZFinCenters = finXs.map((cx) => [cx, 0, -115]);     // Z ∈ [-135, -95], Y ∈ [-68, 68]

  addAxisAlignedInstancedBoxes(group, boxes, topFinCenters, [6, 40, 160], hullMats[2]);
  addAxisAlignedInstancedBoxes(group, boxes, posZFinCenters, [6, 136, 40], hullMats[2]);
  addAxisAlignedInstancedBoxes(group, boxes, negZFinCenters, [6, 136, 40], hullMats[2]);

  // =========================================================================
  // 4. BARREL (along +X): X ∈ [-60, +400] (length 460 m, within 400–550 m)
  //    Cross-section: 84 m × 84 m (Y ∈ [-42, +42], Z ∈ [-42, +42], within 70–110 m)
  //    Built from stacked segments (rings of 4 boxes around an inner spine, plus outer collars)
  //    Muzzle opening at +X end: 48 m × 48 m square opening, 36 m deep (X ∈ [364, 400])
  // =========================================================================
  // 4a. Segmented barrel rings from X = -60 to X = +364 (length 424 m, 10 segments)
  //     Each ring has 4 wall boxes (top, bottom, +Z, -Z) around a central solid core plug
  //     Outer radius alternates slightly (42 m main, 46 m armored collar) so it reads as a heavy gun barrel
  const segStarts = [-60, -16, 28, 72, 116, 160, 204, 248, 292, 336];
  const segEnds   = [-16,  28, 72, 116, 160, 204, 248, 292, 336, 364];

  for (let i = 0; i < segStarts.length; i++) {
    const x0 = segStarts[i];
    const x1 = segEnds[i];
    const isCollar = i % 2 === 0;
    const outer = isCollar ? 44 : 40; // width 88 m or 80 m (both in 70–110 m)
    const inner = 22;                 // wall thickness 18–22 m (>= 14 m!)
    const mTop = hullMats[i % 3];
    const mSide = hullMats[(i + 1) % 3];
    const mCore = hullMats[0];

    // Top, Bottom, +Z, -Z ring walls (zero overlap)
    addAxisAlignedBox(group, boxes, x0, inner, -outer, x1, outer, outer, mTop);
    addAxisAlignedBox(group, boxes, x0, -outer, -outer, x1, -inner, outer, mTop);
    addAxisAlignedBox(group, boxes, x0, -inner, inner, x1, inner, outer, mSide);
    addAxisAlignedBox(group, boxes, x0, -inner, -outer, x1, inner, -inner, mSide);
    // Solid inner barrel plug (keeps the barrel behind the muzzle solid and closed)
    addAxisAlignedBox(group, boxes, x0, -inner, -inner, x1, inner, inner, mCore);

    // Subtle dorsal/ventral rib accents on non-collar segments using fixed seed
    if (!isCollar && rand() > 0.2) {
      const rx0 = x0 + 6;
      const rx1 = x1 - 6;
      addAxisAlignedBox(group, boxes, rx0, outer, -14, rx1, outer + 14, 14, pickHull());
    }
  }

  // 4b. Muzzle Opening Segment: X ∈ [364, 400] (depth = 36 m, in 25–50 m)
  //     Square opening: Y ∈ [-24, +24], Z ∈ [-24, +24] (width = 48 m, in 40–60 m)
  //     Outer muzzle shroud: Y ∈ [-44, +44], Z ∈ [-44, +44] (wall thickness 20 m >= 14 m)
  addAxisAlignedBox(group, boxes, 364, 24, -44, 400, 44, 44, hullMats[2]);
  addAxisAlignedBox(group, boxes, 364, -44, -44, 400, -24, 44, hullMats[2]);
  addAxisAlignedBox(group, boxes, 364, -24, 24, 400, 24, 44, hullMats[1]);
  addAxisAlignedBox(group, boxes, 364, -24, -44, 400, 24, -24, hullMats[1]);

  // =========================================================================
  // 5. SUPPORT FRAME (box truss under the barrel holding it to the breech block)
  //    X ∈ [-60, +248], Y ∈ [-96, -44], Z ∈ [-38, +38]
  //    Every member has thickness >= 14 m on all axes
  // =========================================================================
  // 5a. Two lower longitudinal truss chords: Y ∈ [-96, -80] (16 m thick), Z ∈ [20, 36] and [-36, -20]
  const chordStarts = [-60, 16, 92, 168];
  const chordEnds   = [ 16, 92, 168, 248];
  for (let i = 0; i < chordStarts.length; i++) {
    const x0 = chordStarts[i];
    const x1 = chordEnds[i];
    addAxisAlignedBox(group, boxes, x0, -96, 20, x1, -80, 36, hullMats[1]);
    addAxisAlignedBox(group, boxes, x0, -96, -36, x1, -80, -20, hullMats[1]);
  }

  // 5b. Transverse cross-braces between the two bottom chords: Z ∈ [-20, +20], Y ∈ [-96, -80]
  const crossCenters = [-24, 48, 120, 192, 236].map((cx) => [cx, -88, 0]);
  addAxisAlignedInstancedBoxes(group, boxes, crossCenters, [16, 16, 40], hullMats[0]);

  // 5c. Vertical box struts from bottom chords (Y = -80) up to barrel underside
  //     Note: barrel underside is Y = -44 on collar segments and Y = -40 on non-collar segments.
  //     We place struts strictly within collar X ranges so they meet Y = -44 cleanly with zero overlap!
  //     Collar X ranges: [-60,-16], [28,72], [116,160], [204,248]
  const strutXs = [-38, 50, 138, 226];
  const strutCenters = [];
  for (const sx of strutXs) {
    strutCenters.push([sx, -62, 28]);
    strutCenters.push([sx, -62, -28]);
  }
  addAxisAlignedInstancedBoxes(group, boxes, strutCenters, [16, 36, 16], hullMats[2]);

  // 5d. Stepped diagonal-style box gussets bracing the breech-to-truss junction (X ∈ [-60, +20])
  addAxisAlignedBox(group, boxes, -60, -112, -36, -16, -96, 36, hullMats[0]);
  addAxisAlignedBox(group, boxes, -60, -80, -20, -28, -44, 20, hullMats[1]);

  // =========================================================================
  // 6. MUZZLE & EMITTERS & SPAWN
  //    muzzle: center of muzzle opening face (+X), n = [1, 0, 0]
  //    emitters: 4 points (2 on +Z, 2 on -Z), outside all boxes, 1.0 m from hull surface
  //      - Breech side hull face is at Z = ±95 (at X = -240, Y = 0, midway between fins at -258 and -222)
  //      - Barrel side hull face is at Z = ±44 (at X = 138, Y = 0, on collar segment [116, 160])
  // =========================================================================
  const muzzle = {
    c: [400, 0, 0],
    n: [1, 0, 0],
  };

  const emitters = [
    [-240, 0, 96],
    [138, 0, 45],
    [-240, 0, -96],
    [138, 0, -45],
  ];

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -1300],
    muzzle,
    emitters,
  };
}

export function buildStructure(name) {
  switch (name) {
    case 'orbital_cannon':
      return buildOrbitalCannon();
    default:
      throw new Error(`Unknown structure name: ${name}`);
  }
}
