import * as THREE from 'three';

export const STRUCTURE_NAMES = ['station', 'hangar', 'lattice'];

// 固定シード疑似乱数（mulberry32）。Math.random は使用禁止。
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

function createStandardMaterial(colorHex, roughness = 0.65, metalness = 0.25) {
  return new THREE.MeshStandardMaterial({
    color: colorHex,
    map: getSharedGridTexture(),
    roughness,
    metalness,
  });
}

// 見た目と当たり判定を同一寸法・回転なしで1対1に追加する
function addAxisAlignedBox(group, boxes, x0, y0, z0, x1, y1, z1, material) {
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
  boxes.push({ b: [x0, y0, z0, x1, y1, z1] });
  return mesh;
}

// 同形状の軸平行箱を InstancedMesh でまとめて追加（当たり判定は個別に boxes へ登録）
function addAxisAlignedInstancedBoxes(group, boxes, centers, size, material) {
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

// 3-1. station（宇宙ステーション）
function buildStation() {
  const group = new THREE.Group();
  group.name = 'station';
  const boxes = [];
  const rand = mulberry32(3101);

  const matHub = createStandardMaterial(GRAY_PALETTE[2], 0.6, 0.3);
  const matPillar = createStandardMaterial(GRAY_PALETTE[1], 0.65, 0.35);
  const matArm = createStandardMaterial(GRAY_PALETTE[3], 0.6, 0.25);
  const matPanel = createStandardMaterial(GRAY_PALETTE[0], 0.5, 0.4);
  const matRing = createStandardMaterial(GRAY_PALETTE[4], 0.55, 0.3);

  // 中央ハブ：一辺200の立方体、中心は原点
  addAxisAlignedBox(group, boxes, -100, -100, -100, 100, 100, 100, matHub);

  // 中央の柱：幅60×高60×長さ1200（Z方向、Z=-600〜+600）
  addAxisAlignedBox(group, boxes, -30, -30, -600, 30, 30, 600, matPillar);

  // アーム4本（太さ40×40）：中心から100〜600（+X, -X, +Y, -Y）
  addAxisAlignedBox(group, boxes, 100, -20, -20, 600, 20, 20, matArm);
  addAxisAlignedBox(group, boxes, -600, -20, -20, -100, 20, 20, matArm);
  addAxisAlignedBox(group, boxes, -20, 100, -20, 20, 600, 20, matArm);
  addAxisAlignedBox(group, boxes, -20, -600, -20, 20, -100, 20, matArm);

  // ソーラーパネル4枚：厚み6、辺300×300、先端の外側600〜606
  addAxisAlignedBox(group, boxes, 600, -150, -150, 606, 150, 150, matPanel);
  addAxisAlignedBox(group, boxes, -606, -150, -150, -600, 150, 150, matPanel);
  addAxisAlignedBox(group, boxes, -150, 600, -150, 150, 606, 150, matPanel);
  addAxisAlignedBox(group, boxes, -150, -606, -150, 150, -600, 150, matPanel);

  // ドッキングリング2個：Z=-1000 と Z=+1000
  // 外側400×400（-200〜+200）、内側の穴240×240（-120〜+120）、厚み30（zc-15〜zc+15）
  const ringZs = [-1000, 1000];
  for (let i = 0; i < ringZs.length; i++) {
    const z0 = ringZs[i] - 15;
    const z1 = ringZs[i] + 15;
    // 上辺・下辺・左辺・右辺（重なりなし）
    addAxisAlignedBox(group, boxes, -200, 120, z0, 200, 200, z1, matRing);
    addAxisAlignedBox(group, boxes, -200, -200, z0, 200, -120, z1, matRing);
    addAxisAlignedBox(group, boxes, -200, -120, z0, -120, 120, z1, matRing);
    addAxisAlignedBox(group, boxes, 120, -120, z0, 200, 120, z1, matRing);
  }

  // 決定論的乱数の消費（シード固定確認用）
  rand();

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -1600],
  };
}

// 3-2. hangar（母艦の格納庫・内部）
function buildHangar() {
  const group = new THREE.Group();
  group.name = 'hangar';
  const boxes = [];
  const rand = mulberry32(3201);

  const matWall = createStandardMaterial(GRAY_PALETTE[1], 0.7, 0.2);
  const matFloor = createStandardMaterial(GRAY_PALETTE[0], 0.75, 0.2);
  const matCeiling = createStandardMaterial(GRAY_PALETTE[2], 0.7, 0.2);
  const matCrane = createStandardMaterial(GRAY_PALETTE[4], 0.55, 0.35);
  const matContainer = createStandardMaterial(GRAY_PALETTE[3], 0.65, 0.25);

  // 壁（厚み20）。内側空間：X:-80〜+80, Y:-50〜+50, Z:-400〜+400。手前（Z=-400側）は全面開口。
  // 床（Y:-70〜-50, Z:-400〜+420）
  addAxisAlignedBox(group, boxes, -100, -70, -400, 100, -50, 420, matFloor);
  // 天井（Y:+50〜+70, Z:-400〜+420）
  addAxisAlignedBox(group, boxes, -100, 50, -400, 100, 70, 420, matCeiling);
  // 左壁（X:-100〜-80, Y:-50〜+50, Z:-400〜+420）
  addAxisAlignedBox(group, boxes, -100, -50, -400, -80, 50, 420, matWall);
  // 右壁（X:+80〜+100, Y:-50〜+50, Z:-400〜+420）
  addAxisAlignedBox(group, boxes, 80, -50, -400, 100, 50, 420, matWall);
  // 奥の壁（X:-80〜+80, Y:-50〜+50, Z:+400〜+420）
  addAxisAlignedBox(group, boxes, -80, -50, 400, 80, 50, 420, matWall);

  // 天井のクレーン梁：幅160×高10×厚み10、Y=+30〜+40、Z=-300, -100, +100, +300
  const craneZs = [-300, -100, 100, 300];
  for (let i = 0; i < craneZs.length; i++) {
    const zc = craneZs[i];
    addAxisAlignedBox(group, boxes, -80, 30, zc - 5, 80, 40, zc + 5, matCrane);
  }

  // 床のコンテナ：一辺20の立方体を8個（固定中心座標）
  const containerCenters = [
    [-60, -40, -300],
    [60, -40, -250],
    [-60, -40, -100],
    [60, -40, -50],
    [-60, -40, 100],
    [60, -40, 150],
    [-60, -40, 300],
    [60, -40, 330],
  ];
  addAxisAlignedInstancedBoxes(group, boxes, containerCenters, [20, 20, 20], matContainer);

  rand();

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -900],
  };
}

// 3-3. lattice（立体格子の檻）
function buildLattice() {
  const group = new THREE.Group();
  group.name = 'lattice';
  const boxes = [];
  const rand = mulberry32(3301);

  const matBeamZ = createStandardMaterial(GRAY_PALETTE[2], 0.6, 0.3);
  const matBeamX = createStandardMaterial(GRAY_PALETTE[3], 0.6, 0.3);
  const matBeamY = createStandardMaterial(GRAY_PALETTE[1], 0.6, 0.3);
  const matCore = createStandardMaterial(GRAY_PALETTE[4], 0.5, 0.4);

  const coords = [-500, -300, -100, 100, 300, 500];

  // Z方向に走る梁：36本（太さ20×20、Z:-600〜+600）
  const zCenters = [];
  for (let i = 0; i < coords.length; i++) {
    for (let j = 0; j < coords.length; j++) {
      zCenters.push([coords[i], coords[j], 0]);
    }
  }
  addAxisAlignedInstancedBoxes(group, boxes, zCenters, [20, 20, 1200], matBeamZ);

  // X方向に走る梁：36本（太さ20×20、X:-600〜+600）
  const xCenters = [];
  for (let i = 0; i < coords.length; i++) {
    for (let j = 0; j < coords.length; j++) {
      xCenters.push([0, coords[i], coords[j]]);
    }
  }
  addAxisAlignedInstancedBoxes(group, boxes, xCenters, [1200, 20, 20], matBeamX);

  // Y方向に走る梁：36本（太さ20×20、Y:-600〜+600）
  const yCenters = [];
  for (let i = 0; i < coords.length; i++) {
    for (let j = 0; j < coords.length; j++) {
      yCenters.push([coords[i], 0, coords[j]]);
    }
  }
  addAxisAlignedInstancedBoxes(group, boxes, yCenters, [20, 1200, 20], matBeamY);

  // 中心の核：一辺60の立方体、原点
  addAxisAlignedBox(group, boxes, -30, -30, -30, 30, 30, 30, matCore);

  rand();

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -1400],
  };
}

export function buildStructure(name) {
  switch (name) {
    case 'station':
      return buildStation();
    case 'hangar':
      return buildHangar();
    case 'lattice':
      return buildLattice();
    default:
      throw new Error(`Unknown structure name: ${name}`);
  }
}