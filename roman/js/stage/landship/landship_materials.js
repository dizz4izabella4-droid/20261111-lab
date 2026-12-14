// Landship stage materials (G16 Step 3).
// All opaque/lit materials pass through applyStageFog so aerial perspective and
// height fog match the sky dome and clipmap terrain seamlessly.

import { applyStageFog } from '../stage_fog.js';
import { TerrainMaterial } from '../stage_terrain.js';

function makeTreadTexture(THREE, pc) {
  const size = pc ? 256 : 128;
  let tex;
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#2d2c2a';
      ctx.fillRect(0, 0, size, size);
      const bars = 8;
      const step = size / bars;
      for (let i = 0; i < bars; i++) {
        const y = i * step;
        ctx.fillStyle = '#474540';
        ctx.fillRect(0, y + 2, size, step * 0.52);
        ctx.fillStyle = '#1b1b1c';
        ctx.fillRect(0, y + step * 0.62, size, step * 0.25);
        // Side lugs
        ctx.fillStyle = '#5a554c';
        ctx.fillRect(size * 0.08, y + 3, size * 0.14, step * 0.44);
        ctx.fillRect(size * 0.78, y + 3, size * 0.14, step * 0.44);
      }
      tex = new THREE.CanvasTexture(canvas);
    }
  }
  if (!tex) {
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      const cleat = (y % 16) < 9;
      const v = cleat ? 72 : 34;
      for (let x = 0; x < size; x++) {
        const o = (y * size + x) * 4;
        data[o] = v;
        data[o + 1] = v - 2;
        data[o + 2] = v - 5;
        data[o + 3] = 255;
      }
    }
    tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  }
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 18);
  tex.anisotropy = pc ? 8 : 2;
  tex.needsUpdate = true;
  return tex;
}

function attachEdgeWearShader(mat, steelRgb) {
  const prevCompile = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey;
  mat.customProgramCacheKey = () => {
    const base = typeof prevKey === 'function' ? prevKey.call(mat) : '';
    return base ? `${base}|ls_wear_v1` : 'ls_wear_v1';
  };
  mat.onBeforeCompile = (sh, renderer) => {
    if (typeof prevCompile === 'function') prevCompile.call(mat, sh, renderer);
    if (!sh.vertexShader.includes('vWearWP')) {
      sh.vertexShader = `varying vec3 vWearWP;\n${sh.vertexShader}`;
      if (sh.vertexShader.includes('#include <worldpos_vertex>')) {
        sh.vertexShader = sh.vertexShader.replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>\nvWearWP = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );
      }
    }
    const wearDecl = /* glsl */ `
varying vec3 vWearWP;
float _wHash31(vec3 p) {
  p = fract(p * vec3(443.897, 441.423, 437.195));
  p += dot(p, p.yzx + 19.19);
  return fract((p.x + p.y) * p.z);
}
float _wNoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = _wHash31(i);
  float n100 = _wHash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = _wHash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = _wHash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = _wHash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = _wHash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = _wHash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = _wHash31(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
}
`;
    sh.fragmentShader = `${wearDecl}\n${sh.fragmentShader}`;
    if (sh.fragmentShader.includes('#include <color_fragment>')) {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float _wVal = _wNoise3(vWearWP / 3.0);
        float _wChip = smoothstep(0.70, 0.78, _wVal);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${steelRgb[0].toFixed(3)}, ${steelRgb[1].toFixed(3)}, ${steelRgb[2].toFixed(3)}), _wChip);`,
      );
    }
    if (sh.fragmentShader.includes('#include <roughnessmap_fragment>')) {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.45, _wChip);`,
      );
    }
    if (sh.fragmentShader.includes('#include <metalnessmap_fragment>')) {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.85, _wChip);`,
      );
    }
  };
}

const STORM_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vStormWP;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vStormWP = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const STORM_FRAG = /* glsl */ `
uniform float uTime;
uniform float uSpeed;
uniform float uOpacity;
uniform float uSeed;
uniform vec3 uColor;
uniform vec3 uSunColor;
uniform vec3 uFogColor;
uniform sampler2D uMap;
uniform float uHasMap;
varying vec2 vUv;
varying vec3 vStormWP;

float sHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float sNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(sHash(i), sHash(i + vec2(1.0, 0.0)), f.x),
    mix(sHash(i + vec2(0.0, 1.0)), sHash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float sFbm(vec2 p) {
  float a = 0.0;
  float w = 0.5;
  for (int i = 0; i < 4; i++) {
    a += w * sNoise(p);
    p = p * 2.04 + vec2(17.1, 9.2);
    w *= 0.5;
  }
  return a;
}

void main() {
  vec2 uv = vUv;
  vec2 scroll = vec2(uv.x * 14.0 - uTime * uSpeed + uSeed, uv.y * 3.0 - uTime * uSpeed * 0.18);
  float n = sFbm(scroll);
  float n2 = sFbm(scroll * 1.9 + vec2(3.7, -uTime * uSpeed * 0.35));
  float billow = mix(n, n2, 0.45);
  float texA = 1.0;
  vec3 texCol = vec3(1.0);
  if (uHasMap > 0.5) {
    vec4 s = texture2D(uMap, vec2(fract(uv.x * 5.0 - uTime * uSpeed * 0.03 + uSeed * 0.1), uv.y));
    texA = mix(0.45, 1.0, s.a);
    texCol = mix(vec3(1.0), s.rgb, 0.45);
  }
  // Dense near desert floor, rolling billowing crest at top
  float topEdge = smoothstep(1.0, 0.55 + 0.25 * billow, uv.y);
  float sideEdge = smoothstep(0.0, 0.06, uv.x) * smoothstep(1.0, 0.94, uv.x);
  float alpha = clamp((0.35 + 0.65 * billow) * topEdge * sideEdge * texA * uOpacity, 0.0, 0.92);
  if (alpha < 0.01) discard;
  vec3 baseCol = mix(uColor, uFogColor, 0.45);
  baseCol = mix(baseCol, uSunColor, smoothstep(0.5, 0.95, uv.y) * 0.35);
  baseCol *= texCol;
  gl_FragColor = vec4(baseCol, alpha);
}
`;

/**
 * Create all shared materials for the landship stage.
 * @param {object} THREE
 * @param {object} tex - result.tex from stage_tex.loadSet + optional extra maps (stormTex)
 * @param {boolean} pc - true for PC tier, false for phone
 * @param {object} [fogU] - fog uniforms from createStageRenderer
 */
export function makeMaterials(THREE, tex = {}, pc = true, fogU = null) {
  const tSand = tex.sand || {};
  const tPacked = tex.sand_packed || tSand;
  const tRock = tex.desert_rock || tPacked;
  const tSteel = tex.steel || {};
  const tRust = tex.rust || tSteel;

  // 1. Desert terrain material (triplanar PC / biplanar phone, +X wind sand ripples)
  const terrainLayers = [
    { col: tSand.col, nrm: tSand.nrm, orm: tSand.orm, scale: 26 },
    { col: tPacked.col, nrm: tPacked.nrm, orm: tPacked.orm, scale: 34, slope0: 0.22 },
  ];
  if (pc) {
    terrainLayers.push({
      col: tRock.col,
      nrm: tRock.nrm,
      orm: tRock.orm,
      scale: 42,
      heightMin: 44,
      heightMax: 240,
    });
  }
  const sand = TerrainMaterial(THREE, terrainLayers, {
    pc,
    fogU,
    sandRipples: true,
    windDir: [1, 0],
  });

  // 2. Ship steel
  const steel = new THREE.MeshStandardMaterial({
    color: 0x625F5A,
    metalness: 0.85,
    roughness: 0.45,
    map: tSteel.col || null,
    normalMap: pc ? (tSteel.nrm || null) : null,
  });
  if (fogU) applyStageFog(steel, fogU);

  // 3. Oxide red painted bands with world-position noise edge wear into steel
  const paint = new THREE.MeshStandardMaterial({
    color: 0x7D2B23,
    metalness: 0.25,
    roughness: 0.70,
    map: tSteel.col || null,
    normalMap: pc ? (tSteel.nrm || null) : null,
  });
  attachEdgeWearShader(paint, [0.38, 0.37, 0.35]);
  if (fogU) applyStageFog(paint, fogU);

  // 4. Brass trim & mechanical fittings
  const brass = new THREE.MeshStandardMaterial({
    color: 0xb08a3c,
    metalness: 1.0,
    roughness: 0.30,
  });
  if (fogU) applyStageFog(brass, fogU);

  // 5. Emissive accents: hubs (#ff8a3a), turret lamps (#ff2b1a), bridge (#9fe8ff)
  const glowHub = new THREE.MeshStandardMaterial({
    color: 0x3A2212,
    emissive: 0xff8a3a,
    emissiveIntensity: 2.2,
    roughness: 0.35,
    metalness: 0.2,
  });
  const glowLamp = new THREE.MeshStandardMaterial({
    color: 0x331110,
    emissive: 0xff2b1a,
    emissiveIntensity: 2.4,
    roughness: 0.3,
    metalness: 0.1,
  });
  const glowBridge = new THREE.MeshStandardMaterial({
    color: 0x1e3844,
    emissive: 0x9fe8ff,
    emissiveIntensity: 1.6,
    roughness: 0.25,
    metalness: 0.2,
  });
  if (fogU) {
    applyStageFog(glowHub, fogU);
    applyStageFog(glowLamp, fogU);
    applyStageFog(glowBridge, fogU);
  }
  const glow = {
    hub: glowHub,
    lamp: glowLamp,
    bridge: glowBridge,
  };

  // 6. Rusted desert wrecks
  const wreck = new THREE.MeshStandardMaterial({
    color: 0x7A4730,
    metalness: 0.55,
    roughness: 0.78,
    map: tRust.col || null,
    normalMap: pc ? (tRust.nrm || null) : null,
  });
  if (fogU) applyStageFog(wreck, fogU);

  // 7. Bridge glass
  const glass = new THREE.MeshStandardMaterial({
    color: 0x1a2a36,
    emissive: 0x1d4759,
    emissiveIntensity: 0.4,
    metalness: 0.9,
    roughness: 0.15,
  });
  if (fogU) applyStageFog(glass, fogU);

  // 8. Darkened, smoothed sand furrow strip behind the tracks
  const furrow = new THREE.MeshStandardMaterial({
    color: 0x8F633B,
    metalness: 0.0,
    roughness: 0.92,
    map: tPacked.col || null,
    normalMap: pc ? (tPacked.nrm || null) : null,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  if (fogU) applyStageFog(furrow, fogU);

  // 9. Layered red-brown desert rock outcrops
  const rock = new THREE.MeshStandardMaterial({
    color: 0x94613F,
    metalness: 0.04,
    roughness: 0.92,
    map: tRock.col || null,
    normalMap: pc ? (tRock.nrm || null) : null,
  });
  if (fogU) applyStageFog(rock, fogU);

  // 10. Animated track tread material (one base + 6 per-unit clones created in model or shared)
  const treadTex = makeTreadTexture(THREE, pc);
  const tread = new THREE.MeshStandardMaterial({
    color: 0x45433E,
    metalness: 0.72,
    roughness: 0.62,
    map: treadTex,
  });
  if (fogU) applyStageFog(tread, fogU);

  // 11. Sandstorm wall factory (3 scrolling vertical curtains at STORM.z)
  const stormTex = tex.stormTex || null;
  function makeStormLayer(speed, opacity, seed) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSpeed: { value: speed },
        uOpacity: { value: opacity },
        uSeed: { value: seed },
        uColor: { value: new THREE.Color(0xC38E57) },
        uSunColor: { value: new THREE.Color(0xE5CEAE) },
        uFogColor: { value: fogU ? fogU.fogColor.value : new THREE.Color(0xE5CEAE) },
        uMap: { value: stormTex },
        uHasMap: { value: stormTex ? 1.0 : 0.0 },
      },
      vertexShader: STORM_VERT,
      fragmentShader: STORM_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
  }

  const storm = [
    makeStormLayer(0.14, 0.84, 0.0),
    makeStormLayer(0.22, 0.68, 4.3),
    makeStormLayer(0.31, 0.52, 8.7),
  ];

  const all = [
    sand, steel, paint, brass,
    glowHub, glowLamp, glowBridge,
    wreck, glass, furrow, rock, tread,
    ...storm,
  ];

  return {
    sand,
    steel,
    paint,
    brass,
    glow,
    wreck,
    glass,
    furrow,
    rock,
    tread,
    treadTex,
    storm,
    dispose() {
      treadTex.dispose();
      for (let i = 0; i < all.length; i++) all[i].dispose();
    },
  };
}
