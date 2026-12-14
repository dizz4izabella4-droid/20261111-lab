// millring_plant.js — Mining ring plant geometry, materials, states, and collider shapes (G19).
// Follows 75_stage_millring_design.md §1, §2, §6, §11. Zero per-frame allocations.

import { fbm3 } from '../stage_rocks.js';

export const R_IN = 1400;
export const R_OUT = 1520;
export const HALF_Z = 110;
export const SEG_COUNT = 48;
export const SEG_ANGLE = (Math.PI * 2) / SEG_COUNT;
export const OMEGA0 = (Math.PI * 2) / 90;

export const DRIVE_ANGLES = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
export const SPOKE_ANGLES = [
  Math.PI * 0.25,
  Math.PI * 0.75,
  Math.PI * 1.25,
  Math.PI * 1.75,
];

export const RAIL_Z0 = 420;
export const RAIL_Z1 = 1700;
export const COIL_COUNT = 24;
export const COIL_STEP = 53;
export const CORE_Z = 470;
export const SHUTTER_Z = 500;

const COL_PAINT = 0x8C8273;
const COL_HAZARD = 0xD9A62E;
const COL_STEEL = 0x5C5A55;
const COL_IRON = 0x4A4F57;
const COL_RUST = 0x7E2B22;
const COL_BRASS = 0xA88F4C;
const COL_LAMP_AMBER = 0xFFB040;
const COL_LAMP_EMERG = 0xFF4B28;
const COL_LAMP_DARK = 0x1A1816;
const COL_LAMP_GREEN = 0x90FFB0;
const COL_LAMP_RED = 0xFF3B2E;
const COL_COIL_ON = 0xBFEFFF;
const COL_COIL_BRIGHT = 0xF0FCFF;
const COL_COIL_DIM = 0x26343C;
const COL_COIL_DEAD = 0x14181C;

/**
 * Push a quad (a, b, c, d in CCW order) into raw position/normal/color/index arrays.
 */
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

/**
 * Append a box { x, y, z, w, h, d, color } into raw geometry builder arrays.
 */
function pushBox(THREE, pos, nrm, col, idx, spec, tmpCol) {
  tmpCol.setHex(spec.color);
  const cr = tmpCol.r, cg = tmpCol.g, cb = tmpCol.b;
  const x0 = (spec.x || 0) - spec.w * 0.5;
  const x1 = (spec.x || 0) + spec.w * 0.5;
  const y0 = (spec.y || 0) - spec.h * 0.5;
  const y1 = (spec.y || 0) + spec.h * 0.5;
  const z0 = (spec.z || 0) - spec.d * 0.5;
  const z1 = (spec.z || 0) + spec.d * 0.5;

  // +X
  pushQuad(pos, nrm, col, idx, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, cr, cg, cb);
  // -X
  pushQuad(pos, nrm, col, idx, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, cr, cg, cb);
  // +Y
  pushQuad(pos, nrm, col, idx, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0, cr, cg, cb);
  // -Y
  pushQuad(pos, nrm, col, idx, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0, -1, 0, cr, cg, cb);
  // +Z
  pushQuad(pos, nrm, col, idx, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, cr, cg, cb);
  // -Z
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

/**
 * Build one curved ring floor plate segment (7.5 deg, 8 sub-steps on PC / 4 on phone).
 */
function buildSegmentPlateGeo(THREE, subSteps) {
  const pos = [], nrm = [], col = [], idx = [];
  const cMain = new THREE.Color(COL_PAINT);
  const cDark = new THREE.Color(COL_STEEL);
  const a0 = -SEG_ANGLE * 0.5;

  for (let i = 0; i < subSteps; i++) {
    const t0 = a0 + (i / subSteps) * SEG_ANGLE;
    const t1 = a0 + ((i + 1) / subSteps) * SEG_ANGLE;
    const c0 = Math.cos(t0), s0 = Math.sin(t0);
    const c1 = Math.cos(t1), s1 = Math.sin(t1);
    const tm = (t0 + t1) * 0.5;
    const cm = Math.cos(tm), sm = Math.sin(tm);

    // Subtle panel shading alternation
    const shade = (i % 2 === 0) ? 1.0 : 0.93;
    const rM = cMain.r * shade, gM = cMain.g * shade, bM = cMain.b * shade;

    // Inner face (radius R_IN, facing inward toward origin)
    pushQuad(
      pos, nrm, col, idx,
      [c0 * R_IN, s0 * R_IN, -HALF_Z],
      [c0 * R_IN, s0 * R_IN, HALF_Z],
      [c1 * R_IN, s1 * R_IN, HALF_Z],
      [c1 * R_IN, s1 * R_IN, -HALF_Z],
      -cm, -sm, 0,
      rM, gM, bM,
    );

    // Outer shell (radius R_OUT, facing outward)
    pushQuad(
      pos, nrm, col, idx,
      [c0 * R_OUT, s0 * R_OUT, HALF_Z],
      [c0 * R_OUT, s0 * R_OUT, -HALF_Z],
      [c1 * R_OUT, s1 * R_OUT, -HALF_Z],
      [c1 * R_OUT, s1 * R_OUT, HALF_Z],
      cm, sm, 0,
      cDark.r, cDark.g, cDark.b,
    );

    // Side cap +Z
    pushQuad(
      pos, nrm, col, idx,
      [c0 * R_IN, s0 * R_IN, HALF_Z],
      [c0 * R_OUT, s0 * R_OUT, HALF_Z],
      [c1 * R_OUT, s1 * R_OUT, HALF_Z],
      [c1 * R_IN, s1 * R_IN, HALF_Z],
      0, 0, 1,
      cDark.r, cDark.g, cDark.b,
    );

    // Side cap -Z
    pushQuad(
      pos, nrm, col, idx,
      [c1 * R_IN, s1 * R_IN, -HALF_Z],
      [c1 * R_OUT, s1 * R_OUT, -HALF_Z],
      [c0 * R_OUT, s0 * R_OUT, -HALF_Z],
      [c0 * R_IN, s0 * R_IN, -HALF_Z],
      0, 0, -1,
      cDark.r, cDark.g, cDark.b,
    );
  }
  return finalizeGeo(THREE, pos, nrm, col, idx);
}

/**
 * Build curved side rims for one segment: walls at z = +/-110 rising inward from 1400 to 1360, 12 m thick.
 */
function buildSegmentRimGeo(THREE, subSteps) {
  const pos = [], nrm = [], col = [], idx = [];
  const cRim = new THREE.Color(COL_STEEL);
  const cStripe = new THREE.Color(COL_HAZARD);
  const rTop = R_IN - 40;
  const a0 = -SEG_ANGLE * 0.5;

  for (let side = 0; side < 2; side++) {
    const sgn = side === 0 ? 1 : -1;
    const zOuter = sgn * HALF_Z;
    const zInner = sgn * (HALF_Z - 12);
    const zMin = Math.min(zOuter, zInner);
    const zMax = Math.max(zOuter, zInner);

    for (let i = 0; i < subSteps; i++) {
      const t0 = a0 + (i / subSteps) * SEG_ANGLE;
      const t1 = a0 + ((i + 1) / subSteps) * SEG_ANGLE;
      const c0 = Math.cos(t0), s0 = Math.sin(t0);
      const c1 = Math.cos(t1), s1 = Math.sin(t1);
      const tm = (t0 + t1) * 0.5;
      const cm = Math.cos(tm), sm = Math.sin(tm);
      const useStripe = (i === 0 || i === subSteps - 1);
      const colUse = useStripe ? cStripe : cRim;

      // Top face (at r = 1360, facing inward toward origin)
      pushQuad(
        pos, nrm, col, idx,
        [c0 * rTop, s0 * rTop, zMin],
        [c0 * rTop, s0 * rTop, zMax],
        [c1 * rTop, s1 * rTop, zMax],
        [c1 * rTop, s1 * rTop, zMin],
        -cm, -sm, 0,
        colUse.r, colUse.g, colUse.b,
      );

      // Inner Z wall (facing z=0)
      pushQuad(
        pos, nrm, col, idx,
        [c0 * R_IN, s0 * R_IN, zInner],
        [c0 * rTop, s0 * rTop, zInner],
        [c1 * rTop, s1 * rTop, zInner],
        [c1 * R_IN, s1 * R_IN, zInner],
        0, 0, -sgn,
        cRim.r, cRim.g, cRim.b,
      );

      // Outer Z wall (facing away from z=0)
      pushQuad(
        pos, nrm, col, idx,
        [c1 * R_IN, s1 * R_IN, zOuter],
        [c1 * rTop, s1 * rTop, zOuter],
        [c0 * rTop, s0 * rTop, zOuter],
        [c0 * R_IN, s0 * R_IN, zOuter],
        0, 0, sgn,
        cRim.r * 0.85, cRim.g * 0.85, cRim.b * 0.85,
      );
    }
  }
  return finalizeGeo(THREE, pos, nrm, col, idx);
}

/**
 * Build one floor rib across the segment: 8 m wide (along Y/arc), 6 m tall (radial inward), z = -98..+98.
 */
function buildSegmentRibGeo(THREE) {
  const pos = [], nrm = [], col = [], idx = [];
  const tmp = new THREE.Color();
  pushBox(THREE, pos, nrm, col, idx, {
    x: R_IN - 3, y: 0, z: 0,
    w: 6, h: 8, d: (HALF_Z - 12) * 2,
    color: COL_STEEL,
  }, tmp);
  return finalizeGeo(THREE, pos, nrm, col, idx);
}

/**
 * Build amber work lamp quads for one segment (4 emissive quads along the inner rim edges).
 */
function buildSegmentLampGeo(THREE) {
  const pos = [], nrm = [], col = [], idx = [];
  const tmp = new THREE.Color();
  const offsetsY = [-42, 42];
  const offsetsZ = [-(HALF_Z - 15), (HALF_Z - 15)];
  for (let iy = 0; iy < offsetsY.length; iy++) {
    for (let iz = 0; iz < offsetsZ.length; iz++) {
      pushBox(THREE, pos, nrm, col, idx, {
        x: R_IN - 32, y: offsetsY[iy], z: offsetsZ[iz],
        w: 3, h: 12, d: 3,
        color: 0xffffff,
      }, tmp);
    }
  }
  return finalizeGeo(THREE, pos, nrm, col, idx);
}

/**
 * Grinder block: 90 (along circle/Y) x 60 (radial/X) x 120 (along Z), standing on floor at z=0.
 * Outer face at radius 1400 -> centre at radius 1400 - 30 = 1370.
 */
function buildGrinderGeo(THREE) {
  const pos = [], nrm = [], col = [], idx = [];
  const tmp = new THREE.Color();
  // Main block
  pushBox(THREE, pos, nrm, col, idx, {
    x: 0, y: 0, z: 0, w: 60, h: 90, d: 120, color: COL_STEEL,
  }, tmp);
  // Hazard yellow stripe bands on top & sides
  pushBox(THREE, pos, nrm, col, idx, {
    x: -30.4, y: -32, z: 0, w: 1.2, h: 10, d: 118, color: COL_HAZARD,
  }, tmp);
  pushBox(THREE, pos, nrm, col, idx, {
    x: -30.4, y: 32, z: 0, w: 1.2, h: 10, d: 118, color: COL_HAZARD,
  }, tmp);
  pushBox(THREE, pos, nrm, col, idx, {
    x: -10, y: 0, z: 60.4, w: 36, h: 86, d: 1.2, color: COL_PAINT,
  }, tmp);
  pushBox(THREE, pos, nrm, col, idx, {
    x: -10, y: 0, z: -60.4, w: 36, h: 86, d: 1.2, color: COL_PAINT,
  }, tmp);
  return finalizeGeo(THREE, pos, nrm, col, idx);
}

/**
 * Spoke truss beam: 60 x 60 square section along +X from radius 420 to 1400.
 */
function buildSpokeGeo(THREE, pc) {
  const pos = [], nrm = [], col = [], idx = [];
  const tmp = new THREE.Color();
  const len = R_IN - 420; // 980 m
  const midX = 420 + len * 0.5;
  const chord = 9;
  const off = 25.5;

  // 4 longitudinal corner chords
  pushBox(THREE, pos, nrm, col, idx, { x: midX, y: off, z: off, w: len, h: chord, d: chord, color: COL_PAINT }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: midX, y: -off, z: off, w: len, h: chord, d: chord, color: COL_PAINT }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: midX, y: off, z: -off, w: len, h: chord, d: chord, color: COL_PAINT }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: midX, y: -off, z: -off, w: len, h: chord, d: chord, color: COL_PAINT }, tmp);

  // Cross frames every ~98 m (PC 10, phone 6)
  const bays = pc ? 10 : 6;
  for (let b = 0; b <= bays; b++) {
    const bx = 420 + (b / bays) * len;
    pushBox(THREE, pos, nrm, col, idx, { x: bx, y: 0, z: off, w: 7, h: 58, d: 7, color: COL_STEEL }, tmp);
    pushBox(THREE, pos, nrm, col, idx, { x: bx, y: 0, z: -off, w: 7, h: 58, d: 7, color: COL_STEEL }, tmp);
    pushBox(THREE, pos, nrm, col, idx, { x: bx, y: off, z: 0, w: 7, h: 7, d: 58, color: COL_STEEL }, tmp);
    pushBox(THREE, pos, nrm, col, idx, { x: bx, y: -off, z: 0, w: 7, h: 7, d: 58, color: COL_STEEL }, tmp);
  }
  return finalizeGeo(THREE, pos, nrm, col, idx);
}

/**
 * Green guide lamps along a spoke.
 */
function buildSpokeLampGeo(THREE) {
  const pos = [], nrm = [], col = [], idx = [];
  const tmp = new THREE.Color();
  for (let i = 0; i < 6; i++) {
    const x = 500 + i * 160;
    pushBox(THREE, pos, nrm, col, idx, { x, y: 0, z: 31.5, w: 22, h: 5, d: 2, color: 0xffffff }, tmp);
    pushBox(THREE, pos, nrm, col, idx, { x, y: 0, z: -31.5, w: 22, h: 5, d: 2, color: 0xffffff }, tmp);
  }
  return finalizeGeo(THREE, pos, nrm, col, idx);
}

/**
 * Captured central asteroid: rough sphere radius 380 displaced via stage_rocks fbm3.
 */
function buildAsteroidGeo(THREE, pc) {
  const geo = new THREE.IcosahedronGeometry(380, pc ? 4 : 3);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cDark = new THREE.Color(0x4A4038);
  const cMid = new THREE.Color(0x6B5E52);
  const cGlint = new THREE.Color(0x9A8C78);
  const cTmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
    const len = Math.hypot(vx, vy, vz) || 1;
    const nx = vx / len, ny = vy / len, nz = vz / len;
    const n1 = fbm3(nx * 2.1 + 7.3, ny * 2.1 + 19.1, nz * 2.1 + 31.7);
    const n2 = fbm3(nx * 5.3 + 41.2, ny * 5.3 + 11.4, nz * 5.3 + 23.8);
    const r = 380 * (1 + n1 * 0.14 + n2 * 0.04);
    pos.setXYZ(i, nx * r, ny * r, nz * r);

    const t = Math.max(0, Math.min(1, 0.5 + n1 * 0.9));
    cTmp.lerpColors(cDark, cMid, t);
    if (n2 > 0.24) cTmp.lerp(cGlint, 0.45);
    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }
  pos.needsUpdate = true;
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * One coil frame of the mass driver rail: inner opening 70 x 70, wall thickness 8, depth 10.
 */
function buildCoilFrameGeo(THREE) {
  const pos = [], nrm = [], col = [], idx = [];
  const tmp = new THREE.Color();
  const halfInner = 35;
  const thick = 8;
  const outer = halfInner * 2 + thick * 2; // 86
  const off = halfInner + thick * 0.5;     // 39
  const depth = 10;

  pushBox(THREE, pos, nrm, col, idx, { x: 0, y: off, z: 0, w: outer, h: thick, d: depth, color: 0xffffff }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: 0, y: -off, z: 0, w: outer, h: thick, d: depth, color: 0xffffff }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: off, y: 0, z: 0, w: thick, h: halfInner * 2, d: depth, color: 0xffffff }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: -off, y: 0, z: 0, w: thick, h: halfInner * 2, d: depth, color: 0xffffff }, tmp);
  return finalizeGeo(THREE, pos, nrm, col, idx);
}

/**
 * 4 corner rails (z = 420..1700) + muzzle frame at z = 1700 (110 x 110 outer, 70 x 70 inner).
 */
function buildRailStructureGeo(THREE) {
  const pos = [], nrm = [], col = [], idx = [];
  const tmp = new THREE.Color();
  const len = RAIL_Z1 - RAIL_Z0; // 1280
  const midZ = (RAIL_Z0 + RAIL_Z1) * 0.5;
  const cOff = 39;

  // 4 corner rails
  pushBox(THREE, pos, nrm, col, idx, { x: cOff, y: cOff, z: midZ, w: 9, h: 9, d: len, color: COL_STEEL }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: -cOff, y: cOff, z: midZ, w: 9, h: 9, d: len, color: COL_STEEL }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: cOff, y: -cOff, z: midZ, w: 9, h: 9, d: len, color: COL_STEEL }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: -cOff, y: -cOff, z: midZ, w: 9, h: 9, d: len, color: COL_STEEL }, tmp);

  // Muzzle frame at z = 1700: outer 110 x 110, opening 70 x 70 -> wall 20 m
  const mDepth = 20;
  pushBox(THREE, pos, nrm, col, idx, { x: 0, y: 45, z: RAIL_Z1, w: 110, h: 20, d: mDepth, color: COL_PAINT }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: 0, y: -45, z: RAIL_Z1, w: 110, h: 20, d: mDepth, color: COL_PAINT }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: 45, y: 0, z: RAIL_Z1, w: 20, h: 70, d: mDepth, color: COL_PAINT }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: -45, y: 0, z: RAIL_Z1, w: 20, h: 70, d: mDepth, color: COL_PAINT }, tmp);
  // Hazard stripe trim on muzzle face
  pushBox(THREE, pos, nrm, col, idx, { x: 0, y: 52, z: RAIL_Z1 + 10.5, w: 106, h: 5, d: 1.2, color: COL_HAZARD }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: 0, y: -52, z: RAIL_Z1 + 10.5, w: 106, h: 5, d: 1.2, color: COL_HAZARD }, tmp);

  return finalizeGeo(THREE, pos, nrm, col, idx);
}

/**
 * Domed spin drive housing: 40 x 30 x 40 in local frame (X = radial inward, Y = tangent, Z = axial).
 */
function buildDriveHousingGeo(THREE) {
  const pos = [], nrm = [], col = [], idx = [];
  const tmp = new THREE.Color();
  // Base block
  pushBox(THREE, pos, nrm, col, idx, { x: 0, y: 0, z: 0, w: 20, h: 38, d: 38, color: COL_IRON }, tmp);
  // Stepped dome top (inward along -X)
  pushBox(THREE, pos, nrm, col, idx, { x: -13, y: 0, z: 0, w: 10, h: 28, d: 28, color: COL_RUST }, tmp);
  // Brass rotor coils
  pushBox(THREE, pos, nrm, col, idx, { x: -4, y: -18, z: 0, w: 14, h: 6, d: 24, color: COL_BRASS }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: -4, y: 18, z: 0, w: 14, h: 6, d: 24, color: COL_BRASS }, tmp);
  // Red status core
  pushBox(THREE, pos, nrm, col, idx, { x: -18.5, y: 0, z: 0, w: 2.5, h: 12, d: 12, color: COL_LAMP_RED }, tmp);
  return finalizeGeo(THREE, pos, nrm, col, idx);
}

/**
 * Pad geometry: 24 x 24 m plate on the floor (3 m thick radially) with yellow chevrons.
 */
function buildPadGeo(THREE) {
  const pos = [], nrm = [], col = [], idx = [];
  const tmp = new THREE.Color();
  // Base plate
  pushBox(THREE, pos, nrm, col, idx, { x: 0, y: 0, z: 0, w: 3, h: 24, d: 24, color: COL_STEEL }, tmp);
  // Hazard yellow chevron bars on the inner face (-X)
  pushBox(THREE, pos, nrm, col, idx, { x: -1.8, y: -7, z: 0, w: 0.8, h: 3.5, d: 20, color: COL_HAZARD }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: -1.8, y: 0, z: 0, w: 0.8, h: 3.5, d: 20, color: COL_HAZARD }, tmp);
  pushBox(THREE, pos, nrm, col, idx, { x: -1.8, y: 7, z: 0, w: 0.8, h: 3.5, d: 20, color: COL_HAZARD }, tmp);
  return finalizeGeo(THREE, pos, nrm, col, idx);
}

/**
 * Build the mining ring plant.
 * Total plant draw calls on PC: 18 (within design §11 limit of <= 22).
 */
export function buildPlant(THREE, pc = true) {
  const ringFrame = new THREE.Object3D();
  ringFrame.name = 'millring_ringFrame';

  const disposables = [];
  const meshes = [];
  const subSteps = pc ? 8 : 4;

  // Shared scratch objects for updates (zero per-frame alloc)
  const _m4 = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _scl = new THREE.Vector3(1, 1, 1);
  const _axisZ = new THREE.Vector3(0, 0, 1);
  const _colA = new THREE.Color();
  const _colB = new THREE.Color();

  // ---- 1. Ring segments (48 instanced, 4 InstancedMeshes = 4 draw calls) ----
  const plateGeo = buildSegmentPlateGeo(THREE, subSteps);
  const rimGeo = buildSegmentRimGeo(THREE, subSteps);
  const ribGeo = buildSegmentRibGeo(THREE);
  const lampGeo = buildSegmentLampGeo(THREE);

  const plateMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.28 });
  const rimMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.76, metalness: 0.36 });
  const ribMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.34 });
  const lampMat = new THREE.MeshBasicMaterial({ color: COL_LAMP_AMBER, fog: false });

  disposables.push(plateGeo, rimGeo, ribGeo, lampGeo, plateMat, rimMat, ribMat, lampMat);

  const plateInst = new THREE.InstancedMesh(plateGeo, plateMat, SEG_COUNT);
  const rimInst = new THREE.InstancedMesh(rimGeo, rimMat, SEG_COUNT);
  const ribInst = new THREE.InstancedMesh(ribGeo, ribMat, SEG_COUNT);
  const lampInst = new THREE.InstancedMesh(lampGeo, lampMat, SEG_COUNT);

  for (let k = 0; k < SEG_COUNT; k++) {
    const a = k * SEG_ANGLE;
    _quat.setFromAxisAngle(_axisZ, a);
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

  // ---- 2. Grinder blocks (12 instanced in segments 0, 4, ..., 44 = 1 draw call) ----
  const grinderGeo = buildGrinderGeo(THREE);
  const grinderMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.3 });
  disposables.push(grinderGeo, grinderMat);

  const grinderInst = new THREE.InstancedMesh(grinderGeo, grinderMat, 12);
  const grinderCenterR = R_IN - 30; // outer face at 1400 -> centre at 1370
  for (let i = 0; i < 12; i++) {
    const segIdx = i * 4 + 2; // [Claude 2026-12-14] +2: keep grinders off the drives at 0, 120, 240 deg
    const a = segIdx * SEG_ANGLE;
    _quat.setFromAxisAngle(_axisZ, a);
    _pos.set(Math.cos(a) * grinderCenterR, Math.sin(a) * grinderCenterR, 0);
    _m4.compose(_pos, _quat, _scl);
    grinderInst.setMatrixAt(i, _m4);
  }
  grinderInst.instanceMatrix.needsUpdate = true;
  grinderInst.frustumCulled = false;
  ringFrame.add(grinderInst);
  meshes.push(grinderInst);

  // ---- 3. Spokes x4 + Green guide lamps (2 draw calls) ----
  const spokeGeo = buildSpokeGeo(THREE, pc);
  const spokeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.35 });
  const spokeLampGeo = buildSpokeLampGeo(THREE);
  const spokeLampMat = new THREE.MeshBasicMaterial({ color: COL_LAMP_GREEN, fog: false });
  disposables.push(spokeGeo, spokeMat, spokeLampGeo, spokeLampMat);

  const spokeInst = new THREE.InstancedMesh(spokeGeo, spokeMat, 4);
  const spokeLampInst = new THREE.InstancedMesh(spokeLampGeo, spokeLampMat, 4);
  for (let i = 0; i < 4; i++) {
    _quat.setFromAxisAngle(_axisZ, SPOKE_ANGLES[i]);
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

  // ---- 4. Collar (radius 420, z = -140..+140 = 1 draw call) ----
  const collarGeo = new THREE.CylinderGeometry(420, 420, 280, pc ? 36 : 20);
  collarGeo.rotateX(Math.PI * 0.5);
  const collarMat = new THREE.MeshStandardMaterial({ color: COL_PAINT, roughness: 0.76, metalness: 0.4 });
  disposables.push(collarGeo, collarMat);
  const collarMesh = new THREE.Mesh(collarGeo, collarMat);
  collarMesh.name = 'millring_collar';
  ringFrame.add(collarMesh);
  meshes.push(collarMesh);

  // ---- 5. Captured asteroid (radius 380 at origin = 1 draw call) ----
  const asteroidGeo = buildAsteroidGeo(THREE, pc);
  const asteroidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.16 });
  disposables.push(asteroidGeo, asteroidMat);
  const asteroidMesh = new THREE.Mesh(asteroidGeo, asteroidMat);
  asteroidMesh.name = 'millring_asteroid';
  ringFrame.add(asteroidMesh);
  meshes.push(asteroidMesh);

  // ---- 6. Mass driver rail: 24 instanced coil frames + 4 corner rails & muzzle (2 draw calls) ----
  const coilGeo = buildCoilFrameGeo(THREE);
  const coilMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  disposables.push(coilGeo, coilMat);
  const coilInst = new THREE.InstancedMesh(coilGeo, coilMat, COIL_COUNT);
  coilInst.frustumCulled = false;
  _colA.setHex(COL_COIL_ON);
  _quat.identity();
  for (let i = 0; i < COIL_COUNT; i++) {
    const z = RAIL_Z0 + i * COIL_STEP;
    _pos.set(0, 0, z);
    _m4.compose(_pos, _quat, _scl);
    coilInst.setMatrixAt(i, _m4);
    coilInst.setColorAt(i, _colA);
  }
  coilInst.instanceMatrix.needsUpdate = true;
  if (coilInst.instanceColor) coilInst.instanceColor.needsUpdate = true;

  const railStructGeo = buildRailStructureGeo(THREE);
  const railStructMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, metalness: 0.45 });
  disposables.push(railStructGeo, railStructMat);
  const railStructMesh = new THREE.Mesh(railStructGeo, railStructMat);
  railStructMesh.name = 'millring_rail_structure';

  ringFrame.add(coilInst, railStructMesh);
  meshes.push(coilInst, railStructMesh);

  // ---- 7. Driver core & 2-door shutter (2 draw calls) ----
  const coreGeo = new THREE.CylinderGeometry(25, 25, 40, pc ? 24 : 14);
  coreGeo.rotateX(Math.PI * 0.5);
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xFFB85C, fog: false });
  disposables.push(coreGeo, coreMat);
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.position.set(0, 0, CORE_Z);
  coreMesh.name = 'millring_core';
  ringFrame.add(coreMesh);
  meshes.push(coreMesh);

  const shutterDoorGeo = new THREE.BoxGeometry(36, 70, 8);
  const shutterMat = new THREE.MeshStandardMaterial({ color: COL_IRON, roughness: 0.72, metalness: 0.5 });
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
      const offset = 18 + v * 38;
      _quat.identity();
      _pos.set(-offset, 0, SHUTTER_Z);
      _m4.compose(_pos, _quat, _scl);
      shutterInst.setMatrixAt(0, _m4);
      _pos.set(offset, 0, SHUTTER_Z);
      _m4.compose(_pos, _quat, _scl);
      shutterInst.setMatrixAt(1, _m4);
      shutterInst.instanceMatrix.needsUpdate = true;
    },
  };
  shutter.setOpen(0);

  // ---- 8. Spin drives x3 (3 individual meshes for Outline), hatches (1 InstancedMesh of 6), pads (1 InstancedMesh of 3) ----
  const driveGeo = buildDriveHousingGeo(THREE);
  const hatchDoorGeo = new THREE.BoxGeometry(8, 40, 40);
  const hatchMat = new THREE.MeshStandardMaterial({ color: COL_IRON, roughness: 0.72, metalness: 0.48 });
  const padGeo = buildPadGeo(THREE);
  const padMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.3 });
  disposables.push(driveGeo, hatchDoorGeo, hatchMat, padGeo, padMat);

  const hatchInst = new THREE.InstancedMesh(hatchDoorGeo, hatchMat, 6);
  hatchInst.frustumCulled = false;
  const padInst = new THREE.InstancedMesh(padGeo, padMat, 3);
  padInst.frustumCulled = false;
  ringFrame.add(hatchInst, padInst);
  meshes.push(hatchInst, padInst);

  const drives = [];
  const updateHatchInstance = (driveIdx, openVal) => {
    const a = DRIVE_ANGLES[driveIdx];
    const ca = Math.cos(a), sa = Math.sin(a);
    const rHatch = R_IN - 34; // covers domed housing (height 30)
    const zShift = 20 + openVal * 28;
    _quat.setFromAxisAngle(_axisZ, a);
    // Door 0 (-Z)
    _pos.set(ca * rHatch, sa * rHatch, -zShift);
    _m4.compose(_pos, _quat, _scl);
    hatchInst.setMatrixAt(driveIdx * 2, _m4);
    // Door 1 (+Z)
    _pos.set(ca * rHatch, sa * rHatch, zShift);
    _m4.compose(_pos, _quat, _scl);
    hatchInst.setMatrixAt(driveIdx * 2 + 1, _m4);
    hatchInst.instanceMatrix.needsUpdate = true;
  };

  for (let i = 0; i < 3; i++) {
    const angle = DRIVE_ANGLES[i];
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const dMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, metalness: 0.42 });
    disposables.push(dMat);

    const housing = new THREE.Mesh(driveGeo, dMat);
    housing.name = `millring_drive_${i}`;
    housing.position.set(ca * (R_IN - 15), sa * (R_IN - 15), 0);
    housing.rotation.z = angle;
    ringFrame.add(housing);
    meshes.push(housing);

    // Pad: 50 m before drive along spin direction (+theta)
    const padAngle = angle - 50 / R_IN;
    const pca = Math.cos(padAngle), psa = Math.sin(padAngle);
    const padR = R_IN - 1.5;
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
        posRing: new THREE.Vector3(pca * R_IN, psa * R_IN, 0),
        halfSize: 12,
      },
      posRing: new THREE.Vector3(ca * (R_IN - 15), sa * (R_IN - 15), 0),
      hp: 40,
      maxHp: 40,
      open: 0,
      holdTime: 0,
      opening: false,
      destroyed: false,
      mat: dMat,
    };
    drives.push(driveRec);
  }
  padInst.instanceMatrix.needsUpdate = true;

  // ---- 9. Turret anchors (18 total: 6 around each drive within 300 m, on floor & rim walls) ----
  const turretAnchors = [];
  const turretOffsets = [
    { dArc: -160, z: -72, rOff: 8 },
    { dArc: -120, z: 72, rOff: 8 },
    { dArc: 110, z: -78, rOff: 8 },
    { dArc: 150, z: 78, rOff: 8 },
    { dArc: -40, z: -96, rOff: 26 }, // rim wall -Z
    { dArc: 60, z: 96, rOff: 26 },   // rim wall +Z
  ];
  for (let d = 0; d < 3; d++) {
    const baseA = DRIVE_ANGLES[d];
    for (let k = 0; k < 6; k++) {
      const off = turretOffsets[k];
      const a = baseA + off.dArc / R_IN;
      const r = R_IN - off.rOff;
      turretAnchors.push({
        driveIndex: d,
        angle: a,
        posRing: new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, off.z),
      });
    }
  }

  // ---- 10. Flak pod anchors inside rail (6 total: 2 per 400 m) ----
  const flakAnchors = [
    new THREE.Vector3(-24, 14, 1520),
    new THREE.Vector3(24, -14, 1340),
    new THREE.Vector3(-24, -14, 1120),
    new THREE.Vector3(24, 14, 940),
    new THREE.Vector3(-24, 14, 740),
    new THREE.Vector3(24, -14, 590),
  ];

  // ---- 11. State setters (zero per-frame alloc) ----
  const lamps = {
    ringMat: lampMat,
    spokeMat: spokeLampMat,
    mode: 'normal',
    setMode(mode, t = 0) {
      this.mode = mode;
      if (mode === 'normal') {
        lampMat.color.setHex(COL_LAMP_AMBER);
        spokeLampMat.color.setHex(COL_LAMP_GREEN);
      } else if (mode === 'emergency') {
        const flick = 0.55 + 0.45 * Math.sin(t * 14.0);
        _colA.setHex(COL_LAMP_EMERG);
        _colB.setHex(COL_LAMP_AMBER);
        lampMat.color.lerpColors(_colA, _colB, flick * 0.35);
        spokeLampMat.color.setHex(COL_LAMP_EMERG);
      } else {
        lampMat.color.setHex(COL_LAMP_DARK);
        spokeLampMat.color.setHex(COL_LAMP_DARK);
      }
    },
  };

  const rail = {
    coils: coilInst,
    structure: railStructMesh,
    z0: RAIL_Z0,
    z1: RAIL_Z1,
    coilCount: COIL_COUNT,
    coilStep: COIL_STEP,
    setState(mode, t = 0, blownCount = 0) {
      for (let i = 0; i < COIL_COUNT; i++) {
        if (mode === 'dark') {
          _colA.setHex(COL_COIL_DEAD);
        } else if (mode === 'exploding') {
          _colA.setHex(i < blownCount ? COL_COIL_DEAD : COL_COIL_ON);
        } else if (mode === 'chase') {
          // Sequence lighting toward the core (from muzzle index 23 down to 0)
          const wave = (COIL_COUNT - 1) - ((t * 12) % COIL_COUNT);
          const dist = Math.abs(i - wave);
          const glow = dist < 2.2 ? (1 - dist / 2.2) : 0;
          _colA.setHex(COL_COIL_DIM);
          _colB.setHex(COL_COIL_BRIGHT);
          _colA.lerp(_colB, glow);
        } else if (mode === 'bright') {
          _colA.setHex(COL_COIL_BRIGHT);
        } else {
          _colA.setHex(COL_COIL_ON);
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
    d.mat.color.setHex(0x282624);
  };

  // ---- 12. Collider shapes per design §6 (PC: 292 shapes <= 400; Phone: 172 shapes <= 200) ----
  const colliderFrames = [];
  const colliderShapes = (collider) => {
    const handles = {
      core: null,
      turrets: [],
      drives: [],
    };

    // Floor shell
    collider.addCylinderShell(ringFrame, R_IN, R_OUT, HALF_Z);

    // Segment frames for tangent-aligned rims, ribs, and grinder blocks
    const segStep = pc ? 1 : 2;
    const segArcLen = R_IN * SEG_ANGLE * segStep;
    const segFrames = [];
    for (let k = 0; k < SEG_COUNT; k += segStep) {
      const f = new THREE.Object3D();
      f.rotation.z = k * SEG_ANGLE;
      ringFrame.add(f);
      colliderFrames.push(f);
      segFrames.push({ k, f });

      // 2 side rims (z = +/-104, height 40 m inward from 1400 to 1360, thickness 12 m)
      const rimCenterX = R_IN - 20;
      const rimHalf = new THREE.Vector3(20, segArcLen * 0.5, 6);
      collider.addBox(new THREE.Vector3(rimCenterX, 0, HALF_Z - 6), rimHalf, f);
      collider.addBox(new THREE.Vector3(rimCenterX, 0, -(HALF_Z - 6)), rimHalf, f);

      // 1 rib (8 m wide, 6 m tall)
      collider.addBox(
        new THREE.Vector3(R_IN - 3, 0, 0),
        new THREE.Vector3(3, 4, HALF_Z - 12),
        f,
      );
    }

    // 12 grinder blocks (every 4th segment: 2, 6, ..., 46)
    for (let i = 0; i < 12; i++) {
      const segIdx = i * 4 + 2; // [Claude 2026-12-14] +2: keep grinders off the drives at 0, 120, 240 deg
      const f = new THREE.Object3D();
      f.rotation.z = segIdx * SEG_ANGLE;
      ringFrame.add(f);
      colliderFrames.push(f);
      collider.addBox(
        new THREE.Vector3(R_IN - 30, 0, 0),
        new THREE.Vector3(30, 45, 60),
        f,
      );
    }

    // 3 drive housings + 3 pads
    for (let i = 0; i < 3; i++) {
      const d = drives[i];
      const df = new THREE.Object3D();
      df.rotation.z = d.angle;
      ringFrame.add(df);
      colliderFrames.push(df);
      handles.drives.push(
        collider.addBox(new THREE.Vector3(R_IN - 15, 0, 0), new THREE.Vector3(15, 20, 20), df),
      );

      const pf = new THREE.Object3D();
      pf.rotation.z = d.padAngle;
      ringFrame.add(pf);
      colliderFrames.push(pf);
      collider.addBox(new THREE.Vector3(R_IN - 1.5, 0, 0), new THREE.Vector3(1.5, 12, 12), pf);
    }

    // 18 turret boxes
    for (let i = 0; i < turretAnchors.length; i++) {
      const ta = turretAnchors[i];
      handles.turrets.push(
        collider.addBox(ta.posRing, new THREE.Vector3(8, 8, 8), ringFrame),
      );
    }

    // 4 spoke capsules (r = 42, from radius 420 to 1400)
    for (let i = 0; i < 4; i++) {
      const a = SPOKE_ANGLES[i];
      const ca = Math.cos(a), sa = Math.sin(a);
      collider.addCapsule(
        new THREE.Vector3(ca * 420, sa * 420, 0),
        new THREE.Vector3(ca * R_IN, sa * R_IN, 0),
        42,
        ringFrame,
      );
    }

    // Collar: a solid cylinder r = 420, z = -140..+140. [Claude 2026-12-14] Was a capsule, whose end caps
    // reached z = +-560 and swallowed the rail start (z 420) and the driver core (z 470).
    collider.addCylinderShell(ringFrame, 0, 420, 140);

    // Asteroid capsule (a = b = origin, r = 380)
    collider.addCapsule(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 0),
      380,
      ringFrame,
    );

    // Mass driver rail: coil frames (open lattice gaps 40 x 40 between frames) + 4 corner rails
    const coilStepIdx = pc ? 1 : 2;
    for (let i = 0; i < COIL_COUNT; i += coilStepIdx) {
      const z = RAIL_Z0 + i * COIL_STEP;
      collider.addBox(new THREE.Vector3(0, 39, z), new THREE.Vector3(43, 4, 5), ringFrame);
      collider.addBox(new THREE.Vector3(0, -39, z), new THREE.Vector3(43, 4, 5), ringFrame);
      collider.addBox(new THREE.Vector3(39, 0, z), new THREE.Vector3(4, 35, 5), ringFrame);
      collider.addBox(new THREE.Vector3(-39, 0, z), new THREE.Vector3(4, 35, 5), ringFrame);
    }
    const railMidZ = (RAIL_Z0 + RAIL_Z1) * 0.5;
    const railHalfL = (RAIL_Z1 - RAIL_Z0) * 0.5;
    collider.addBox(new THREE.Vector3(39, 39, railMidZ), new THREE.Vector3(4.5, 4.5, railHalfL), ringFrame);
    collider.addBox(new THREE.Vector3(-39, 39, railMidZ), new THREE.Vector3(4.5, 4.5, railHalfL), ringFrame);
    collider.addBox(new THREE.Vector3(39, -39, railMidZ), new THREE.Vector3(4.5, 4.5, railHalfL), ringFrame);
    collider.addBox(new THREE.Vector3(-39, -39, railMidZ), new THREE.Vector3(4.5, 4.5, railHalfL), ringFrame);

    // Muzzle (4 boxes at z = 1700)
    collider.addBox(new THREE.Vector3(0, 45, RAIL_Z1), new THREE.Vector3(55, 10, 10), ringFrame);
    collider.addBox(new THREE.Vector3(0, -45, RAIL_Z1), new THREE.Vector3(55, 10, 10), ringFrame);
    collider.addBox(new THREE.Vector3(45, 0, RAIL_Z1), new THREE.Vector3(10, 35, 10), ringFrame);
    collider.addBox(new THREE.Vector3(-45, 0, RAIL_Z1), new THREE.Vector3(10, 35, 10), ringFrame);

    // Core & shutter (1 box)
    handles.core = collider.addBox(
      new THREE.Vector3(0, 0, (CORE_Z + SHUTTER_Z) * 0.5),
      new THREE.Vector3(34, 34, 30),
      ringFrame,
    );

    ringFrame.updateMatrixWorld(true);
    return handles;
  };

  const dispose = () => {
    for (let i = 0; i < disposables.length; i++) {
      disposables[i].dispose();
    }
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
