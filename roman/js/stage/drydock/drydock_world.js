// drydock_world.js — Static ship & dock geometry, instanced lights, exit panel,
// standable surfaces, and static Collider shapes with 300m broadphase culling.
// Layer 2 (world): imports only drydock_config.js and ../stage_collide.js.
// Does NOT know phases, hostiles, or radio lines.

import { CONFIG, TIER } from './drydock_config.js';
import { Collider } from '../stage_collide.js';
import { makeLightConeMaterial } from '../stage_lightcone.js';   // [2026-12-17] G47 S7

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mergeBoxSpecs(THREE, specs) {
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const posAttr = unit.attributes.position;
  const nrmAttr = unit.attributes.normal;
  const idxAttr = unit.index;
  const vCount = posAttr.count;
  const iCount = idxAttr.count;

  const positions = new Float32Array(specs.length * vCount * 3);
  const normals = new Float32Array(specs.length * vCount * 3);
  const colors = new Float32Array(specs.length * vCount * 3);
  const indices = new Uint32Array(specs.length * iCount);
  const col = new THREE.Color();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (let s = 0; s < specs.length; s++) {
    const sp = specs[s];
    col.setHex(sp.color != null ? sp.color : 0xFFFFFF);
    e.set(sp.rx || 0, sp.ry || 0, sp.rz || 0);
    q.setFromEuler(e);
    const vOff = s * vCount;
    for (let i = 0; i < vCount; i++) {
      const o = (vOff + i) * 3;
      v.set(posAttr.getX(i) * sp.w, posAttr.getY(i) * sp.h, posAttr.getZ(i) * sp.d).applyQuaternion(q);
      n.set(nrmAttr.getX(i), nrmAttr.getY(i), nrmAttr.getZ(i)).applyQuaternion(q).normalize();
      positions[o] = v.x + (sp.x || 0);
      positions[o + 1] = v.y + (sp.y || 0);
      positions[o + 2] = v.z + (sp.z || 0);
      normals[o] = n.x;
      normals[o + 1] = n.y;
      normals[o + 2] = n.z;
      colors[o] = col.r;
      colors[o + 1] = col.g;
      colors[o + 2] = col.b;
    }
    const iOff = s * iCount;
    for (let i = 0; i < iCount; i++) {
      indices[iOff + i] = idxAttr.getX(i) + vOff;
    }
  }
  unit.dispose();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
}

// Octagon face definitions around X axis (outer 180 Z x 220 Y -> halfZ=90, halfY=110)
// Corners: top (+-45, +110), side (+-90, +-55), bottom (+-45, -110)
const OCT_FACES = [
  { cy: 110, cz: 0, w: 90, rx: 0, topStandable: true },                                  // 0: top
  { cy: 82.5, cz: 67.5, w: 71.06, rx: Math.atan2(55, 45), topStandable: false },         // 1: top +Z diag
  { cy: 0, cz: 90, w: 110, rx: Math.PI * 0.5, topStandable: false },                      // 2: +Z side
  { cy: -82.5, cz: 67.5, w: 71.06, rx: Math.PI - Math.atan2(55, 45), topStandable: false }, // 3: bot +Z diag
  { cy: -110, cz: 0, w: 90, rx: Math.PI, topStandable: false },                          // 4: bottom
  { cy: -82.5, cz: -67.5, w: 71.06, rx: -Math.PI + Math.atan2(55, 45), topStandable: false }, // 5: bot -Z diag
  { cy: 0, cz: -90, w: 110, rx: -Math.PI * 0.5, topStandable: false },                   // 6: -Z side
  { cy: 82.5, cz: -67.5, w: 71.06, rx: -Math.atan2(55, 45), topStandable: false },       // 7: top -Z diag
];

const OCT_CORNERS = [
  [110, 45], [55, 90], [-55, 90], [-110, 45],
  [-110, -45], [-55, -90], [55, -90], [110, -45],
];

export function buildWorld(THREE, opts = {}) {
  const pc = opts.pc != null ? !!opts.pc : !opts.phone;
  const tier = pc ? TIER.pc : TIER.phone;
  const C = CONFIG;
  const group = new THREE.Group();
  group.name = 'drydock_world';

  const collider = new Collider(THREE);
  const disposables = [];
  const staticCullList = []; // { handle, x, y, z, r }
  const standableSurfaces = []; // { x0, x1, y, z0, z1 }

  const registerStaticBox = (cx, cy, cz, hx, hy, hz, standable = false) => {
    const handle = collider.addBox(
      new THREE.Vector3(cx, cy, cz),
      new THREE.Vector3(hx, hy, hz),
      null,
    );
    staticCullList.push({
      handle,
      x: cx,
      y: cy,
      z: cz,
      r: Math.hypot(hx, hy, hz),
    });
    if (standable) {
      standableSurfaces.push({
        x0: cx - hx,
        x1: cx + hx,
        y: cy + hy,
        z0: cz - hz,
        z1: cz + hz,
      });
    }
    return handle;
  };

  // Materials (shared, low draw-call count)
  const matSteel = new THREE.MeshStandardMaterial({
    color: C.colors.frameSteel,
    roughness: 0.72,
    metalness: 0.55,
  });
  const matPlating = new THREE.MeshStandardMaterial({
    vertexColors: false,
    color: 0xFFFFFF,
    roughness: 0.68,
    metalness: 0.42,
  });
  const matVertex = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.75,
    metalness: 0.38,
  });
  const matRedLamp = new THREE.MeshBasicMaterial({ color: C.colors.redLamp, fog: false });
  const matFloodBulb = new THREE.MeshBasicMaterial({ color: C.colors.floodLight, fog: false });
  // [2026-12-17] G47 S7：光源が明るく先へ薄れ、縁が消える円すい（前は全体が同じ薄さ 0.11）
  const matFloodCone = makeLightConeMaterial(THREE, { color: C.colors.floodLight, k: pc ? 0.42 : 0.38, phone: !pc });
  disposables.push(matSteel, matPlating, matVertex, matRedLamp, matFloodBulb, matFloodCone);

  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3(1, 1, 1);
  const euler = new THREE.Euler();
  const col = new THREE.Color();

  // 1. Hull frames x41 (every 40m from x=-800..+800) -> 1 InstancedMesh
  const frameSpecs = OCT_FACES.map((f) => ({
    w: C.ship.frameSection,
    h: C.ship.frameSection,
    d: f.w,
    x: 0,
    y: f.cy,
    z: f.cz,
    rx: f.rx,
    color: C.colors.frameSteel,
  }));
  const frameGeo = mergeBoxSpecs(THREE, frameSpecs);
  const frameInst = new THREE.InstancedMesh(frameGeo, matSteel, C.ship.frameCount);
  frameInst.name = 'hull_frames';
  for (let i = 0; i < C.ship.frameCount; i++) {
    const x = C.ship.sternX + i * C.ship.frameStepX;
    pos.set(x, 0, 0);
    m4.compose(pos, quat, scl);
    frameInst.setMatrixAt(i, m4);
  }
  frameInst.instanceMatrix.needsUpdate = true;
  group.add(frameInst);
  disposables.push(frameGeo);

  // 2. Keel truss (every 20m from x=-800..+800) -> 1 InstancedMesh + 1 collider box
  const keelCount = Math.floor((C.ship.bowX - C.ship.sternX) / C.ship.keelStepX);
  const keelGeo = mergeBoxSpecs(THREE, [
    { w: C.ship.keelStepX - 2, h: 4, d: C.ship.keelZHalf * 2, x: 0, y: C.ship.keelYMin + 2, z: 0, color: C.colors.keelSteel },
    { w: C.ship.keelStepX - 2, h: 4, d: C.ship.keelZHalf * 2, x: 0, y: C.ship.keelYMax - 2, z: 0, color: C.colors.keelSteel },
    { w: 3, h: 20, d: 3, x: -7, y: -90, z: C.ship.keelZHalf - 2, color: C.colors.keelSteel },
    { w: 3, h: 20, d: 3, x: 7, y: -90, z: -C.ship.keelZHalf + 2, color: C.colors.keelSteel },
  ]);
  const keelInst = new THREE.InstancedMesh(keelGeo, matVertex, keelCount);
  keelInst.name = 'keel_truss';
  for (let i = 0; i < keelCount; i++) {
    const x = C.ship.sternX + (i + 0.5) * C.ship.keelStepX;
    pos.set(x, 0, 0);
    m4.compose(pos, quat, scl);
    keelInst.setMatrixAt(i, m4);
  }
  keelInst.instanceMatrix.needsUpdate = true;
  group.add(keelInst);
  disposables.push(keelGeo);
  registerStaticBox(0, -90, 0, 800, 10, C.ship.keelZHalf, false);

  // 3. Stringers x8 (visual only) -> 1 InstancedMesh
  const shipLen = C.ship.bowX - C.ship.sternX;
  const stringerGeo = new THREE.BoxGeometry(shipLen, 2.2, 2.2);
  const stringerInst = new THREE.InstancedMesh(stringerGeo, matSteel, OCT_CORNERS.length);
  stringerInst.name = 'stringers';
  for (let i = 0; i < OCT_CORNERS.length; i++) {
    pos.set(0, OCT_CORNERS[i][0], OCT_CORNERS[i][1]);
    m4.compose(pos, quat, scl);
    stringerInst.setMatrixAt(i, m4);
  }
  stringerInst.instanceMatrix.needsUpdate = true;
  group.add(stringerInst);
  disposables.push(stringerGeo);

  // 4. Hull plating (deterministic mulberry32(5107)) + exit panel
  const randPlate = mulberry32(C.seeds.plating);
  const randPatch = mulberry32(C.seeds.platingPatches);
  const bayCount = C.ship.frameCount - 1; // 40 bays
  const plateEntries = [];
  let exitPanelMesh = null;
  let exitPanelCollider = null;

  for (let b = 0; b < bayCount; b++) {
    const x0 = C.ship.sternX + b * C.ship.frameStepX;
    const x1 = x0 + C.ship.frameStepX;
    const cx = (x0 + x1) * 0.5;
    const isSternCap = x0 >= C.ship.sternCapXMin && x1 <= C.ship.sternCapXMax;
    const isBowRing = x0 >= C.ship.bowRingXMin && x1 <= C.ship.bowRingXMax;
    const isBowEnd = x1 > C.ship.bowRingXMax;

    for (let f = 0; f < OCT_FACES.length; f++) {
      const r = randPlate();
      const pColor = randPatch() < 0.22 ? C.colors.redOxide : C.colors.primerGreen;
      // Never on the 2 bow faces nearest bow opening (side faces 2 & 6 at x1 > 760)
      if (isBowEnd && (f === 2 || f === 6)) continue;

      const isExitSlot = (f === 2 && x0 >= C.ship.exitPanel.xMin && x1 <= C.ship.exitPanel.xMax);
      const exists = isSternCap || isBowRing || isExitSlot || (r < C.ship.platingChance);
      if (!exists) continue;

      const face = OCT_FACES[f];
      if (isExitSlot) {
        // Dedicated removable mesh & collider for Phase 6 blowout
        const epGeo = new THREE.BoxGeometry(C.ship.frameStepX, C.ship.platingThickness, C.ship.exitPanel.holeSize);
        const epMat = new THREE.MeshStandardMaterial({ color: C.colors.primerGreen, roughness: 0.68, metalness: 0.42 });
        exitPanelMesh = new THREE.Mesh(epGeo, epMat);
        exitPanelMesh.name = 'exit_panel';
        exitPanelMesh.position.set(cx, C.ship.exitPanel.centerY, face.cz);
        exitPanelMesh.rotation.x = face.rx;
        group.add(exitPanelMesh);
        disposables.push(epGeo, epMat);
        exitPanelCollider = collider.addBox(
          new THREE.Vector3(cx, C.ship.exitPanel.centerY, face.cz),
          new THREE.Vector3(C.ship.frameStepX * 0.5, C.ship.exitPanel.holeSize * 0.5, C.ship.platingThickness * 0.5),
          null,
        );
        continue;
      }

      plateEntries.push({ cx, f, face, color: pColor });
      // Add static collider for top/bottom/side axis-aligned faces (keeps shape count < 300)
      if (f === 0 || f === 4) {
        registerStaticBox(cx, face.cy, 0, C.ship.frameStepX * 0.5, C.ship.platingThickness * 0.5, face.w * 0.5, f === 0);
      } else if (f === 2 || f === 6) {
        registerStaticBox(cx, 0, face.cz, C.ship.frameStepX * 0.5, face.w * 0.5, C.ship.platingThickness * 0.5, false);
      }
    }
  }

  const plateGeo = new THREE.BoxGeometry(C.ship.frameStepX - 0.5, C.ship.platingThickness, 1);
  const plateInst = new THREE.InstancedMesh(plateGeo, matPlating, Math.max(1, plateEntries.length));
  plateInst.name = 'hull_plating';
  for (let i = 0; i < plateEntries.length; i++) {
    const pe = plateEntries[i];
    pos.set(pe.cx, pe.face.cy, pe.face.cz);
    euler.set(pe.face.rx, 0, 0);
    quat.setFromEuler(euler);
    scl.set(1, 1, pe.face.w);
    m4.compose(pos, quat, scl);
    plateInst.setMatrixAt(i, m4);
    col.setHex(pe.color);
    plateInst.setColorAt(i, col);
  }
  plateInst.count = plateEntries.length;
  plateInst.instanceMatrix.needsUpdate = true;
  if (plateInst.instanceColor) plateInst.instanceColor.needsUpdate = true;
  group.add(plateInst);
  disposables.push(plateGeo);
  scl.set(1, 1, 1);
  quat.identity();

  // 5. Inner decks (seed 5108, max 2 consecutive bays on same side)
  const randDeck = mulberry32(C.seeds.innerDecks);
  const deckEntries = [];
  let lastSide = 1;
  let sameSideRun = 0;
  for (let b = 0; b < bayCount; b++) {
    const x0 = C.ship.sternX + b * C.ship.frameStepX;
    if (x0 < C.ship.innerDeckXMin || x0 >= C.ship.innerDeckXMax) continue;
    if (randDeck() >= C.ship.innerDeckChance) {
      sameSideRun = 0;
      continue;
    }
    let side = -lastSide;
    if (sameSideRun >= C.ship.innerDeckMaxConsecutive) side = -lastSide;
    if (side === lastSide) sameSideRun++;
    else sameSideRun = 1;
    lastSide = side;
    const cx = x0 + C.ship.frameStepX * 0.5;
    const cz = side * C.ship.innerDeckHalfZ * 0.5;
    deckEntries.push({ cx, cz });
    registerStaticBox(cx, 0, cz, C.ship.frameStepX * 0.5, C.ship.innerDeckThickness * 0.5, C.ship.innerDeckHalfZ * 0.5, true);
  }
  const deckSpecs = [{ w: C.ship.frameStepX - 0.5, h: C.ship.innerDeckThickness, d: C.ship.innerDeckHalfZ, x: 0, y: 0, z: 0, color: C.colors.interiorWall }];
  if (tier.innerDeckBevels) {
    deckSpecs.push(
      { w: C.ship.frameStepX - 0.5, h: 2, d: 3, x: 0, y: 2.5, z: C.ship.innerDeckHalfZ * 0.5 - 1.5, color: C.colors.frameSteel },
      { w: C.ship.frameStepX - 0.5, h: 2, d: 3, x: 0, y: 2.5, z: -C.ship.innerDeckHalfZ * 0.5 + 1.5, color: C.colors.frameSteel },
    );
  }
  const deckGeo = mergeBoxSpecs(THREE, deckSpecs);
  const deckInst = new THREE.InstancedMesh(deckGeo, matVertex, Math.max(1, deckEntries.length));
  deckInst.name = 'inner_decks';
  for (let i = 0; i < deckEntries.length; i++) {
    pos.set(deckEntries[i].cx, 0, deckEntries[i].cz);
    m4.compose(pos, quat, scl);
    deckInst.setMatrixAt(i, m4);
  }
  deckInst.count = deckEntries.length;
  deckInst.instanceMatrix.needsUpdate = true;
  group.add(deckInst);
  disposables.push(deckGeo);

  // 6. Control room inside hull (x: -560..-480, y: -30..+50, z: -40..+40, open on +X)
  const cr = C.ship.controlRoom;
  const crCx = (cr.xMin + cr.xMax) * 0.5; // -520
  const crSpecs = [
    // Back wall x = -560
    { w: cr.wallThickness, h: cr.size, d: cr.size, x: cr.xMin + 2, y: cr.centerY, z: 0, color: C.colors.controlRoomWall },
    // Floor & ceiling
    { w: cr.size, h: cr.wallThickness, d: cr.size, x: crCx, y: cr.centerY - cr.size * 0.5 + 2, z: 0, color: C.colors.controlRoomWall },
    { w: cr.size, h: cr.wallThickness, d: cr.size, x: crCx, y: cr.centerY + cr.size * 0.5 - 2, z: 0, color: C.colors.controlRoomWall },
    // Side walls with window openings (top + bottom beams + pillars)
    { w: cr.size, h: 22, d: cr.wallThickness, x: crCx, y: cr.centerY - 29, z: cr.size * 0.5 - 2, color: C.colors.controlRoomWall },
    { w: cr.size, h: 22, d: cr.wallThickness, x: crCx, y: cr.centerY + 29, z: cr.size * 0.5 - 2, color: C.colors.controlRoomWall },
    { w: cr.size, h: 22, d: cr.wallThickness, x: crCx, y: cr.centerY - 29, z: -cr.size * 0.5 + 2, color: C.colors.controlRoomWall },
    { w: cr.size, h: 22, d: cr.wallThickness, x: crCx, y: cr.centerY + 29, z: -cr.size * 0.5 + 2, color: C.colors.controlRoomWall },
  ];
  const crGeo = mergeBoxSpecs(THREE, crSpecs);
  const crMesh = new THREE.Mesh(crGeo, matVertex);
  crMesh.name = 'control_room';
  group.add(crMesh);
  disposables.push(crGeo);
  registerStaticBox(cr.xMin + 2, cr.centerY, 0, 2, cr.size * 0.5, cr.size * 0.5, false);
  registerStaticBox(crCx, cr.centerY - cr.size * 0.5 + 2, 0, cr.size * 0.5, 2, cr.size * 0.5, true);
  registerStaticBox(crCx, cr.centerY + cr.size * 0.5 - 2, 0, cr.size * 0.5, 2, cr.size * 0.5, false);

  // 7. Bridge tower (x: -620..-500, y: 110..190) + red windows
  const bt = C.ship.bridgeTower;
  const btCx = (bt.xMin + bt.xMax) * 0.5; // -560
  const btGeo = mergeBoxSpecs(THREE, [
    { w: 120, h: 40, d: 60, x: btCx, y: 130, z: 0, color: C.colors.frameSteel },
    { w: 80, h: 40, d: 46, x: btCx - 10, y: 170, z: 0, color: C.colors.keelSteel },
  ]);
  const btMat = matVertex.clone();   // [2026-12-17] G47 M1：艦橋だけ窓の明かり（stage_surface が読む）
  btMat.userData.sdWin = { k: 1.1, tile: 70 };
  const btMesh = new THREE.Mesh(btGeo, btMat);
  btMesh.name = 'bridge_tower';
  group.add(btMesh);
  disposables.push(btGeo, btMat);
  registerStaticBox(btCx, 150, 0, 60, 40, 30, true);

  const btWinGeo = mergeBoxSpecs(THREE, [
    { w: 4, h: 10, d: 34, x: btCx + 31, y: 174, z: 0, color: C.colors.redLamp },
    { w: 50, h: 8, d: 48, x: btCx - 10, y: 174, z: 0, color: C.colors.redLamp },
  ]);
  const btWinMat = matRedLamp.clone();
  const btWinMesh = new THREE.Mesh(btWinGeo, btWinMat);
  btWinMesh.name = 'bridge_windows';
  group.add(btWinMesh);
  disposables.push(btWinGeo, btWinMat);

  // 8. Ship red lamps (hijacked markers along hull & bridge) + interior floodlights
  const redLampPositions = [];
  for (let x = -720; x <= 720; x += 160) {
    redLampPositions.push([x, 114, 0], [x, -114, 0]);
  }
  const redLampGeo = new THREE.BoxGeometry(4, 2.5, 4);
  const redLampMat = matRedLamp.clone();
  const redLampInst = new THREE.InstancedMesh(redLampGeo, redLampMat, redLampPositions.length);
  redLampInst.name = 'ship_red_lamps';
  const redLampStates = new Float32Array(redLampPositions.length);
  redLampStates.fill(1);
  for (let i = 0; i < redLampPositions.length; i++) {
    const p = redLampPositions[i];
    pos.set(p[0], p[1], p[2]);
    m4.compose(pos, quat, scl);
    redLampInst.setMatrixAt(i, m4);
  }
  redLampInst.instanceMatrix.needsUpdate = true;
  group.add(redLampInst);
  disposables.push(redLampGeo, redLampMat);

  const shipFloodPositions = [];
  for (let x = 720; x >= -480; x -= C.ship.shipFloodStepX) {
    shipFloodPositions.push([x, C.ship.shipFloodY, 0]);
  }
  const shipFloodGeo = new THREE.BoxGeometry(8, 2, 12);
  const shipFloodMat = matFloodBulb.clone();
  const shipFloodInst = new THREE.InstancedMesh(shipFloodGeo, shipFloodMat, shipFloodPositions.length);
  shipFloodInst.name = 'ship_work_floodlights';
  const shipFloodStates = new Float32Array(shipFloodPositions.length);
  // Initially dim/off until chase lights turn on in phase 4
  shipFloodStates.fill(0.15);
  for (let i = 0; i < shipFloodPositions.length; i++) {
    const p = shipFloodPositions[i];
    pos.set(p[0], p[1], p[2]);
    scl.set(0.3, 0.3, 0.3);
    m4.compose(pos, quat, scl);
    shipFloodInst.setMatrixAt(i, m4);
  }
  scl.set(1, 1, 1);
  shipFloodInst.instanceMatrix.needsUpdate = true;
  group.add(shipFloodInst);
  disposables.push(shipFloodGeo, shipFloodMat);

  // PC only: 4 real PointLights inside hull near player
  const realShipLights = [];
  for (let i = 0; i < tier.realSpotLights; i++) {
    const pl = new THREE.PointLight(C.colors.floodLight, 0, 220, 1.4);
    pl.position.set(600 - i * 320, 48, 0);
    group.add(pl);
    realShipLights.push(pl);
  }

  // 9. Dock towers x34 (hazard yellow + black stripes every 20m) -> 1 InstancedMesh
  const towerHeight = C.dock.towerYMax - C.dock.towerYMin; // 480
  const stripeCount = Math.floor(towerHeight / C.dock.stripeStepY); // 24
  const towerSpecs = [];
  for (let s = 0; s < stripeCount; s++) {
    const sy = C.dock.towerYMin + (s + 0.5) * C.dock.stripeStepY;
    towerSpecs.push({
      w: C.dock.towerSection,
      h: C.dock.stripeStepY,
      d: C.dock.towerSection,
      x: 0,
      y: sy,
      z: 0,
      color: s % 2 === 0 ? C.colors.hazardYellow : C.colors.hazardBlack,
    });
  }
  const towerGeo = mergeBoxSpecs(THREE, towerSpecs);
  const towerTotal = C.dock.towerCountPerSide * 2;
  const towerInst = new THREE.InstancedMesh(towerGeo, matVertex, towerTotal);
  towerInst.name = 'dock_towers';
  let tIdx = 0;
  for (let i = 0; i < C.dock.towerCountPerSide; i++) {
    const tx = C.dock.towerXMin + i * C.dock.towerStepX;
    for (const side of [-1, 1]) {
      const tz = side * C.dock.towerZ;
      pos.set(tx, 0, tz);
      m4.compose(pos, quat, scl);
      towerInst.setMatrixAt(tIdx++, m4);
      registerStaticBox(tx, 0, tz, C.dock.towerSection * 0.5, towerHeight * 0.5, C.dock.towerSection * 0.5, false);
    }
  }
  towerInst.instanceMatrix.needsUpdate = true;
  group.add(towerInst);
  disposables.push(towerGeo);

  // 10. Top/bottom girders x4 + cross girders x18 -> 1 InstancedMesh
  const girderEntries = [];
  for (const y of [-240, 240]) {
    for (const z of [-200, 200]) {
      girderEntries.push({ x: 0, y, z, sx: shipLen, sy: C.dock.longGirderSection, sz: C.dock.longGirderSection });
      registerStaticBox(0, y, z, shipLen * 0.5, C.dock.longGirderSection * 0.5, C.dock.longGirderSection * 0.5, y > 0);
    }
  }
  for (let x = C.dock.towerXMin; x <= C.dock.towerXMax; x += C.dock.crossGirderStepX) {
    for (const y of [-240, 240]) {
      girderEntries.push({ x, y, z: 0, sx: C.dock.crossGirderSection, sy: C.dock.crossGirderSection, sz: C.dock.towerZ * 2 });
      registerStaticBox(x, y, 0, C.dock.crossGirderSection * 0.5, C.dock.crossGirderSection * 0.5, C.dock.towerZ, y > 0);
    }
  }
  const girderGeo = new THREE.BoxGeometry(1, 1, 1);
  const girderInst = new THREE.InstancedMesh(girderGeo, matSteel, girderEntries.length);
  girderInst.name = 'dock_girders';
  for (let i = 0; i < girderEntries.length; i++) {
    const g = girderEntries[i];
    pos.set(g.x, g.y, g.z);
    scl.set(g.sx, g.sy, g.sz);
    m4.compose(pos, quat, scl);
    girderInst.setMatrixAt(i, m4);
  }
  scl.set(1, 1, 1);
  girderInst.instanceMatrix.needsUpdate = true;
  group.add(girderInst);
  disposables.push(girderGeo);

  // 11. Diagonal braces (visual only, phone culls beyond 900m) -> 1 InstancedMesh
  const braceEntries = [];
  for (let i = 0; i < C.dock.towerCountPerSide - 1; i++) {
    const cx = C.dock.towerXMin + (i + 0.5) * C.dock.towerStepX;
    for (const side of [-1, 1]) {
      const tz = side * C.dock.towerZ;
      for (const y of [-240, 240]) {
        braceEntries.push({ x: cx, y: y > 0 ? 190 : -190, z: tz });
      }
    }
  }
  const braceGeo = new THREE.BoxGeometry(141, 4, 4);
  const braceInst = new THREE.InstancedMesh(braceGeo, matSteel, braceEntries.length);
  braceInst.name = 'dock_braces';
  for (let i = 0; i < braceEntries.length; i++) {
    const br = braceEntries[i];
    pos.set(br.x, br.y, br.z);
    euler.set(0, 0, (i % 2 === 0 ? 1 : -1) * 0.785);
    quat.setFromEuler(euler);
    m4.compose(pos, quat, scl);
    braceInst.setMatrixAt(i, m4);
  }
  quat.identity();
  braceInst.instanceMatrix.needsUpdate = true;
  group.add(braceInst);
  disposables.push(braceGeo);

  // 12. Tower floodlights x12 (additive cone sprites pointing at hull) -> 1 InstancedMesh
  const coneGeo = new THREE.ConeGeometry(42, 160, 12, 1, true);
  coneGeo.translate(0, -80, 0);
  const floodInst = new THREE.InstancedMesh(coneGeo, matFloodCone, C.dock.floodlightXs.length * 2);
  floodInst.name = 'dock_floodlights';
  let flIdx = 0;
  for (let i = 0; i < C.dock.floodlightXs.length; i++) {
    const fx = C.dock.floodlightXs[i];
    for (const side of [-1, 1]) {
      pos.set(fx, 180, side * C.dock.towerZ);
      euler.set(side * 0.95, 0, 0);
      quat.setFromEuler(euler);
      m4.compose(pos, quat, scl);
      floodInst.setMatrixAt(flIdx++, m4);
    }
  }
  quat.identity();
  floodInst.instanceMatrix.needsUpdate = true;
  group.add(floodInst);
  disposables.push(coneGeo);

  // Runtime helpers for world light control & 300m collider culling
  const updateColliderCulling = (playerLocal) => {
    if (!playerLocal) return;
    const range = C.colliderRange;
    for (let i = 0; i < staticCullList.length; i++) {
      const sc = staticCullList[i];
      const dx = sc.x - playerLocal.x;
      const dy = sc.y - playerLocal.y;
      const dz = sc.z - playerLocal.z;
      const lim = range + sc.r;
      sc.handle.setCulled(dx * dx + dy * dy + dz * dz > lim * lim);
    }
  };

  const setRedLampFactor = (maxX, k) => {
    // Turn off red lamps with x <= maxX (stern-to-bow)
    let anyChanged = false;
    for (let i = 0; i < redLampPositions.length; i++) {
      const p = redLampPositions[i];
      if (p[0] <= maxX && redLampStates[i] > k) {
        redLampStates[i] = k;
        pos.set(p[0], p[1], p[2]);
        scl.set(k, k, k);
        m4.compose(pos, quat, scl);
        redLampInst.setMatrixAt(i, m4);
        anyChanged = true;
      }
    }
    scl.set(1, 1, 1);
    if (anyChanged) redLampInst.instanceMatrix.needsUpdate = true;
    if (maxX >= C.ship.bridgeTower.xMax) {
      btWinMat.color.setHex(k <= 0.01 ? C.colors.keelSteel : C.colors.redLamp);
    }
  };

  const setShipFloodLamp = (idx, k) => {
    if (idx < 0 || idx >= shipFloodPositions.length) return;
    shipFloodStates[idx] = k;
    const p = shipFloodPositions[idx];
    pos.set(p[0], p[1], p[2]);
    scl.set(k, k, k);
    m4.compose(pos, quat, scl);
    shipFloodInst.setMatrixAt(idx, m4);
    shipFloodInst.instanceMatrix.needsUpdate = true;
    scl.set(1, 1, 1);
  };

  const setAllShipFloodsOff = (maxX) => {
    let changed = false;
    for (let i = 0; i < shipFloodPositions.length; i++) {
      const p = shipFloodPositions[i];
      if (p[0] <= maxX && shipFloodStates[i] > 0) {
        shipFloodStates[i] = 0;
        pos.set(p[0], p[1], p[2]);
        scl.set(0, 0, 0);
        m4.compose(pos, quat, scl);
        shipFloodInst.setMatrixAt(i, m4);
        changed = true;
      }
    }
    scl.set(1, 1, 1);
    if (changed) shipFloodInst.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < realShipLights.length; i++) {
      if (realShipLights[i].position.x <= maxX) realShipLights[i].intensity = 0;
    }
  };

  const updateRealLights = (playerLocal, chaseActive, lightsOutDone) => {
    if (!pc || realShipLights.length === 0) return;
    if (lightsOutDone) {
      for (let i = 0; i < realShipLights.length; i++) realShipLights[i].intensity = 0;
      return;
    }
    if (!chaseActive || !playerLocal) return;
    for (let i = 0; i < realShipLights.length; i++) {
      const pl = realShipLights[i];
      const d = Math.abs(pl.position.x - playerLocal.x);
      pl.intensity = d < 350 ? 2.4 : 0;
    }
  };

  const updateBraceCulling = (camLocal) => {
    if (pc || !camLocal) return;
    let changed = false;
    const maxD2 = tier.drawBracesDist * tier.drawBracesDist;
    for (let i = 0; i < braceEntries.length; i++) {
      const br = braceEntries[i];
      const dx = br.x - camLocal.x;
      const dy = br.y - camLocal.y;
      const dz = br.z - camLocal.z;
      const show = (dx * dx + dy * dy + dz * dz) <= maxD2 ? 1 : 0;
      pos.set(br.x, br.y, br.z);
      euler.set(0, 0, (i % 2 === 0 ? 1 : -1) * 0.785);
      quat.setFromEuler(euler);
      scl.set(show, show, show);
      m4.compose(pos, quat, scl);
      braceInst.setMatrixAt(i, m4);
      changed = true;
    }
    quat.identity();
    scl.set(1, 1, 1);
    if (changed) braceInst.instanceMatrix.needsUpdate = true;
  };

  const blowOutExitPanel = () => {
    if (exitPanelMesh) exitPanelMesh.visible = false;
    if (exitPanelCollider) exitPanelCollider.setEnabled(false);
  };

  const restoreExitPanel = () => {
    if (exitPanelMesh) exitPanelMesh.visible = true;
    if (exitPanelCollider) exitPanelCollider.setEnabled(true);
  };

  return {
    group,
    collider,
    standableSurfaces,
    bridgeTowerMesh: btMesh,
    shipFloodCount: shipFloodPositions.length,
    updateColliderCulling,
    updateBraceCulling,
    updateRealLights,
    setRedLampFactor,
    setShipFloodLamp,
    setAllShipFloodsOff,
    blowOutExitPanel,
    restoreExitPanel,
    dispose() {
      collider.dispose();
      for (let i = 0; i < disposables.length; i++) disposables[i].dispose();
    },
  };
}

export default buildWorld;
