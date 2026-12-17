// Layer 3 (actors - carrier): airborne carrier model (elongated-hex lifting body),
// 4 section groups (bow, mid, stern, tower) for Phase 5 split, instanced lamps/flak/emitters/louvres,
// dorsal reactor vent with twin doors, 8 reused scorch decals, scan-outline flash, and hex fresnel barrier.
// Zero per-frame allocations. Knows nothing about phases or radio lines.

import { CONFIG, TIER } from './ocean_config.js';
import { BARRIER, EMITTERS, EMITTER_TOP, FANS, VENT } from './ocean_math.js';
import { loadSet } from '../stage_tex.js';
import { applyStageFog } from '../stage_fog.js';
import { buildGreebles } from '../stage_greeble.js';   // [2026-12-17] G47 greeble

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
  const use32 = totalVerts > CONFIG.carrier.stats.u16Limit;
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

function hullHalfW(z) {
  const h = CONFIG.carrier.hull;
  const az = Math.abs(z);
  if (az <= h.midZ) return h.midHalfW;
  const t = Math.min(1, (az - h.midZ) / h.taperZSpan);
  return h.midHalfW - (h.midHalfW - h.endHalfW) * t;
}

function hullDeckY(z) {
  const h = CONFIG.carrier.hull;
  const az = Math.abs(z);
  if (az <= h.deckFlatZ) return h.deckTopY;
  const t = Math.min(1, (az - h.deckFlatZ) / h.deckSlopeSpan);
  return h.deckTopY - h.deckDrop * t;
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

  float hex = hexEdge(vec2(vUv.x * 40.0, vUv.y * 20.0));
  float alpha = 0.08 + 0.60 * fres;
  alpha *= (0.45 + 0.55 * hex);

  float qAlive = 1.0;
  if (vLocalPos.x >= 0.0 && vLocalPos.z >= 0.0) qAlive = uQuarterAlive.x;
  else if (vLocalPos.x < 0.0 && vLocalPos.z >= 0.0) qAlive = uQuarterAlive.y;
  else if (vLocalPos.x >= 0.0 && vLocalPos.z < 0.0) qAlive = uQuarterAlive.z;
  else qAlive = uQuarterAlive.w;

  if (qAlive < 0.5) {
    float flick = step(0.65, fract(sin(uTime * 37.0 + vLocalPos.z * 0.05) * 43758.5453));
    alpha *= (0.06 + 0.14 * flick);
  }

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
  const tierCfg = pc ? TIER.pc : TIER.phone;
  const fogU = q.fogU || null;
  const cfg = CONFIG.carrier;
  const cols = cfg.colors;

  const texSet = { bytes: 0 };

  const hullMat = mats.hull || new THREE.MeshStandardMaterial({
    color: cols.hull,
    roughness: cols.hullRoughness,
    metalness: cols.hullMetalness,
  });
  if (!mats.hull) hullMat.userData.sdWin = { k: 0.9, tile: 130 };   // [2026-12-17] G47 M1：船体と艦橋の横の面に窓の明かり（stage_surface が読む。G46 A2）

  const redMat = mats.red || new THREE.MeshStandardMaterial({
    color: cols.red,
    roughness: cols.redRoughness,
    metalness: cols.redMetalness,
  });

  if (!mats.hull || !mats.red) {
    loadSet(THREE, 'landship', [
      { name: 'steel', mean: cols.hullMean },
      { name: 'rust', mean: cols.rustMean },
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
    color: cols.brass,
    roughness: cols.brassRoughness,
    metalness: cols.brassMetalness,
  });

  const darkMat = mats.dark || new THREE.MeshStandardMaterial({
    color: cols.dark,
    roughness: cols.darkRoughness,
    metalness: cols.darkMetalness,
  });

  const warmGlowMat = new THREE.MeshBasicMaterial({ color: cols.warmGlow });
  const bridgeGlowMat = new THREE.MeshBasicMaterial({ color: cols.bridgeGlow });
  const lampMat = new THREE.MeshBasicMaterial({ color: cols.lamp });
  const coreMat = new THREE.MeshBasicMaterial({ color: cols.core });
  const ribMat = new THREE.MeshBasicMaterial({
    color: cols.rib,
    transparent: true,
    opacity: cols.ribOpacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fanGlowMat = new THREE.MeshBasicMaterial({ color: cols.fanGlow });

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

  const sections = {
    bow: { group: bowGroup, hull: [], red: [], brass: [], dark: [], glow: [] },
    mid: { group: midGroup, hull: [], red: [], brass: [], dark: [], glow: [] },
    stern: { group: sternGroup, hull: [], red: [], brass: [], dark: [], glow: [] },
    tower: { group: towerGroup, hull: [], red: [], brass: [], dark: [], glow: [] },
  };

  // Stacked lifting-body plate layers across bow/mid/stern
  const hCfg = cfg.hull;
  const zSlices = hCfg.zSlices;
  const layerCount = hCfg.layerCount;
  for (let s = 0; s < zSlices.length; s++) {
    const sl = zSlices[s];
    const b = sections[sl.sec];
    const zm = (sl.z0 + sl.z1) * 0.5;
    const len = sl.z1 - sl.z0;
    const hw = hullHalfW(zm);
    const topY = hullDeckY(zm);
    const totalH = topY - hCfg.botY;
    const lh = totalH / layerCount;

    for (let li = 0; li < layerCount; li++) {
      const widthScale = li === 0 ? hCfg.layerScale0 : (li === 1 ? hCfg.layerScale1 : (li === layerCount - 1 ? hCfg.layerScaleTop : 1));
      const w = hw * 2 * widthScale;
      const y = hCfg.botY + (li + 0.5) * lh;
      addBox(THREE, b.hull, w, lh * hCfg.layerHScale, len * hCfg.layerLenScale, 0, y, zm);
    }

    addBox(THREE, b.red, hCfg.flankW, hCfg.flankH, len * hCfg.flankLenScale, hw - hCfg.flankXOff, topY - hCfg.flankYOff, zm);
    addBox(THREE, b.red, hCfg.flankW, hCfg.flankH, len * hCfg.flankLenScale, -(hw - hCfg.flankXOff), topY - hCfg.flankYOff, zm);
    addBox(THREE, b.red, hCfg.stripeW, hCfg.stripeH, len * hCfg.stripeLenScale, 0, topY + hCfg.stripeYOff, zm);

    addBox(THREE, b.brass, hCfg.railW, hCfg.railH, len * hCfg.railLenScale, hw * hCfg.railXScale, topY + hCfg.railYOff, zm);
    addBox(THREE, b.brass, hCfg.railW, hCfg.railH, len * hCfg.railLenScale, -hw * hCfg.railXScale, topY + hCfg.railYOff, zm);
  }

  // Two hangar mouths at the bow
  const hg = cfg.hangar;
  for (let side = -1; side <= 1; side += 2) {
    const hx = side * hg.x;
    const hz = hg.z;
    addBox(THREE, sections.bow.dark, hg.bayW, hg.bayH, hg.bayD, hx, hg.launchY, hz);
    addBox(THREE, sections.bow.brass, hg.trimW, hg.trimH, hg.trimD, hx, hg.trimTopY, hz + hg.trimZOff);
    addBox(THREE, sections.bow.brass, hg.trimW, hg.trimH, hg.trimD, hx, hg.trimBotY, hz + hg.trimZOff);
    addBox(THREE, sections.bow.glow, hg.stripW, hg.stripTopH, hg.stripD, hx, hg.stripTopY, hz + hg.stripZOff);
    addBox(THREE, sections.bow.glow, hg.stripW, hg.stripBotH, hg.stripD, hx, hg.stripBotY, hz + hg.stripZOff);
  }

  // Dorsal armored tower
  const tBoxes = cfg.tower.boxes;
  for (let i = 0; i < tBoxes.length; i++) {
    const tb = tBoxes[i];
    addBox(THREE, sections.tower[tb.bucket], tb.w, tb.h, tb.d, tb.x, tb.y, tb.z);
  }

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

  // [2026-12-17] G47 greeble（G46 A2）：中央部の両舷の横腹（x ±190、赤い帯より下）に点検口・配電箱を並べる。甲板は機械が多いので置かない
  {
    const hw = hullHalfW(0), top = hullDeckY(0);
    const y0 = hCfg.botY + 2.5 * ((top - hCfg.botY) / layerCount), y1 = top - hCfg.flankYOff - hCfg.flankH * 0.5 - 3;
    const side = (sgn, seed) => ({ o: [sgn * hw, (y0 + y1) / 2, 0], u: [0, 0, -sgn], n: [sgn, 0, 0], w: 428, h: y1 - y0, seed, density: 0.25, minSize: 4, maxSize: 14, depthMin: 1.2, depthK: 0.3 });
    const gm = buildGreebles(THREE, [side(1, 4711), side(-1, 4712)], hullMat, { phone: !pc, name: 'g47_greebles' });
    if (gm) { gm.castShadow = false; gm.receiveShadow = pc; createdGeos.push(gm.userData.greebleGeo); midGroup.add(gm); mergedCalls++; }
  }

  // ---- Instanced red marker lamps ----
  const lCfg = cfg.lamps;
  const lampGeo = new THREE.BoxGeometry(lCfg.boxW, lCfg.boxH, lCfg.boxD);
  createdGeos.push(lampGeo);
  const lampMesh = new THREE.InstancedMesh(lampGeo, lampMat, lCfg.count);
  const _m4 = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _scl = new THREE.Vector3(1, 1, 1);
  const _euler = new THREE.Euler();

  let lampIdx = 0;
  for (let i = 0; i < lCfg.sidePairs && lampIdx < lCfg.sideCount; i++) {
    const z = lCfg.zMin + (i / (lCfg.sidePairs - 1)) * lCfg.zSpan;
    const hw = hullHalfW(z) - lCfg.hwInset;
    const y = hullDeckY(z) + lCfg.yOff;
    _pos.set(hw, y, z);
    _m4.compose(_pos, _quat, _scl);
    lampMesh.setMatrixAt(lampIdx++, _m4);
    _pos.set(-hw, y, z);
    _m4.compose(_pos, _quat, _scl);
    lampMesh.setMatrixAt(lampIdx++, _m4);
  }
  for (let i = 0; i < lCfg.towerCoords.length && lampIdx < lCfg.count; i++) {
    const tc = lCfg.towerCoords[i];
    _pos.set(tc[0], tc[1], tc[2]);
    _m4.compose(_pos, _quat, _scl);
    lampMesh.setMatrixAt(lampIdx++, _m4);
  }
  lampMesh.instanceMatrix.needsUpdate = true;
  midGroup.add(lampMesh);

  // ---- Instanced flak guns ----
  const flCfg = cfg.flak;
  const flakGeo = new THREE.BoxGeometry(flCfg.boxW, flCfg.boxH, flCfg.boxD);
  createdGeos.push(flakGeo);
  const flakMesh = new THREE.InstancedMesh(flakGeo, brassMat, flCfg.count);
  const flakParts = [];
  for (let i = 0; i < flCfg.count; i++) {
    const f = flCfg.defs[i];
    flakParts.push({
      id: i,
      kind: 'flak',
      localPos: new THREE.Vector3(f[0], f[1], f[2]),
      pos: new THREE.Vector3(),
      hp: flCfg.hp,
      maxHp: flCfg.hp,
      r: flCfg.r,
      alive: true,
      fireCD: (i % flCfg.cdMod) * flCfg.cdStep,
      stage: true,
    });
    _pos.set(f[0], f[1], f[2]);
    _m4.compose(_pos, _quat, _scl);
    flakMesh.setMatrixAt(i, _m4);
  }
  flakMesh.instanceMatrix.needsUpdate = true;
  midGroup.add(flakMesh);

  // ---- 4 Barrier Emitter Domes ----
  const emCfg = cfg.emitters;
  const emBaseGeo = new THREE.CylinderGeometry(emCfg.baseTopR, emCfg.baseBotR, emCfg.baseH, emCfg.baseSegs);
  const emCoreGeo = new THREE.SphereGeometry(emCfg.coreR, emCfg.coreSegW, emCfg.coreSegH);
  createdGeos.push(emBaseGeo, emCoreGeo);
  const emBaseMesh = new THREE.InstancedMesh(emBaseGeo, brassMat, emCfg.count);
  const emCoreMesh = new THREE.InstancedMesh(emCoreGeo, coreMat, emCfg.count);

  const emitterParts = [];
  for (let i = 0; i < EMITTERS.length; i++) {
    const e = EMITTERS[i];
    emitterParts.push({
      id: i,
      kind: 'emitter',
      localPos: new THREE.Vector3(e.x, e.y + EMITTER_TOP * 0.5, e.z),
      pos: new THREE.Vector3(),
      hp: emCfg.hp,
      maxHp: emCfg.hp,
      r: emCfg.r,
      alive: true,
      stage: true,
    });
    _pos.set(e.x, e.y + emCfg.baseYOff, e.z);
    _m4.compose(_pos, _quat, _scl);
    emBaseMesh.setMatrixAt(i, _m4);
    _pos.set(e.x, e.y + EMITTER_TOP * emCfg.coreYFrac, e.z);
    _m4.compose(_pos, _quat, _scl);
    emCoreMesh.setMatrixAt(i, _m4);
  }
  emBaseMesh.instanceMatrix.needsUpdate = true;
  emCoreMesh.instanceMatrix.needsUpdate = true;
  midGroup.add(emBaseMesh, emCoreMesh);

  const ribGeo = new THREE.BoxGeometry(emCfg.ribW, emCfg.ribH, emCfg.ribD);
  createdGeos.push(ribGeo);
  const ribMesh = new THREE.InstancedMesh(ribGeo, ribMat, 2);
  _pos.set(emCfg.ribX, emCfg.ribY, 0);
  _m4.compose(_pos, _quat, _scl);
  ribMesh.setMatrixAt(0, _m4);
  _pos.set(-emCfg.ribX, emCfg.ribY, 0);
  _m4.compose(_pos, _quat, _scl);
  ribMesh.setMatrixAt(1, _m4);
  ribMesh.instanceMatrix.needsUpdate = true;
  midGroup.add(ribMesh);

  // ---- 6 Belly Lift Fans + 48 instanced louvre slats ----
  const fnCfg = cfg.fans;
  const fanWellGeo = new THREE.CylinderGeometry(fnCfg.wellTopR, fnCfg.wellBotR, fnCfg.wellH, fnCfg.wellSegs);
  const slatGeo = new THREE.BoxGeometry(fnCfg.slatW, fnCfg.slatH, fnCfg.slatD);
  createdGeos.push(fanWellGeo, slatGeo);
  const fanWellMesh = new THREE.InstancedMesh(fanWellGeo, fanGlowMat, fnCfg.count);
  const slatMesh = new THREE.InstancedMesh(slatGeo, hullMat, fnCfg.totalSlats);

  const fanParts = [];
  const fanOpenK = new Float32Array(fnCfg.count);
  const _col = new THREE.Color();

  for (let i = 0; i < FANS.length; i++) {
    const f = FANS[i];
    fanParts.push({
      id: i,
      kind: 'fan',
      localPos: new THREE.Vector3(f.x, f.y + fnCfg.localYOff, f.z),
      pos: new THREE.Vector3(),
      hp: fnCfg.hp,
      maxHp: fnCfg.hp,
      r: fnCfg.r,
      alive: true,
      open: false,
      stage: true,
    });
    _pos.set(f.x, f.y + fnCfg.wellYOff, f.z);
    _m4.compose(_pos, _quat, _scl);
    fanWellMesh.setMatrixAt(i, _m4);
    _col.setRGB(fnCfg.initColor[0], fnCfg.initColor[1], fnCfg.initColor[2]);
    fanWellMesh.setColorAt(i, _col);
  }
  fanWellMesh.instanceMatrix.needsUpdate = true;
  if (fanWellMesh.instanceColor) fanWellMesh.instanceColor.needsUpdate = true;
  midGroup.add(fanWellMesh, slatMesh);

  const slatMaxRad = (fnCfg.slatMaxDeg * Math.PI) / 180;
  function setFanOpen(i, k) {
    if (i < 0 || i >= fnCfg.count) return;
    const clamped = Math.max(0, Math.min(1, k));
    fanOpenK[i] = clamped;
    const f = FANS[i];
    const alive = fanParts[i].alive;
    const angle = (alive ? clamped : 1) * slatMaxRad;
    _euler.set(angle, 0, 0);
    _quat.setFromEuler(_euler);
    _scl.set(1, 1, 1);

    for (let s = 0; s < fnCfg.slatsPerFan; s++) {
      const sz = f.z + fnCfg.slatZStart + s * fnCfg.slatZStep;
      _pos.set(f.x, f.y + fnCfg.slatYOff, sz);
      _m4.compose(_pos, _quat, _scl);
      slatMesh.setMatrixAt(i * fnCfg.slatsPerFan + s, _m4);
    }
    slatMesh.instanceMatrix.needsUpdate = true;

    if (!alive) {
      _col.setRGB(fnCfg.deadColor[0], fnCfg.deadColor[1], fnCfg.deadColor[2]);
    } else {
      const g = fnCfg.glowBase + fnCfg.glowSpan * clamped;
      _col.setRGB(g * fnCfg.glowRGB[0], g * fnCfg.glowRGB[1], g * fnCfg.glowRGB[2]);
    }
    fanWellMesh.setColorAt(i, _col);
    if (fanWellMesh.instanceColor) fanWellMesh.instanceColor.needsUpdate = true;
    _quat.identity();
  }
  for (let i = 0; i < fnCfg.count; i++) setFanOpen(i, 0);

  // ---- Dorsal Reactor Vent + Twin Doors ----
  const vCfg = cfg.vent;
  const ventCoreGeo = new THREE.BoxGeometry(VENT.w - vCfg.coreInset, vCfg.coreH, VENT.l - vCfg.coreInset);
  const ventDoorGeo = new THREE.BoxGeometry(VENT.w * 0.5, vCfg.doorH, VENT.l);
  createdGeos.push(ventCoreGeo, ventDoorGeo);
  const ventCoreMat = new THREE.MeshBasicMaterial({ color: cols.ventCore });
  const ventCoreMesh = new THREE.Mesh(ventCoreGeo, ventCoreMat);
  ventCoreMesh.position.set(VENT.x, VENT.y + vCfg.coreYOff, VENT.z);
  const ventDoorL = new THREE.Mesh(ventDoorGeo, redMat);
  const ventDoorR = new THREE.Mesh(ventDoorGeo, redMat);
  ventDoorL.position.set(VENT.x - VENT.w * 0.25, VENT.y + vCfg.doorYOff, VENT.z);
  ventDoorR.position.set(VENT.x + VENT.w * 0.25, VENT.y + vCfg.doorYOff, VENT.z);
  midGroup.add(ventCoreMesh, ventDoorL, ventDoorR);

  const ventPart = {
    id: 0,
    kind: 'vent',
    localPos: new THREE.Vector3(VENT.x, VENT.y + vCfg.doorYOff, VENT.z),
    pos: new THREE.Vector3(),
    hp: vCfg.hp,
    maxHp: vCfg.hp,
    r: vCfg.r,
    alive: true,
    open: false,
    openK: 0,
    stage: true,
  };

  function setVentOpen(k) {
    const c = Math.max(0, Math.min(1, k));
    ventPart.openK = c;
    ventPart.open = c > vCfg.openThreshold;
    const slide = c * (VENT.w * vCfg.doorSlideFrac);
    ventDoorL.position.set(VENT.x - VENT.w * 0.25 - slide, VENT.y + vCfg.doorYOff + c * vCfg.doorLift, VENT.z);
    ventDoorR.position.set(VENT.x + VENT.w * 0.25 + slide, VENT.y + vCfg.doorYOff + c * vCfg.doorLift, VENT.z);
    ventDoorL.rotation.z = c * vCfg.doorRotZ;
    ventDoorR.rotation.z = -c * vCfg.doorRotZ;
  }

  // ---- 8 Reused Scorch Decals ----
  const scCfg = cfg.scorch;
  const scorchGeo = new THREE.PlaneGeometry(scCfg.size, scCfg.size);
  createdGeos.push(scorchGeo);
  const scorches = [];
  let scorchCursor = 0;
  for (let i = 0; i < scCfg.count; i++) {
    const smat = new THREE.ShaderMaterial({
      uniforms: { uHeat: { value: 0 } },
      vertexShader: SCORCH_VERT,
      fragmentShader: SCORCH_FRAG,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: scCfg.polygonOffsetFactor,
      side: THREE.DoubleSide,
    });
    const smesh = new THREE.Mesh(scorchGeo, smat);
    smesh.visible = false;
    midGroup.add(smesh);
    scorches.push({ mesh: smesh, mat: smat, age: scCfg.initAge });
  }

  const _up = new THREE.Vector3(0, 0, 1);
  const _nrm = new THREE.Vector3();
  function addScorch(localPos, localNormal) {
    const sc = scorches[scorchCursor];
    scorchCursor = (scorchCursor + 1) & scCfg.mask;
    sc.age = 0;
    sc.mat.uniforms.uHeat.value = 1.0;
    sc.mesh.visible = true;
    if (localNormal) {
      _nrm.set(localNormal.x, localNormal.y, localNormal.z).normalize();
    } else {
      _nrm.set(0, 1, 0);
    }
    sc.mesh.position.set(
      localPos.x + _nrm.x * scCfg.normalOffset,
      localPos.y + _nrm.y * scCfg.normalOffset,
      localPos.z + _nrm.z * scCfg.normalOffset,
    );
    sc.mesh.quaternion.setFromUnitVectors(_up, _nrm);
  }

  // ---- Lightweight Scan-Outline Helper ----
  const snCfg = cfg.scan;
  const scanMat = new THREE.MeshBasicMaterial({
    color: cols.scan,
    wireframe: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const scanGeo = new THREE.BoxGeometry(snCfg.boxW, snCfg.boxH, snCfg.boxD);
  createdGeos.push(scanGeo);
  const scanMesh = new THREE.Mesh(scanGeo, scanMat);
  scanMesh.visible = false;
  group.add(scanMesh);

  function setScanFlash(active, t) {
    scanMesh.visible = !!active;
    if (active) {
      scanMat.opacity = snCfg.opacityBase + snCfg.opacityAmp * Math.abs(Math.sin(t * snCfg.freq));
    }
  }

  // ---- Ellipsoid Barrier Shell ----
  const bCfg = cfg.barrier;
  const barSegW = tierCfg.barrierSegW;
  const barSegH = tierCfg.barrierSegH;
  const barGeo = new THREE.SphereGeometry(1, barSegW, barSegH);
  createdGeos.push(barGeo);

  const ripplePos = [];
  const rippleTime = [];
  for (let i = 0; i < bCfg.rippleCount; i++) {
    ripplePos.push(new THREE.Vector3(0, 0, 0));
    rippleTime.push(bCfg.rippleInitTime);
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
  barMesh.renderOrder = bCfg.renderOrder;
  group.add(barMesh);

  let barrierCollapsed = false;
  let collapsing = false;
  let collapseElapsed = 0;

  const barrier = {
    mesh: barMesh,
    uniforms: barrierUniforms,
    addRipple(localPos) {
      const slot = rippleCursor;
      rippleCursor = (rippleCursor + 1) & bCfg.rippleMask;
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
      barrierUniforms.uCollapseT.value = down ? bCfg.collapseDownVal : -1;
      barMesh.visible = !down;
      ribMesh.visible = !down;
    },
    reset() {
      barrierCollapsed = false;
      collapsing = false;
      collapseElapsed = 0;
      barrierUniforms.uCollapseT.value = -1;
      barrierUniforms.uQuarterAlive.value.set(1, 1, 1, 1);
      for (let i = 0; i < bCfg.rippleCount; i++) rippleTime[i] = bCfg.rippleInitTime;
      barMesh.visible = true;
      ribMesh.visible = true;
    },
  };

  function setEmitter(i, alive) {
    if (i < 0 || i >= emCfg.count) return;
    emitterParts[i].alive = !!alive;
    const e = EMITTERS[i];
    _quat.identity();
    if (alive) {
      _pos.set(e.x, e.y + EMITTER_TOP * emCfg.coreYFrac, e.z);
      _scl.set(1, 1, 1);
    } else {
      _pos.set(e.x, e.y + emCfg.hiddenYOff, e.z);
      _scl.set(emCfg.hiddenScale, emCfg.hiddenScale, emCfg.hiddenScale);
    }
    _m4.compose(_pos, _quat, _scl);
    emCoreMesh.setMatrixAt(i, _m4);
    emCoreMesh.instanceMatrix.needsUpdate = true;
    barrier.setQuarter(i, alive);
  }

  function setFlakAlive(i, alive) {
    if (i < 0 || i >= flCfg.count) return;
    flakParts[i].alive = !!alive;
    const f = flCfg.defs[i];
    _quat.identity();
    if (alive) {
      _pos.set(f[0], f[1], f[2]);
      _scl.set(1, 1, 1);
    } else {
      _pos.set(f[0], f[1] + flCfg.hiddenYOff, f[2]);
      _scl.set(flCfg.hiddenScale, flCfg.hiddenScale, flCfg.hiddenScale);
    }
    _m4.compose(_pos, _quat, _scl);
    flakMesh.setMatrixAt(i, _m4);
    flakMesh.instanceMatrix.needsUpdate = true;
  }

  // Phase 5 falling pieces state
  const sp = cfg.split;
  const pieces = [
    { group: bowGroup, vel: new THREE.Vector3(), ang: new THREE.Vector3(sp.bowAng.x, sp.bowAng.y, sp.bowAng.z), splashed: false, basePos: new THREE.Vector3() },
    { group: midGroup, vel: new THREE.Vector3(), ang: new THREE.Vector3(sp.midAng.x, sp.midAng.y, sp.midAng.z), splashed: false, basePos: new THREE.Vector3() },
    { group: sternGroup, vel: new THREE.Vector3(), ang: new THREE.Vector3(sp.sternAng.x, sp.sternAng.y, sp.sternAng.z), splashed: false, basePos: new THREE.Vector3() },
  ];
  let isSplit = false;

  function split(carrierVel) {
    if (isSplit) return;
    isSplit = true;
    const vx = carrierVel ? carrierVel.x : 0;
    const vy = carrierVel ? carrierVel.y : 0;
    const vz = carrierVel ? carrierVel.z : 0;
    pieces[0].vel.set(vx + sp.bowVelOff.x, vy + sp.bowVelOff.y, vz + sp.bowVelOff.z);
    pieces[1].vel.set(vx + sp.midVelOff.x, vy + sp.midVelOff.y, vz + sp.midVelOff.z);
    pieces[2].vel.set(vx + sp.sternVelOff.x, vy + sp.sternVelOff.y, vz + sp.sternVelOff.z);
    for (let i = 0; i < pieces.length; i++) pieces[i].splashed = false;
  }

  function resetPieces() {
    isSplit = false;
    for (let i = 0; i < pieces.length; i++) {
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
    hangars: hg.offsets.map((o) => new THREE.Vector3(o.x, o.y, o.z)),
  };

  return {
    group,
    parts,
    barrier,
    calls: mergedCalls + cfg.stats.extraCalls,
    tris: Math.round(mergedTris + barSegW * barSegH * 2 + cfg.stats.extraTris),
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
    get collapsing() { return collapsing; },

    update(dt, t, camPos) {
      barrierUniforms.uTime.value = t;
      if (camPos) barrierUniforms.uCamPos.value.copy(camPos);

      if (collapsing) {
        collapseElapsed += dt;
        const p = Math.min(1, collapseElapsed / bCfg.collapseSec);
        barrierUniforms.uCollapseT.value = p;
        if (p >= 1) {
          collapsing = false;
          barrierCollapsed = true;
          barMesh.visible = false;
          ribMesh.visible = false;
        }
      }

      for (let i = 0; i < scCfg.count; i++) {
        const sc = scorches[i];
        if (!sc.mesh.visible) continue;
        if (sc.age < scCfg.coolSec) {
          sc.age += dt;
          sc.mat.uniforms.uHeat.value = Math.max(0, 1 - sc.age / scCfg.coolSec);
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
      for (let i = 0; i < scCfg.count; i++) scorches[i].mat.dispose();
    },
  };
}
