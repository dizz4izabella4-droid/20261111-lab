// Space dust streaks (400 m wrapping box, sun-facing brightness) and translucent
// dust sheets (3..5 camera-facing noise quads with angle fade) (G18). Zero per-frame allocations.

import { getSharedAtlas, FX_CELL } from './stage_fx.js';
import { lookLevel } from './stage_look.js';

const DUST_VERT = /* glsl */ `
attribute vec3 aPos;
attribute vec2 aSizeAlpha;
uniform float uLookLevel;
uniform float uHalfBox;
varying vec2 vUv;
varying float vAlpha;
varying float vEdgeFade;

void main() {
  float sz = aSizeAlpha.x;
  vAlpha = aSizeAlpha.y;
  // Cell 0 (soft dot) in 4x4 shared atlas
  vUv = (uv + vec2(0.0, 3.0)) * 0.25;
  vec4 mvCenter = modelViewMatrix * vec4(aPos, 1.0);
  if (uLookLevel > 0.5) {
    float dist = length(mvCenter.xyz);
    vEdgeFade = smoothstep(4.0, 22.0, dist) * (1.0 - smoothstep(uHalfBox * 0.72, uHalfBox * 0.98, dist));
  } else {
    vEdgeFade = 1.0;
  }
  mvCenter.xy += position.xy * sz;
  gl_Position = projectionMatrix * mvCenter;
}
`;

const DUST_FRAG = /* glsl */ `
uniform sampler2D uAtlas;
uniform vec3 uColor;
uniform float uBright;
uniform float uLookLevel;
varying vec2 vUv;
varying float vAlpha;
varying float vEdgeFade;

void main() {
  vec4 t = texture2D(uAtlas, vUv);
  float a = t.a * vAlpha * uBright * vEdgeFade;
  if (a < 0.01) discard;
  vec3 col = uColor;
  if (uLookLevel > 1.5) {
    col = mix(col, col * vec3(1.12, 1.04, 0.92), clamp((uBright - 0.3) * 1.1, 0.0, 1.0));
  }
  gl_FragColor = vec4(col * uBright, a);
}
`;

/**
 * Space dust motes/streaks wrapping in a 400 m box around the camera.
 * Brightness increases when the camera faces the sun:
 *   brightness = 0.3 + 0.7 * max(0, dot(viewDir, sunDir))^4
 */
export class SpaceDust {
  constructor(THREE, opts = {}) {
    this.THREE = THREE;
    this.pc = opts.pc != null ? !!opts.pc : !opts.phone;
    this.max = Math.max(0, (opts.max ?? (this.pc ? 900 : 280)) | 0);
    this.cap = this.max;
    this.box = opts.box ?? 400;
    this.drift = opts.drift ?? 6;
    this.size = opts.size ?? 1.4;

    this._pos = new Float32Array(this.max * 3);
    this._vel = new Float32Array(this.max * 3);
    this._sa = new Float32Array(this.max * 2);

    const baseGeo = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = baseGeo.index;
    geo.attributes.position = baseGeo.attributes.position;
    geo.attributes.uv = baseGeo.attributes.uv;
    geo.instanceCount = this.cap;

    this._attrPos = new THREE.InstancedBufferAttribute(this._pos, 3);
    this._attrSA = new THREE.InstancedBufferAttribute(this._sa, 2);
    this._attrPos.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aPos', this._attrPos);
    geo.setAttribute('aSizeAlpha', this._attrSA);

    const col = new THREE.Color(opts.color ?? 0xd8e6f8);
    const atlas = getSharedAtlas(THREE, this.pc);

    const dLook = lookLevel('dustDepthLook', opts);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uAtlas: { value: atlas },
        uColor: { value: col },
        uBright: { value: 0.3 },
        uLookLevel: { value: dLook },
        uHalfBox: { value: this.box * 0.5 },
      },
      vertexShader: DUST_VERT,
      fragmentShader: DUST_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });

    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.name = 'stage_space_dust';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;

    this._baseGeo = baseGeo;
    this._geo = geo;
    this._seeded = false;
    this._rng = (opts.seed ?? 54321) >>> 0;
    this._viewDir = new THREE.Vector3(0, 0, -1);
    this._sunNorm = new THREE.Vector3(0.55, 0.48, -0.68).normalize();
    this.brightness = 0.3;
  }

  _rand() {
    this._rng = (this._rng * 1664525 + 1013904223) >>> 0;
    return (this._rng >>> 8) / 16777216;
  }

  get alive() {
    return this.cap;
  }

  setScale(factor) {
    this.cap = Math.max(0, Math.min(this.max, Math.floor(this.max * factor)));
    this._geo.instanceCount = this.cap;
  }

  update(dt, camera, sunDir) {
    if (!camera || this.cap <= 0) return;
    const camPos = camera.position;
    const half = this.box * 0.5;

    if (!this._seeded) {
      this._seeded = true;
      for (let i = 0; i < this.max; i++) {
        const i3 = i * 3;
        const i2 = i * 2;
        this._pos[i3] = camPos.x + (this._rand() - 0.5) * this.box;
        this._pos[i3 + 1] = camPos.y + (this._rand() - 0.5) * this.box;
        this._pos[i3 + 2] = camPos.z + (this._rand() - 0.5) * this.box;
        this._vel[i3] = (this._rand() - 0.5) * this.drift;
        this._vel[i3 + 1] = (this._rand() - 0.5) * this.drift;
        this._vel[i3 + 2] = (this._rand() - 0.5) * this.drift;
        this._sa[i2] = this.size * (0.55 + this._rand() * 0.9);
        this._sa[i2 + 1] = 0.25 + this._rand() * 0.55;
      }
      this._attrSA.needsUpdate = true;
    }

    if (sunDir) {
      this._sunNorm.copy(sunDir).normalize();
    }
    this._viewDir.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    const d = Math.max(0, this._viewDir.dot(this._sunNorm));
    const d2 = d * d;
    this.brightness = 0.3 + 0.7 * (d2 * d2);
    this.mat.uniforms.uBright.value = this.brightness;

    const n = this.cap;
    const box = this.box;
    for (let i = 0; i < n; i++) {
      const i3 = i * 3;
      let px = this._pos[i3] + this._vel[i3] * dt;
      let py = this._pos[i3 + 1] + this._vel[i3 + 1] * dt;
      let pz = this._pos[i3 + 2] + this._vel[i3 + 2] * dt;

      if (px - camPos.x > half) px -= box;
      else if (px - camPos.x < -half) px += box;
      if (py - camPos.y > half) py -= box;
      else if (py - camPos.y < -half) py += box;
      if (pz - camPos.z > half) pz -= box;
      else if (pz - camPos.z < -half) pz += box;

      this._pos[i3] = px;
      this._pos[i3 + 1] = py;
      this._pos[i3 + 2] = pz;
    }

    this._geo.instanceCount = n;
    this._attrPos.needsUpdate = true;
  }

  dispose() {
    this._baseGeo.dispose();
    this._geo.dispose();
    this.mat.dispose();
  }
}

// ---- Procedural tileable noise texture for DustSheets (works in Browser & Node) ----
function createNoiseTexture(THREE, size = 128) {
  const data = new Uint8Array(size * size * 4);
  const hash = (ix, iy) => {
    const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  };
  const vnoise = (x, y, per) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const x0 = ((ix % per) + per) % per;
    const y0 = ((iy % per) + per) % per;
    const x1 = (x0 + 1) % per;
    const y1 = (y0 + 1) % per;
    const a = hash(x0, y0);
    const b = hash(x1, y0);
    const c = hash(x0, y1);
    const d = hash(x1, y1);
    return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const n = 0.55 * vnoise(u * 4, v * 4, 4)
        + 0.30 * vnoise(u * 8, v * 8, 8)
        + 0.15 * vnoise(u * 16, v * 16, 16);
      // Radial soft mask so quad edges never show
      const dx = (u - 0.5) * 2;
      const dy = (v - 0.5) * 2;
      const r = Math.hypot(dx, dy);
      const mask = Math.max(0, Math.min(1, 1 - r * r));
      const a = Math.max(0, Math.min(255, Math.round(n * mask * 255)));
      const idx = (y * size + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = a;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const SHEET_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SHEET_FRAG = /* glsl */ `
uniform sampler2D uNoise;
uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;
uniform float uLookLevel;
varying vec2 vUv;

void main() {
  vec2 uv1 = vUv + vec2(uTime * 0.008, -uTime * 0.005);
  float n1 = texture2D(uNoise, uv1).a;
  float n = n1;
  vec3 col = uColor;
  float r = length(vUv - 0.5);
  float edge = 1.0 - smoothstep(uLookLevel > 0.5 ? 0.30 : 0.35, 0.5, r);
  if (uLookLevel > 1.5) {
    // Dual counter-drifting volumetric dust layer with subtle sunlit rim warmth (PC high)
    vec2 uv2 = vUv * 1.45 + vec2(-uTime * 0.0055, uTime * 0.0042) + vec2(0.37, 0.61);
    float n2 = texture2D(uNoise, uv2).a;
    n = clamp(n1 * 0.62 + n2 * 0.48, 0.0, 1.0);
    col = mix(col, col * vec3(1.10, 1.05, 0.98), clamp(n2 * 0.7, 0.0, 1.0));
  }
  float a = n * edge * uOpacity;
  if (a < 0.005) discard;
  gl_FragColor = vec4(col, a);
}
`;

function smoothstepVal(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * 3 to 5 large translucent dust veil quads around the stage that face the camera
 * and fade smoothly when viewed edge-on:
 *   fade = smoothstep(0.2, 0.6, |dot(quadNormal, viewDir)|)
 */
export class DustSheets {
  constructor(THREE, opts = {}) {
    this.THREE = THREE;
    this.pc = opts.pc != null ? !!opts.pc : !opts.phone;
    const count = Math.max(3, Math.min(5, (opts.count ?? (this.pc ? 5 : 3)) | 0));
    this.baseOpacity = opts.opacity ?? 0.16;
    this.size = opts.size ?? 900;

    this.group = new THREE.Group();
    this.group.name = 'stage_dust_sheets';

    this._tex = createNoiseTexture(THREE, this.pc ? 128 : 64);
    this._geo = new THREE.PlaneGeometry(this.size, this.size);
    this._sheets = [];

    const col = new THREE.Color(opts.color ?? 0x9bb8d4);
    const sLook = lookLevel('dustDepthLook', opts);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uNoise: { value: this._tex },
          uColor: { value: col },
          uOpacity: { value: this.baseOpacity },
          uTime: { value: i * 3.7 },
          uLookLevel: { value: sLook },
        },
        vertexShader: SHEET_VERT,
        fragmentShader: SHEET_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      });
      const mesh = new THREE.Mesh(this._geo, mat);
      const ang = (i / count) * Math.PI * 2;
      const dist = (opts.spread ?? 650) * (0.65 + (i % 3) * 0.25);
      mesh.position.set(Math.cos(ang) * dist, (i - count * 0.5) * 90, Math.sin(ang) * dist);
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      this.group.add(mesh);
      this._sheets.push({ mesh, mat, basePos: mesh.position.clone() });
    }

    this._viewDir = new THREE.Vector3();
    this._quadNormal = new THREE.Vector3();
    this._toCam = new THREE.Vector3();
  }

  update(dt, camera) {
    if (!camera) return;
    this._viewDir.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();

    for (let i = 0; i < this._sheets.length; i++) {
      const s = this._sheets[i];
      if (dt > 0) s.mat.uniforms.uTime.value += dt;

      // Gently orient quad toward camera while preserving grazing-angle fade
      this._toCam.copy(camera.position).sub(s.mesh.position);
      if (this._toCam.lengthSq() > 1) {
        s.mesh.lookAt(camera.position);
      }
      this._quadNormal.set(0, 0, 1).applyQuaternion(s.mesh.quaternion).normalize();
      const nd = Math.abs(this._quadNormal.dot(this._viewDir));
      const fade = smoothstepVal(0.2, 0.6, nd);
      s.mat.uniforms.uOpacity.value = this.baseOpacity * fade;
    }
  }

  dispose() {
    this._geo.dispose();
    this._tex.dispose();
    for (let i = 0; i < this._sheets.length; i++) {
      this._sheets[i].mat.dispose();
    }
    this._sheets.length = 0;
  }
}
