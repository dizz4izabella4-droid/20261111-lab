// Generic stage renderer (own scene, camera, sun + stabilised shadow, sky, fog, optional heat haze) (G14).
// Mirrors the StagePass contract of roman/js/dest/icarus_stage.js.

import { makeFogUniforms } from './stage_fog.js';
import { createSky } from './stage_sky.js';
import { makeHorizonBands } from '../ember/horizon_band.js';   // [2026-12-16] 地平の帯（Gemini の横一周の絵）

const SHADOW_BOX = 1600;
const SHADOW_HALF = SHADOW_BOX * 0.5;

function toDir(THREE, v) {
  if (v && v.isVector3) return v.clone().normalize();
  if (Array.isArray(v) && v.length >= 3) return new THREE.Vector3(v[0], v[1], v[2]).normalize();
  return new THREE.Vector3(0.55, 0.42, -0.72).normalize();
}

function toColor(THREE, v, fallback) {
  if (v && v.isColor) return v.clone();
  return new THREE.Color(v != null ? v : fallback);
}

/**
 * Create the stage renderer used by ground stages and drawn by main.js StagePass.
 * @param {object} THREE
 * @param {object} renderer - THREE.WebGLRenderer (or fake in tests)
 * @param {object} [o] - { pc, phone, sun: {dir, color, intensity}, hemi, sky, fog, far, groundFn, bands }
 *   bands（任意）：{ layers, base, amt, refHor } 地平の帯（js/ember/horizon_band.js の層の表。半径は rf＝far に対する割合）。
 *     空の地平の輪（sky.horizonGroup）の中に入れるので、カメラについて来て、far が変われば一緒に大きさが変わる。
 */
export function createStageRenderer(THREE, renderer, o = {}) {
  const pc = o.pc != null ? !!o.pc : !o.phone;
  const phone = !pc;
  let far = o.far ?? (pc ? 14000 : 6000);

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 1, far);

  const sunCfg = o.sun || {};
  const sunDir = toDir(THREE, sunCfg.dir);
  const sunColor = toColor(THREE, sunCfg.color, 0xFDEFDA);
  const sunIntensity = sunCfg.intensity ?? 2.8;

  const fogU = makeFogUniforms(THREE, {
    ...(o.fog || {}),
    pc,
    phone,
    sunDir,
    sunColor,
  });

  const sky = createSky(THREE, {
    ...(o.sky || {}),
    pc,
    phone,
    far,
    fogU,
    sunDir,
    sunColor,
  });
  scene.add(sky.mesh);

  // [2026-12-16] 地平の帯（任意）。画像が読めない層は描かない（読めるまで何も出ない）
  let bands = null;
  const bandCfg = o.bands && Array.isArray(o.bands.layers) && o.bands.layers.length ? o.bands : null;
  const _bandZero = new THREE.Vector3();
  const _bandS = { amt: 1, sunDir: null, haze: null, sun: null, mist: 0 };
  const _bandHor = bandCfg && bandCfg.refHor != null ? toColor(THREE, o.sky?.horizon, 0xC8DDEE) : null;
  if (bandCfg && sky.horizonGroup) {
    bands = makeHorizonBands(THREE, { pc, far, layers: bandCfg.layers, base: bandCfg.base, refHor: bandCfg.refHor, name: 'stageBand_' });
    for (const m of bands.objects) sky.horizonGroup.add(m);
    _bandS.amt = bandCfg.amt ?? 1;
  }

  // Hemisphere ambient/bounce light
  const hemiCfg = o.hemi || {};
  const hemi = new THREE.HemisphereLight(
    toColor(THREE, hemiCfg.sky, o.sky?.zenith ?? 0x7BA9D0),
    toColor(THREE, hemiCfg.ground, o.fog?.color ?? 0x8A9BB0),
    hemiCfg.intensity ?? 0.75,
  );
  scene.add(hemi);

  // Directional sun light (+ stabilised 2048 shadow map on PC)
  const sun = new THREE.DirectionalLight(sunColor, sunIntensity);
  sun.position.copy(sunDir).multiplyScalar(3000);
  scene.add(sun);
  scene.add(sun.target);

  let shadowSize = pc ? 2048 : 0;
  let shadowEnabled = pc && o.shadows !== false;
  if (shadowEnabled) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.camera.left = -SHADOW_HALF;
    sun.shadow.camera.right = SHADOW_HALF;
    sun.shadow.camera.top = SHADOW_HALF;
    sun.shadow.camera.bottom = -SHADOW_HALF;
    sun.shadow.camera.near = 100;
    sun.shadow.camera.far = 7000;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.4;
    sun.shadow.camera.updateProjectionMatrix();
  } else {
    sun.castShadow = false;
  }

  let texBytes = o.texBytes || 0;
  let heatHaze = null;
  let groundFn = typeof o.groundFn === 'function' ? o.groundFn : null;
  let heightAboveGround = 100;
  let lastFov = cam.fov;
  let lastAspect = cam.aspect;
  let lastFar = far;

  // Reusable stats object (no per-frame allocation)
  const _stats = { calls: 0, tris: 0, texMB: 0 };
  const _rendered = { calls: 0, tris: 0 };   // [2026-12-19] 直前に描いたステージの描く回数・三角形
  const _zeroBase = new THREE.Vector3();

  function updateShadow(camPos) {
    if (!shadowEnabled || !sun.castShadow || shadowSize <= 0) return;
    const texel = SHADOW_BOX / shadowSize;
    const cx = Math.round(camPos.x / texel) * texel;
    const cz = Math.round(camPos.z / texel) * texel;
    const cy = Math.round(Math.max(-200, Math.min(600, camPos.y)) / texel) * texel;
    sun.target.position.set(cx, cy, cz);
    sun.target.updateMatrixWorld();
    sun.position.set(
      cx + sunDir.x * 3000,
      cy + sunDir.y * 3000,
      cz + sunDir.z * 3000,
    );
  }

  return {
    scene,
    cam,
    sun,
    hemi,
    fogU,
    sky,
    bands,
    pc,
    phone,

    add(obj) {
      if (obj) scene.add(obj);
      return obj;
    },

    remove(obj) {
      if (obj) scene.remove(obj);
    },

    setTexBytes(bytes) {
      texBytes = Math.max(0, bytes || 0);
    },

    addTexBytes(bytes) {
      texBytes += Math.max(0, bytes || 0);
    },

    setGroundFn(fn) {
      groundFn = typeof fn === 'function' ? fn : null;
    },

    setHeatHaze(haze) {
      heatHaze = haze || null;
    },

    setShadowEnabled(on) {
      shadowEnabled = pc && !!on;
      sun.castShadow = shadowEnabled;
    },

    setShadowSize(size) {
      if (!pc) return;
      const next = Math.max(256, size | 0);
      if (next === shadowSize) return;
      shadowSize = next;
      sun.shadow.mapSize.set(shadowSize, shadowSize);
      if (sun.shadow.map) {
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
    },

    setFar(nextFar) {
      if (!nextFar || nextFar === far) return;
      far = nextFar;
      cam.far = far;
      cam.updateProjectionMatrix();
      lastFar = far;
      sky.setFar(far);
    },

    update(dt, camera, base, _h) {
      const b = base || _zeroBase;
      if (camera) {
        cam.quaternion.copy(camera.quaternion);
        cam.position.copy(camera.position).sub(b);
        if (camera.fov !== lastFov || camera.aspect !== lastAspect || far !== lastFar) {
          cam.fov = camera.fov;
          cam.aspect = camera.aspect;
          cam.far = far;
          cam.updateProjectionMatrix();
          lastFov = camera.fov;
          lastAspect = camera.aspect;
          lastFar = far;
        }
      }
      sky.update(dt, cam.position, sunDir);
      if (bands) {
        _bandS.sunDir = sunDir; _bandS.sun = sunColor;
        _bandS.haze = fogU.fogColor ? fogU.fogColor.value : null;
        bands.update(dt, _bandZero, _bandS, _bandHor);
      }
      if (groundFn) {
        const g = groundFn(cam.position.x, cam.position.z);
        heightAboveGround = g != null ? Math.max(0, cam.position.y - g) : Math.max(0, cam.position.y);
      } else {
        heightAboveGround = Math.max(0, cam.position.y);
      }
      if (heatHaze && heatHaze.update) heatHaze.update(dt);
      updateShadow(cam.position);
    },

    render(r, target) {
      const rr = r || renderer;
      if (!rr) return;
      if (heatHaze && heatHaze.enabled && pc && typeof heatHaze.render === 'function') {
        heatHaze.render(rr, scene, cam, target || null, heightAboveGround);
      } else {
        rr.setRenderTarget(target || null);
        rr.clear();
        rr.render(scene, cam);
      }
      // [2026-12-19] 描く回数・三角形はステージを描いた直後に控える（main.js は毎コマの頭で renderer.info を 0 に戻すので、
      //   ?perf=1 が stats() を読む時点では 0 になっていた）
      const ri = rr.info && rr.info.render;
      if (ri) { _rendered.calls = ri.calls; _rendered.tris = ri.triangles; }
    },

    stats() {
      const info = renderer && renderer.info && renderer.info.render;
      _stats.calls = Math.max(info ? info.calls : 0, _rendered.calls);
      _stats.tris = Math.max(info ? info.triangles : 0, _rendered.tris);
      _stats.texMB = +(texBytes / (1024 * 1024)).toFixed(2);
      return _stats;
    },

    dispose() {
      sky.dispose();
      if (bands) bands.dispose();
      if (heatHaze && heatHaze.dispose) heatHaze.dispose();
      if (sun.shadow && sun.shadow.map) {
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
    },
  };
}
