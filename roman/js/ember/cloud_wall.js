// EMBER LINE — Cloud Wall module (Three.js r187, plain ES module)
// Thick cloud ellipsoid shell hiding the broken ring until the player flies through a beam-opened tunnel.
import * as THREE from 'three';

export const WALL = {
  radii: [1150, 650, 1150],   // outer ellipsoid radii (x, y, z) around center
  thick: 260,                 // shell thickness (m); the inside of the inner surface is clear air
  holeR0: 34,                 // visual hole radius right after opening (m)
  holeFastTo: 24,             // radius after the fast phase
  fastSec: 2.0,               // fast shrink phase
  closeSec: 22,               // total time from opening to fully closed
  passScale: 1.6,             // pass test radius = visual radius * passScale (generous)
  closeBehind: 1.0,           // seconds to seal the hole after the player has passed the inner surface
  openPower: 0.5,             // beams weaker than this do not open a hole
};

const DEFAULT_CENTER = [100, 732, -3790];

// Pre-allocated scratch vectors (zero allocation in update / blocks / whiteness / hides / hitByBeam)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _q1 = new THREE.Quaternion();

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix, iy) {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/** Generate a soft radial cloud puff DataTexture in pure JS (works in both Browser and Node). */
function createCloudPuffTexture(size = 64) {
  const data = new Uint8Array(size * size * 4);
  const half = size * 0.5;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5 - half) / half;
      const ny = (y + 0.5 - half) / half;
      const r = Math.hypot(nx, ny);
      const n =
        0.55 * valueNoise2(x * 0.11 + 3.1, y * 0.11 + 1.7) +
        0.30 * valueNoise2(x * 0.23 + 9.4, y * 0.23 + 5.2) +
        0.15 * valueNoise2(x * 0.45 + 1.2, y * 0.45 + 7.9);
      const falloff = Math.max(0, 1 - r);
      const alpha = Math.min(1, Math.max(0, falloff * falloff * (0.65 + 0.55 * n)));
      const shade = Math.round((0.86 + 0.14 * n) * 255);
      const idx = (y * size + x) * 4;
      data[idx] = shade;
      data[idx + 1] = shade;
      data[idx + 2] = Math.min(255, shade + 6);
      data[idx + 3] = Math.round(alpha * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const SHELL_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying vec3 vNormalW;
  void main() {
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SHELL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uLayer;
  uniform float uOpaque;
  uniform float uHoleOn;
  uniform vec3 uHolePos;
  uniform vec3 uHoleNormal;
  uniform float uHoleR;
  uniform vec3 uPuffPos;
  uniform float uPuffAmt;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying vec3 vNormalW;

  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
          mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
          mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * noise3(p);
      p = p * 2.03 + vec3(13.1, 7.7, 5.3);
      a *= 0.5;
    }
    return v;
  }

  uniform float uFade;
  uniform float uSwirl;
  uniform float uTwist;
  uniform vec3 uCenterW;
  void main() {
    vec3 p = vWorldPos;
    float n1, n2;
    if (uSwirl > 0.0) {
      // [2026-12-16] 渦：縦の軸まわりに回し、高さでずらす。横に長い模様（縦の細かさを上げる）で、回る雲の筋に見せる
      vec3 q = p - uCenterW;
      float sa = uTime * uSwirl + q.y * uTwist;
      float cs = cos(sa), sn = sin(sa);
      vec3 ps = vec3(cs * q.x - sn * q.z, q.y, sn * q.x + cs * q.z);
      n1 = fbm(vec3(ps.x * 0.0011, ps.y * 0.0042, ps.z * 0.0011) + vec3(0.0, uTime * 0.004, 0.0));
      n2 = fbm(vec3(ps.x * 0.0034, ps.y * 0.0110, ps.z * 0.0034) - vec3(uTime * 0.012, 0.0, uTime * 0.009));
    } else {
      n1 = fbm(p * 0.0022 + vec3(uTime * 0.015, uTime * 0.006, -uTime * 0.011));
      n2 = fbm(p * 0.0065 - vec3(uTime * 0.025, 0.0, uTime * 0.018));
    }
    float cloud = n1 * 0.65 + n2 * 0.35;

    // Hole cutout with swirling edge
    float rimGlow = 0.0;
    float holeAlpha = 1.0;
    if (uHoleOn > 0.5 && uHoleR > 0.01) {
      vec3 rel = p - uHolePos;
      float axial = dot(rel, -uHoleNormal);
      if (axial > -140.0 && axial < 340.0) {
        vec3 radial = rel - (-uHoleNormal) * axial;
        float dist = length(radial);
        vec3 refUp = abs(uHoleNormal.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 t1 = normalize(cross(refUp, uHoleNormal));
        vec3 t2 = cross(uHoleNormal, t1);
        float ang = atan(dot(radial, t2), dot(radial, t1)) + uTime * 1.15 - axial * 0.015;
        float swirl = sin(ang * 4.0 + n2 * 6.2831) * 0.08 + (n2 - 0.5) * 0.16;
        float effR = uHoleR * (0.96 + swirl);
        if (dist < effR) discard;
        float edge = smoothstep(effR, effR + max(14.0, uHoleR * 0.75), dist);
        holeAlpha = mix(0.25, 1.0, edge);
        rimGlow = (1.0 - edge) * 0.35;
      }
    }

    // Daytime sky cloud lighting: bright warm-white on top, cool grey-blue underneath
    vec3 nrm = normalize(vNormalW);
    float upFactor = clamp(nrm.y * 0.5 + 0.5, 0.0, 1.0);
    float sun = clamp(dot(nrm, normalize(vec3(0.35, 0.82, 0.45))) * 0.5 + 0.5, 0.0, 1.0);

    vec3 topBright = vec3(0.96, 0.97, 0.99);
    vec3 midCloud  = vec3(0.76, 0.81, 0.88);
    vec3 underBlue = vec3(0.42, 0.49, 0.59);

    vec3 col = mix(underBlue, midCloud, smoothstep(0.05, 0.65, upFactor));
    col = mix(col, topBright, smoothstep(0.35, 0.95, sun * 0.7 + cloud * 0.45));
    col += vec3(0.07, 0.08, 0.10) * (cloud - 0.5);
    col += vec3(0.20, 0.24, 0.28) * rimGlow;

    // Weak-beam puff highlight
    if (uPuffAmt > 0.01) {
      float pd = length(p - uPuffPos);
      float pf = exp(-pd * 0.018) * uPuffAmt;
      col += vec3(0.35, 0.38, 0.42) * pf;
    }

    float a = mix(0.38 + 0.34 * cloud, 1.0, uOpaque) * holeAlpha;
    if (uLayer > 0.5) {
      a *= (0.45 + 0.45 * cloud);
    }
    gl_FragColor = vec4(col, clamp(a, 0.0, 1.0) * uFade);
  }
`;

const TUNNEL_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const TUNNEL_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  float hash2(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
      mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  uniform float uFade;
  void main() {
    vec2 uv = vec2(vUv.x * 6.0 + uTime * 0.22 + vUv.y * 1.4, vUv.y * 3.5 - uTime * 0.15);
    float n = 0.6 * noise2(uv * 2.0) + 0.4 * noise2(uv * 4.5 + vec2(3.2, 1.7));
    float endFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
    vec3 col = mix(vec3(0.68, 0.74, 0.83), vec3(0.95, 0.97, 1.0), n);
    float a = (0.35 + 0.50 * n) * endFade;
    gl_FragColor = vec4(col, (a) * uFade);
  }
`;

const PUFF_VERT = /* glsl */ `
  attribute vec3 aOffset;
  attribute float aScale;
  attribute float aShade;
  uniform float uTime;
  uniform float uHoleOn;
  uniform vec3 uHolePos;
  uniform vec3 uHoleNormal;
  uniform float uHoleR;
  uniform float uSwirl;
  uniform float uTwist;
  varying vec2 vUv;
  varying float vShade;
  varying float vAlpha;

  void main() {
    vUv = uv;
    vShade = aShade;
    vec3 off = aOffset;
    if (uSwirl > 0.0) {   // [2026-12-16] 渦：外周の雲の塊を縦の軸まわりに回す（塊ごとに少し速さが違う）
      float sa = uTime * uSwirl * (0.75 + 0.5 * fract(aScale * 0.1371)) + off.y * uTwist;
      float cs = cos(sa), sn = sin(sa);
      off = vec3(cs * off.x - sn * off.z, off.y + sin(uTime * 0.11 + aScale) * 18.0, sn * off.x + cs * off.z);
    }
    vec3 centerW = (modelMatrix * vec4(off, 1.0)).xyz;
    float alpha = 1.0;
    if (uHoleOn > 0.5 && uHoleR > 0.01) {
      vec3 rel = centerW - uHolePos;
      float axial = dot(rel, -uHoleNormal);
      if (axial > -140.0 && axial < 320.0) {
        float dist = length(rel - (-uHoleNormal) * axial);
        alpha = smoothstep(uHoleR * 0.9, uHoleR * 1.7, dist);
      }
    }
    vAlpha = alpha;
    vec4 mvPos = viewMatrix * vec4(centerW, 1.0);
    float drift = sin(uTime * 0.25 + off.x * 0.01 + off.z * 0.01) * 4.0;
    mvPos.xy += position.xy * aScale + vec2(drift, drift * 0.5);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const PUFF_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  varying vec2 vUv;
  varying float vShade;
  varying float vAlpha;
  uniform float uFade;
  void main() {
    vec4 tex = texture2D(uMap, vUv);
    float a = tex.a * vAlpha * 0.62;
    if (a < 0.02) discard;
    vec3 lowCol = vec3(0.50, 0.57, 0.67);
    vec3 highCol = vec3(0.96, 0.97, 0.99);
    vec3 col = mix(lowCol, highCol, vShade) * tex.rgb;
    gl_FragColor = vec4(col, (a) * uFade);
  }
`;

const WISP_VERT = /* glsl */ `
  attribute float aAngle;
  attribute float aDepth;
  attribute float aSize;
  uniform float uTime;
  uniform float uHoleOn;
  uniform vec3 uHolePos;
  uniform vec3 uHoleNormal;
  uniform float uHoleR;
  varying vec2 vUv;
  varying float vAlpha;

  void main() {
    vUv = uv;
    if (uHoleOn < 0.5 || uHoleR < 0.1) {
      vAlpha = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    vec3 refUp = abs(uHoleNormal.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 t1 = normalize(cross(refUp, uHoleNormal));
    vec3 t2 = cross(uHoleNormal, t1);
    float ang = aAngle + uTime * (0.75 + 0.35 * sin(aAngle * 3.0)) - aDepth * 0.01;
    float r = uHoleR * (1.02 + 0.12 * sin(ang * 2.0 + uTime));
    vec3 posW = uHolePos - uHoleNormal * aDepth + (t1 * cos(ang) + t2 * sin(ang)) * r;
    vec4 mvPos = viewMatrix * vec4(posW, 1.0);
    mvPos.xy += position.xy * aSize * clamp(uHoleR / 24.0, 0.2, 1.5);
    vAlpha = 0.55;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const WISP_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  varying vec2 vUv;
  varying float vAlpha;
  uniform float uFade;
  void main() {
    vec4 tex = texture2D(uMap, vUv);
    float a = tex.a * vAlpha;
    if (a < 0.02) discard;
    gl_FragColor = vec4(vec3(0.92, 0.95, 0.99) * tex.rgb, (a) * uFade);
  }
`;

export class CloudWall {
  /**
   * @param {THREE.Object3D} parent
   * @param {{ pc?: boolean, center?: number[] | THREE.Vector3 }} [opts]
   */
  constructor(parent, opts = {}) {
    this.pc = opts.pc !== undefined ? !!opts.pc : true;
    const c = opts.center || DEFAULT_CENTER;
    this.center = Array.isArray(c)
      ? new THREE.Vector3(c[0], c[1], c[2])
      : new THREE.Vector3(c.x, c.y, c.z);

    // [2026-12-16] 大きさ・厚み・渦は呼ぶ側から変えられる（EMBER LINE は浮島とリングを広く囲む大きさ。本人「大きな雲もサイズアップ」「外周の雲は渦巻いている」）
    const RR = opts.radii || WALL.radii;
    this.thick = opts.thick || WALL.thick;
    this.swirl = opts.swirl || 0;   // 縦の軸まわりに回る速さ（rad/s）。0 なら回らない（元の見た目）
    this.twist = opts.twist || 0;   // 高さで回る角度がずれる量（rad/m）：渦の筋になる
    this.radii = new THREE.Vector3(RR[0], RR[1], RR[2]);
    this.innerRadii = new THREE.Vector3(
      Math.max(1, RR[0] - this.thick),
      Math.max(1, RR[1] - this.thick),
      Math.max(1, RR[2] - this.thick)
    );

    this._fade = { value: 1 }; // [雲の壁 一斉消去 2026-12-15] 全部の材質で共有する濃さ（1＝ふつう、0＝消えた）
    this.group = new THREE.Group();
    this.group.position.copy(this.center);
    if (parent && parent.add) parent.add(this.group);

    this._hasHole = false;
    this._holeOut = {
      pos: new THREE.Vector3(),
      normal: new THREE.Vector3(0, 0, 1),
      r: 0,
      passR: 0,
      age: 0,
      state: 'closed',
      urgency: 0,
    };
    this._heldR = 0;
    this._closeTimer = 0;
    this._time = 0;
    this._puffAmt = 0;
    this._puffPos = new THREE.Vector3();

    this._disposables = [];
    this._shellMats = [];
    this._puffMat = null;
    this._wispMat = null;
    this._tunnelMesh = null;

    this._buildVisuals();
  }

  _buildVisuals() {
    const puffTex = createCloudPuffTexture(64);
    this._disposables.push(puffTex);

    const segW = this.pc ? 64 : 32;
    const segH = this.pc ? 48 : 24;
    const baseSphere = new THREE.SphereGeometry(1, segW, segH);
    this._disposables.push(baseSphere);

    // Layered ellipsoid shells: PC uses 4 layers, Phone uses 2 layers (<= 1/4 cost)
    const layerFracs = this.pc ? [1.0, 0.66, 0.33, 0.0] : [1.0, 0.35];
    for (let i = 0; i < layerFracs.length; i++) {
      const f = layerFracs[i];
      const isOuter = i === 0;
      const mat = new THREE.ShaderMaterial({
        vertexShader: SHELL_VERT,
        fragmentShader: SHELL_FRAG,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: isOuter,
        uniforms: {
          uTime: { value: 0 },
          uLayer: { value: isOuter ? 0.0 : 1.0 },
          uOpaque: { value: isOuter ? 1.0 : 0.0 },
          uHoleOn: { value: 0.0 },
          uHolePos: { value: new THREE.Vector3() },
          uHoleNormal: { value: new THREE.Vector3(0, 0, 1) },
          uHoleR: { value: 0.0 },
          uPuffPos: { value: new THREE.Vector3() },
          uPuffAmt: { value: 0.0 },
          uFade: this._fade,
          uSwirl: { value: this.swirl }, uTwist: { value: this.twist }, uCenterW: { value: this.center },   // [2026-12-16] 渦
        },
      });
      this._shellMats.push(mat);
      this._disposables.push(mat);

      const mesh = new THREE.Mesh(baseSphere, mat);
      if (isOuter) this._outerMat = mat;
      const rx = this.innerRadii.x + (this.radii.x - this.innerRadii.x) * f;
      const ry = this.innerRadii.y + (this.radii.y - this.innerRadii.y) * f;
      const rz = this.innerRadii.z + (this.radii.z - this.innerRadii.z) * f;
      mesh.scale.set(rx, ry, rz);
      mesh.renderOrder = isOuter ? 1 : 2 + i;
      this.group.add(mesh);
    }

    // Tunnel lining cylinder (visible when hole is open)
    const tunGeo = new THREE.CylinderGeometry(1, 1, this.thick, this.pc ? 36 : 20, 6, true);
    this._disposables.push(tunGeo);
    const tunMat = new THREE.ShaderMaterial({
      vertexShader: TUNNEL_VERT,
      fragmentShader: TUNNEL_FRAG,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 }, uFade: this._fade },
    });
    this._tunnelMat = tunMat;
    this._disposables.push(tunMat);
    this._tunnelMesh = new THREE.Mesh(tunGeo, tunMat);
    this._tunnelMesh.visible = false;
    this._tunnelMesh.renderOrder = 3;
    this.group.add(this._tunnelMesh);

    // Outer surface rolling billboard cloud puffs (InstancedBufferGeometry; PC=720, Phone=160)
    // [2026-12-16] 大きな雲では塊を増やし（最大2.5倍）、足りないぶんは塊を大きくして同じくらいの隙間のなさにする
    const areaK = Math.max(1, (this.radii.x * this.radii.z + this.radii.y * (this.radii.x + this.radii.z)) / (1150 * 1150 + 650 * 2300));
    const countK = Math.min(2.5, areaK), sizeK = Math.sqrt(areaK / countK);
    const puffCount = Math.round((this.pc ? 720 : 160) * countK);
    const baseQuad = new THREE.PlaneGeometry(1, 1);
    const instGeo = new THREE.InstancedBufferGeometry();
    instGeo.index = baseQuad.index;
    instGeo.attributes.position = baseQuad.attributes.position;
    instGeo.attributes.uv = baseQuad.attributes.uv;
    baseQuad.dispose();

    const offsets = new Float32Array(puffCount * 3);
    const scales = new Float32Array(puffCount);
    const shades = new Float32Array(puffCount);
    const rng = makeRng(20261213);

    for (let i = 0; i < puffCount; i++) {
      // Uniform-ish distribution on unit sphere
      const u = rng() * 2 - 1;
      const theta = rng() * Math.PI * 2;
      const s = Math.sqrt(Math.max(0, 1 - u * u));
      const nx = s * Math.cos(theta);
      const ny = u;
      const nz = s * Math.sin(theta);
      const radialJitter = 0.96 + rng() * 0.08;
      offsets[i * 3] = nx * this.radii.x * radialJitter;
      offsets[i * 3 + 1] = ny * this.radii.y * radialJitter;
      offsets[i * 3 + 2] = nz * this.radii.z * radialJitter;
      scales[i] = (this.pc ? 190 : 250) * sizeK * (0.75 + rng() * 0.65);
      shades[i] = Math.min(1, Math.max(0, ny * 0.5 + 0.55 + (rng() - 0.5) * 0.15));
    }

    instGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
    instGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 1));
    instGeo.setAttribute('aShade', new THREE.InstancedBufferAttribute(shades, 1));
    instGeo.instanceCount = puffCount;
    this._disposables.push(instGeo);

    this._puffMat = new THREE.ShaderMaterial({
      vertexShader: PUFF_VERT,
      fragmentShader: PUFF_FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uMap: { value: puffTex },
        uFade: this._fade,
        uHoleOn: { value: 0.0 },
        uHolePos: { value: new THREE.Vector3() },
        uHoleNormal: { value: new THREE.Vector3(0, 0, 1) },
        uHoleR: { value: 0.0 },
        uSwirl: { value: this.swirl }, uTwist: { value: this.twist },   // [2026-12-16] 渦
      },
    });
    this._disposables.push(this._puffMat);

    const puffMesh = new THREE.Mesh(instGeo, this._puffMat);
    puffMesh.frustumCulled = false;
    puffMesh.renderOrder = 4;
    this.group.add(puffMesh);

    // Swirling hole rim wisps (PC=48, Phone=12)
    const wispCount = this.pc ? 48 : 12;
    const quad2 = new THREE.PlaneGeometry(1, 1);
    const wispGeo = new THREE.InstancedBufferGeometry();
    wispGeo.index = quad2.index;
    wispGeo.attributes.position = quad2.attributes.position;
    wispGeo.attributes.uv = quad2.attributes.uv;
    quad2.dispose();

    const wAngles = new Float32Array(wispCount);
    const wDepths = new Float32Array(wispCount);
    const wSizes = new Float32Array(wispCount);
    for (let i = 0; i < wispCount; i++) {
      wAngles[i] = (i / wispCount) * Math.PI * 2 + rng() * 0.3;
      wDepths[i] = rng() * this.thick;
      wSizes[i] = 20 + rng() * 24;
    }
    wispGeo.setAttribute('aAngle', new THREE.InstancedBufferAttribute(wAngles, 1));
    wispGeo.setAttribute('aDepth', new THREE.InstancedBufferAttribute(wDepths, 1));
    wispGeo.setAttribute('aSize', new THREE.InstancedBufferAttribute(wSizes, 1));
    wispGeo.instanceCount = wispCount;
    this._disposables.push(wispGeo);

    this._wispMat = new THREE.ShaderMaterial({
      vertexShader: WISP_VERT,
      fragmentShader: WISP_FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uMap: { value: puffTex },
        uFade: this._fade,
        uHoleOn: { value: 0.0 },
        uHolePos: { value: new THREE.Vector3() },
        uHoleNormal: { value: new THREE.Vector3(0, 0, 1) },
        uHoleR: { value: 0.0 },
      },
    });
    this._disposables.push(this._wispMat);

    const wispMesh = new THREE.Mesh(wispGeo, this._wispMat);
    wispMesh.frustumCulled = false;
    wispMesh.renderOrder = 5;
    this.group.add(wispMesh);
  }

  get hole() {
    return this._hasHole ? this._holeOut : null;
  }

  /**
   * Raycast against the outer ellipsoid. If power >= WALL.openPower, opens (or re-opens) the hole.
   * @param {THREE.Vector3} origin
   * @param {THREE.Vector3} dir (normalized)
   * @param {number} power (0..1)
   * @returns {boolean}
   */
  hitByBeam(origin, dir, power) {
    const rx = this.radii.x;
    const ry = this.radii.y;
    const rz = this.radii.z;

    const ox = (origin.x - this.center.x) / rx;
    const oy = (origin.y - this.center.y) / ry;
    const oz = (origin.z - this.center.z) / rz;

    const dx = dir.x / rx;
    const dy = dir.y / ry;
    const dz = dir.z / rz;

    const a = dx * dx + dy * dy + dz * dz;
    if (a <= 1e-12) return false;
    const b = ox * dx + oy * dy + oz * dz;
    const c = ox * ox + oy * oy + oz * oz - 1.0;
    const disc = b * b - a * c;
    if (disc < 0) return false;

    const sq = Math.sqrt(disc);
    const t0 = (-b - sq) / a;
    const t1 = (-b + sq) / a;
    if (t1 < 0) return false;

    const t = t0 >= 0 ? t0 : t1;
    _v1.set(origin.x + dir.x * t, origin.y + dir.y * t, origin.z + dir.z * t);

    if (power < WALL.openPower) {
      this._puffPos.copy(_v1);
      this._puffAmt = 1.0;
      return false;
    }

    const h = this._holeOut;
    h.pos.copy(_v1);
    h.normal.set(
      (_v1.x - this.center.x) / (rx * rx),
      (_v1.y - this.center.y) / (ry * ry),
      (_v1.z - this.center.z) / (rz * rz)
    ).normalize();
    h.r = WALL.holeR0;
    h.passR = WALL.holeR0 * WALL.passScale;
    h.age = 0;
    h.state = 'open';
    h.urgency = 0;
    this._hasHole = true;
    this._heldR = WALL.holeR0;
    this._closeTimer = 0;
    this._syncVisualHole();
    return true;
  }

  /**
   * True when pos is in the clear inner air (strictly inside the inner surface).
   * @param {THREE.Vector3} pos
   * @returns {boolean}
   */
  inside(pos) {
    const dx = (pos.x - this.center.x) / this.innerRadii.x;
    const dy = (pos.y - this.center.y) / this.innerRadii.y;
    const dz = (pos.z - this.center.z) / this.innerRadii.z;
    return dx * dx + dy * dy + dz * dz < 1.0;
  }

  /**
   * 0 outside and in clear inner air, rises to 1 in the middle of the shell.
   * @param {THREE.Vector3} pos
   * @returns {number}
   */
  whiteness(pos) {
    const cx = pos.x - this.center.x;
    const cy = pos.y - this.center.y;
    const cz = pos.z - this.center.z;

    const uOut = Math.sqrt(
      (cx / this.radii.x) ** 2 +
      (cy / this.radii.y) ** 2 +
      (cz / this.radii.z) ** 2
    );
    if (uOut >= 1.0) return 0;

    const uIn = Math.sqrt(
      (cx / this.innerRadii.x) ** 2 +
      (cy / this.innerRadii.y) ** 2 +
      (cz / this.innerRadii.z) ** 2
    );
    if (uIn <= 1.0) return 0;

    const dOut = 1.0 - uOut;
    const dIn = uIn - 1.0;
    const s = dOut / (dOut + dIn);
    return Math.sin(Math.PI * s);
  }

  /**
   * True if segment eye -> point crosses the shell.
   * @param {THREE.Vector3} eye
   * @param {THREE.Vector3} point
   * @returns {boolean}
   */
  hides(eye, point) {
    if (this.inside(eye) && this.inside(point)) return false;

    const rx = this.radii.x;
    const ry = this.radii.y;
    const rz = this.radii.z;

    const ex = (eye.x - this.center.x) / rx;
    const ey = (eye.y - this.center.y) / ry;
    const ez = (eye.z - this.center.z) / rz;

    const px = (point.x - this.center.x) / rx;
    const py = (point.y - this.center.y) / ry;
    const pz = (point.z - this.center.z) / rz;

    const dx = px - ex;
    const dy = py - ey;
    const dz = pz - ez;

    const a = dx * dx + dy * dy + dz * dz;
    if (a <= 1e-12) {
      return ex * ex + ey * ey + ez * ez <= 1.0 && !this.inside(eye);
    }

    const b = ex * dx + ey * dy + ez * dz;
    const c = ex * ex + ey * ey + ez * ez - 1.0;
    const disc = b * b - a * c;
    if (disc < 0) return false;

    const sq = Math.sqrt(disc);
    const t0 = (-b - sq) / a;
    const t1 = (-b + sq) / a;
    return t1 >= 0.0 && t0 <= 1.0;
  }

  /**
   * Collision: if sphere (pos, r) is inside the shell and not inside the open tunnel,
   * write a push-out vector to `out` and return true.
   * @param {THREE.Vector3} pos
   * @param {number} r
   * @param {THREE.Vector3} out
   * @returns {boolean}
   */
  blocks(pos, r, out) {
    const cx = pos.x - this.center.x;
    const cy = pos.y - this.center.y;
    const cz = pos.z - this.center.z;

    const rx = this.radii.x;
    const ry = this.radii.y;
    const rz = this.radii.z;

    const uOut = Math.sqrt((cx / rx) ** 2 + (cy / ry) ** 2 + (cz / rz) ** 2);
    const gxOut = cx / (rx * rx);
    const gyOut = cy / (ry * ry);
    const gzOut = cz / (rz * rz);
    const gLenOut = Math.sqrt(gxOut * gxOut + gyOut * gyOut + gzOut * gzOut);
    const distOut = gLenOut > 1e-12 ? ((uOut - 1.0) * uOut) / gLenOut : -Math.min(rx, ry, rz);

    if (distOut > r) return false;

    const irx = this.innerRadii.x;
    const iry = this.innerRadii.y;
    const irz = this.innerRadii.z;

    const uIn = Math.sqrt((cx / irx) ** 2 + (cy / iry) ** 2 + (cz / irz) ** 2);
    const gxIn = cx / (irx * irx);
    const gyIn = cy / (iry * iry);
    const gzIn = cz / (irz * irz);
    const gLenIn = Math.sqrt(gxIn * gxIn + gyIn * gyIn + gzIn * gzIn);
    const distIn = gLenIn > 1e-12 ? ((uIn - 1.0) * uIn) / gLenIn : -Math.min(irx, iry, irz);

    if (distIn < -r) return false;

    // Check if sphere fits inside the open tunnel
    if (this._hasHole && this._holeOut.state !== 'closed' && this._holeOut.passR > r) {
      const h = this._holeOut;
      _v1.set(pos.x - h.pos.x, pos.y - h.pos.y, pos.z - h.pos.z);
      const axial = -(_v1.x * h.normal.x + _v1.y * h.normal.y + _v1.z * h.normal.z);
      const perpSq = Math.max(0, _v1.lengthSq() - axial * axial);
      const maxPerp = h.passR - r;
      if (perpSq <= maxPerp * maxPerp) {
        return false;
      }
    }

    // Compute push-out vector (shortest exit: outer surface vs inner surface)
    if (out) {
      const pushOutMag = r - distOut;
      const pushInMag = r + distIn;
      if (pushOutMag <= pushInMag) {
        if (gLenOut > 1e-12) {
          out.set(gxOut / gLenOut, gyOut / gLenOut, gzOut / gLenOut).multiplyScalar(pushOutMag);
        } else {
          out.set(0, 0, pushOutMag);
        }
      } else {
        if (gLenIn > 1e-12) {
          out.set(-gxIn / gLenIn, -gyIn / gLenIn, -gzIn / gLenIn).multiplyScalar(pushInMag);
        } else {
          out.set(0, 0, -pushInMag);
        }
      }
    }
    return true;
  }

  /**
   * Advance cloud animation and hole lifecycle. Zero allocations.
   * @param {number} dt
   * @param {THREE.Vector3} [playerPos]
   */
  update(dt, playerPos) {
    if (dt < 0) dt = 0;
    this._time += dt;
    if (this._puffAmt > 0) {
      this._puffAmt = Math.max(0, this._puffAmt - dt * 1.4);
    }

    if (this._hasHole) {
      const h = this._holeOut;
      let inTunnel = false;
      let pastInner = false;

      if (playerPos) {
        pastInner = this.inside(playerPos);
        if (!pastInner && h.state !== 'closed' && h.passR > 0) {
          const cx = playerPos.x - this.center.x;
          const cy = playerPos.y - this.center.y;
          const cz = playerPos.z - this.center.z;
          const uOut = Math.sqrt(
            (cx / this.radii.x) ** 2 +
            (cy / this.radii.y) ** 2 +
            (cz / this.radii.z) ** 2
          );
          if (uOut <= 1.02) {
            _v1.set(playerPos.x - h.pos.x, playerPos.y - h.pos.y, playerPos.z - h.pos.z);
            const axial = -(_v1.x * h.normal.x + _v1.y * h.normal.y + _v1.z * h.normal.z);
            const perpSq = Math.max(0, _v1.lengthSq() - axial * axial);
            if (axial >= -h.passR * 0.5 && perpSq <= h.passR * h.passR) {
              inTunnel = true;
            }
          }
        }
      }

      if (h.state === 'open') {
        if (inTunnel) {
          h.state = 'held';
          this._heldR = h.r;
        } else {
          h.age += dt;
          if (h.age >= WALL.closeSec) {
            h.age = WALL.closeSec;
            h.r = 0;
            h.passR = 0;
            h.urgency = 1;
            h.state = 'closed';
          } else {
            h.urgency = Math.min(1, Math.max(0, h.age / WALL.closeSec));
            if (h.age <= WALL.fastSec) {
              const u = h.age / WALL.fastSec;
              const easeOut = 1.0 - (1.0 - u) * (1.0 - u);
              h.r = WALL.holeR0 + (WALL.holeFastTo - WALL.holeR0) * easeOut;
            } else {
              const v = (h.age - WALL.fastSec) / (WALL.closeSec - WALL.fastSec);
              h.r = WALL.holeFastTo * (1.0 - Math.pow(v, 2.5));
            }
            h.passR = h.r * WALL.passScale;
          }
        }
      } else if (h.state === 'held') {
        if (pastInner) {
          h.state = 'closing';
          this._closeTimer = 0;
          this._heldR = h.r;
        } else if (!inTunnel && playerPos) {
          // Player backed out before passing inner surface
          const cx = playerPos.x - this.center.x;
          const cy = playerPos.y - this.center.y;
          const cz = playerPos.z - this.center.z;
          const uOut = Math.sqrt(
            (cx / this.radii.x) ** 2 +
            (cy / this.radii.y) ** 2 +
            (cz / this.radii.z) ** 2
          );
          if (uOut > 1.05) {
            h.state = 'open';
          }
        }
      } else if (h.state === 'closing') {
        this._closeTimer += dt;
        const p = Math.min(1, this._closeTimer / WALL.closeBehind);
        h.r = this._heldR * (1.0 - p * p);
        h.passR = h.r * WALL.passScale;
        h.urgency = Math.max(h.urgency, p);
        if (this._closeTimer >= WALL.closeBehind) {
          h.r = 0;
          h.passR = 0;
          h.urgency = 1;
          h.state = 'closed';
        }
      }
    }

    this._syncVisualHole();
  }

  _syncVisualHole() {
    const active = this._hasHole && this._holeOut.state !== 'closed' && this._holeOut.r > 0.05;
    const h = this._holeOut;
    const onVal = active ? 1.0 : 0.0;

    for (let i = 0; i < this._shellMats.length; i++) {
      const u = this._shellMats[i].uniforms;
      u.uTime.value = this._time;
      u.uHoleOn.value = onVal;
      u.uHolePos.value.copy(h.pos);
      u.uHoleNormal.value.copy(h.normal);
      u.uHoleR.value = h.r;
      u.uPuffPos.value.copy(this._puffPos);
      u.uPuffAmt.value = this._puffAmt;
    }

    if (this._tunnelMat) {
      this._tunnelMat.uniforms.uTime.value = this._time;
    }
    if (this._tunnelMesh) {
      if (active) {
        this._tunnelMesh.visible = true;
        // Position tunnel midpoint inside group local space
        _v2.copy(h.pos).sub(this.center).addScaledVector(h.normal, -this.thick * 0.5);
        this._tunnelMesh.position.copy(_v2);
        _q1.setFromUnitVectors(_up, h.normal);
        this._tunnelMesh.quaternion.copy(_q1);
        this._tunnelMesh.scale.set(h.r, 1.0, h.r);
      } else {
        this._tunnelMesh.visible = false;
      }
    }

    if (this._puffMat) {
      const u = this._puffMat.uniforms;
      u.uTime.value = this._time;
      u.uHoleOn.value = onVal;
      u.uHolePos.value.copy(h.pos);
      u.uHoleNormal.value.copy(h.normal);
      u.uHoleR.value = h.r;
    }

    if (this._wispMat) {
      const u = this._wispMat.uniforms;
      u.uTime.value = this._time;
      u.uHoleOn.value = onVal;
      u.uHolePos.value.copy(h.pos);
      u.uHoleNormal.value.copy(h.normal);
      u.uHoleR.value = h.r;
    }
  }

  reset() {
    this._hasHole = false;
    this._holeOut.r = 0;
    this._holeOut.passR = 0;
    this._holeOut.age = 0;
    this._holeOut.state = 'closed';
    this._holeOut.urgency = 0;
    this._heldR = 0;
    this._closeTimer = 0;
    this._puffAmt = 0;
    this._syncVisualHole();
  }

  /** [雲の壁 一斉消去 2026-12-15] 雲全体の濃さ。0 で見えなくなる。 */
  setFade(f) {
    this._fade.value = Math.max(0, Math.min(1, f));
    this.group.visible = this._fade.value > 0.002;
    if (this._outerMat) this._outerMat.depthWrite = this._fade.value >= 0.999;
  }

  setVisible(on) {
    this.group.visible = !!on;
  }

  dispose() {
    if (this.group.parent) {
      this.group.parent.remove(this.group);
    }
    for (let i = 0; i < this._disposables.length; i++) {
      this._disposables[i].dispose();
    }
    this._disposables.length = 0;
    this._shellMats.length = 0;
  }
}
