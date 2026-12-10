import * as THREE from 'three';

export const STRUCTURE_NAMES = ['enemy_carrier'];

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

function createStandardMaterial(colorHex, roughness = 0.88, metalness = 0.08) {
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

// 艦体用の暗め3色（GRAY_PALETTE[0]〜[2]）とコア専用の最明色（GRAY_PALETTE[4]）
function createCarrierMaterials() {
  return {
    hull: [
      createStandardMaterial(GRAY_PALETTE[0], 0.86, 0.14),
      createStandardMaterial(GRAY_PALETTE[1], 0.82, 0.16),
      createStandardMaterial(GRAY_PALETTE[2], 0.78, 0.18),
    ],
    core: createStandardMaterial(GRAY_PALETTE[4], 0.45, 0.25),
  };
}

// 敵の前線母艦（enemy_carrier）
// 長さ1,360m（X: -680..+680）× 高さ330m（Y: -144..+186）× 幅388m（Z: -194..+194）、シード 9101
function buildEnemyCarrier() {
  const group = new THREE.Group();
  group.name = 'enemy_carrier';
  const boxes = [];
  const rand = mulberry32(9101);
  const { hull, core: coreMat } = createCarrierMaterials();
  const pickHull = () => hull[Math.floor(rand() * hull.length)];

  // コアの箱を追加するヘルパー（addAxisAlignedBox で追加後、core: true を付与）
  function addCoreBox(x0, y0, z0, x1, y1, z1) {
    addAxisAlignedBox(group, boxes, x0, y0, z0, x1, y1, z1, coreMat);
    boxes[boxes.length - 1].core = true;
  }

  // =========================================================================
  // 1. 艦首（−X 側：x ∈ [-680, -340]、段々に細くなる装甲艦首）
  // =========================================================================
  // 第1段（最先端）：70 × 68 × 92m
  addAxisAlignedBox(group, boxes, -680, -34, -46, -610, 34, 46, hull[0]);
  // 第1段の上下装甲キャップ（厚み16m）
  addAxisAlignedBox(group, boxes, -664, 34, -30, -610, 50, 30, hull[1]);
  addAxisAlignedBox(group, boxes, -664, -50, -30, -610, -34, 30, hull[1]);

  // 第2段：90 × 108 × 152m
  addAxisAlignedBox(group, boxes, -610, -54, -76, -520, 54, 76, hull[1]);
  // 第2段の上下・両舷段差装甲（厚み16〜18m）
  addAxisAlignedBox(group, boxes, -596, 54, -54, -520, 72, 54, hull[2]);
  addAxisAlignedBox(group, boxes, -596, -72, -54, -520, -54, 54, hull[0]);
  addAxisAlignedBox(group, boxes, -592, -32, 76, -520, 32, 92, hull[0]);
  addAxisAlignedBox(group, boxes, -592, -32, -92, -520, 32, -76, hull[0]);

  // 第3段：90 × 152 × 216m
  addAxisAlignedBox(group, boxes, -520, -76, -108, -430, 76, 108, hull[0]);
  // 第3段の上下・両舷段差装甲（厚み18m）
  addAxisAlignedBox(group, boxes, -506, 76, -82, -430, 94, 82, hull[1]);
  addAxisAlignedBox(group, boxes, -506, -94, -82, -430, -76, 82, hull[2]);
  addAxisAlignedBox(group, boxes, -504, -50, 108, -430, 50, 126, hull[2]);
  addAxisAlignedBox(group, boxes, -504, -50, -126, -430, 50, -108, hull[2]);

  // 第4段（主船体への接続部）：90 × 192 × 280m
  addAxisAlignedBox(group, boxes, -430, -96, -140, -340, 96, 140, hull[1]);
  // 第4段の上下甲板プレート（厚み16m）
  addAxisAlignedBox(group, boxes, -420, 96, -108, -340, 112, 108, hull[0]);
  addAxisAlignedBox(group, boxes, -420, -112, -108, -340, -96, 108, hull[0]);

  // =========================================================================
  // 2. 前部発進口区画（x ∈ [-340, -220]）
  //    両舷（±Z）に 76m(X) × 44m(Y) の四角い開口、奥60m（z: ±80..±140）を空洞に
  // =========================================================================
  // 発進口の前後隔壁（厚み22m）
  addAxisAlignedBox(group, boxes, -340, -100, -140, -318, 100, 140, hull[0]);
  addAxisAlignedBox(group, boxes, -242, -100, -140, -220, 100, 140, hull[0]);

  // 開口帯（x ∈ [-318, -242]）：上下の船体と中央仕切り芯（z ∈ [-80, +80]）
  addAxisAlignedBox(group, boxes, -318, 22, -140, -242, 100, 140, hull[1]);
  addAxisAlignedBox(group, boxes, -318, -100, -140, -242, -22, 140, hull[1]);
  addAxisAlignedBox(group, boxes, -318, -22, -80, -242, 22, 80, hull[0]);

  // 発進口上下の保護ひさし（開口 y ∈ [-22, 22] にはかからない、厚み18m）
  addAxisAlignedBox(group, boxes, -318, 22, 140, -242, 42, 158, hull[2]);
  addAxisAlignedBox(group, boxes, -318, -42, 140, -242, -22, 158, hull[2]);
  addAxisAlignedBox(group, boxes, -318, 22, -158, -242, 42, -140, hull[2]);
  addAxisAlignedBox(group, boxes, -318, -42, -158, -242, -22, -140, hull[2]);

  // 発進口区画の上下装甲ブロック
  addAxisAlignedBox(group, boxes, -334, 100, -106, -226, 118, 106, hull[2]);
  addAxisAlignedBox(group, boxes, -334, -118, -106, -226, -100, 106, hull[0]);

  const bays = [
    { c: [-280, 0, 140], n: [0, 0, 1] },
    { c: [-280, 0, -140], n: [0, 0, -1] },
  ];

  // =========================================================================
  // 3. 前部主船体（x ∈ [-220, -100]）
  // =========================================================================
  addAxisAlignedBox(group, boxes, -220, -100, -140, -100, 100, 140, hull[1]);
  addAxisAlignedBox(group, boxes, -214, 100, -116, -106, 118, 116, hull[0]);
  addAxisAlignedBox(group, boxes, -214, -120, -110, -106, -100, 110, hull[2]);

  // =========================================================================
  // 4. 中央コア区画（x ∈ [-100, +100]）
  //    コアは 100m角（7個の箱、GRAY_PALETTE[4]）
  //    上(+Y)・右(+Z)・左(-Z)の3方向それぞれに太さ60m以上のまっすぐな通り道を確保
  // =========================================================================
  // コア本体（7個：中心60m角 + 6面の突出ブロック各厚み20m）
  addCoreBox(-30, -30, -30, 30, 30, 30);
  addCoreBox(30, -22, -22, 50, 22, 22);
  addCoreBox(-50, -22, -22, -30, 22, 22);
  addCoreBox(-22, 30, -22, 22, 50, 22);
  addCoreBox(-22, -50, -22, 22, -30, 22);
  addCoreBox(-22, -22, 30, 22, 22, 50);
  addCoreBox(-22, -22, -50, 22, 22, -30);

  // コア区画の底部キール（コア下面 y=-50 を支持）
  addAxisAlignedBox(group, boxes, -100, -100, -140, 100, -50, 140, hull[0]);
  addAxisAlignedBox(group, boxes, -92, -124, -108, 92, -100, 108, hull[1]);

  // コア区画の前後隔壁（x ∈ [-100, -76] と [+76, +100]）
  addAxisAlignedBox(group, boxes, -100, -50, -140, -76, 100, 140, hull[0]);
  addAxisAlignedBox(group, boxes, 76, -50, -140, 100, 100, 140, hull[0]);

  // コア周囲の上部縦桁（z ∈ [64, 140] と [-140, -64]、y ∈ [66, 100]）
  // → 上面通り道(x∈[-30,30], z∈[-30,30])・両舷通り道(x∈[-30,30], y∈[-30,30])を完全に回避
  addAxisAlignedBox(group, boxes, -76, 66, 64, 76, 100, 140, hull[1]);
  addAxisAlignedBox(group, boxes, -76, 66, -140, 76, 100, -64, hull[1]);

  // コア周囲の装甲ガード柱（前後4隅の縦柱：x ∈ [-76,-54] / [54,76], z ∈ [112,140] / [-140,-112]）
  addAxisAlignedBox(group, boxes, -76, -50, 112, -54, 66, 140, hull[2]);
  addAxisAlignedBox(group, boxes, 54, -50, 112, 76, 66, 140, hull[2]);
  addAxisAlignedBox(group, boxes, -76, -50, -140, -54, 66, -112, hull[2]);
  addAxisAlignedBox(group, boxes, 54, -50, -140, 76, 66, -112, hull[2]);

  // コア上面の前後ガード横梁（x ∈ [-76,-54] / [54,76], y ∈ [76,100], z ∈ [-64,64]）
  addAxisAlignedBox(group, boxes, -76, 76, -64, -54, 100, 64, hull[2]);
  addAxisAlignedBox(group, boxes, 54, 76, -64, 76, 100, 64, hull[2]);

  // コア区画上部外周の装甲縁取り（z ∈ [84, 134] と [-134, -84]）
  addAxisAlignedBox(group, boxes, -96, 100, 84, 96, 118, 134, hull[0]);
  addAxisAlignedBox(group, boxes, -96, 100, -134, 96, 118, -84, hull[0]);

  // =========================================================================
  // 5. 後部主船体（x ∈ [+100, +460]）と上面の低い艦橋（高さ86m）
  // =========================================================================
  // 後部主船体（2ブロックに分割して構造感と色差をつける）
  addAxisAlignedBox(group, boxes, 100, -100, -140, 280, 100, 140, hull[1]);
  addAxisAlignedBox(group, boxes, 280, -100, -140, 460, 100, 140, hull[0]);

  // 後部下部装甲キール（y = -128 まで）
  addAxisAlignedBox(group, boxes, 108, -124, -110, 276, -100, 110, hull[2]);
  addAxisAlignedBox(group, boxes, 284, -128, -114, 452, -100, 114, hull[1]);

  // 後部上面甲板（艦橋の前後）
  addAxisAlignedBox(group, boxes, 106, 100, -112, 174, 116, 112, hull[2]);
  addAxisAlignedBox(group, boxes, 348, 100, -116, 452, 120, 116, hull[1]);

  // 上面の低い艦橋（塔の形：x ∈ [180, 340]、y = 100 -> 186、高さ86m）
  // 1段目（基部台座：160 × 28 × 128m）
  addAxisAlignedBox(group, boxes, 180, 100, -64, 340, 128, 64, hull[0]);
  // 2段目（中層塔身：126 × 30 × 96m）
  addAxisAlignedBox(group, boxes, 200, 128, -48, 326, 158, 48, hull[1]);
  // 3段目（司令塔上部：92 × 28 × 112m、左右ウイング一体）
  addAxisAlignedBox(group, boxes, 216, 158, -56, 308, 186, 56, hull[2]);
  // 艦橋前方の段差装甲（厚み16m）
  addAxisAlignedBox(group, boxes, 184, 128, -36, 200, 148, 36, hull[2]);

  // =========================================================================
  // 6. 艦尾エンジン区画（＋X 側：x ∈ [+460, +680]、四角い噴射口 6個）
  // =========================================================================
  // 機関部本体（100 × 224 × 304m）
  addAxisAlignedBox(group, boxes, 460, -112, -152, 560, 112, 152, hull[0]);
  // 機関部の上下・側面装甲リブブロック
  addAxisAlignedBox(group, boxes, 470, 112, -120, 550, 130, 120, hull[2]);
  addAxisAlignedBox(group, boxes, 470, -130, -120, 550, -112, 120, hull[2]);

  // 6個の四角い噴射口（上段3・下段3、x ∈ [560, 680]）
  const nozzleYBands = [
    [14, 94],
    [-94, -14],
  ];
  const nozzleZBands = [
    [-140, -56],
    [-42, 42],
    [56, 140],
  ];
  for (let yi = 0; yi < nozzleYBands.length; yi++) {
    const [ny0, ny1] = nozzleYBands[yi];
    for (let zi = 0; zi < nozzleZBands.length; zi++) {
      const [nz0, nz1] = nozzleZBands[zi];
      const baseMat = hull[(yi + zi) % 3];
      const rimMat = hull[(yi + zi + 1) % 3];
      // ノズル基部（閉じた太い箱：56 × 80 × 84m）
      addAxisAlignedBox(group, boxes, 560, ny0, nz0, 616, ny1, nz1, baseMat);
      // ノズル外縁シュラウド（上下左右4枚の厚み16mの箱で四角い噴射口を形成）
      const wall = 16;
      addAxisAlignedBox(group, boxes, 616, ny1 - wall, nz0, 680, ny1, nz1, rimMat);
      addAxisAlignedBox(group, boxes, 616, ny0, nz0, 680, ny0 + wall, nz1, rimMat);
      addAxisAlignedBox(group, boxes, 616, ny0 + wall, nz0, 680, ny1 - wall, nz0 + wall, baseMat);
      addAxisAlignedBox(group, boxes, 616, ny0 + wall, nz1 - wall, 680, ny1 - wall, nz1, baseMat);
    }
  }

  // =========================================================================
  // 7. 両舷の厚い装甲リブ（X方向に11枚、幅22m、すき間48〜156m >= 40m）
  //    InstancedMesh で効率よく配置
  // =========================================================================
  const ribXCenters = [
    -403, -329, -231, -161, -89,
    89, 161, 233, 305, 377, 449,
  ];
  const ribMainCenters = [];
  const ribCapCenters = [];
  for (let i = 0; i < ribXCenters.length; i++) {
    const rx = ribXCenters[i];
    // +Z 側・-Z 側の主リブ（22 × 176 × 40m、z: ±140..±180）
    ribMainCenters.push([rx, 0, 160]);
    ribMainCenters.push([rx, 0, -160]);
    // リブ外側の装甲キャップ（16 × 120 × 14m、z: ±180..±194）
    ribCapCenters.push([rx, 0, 187]);
    ribCapCenters.push([rx, 0, -187]);
  }
  addAxisAlignedInstancedBoxes(group, boxes, ribMainCenters, [22, 176, 40], hull[0]);
  addAxisAlignedInstancedBoxes(group, boxes, ribCapCenters, [16, 120, 14], hull[2]);

  // =========================================================================
  // 8. 乱数シード（9101）を用いた甲板・船底の追加装甲ブロック（厚み16m以上、重なりなし）
  //    コア通り道・艦橋・発進口を避けた固定スロットに決定論的に配置
  // =========================================================================
  const deckSlots = [
    // 前部甲板（y = 118 上）
    [-204, 118, -88, -162, 136, -42],
    [-204, 118, 42, -162, 136, 88],
    [-152, 118, -90, -114, 134, -40],
    [-152, 118, 40, -114, 134, 90],
    // 発進口区画上面（y = 118 上）
    [-316, 118, -84, -276, 136, -34],
    [-316, 118, 34, -276, 136, 84],
    [-268, 118, -76, -234, 134, 76],
    // 後部甲板（艦橋の左右・後方）
    [114, 116, -96, 166, 134, -48],
    [114, 116, 48, 166, 134, 96],
    [192, 100, 74, 256, 122, 122],
    [192, 100, -122, 256, 122, -74],
    [270, 100, 74, 334, 122, 122],
    [270, 100, -122, 334, 122, -74],
    [358, 120, -96, 402, 138, -42],
    [358, 120, 42, 402, 138, 96],
    [410, 120, -84, 446, 136, 84],
    // 艦底の装甲ブロック
    [-204, -138, -84, -158, -120, -34],
    [-204, -138, 34, -158, -120, 84],
    [118, -142, -88, 174, -124, -36],
    [118, -142, 36, 174, -124, 88],
    [296, -144, -90, 356, -128, -36],
    [296, -144, 36, 356, -128, 90],
  ];

  for (let i = 0; i < deckSlots.length; i++) {
    const [x0, y0, z0, x1, y1, z1] = deckSlots[i];
    // 決定論的乱数で色と配置有無を選択（大半を配置してシルエットに変化をつける）
    const mat = pickHull();
    if (rand() > 0.12) {
      addAxisAlignedBox(group, boxes, x0, y0, z0, x1, y1, z1, mat);
    }
  }

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -1100],
    bays,
  };
}

export function buildStructure(name) {
  switch (name) {
    case 'enemy_carrier':
      return buildEnemyCarrier();
    default:
      throw new Error(`Unknown structure name: ${name}`);
  }
}