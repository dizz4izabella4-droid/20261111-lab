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

  // 1. Canyon walls & glacier icefall: 3-layer TerrainMaterial (blue ice 12m, rock 6m on steep/strata, snow 8m on flat tops)
  const ice = TerrainMaterial(THREE, [
    { ...lIce, scale: M.iceScale },
    { ...lRock, scale: M.rockScale, slope0: M.rockSlope0 },
    { ...lSnow, scale: M.snowScale, heightMin: M.snowHeightMin, heightMax: M.snowHeightMax },
  ], {
    pc,
    fogU: null, // applied after custom subsurface & flat-top snow hook
    sunDir,
    snowSparkle: false,
  });
  ice.vertexColors = true;

  {
    const prevCompile = ice.onBeforeCompile;
    const prevKey = ice.customProgramCacheKey;
    const uSubSun = { value: sunDir };
    const uStrataTex = { value: (tex && tex.strata) || null };
    const hasStrata = !!(tex && tex.strata);

    ice.customProgramCacheKey = () => {
      const base = typeof prevKey === 'function' ? prevKey.call(ice) : '';
      return `${base}|canyon_ice_${pc ? 'pc' : 'sp'}_${hasStrata ? 1 : 0}`;
    };

    ice.onBeforeCompile = (sh, renderer) => {
      if (typeof prevCompile === 'function') prevCompile.call(ice, sh, renderer);
      sh.uniforms.uCanyonSunDir = uSubSun;
      if (hasStrata) sh.uniforms.uCanyonStrata = uStrataTex;

      const decl = /* glsl */ `
uniform vec3 uCanyonSunDir;
${hasStrata ? 'uniform sampler2D uCanyonStrata;' : ''}
`;
      sh.fragmentShader = `${decl}\n${sh.fragmentShader}`;

      // Flat tops (normal.y > 0.8) receive snow; steep strata bands pull dark rock
      const flatSnowChunk = /* glsl */ `
        {
          float _cFlat = smoothstep(0.76, 0.88, _twn.y);
          if (_cFlat > 0.001) {
            vec3 _cSnowC = _samplePlanar(uCol2, _twp, _tw, 1.0 / 8.0);
            diffuseColor.rgb = mix(diffuseColor.rgb, _cSnowC * vec3(0.96, 0.98, 1.0), _cFlat * 0.85);
            _tRough = mix(_tRough, 0.88, _cFlat);
          }
          ${hasStrata ? `
          float _cSteep = smoothstep(0.35, 0.85, 1.0 - clamp(_twn.y, 0.0, 1.0));
          if (_cSteep > 0.01) {
            vec3 _cSt = texture2D(uCanyonStrata, vec2(_twp.z * 0.006, _twp.y * 0.012)).rgb;
            diffuseColor.rgb *= mix(vec3(1.0), 0.78 + 0.42 * _cSt, _cSteep * 0.35);
          }` : ''}
        }
      `;
      if (sh.fragmentShader.includes('float _tMetal = _tOrm.b;')) {
        sh.fragmentShader = sh.fragmentShader.replace(
          'float _tMetal = _tOrm.b;',
          `float _tMetal = _tOrm.b;\n${flatSnowChunk}`,
        );
      }

      // PC-only subsurface scattering fake in shadowed ice
      if (pc && sh.fragmentShader.includes('#include <dithering_fragment>')) {
        sh.fragmentShader = sh.fragmentShader.replace(
          '#include <dithering_fragment>',
          `{
            float _iceLit = clamp(dot(normalize(vTerrainWN), normalize(uCanyonSunDir)), 0.0, 1.0);
            float _iceShadow = smoothstep(0.0, 0.45, _iceLit);
            gl_FragColor.rgb += vec3(0.05, 0.12, 0.2) * (1.0 - _iceShadow) * 0.6;
          }
          #include <dithering_fragment>`,
        );
      }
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
