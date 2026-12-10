import * as THREE from 'three';

export const STRUCTURE_NAMES = ['ruin_outpost', 'ruin_mine', 'ruin_foundry'];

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

// 2つのAABB間のユークリッド距離（重なり・接触時は0）
function boxDistance(a, b) {
  const dx = Math.max(0, Math.max(a[0] - b[3], b[0] - a[3]));
  const dy = Math.max(0, Math.max(a[1] - b[4], b[1] - a[4]));
  const dz = Math.max(0, Math.max(a[2] - b[5], b[2] - a[5]));
  return Math.hypot(dx, dy, dz);
}

// 2つのAABBが正の体積で重なっているか（面接触は false）
function boxesOverlap(a, b) {
  const eps = 1e-6;
  return (
    Math.min(a[3], b[3]) - Math.max(a[0], b[0]) > eps &&
    Math.min(a[4], b[4]) - Math.max(a[1], b[1]) > eps &&
    Math.min(a[5], b[5]) - Math.max(a[2], b[2]) > eps
  );
}

function overlapsAny(cand, list) {
  for (let i = 0; i < list.length; i++) {
    if (boxesOverlap(cand, list[i])) return true;
  }
  return false;
}

function tryAddBox(group, boxes, x0, y0, z0, x1, y1, z1, material) {
  const cand = [x0, y0, z0, x1, y1, z1];
  for (let i = 0; i < boxes.length; i++) {
    if (boxesOverlap(cand, boxes[i].b)) return null;
  }
  return addAxisAlignedBox(group, boxes, x0, y0, z0, x1, y1, z1, material);
}

function createFacilityMaterials() {
  return [
    createStandardMaterial(GRAY_PALETTE[0], 0.9, 0.08),
    createStandardMaterial(GRAY_PALETTE[1], 0.86, 0.1),
    createStandardMaterial(GRAY_PALETTE[2], 0.82, 0.12),
    createStandardMaterial(GRAY_PALETTE[3], 0.78, 0.14),
    createStandardMaterial(GRAY_PALETTE[4], 0.68, 0.18),
  ];
}

// 1. ruin_outpost（旧施設跡：昔の前哨基地）
// 目安: 450〜600m × 150〜250m × 450〜600m、シード 9201
function buildRuinOutpost() {
  const group = new THREE.Group();
  group.name = 'ruin_outpost';
  const boxes = [];
  const rand = mulberry32(9201);
  const mats = createFacilityMaterials();

  // 通り道保護領域（幅・高さ 40m 以上のすき間を確保）
  // 1. 中央南北通路: x∈[-36, 36] (幅72m), y∈[-100, 120]
  // 2. 中央東西通路: z∈[-36, 36] (幅72m), y∈[-100, 120]
  // 3. 南東骨組み内部: x∈[62, 146] (幅84m), y∈[-70, 44] (高さ114m), z∈[62, 146]
  // 4. 北東欠損区画開口: x∈[40, 152] (幅112m), y∈[-70, 30] (高さ100m), z∈[-120, -40]
  const keepClear = [
    [-36, -110, -300, 36, 130, 300],
    [-300, -110, -36, 300, 130, 36],
    [62, -70, 62, 146, 44, 146],
    [40, -70, -120, 152, 30, -40],
  ];

  // --- 区画1（北西: x∈[-240,-42], z∈[-240,-42]）折れた塔の土台と欠けた外壁 ---
  // 土台スラブ（厚み20m）
  tryAddBox(group, boxes, -240, -90, -240, -42, -70, -42, mats[0]);
  // 折れた塔の土台（段々の角塔が途中で折れた形）
  tryAddBox(group, boxes, -162, -70, -162, -82, -32, -82, mats[1]);
  tryAddBox(group, boxes, -152, -32, -152, -92, 4, -92, mats[2]);
  // 折れた上段（北西側が残り南東側が欠損）
  tryAddBox(group, boxes, -144, 4, -144, -98, 46, -118, mats[1]);
  tryAddBox(group, boxes, -144, 4, -118, -118, 28, -98, mats[3]);
  // 折れ残った塔の角柱片（y=+100まで）
  tryAddBox(group, boxes, -144, 46, -144, -126, 100, -126, mats[2]);
  tryAddBox(group, boxes, -116, 46, -144, -98, 76, -126, mats[0]);
  // 折れて横に落ちた塔先端の残骸（西側デッキ上）
  tryAddBox(group, boxes, -220, -70, -150, -172, -46, -104, mats[2]);
  tryAddBox(group, boxes, -214, -46, -144, -182, -26, -112, mats[1]);
  // 欠けた外周壁（西壁・北壁が途中で途切れる）
  tryAddBox(group, boxes, -240, -70, -240, -222, 12, -164, mats[1]);
  tryAddBox(group, boxes, -240, -70, -98, -222, -14, -42, mats[0]);
  tryAddBox(group, boxes, -222, -70, -240, -132, 6, -222, mats[2]);
  tryAddBox(group, boxes, -84, -70, -240, -42, -20, -222, mats[1]);
  // 残存する独立柱（16×16m）
  const nwPillars = [
    [-240, -70, -140, -224, 18, -124],
    [-116, -70, -240, -100, 14, -224],
    [-58, -70, -164, -42, 22, -148],
    [-58, -70, -76, -42, 6, -60],
    [-190, -70, -58, -174, -4, -42],
  ];
  for (let i = 0; i < nwPillars.length; i++) {
    const p = nwPillars[i];
    tryAddBox(group, boxes, p[0], p[1], p[2], p[3], p[4], p[5], mats[i % 3]);
  }

  // --- 区画2（北東: x∈[42,240], z∈[-240,-42]）壁と柱が欠けた前哨区画 ---
  // 南西側が大きく欠けたL字土台
  tryAddBox(group, boxes, 42, -90, -240, 240, -70, -126, mats[0]);
  tryAddBox(group, boxes, 156, -90, -126, 240, -70, -42, mats[1]);
  // 残存する北壁・東壁（途中で高さが落ちる・欠ける）
  tryAddBox(group, boxes, 42, -70, -240, 148, 18, -222, mats[2]);
  tryAddBox(group, boxes, 176, -70, -240, 240, 34, -222, mats[1]);
  tryAddBox(group, boxes, 222, -70, -222, 240, 26, -110, mats[2]);
  tryAddBox(group, boxes, 222, -70, -82, 240, -12, -42, mats[0]);
  // 内部の崩れかけた間仕切り壁と中層床の断片
  tryAddBox(group, boxes, 126, -70, -222, 142, 14, -148, mats[3]);
  tryAddBox(group, boxes, 142, -10, -222, 222, 6, -156, mats[1]);
  tryAddBox(group, boxes, 156, 6, -214, 214, 42, -166, mats[2]);
  // 欠けた区画の残存柱列
  const nePillars = [
    [42, -70, -150, 58, 12, -134],
    [94, -70, -150, 110, -8, -134],
    [156, -70, -64, 172, 18, -48],
    [192, -70, -64, 208, 4, -48],
    [154, -70, -240, 170, 24, -224],
  ];
  for (let i = 0; i < nePillars.length; i++) {
    const p = nePillars[i];
    tryAddBox(group, boxes, p[0], p[1], p[2], p[3], p[4], p[5], mats[(i + 1) % 4]);
  }
  // 崩れ落ちた屋上スラブ片（北側）
  tryAddBox(group, boxes, 42, 18, -240, 122, 34, -184, mats[0]);

  // --- 区画3（南西: x∈[-240,-42], z∈[42,240]）崩れた多層区画と折れた支柱群 ---
  tryAddBox(group, boxes, -240, -90, 42, -42, -70, 240, mats[1]);
  // 西側半分に残る2層目デッキ
  tryAddBox(group, boxes, -240, -16, 42, -136, 2, 188, mats[2]);
  // 西側・南側の欠けた外壁
  tryAddBox(group, boxes, -240, -70, 42, -222, -16, 240, mats[0]);
  tryAddBox(group, boxes, -240, 2, 64, -222, 48, 174, mats[3]);
  tryAddBox(group, boxes, -222, -70, 222, -110, 10, 240, mats[1]);
  tryAddBox(group, boxes, -78, -70, 222, -42, -24, 240, mats[0]);
  // デッキを支える太い柱と、東側に残る折れた柱列
  const swPillars = [
    [-154, -70, 42, -136, -16, 60],
    [-154, -70, 106, -136, -16, 124],
    [-154, -70, 170, -136, -16, 188],
    [-92, -70, 56, -74, 28, 74],
    [-92, -70, 126, -74, -4, 144],
    [-92, -70, 188, -74, 16, 206],
    [-58, -70, 56, -42, -12, 72],
    [-58, -70, 148, -42, 22, 164],
  ];
  for (let i = 0; i < swPillars.length; i++) {
    const p = swPillars[i];
    tryAddBox(group, boxes, p[0], p[1], p[2], p[3], p[4], p[5], mats[i % 4]);
  }
  // 2層目デッキ上の残骸構造
  tryAddBox(group, boxes, -214, 2, 76, -158, 36, 124, mats[1]);
  tryAddBox(group, boxes, -210, 36, 84, -170, 56, 114, mats[2]);

  // --- 区画4（南東: x∈[42,240], z∈[42,240]）倒れずに残った巨大な骨組み ---
  // 基礎の枠（中央は抜けて吹き抜け）
  tryAddBox(group, boxes, 42, -90, 42, 240, -70, 62, mats[0]);
  tryAddBox(group, boxes, 42, -90, 146, 240, -70, 240, mats[0]);
  tryAddBox(group, boxes, 42, -90, 62, 62, -70, 146, mats[1]);
  tryAddBox(group, boxes, 146, -90, 62, 240, -70, 146, mats[1]);
  // 骨組みの太い主柱（16×16m、高さ132m）
  const frameCols = [
    [44, 44], [148, 44], [224, 44],
    [44, 148], [148, 148], [224, 148],
    [44, 224], [148, 224], [224, 224],
  ];
  for (let i = 0; i < frameCols.length; i++) {
    const [fx, fz] = frameCols[i];
    const topY = i === 8 ? 30 : i === 2 ? 44 : 62;
    tryAddBox(group, boxes, fx, -70, fz, fx + 16, topY, fz + 16, mats[i % 3]);
  }
  // 骨組みの水平梁（中段 y=-12..4 は外周のみ、上段 y=46..62 は格子状）
  // 内部空間 x∈[62,146], y∈[-70,44], z∈[62,146] は完全に開放
  const frameBeams = [
    // X方向梁（上段）
    [60, 46, 44, 148, 62, 60],
    [60, 46, 148, 148, 62, 164],
    [164, 46, 148, 224, 62, 164],
    [60, 46, 224, 148, 62, 240],
    // Z方向梁（上段）
    [44, 46, 60, 60, 62, 148],
    [148, 46, 60, 164, 62, 148],
    [44, 46, 164, 60, 62, 224],
    [148, 46, 164, 164, 62, 224],
    // 中段外周梁（南辺・東辺のみ残存）
    [164, -12, 148, 224, 4, 164],
    [60, -12, 224, 148, 4, 240],
    [164, -12, 224, 224, 4, 240],
    [224, -12, 60, 240, 4, 148],
    [224, -12, 164, 240, 4, 224],
    // 骨組みの南東隅に残った小さな機械室塊
    [168, -70, 168, 220, -18, 220],
  ];
  for (let i = 0; i < frameBeams.length; i++) {
    const b = frameBeams[i];
    tryAddBox(group, boxes, b[0], b[1], b[2], b[3], b[4], b[5], mats[(i + 1) % 4]);
  }

  // --- 中央地下の連絡桁（y=-94..-78、上面は-78なので中央通路高さ178m以上を確保） ---
  tryAddBox(group, boxes, -200, -94, -36, -60, -78, -20, mats[0]);
  tryAddBox(group, boxes, 60, -94, 20, 200, -78, 36, mats[0]);
  tryAddBox(group, boxes, -36, -94, 60, -20, -78, 190, mats[1]);
  tryAddBox(group, boxes, 20, -94, -190, 36, -78, -60, mats[1]);

  // --- 散らばる大きな外板（剥がれ落ちて周囲に漂うパネル群、厚み14〜16m） ---
  const placed = boxes.map((e) => e.b);
  const panelSpecs = [
    { size: [52, 14, 36], count: 10, mat: mats[2] },
    { size: [14, 42, 46], count: 10, mat: mats[1] },
    { size: [44, 34, 14], count: 10, mat: mats[3] },
    { size: [34, 14, 26], count: 12, mat: mats[0] },
    { size: [22, 22, 18], count: 14, mat: mats[2] },
  ];
  for (let s = 0; s < panelSpecs.length; s++) {
    const { size, count, mat } = panelSpecs[s];
    const [sx, sy, sz] = size;
    const hx = sx * 0.5;
    const hy = sy * 0.5;
    const hz = sz * 0.5;
    const centers = [];
    for (let i = 0; i < count; i++) {
      for (let attempt = 0; attempt < 240; attempt++) {
        const cx = Math.round((rand() * 2 - 1) * (276 - hx));
        const cy = Math.round(-88 + hy + rand() * (188 - sy));
        const cz = Math.round((rand() * 2 - 1) * (276 - hz));
        const cand = [cx - hx, cy - hy, cz - hz, cx + hx, cy + hy, cz + hz];
        if (overlapsAny(cand, keepClear)) continue;
        let ok = true;
        for (let j = 0; j < placed.length; j++) {
          if (boxDistance(cand, placed[j]) < 8) {
            ok = false;
            break;
          }
        }
        if (ok) {
          centers.push([cx, cy, cz]);
          placed.push(cand);
          break;
        }
      }
    }
    addAxisAlignedInstancedBoxes(group, boxes, centers, size, mat);
  }

  // --- 目印の箱（GRAY_PALETTE[4]：最大30個、全辺30m以下）計20個 ---
  // 折れた塔の縁取り・標識板、残存壁の観測窓、骨組み角の目印
  const outpostMarkers = [
    // 折れた塔の縁取り・標識
    [-144, 100, -144, -126, 106, -126],
    [-116, 76, -144, -98, 82, -126],
    [-156, -24, -158, -152, -10, -140],
    [-130, 18, -148, -110, 28, -144],
    // 北西外壁の窓・標識
    [-244, -30, -218, -240, -18, -198],
    [-244, -30, -190, -240, -18, -170],
    [-196, -26, -244, -174, -16, -240],
    [-166, -26, -244, -144, -16, -240],
    // 北東区画の窓・標識
    [68, -20, -244, 88, -10, -240],
    [102, -20, -244, 122, -10, -240],
    [240, -14, -200, 244, -2, -178],
    [240, -14, -164, 244, -2, -142],
    [176, 42, -204, 196, 48, -184],
    // 南西区画の窓・縁取り
    [-244, 14, 90, -240, 26, 112],
    [-244, 14, 126, -240, 26, 148],
    [-196, -34, 240, -174, -22, 244],
    [-158, -34, 240, -136, -22, 244],
    // 南東骨組みの頂部目印
    [44, 62, 44, 60, 68, 60],
    [148, 62, 148, 164, 68, 164],
    [44, 62, 224, 60, 68, 240],
  ];
  for (let i = 0; i < outpostMarkers.length; i++) {
    const m = outpostMarkers[i];
    tryAddBox(group, boxes, m[0], m[1], m[2], m[3], m[4], m[5], mats[4]);
  }

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -700],
  };
}

// 2. ruin_mine（採掘跡：無人の採掘基地）
// 目安: 500〜700m × 250〜350m × 400〜600m、シード 9202
function buildRuinMine() {
  const group = new THREE.Group();
  group.name = 'ruin_mine';
  const boxes = [];
  const rand = mulberry32(9202);
  const mats = createFacilityMaterials();

  // 通り道保護領域（幅・高さ 40m 以上のすき間）
  // 1. 掘削アーム下の吹き抜け: x∈[-130, 114] (幅244m), y∈[-12, 80] (高さ92m), z∈[-68, 68]
  // 2. 岩山と貯鉱タンク群の間の大運河: x∈[48, 114] (幅66m), y∈[-150, 80] (高さ230m), z∈[-260, 260]
  // 3. 貯鉱タンク1-2間通路: x∈[120, 300], y∈[-120, 62], z∈[-104, -48] (幅56m)
  // 4. 貯鉱タンク2-3間通路: x∈[120, 300], y∈[-120, 62], z∈[48, 104] (幅56m)
  const keepClear = [
    [-130, -12, -68, 114, 80, 68],
    [48, -160, -270, 114, 80, 270],
    [120, -120, -104, 310, 62, -48],
    [120, -120, 48, 310, 62, 104],
  ];

  // --- 1. 岩の塊のような不揃いの箱の山（西側〜中央下部） ---
  // 大元の岩盤コア群（中央に採掘でえぐられた窪みを残す）
  const rockMass = [
    // 下部大岩盤
    [-250, -148, -170, 34, -84, 170, 0],
    [-280, -126, -120, -250, -48, 110, 1],
    [-220, -148, -220, -20, -90, -170, 1],
    [-210, -148, 170, -10, -88, 224, 0],
    // 西側の高い岩峰（採掘壁）
    [-264, -84, -150, -142, -10, 146, 0],
    [-246, -10, -124, -164, 42, 112, 1],
    [-226, 42, -76, -178, 76, 48, 2],
    // 北側の採掘縁岩壁
    [-142, -84, -196, 38, -20, -82, 1],
    [-116, -20, -176, 18, 22, -102, 0],
    [-78, 22, -158, -10, 48, -118, 2],
    // 南側の採掘縁岩壁
    [-142, -84, 82, 36, -16, 198, 0],
    [-120, -16, 98, 14, 24, 174, 1],
    [-86, 24, 114, -18, 50, 156, 2],
    // 採掘窪みの底面段差（y=-84..-24）
    [-142, -84, -82, 26, -42, 82, 2],
    [-130, -42, -62, -48, -22, 54, 1],
    [-22, -42, -52, 36, -18, 44, 0],
  ];
  for (let i = 0; i < rockMass.length; i++) {
    const r = rockMass[i];
    tryAddBox(group, boxes, r[0], r[1], r[2], r[3], r[4], r[5], mats[r[6]]);
  }

  // --- 2. 大きな貯鉱タンク（東側プラットフォームに3基、八角近似の段積み） ---
  // プラットフォーム基礎梁（タンク下）
  tryAddBox(group, boxes, 118, -144, -226, 286, -122, -106, mats[0]);
  tryAddBox(group, boxes, 118, -144, -46, 286, -122, 46, mats[0]);
  tryAddBox(group, boxes, 118, -144, 106, 286, -122, 226, mats[0]);
  // 基礎を結ぶ西側基部縦桁（通路下 y=-144..-122）
  tryAddBox(group, boxes, 118, -144, -106, 152, -122, -46, mats[1]);
  tryAddBox(group, boxes, 118, -144, 46, 152, -122, 106, mats[1]);

  // 貯鉱タンク3基（中心 x=224, z=-166 / 0 / +166）
  const tankZs = [-166, 0, 166];
  for (let t = 0; t < tankZs.length; t++) {
    const tz = tankZs[t];
    const cx = 224;
    const hTop = t === 1 ? 34 : 20;
    // コア胴体（56 × h × 56）
    tryAddBox(group, boxes, cx - 28, -122, tz - 28, cx + 28, hTop, tz + 28, mats[2]);
    // 4側面の丸み段々（八角近似）
    tryAddBox(group, boxes, cx - 44, -112, tz - 18, cx - 28, hTop - 10, tz + 18, mats[1]);
    tryAddBox(group, boxes, cx + 28, -112, tz - 18, cx + 44, hTop - 10, tz + 18, mats[1]);
    tryAddBox(group, boxes, cx - 18, -112, tz - 44, cx + 18, hTop - 10, tz - 28, mats[3]);
    tryAddBox(group, boxes, cx - 18, -112, tz + 28, cx + 18, hTop - 10, tz + 44, mats[3]);
    // 上部段付きキャップ
    tryAddBox(group, boxes, cx - 20, hTop, tz - 20, cx + 20, hTop + 18, tz + 20, mats[1]);
    tryAddBox(group, boxes, cx - 12, hTop + 18, tz - 12, cx + 12, hTop + 32, tz + 12, mats[0]);
  }
  // 貯鉱タンク群を高所で結ぶコンベア連絡梁（y=64..80、下の通路高さ184m以上）
  tryAddBox(group, boxes, 208, 64, -166, 240, 80, 166, mats[2]);
  // コンベア梁を支えるタンク上部の支柱
  tryAddBox(group, boxes, 214, 52, -174, 234, 64, -158, mats[0]);
  tryAddBox(group, boxes, 214, 52, 158, 234, 64, 174, mats[0]);

  // --- 3. 太い梁の掘削アーム（2本：北 z=-122..-96、南 z=+96..+122） ---
  // 東側の重厚な架台支柱（x∈[118,162]）
  const armZs = [-109, 109];
  for (let a = 0; a < armZs.length; a++) {
    const az = armZs[a];
    const z0 = az - 13;
    const z1 = az + 13;
    // 主支柱（東側架台）
    tryAddBox(group, boxes, 118, -122, z0, 158, 82, z1, mats[1]);
    // 支柱の前後控え段々
    tryAddBox(group, boxes, 158, -122, z0 + 3, 174, 24, z1 - 3, mats[0]);
    // 水平主ブーム梁（x=-210..+166、y=82..106、断面24×26m）
    tryAddBox(group, boxes, -210, 82, z0, 166, 106, z1, mats[2]);
    // ブーム上の段々斜めトラス風補強（東側が高く西側へ段々下がる、最大 y=148）
    tryAddBox(group, boxes, 96, 106, z0 + 4, 158, 148, z1 - 4, mats[1]);
    tryAddBox(group, boxes, 18, 106, z0 + 4, 96, 134, z1 - 4, mats[3]);
    tryAddBox(group, boxes, -72, 106, z0 + 4, 18, 122, z1 - 4, mats[1]);
    // カウンターウェイト（東端）
    tryAddBox(group, boxes, 166, 80, z0 - 6, 206, 118, z1 + 6, mats[0]);
    // 西端から岩山へ向かって降りる掘削ヘッド柱（x=-202..-174）
    tryAddBox(group, boxes, -202, 20, z0 + 2, -174, 82, z1 - 2, mats[0]);
    tryAddBox(group, boxes, -208, 4, z0 - 2, -168, 20, z1 + 2, mats[3]);
    // 中間の補助掘削アーム降下柱（x=-88..-64、y=36..82）
    tryAddBox(group, boxes, -88, 36, z0 + 3, -64, 82, z1 - 3, mats[1]);
  }
  // 2本の掘削アームを結ぶ横つなぎ主梁（上空 y=106..124、下空間を一切塞がない）
  tryAddBox(group, boxes, 118, 106, -96, 144, 124, 96, mats[0]);
  tryAddBox(group, boxes, -196, 106, -96, -176, 122, 96, mats[2]);
  tryAddBox(group, boxes, -86, 106, -96, -66, 122, 96, mats[1]);

  // --- 4. 岩山周囲の不揃いな岩の塊・砕石の山（InstancedMesh + 固定乱数） ---
  const placed = boxes.map((e) => e.b);
  const rockDebrisSpecs = [
    { size: [42, 34, 38], count: 14, mat: mats[0] },
    { size: [32, 28, 30], count: 18, mat: mats[1] },
    { size: [24, 22, 24], count: 22, mat: mats[2] },
    { size: [18, 18, 18], count: 24, mat: mats[0] },
  ];
  for (let s = 0; s < rockDebrisSpecs.length; s++) {
    const { size, count, mat } = rockDebrisSpecs[s];
    const [sx, sy, sz] = size;
    const hx = sx * 0.5;
    const hy = sy * 0.5;
    const hz = sz * 0.5;
    const centers = [];
    for (let i = 0; i < count; i++) {
      for (let attempt = 0; attempt < 240; attempt++) {
        // 岩山側（x∈[-296, 44]）を中心に不揃いの岩箱を散らす
        const cx = Math.round(-296 + hx + rand() * (340 - sx));
        const cy = Math.round(-148 + hy + rand() * (210 - sy));
        const cz = Math.round(-240 + hz + rand() * (480 - sz));
        const cand = [cx - hx, cy - hy, cz - hz, cx + hx, cy + hy, cz + hz];
        if (overlapsAny(cand, keepClear)) continue;
        let ok = true;
        for (let j = 0; j < placed.length; j++) {
          if (boxDistance(cand, placed[j]) < 6) {
            ok = false;
            break;
          }
        }
        if (ok) {
          centers.push([cx, cy, cz]);
          placed.push(cand);
          break;
        }
      }
    }
    addAxisAlignedInstancedBoxes(group, boxes, centers, size, mat);
  }

  // --- 5. 目印の箱（GRAY_PALETTE[4]：最大30個、全辺30m以下）計22個 ---
  const mineMarkers = [
    // 貯鉱タンク3基の側面ゲージ・標識板（各4個 = 12個）
    [176, -40, -174, 180, -18, -158],
    [268, -40, -174, 272, -18, -158],
    [216, -24, -214, 232, -6, -210],
    [214, 52, -176, 234, 58, -156],

    [176, -26, -8, 180, -4, 8],
    [268, -26, -8, 272, -4, 8],
    [216, -8, -48, 232, 10, -44],
    [216, -8, 44, 232, 10, 48],

    [176, -40, 158, 180, -18, 174],
    [268, -40, 158, 272, -18, 174],
    [216, -24, 210, 232, -6, 214],
    [214, 52, 156, 234, 58, 176],

    // 掘削アームの関節・先端目印（10個）
    [-214, 86, -118, -210, 102, -100],
    [-214, 86, 100, -210, 102, 118],
    [-198, -4, -118, -178, 4, -100],
    [-198, -4, 100, -178, 4, 118],
    [118, 148, -116, 138, 154, -102],
    [118, 148, 102, 138, 154, 116],
    [114, 40, -118, 118, 60, -100],
    [114, 40, 100, 118, 60, 118],
    [-84, 28, -116, -68, 36, -102],
    [-84, 28, 102, -68, 36, 116],
  ];
  for (let i = 0; i < mineMarkers.length; i++) {
    const m = mineMarkers[i];
    tryAddBox(group, boxes, m[0], m[1], m[2], m[3], m[4], m[5], mats[4]);
  }

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -700],
  };
}

// 3. ruin_foundry（組立工場：止まった工場）
// 目安: 600〜800m × 150〜250m × 300〜450m、シード 9203
function buildRuinFoundry() {
  const group = new THREE.Group();
  group.name = 'ruin_foundry';
  const boxes = [];
  const rand = mulberry32(9203);
  const mats = createFacilityMaterials();

  // 通り道保護領域（幅・高さ 40m 以上のすき間）
  // 1. 中央東西大通り: z∈[-44, 44] (幅88m), y∈[-100, 52] (橋下高さ152m), x∈[-370, 370]
  // 2. 南北横断通路: x∈[60, 140] (幅80m), y∈[-100, 110] (高さ210m), z∈[-200, 200]
  // 3. 北組立ライン門型内空: z∈[-122, -68] (幅54m), y∈[-22, 36] (高さ58m), x∈[-350, 350]
  // 4. 南組立ライン門型内空: z∈[68, 122] (幅54m), y∈[-22, 36] (高さ58m), x∈[-350, 350]

  // --- 1. 長い組立ライン（北ライン中心 z=-95、南ライン中心 z=+95、X=-348..+348） ---
  const lineCentersZ = [-95, 95];
  // 細長い搬送レール箱の並び（西側3区間 + 東側2区間、横断通路 x∈[60,140] は下部桁のみ低く渡すか空ける）
  const railSpansX = [
    [-348, -264],
    [-252, -168],
    [-156, -72],
    [-60, 52],
    [148, 240],
    [252, 348],
  ];
  for (let l = 0; l < lineCentersZ.length; l++) {
    const cz = lineCentersZ[l];
    // 長い下部基礎デッキ（南北ライン下に整然と配置、横断通路 x∈[60,140] は開ける）
    tryAddBox(group, boxes, -348, -96, cz - 40, 56, -76, cz + 40, mats[0]);
    tryAddBox(group, boxes, 144, -96, cz - 40, 348, -76, cz + 40, mats[0]);

    // 細長い搬送レール（2条の平行レール：厚み14×16m）
    for (let r = 0; r < railSpansX.length; r++) {
      const [rx0, rx1] = railSpansX[r];
      tryAddBox(group, boxes, rx0, -76, cz - 26, rx1, -60, cz - 12, mats[2]);
      tryAddBox(group, boxes, rx0, -76, cz + 12, rx1, -60, cz + 26, mats[2]);
      // ライン上で止まった半完成の大型部材（高さは y=-60..-26 に抑え、門型内空 y∈[-22,36] を保つ）
      if (r !== 4) {
        const mx0 = rx0 + 14;
        const mx1 = rx1 - 14;
        const mh = 22 + Math.floor(rand() * 10);
        tryAddBox(group, boxes, mx0, -60, cz - 24, mx1, -60 + mh, cz + 24, mats[(r + l) % 3 + 1]);
      }
    }

    // 組立ラインを跨ぐ門型ガントリー（内空幅54m × 内空高さ58m以上）
    const gantryXs = [-312, -210, -108, -6, 286];
    for (let g = 0; g < gantryXs.length; g++) {
      const gx = gantryXs[g];
      // 左右の脚柱（z = cz-44..cz-28 と cz+28..cz+44 -> 内空幅56m）
      tryAddBox(group, boxes, gx, -76, cz - 44, gx + 16, 40, cz - 28, mats[1]);
      tryAddBox(group, boxes, gx, -76, cz + 28, gx + 16, 40, cz + 44, mats[1]);
      // 上部横梁（y=40..56、内空高さ y=-22..40 で62m）
      tryAddBox(group, boxes, gx, 40, cz - 44, gx + 16, 56, cz + 44, mats[3]);
    }
    // 門型ガントリー同士を結ぶ上部縦レール（細長い箱の並び）
    tryAddBox(group, boxes, -296, 42, cz - 42, -210, 56, cz - 28, mats[2]);
    tryAddBox(group, boxes, -194, 42, cz - 42, -108, 56, cz - 28, mats[2]);
    tryAddBox(group, boxes, -92, 42, cz - 42, -6, 56, cz - 28, mats[2]);
    tryAddBox(group, boxes, -296, 42, cz + 28, -210, 56, cz + 42, mats[2]);
    tryAddBox(group, boxes, -194, 42, cz + 28, -108, 56, cz + 42, mats[2]);
    tryAddBox(group, boxes, -92, 42, cz + 28, -6, 56, cz + 42, mats[2]);
  }

  // --- 2. 整った四角い工場棟（北外縁 z∈[-190,-142]、南外縁 z∈[142,190]） ---
  // 北西・南西の大型工場棟（x∈[-338,-146]）
  for (const zSign of [-1, 1]) {
    const z0 = zSign < 0 ? -190 : 142;
    const z1 = zSign < 0 ? -142 : 190;
    // 主棟（整った四角い本体）
    tryAddBox(group, boxes, -338, -96, z0, -146, 20, z1, mats[1]);
    // 屋根の規則的な段差（のこぎり屋根・換気ダクト風、4連）
    for (let k = 0; k < 4; k++) {
      const rx0 = -326 + k * 44;
      tryAddBox(group, boxes, rx0, 20, z0 + 6, rx0 + 28, 38, z1 - 6, mats[2]);
    }
    // 外壁の整列した縦リブ柱（厚み14m）
    for (let k = 0; k < 5; k++) {
      const px0 = -334 + k * 44;
      const rz0 = zSign < 0 ? -204 : 190;
      const rz1 = zSign < 0 ? -190 : 204;
      tryAddBox(group, boxes, px0, -96, rz0, px0 + 14, 14, rz1, mats[0]);
    }
    // 中央加工棟（x∈[-116, 48]）
    tryAddBox(group, boxes, -116, -96, z0, 48, 8, z1, mats[2]);
    // 加工棟屋根のダクト箱（3連）
    for (let k = 0; k < 3; k++) {
      const dx0 = -104 + k * 52;
      tryAddBox(group, boxes, dx0, 8, z0 + 8, dx0 + 34, 24, z1 - 8, mats[3]);
    }
    // 東端の出荷・検査棟（x∈[268, 348]）
    tryAddBox(group, boxes, 268, -96, z0, 348, 4, z1, mats[1]);
    tryAddBox(group, boxes, 282, 4, z0 + 8, 334, 20, z1 - 8, mats[0]);
  }

  // --- 3. 高い塔（東側 x∈[156, 246] に主塔・副塔の2本＋高所連絡橋） ---
  // 北東 主塔（高さ 196m: y=-96..+100）
  tryAddBox(group, boxes, 162, -96, -188, 232, -20, -142, mats[0]);
  tryAddBox(group, boxes, 170, -20, -184, 224, 48, -144, mats[1]);
  tryAddBox(group, boxes, 178, 48, -180, 216, 100, -146, mats[2]);
  // 主塔の補強フランジ（段々）
  tryAddBox(group, boxes, 162, 40, -188, 232, 54, -184, mats[3]);
  tryAddBox(group, boxes, 162, 40, -144, 232, 54, -140, mats[3]);

  // 南東 副塔（高さ 180m: y=-96..+84）
  tryAddBox(group, boxes, 166, -96, 142, 228, -20, 188, mats[0]);
  tryAddBox(group, boxes, 174, -20, 144, 220, 40, 184, mats[1]);
  tryAddBox(group, boxes, 182, 40, 148, 212, 84, 180, mats[2]);
  // 副塔の補強フランジ
  tryAddBox(group, boxes, 166, 32, 140, 228, 46, 144, mats[3]);
  tryAddBox(group, boxes, 166, 32, 184, 228, 46, 188, mats[3]);

  // 主塔と副塔を結ぶ高所連絡橋（y=56..74、中央大通り上空 y=-96..56 で高さ152m開放）
  tryAddBox(group, boxes, 186, 56, -144, 208, 74, 144, mats[2]);
  // 連絡橋の補強リブ（左右2本）
  tryAddBox(group, boxes, 184, 58, -120, 210, 72, -104, mats[0]);
  tryAddBox(group, boxes, 184, 58, 104, 210, 72, 120, mats[0]);

  // 西側工場棟の上空を結ぶ連絡桁（x=-230..-206、y=58..74、下は高さ154m開放）
  tryAddBox(group, boxes, -230, 58, -142, -206, 74, 142, mats[1]);
  // 連絡桁の支え（北・南の工場棟屋根から接続）
  tryAddBox(group, boxes, -228, 20, -158, -208, 58, -142, mats[0]);
  tryAddBox(group, boxes, -228, 20, 142, -208, 58, 158, mats[0]);

  // --- 4. 整然と並んだ予備資材ブロック群（工場棟脇に InstancedMesh で規則配置） ---
  const placed = boxes.map((e) => e.b);
  // 工場西端・東端の整列資材置き場（通り道を塞がない位置のみ）
  const candCoords = [
    [-334, -68, -134], [-302, -68, -134], [-270, -68, -134],
    [-334, -68, 134], [-302, -68, 134], [-270, -68, 134],
    [168, -68, -134], [200, -68, -134], [232, -68, -134],
    [168, -68, 134], [200, -68, 134], [232, -68, 134],
  ];
  const crateCenters = [];
  for (let i = 0; i < candCoords.length; i++) {
    const [cx, cy, cz] = candCoords[i];
    const cand = [cx - 10, cy - 8, cz - 7, cx + 10, cy + 8, cz + 7];
    if (!overlapsAny(cand, placed)) {
      crateCenters.push([cx, cy, cz]);
      placed.push(cand);
    }
  }
  addAxisAlignedInstancedBoxes(group, boxes, crateCenters, [20, 16, 14], mats[3]);

  // --- 5. 目印の箱（GRAY_PALETTE[4]：最大30個、全辺30m以下）計24個 ---
  const foundryMarkers = [
    // 北西・南西工場棟の整列採光窓（各4個 = 8個）
    [-312, -26, -194, -292, -12, -190],
    [-268, -26, -194, -248, -12, -190],
    [-224, -26, -194, -204, -12, -190],
    [-180, -26, -194, -160, -12, -190],
    [-312, -26, 190, -292, -12, 194],
    [-268, -26, 190, -248, -12, 194],
    [-224, -26, 190, -204, -12, 194],
    [-180, -26, 190, -160, -12, 194],
    // 中央加工棟の採光窓（4個）
    [-86, -32, -194, -64, -18, -190],
    [-18, -32, -194, 4, -18, -190],
    [-86, -32, 190, -64, -18, 194],
    [-18, -32, 190, 4, -18, 194],
    // 組立ライン門型ガントリーの区画標識板（6個）
    [-312, 56, -104, -296, 64, -86],
    [-108, 56, -104, -92, 64, -86],
    [286, 56, -104, 302, 64, -86],
    [-312, 56, 86, -296, 64, 104],
    [-108, 56, 86, -92, 64, 104],
    [286, 56, 86, 302, 64, 104],
    // 高い塔の頂部縁取り・標識（6個）
    [178, 100, -180, 194, 106, -164],
    [200, 100, -162, 216, 106, -146],
    [182, 84, 148, 196, 90, 162],
    [198, 84, 166, 212, 90, 180],
    [186, 74, -10, 208, 80, 10],
    [-230, 74, -10, -206, 80, 10],
  ];
  for (let i = 0; i < foundryMarkers.length; i++) {
    const m = foundryMarkers[i];
    tryAddBox(group, boxes, m[0], m[1], m[2], m[3], m[4], m[5], mats[4]);
  }

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -700],
  };
}

export function buildStructure(name) {
  switch (name) {
    case 'ruin_outpost':
      return buildRuinOutpost();
    case 'ruin_mine':
      return buildRuinMine();
    case 'ruin_foundry':
      return buildRuinFoundry();
    default:
      throw new Error(`Unknown structure name: ${name}`);
  }
}