// [EMBER G7] Re-entry & cloud punch-through visual + procedural Web Audio FX
import * as THREE from 'three';

const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _q0 = new THREE.Quaternion();
const _fwd = new THREE.Vector3();
const _up = new THREE.Vector3();
const _right = new THREE.Vector3();

// ── GLSL: Aerodynamic Plasma Sheath ─────────────────────────────────────────
const PLASMA_VERT = /* glsl */ `
uniform float uTime;
uniform float uHeat;
uniform float uFlicker;
uniform float uLowDetail;
varying vec3 vLocalPos;
varying vec3 vNormal;
varying vec3 vViewDir;
varying float vBow;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float vnoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}

void main() {
  vLocalPos = position;
  // Nose is -Z, tail is +Z. Bow factor peaks at nose and tapers aft.
  vBow = clamp((-position.z + 18.0) / 34.0, 0.0, 1.0);
  float flow = position.z * 0.18 - uTime * 16.0;
  float n = vnoise(vec3(position.x * 0.25, position.y * 0.25, flow));
  if (uLowDetail < 0.5) {
    n = n * 0.65 + vnoise(vec3(position.x * 0.55, position.y * 0.55, flow * 1.9)) * 0.35;
  }
  float disp = (n - 0.45) * (0.55 + 1.45 * (1.0 - vBow)) * uHeat * (0.85 + 0.3 * uFlicker);
  vec3 displaced = position + normal * disp;

  vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const PLASMA_FRAG = /* glsl */ `
uniform float uTime;
uniform float uHeat;
uniform float uPeak;
uniform float uFlicker;
uniform float uLowDetail;
varying vec3 vLocalPos;
varying vec3 vNormal;
varying vec3 vViewDir;
varying float vBow;

float hash2(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float n2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
    mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.55;
  v += a * n2(p); p *= 2.05; a *= 0.5;
  v += a * n2(p);
  if (uLowDetail < 0.5) {
    p *= 2.1; a *= 0.5;
    v += a * n2(p);
  }
  return v;
}

void main() {
  if (uHeat <= 0.004) discard;
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewDir);
  float ndv = abs(dot(N, V));
  float fresnel = pow(1.0 - ndv, 1.75);

  float ang = atan(vLocalPos.y, vLocalPos.x);
  vec2 uv = vec2(ang * 2.4, vLocalPos.z * 0.14 - uTime * 9.5);
  float streaks = fbm(uv);
  float fine = n2(vec2(ang * 6.0, vLocalPos.z * 0.32 - uTime * 17.0));

  float bowCore = smoothstep(0.32, 0.96, vBow);
  float tailFade = smoothstep(-22.0, -4.0, -vLocalPos.z);
  float energy = (bowCore * 0.85 + fresnel * 0.95) * (0.55 + 0.75 * streaks) + fine * 0.18 * bowCore;
  energy *= tailFade * uHeat * (0.86 + 0.28 * uFlicker);

  // Temperature ramp: deep red -> fiery orange -> incandescent gold -> white-hot
  float temp = clamp(uHeat * 0.85 + bowCore * 0.42 + uPeak * 0.45 + (streaks - 0.5) * 0.25, 0.0, 1.0);
  vec3 cRed    = vec3(0.75, 0.09, 0.02);
  vec3 cOrange = vec3(1.00, 0.38, 0.05);
  vec3 cGold   = vec3(1.00, 0.78, 0.30);
  vec3 cWhite  = vec3(1.00, 0.97, 0.90);

  vec3 col = mix(cRed, cOrange, smoothstep(0.0, 0.42, temp));
  col = mix(col, cGold, smoothstep(0.38, 0.76, temp));
  col = mix(col, cWhite, smoothstep(0.70, 0.98, temp));

  float alpha = clamp(energy * 0.92, 0.0, 0.95);
  gl_FragColor = vec4(col * (1.15 + uPeak * 0.85), alpha);
}
`;

// ── GLSL: Bow Shock-Front Glow ──────────────────────────────────────────────
const SHOCK_VERT = /* glsl */ `
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const SHOCK_FRAG = /* glsl */ `
uniform float uTime;
uniform float uHeat;
uniform float uPeak;
uniform float uFlicker;
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec2 vUv;

void main() {
  if (uHeat <= 0.01) discard;
  float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewDir))), 1.35);
  float pulse = 0.78 + 0.22 * sin(uTime * 26.0 + vUv.x * 18.0);
  float ring = smoothstep(0.15, 0.85, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
  float inten = (rim * 0.8 + ring * 0.75) * pulse * uHeat * (0.85 + 0.35 * uFlicker);

  vec3 col = mix(vec3(1.0, 0.32, 0.04), vec3(1.0, 0.95, 0.84), clamp(uHeat * 0.65 + uPeak * 0.55, 0.0, 1.0));
  gl_FragColor = vec4(col * (1.4 + uPeak * 1.1), clamp(inten * 0.88, 0.0, 0.92));
}
`;

// ── GLSL: Long Burning Re-entry Trail Ribbon ────────────────────────────────
const TRAIL_VERT = /* glsl */ `
attribute float aAlong;
varying float vAlong;
varying vec2 vUv;
void main() {
  vAlong = aAlong;
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const TRAIL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uHeat;
uniform float uPeak;
uniform float uCool;
varying float vAlong;
varying vec2 vUv;

float hash2(vec2 p) {
  return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453);
}
float n2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
    mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

void main() {
  float vis = max(uHeat, uCool * 0.55);
  if (vis <= 0.005) discard;
  float across = abs(vUv.y - 0.5) * 2.0;
  float core = pow(max(0.0, 1.0 - across), 1.65);
  float tailFade = pow(max(0.0, 1.0 - vAlong), 1.35) * smoothstep(0.0, 0.05, vAlong);

  float turb = n2(vec2(vAlong * 14.0 - uTime * 11.0, vUv.y * 4.0));
  float streaks = 0.62 + 0.55 * turb;

  // Fire colour transitioning to cooling vapour during reveal
  vec3 cHot = mix(vec3(1.0, 0.96, 0.86), vec3(1.0, 0.44, 0.06), smoothstep(0.0, 0.45, vAlong));
  cHot = mix(cHot, vec3(0.68, 0.08, 0.02), smoothstep(0.42, 0.92, vAlong));
  vec3 cVapour = vec3(0.86, 0.90, 0.96);
  vec3 col = mix(cHot, cVapour, clamp(uCool * (0.4 + 0.6 * vAlong), 0.0, 0.92));

  float alpha = core * tailFade * streaks * vis * 0.9;
  gl_FragColor = vec4(col * (1.25 + uPeak * 0.7 - uCool * 0.45), clamp(alpha, 0.0, 0.92));
}
`;

// ── GLSL: Ablation Sparks & Hot Debris ──────────────────────────────────────
const SPARK_VERT = /* glsl */ `
attribute float aSeed;
attribute float aSize;
uniform float uHeat;
uniform float uPixelRatio;
varying float vSeed;
varying float vHeat;
void main() {
  vSeed = aSeed;
  vHeat = uHeat;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  float dist = max(12.0, -mvPos.z);
  gl_PointSize = clamp((aSize * uPixelRatio * 260.0) / dist, 1.5, 22.0);
  gl_Position = projectionMatrix * mvPos;
}
`;

const SPARK_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPeak;
varying float vSeed;
varying float vHeat;
void main() {
  if (vHeat <= 0.02) discard;
  vec2 p = gl_PointCoord - 0.5;
  // Slightly elongated spark ember
  p.x *= 1.8;
  float d = length(p);
  if (d > 0.5) discard;
  float glow = pow(1.0 - d * 2.0, 1.8);
  float tw = 0.65 + 0.35 * sin(uTime * 34.0 + vSeed * 62.8);
  vec3 col = mix(vec3(1.0, 0.36, 0.05), vec3(1.0, 0.96, 0.82), clamp(vSeed * 0.6 + uPeak * 0.5 + glow * 0.35, 0.0, 1.0));
  gl_FragColor = vec4(col * 1.6, glow * tw * vHeat);
}
`;

// ── GLSL: Volumetric-Style Cloud Punch-Through Wisps ────────────────────────
const CLOUD_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const CLOUD_FRAG = /* glsl */ `
uniform float uOpacity;
uniform vec3 uSunColor;
uniform vec3 uShadeColor;
uniform float uLowDetail;
varying vec2 vUv;

float hash2(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float n2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
    mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

void main() {
  if (uOpacity <= 0.004) discard;
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float n = n2(vUv * 4.2) * 0.65 + n2(vUv * 8.5) * 0.35;
  if (uLowDetail < 0.5) {
    n = n * 0.78 + n2(vUv * 16.0) * 0.22;
  }
  float mask = smoothstep(1.0, 0.12, r) * smoothstep(0.22, 0.85, n + (1.0 - r) * 0.35);
  vec3 col = mix(uShadeColor, uSunColor, clamp(vUv.y * 0.65 + n * 0.45, 0.0, 1.0));
  gl_FragColor = vec4(col, mask * uOpacity);
}
`;

function buildPlasmaGeometry(phone) {
  // Aerodynamic teardrop shell: nose at -16.5, wide around wingbox, tapering to +18
  const radialSegs = phone ? 14 : 26;
  const profile = [
    [0.02, -16.8],
    [1.6, -15.2],
    [4.0, -11.5],
    [6.6, -5.5],
    [8.2, 1.5],
    [7.4, 9.0],
    [4.4, 15.5],
    [0.5, 19.5],
  ];
  const pts = profile.map(([r, z]) => new THREE.Vector2(r, z));
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  // LatheGeometry revolves around +Y; rotate so axis aligns with +Z (nose at -Z)
  geo.rotateX(Math.PI / 2);
  // Slightly flatten vertically to hug fighter silhouette
  geo.scale(1.18, 0.62, 1.0);
  geo.computeVertexNormals();
  return geo;
}

function buildShockGeometry(phone) {
  const geo = new THREE.SphereGeometry(5.6, phone ? 14 : 24, phone ? 10 : 16, 0, Math.PI * 2, 0, Math.PI * 0.52);
  geo.rotateX(-Math.PI / 2);
  geo.scale(1.35, 0.82, 0.85);
  geo.translate(0, 0, -13.2);
  return geo;
}

function createCrossedRibbon(segCount, mat) {
  // Two crossed strips (horizontal + vertical) so the trail reads from any camera angle
  const vertCount = (segCount + 1) * 4;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const along = new Float32Array(vertCount);
  const indices = [];

  for (let i = 0; i <= segCount; i++) {
    const u = i / segCount;
    const base = i * 4;
    for (let k = 0; k < 4; k++) {
      along[base + k] = u;
      uvs[(base + k) * 2] = u;
      uvs[(base + k) * 2 + 1] = (k % 2 === 0) ? 0 : 1;
    }
    if (i < segCount) {
      // Strip 0 (horizontal)
      const a0 = base, b0 = base + 1, c0 = base + 4, d0 = base + 5;
      indices.push(a0, b0, c0, b0, d0, c0);
      // Strip 1 (vertical)
      const a1 = base + 2, b1 = base + 3, c1 = base + 6, d1 = base + 7;
      indices.push(a1, b1, c1, b1, d1, c1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aAlong', new THREE.BufferAttribute(along, 1));
  geo.setIndex(indices);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  const pts = Array.from({ length: segCount + 1 }, () => new THREE.Vector3());
  return { mesh, geo, positions, pts, segCount, initialized: false };
}

function updateRibbonGeometry(ribbon, headPos, rightVec, upVec, widthBase) {
  const { pts, positions, segCount, geo } = ribbon;
  if (!ribbon.initialized) {
    for (let i = 0; i <= segCount; i++) pts[i].copy(headPos);
    ribbon.initialized = true;
  } else {
    for (let i = segCount; i > 0; i--) pts[i].copy(pts[i - 1]);
    pts[0].copy(headPos);
  }
  for (let i = 0; i <= segCount; i++) {
    const u = i / segCount;
    const w = widthBase * (0.45 + 1.45 * Math.pow(u, 0.7));
    const p = pts[i];
    const base = i * 4 * 3;
    // Horizontal pair
    positions[base + 0] = p.x - rightVec.x * w;
    positions[base + 1] = p.y - rightVec.y * w;
    positions[base + 2] = p.z - rightVec.z * w;
    positions[base + 3] = p.x + rightVec.x * w;
    positions[base + 4] = p.y + rightVec.y * w;
    positions[base + 5] = p.z + rightVec.z * w;
    // Vertical pair
    positions[base + 6] = p.x - upVec.x * w;
    positions[base + 7] = p.y - upVec.y * w;
    positions[base + 8] = p.z - upVec.z * w;
    positions[base + 9] = p.x + upVec.x * w;
    positions[base + 10] = p.y + upVec.y * w;
    positions[base + 11] = p.z + upVec.z * w;
  }
  geo.attributes.position.needsUpdate = true;
}

// ── Procedural Web Audio Layer (zero external audio files) ──────────────────
class DescentSynth {
  constructor(audio) {
    this.audio = audio;
    this.ready = false;
    this.roarGain = null;
    this.roarFilter = null;
    this.windGain = null;
    this.windFilter = null;
  }

  _ensure() {
    if (this.ready) return true;
    const ctx = this.audio && this.audio.ctx;
    if (!ctx || typeof ctx.createBuffer !== 'function') return false;
    try {
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.08) * 1.4));
      }

      const srcRoar = ctx.createBufferSource();
      srcRoar.buffer = buf;
      srcRoar.loop = true;
      const fRoar = ctx.createBiquadFilter();
      fRoar.type = 'lowpass';
      fRoar.frequency.value = 180;
      fRoar.Q.value = 1.6;
      const gRoar = ctx.createGain();
      gRoar.gain.value = 0;
      srcRoar.connect(fRoar).connect(gRoar).connect(ctx.destination);
      srcRoar.start();

      const srcWind = ctx.createBufferSource();
      srcWind.buffer = buf;
      srcWind.loop = true;
      const fWind = ctx.createBiquadFilter();
      fWind.type = 'bandpass';
      fWind.frequency.value = 520;
      fWind.Q.value = 0.9;
      const gWind = ctx.createGain();
      gWind.gain.value = 0;
      srcWind.connect(fWind).connect(gWind).connect(ctx.destination);
      srcWind.start();

      this.roarGain = gRoar;
      this.roarFilter = fRoar;
      this.windGain = gWind;
      this.windFilter = fWind;
      this.ready = true;
      return true;
    } catch {
      return false;
    }
  }

  update(burn, cloudDensity, flicker, muted) {
    if (burn <= 0.01 && cloudDensity <= 0.01) {
      if (this.ready) {
        const t = this.audio.ctx.currentTime;
        this.roarGain.gain.setTargetAtTime(0, t, 0.12);
        this.windGain.gain.setTargetAtTime(0, t, 0.12);
      }
      return;
    }
    if (!this._ensure()) return;
    const t = this.audio.ctx.currentTime;
    const worldMuted = muted || !!(this.audio && this.audio.worldMuted);
    const roarTarget = worldMuted ? 0 : Math.min(0.22, burn * (0.14 + 0.08 * flicker));
    const windTarget = worldMuted ? 0 : Math.min(0.16, cloudDensity * 0.15);
    this.roarGain.gain.setTargetAtTime(roarTarget, t, 0.08);
    this.roarFilter.frequency.setTargetAtTime(140 + burn * 520 + flicker * 140, t, 0.08);
    this.windGain.gain.setTargetAtTime(windTarget, t, 0.1);
    this.windFilter.frequency.setTargetAtTime(380 + cloudDensity * 680, t, 0.1);
  }
}

export function createDescentFx({ scene, audio = null, phone = false }) {
  const root = new THREE.Group();
  root.name = 'descentFxRoot';
  root.visible = false;
  if (scene && scene.add) scene.add(root);

  const lowDetail = phone ? 1.0 : 0.0;

  // 1. Plasma sheath material & meshes (lead + 2 wingmen)
  const plasmaMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uHeat: { value: 0 },
      uPeak: { value: 0 },
      uFlicker: { value: 0 },
      uLowDetail: { value: lowDetail },
    },
    vertexShader: PLASMA_VERT,
    fragmentShader: PLASMA_FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const plasmaGeo = buildPlasmaGeometry(phone);
  const leadGroup = new THREE.Group();
  const leadSheath = new THREE.Mesh(plasmaGeo, plasmaMat);
  leadSheath.renderOrder = 7;
  leadGroup.add(leadSheath);

  // 2. Bow shock-front glow + inner canopy/hull heat glow
  const shockMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uHeat: { value: 0 },
      uPeak: { value: 0 },
      uFlicker: { value: 0 },
    },
    vertexShader: SHOCK_VERT,
    fragmentShader: SHOCK_FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const shockGeo = buildShockGeometry(phone);
  const leadShock = new THREE.Mesh(shockGeo, shockMat);
  leadShock.renderOrder = 8;
  leadGroup.add(leadShock);

  // Dynamic re-entry glow light illuminating hull & nearby wingmen (PC only for max 30fps headroom on phone)
  const heatLight = phone ? null : new THREE.PointLight(0xff7a22, 0, 140, 1.4);
  // [2026-12-14 フリーズ対策] 光は root の外（シーン直下）に置き、EMBER LINE の間は常に「数に入った」ままにする。
  // 降下が始まった瞬間に光の数が変わると、three.js が画面のすべての材質を作り直し、PC で長く止まる（リング1でのフリーズ）。
  if (heatLight) {
    heatLight.visible = false;
    if (scene && scene.add) scene.add(heatLight);
  }
  const _hlOff = new THREE.Vector3(0, 1.5, -14);
  root.add(leadGroup);

  // Wingmen sheaths (2)
  const wingSheaths = [];
  for (let i = 0; i < 2; i++) {
    const wg = new THREE.Group();
    const ws = new THREE.Mesh(plasmaGeo, plasmaMat);
    ws.scale.setScalar(0.92);
    const wsh = new THREE.Mesh(shockGeo, shockMat);
    wsh.scale.setScalar(0.92);
    wg.add(ws, wsh);
    wg.visible = false;
    root.add(wg);
    wingSheaths.push(wg);
  }

  // 3. Long burning trails (lead + 2 wingmen)
  const trailMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uHeat: { value: 0 },
      uPeak: { value: 0 },
      uCool: { value: 0 },
    },
    vertexShader: TRAIL_VERT,
    fragmentShader: TRAIL_FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ribbonSegs = phone ? 18 : 36;
  const leadRibbon = createCrossedRibbon(ribbonSegs, trailMat);
  const wingRibbons = [
    createCrossedRibbon(ribbonSegs, trailMat),
    createCrossedRibbon(ribbonSegs, trailMat),
  ];
  root.add(leadRibbon.mesh, wingRibbons[0].mesh, wingRibbons[1].mesh);

  // 4. Ablation sparks & debris (in lead aircraft local space)
  const sparkCount = phone ? 140 : 420;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkVel = new Float32Array(sparkCount * 3);
  const sparkSeed = new Float32Array(sparkCount);
  const sparkSize = new Float32Array(sparkCount);
  for (let i = 0; i < sparkCount; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = 1.6 + Math.random() * 9.5;
    sparkPos[i * 3 + 0] = Math.cos(ang) * rad;
    sparkPos[i * 3 + 1] = Math.sin(ang) * rad * 0.65;
    sparkPos[i * 3 + 2] = -18 + Math.random() * 75;
    sparkVel[i * 3 + 0] = (Math.random() - 0.5) * 14;
    sparkVel[i * 3 + 1] = (Math.random() - 0.5) * 10;
    sparkVel[i * 3 + 2] = 95 + Math.random() * 140;
    sparkSeed[i] = Math.random();
    sparkSize[i] = 1.4 + Math.random() * 2.8;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('aSeed', new THREE.BufferAttribute(sparkSeed, 1));
  sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(sparkSize, 1));
  const sparkMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uHeat: { value: 0 },
      uPeak: { value: 0 },
      uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2) : 1 },
    },
    vertexShader: SPARK_VERT,
    fragmentShader: SPARK_FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.frustumCulled = false;
  sparks.renderOrder = 9;
  leadGroup.add(sparks);

  // 5. Cloud punch-through wisps (world space billboards around dive path)
  const cloudCount = phone ? 26 : 64;
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 0 },
      uSunColor: { value: new THREE.Color(0xfff6e8) },
      uShadeColor: { value: new THREE.Color(0x9fb5cc) },
      uLowDetail: { value: lowDetail },
    },
    vertexShader: CLOUD_VERT,
    fragmentShader: CLOUD_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const cloudGeo = new THREE.PlaneGeometry(1, 1);
  const cloudGroup = new THREE.Group();
  const cloudCards = [];
  for (let i = 0; i < cloudCount; i++) {
    const m = new THREE.Mesh(cloudGeo, cloudMat);
    const sc = 42 + Math.random() * 95;
    m.scale.set(sc * 1.4, sc, 1);
    m.rotation.z = Math.random() * Math.PI * 2;
    m.renderOrder = 5;
    const offset = new THREE.Vector3(
      (Math.random() - 0.5) * 280,
      (Math.random() - 0.5) * 110,
      -30 - Math.random() * 420
    );
    cloudCards.push({ mesh: m, offset, speed: 0.7 + Math.random() * 0.7 });
    cloudGroup.add(m);
  }
  cloudGroup.visible = false;
  root.add(cloudGroup);

  const synth = new DescentSynth(null);   // [G7 合体] 突入の轟音・風音は鳴らさない（本人の「突入時の変な効果音カット」に合わせる。戻すなら audio を渡す）
  let elapsed = 0;
  let trailAccum = 0;

  return {
    root,
    resetTrails() {
      leadRibbon.initialized = false;
      wingRibbons[0].initialized = false;
      wingRibbons[1].initialized = false;
    },
    /** [2026-12-14] 降下のある話の間だけ光を数に入れる（話の始まりの暗転中に切り替える） */
    armLight(on) { if (heatLight) { heatLight.visible = !!on; heatLight.intensity = 0; } },
    /** [2026-12-14] 炎の材質を前もって作っておく（降下の始まりで止まらないように） */
    prewarm(renderer, camera, mainScene) {
      if (!renderer || !renderer.compile || !camera) return;
      const vis = [];
      root.traverse(o => { vis.push([o, o.visible]); o.visible = true; });
      try { renderer.compile(root, camera, mainScene || scene); } catch (e) { console.warn('descent fx prewarm', e); }
      for (const [o, v] of vis) o.visible = v;
    },
    setActive(on) {
      root.visible = !!on;
      if (!on) {
        if (heatLight) heatLight.intensity = 0;
        cloudGroup.visible = false;
        synth.update(0, 0, 0, true);
      }
    },
    update(dt, {
      player,
      wing = null,
      heat = 0,
      peak = 0,
      cool = 0,
      flicker = 0,
      cloudDensity = 0,
      inCockpit = false,
      inFlamesMuted = false,
      sunColor = null,
      shadeColor = null,
      camera = null,
    }) {
      elapsed += dt;
      root.visible = true;

      // Align lead FX group with player aircraft
      leadGroup.position.copy(player.pos);
      leadGroup.quaternion.copy(player.quat);
      // In cockpit view, hide the sheath & bow shock so they don't clip the camera, keep sparks streaming past
      leadSheath.visible = !inCockpit && heat > 0.01;
      leadShock.visible = !inCockpit && heat > 0.02;
      sparks.visible = heat > 0.02;

      plasmaMat.uniforms.uTime.value = elapsed;
      plasmaMat.uniforms.uHeat.value = heat;
      plasmaMat.uniforms.uPeak.value = peak;
      plasmaMat.uniforms.uFlicker.value = flicker;

      shockMat.uniforms.uTime.value = elapsed;
      shockMat.uniforms.uHeat.value = heat;
      shockMat.uniforms.uPeak.value = peak;
      shockMat.uniforms.uFlicker.value = flicker;

      trailMat.uniforms.uTime.value = elapsed;
      trailMat.uniforms.uHeat.value = heat;
      trailMat.uniforms.uPeak.value = peak;
      trailMat.uniforms.uCool.value = cool;

      sparkMat.uniforms.uTime.value = elapsed;
      sparkMat.uniforms.uHeat.value = heat;
      sparkMat.uniforms.uPeak.value = peak;

      if (heatLight) {
        heatLight.position.copy(_hlOff).applyQuaternion(player.quat).add(player.pos);
        heatLight.intensity = heat * (18 + peak * 28 + flicker * 12);
        heatLight.color.setRGB(1.0, 0.42 + heat * 0.35 + peak * 0.22, 0.12 + peak * 0.72);
      }

      // Update ablation sparks streaming aft (+Z)
      if (sparks.visible) {
        const speedMul = 0.7 + heat * 1.4;
        for (let i = 0; i < sparkCount; i++) {
          const idx = i * 3;
          sparkPos[idx + 0] += sparkVel[idx + 0] * dt * speedMul;
          sparkPos[idx + 1] += sparkVel[idx + 1] * dt * speedMul;
          sparkPos[idx + 2] += sparkVel[idx + 2] * dt * speedMul;
          if (sparkPos[idx + 2] > 62) {
            const ang = Math.random() * Math.PI * 2;
            const rad = inCockpit ? (3.2 + Math.random() * 8.0) : (1.2 + Math.random() * 7.5);
            sparkPos[idx + 0] = Math.cos(ang) * rad;
            sparkPos[idx + 1] = Math.sin(ang) * rad * 0.65;
            sparkPos[idx + 2] = -18 - Math.random() * 8;
          }
        }
        sparkGeo.attributes.position.needsUpdate = true;
      }

      // Compute basis vectors for ribbons & wingmen
      _fwd.set(0, 0, -1).applyQuaternion(player.quat);
      _up.set(0, 1, 0).applyQuaternion(player.quat);
      _right.set(1, 0, 0).applyQuaternion(player.quat);

      const wingUnits = Array.isArray(wing) ? wing : (wing && wing.units ? wing.units : []);
      for (let i = 0; i < 2; i++) {
        const wu = wingUnits[i];
        const showW = !!(wu && wu.pos && heat > 0.02);
        wingSheaths[i].visible = showW;
        if (showW) {
          wingSheaths[i].position.copy(wu.pos);
          if (wu.quat) wingSheaths[i].quaternion.copy(wu.quat);
          else wingSheaths[i].quaternion.copy(player.quat);
        }
      }

      // Update ribbon trails at ~60Hz (or ~30Hz on phone)
      const trailVisible = (heat > 0.01 || cool > 0.01) && !inCockpit;
      leadRibbon.mesh.visible = trailVisible;
      trailAccum += dt;
      const step = phone ? 0.032 : 0.016;
      if (trailAccum >= step) {
        trailAccum = 0;
        _v0.copy(player.pos).addScaledVector(_fwd, -11);
        updateRibbonGeometry(leadRibbon, _v0, _right, _up, 5.2 + heat * 3.5);
        for (let i = 0; i < 2; i++) {
          const wu = wingUnits[i];
          const wVis = !!(wu && wu.pos && (heat > 0.01 || cool > 0.01));
          wingRibbons[i].mesh.visible = wVis;
          if (wVis) {
            _v1.copy(wu.pos).addScaledVector(_fwd, -10);
            updateRibbonGeometry(wingRibbons[i], _v1, _right, _up, 4.0 + heat * 2.8);
          }
        }
      }

      // Cloud punch-through wisps
      cloudGroup.visible = cloudDensity > 0.01;
      if (cloudGroup.visible) {
        cloudMat.uniforms.uOpacity.value = Math.min(0.62, cloudDensity * 0.58);
        if (sunColor) cloudMat.uniforms.uSunColor.value.copy(sunColor);
        if (shadeColor) cloudMat.uniforms.uShadeColor.value.copy(shadeColor);

        const speed = Math.max(180, player.vel ? player.vel.length() : 280);
        for (let i = 0; i < cloudCount; i++) {
          const c = cloudCards[i];
          c.offset.z += speed * dt * c.speed * 0.9;
          if (c.offset.z > 45) {
            c.offset.z = -320 - Math.random() * 140;
            c.offset.x = (Math.random() - 0.5) * 260;
            c.offset.y = (Math.random() - 0.5) * 95;
          }
          _v2.copy(player.pos)
            .addScaledVector(_right, c.offset.x)
            .addScaledVector(_up, c.offset.y)
            .addScaledVector(_fwd, -c.offset.z);
          c.mesh.position.copy(_v2);
          if (camera) c.mesh.quaternion.copy(camera.quaternion);
          else c.mesh.quaternion.copy(player.quat);
        }
      }

      synth.update(heat, cloudDensity, flicker, inFlamesMuted);
    },
  };
}
