import * as THREE from 'three';

export const STRUCTURE_NAMES = [
  'derelict_sat',
  'comm_tower',
  'scaffold',
  'tank_farm',
  'gate_line',
  'small_dock',
];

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

// 4-1. derelict_sat（廃棄衛星） 全体の目安 150〜220m、シード 6101
function buildDerelictSat() {
  const group = new THREE.Group();
  group.name = 'derelict_sat';
  const boxes = [];
  const rand = mulberry32(6101);

  const matBody = createStandardMaterial(GRAY_PALETTE[0], 0.78, 0.22);
  const matModule = createStandardMaterial(GRAY_PALETTE[1], 0.75, 0.25);
  const matDish = createStandardMaterial(GRAY_PALETTE[3], 0.62, 0.35);
  const matPanel = createStandardMaterial(GRAY_PALETTE[2], 0.55, 0.45);
  const matAccent = createStandardMaterial(GRAY_PALETTE[4], 0.5, 0.4);

  // 通り道 (x=0, y=0) から 25m 以上離すため、衛星本体中心を (0, 74, 0) に配置
  const cy = 74;

  // 本体（40×40×60m）
  addAxisAlignedBox(group, boxes, -20, cy - 20, -30, 20, cy + 20, 30, matBody);

  // 本体周囲の機器モジュール（面隣接・厚み14m以上）
  const rearPodCenters = [
    [-11, cy - 11, 39],
    [11, cy - 11, 39],
    [-11, cy + 11, 39],
    [11, cy + 11, 39],
  ];
  addAxisAlignedInstancedBoxes(group, boxes, rearPodCenters, [16, 16, 18], matModule);

  const topModCenters = [
    [-10, cy + 28, -14],
    [10, cy + 28, -14],
    [-10, cy + 28, 14],
    [10, cy + 28, 14],
  ];
  addAxisAlignedInstancedBoxes(group, boxes, topModCenters, [16, 16, 16], matModule);

  // 大きなアンテナ皿（本体の前 -Z 側、5段のお椀形・直径86m）
  // 1段目：首（厚み14m）
  addAxisAlignedBox(group, boxes, -12, cy - 12, -44, 12, cy + 12, -30, matModule);
  // 2段目：46×46×6
  addAxisAlignedBox(group, boxes, -23, cy - 23, -50, 23, cy + 23, -44, matDish);
  // 3段目：66×66×6
  addAxisAlignedBox(group, boxes, -33, cy - 33, -56, 33, cy + 33, -50, matDish);
  // 4段目：86×86×6（下端 y = 74 - 43 = 31 >= 25）
  addAxisAlignedBox(group, boxes, -43, cy - 43, -62, 43, cy + 43, -56, matDish);
  // 5段目：外縁の4辺（お椀の縁、重なりなし）
  addAxisAlignedBox(group, boxes, -43, cy + 35, -68, 43, cy + 43, -62, matAccent);
  addAxisAlignedBox(group, boxes, -43, cy - 43, -68, 43, cy - 35, -62, matAccent);
  addAxisAlignedBox(group, boxes, -43, cy - 35, -68, -35, cy + 35, -62, matAccent);
  addAxisAlignedBox(group, boxes, 35, cy - 35, -68, 43, cy + 35, -62, matAccent);
  // 中央の受信ホーン（厚み14m以上、4段目の前面 z=-62 に接する）
  addAxisAlignedBox(group, boxes, -7, cy - 7, -78, 7, cy + 7, -62, matAccent);

  // パネル翼：左翼（-X、 intact: 88×4×40m）
  addAxisAlignedBox(group, boxes, -108, cy - 2, -20, -20, cy + 2, 20, matPanel);

  // パネル翼：右翼（+X、途中で折れて浮いている）
  // 根元側（42×4×40m）
  addAxisAlignedBox(group, boxes, 20, cy - 2, -20, 62, cy + 2, 20, matPanel);
  // 折れて離れた先端側（46×4×40m、位置・高さをずらし隙間を確保）
  addAxisAlignedBox(group, boxes, 70, cy - 22, -10, 116, cy - 18, 30, matPanel);

  // 周囲の小さな破片（14〜16m角を14個：すべて厚み14m以上、重なりなし）
  const placed = boxes.map((entry) => entry.b);
  const debrisLargeCenters = [];
  const debrisSmallCenters = [];
  const MIN_GAP = 8;
  const CORRIDOR_RADIUS = 27;

  function canPlaceDebris(box) {
    if (distanceToCenterLine(box) < CORRIDOR_RADIUS) return false;
    for (let i = 0; i < placed.length; i++) {
      if (boxDistance(box, placed[i]) < MIN_GAP) return false;
    }
    return true;
  }

  function scatterDebris(count, size, outList) {
    const hx = size[0] * 0.5;
    const hy = size[1] * 0.5;
    const hz = size[2] * 0.5;
    for (let i = 0; i < count; i++) {
      for (let attempt = 0; attempt < 400; attempt++) {
        // 下側（-Y）にも配置して全体の中心を原点付近に寄せる
        const cx = Math.round((rand() * 2 - 1) * 95);
        const py = Math.round(-78 + rand() * 170);
        const cz = Math.round((rand() * 2 - 1) * 85);
        const cand = [cx - hx, py - hy, cz - hz, cx + hx, py + hy, cz + hz];
        if (canPlaceDebris(cand)) {
          outList.push([cx, py, cz]);
          placed.push(cand);
          break;
        }
      }
    }
  }

  scatterDebris(7, [16, 16, 16], debrisLargeCenters);
  scatterDebris(7, [14, 14, 14], debrisSmallCenters);

  addAxisAlignedInstancedBoxes(group, boxes, debrisLargeCenters, [16, 16, 16], matBody);
  addAxisAlignedInstancedBoxes(group, boxes, debrisSmallCenters, [14, 14, 14], matModule);

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -210],
  };
}

// 4-2. comm_tower（通信塔） 高さ 450〜600m、シード 6201
function buildCommTower() {
  const group = new THREE.Group();
  group.name = 'comm_tower';
  const boxes = [];
  const rand = mulberry32(6201);

  const matMast = createStandardMaterial(GRAY_PALETTE[0], 0.72, 0.3);
  const matPlatform = createStandardMaterial(GRAY_PALETTE[1], 0.68, 0.32);
  const matArm = createStandardMaterial(GRAY_PALETTE[2], 0.6, 0.4);
  const matDish = createStandardMaterial(GRAY_PALETTE[3], 0.55, 0.42);
  const matBeacon = createStandardMaterial(GRAY_PALETTE[4], 0.35, 0.55);

  // 通り道 (x=0, y=0) から 25m 以上離すため、塔中心を x=56, z=0 にオフセット
  const tx = 56;
  const tz = 0;

  // 基部（44×28×44m）
  addAxisAlignedBox(group, boxes, tx - 22, -260, tz - 22, tx + 22, -232, tz + 22, matMast);

  // 足場5段（y = -180, -90, 0, 90, 180、各 54×8×54m、x ∈ [29, 83] で原点線から29m）
  const platformYs = [-180, -90, 0, 90, 180];
  const platformCenters = platformYs.map((py) => [tx, py, tz]);
  addAxisAlignedInstancedBoxes(group, boxes, platformCenters, [54, 8, 54], matPlatform);

  // マスト（太さ20×20m、足場と重ならないよう6区間に分割）
  addAxisAlignedBox(group, boxes, tx - 10, -232, tz - 10, tx + 10, -184, tz + 10, matMast);
  const midMastCenters = [
    [tx, -135, tz],
    [tx, -45, tz],
    [tx, 45, tz],
    [tx, 135, tz],
  ];
  addAxisAlignedInstancedBoxes(group, boxes, midMastCenters, [20, 82, 20], matMast);
  addAxisAlignedBox(group, boxes, tx - 10, 184, tz - 10, tx + 10, 240, tz + 10, matMast);

  // 頂上の目印（24×24×24m、最も明るいパレット色）
  addAxisAlignedBox(group, boxes, tx - 12, 240, tz - 12, tx + 12, 264, tz + 12, matBeacon);

  // 各足場から伸びる腕（太さ14×14m、長さ60〜110m、段ごとにX/Z向きを変更）
  // y=0 段だけは -X 方向へ伸ばさず、x=0, y=0 通り道を確保
  const armSpecs = [
    { y: -180, dir: '-X', len: 100 },
    { y: -180, dir: '+X', len: 70 },
    { y: -90, dir: '-Z', len: 90 },
    { y: -90, dir: '+Z', len: 90 },
    { y: 0, dir: '+X', len: 90 },
    { y: 0, dir: '-Z', len: 80 },
    { y: 0, dir: '+Z', len: 80 },
    { y: 90, dir: '-X', len: 110 },
    { y: 90, dir: '+X', len: 70 },
    { y: 180, dir: '-Z', len: 80 },
    { y: 180, dir: '+Z', len: 80 },
    { y: 180, dir: '-X', len: 80 },
  ];

  const relayCenters = [];
  const dishX1 = [];
  const dishX2 = [];
  const dishZ1 = [];
  const dishZ2 = [];
  const antennaCenters = [];

  for (let i = 0; i < armSpecs.length; i++) {
    const { y, dir, len } = armSpecs[i];
    // シード乱数でわずかに長さを微調整（±6m、整数化）
    const adjLen = len + Math.round((rand() * 2 - 1) * 6);
    const armY0 = y + 4; // 足場上面に接する（重なりなし）
    const armY1 = armY0 + 14;
    const armCY = armY0 + 7;

    if (dir === '-X') {
      const x1 = tx - 27;
      const x0 = x1 - adjLen;
      addAxisAlignedBox(group, boxes, x0, armY0, tz - 7, x1, armY1, tz + 7, matArm);
      // 先端の中継ブロック（18×18×18m）
      const rx = x0 - 9;
      relayCenters.push([rx, armCY, tz]);
      // 小さな皿（2段、-X向き）
      dishX1.push([x0 - 18 - 2, armCY, tz]);
      dishX2.push([x0 - 18 - 6, armCY, tz]);
      antennaCenters.push([rx, armCY + 9 + 12, tz]);
    } else if (dir === '+X') {
      const x0 = tx + 27;
      const x1 = x0 + adjLen;
      addAxisAlignedBox(group, boxes, x0, armY0, tz - 7, x1, armY1, tz + 7, matArm);
      const rx = x1 + 9;
      relayCenters.push([rx, armCY, tz]);
      dishX1.push([x1 + 18 + 2, armCY, tz]);
      dishX2.push([x1 + 18 + 6, armCY, tz]);
      antennaCenters.push([rx, armCY + 9 + 12, tz]);
    } else if (dir === '-Z') {
      const z1 = tz - 27;
      const z0 = z1 - adjLen;
      addAxisAlignedBox(group, boxes, tx - 7, armY0, z0, tx + 7, armY1, z1, matArm);
      const rz = z0 - 9;
      relayCenters.push([tx, armCY, rz]);
      dishZ1.push([tx, armCY, z0 - 18 - 2]);
      dishZ2.push([tx, armCY, z0 - 18 - 6]);
      antennaCenters.push([tx, armCY + 9 + 12, rz]);
    } else {
      const z0 = tz + 27;
      const z1 = z0 + adjLen;
      addAxisAlignedBox(group, boxes, tx - 7, armY0, z0, tx + 7, armY1, z1, matArm);
      const rz = z1 + 9;
      relayCenters.push([tx, armCY, rz]);
      dishZ1.push([tx, armCY, z1 + 18 + 2]);
      dishZ2.push([tx, armCY, z1 + 18 + 6]);
      antennaCenters.push([tx, armCY + 9 + 12, rz]);
    }
  }

  addAxisAlignedInstancedBoxes(group, boxes, relayCenters, [18, 18, 18], matPlatform);
  addAxisAlignedInstancedBoxes(group, boxes, dishX1, [4, 28, 28], matDish);
  addAxisAlignedInstancedBoxes(group, boxes, dishX2, [4, 40, 40], matDish);
  addAxisAlignedInstancedBoxes(group, boxes, dishZ1, [28, 28, 4], matDish);
  addAxisAlignedInstancedBoxes(group, boxes, dishZ2, [40, 40, 4], matDish);
  addAxisAlignedInstancedBoxes(group, boxes, antennaCenters, [4, 24, 4], matBeacon);

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -240],
  };
}

// 4-3. scaffold（建設中の骨組み） 全体の目安 300〜400m、シード 6301
function buildScaffold() {
  const group = new THREE.Group();
  group.name = 'scaffold';
  const boxes = [];
  const rand = mulberry32(6301);

  const matNode = createStandardMaterial(GRAY_PALETTE[0], 0.72, 0.35);
  const matBeam = createStandardMaterial(GRAY_PALETTE[1], 0.65, 0.4);
  const matDeck = createStandardMaterial(GRAY_PALETTE[2], 0.75, 0.25);
  const matCrane = createStandardMaterial(GRAY_PALETTE[3], 0.55, 0.45);
  const matCargo = createStandardMaterial(GRAY_PALETTE[4], 0.6, 0.3);

  // 4×4×4 格子ノード（間隔100m：-150, -50, +50, +150、升目の内側空間は 84m >= 60m）
  // 中央升目 (x ∈ [-50, 50], y ∈ [-50, 50]) を通り道 (x=0, y=0) が通り抜ける
  const coords = [-150, -50, 50, 150];
  const nodeExists = new Set();
  const key = (ix, iy, iz) => `${ix},${iy},${iz}`;

  // 未完成の表現：上層（iy=3）の一部（ix=3 または ix=2&&iz=3）を欠けさせる
  for (let ix = 0; ix < 4; ix++) {
    for (let iy = 0; iy < 4; iy++) {
      for (let iz = 0; iz < 4; iz++) {
        // 上層右側・奥側を未完成として抜く
        if (iy === 3 && (ix === 3 || (ix === 2 && iz >= 2))) continue;
        if (iy === 2 && ix === 3 && iz === 3) continue;
        // 下層の手前右隅を1つ抜いて変化を付ける
        if (iy === 0 && ix === 3 && iz === 0) continue;
        nodeExists.add(key(ix, iy, iz));
      }
    }
  }

  // ノード箱（16×16×16m）を InstancedMesh で配置（54個、すべて厚み14m以上）
  const nodeCenters = [];
  for (let ix = 0; ix < 4; ix++) {
    for (let iy = 0; iy < 4; iy++) {
      for (let iz = 0; iz < 4; iz++) {
        if (nodeExists.has(key(ix, iy, iz))) {
          nodeCenters.push([coords[ix], coords[iy], coords[iz]]);
        }
      }
    }
  }
  addAxisAlignedInstancedBoxes(group, boxes, nodeCenters, [16, 16, 16], matNode);

  // 梁（10×10×84m、ノード間を面隣接で接続。一部を未完成としてシード乱数で間引く）
  const beamXCenters = [];
  const beamYCenters = [];
  const beamZCenters = [];

  for (let ix = 0; ix < 4; ix++) {
    for (let iy = 0; iy < 4; iy++) {
      for (let iz = 0; iz < 4; iz++) {
        if (!nodeExists.has(key(ix, iy, iz))) continue;
        const x = coords[ix];
        const y = coords[iy];
        const z = coords[iz];

        if (ix < 3 && nodeExists.has(key(ix + 1, iy, iz))) {
          // 下層と中央通り道枠は必ず残し、外周上層の一部を間引く
          const keep = iy === 0 || (iy <= 2 && ix === 1) || rand() > 0.35;
          if (keep) beamXCenters.push([x + 50, y, z]);
        }
        if (iy < 3 && nodeExists.has(key(ix, iy + 1, iz))) {
          const keep = (ix >= 1 && ix <= 2 && iz >= 1 && iz <= 2) || rand() > 0.3;
          if (keep) beamYCenters.push([x, y + 50, z]);
        }
        if (iz < 3 && nodeExists.has(key(ix, iy, iz + 1))) {
          const keep = iy === 0 || (iy <= 2 && ix >= 1 && ix <= 2) || rand() > 0.35;
          if (keep) beamZCenters.push([x, y, z + 50]);
        }
      }
    }
  }

  // 未完成の飛び出し梁（1本だけ突出、ノード面に接して重なりなし）
  addAxisAlignedBox(group, boxes, 58, 145, -155, 138, 155, -145, matBeam);
  addAxisAlignedBox(group, boxes, 145, 58, 45, 155, 128, 55, matBeam);
  addAxisAlignedBox(group, boxes, -55, 145, 158, -45, 155, 228, matBeam);

  addAxisAlignedInstancedBoxes(group, boxes, beamXCenters, [84, 10, 10], matBeam);
  addAxisAlignedInstancedBoxes(group, boxes, beamYCenters, [10, 84, 10], matBeam);
  addAxisAlignedInstancedBoxes(group, boxes, beamZCenters, [10, 10, 84], matBeam);

  // クレーン（ノード (-50, 150, -50) の上に支柱＋長い腕 180m＋ケーブル2本＋吊り資材2個）
  // 支柱：16×23×16m（y ∈ [158, 181]）
  addAxisAlignedBox(group, boxes, -58, 158, -58, -42, 181, -42, matCrane);
  // 腕：180×10×10m（x ∈ [-70, 110], y ∈ [181, 191], z ∈ [-55, -45]）
  addAxisAlignedBox(group, boxes, -70, 181, -55, 110, 191, -45, matCrane);
  // ケーブル1 & 吊り資材1（x = 98、開いた空間に吊るす）
  addAxisAlignedBox(group, boxes, 96, 125, -52, 100, 181, -48, matNode);
  addAxisAlignedBox(group, boxes, 84, 97, -64, 112, 125, -36, matCargo);
  // ケーブル2 & 吊り資材2（x = 12、升目の中心付近の上部）
  addAxisAlignedBox(group, boxes, 10, 135, -52, 14, 181, -48, matNode);
  addAxisAlignedBox(group, boxes, 0, 111, -62, 24, 135, -38, matCargo);

  // 作業床（y = -150 の下層升目の内側に 4枚、梁と重ならないよう 84×6×84m）
  const deckCenters = [
    [-100, -148, -100],
    [-100, -148, 0],
    [0, -148, 0],
    [100, -148, 0],
  ];
  addAxisAlignedInstancedBoxes(group, boxes, deckCenters, [84, 6, 84], matDeck);

  // 床の上に置かれた資材（28×28×28m を10個、床上面 y=-145 に面隣接、重なりなし）
  const cargoCenters = [
    [-122, -131, -122],
    [-80, -131, -118],
    [-118, -131, -78],
    [-120, -131, -18],
    [-80, -131, 18],
    [-20, -131, -20],
    [20, -131, -18],
    [0, -131, 22],
    [80, -131, -20],
    [120, -131, 18],
  ];
  addAxisAlignedInstancedBoxes(group, boxes, cargoCenters, [28, 28, 28], matCargo);

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -280],
  };
}

// 4-4. tank_farm（燃料タンク係留群） 全体の目安 300〜350m、シード 6401
function buildTankFarm() {
  const group = new THREE.Group();
  group.name = 'tank_farm';
  const boxes = [];
  const rand = mulberry32(6401);

  const matTankCore = createStandardMaterial(GRAY_PALETTE[2], 0.52, 0.45);
  const matTankCap = createStandardMaterial(GRAY_PALETTE[3], 0.48, 0.48);
  const matBeam = createStandardMaterial(GRAY_PALETTE[1], 0.65, 0.35);
  const matPillar = createStandardMaterial(GRAY_PALETTE[0], 0.72, 0.3);
  const matAccent = createStandardMaterial(GRAY_PALETTE[4], 0.45, 0.5);

  // 大きなタンク 8基（各 全長96m × 幅40m × 高さ40m）
  // 2列(x=±85) × 2段(y=±60) × 2行(z=±95) → 中央の x=0, y=0 が広い通り道
  const tankXs = [-85, 85];
  const tankYs = [-60, 60];
  const tankZs = [-95, 95];

  const coreCenters = [];
  const cap1Centers = [];
  const cap2Centers = [];

  for (let ix = 0; ix < tankXs.length; ix++) {
    for (let iy = 0; iy < tankYs.length; iy++) {
      for (let iz = 0; iz < tankZs.length; iz++) {
        const tx = tankXs[ix];
        const ty = tankYs[iy];
        const tz = tankZs[iz];
        // 中央本体：40×40×56m（厚み >= 14m）
        coreCenters.push([tx, ty, tz]);
        // 両端1段目：30×30×14m（厚み >= 14m、面隣接）
        cap1Centers.push([tx, ty, tz - 35]);
        cap1Centers.push([tx, ty, tz + 35]);
        // 両端2段目：20×20×6m（面隣接）
        cap2Centers.push([tx, ty, tz - 45]);
        cap2Centers.push([tx, ty, tz + 45]);
      }
    }
  }

  addAxisAlignedInstancedBoxes(group, boxes, coreCenters, [40, 40, 56], matTankCore);
  addAxisAlignedInstancedBoxes(group, boxes, cap1Centers, [30, 30, 14], matTankCap);
  addAxisAlignedInstancedBoxes(group, boxes, cap2Centers, [20, 20, 6], matAccent);

  // タンクどうしをつなぐ梁（10×10m、下・間は60m以上あけてくぐれる）
  // X方向梁（左右タンク間：x ∈ [-65, +65]、長さ130m、y=±60 で通り道から55m離れる）
  const xBeamCenters = [
    [0, -60, -95],
    [0, 60, -95],
    [0, -60, 95],
    [0, 60, 95],
  ];
  addAxisAlignedInstancedBoxes(group, boxes, xBeamCenters, [130, 10, 10], matBeam);

  // Y方向梁（上下タンク間：y ∈ [-40, +40]、長さ80m）
  const yBeamCenters = [
    [-85, 0, -95],
    [85, 0, -95],
    [-85, 0, 95],
    [85, 0, 95],
  ];
  addAxisAlignedInstancedBoxes(group, boxes, yBeamCenters, [10, 80, 10], matBeam);

  // Z方向梁（前後タンク間：z ∈ [-47, +47]、長さ94m、両端2段目の外端 z=±47 に接する）
  // 注：cap2 は tz=-95 の +Z端が -95+48=-47、tz=+95 の -Z端が 95-48=+47
  const zBeamCenters = [
    [-85, -60, 0],
    [85, -60, 0],
    [-85, 60, 0],
    [85, 60, 0],
  ];
  addAxisAlignedInstancedBoxes(group, boxes, zBeamCenters, [10, 10, 94], matBeam);

  // 係留用の太い柱 4本（22×90×22m）＋上下アンカーブロック（28×16×28m）＋タンクへの接続腕
  const pillarCenters = [];
  const anchorCenters = [];
  const strutCenters = [];
  const pillarPositions = [
    [-145, -95],
    [145, -95],
    [-145, 95],
    [145, 95],
  ];

  for (let i = 0; i < pillarPositions.length; i++) {
    const [px, pz] = pillarPositions[i];
    const yJitter = Math.round((rand() * 2 - 1) * 4);
    pillarCenters.push([px, yJitter, pz]);
    anchorCenters.push([px, yJitter - 53, pz]);
    anchorCenters.push([px, yJitter + 53, pz]);
    // 外側のタンク（x = ±105）と柱（x = ±134）をつなぐ水平梁（長さ29m）
    const sx = px < 0 ? -119.5 : 119.5;
    strutCenters.push([sx, yJitter, pz]);
  }

  addAxisAlignedInstancedBoxes(group, boxes, pillarCenters, [22, 90, 22], matPillar);
  addAxisAlignedInstancedBoxes(group, boxes, anchorCenters, [28, 16, 28], matAccent);
  addAxisAlignedInstancedBoxes(group, boxes, strutCenters, [29, 10, 10], matBeam);

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -260],
  };
}

// 4-5. gate_line（ゲート列） 全長 1,500〜2,000m、シード 6501
function buildGateLine() {
  const group = new THREE.Group();
  group.name = 'gate_line';
  const boxes = [];
  const gates = [];
  const rand = mulberry32(6501);

  const matFrame = createStandardMaterial(GRAY_PALETTE[1], 0.6, 0.4);
  const matSide = createStandardMaterial(GRAY_PALETTE[0], 0.65, 0.35);
  const matMarker = createStandardMaterial(GRAY_PALETTE[4], 0.35, 0.55);

  // 10個の門を Z=-800 から +820 まで 180m 間隔で配置（スラローム）
  const GATE_COUNT = 10;
  const Z_START = -800;
  const Z_STEP = 180;
  const T = 20; // 枠の太さ 20m（>= 14m）

  // 中心のずれ（隣同士は80m以内、全体は中心線から250m以内）
  const offsets = [
    [0, 0],
    [55, 25],
    [110, 50],
    [155, 15],
    [115, -35],
    [50, -70],
    [-20, -45],
    [-85, 0],
    [-130, 45],
    [-75, 20],
  ];

  const accentCenters = [];

  for (let i = 0; i < GATE_COUNT; i++) {
    const [baseX, baseY] = offsets[i];
    // 固定シードで開口サイズに変化をつける（72〜92m）
    const w = 72 + Math.floor(rand() * 5) * 5;
    const h = 72 + Math.floor(rand() * 5) * 5;
    const cx = baseX;
    const cy = baseY;
    const cz = Z_START + i * Z_STEP;

    const hw = w * 0.5;
    const hh = h * 0.5;
    const ht = T * 0.5;

    // 上枠・下枠・左枠・右枠（重なりなし、面隣接）
    addAxisAlignedBox(group, boxes, cx - hw - T, cy + hh, cz - ht, cx + hw + T, cy + hh + T, cz + ht, matFrame);
    addAxisAlignedBox(group, boxes, cx - hw - T, cy - hh - T, cz - ht, cx + hw + T, cy - hh, cz + ht, matFrame);
    addAxisAlignedBox(group, boxes, cx - hw - T, cy - hh, cz - ht, cx - hw, cy + hh, cz + ht, matSide);
    addAxisAlignedBox(group, boxes, cx + hw, cy - hh, cz - ht, cx + hw + T, cy + hh, cz + ht, matSide);

    // 上部左右の目印ブロック（20×20×20m）
    accentCenters.push([cx - hw - ht, cy + hh + T + ht, cz]);
    accentCenters.push([cx + hw + ht, cy + hh + T + ht, cz]);

    gates.push({ c: [cx, cy, cz], w, h });
  }

  addAxisAlignedInstancedBoxes(group, boxes, accentCenters, [20, 20, 20], matMarker);

  // ゴールの目印：最後の門の先 +140m に目立つ色の大きな箱を左右に2本立てる
  const last = gates[gates.length - 1].c;
  const goalZ = last[2] + 140;
  const goalCenters = [
    [last[0] - 74, last[1], goalZ],
    [last[0] + 74, last[1], goalZ],
  ];
  addAxisAlignedInstancedBoxes(group, boxes, goalCenters, [28, 120, 28], matMarker);

  const first = gates[0].c;
  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [first[0], first[1], first[2] - 300],
    gates,
  };
}

// 4-6. small_dock（小型ドック） 全体の目安 250〜350m、シード 6601
function buildSmallDock() {
  const group = new THREE.Group();
  group.name = 'small_dock';
  const boxes = [];
  const rand = mulberry32(6601);

  const matDock = createStandardMaterial(GRAY_PALETTE[0], 0.72, 0.3);
  const matPod = createStandardMaterial(GRAY_PALETTE[1], 0.68, 0.32);
  const matArm = createStandardMaterial(GRAY_PALETTE[2], 0.58, 0.42);
  const matShip = createStandardMaterial(GRAY_PALETTE[3], 0.5, 0.48);
  const matLight = createStandardMaterial(GRAY_PALETTE[4], 0.35, 0.55);

  // ドック本体（60×40×120m）：x ∈ [-95, -35], y ∈ [-20, 20], z ∈ [-60, 60]
  // 通り道 (x=0, y=0) は本体(-35)と停泊船(+50)の間を抜ける
  addAxisAlignedBox(group, boxes, -95, -20, -60, -35, 20, 60, matDock);

  // 管制塔（ドック上面 y=20 に隣接）
  addAxisAlignedBox(group, boxes, -85, 20, -24, -49, 44, 24, matPod);

  // ドック周囲の設備ブロック（8個、すべて厚み14m以上、本体に面隣接）
  const dockPodCenters = [
    [-105, 0, -40],
    [-105, 0, 0],
    [-105, 0, 40],
    [-65, -29, -35],
    [-65, -29, 35],
    [-65, 0, -70],
    [-65, 0, 70],
    [-122, 0, 0],
  ];
  // 後ろから1つを除いて本体側面(-95)や底面(-20)・前後面(±60)に隣接するサイズで配置
  addAxisAlignedInstancedBoxes(group, boxes, dockPodCenters.slice(0, 3), [20, 22, 24], matPod);
  addAxisAlignedInstancedBoxes(group, boxes, dockPodCenters.slice(3, 5), [24, 18, 24], matPod);
  addAxisAlignedInstancedBoxes(group, boxes, dockPodCenters.slice(5, 7), [24, 22, 20], matPod);
  // 外側ブイ/施設ブロック（-X端を拡張して全体幅を約260mに）
  addAxisAlignedBox(group, boxes, -135, -10, -10, -115, 10, 10, matPod);

  // 係留アーム（L字の腕、梁 12×12m を4本：上2本 y∈[30,42]、下2本 y∈[-42,-30]）
  // いずれも通り道 (x=0, y=0) から 30m 以上離れる
  const armZs = [-42, 42];
  const armYs = [36, -36];
  const riserCenters = [];
  const boomCenters = [];
  const lTipCenters = [];
  const lightCenters = [];

  for (let iy = 0; iy < armYs.length; iy++) {
    const ay = armYs[iy];
    const isTop = ay > 0;
    for (let iz = 0; iz < armZs.length; iz++) {
      const az = armZs[iz];
      // 立ち上がり（ドック上面 y=20 / 下面 y=-20 からアーム高さへ、長さ10m）
      const ry = isTop ? 25 : -25;
      riserCenters.push([-41, ry, az]);
      // 横腕（x ∈ [-47, 45]、長さ92m）
      boomCenters.push([-1, ay, az]);
      // L字の先端折れ曲がり（Z方向へ外側へ24m、x ∈ [33, 45]）
      const dirZ = az < 0 ? -1 : 1;
      const tipZ = az + dirZ * 18;
      lTipCenters.push([39, ay, tipZ]);
      // 誘導灯（目立つ色の小さな箱 6×6×6m、L字の先端に接する）
      lightCenters.push([39, ay, tipZ + dirZ * 15]);
    }
  }

  addAxisAlignedInstancedBoxes(group, boxes, riserCenters, [12, 10, 12], matArm);
  addAxisAlignedInstancedBoxes(group, boxes, boomCenters, [92, 12, 12], matArm);
  addAxisAlignedInstancedBoxes(group, boxes, lTipCenters, [12, 12, 24], matArm);
  addAxisAlignedInstancedBoxes(group, boxes, lightCenters, [6, 6, 6], matLight);

  // 停泊中の小型船 3隻（本体 24×20×70m ＋ 艦橋・エンジン・船首モジュール、腕から隙間を確保）
  const shipSpecs = [
    { cx: 64, cy: 0, cz: -56 },
    { cx: 64, cy: 0, cz: 56 },
    { cx: 118, cy: 8 + Math.round((rand() * 2 - 1) * 4), cz: 0 },
  ];

  const hullCenters = [];
  const bridgeCenters = [];
  const noseCenters = [];
  const engineCenters = [];

  for (let i = 0; i < shipSpecs.length; i++) {
    const { cx, cy, cz } = shipSpecs[i];
    // 船体本体：24×20×70m（厚み >= 14m）
    hullCenters.push([cx, cy, cz]);
    // 艦橋：14×14×18m（船体上面 cy+10 に隣接 → 上端 cy+24 で上アーム y=30 と6m以上離れる）
    bridgeCenters.push([cx, cy + 17, cz - 8]);
    // 船首ブロック：16×14×14m（前面 cz+35 に隣接）
    noseCenters.push([cx, cy, cz + 42]);
    // エンジンポッド左右2基：10×14×16m は10m幅なので、14×14×16m を中央後部に1基＋補助スラスターではなく
    // 船体幅24mに収めるため左右は 14×14×16m を少し外へ張り出して重なりなく配置（cx-8, cx+8 だと幅14が重なるので cx-9, cx+9 で隙間4m）
    engineCenters.push([cx - 9, cy, cz - 43]);
    engineCenters.push([cx + 9, cy, cz - 43]);
  }

  addAxisAlignedInstancedBoxes(group, boxes, hullCenters, [24, 20, 70], matShip);
  addAxisAlignedInstancedBoxes(group, boxes, bridgeCenters, [14, 14, 18], matLight);
  addAxisAlignedInstancedBoxes(group, boxes, noseCenters, [16, 14, 14], matArm);
  addAxisAlignedInstancedBoxes(group, boxes, engineCenters, [14, 14, 16], matPod);

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -240],
  };
}

export function buildStructure(name) {
  switch (name) {
    case 'derelict_sat':
      return buildDerelictSat();
    case 'comm_tower':
      return buildCommTower();
    case 'scaffold':
      return buildScaffold();
    case 'tank_farm':
      return buildTankFarm();
    case 'gate_line':
      return buildGateLine();
    case 'small_dock':
      return buildSmallDock();
    default:
      throw new Error(`Unknown structure name: ${name}`);
  }
}