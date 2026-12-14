// Shared height fog & aerial perspective (GLSL + CPU) for ground stages (G14).
// Uses the exact same exponential height-fog and Mie in-scatter formula on GPU and CPU.

import { lookLevel } from './stage_look.js';

export const STAGE_FOG_UNIFORM_DECL = /* glsl */ `
uniform vec3 uStageFogColor;
uniform vec3 uStageSunColor;
uniform vec3 uStageSunDir;
uniform float uStageFogDensity;
uniform float uStageFogFalloff;
uniform float uStageFogBaseY;
uniform float uStageFogInscatter;
varying vec3 vStageWP;
`;

export const STAGE_FOG_FRAG_CHUNK = /* glsl */ `
{
  vec3 _sfVec = vStageWP - cameraPosition;
  float _sfDist = length(_sfVec);
  vec3 _sfView = _sfDist > 0.0001 ? (_sfVec / _sfDist) : vec3(0.0, 0.0, -1.0);
  float _sfH = max(0.0001, uStageFogFalloff);
  float _sfDy = vStageWP.y - cameraPosition.y;
  float _sfOpt = abs(_sfDy) > 0.01
    ? uStageFogDensity * _sfDist * (exp(-_sfH * (cameraPosition.y - uStageFogBaseY)) - exp(-_sfH * (vStageWP.y - uStageFogBaseY))) / (_sfH * _sfDy)
    : uStageFogDensity * _sfDist * exp(-_sfH * (cameraPosition.y - uStageFogBaseY));
  float _sfAmt = clamp(1.0 - exp(-max(0.0, _sfOpt)), 0.0, 1.0);
  float _sfSun = max(dot(_sfView, normalize(uStageSunDir)), 0.0);
  vec3 _sfCol = mix(uStageFogColor, uStageSunColor, clamp(pow(_sfSun, 8.0) * uStageFogInscatter, 0.0, 1.0));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, _sfCol, _sfAmt);
}
`;

const STAGE_FOG_ENHANCED_FRAG_CHUNK = /* glsl */ `
{
  vec3 _sfVec = vStageWP - cameraPosition;
  float _sfDist = length(_sfVec);
  vec3 _sfView = _sfDist > 0.0001 ? (_sfVec / _sfDist) : vec3(0.0, 0.0, -1.0);
  float _sfH = max(0.0001, uStageFogFalloff);
  float _sfDy = vStageWP.y - cameraPosition.y;
  float _sfOpt = abs(_sfDy) > 0.01
    ? uStageFogDensity * _sfDist * (exp(-_sfH * (cameraPosition.y - uStageFogBaseY)) - exp(-_sfH * (vStageWP.y - uStageFogBaseY))) / (_sfH * _sfDy)
    : uStageFogDensity * _sfDist * exp(-_sfH * (cameraPosition.y - uStageFogBaseY));
  float _sfAmt = clamp(1.0 - exp(-max(0.0, _sfOpt)), 0.0, 1.0);
  float _sfSun = max(dot(_sfView, normalize(uStageSunDir)), 0.0);
  float _sfScatter = pow(_sfSun, 8.0) * uStageFogInscatter;
  vec3 _sfBaseCol = uStageFogColor;
  if (uStageFogLook > 0.01) {
    // Broad Mie forward-scatter lobe + subtle cool altitude aerial perspective (PC high)
    _sfScatter += pow(_sfSun, 2.5) * 0.22 * uStageFogInscatter * uStageFogLook;
    float _sfHigh = clamp((vStageWP.y - uStageFogBaseY) * 0.0012, 0.0, 1.0);
    _sfBaseCol = mix(_sfBaseCol, _sfBaseCol * vec3(0.92, 0.97, 1.06), 0.16 * _sfHigh * uStageFogLook);
  }
  vec3 _sfCol = mix(_sfBaseCol, uStageSunColor, clamp(_sfScatter, 0.0, 1.0));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, _sfCol, _sfAmt);
}
`;

function toColor(THREE, v, fallback) {
  if (v && v.isColor) return v.clone();
  return new THREE.Color(v != null ? v : fallback);
}

function toDir(THREE, v) {
  if (v && v.isVector3) return v.clone().normalize();
  if (Array.isArray(v) && v.length >= 3) return new THREE.Vector3(v[0], v[1], v[2]).normalize();
  return new THREE.Vector3(0.55, 0.42, -0.72).normalize();
}

/**
 * Create the shared fog uniforms object used by applyStageFog and CPU helpers.
 * @param {object} THREE
 * @param {object} [o]
 */
export function makeFogUniforms(THREE, o = {}) {
  return {
    fogColor: { value: toColor(THREE, o.fogColor ?? o.color, 0xC8DDEE) },
    sunColor: { value: toColor(THREE, o.sunColor, 0xFDEFDA) },
    sunDir: { value: toDir(THREE, o.sunDir) },
    density: { value: o.density ?? 0.00016 },
    heightFalloff: { value: o.heightFalloff ?? 0.0012 },
    baseY: { value: o.baseY ?? 0 },
    inscatter: { value: o.inscatter ?? 0.55 },
    lookBoost: { value: lookLevel('fogAerialDepth', o, true) >= 2 ? 1.0 : 0.0 },
  };
}

/**
 * Exact CPU equivalent of the height-fog optical depth factor (0..1).
 */
export function fogFactorCPU(dist, camY, pY, u) {
  if (dist <= 0) return 0;
  const h = Math.max(0.0001, u.heightFalloff.value);
  const density = u.density.value;
  const baseY = u.baseY.value;
  const dy = pY - camY;
  let optical;
  if (Math.abs(dy) > 0.01) {
    optical = density * dist * (Math.exp(-h * (camY - baseY)) - Math.exp(-h * (pY - baseY))) / (h * dy);
  } else {
    optical = density * dist * Math.exp(-h * (camY - baseY));
  }
  if (optical <= 0) return 0;
  const amt = 1 - Math.exp(-optical);
  return amt < 0 ? 0 : amt > 1 ? 1 : amt;
}

/**
 * Exact CPU equivalent of the fog colour with sun in-scatter.
 * Pass an existing THREE.Color in `out` to avoid allocation.
 */
export function fogColorCPU(viewDir, u, out) {
  const sd = u.sunDir.value;
  const sl = Math.hypot(sd.x, sd.y, sd.z) || 1;
  const vl = Math.hypot(viewDir.x, viewDir.y, viewDir.z) || 1;
  const dot = (viewDir.x * sd.x + viewDir.y * sd.y + viewDir.z * sd.z) / (vl * sl);
  const sunAmt = dot > 0 ? dot : 0;
  let t = Math.pow(sunAmt, 8.0) * u.inscatter.value;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const res = out || u.fogColor.value.clone();
  res.copy(u.fogColor.value).lerp(u.sunColor.value, t);
  return res;
}

/**
 * Inject stage height fog + aerial perspective into a MeshStandardMaterial or custom material.
 * Disables Three.js built-in fog on the material so fog is never applied twice.
 */
export function applyStageFog(material, u) {
  if (!material || !u) return material;
  material.fog = false;
  const prevCompile = material.onBeforeCompile;
  const prevCacheKey = material.customProgramCacheKey;

  const fogLookU = u.lookBoost || { value: lookLevel('fogAerialDepth', undefined, true) >= 2 ? 1.0 : 0.0 };
  const useEnhanced = fogLookU.value > 0.01;

  material.customProgramCacheKey = () => {
    const base = typeof prevCacheKey === 'function' ? prevCacheKey.call(material) : '';
    const tag = useEnhanced ? 'stage_fog_v2' : 'stage_fog_v1';
    return base ? `${base}|${tag}` : tag;
  };

  material.onBeforeCompile = (sh, renderer) => {
    if (typeof prevCompile === 'function') prevCompile.call(material, sh, renderer);

    sh.uniforms.uStageFogColor = u.fogColor;
    sh.uniforms.uStageSunColor = u.sunColor;
    sh.uniforms.uStageSunDir = u.sunDir;
    sh.uniforms.uStageFogDensity = u.density;
    sh.uniforms.uStageFogFalloff = u.heightFalloff;
    sh.uniforms.uStageFogBaseY = u.baseY;
    sh.uniforms.uStageFogInscatter = u.inscatter;
    if (useEnhanced) sh.uniforms.uStageFogLook = fogLookU;

    if (!sh.vertexShader.includes('vStageWP')) {
      sh.vertexShader = `varying vec3 vStageWP;\n${sh.vertexShader}`;
      if (sh.vertexShader.includes('#include <worldpos_vertex>')) {
        sh.vertexShader = sh.vertexShader.replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          {
            vec4 _sfWp = vec4(transformed, 1.0);
            #ifdef USE_INSTANCING
              _sfWp = instanceMatrix * _sfWp;
            #endif
            _sfWp = modelMatrix * _sfWp;
            vStageWP = _sfWp.xyz;
          }`,
        );
      } else if (sh.vertexShader.includes('#include <project_vertex>')) {
        sh.vertexShader = sh.vertexShader.replace(
          '#include <project_vertex>',
          `{
            vec4 _sfWp = vec4(transformed, 1.0);
            #ifdef USE_INSTANCING
              _sfWp = instanceMatrix * _sfWp;
            #endif
            vStageWP = (modelMatrix * _sfWp).xyz;
          }
          #include <project_vertex>`,
        );
      }
    }

    if (!sh.fragmentShader.includes('uStageFogDensity')) {
      const decl = useEnhanced ? `${STAGE_FOG_UNIFORM_DECL}\nuniform float uStageFogLook;` : STAGE_FOG_UNIFORM_DECL;
      const chunk = useEnhanced ? STAGE_FOG_ENHANCED_FRAG_CHUNK : STAGE_FOG_FRAG_CHUNK;
      sh.fragmentShader = `${decl}\n${sh.fragmentShader}`;
      if (sh.fragmentShader.includes('#include <fog_fragment>')) {
        sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', chunk);
      } else {
        const idx = sh.fragmentShader.lastIndexOf('}');
        if (idx >= 0) {
          sh.fragmentShader = `${sh.fragmentShader.slice(0, idx)}\n${chunk}\n}`;
        }
      }
    }
  };

  material.needsUpdate = true;
  return material;
}
