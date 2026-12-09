import * as THREE from 'three';

export const STRUCTURE_NAMES = ['buoy', 'depot', 'cargo'];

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

// 3-1. buoy（中継ブイ） 全体の目安 80〜120m
function buildBuoy() {
  const group = new THREE.Group();
  group.name = 'buoy';
  const boxes = [];
  const rand = mulberry32(4101);

  const matBody = createStandardMaterial(GRAY_PALETTE[2], 0.6, 0.3);
  const matRib = createStandardMaterial(GRAY_PALETTE[1], 0.65, 0.35);
  const matMast = createStandardMaterial(GRAY_PALETTE[3], 0.55, 0.35);
  const matAntenna = createStandardMaterial(GRAY_PALETTE[0], 0.5, 0.4);
  const matBeacon = createStandardMaterial(GRAY_PALETTE[4], 0.4, 0.2);

  // 太い本体：24×60×24（中心は原点、Y: -30〜+30）
  addAxisAlignedBox(group, boxes, -12, -30, -12, 12, 30, 12, matBody);

  // 本体側面の補強リブ（4隅に縦長ブロック、InstancedMesh）
  const ribCenters = [
    [-13.5, 0, -10],
    [-13.5, 0, 10],
    [13.5, 0, -10],
    [13.5, 0, 10],
  ];
  addAxisAlignedInstancedBoxes(group, boxes, ribCenters, [3, 44, 4], matRib);

  // 本体前後の機器ポッド（Z側面）
  const podCenters = [
    [0, -10, -14],
    [0, 10, -14],
    [0, -10, 14],
    [0, 10, 14],
  ];
  addAxisAlignedInstancedBoxes(group, boxes, podCenters, [14, 10, 4], matRib);

  // 上部細いマスト（Y: +30〜+46、太さ4×4）
  addAxisAlignedBox(group, boxes, -2, 30, -2, 2, 46, 2, matMast);

  // 下部細いマスト（Y: -50〜-30、太さ4×4）
  addAxisAlignedBox(group, boxes, -2, -50, -2, 2, -30, 2, matMast);

  // 先端のアンテナ板（薄い大きな板：幅44×高さ10×厚み2、Y: +46〜+56）
  addAxisAlignedBox(group, boxes, -22, 46, -1, 22, 56, 1, matAntenna);

  // 側面サブアンテナ板（薄い板×2、左右Y: +36〜+42）
  addAxisAlignedBox(group, boxes, -18, 36, -1, -2, 42, 1, matAntenna);
  addAxisAlignedBox(group, boxes, 2, 36, -1, 18, 42, 1, matAntenna);

  // 下部スタビライザー板（薄い板：幅26×高さ6×厚み2、Y: -46〜-40）
  addAxisAlignedBox(group, boxes, -13, -46, -1, 13, -40, 1, matAntenna);

  // 点滅灯の小箱（アンテナ先端両端・中央、下部マスト先端、本体上部四隅）
  const beaconCenters = [
    [0, 57.5, 0],
    [-20, 57.5, 0],
    [20, 57.5, 0],
    [0, -51.5, 0],
    [-10, 31.5, -10],
    [10, 31.5, -10],
    [-10, 31.5, 10],
    [10, 31.5, 10],
  ];
  addAxisAlignedInstancedBoxes(group, boxes, beaconCenters, [3, 3, 3], matBeacon);

  // 決定論的乱数の消費（シード固定確認用）
  rand();

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -180],
  };
}

// 3-2. depot（補給基地） 全体の目安 300〜500m
function buildDepot() {
  const group = new THREE.Group();
  group.name = 'depot';
  const boxes = [];
  const rand = mulberry32(4201);

  const matCore = createStandardMaterial(GRAY_PALETTE[2], 0.6, 0.3);
  const matArm = createStandardMaterial(GRAY_PALETTE[1], 0.65, 0.35);
  const matTank = createStandardMaterial(GRAY_PALETTE[3], 0.55, 0.3);
  const matPad = createStandardMaterial(GRAY_PALETTE[0], 0.7, 0.25);
  const matAccent = createStandardMaterial(GRAY_PALETTE[4], 0.45, 0.25);

  // 中央モジュール（貫通門を内蔵：開口は X:-30〜+30, Y:-30〜+30 の 60×60m）
  // spawn [0, 0, -450] から +Z 方向へまっすぐ通り抜け可能
  // 上梁（Y:+30〜+70）
  addAxisAlignedBox(group, boxes, -70, 30, -35, 70, 70, 35, matCore);
  // 下梁（Y:-70〜-30）
  addAxisAlignedBox(group, boxes, -70, -70, -35, 70, -30, 35, matCore);
  // 左柱（X:-70〜-30, Y:-30〜+30）
  addAxisAlignedBox(group, boxes, -70, -30, -35, -30, 30, 35, matCore);
  // 右柱（X:+30〜+70, Y:-30〜+30）
  addAxisAlignedBox(group, boxes, 30, -30, -35, 70, 30, 35, matCore);

  // 中央モジュール上部の管制ブリッジと通信マスト
  addAxisAlignedBox(group, boxes, -32, 70, -22, 32, 94, 22, matArm);
  addAxisAlignedBox(group, boxes, -3, 94, -3, 3, 114, 3, matAccent);
  addAxisAlignedBox(group, boxes, -24, 108, -1, 24, 114, 1, matPad);

  // 門の前後の誘導マーカー（開口の外縁4隅×前後＝8個、InstancedMesh）
  const gateMarkerCenters = [
    [-34, 34, -38],
    [34, 34, -38],
    [-34, -34, -38],
    [34, -34, -38],
    [-34, 34, 38],
    [34, 34, 38],
    [-34, -34, 38],
    [34, -34, 38],
  ];
  addAxisAlignedInstancedBoxes(group, boxes, gateMarkerCenters, [6, 6, 6], matAccent);

  // 連結アーム（左右に伸びる主アーム＋Z方向縦桁）
  // 左アーム（X:-160〜-70, Y:-10〜+10, Z:-10〜+10）
  addAxisAlignedBox(group, boxes, -160, -10, -10, -70, 10, 10, matArm);
  // 左縦桁（燃料タンクラック：X:-180〜-160, Y:-10〜+10, Z:-140〜+140）
  addAxisAlignedBox(group, boxes, -180, -10, -140, -160, 10, 140, matArm);

  // 右アーム（X:+70〜+160, Y:-10〜+10, Z:-10〜+10）
  addAxisAlignedBox(group, boxes, 70, -10, -10, 160, 10, 10, matArm);
  // 右縦桁（発着パッド連結桁：X:+160〜+180, Y:-10〜+10, Z:-140〜+140）
  addAxisAlignedBox(group, boxes, 160, -10, -140, 180, 10, 140, matArm);

  // 燃料タンク群（同形を並べる：28×36×28m を上下2段×Z方向5列＝10基、InstancedMesh）
  const tankZs = [-120, -60, 0, 60, 120];
  const tankCenters = [];
  for (let i = 0; i < tankZs.length; i++) {
    tankCenters.push([-170, 28, tankZs[i]]);
    tankCenters.push([-170, -28, tankZs[i]]);
  }
  addAxisAlignedInstancedBoxes(group, boxes, tankCenters, [28, 36, 28], matTank);

  // 発着パッド（右側：平らな大きな箱を前後に2基、各120×10×120m）
  // パッドA（手前側：Z:-150〜-30, Y:-20〜-10）
  addAxisAlignedBox(group, boxes, 100, -20, -150, 220, -10, -30, matPad);
  // パッドB（奥側：Z:+30〜+150, Y:-20〜-10）
  addAxisAlignedBox(group, boxes, 100, -20, 30, 220, -10, 150, matPad);

  // 発着パッド下部の支持ベース（厚み18mの太い構造）
  addAxisAlignedBox(group, boxes, 140, -38, -110, 200, -20, -70, matArm);
  addAxisAlignedBox(group, boxes, 140, -38, 70, 200, -20, 110, matArm);

  // 発着パッド四隅の誘導灯ブロック（4×6×4m × 8個、InstancedMesh）
  const padBeaconCenters = [
    [104, -7, -146],
    [216, -7, -146],
    [104, -7, -34],
    [216, -7, -34],
    [104, -7, 34],
    [216, -7, 34],
    [104, -7, 146],
    [216, -7, 146],
  ];
  addAxisAlignedInstancedBoxes(group, boxes, padBeaconCenters, [4, 6, 4], matAccent);

  // 決定論的乱数の消費（シード固定確認用）
  rand();

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -450],
  };
}

// 3-3. cargo（漂う貨物） 全体の目安 250〜350m の範囲に散らばる
function buildCargo() {
  const group = new THREE.Group();
  group.name = 'cargo';
  const boxes = [];
  const rand = mulberry32(4301);

  const matLarge = createStandardMaterial(GRAY_PALETTE[1], 0.65, 0.3);
  const matMedium = createStandardMaterial(GRAY_PALETTE[2], 0.6, 0.25);
  const matSmall = createStandardMaterial(GRAY_PALETTE[3], 0.55, 0.3);

  // 3規格のコンテナを計16個配置（すべて厚み22m〜48m、向き揃え、接触・重なりなし）
  const specs = [
    { count: 5, size: [44, 30, 48], material: matLarge },
    { count: 6, size: [34, 26, 36], material: matMedium },
    { count: 5, size: [24, 22, 26], material: matSmall },
  ];

  // 配置済みAABBリスト（[x0, y0, z0, x1, y1, z1]）
  const placed = [];
  const MIN_GAP = 22; // コンテナ同士の最小隙間（m）
  const CORRIDOR_HALF = 25; // 中央Z軸コリドー半幅（どの箱からも25m以上離れて通過可能）

  function fitsWithoutOverlap(x0, y0, z0, x1, y1, z1) {
    // 中央Z通過コリドー（X∈[-25,+25], Y∈[-25,+25]）を避ける
    if (x0 < CORRIDOR_HALF && x1 > -CORRIDOR_HALF && y0 < CORRIDOR_HALF && y1 > -CORRIDOR_HALF) {
      return false;
    }
    // 既存の全コンテナと最低 MIN_GAP 以上離れていること
    for (let i = 0; i < placed.length; i++) {
      const p = placed[i];
      const dx = Math.max(0, Math.max(p[0] - x1, x0 - p[3]));
      const dy = Math.max(0, Math.max(p[1] - y1, y0 - p[4]));
      const dz = Math.max(0, Math.max(p[2] - z1, z0 - p[5]));
      if (Math.hypot(dx, dy, dz) < MIN_GAP) {
        return false;
      }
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
      let found = false;
      for (let attempt = 0; attempt < 500; attempt++) {
        const cx = Math.round((rand() * 2 - 1) * (155 - hx));
        const cy = Math.round((rand() * 2 - 1) * (145 - hy));
        const cz = Math.round((rand() * 2 - 1) * (155 - hz));
        const x0 = cx - hx;
        const y0 = cy - hy;
        const z0 = cz - hz;
        const x1 = cx + hx;
        const y1 = cy + hy;
        const z1 = cz + hz;
        if (fitsWithoutOverlap(x0, y0, z0, x1, y1, z1)) {
          centers.push([cx, cy, cz]);
          placed.push([x0, y0, z0, x1, y1, z1]);
          found = true;
          break;
        }
      }
      if (!found) {
        throw new Error(`Failed to place cargo container (spec=${s}, index=${i})`);
      }
    }

    addAxisAlignedInstancedBoxes(group, boxes, centers, size, material);
  }

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -320],
  };
}

export function buildStructure(name) {
  switch (name) {
    case 'buoy':
      return buildBuoy();
    case 'depot':
      return buildDepot();
    case 'cargo':
      return buildCargo();
    default:
      throw new Error(`Unknown structure name: ${name}`);
  }
}