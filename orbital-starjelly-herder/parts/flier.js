import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MS_SCHEMES } from './ms.js';
import { loft, convexGeo } from './models.js';
import { makePlume } from './fx.js';
import { clamp, boxUV } from './util.js';
import { flierLookMode } from './flier_look.js';

// Original angular twin-engine stealth air-superiority fighter (G40 cruise form).
// Axes: nose toward -Z, up +Y, right +X. Origin at fuselage centre of lift.
// Dimensions: length ~19 m (z = -10.4 .. +8.5), wingspan ~13.5 m, height ~5.0 m.

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const MAX_SURF = 20 * DEG;
const BRAKE_RUD = 25 * DEG;
const ZERO_AV = { x: 0, y: 0, z: 0 };
const _lastForm = new WeakMap();
const _col = new THREE.Color();

function swapAttr(attr, i, j) {
  const s = attr.itemSize;
  const arr = attr.array;
  for (let k = 0; k < s; k++) {
    const a = i * s + k;
    const b = j * s + k;
    const tmp = arr[a];
    arr[a] = arr[b];
    arr[b] = tmp;
  }
}

function mirrorX(g) {
  const m = g.index ? g.toNonIndexed() : g.clone();
  m.scale(-1, 1, 1);
  const pos = m.attributes.position;
  const nrm = m.attributes.normal;
  const uv = m.attributes.uv;
  const col = m.attributes.color;
  for (let i = 0; i < pos.count; i += 3) {
    swapAttr(pos, i + 1, i + 2);
    if (nrm) swapAttr(nrm, i + 1, i + 2);
    if (uv) swapAttr(uv, i + 1, i + 2);
    if (col) swapAttr(col, i + 1, i + 2);
  }
  m.computeVertexNormals();
  return m;
}

function prep(g, colorVal = null) {
  const x = g.index ? g.toNonIndexed() : g;
  if (!x.attributes.normal) x.computeVertexNormals();
  if (!x.attributes.uv) boxUV(x, 0.14);
  if (colorVal !== null) {
    if (Array.isArray(colorVal)) _col.setRGB(colorVal[0], colorVal[1], colorVal[2]);
    else _col.setHex(colorVal);
    const n = x.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = _col.r;
      arr[i * 3 + 1] = _col.g;
      arr[i * 3 + 2] = _col.b;
    }
    x.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  }
  return x;
}

function mergeBucket(list) {
  return mergeGeometries(list, false);
}

/** Faceted chined fuselage cross-section (sharp lateral chines, flat panels). */
function chineRing(z, w, hTop, hBot, y = 0, chineY = 0, topRatio = 0.34, botRatio = 0.42) {
  const hw = w * 0.5;
  const tw = hw * topRatio;
  const bw = hw * botRatio;
  return [
    V(-tw, y + hTop, z),
    V(tw, y + hTop, z),
    V(hw, y + chineY, z),
    V(bw, y - hBot, z),
    V(-bw, y - hBot, z),
    V(-hw, y + chineY, z),
  ];
}

/** Diamond cross-section for pointed nose and sharp chine transitions. */
function diamondRing(z, w, hTop, hBot, y = 0) {
  const hw = w * 0.5;
  return [
    V(0, y + hTop, z),
    V(hw, y, z),
    V(0, y - hBot, z),
    V(-hw, y, z),
  ];
}

/** Sharp-edged faceted plate with top/bottom thickness along Y. */
function facetedWing(pts2, thickRoot, thickTip, uvScale = 0.12) {
  const pts = [];
  const xMin = Math.min(...pts2.map((p) => Math.abs(p[0])));
  const xMax = Math.max(...pts2.map((p) => Math.abs(p[0])));
  const span = Math.max(0.001, xMax - xMin);
  for (const [x, y, z] of pts2) {
    const f = clamp((Math.abs(x) - xMin) / span, 0, 1);
    const th = (thickRoot + (thickTip - thickRoot) * f) * 0.5;
    pts.push(V(x, y + th, z), V(x, y - th, z));
  }
  return convexGeo(pts, uvScale);
}

/** Sharp-edged canted vertical fin or rudder slab (thickness along local X). */
function finSlab(pts, thick, uvScale = 0.16) {
  const out = [];
  const ht = thick * 0.5;
  for (const [x, y, z] of pts) {
    out.push(V(x - ht, y, z), V(x + ht, y, z));
  }
  return convexGeo(out, uvScale);
}

/** Sawtooth (serrated) triangular panel strip placed flush on a surface. */
function sawtoothStrip(x0, y0, z0, x1, y1, z1, teeth, toothDepth, thick, nx = 0, ny = 1, nz = 0) {
  const parts = [];
  for (let i = 0; i < teeth; i++) {
    const t0 = i / teeth;
    const t1 = (i + 1) / teeth;
    const tm = (t0 + t1) * 0.5;
    const ax = x0 + (x1 - x0) * t0, ay = y0 + (y1 - y0) * t0, az = z0 + (z1 - z0) * t0;
    const bx = x0 + (x1 - x0) * t1, by = y0 + (y1 - y0) * t1, bz = z0 + (z1 - z0) * t1;
    const mx = x0 + (x1 - x0) * tm, my = y0 + (y1 - y0) * tm, mz = z0 + (z1 - z0) * tm;
    // Perpendicular offset in XZ plane for tooth apex
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz) || 1;
    const px = (-dz / len) * toothDepth;
    const pz = (dx / len) * toothDepth;
    const ht = thick * 0.5;
    parts.push(convexGeo([
      V(ax + nx * ht, ay + ny * ht, az + nz * ht),
      V(ax - nx * ht, ay - ny * ht, az - nz * ht),
      V(bx + nx * ht, by + ny * ht, bz + nz * ht),
      V(bx - nx * ht, by - ny * ht, bz - nz * ht),
      V(mx + px + nx * ht, my + ny * ht, mz + pz + nz * ht),
      V(mx + px - nx * ht, my - ny * ht, mz + pz - nz * ht),
    ], 0.25));
  }
  return parts;
}

function setPlume(n, f) {
  const pl = n.userData.plume;
  pl.visible = f > 0.02;
  pl.scale.set(1, 1, (1.2 + f * 4.5) * n.userData.r * 2);
  if (pl.material && pl.material.uniforms && pl.material.uniforms.k) {
    pl.material.uniforms.k.value = 0.2 + f * 0.45;
  }
}

export function buildFlier(t, schemeName = 'lead') {
  const S = MS_SCHEMES[schemeName] || MS_SCHEMES.lead;
  const ft = (t && t.fighter) || { map: null, bump: null, rough: null };

  const pbrMode = flierLookMode('materialPBR');
  const detailMode = flierLookMode('surfaceDetail');
  const stripMode = flierLookMode('emissiveStrips');
  const plumeMode = flierLookMode('plumeDetail');
  const isPC = pbrMode === 'pc';
  const hasSmallDetails = detailMode !== 'off';
  const hasMovableSurfaceMeshes = isPC;

  // Materials: one shared PBR armor material (vertex-colored per role: main, sub, accent, trim)
  // to keep draw calls strictly within budget (<= 12 PC, <= 8 Lite) while preserving
  // MeshPhysicalMaterial clearcoat on PC and MeshStandardMaterial on Lite/Off.
  const armorMat = isPC
    ? new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        vertexColors: true,
        metalness: 0.36,
        roughness: 0.34,
        clearcoat: 0.48,
        clearcoatRoughness: 0.24,
        envMapIntensity: 1.28,
        map: ft.map,
        bumpMap: ft.bump,
        bumpScale: 1.15,
        roughnessMap: ft.rough,
      })
    : new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        metalness: 0.34,
        roughness: pbrMode === 'lite' ? 0.38 : 0.42,
        map: ft.map,
        bumpMap: ft.bump,
        bumpScale: 1.0,
        roughnessMap: ft.rough,
      });
  if (pbrMode === 'lite') armorMat.envMapIntensity = 1.15;

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x2b2f37,
    metalness: isPC ? 0.84 : 0.76,
    roughness: isPC ? 0.30 : 0.38,
    map: ft.map,
    bumpMap: ft.bump,
    bumpScale: 0.65,
  });
  if (isPC) frameMat.envMapIntensity = 1.35;
  else if (pbrMode === 'lite') frameMat.envMapIntensity = 1.2;

  // Gold-amber tinted bubble canopy
  const glassMat = isPC
    ? new THREE.MeshPhysicalMaterial({
        color: 0xc48f2a,
        metalness: 0.86,
        roughness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        iridescence: 0.55,
        iridescenceIOR: 1.45,
        envMapIntensity: 1.75,
        emissive: 0x241604,
      })
    : new THREE.MeshStandardMaterial({
        color: 0xb88426,
        metalness: 0.88,
        roughness: 0.08,
        emissive: 0x1c1103,
      });
  if (pbrMode === 'lite') glassMat.envMapIntensity = 1.45;

  // Combined vertex-colored emissive light material (wingtip nav lights + formation strips)
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    toneMapped: false,
  });

  const M = {
    main: armorMat,
    sub: armorMat,
    accent: armorMat,
    trim: armorMat,
    frame: frameMat,
    glass: glassMat,
    glow: glowMat,
  };

  const armorParts = [];
  const frameParts = [];
  const glassParts = [];
  const glowParts = [];

  const addArmor = (g, hex) => { armorParts.push(prep(g, hex)); };
  const addArmorBoth = (g, hex) => {
    const p = prep(g, hex);
    armorParts.push(p, mirrorX(p));
  };
  const addFrame = (g) => { frameParts.push(prep(g)); };
  const addFrameBoth = (g) => {
    const p = prep(g);
    frameParts.push(p, mirrorX(p));
  };
  const addGlass = (g) => { glassParts.push(prep(g)); };
  const addGlow = (g, rgb) => { glowParts.push(prep(g, rgb)); };
  const addGlowBoth = (g, rgb) => {
    const p = prep(g, rgb);
    glowParts.push(p, mirrorX(p));
  };

  // =========================================================================
  // 1. Nose (pointed diamond cross-section, slightly drooped, tip at z = -10.4)
  // =========================================================================
  // Radome nose tip (z = -10.4 .. -9.35)
  addArmor(convexGeo([
    ...diamondRing(-10.4, 0.10, 0.04, 0.04, -0.28),
    ...diamondRing(-9.35, 0.82, 0.28, 0.25, -0.20),
  ], 0.16), S.sub);

  // Forward nose cone transitioning into sharp chines (z = -9.35 .. -6.2)
  addArmor(convexGeo([
    ...diamondRing(-9.35, 0.82, 0.28, 0.25, -0.20),
    ...chineRing(-6.2, 2.35, 0.64, 0.56, -0.04, -0.02, 0.36, 0.44),
  ], 0.14), S.main);

  // =========================================================================
  // 2. Fuselage (flat, wide, sharp chines, faceted panels, twin-engine aft)
  // =========================================================================
  // Cockpit section (z = -6.2 .. -2.6)
  addArmor(convexGeo([
    ...chineRing(-6.2, 2.35, 0.64, 0.56, -0.04, -0.02, 0.36, 0.44),
    ...chineRing(-2.6, 3.35, 0.78, 0.78, -0.02, -0.04, 0.42, 0.52),
  ], 0.12), S.main);

  // Mid fuselage & weapons bay belly (z = -2.6 .. +3.8)
  addArmor(convexGeo([
    ...chineRing(-2.6, 3.35, 0.78, 0.78, -0.02, -0.04, 0.42, 0.52),
    ...chineRing(3.8, 4.30, 0.76, 0.88, -0.06, -0.06, 0.48, 0.58),
  ], 0.12), S.main);

  // Aft fuselage tapering toward twin 2D nozzles (z = +3.8 .. +7.0)
  addArmor(convexGeo([
    ...chineRing(3.8, 4.30, 0.76, 0.88, -0.06, -0.06, 0.48, 0.58),
    ...chineRing(7.0, 3.30, 0.62, 0.62, -0.05, -0.02, 0.56, 0.58),
  ], 0.12), S.main);

  // Ventral weapons-bay flat fairing (sets bottom profile cleanly to y = -1.12)
  addArmor(loft([
    { z: -3.2, w: 1.7, h: 0.24, c: 0.10, y: -0.92 },
    { z: 3.4, w: 2.3, h: 0.28, c: 0.12, y: -0.98 },
    { z: 5.8, w: 1.7, h: 0.22, c: 0.08, y: -0.82 },
  ], 0.14), S.sub);

  // Twin dorsal engine nacelles & spine behind canopy
  addArmorBoth(loft([
    { z: -1.6, w: 0.95, h: 0.46, c: 0.18, x: 0.72, y: 0.62 },
    { z: 2.6, w: 1.48, h: 0.66, c: 0.24, x: 0.86, y: 0.56 },
    { z: 6.85, w: 1.36, h: 0.58, c: 0.18, x: 0.88, y: 0.34 },
  ], 0.14), S.main);

  // Center dorsal spine accent ridge
  addArmor(loft([
    { z: -1.8, w: 0.64, h: 0.28, c: 0.10, y: 0.78 },
    { z: 4.8, w: 0.48, h: 0.24, c: 0.08, y: 0.66 },
  ], 0.16), S.sub);

  // Aft center beaver-tail fairing between nozzles
  addArmor(convexGeo([
    ...chineRing(6.6, 0.62, 0.28, 0.26, -0.05, 0, 0.4, 0.4),
    ...diamondRing(8.15, 0.24, 0.06, 0.06, -0.06),
  ], 0.18), S.sub);

  // Sharp forward LERX / chine strakes blending into wing root
  addArmorBoth(facetedWing([
    [1.15, -0.04, -5.8],
    [1.60, -0.04, -3.4],
    [2.15, -0.05, -1.2],
    [1.55, -0.04, -1.2],
  ], 0.22, 0.10, 0.16), S.sub);

  // =========================================================================
  // 3. Canopy (one-piece gold-amber bubble, set well forward)
  // =========================================================================
  addGlass(loft([
    { z: -6.05, w: 0.46, h: 0.22, c: 0.09, y: 0.56 },
    { z: -4.75, w: 1.24, h: 0.80, c: 0.32, y: 0.96 },
    { z: -3.05, w: 1.20, h: 0.72, c: 0.28, y: 0.94 },
    { z: -1.65, w: 0.78, h: 0.34, c: 0.14, y: 0.78 },
  ], 0.18));

  // Canopy base sill frame
  addFrame(loft([
    { z: -6.15, w: 0.58, h: 0.12, c: 0.05, y: 0.50 },
    { z: -4.60, w: 1.38, h: 0.16, c: 0.06, y: 0.64 },
    { z: -1.55, w: 0.94, h: 0.14, c: 0.05, y: 0.68 },
  ], 0.20));

  // =========================================================================
  // 4. Intakes (two angled box intakes behind canopy, swept diamond opening)
  // =========================================================================
  // Outer angled intake cowling with swept upper lip overhanging lower lip
  addArmorBoth(convexGeo([
    // Swept diamond front opening
    V(1.42, 0.42, -3.95), V(2.42, 0.28, -3.45),
    V(2.26, -0.52, -3.15), V(1.36, -0.46, -3.55),
    // Aft fairing blending into wing root
    V(1.52, 0.52, 1.35), V(2.38, 0.24, 1.35),
    V(2.22, -0.58, 1.35), V(1.42, -0.56, 1.35),
  ], 0.14), S.main);

  // Intake splitter / accent stripe along upper lip
  addArmorBoth(convexGeo([
    V(1.44, 0.44, -3.98), V(2.44, 0.30, -3.46),
    V(2.42, 0.22, -3.38), V(1.44, 0.36, -3.88),
    V(1.50, 0.46, -2.55), V(2.36, 0.30, -2.55),
    V(2.34, 0.22, -2.55), V(1.50, 0.38, -2.55),
  ], 0.20), S.accent);

  // Dark recessed intake throat plate
  addFrameBoth(convexGeo([
    V(1.46, 0.35, -3.72), V(2.30, 0.22, -3.32),
    V(2.16, -0.44, -3.08), V(1.40, -0.38, -3.42),
    V(1.48, 0.32, -2.95), V(2.24, 0.20, -2.95),
    V(2.12, -0.40, -2.95), V(1.42, -0.36, -2.95),
  ], 0.20));

  // =========================================================================
  // 5. Main Wings (swept trapezoid, ~42 deg LE sweep, forward-swept TE)
  //    Wingspan: x = -6.75 .. +6.75 (13.5 m)
  // =========================================================================
  addArmorBoth(facetedWing([
    [1.95, 0.00, -1.35],
    [6.75, -0.12, 2.97],
    [6.75, -0.14, 3.85],
    [1.95, -0.04, 4.65],
  ], 0.34, 0.10, 0.12), S.main);

  // Wing accent stripe & trim wingtip panel (gives each scheme clear visual identity)
  addArmorBoth(facetedWing([
    [2.60, 0.15, 0.25],
    [5.85, 0.02, 2.95],
    [5.75, 0.01, 3.45],
    [2.60, 0.14, 1.55],
  ], 0.06, 0.04, 0.18), S.accent);

  addArmorBoth(facetedWing([
    [6.05, -0.10, 2.38],
    [6.75, -0.12, 2.97],
    [6.75, -0.14, 3.85],
    [6.05, -0.11, 3.96],
  ], 0.14, 0.10, 0.20), S.trim);

  // =========================================================================
  // 6. Vertical Tails (two, canted outward ~28 deg, swept, top y = +3.80)
  // =========================================================================
  const CANT = 28 * DEG;
  const finH = 3.28; // base y = 0.52 -> tip y = 3.80 (total height ~4.95 m)
  const finDX = finH * Math.tan(CANT); // ~1.744 m outward cant

  // Fixed forward/main vertical stabilizer fin (leaves trailing edge space for rudder)
  addArmorBoth(finSlab([
    [1.55, 0.52, 4.00],
    [1.55, 0.52, 6.75],
    [1.55 + finDX, 0.52 + finH, 7.35],
    [1.55 + finDX, 0.52 + finH, 6.45],
  ], 0.15, 0.15), S.main);

  // Vertical tail tip accent cap
  addArmorBoth(finSlab([
    [1.55 + finDX * 0.78, 0.52 + finH * 0.78, 5.92],
    [1.55 + finDX * 0.78, 0.52 + finH * 0.78, 7.22],
    [1.55 + finDX, 0.52 + finH, 7.35],
    [1.55 + finDX, 0.52 + finH, 6.45],
  ], 0.17, 0.20), S.accent);

  // =========================================================================
  // 7. Control Surfaces (flaperonL/R, stabL/R, rudderL/R)
  //    PC: dedicated movable meshes under each pivot (6 draw calls).
  //    Lite/Off: pivots exist with exact transforms; surface geometry merged
  //    into armorParts to stay well under the 8 draw-call Lite budget.
  // =========================================================================
  const flier = new THREE.Group();
  const surfaces = {};

  // Trailing-edge forward sweep angle for flaperon hinge alignment (~ -9.5 deg)
  const teSweep = Math.atan2(3.85 - 4.65, 6.75 - 1.95); // -0.165 rad

  for (const s of [-1, 1]) {
    const side = s < 0 ? 'L' : 'R';

    // -- Flaperon pivot along main wing trailing edge
    const flapYaw = -s * teSweep;
    const flapPivot = new THREE.Object3D();
    flapPivot.position.set(s * 4.10, -0.09, 4.28);
    flapPivot.rotation.y = flapYaw;
    flier.add(flapPivot);
    surfaces['flaperon' + side] = flapPivot;

    const flapGeo = prep(facetedWing([
      [-1.55, 0, 0.0],
      [1.55, 0, 0.0],
      [1.45, 0, 0.66],
      [-1.45, 0, 0.66],
    ], 0.12, 0.08, 0.18), S.sub);

    if (hasMovableSurfaceMeshes) {
      const m = new THREE.Mesh(flapGeo, armorMat);
      m.castShadow = true;
      m.receiveShadow = true;
      flapPivot.add(m);
    } else {
      flapGeo.rotateY(flapYaw);
      flapGeo.translate(s * 4.10, -0.09, 4.28);
      armorParts.push(flapGeo);
    }

    // -- All-moving horizontal stabilator (same ~42 deg LE sweep as main wings)
    const stabPivot = new THREE.Object3D();
    stabPivot.position.set(s * 1.85, -0.06, 6.25);
    flier.add(stabPivot);
    surfaces['stab' + side] = stabPivot;

    const stabGeo = prep(facetedWing([
      [0.0, 0.0, -1.15],
      [s * 2.75, -0.08, 1.33],
      [s * 2.75, -0.09, 1.95],
      [0.0, 0.0, 1.72],
    ], 0.18, 0.07, 0.15), S.main);

    if (hasMovableSurfaceMeshes) {
      const m = new THREE.Mesh(stabGeo, armorMat);
      m.castShadow = true;
      m.receiveShadow = true;
      stabPivot.add(m);
    } else {
      stabGeo.translate(s * 1.85, -0.06, 6.25);
      armorParts.push(stabGeo);
    }

    // -- Canted vertical-tail rudder (mounted inside a 28 deg canted frame)
    const rudMount = new THREE.Group();
    rudMount.position.set(s * (1.55 + finDX * 0.42), 0.52 + finH * 0.42, 7.02);
    rudMount.rotation.z = -s * CANT;
    flier.add(rudMount);

    const rudPivot = new THREE.Object3D();
    rudMount.add(rudPivot);
    surfaces['rudder' + side] = rudPivot;

    // Local rudder slab: hinge along z = 0, trailing edge toward +Z
    const rudGeo = prep(finSlab([
      [0, -1.20, 0.0],
      [0, -1.20, 0.82],
      [0, 1.38, 0.92],
      [0, 1.38, 0.0],
    ], 0.11, 0.18), S.sub);

    if (hasMovableSurfaceMeshes) {
      const m = new THREE.Mesh(rudGeo, armorMat);
      m.castShadow = true;
      m.receiveShadow = true;
      rudPivot.add(m);
    } else {
      rudGeo.rotateZ(-s * CANT);
      rudGeo.translate(s * (1.55 + finDX * 0.42), 0.52 + finH * 0.42, 7.02);
      armorParts.push(rudGeo);
    }
  }

  // =========================================================================
  // 8. Twin 2D Thrust-Vectoring Nozzles (rectangular openings, serrated flaps)
  //    Nozzle exits at z = +8.5, nozzle group centers at z = +7.35 (> 6)
  // =========================================================================
  const nozzles = { main: [] };
  const plumeSegs = plumeMode === 'pc' ? 24 : 12;

  for (const s of [-1, 1]) {
    const nx = s * 0.88;
    const ny = -0.05;

    // Outer 2D rectangular nozzle shroud (z = 6.75 .. 7.95)
    addFrame(new THREE.BoxGeometry(1.30, 0.12, 1.20).translate(nx, ny + 0.30, 7.35));
    addFrame(new THREE.BoxGeometry(1.30, 0.12, 1.20).translate(nx, ny - 0.30, 7.35));
    addFrame(new THREE.BoxGeometry(0.14, 0.68, 1.32).translate(nx - 0.62, ny, 7.42));
    addFrame(new THREE.BoxGeometry(0.14, 0.68, 1.32).translate(nx + 0.62, ny, 7.42));
    // Dark recessed turbine bulkhead inside nozzle
    addFrame(new THREE.BoxGeometry(1.12, 0.50, 0.12).translate(nx, ny, 7.10));

    // Upper & lower vectoring nozzle flaps reaching z = +8.50 (serrated on PC)
    if (detailMode === 'pc') {
      for (const fy of [-1, 1]) {
        const yFlap = ny + fy * 0.26;
        // Flap base plate
        addFrame(new THREE.BoxGeometry(1.16, 0.08, 0.42).translate(nx, yFlap, 8.05));
        // 3 sawtooth serrations along the trailing edge to z = +8.50
        for (let k = 0; k < 3; k++) {
          const tx = nx - 0.38 + k * 0.38;
          addFrame(convexGeo([
            V(tx - 0.18, yFlap + 0.035, 8.24), V(tx - 0.18, yFlap - 0.035, 8.24),
            V(tx + 0.18, yFlap + 0.035, 8.24), V(tx + 0.18, yFlap - 0.035, 8.24),
            V(tx, yFlap + 0.02, 8.50), V(tx, yFlap - 0.02, 8.50),
          ], 0.25));
        }
      }
    } else {
      addFrame(new THREE.BoxGeometry(1.16, 0.08, 0.62).translate(nx, ny + 0.26, 8.19));
      addFrame(new THREE.BoxGeometry(1.16, 0.08, 0.62).translate(nx, ny - 0.26, 8.19));
    }

    // Nozzle Group for plume & trail attachment (like ms.js mkNozzle)
    const nGrp = new THREE.Group();
    nGrp.position.set(nx, ny, 7.35);
    const r = 0.46;
    const pl = makePlume(r * 1.05);
    // Match PC (24-seg) or Lite/Off (12-seg) plume geometry while preserving fx.js shader material
    if (pl.geometry) pl.geometry.dispose();
    const pg = new THREE.ConeGeometry(r * 1.05, 1, plumeSegs, 1, true);
    pg.rotateX(-Math.PI / 2); // tip toward +Z (backwards)
    pg.translate(0, 0, 0.5);
    pl.geometry = pg;
    pl.position.set(0, 0, 0.95);
    // Keep initial unposed Z extent flush with nozzle exit (7.35 + 0.95 + 0.20 = 8.50)
    pl.scale.set(1, 1, 0.20);
    nGrp.add(pl);
    nGrp.userData.plume = pl;
    nGrp.userData.r = r;
    flier.add(nGrp);
    nozzles.main.push(nGrp);
  }

  // =========================================================================
  // 9. Gun Port Bump (right wing root) & Muzzle Object3D (points -Z forward)
  // =========================================================================
  addArmor(loft([
    { z: -2.65, w: 0.24, h: 0.20, c: 0.06, x: 1.66, y: 0.34 },
    { z: -1.75, w: 0.42, h: 0.30, c: 0.09, x: 1.66, y: 0.34 },
    { z: -0.65, w: 0.30, h: 0.22, c: 0.07, x: 1.66, y: 0.30 },
  ], 0.22), S.sub);
  addFrame(new THREE.BoxGeometry(0.12, 0.12, 0.22).translate(1.66, 0.34, -2.68));

  const muzzle = new THREE.Object3D();
  muzzle.position.set(1.66, 0.34, -2.78);
  flier.add(muzzle);

  // =========================================================================
  // 10. Stealth Details (PC full, Lite reduced, Off omitted)
  // =========================================================================
  if (hasSmallDetails) {
    // Antenna blisters (dorsal spine & ventral chin)
    addArmor(new THREE.BoxGeometry(0.18, 0.14, 0.72).translate(0, 0.90, -0.55), S.sub);
    addArmor(new THREE.BoxGeometry(0.24, 0.12, 0.85).translate(0, -0.78, -5.20), S.sub);
    // Nose accent chevron & trim markings
    addArmor(new THREE.BoxGeometry(0.14, 0.05, 1.35).translate(0, 0.52, -7.25), S.trim);

    if (detailMode === 'pc') {
      // Sawtooth panel doors on dorsal fuselage & canopy frame line
      const sawDorsal = sawtoothStrip(0.92, 0.76, -1.2, 1.28, 0.70, 2.8, 5, 0.22, 0.04);
      for (const sg of sawDorsal) addArmorBoth(sg, S.sub);

      const sawCanopy = sawtoothStrip(0.62, 0.62, -5.6, 0.74, 0.70, -1.8, 4, 0.16, 0.04);
      for (const sg of sawCanopy) addFrameBoth(sg);

      // Ventral weapons-bay sawtooth seam line
      const sawBelly = sawtoothStrip(0.0, -1.11, -2.6, 0.0, -1.12, 2.8, 6, 0.18, 0.03, 0, -1, 0);
      for (const sg of sawBelly) addFrame(sg);

      // Raised panel-line ribs on fuselage flanks & wing roots
      addFrameBoth(new THREE.BoxGeometry(0.05, 0.05, 4.8).translate(1.62, 0.56, 1.6));
      addFrameBoth(new THREE.BoxGeometry(0.05, 0.05, 3.2).rotateY(0.45).translate(3.45, 0.09, 1.0));
      // Small forward sensor blisters on nose sides
      addFrameBoth(new THREE.BoxGeometry(0.10, 0.10, 0.55).translate(0.72, -0.10, -7.85));
      // Trim dorsal accent stripes
      addArmorBoth(new THREE.BoxGeometry(0.12, 0.05, 2.4).translate(0.88, 0.88, 2.6), S.trim);
    }
  }

  // =========================================================================
  // 11. Navigation Lights (red left, green right) & Formation Light Strips
  // =========================================================================
  // Wingtip nav lights (always present)
  addGlow(new THREE.BoxGeometry(0.14, 0.10, 0.28).translate(-6.75, -0.13, 3.28), [5.5, 0.3, 0.2]);
  addGlow(new THREE.BoxGeometry(0.14, 0.10, 0.28).translate(6.75, -0.13, 3.28), [0.25, 5.5, 0.65]);

  // Formation light strips (thin glowing bars on fuselage sides and tails)
  if (stripMode !== 'off') {
    const fCol = [0.65, 1.55, 0.85];
    // Fuselage side formation bars
    addGlowBoth(new THREE.BoxGeometry(0.06, 0.10, 1.15).translate(1.25, 0.12, -5.65), fCol);
    // Vertical tail formation bars (canted 28 deg to lie flush on outer fin faces)
    for (const s of [-1, 1]) {
      const bar = new THREE.BoxGeometry(0.06, 0.95, 0.10);
      bar.rotateZ(-s * CANT);
      bar.translate(s * (1.55 + finDX * 0.64 + 0.08), 0.52 + finH * 0.64, 6.45);
      addGlow(bar, fCol);
    }
    if (stripMode === 'pc') {
      // Aft fuselage side formation strip
      addGlowBoth(new THREE.BoxGeometry(0.06, 0.10, 1.10).translate(1.88, 0.06, 5.45), fCol);
    }
  }

  // =========================================================================
  // 12. Build Merged Meshes
  //     PC:   armor(1) + frame(1) + glass(1) + navLights(1) + plumes(2) + surfaces(6) = 12 DC
  //     Lite: armor(1) + frame(1) + glass(1) + navLights(1) + plumes(2)               =  6 DC
  // =========================================================================
  const armorMesh = new THREE.Mesh(mergeBucket(armorParts), armorMat);
  armorMesh.castShadow = true;
  armorMesh.receiveShadow = true;
  flier.add(armorMesh);

  const frameMesh = new THREE.Mesh(mergeBucket(frameParts), frameMat);
  frameMesh.castShadow = true;
  frameMesh.receiveShadow = true;
  flier.add(frameMesh);

  const glassMesh = new THREE.Mesh(mergeBucket(glassParts), glassMat);
  glassMesh.castShadow = true;
  glassMesh.receiveShadow = true;
  flier.add(glassMesh);

  const navMesh = new THREE.Mesh(mergeBucket(glowParts), glowMat);
  navMesh.castShadow = false;
  navMesh.receiveShadow = false;
  flier.add(navMesh);

  flier.userData = {
    nozzles,
    muzzle,
    surfaces,
    navLights: [navMesh],
    M,
    pose: {
      flaperonL: 0,
      flaperonR: 0,
      stabL: 0,
      stabR: 0,
      rudderL: 0,
      rudderR: 0,
      blinkT: 0,
    },
  };

  return flier;
}

export function poseFlier(fl, dt, st) {
  const ud = fl && fl.userData;
  if (!ud) return;
  const s = st || {};
  const av = s.angVel || ZERO_AV;
  const mode = s.mode || 'fly';
  const d = dt > 0 ? dt : 0.016;
  const p = ud.pose;

  // 1. Engine plumes (matches ms.js poseMS strength rules)
  const f = (mode === 'fly' || mode === 'launch')
    ? (s.boost ? 1.6 : 0.35 + (s.throttle || 0) * 0.7)
    : (mode === 'limp' ? 0 : 0.12);
  const mainNoz = ud.nozzles.main;
  for (let i = 0; i < mainNoz.length; i++) setPlume(mainNoz[i], f);

  // 2. Control surface targets (smooth damp, max +/-20 deg; brake splays rudders +/-25 deg)
  let tFlapL = 0, tFlapR = 0, tStab = 0, tRudL = 0, tRudR = 0;
  if (mode !== 'limp') {
    tStab = clamp(av.x * 0.45, -MAX_SURF, MAX_SURF);
    const roll = clamp(av.z * 0.45, -MAX_SURF, MAX_SURF);
    tFlapL = roll;
    tFlapR = -roll;
    if (s.brake) {
      tRudL = -BRAKE_RUD;
      tRudR = BRAKE_RUD;
    } else {
      const yaw = clamp(av.y * 0.45, -MAX_SURF, MAX_SURF);
      tRudL = yaw;
      tRudR = yaw;
    }
  }

  const k = 1 - Math.exp(-10 * d);
  p.flaperonL += (tFlapL - p.flaperonL) * k;
  p.flaperonR += (tFlapR - p.flaperonR) * k;
  p.stabL += (tStab - p.stabL) * k;
  p.stabR += (tStab - p.stabR) * k;
  p.rudderL += (tRudL - p.rudderL) * k;
  p.rudderR += (tRudR - p.rudderR) * k;

  const surf = ud.surfaces;
  surf.flaperonL.rotation.x = p.flaperonL;
  surf.flaperonR.rotation.x = p.flaperonR;
  surf.stabL.rotation.x = p.stabL;
  surf.stabR.rotation.x = p.stabR;
  surf.rudderL.rotation.y = p.rudderL;
  surf.rudderR.rotation.y = p.rudderR;

  // 3. Slow blink for nav and formation lights (zero allocation)
  p.blinkT += d;
  const bright = mode === 'limp' ? 0.15 : (0.58 + 0.42 * Math.sin(p.blinkT * 2.6));
  const lights = ud.navLights;
  for (let i = 0; i < lights.length; i++) {
    lights[i].material.color.setScalar(bright);
  }
}

export function attachFlier(msRoot, flier) {
  msRoot.add(flier);
  flier.visible = false;
  msRoot.userData.flier = flier;
  _lastForm.delete(msRoot);
}

export function setShownForm(msRoot, form) {
  const flier = msRoot && msRoot.userData && msRoot.userData.flier;
  if (!flier) return;
  if (_lastForm.get(msRoot) === form) return;
  _lastForm.set(msRoot, form);
  const showFlier = form === 'cruise';
  const children = msRoot.children;
  for (let i = 0; i < children.length; i++) {
    const c = children[i];
    c.visible = c === flier ? showFlier : !showFlier;
  }
}
