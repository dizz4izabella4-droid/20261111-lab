// Layer 2 (world - clouds): cumulus cloud field, seeded clusters, procedural 8-shape puff + normal atlas,
// zero-allocation Int16 insertion sort back-to-front per cluster, PC 256x256 cloud shadow mask,
// phone 6 km culling, and in-cloud white-out fog boost (x40 over 0.3 s) + rush SFX.

import { CONFIG, TIER } from './ocean_config.js';
import { SUN_DIR, CIRCLE_C } from './ocean_math.js';
import { STAGE_FOG_UNIFORM_DECL, STAGE_FOG_FRAG_CHUNK } from '../stage_fog.js';
import { applyPaintedPuffs, PAINTED_PUFFS } from './ocean_puff_paint.js';   // [2026-12-16] 描いた雲のかたまり（G45 の C）

function makeRng(seed) {
  let s = seed >>> 0;
  const mul = CONFIG.clouds.lcgMul;
  const add = CONFIG.clouds.lcgAdd;
  const div = CONFIG.clouds.lcgDiv;
  return () => {
    s = (s * mul + add) >>> 0;
    return (s >>> 8) / div;
  };
}

function playSfx(sfx, kind) {
  if (!sfx) return;
  if (typeof sfx === 'function') {
    sfx(kind);
  } else if (kind === 'cloud' && typeof sfx.whoosh === 'function') {
    sfx.whoosh(CONFIG.clouds.whooshVol);
  } else if (typeof sfx.beep === 'function') {
    sfx.beep(CONFIG.clouds.beepFreq, CONFIG.clouds.beepDur, CONFIG.clouds.beepVol);
  }
}

function makePuffAtlases(THREE, tierCfg) {
  const cfg = CONFIG.clouds;
  const w = tierCfg.cloudAtlasW;
  const h = tierCfg.cloudAtlasH;
  const cols = cfg.atlasCols;
  const rows = cfg.atlasRows;
  const cw = w / cols;
  const ch = h / rows;

  const colData = new Uint8Array(w * h * 4);
  const normData = new Uint8Array(w * h * 4);
  const rng = makeRng(cfg.atlasSeed);

  const lobes = [];
  for (let cell = 0; cell < cfg.atlasCells; cell++) {
    const list = [];
    const nLobes = cfg.lobeBaseCount + (cell % cfg.lobeMod);
    list.push({ cx: 0, cy: cfg.lobeCenterY, r: cfg.lobeCenterR });
    for (let k = 1; k < nLobes; k++) {
      const a = (k / (nLobes - 1)) * Math.PI * 2 + rng() * cfg.lobeAngJitter;
      const d = cfg.lobeDistMin + rng() * cfg.lobeDistRange;
      const r = cfg.lobeRadMin + rng() * cfg.lobeRadRange;
      list.push({ cx: Math.cos(a) * d, cy: Math.sin(a) * d * cfg.lobeYScale, r });
    }
    lobes.push(list);
  }

  for (let cell = 0; cell < cfg.atlasCells; cell++) {
    const cCol = cell % cols;
    const cRow = (cell / cols) | 0;
    const ox = cCol * cw;
    const oy = cRow * ch;
    const list = lobes[cell];

    for (let py = 0; py < ch; py++) {
      const ny = ((py + 0.5) / ch) * 2 - 1;
      for (let px = 0; px < cw; px++) {
        const nx = ((px + 0.5) / cw) * 2 - 1;
        let density = 0;
        let gx = 0, gy = 0, gz = 0;

        for (let k = 0; k < list.length; k++) {
          const lb = list[k];
          const dx = (nx - lb.cx) / lb.r;
          const dy = (ny - lb.cy) / lb.r;
          const r2 = dx * dx + dy * dy;
          if (r2 < 1.0) {
            const wgt = (1.0 - r2) * (1.0 - r2);
            density += wgt;
            const z = Math.sqrt(Math.max(0.01, 1.0 - r2));
            gx += dx * wgt;
            gy += dy * wgt;
            gz += z * wgt;
          }
        }

        const edge = 1.0 - Math.min(1.0, Math.hypot(nx, ny));
        const alpha = Math.max(0, Math.min(1, density * cfg.alphaGain * Math.min(1, edge * cfg.edgeFade)));

        const idx = ((oy + py) * w + (ox + px)) * 4;
        const lum = Math.round(cfg.lumBase + cfg.lumRange * Math.min(1, density));
        colData[idx] = lum;
        colData[idx + 1] = lum;
        colData[idx + 2] = Math.min(255, lum + cfg.lumBlueAdd);
        colData[idx + 3] = Math.round(alpha * 255);

        const len = Math.hypot(gx, gy, gz) || 1;
        normData[idx] = Math.round(((gx / len) * 0.5 + 0.5) * 255);
        normData[idx + 1] = Math.round(((-gy / len) * 0.5 + 0.5) * 255);
        normData[idx + 2] = Math.round(((gz / len) * 0.5 + 0.5) * 255);
        normData[idx + 3] = 255;
      }
    }
  }

  const colTex = new THREE.DataTexture(colData, w, h, THREE.RGBAFormat);
  colTex.colorSpace = THREE.SRGBColorSpace;
  colTex.magFilter = THREE.LinearFilter;
  colTex.minFilter = THREE.LinearMipmapLinearFilter;
  colTex.generateMipmaps = true;
  colTex.needsUpdate = true;

  const normTex = new THREE.DataTexture(normData, w, h, THREE.RGBAFormat);
  normTex.magFilter = THREE.LinearFilter;
  normTex.minFilter = THREE.LinearMipmapLinearFilter;
  normTex.generateMipmaps = true;
  normTex.needsUpdate = true;

  return { colTex, normTex, bytes: w * h * 4 * 2 };
}

function makeCloudShadowMask(THREE, clusters, centerX, centerZ, halfSpan) {
  const size = CONFIG.clouds.shadowMaskSize;
  const weight = CONFIG.clouds.shadowWeight;
  const data = new Uint8Array(size * size * 4);
  for (let py = 0; py < size; py++) {
    const wz = centerZ + ((py + 0.5) / size - 0.5) * 2 * halfSpan;
    for (let px = 0; px < size; px++) {
      const wx = centerX + ((px + 0.5) / size - 0.5) * 2 * halfSpan;
      let cov = 0;
      for (let i = 0; i < clusters.length; i++) {
        const c = clusters[i];
        const dx = (wx - c.x) / c.rx;
        const dz = (wz - c.z) / c.rz;
        const d2 = dx * dx + dz * dz;
        if (d2 < 1.0) {
          const v = (1.0 - d2) * (1.0 - d2);
          cov = Math.min(1.0, cov + v * weight);
        }
      }
      const b = Math.round(cov * 255);
      const idx = (py * size + px) * 4;
      data[idx] = b;
      data[idx + 1] = b;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return { tex, bytes: size * size * 4 };
}

const CLOUD_VERT = /* glsl */ `
attribute vec3 aCenter;
attribute vec4 aMeta; // x = size, y = cell(0..7), z = heightFrac(0..1), w = rotRad

uniform vec3 uCamRight;
uniform vec3 uCamUp;

varying vec2 vUv;
varying float vHeightFrac;
varying vec3 vWorldPos;
varying float vCamDist;
varying vec3 vStageWP;   // [2026-12-17] もやの計算（STAGE_FOG_FRAG_CHUNK）が読む。以前は頂点側に無く、ブラウザでシェーダーがつながらなかった

void main() {
  float sz = aMeta.x;
  float cell = floor(aMeta.y + 0.5);
  float cx = mod(cell, 4.0);
  float cy = floor(cell / 4.0);
  vUv = vec2((uv.x + cx) * 0.25, (uv.y + cy) * 0.5);
  vHeightFrac = aMeta.z;

  float c = cos(aMeta.w), s = sin(aMeta.w);
  vec2 lp = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * sz;
  vec3 wp = aCenter + uCamRight * lp.x + uCamUp * lp.y;

  vWorldPos = wp;
  vStageWP = wp;
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  vCamDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const CLOUD_FRAG = /* glsl */ `
uniform sampler2D uPuffTex;
uniform sampler2D uNormTex;
uniform vec3 uSunDir;
uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamFwd;
${STAGE_FOG_UNIFORM_DECL}

varying vec2 vUv;
varying float vHeightFrac;
varying vec3 vWorldPos;
varying float vCamDist;

void main() {
  vec4 tex = texture2D(uPuffTex, vUv);
  if (tex.a < 0.03) discard;

  // Reconstruct world-space puff normal from billboard normal map
  vec3 tn = texture2D(uNormTex, vUv).xyz * 2.0 - 1.0;
  vec3 N = normalize(uCamRight * tn.x + uCamUp * tn.y - uCamFwd * tn.z);

  float ndotl = max(dot(N, uSunDir), 0.0);
  float light = 0.55 + 0.45 * ndotl;

  // Base darkening (0.85 near cluster base) and warm sunlit top / cool underside tint
  float baseShade = mix(0.85, 1.0, smoothstep(0.0, 0.55, vHeightFrac));
  vec3 shadowTint = vec3(0.68, 0.78, 0.90);
  vec3 litTint = vec3(1.0, 0.985, 0.96);
  vec3 col = tex.rgb * mix(shadowTint, litTint, light) * baseShade;

  // Subtle forward-scattering silver lining near the sun
  vec3 viewDir = normalize(vWorldPos - uCamPos);
  float sunHalo = pow(max(dot(viewDir, uSunDir), 0.0), 8.0) * 0.22;
  col += vec3(1.0, 0.96, 0.88) * sunHalo;

  // Soft fade when camera flies right through a puff quad
  float nearFade = smoothstep(25.0, 120.0, vCamDist);
  float a = tex.a * 0.92 * nearFade;
  if (a < 0.01) discard;

  gl_FragColor = vec4(col, a);
  ${STAGE_FOG_FRAG_CHUNK}
}
`;

/**
 * Create the cumulus cloud field for the bright-ocean stage.
 * @param {object} THREE
 * @param {object} [opts] - { pc, fogU, seed }
 */
export function createOceanClouds(THREE, opts = {}) {
  const pc = opts.pc !== false;
  const tierCfg = pc ? TIER.pc : TIER.phone;
  const cfg = CONFIG.clouds;
  const fogCfg = CONFIG.fog;

  const clusterCount = tierCfg.cloudClusters;
  const totalPuffs = tierCfg.cloudPuffs;
  const maskHalfSpan = cfg.maskHalfSpan;
  const rng = makeRng(opts.seed || cfg.seed);

  const clusters = [];
  const basePuffs = Math.floor(totalPuffs / clusterCount);
  let rem = totalPuffs - basePuffs * clusterCount;

  for (let i = 0; i < clusterCount; i++) {
    const r = Math.sqrt(rng()) * cfg.clusterMaxR;
    const a = rng() * Math.PI * 2;
    const cx = CIRCLE_C.x + Math.cos(a) * r;
    const cz = CIRCLE_C.z + Math.sin(a) * r;
    const baseY = cfg.baseY;
    const topY = cfg.topYMin + cfg.topYRange * rng();
    const width = cfg.widthMin + cfg.widthRange * rng();
    const rx = width * (cfg.radiusScaleMin + cfg.radiusScaleRange * rng());
    const rz = width * (cfg.radiusScaleMin + cfg.radiusScaleRange * rng());
    const ry = (topY - baseY) * 0.5;
    const cy = baseY + ry;
    const count = basePuffs + (rem > 0 ? 1 : 0);
    if (rem > 0) rem--;

    const puffs = [];
    for (let j = 0; j < count; j++) {
      const hFrac = Math.pow(rng(), cfg.heightPow);
      const radialCap = Math.sqrt(Math.max(cfg.radialCapMin, 1.0 - hFrac * hFrac * cfg.radialCapSlope));
      const pa = rng() * Math.PI * 2;
      const pr = Math.sqrt(rng()) * radialCap;
      const px = cx + Math.cos(pa) * rx * pr;
      const pz = cz + Math.sin(pa) * rz * pr;
      const py = baseY + hFrac * (topY - baseY);
      const sz = tierCfg.cloudPuffMin + tierCfg.cloudPuffRange * rng();
      const cell = (rng() * cfg.atlasCells) | 0;
      const rot = (rng() - 0.5) * (PAINTED_PUFFS.on ? PAINTED_PUFFS.rotRange : cfg.rotRange);   // 描いた雲は少しだけ傾ける
      puffs.push({ x: px, y: py, z: pz, sz, cell, hFrac, rot });
    }
    puffs.sort((u, v) => u.y - v.y);

    clusters.push({
      id: i,
      x: cx,
      y: cy,
      z: cz,
      rx,
      ry,
      rz,
      baseY,
      topY,
      puffs,
    });
  }

  const { colTex, normTex, bytes: atlasBytes } = makePuffAtlases(THREE, tierCfg);
  applyPaintedPuffs(colTex, normTex, CONFIG.clouds);
  let cloudMask = null;
  let maskBytes = 0;
  if (tierCfg.cloudShadows) {
    const m = makeCloudShadowMask(THREE, clusters, CIRCLE_C.x, CIRCLE_C.z, maskHalfSpan);
    cloudMask = m.tex;
    maskBytes = m.bytes;
  }

  const baseGeo = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = baseGeo.index;
  geo.attributes.position = baseGeo.attributes.position;
  geo.attributes.uv = baseGeo.attributes.uv;

  const centers = new Float32Array(totalPuffs * 3);
  const metas = new Float32Array(totalPuffs * 4);
  const attrCenter = new THREE.InstancedBufferAttribute(centers, 3);
  const attrMeta = new THREE.InstancedBufferAttribute(metas, 4);
  attrCenter.setUsage(THREE.DynamicDrawUsage);
  attrMeta.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aCenter', attrCenter);
  geo.setAttribute('aMeta', attrMeta);
  geo.instanceCount = 0;

  const fogU = opts.fogU || {};
  const uniforms = {
    uPuffTex: { value: colTex },
    uNormTex: { value: normTex },
    uSunDir: { value: new THREE.Vector3(SUN_DIR.x, SUN_DIR.y, SUN_DIR.z) },
    uCamPos: { value: new THREE.Vector3(0, cfg.defaultCamY, 0) },
    uCamRight: { value: new THREE.Vector3(1, 0, 0) },
    uCamUp: { value: new THREE.Vector3(0, 1, 0) },
    uCamFwd: { value: new THREE.Vector3(0, 0, -1) },
    uStageFogColor: fogU.fogColor || { value: new THREE.Color(fogCfg.color) },
    uStageSunColor: fogU.sunColor || { value: new THREE.Color(CONFIG.sun.color) },
    uStageSunDir: fogU.sunDir || { value: new THREE.Vector3(SUN_DIR.x, SUN_DIR.y, SUN_DIR.z) },
    uStageFogDensity: fogU.density || { value: fogCfg.baseDensity },
    uStageFogFalloff: fogU.heightFalloff || { value: fogCfg.heightFalloff },
    uStageFogBaseY: fogU.baseY || { value: fogCfg.baseY },
    uStageFogInscatter: fogU.inscatter || { value: fogCfg.inscatter },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: CLOUD_VERT,
    fragmentShader: CLOUD_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'ocean_clouds';
  mesh.frustumCulled = false;
  mesh.renderOrder = cfg.renderOrder;

  const group = new THREE.Group();
  group.name = 'ocean_clouds_group';
  group.add(mesh);

  const order = new Int16Array(clusterCount);
  const distSq = new Float32Array(clusterCount);
  for (let i = 0; i < clusterCount; i++) order[i] = i;

  const _right = new THREE.Vector3();
  const _up = new THREE.Vector3();
  const _fwd = new THREE.Vector3();
  const _maskCenter = { x: CIRCLE_C.x, z: CIRCLE_C.z };

  let insideCloud = false;
  let whiteoutT = 0;
  let detailScale = 1.0;
  const phoneMaxDistSq = cfg.phoneMaxDist * cfg.phoneMaxDist;

  function sortAndPack(camPos) {
    const cx = camPos.x, cy = camPos.y, cz = camPos.z;
    for (let i = 0; i < clusterCount; i++) {
      const c = clusters[i];
      const dx = c.x - cx, dy = c.y - cy, dz = c.z - cz;
      distSq[i] = dx * dx + dy * dy + dz * dz;
    }
    for (let i = 1; i < clusterCount; i++) {
      const key = order[i];
      const kd = distSq[key];
      let j = i - 1;
      while (j >= 0 && distSq[order[j]] < kd) {
        order[j + 1] = order[j];
        j--;
      }
      order[j + 1] = key;
    }

    const maxAllowed = Math.max(1, Math.floor(totalPuffs * detailScale));
    let n = 0;
    for (let k = 0; k < clusterCount; k++) {
      const idx = order[k];
      if (!pc && distSq[idx] > phoneMaxDistSq) continue;
      const puffs = clusters[idx].puffs;
      for (let j = 0; j < puffs.length && n < maxAllowed; j++) {
        const pf = puffs[j];
        const i3 = n * 3;
        const i4 = n * 4;
        centers[i3] = pf.x;
        centers[i3 + 1] = pf.y;
        centers[i3 + 2] = pf.z;
        metas[i4] = pf.sz;
        metas[i4 + 1] = pf.cell;
        metas[i4 + 2] = pf.hFrac;
        metas[i4 + 3] = pf.rot;
        n++;
      }
    }

    geo.instanceCount = n;
    if (n > 0) {
      if (typeof attrCenter.clearUpdateRanges === 'function') {
        attrCenter.clearUpdateRanges();
        attrCenter.addUpdateRange(0, n * 3);
        attrMeta.clearUpdateRanges();
        attrMeta.addUpdateRange(0, n * 4);
      }
      attrCenter.needsUpdate = true;
      attrMeta.needsUpdate = true;
    }
  }

  sortAndPack(uniforms.uCamPos.value);

  return {
    group,
    mesh,
    cloudMask,
    maskCenter: _maskCenter,
    maskHalfSpan,
    clusters,
    calls: 1,
    tris: totalPuffs * 2,
    texBytes: atlasBytes + maskBytes,

    get insideCloud() { return insideCloud; },
    get fogMult() { return 1 + fogCfg.whiteoutMult * whiteoutT; },

    setDetailScale(factor) {
      detailScale = Math.max(cfg.detailScaleMin, Math.min(1, factor));
    },

    update(dt, cam, fogUniforms, baseDensity, sfx) {
      if (!cam) return;
      const camPos = cam.position || cam;
      uniforms.uCamPos.value.copy(camPos);
      if (cam.quaternion) {
        _right.set(1, 0, 0).applyQuaternion(cam.quaternion);
        _up.set(0, 1, 0).applyQuaternion(cam.quaternion);
        _fwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
        uniforms.uCamRight.value.copy(_right);
        uniforms.uCamUp.value.copy(_up);
        uniforms.uCamFwd.value.copy(_fwd);
      }

      sortAndPack(camPos);

      let hit = false;
      const cx = camPos.x, cy = camPos.y, cz = camPos.z;
      const scale = cfg.insideScale;
      for (let i = 0; i < clusterCount; i++) {
        const c = clusters[i];
        const dx = (cx - c.x) / (c.rx * scale);
        const dy = (cy - c.y) / (c.ry * scale);
        const dz = (cz - c.z) / (c.rz * scale);
        if (dx * dx + dy * dy + dz * dz < 1.0) {
          hit = true;
          break;
        }
      }

      if (hit && !insideCloud) {
        playSfx(sfx, 'cloud');
      }
      insideCloud = hit;

      const step = dt > 0 ? dt / fogCfg.whiteoutEaseSec : 1;
      if (hit) whiteoutT = Math.min(1, whiteoutT + step);
      else whiteoutT = Math.max(0, whiteoutT - step);

      if (fogUniforms && fogUniforms.density && baseDensity != null) {
        const s = whiteoutT * whiteoutT * (3 - 2 * whiteoutT);
        fogUniforms.density.value = baseDensity * (1 + fogCfg.whiteoutMult * s);
      }
    },

    dispose() {
      baseGeo.dispose();
      geo.dispose();
      mat.dispose();
      colTex.dispose();
      normTex.dispose();
      if (cloudMask) cloudMask.dispose();
    },
  };
}
