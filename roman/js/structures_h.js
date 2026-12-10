import * as THREE from 'three';

export const STRUCTURE_NAMES = [
  'pl_core',
  'pl_city',
  'pl_trench',
  'pl_port',
  'pl_spires',
  'pl_array',
  'tgt_relay',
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

// 灰色系パレット（#6b7280〜#d1d5db）の5色のみ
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

function createPaletteMaterials() {
  return [
    createStandardMaterial(GRAY_PALETTE[0], 0.9, 0.08),
    createStandardMaterial(GRAY_PALETTE[1], 0.88, 0.08),
    createStandardMaterial(GRAY_PALETTE[2], 0.86, 0.1),
    createStandardMaterial(GRAY_PALETTE[3], 0.84, 0.1),
    createStandardMaterial(GRAY_PALETTE[4], 0.8, 0.12),
  ];
}

// 4-1. pl_core（本体） シード 8101
// 一辺 2,000m（±1000）の立方体の12辺・8角を3段（1段80m）で削った中実構造
// 6面の平らな部分は各 1,520m 角（±760）。街区のない -X 面のみ 14〜20m の低いパネル起伏を配置
function buildPlCore() {
  const group = new THREE.Group();
  group.name = 'pl_core';
  const boxes = [];
  const rand = mulberry32(8101);
  const allMats = createPaletteMaterials();
  // 本体は中くらいの3色（GRAY_PALETTE[1]〜[3]）を使用
  const coreMats = [allMats[1], allMats[2], allMats[3]];

  const cuts = [-1000, -920, -840, -760, 760, 840, 920, 1000];
  const buckets = new Map();

  function queueBox(x0, y0, z0, x1, y1, z1, matIdx) {
    const sx = x1 - x0;
    const sy = y1 - y0;
    const sz = z1 - z0;
    const key = `${sx},${sy},${sz}:${matIdx}`;
    if (!buckets.has(key)) {
      buckets.set(key, { size: [sx, sy, sz], matIdx, centers: [] });
    }
    buckets.get(key).centers.push([(x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5]);
  }

  for (let ix = 0; ix < 7; ix++) {
    const dx = Math.abs(ix - 3);
    for (let iy = 0; iy < 7; iy++) {
      const dy = Math.abs(iy - 3);
      for (let iz = 0; iz < 7; iz++) {
        const dz = Math.abs(iz - 3);
        const depth = dx + dy + dz;
        if (depth > 3) continue;

        const x0 = cuts[ix];
        const x1 = cuts[ix + 1];
        const y0 = cuts[iy];
        const y1 = cuts[iy + 1];
        const z0 = cuts[iz];
        const z1 = cuts[iz + 1];

        // -X面の最外層（ix=0, iy=3, iz=3）は街区が載らないため、低いパネル起伏（14〜20m）を付ける
        if (ix === 0 && iy === 3 && iz === 3) {
          // ベース層 x∈[-980, -920]（厚み60m）
          addAxisAlignedBox(group, boxes, -980, y0, z0, -920, y1, z1, coreMats[0]);
          // 4x4 パネル起伏（x=-980 から -994〜-1000、厚み14〜20m）
          const step = 380; // 1520 / 4
          for (let py = 0; py < 4; py++) {
            for (let pz = 0; pz < 4; pz++) {
              const r = rand();
              const thick = r < 0.35 ? 14 : r < 0.7 ? 18 : 20;
              const py0 = -760 + py * step + 12;
              const py1 = -760 + (py + 1) * step - 12;
              const pz0 = -760 + pz * step + 12;
              const pz1 = -760 + (pz + 1) * step - 12;
              const mIdx = (py + pz) % 3;
              queueBox(-980 - thick, py0, pz0, -980, py1, pz1, mIdx);
            }
          }
          continue;
        }

        // 面ごと・段ごとに色を変える
        let matIdx = 1;
        if (depth === 0) {
          matIdx = 0;
        } else if (dx > 0 && dy === 0 && dz === 0) {
          matIdx = (ix > 3 ? 2 : 0 + dx) % 3;
        } else if (dy > 0 && dx === 0 && dz === 0) {
          matIdx = (iy > 3 ? 1 : 2 + dy) % 3;
        } else if (dz > 0 && dx === 0 && dy === 0) {
          matIdx = (iz > 3 ? 0 : 1 + dz) % 3;
        } else {
          matIdx = (depth + (ix > 3 ? 1 : 0) + (iy > 3 ? 1 : 0)) % 3;
        }

        queueBox(x0, y0, z0, x1, y1, z1, matIdx);
      }
    }
  }

  for (const b of buckets.values()) {
    if (b.centers.length === 1) {
      const [cx, cy, cz] = b.centers[0];
      const [sx, sy, sz] = b.size;
      addAxisAlignedBox(
        group,
        boxes,
        cx - sx * 0.5,
        cy - sy * 0.5,
        cz - sz * 0.5,
        cx + sx * 0.5,
        cy + sy * 0.5,
        cz + sz * 0.5,
        coreMats[b.matIdx],
      );
    } else {
      addAxisAlignedInstancedBoxes(group, boxes, b.centers, b.size, coreMats[b.matIdx]);
    }
  }

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -1800],
  };
}

// 4-2. pl_city（上の面の街） シード 8201
// 本体上面 y=1000、x,z∈[-700,+700]。200mおきの格子通り（幅64m）を挟んで高さ60〜320mのビル群
// 中央 x,z∈[-68,+68]（[-120,+120]内）に高さ400mの最高塔、空中の渡り廊下8本（高さ156〜236m）
function buildPlCity() {
  const group = new THREE.Group();
  group.name = 'pl_city';
  const boxes = [];
  const rand = mulberry32(8201);
  const mats = createPaletteMaterials();
  const baseY = 1000;

  // 通り中心: -500, -300, -100, +100, +300, +500（各幅64m、半幅32m）
  // 街区ブロック（7x7 = 49区画）
  const blocks = [
    [-700, -532],
    [-468, -332],
    [-268, -132],
    [-68, 68],
    [132, 268],
    [332, 468],
    [532, 700],
  ];

  // 空中の渡り廊下 8本（太さ16x16m、高さ156〜236m、下は156m以上空き）
  const bridges = [
    // X方向（Z通りをまたぐ）
    { axis: 'x', a: [1, 2], b: [2, 2], c: -200, y0: 1160, thick: 16 },
    { axis: 'x', a: [4, 2], b: [5, 2], c: -200, y0: 1190, thick: 16 },
    { axis: 'x', a: [1, 4], b: [2, 4], c: 200, y0: 1210, thick: 16 },
    { axis: 'x', a: [4, 4], b: [5, 4], c: 200, y0: 1170, thick: 16 },
    // Z方向（X通りをまたぐ）
    { axis: 'z', a: [2, 1], b: [2, 2], c: -200, y0: 1180, thick: 16 },
    { axis: 'z', a: [4, 1], b: [4, 2], c: 200, y0: 1220, thick: 16 },
    { axis: 'z', a: [2, 4], b: [2, 5], c: -200, y0: 1156, thick: 16 },
    { axis: 'z', a: [4, 4], b: [4, 5], c: 200, y0: 1200, thick: 16 },
  ];

  const bridgeAnchorBlocks = new Set();
  for (let i = 0; i < bridges.length; i++) {
    const br = bridges[i];
    bridgeAnchorBlocks.add(`${br.a[0]},${br.a[1]}`);
    bridgeAnchorBlocks.add(`${br.b[0]},${br.b[1]}`);
  }

  // 1. 中央の最高塔（x,z∈[-68,+68]、高さ400m -> y=1000..1400）
  addAxisAlignedBox(group, boxes, -52, baseY, -52, 52, baseY + 120, 52, mats[1]);
  addAxisAlignedBox(group, boxes, -40, baseY + 120, -40, 40, baseY + 260, 40, mats[2]);
  addAxisAlignedBox(group, boxes, -28, baseY + 260, -28, 28, baseY + 350, 28, mats[3]);
  addAxisAlignedBox(group, boxes, -16, baseY + 350, -16, 16, baseY + 400, 16, mats[4]);
  // 最高塔の四隅控え柱（InstancedMesh、各16x80x16m）
  const buttressCenters = [
    [-60, baseY + 40, -60],
    [60, baseY + 40, -60],
    [-60, baseY + 40, 60],
    [60, baseY + 40, 60],
  ];
  addAxisAlignedInstancedBoxes(group, boxes, buttressCenters, [16, 80, 16], mats[0]);

  // 2. 渡り廊下 8本（InstancedMesh: X方向4本、Z方向4本）
  const xBridgeCenters = [];
  const zBridgeCenters = [];
  for (let i = 0; i < bridges.length; i++) {
    const br = bridges[i];
    const cy = br.y0 + br.thick * 0.5;
    if (br.axis === 'x') {
      const x0 = blocks[br.a[0]][1];
      const x1 = blocks[br.b[0]][0];
      xBridgeCenters.push([(x0 + x1) * 0.5, cy, br.c]);
    } else {
      const z0 = blocks[br.a[1]][1];
      const z1 = blocks[br.b[1]][0];
      zBridgeCenters.push([br.c, cy, (z0 + z1) * 0.5]);
    }
  }
  addAxisAlignedInstancedBoxes(group, boxes, xBridgeCenters, [64, 16, 16], mats[3]);
  addAxisAlignedInstancedBoxes(group, boxes, zBridgeCenters, [16, 16, 64], mats[3]);

  // 3. 各街区ブロックのビル群（高さ60〜320m）
  const roofBuckets = new Map();
  function queueRoof(sx, sy, sz, cx, cy, cz, matIdx) {
    const key = `${sx},${sy},${sz}:${matIdx}`;
    if (!roofBuckets.has(key)) {
      roofBuckets.set(key, { size: [sx, sy, sz], matIdx, centers: [] });
    }
    roofBuckets.get(key).centers.push([cx, cy, cz]);
  }

  for (let bi = 0; bi < blocks.length; bi++) {
    for (let bj = 0; bj < blocks.length; bj++) {
      if (bi === 3 && bj === 3) continue; // 中央塔ブロックは配置済み

      const [bx0, bx1] = blocks[bi];
      const [bz0, bz1] = blocks[bj];
      const key = `${bi},${bj}`;

      if (bridgeAnchorBlocks.has(key)) {
        // 渡り廊下が接続するブロック：通り端までぴったり寄せて高さ260〜310mの大型ビルを配置
        const h = Math.round(260 + rand() * 50);
        const mIdx = 1 + Math.floor(rand() * 3);
        addAxisAlignedBox(group, boxes, bx0, baseY, bz0, bx1, baseY + h, bz1, mats[mIdx]);
        // 屋上の段差ブロック（全高 <= 320m）
        const capH = Math.min(24, 320 - h);
        if (capH >= 14) {
          queueRoof(64, capH, 64, (bx0 + bx1) * 0.5, baseY + h + capH * 0.5, (bz0 + bz1) * 0.5, (mIdx + 1) % 5);
        }
        continue;
      }

      // 通常ブロック：2〜3棟に分割して変化を付ける
      const layout = rand();
      const pad = 6;
      const ix0 = bx0 + pad;
      const ix1 = bx1 - pad;
      const iz0 = bz0 + pad;
      const iz1 = bz1 - pad;
      const midX = Math.round((ix0 + ix1) * 0.5);
      const midZ = Math.round((iz0 + iz1) * 0.5);
      const gap = 14;

      const lots = [];
      if (layout < 0.34) {
        // 2棟（X分割）
        lots.push([ix0, iz0, midX - gap * 0.5, iz1]);
        lots.push([midX + gap * 0.5, iz0, ix1, iz1]);
      } else if (layout < 0.68) {
        // 2棟（Z分割）
        lots.push([ix0, iz0, ix1, midZ - gap * 0.5]);
        lots.push([ix0, midZ + gap * 0.5, ix1, iz1]);
      } else {
        // 3棟（片側大＋反対側2棟）
        lots.push([ix0, iz0, midX - gap * 0.5, iz1]);
        lots.push([midX + gap * 0.5, iz0, ix1, midZ - gap * 0.5]);
        lots.push([midX + gap * 0.5, midZ + gap * 0.5, ix1, iz1]);
      }

      for (let k = 0; k < lots.length; k++) {
        const [lx0, lz0, lx1, lz1] = lots[k];
        // 中央に近いほど高め、外周はやや低め（範囲は60〜310m）
        const dist = Math.hypot(bi - 3, bj - 3);
        const maxH = Math.max(140, Math.min(300, Math.round(310 - dist * 35)));
        const h = Math.round(60 + rand() * (maxH - 60));
        const mIdx = Math.floor(rand() * 4);
        addAxisAlignedBox(group, boxes, lx0, baseY, lz0, lx1, baseY + h, lz1, mats[mIdx]);

        // 半数程度のビルに屋上機械室/段差を追加（厚み>=14m、総高<=320m）
        const w = lx1 - lx0;
        const d = lz1 - lz0;
        if (rand() < 0.5 && w >= 42 && d >= 42 && h <= 296) {
          const rw = 28;
          const rd = 28;
          const rh = 20;
          queueRoof(rw, rh, rd, (lx0 + lx1) * 0.5, baseY + h + rh * 0.5, (lz0 + lz1) * 0.5, (mIdx + 1) % 5);
        }
      }
    }
  }

  for (const b of roofBuckets.values()) {
    if (b.centers.length === 1) {
      const [cx, cy, cz] = b.centers[0];
      const [sx, sy, sz] = b.size;
      addAxisAlignedBox(
        group,
        boxes,
        cx - sx * 0.5,
        cy - sy * 0.5,
        cz - sz * 0.5,
        cx + sx * 0.5,
        cy + sy * 0.5,
        cz + sz * 0.5,
        mats[b.matIdx],
      );
    } else {
      addAxisAlignedInstancedBoxes(group, boxes, b.centers, b.size, mats[b.matIdx]);
    }
  }

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -1800],
  };
}

// 4-3. pl_trench（手前の面の溝） シード 8301
// 本体手前面 z=-1000 の外側（z∈[-1200,-1000]）。x=0 を中心に幅168m（x∈[-84,+84]）、y∈[-700,+700] の溝
// 両壁高さ120〜200m、内壁張り出し（中心線から56m以上離す）、橋5本（面から120m以上）、外側(|x|>300)に低層建物群
function buildPlTrench() {
  const group = new THREE.Group();
  group.name = 'pl_trench';
  const boxes = [];
  const rand = mulberry32(8301);
  const mats = createPaletteMaterials();
  const baseZ = -1000;

  // 1. 溝を挟む2本の長い壁（y∈[-700,+700] を 14区画×100m で構成）
  // 左壁 x∈[-240,-84]、右壁 x∈[+84,+240]、外側段差 x∈[-284,-240] / [+240,+284]
  const bridgeYs = [-480, -240, 0, 240, 480];
  const bridgeZ0s = [-1168, -1148, -1178, -1148, -1168]; // 厚み18m -> z1 = z0 + 18 <= -1130（面から130m以上）

  const segCount = 14;
  const segLen = 100;
  for (let i = 0; i < segCount; i++) {
    const y0 = -700 + i * segLen;
    const y1 = y0 + segLen;

    // 橋がかかる区画は壁高180〜200mにして橋の端が確実に壁に接するようにする
    const hasBridge = bridgeYs.some((by) => by - 9 < y1 && by + 9 > y0);
    const hL = hasBridge ? Math.round(184 + rand() * 16) : Math.round(136 + rand() * 64);
    const hR = hasBridge ? Math.round(184 + rand() * 16) : Math.round(136 + rand() * 64);

    addAxisAlignedBox(group, boxes, -240, y0, baseZ - hL, -84, y1, baseZ, mats[i % 3]);
    addAxisAlignedBox(group, boxes, 84, y0, baseZ - hR, 240, y1, baseZ, mats[(i + 1) % 3]);

    // 外側控え壁（段々、高さ70〜125m）
    const outHL = Math.round(70 + rand() * 55);
    const outHR = Math.round(70 + rand() * 55);
    addAxisAlignedBox(group, boxes, -284, y0 + 6, baseZ - outHL, -240, y1 - 6, baseZ, mats[(i + 2) % 3]);
    addAxisAlignedBox(group, boxes, 240, y0 + 6, baseZ - outHR, 284, y1 - 6, baseZ, mats[i % 3]);

    // 内壁の段々・張り出し（張り出し 16〜28m -> x=±56〜±68、中心線 x=0 から 56m >= 50m）
    // 橋のY帯域（[by-14, by+14]）を避けて配置
    if (!hasBridge) {
      const dL = rand() < 0.5 ? 16 : 24;
      const dR = rand() < 0.5 ? 16 : 24;
      const zL = Math.round(50 + rand() * (hL - 70));
      const zR = Math.round(50 + rand() * (hR - 70));
      addAxisAlignedBox(group, boxes, -84, y0 + 12, baseZ - zL, -84 + dL, y1 - 12, baseZ - 14, mats[3]);
      addAxisAlignedBox(group, boxes, 84 - dR, y0 + 12, baseZ - zR, 84, y1 - 12, baseZ - 14, mats[3]);
    } else {
      // 橋のある区画も、橋より十分手前（z∈[-1070,-1016]）に下部張り出しを配置
      addAxisAlignedBox(group, boxes, -84, y0 + 14, baseZ - 76, -64, y1 - 14, baseZ - 16, mats[2]);
      addAxisAlignedBox(group, boxes, 64, y0 + 14, baseZ - 76, 84, y1 - 14, baseZ - 16, mats[2]);
    }
  }

  // 2. 溝をまたぐ橋 5本（InstancedMesh、168 x 18 x 18m）
  const bridgeCenters = [];
  for (let i = 0; i < bridgeYs.length; i++) {
    bridgeCenters.push([0, bridgeYs[i], bridgeZ0s[i] + 9]);
  }
  addAxisAlignedInstancedBoxes(group, boxes, bridgeCenters, [168, 18, 18], mats[4]);

  // 3. 溝の外側（|x| > 300）の低い建物群（高さ30〜90m）
  const bldgBuckets = new Map();
  function queueBldg(sx, sy, sz, cx, cy, cz, matIdx) {
    const key = `${sx},${sy},${sz}:${matIdx}`;
    if (!bldgBuckets.has(key)) {
      bldgBuckets.set(key, { size: [sx, sy, sz], matIdx, centers: [] });
    }
    bldgBuckets.get(key).centers.push([cx, cy, cz]);
  }

  const xCols = [-640, -530, -420, -340, 340, 420, 530, 640];
  const yRows = [-600, -420, -240, -60, 120, 300, 480, 620];
  const sizePresets = [
    [56, 72, 42],
    [48, 64, 58],
    [52, 80, 74],
    [44, 56, 86],
    [60, 68, 36],
  ];

  for (let ci = 0; ci < xCols.length; ci++) {
    for (let ri = 0; ri < yRows.length; ri++) {
      if (rand() < 0.25) continue;
      const preset = sizePresets[Math.floor(rand() * sizePresets.length)];
      const [sx, sy, sz] = preset;
      const cx = xCols[ci];
      const cy = yRows[ri];
      // 範囲チェック：|x| > 300 かつ [-700, +700] 内
      if (Math.abs(cx) - sx * 0.5 <= 302) continue;
      if (Math.abs(cx) + sx * 0.5 > 700) continue;
      if (Math.abs(cy) + sy * 0.5 > 700) continue;
      const mIdx = Math.floor(rand() * 4);
      queueBldg(sx, sy, sz, cx, cy, baseZ - sz * 0.5, mIdx);
    }
  }

  for (const b of bldgBuckets.values()) {
    if (b.centers.length === 1) {
      const [cx, cy, cz] = b.centers[0];
      const [sx, sy, sz] = b.size;
      addAxisAlignedBox(
        group,
        boxes,
        cx - sx * 0.5,
        cy - sy * 0.5,
        cz - sz * 0.5,
        cx + sx * 0.5,
        cy + sy * 0.5,
        cz + sz * 0.5,
        mats[b.matIdx],
      );
    } else {
      addAxisAlignedInstancedBoxes(group, boxes, b.centers, b.size, mats[b.matIdx]);
    }
  }

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -1800],
  };
}

// 4-4. pl_port（右の面の港） シード 8401
// 本体右面 x=+1000 の外側（x∈[+1000,+1500]、y,z∈[-700,+700]）
// 桟橋5本（長さ360〜450m、太さ60〜72m、間隔200m以上）、各桟橋にクレーン2基、桟橋間に大型貨物船3隻
function buildPlPort() {
  const group = new THREE.Group();
  group.name = 'pl_port';
  const boxes = [];
  const rand = mulberry32(8401);
  const mats = createPaletteMaterials();
  const baseX = 1000;

  // 1. 桟橋 5本（Z間隔はすべて200m以上 >= 120m）
  const piers = [
    { z0: -560, z1: -500, y0: -30, y1: 30, len: 380, craneDir: 1 },
    { z0: -300, z1: -236, y0: -32, y1: 32, len: 440, craneDir: 1 },
    { z0: -34, z1: 34, y0: -36, y1: 36, len: 450, craneDir: 1 },
    { z0: 236, z1: 300, y0: -32, y1: 32, len: 420, craneDir: -1 },
    { z0: 500, z1: 560, y0: -30, y1: 30, len: 360, craneDir: -1 },
  ];

  const cranePillarCenters = [];
  const craneArmCenters = [];
  const craneCounterCenters = [];

  for (let i = 0; i < piers.length; i++) {
    const p = piers[i];
    const cz = (p.z0 + p.z1) * 0.5;
    const segs = 5;
    const segLen = Math.floor(p.len / segs);

    for (let s = 0; s < segs; s++) {
      const sx0 = baseX + s * segLen;
      const sx1 = s === segs - 1 ? baseX + p.len : baseX + (s + 1) * segLen;
      const mIdx = (i + s) % 3;
      addAxisAlignedBox(group, boxes, sx0, p.y0, p.z0, sx1, p.y1, p.z1, mats[mIdx]);
    }
    // 桟橋先端のバンパー/管制室（x + 20m、最大 1470 <= 1500）
    addAxisAlignedBox(
      group,
      boxes,
      baseX + p.len,
      p.y0 + 6,
      p.z0 + 8,
      baseX + p.len + 20,
      p.y1 - 6,
      p.z1 - 8,
      mats[3],
    );

    // 各桟橋にクレーン 2基（縦柱 16x64x16m + 横腕 16x16x56m + カウンターウェイト 16x16x20m）
    const craneXs = [baseX + Math.round(p.len * 0.32), baseX + Math.round(p.len * 0.72)];
    for (let c = 0; c < craneXs.length; c++) {
      const cx = craneXs[c];
      const dir = p.craneDir;
      // 縦柱（桟橋上面 p.y1 に接する）
      cranePillarCenters.push([cx, p.y1 + 32, cz]);
      // 横腕（縦柱の上面 p.y1 + 64 に接し、桟橋の脇へ張り出す）
      const armZ = cz + dir * 20;
      craneArmCenters.push([cx, p.y1 + 72, armZ]);
      // 反対側のカウンターウェイト（腕と重ならないよう離して接する）
      const cwZ = cz - dir * 18;
      craneCounterCenters.push([cx, p.y1 + 72, cwZ]);
    }
  }

  addAxisAlignedInstancedBoxes(group, boxes, cranePillarCenters, [16, 64, 16], mats[3]);
  addAxisAlignedInstancedBoxes(group, boxes, craneArmCenters, [16, 16, 56], mats[4]);
  addAxisAlignedInstancedBoxes(group, boxes, craneCounterCenters, [16, 16, 20], mats[2]);

  // 2. 桟橋のあいだに停泊する大型貨物船 3隻（長さ224〜256m、幅64〜68m、高さ60〜68m）
  const ships = [
    { x0: 1090, len: 240, y0: -30, h: 60, z0: -432, w: 64 },
    { x0: 1140, len: 256, y0: -34, h: 68, z0: -168, w: 68 },
    { x0: 1100, len: 224, y0: -32, h: 64, z0: 104, w: 64 },
  ];

  const containerCenters = [];
  for (let i = 0; i < ships.length; i++) {
    const sh = ships[i];
    const x1 = sh.x0 + sh.len;
    const y1 = sh.y0 + sh.h;
    const z1 = sh.z0 + sh.w;
    const hullTop = sh.y0 + Math.round(sh.h * 0.56);

    // 船体（下部ハル：船首・中央・船尾の3箱で重なりなく構成）
    const bowLen = 36;
    const sternLen = 44;
    addAxisAlignedBox(group, boxes, sh.x0, sh.y0 + 4, sh.z0 + 4, sh.x0 + sternLen, hullTop, z1 - 4, mats[0]);
    addAxisAlignedBox(group, boxes, sh.x0 + sternLen, sh.y0, sh.z0, x1 - bowLen, hullTop, z1, mats[1]);
    addAxisAlignedBox(group, boxes, x1 - bowLen, sh.y0 + 6, sh.z0 + 6, x1, hullTop, z1 - 6, mats[2]);

    // 船尾の艦橋（hullTop から y1 まで）
    addAxisAlignedBox(group, boxes, sh.x0 + 8, hullTop, sh.z0 + 10, sh.x0 + sternLen, y1, z1 - 10, mats[4]);

    // 甲板上のコンテナ群（InstancedMesh: 各 32 x 22 x 22m、hullTop に接する）
    const deckX0 = sh.x0 + sternLen + 10;
    const deckX1 = x1 - bowLen - 10;
    const cols = Math.floor((deckX1 - deckX0) / 38);
    const czL = sh.z0 + sh.w * 0.28;
    const czR = sh.z0 + sh.w * 0.72;
    for (let k = 0; k < cols; k++) {
      const cx = deckX0 + 16 + k * 38;
      containerCenters.push([cx, hullTop + 11, czL]);
      containerCenters.push([cx, hullTop + 11, czR]);
    }
  }
  addAxisAlignedInstancedBoxes(group, boxes, containerCenters, [32, 22, 22], mats[3]);

  // 3. 港湾ターミナル・倉庫群（本体右面 x=1000 上、桟橋・船の上下外側 y∈[-640,-160] および [+160,+640]）
  const whCentersA = [];
  const whCentersB = [];
  const yBands = [-560, -400, -240, 240, 400, 560];
  const zBands = [-540, -340, -140, 140, 340, 540];
  for (let yi = 0; yi < yBands.length; yi++) {
    for (let zi = 0; zi < zBands.length; zi++) {
      if (rand() < 0.35) continue;
      if (rand() < 0.5) {
        whCentersA.push([baseX + 32, yBands[yi], zBands[zi]]);
      } else {
        whCentersB.push([baseX + 24, yBands[yi], zBands[zi]]);
      }
    }
  }
  addAxisAlignedInstancedBoxes(group, boxes, whCentersA, [64, 96, 110], mats[1]);
  addAxisAlignedInstancedBoxes(group, boxes, whCentersB, [48, 84, 90], mats[2]);

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -1800],
  };
}

// 4-5. pl_spires（下の面の尖塔） シード 8501
// 本体下面 y=-1000 の下（y∈[-1600,-1000]、x,z∈[-700,+700]）
// 32本のつらら形尖塔（根元64〜92m角、先端14〜20m角、長さ180〜590m、尖塔間96m以上 >= 80m）
// 尖塔どうしをつなぐ横梁（太さ14x14m、上下40m以上空き）
function buildPlSpires() {
  const group = new THREE.Group();
  group.name = 'pl_spires';
  const boxes = [];
  const rand = mulberry32(8501);
  const mats = createPaletteMaterials();
  const baseY = -1000;

  const gridCoords = [-550, -330, -110, 110, 330, 550];
  const spireMap = new Map();

  for (let gx = 0; gx < gridCoords.length; gx++) {
    for (let gz = 0; gz < gridCoords.length; gz++) {
      // 四隅4か所を除いた32本を配置
      if ((gx === 0 || gx === 5) && (gz === 0 || gz === 5)) continue;

      const cx = Math.round(gridCoords[gx] + (rand() * 2 - 1) * 16);
      const cz = Math.round(gridCoords[gz] + (rand() * 2 - 1) * 16);
      const distFromCenter = Math.hypot(gx - 2.5, gz - 2.5);
      // 中央寄りを長めに、外周を短めに（180〜590m）
      const minLen = distFromCenter < 1.8 ? 360 : 180;
      const maxLen = distFromCenter < 1.8 ? 590 : 440;
      const totalLen = Math.round(minLen + rand() * (maxLen - minLen));
      const rootW = Math.round(64 + rand() * 28); // 64〜92m
      const tipW = 14 + Math.floor(rand() * 7); // 14〜20m
      const tiers = totalLen >= 340 ? 5 : 4;

      const segments = [];
      let curY = baseY;
      for (let t = 0; t < tiers; t++) {
        const frac = t / (tiers - 1);
        const w = Math.max(tipW, Math.round(rootW + (tipW - rootW) * frac));
        const hw = w * 0.5;
        const segH = t === tiers - 1
          ? Math.round(baseY - totalLen - curY) * -1
          : Math.round(totalLen / tiers);
        const nextY = curY - segH;
        const mIdx = (gx + gz + t) % 4;
        addAxisAlignedBox(group, boxes, cx - hw, nextY, cz - hw, cx + hw, curY, cz + hw, mats[mIdx]);
        segments.push({ y0: nextY, y1: curY, hw });
        curY = nextY;
      }

      spireMap.set(`${gx},${gz}`, { gx, gz, cx, cz, totalLen, segments });
    }
  }

  // 尖塔どうしを横梁（太さ14x14m）で接続（上下40m以上空き、かつ他梁とも40m以上離す）
  const beamPairs = [
    // X方向の接続
    ['1,1', '2,1', 'x', -1110],
    ['2,1', '3,1', 'x', -1180],
    ['3,1', '4,1', 'x', -1110],
    ['1,2', '2,2', 'x', -1210],
    ['3,2', '4,2', 'x', -1150],
    ['1,3', '2,3', 'x', -1140],
    ['3,3', '4,3', 'x', -1220],
    ['2,4', '3,4', 'x', -1130],
    // Z方向の接続
    ['2,2', '2,3', 'z', -1090],
    ['3,2', '3,3', 'z', -1250],
    ['1,2', '1,3', 'z', -1075],
    ['4,2', '4,3', 'z', -1075],
  ];

  function segmentAtY(spire, by0, by1) {
    // [by0, by1] を完全に含む段を探す
    for (let i = 0; i < spire.segments.length; i++) {
      const s = spire.segments[i];
      if (s.y0 <= by0 && s.y1 >= by1) return s;
    }
    return null;
  }

  for (let i = 0; i < beamPairs.length; i++) {
    const [kA, kB, axis, by0] = beamPairs[i];
    const spA = spireMap.get(kA);
    const spB = spireMap.get(kB);
    if (!spA || !spB) continue;
    const thick = 14;
    const by1 = by0 + thick;
    // 上の空き: baseY - by1 >= 40
    if (baseY - by1 < 40) continue;
    // 下の空き: 短い側の先端から40m以上上
    const minTip = Math.max(baseY - spA.totalLen, baseY - spB.totalLen);
    if (by0 - minTip < 40) continue;

    const segA = segmentAtY(spA, by0, by1);
    const segB = segmentAtY(spB, by0, by1);
    if (!segA || !segB) continue;

    if (axis === 'x') {
      const x0 = spA.cx + segA.hw;
      const x1 = spB.cx - segB.hw;
      const zMin = Math.max(spA.cz - segA.hw, spB.cz - segB.hw);
      const zMax = Math.min(spA.cz + segA.hw, spB.cz + segB.hw);
      if (x1 - x0 < 14 || zMax - zMin < thick) continue;
      const cz = Math.round((zMin + zMax) * 0.5);
      addAxisAlignedBox(group, boxes, x0, by0, cz - 7, x1, by1, cz + 7, mats[3]);
    } else {
      const z0 = spA.cz + segA.hw;
      const z1 = spB.cz - segB.hw;
      const xMin = Math.max(spA.cx - segA.hw, spB.cx - segB.hw);
      const xMax = Math.min(spA.cx + segA.hw, spB.cx + segB.hw);
      if (z1 - z0 < 14 || xMax - xMin < thick) continue;
      const cx = Math.round((xMin + xMax) * 0.5);
      addAxisAlignedBox(group, boxes, cx - 7, by0, z0, cx + 7, by1, z1, mats[3]);
    }
  }

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -1800],
  };
}

// 4-6. pl_array（奥の面のアンテナ林） シード 8601
// 本体奥面 z=+1000 の外側（z∈[+1000,+1450]、x,y∈[-700,+700]）
// アンテナ柱52本（太さ14〜24m、高さ150〜436m、柱間隔156m以上 >= 70m）
// 16本の柱先に受信板（厚み14m、64〜112m角）、根元に高さ12mの格子床を配置
function buildPlArray() {
  const group = new THREE.Group();
  group.name = 'pl_array';
  const boxes = [];
  const rand = mulberry32(8601);
  const mats = createPaletteMaterials();
  const baseZ = 1000;

  const grid = [-630, -450, -270, -90, 90, 270, 450, 630];
  // 8x8=64マスのうち12マスを抜いて52本のアンテナ柱を配置
  const skipSet = new Set([
    '0,0', '0,7', '7,0', '7,7',
    '1,3', '3,1', '4,6', '6,4',
    '2,5', '5,2', '3,4', '4,3',
  ]);
  // 受信板（64〜112m角、厚み14m）を載せる16本（外周はみ出し防止のため内側の柱から選定）
  const dishSet = new Set([
    '1,1', '1,5', '2,2', '2,4',
    '2,6', '3,2', '3,5', '4,1',
    '4,4', '5,1', '5,3', '5,5',
    '5,6', '6,2', '6,5', '1,4',
  ]);

  const pillarMap = new Map();
  const dishBuckets = new Map();
  function queueDish(size, center, matIdx) {
    const key = `${size[0]},${size[1]},${size[2]}:${matIdx}`;
    if (!dishBuckets.has(key)) {
      dishBuckets.set(key, { size, matIdx, centers: [] });
    }
    dishBuckets.get(key).centers.push(center);
  }

  const dishSizes = [64, 80, 96, 112];

  for (let gx = 0; gx < grid.length; gx++) {
    for (let gy = 0; gy < grid.length; gy++) {
      const key = `${gx},${gy}`;
      if (skipSet.has(key)) continue;

      const cx = grid[gx];
      const cy = grid[gy];
      const hasDish = dishSet.has(key);
      // 柱の太さ: 14〜24m（偶数）
      const w = 14 + Math.floor(rand() * 6) * 2;
      const hw = w * 0.5;
      // 柱の高さ: 150〜436m（受信板ありは z1<=1450 のため最大436m）
      const maxH = hasDish ? 436 : 450;
      const h = Math.round(150 + rand() * (maxH - 150));
      const mIdx = (gx + gy) % 3;

      addAxisAlignedBox(group, boxes, cx - hw, cy - hw, baseZ, cx + hw, cy + hw, baseZ + h, mats[mIdx]);
      pillarMap.set(key, { gx, gy, cx, cy, hw, h });

      if (hasDish) {
        const ds = dishSizes[Math.floor(rand() * dishSizes.length)];
        const dishThick = 14;
        const dMat = rand() < 0.5 ? 3 : 4;
        queueDish([ds, ds, dishThick], [cx, cy, baseZ + h + dishThick * 0.5], dMat);
      }
    }
  }

  for (const b of dishBuckets.values()) {
    if (b.centers.length === 1) {
      const [cx, cy, cz] = b.centers[0];
      const [sx, sy, sz] = b.size;
      addAxisAlignedBox(
        group,
        boxes,
        cx - sx * 0.5,
        cy - sy * 0.5,
        cz - sz * 0.5,
        cx + sx * 0.5,
        cy + sy * 0.5,
        cz + sz * 0.5,
        mats[b.matIdx],
      );
    } else {
      addAxisAlignedInstancedBoxes(group, boxes, b.centers, b.size, mats[b.matIdx]);
    }
  }

  // 根元の低い格子床（高さ12m、幅12m。隣接柱の根元どうしを重なりなく接続）
  const latticeH = 12;
  const latticeHalf = 6; // 最小柱半幅 7m より小さく、X/Y格子どうしが交差しない
  for (let gx = 0; gx < grid.length; gx++) {
    for (let gy = 0; gy < grid.length; gy++) {
      const pA = pillarMap.get(`${gx},${gy}`);
      if (!pA) continue;
      // +X 隣の柱と接続
      const pR = pillarMap.get(`${gx + 1},${gy}`);
      if (pR) {
        addAxisAlignedBox(
          group,
          boxes,
          pA.cx + pA.hw,
          pA.cy - latticeHalf,
          baseZ,
          pR.cx - pR.hw,
          pA.cy + latticeHalf,
          baseZ + latticeH,
          mats[0],
        );
      }
      // +Y 隣の柱と接続
      const pU = pillarMap.get(`${gx},${gy + 1}`);
      if (pU) {
        addAxisAlignedBox(
          group,
          boxes,
          pA.cx - latticeHalf,
          pA.cy + pA.hw,
          baseZ,
          pA.cx + latticeHalf,
          pU.cy - pU.hw,
          baseZ + latticeH,
          mats[0],
        );
      }
    }
  }

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -1800],
  };
}

// 4-7. tgt_relay（破壊目標の中継施設、自分の中心が原点） シード 8701
// 全体 184m(X) x 340m(Y: -170..+170) x 184m(Z)。明るい2色（GRAY_PALETTE[3]・[4]）中心
// 四角い土台(高さ42m)＋太い中心塔(36m角)＋四方張り出し腕2段＆先端アンテナ箱＋大型の四角い頭(72m角)
function buildTgtRelay() {
  const group = new THREE.Group();
  group.name = 'tgt_relay';
  const boxes = [];
  const rand = mulberry32(8701);
  const mats = createPaletteMaterials();
  const brightA = mats[3];
  const brightB = mats[4];
  const accent = mats[2];
  // 決定論シード使用（わずかな明暗パターン選定）
  const headMat = rand() < 0.5 ? brightB : brightA;
  const armMat = headMat === brightB ? brightA : brightB;

  // 1. 四角い土台（y∈[-170,-128]、高さ42m、136x42x136m）
  addAxisAlignedBox(group, boxes, -68, -170, -68, 68, -128, 68, brightA);
  // 土台の四隅張り出し（InstancedMesh: 20x24x20m、土台の角に接する）
  addAxisAlignedInstancedBoxes(
    group,
    boxes,
    [
      [-78, -158, -78],
      [78, -158, -78],
      [-78, -158, 78],
      [78, -158, 78],
    ],
    [20, 24, 20],
    accent,
  );
  // 土台の四辺スロープ段差（InstancedMesh: X側2個・Z側2個）
  addAxisAlignedInstancedBoxes(
    group,
    boxes,
    [
      [-78, -160, 0],
      [78, -160, 0],
    ],
    [20, 20, 64],
    brightB,
  );
  addAxisAlignedInstancedBoxes(
    group,
    boxes,
    [
      [0, -160, -78],
      [0, -160, 78],
    ],
    [64, 20, 20],
    brightB,
  );

  // 2. 太い中心の塔（36x36m、y=-128..+100 を3段で分割）
  addAxisAlignedBox(group, boxes, -18, -128, -18, 18, -54, 18, brightB);
  addAxisAlignedBox(group, boxes, -18, -54, -18, 18, 28, 18, brightA);
  addAxisAlignedBox(group, boxes, -18, 28, -18, 18, 100, 18, brightB);

  // 3. 四方へ張り出す腕（下段 y∈[-62,-46]）と先端の四角いアンテナ箱（20x40x20m -> ±92m）
  addAxisAlignedInstancedBoxes(
    group,
    boxes,
    [
      [-45, -54, 0],
      [45, -54, 0],
    ],
    [54, 16, 16],
    armMat,
  );
  addAxisAlignedInstancedBoxes(
    group,
    boxes,
    [
      [0, -54, -45],
      [0, -54, 45],
    ],
    [16, 16, 54],
    armMat,
  );
  addAxisAlignedInstancedBoxes(
    group,
    boxes,
    [
      [-82, -54, 0],
      [82, -54, 0],
      [0, -54, -82],
      [0, -54, 82],
    ],
    [20, 40, 20],
    brightB,
  );

  // 4. 四方へ張り出す腕（上段 y∈[+20,+36]）と先端の四角いアンテナ箱（20x36x20m -> ±84m）
  addAxisAlignedInstancedBoxes(
    group,
    boxes,
    [
      [-41, 28, 0],
      [41, 28, 0],
    ],
    [46, 16, 16],
    armMat,
  );
  addAxisAlignedInstancedBoxes(
    group,
    boxes,
    [
      [0, 28, -41],
      [0, 28, 41],
    ],
    [16, 16, 46],
    armMat,
  );
  addAxisAlignedInstancedBoxes(
    group,
    boxes,
    [
      [-74, 28, 0],
      [74, 28, 0],
      [0, 28, -74],
      [0, 28, 74],
    ],
    [20, 36, 20],
    brightB,
  );

  // 5. 塔のいちばん上の大きな四角い頭（72x52x72m: y∈[+100,+152]）＋頂部クラウン（44x18x44m: y∈[+152,+170]）
  addAxisAlignedBox(group, boxes, -36, 100, -36, 36, 152, 36, headMat);
  addAxisAlignedBox(group, boxes, -22, 152, -22, 22, 170, 22, brightB);
  // 頭部の四面ビーコン張り出し（InstancedMesh: X側2個・Z側2個、厚み14m）
  addAxisAlignedInstancedBoxes(
    group,
    boxes,
    [
      [-43, 126, 0],
      [43, 126, 0],
    ],
    [14, 28, 28],
    brightA,
  );
  addAxisAlignedInstancedBoxes(
    group,
    boxes,
    [
      [0, 126, -43],
      [0, 126, 43],
    ],
    [28, 28, 14],
    brightA,
  );

  return {
    group,
    boxes,
    bounds: computeBounds(boxes),
    spawn: [0, 0, -400],
  };
}

export function buildStructure(name) {
  switch (name) {
    case 'pl_core':
      return buildPlCore();
    case 'pl_city':
      return buildPlCity();
    case 'pl_trench':
      return buildPlTrench();
    case 'pl_port':
      return buildPlPort();
    case 'pl_spires':
      return buildPlSpires();
    case 'pl_array':
      return buildPlArray();
    case 'tgt_relay':
      return buildTgtRelay();
    default:
      throw new Error(`Unknown structure name: ${name}`);
  }
}
