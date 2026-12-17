// Landship 3D model, part data table, collision boxes, and animation helpers.
// Layer 3 (actors): imports only config and world shape.
// Ship-local coordinates: bow +X, origin at deck centre, deck top y = 0.

import { CONFIG, TIER } from './landship_config.js';
import { DECK_Y_ABOVE, pathH } from './landship_world_shape.js';
import { buildGreebles } from '../stage_greeble.js';   // [2026-12-17] G47 greeble

const S = CONFIG.ship;
const M = CONFIG.world.materials;
const CINE = CONFIG.cine;
const DEG = Math.PI / 180;

export const DRIVES = S.drives;

// Build wedge bow slices: x from 230 to 360 (6 slices)
function buildBowSlices() {
  const bs = S.bowSlices;
  const out = [];
  const dx = (bs.xEnd - bs.xStart) / bs.count;
  for (let i = 0; i < bs.count; i++) {
    const x0 = bs.xStart + i * dx;
    const x1 = x0 + dx;
    const xc = (x0 + x1) * 0.5;
    const u = (xc - bs.xStart) / (bs.xEnd - bs.xStart);
    const halfZ = bs.halfZStart + (bs.halfZEnd - bs.halfZStart) * u;
    const y0 = bs.y0Start + (bs.y0End - bs.y0Start) * u;
    const y1 = xc <= S.flatDeckEndX ? 0 : -S.bowSlopeDrop * ((xc - S.flatDeckEndX) / S.bowSlopeLen);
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

function buildPartsTable() {
  const parts = [];
  // Insert hull_stern, hull_bow, bow slices, then remaining hullParts
  parts.push({ ...S.hullParts[0], box: S.hullParts[0].box.slice() });
  parts.push({ ...S.hullParts[1], box: S.hullParts[1].box.slice() });
  parts.push(...buildBowSlices());
  for (let i = 2; i < S.hullParts.length; i++) {
    parts.push({ ...S.hullParts[i], box: S.hullParts[i].box.slice() });
  }

  // Track units x6
  for (let i = 0; i < S.trackBoxes.length; i++) {
    const t = S.trackBoxes[i];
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
  const dl = S.driveLayout;
  for (let d = 0; d < DRIVES.length; d++) {
    const t = S.trackBoxes[DRIVES[d]];
    const cx = (t.box[0] + t.box[3]) * 0.5;
    const side = t.side;
    const coverBox = side < 0
      ? [cx - dl.coverHalfX, dl.coverY0, -dl.coverZOut, cx + dl.coverHalfX, dl.coverY1, -dl.coverZIn]
      : [cx - dl.coverHalfX, dl.coverY0, dl.coverZIn, cx + dl.coverHalfX, dl.coverY1, dl.coverZOut];
    const hubZ = side * dl.hubZ;
    const hubBox = [cx - dl.hubHalfX, dl.hubY0, hubZ - dl.hubHalfZ, cx + dl.hubHalfX, dl.hubY1, hubZ + dl.hubHalfZ];

    parts.push({
      id: `drive_cover_${d}`,
      kind: 'cover',
      section: t.section,
      driveIndex: d,
      trackIndex: DRIVES[d],
      side,
      box: coverBox,
      hp: S.hp.cover,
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
      hp: S.hp.hub,
      rin: true,
    });
  }

  // Deck turrets x8
  const tl = S.turretLayout;
  for (let i = 0; i < S.turretCoords.length; i++) {
    const [tx, tz] = S.turretCoords[i];
    parts.push({
      id: `turret_${i}`,
      kind: 'turret',
      section: tx >= 0 ? 'bow' : 'stern',
      turretIndex: i,
      box: [tx - tl.halfXZ, 0, tz - tl.halfXZ, tx + tl.halfXZ, tl.height, tz + tl.halfXZ],
      hp: S.hp.turret,
      rin: false,
    });
  }

  // Radiator stacks x3 + recessed valves x3
  const sl = S.stackLayout;
  for (let i = 0; i < S.stackSpecs.length; i++) {
    const { x: sx, face } = S.stackSpecs[i];
    parts.push({
      id: `stack_${i}`,
      kind: 'stack',
      section: 'stern',
      stackIndex: i,
      face,
      box: [sx - sl.halfXZ, 0, -sl.halfXZ, sx + sl.halfXZ, sl.height, sl.halfXZ],
      hp: Infinity,
      rin: false,
    });
    const vz0 = face < 0 ? -sl.valveZFar : sl.valveZNear;
    const vz1 = face < 0 ? -sl.valveZNear : sl.valveZFar;
    parts.push({
      id: `valve_${i}`,
      kind: 'valve',
      section: 'stern',
      stackIndex: i,
      face,
      box: [sx - sl.valveHalfX, sl.valveY0, vz0, sx + sl.valveHalfX, sl.valveY1, vz1],
      hp: S.hp.valve,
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
  const iA = unit.index;
  const vc = pA.count;
  const ic = iA.count;
  const totalV = boxList.length * vc;
  const totalI = boxList.length * ic;

  const pos = new Float32Array(totalV * 3);
  const nrm = new Float32Array(totalV * 3);
  const uv = new Float32Array(totalV * 2);
  const idx = totalV > S.u16Max ? new Uint32Array(totalI) : new Uint16Array(totalI);

  for (let s = 0; s < boxList.length; s++) {
    const b = boxList[s];
    const sx = Math.max(S.minBoxDim, b[3] - b[0]);
    const sy = Math.max(S.minBoxDim, b[4] - b[1]);
    const sz = Math.max(S.minBoxDim, b[5] - b[2]);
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
      const nx = Math.abs(nA.getX(i));
      const ny = Math.abs(nA.getY(i));
      if (nx > 0.5) {
        uv[o2] = (pos[o3 + 2] + S.uvOriginX) / S.uvTileM;
        uv[o2 + 1] = (pos[o3 + 1] + S.uvOriginYZ) / S.uvTileM;
      } else if (ny > 0.5) {
        uv[o2] = (pos[o3] + S.uvOriginX) / S.uvTileM;
        uv[o2 + 1] = (pos[o3 + 2] + S.uvOriginYZ) / S.uvTileM;
      } else {
        uv[o2] = (pos[o3] + S.uvOriginX) / S.uvTileM;
        uv[o2 + 1] = (pos[o3 + 1] + S.uvOriginYZ) / S.uvTileM;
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
  const sl = S.stackLayout;
  const zNear = face < 0 ? -sl.recessZNear : sl.recessZNear;
  const zFar = face < 0 ? -sl.recessZFar : sl.recessZFar;
  const zMin = Math.min(zNear, zFar);
  const zMax = Math.max(zNear, zFar);
  const zBack0 = face < 0 ? -sl.recessZNear : sl.recessBackInner;
  const zBack1 = face < 0 ? -sl.recessBackInner : sl.recessZNear;
  return [
    [sx - sl.recessHalfX, sl.recessRoofY0, zMin, sx + sl.recessHalfX, sl.recessRoofY1, zMax],
    [sx - sl.recessHalfX, 0, zMin, sx - sl.recessWallInX, sl.recessRoofY1, zMax],
    [sx + sl.recessWallInX, 0, zMin, sx + sl.recessHalfX, sl.recessRoofY1, zMax],
    [sx - sl.recessHalfX, 0, zBack0, sx + sl.recessHalfX, sl.recessRoofY1, zBack1],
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
  const tier = pc ? TIER.pc : TIER.phone;
  const dc = S.decor;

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
  towerGroup.position.set(S.towerPivotX, 0, 0);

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

  const localBoxes = [];

  // 1. Hull, keel, catapult, tower from PARTS
  for (let i = 0; i < PARTS.length; i++) {
    const p = PARTS[i];
    if (p.kind === 'hull' || p.kind === 'keel' || p.kind === 'catapult' || p.kind === 'tower' || p.kind === 'track' || p.kind === 'stack') {
      localBoxes.push(p.box.slice());
    }
    if (p.kind === 'hull' || p.kind === 'keel') {
      if (p.section === 'stern') sternSteel.push(p.box);
      else bowSteel.push(p.box);
    } else if (p.kind === 'catapult') {
      sternSteel.push(p.box);
      for (let k = 0; k < dc.catapultRails.length; k++) sternBrass.push(dc.catapultRails[k]);
    } else if (p.kind === 'tower') {
      const ox = -S.towerPivotX;
      towerSteel.push([p.box[0] + ox, p.box[1], p.box[2], p.box[3] + ox, p.box[4], p.box[5]]);
    }
  }

  for (let i = 0; i < dc.sternPaint.length; i++) sternPaint.push(dc.sternPaint[i]);
  for (let i = 0; i < dc.bowPaint.length; i++) bowPaint.push(dc.bowPaint[i]);
  for (let i = 0; i < dc.towerPaint.length; i++) towerPaint.push(dc.towerPaint[i]);
  for (let i = 0; i < dc.towerGlass.length; i++) towerGlass.push(dc.towerGlass[i]);
  for (let i = 0; i < dc.towerMasts.length; i++) towerSteel.push(dc.towerMasts[i]);
  for (let i = 0; i < dc.towerBrass.length; i++) towerBrass.push(dc.towerBrass[i]);
  for (let i = 0; i < dc.sternBrass.length; i++) sternBrass.push(dc.sternBrass[i]);
  for (let i = 0; i < dc.bowBrass.length; i++) bowBrass.push(dc.bowBrass[i]);

  if (tier.seams) {
    const sm = dc.seams;
    for (let x = sm.sternStart; x < 0; x += sm.step) {
      sternSteel.push([x - sm.sideHalfW, sm.sideY0, -sm.sideZOut, x + sm.sideHalfW, sm.sideY1, -sm.sideZIn]);
      sternSteel.push([x - sm.sideHalfW, sm.sideY0, sm.sideZIn, x + sm.sideHalfW, sm.sideY1, sm.sideZOut]);
      sternSteel.push([x - sm.deckHalfW, 0, -sm.deckHalfZ, x + sm.deckHalfW, sm.deckH, sm.deckHalfZ]);
    }
    for (let x = sm.bowStart; x <= sm.bowEnd; x += sm.step) {
      bowSteel.push([x - sm.sideHalfW, sm.sideY0, -sm.sideZOut, x + sm.sideHalfW, sm.sideY1, -sm.sideZIn]);
      bowSteel.push([x - sm.sideHalfW, sm.sideY0, sm.sideZIn, x + sm.sideHalfW, sm.sideY1, sm.sideZOut]);
      bowSteel.push([x - sm.deckHalfW, 0, -sm.deckHalfZ, x + sm.deckHalfW, sm.deckH, sm.deckHalfZ]);
    }
  }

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

  // [2026-12-17] G47 greeble（G46 I2）：船体の横腹、塗装の 2 本の帯のあいだ（y −42〜−26）に点検口・配電箱を並べる。前後の塊ごとに 1 つ（壊れて分かれても付いていく）
  for (const [grp, x0, x1, seed] of [[sternGroup, -354, -6, 4701], [bowGroup, 6, 224, 4702]]) {
    const side = (sgn, sd) => ({ o: [(x0 + x1) / 2, -34, sgn * 110], u: [sgn, 0, 0], n: [0, 0, sgn], w: x1 - x0, h: 16, seed: sd, density: 0.3, minSize: 2.5, maxSize: 7, depthMin: 0.9, depthK: 0.3 });
    const gm = buildGreebles(THREE, [side(1, seed), side(-1, seed + 50)], mats.steel, { phone: !pc, name: 'g47_greebles' });
    if (gm) { gm.castShadow = false; disposables.push(gm.userData.greebleGeo); grp.add(gm); }
  }

  // 2. PC details: rivets & deck railings
  const _m4 = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3(1, 1, 1);

  if (tier.rivets > 0) {
    const rv = dc.rivets;
    const rivetGeo = new THREE.CylinderGeometry(rv.radius, rv.radius, rv.height, rv.segs);
    rivetGeo.rotateX(Math.PI / 2);
    disposables.push(rivetGeo);
    const rivetMesh = new THREE.InstancedMesh(rivetGeo, mats.steel, tier.rivets);
    rivetMesh.castShadow = false;
    rivetMesh.receiveShadow = false;
    let rIdx = 0;
    for (let side = -1; side <= 1 && rIdx < tier.rivets; side += 2) {
      for (let x = rv.xStart; x <= rv.xEnd && rIdx < tier.rivets; x += rv.xStep) {
        for (let row = 0; row < rv.rows && rIdx < tier.rivets; row++) {
          const y = rv.yStart + row * rv.yStep;
          _p.set(x, y, side * rv.z);
          _m4.compose(_p, _q, _s);
          rivetMesh.setMatrixAt(rIdx++, _m4);
        }
      }
    }
    rivetMesh.count = rIdx;
    rivetMesh.instanceMatrix.needsUpdate = true;
    sternGroup.add(rivetMesh);
  }

  if (tier.railings > 0) {
    const rlCfg = dc.railings;
    const railGeo = new THREE.BoxGeometry(rlCfg.size[0], rlCfg.size[1], rlCfg.size[2]);
    disposables.push(railGeo);
    const railMesh = new THREE.InstancedMesh(railGeo, mats.brass, tier.railings);
    let rl = 0;
    for (let side = -1; side <= 1; side += 2) {
      for (let x = rlCfg.xStart; x <= rlCfg.xEnd && rl < tier.railings; x += rlCfg.xStep) {
        _p.set(x, rlCfg.y, side * rlCfg.z);
        _m4.compose(_p, _q, _s);
        railMesh.setMatrixAt(rl++, _m4);
      }
    }
    railMesh.count = rl;
    railMesh.instanceMatrix.needsUpdate = true;
    sternGroup.add(railMesh);
  }

  // 3. Glowing window lights on command tower
  const wn = dc.windows;
  const winGeo = new THREE.BoxGeometry(wn.size[0], wn.size[1], wn.size[2]);
  disposables.push(winGeo);
  const winMesh = new THREE.InstancedMesh(winGeo, mats.glow.bridge, wn.max);
  let wi = 0;
  for (let row = 0; row < wn.rows && wi < wn.max; row++) {
    const wy = wn.yStart + row * wn.yStep;
    for (let col = 0; col < wn.cols && wi < wn.max; col++) {
      const side = col < wn.colsPerSide ? -1 : 1;
      const wx = wn.xStart + (col % wn.colsPerSide) * wn.xStep;
      const wz = side * (row === wn.bridgeRow ? wn.zBridge : wn.zBody);
      _p.set(wx, wy, wz);
      _m4.compose(_p, _q, _s);
      winMesh.setMatrixAt(wi++, _m4);
    }
  }
  winMesh.count = wi;
  winMesh.instanceMatrix.needsUpdate = true;
  towerGroup.add(winMesh);

  // 4. Track units x6 + wheels
  const tracks = [];
  const wh = dc.wheels;
  const wheelGeo = new THREE.CylinderGeometry(wh.radius, wh.radius, wh.width, tier.wheelSegs);
  wheelGeo.rotateX(Math.PI / 2);
  disposables.push(wheelGeo);
  const wheelMesh = new THREE.InstancedMesh(wheelGeo, mats.steel, S.trackBoxes.length * wh.perTrack);
  wheelMesh.castShadow = pc;
  wheelMesh.receiveShadow = true;
  sternGroup.add(wheelMesh);

  const _wAxis = new THREE.Vector3(0, 0, 1);
  const _wQuat = new THREE.Quaternion();
  const wheelPositions = [];

  for (let i = 0; i < S.trackBoxes.length; i++) {
    const tb = S.trackBoxes[i];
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

    const wStart = i * wh.perTrack;
    for (let k = 0; k < wh.perTrack; k++) {
      const wx = b[0] + wh.endMargin + (k / (wh.perTrack - 1)) * (len - wh.endSpan);
      const wy = b[1] + wh.yOff;
      const wz = cz + tb.side * (w * 0.5 - wh.zInset);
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

  // 6. Deck turrets x8
  const tl = S.turretLayout;
  const turrets = [];
  const tBaseGeo = new THREE.BoxGeometry(tl.baseSize[0], tl.baseSize[1], tl.baseSize[2]);
  const tHeadGeo = mergeBoxList(THREE, tl.headBoxes);
  const tLampGeo = new THREE.BoxGeometry(tl.lampSize[0], tl.lampSize[1], tl.lampSize[2]);
  tLampGeo.translate(tl.lampOffset[0], tl.lampOffset[1], tl.lampOffset[2]);
  disposables.push(tBaseGeo, tHeadGeo, tLampGeo);

  const tBaseInst = new THREE.InstancedMesh(tBaseGeo, mats.steel, S.turretCoords.length);
  const tHeadInst = new THREE.InstancedMesh(tHeadGeo, mats.paint, S.turretCoords.length);
  const tLampInst = new THREE.InstancedMesh(tLampGeo, mats.glow.lamp, S.turretCoords.length);
  tBaseInst.castShadow = pc;
  tBaseInst.receiveShadow = true;
  tHeadInst.castShadow = pc;
  tHeadInst.receiveShadow = true;
  sternGroup.add(tBaseInst, tHeadInst, tLampInst);

  const _tAxis = new THREE.Vector3(0, 1, 0);
  const _tQuat = new THREE.Quaternion();
  const _tZero = new THREE.Vector3(0, 0, 0);

  for (let i = 0; i < S.turretCoords.length; i++) {
    const tPart = PARTS.find((p) => p.id === `turret_${i}`);
    const [tx, tz] = S.turretCoords[i];
    const groupStub = { visible: true };
    const headStub = { rotation: { y: 0 } };

    _p.set(tx, tl.baseY, tz);
    _m4.compose(_p, _q, _s);
    tBaseInst.setMatrixAt(i, _m4);
    _p.set(tx, tl.headY, tz);
    _m4.compose(_p, _q, _s);
    tHeadInst.setMatrixAt(i, _m4);
    tLampInst.setMatrixAt(i, _m4);

    turrets.push({
      index: i,
      box: tPart.box.slice(),
      center: new THREE.Vector3(tx, tl.centerY, tz),
      group: groupStub,
      head: headStub,
      hp: tPart.hp,
      alive: true,
    });
  }
  tBaseInst.instanceMatrix.needsUpdate = true;
  tHeadInst.instanceMatrix.needsUpdate = true;
  tLampInst.instanceMatrix.needsUpdate = true;

  // 7. Side hangar doors x2
  const hg = S.hangar;
  const hangarDoors = [];
  const doorGeo = new THREE.BoxGeometry(hg.doorSize[0], hg.doorSize[1], hg.doorSize[2]);
  doorGeo.translate(0, hg.pivotYOff, 0);
  disposables.push(doorGeo);
  for (let s = 0; s < 2; s++) {
    const side = s === 0 ? -1 : 1;
    const door = new THREE.Mesh(doorGeo, mats.steel);
    door.position.set(hg.posX, hg.posY, side * hg.posZ);
    door.castShadow = pc;
    door.receiveShadow = true;
    bowGroup.add(door);
    hangarDoors.push({
      side,
      mesh: door,
      openT: 0,
      spawnPos: new THREE.Vector3(hg.spawnX, hg.spawnY, side * hg.spawnZ),
    });
  }

  // 8. Radiator stacks x3 + recessed valves x3 + recess boxes
  const sl = S.stackLayout;
  const stacks = [];
  const valves = [];
  const recessBoxes = [];

  for (let i = 0; i < S.stackSpecs.length; i++) {
    const { x: sx, face } = S.stackSpecs[i];
    const sPart = PARTS.find((p) => p.id === `stack_${i}`);
    const vPart = PARTS.find((p) => p.id === `valve_${i}`);

    const stackBoxes = sl.tiers.map((tr) => [sx - tr.hx, tr.y0, -tr.hz, sx + tr.hx, tr.y1, tr.hz]);
    const rBoxes = makeRecessBoxes(sx, face);
    recessBoxes.push(rBoxes);
    for (let k = 0; k < rBoxes.length; k++) {
      stackBoxes.push(rBoxes[k]);
      localBoxes.push(rBoxes[k].slice());
    }

    const sMesh = addMerged(sternGroup, stackBoxes, mats.steel);

    const louvreBoxes = [];
    for (let ly = sl.louvreYStart; ly <= sl.louvreYEnd; ly += sl.louvreYStep) {
      louvreBoxes.push([sx - sl.louvreXOut, ly, -sl.louvreHalfZ, sx - sl.louvreXIn, ly + sl.louvreH, sl.louvreHalfZ]);
      louvreBoxes.push([sx + sl.louvreXIn, ly, -sl.louvreHalfZ, sx + sl.louvreXOut, ly + sl.louvreH, sl.louvreHalfZ]);
    }
    const louvreMat = mats.glow.hub.clone();
    disposables.push(louvreMat);
    const louvreMesh = addMerged(sternGroup, louvreBoxes, louvreMat, false, false);

    const bGeo = new THREE.BoxGeometry(sl.beaconSize, sl.beaconSize, sl.beaconSize);
    disposables.push(bGeo);
    const beaconMat = mats.glow.lamp.clone();
    disposables.push(beaconMat);
    const beaconMesh = new THREE.Mesh(bGeo, beaconMat);
    beaconMesh.position.set(sx, sl.beaconY, 0);
    sternGroup.add(beaconMesh);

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
      topPos: new THREE.Vector3(sx, sl.height, 0),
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

  // 9. Bow core hatch & bow core
  const ht = S.hatch;
  const hatchLeafGeo = new THREE.BoxGeometry(ht.leafSize[0], ht.leafSize[1], ht.leafSize[2]);
  disposables.push(hatchLeafGeo);
  const hatchLeft = new THREE.Group();
  hatchLeft.position.set(ht.pivotX, ht.pivotY, -ht.pivotZ);
  const hlMesh = new THREE.Mesh(hatchLeafGeo, mats.paint);
  hlMesh.position.set(0, 0, ht.leafOffsetZ);
  hatchLeft.add(hlMesh);

  const hatchRight = new THREE.Group();
  hatchRight.position.set(ht.pivotX, ht.pivotY, ht.pivotZ);
  const hrMesh = new THREE.Mesh(hatchLeafGeo, mats.paint);
  hrMesh.position.set(0, 0, -ht.leafOffsetZ);
  hatchRight.add(hrMesh);
  bowGroup.add(hatchLeft, hatchRight);

  const coreMat = mats.glow.hub.clone();
  disposables.push(coreMat);
  const coreMesh = addMerged(bowGroup, S.core.boxes, coreMat, false, false);
  const corePart = PARTS.find((p) => p.id === 'bow_core');
  const core = {
    box: corePart.box.slice(),
    center: new THREE.Vector3(S.core.center[0], S.core.center[1], S.core.center[2]),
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
      st.louvreMat.emissiveIntensity = sl.downLouvreEmissive;
      st.beaconMat.emissiveIntensity = sl.downBeaconEmissive;
      valves[i].mesh.visible = false;
    } else {
      st.louvreMat.emissiveIntensity = M.glowHub.emissiveIntensity;
      st.beaconMat.emissiveIntensity = M.glowLamp.emissiveIntensity;
      valves[i].mesh.visible = true;
    }
  }

  function openHatch(t) {
    const k = Math.max(0, Math.min(1, t));
    const ang = k * ht.maxOpenDeg * DEG;
    hatchLeft.rotation.x = -ang;
    hatchRight.rotation.x = ang;
  }

  function setHangarOpen(sideIdx, t) {
    const hd = hangarDoors[sideIdx];
    if (!hd) return;
    const k = Math.max(0, Math.min(1, t));
    hd.openT = k;
    hd.mesh.rotation.x = hd.side * k * hg.maxOpenDeg * DEG;
  }

  function setScanFlash(intensity) {
    scanFlashT = Math.max(0, intensity);
    const boost = scanFlashT * CINE.scanBoost;
    for (let d = 0; d < DRIVES.length; d++) {
      const tr = tracks[DRIVES[d]];
      if (tr) {
        tr.mat.emissive.setHex(CINE.scanColor);
        tr.mat.emissiveIntensity = boost;
      }
    }
    for (let i = 0; i < stacks.length; i++) {
      if (stacks[i].state !== 'down') {
        stacks[i].louvreMat.emissiveIntensity = M.glowHub.emissiveIntensity + boost * CINE.scanLouvreMult;
      }
    }
    core.mat.emissiveIntensity = M.glowHub.emissiveIntensity + boost * CINE.scanCoreMult;
  }

  function setLurch(pitchRad) {
    body.rotation.z = pitchRad;
  }

  function update(dt, speed) {
    if (dt <= 0) return;
    const ta = S.trackAnim;
    let wheelsDirty = false;
    for (let i = 0; i < tracks.length; i++) {
      const tr = tracks[i];
      if (tr.state !== 'stopped' && speed > ta.minSpeed) {
        tr.tex.offset.y = (tr.tex.offset.y + (speed * dt) / ta.uvSpeedDiv) % 1;
        tr.wheelAngle -= (speed * dt) / ta.wheelRadDiv;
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
      _p.set(tu.center.x, tl.baseY, tu.center.z);
      _m4.compose(_p, _q, scl);
      tBaseInst.setMatrixAt(i, _m4);
      _p.set(tu.center.x, tl.headY, tu.center.z);
      _tQuat.setFromAxisAngle(_tAxis, tu.head.rotation.y);
      _m4.compose(_p, _tQuat, scl);
      tHeadInst.setMatrixAt(i, _m4);
      tLampInst.setMatrixAt(i, _m4);
    }
    tBaseInst.instanceMatrix.needsUpdate = true;
    tHeadInst.instanceMatrix.needsUpdate = true;
    tLampInst.instanceMatrix.needsUpdate = true;
  }

  function getBreakupWreckBoxes(shipX, shipY) {
    const sy = shipY != null ? shipY : (pathH(shipX) + DECK_Y_ABOVE);
    return S.breakupWreckBoxes.map((b) => [
      shipX + b[0], sy + b[1], b[2],
      shipX + b[3], sy + b[4], b[5],
    ]);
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
