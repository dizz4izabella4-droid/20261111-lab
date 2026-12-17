// Layer 2 (world - sea): screen-space projected grid onto y = 0,
// Gerstner wave normals + scrolling detail normal map, analytic sky reflection,
// Fresnel, sun glitter, whitecaps, PC cloud shadows, and Phase 5 Earth curvature drop.
// Zero per-frame allocations.

import { CONFIG, TIER } from './ocean_config.js';
import { SUN_DIR, CIRCLE_C } from './ocean_math.js';
import { STAGE_FOG_UNIFORM_DECL, STAGE_FOG_FRAG_CHUNK } from '../stage_fog.js';
import { loadImage } from '../stage_tex.js';

// [2026-12-17] G47 C2（tools/g47/bake_sea.py で焼いた画像と、その平均色）
export const FAR_FILE = 'g47_sea_far.webp';
export const FAR_MEAN = [0.3174, 0.5578, 0.8542];

function makeDetailNormalTex(THREE, tierCfg) {
  const size = tierCfg.seaDetailSize;
  const data = new Uint8Array(size * size * 4);
  const tau = Math.PI * 2;
  const hField = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = (y / size) * tau;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * tau;
      const h =
        Math.sin(u * 3 + v * 2) * 0.35 +
        Math.sin(u * 5 - v * 4 + 1.3) * 0.25 +
        Math.cos(u * 9 + v * 7 + 0.7) * 0.18 +
        Math.sin(u * 14 - v * 11 + 2.1) * 0.12 +
        Math.cos(u * 21 + v * 17 + 0.4) * 0.10;
      hField[y * size + x] = h;
    }
  }
  const mask = size - 1;
  const strength = CONFIG.sea.detailStrength;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1) & mask;
    const yp = (y + 1) & mask;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1) & mask;
      const xp = (x + 1) & mask;
      const dx = (hField[y * size + xp] - hField[y * size + xm]) * strength;
      const dy = (hField[yp * size + x] - hField[ym * size + x]) * strength;
      let nx = -dx, ny = -dy, nz = 1.0;
      const inv = 1.0 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;
      const i4 = (y * size + x) * 4;
      data[i4] = Math.max(0, Math.min(255, Math.round((nx * 0.5 + 0.5) * 255)));
      data[i4 + 1] = Math.max(0, Math.min(255, Math.round((ny * 0.5 + 0.5) * 255)));
      data[i4 + 2] = Math.max(0, Math.min(255, Math.round((nz * 0.5 + 0.5) * 255)));
      data[i4 + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return { tex, bytes: size * size * 4 };
}

function makeDummyCloudMask(THREE) {
  const data = new Uint8Array([0, 0, 0, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

const SEA_VERT = /* glsl */ `
uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamFwd;
uniform float uTanHalfFov;
uniform float uAspect;
uniform float uMaxDist;

varying vec3 vWorldPos;
varying float vDist;
varying vec3 vStageWP;   // [2026-12-17] もやの計算（STAGE_FOG_FRAG_CHUNK）が読む。以前は頂点側で書いていなかった

void main() {
  // position.xy is grid NDC in [-1, 1] with slight overscan so edges stay covered
  vec2 ndc = position.xy * 1.08;
  vec3 rd = normalize(
    uCamFwd +
    uCamRight * (ndc.x * uTanHalfFov * uAspect) +
    uCamUp * (ndc.y * uTanHalfFov)
  );

  vec3 wp;
  float camH = max(10.0, uCamPos.y);
  if (rd.y < -0.001) {
    float t = min(uMaxDist, camH / (-rd.y));
    wp = vec3(uCamPos.x + rd.x * t, 0.0, uCamPos.z + rd.z * t);
  } else {
    vec2 hdir = rd.xz;
    float hl = length(hdir);
    hdir = hl > 1e-4 ? (hdir / hl) : normalize(vec2(uCamFwd.x, uCamFwd.z) + vec2(1e-4, 0.0));
    wp = vec3(uCamPos.x + hdir.x * uMaxDist, 0.0, uCamPos.z + hdir.y * uMaxDist);
  }

  vec2 dXZ = wp.xz - uCamPos.xz;
  float dist = length(dXZ);
  if (dist > uMaxDist) {
    dXZ *= (uMaxDist / dist);
    wp.xz = uCamPos.xz + dXZ;
    dist = uMaxDist;
  }

  // Earth curvature drop so horizon falls away during Phase 5 climb
  wp.y = -(dist * dist) / (2.0 * ${CONFIG.sea.earthRadius.toFixed(1)});

  vWorldPos = wp;
  vStageWP = wp;
  vDist = dist;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

function buildSeaFrag(fourWaves) {
  return /* glsl */ `
uniform float uTime;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform float uAltKm;
uniform sampler2D uDetailNorm;
uniform sampler2D uCloudMask;
uniform vec2 uMaskCenter;
uniform float uMaskHalfSpan;
uniform float uHasCloudMask;
uniform sampler2D uFarTex;   // [2026-12-17] G47 C2 遠い海の色ムラ
uniform vec3 uFarMean;
uniform float uHasFar;
${STAGE_FOG_UNIFORM_DECL}

varying vec3 vWorldPos;
varying float vDist;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

vec3 evalSkyReflection(vec3 rd) {
  float h = clamp(rd.y, 0.0, 1.0);
  float altDark = smoothstep(6.0, 15.0, uAltKm);
  vec3 zen = mix(uSkyZenith, vec3(0.02, 0.03, 0.07), altDark);
  vec3 col = mix(uSkyHorizon, zen, pow(h, 0.55));
  float sd = max(dot(rd, uSunDir), 0.0);
  col += uSunColor * (pow(sd, 12.0) * 0.28 + pow(sd, 160.0) * 1.1);
  return col;
}

void main() {
  vec2 p = vWorldPos.xz;
  float distFade = 1.0 - smoothstep(4000.0, 26000.0, vDist);

  // Sum of Gerstner wave slopes (wavelengths 60, 31, 17, 9 m on PC; 60, 17 m on phone)
  vec2 slope = vec2(0.0);
  {
    vec2 d0 = normalize(vec2(0.82, 0.57));
    float k0 = 6.2831853 / 60.0;
    float ph0 = dot(p, d0) * k0 - uTime * 1.45;
    slope += d0 * (cos(ph0) * 0.065);

    vec2 d2 = normalize(vec2(0.35, -0.94));
    float k2 = 6.2831853 / 17.0;
    float ph2 = dot(p, d2) * k2 - uTime * 2.40;
    slope += d2 * (cos(ph2) * 0.048);
  }
${fourWaves ? `
  {
    vec2 d1 = normalize(vec2(-0.62, 0.78));
    float k1 = 6.2831853 / 31.0;
    float ph1 = dot(p, d1) * k1 - uTime * 1.92;
    slope += d1 * (cos(ph1) * 0.055);

    vec2 d3 = normalize(vec2(-0.91, -0.41));
    float k3 = 6.2831853 / 9.0;
    float ph3 = dot(p, d3) * k3 - uTime * 3.25;
    slope += d3 * (cos(ph3) * 0.036);
  }
` : ''}

  // Scrolling detail normal texture
  vec2 n1 = texture2D(uDetailNorm, p * 0.011 + vec2(uTime * 0.035, uTime * 0.022)).xy * 2.0 - 1.0;
  vec2 n2 = texture2D(uDetailNorm, p * 0.029 - vec2(uTime * 0.048, -uTime * 0.031)).xy * 2.0 - 1.0;
  slope += (n1 * 0.09 + n2 * 0.06) * (0.25 + 0.75 * distFade);

  vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
  vec3 V = normalize(vWorldPos - uCamPos); // camera -> surface
  vec3 R = reflect(V, N);
  R.y = max(R.y, 0.01);

  float ndotv = max(dot(N, -V), 0.0);
  float fresnel = 0.02 + 0.98 * pow(1.0 - ndotv, 5.0);

  // Sun glint factor for deep blue (#0E3F6E) -> turquoise (#2E8FB4) water body
  float sunGlint = clamp(pow(max(dot(R, uSunDir), 0.0), 6.0) * 0.85 + 0.15 * max(dot(N, uSunDir), 0.0), 0.0, 1.0);
  vec3 deepBlue = vec3(0.055, 0.247, 0.431);
  vec3 turquoise = vec3(0.180, 0.561, 0.706);
  vec3 waterCol = mix(deepBlue, turquoise, sunGlint);
  // [2026-12-17] G47 C2：遠くの海面に大きな色ムラ（3 km と 11 km の2枚を重ねて繰り返しを隠す）。近くは薄く。
  if (uHasFar > 0.5) {
    vec3 fa = texture2D(uFarTex, p * (1.0 / 3000.0) + vec2(uTime * 0.0004, 0.0)).rgb;
    vec3 fb = texture2D(uFarTex, vec2(p.y, -p.x) * (1.0 / 11000.0) + 0.37).rgb;
    vec3 fr = (fa * 0.6 + fb * 0.4) / uFarMean;
    float fl = dot(fr, vec3(0.2126, 0.7152, 0.0722));
    fr = mix(vec3(fl), fr, 0.5);
    float fk = (0.2 + 0.45 * smoothstep(800.0, 7000.0, vDist)) * uHasFar;
    waterCol *= mix(vec3(1.0), fr, fk);
  }

  vec3 skyRefl = evalSkyReflection(R);
  vec3 col = mix(waterCol, skyRefl, clamp(fresnel * 0.92, 0.0, 0.96));

  // Broad sun glitter path
  float glitter = pow(max(dot(R, uSunDir), 0.0), 400.0) * 30.0 * (0.35 + 0.65 * distFade);
  col += uSunColor * min(glitter, 4.5);

  // Whitecaps from animated wave-crest noise (> 0.92 -> white * 0.3)
  float capNoise = vnoise(p * 0.045 + vec2(uTime * 0.45, -uTime * 0.28)) * 0.65
                 + vnoise(p * 0.13 - vec2(uTime * 0.65, uTime * 0.52)) * 0.35;
  float whitecap = smoothstep(0.92, 0.98, capNoise) * (0.2 + 0.8 * distFade);
  col += vec3(0.30) * whitecap;

  // PC cloud shadows projected onto sea
  if (uHasCloudMask > 0.5) {
    vec2 shadowXZ = p - (uSunDir.xz / max(0.15, uSunDir.y)) * 1300.0;
    vec2 maskUv = (shadowXZ - uMaskCenter) / (2.0 * uMaskHalfSpan) + 0.5;
    if (maskUv.x >= 0.0 && maskUv.x <= 1.0 && maskUv.y >= 0.0 && maskUv.y <= 1.0) {
      float cm = texture2D(uCloudMask, maskUv).r;
      col *= (1.0 - 0.35 * cm);
    }
  }

  // [2026-12-17] 以前は gl_ で始まる名前の一時変数を使っていて、ブラウザでは海面のシェーダーが通らなかった（gl_ は予約語）。
  gl_FragColor = vec4(col, 1.0);
  ${STAGE_FOG_FRAG_CHUNK}
}
`;
}

/**
 * Create the bright-ocean projected-grid sea mesh.
 * @param {object} THREE
 * @param {object} [opts] - { pc, fogU, cloudMask, maskCenter, maskHalfSpan }
 */
export function createOceanSea(THREE, opts = {}) {
  const pc = opts.pc !== false;
  const tierCfg = pc ? TIER.pc : TIER.phone;
  const segX = tierCfg.seaSegX;
  const segY = tierCfg.seaSegY;
  const geo = new THREE.PlaneGeometry(2, 2, segX, segY);
  const tris = segX * segY * 2;

  const { tex: detailNorm, bytes: detailBytes } = makeDetailNormalTex(THREE, tierCfg);
  const dummyMask = makeDummyCloudMask(THREE);

  const fogU = opts.fogU || {};
  const seaCfg = CONFIG.sea;
  const fogCfg = CONFIG.fog;
  const skyCfg = CONFIG.sky;

  const uniforms = {
    uTime: { value: 0 },
    uCamPos: { value: new THREE.Vector3(0, seaCfg.defaultCamY, 0) },
    uCamRight: { value: new THREE.Vector3(1, 0, 0) },
    uCamUp: { value: new THREE.Vector3(0, 1, 0) },
    uCamFwd: { value: new THREE.Vector3(0, 0, -1) },
    uTanHalfFov: { value: Math.tan((seaCfg.defaultFov * Math.PI) / 360) },
    uAspect: { value: seaCfg.defaultAspect },
    uMaxDist: { value: seaCfg.maxDistLow },
    uSunDir: { value: new THREE.Vector3(SUN_DIR.x, SUN_DIR.y, SUN_DIR.z) },
    uSunColor: { value: new THREE.Color(CONFIG.sun.color) },
    uSkyZenith: { value: new THREE.Color(skyCfg.zenith) },
    uSkyHorizon: { value: new THREE.Color(skyCfg.horizon) },
    uAltKm: { value: seaCfg.defaultAltKm },
    uDetailNorm: { value: detailNorm },
    uCloudMask: { value: (pc && opts.cloudMask) ? opts.cloudMask : dummyMask },
    uMaskCenter: { value: new THREE.Vector2(opts.maskCenter ? opts.maskCenter.x : CIRCLE_C.x, opts.maskCenter ? opts.maskCenter.z : CIRCLE_C.z) },
    uMaskHalfSpan: { value: opts.maskHalfSpan || seaCfg.maskHalfSpanDefault },
    uHasCloudMask: { value: (pc && opts.cloudMask) ? 1.0 : 0.0 },
    uFarTex: { value: dummyMask },
    uFarMean: { value: new THREE.Vector3(FAR_MEAN[0], FAR_MEAN[1], FAR_MEAN[2]) },
    uHasFar: { value: 0.0 },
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
    vertexShader: SEA_VERT,
    fragmentShader: buildSeaFrag(tierCfg.seaFourWaves),
    depthWrite: true,
    depthTest: true,
    side: THREE.DoubleSide,
    fog: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'ocean_sea';
  mesh.frustumCulled = false;
  mesh.renderOrder = seaCfg.renderOrder;

  // [2026-12-17] G47 C2 の色ムラ。届くまでは今まで通りの海（uHasFar=0）。PC 512px・スマホ 256px。
  let farTex = null;
  const farReady = loadImage(THREE, 'ocean', FAR_FILE, pc).then(({ tex }) => {
    if (!tex) return false;
    tex.colorSpace = THREE.NoColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    farTex = tex;
    uniforms.uFarTex.value = tex;
    uniforms.uHasFar.value = 1.0;
    return true;
  });

  const _right = new THREE.Vector3();
  const _up = new THREE.Vector3();
  const _fwd = new THREE.Vector3();

  return {
    mesh,
    tris,
    calls: 1,
    texBytes: detailBytes,
    farReady,

    setCloudMask(tex, center, halfSpan) {
      if (!pc) return;
      uniforms.uCloudMask.value = tex || dummyMask;
      uniforms.uHasCloudMask.value = tex ? 1.0 : 0.0;
      if (center) uniforms.uMaskCenter.value.set(center.x, center.z);
      if (halfSpan) uniforms.uMaskHalfSpan.value = halfSpan;
    },

    update(dt, cam, altKm) {
      uniforms.uTime.value += dt;
      if (cam) {
        uniforms.uCamPos.value.copy(cam.position);
        _right.set(1, 0, 0).applyQuaternion(cam.quaternion);
        _up.set(0, 1, 0).applyQuaternion(cam.quaternion);
        _fwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
        uniforms.uCamRight.value.copy(_right);
        uniforms.uCamUp.value.copy(_up);
        uniforms.uCamFwd.value.copy(_fwd);
        const fov = cam.fov || seaCfg.defaultFov;
        uniforms.uTanHalfFov.value = Math.tan((fov * Math.PI) / 360);
        uniforms.uAspect.value = cam.aspect || seaCfg.defaultAspect;
        const h = Math.max(0, cam.position.y);
        uniforms.uAltKm.value = altKm != null ? altKm : h * seaCfg.altScale;
        uniforms.uMaxDist.value = h > seaCfg.highAltStart
          ? Math.min(seaCfg.maxDistHighCap, seaCfg.maxDistLow + (h - seaCfg.highAltStart) * seaCfg.highAltSlope)
          : seaCfg.maxDistLow;
      } else if (altKm != null) {
        uniforms.uAltKm.value = altKm;
      }
    },

    dispose() {
      geo.dispose();
      mat.dispose();
      detailNorm.dispose();
      dummyMask.dispose();
      if (farTex) farTex.dispose();
    },
  };
}
