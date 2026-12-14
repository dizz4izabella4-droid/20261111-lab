// millring_world_plant.js — Layer 2 (world: plant geometry, materials, state setters, collider shapes).
// Reads CONFIG & TIER from millring_config.js. Zero per-frame allocations.

import { fbm3 } from '../stage_rocks.js';
import { CONFIG, TIER } from './millring_config.js';

const RING = CONFIG.ring;
const GRIND = CONFIG.grinders;
const SPOKE = CONFIG.spokes;
const COLLAR = CONFIG.collar;
const AST = CONFIG.asteroid;
const DRV = CONFIG.drives;
const RAIL = CONFIG.rail;
const MAT = CONFIG.materials;
const COL = CONFIG.colors;
const CINE = CONFIG.cine;

function pushQuad(pos, nrm, col, idx, a, b, c, d, nx, ny, nz, cr, cg, cb) {
  const base = pos.length / 3;
  pos.push(
    a[0], a[1], a[2],
    b[0], b[1], b[2],
    c[0], c[1], c[2],
    d[0], d[1], d[2],
  );
  for (let i = 0; i < 4; i++) {
    nrm.push(nx, ny, nz);
    col.push(cr, cg, cb);
  }
  idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function pushBox(THREE, pos, nrm, col, idx, spec, tmpCol) {
  tmpCol.setHex(spec.color);
  const cr = tmpCol.r, cg = tmpCol.g, cb = tmpCol.b;
  const x0 = (spec.x || 0) - spec.w * 0.5;
  const x1 = (spec.x || 0) + spec.w * 0.5;
  const y0 = (spec.y || 0) - spec.h * 0.5;
  const y1 = (spec.y || 0) + spec.h * 0.5;
  const z0 = (spec.z || 0) - spec.d * 0.5;
  const z1 = (spec.z || 0) + spec.d * 0.5;

  pushQuad(pos, nrm, col, idx, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, cr, cg, cb);
  pushQuad(pos, nrm, col, idx, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, cr, cg, cb);
  pushQuad(pos, nrm, col, idx, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0, cr, cg, cb);
  pushQuad(pos, nrm, col, idx, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0, -1, 0, cr, cg, cb);
  pushQuad(pos, nrm, col, idx, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, cr, cg, cb);
  pushQuad(pos, nrm, col, idx, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, cr, cg, cb);
}

function finalizeGeo(THREE, pos, nrm, col, idx) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

function buildSegmentPlateGeo(THREE, subSteps) {
  const pos = [], nrm = [], col = [], idx = [];
  const cMain = new THREE.Color(COL.paint);
  const cDark = new THREE.Color(COL.steel);
  const a0 = -RING.segAngle * 0.5;
  const rIn = RING.rIn, rOut = RING.rOut, halfZ = RING.halfZ;

  for (let i = 0; i < subSteps; i++) {
    const t0 = a0 + (i / subSteps) * RING.segAngle;
    const t1 = a0 + ((i + 1) / subSteps) * RING.segAngle;
    const c0 = Math.cos(t0), s0 = Math.sin(t0);
    const c1 = Math.cos(t1), s1 = Math.sin(t1);
    const tm = (t0 + t1) * 0.5;
    const cm = Math.cos(tm), sm = Math.sin(tm);

    const shade = (i % 2 === 0) ? 1 : RING.plateAltShade;
    const rM = cMain.r * shade, gM = cMain.g * shade, bM = cMain.b * shade;

    pushQuad(
      pos, nrm, col, idx,
      [c0 * rIn, s0 * rIn, -halfZ], [c0 * rIn, s0 * rIn, halfZ],
      [c1 * rIn, s1 * rIn, halfZ], [c1 * rIn, s1 * rIn, -halfZ],
      -cm, -sm, 0, rM, gM, bM,
    );
    pushQuad(
      pos, nrm, col, idx,
      [c0 * rOut, s0 * rOut, halfZ], [c0 * rOut, s0 * rOut, -halfZ],
      [c1 * rOut, s1 * rOut, -halfZ], [c1 * rOut, s1 * rOut, halfZ],
      cm, sm, 0, cDark.r, cDark.g, cDark.b,
    );
    pushQuad(
      pos, nrm, col, idx,
      [c0 * rIn, s0 * rIn, halfZ], [c0 * rOut, s0 * rOut, halfZ],
      [c1 * rOut, s1 * rOut, halfZ], [c1 * rIn, s1 * rIn, halfZ],
      0, 0, 1, cDark.r, cDark.g, cDark.b,
    );
    pushQuad(
      pos, nrm, col, idx,
      [c1 * rIn, s1 * rIn, -halfZ], [c1 * rOut, s1 * rOut, -halfZ],
      [c0 * rOut, s0 * rOut, -halfZ], [c0 * rIn, s0 * rIn, -halfZ],
      0, 0, -1, cDark.r, cDark.g, cDark.b,
    );
  }
  return finalizeGeo(THREE, pos, nrm, col, idx);
}

function buildSegmentRimGeo(THREE, subSteps) {
  const pos = [], nrm = [], col = [], idx = [];
  const cRim = new THREE.Color(COL.steel);
  const cStripe = new THREE.Color(COL.hazard);
  const rIn = RING.rIn, halfZ = RING.halfZ;
  const rTop = rIn - RING.rimHeight;
  const a0 = -RING.segAngle * 0.5;
  const outerShade = RING.rimOuterShade;

  for (let side = 0; side < 2; side++) {
    const sgn = side === 0 ? 1 : -1;
    const zOuter = sgn * halfZ;
    const zInner = sgn * (halfZ - RING.rimThick);
    const zMin = Math.min(zOuter, zInner);
    const zMax = Math.max(zOuter, zInner);

    for (let i = 0; i < subSteps; i++) {
      const t0 = a0 + (i / subSteps) * RING.segAngle;
      const t1 = a0 + ((i + 1) / subSteps) * RING.segAngle;
      const c0 = Math.cos(t0), s0 = Math.sin(t0);
      const c1 = Math.cos(t1), s1 = Math.sin(t1);
      const tm = (t0 + t1) * 0.5;
      const cm = Math.cos(tm), sm = Math.sin(tm);
      const colUse = (i === 0 || i === subSteps - 1) ? cStripe : cRim;

      pushQuad(
        pos, nrm, col, idx,
        [c0 * rTop, s0 * rTop, zMin], [c0 * rTop, s0 * rTop, zMax],
        [c1 * rTop, s1 * rTop, zMax], [c1 * rTop, s1 * rTop, zMin],
        -cm, -sm, 0, colUse.r, colUse.g, colUse.b,
      );
      pushQuad(
        pos, nrm, col, idx,
        [c0 * rIn, s0 * rIn, zInner], [c0 * rTop, s0 * rTop, zInner],
        [c1 * rTop, s1 * rTop, zInner], [c1 * rIn, s1 * rIn, zInner],
        0, 0, -sgn, cRim.r, cRim.g, cRim.b,
      );
      pushQuad(
        pos, nrm, col, idx,
        [c1 * rIn, s1 * rIn, zOuter], [c1 * rTop, s1 * rTop, zOuter],
        [c0 * rTop, s0 * rTop, zOuter], [c0 * rIn, s0 * rIn, zOuter],
        0, 0, sgn, cRim.r * outerShade, cRim.g * outerShade, cRim.b * outerShade,
      );
    }
  }
  return finalizeGeo(THREE, pos, nrm, col, idx);
}

function buildSegmentRibGeo(THREE) {
  const pos = [], nrm = [], col = [], idx = [];
  const tmp = new THREE.Color();
  pushBox(THREE, pos, nrm, col, idx, {
    x: RING.rIn - RING.ribHeight * 0.5, y: 0, z: 0,
    w: RING.ribHeight, h: RING.ribWidth, d: (RING.halfZ - RING.rimThick) * 2,
    color: COL.steel,
  }, tmp);
  return finalizeGeo(THREE, pos, nrm, col, idx);
}

function buildSegmentLampGeo(THREE) {
  const pos = [], nrm = [], col = [], idx = [];
  const tmp = new THREE.Color();
  const offsetsY = RING.lampOffsetsY;
  const zOff = RING.halfZ - RING.lampZInset;
  const offsetsZ = [-zOff, zOff];
  const ls = RING.lampSize;
  for (let iy = 0; iy < offsetsY.length; iy++) {
    for (let iz = 0; iz < offsetsZ.length; iz++) {
      pushBox(THREE, pos, nrm, col, idx, {
        x: RING.rIn - RING.lampRadialOffset, y: offsetsY[iy], z: offsetsZ[iz],
        w: ls[0], h: ls[1], d: ls[2], color: COL.white,
      }, tmp);
    }
  }
  return finalizeGeo(THREE, pos, nrm, col, idx);
}

function buildGrinderGeo(THREE) {
  const pos = [], nrm = [], col = [], idx = [];
  const tmp = new THREE.Color();
  const gs = GRIND.size, ss = GRIND.stripeSize, ps = GRIND.panelSize;
  pushBox(THREE, pos, nrm, col, idx, { x: 0, y: 0, z: 0, w: gs[0], h: gs[1], d: gs[2], color: COL.steel }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: GRIND.stripeX, y: -GRIND.stripeY, z: 0, w: ss[0], h: ss[1], d: ss[2], color: COL.hazard }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: GRIND.stripeX, y: GRIND.stripeY, z: 0, w: ss[0], h: ss[1], d: ss[2], color: COL.hazard }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: GRIND.panelX, y: 0, z: GRIND.panelZ, w: ps[0], h: ps[1], d: ps[2], color: COL.paint }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: GRIND.panelX, y: 0, z: -GRIND.panelZ, w: ps[0], h: ps[1], d: ps[2], color: COL.paint }, tmp);
  return finalizeGeo(THREE, pos, nrm, col, idx);
}

function buildSpokeGeo(THREE, tier) {
  const pos = [], nrm = [], col = [], idx = [];
  const tmp = new THREE.Color();
  const len = RING.rIn - SPOKE.rStart;
  const midX = SPOKE.rStart + len * 0.5;
  const chord = SPOKE.chord;
  const off = SPOKE.chordOffset;
  const cf = SPOKE.crossFrameSize;
  const span = SPOKE.crossFrameSpan;

  pushBox(THREE, pos, nrm, col, idx, { x: midX, y: off, z: off, w: len, h: chord, d: chord, color: COL.paint }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: midX, y: -off, z: off, w: len, h: chord, d: chord, color: COL.paint }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: midX, y: off, z: -off, w: len, h: chord, d: chord, color: COL.paint }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: midX, y: -off, z: -off, w: len, h: chord, d: chord, color: COL.paint }, tmp);

  const bays = tier.spokeBays;
  for (let b = 0; b <= bays; b++) {
    const bx = SPOKE.rStart + (b / bays) * len;
    pushBox(THREE, pos, nrm, col, idx, { x: bx, y: 0, z: off, w: cf, h: span, d: cf, color: COL.steel }, tmp);
    pushBox(THREE, pos, nrm, col, idx, { x: bx, y: 0, z: -off, w: cf, h: span, d: cf, color: COL.steel }, tmp);
    pushBox(THREE, pos, nrm, col, idx, { x: bx, y: off, z: 0, w: cf, h: cf, d: span, color: COL.steel }, tmp);
    pushBox(THREE, pos, nrm, col, idx, { x: bx, y: -off, z: 0, w: cf, h: cf, d: span, color: COL.steel }, tmp);
  }
  return finalizeGeo(THREE, pos, nrm, col, idx);
}

function buildSpokeLampGeo(THREE) {
  const pos = [], nrm = [], col = [], idx = [];
  const tmp = new THREE.Color();
  const ls = SPOKE.lampSize;
  for (let i = 0; i < SPOKE.lampCount; i++) {
    const x = SPOKE.lampStartX + i * SPOKE.lampStepX;
    pushBox(THREE, pos, nrm, col, idx, { x, y: 0, z: SPOKE.lampZ, w: ls[0], h: ls[1], d: ls[2], color: COL.white }, tmp);
    pushBox(THREE, pos, nrm, col, idx, { x, y: 0, z: -SPOKE.lampZ, w: ls[0], h: ls[1], d: ls[2], color: COL.white }, tmp);
  }
  return finalizeGeo(THREE, pos, nrm, col, idx);
}

function buildAsteroidGeo(THREE, tier) {
  const geo = new THREE.IcosahedronGeometry(AST.radius, tier.asteroidDetail);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cDark = new THREE.Color(COL.asteroidDark);
  const cMid = new THREE.Color(COL.asteroidMid);
  const cGlint = new THREE.Color(COL.asteroidGlint);
  const cTmp = new THREE.Color();
  const o1 = AST.n1Offset, o2 = AST.n2Offset;

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
    const len = Math.hypot(vx, vy, vz) || 1;
    const nx = vx / len, ny = vy / len, nz = vz / len;
    const n1 = fbm3(nx * AST.n1Scale + o1[0], ny * AST.n1Scale + o1[1], nz * AST.n1Scale + o1[2]);
    const n2 = fbm3(nx * AST.n2Scale + o2[0], ny * AST.n2Scale + o2[1], nz * AST.n2Scale + o2[2]);
    const r = AST.radius * (1 + n1 * AST.disp1 + n2 * AST.disp2);
    pos.setXYZ(i, nx * r, ny * r, nz * r);

    const t = Math.max(0, Math.min(1, 0.5 + n1 * AST.colorBlendGain));
    cTmp.lerpColors(cDark, cMid, t);
    if (n2 > AST.glintThreshold) cTmp.lerp(cGlint, AST.glintMix);
    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }
  pos.needsUpdate = true;
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildCoilFrameGeo(THREE) {
  const pos = [], nrm = [], col = [], idx = [];
  const tmp = new THREE.Color();
  const halfInner = RAIL.innerHalf;
  const thick = RAIL.wallThick;
  const outer = halfInner * 2 + thick * 2;
  const off = halfInner + thick * 0.5;
  const depth = RAIL.coilDepth;

  pushBox(THREE, pos, nrm, col, idx, { x: 0, y: off, z: 0, w: outer, h: thick, d: depth, color: COL.white }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: 0, y: -off, z: 0, w: outer, h: thick, d: depth, color: COL.white }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: off, y: 0, z: 0, w: thick, h: halfInner * 2, d: depth, color: COL.white }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: -off, y: 0, z: 0, w: thick, h: halfInner * 2, d: depth, color: COL.white }, tmp);
  return finalizeGeo(THREE, pos, nrm, col, idx);
}

function buildRailStructureGeo(THREE) {
  const pos = [], nrm = [], col = [], idx = [];
  const tmp = new THREE.Color();
  const len = RAIL.z1 - RAIL.z0;
  const midZ = (RAIL.z0 + RAIL.z1) * 0.5;
  const cOff = RAIL.frameOffset;
  const crs = RAIL.cornerRailSize;

  pushBox(THREE, pos, nrm, col, idx, { x: cOff, y: cOff, z: midZ, w: crs, h: crs, d: len, color: COL.steel }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: -cOff, y: cOff, z: midZ, w: crs, h: crs, d: len, color: COL.steel }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: cOff, y: -cOff, z: midZ, w: crs, h: crs, d: len, color: COL.steel }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: -cOff, y: -cOff, z: midZ, w: crs, h: crs, d: len, color: COL.steel }, tmp);

  const mDepth = RAIL.muzzleDepth;
  const mOff = RAIL.muzzleOffset;
  const ts = RAIL.muzzleTrimSize;
  pushBox(THREE, pos, nrm, col, idx, { x: 0, y: mOff, z: RAIL.z1, w: RAIL.muzzleOuter, h: RAIL.muzzleWall, d: mDepth, color: COL.paint }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: 0, y: -mOff, z: RAIL.z1, w: RAIL.muzzleOuter, h: RAIL.muzzleWall, d: mDepth, color: COL.paint }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: mOff, y: 0, z: RAIL.z1, w: RAIL.muzzleWall, h: RAIL.muzzleInner, d: mDepth, color: COL.paint }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: -mOff, y: 0, z: RAIL.z1, w: RAIL.muzzleWall, h: RAIL.muzzleInner, d: mDepth, color: COL.paint }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: 0, y: RAIL.muzzleTrimY, z: RAIL.z1 + RAIL.muzzleTrimZOffset, w: ts[0], h: ts[1], d: ts[2], color: COL.hazard }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: 0, y: -RAIL.muzzleTrimY, z: RAIL.z1 + RAIL.muzzleTrimZOffset, w: ts[0], h: ts[1], d: ts[2], color: COL.hazard }, tmp);

  return finalizeGeo(THREE, pos, nrm, col, idx);
}

function buildDriveHousingGeo(THREE) {
  const pos = [], nrm = [], col = [], idx = [];
  const tmp = new THREE.Color();
  const bs = DRV.housingBaseSize, ds = DRV.housingDomeSize, cs = DRV.housingCoilSize, rs = DRV.housingCoreSize;
  pushBox(THREE, pos, nrm, col, idx, { x: 0, y: 0, z: 0, w: bs[0], h: bs[1], d: bs[2], color: COL.iron }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: DRV.housingDomeX, y: 0, z: 0, w: ds[0], h: ds[1], d: ds[2], color: COL.rust }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: DRV.housingCoilX, y: -DRV.housingCoilY, z: 0, w: cs[0], h: cs[1], d: cs[2], color: COL.brass }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: DRV.housingCoilX, y: DRV.housingCoilY, z: 0, w: cs[0], h: cs[1], d: cs[2], color: COL.brass }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: DRV.housingCoreX, y: 0, z: 0, w: rs[0], h: rs[1], d: rs[2], color: COL.lampRed }, tmp);
  return finalizeGeo(THREE, pos, nrm, col, idx);
}

function buildPadGeo(THREE) {
  const pos = [], nrm = [], col = [], idx = [];
  const tmp = new THREE.Color();
  const ps = DRV.padSize, cs = DRV.padChevronSize, ys = DRV.padChevronYs;
  pushBox(THREE, pos, nrm, col, idx, { x: 0, y: 0, z: 0, w: ps[0], h: ps[1], d: ps[2], color: COL.steel }, tmp);
  for (let i = 0; i < ys.length; i++) {
    pushBox(THREE, pos, nrm, col, idx, { x: DRV.padChevronX, y: ys[i], z: 0, w: cs[0], h: cs[1], d: cs[2], color: COL.hazard }, tmp);
  }
  return finalizeGeo(THREE, pos, nrm, col, idx);
}

/**
 * Build the mining ring plant (static meshes, materials, state setters, collider shapes).
 */
export function buildPlant(THREE, pc = true) {
  const tier = pc ? TIER.pc : TIER.phone;
  const ringFrame = new THREE.Object3D();
  ringFrame.name = 'millring_ringFrame';

  const disposables = [];
  const meshes = [];
  const subSteps = tier.subSteps;

  const _m4 = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _scl = new THREE.Vector3(1, 1, 1);
  const _axisZ = new THREE.Vector3(0, 0, 1);
  const _colA = new THREE.Color();
  const _colB = new THREE.Color();

  // ---- 1. Ring segments ----
  const plateGeo = buildSegmentPlateGeo(THREE, subSteps);
  const rimGeo = buildSegmentRimGeo(THREE, subSteps);
  const ribGeo = buildSegmentRibGeo(THREE);
  const lampGeo = buildSegmentLampGeo(THREE);

  const plateMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: MAT.plateRoughness, metalness: MAT.plateMetalness });
  const rimMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: MAT.rimRoughness, metalness: MAT.rimMetalness });
  const ribMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: MAT.ribRoughness, metalness: MAT.ribMetalness });
  const lampMat = new THREE.MeshBasicMaterial({ color: COL.lampAmber, fog: false });
  disposables.push(plateGeo, rimGeo, ribGeo, lampGeo, plateMat, rimMat, ribMat, lampMat);

  const plateInst = new THREE.InstancedMesh(plateGeo, plateMat, RING.segCount);
  const rimInst = new THREE.InstancedMesh(rimGeo, rimMat, RING.segCount);
  const ribInst = new THREE.InstancedMesh(ribGeo, ribMat, RING.segCount);
  const lampInst = new THREE.InstancedMesh(lampGeo, lampMat, RING.segCount);

  for (let k = 0; k < RING.segCount; k++) {
    _quat.setFromAxisAngle(_axisZ, k * RING.segAngle);
    _pos.set(0, 0, 0);
    _m4.compose(_pos, _quat, _scl);
    plateInst.setMatrixAt(k, _m4);
    rimInst.setMatrixAt(k, _m4);
    ribInst.setMatrixAt(k, _m4);
    lampInst.setMatrixAt(k, _m4);
  }
  plateInst.instanceMatrix.needsUpdate = true;
  rimInst.instanceMatrix.needsUpdate = true;
  ribInst.instanceMatrix.needsUpdate = true;
  lampInst.instanceMatrix.needsUpdate = true;
  plateInst.frustumCulled = false;
  rimInst.frustumCulled = false;
  ribInst.frustumCulled = false;
  lampInst.frustumCulled = false;

  ringFrame.add(plateInst, rimInst, ribInst, lampInst);
  meshes.push(plateInst, rimInst, ribInst, lampInst);

  // ---- 2. Grinder blocks ----
  const grinderGeo = buildGrinderGeo(THREE);
  const grinderMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: MAT.grinderRoughness, metalness: MAT.grinderMetalness });
  disposables.push(grinderGeo, grinderMat);

  const grinderInst = new THREE.InstancedMesh(grinderGeo, grinderMat, GRIND.count);
  const grinderCenterR = RING.rIn - GRIND.radialOffset;
  for (let i = 0; i < GRIND.count; i++) {
    const segIdx = i * GRIND.segStep + GRIND.segOffset;
    const a = segIdx * RING.segAngle;
    _quat.setFromAxisAngle(_axisZ, a);
    _pos.set(Math.cos(a) * grinderCenterR, Math.sin(a) * grinderCenterR, 0);
    _m4.compose(_pos, _quat, _scl);
    grinderInst.setMatrixAt(i, _m4);
  }
  grinderInst.instanceMatrix.needsUpdate = true;
  grinderInst.frustumCulled = false;
  ringFrame.add(grinderInst);
  meshes.push(grinderInst);

  // ---- 3. Spokes + Green guide lamps ----
  const spokeGeo = buildSpokeGeo(THREE, tier);
  const spokeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: MAT.spokeRoughness, metalness: MAT.spokeMetalness });
  const spokeLampGeo = buildSpokeLampGeo(THREE);
  const spokeLampMat = new THREE.MeshBasicMaterial({ color: COL.lampGreen, fog: false });
  disposables.push(spokeGeo, spokeMat, spokeLampGeo, spokeLampMat);

  const spokeInst = new THREE.InstancedMesh(spokeGeo, spokeMat, SPOKE.count);
  const spokeLampInst = new THREE.InstancedMesh(spokeLampGeo, spokeLampMat, SPOKE.count);
  for (let i = 0; i < SPOKE.count; i++) {
    _quat.setFromAxisAngle(_axisZ, SPOKE.angles[i]);
    _pos.set(0, 0, 0);
    _m4.compose(_pos, _quat, _scl);
    spokeInst.setMatrixAt(i, _m4);
    spokeLampInst.setMatrixAt(i, _m4);
  }
  spokeInst.instanceMatrix.needsUpdate = true;
  spokeLampInst.instanceMatrix.needsUpdate = true;
  spokeInst.frustumCulled = false;
  spokeLampInst.frustumCulled = false;
  ringFrame.add(spokeInst, spokeLampInst);
  meshes.push(spokeInst, spokeLampInst);

  // ---- 4. Collar ----
  const collarGeo = new THREE.CylinderGeometry(COLLAR.radius, COLLAR.radius, COLLAR.height, tier.collarRadialSegs);
  collarGeo.rotateX(Math.PI * 0.5);
  const collarMat = new THREE.MeshStandardMaterial({ color: COL.paint, roughness: MAT.collarRoughness, metalness: MAT.collarMetalness });
  disposables.push(collarGeo, collarMat);
  const collarMesh = new THREE.Mesh(collarGeo, collarMat);
  collarMesh.name = 'millring_collar';
  ringFrame.add(collarMesh);
  meshes.push(collarMesh);

  // ---- 5. Captured asteroid ----
  const asteroidGeo = buildAsteroidGeo(THREE, tier);
  const asteroidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: MAT.asteroidRoughness, metalness: MAT.asteroidMetalness });
  disposables.push(asteroidGeo, asteroidMat);
  const asteroidMesh = new THREE.Mesh(asteroidGeo, asteroidMat);
  asteroidMesh.name = 'millring_asteroid';
  ringFrame.add(asteroidMesh);
  meshes.push(asteroidMesh);

  // ---- 6. Mass driver rail ----
  const coilGeo = buildCoilFrameGeo(THREE);
  const coilMat = new THREE.MeshBasicMaterial({ color: COL.white, fog: false });
  disposables.push(coilGeo, coilMat);
  const coilInst = new THREE.InstancedMesh(coilGeo, coilMat, RAIL.coilCount);
  coilInst.frustumCulled = false;
  _colA.setHex(COL.coilOn);
  _quat.identity();
  for (let i = 0; i < RAIL.coilCount; i++) {
    _pos.set(0, 0, RAIL.z0 + i * RAIL.coilStep);
    _m4.compose(_pos, _quat, _scl);
    coilInst.setMatrixAt(i, _m4);
    coilInst.setColorAt(i, _colA);
  }
  coilInst.instanceMatrix.needsUpdate = true;
  if (coilInst.instanceColor) coilInst.instanceColor.needsUpdate = true;

  const railStructGeo = buildRailStructureGeo(THREE);
  const railStructMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: MAT.railRoughness, metalness: MAT.railMetalness });
  disposables.push(railStructGeo, railStructMat);
  const railStructMesh = new THREE.Mesh(railStructGeo, railStructMat);
  railStructMesh.name = 'millring_rail_structure';
  ringFrame.add(coilInst, railStructMesh);
  meshes.push(coilInst, railStructMesh);

  // ---- 7. Driver core & 2-door shutter ----
  const coreGeo = new THREE.CylinderGeometry(RAIL.coreRadius, RAIL.coreRadius, RAIL.coreHeight, tier.coreRadialSegs);
  coreGeo.rotateX(Math.PI * 0.5);
  const coreMat = new THREE.MeshBasicMaterial({ color: COL.core, fog: false });
  disposables.push(coreGeo, coreMat);
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.position.set(0, 0, RAIL.coreZ);
  coreMesh.name = 'millring_core';
  ringFrame.add(coreMesh);
  meshes.push(coreMesh);

  const sd = RAIL.shutterDoorSize;
  const shutterDoorGeo = new THREE.BoxGeometry(sd[0], sd[1], sd[2]);
  const shutterMat = new THREE.MeshStandardMaterial({ color: COL.iron, roughness: MAT.shutterRoughness, metalness: MAT.shutterMetalness });
  disposables.push(shutterDoorGeo, shutterMat);
  const shutterInst = new THREE.InstancedMesh(shutterDoorGeo, shutterMat, 2);
  shutterInst.frustumCulled = false;
  ringFrame.add(shutterInst);
  meshes.push(shutterInst);

  const shutter = {
    mesh: shutterInst,
    open: 0,
    setOpen(t) {
      const v = t < 0 ? 0 : (t > 1 ? 1 : t);
      this.open = v;
      const offset = RAIL.shutterBaseX + v * RAIL.shutterSlideX;
      _quat.identity();
      _pos.set(-offset, 0, RAIL.shutterZ);
      _m4.compose(_pos, _quat, _scl);
      shutterInst.setMatrixAt(0, _m4);
      _pos.set(offset, 0, RAIL.shutterZ);
      _m4.compose(_pos, _quat, _scl);
      shutterInst.setMatrixAt(1, _m4);
      shutterInst.instanceMatrix.needsUpdate = true;
    },
  };
  shutter.setOpen(0);

  // ---- 8. Spin drives, hatches, pads ----
  const driveGeo = buildDriveHousingGeo(THREE);
  const hd = DRV.hatchDoorSize;
  const hatchDoorGeo = new THREE.BoxGeometry(hd[0], hd[1], hd[2]);
  const hatchMat = new THREE.MeshStandardMaterial({ color: COL.iron, roughness: MAT.hatchRoughness, metalness: MAT.hatchMetalness });
  const padGeo = buildPadGeo(THREE);
  const padMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: MAT.padRoughness, metalness: MAT.padMetalness });
  disposables.push(driveGeo, hatchDoorGeo, hatchMat, padGeo, padMat);

  const hatchInst = new THREE.InstancedMesh(hatchDoorGeo, hatchMat, DRV.hatchCount);
  hatchInst.frustumCulled = false;
  const padInst = new THREE.InstancedMesh(padGeo, padMat, DRV.count);
  padInst.frustumCulled = false;
  ringFrame.add(hatchInst, padInst);
  meshes.push(hatchInst, padInst);

  const drives = [];
  const updateHatchInstance = (driveIdx, openVal) => {
    const a = DRV.angles[driveIdx];
    const ca = Math.cos(a), sa = Math.sin(a);
    const rHatch = RING.rIn - DRV.hatchRadialOffset;
    const zShift = DRV.hatchBaseZ + openVal * DRV.hatchSlideZ;
    _quat.setFromAxisAngle(_axisZ, a);
    _pos.set(ca * rHatch, sa * rHatch, -zShift);
    _m4.compose(_pos, _quat, _scl);
    hatchInst.setMatrixAt(driveIdx * 2, _m4);
    _pos.set(ca * rHatch, sa * rHatch, zShift);
    _m4.compose(_pos, _quat, _scl);
    hatchInst.setMatrixAt(driveIdx * 2 + 1, _m4);
    hatchInst.instanceMatrix.needsUpdate = true;
  };

  for (let i = 0; i < DRV.count; i++) {
    const angle = DRV.angles[i];
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const dMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: MAT.driveRoughness, metalness: MAT.driveMetalness });
    disposables.push(dMat);

    const housing = new THREE.Mesh(driveGeo, dMat);
    housing.name = `millring_drive_${i}`;
    housing.position.set(ca * (RING.rIn - DRV.housingRadialOffset), sa * (RING.rIn - DRV.housingRadialOffset), 0);
    housing.rotation.z = angle;
    ringFrame.add(housing);
    meshes.push(housing);

    const padAngle = angle - DRV.padArcBefore / RING.rIn;
    const pca = Math.cos(padAngle), psa = Math.sin(padAngle);
    const padR = RING.rIn - DRV.padRadialOffset;
    _quat.setFromAxisAngle(_axisZ, padAngle);
    _pos.set(pca * padR, psa * padR, 0);
    _m4.compose(_pos, _quat, _scl);
    padInst.setMatrixAt(i, _m4);

    updateHatchInstance(i, 0);

    const idx = i;
    const driveRec = {
      index: i,
      angle,
      padAngle,
      housing,
      hatch: {
        mesh: hatchInst,
        open: 0,
        setOpen(t) {
          const v = t < 0 ? 0 : (t > 1 ? 1 : t);
          this.open = v;
          driveRec.open = v;
          updateHatchInstance(idx, v);
        },
      },
      pad: {
        angle: padAngle,
        posRing: new THREE.Vector3(pca * RING.rIn, psa * RING.rIn, 0),
        halfSize: DRV.padHalfSize,
      },
      posRing: new THREE.Vector3(ca * (RING.rIn - DRV.housingRadialOffset), sa * (RING.rIn - DRV.housingRadialOffset), 0),
      hp: DRV.maxHp,
      maxHp: DRV.maxHp,
      open: 0,
      holdTime: 0,
      opening: false,
      destroyed: false,
      mat: dMat,
    };
    drives.push(driveRec);
  }
  padInst.instanceMatrix.needsUpdate = true;

  // ---- 9. Turret & flak anchors ----
  const turretAnchors = [];
  const turretOffsets = CONFIG.turrets.offsets;
  for (let d = 0; d < DRV.count; d++) {
    const baseA = DRV.angles[d];
    for (let k = 0; k < turretOffsets.length; k++) {
      const off = turretOffsets[k];
      const a = baseA + off.dArc / RING.rIn;
      const r = RING.rIn - off.rOff;
      turretAnchors.push({
        driveIndex: d,
        angle: a,
        posRing: new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, off.z),
      });
    }
  }

  const flakAnchors = [];
  for (let i = 0; i < CONFIG.flakAnchors.length; i++) {
    const fa = CONFIG.flakAnchors[i];
    flakAnchors.push(new THREE.Vector3(fa[0], fa[1], fa[2]));
  }

  // ---- 10. State setters ----
  const lamps = {
    ringMat: lampMat,
    spokeMat: spokeLampMat,
    mode: 'normal',
    setMode(mode, t = 0) {
      this.mode = mode;
      if (mode === 'normal') {
        lampMat.color.setHex(COL.lampAmber);
        spokeLampMat.color.setHex(COL.lampGreen);
      } else if (mode === 'emergency') {
        const flick = CINE.emergencyFlickerBase + CINE.emergencyFlickerAmp * Math.sin(t * CINE.emergencyFlickerFreq);
        _colA.setHex(COL.lampEmerg);
        _colB.setHex(COL.lampAmber);
        lampMat.color.lerpColors(_colA, _colB, flick * CINE.emergencyLerpScale);
        spokeLampMat.color.setHex(COL.lampEmerg);
      } else {
        lampMat.color.setHex(COL.lampDark);
        spokeLampMat.color.setHex(COL.lampDark);
      }
    },
  };

  const rail = {
    coils: coilInst,
    structure: railStructMesh,
    z0: RAIL.z0,
    z1: RAIL.z1,
    coilCount: RAIL.coilCount,
    coilStep: RAIL.coilStep,
    setState(mode, t = 0, blownCount = 0) {
      for (let i = 0; i < RAIL.coilCount; i++) {
        if (mode === 'dark') {
          _colA.setHex(COL.coilDead);
        } else if (mode === 'exploding') {
          _colA.setHex(i < blownCount ? COL.coilDead : COL.coilOn);
        } else if (mode === 'chase') {
          const wave = (RAIL.coilCount - 1) - ((t * CINE.chaseSpeed) % RAIL.coilCount);
          const dist = Math.abs(i - wave);
          const glow = dist < CINE.chaseWidth ? (1 - dist / CINE.chaseWidth) : 0;
          _colA.setHex(COL.coilDim);
          _colB.setHex(COL.coilBright);
          _colA.lerp(_colB, glow);
        } else if (mode === 'bright') {
          _colA.setHex(COL.coilBright);
        } else {
          _colA.setHex(COL.coilOn);
        }
        coilInst.setColorAt(i, _colA);
      }
      if (coilInst.instanceColor) coilInst.instanceColor.needsUpdate = true;
    },
  };

  const setDriveDestroyed = (driveIdx) => {
    const d = drives[driveIdx];
    if (!d) return;
    d.destroyed = true;
    d.hp = 0;
    d.mat.color.setHex(COL.driveDestroyed);
  };

  // ---- 11. Collider shapes ----
  const colliderFrames = [];
  const colliderShapes = (collider) => {
    const handles = { core: null, turrets: [], drives: [] };

    collider.addCylinderShell(ringFrame, RING.rIn, RING.rOut, RING.halfZ);

    const segStep = tier.segColliderStep;
    const segArcLen = RING.rIn * RING.segAngle * segStep;
    const rimHalfH = RING.rimHeight * 0.5;
    const rimHalfT = RING.rimThick * 0.5;
    const ribHalfH = RING.ribHeight * 0.5;
    const ribHalfW = RING.ribWidth * 0.5;

    for (let k = 0; k < RING.segCount; k += segStep) {
      const f = new THREE.Object3D();
      f.rotation.z = k * RING.segAngle;
      ringFrame.add(f);
      colliderFrames.push(f);

      const rimCenterX = RING.rIn - rimHalfH;
      const rimHalf = new THREE.Vector3(rimHalfH, segArcLen * 0.5, rimHalfT);
      collider.addBox(new THREE.Vector3(rimCenterX, 0, RING.halfZ - rimHalfT), rimHalf, f);
      collider.addBox(new THREE.Vector3(rimCenterX, 0, -(RING.halfZ - rimHalfT)), rimHalf, f);
      collider.addBox(
        new THREE.Vector3(RING.rIn - ribHalfH, 0, 0),
        new THREE.Vector3(ribHalfH, ribHalfW, RING.halfZ - RING.rimThick),
        f,
      );
    }

    const gHalf = GRIND.colliderHalf;
    for (let i = 0; i < GRIND.count; i++) {
      const segIdx = i * GRIND.segStep + GRIND.segOffset;
      const f = new THREE.Object3D();
      f.rotation.z = segIdx * RING.segAngle;
      ringFrame.add(f);
      colliderFrames.push(f);
      collider.addBox(
        new THREE.Vector3(RING.rIn - GRIND.radialOffset, 0, 0),
        new THREE.Vector3(gHalf[0], gHalf[1], gHalf[2]),
        f,
      );
    }

    const dHalf = DRV.colliderHalf;
    const pHalf = DRV.padColliderHalf;
    for (let i = 0; i < DRV.count; i++) {
      const d = drives[i];
      const df = new THREE.Object3D();
      df.rotation.z = d.angle;
      ringFrame.add(df);
      colliderFrames.push(df);
      handles.drives.push(
        collider.addBox(new THREE.Vector3(RING.rIn - DRV.housingRadialOffset, 0, 0), new THREE.Vector3(dHalf[0], dHalf[1], dHalf[2]), df),
      );

      const pf = new THREE.Object3D();
      pf.rotation.z = d.padAngle;
      ringFrame.add(pf);
      colliderFrames.push(pf);
      collider.addBox(new THREE.Vector3(RING.rIn - DRV.padRadialOffset, 0, 0), new THREE.Vector3(pHalf[0], pHalf[1], pHalf[2]), pf);
    }

    const tHalf = CONFIG.turrets.colliderHalf;
    for (let i = 0; i < turretAnchors.length; i++) {
      handles.turrets.push(
        collider.addBox(turretAnchors[i].posRing, new THREE.Vector3(tHalf[0], tHalf[1], tHalf[2]), ringFrame),
      );
    }

    for (let i = 0; i < SPOKE.count; i++) {
      const a = SPOKE.angles[i];
      const ca = Math.cos(a), sa = Math.sin(a);
      collider.addCapsule(
        new THREE.Vector3(ca * SPOKE.rStart, sa * SPOKE.rStart, 0),
        new THREE.Vector3(ca * RING.rIn, sa * RING.rIn, 0),
        SPOKE.colliderRadius,
        ringFrame,
      );
    }

    collider.addCylinderShell(ringFrame, 0, COLLAR.radius, COLLAR.halfZ);
    collider.addCapsule(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0), AST.radius, ringFrame);

    const coilStepIdx = tier.coilColliderStep;
    const fOff = RAIL.frameOffset;
    const cX = RAIL.coilColliderHalfX, cT = RAIL.coilColliderHalfThick, cD = RAIL.coilColliderHalfDepth;
    for (let i = 0; i < RAIL.coilCount; i += coilStepIdx) {
      const z = RAIL.z0 + i * RAIL.coilStep;
      collider.addBox(new THREE.Vector3(0, fOff, z), new THREE.Vector3(cX, cT, cD), ringFrame);
      collider.addBox(new THREE.Vector3(0, -fOff, z), new THREE.Vector3(cX, cT, cD), ringFrame);
      collider.addBox(new THREE.Vector3(fOff, 0, z), new THREE.Vector3(cT, RAIL.innerHalf, cD), ringFrame);
      collider.addBox(new THREE.Vector3(-fOff, 0, z), new THREE.Vector3(cT, RAIL.innerHalf, cD), ringFrame);
    }
    const railMidZ = (RAIL.z0 + RAIL.z1) * 0.5;
    const railHalfL = (RAIL.z1 - RAIL.z0) * 0.5;
    const ch = RAIL.cornerColliderHalf;
    collider.addBox(new THREE.Vector3(fOff, fOff, railMidZ), new THREE.Vector3(ch, ch, railHalfL), ringFrame);
    collider.addBox(new THREE.Vector3(-fOff, fOff, railMidZ), new THREE.Vector3(ch, ch, railHalfL), ringFrame);
    collider.addBox(new THREE.Vector3(fOff, -fOff, railMidZ), new THREE.Vector3(ch, ch, railHalfL), ringFrame);
    collider.addBox(new THREE.Vector3(-fOff, -fOff, railMidZ), new THREE.Vector3(ch, ch, railHalfL), ringFrame);

    const mOff = RAIL.muzzleOffset;
    const mL = RAIL.muzzleColliderHalfLong, mS = RAIL.muzzleColliderHalfShort, mT = RAIL.muzzleColliderHalfThick;
    collider.addBox(new THREE.Vector3(0, mOff, RAIL.z1), new THREE.Vector3(mL, mT, mT), ringFrame);
    collider.addBox(new THREE.Vector3(0, -mOff, RAIL.z1), new THREE.Vector3(mL, mT, mT), ringFrame);
    collider.addBox(new THREE.Vector3(mOff, 0, RAIL.z1), new THREE.Vector3(mT, mS, mT), ringFrame);
    collider.addBox(new THREE.Vector3(-mOff, 0, RAIL.z1), new THREE.Vector3(mT, mS, mT), ringFrame);

    const coreHalf = RAIL.coreColliderHalf;
    handles.core = collider.addBox(
      new THREE.Vector3(0, 0, (RAIL.coreZ + RAIL.shutterZ) * 0.5),
      new THREE.Vector3(coreHalf[0], coreHalf[1], coreHalf[2]),
      ringFrame,
    );

    ringFrame.updateMatrixWorld(true);
    return handles;
  };

  const dispose = () => {
    for (let i = 0; i < disposables.length; i++) disposables[i].dispose();
    disposables.length = 0;
  };

  return {
    ringFrame,
    meshes,
    drives,
    rail,
    core: coreMesh,
    shutter,
    lamps,
    asteroid: asteroidMesh,
    collar: collarMesh,
    turretAnchors,
    flakAnchors,
    setDriveDestroyed,
    colliderShapes,
    dispose,
  };
}
