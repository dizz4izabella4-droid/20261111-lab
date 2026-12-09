import * as THREE from 'three';

export const STRUCTURE_NAMES = ['rock_slab', 'rock_canyon', 'rock_tunnel'];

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

// x=0, y=0 のZ軸ラインからAABBまでの最短距離
function distanceToCenterLine(box) {
  const dx = Math.max(0, Math.max(box[0], -box[3]));
  const dy = Math.max(0, Math.max(box[1], -box[4]));
  return Math.hypot(dx, dy);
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

// 着陸面の上空（外側 clearDist m まで）の保護空間AABBを返す
function padClearanceBox(pd, clearDist = 66, margin = 4) {
  const ax = pd.n.findIndex((v) => Math.abs(v) === 1);
  const s = pd.n[ax];
  const [ua, va] = [0, 1, 2].filter((k) => k !== ax);
  const b = [0, 0, 0, 0, 0, 0];
  b[ua] = pd.c[ua] - pd.w * 0.5 - margin;
  b[ua + 3] = pd.c[ua] + pd.w * 0.5 + margin;
  b[va] = pd.c[va] - pd.d * 0.5 - margin;
  b[va + 3] = pd.c[va] + pd.d * 0.5 + margin;
  if (s > 0) {
    b[ax] = pd.c[ax];
    b[ax + 3] = pd.c[ax] + clearDist;
  } else {
    b[ax] = pd.c[ax] - clearDist;
    b[ax + 3] = pd.c[ax];
  }
  return b;
}

function intersectsAnyClearance(cand, clearanceBoxes) {
  for (let i = 0; i < clearanceBoxes.length; i++) {
    if (boxesOverlap(cand, clearanceBoxes[i])) return true;
  }
  return false;
}

// 岩用の暗め3色（GRAY_PALETTE[0]〜[2]）＋わずかな明暗アクセント用
function createRockMaterials() {
  return [
    createStandardMaterial(GRAY_PALETTE[0], 0.92, 0.06),
    createStandardMaterial(GRAY_PALETTE[1], 0.88, 0.08),
    createStandardMaterial(GRAY_PALETTE[2], 0.84, 0.1),
  ];
}

// 4-1. rock_slab（平たい巨岩） 横700〜900m × 高さ200〜300m × 奥行き500〜700m、シード 7101
function buildRockSlab() {
  const group = new THREE.Group();
  group.name = 'rock_slab';
  const boxes = [];
  const rand = mulberry32(7101);
  const mats = createRockMaterials();
  const pickMat = () => mats[Math.floor(rand() * mats.length)];

  // 通り道 (x=0, y=0) は岩の下をくぐる（下面 y=52 で 52m >= 40m）
  // 1. 大きな芯の箱（600 × 140 × 420m）
  addAxisAlignedBox(group, boxes, -300, 74, -210, 300, 214, 210, mats[0]);

  // 2. 下面の広い着陸プレート（340 × 22 × 280m、下面 y=52）
  addAxisAlignedBox(group, boxes, -170, 52, -140, 170, 74, 140, mats[1]);
  // 下面の周辺段差（着陸プレートの周囲、y>=58）
  addAxisAlignedBox(group, boxes, -284, 58, -190, -170, 74, 190, mats[0]);
  addAxisAlignedBox(group, boxes, 170, 58, -190, 284, 74, 190, mats[2]);
  addAxisAlignedBox(group, boxes, -170, 60, 140, 170, 74, 196, mats[0]);
  addAxisAlignedBox(group, boxes, -170, 60, -196, 170, 74, -140, mats[1]);

  // 3. 上面の広い着陸台地 2面（y=250 と y=240）
  addAxisAlignedBox(group, boxes, -170, 214, -120, 70, 250, 100, mats[1]);
  addAxisAlignedBox(group, boxes, 90, 214, -100, 270, 240, 80, mats[2]);
  // 2つの台地の間の低い岩段
  addAxisAlignedBox(group, boxes, 70, 214, -100, 90, 232, 80, mats[0]);

  // 上面外周の岩尾根・段々（着陸面の範囲外のみ）
  addAxisAlignedBox(group, boxes, -288, 214, -184, -170, 264, 174, mats[0]);
  addAxisAlignedBox(group, boxes, -264, 264, -110, -184, 294, 76, mats[1]);
  addAxisAlignedBox(group, boxes, -170, 214, 100, 266, 256, 196, mats[2]);
  addAxisAlignedBox(group, boxes, -126, 256, 120, 64, 286, 180, mats[0]);
  addAxisAlignedBox(group, boxes, 110, 256, 124, 224, 280, 182, mats[1]);
  addAxisAlignedBox(group, boxes, -170, 214, -196, 266, 252, -120, mats[0]);
  addAxisAlignedBox(group, boxes, -118, 252, -182, 42, 280, -134, mats[1]);
  addAxisAlignedBox(group, boxes, 94, 252, -178, 220, 274, -132, mats[2]);

  // 4. 側面（+X / -X / +Z / -Z）の段々の崖
  // +X 側：中央に横向き着陸面（x=356）、前後に張り出す段々崖
  addAxisAlignedBox(group, boxes, 300, 90, -130, 356, 206, 110, mats[1]);
  addAxisAlignedBox(group, boxes, 300, 82, 110, 386, 196, 198, mats[0]);
  addAxisAlignedBox(group, boxes, 386, 98, 126, 414, 172, 184, mats[2]);
  addAxisAlignedBox(group, boxes, 300, 84, -198, 382, 192, -130, mats[2]);
  addAxisAlignedBox(group, boxes, 382, 100, -186, 408, 166, -142, mats[0]);
  addAxisAlignedBox(group, boxes, 300, 206, -110, 332, 232, 90, mats[0]);

  // -X 側：中央に横向き着陸面（x=-356）、前後に張り出す段々崖
  addAxisAlignedBox(group, boxes, -356, 92, -110, -300, 208, 130, mats[2]);
  addAxisAlignedBox(group, boxes, -388, 84, 130, -300, 194, 198, mats[1]);
  addAxisAlignedBox(group, boxes, -412, 98, 144, -388, 168, 188, mats[0]);
  addAxisAlignedBox(group, boxes, -384, 82, -198, -300, 198, -110, mats[0]);
  addAxisAlignedBox(group, boxes, -410, 96, -184, -384, 164, -128, mats[1]);
  addAxisAlignedBox(group, boxes, -334, 208, -96, -300, 236, 104, mats[1]);

  // +Z 側：段々の崖（z=210 -> 262 -> 296）
  addAxisAlignedBox(group, boxes, -276, 86, 210, -90, 202, 260, mats[0]);
  addAxisAlignedBox(group, boxes, -90, 80, 210, 110, 210, 266, mats[1]);
  addAxisAlignedBox(group, boxes, 110, 88, 210, 276, 198, 258, mats[2]);
  addAxisAlignedBox(group, boxes, -220, 104, 260, -110, 180, 294, mats[2]);
  addAxisAlignedBox(group, boxes, -64, 96, 266, 84, 188, 300, mats[0]);
  addAxisAlignedBox(group, boxes, 124, 106, 258, 236, 178, 292, mats[1]);

  // -Z 側：段々の崖（z=-210 -> -264 -> -298）
  addAxisAlignedBox(group, boxes, -274, 86, -258, -86, 200, -210, mats[2]);
  addAxisAlignedBox(group, boxes, -86, 82, -264, 106, 208, -210, mats[0]);
  addAxisAlignedBox(group, boxes, 106, 88, -256, 274, 198, -210, mats[1]);
  addAxisAlignedBox(group, boxes, -218, 104, -292, -108, 176, -258, mats[1]);
  addAxisAlignedBox(group, boxes, -62, 98, -298, 78, 186, -264, mats[2]);
  addAxisAlignedBox(group, boxes, 126, 106, -290, 234, 174, -256, mats[0]);

  // 着陸面リスト（5面：+Y x2, -Y x1, +X x1, -X x1）
  const pads = [
    { c: [-50, 250, -10], n: [0, 1, 0], w: 180, d: 180 },
    { c: [180, 240, -10], n: [0, 1, 0], w: 140, d: 140 },
    { c: [0, 52, 0], n: [0, -1, 0], w: 200, d: 180 },
    { c: [356, 148, -10], n: [1, 0, 0], w: 100, d: 180 },
    { c: [-356, 150, 10], n: [-1, 0, 0], w: 100, d: 180 },
  ];
  const clearanceBoxes = pads.map((pd) => padClearanceBox(pd, 68, 6));

  // 周囲にばらまくこぶ・欠けた岩（20〜60m角、InstancedMesh でまとめる）
  const placed = boxes.map((e) => e.b);
  const boulderSpecs = [
    { size: [54, 34, 48], count: 10, mat: mats[0] },
    { size: [42, 28, 38], count: 14, mat: mats[1] },
    { size: [32, 24, 32], count: 18, mat: mats[2] },
    { size: [22, 20, 24], count: 22, mat: mats[0] },
  ];

  for (let s = 0; s < boulderSpecs.length; s++) {
    const { size, count, mat } = boulderSpecs[s];
    const [sx, sy, sz] = size;
    const hx = sx * 0.5;
    const hy = sy * 0.5;
    const hz = sz * 0.5;
    const centers = [];

    for (let i = 0; i < count; i++) {
      for (let attempt = 0; attempt < 240; attempt++) {
        const cx = Math.round((rand() * 2 - 1) * (425 - hx));
        const cy = Math.round(52 + hy + rand() * (294 - 52 - sy));
        const cz = Math.round((rand() * 2 - 1) * (315 - hz));
        const cand = [cx - hx, cy - hy, cz - hz, cx + hx, cy + hy, cz + hz];

        if (distanceToCenterLine(cand) < 46) continue;
        if (intersectsAnyClearance(cand, clearanceBoxes)) continue;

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

  // 側面（±Z）の小こぶを接するように追加してごつごつ感を強調
  const sideBumpCenters = [];
  for (let i = 0; i < 16; i++) {
    const zSign = i % 2 === 0 ? 1 : -1;
    const bx = Math.round(-250 + (i * 33) % 500);
    const by = Math.round(115 + rand() * 55);
    const bz = zSign > 0 ? 270 : -270;
    const cand = [bx - 12, by - 12, bz - 10, bx + 12, by + 12, bz + 10];
    if (distanceToCenterLine(cand) < 46) continue;
    if (intersectsAnyClearance(cand, clearanceBoxes)) continue;
    let overlap = false;
    for (let j = 0; j < placed.length; j++) {
      if (boxesOverlap(cand, placed[j])) {
        overlap = true;
        break;
      }
    }
    if (!overlap) {
      sideBumpCenters.push([bx, by, bz]);
      placed.push(cand);
    }
  }
  addAxisAlignedInstancedBoxes(group, boxes, sideBumpCenters, [24, 24, 20], pickMat());

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -460],
    pads,
  };
}

// 4-2. rock_canyon（割れ目の巨岩） 横600〜800m × 高さ400〜500m × 奥行き900〜1,100m、シード 7201
function buildRockCanyon() {
  const group = new THREE.Group();
  group.name = 'rock_canyon';
  const boxes = [];
  const rand = mulberry32(7201);
  const mats = createRockMaterials();

  // 1. 2つの巨大な芯（西側 x∈[-290,-64]、東側 x∈[64,290]、間の基準谷幅 128m）
  addAxisAlignedBox(group, boxes, -290, -165, -420, -64, 165, 420, mats[0]);
  addAxisAlignedBox(group, boxes, 64, -165, -420, 290, 165, 420, mats[1]);

  // 2. 谷の上をまたぐ細い岩の橋 2本（厚み24×28m、橋の下は大きく開いている）
  // 通り道 (x=0, y=0) から y=124m 以上離れる
  addAxisAlignedBox(group, boxes, -64, 124, -196, 64, 148, -168, mats[2]);
  addAxisAlignedBox(group, boxes, -64, 134, 168, 64, 158, 194, mats[0]);

  // 3. 谷の両側の壁を段々・でこぼこにする（谷幅 88〜128m を維持、通り道から 44m 以上）
  // 西側谷壁の着陸面用ベイ（y∈[-55,55], z∈[-70,70]）と橋の前後には出っ張りを置かない
  const zBands = [-420, -350, -280, -210, -140, -70, 0, 70, 140, 210, 280, 350, 420];
  const yBands = [-165, -105, -55, 55, 105, 165];
  const ledgeBuckets = new Map();

  function queueLedge(size, center, matIdx) {
    const key = `${size[0]},${size[1]},${size[2]}:${matIdx}`;
    if (!ledgeBuckets.has(key)) {
      ledgeBuckets.set(key, { size, matIdx, centers: [] });
    }
    ledgeBuckets.get(key).centers.push(center);
  }

  for (let zi = 0; zi < zBands.length - 1; zi++) {
    const z0 = zBands[zi];
    const z1 = zBands[zi + 1];
    const cz = (z0 + z1) * 0.5;
    const sz = z1 - z0; // 70m

    for (let yi = 0; yi < yBands.length - 1; yi++) {
      const y0 = yBands[yi];
      const y1 = yBands[yi + 1];
      const cy = (y0 + y1) * 0.5;
      const sy = y1 - y0;

      // 橋と重なるセル（y1 > 120 かつ z帯が [-210,-140] または [140,210]）は避ける
      const hitsBridge =
        y1 > 120 && ((z0 < -168 && z1 > -196) || (z0 < 194 && z1 > 168));
      if (hitsBridge) continue;

      // 西側谷壁（x = -64 から +X 方向へ厚み 14 or 20m）
      const inWestPadBay = y0 >= -55 && y1 <= 55 && z0 >= -70 && z1 <= 70;
      if (!inWestPadBay) {
        const r = rand();
        const thick = r < 0.32 ? 0 : r < 0.68 ? 14 : 20;
        if (thick > 0) {
          const matIdx = Math.floor(rand() * 3);
          queueLedge([thick, sy, sz], [-64 + thick * 0.5, cy, cz], matIdx);
        }
      }

      // 東側谷壁（x = +64 から -X 方向へ厚み 14 or 20m）
      const rE = rand();
      const thickE = rE < 0.32 ? 0 : rE < 0.68 ? 14 : 20;
      if (thickE > 0) {
        const matIdxE = Math.floor(rand() * 3);
        queueLedge([thickE, sy, sz], [64 - thickE * 0.5, cy, cz], matIdxE);
      }
    }
  }

  for (const bucket of ledgeBuckets.values()) {
    addAxisAlignedInstancedBoxes(
      group,
      boxes,
      bucket.centers,
      bucket.size,
      mats[bucket.matIdx],
    );
  }

  // 4. 上面（y >= 165）の着陸台地と岩峰
  // 西側上面の着陸台地（y=196）
  addAxisAlignedBox(group, boxes, -260, 165, -220, -90, 196, -20, mats[1]);
  // 東側上面の着陸台地（y=200）
  addAxisAlignedBox(group, boxes, 90, 165, 20, 260, 200, 220, mats[2]);

  // 上面の周辺岩峰（着陸面の範囲外、最大 y=228）
  addAxisAlignedBox(group, boxes, -276, 165, 10, -82, 206, 380, mats[0]);
  addAxisAlignedBox(group, boxes, -240, 206, 60, -116, 228, 280, mats[2]);
  addAxisAlignedBox(group, boxes, -272, 165, -390, -86, 202, -236, mats[2]);
  addAxisAlignedBox(group, boxes, 82, 165, -384, 276, 208, -10, mats[0]);
  addAxisAlignedBox(group, boxes, 118, 208, -290, 242, 226, -70, mats[1]);
  addAxisAlignedBox(group, boxes, 86, 165, 236, 272, 204, 390, mats[1]);

  // 5. 下面（y <= -165）の着陸台地と岩峰（最小 y=-226）
  addAxisAlignedBox(group, boxes, -260, -196, -40, -90, -165, 160, mats[2]);
  addAxisAlignedBox(group, boxes, -274, -210, -370, -86, -165, -60, mats[0]);
  addAxisAlignedBox(group, boxes, -236, -226, -280, -118, -210, -110, mats[1]);
  addAxisAlignedBox(group, boxes, -270, -206, 180, -90, -165, 380, mats[1]);
  addAxisAlignedBox(group, boxes, 84, -208, -360, 272, -165, 40, mats[1]);
  addAxisAlignedBox(group, boxes, 118, -224, -240, 238, -208, -40, mats[0]);
  addAxisAlignedBox(group, boxes, 88, -204, 40, 270, -165, 370, mats[2]);

  // 6. 外側側面（+X / -X / +Z / -Z）の段々崖
  // 東側外面の着陸面スラブ（x=342）
  addAxisAlignedBox(group, boxes, 290, -70, -170, 342, 70, 10, mats[1]);
  // 東側外面の前後段々（x -> 362）
  addAxisAlignedBox(group, boxes, 290, -140, -380, 346, 140, -170, mats[0]);
  addAxisAlignedBox(group, boxes, 346, -90, -330, 366, 94, -200, mats[2]);
  addAxisAlignedBox(group, boxes, 290, -142, 10, 348, 138, 380, mats[2]);
  addAxisAlignedBox(group, boxes, 348, -96, 80, 368, 92, 310, mats[0]);

  // 西側外面の段々（x -> -364）
  addAxisAlignedBox(group, boxes, -346, -138, -370, -290, 136, -60, mats[1]);
  addAxisAlignedBox(group, boxes, -366, -86, -310, -346, 90, -110, mats[0]);
  addAxisAlignedBox(group, boxes, -348, -140, -60, -290, 142, 370, mats[2]);
  addAxisAlignedBox(group, boxes, -364, -92, 30, -348, 96, 290, mats[1]);

  // ±Z 端の段々崖（z -> ±496、奥行き 992m）
  addAxisAlignedBox(group, boxes, -274, -136, -468, -74, 138, -420, mats[1]);
  addAxisAlignedBox(group, boxes, -236, -96, -496, -104, 98, -468, mats[0]);
  addAxisAlignedBox(group, boxes, 74, -138, -468, 274, 134, -420, mats[2]);
  addAxisAlignedBox(group, boxes, 102, -94, -496, 234, 96, -468, mats[1]);

  addAxisAlignedBox(group, boxes, -274, -134, 420, -74, 136, 468, mats[2]);
  addAxisAlignedBox(group, boxes, -232, -96, 468, -102, 94, 496, mats[1]);
  addAxisAlignedBox(group, boxes, 74, -136, 420, 274, 138, 468, mats[0]);
  addAxisAlignedBox(group, boxes, 104, -92, 468, 238, 98, 496, mats[2]);

  // 着陸面リスト（5面：+Y x2, -Y x1, +X外面 x1, +X谷壁 x1）
  const pads = [
    { c: [-175, 196, -120], n: [0, 1, 0], w: 140, d: 160 },
    { c: [175, 200, 120], n: [0, 1, 0], w: 140, d: 160 },
    { c: [-175, -196, 60], n: [0, -1, 0], w: 140, d: 160 },
    { c: [342, 0, -80], n: [1, 0, 0], w: 110, d: 150 },
    { c: [-64, 0, 0], n: [1, 0, 0], w: 90, d: 110 },
  ];
  const clearanceBoxes = pads.map((pd) => padClearanceBox(pd, 68, 6));

  // 外周に浮遊する欠けた岩塊（谷の内側と着陸面上空は避ける）
  const placed = boxes.map((e) => e.b);
  const debrisSpecs = [
    { size: [36, 28, 34], count: 10, mat: mats[0] },
    { size: [24, 22, 24], count: 14, mat: mats[2] },
  ];
  for (let s = 0; s < debrisSpecs.length; s++) {
    const { size, count, mat } = debrisSpecs[s];
    const [sx, sy, sz] = size;
    const hx = sx * 0.5;
    const hy = sy * 0.5;
    const hz = sz * 0.5;
    const centers = [];

    for (let i = 0; i < count; i++) {
      for (let attempt = 0; attempt < 200; attempt++) {
        const side = rand() < 0.5 ? -1 : 1;
        const cx = Math.round(side * (95 + rand() * (375 - 95 - hx)));
        const cy = Math.round((rand() * 2 - 1) * (220 - hy));
        const cz = Math.round((rand() * 2 - 1) * (490 - hz));
        const cand = [cx - hx, cy - hy, cz - hz, cx + hx, cy + hy, cz + hz];

        if (distanceToCenterLine(cand) < 50) continue;
        if (intersectsAnyClearance(cand, clearanceBoxes)) continue;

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

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -680],
    pads,
  };
}

// 4-3. rock_tunnel（トンネルの巨岩） 横500〜700m × 高さ500〜700m × 奥行き600〜800m、シード 7301
function buildRockTunnel() {
  const group = new THREE.Group();
  group.name = 'rock_tunnel';
  const boxes = [];
  const rand = mulberry32(7301);
  const mats = createRockMaterials();

  // 1. Z方向7スライスで丸っこい岩体と、途中で少しずつずれる貫通トンネル（断面102〜108m角）を構成
  // 各スライスの内壁は x0<=-46, x1>=46, y0<=-46, y1>=46 なので、通り道(0,0)から常に46m以上
  const slices = [
    { z0: -310, z1: -230, out: 170, tx0: -54, tx1: 54, ty0: -52, ty1: 54 },
    { z0: -230, z1: -140, out: 210, tx0: -58, tx1: 46, ty0: -48, ty1: 56 },
    { z0: -140, z1: -50, out: 240, tx0: -48, tx1: 56, ty0: -56, ty1: 46 },
    { z0: -50, z1: 50, out: 240, tx0: -52, tx1: 52, ty0: -52, ty1: 52 },
    { z0: 50, z1: 140, out: 240, tx0: -56, tx1: 46, ty0: -46, ty1: 58 },
    { z0: 140, z1: 230, out: 210, tx0: -46, tx1: 58, ty0: -54, ty1: 48 },
    { z0: 230, z1: 310, out: 170, tx0: -54, tx1: 54, ty0: -54, ty1: 52 },
  ];

  const cornerRibCenters = [];

  for (let i = 0; i < slices.length; i++) {
    const { z0, z1, out, tx0, tx1, ty0, ty1 } = slices[i];
    const mTop = mats[i % 3];
    const mBot = mats[(i + 1) % 3];
    const mLeft = mats[(i + 2) % 3];
    const mRight = mats[(i + 1) % 3];

    // 上・下・左・右の4箱で重なりなくリングを構成
    addAxisAlignedBox(group, boxes, -out, ty1, z0, out, out, z1, mTop);
    addAxisAlignedBox(group, boxes, -out, -out, z0, out, ty0, z1, mBot);
    addAxisAlignedBox(group, boxes, -out, ty0, z0, tx0, ty1, z1, mLeft);
    addAxisAlignedBox(group, boxes, tx1, ty0, z0, out, ty1, z1, mRight);

    // トンネル内壁の四隅に段々リブ（14×14×56m）を配置して四角い筒にしない
    // 中心(0,0)からの最短距離は hypot(46-14, 46-14) = hypot(32, 32) ≈ 45.2m >= 40m
    const cz = (z0 + z1) * 0.5;
    const ribSize = 14;
    const halfRib = ribSize * 0.5;
    const corners = [
      [tx0 + halfRib, ty0 + halfRib, cz],
      [tx1 - halfRib, ty0 + halfRib, cz],
      [tx0 + halfRib, ty1 - halfRib, cz],
      [tx1 - halfRib, ty1 - halfRib, cz],
    ];
    for (let c = 0; c < corners.length; c++) {
      if (rand() > 0.15) {
        cornerRibCenters.push(corners[c]);
      }
    }
  }
  addAxisAlignedInstancedBoxes(group, boxes, cornerRibCenters, [14, 14, 56], mats[0]);

  // 2. 外側4面の着陸キャップ（1枚の大きな箱で平らな着陸面を確保）
  // +Y 上面キャップ（y=280）
  addAxisAlignedBox(group, boxes, -110, 240, -110, 110, 280, 110, mats[1]);
  // -Y 下面キャップ（y=-280）
  addAxisAlignedBox(group, boxes, -110, -280, -110, 110, -240, 110, mats[2]);
  // +X 東面キャップ（x=280）
  addAxisAlignedBox(group, boxes, 240, -100, -100, 280, 100, 100, mats[2]);
  // -X 西面キャップ（x=-280）
  addAxisAlignedBox(group, boxes, -280, -100, -100, -240, 100, 100, mats[1]);

  // 3. 丸みを出す外周の段々肩ブロック（着陸面とその上空60mを完全に避ける）
  // 中央帯 z∈[-140, 140] の4隅の肩（着陸キャップ ±110 / ±100 の外側）
  const shoulderPairs = [
    // +Y面の左右（x∈[-220,-120] と [120,220]）
    [-216, 240, -120, -120, 266, 120, 0],
    [120, 240, -120, 216, 266, 120, 2],
    // -Y面の左右
    [-216, -266, -120, -120, -240, 120, 1],
    [120, -266, -120, 216, -240, 120, 0],
    // +X面の上下（y∈[112,216] と [-216,-112]）
    [240, 112, -120, 266, 216, 120, 0],
    [240, -216, -120, 266, -112, 120, 1],
    // -X面の上下
    [-266, 112, -120, -240, 216, 120, 2],
    [-266, -216, -120, -240, -112, 120, 0],
  ];
  for (let i = 0; i < shoulderPairs.length; i++) {
    const [x0, y0, z0, x1, y1, z1, m] = shoulderPairs[i];
    addAxisAlignedBox(group, boxes, x0, y0, z0, x1, y1, z1, mats[m]);
  }

  // スライス1・5（z∈[-230,-140], [140,230]）の外周段々（±210 -> ±238）
  const midBandZ = [
    [-226, -144],
    [144, 226],
  ];
  for (let b = 0; b < midBandZ.length; b++) {
    const [z0, z1] = midBandZ[b];
    addAxisAlignedBox(group, boxes, -170, 210, z0, 170, 238, z1, mats[b % 3]);
    addAxisAlignedBox(group, boxes, -170, -238, z0, 170, -210, z1, mats[(b + 1) % 3]);
    addAxisAlignedBox(group, boxes, 210, -170, z0, 238, 170, z1, mats[(b + 2) % 3]);
    addAxisAlignedBox(group, boxes, -238, -170, z0, -210, 170, z1, mats[b % 3]);
  }

  // 4. トンネル出入口（z = -310 と z = +310）の周りをこぶで縁取る（InstancedMesh）
  // 開口 [-56..56] × [-56..56] の外周にリング状に配置し、奥行きを ~704m に
  const rimLargeCenters = [];
  const rimSmallCenters = [];
  const rimAngles = 12;
  for (const zSign of [-1, 1]) {
    const zBase = zSign > 0 ? 310 : -310;
    for (let k = 0; k < rimAngles; k++) {
      const ang = (k / rimAngles) * Math.PI * 2;
      const radius = 104 + (k % 2) * 18;
      const rx = Math.round(Math.cos(ang) * radius);
      const ry = Math.round(Math.sin(ang) * radius);
      // 大こぶ（36×36×42m）と小こぶ（28×28×30m）を交互に配置
      const isLarge = k % 2 === 0;
      const hz = isLarge ? 21 : 15;
      const cx = rx;
      const cy = ry;
      const cz = zBase + zSign * hz;
      const hx = isLarge ? 18 : 14;
      const hy = isLarge ? 18 : 14;
      const cand = [cx - hx, cy - hy, cz - hz, cx + hx, cy + hy, cz + hz];

      if (distanceToCenterLine(cand) < 52) continue;
      // 既存の箱と重ならない場合のみ追加
      let overlap = false;
      for (let j = 0; j < boxes.length; j++) {
        if (boxesOverlap(cand, boxes[j].b)) {
          overlap = true;
          break;
        }
      }
      if (!overlap) {
        if (isLarge) rimLargeCenters.push([cx, cy, cz]);
        else rimSmallCenters.push([cx, cy, cz]);
      }
    }
  }
  addAxisAlignedInstancedBoxes(group, boxes, rimLargeCenters, [36, 36, 42], mats[0]);
  addAxisAlignedInstancedBoxes(group, boxes, rimSmallCenters, [28, 28, 30], mats[2]);

  // 着陸面リスト（4面：+Y, -Y, +X, -X）
  const pads = [
    { c: [0, 280, 0], n: [0, 1, 0], w: 160, d: 160 },
    { c: [0, -280, 0], n: [0, -1, 0], w: 160, d: 160 },
    { c: [280, 0, 0], n: [1, 0, 0], w: 140, d: 140 },
    { c: [-280, 0, 0], n: [-1, 0, 0], w: 140, d: 140 },
  ];
  const clearanceBoxes = pads.map((pd) => padClearanceBox(pd, 68, 6));

  // 周囲の欠けた岩塊（斜め外周、着陸面上空とトンネル通り道を避ける）
  const placed = boxes.map((e) => e.b);
  const floatSpecs = [
    { size: [34, 30, 32], count: 10, mat: mats[1] },
    { size: [22, 22, 22], count: 14, mat: mats[0] },
  ];
  for (let s = 0; s < floatSpecs.length; s++) {
    const { size, count, mat } = floatSpecs[s];
    const [sx, sy, sz] = size;
    const hx = sx * 0.5;
    const hy = sy * 0.5;
    const hz = sz * 0.5;
    const centers = [];

    for (let i = 0; i < count; i++) {
      for (let attempt = 0; attempt < 220; attempt++) {
        const cx = Math.round((rand() * 2 - 1) * (305 - hx));
        const cy = Math.round((rand() * 2 - 1) * (305 - hy));
        const cz = Math.round((rand() * 2 - 1) * (340 - hz));
        const cand = [cx - hx, cy - hy, cz - hz, cx + hx, cy + hy, cz + hz];

        if (distanceToCenterLine(cand) < 60) continue;
        if (intersectsAnyClearance(cand, clearanceBoxes)) continue;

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

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -520],
    pads,
  };
}

export function buildStructure(name) {
  switch (name) {
    case 'rock_slab':
      return buildRockSlab();
    case 'rock_canyon':
      return buildRockCanyon();
    case 'rock_tunnel':
      return buildRockTunnel();
    default:
      throw new Error(`Unknown structure name: ${name}`);
  }
}