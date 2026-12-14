// Landship 3D model, part data table, collision boxes, and animation helpers (G16 Step 4).
// Ship-local coordinates: bow +X, origin at deck centre, deck top y = 0.
// Built strictly from boxes/cylinders merged per section & material to stay inside the budget split.

import { DECK_Y_ABOVE, pathH } from './desert_shape.js';

export const DRIVES = Object.freeze([0, 2, 3, 5]); // [rear -Z, front -Z, rear +Z, front +Z]

const DEG = Math.PI / 180;

// Build wedge bow slices: x from 230 to 360 (6 slices of 21.667 m)
function buildBowSlices() {
  const out = [];
  const xStart = 230;
  const xEnd = 360;
  const n = 6;
  const dx = (xEnd - xStart) / n;
  for (let i = 0; i < n; i++) {
    const x0 = xStart + i * dx;
    const x1 = x0 + dx;
    const xc = (x0 + x1) * 0.5;
    const u = (xc - xStart) / (xEnd - xStart);
    const halfZ = 110 + (60 - 110) * u;
    const y0 = -70 + (-30 - (-70)) * u;
    const y1 = xc <= 300 ? 0 : -8 * ((xc - 300) / 60);
    out.push({
      id: `bow_slice_${i}`,
      kind: 'hull',
      section: 'bow',
      box: [x0, y0, -halfZ, x1, y1, halfZ],
      hp: Infinity,
      rin: false,
    });
  }
  return out;
}

const TRACK_BOXES = [
  { id: 'track_0', section: 'stern', side: -1, driveIdx: 0, box: [-340, -110, -110, -140, -60, -60] },
  { id: 'track_1', section: 'stern', side: -1, driveIdx: -1, box: [-100, -110, -110, 100, -60, -60] },
  { id: 'track_2', section: 'bow', side: -1, driveIdx: 1, box: [140, -110, -110, 300, -60, -60] },
  { id: 'track_3', section: 'stern', side: 1, driveIdx: 2, box: [-340, -110, 60, -140, -60, 110] },
  { id: 'track_4', section: 'stern', side: 1, driveIdx: -1, box: [-100, -110, 60, 100, -60, 110] },
  { id: 'track_5', section: 'bow', side: 1, driveIdx: 3, box: [140, -110, 60, 300, -60, 110] },
];

const TURRET_COORDS = [
  [-240, -90], [-120, -90], [0, -90], [120, -90],
  [-240, 90], [-120, 90], [0, 90], [120, 90],
];

const STACK_SPECS = [
  { x: -180, face: -1 },
  { x: -120, face: 1 },
  { x: -60, face: -1 },
];

function buildPartsTable() {
  const parts = [
    // Hull (split at x = 0 so breakup separates cleanly)
    { id: 'hull_stern', kind: 'hull', section: 'stern', box: [-360, -70, -110, 0, 0, 110], hp: Infinity, rin: false },
    { id: 'hull_bow', kind: 'hull', section: 'bow', box: [0, -70, -110, 230, 0, 110], hp: Infinity, rin: false },
    ...buildBowSlices(),
    // Keel skirt
    { id: 'keel_stern', kind: 'keel', section: 'stern', box: [-340, -110, -100, 0, -70, 100], hp: Infinity, rin: false },
    { id: 'keel_bow', kind: 'keel', section: 'bow', box: [0, -110, -100, 300, -70, 100], hp: Infinity, rin: false },
    // Rear catapult
    { id: 'catapult', kind: 'catapult', section: 'stern', box: [-360, 0, 50, -240, 4, 76], hp: Infinity, rin: false },
    // Command tower (stepped pyramid + overhanging bridge)
    { id: 'tower_base', kind: 'tower', section: 'tower', box: [-320, 0, -40, -210, 65, 40], hp: Infinity, rin: false },
    { id: 'tower_mid', kind: 'tower', section: 'tower', box: [-308, 65, -34, -222, 120, 34], hp: Infinity, rin: false },
    { id: 'tower_bridge', kind: 'tower', section: 'tower', box: [-295, 120, -46, -198, 135, 46], hp: Infinity, rin: false },
    { id: 'tower_top', kind: 'tower', section: 'tower', box: [-296, 135, -26, -234, 170, 26], hp: Infinity, rin: false },
    // Bow core hatch & core
    { id: 'bow_hatch', kind: 'hatch', section: 'bow', box: [300, -30, -30, 350, 0, 30], hp: Infinity, rin: false },
    { id: 'bow_core', kind: 'core', section: 'bow', box: [305, -35, -20, 345, 5, 20], hp: 60, rin: false },
  ];

  // Track units x6
  for (let i = 0; i < TRACK_BOXES.length; i++) {
    const t = TRACK_BOXES[i];
    parts.push({
      id: t.id,
      kind: 'track',
      section: t.section,
      trackIndex: i,
      driveIndex: t.driveIdx,
      side: t.side,
      box: t.box.slice(),
      hp: Infinity,
      rin: false,
    });
  }

  // Drive covers x4 and glowing hubs x4
  for (let d = 0; d < DRIVES.length; d++) {
    const t = TRACK_BOXES[DRIVES[d]];
    const cx = (t.box[0] + t.box[3]) * 0.5;
    const side = t.side;
    const coverBox = side < 0
      ? [cx - 15, -105, -116, cx + 15, -65, -110]
      : [cx - 15, -105, 110, cx + 15, -65, 116];
    const hubZ = side * 92; // 18 m behind outer cover face (110 - 18)
    const hubBox = [cx - 12, -97, hubZ - 8, cx + 12, -73, hubZ + 8];

    parts.push({
      id: `drive_cover_${d}`,
      kind: 'cover',
      section: t.section,
      driveIndex: d,
      trackIndex: DRIVES[d],
      side,
      box: coverBox,
      hp: 30,
      rin: false,
    });
    parts.push({
      id: `drive_hub_${d}`,
      kind: 'hub',
      section: t.section,
      driveIndex: d,
      trackIndex: DRIVES[d],
      side,
      box: hubBox,
      hp: 1,
      rin: true, // joins rinFoes only after its cover breaks
    });
  }

  // Deck turrets x8
  for (let i = 0; i < TURRET_COORDS.length; i++) {
    const [tx, tz] = TURRET_COORDS[i];
    parts.push({
      id: `turret_${i}`,
      kind: 'turret',
      section: tx >= 0 ? 'bow' : 'stern',
      turretIndex: i,
      box: [tx - 7, 0, tz - 7, tx + 7, 8, tz + 7],
      hp: 40,
      rin: false,
    });
  }

  // Radiator stacks x3 + recessed valves x3
  for (let i = 0; i < STACK_SPECS.length; i++) {
    const { x: sx, face } = STACK_SPECS[i];
    parts.push({
      id: `stack_${i}`,
      kind: 'stack',
      section: 'stern',
      stackIndex: i,
      face,
      box: [sx - 13, 0, -13, sx + 13, 110, 13],
      hp: Infinity,
      rin: false,
    });
    const vz0 = face < 0 ? -14 : 11;
    const vz1 = face < 0 ? -11 : 14;
    parts.push({
      id: `valve_${i}`,
      kind: 'valve',
      section: 'stern',
      stackIndex: i,
      face,
      box: [sx - 4, 0.5, vz0, sx + 4, 8.5, vz1],
      hp: 20,
      rin: false,
    });
  }

  return parts;
}

export const PARTS = Object.freeze(buildPartsTable());

/**
 * Merge a list of axis-aligned box specs [x0, y0, z0, x1, y1, z1] into one BufferGeometry.
 */
function mergeBoxList(THREE, boxList) {
  if (!boxList || boxList.length === 0) return null;
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const pA = unit.attributes.position;
  const nA = unit.attributes.normal;
  const uA = unit.attributes.uv;
  const iA = unit.index;
  const vc = pA.count;
  const ic = iA.count;
  const totalV = boxList.length * vc;
  const totalI = boxList.length * ic;

  const pos = new Float32Array(totalV * 3);
  const nrm = new Float32Array(totalV * 3);
  const uv = new Float32Array(totalV * 2);
  const idx = totalV > 65535 ? new Uint32Array(totalI) : new Uint16Array(totalI);

  for (let s = 0; s < boxList.length; s++) {
    const b = boxList[s];
    const sx = Math.max(0.01, b[3] - b[0]);
    const sy = Math.max(0.01, b[4] - b[1]);
    const sz = Math.max(0.01, b[5] - b[2]);
    const cx = (b[0] + b[3]) * 0.5;
    const cy = (b[1] + b[4]) * 0.5;
    const cz = (b[2] + b[5]) * 0.5;
    const vOff = s * vc;

    for (let i = 0; i < vc; i++) {
      const o3 = (vOff + i) * 3;
      const o2 = (vOff + i) * 2;
      pos[o3] = pA.getX(i) * sx + cx;
      pos[o3 + 1] = pA.getY(i) * sy + cy;
      pos[o3 + 2] = pA.getZ(i) * sz + cz;
      nrm[o3] = nA.getX(i);
      nrm[o3 + 1] = nA.getY(i);
      nrm[o3 + 2] = nA.getZ(i);
      // Scale UVs in world metres / 16 so steel & paint textures tile cleanly across plates
      const nx = Math.abs(nA.getX(i));
      const ny = Math.abs(nA.getY(i));
      if (nx > 0.5) {
        uv[o2] = (pos[o3 + 2] + 360) / 16;
        uv[o2 + 1] = (pos[o3 + 1] + 120) / 16;
      } else if (ny > 0.5) {
        uv[o2] = (pos[o3] + 360) / 16;
        uv[o2 + 1] = (pos[o3 + 2] + 120) / 16;
      } else {
        uv[o2] = (pos[o3] + 360) / 16;
        uv[o2 + 1] = (pos[o3 + 1] + 120) / 16;
      }
    }
    const iOff = s * ic;
    for (let i = 0; i < ic; i++) {
      idx[iOff + i] = iA.getX(i) + vOff;
    }
  }
  unit.dispose();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return geo;
}

function makeRecessBoxes(sx, face) {
  // 16 m deep recess housing (mouth at face * 27, back wall at face * 10..11)
  // Roof at y = [8.5, 13.0] guarantees any beam aimed at valve centre (y=4.5, z=face*12.5)
  // from > 15 deg elevation hits the roof before reaching the valve.
  const zNear = face < 0 ? -11 : 11;
  const zFar = face < 0 ? -27 : 27;
  const zMin = Math.min(zNear, zFar);
  const zMax = Math.max(zNear, zFar);
  const zBack0 = face < 0 ? -11 : 10;
  const zBack1 = face < 0 ? -10 : 11;
  return [
    [sx - 7, 8.5, zMin, sx + 7, 13.0, zMax],       // roof
    [sx - 7, 0, zMin, sx - 4.5, 13.0, zMax],       // -X side wall
    [sx + 4.5, 0, zMin, sx + 7, 13.0, zMax],       // +X side wall
    [sx - 7, 0, zBack0, sx + 7, 13.0, zBack1],     // back baffle wall
  ];
}

/**
 * Build the land battleship model and collision box set.
 * @param {object} THREE
 * @param {object} mats - from makeMaterials()
 * @param {object} [q] - { pc }
 */
export function buildShip(THREE, mats, q = {}) {
  const pc = q.pc !== false;
  const group = new THREE.Group();
  group.name = 'landship_root';

  const body = new THREE.Group();
  body.name = 'landship_body';
  group.add(body);

  const sternGroup = new THREE.Group();
  sternGroup.name = 'landship_stern';
  const bowGroup = new THREE.Group();
  bowGroup.name = 'landship_bow';
  const towerGroup = new THREE.Group();
  towerGroup.name = 'landship_tower';
  towerGroup.position.set(-265, 0, 0); // pivot at tower base centre for breakup lean

  body.add(sternGroup);
  body.add(bowGroup);
  sternGroup.add(towerGroup);

  const disposables = [];
  function addMerged(parent, boxList, mat, cast = pc, receive = true) {
    const geo = mergeBoxList(THREE, boxList);
    if (!geo) return null;
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
    return mesh;
  }

  // Collect section geometry buckets (merged per section & material)
  const sternSteel = [];
  const sternPaint = [];
  const sternBrass = [];
  const bowSteel = [];
  const bowPaint = [];
  const bowBrass = [];
  const towerSteel = [];
  const towerPaint = [];
  const towerBrass = [];
  const towerGlass = [];

  // Static collision boxes in ship-local space (will be copied & offset to stage-local for mover)
  const localBoxes = [];

  // 1. Hull, keel, catapult, tower from PARTS
  for (let i = 0; i < PARTS.length; i++) {
    const p = PARTS[i];
    if (p.kind === 'hull' || p.kind === 'keel' || p.kind === 'catapult' || p.kind === 'tower' || p.kind === 'track' || p.kind === 'stack') {
      localBoxes.push(p.box.slice());
    }
    if (p.kind === 'hull') {
      if (p.section === 'stern') sternSteel.push(p.box);
      else bowSteel.push(p.box);
    } else if (p.kind === 'keel') {
      if (p.section === 'stern') sternSteel.push(p.box);
      else bowSteel.push(p.box);
    } else if (p.kind === 'catapult') {
      sternSteel.push(p.box);
      // Sloped guide rails in brass
      sternBrass.push([-358, 4, 51, -242, 5.2, 54]);
      sternBrass.push([-358, 4, 72, -242, 5.2, 75]);
    } else if (p.kind === 'tower') {
      // Translate relative to towerGroup pivot (-265, 0, 0)
      const b = [p.box[0] + 265, p.box[1], p.box[2], p.box[3] + 265, p.box[4], p.box[5]];
      towerSteel.push(b);
    }
  }

  // Oxide red identification bands along hull flanks, bow chevron, and tower mid-belt (B1, B2, B5)
  sternPaint.push([-356, -24, -111.2, 0, -10, -110]);
  sternPaint.push([-356, -24, 110, 0, -10, 111.2]);
  sternPaint.push([-356, -52, -111.0, 0, -44, -110]);
  sternPaint.push([-356, -52, 110, 0, -44, 111.0]);
  bowPaint.push([0, -24, -111.2, 230, -10, -110]);
  bowPaint.push([0, -24, 110, 230, -10, 111.2]);
  bowPaint.push([0, -52, -111.0, 230, -44, -110]);
  bowPaint.push([0, -52, 110, 230, -44, 111.0]);
  towerPaint.push([-44, 86, -35.2, 44, 102, 35.2]);

  // Bridge glass strip & 3 antenna masts on tower (to y = 200)
  towerGlass.push([-25, 123, -47, 68, 132, 47]);
  towerSteel.push([-12, 170, -16, -9, 200, -13]);
  towerSteel.push([-12, 170, 13, -9, 200, 16]);
  towerSteel.push([8, 170, -2, 11, 196, 2]);
  towerBrass.push([-18, 186, -15, -3, 188, 15]);

  // Brass trim along deck edges
  sternBrass.push([-360, -1.5, -111.4, 0, 1.2, -109.5]);
  sternBrass.push([-360, -1.5, 109.5, 0, 1.2, 111.4]);
  bowBrass.push([0, -1.5, -111.4, 230, 1.2, -109.5]);
  bowBrass.push([0, -1.5, 109.5, 230, 1.2, 111.4]);
  // Deck walkway spine & hatch framing
  sternBrass.push([-340, 0, -4, 0, 0.8, 4]);
  bowBrass.push([0, 0, -4, 298, 0.8, 4]);

  // PC hull plate seams (thin ribs every 12 m along hull flanks and deck)
  if (pc) {
    for (let x = -348; x < 0; x += 12) {
      sternSteel.push([x - 0.5, -68, -111.0, x + 0.5, -2, -110.0]);
      sternSteel.push([x - 0.5, -68, 110.0, x + 0.5, -2, 111.0]);
      sternSteel.push([x - 0.35, 0, -108, x + 0.35, 0.45, 108]);
    }
    for (let x = 12; x <= 228; x += 12) {
      bowSteel.push([x - 0.5, -68, -111.0, x + 0.5, -2, -110.0]);
      bowSteel.push([x - 0.5, -68, 110.0, x + 0.5, -2, 111.0]);
      bowSteel.push([x - 0.35, 0, -108, x + 0.35, 0.45, 108]);
    }
  }

  // Merge core structural sections
  addMerged(sternGroup, sternSteel, mats.steel);
  addMerged(sternGroup, sternPaint, mats.paint);
  addMerged(sternGroup, sternBrass, mats.brass);
  addMerged(bowGroup, bowSteel, mats.steel);
  addMerged(bowGroup, bowPaint, mats.paint);
  addMerged(bowGroup, bowBrass, mats.brass);
  addMerged(towerGroup, towerSteel, mats.steel);
  addMerged(towerGroup, towerPaint, mats.paint);
  addMerged(towerGroup, towerBrass, mats.brass);
  addMerged(towerGroup, towerGlass, mats.glass, false, false);

  // 2. PC details: rivets (2000 PC, 0 phone) & deck railings (PC only)
  const _m4 = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3(1, 1, 1);

  if (pc) {
    // 2000 instanced rivets along hull sides and deck seams (1 draw call)
    const rivetGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.5, 6);
    rivetGeo.rotateX(Math.PI / 2);
    disposables.push(rivetGeo);
    const rivetMesh = new THREE.InstancedMesh(rivetGeo, mats.steel, 2000);
    rivetMesh.castShadow = false;
    rivetMesh.receiveShadow = false;
    let rIdx = 0;
    for (let side = -1; side <= 1 && rIdx < 2000; side += 2) {
      for (let x = -352; x <= 224 && rIdx < 2000; x += 6) {
        for (let row = 0; row < 10 && rIdx < 2000; row++) {
          const y = -64 + row * 6.5;
          _p.set(x, y, side * 110.8);
          _m4.compose(_p, _q, _s);
          rivetMesh.setMatrixAt(rIdx++, _m4);
        }
      }
    }
    rivetMesh.count = rIdx;
    rivetMesh.instanceMatrix.needsUpdate = true;
    sternGroup.add(rivetMesh);

    // Deck edge railings (1 InstancedMesh)
    const railGeo = new THREE.BoxGeometry(10, 2.2, 0.6);
    disposables.push(railGeo);
    const railCount = 110;
    const railMesh = new THREE.InstancedMesh(railGeo, mats.brass, railCount);
    let rl = 0;
    for (let side = -1; side <= 1; side += 2) {
      for (let x = -345; x <= 215 && rl < railCount; x += 11) {
        _p.set(x, 1.4, side * 108.5);
        _m4.compose(_p, _q, _s);
        railMesh.setMatrixAt(rl++, _m4);
      }
    }
    railMesh.count = rl;
    railMesh.instanceMatrix.needsUpdate = true;
    sternGroup.add(railMesh);
  }

  // 3. 60 glowing window lights on command tower (1 InstancedMesh)
  const winGeo = new THREE.BoxGeometry(2.4, 1.8, 1.2);
  disposables.push(winGeo);
  const winMesh = new THREE.InstancedMesh(winGeo, mats.glow.bridge, 60);
  let wi = 0;
  for (let row = 0; row < 6 && wi < 60; row++) {
    const wy = 24 + row * 21;
    for (let col = 0; col < 10 && wi < 60; col++) {
      const side = col < 5 ? -1 : 1;
      const wx = -36 + (col % 5) * 18;
      const wz = side * (row === 5 ? 46.8 : 34.8);
      _p.set(wx, wy, wz);
      _m4.compose(_p, _q, _s);
      winMesh.setMatrixAt(wi++, _m4);
    }
  }
  winMesh.count = wi;
  winMesh.instanceMatrix.needsUpdate = true;
  towerGroup.add(winMesh);

  // 4. Track units x6 (animated tread UV + 8 instanced wheels per unit = 48 wheels)
  const tracks = [];
  const wheelGeo = new THREE.CylinderGeometry(16, 16, 10, pc ? 14 : 8);
  wheelGeo.rotateX(Math.PI / 2);
  disposables.push(wheelGeo);
  const wheelsPerTrack = 8;
  const wheelMesh = new THREE.InstancedMesh(wheelGeo, mats.steel, TRACK_BOXES.length * wheelsPerTrack);
  wheelMesh.castShadow = pc;
  wheelMesh.receiveShadow = true;
  sternGroup.add(wheelMesh);

  const _wAxis = new THREE.Vector3(0, 0, 1);
  const _wQuat = new THREE.Quaternion();
  const wheelPositions = [];

  for (let i = 0; i < TRACK_BOXES.length; i++) {
    const tb = TRACK_BOXES[i];
    const b = tb.box;
    const len = b[3] - b[0];
    const h = b[4] - b[1];
    const w = b[5] - b[2];
    const cx = (b[0] + b[3]) * 0.5;
    const cy = (b[1] + b[4]) * 0.5;
    const cz = (b[2] + b[5]) * 0.5;

    const unitTex = mats.treadTex.clone();
    unitTex.needsUpdate = true;
    const unitMat = mats.tread.clone();
    unitMat.map = unitTex;
    disposables.push(unitTex, unitMat);

    const tGeo = new THREE.BoxGeometry(len, h, w);
    disposables.push(tGeo);
    const tMesh = new THREE.Mesh(tGeo, unitMat);
    tMesh.position.set(cx, cy, cz);
    tMesh.castShadow = pc;
    tMesh.receiveShadow = true;
    (tb.section === 'bow' ? bowGroup : sternGroup).add(tMesh);

    const wStart = i * wheelsPerTrack;
    for (let k = 0; k < wheelsPerTrack; k++) {
      const wx = b[0] + 18 + (k / (wheelsPerTrack - 1)) * (len - 36);
      const wy = b[1] + 18;
      const wz = cz + tb.side * (w * 0.5 - 3);
      wheelPositions.push({ x: wx, y: wy, z: wz, trackIdx: i });
      _p.set(wx, wy, wz);
      _m4.compose(_p, _q, _s);
      wheelMesh.setMatrixAt(wStart + k, _m4);
    }

    tracks.push({
      index: i,
      driveIndex: tb.driveIdx,
      side: tb.side,
      box: b.slice(),
      center: new THREE.Vector3(cx, cy, cz),
      mesh: tMesh,
      mat: unitMat,
      tex: unitTex,
      state: 'moving',
      wheelAngle: 0,
    });
  }
  wheelMesh.instanceMatrix.needsUpdate = true;

  // 5. Drive covers x4 and glowing hubs x4
  const covers = [];
  const hubs = [];
  for (let d = 0; d < DRIVES.length; d++) {
    const cPart = PARTS.find((p) => p.id === `drive_cover_${d}`);
    const hPart = PARTS.find((p) => p.id === `drive_hub_${d}`);
    const cb = cPart.box;
    const hb = hPart.box;
    const parent = cPart.section === 'bow' ? bowGroup : sternGroup;

    const cGeo = new THREE.BoxGeometry(cb[3] - cb[0], cb[4] - cb[1], cb[5] - cb[2]);
    const hGeo = new THREE.BoxGeometry(hb[3] - hb[0], hb[4] - hb[1], hb[5] - hb[2]);
    disposables.push(cGeo, hGeo);

    const cMesh = new THREE.Mesh(cGeo, mats.paint);
    cMesh.position.set((cb[0] + cb[3]) * 0.5, (cb[1] + cb[4]) * 0.5, (cb[2] + cb[5]) * 0.5);
    cMesh.castShadow = pc;
    cMesh.receiveShadow = true;
    parent.add(cMesh);

    const hMat = mats.glow.hub.clone();
    disposables.push(hMat);
    const hMesh = new THREE.Mesh(hGeo, hMat);
    hMesh.position.set((hb[0] + hb[3]) * 0.5, (hb[1] + hb[4]) * 0.5, (hb[2] + hb[5]) * 0.5);
    parent.add(hMesh);

    covers.push({
      index: d,
      trackIndex: DRIVES[d],
      box: cb.slice(),
      center: cMesh.position.clone(),
      mesh: cMesh,
      hp: cPart.hp,
      alive: true,
    });
    hubs.push({
      index: d,
      trackIndex: DRIVES[d],
      box: hb.slice(),
      center: hMesh.position.clone(),
      mesh: hMesh,
      mat: hMat,
      hp: hPart.hp,
      alive: true,
    });
  }

  // 6. Deck turrets x8 (3 InstancedMeshes: bases, rotating heads+barrels, lamps -> 3 draw calls total)
  const turrets = [];
  const tBaseGeo = new THREE.BoxGeometry(14, 5, 14);
  const tHeadGeo = mergeBoxList(THREE, [
    [-5, -2, -6, 5, 2, 6],
    [-3.5, -0.7, 0.5, -1.3, 1.5, 14.5],
    [1.3, -0.7, 0.5, 3.5, 1.5, 14.5],
  ]);
  const tLampGeo = new THREE.BoxGeometry(4, 1.6, 1.2);
  tLampGeo.translate(0, 1.2, 6.2);
  disposables.push(tBaseGeo, tHeadGeo, tLampGeo);

  const tBaseInst = new THREE.InstancedMesh(tBaseGeo, mats.steel, TURRET_COORDS.length);
  const tHeadInst = new THREE.InstancedMesh(tHeadGeo, mats.paint, TURRET_COORDS.length);
  const tLampInst = new THREE.InstancedMesh(tLampGeo, mats.glow.lamp, TURRET_COORDS.length);
  tBaseInst.castShadow = pc;
  tBaseInst.receiveShadow = true;
  tHeadInst.castShadow = pc;
  tHeadInst.receiveShadow = true;
  sternGroup.add(tBaseInst, tHeadInst, tLampInst);

  const _tAxis = new THREE.Vector3(0, 1, 0);
  const _tQuat = new THREE.Quaternion();
  const _tZero = new THREE.Vector3(0, 0, 0);

  for (let i = 0; i < TURRET_COORDS.length; i++) {
    const tPart = PARTS.find((p) => p.id === `turret_${i}`);
    const [tx, tz] = TURRET_COORDS[i];
    const groupStub = { visible: true };
    const headStub = { rotation: { y: 0 } };

    _p.set(tx, 2.5, tz);
    _m4.compose(_p, _q, _s);
    tBaseInst.setMatrixAt(i, _m4);
    _p.set(tx, 6.0, tz);
    _m4.compose(_p, _q, _s);
    tHeadInst.setMatrixAt(i, _m4);
    tLampInst.setMatrixAt(i, _m4);

    turrets.push({
      index: i,
      box: tPart.box.slice(),
      center: new THREE.Vector3(tx, 4, tz),
      group: groupStub,
      head: headStub,
      hp: tPart.hp,
      alive: true,
    });
  }
  tBaseInst.instanceMatrix.needsUpdate = true;
  tHeadInst.instanceMatrix.needsUpdate = true;
  tLampInst.instanceMatrix.needsUpdate = true;

  // 7. Side hangar doors x2 (z = ±110, x = 20..170, door 120 x 40 m, y = -50..-10)
  const hangarDoors = [];
  const doorGeo = new THREE.BoxGeometry(120, 40, 3);
  doorGeo.translate(0, 20, 0); // pivot at bottom edge y = -50
  disposables.push(doorGeo);
  for (let s = 0; s < 2; s++) {
    const side = s === 0 ? -1 : 1;
    const door = new THREE.Mesh(doorGeo, mats.steel);
    door.position.set(95, -50, side * 110.5);
    door.castShadow = pc;
    door.receiveShadow = true;
    bowGroup.add(door);
    hangarDoors.push({
      side,
      mesh: door,
      openT: 0,
      spawnPos: new THREE.Vector3(95, -30, side * 124),
    });
  }

  // 8. Radiator stacks x3 + recessed valves x3 + recess boxes
  const stacks = [];
  const valves = [];
  const recessBoxes = [];

  for (let i = 0; i < STACK_SPECS.length; i++) {
    const { x: sx, face } = STACK_SPECS[i];
    const sPart = PARTS.find((p) => p.id === `stack_${i}`);
    const vPart = PARTS.find((p) => p.id === `valve_${i}`);

    // Tapered stack built from 4 stepped boxes (26x26 -> 16x12 over 110 m)
    const stackBoxes = [
      [sx - 13, 0, -13, sx + 13, 28, 13],
      [sx - 11.5, 28, -11, sx + 11.5, 58, 11],
      [sx - 10, 58, -9, sx + 10, 86, 9],
      [sx - 8, 86, -6, sx + 8, 110, 6],
    ];
    const rBoxes = makeRecessBoxes(sx, face);
    recessBoxes.push(rBoxes);
    for (let k = 0; k < rBoxes.length; k++) {
      stackBoxes.push(rBoxes[k]);
      localBoxes.push(rBoxes[k].slice());
    }

    const sMesh = addMerged(sternGroup, stackBoxes, mats.steel);

    // Orange glowing louvres on ±X faces
    const louvreBoxes = [];
    for (let ly = 26; ly <= 96; ly += 14) {
      louvreBoxes.push([sx - 12.2, ly, -6, sx - 11.4, ly + 6, 6]);
      louvreBoxes.push([sx + 11.4, ly, -6, sx + 12.2, ly + 6, 6]);
    }
    const louvreMat = mats.glow.hub.clone();
    disposables.push(louvreMat);
    const louvreMesh = addMerged(sternGroup, louvreBoxes, louvreMat, false, false);

    // Red beacon on top
    const bGeo = new THREE.BoxGeometry(4, 4, 4);
    disposables.push(bGeo);
    const beaconMat = mats.glow.lamp.clone();
    disposables.push(beaconMat);
    const beaconMesh = new THREE.Mesh(bGeo, beaconMat);
    beaconMesh.position.set(sx, 112, 0);
    sternGroup.add(beaconMesh);

    // Valve mesh inside recess
    const vb = vPart.box;
    const vGeo = new THREE.BoxGeometry(vb[3] - vb[0], vb[4] - vb[1], vb[5] - vb[2]);
    disposables.push(vGeo);
    const vMat = mats.glow.hub.clone();
    disposables.push(vMat);
    const vMesh = new THREE.Mesh(vGeo, vMat);
    vMesh.position.set((vb[0] + vb[3]) * 0.5, (vb[1] + vb[4]) * 0.5, (vb[2] + vb[5]) * 0.5);
    sternGroup.add(vMesh);

    stacks.push({
      index: i,
      x: sx,
      face,
      box: sPart.box.slice(),
      topPos: new THREE.Vector3(sx, 110, 0),
      mesh: sMesh,
      louvreMesh,
      louvreMat,
      beaconMesh,
      beaconMat,
      state: 'active',
    });

    valves.push({
      index: i,
      stackIndex: i,
      face,
      box: vb.slice(),
      center: vMesh.position.clone(),
      recessBoxes: rBoxes,
      mesh: vMesh,
      mat: vMat,
      hp: vPart.hp,
      alive: true,
    });
  }

  // 9. Bow core hatch (two hinged doors at x = 300..350, y = -30..0, z = -30..30) & bow core
  const hatchLeafGeo = new THREE.BoxGeometry(50, 3, 30);
  disposables.push(hatchLeafGeo);
  const hatchLeft = new THREE.Group();
  hatchLeft.position.set(325, -2, -30);
  const hlMesh = new THREE.Mesh(hatchLeafGeo, mats.paint);
  hlMesh.position.set(0, 0, 15);
  hatchLeft.add(hlMesh);

  const hatchRight = new THREE.Group();
  hatchRight.position.set(325, -2, 30);
  const hrMesh = new THREE.Mesh(hatchLeafGeo, mats.paint);
  hrMesh.position.set(0, 0, -15);
  hatchRight.add(hrMesh);
  bowGroup.add(hatchLeft, hatchRight);

  // Bow core: sphere-ish cluster of 5 overlapping glowing boxes (r = 20 at (325, -15, 0))
  const coreBoxes = [
    [309, -31, -16, 341, 1, 16],
    [305, -25, -10, 345, -5, 10],
    [315, -35, -10, 335, 5, 10],
    [315, -25, -20, 335, -5, 20],
  ];
  const coreMat = mats.glow.hub.clone();
  disposables.push(coreMat);
  const coreMesh = addMerged(bowGroup, coreBoxes, coreMat, false, false);
  const corePart = PARTS.find((p) => p.id === 'bow_core');
  const core = {
    box: corePart.box.slice(),
    center: new THREE.Vector3(325, -15, 0),
    mesh: coreMesh,
    mat: coreMat,
    hp: corePart.hp,
    alive: true,
  };

  let scanFlashT = 0;

  function setTrack(i, state) {
    const tr = tracks[i];
    if (!tr) return;
    tr.state = state;
  }

  function setStack(i, state) {
    const st = stacks[i];
    if (!st) return;
    st.state = state;
    if (state === 'down') {
      st.louvreMat.emissiveIntensity = 0.08;
      st.beaconMat.emissiveIntensity = 0.1;
      valves[i].mesh.visible = false;
    } else {
      st.louvreMat.emissiveIntensity = 2.2;
      st.beaconMat.emissiveIntensity = 2.4;
      valves[i].mesh.visible = true;
    }
  }

  function openHatch(t) {
    const k = Math.max(0, Math.min(1, t));
    const ang = k * 105 * DEG;
    hatchLeft.rotation.x = -ang;
    hatchRight.rotation.x = ang;
  }

  function setHangarOpen(sideIdx, t) {
    const hd = hangarDoors[sideIdx];
    if (!hd) return;
    const k = Math.max(0, Math.min(1, t));
    hd.openT = k;
    hd.mesh.rotation.x = hd.side * k * 78 * DEG;
  }

  function setScanFlash(intensity) {
    scanFlashT = Math.max(0, intensity);
    const boost = scanFlashT * 2.5;
    for (let d = 0; d < DRIVES.length; d++) {
      const tr = tracks[DRIVES[d]];
      if (tr) {
        tr.mat.emissive.setHex(0xff8a3a);
        tr.mat.emissiveIntensity = boost;
      }
    }
    for (let i = 0; i < stacks.length; i++) {
      if (stacks[i].state !== 'down') {
        stacks[i].louvreMat.emissiveIntensity = 2.2 + boost * 1.4;
      }
    }
    core.mat.emissiveIntensity = 2.2 + boost * 1.6;
  }

  function setLurch(pitchRad) {
    body.rotation.z = pitchRad;
  }

  function update(dt, speed) {
    if (dt <= 0) return;
    let wheelsDirty = false;
    for (let i = 0; i < tracks.length; i++) {
      const tr = tracks[i];
      if (tr.state !== 'stopped' && speed > 0.01) {
        tr.tex.offset.y = (tr.tex.offset.y + (speed * dt) / 1.2) % 1;
        tr.wheelAngle -= (speed * dt) / 6;
        wheelsDirty = true;
      }
    }
    if (wheelsDirty) {
      for (let i = 0; i < wheelPositions.length; i++) {
        const wp = wheelPositions[i];
        const tr = tracks[wp.trackIdx];
        _p.set(wp.x, wp.y, wp.z);
        _wQuat.setFromAxisAngle(_wAxis, tr.wheelAngle);
        _m4.compose(_p, _wQuat, _s);
        wheelMesh.setMatrixAt(i, _m4);
      }
      wheelMesh.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < turrets.length; i++) {
      const tu = turrets[i];
      const scl = tu.group.visible ? _s : _tZero;
      _p.set(tu.center.x, 2.5, tu.center.z);
      _m4.compose(_p, _q, scl);
      tBaseInst.setMatrixAt(i, _m4);
      _p.set(tu.center.x, 6.0, tu.center.z);
      _tQuat.setFromAxisAngle(_tAxis, tu.head.rotation.y);
      _m4.compose(_p, _tQuat, scl);
      tHeadInst.setMatrixAt(i, _m4);
      tLampInst.setMatrixAt(i, _m4);
    }
    tBaseInst.instanceMatrix.needsUpdate = true;
    tHeadInst.instanceMatrix.needsUpdate = true;
    tLampInst.instanceMatrix.needsUpdate = true;
  }

  /**
   * Static wreck collision boxes in stage-local space for the split halves (Step 8).
   */
  function getBreakupWreckBoxes(shipX, shipY) {
    const sy = shipY != null ? shipY : (pathH(shipX) + DECK_Y_ABOVE);
    return [
      // Stern half (rolled slightly, stationary)
      [shipX - 360, sy - 110, -115, shipX, sy + 10, 115],
      // Stern command tower leaning
      [shipX - 325, sy, -48, shipX - 195, sy + 165, 48],
      // Bow half (pitched -8 deg and sunk 30 m)
      [shipX, sy - 140, -110, shipX + 355, sy - 24, 110],
    ];
  }

  return {
    group,
    body,
    bowGroup,
    sternGroup,
    towerGroup,
    parts: PARTS,
    boxes: localBoxes,
    tracks,
    stacks,
    covers,
    hubs,
    turrets,
    valves,
    recessBoxes,
    hangarDoors,
    core,
    hatch: { left: hatchLeft, right: hatchRight },
    setTrack,
    setStack,
    openHatch,
    setHangarOpen,
    setScanFlash,
    setLurch,
    update,
    getBreakupWreckBoxes,
    dispose() {
      for (let i = 0; i < disposables.length; i++) disposables[i].dispose();
    },
  };
}
