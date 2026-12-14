// Airborne carrier model (elongated-hex lifting body from stacked plates/boxes),
// 4 section groups (bow, mid, stern, tower) for Phase 5 split, instanced lamps/flak/emitters/louvres,
// dorsal reactor vent with twin doors, 8 reused scorch decals, scan-outline flash, and hex fresnel barrier.
// Zero per-frame allocations.

import { BARRIER, EMITTERS, EMITTER_TOP, FANS, VENT } from './ocean_math.js';
import { loadSet } from '../stage_tex.js';
import { applyStageFog } from '../stage_fog.js';

/**
 * Pure-JS non-indexed/indexed BufferGeometry merger (position + normal + uv).
 * Disposes source geometries after copying.
 */
function mergeGeos(THREE, list) {
  let totalVerts = 0;
  let totalIdx = 0;
  const prepped = [];

  for (let i = 0; i < list.length; i++) {
    const g = list[i];
    if (!g || !g.attributes || !g.attributes.position) continue;
    const pos = g.attributes.position;
    const nrm = g.attributes.normal;
    const uv = g.attributes.uv;
    const idx = g.index;
    const vc = pos.count;
    const ic = idx ? idx.count : vc;
    prepped.push({ g, pos, nrm, uv, idx, vc, ic });
    totalVerts += vc;
    totalIdx += ic;
  }

  const outPos = new Float32Array(totalVerts * 3);
  const outNrm = new Float32Array(totalVerts * 3);
  const outUv = new Float32Array(totalVerts * 2);
  const use32 = totalVerts > 65535;
  const outIdx = use32 ? new Uint32Array(totalIdx) : new Uint16Array(totalIdx);

  let vOff = 0;
  let iOff = 0;
  for (let k = 0; k < prepped.length; k++) {
    const p = prepped[k];
    outPos.set(p.pos.array, vOff * 3);
    if (p.nrm) outNrm.set(p.nrm.array, vOff * 3);
    if (p.uv) outUv.set(p.uv.array, vOff * 2);
    if (p.idx) {
      const a = p.idx.array;
      for (let j = 0; j < p.ic; j++) outIdx[iOff + j] = a[j] + vOff;
    } else {
      for (let j = 0; j < p.ic; j++) outIdx[iOff + j] = vOff + j;
    }
    vOff += p.vc;
    iOff += p.ic;
    p.g.dispose();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(outNrm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(outUv, 2));
  geo.setIndex(new THREE.BufferAttribute(outIdx, 1));
  return geo;
}

function addBox(THREE, bucket, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx || ry || rz) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz));
    g.applyMatrix4(m);
  }
  g.translate(x, y, z);
  bucket.push(g);
}

/**
 * Visible hull half-width at z (elongated hexagon: 190 for |z|<=250, linearly to 50 at |z|=600).
 */
function hullHalfW(z) {
  const az = Math.abs(z);
  if (az <= 250) return 190;
  const t = Math.min(1, (az - 250) / 350);
  return 190 - 140 * t;
}

/**
 * Visible deck top y at z (80 for |z|<=450, linearly sloping to 50 at |z|=600).
 */
function hullDeckY(z) {
  const az = Math.abs(z);
  if (az <= 450) return 80;
  const t = Math.min(1, (az - 450) / 150);
  return 80 - 30 * t;
}

const BARRIER_VERT = /* glsl */ `
varying vec3 vLocalPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec2 vUv;

void main() {
  vLocalPos = position * vec3(${BARRIER.a.toFixed(1)}, ${BARRIER.b.toFixed(1)}, ${BARRIER.c.toFixed(1)});
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const BARRIER_FRAG = /* glsl */ `
uniform float uTime;
uniform vec3 uCamPos;
uniform vec4 uQuarterAlive; // x:(+x,+z), y:(-x,+z), z:(+x,-z), w:(-x,-z)
uniform vec3 uRipplePos[8];
uniform float uRippleTime[8];
uniform float uCollapseT; // <0 inactive, 0..1 sweeps z=+600..-600 over 2 s

varying vec3 vLocalPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec2 vUv;

float hexDist(vec2 p) {
  p = abs(p);
  float c = dot(p, normalize(vec2(1.0, 1.7320508)));
  return max(c, p.x);
}

float hexEdge(vec2 uv) {
  vec2 r = vec2(1.0, 1.7320508);
  vec2 h = r * 0.5;
  vec2 a = mod(uv, r) - h;
  vec2 b = mod(uv - h, r) - h;
  vec2 gv = dot(a, a) < dot(b, b) ? a : b;
  float d = 0.5 - hexDist(gv);
  return smoothstep(0.06, 0.0, d);
}

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  float fres = pow(1.0 - abs(dot(N, V)), 3.0);

  // Hex grid in UV space (scale 40 around, 20 along)
  float hex = hexEdge(vec2(vUv.x * 40.0, vUv.y * 20.0));
  float alpha = 0.08 + 0.60 * fres;
  alpha *= (0.45 + 0.55 * hex);

  // Quarter flicker based on emitter quadrants
  float qAlive = 1.0;
  if (vLocalPos.x >= 0.0 && vLocalPos.z >= 0.0) qAlive = uQuarterAlive.x;
  else if (vLocalPos.x < 0.0 && vLocalPos.z >= 0.0) qAlive = uQuarterAlive.y;
  else if (vLocalPos.x >= 0.0 && vLocalPos.z < 0.0) qAlive = uQuarterAlive.z;
  else qAlive = uQuarterAlive.w;

  if (qAlive < 0.5) {
    float flick = step(0.65, fract(sin(uTime * 37.0 + vLocalPos.z * 0.05) * 43758.5453));
    alpha *= (0.06 + 0.14 * flick);
  }

  // 8 impact ripples
  float ripple = 0.0;
  for (int i = 0; i < 8; i++) {
    float age = uTime - uRippleTime[i];
    if (age >= 0.0 && age < 1.5) {
      float d = length(vLocalPos - uRipplePos[i]);
      float ring = exp(-pow((d - 120.0 * age) / 15.0, 2.0)) * (1.0 - age / 1.5);
      ripple += 0.60 * ring;
    }
  }
  alpha += ripple;

  // Collapse sweep front from z = +600 to -600 over 2 s
  float sparkFront = 0.0;
  if (uCollapseT >= 0.0) {
    float frontZ = mix(600.0, -600.0, clamp(uCollapseT, 0.0, 1.0));
    if (vLocalPos.z > frontZ) {
      discard;
    }
    float distF = abs(vLocalPos.z - frontZ);
    sparkFront = exp(-pow(distF / 42.0, 2.0)) * 1.4;
    alpha += sparkFront;
  }

  if (alpha < 0.01) discard;
  vec3 baseCol = mix(vec3(0.22, 0.72, 1.0), vec3(0.75, 0.96, 1.0), clamp(hex * 0.6 + fres * 0.5, 0.0, 1.0));
  vec3 col = baseCol + vec3(0.7, 0.95, 1.0) * (ripple * 1.4 + sparkFront * 1.8);
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
}
`;

const SCORCH_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SCORCH_FRAG = /* glsl */ `
uniform float uHeat; // 1 -> 0 over 6 s
varying vec2 vUv;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float core = smoothstep(0.95, 0.25, r);
  float rim = smoothstep(0.95, 0.45, r) * smoothstep(0.15, 0.55, r);
  vec3 charCol = vec3(0.06, 0.06, 0.07);
  vec3 heatCol = vec3(1.6, 0.48, 0.08) * uHeat * (core * 0.7 + rim * 1.3);
  gl_FragColor = vec4(charCol + heatCol, core * 0.92);
}
`;

/**
 * Build the airborne carrier, its section groups, instanced weapons/weak points,
 * scorch decals, scan outline helper, and barrier shell.
 * @param {object} THREE
 * @param {object} [mats] - Optional prebuilt materials
 * @param {object} [q] - { pc, phone, fogU }
 */
export function buildCarrier(THREE, mats = {}, q = {}) {
  const pc = q.pc != null ? !!q.pc : !q.phone;
  const fogU = q.fogU || null;

  // Reuse landship steel & rust texture sets via stage_tex (procedural fallback if WebP missing)
  // 統合時修正：loadSet は非同期で { tex, bytes } を返す（maps ではない）。材質は先に作り、読み込み後に地図を差し込む
  const texSet = { bytes: 0 };

  const hullMat = mats.hull || new THREE.MeshStandardMaterial({
    color: 0x5B626C,
    roughness: 0.58,
    metalness: 0.48,
  });

  const redMat = mats.red || new THREE.MeshStandardMaterial({
    color: 0x8F3429,
    roughness: 0.62,
    metalness: 0.28,
  });

  if (!mats.hull || !mats.red) {
    loadSet(THREE, 'landship', [
      { name: 'steel', mean: 0x4A4F57 },
      { name: 'rust', mean: 0x7E2B22 },
    ], pc).then((res) => {
      texSet.bytes = res.bytes || 0;
      const st = res.tex && res.tex.steel, ru = res.tex && res.tex.rust;
      if (!mats.hull && st) {
        if (st.col) hullMat.map = st.col;
        if (pc && st.nrm) hullMat.normalMap = st.nrm;
        if (pc && st.orm) { hullMat.roughnessMap = st.orm; hullMat.metalnessMap = st.orm; }
        hullMat.needsUpdate = true;
      }
      if (!mats.red && ru && ru.col) { redMat.map = ru.col; redMat.needsUpdate = true; }
    }).catch(() => {});
  }

  const brassMat = mats.brass || new THREE.MeshStandardMaterial({
    color: 0xB89F58,
    roughness: 0.42,
    metalness: 0.72,
  });

  const darkMat = mats.dark || new THREE.MeshStandardMaterial({
    color: 0x1A1E24,
    roughness: 0.85,
    metalness: 0.3,
  });

  const warmGlowMat = new THREE.MeshBasicMaterial({ color: 0xFFD28E });
  const bridgeGlowMat = new THREE.MeshBasicMaterial({ color: 0x9BE5FF });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xFF3322 });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xFF6A22 });
  const ribMat = new THREE.MeshBasicMaterial({
    color: 0x62C8FF,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fanGlowMat = new THREE.MeshBasicMaterial({ color: 0xFF7B24 });

  if (fogU) {
    applyStageFog(hullMat, fogU);
    applyStageFog(redMat, fogU);
    applyStageFog(brassMat, fogU);
    applyStageFog(darkMat, fogU);
  }

  const group = new THREE.Group();
  group.name = 'ocean_carrier';

  const bowGroup = new THREE.Group();
  bowGroup.name = 'carrier_bow';
  const midGroup = new THREE.Group();
  midGroup.name = 'carrier_mid';
  const sternGroup = new THREE.Group();
  sternGroup.name = 'carrier_stern';
  const towerGroup = new THREE.Group();
  towerGroup.name = 'carrier_tower';
  sternGroup.add(towerGroup);

  group.add(bowGroup, midGroup, sternGroup);

  // Buckets per section per material (merged into 1 mesh per material per section)
  const sections = {
    bow: { group: bowGroup, hull: [], red: [], brass: [], dark: [], glow: [] },
    mid: { group: midGroup, hull: [], red: [], brass: [], dark: [], glow: [] },
    stern: { group: sternGroup, hull: [], red: [], brass: [], dark: [], glow: [] },
    tower: { group: towerGroup, hull: [], red: [], brass: [], dark: [], glow: [] },
  };

  // Build 9 stacked lifting-body plate layers across bow/mid/stern,
  // stepping along Z so the silhouette matches the elongated hexagon & sloping deck.
  const zSlices = [
    { sec: 'bow', z0: -600, z1: -512.5 },
    { sec: 'bow', z0: -512.5, z1: -425 },
    { sec: 'bow', z0: -425, z1: -337.5 },
    { sec: 'bow', z0: -337.5, z1: -220 },
    { sec: 'mid', z0: -220, z1: -70 },
    { sec: 'mid', z0: -70, z1: 70 },
    { sec: 'mid', z0: 70, z1: 220 },
    { sec: 'stern', z0: 220, z1: 337.5 },
    { sec: 'stern', z0: 337.5, z1: 425 },
    { sec: 'stern', z0: 425, z1: 512.5 },
    { sec: 'stern', z0: 512.5, z1: 600 },
  ];

  const layerCount = 9;
  for (let s = 0; s < zSlices.length; s++) {
    const sl = zSlices[s];
    const b = sections[sl.sec];
    const zm = (sl.z0 + sl.z1) * 0.5;
    const len = sl.z1 - sl.z0;
    const hw = hullHalfW(zm);
    const topY = hullDeckY(zm);
    const botY = -80;
    const totalH = topY - botY;
    const lh = totalH / layerCount;

    for (let li = 0; li < layerCount; li++) {
      // Slight bevel taper on bottom 2 layers and top layer for armored lifting-body look
      const widthScale = li === 0 ? 0.78 : (li === 1 ? 0.90 : (li === layerCount - 1 ? 0.92 : 1.0));
      const w = hw * 2 * widthScale;
      const y = botY + (li + 0.5) * lh;
      addBox(THREE, b.hull, w, lh * 0.94, len * 0.98, 0, y, zm);
    }

    // Oxide red armored trim bands along port & starboard flanks
    addBox(THREE, b.red, 10, 22, len * 0.96, hw - 3, topY - 26, zm);
    addBox(THREE, b.red, 10, 22, len * 0.96, -(hw - 3), topY - 26, zm);
    // Dorsal oxide red centerline & runway guide stripes
    addBox(THREE, b.red, 18, 2.5, len * 0.92, 0, topY + 1.2, zm);

    // Brass mechanical trim rails along upper deck edges
    addBox(THREE, b.brass, 6, 5, len * 0.94, hw * 0.88, topY + 2.5, zm);
    addBox(THREE, b.brass, 6, 5, len * 0.94, -hw * 0.88, topY + 2.5, zm);
  }

  // Two hangar mouths at the bow (x ±90, 60 x 40 m, dark recessed bay + warm interior strip lights)
  for (let side = -1; side <= 1; side += 2) {
    const hx = side * 90;
    const hz = -470;
    addBox(THREE, sections.bow.dark, 60, 40, 84, hx, 8, hz);
    addBox(THREE, sections.bow.brass, 66, 6, 12, hx, 30, hz - 40);
    addBox(THREE, sections.bow.brass, 66, 6, 12, hx, -14, hz - 40);
    addBox(THREE, sections.bow.glow, 48, 3.5, 6, hx, 24, hz - 38);
    addBox(THREE, sections.bow.glow, 48, 2.5, 6, hx, -8, hz - 38);
  }

  // Dorsal armored tower at z +350, y 80..240
  addBox(THREE, sections.tower.hull, 68, 70, 76, 0, 115, 350);
  addBox(THREE, sections.tower.hull, 54, 52, 62, 0, 174, 354);
  addBox(THREE, sections.tower.hull, 42, 34, 48, 0, 217, 358);
  addBox(THREE, sections.tower.red, 70, 12, 78, 0, 146, 350);
  addBox(THREE, sections.tower.brass, 58, 6, 66, 0, 200, 354);
  addBox(THREE, sections.tower.dark, 38, 12, 6, 0, 218, 333);
  addBox(THREE, sections.tower.glow, 34, 7, 4, 0, 218, 332); // Bridge glow
  // Antenna masts
  addBox(THREE, sections.tower.brass, 3, 42, 3, -12, 255, 366);
  addBox(THREE, sections.tower.brass, 2.5, 52, 2.5, 14, 260, 362);

  // Merge section buckets into minimal meshes
  const createdGeos = [];
  const sectionKeys = ['bow', 'mid', 'stern', 'tower'];
  let mergedCalls = 0;
  let mergedTris = 0;
  for (let i = 0; i < sectionKeys.length; i++) {
    const sc = sections[sectionKeys[i]];
    const pairs = [
      [sc.hull, hullMat, true],
      [sc.red, redMat, true],
      [sc.brass, brassMat, true],
      [sc.dark, darkMat, false],
      [sc.glow, sectionKeys[i] === 'tower' ? bridgeGlowMat : warmGlowMat, false],
    ];
    for (let p = 0; p < pairs.length; p++) {
      const [bucket, mat, castShadow] = pairs[p];
      if (!bucket.length) continue;
      const g = mergeGeos(THREE, bucket);
      createdGeos.push(g);
      const m = new THREE.Mesh(g, mat);
      m.castShadow = pc && castShadow;
      m.receiveShadow = pc;
      sc.group.add(m);
      mergedCalls++;
      mergedTris += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
    }
  }

  // ---- Instanced 40 red marker lamps along perimeter & tower ----
  const lampGeo = new THREE.BoxGeometry(4, 3, 4);
  createdGeos.push(lampGeo);
  const lampMesh = new THREE.InstancedMesh(lampGeo, lampMat, 40);
  const _m4 = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _scl = new THREE.Vector3(1, 1, 1);
  const _euler = new THREE.Euler();

  let lampIdx = 0;
  for (let i = 0; i < 18 && lampIdx < 36; i++) {
    const z = -560 + (i / 17) * 1120;
    const hw = hullHalfW(z) - 6;
    const y = hullDeckY(z) + 4;
    _pos.set(hw, y, z);
    _m4.compose(_pos, _quat, _scl);
    lampMesh.setMatrixAt(lampIdx++, _m4);
    _pos.set(-hw, y, z);
    _m4.compose(_pos, _quat, _scl);
    lampMesh.setMatrixAt(lampIdx++, _m4);
  }
  const towerLamps = [[-12, 276, 366], [14, 286, 362], [-30, 236, 354], [30, 236, 354]];
  for (let i = 0; i < towerLamps.length && lampIdx < 40; i++) {
    _pos.set(towerLamps[i][0], towerLamps[i][1], towerLamps[i][2]);
    _m4.compose(_pos, _quat, _scl);
    lampMesh.setMatrixAt(lampIdx++, _m4);
  }
  lampMesh.instanceMatrix.needsUpdate = true;
  midGroup.add(lampMesh);

  // ---- Instanced 12 flak guns (dorsal & ventral deck edges) ----
  const flakGeo = new THREE.BoxGeometry(9, 7, 14);
  createdGeos.push(flakGeo);
  const flakMesh = new THREE.InstancedMesh(flakGeo, brassMat, 12);
  const flakDefs = [
    [-165, 84, -220], [165, 84, -220], [-165, 84, 0], [165, 84, 0],
    [-165, 84, 220], [165, 84, 220], [-145, -84, -220], [145, -84, -220],
    [-145, -84, 0], [145, -84, 0], [-145, -84, 220], [145, -84, 220],
  ];
  const flakParts = [];
  for (let i = 0; i < 12; i++) {
    const f = flakDefs[i];
    flakParts.push({
      id: i,
      kind: 'flak',
      localPos: new THREE.Vector3(f[0], f[1], f[2]),
      pos: new THREE.Vector3(),
      hp: 12,
      maxHp: 12,
      r: 12,
      alive: true,
      fireCD: (i % 4) * 0.35,
      stage: true,
    });
    _pos.set(f[0], f[1], f[2]);
    _m4.compose(_pos, _quat, _scl);
    flakMesh.setMatrixAt(i, _m4);
  }
  flakMesh.instanceMatrix.needsUpdate = true;
  midGroup.add(flakMesh);

  // ---- 4 Barrier Emitter Domes at EMITTERS (±110, 80, ±420; 14 m high) ----
  const emBaseGeo = new THREE.CylinderGeometry(12, 16, 10, 8);
  const emCoreGeo = new THREE.SphereGeometry(9, 12, 8);
  createdGeos.push(emBaseGeo, emCoreGeo);
  const emBaseMesh = new THREE.InstancedMesh(emBaseGeo, brassMat, 4);
  const emCoreMesh = new THREE.InstancedMesh(emCoreGeo, coreMat, 4);

  const emitterParts = [];
  for (let i = 0; i < EMITTERS.length; i++) {
    const e = EMITTERS[i];
    emitterParts.push({
      id: i,
      kind: 'emitter',
      localPos: new THREE.Vector3(e.x, e.y + EMITTER_TOP * 0.5, e.z),
      pos: new THREE.Vector3(),
      hp: 40,
      maxHp: 40,
      r: 18,
      alive: true,
      stage: true,
    });
    _pos.set(e.x, e.y + 5, e.z);
    _m4.compose(_pos, _quat, _scl);
    emBaseMesh.setMatrixAt(i, _m4);
    _pos.set(e.x, e.y + EMITTER_TOP * 0.65, e.z);
    _m4.compose(_pos, _quat, _scl);
    emCoreMesh.setMatrixAt(i, _m4);
  }
  emBaseMesh.instanceMatrix.needsUpdate = true;
  emCoreMesh.instanceMatrix.needsUpdate = true;
  midGroup.add(emBaseMesh, emCoreMesh);

  // Thin glowing link beams connecting the 4 emitters (barrier ribs)
  const ribGeo = new THREE.BoxGeometry(2.5, 2.5, 840);
  createdGeos.push(ribGeo);
  const ribMesh = new THREE.InstancedMesh(ribGeo, ribMat, 2);
  _pos.set(110, 88, 0);
  _m4.compose(_pos, _quat, _scl);
  ribMesh.setMatrixAt(0, _m4);
  _pos.set(-110, 88, 0);
  _m4.compose(_pos, _quat, _scl);
  ribMesh.setMatrixAt(1, _m4);
  ribMesh.instanceMatrix.needsUpdate = true;
  midGroup.add(ribMesh);

  // ---- 6 Belly Lift Fans at FANS (±120, -80, -350 / 0 / +350) + 6x8 = 48 instanced louvre slats ----
  const fanWellGeo = new THREE.CylinderGeometry(28, 30, 12, 12);
  const slatGeo = new THREE.BoxGeometry(46, 2.4, 5.5);
  createdGeos.push(fanWellGeo, slatGeo);
  const fanWellMesh = new THREE.InstancedMesh(fanWellGeo, fanGlowMat, 6);
  const slatMesh = new THREE.InstancedMesh(slatGeo, hullMat, 48);

  const fanParts = [];
  const fanOpenK = new Float32Array(6);
  const _col = new THREE.Color();

  for (let i = 0; i < FANS.length; i++) {
    const f = FANS[i];
    fanParts.push({
      id: i,
      kind: 'fan',
      localPos: new THREE.Vector3(f.x, f.y - 4, f.z),
      pos: new THREE.Vector3(),
      hp: 30,
      maxHp: 30,
      r: 30,
      alive: true,
      open: false,
      stage: true,
    });
    _pos.set(f.x, f.y + 2, f.z);
    _m4.compose(_pos, _quat, _scl);
    fanWellMesh.setMatrixAt(i, _m4);
    _col.setRGB(0.15, 0.08, 0.05);
    fanWellMesh.setColorAt(i, _col);
  }
  fanWellMesh.instanceMatrix.needsUpdate = true;
  if (fanWellMesh.instanceColor) fanWellMesh.instanceColor.needsUpdate = true;
  midGroup.add(fanWellMesh, slatMesh);

  function setFanOpen(i, k) {
    if (i < 0 || i >= 6) return;
    const clamped = Math.max(0, Math.min(1, k));
    fanOpenK[i] = clamped;
    const f = FANS[i];
    const alive = fanParts[i].alive;
    const angle = (alive ? clamped : 1.0) * (80 * Math.PI / 180);
    _euler.set(angle, 0, 0);
    _quat.setFromEuler(_euler);
    _scl.set(1, 1, 1);

    for (let s = 0; s < 8; s++) {
      const sz = f.z - 21 + s * 6;
      _pos.set(f.x, f.y - 3, sz);
      _m4.compose(_pos, _quat, _scl);
      slatMesh.setMatrixAt(i * 8 + s, _m4);
    }
    slatMesh.instanceMatrix.needsUpdate = true;

    if (!alive) {
      _col.setRGB(0.08, 0.05, 0.04);
    } else {
      const g = 0.12 + 0.88 * clamped;
      _col.setRGB(g * 1.4, g * 0.55, g * 0.14);
    }
    fanWellMesh.setColorAt(i, _col);
    if (fanWellMesh.instanceColor) fanWellMesh.instanceColor.needsUpdate = true;
    _quat.identity();
  }
  for (let i = 0; i < 6; i++) setFanOpen(i, 0);

  // ---- Dorsal Reactor Vent at VENT (0, 80, -100, 40 x 60 m) + Twin Doors ----
  const ventCoreGeo = new THREE.BoxGeometry(VENT.w - 4, 8, VENT.l - 4);
  const ventDoorGeo = new THREE.BoxGeometry(VENT.w * 0.5, 4, VENT.l);
  createdGeos.push(ventCoreGeo, ventDoorGeo);
  const ventCoreMat = new THREE.MeshBasicMaterial({ color: 0xFFAA44 });
  const ventCoreMesh = new THREE.Mesh(ventCoreGeo, ventCoreMat);
  ventCoreMesh.position.set(VENT.x, VENT.y - 2, VENT.z);
  const ventDoorL = new THREE.Mesh(ventDoorGeo, redMat);
  const ventDoorR = new THREE.Mesh(ventDoorGeo, redMat);
  ventDoorL.position.set(VENT.x - VENT.w * 0.25, VENT.y + 2, VENT.z);
  ventDoorR.position.set(VENT.x + VENT.w * 0.25, VENT.y + 2, VENT.z);
  midGroup.add(ventCoreMesh, ventDoorL, ventDoorR);

  const ventPart = {
    id: 0,
    kind: 'vent',
    localPos: new THREE.Vector3(VENT.x, VENT.y + 2, VENT.z),
    pos: new THREE.Vector3(),
    hp: 1,
    maxHp: 1,
    r: 30,
    alive: true,
    open: false,
    openK: 0,
    stage: true,
  };

  function setVentOpen(k) {
    const c = Math.max(0, Math.min(1, k));
    ventPart.openK = c;
    ventPart.open = c > 0.5;
    const slide = c * (VENT.w * 0.52);
    ventDoorL.position.set(VENT.x - VENT.w * 0.25 - slide, VENT.y + 2 + c * 4, VENT.z);
    ventDoorR.position.set(VENT.x + VENT.w * 0.25 + slide, VENT.y + 2 + c * 4, VENT.z);
    ventDoorL.rotation.z = c * 0.45;
    ventDoorR.rotation.z = -c * 0.45;
  }

  // ---- 8 Reused Scorch Decals (thick laser hits on hull outside vent) ----
  const scorchGeo = new THREE.PlaneGeometry(44, 44);
  createdGeos.push(scorchGeo);
  const scorches = [];
  let scorchCursor = 0;
  for (let i = 0; i < 8; i++) {
    const smat = new THREE.ShaderMaterial({
      uniforms: { uHeat: { value: 0 } },
      vertexShader: SCORCH_VERT,
      fragmentShader: SCORCH_FRAG,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      side: THREE.DoubleSide,
    });
    const smesh = new THREE.Mesh(scorchGeo, smat);
    smesh.visible = false;
    midGroup.add(smesh);
    scorches.push({ mesh: smesh, mat: smat, age: 99 });
  }

  const _up = new THREE.Vector3(0, 0, 1);
  const _nrm = new THREE.Vector3();
  function addScorch(localPos, localNormal) {
    const sc = scorches[scorchCursor];
    scorchCursor = (scorchCursor + 1) & 7;
    sc.age = 0;
    sc.mat.uniforms.uHeat.value = 1.0;
    sc.mesh.visible = true;
    if (localNormal) {
      _nrm.set(localNormal.x, localNormal.y, localNormal.z).normalize();
    } else {
      _nrm.set(0, 1, 0);
    }
    sc.mesh.position.set(
      localPos.x + _nrm.x * 1.2,
      localPos.y + _nrm.y * 1.2,
      localPos.z + _nrm.z * 1.2,
    );
    sc.mesh.quaternion.setFromUnitVectors(_up, _nrm);
  }

  // ---- Lightweight Scan-Outline Helper (Phase 0 mio_scan; replaces missing kit Outline) ----
  const scanMat = new THREE.MeshBasicMaterial({
    color: 0x62F0FF,
    wireframe: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const scanGeo = new THREE.BoxGeometry(390, 168, 1210);
  createdGeos.push(scanGeo);
  const scanMesh = new THREE.Mesh(scanGeo, scanMat);
  scanMesh.visible = false;
  group.add(scanMesh);

  function setScanFlash(active, t) {
    scanMesh.visible = !!active;
    if (active) {
      scanMat.opacity = 0.25 + 0.35 * Math.abs(Math.sin(t * 7.0));
    }
  }

  // ---- Ellipsoid Barrier Shell (BARRIER radii 260, 150, 720) ----
  const barSegW = pc ? 64 : 32;
  const barSegH = pc ? 32 : 16;
  const barGeo = new THREE.SphereGeometry(1, barSegW, barSegH);
  createdGeos.push(barGeo);

  const ripplePos = [];
  const rippleTime = [];
  for (let i = 0; i < 8; i++) {
    ripplePos.push(new THREE.Vector3(0, 0, 0));
    rippleTime.push(-10);
  }
  let rippleCursor = 0;

  const barrierUniforms = {
    uTime: { value: 0 },
    uCamPos: { value: new THREE.Vector3() },
    uQuarterAlive: { value: new THREE.Vector4(1, 1, 1, 1) },
    uRipplePos: { value: ripplePos },
    uRippleTime: { value: rippleTime },
    uCollapseT: { value: -1 },
  };

  const barMat = new THREE.ShaderMaterial({
    uniforms: barrierUniforms,
    vertexShader: BARRIER_VERT,
    fragmentShader: BARRIER_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });

  const barMesh = new THREE.Mesh(barGeo, barMat);
  barMesh.name = 'carrier_barrier';
  barMesh.scale.set(BARRIER.a, BARRIER.b, BARRIER.c);
  barMesh.renderOrder = 5;
  group.add(barMesh);

  let barrierCollapsed = false;
  let collapsing = false;
  let collapseElapsed = 0;

  const barrier = {
    mesh: barMesh,
    uniforms: barrierUniforms,
    addRipple(localPos) {
      const slot = rippleCursor;
      rippleCursor = (rippleCursor + 1) & 7;
      ripplePos[slot].set(localPos.x, localPos.y, localPos.z);
      rippleTime[slot] = barrierUniforms.uTime.value;
    },
    setQuarter(i, alive) {
      const v = alive ? 1 : 0;
      const qv = barrierUniforms.uQuarterAlive.value;
      if (i === 0) qv.x = v;
      else if (i === 1) qv.y = v;
      else if (i === 2) qv.z = v;
      else if (i === 3) qv.w = v;
    },
    startCollapse() {
      if (collapsing || barrierCollapsed) return;
      collapsing = true;
      collapseElapsed = 0;
      barrierUniforms.uCollapseT.value = 0;
    },
    setDown(down) {
      barrierCollapsed = !!down;
      collapsing = false;
      barrierUniforms.uCollapseT.value = down ? 1.1 : -1;
      barMesh.visible = !down;
      ribMesh.visible = !down;
    },
    reset() {
      barrierCollapsed = false;
      collapsing = false;
      collapseElapsed = 0;
      barrierUniforms.uCollapseT.value = -1;
      barrierUniforms.uQuarterAlive.value.set(1, 1, 1, 1);
      for (let i = 0; i < 8; i++) rippleTime[i] = -10;
      barMesh.visible = true;
      ribMesh.visible = true;
    },
  };

  function setEmitter(i, alive) {
    if (i < 0 || i >= 4) return;
    emitterParts[i].alive = !!alive;
    const e = EMITTERS[i];
    _quat.identity();
    if (alive) {
      _pos.set(e.x, e.y + EMITTER_TOP * 0.65, e.z);
      _scl.set(1, 1, 1);
    } else {
      _pos.set(e.x, e.y - 40, e.z);
      _scl.set(0.001, 0.001, 0.001);
    }
    _m4.compose(_pos, _quat, _scl);
    emCoreMesh.setMatrixAt(i, _m4);
    emCoreMesh.instanceMatrix.needsUpdate = true;
    barrier.setQuarter(i, alive);
  }

  function setFlakAlive(i, alive) {
    if (i < 0 || i >= 12) return;
    flakParts[i].alive = !!alive;
    const f = flakDefs[i];
    _quat.identity();
    if (alive) {
      _pos.set(f[0], f[1], f[2]);
      _scl.set(1, 1, 1);
    } else {
      _pos.set(f[0], f[1] - 40, f[2]);
      _scl.set(0.001, 0.001, 0.001);
    }
    _m4.compose(_pos, _quat, _scl);
    flakMesh.setMatrixAt(i, _m4);
    flakMesh.instanceMatrix.needsUpdate = true;
  }

  // Phase 5 falling pieces state (bow, mid, stern split at t = 6 s)
  const pieces = [
    { group: bowGroup, vel: new THREE.Vector3(), ang: new THREE.Vector3(0.08, -0.05, 0.11), splashed: false, basePos: new THREE.Vector3() },
    { group: midGroup, vel: new THREE.Vector3(), ang: new THREE.Vector3(-0.06, 0.04, -0.07), splashed: false, basePos: new THREE.Vector3() },
    { group: sternGroup, vel: new THREE.Vector3(), ang: new THREE.Vector3(-0.10, -0.06, 0.09), splashed: false, basePos: new THREE.Vector3() },
  ];
  let isSplit = false;

  function split(carrierVel) {
    if (isSplit) return;
    isSplit = true;
    const vx = carrierVel ? carrierVel.x : 0;
    const vy = carrierVel ? carrierVel.y : 0;
    const vz = carrierVel ? carrierVel.z : 0;
    pieces[0].vel.set(vx - 12, vy + 8, vz - 18);
    pieces[1].vel.set(vx, vy - 4, vz);
    pieces[2].vel.set(vx + 14, vy + 5, vz + 20);
    for (let i = 0; i < 3; i++) pieces[i].splashed = false;
  }

  function resetPieces() {
    isSplit = false;
    for (let i = 0; i < 3; i++) {
      pieces[i].group.position.set(0, 0, 0);
      pieces[i].group.rotation.set(0, 0, 0);
      pieces[i].vel.set(0, 0, 0);
      pieces[i].splashed = false;
    }
  }

  const parts = {
    bow: bowGroup,
    mid: midGroup,
    stern: sternGroup,
    tower: towerGroup,
    flak: flakParts,
    emitters: emitterParts,
    fans: fanParts,
    vent: ventPart,
    pieces,
    hangars: [
      new THREE.Vector3(-90, 8, -515),
      new THREE.Vector3(90, 8, -515),
    ],
  };

  return {
    group,
    parts,
    barrier,
    calls: mergedCalls + 10, // hull/tower + lamps + flak + emBase + emCore + ribs + fanWells + slats + vent + barrier
    tris: Math.round(mergedTris + barSegW * barSegH * 2 + 2400),
    get texBytes() { return texSet.bytes; },

    setFanOpen,
    setEmitter,
    setFlakAlive,
    setVentOpen,
    addScorch,
    setScanFlash,
    split,
    resetPieces,
    get isSplit() { return isSplit; },

    update(dt, t, camPos) {
      barrierUniforms.uTime.value = t;
      if (camPos) barrierUniforms.uCamPos.value.copy(camPos);

      if (collapsing) {
        collapseElapsed += dt;
        const p = Math.min(1, collapseElapsed / 2.0);
        barrierUniforms.uCollapseT.value = p;
        if (p >= 1) {
          collapsing = false;
          barrierCollapsed = true;
          barMesh.visible = false;
          ribMesh.visible = false;
        }
      }

      // Cool down scorch decals over 6 s
      for (let i = 0; i < 8; i++) {
        const sc = scorches[i];
        if (!sc.mesh.visible) continue;
        if (sc.age < 6.0) {
          sc.age += dt;
          sc.mat.uniforms.uHeat.value = Math.max(0, 1.0 - sc.age / 6.0);
        }
      }
    },

    dispose() {
      for (let i = 0; i < createdGeos.length; i++) createdGeos[i].dispose();
      if (!mats.hull) hullMat.dispose();
      if (!mats.red) redMat.dispose();
      if (!mats.brass) brassMat.dispose();
      if (!mats.dark) darkMat.dispose();
      warmGlowMat.dispose();
      bridgeGlowMat.dispose();
      lampMat.dispose();
      coreMat.dispose();
      ribMat.dispose();
      fanGlowMat.dispose();
      ventCoreMat.dispose();
      scanMat.dispose();
      barMat.dispose();
      for (let i = 0; i < 8; i++) scorches[i].mat.dispose();
    },
  };
}
