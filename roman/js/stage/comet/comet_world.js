// comet_world.js — Layer 2 (world) for COLD WAKE (stage id: comet).
// Static comet nucleus (union of 7 spheres + fbm3 displacement), procedural crust/ice/crack
// material, coma glow, ice chunks (RockField), SpaceDust, DustSheets, static nucleus Collider,
// and zone/fog computation. Knows nothing about phases, hostiles, or radio lines.

import { CONFIG, TIER } from './comet_config.js';
import { RockField, fbm3 } from '../stage_rocks.js';
import { SpaceDust, DustSheets } from '../stage_dust.js';
import { Collider } from '../stage_collide.js';

export const SPHERES = CONFIG.nucleus.spheres;

const _sunDefault = {
  x: CONFIG.sunDir[0],
  y: CONFIG.sunDir[1],
  z: CONFIG.sunDir[2],
};

const _tailDefault = {
  x: CONFIG.tailDir[0],
  y: CONFIG.tailDir[1],
  z: CONFIG.tailDir[2],
};

function clamp01(v) {
  return v < 0 ? 0 : (v > 1 ? 1 : v);
}

function lerpNum(a, b, t) {
  return a + (b - a) * t;
}

function lerpHex(c0, c1, t) {
  const shiftR = CONFIG.math.eight * 2;
  const shiftG = CONFIG.math.eight;
  const mask = (1 << CONFIG.math.eight) - 1;
  const r0 = (c0 >> shiftR) & mask;
  const g0 = (c0 >> shiftG) & mask;
  const b0 = c0 & mask;
  const r1 = (c1 >> shiftR) & mask;
  const g1 = (c1 >> shiftG) & mask;
  const b1 = c1 & mask;
  const r = Math.round(r0 + (r1 - r0) * t);
  const g = Math.round(g0 + (g1 - g0) * t);
  const b = Math.round(b0 + (b1 - b0) * t);
  return (r << shiftR) | (g << shiftG) | b;
}

/**
 * Evaluate the union-of-7-spheres ray hit along direction `dir` (x, y, z) from origin,
 * then add normal displacement `40 * fbm3(v / 300)`.
 * Writes into `out` ({ x, y, z } or THREE.Vector3) and optional `outNormal`.
 */
export function surfacePoint(dir, out, outNormal) {
  const dx0 = Array.isArray(dir) ? dir[0] : dir.x;
  const dy0 = Array.isArray(dir) ? dir[1] : dir.y;
  const dz0 = Array.isArray(dir) ? dir[2] : dir.z;
  const len = Math.hypot(dx0, dy0, dz0) || 1;
  const dx = dx0 / len;
  const dy = dy0 / len;
  const dz = dz0 / len;

  let maxT = 0;
  let bestCx = 0;
  let bestCy = 0;
  let bestCz = 0;

  for (let i = 0; i < SPHERES.length; i++) {
    const [cx, cy, cz, r] = SPHERES[i];
    const dc = dx * cx + dy * cy + dz * cz;
    const c2 = cx * cx + cy * cy + cz * cz;
    const disc = dc * dc - c2 + r * r;
    if (disc < 0) continue;
    const t = dc + Math.sqrt(disc);
    if (t > maxT) {
      maxT = t;
      bestCx = cx;
      bestCy = cy;
      bestCz = cz;
    }
  }

  const vx = dx * maxT;
  const vy = dy * maxT;
  const vz = dz * maxT;

  let nx = vx - bestCx;
  let ny = vy - bestCy;
  let nz = vz - bestCz;
  const nl = Math.hypot(nx, ny, nz);
  if (nl > CONFIG.math.eps) {
    nx /= nl;
    ny /= nl;
    nz /= nl;
  } else {
    nx = dx;
    ny = dy;
    nz = dz;
  }

  const invFreq = 1 / CONFIG.nucleus.dispFreq;
  const disp = CONFIG.nucleus.dispAmp * fbm3(vx * invFreq, vy * invFreq, vz * invFreq);
  const px = vx + nx * disp;
  const py = vy + ny * disp;
  const pz = vz + nz * disp;

  if (outNormal) {
    if (typeof outNormal.set === 'function') outNormal.set(nx, ny, nz);
    else { outNormal.x = nx; outNormal.y = ny; outNormal.z = nz; }
  }

  if (out) {
    if (typeof out.set === 'function') out.set(px, py, pz);
    else { out.x = px; out.y = py; out.z = pz; }
    return out;
  }
  return { x: px, y: py, z: pz };
}

/**
 * Determine zone ('outside' | 'coma' | 'tail') and linearly blended fog values
 * at stage-local position `p` per design §1 and §2. Zero per-frame allocation when `out` is passed.
 */
export function zoneAt(p, out, gold = false, tailDir = _tailDefault) {
  const px = p.x;
  const py = p.y;
  const pz = p.z;
  const tx = tailDir.x;
  const ty = tailDir.y;
  const tz = tailDir.z;

  const along = px * tx + py * ty + pz * tz;
  const sx = px - tx * along;
  const sy = py - ty * along;
  const sz = pz - tz * along;
  const side = Math.hypot(sx, sy, sz);
  const dist = Math.hypot(px, py, pz);

  const zCfg = CONFIG.zones;
  const tailSideLimit = zCfg.tailSideBase + zCfg.tailSideSlope * along;
  const inTail = along > zCfg.tailAlongMin && side < tailSideLimit;
  const inComa = dist < zCfg.comaRadius && !inTail;
  const zone = inTail ? 'tail' : (inComa ? 'coma' : 'outside');

  // Signed distances into coma and tail for continuous border blending within borderBlend
  const blendSpan = zCfg.borderBlend * 2;
  const dComa = zCfg.comaRadius - dist;
  const wComa = clamp01(0.5 + dComa / blendSpan);

  const dAlong = along - zCfg.tailAlongMin;
  const dSide = tailSideLimit - side;
  const dTail = dAlong < dSide ? dAlong : dSide;
  const wTail = clamp01(0.5 + dTail / blendSpan);

  const fOut = CONFIG.fog.outside;
  const fComa = CONFIG.fog.coma;
  const fTail = gold ? CONFIG.fog.tailGold : CONFIG.fog.tail;

  const baseNear = lerpNum(fOut.near, fComa.near, wComa);
  const baseFar = lerpNum(fOut.far, fComa.far, wComa);
  const baseCol = lerpHex(fOut.color, fComa.color, wComa);

  const near = lerpNum(baseNear, fTail.near, wTail);
  const far = lerpNum(baseFar, fTail.far, wTail);
  const color = lerpHex(baseCol, fTail.color, wTail);

  const res = out || { zone: 'outside', near: 0, far: 0, color: 0, inFog: false, along: 0, side: 0 };
  res.zone = zone;
  res.near = near;
  res.far = far;
  res.color = color;
  res.inFog = zone !== 'outside';
  res.along = along;
  res.side = side;
  return res;
}

function createNucleusGeometry(THREE, detail) {
  const geo = new THREE.IcosahedronGeometry(CONFIG.nucleus.baseRadius, detail);
  const pos = geo.attributes.position;
  const tmpP = { x: 0, y: 0, z: 0 };
  const tmpD = { x: 0, y: 0, z: 0 };

  for (let i = 0; i < pos.count; i++) {
    tmpD.x = pos.getX(i);
    tmpD.y = pos.getY(i);
    tmpD.z = pos.getZ(i);
    surfacePoint(tmpD, tmpP);
    pos.setXYZ(i, tmpP.x, tmpP.y, tmpP.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

const NUCLEUS_GLSL_HELPERS = /* glsl */ `
varying vec3 vCometPos;
varying vec3 vCometNrm;
uniform vec3 uSunDir;
uniform vec3 uCrustColor;
uniform vec3 uIceColor;
uniform vec3 uCrackColor;
uniform vec3 uRimColor;
uniform float uIceScale;
uniform float uIceThresh;
uniform float uIceBlend;
uniform float uCrustRough;
uniform float uIceRough;
uniform float uCrackScale;
uniform float uCrackWidth;
uniform float uCrackStrength;
uniform float uRimPower;
uniform float uRimStrength;

float cometHash3(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float cometNoise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = cometHash3(i + vec3(0.0, 0.0, 0.0));
  float n100 = cometHash3(i + vec3(1.0, 0.0, 0.0));
  float n010 = cometHash3(i + vec3(0.0, 1.0, 0.0));
  float n110 = cometHash3(i + vec3(1.0, 1.0, 0.0));
  float n001 = cometHash3(i + vec3(0.0, 0.0, 1.0));
  float n101 = cometHash3(i + vec3(1.0, 0.0, 1.0));
  float n011 = cometHash3(i + vec3(0.0, 1.0, 1.0));
  float n111 = cometHash3(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  float nxy0 = mix(nx00, nx10, f.y);
  float nxy1 = mix(nx01, nx11, f.y);
  return mix(nxy0, nxy1, f.z);
}

float cometCellEdge(vec3 x) {
  vec3 n = floor(x);
  vec3 f = fract(x);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int k = -1; k <= 1; k++) {
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec3 g = vec3(float(i), float(j), float(k));
        vec3 o = vec3(
          cometHash3(n + g),
          cometHash3(n + g + vec3(13.7, 7.1, 3.3)),
          cometHash3(n + g + vec3(5.2, 19.4, 11.9))
        );
        vec3 r = g + o - f;
        float d = dot(r, r);
        if (d < d1) {
          d2 = d1;
          d1 = d;
        } else if (d < d2) {
          d2 = d;
        }
      }
    }
  }
  return sqrt(d2) - sqrt(d1);
}
`;

function createNucleusMaterial(THREE, sunVec) {
  const nCfg = CONFIG.nucleus;
  const mat = new THREE.MeshStandardMaterial({
    color: nCfg.crustColor,
    roughness: nCfg.crustRoughness,
    metalness: nCfg.metalness,
  });

  const uniforms = {
    uSunDir: { value: sunVec.clone() },
    uCrustColor: { value: new THREE.Color(nCfg.crustColor) },
    uIceColor: { value: new THREE.Color(nCfg.iceColor) },
    uCrackColor: { value: new THREE.Color(nCfg.crackColor) },
    uRimColor: { value: new THREE.Color(nCfg.rimColor) },
    uIceScale: { value: nCfg.iceNoiseScale },
    uIceThresh: { value: nCfg.iceNoiseThreshold },
    uIceBlend: { value: nCfg.iceBlendWidth },
    uCrustRough: { value: nCfg.crustRoughness },
    uIceRough: { value: nCfg.iceRoughness },
    uCrackScale: { value: nCfg.crackScale },
    uCrackWidth: { value: nCfg.crackWidth },
    uCrackStrength: { value: nCfg.crackStrength },
    uRimPower: { value: nCfg.rimPower },
    uRimStrength: { value: nCfg.rimStrength },
  };

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCometPos;
        varying vec3 vCometNrm;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vCometPos = position;
        vCometNrm = normal;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        ${NUCLEUS_GLSL_HELPERS}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float _nIce = cometNoise3(vCometPos / uIceScale) * 0.65 + cometNoise3(vCometPos / (uIceScale * 0.45)) * 0.35;
        float _sunFace = step(0.0, dot(normalize(vCometNrm), uSunDir));
        float _iceMask = smoothstep(uIceThresh, uIceThresh + uIceBlend, _nIce) * _sunFace;
        float _cell = cometCellEdge(vCometPos / uCrackScale);
        float _crack = (1.0 - smoothstep(0.0, uCrackWidth, _cell)) * uCrackStrength;
        vec3 _baseCol = mix(uCrustColor, uCrackColor, _crack);
        diffuseColor.rgb = mix(_baseCol, uIceColor, _iceMask);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(uCrustRough, uIceRough, _iceMask);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 _nView = normalize(vNormal);
        vec3 _vDir = normalize(vViewPosition);
        float _fres = pow(1.0 - max(dot(_nView, _vDir), 0.0), uRimPower);
        totalEmissiveRadiance += uRimColor * _fres * uRimStrength;`,
      );
  };
  mat.customProgramCacheKey = () => 'comet_nucleus_v1';
  mat.userData.uniforms = uniforms;
  return mat;
}

function createComaGlow(THREE) {
  const nCfg = CONFIG.nucleus;
  const geo = new THREE.SphereGeometry(
    nCfg.comaGlowRadius,
    nCfg.comaGlowDetail,
    nCfg.comaGlowDetail,
  );
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(nCfg.comaGlowColor) },
      uOpacity: { value: nCfg.comaGlowOpacity },
      uPower: { value: nCfg.rimPower },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNrm;
      varying vec3 vView;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNrm = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uPower;
      varying vec3 vNrm;
      varying vec3 vView;
      void main() {
        // [2026-12-14] 縁だけ光る式だと外から見て輪郭のくっきりした半透明の球に見えた。中心ほど濃く縁で0に消える柔らかい光にする
        float facing = clamp(abs(dot(normalize(vNrm), normalize(vView))), 0.0, 1.0);
        float glow = pow(facing, uPower) * 0.6;
        gl_FragColor = vec4(uColor * glow, glow * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'comet_coma_glow';
  mesh.renderOrder = 1;
  return { mesh, geo, mat };
}

function isOutsideNucleus(x, y, z, margin) {
  for (let i = 0; i < SPHERES.length; i++) {
    const [cx, cy, cz, r] = SPHERES[i];
    const dx = x - cx;
    const dy = y - cy;
    const dz = z - cz;
    const lim = r + margin;
    if (dx * dx + dy * dy + dz * dz < lim * lim) return false;
  }
  return true;
}

/**
 * Build the static comet world (nucleus, coma glow, ice chunks, dust, colliders).
 */
export function buildWorld(THREE, tier = TIER.pc, sunDirOverride = null) {
  const tCfg = tier || TIER.pc;
  const group = new THREE.Group();
  group.name = 'comet_world';

  const sunDir = new THREE.Vector3(
    sunDirOverride ? sunDirOverride.x : _sunDefault.x,
    sunDirOverride ? sunDirOverride.y : _sunDefault.y,
    sunDirOverride ? sunDirOverride.z : _sunDefault.z,
  ).normalize();
  const tailDir = sunDir.clone().negate();

  // 3a & 3b & 3c: Nucleus mesh (1 draw call)
  const nucleusGeo = createNucleusGeometry(THREE, tCfg.nucleusDetail);
  const nucleusMat = createNucleusMaterial(THREE, sunDir);
  const mesh = new THREE.Mesh(nucleusGeo, nucleusMat);
  mesh.name = 'comet_nucleus';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  group.add(mesh);

  // Coma glow shell (PC only -> nucleus draw calls: 2 PC / 1 phone)
  let comaGlow = null;
  if (tCfg.comaGlow) {
    comaGlow = createComaGlow(THREE);
    group.add(comaGlow.mesh);
  }

  // 3a: Static nucleus colliders (7 spheres via Collider capsules with a = b)
  const colliders = new Collider(THREE);
  const cTmp = new THREE.Vector3();
  for (let i = 0; i < SPHERES.length; i++) {
    const [cx, cy, cz, r] = SPHERES[i];
    cTmp.set(cx, cy, cz);
    colliders.addCapsule(cTmp, cTmp, r, null);
  }

  // 3d: Ice chunks (RockField, ice kind, seeded 8801, within 2500 m, outside spheres + 40 m)
  const cCfg = CONFIG.chunks;
  const chunks = new RockField(THREE, {
    pc: tCfg.pc,
    maxRocks: tCfg.chunkCount,
    poolSize: tCfg.chunkPool,
    seed: cCfg.seed,
    color: cCfg.color,
  });

  let rngState = cCfg.seed >>> 0;
  const rand = () => {
    rngState = (rngState * CONFIG.math.lcgMul + CONFIG.math.lcgAdd) >>> 0;
    return (rngState >>> CONFIG.math.lcgShift) / CONFIG.math.lcgDiv;
  };

  const pTmp = new THREE.Vector3();
  const rSpan = cCfg.maxRadius - cCfg.minRadius;
  for (let i = 0; i < tCfg.chunkCount; i++) {
    let placed = false;
    for (let k = 0; k < cCfg.placeRetries; k++) {
      // Uniform direction + cube-root radial distribution within maxDist
      let dx = rand() * 2 - 1;
      let dy = rand() * 2 - 1;
      let dz = rand() * 2 - 1;
      const dl = Math.hypot(dx, dy, dz);
      if (dl < CONFIG.math.smallEps) continue;
      dx /= dl;
      dy /= dl;
      dz /= dl;
      const dist = cCfg.maxDist * Math.cbrt(rand());
      const px = dx * dist;
      const py = dy * dist;
      const pz = dz * dist;
      const rad = cCfg.minRadius + rand() * rSpan;
      if (isOutsideNucleus(px, py, pz, cCfg.surfaceMargin + rad)) {
        pTmp.set(px, py, pz);
        chunks.add(pTmp, rad, cCfg.kindIce);
        placed = true;
        break;
      }
    }
    if (!placed) {
      // Fallback placement near outer shell
      const ang = (i / Math.max(1, tCfg.chunkCount)) * CONFIG.math.fullCircleRad;
      const rad = cCfg.minRadius + rand() * rSpan;
      pTmp.set(
        Math.cos(ang) * cCfg.maxDist,
        (rand() - 0.5) * cCfg.maxDist,
        Math.sin(ang) * cCfg.maxDist,
      );
      if (pTmp.length() > cCfg.maxDist) pTmp.setLength(cCfg.maxDist);
      chunks.add(pTmp, rad, cCfg.kindIce);
    }
  }
  chunks.update(0, pTmp.set(0, 0, 0));
  group.add(chunks.group);

  // 3d: SpaceDust and DustSheets (visible only inside coma and tail)
  const dCfg = CONFIG.dust;
  const dust = new SpaceDust(THREE, {
    pc: tCfg.pc,
    max: tCfg.dustCount,
    box: dCfg.box,
    drift: dCfg.drift,
    size: dCfg.size,
    color: dCfg.color,
    seed: dCfg.seed,
  });
  const dustSheets = new DustSheets(THREE, {
    pc: tCfg.pc,
    count: tCfg.dustSheets,
    opacity: dCfg.sheetOpacity,
    size: dCfg.sheetSize,
    spread: dCfg.sheetSpread,
    color: dCfg.sheetColor,
  });
  dust.mesh.visible = false;
  dustSheets.group.visible = false;
  group.add(dust.mesh);
  group.add(dustSheets.group);

  // Preallocated scratch for zero-allocation update & chunk helpers
  const _colTmp = new THREE.Color();
  const _velTmp = new THREE.Vector3();
  let _goldMode = false;

  // Per-chunk jet carry velocity (zero allocation)
  const _chunkCarryVel = new Float32Array(tCfg.chunkCount * CONFIG.math.three);

  function setGold(on) {
    _goldMode = !!on;
    const dustHex = _goldMode ? dCfg.goldColor : dCfg.color;
    const sheetHex = _goldMode ? dCfg.sheetGoldColor : dCfg.sheetColor;
    if (dust.mat && dust.mat.uniforms && dust.mat.uniforms.uColor) {
      dust.mat.uniforms.uColor.value.setHex(dustHex);
    }
    if (dustSheets._sheets) {
      for (let i = 0; i < dustSheets._sheets.length; i++) {
        dustSheets._sheets[i].mat.uniforms.uColor.value.setHex(sheetHex);
      }
    }
    if (comaGlow) {
      comaGlow.mat.uniforms.uColor.value.setHex(
        _goldMode ? CONFIG.nucleus.comaGlowGoldColor : CONFIG.nucleus.comaGlowColor,
      );
    }
  }

  function update(dt, localCam, zoneInfo) {
    const inFog = zoneInfo ? zoneInfo.inFog : true;
    dust.mesh.visible = inFog;
    dustSheets.group.visible = inFog;
    if (inFog && localCam) {
      dust.update(dt, localCam, sunDir);
      dustSheets.update(dt, localCam);
      if (zoneInfo && dustSheets._sheets) {
        _colTmp.setHex(zoneInfo.color);
        for (let i = 0; i < dustSheets._sheets.length; i++) {
          dustSheets._sheets[i].mat.uniforms.uColor.value.copy(_colTmp);
        }
      }
    }
    chunks.update(dt, localCam ? localCam.position : null);
  }

  /**
   * Carry ice chunks inside any active jet cone outward at 60 m/s (design §3).
   */
  function carryChunksInJets(dt, jets) {
    if (!jets || dt <= 0 || !chunks._rocks) return;
    const rocks = chunks._rocks;
    const len = chunks._rockLen;
    const carrySpd = cCfg.jetCarrySpeed;
    const stride = CONFIG.math.three;
    let moved = false;

    for (let i = 0; i < len; i++) {
      const r = rocks[i];
      const o = i * stride;
      if (!r.alive) {
        _chunkCarryVel[o] = 0;
        _chunkCarryVel[o + 1] = 0;
        _chunkCarryVel[o + 2] = 0;
        continue;
      }
      jets.pushAt(r.pos, _velTmp);
      const mag = _velTmp.length();
      if (mag > CONFIG.math.smallEps) {
        const inv = carrySpd / mag;
        const vx = _velTmp.x * inv;
        const vy = _velTmp.y * inv;
        const vz = _velTmp.z * inv;
        r.pos.x += vx * dt;
        r.pos.y += vy * dt;
        r.pos.z += vz * dt;
        _chunkCarryVel[o] = vx;
        _chunkCarryVel[o + 1] = vy;
        _chunkCarryVel[o + 2] = vz;
        moved = true;
      } else {
        _chunkCarryVel[o] = 0;
        _chunkCarryVel[o + 1] = 0;
        _chunkCarryVel[o + 2] = 0;
      }
    }
    if (moved) chunks._dirty = true;
  }

  /**
   * Split big ice chunks (radius > 35) intersected by a thick beam (design §3).
   * Returns number of big chunks broken.
   */
  function splitBigChunkBeam(P, D, L, R) {
    if (!chunks._rocks) return 0;
    const rocks = chunks._rocks;
    const len = chunks._rockLen;
    const beamR = R || cCfg.defaultBeamR;
    let broken = 0;

    for (let i = 0; i < len; i++) {
      const r = rocks[i];
      if (!r.alive || r.radius <= cCfg.bigRadius) continue;
      const dx = r.pos.x - P.x;
      const dy = r.pos.y - P.y;
      const dz = r.pos.z - P.z;
      const s = dx * D.x + dy * D.y + dz * D.z;
      if (s < -r.radius || s > L + r.radius) continue;
      const cs = s < 0 ? 0 : (s > L ? L : s);
      const px = P.x + D.x * cs - r.pos.x;
      const py = P.y + D.y * cs - r.pos.y;
      const pz = P.z + D.z * cs - r.pos.z;
      const rr = r.radius + beamR;
      if (px * px + py * py + pz * pz <= rr * rr) {
        if (chunks.breakAt(i, cCfg.breakPower) > 0) broken++;
      }
    }
    return broken;
  }

  /**
   * Find closest standable big ice chunk surface within `maxD` of `p` (design §8).
   */
  function nearestChunkSurface(p, maxD, out) {
    if (!chunks._rocks) return false;
    const rocks = chunks._rocks;
    const len = chunks._rockLen;
    const stride = CONFIG.math.three;
    let found = false;
    let bestD = maxD;
    let bestIdx = -1;

    for (let i = 0; i < len; i++) {
      const r = rocks[i];
      if (!r.alive || r.radius <= cCfg.bigRadius) continue;
      const dx = p.x - r.pos.x;
      const dy = p.y - r.pos.y;
      const dz = p.z - r.pos.z;
      const d = Math.hypot(dx, dy, dz);
      const sd = d - r.radius;
      if (sd <= bestD && sd >= -r.radius) {
        bestD = sd;
        bestIdx = i;
        found = true;
      }
    }

    if (found && bestIdx >= 0 && out) {
      const r = rocks[bestIdx];
      const dx = p.x - r.pos.x;
      const dy = p.y - r.pos.y;
      const dz = p.z - r.pos.z;
      const d = Math.hypot(dx, dy, dz) || 1;
      const nx = dx / d;
      const ny = dy / d;
      const nz = dz / d;
      out.dist = bestD;
      if (out.point) out.point.set(r.pos.x + nx * r.radius, r.pos.y + ny * r.radius, r.pos.z + nz * r.radius);
      if (out.normal) out.normal.set(nx, ny, nz);
      const o = bestIdx * stride;
      if (out.vel) out.vel.set(_chunkCarryVel[o], _chunkCarryVel[o + 1], _chunkCarryVel[o + 2]);
    }
    return found;
  }

  function dispose() {
    nucleusGeo.dispose();
    nucleusMat.dispose();
    if (comaGlow) {
      comaGlow.geo.dispose();
      comaGlow.mat.dispose();
    }
    chunks.dispose();
    dust.dispose();
    dustSheets.dispose();
    colliders.dispose();
  }

  return {
    group,
    mesh,
    comaGlow,
    spheres: SPHERES,
    chunks,
    dust,
    dustSheets,
    colliders,
    sunDir,
    tailDir,
    zoneAt: (p, out, gold = _goldMode) => zoneAt(p, out, gold, tailDir),
    setGold,
    update,
    carryChunksInJets,
    splitBigChunkBeam,
    nearestChunkSurface,
    dispose,
  };
}
