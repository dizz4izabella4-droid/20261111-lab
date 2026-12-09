import * as THREE from 'three';

export const STRUCTURE_NAMES = ['rockfield', 'shards', 'panels'];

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

// 2つのAABB間のユークリッド距離（重なり・接触時は0）
function boxDistance(a, b) {
  const dx = Math.max(0, Math.max(a[0] - b[3], b[0] - a[3]));
  const dy = Math.max(0, Math.max(a[1] - b[4], b[1] - a[4]));
  const dz = Math.max(0, Math.max(a[2] - b[5], b[2] - a[5]));
  return Math.hypot(dx, dy, dz);
}

// x=0, y=0 のZ軸ラインからAABBまでの最短距離
function distanceToCenterLine(box) {
  const dx = Math.max(0, Math.max(box[0], -box[3]));
  const dy = Math.max(0, Math.max(box[1], -box[4]));
  return Math.hypot(dx, dy);
}

// 4-1. rockfield（隕石群） 全体の目安 300〜400m の範囲
function buildRockfield() {
  const group = new THREE.Group();
  group.name = 'rockfield';
  const boxes = [];
  const rand = mulberry32(5101);

  const matDark = createStandardMaterial(GRAY_PALETTE[0], 0.85, 0.1);
  const matMidDark = createStandardMaterial(GRAY_PALETTE[1], 0.82, 0.12);
  const matMid = createStandardMaterial(GRAY_PALETTE[2], 0.8, 0.12);
  const matLight = createStandardMaterial(GRAY_PALETTE[3], 0.78, 0.15);

  // 大きな岩(60〜90m角) 4個、中型の岩(30〜50m角) 14個、小さな岩(14〜22m角) 30個
  // 計48個・寸法5種類（すべて厚み14m以上、縦横比を変えて単調さを避ける）
  const specs = [
    { count: 4, size: [76, 62, 84], material: matDark },
    { count: 7, size: [48, 34, 42], material: matMidDark },
    { count: 7, size: [34, 46, 38], material: matMid },
    { count: 15, size: [22, 16, 18], material: matMidDark },
    { count: 15, size: [16, 20, 14], material: matLight },
  ];

  const placed = [];
  const MIN_GAP = 16; // 最小隙間 15m以上
  const CORRIDOR_RADIUS = 26; // x=0, y=0 の線から 25m以上
  const HALF_RANGE = 185; // 全体幅 370m（300〜400m の範囲内）
  const MAX_ATTEMPTS = 500;

  function fits(box) {
    if (distanceToCenterLine(box) < CORRIDOR_RADIUS) return false;
    for (let i = 0; i < placed.length; i++) {
      if (boxDistance(box, placed[i]) < MIN_GAP) return false;
    }
    return true;
  }

  for (let s = 0; s < specs.length; s++) {
    const { count, size, material } = specs[s];
    const hx = size[0] * 0.5;
    const hy = size[1] * 0.5;
    const hz = size[2] * 0.5;
    const centers = [];

    for (let i = 0; i < count; i++) {
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const cx = Math.round((rand() * 2 - 1) * (HALF_RANGE - hx));
        const cy = Math.round((rand() * 2 - 1) * (HALF_RANGE - hy));
        const cz = Math.round((rand() * 2 - 1) * (HALF_RANGE - hz));
        const candidate = [cx - hx, cy - hy, cz - hz, cx + hx, cy + hy, cz + hz];
        if (fits(candidate)) {
          centers.push([cx, cy, cz]);
          placed.push(candidate);
          break;
        }
      }
      // 試行上限で置けなかった場合はその1個を飛ばして続行する
    }

    addAxisAlignedInstancedBoxes(group, boxes, centers, size, material);
  }

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -280],
  };
}

// 4-2. shards（破片群） 全体の目安 300〜400m の範囲
function buildShards() {
  const group = new THREE.Group();
  group.name = 'shards';
  const boxes = [];
  const rand = mulberry32(5201);

  const matChunkLarge = createStandardMaterial(GRAY_PALETTE[0], 0.55, 0.55);
  const matChunkMed = createStandardMaterial(GRAY_PALETTE[1], 0.58, 0.5);
  const matBeamX = createStandardMaterial(GRAY_PALETTE[2], 0.5, 0.6);
  const matBeamY = createStandardMaterial(GRAY_PALETTE[3], 0.48, 0.62);
  const matBeamZ = createStandardMaterial(GRAY_PALETTE[1], 0.52, 0.58);

  // 寸法5種類：太い塊2種（14〜30m角、計28個・すべて厚み14m以上）、細長い梁3方向（計45本）
  const SIZE_CHUNK_L = [30, 28, 30];
  const SIZE_CHUNK_M = [24, 22, 24];
  const SIZE_BEAM_X = [64, 8, 8];
  const SIZE_BEAM_Y = [8, 72, 8];
  const SIZE_BEAM_Z = [8, 8, 56];

  const centersChunkL = [];
  const centersChunkM = [];
  const centersBeamX = [];
  const centersBeamY = [];
  const centersBeamZ = [];

  const placed = [];
  const MIN_GAP = 16; // 独立した破片・クラスタ間の最小隙間 15m以上
  const CORRIDOR_RADIUS = 26; // x=0, y=0 の線から 25m以上
  const HALF_RANGE = 185; // 全体幅 370m（300〜400m の範囲内）
  const MAX_ATTEMPTS = 500;

  function makeBox(cx, cy, cz, size) {
    const hx = size[0] * 0.5;
    const hy = size[1] * 0.5;
    const hz = size[2] * 0.5;
    return [cx - hx, cy - hy, cz - hz, cx + hx, cy + hy, cz + hz];
  }

  function inBounds(box) {
    return (
      box[0] >= -HALF_RANGE && box[3] <= HALF_RANGE &&
      box[1] >= -HALF_RANGE && box[4] <= HALF_RANGE &&
      box[2] >= -HALF_RANGE && box[5] <= HALF_RANGE
    );
  }

  function fitsList(candidates) {
    for (let c = 0; c < candidates.length; c++) {
      const box = candidates[c];
      if (!inBounds(box)) return false;
      if (distanceToCenterLine(box) < CORRIDOR_RADIUS) return false;
      for (let i = 0; i < placed.length; i++) {
        if (boxDistance(box, placed[i]) < MIN_GAP) return false;
      }
    }
    return true;
  }

  // 1) 梁が3本、太い塊に刺さって見えるクラスタを3か所配置（面隣接のみ・重なりなし）
  const CLUSTER_COUNT = 3;
  for (let k = 0; k < CLUSTER_COUNT; k++) {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const cx = Math.round((rand() * 2 - 1) * 110);
      const cy = Math.round((rand() * 2 - 1) * 105);
      const cz = Math.round((rand() * 2 - 1) * 115);

      const sx = rand() < 0.5 ? 1 : -1;
      const sy = rand() < 0.5 ? 1 : -1;
      const sz = rand() < 0.5 ? 1 : -1;

      const chunkBox = makeBox(cx, cy, cz, SIZE_CHUNK_L);

      // X方向梁を塊の ±X 面にぴったり隣接（Y/Zオフセットは塊の面内に収める）
      const bxCenter = [cx + sx * (SIZE_CHUNK_L[0] * 0.5 + SIZE_BEAM_X[0] * 0.5), cy + 3, cz - 3];
      // Y方向梁を塊の ±Y 面にぴったり隣接
      const byCenter = [cx - 3, cy + sy * (SIZE_CHUNK_L[1] * 0.5 + SIZE_BEAM_Y[1] * 0.5), cz + 3];
      // Z方向梁を塊の ±Z 面にぴったり隣接
      const bzCenter = [cx + 3, cy - 3, cz + sz * (SIZE_CHUNK_L[2] * 0.5 + SIZE_BEAM_Z[2] * 0.5)];

      const bxBox = makeBox(bxCenter[0], bxCenter[1], bxCenter[2], SIZE_BEAM_X);
      const byBox = makeBox(byCenter[0], byCenter[1], byCenter[2], SIZE_BEAM_Y);
      const bzBox = makeBox(bzCenter[0], bzCenter[1], bzCenter[2], SIZE_BEAM_Z);

      const clusterBoxes = [chunkBox, bxBox, byBox, bzBox];
      if (fitsList(clusterBoxes)) {
        centersChunkL.push([cx, cy, cz]);
        centersBeamX.push(bxCenter);
        centersBeamY.push(byCenter);
        centersBeamZ.push(bzCenter);
        placed.push(chunkBox, bxBox, byBox, bzBox);
        break;
      }
    }
  }

  // 2) 残りの太い塊と独立した細長い梁をランダム散布
  const scatterSpecs = [
    { count: 11, size: SIZE_CHUNK_L, list: centersChunkL },
    { count: 14, size: SIZE_CHUNK_M, list: centersChunkM },
    { count: 12, size: SIZE_BEAM_X, list: centersBeamX },
    { count: 12, size: SIZE_BEAM_Y, list: centersBeamY },
    { count: 12, size: SIZE_BEAM_Z, list: centersBeamZ },
  ];

  for (let s = 0; s < scatterSpecs.length; s++) {
    const { count, size, list } = scatterSpecs[s];
    const hx = size[0] * 0.5;
    const hy = size[1] * 0.5;
    const hz = size[2] * 0.5;

    for (let i = 0; i < count; i++) {
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const cx = Math.round((rand() * 2 - 1) * (HALF_RANGE - hx));
        const cy = Math.round((rand() * 2 - 1) * (HALF_RANGE - hy));
        const cz = Math.round((rand() * 2 - 1) * (HALF_RANGE - hz));
        const candidate = [cx - hx, cy - hy, cz - hz, cx + hx, cy + hy, cz + hz];
        if (fitsList([candidate])) {
          list.push([cx, cy, cz]);
          placed.push(candidate);
          break;
        }
      }
    }
  }

  addAxisAlignedInstancedBoxes(group, boxes, centersChunkL, SIZE_CHUNK_L, matChunkLarge);
  addAxisAlignedInstancedBoxes(group, boxes, centersChunkM, SIZE_CHUNK_M, matChunkMed);
  addAxisAlignedInstancedBoxes(group, boxes, centersBeamX, SIZE_BEAM_X, matBeamX);
  addAxisAlignedInstancedBoxes(group, boxes, centersBeamY, SIZE_BEAM_Y, matBeamY);
  addAxisAlignedInstancedBoxes(group, boxes, centersBeamZ, SIZE_BEAM_Z, matBeamZ);

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -290],
  };
}

// 4-3. panels（古いパネル群） 全体の目安 250〜350m の範囲
function buildPanels() {
  const group = new THREE.Group();
  group.name = 'panels';
  const boxes = [];
  const rand = mulberry32(5301);

  const matPanelXY = createStandardMaterial(GRAY_PALETTE[3], 0.55, 0.3);
  const matPanelXZ = createStandardMaterial(GRAY_PALETTE[4], 0.5, 0.25);
  const matPanelYZ = createStandardMaterial(GRAY_PALETTE[2], 0.58, 0.3);
  const matSupport = createStandardMaterial(GRAY_PALETTE[1], 0.65, 0.35);
  const matAnchor = createStandardMaterial(GRAY_PALETTE[2], 0.62, 0.3);

  // 寸法5種類：
  // パネル板（60×60×4m）XY/XZ/YZ 3向き計20枚
  // 各パネルの1辺に隣接する支持用の太い箱（16×16×16m）20個
  // 施設の残骸アンカーブロック（34×34×34m）20個（深い点>=200を安定確保）
  const SIZE_PANEL_XY = [60, 60, 4];
  const SIZE_PANEL_XZ = [60, 4, 60];
  const SIZE_PANEL_YZ = [4, 60, 60];
  const SIZE_SUPPORT = [16, 16, 16];
  const SIZE_ANCHOR = [34, 34, 34];

  const centersXY = [];
  const centersXZ = [];
  const centersYZ = [];
  const centersSupport = [];
  const centersAnchor = [];

  const placedAll = [];
  const placedPanels = [];
  const MIN_GAP = 16; // 独立した箱どうしの最小隙間 15m以上
  const PANEL_MIN_GAP = 32; // 隣り合うパネルどうしの間を 30m以上あける
  const CORRIDOR_RADIUS = 26; // x=0, y=0 の線から 25m以上
  const HALF_RANGE = 175; // 全体幅 350m（250〜350m の範囲内）
  const MAX_ATTEMPTS = 500;

  function makeBox(cx, cy, cz, size) {
    const hx = size[0] * 0.5;
    const hy = size[1] * 0.5;
    const hz = size[2] * 0.5;
    return [cx - hx, cy - hy, cz - hz, cx + hx, cy + hy, cz + hz];
  }

  function inBounds(box) {
    return (
      box[0] >= -HALF_RANGE && box[3] <= HALF_RANGE &&
      box[1] >= -HALF_RANGE && box[4] <= HALF_RANGE &&
      box[2] >= -HALF_RANGE && box[5] <= HALF_RANGE
    );
  }

  function fitsPanelUnit(panelBox, supportBox) {
    const unit = [panelBox, supportBox];
    for (let u = 0; u < unit.length; u++) {
      if (!inBounds(unit[u])) return false;
      if (distanceToCenterLine(unit[u]) < CORRIDOR_RADIUS) return false;
      for (let i = 0; i < placedAll.length; i++) {
        if (boxDistance(unit[u], placedAll[i]) < MIN_GAP) return false;
      }
    }
    // 隣り合うパネルどうしは30m以上離す
    for (let i = 0; i < placedPanels.length; i++) {
      if (boxDistance(panelBox, placedPanels[i]) < PANEL_MIN_GAP) return false;
    }
    return true;
  }

  function fitsStandalone(box) {
    if (!inBounds(box)) return false;
    if (distanceToCenterLine(box) < CORRIDOR_RADIUS) return false;
    for (let i = 0; i < placedAll.length; i++) {
      if (boxDistance(box, placedAll[i]) < MIN_GAP) return false;
    }
    return true;
  }

  // 1) パネル20枚（XY:7, XZ:7, YZ:6）＋各パネル1辺に支持用箱(16×16×16m)を1個隣接
  const panelSpecs = [
    { count: 7, size: SIZE_PANEL_XY, list: centersXY, plane: 'XY' },
    { count: 7, size: SIZE_PANEL_XZ, list: centersXZ, plane: 'XZ' },
    { count: 6, size: SIZE_PANEL_YZ, list: centersYZ, plane: 'YZ' },
  ];

  const supHalf = SIZE_SUPPORT[0] * 0.5;

  for (let s = 0; s < panelSpecs.length; s++) {
    const { count, size, list, plane } = panelSpecs[s];
    const hx = size[0] * 0.5;
    const hy = size[1] * 0.5;
    const hz = size[2] * 0.5;

    for (let i = 0; i < count; i++) {
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const cx = Math.round((rand() * 2 - 1) * (HALF_RANGE - hx));
        const cy = Math.round((rand() * 2 - 1) * (HALF_RANGE - hy));
        const cz = Math.round((rand() * 2 - 1) * (HALF_RANGE - hz));

        // パネルの4辺のいずれかに支持箱を面隣接で接続
        const edge = Math.floor(rand() * 4);
        let scx = cx;
        let scy = cy;
        let scz = cz;
        if (plane === 'XY') {
          if (edge === 0) scx = cx + hx + supHalf;
          else if (edge === 1) scx = cx - hx - supHalf;
          else if (edge === 2) scy = cy + hy + supHalf;
          else scy = cy - hy - supHalf;
        } else if (plane === 'XZ') {
          if (edge === 0) scx = cx + hx + supHalf;
          else if (edge === 1) scx = cx - hx - supHalf;
          else if (edge === 2) scz = cz + hz + supHalf;
          else scz = cz - hz - supHalf;
        } else {
          if (edge === 0) scy = cy + hy + supHalf;
          else if (edge === 1) scy = cy - hy - supHalf;
          else if (edge === 2) scz = cz + hz + supHalf;
          else scz = cz - hz - supHalf;
        }

        const panelBox = makeBox(cx, cy, cz, size);
        const supportBox = makeBox(scx, scy, scz, SIZE_SUPPORT);

        if (fitsPanelUnit(panelBox, supportBox)) {
          list.push([cx, cy, cz]);
          centersSupport.push([scx, scy, scz]);
          placedPanels.push(panelBox);
          placedAll.push(panelBox, supportBox);
          break;
        }
      }
    }
  }

  // 2) 施設の残骸アンカーブロック（太い箱：34×34×34m）を20個散らして配置
  const ahx = SIZE_ANCHOR[0] * 0.5;
  const ahy = SIZE_ANCHOR[1] * 0.5;
  const ahz = SIZE_ANCHOR[2] * 0.5;
  for (let i = 0; i < 20; i++) {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const cx = Math.round((rand() * 2 - 1) * (HALF_RANGE - ahx));
      const cy = Math.round((rand() * 2 - 1) * (HALF_RANGE - ahy));
      const cz = Math.round((rand() * 2 - 1) * (HALF_RANGE - ahz));
      const candidate = makeBox(cx, cy, cz, SIZE_ANCHOR);
      if (fitsStandalone(candidate)) {
        centersAnchor.push([cx, cy, cz]);
        placedAll.push(candidate);
        break;
      }
    }
  }

  addAxisAlignedInstancedBoxes(group, boxes, centersXY, SIZE_PANEL_XY, matPanelXY);
  addAxisAlignedInstancedBoxes(group, boxes, centersXZ, SIZE_PANEL_XZ, matPanelXZ);
  addAxisAlignedInstancedBoxes(group, boxes, centersYZ, SIZE_PANEL_YZ, matPanelYZ);
  addAxisAlignedInstancedBoxes(group, boxes, centersSupport, SIZE_SUPPORT, matSupport);
  addAxisAlignedInstancedBoxes(group, boxes, centersAnchor, SIZE_ANCHOR, matAnchor);

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -260],
  };
}

export function buildStructure(name) {
  switch (name) {
    case 'rockfield':
      return buildRockfield();
    case 'shards':
      return buildShards();
    case 'panels':
      return buildPanels();
    default:
      throw new Error(`Unknown structure name: ${name}`);
  }
}