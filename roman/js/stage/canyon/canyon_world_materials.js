// Layer 2 (world): Materials for the "canyon" ground stage (WHITE VEIN).
// Reads palette, lighting defaults, material parameters, and tier settings from canyon_config.js.

import { CONFIG, TIER } from './canyon_config.js';
import { applyStageFog } from '../stage_fog.js';
import { TerrainMaterial } from '../stage_terrain.js';

const P = CONFIG.palette;
const M = CONFIG.materials;
const PC_CV = M.padCanvas;

export const CANYON_PALETTE = Object.freeze({
  deepIce: P.deepIce,
  blueIce: P.blueIce,
  paleIce: P.paleIce,
  freshSnow: P.freshSnow,
  shadowSnow: P.shadowSnow,
  darkRock: P.darkRock,
  slateRock: P.slateRock,
  skyZenith: P.skyZenith,
  horizon: P.horizon,
  sun: P.sun,
  clearIce: P.clearIce,
  lakeIce: P.lakeIce,
  iron: P.iron,
  amber: P.amber,
});

function makePadDecalFallback(THREE) {
  const size = PC_CV.size;
  const border = PC_CV.border;
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#3B4048';
      ctx.fillRect(0, 0, size, size);
      // Yellow-black hazard border stripes
      ctx.fillStyle = '#E6B422';
      ctx.fillRect(0, 0, size, border);
      ctx.fillRect(0, size - border, size, border);
      ctx.fillRect(0, 0, border, size);
      ctx.fillRect(size - border, 0, border, size);
      ctx.fillStyle = '#1D2024';
      for (let i = -size; i < size * 2; i += PC_CV.stripeStep) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + PC_CV.stripeW, 0);
        ctx.lineTo(i - PC_CV.stripeTilt, border);
        ctx.lineTo(i - border, border);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(i, size - border);
        ctx.lineTo(i + PC_CV.stripeW, size - border);
        ctx.lineTo(i - PC_CV.stripeTilt, size);
        ctx.lineTo(i - border, size);
        ctx.closePath();
        ctx.fill();
      }
      // Inner H-pad markings
      ctx.strokeStyle = '#E6B422';
      ctx.lineWidth = PC_CV.lineW;
      const inset = border + PC_CV.innerPad;
      ctx.strokeRect(inset, inset, size - inset * 2, size - inset * 2);
      ctx.fillStyle = '#D8E4EE';
      ctx.fillRect(PC_CV.hLeftX, PC_CV.hTopY, PC_CV.hBarW, PC_CV.hBarH);
      ctx.fillRect(PC_CV.hRightX, PC_CV.hTopY, PC_CV.hBarW, PC_CV.hBarH);
      ctx.fillRect(PC_CV.hLeftX, PC_CV.hCrossY, PC_CV.hCrossW, PC_CV.hBarW);
      const t = new THREE.CanvasTexture(canvas);
      t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true;
      return t;
    }
  }
  const data = new Uint8Array(size * size * PC_CV.rgbaChannels);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * PC_CV.rgbaChannels;
      const edge = x < border || x >= size - border || y < border || y >= size - border;
      const stripe = ((x + y) >> PC_CV.stripeShift) & 1;
      if (edge) {
        data[idx] = stripe ? PC_CV.edgeR1 : PC_CV.edgeR0;
        data[idx + 1] = stripe ? PC_CV.edgeG1 : PC_CV.edgeG0;
        data[idx + 2] = stripe ? PC_CV.edgeB1 : PC_CV.edgeB0;
      } else {
        data[idx] = PC_CV.fillR;
        data[idx + 1] = PC_CV.fillG;
        data[idx + 2] = PC_CV.fillB;
      }
      data[idx + PC_CV.rgbaChannels - 1] = PC_CV.alphaMax;
    }
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function getLayer(tex, key) {
  return (tex && tex[key]) ? tex[key] : { col: null, nrm: null, orm: null };
}

/**
 * Create all materials for the ice canyon stage.
 * Every material receives shared stage height fog via applyStageFog.
 *
 * @param {object} THREE
 * @param {object} tex - { ice, rock, snow, strata?, bubbles?, padDecal? } from stage_tex
 * @param {boolean} [pc=true]
 * @param {object} [opts] - { fogU, sunDir, zenith, horizon, sunColor }
 */
export function makeMaterials(THREE, tex = {}, pc = true, opts = {}) {
  const tier = pc ? TIER.pc : TIER.phone;
  const fogU = opts.fogU || null;
  const sd = CONFIG.lighting.sunDir;
  const sunDir = opts.sunDir && opts.sunDir.isVector3
    ? opts.sunDir.clone().normalize()
    : new THREE.Vector3(sd[0], sd[1], sd[2]).normalize();
  const zenithColor = new THREE.Color(opts.zenith ?? CANYON_PALETTE.deepIce);
  const horizonColor = new THREE.Color(opts.horizon ?? CANYON_PALETTE.horizon);
  const sunColor = new THREE.Color(opts.sunColor ?? CANYON_PALETTE.sun);

  const lIce = getLayer(tex, 'ice');
  const lRock = getLayer(tex, 'rock');
  const lSnow = getLayer(tex, 'snow');
  const ownedTextures = [];

  // 1. Canyon walls & glacier icefall
  // [2026-12-17] 本人「なしでいい　ポリゴン剥き出し」→ 氷の壁は画像を一切使わない。面ごとに色が分かれるローポリ調
  //   （flatShading で三角形ごとに陰影、面の向きから決めた明るさの揺らぎで面の区切りを見せる）。
  //   色はこれまでの氷の色（blueIce）、平らな上面は雪、縞（strata）は頂点色の暗さのまま。PC・スマホ同じ材質
  const ice = new THREE.MeshStandardMaterial({
    color: CANYON_PALETTE.blueIce,
    roughness: 0.55,
    metalness: 0.0,
    flatShading: true,
    vertexColors: true,
  });
  ice.name = 'canyon_ice_lowpoly';
  {
    const uSubSun = { value: sunDir };
    const uSnow = { value: new THREE.Color(CANYON_PALETTE.freshSnow) };
    ice.customProgramCacheKey = () => `canyon_ice_lowpoly_${pc ? 'pc' : 'sp'}`;
    ice.onBeforeCompile = (sh) => {
      sh.uniforms.uCanyonSunDir = uSubSun;
      sh.uniforms.uCanyonSnow = uSnow;
      sh.fragmentShader = `uniform vec3 uCanyonSunDir;\nuniform vec3 uCanyonSnow;\n${sh.fragmentShader}`;
      // 面の法線（flatShading では三角形ごとに一定）→ 面ごとの明るさの揺らぎと、上向きの面の雪
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <lights_fragment_begin>',
        `{
          vec3 _lpW = normalize(inverseTransformDirection(normal, viewMatrix));
          float _lpH = fract(sin(dot(floor(_lpW * 40.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          float _lpSnow = smoothstep(0.74, 0.86, _lpW.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, uCanyonSnow, _lpSnow * 0.9);
          diffuseColor.rgb *= 0.86 + 0.24 * _lpH;
          ${pc ? `float _iceLit = clamp(dot(_lpW, normalize(uCanyonSunDir)), 0.0, 1.0);
          totalEmissiveRadiance += vec3(0.03, 0.07, 0.12) * (1.0 - smoothstep(0.0, 0.45, _iceLit)) * (1.0 - _lpSnow);` : ''}
        }
        #include <lights_fragment_begin>`,
      );
    };
    if (fogU) applyStageFog(ice, fogU);
  }

  // 2. Clear blue ice (arches, seracs, icicles)
  const iceClear = pc
    ? new THREE.MeshPhysicalMaterial({
        color: CANYON_PALETTE.clearIce,
        roughness: tier.iceClearRoughness,
        metalness: 0,
        transmission: 0,
        clearcoat: tier.iceClearClearcoat,
        clearcoatRoughness: tier.iceClearClearcoatRoughness,
        envMapIntensity: tier.iceClearEnvMapIntensity,
        emissive: P.clearIceEmissive,
        emissiveIntensity: tier.iceClearEmissiveIntensity,
      })
    : new THREE.MeshStandardMaterial({
        color: CANYON_PALETTE.clearIce,
        roughness: tier.iceClearRoughness,
        metalness: 0,
        emissive: P.clearIceEmissive,
        emissiveIntensity: tier.iceClearEmissiveIntensity,
      });
  if (tex && tex.bubbles && pc) {
    iceClear.map = tex.bubbles;
    iceClear.map.wrapS = THREE.RepeatWrapping;
    iceClear.map.wrapT = THREE.RepeatWrapping;
    iceClear.map.repeat.set(2, 2);
  }
  if (fogU) applyStageFog(iceClear, fogU);

  // [2026-12-17] G47 S5：つららの板（切り絵の透明度で形を抜く。張り出し・アーチの下に下げる）。画像が無ければ作らない
  let iceCurtain = null;
  if (tex && tex.icicles) {
    const ic = tex.icicles; ic.colorSpace = THREE.NoColorSpace; ic.needsUpdate = true; ownedTextures.push(ic);
    iceCurtain = new THREE.MeshStandardMaterial({
      color: CANYON_PALETTE.clearIce, roughness: tier.iceClearRoughness, metalness: 0,
      emissive: P.clearIceEmissive, emissiveIntensity: tier.iceClearEmissiveIntensity * 1.6,
      alphaMap: ic, alphaTest: 0.5, alphaToCoverage: pc, side: THREE.DoubleSide,
    });
    iceCurtain.name = 'g47_ice_curtain';
    if (fogU) applyStageFog(iceCurtain, fogU);
  }

  // 3. Plateau & shelf snow (TerrainMaterial with PC snowSparkle)
  const snow = TerrainMaterial(THREE, [
    { ...lSnow, scale: M.snowScale },
    { ...lIce, scale: M.iceScale, slope0: M.snowSlope0 },
  ], {
    pc,
    fogU,
    snowSparkle: pc,
    sunDir,
  });

  // 4. Frozen lake ice (analytic sky reflection via Fresnel, PC cracks, snow patches)
  const lakeIce = new THREE.MeshStandardMaterial({
    color: CANYON_PALETTE.lakeIce,
    roughness: M.lakeRoughness,
    metalness: 0,
  });
  {
    const lakeUniforms = {
      uLakeZenith: { value: zenithColor },
      uLakeHorizon: { value: horizonColor },
      uLakeSunCol: { value: sunColor },
      uLakeSunDir: { value: sunDir },
    };
    lakeIce.customProgramCacheKey = () => `canyon_lake_${pc ? 'pc' : 'sp'}`;
    lakeIce.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, lakeUniforms);
      if (!sh.vertexShader.includes('vLakeWP')) {
        sh.vertexShader = `varying vec3 vLakeWP;\nvarying vec3 vLakeWN;\n${sh.vertexShader}`;
        if (sh.vertexShader.includes('#include <worldpos_vertex>')) {
          sh.vertexShader = sh.vertexShader.replace(
            '#include <worldpos_vertex>',
            `#include <worldpos_vertex>
            vLakeWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
            vLakeWN = normalize(mat3(modelMatrix) * objectNormal);`,
          );
        }
      }

      const lakeDecl = /* glsl */ `
uniform vec3 uLakeZenith;
uniform vec3 uLakeHorizon;
uniform vec3 uLakeSunCol;
uniform vec3 uLakeSunDir;
varying vec3 vLakeWP;
varying vec3 vLakeWN;

float _lkHash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}
float _lkNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(_lkHash(i), _lkHash(i + vec2(1.0, 0.0)), f.x),
    mix(_lkHash(i + vec2(0.0, 1.0)), _lkHash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
vec3 _lkAnalyticSky(vec3 dir) {
  float h = clamp(dir.y, 0.0, 1.0);
  vec3 sky = mix(uLakeHorizon, uLakeZenith, pow(h, 0.52));
  float sd = max(dot(dir, normalize(uLakeSunDir)), 0.0);
  sky += uLakeSunCol * (pow(sd, 96.0) * 0.9 + pow(sd, 8.0) * 0.22);
  return sky;
}
`;
      sh.fragmentShader = `${lakeDecl}\n${sh.fragmentShader}`;

      if (sh.fragmentShader.includes('#include <map_fragment>')) {
        sh.fragmentShader = sh.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          float _lkSnowN = _lkNoise(vLakeWP.xz / 120.0);
          float _lkSnow = smoothstep(0.53, 0.62, _lkSnowN);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.914, 0.937, 0.965), _lkSnow);
          ${pc ? `
          float _lkCrackN = _lkNoise(vLakeWP.xz / 35.0) * 2.0 - 1.0;
          float _lkCrack = (1.0 - smoothstep(0.0, 0.025, abs(_lkCrackN))) * (1.0 - _lkSnow);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09, 0.22, 0.36), _lkCrack * 0.65);
          ` : ''}`,
        );
      }

      if (sh.fragmentShader.includes('#include <roughnessmap_fragment>')) {
        sh.fragmentShader = sh.fragmentShader.replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          roughnessFactor = mix(0.08, 0.9, _lkSnow);`,
        );
      }

      if (sh.fragmentShader.includes('#include <dithering_fragment>')) {
        sh.fragmentShader = sh.fragmentShader.replace(
          '#include <dithering_fragment>',
          `{
            vec3 _lkN = normalize(vLakeWN);
            vec3 _lkV = normalize(vLakeWP - cameraPosition);
            vec3 _lkR = reflect(_lkV, _lkN);
            vec3 _lkSkyCol = _lkAnalyticSky(normalize(vec3(_lkR.x, max(0.02, _lkR.y), _lkR.z)));
            float _lkF = 0.02 + 0.98 * pow(1.0 - max(dot(_lkN, -_lkV), 0.0), 5.0);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, _lkSkyCol, _lkF * (1.0 - _lkSnow * 0.92));
          }
          #include <dithering_fragment>`,
        );
      }
    };
    if (fogU) applyStageFog(lakeIce, fogU);
  }

  // 5. Exposed slate rock
  const rock = new THREE.MeshStandardMaterial({
    color: CANYON_PALETTE.slateRock,
    map: lRock.col || null,
    roughness: M.rockRoughness,
    metalness: M.rockMetalness,
  });
  if (fogU) applyStageFog(rock, fogU);

  // 6. Industrial metal (sluice gate, alcove frame, pipes)
  const metal = new THREE.MeshStandardMaterial({
    color: CANYON_PALETTE.iron,
    roughness: M.metalRoughness,
    metalness: M.metalMetalness,
  });
  if (fogU) applyStageFog(metal, fogU);

  // 7. Amber marker / tunnel lamps
  const lamp = new THREE.MeshStandardMaterial({
    color: P.lampColor,
    emissive: CANYON_PALETTE.amber,
    emissiveIntensity: M.lampEmissiveIntensity,
    roughness: M.lampRoughness,
    metalness: M.lampMetalness,
  });
  if (fogU) applyStageFog(lamp, fogU);

  // 8. Maintenance pad decal
  let padTex = (tex && tex.padDecal) || null;
  if (!padTex) {
    padTex = makePadDecalFallback(THREE);
    ownedTextures.push(padTex);
  }
  const decal = new THREE.MeshStandardMaterial({
    map: padTex,
    roughness: M.decalRoughness,
    metalness: M.decalMetalness,
  });
  if (fogU) applyStageFog(decal, fogU);

  function dispose() {
    ice.dispose();
    iceClear.dispose();
    if (iceCurtain) iceCurtain.dispose();
    snow.dispose();
    lakeIce.dispose();
    rock.dispose();
    metal.dispose();
    lamp.dispose();
    decal.dispose();
    for (let i = 0; i < ownedTextures.length; i++) {
      ownedTextures[i].dispose();
    }
  }

  return {
    ice,
    iceClear,
    iceCurtain,
    snow,
    lakeIce,
    rock,
    metal,
    lamp,
    decal,
    dispose,
  };
}
