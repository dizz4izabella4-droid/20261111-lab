// [EMBER G9] Visual effects & synthesized ambient audio for the EMBER LINE return flight.
// Pure procedural DataTextures (Node-safe, zero external assets), PC & phone quality tiers,
// zero per-frame memory allocations in update().
import * as THREE from 'three';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m4 = new THREE.Matrix4();
const _scale = new THREE.Vector3();
const _cWarmSun = new THREE.Color(0xffb86c);
const _cColdSun = new THREE.Color(0x88a4c2);
const _cWarmTop = new THREE.Color(0xffe6c2);
const _cWarmBot = new THREE.Color(0x524b63);
const _cColdTop = new THREE.Color(0x9fb2c8);
const _cColdBot = new THREE.Color(0x283446);
const _cWarmSkyHor = new THREE.Color(0xff9c54);
const _cColdSkyHor = new THREE.Color(0x4a6380);
const _cSkyZen = new THREE.Color(0x03060f);
const _cHazeWarm = new THREE.Color(0xd99b6a);
const _cHazeCold = new THREE.Color(0x4c5e74);
const _cThrWarm = new THREE.Color(0x88d4ff);
const _cThrCold = new THREE.Color(0x6da6d8);
const _cTrailWarm = new THREE.Color(0xffe9d2);
const _cTrailCold = new THREE.Color(0xaec2d8);
const _sunState = {
  dir: new THREE.Vector3(-0.55, 0.22, -0.80).normalize(),
  sunCol: new THREE.Color(0xffb86c),
  zen: new THREE.Color(0x1a2a60),
  hor: new THREE.Color(0xdca878),
  mid: new THREE.Color(0x5e7ca8),
};

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Deterministic PRNG for procedural textures & layout
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix, iy) {
  const s = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valNoise(x, y, period) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const x0 = ((ix % period) + period) % period;
  const y0 = ((iy % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const a = hash2(x0, y0);
  const b = hash2(x1, y0);
  const c = hash2(x0, y1);
  const d = hash2(x1, y1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function makeCloudPuffTex(size) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ny = (y + 0.5) / size;
    const dy = ny * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size;
      const dx = nx * 2 - 1;
      const r = Math.hypot(dx, dy);
      const n = valNoise(nx * 5, ny * 5, 5) * 0.58 + valNoise(nx * 11, ny * 11, 11) * 0.30 + valNoise(nx * 23, ny * 23, 23) * 0.12;
      const edge = 1 - smoothstep(0.28, 0.96, r + (n - 0.5) * 0.32);
      const a = clamp(edge * (0.72 + 0.28 * n), 0, 1);
      const lit = clamp(0.62 + 0.38 * (1 - ny) + (n - 0.5) * 0.18, 0, 1);
      const o = (y * size + x) * 4;
      data[o] = Math.round(lit * 255);
      data[o + 1] = Math.round(lit * 255);
      data[o + 2] = Math.round(lit * 255);
      data[o + 3] = Math.round(a * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

function makeGlowTex(size) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const dy = ((y + 0.5) / size) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const dx = ((x + 0.5) / size) * 2 - 1;
      const r = Math.hypot(dx, dy);
      const core = Math.exp(-r * r * 6.5);
      const halo = Math.exp(-r * 2.8) * (1 - smoothstep(0.65, 1.0, r));
      const v = clamp(core * 0.85 + halo * 0.45, 0, 1);
      const o = (y * size + x) * 4;
      data[o] = 255;
      data[o + 1] = 255;
      data[o + 2] = 255;
      data[o + 3] = Math.round(v * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function makeShaftTex(w, h) {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    const vFade = smoothstep(0.0, 0.22, v) * (1 - smoothstep(0.55, 1.0, v));
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const cx = Math.abs(u * 2 - 1);
      const hFade = Math.pow(Math.max(0, 1 - cx), 1.8);
      const stria = 0.72 + 0.28 * Math.sin(u * 28.0) * Math.sin(u * 11.0 + 1.2);
      const a = clamp(vFade * hFade * stria, 0, 1);
      const o = (y * w + x) * 4;
      data[o] = 255;
      data[o + 1] = 255;
      data[o + 2] = 255;
      data[o + 3] = Math.round(a * 255);
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const CLOUD_SEA_VERT = /* glsl */`
varying vec3 vWorldPos;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const CLOUD_SEA_FRAG = /* glsl */`
uniform float uTime;
uniform float uLayerFrac;
uniform float uOpacity;
uniform float uCover;
uniform float uRimStrength;
uniform vec2 uOffsetXZ;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uTopCol;
uniform vec3 uBotCol;
uniform vec3 uCamLocal;
varying vec3 vWorldPos;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 p = (vUv - 0.5) * 14000.0 + uOffsetXZ;
  float dist = length(vUv - 0.5) * 2.0;
  float radFade = 1.0 - smoothstep(0.55, 1.0, dist);
  if (radFade <= 0.001) discard;

  vec2 uv = p * 0.00058 + vec2(uTime * 0.006, -uTime * 0.0025) + vec2(uLayerFrac * 1.37, uLayerFrac * 0.71);
  float n = fbm(uv);
  float d = smoothstep(uCover, uCover + 0.36, n);
  if (d <= 0.005) discard;

  // Directional self-shadow along sun XZ
  vec2 sunStep = normalize(uSunDir.xz + vec2(1e-4)) * 0.24;
  float nSun = fbm(uv + sunStep);
  float shade = clamp(0.5 + (n - nSun) * 2.2, 0.0, 1.0);

  vec3 viewDir = normalize(vWorldPos - uCamLocal);
  float fwdScatter = pow(max(dot(viewDir, uSunDir), 0.0), 5.0);
  float silverRim = d * (1.0 - d) * 4.0;

  vec3 col = mix(uBotCol, uTopCol, clamp(uLayerFrac * 0.65 + shade * 0.55, 0.0, 1.0));
  col += uSunCol * (fwdScatter * 0.55 + silverRim * 0.42 * uRimStrength);

  // Soft vertical proximity fade so passing through the deck has no hard slice
  float dy = abs(vWorldPos.y - uCamLocal.y);
  float proxFade = smoothstep(10.0, 65.0, dy);
  float alpha = d * radFade * uOpacity * (0.35 + 0.65 * proxFade);
  gl_FragColor = vec4(col, alpha);
}
`;

const SKY_DOME_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SKY_DOME_FRAG = /* glsl */`
uniform float uAlpha;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uHorCol;
uniform vec3 uZenCol;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -0.15, 1.0);
  float band = smoothstep(-0.04, 0.52, h);
  vec3 col = mix(uHorCol, uZenCol, pow(band, 0.72));
  float s = max(dot(d, uSunDir), 0.0);
  float horizonGlow = exp(-abs(h - 0.03) * 9.0);
  col += uSunCol * (pow(s, 6.0) * 0.25 + pow(s, 32.0) * 0.35) * (0.4 + 0.6 * horizonGlow);
  // Keep lower hemisphere transparent so the cloud sea & city show through cleanly
  float upperMask = smoothstep(-0.06, 0.14, h);
  gl_FragColor = vec4(col, uAlpha * upperMask);
}
`;

const STAR_VERT = /* glsl */`
attribute float aSize;
attribute float aPhase;
attribute vec3 aColor;
uniform float uTime;
uniform float uAlpha;
uniform float uPixelRatio;
varying vec3 vColor;
varying float vTwinkle;
void main() {
  vColor = aColor;
  vTwinkle = (0.72 + 0.28 * sin(uTime * 1.9 + aPhase)) * uAlpha;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uPixelRatio;
  gl_Position = projectionMatrix * mv;
}
`;

const STAR_FRAG = /* glsl */`
uniform sampler2D uTex;
varying vec3 vColor;
varying float vTwinkle;
void main() {
  vec4 t = texture2D(uTex, gl_PointCoord);
  float a = t.a * vTwinkle;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor * 1.4, a);
}
`;

const HAZE_VERT = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const HAZE_FRAG = /* glsl */`
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  float a = (1.0 - smoothstep(0.25, 1.0, r)) * uOpacity;
  if (a < 0.005) discard;
  gl_FragColor = vec4(uColor, a);
}
`;

const TRAIL_VERT = /* glsl */`
attribute float aAlpha;
varying float vAlpha;
void main() {
  vAlpha = aAlpha;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const TRAIL_FRAG = /* glsl */`
uniform vec3 uColor;
uniform float uOpacity;
varying float vAlpha;
void main() {
  float a = vAlpha * uOpacity;
  if (a < 0.004) discard;
  gl_FragColor = vec4(uColor, a);
}
`;

export class ReturnFx {
  /**
   * parent: THREE.Group (Icarus local coordinate space, i.e., ember.root)
   * opts: { pc: boolean, seeOff: boolean, audio?: AudioSys }
   */
  constructor(parent, opts = {}) {
    this.parent = parent;
    this.pc = opts.pc !== false;
    this.seeOff = opts.seeOff !== false;
    this.audio = opts.audio || null;
    this.group = new THREE.Group();
    this.group.name = 'ember_return_fx';
    if (parent) parent.add(this.group);

    this._t = 0;
    this._disposed = false;
    this._geoms = [];
    this._mats = [];
    this._texs = [];

    // Procedural textures (DataTexture — works in Browser and Node)
    this._puffTex = makeCloudPuffTex(this.pc ? 96 : 64);
    this._glowTex = makeGlowTex(this.pc ? 64 : 32);
    this._shaftTex = makeShaftTex(this.pc ? 48 : 32, this.pc ? 96 : 64);
    this._texs.push(this._puffTex, this._glowTex, this._shaftTex);

    this._buildCityHaze();
    this._buildCloudSea();
    this._buildCloudPuffs();
    this._buildLightShafts();
    this._buildPunchWisps();
    this._buildSkyDomeAndStars();
    this._buildThrustersAndTrails();
    this._initAudio();
  }

  _buildCityHaze() {
    const geo = new THREE.PlaneGeometry(14000, 14000);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      vertexShader: HAZE_VERT,
      fragmentShader: HAZE_FRAG,
      uniforms: {
        uColor: { value: (this.seeOff ? _cHazeWarm : _cHazeCold).clone() },
        uOpacity: { value: 0.28 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 660;
    mesh.renderOrder = 1;
    this.group.add(mesh);
    this._hazeMesh = mesh;
    this._hazeMat = mat;
    this._geoms.push(geo);
    this._mats.push(mat);
  }

  _buildCloudSea() {
    const nLayers = this.pc ? 5 : 3;
    const baseY = 1230;
    const spanY = 125;
    const geo = new THREE.PlaneGeometry(14000, 14000);
    geo.rotateX(-Math.PI / 2);
    this._geoms.push(geo);
    this._cloudLayers = [];

    for (let i = 0; i < nLayers; i++) {
      const frac = nLayers > 1 ? i / (nLayers - 1) : 0.5;
      const mat = new THREE.ShaderMaterial({
        vertexShader: CLOUD_SEA_VERT,
        fragmentShader: CLOUD_SEA_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uLayerFrac: { value: frac },
          uOpacity: { value: (this.pc ? 0.52 : 0.66) * (0.78 + 0.22 * frac) },
          uCover: { value: 0.36 + (1 - frac) * 0.08 },
          uRimStrength: { value: this.seeOff ? 1.0 : 0.32 },
          uOffsetXZ: { value: new THREE.Vector2() },
          uSunDir: { value: _sunState.dir.clone() },
          uSunCol: { value: (this.seeOff ? _cWarmSun : _cColdSun).clone() },
          uTopCol: { value: (this.seeOff ? _cWarmTop : _cColdTop).clone() },
          uBotCol: { value: (this.seeOff ? _cWarmBot : _cColdBot).clone() },
          uCamLocal: { value: new THREE.Vector3() },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = baseY + frac * spanY;
      mesh.frustumCulled = false;
      mesh.renderOrder = 2 + i;
      this.group.add(mesh);
      this._cloudLayers.push(mesh);
      this._mats.push(mat);
    }
  }

  _buildCloudPuffs() {
    const count = this.pc ? 64 : 26;
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      map: this._puffTex,
      color: this.seeOff ? 0xffe4c4 : 0x8ea2ba,
      transparent: true,
      opacity: this.seeOff ? 0.42 : 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const inst = new THREE.InstancedMesh(geo, mat, count);
    inst.frustumCulled = false;
    inst.renderOrder = 8;
    const rng = mulberry32(9012);
    this._puffData = new Float32Array(count * 5); // x, y, z, scaleX, scaleY
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const r = 180 + rng() * 2400;
      const o = i * 5;
      this._puffData[o] = Math.cos(a) * r;
      this._puffData[o + 1] = 1280 + rng() * 90;
      this._puffData[o + 2] = Math.sin(a) * r;
      this._puffData[o + 3] = 240 + rng() * 340;
      this._puffData[o + 4] = 95 + rng() * 110;
    }
    this.group.add(inst);
    this._puffs = inst;
    this._puffMat = mat;
    this._puffCount = count;
    this._geoms.push(geo);
    this._mats.push(mat);
  }

  _buildLightShafts() {
    const count = this.pc ? 18 : 8;
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      map: this._shaftTex,
      color: this.seeOff ? 0xffcb88 : 0x7e9ab8,
      transparent: true,
      opacity: this.seeOff ? 0.24 : 0.08,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const inst = new THREE.InstancedMesh(geo, mat, count);
    inst.frustumCulled = false;
    inst.renderOrder = 9;
    const rng = mulberry32(4417);
    this._shaftData = new Float32Array(count * 5); // ox, oy, oz, width, height
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const r = 220 + rng() * 1900;
      const o = i * 5;
      this._shaftData[o] = Math.cos(a) * r;
      this._shaftData[o + 1] = 980 + rng() * 260;
      this._shaftData[o + 2] = Math.sin(a) * r;
      this._shaftData[o + 3] = 90 + rng() * 140;
      this._shaftData[o + 4] = 520 + rng() * 440;
    }
    this.group.add(inst);
    this._shafts = inst;
    this._shaftMat = mat;
    this._shaftCount = count;
    this._geoms.push(geo);
    this._mats.push(mat);
  }

  _buildPunchWisps() {
    const count = this.pc ? 56 : 24;
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      map: this._puffTex,
      color: this.seeOff ? 0xfff0dc : 0xa5b7cc,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const inst = new THREE.InstancedMesh(geo, mat, count);
    inst.frustumCulled = false;
    inst.renderOrder = 11;
    const rng = mulberry32(7731);
    this._wispData = new Float32Array(count * 5); // rx, ry, rz, size, speed
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const rad = 18 + rng() * 140;
      const o = i * 5;
      this._wispData[o] = Math.cos(a) * rad;
      this._wispData[o + 1] = (rng() - 0.5) * 90;
      this._wispData[o + 2] = (rng() - 0.5) * 320;
      this._wispData[o + 3] = 28 + rng() * 58;
      this._wispData[o + 4] = 140 + rng() * 160;
    }
    this.group.add(inst);
    this._wisps = inst;
    this._wispMat = mat;
    this._wispCount = count;
    this._geoms.push(geo);
    this._mats.push(mat);
  }

  _buildSkyDomeAndStars() {
    // Upper-atmosphere darkening dome
    const domeGeo = new THREE.SphereGeometry(11500, this.pc ? 32 : 20, this.pc ? 20 : 14);
    const domeMat = new THREE.ShaderMaterial({
      vertexShader: SKY_DOME_VERT,
      fragmentShader: SKY_DOME_FRAG,
      uniforms: {
        uAlpha: { value: 0 },
        uSunDir: { value: _sunState.dir.clone() },
        uSunCol: { value: (this.seeOff ? _cWarmSun : _cColdSun).clone() },
        uHorCol: { value: (this.seeOff ? _cWarmSkyHor : _cColdSkyHor).clone() },
        uZenCol: { value: _cSkyZen.clone() },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
    });
    const dome = new THREE.Mesh(domeGeo, domeMat);
    dome.frustumCulled = false;
    dome.renderOrder = 0;
    this.group.add(dome);
    this._skyDome = dome;
    this._skyDomeMat = domeMat;
    this._geoms.push(domeGeo);
    this._mats.push(domeMat);

    // Procedural starfield emerging at the top of the sky
    const starCount = this.pc ? 850 : 340;
    const pos = new Float32Array(starCount * 3);
    const sizes = new Float32Array(starCount);
    const phases = new Float32Array(starCount);
    const colors = new Float32Array(starCount * 3);
    const rng = mulberry32(2026);
    const R = 10800;
    for (let i = 0; i < starCount; i++) {
      // Concentrate stars in upper hemisphere (y > 0.12)
      const u = rng();
      const sinEl = 0.12 + 0.88 * Math.pow(u, 0.72);
      const cosEl = Math.sqrt(Math.max(0, 1 - sinEl * sinEl));
      const az = rng() * Math.PI * 2;
      pos[i * 3] = Math.cos(az) * cosEl * R;
      pos[i * 3 + 1] = sinEl * R;
      pos[i * 3 + 2] = Math.sin(az) * cosEl * R;
      sizes[i] = (this.pc ? 2.4 : 2.0) + Math.pow(rng(), 2.8) * (this.pc ? 5.2 : 3.8);
      phases[i] = rng() * Math.PI * 2;
      const tint = rng();
      if (tint < 0.35) {
        colors[i * 3] = 0.78; colors[i * 3 + 1] = 0.88; colors[i * 3 + 2] = 1.0;
      } else if (tint < 0.8) {
        colors[i * 3] = 0.96; colors[i * 3 + 1] = 0.97; colors[i * 3 + 2] = 1.0;
      } else {
        colors[i * 3] = 1.0; colors[i * 3 + 1] = 0.90; colors[i * 3 + 2] = 0.76;
      }
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    const starMat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uAlpha: { value: 0 },
        uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1 },
        uTex: { value: this._glowTex },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    stars.frustumCulled = false;
    stars.renderOrder = 1;
    this.group.add(stars);
    this._stars = stars;
    this._starMat = starMat;
    this._geoms.push(starGeo);
    this._mats.push(starMat);
  }

  _buildThrustersAndTrails() {
    // Twin thruster glow sprites
    const thrMat = new THREE.SpriteMaterial({
      map: this._glowTex,
      color: this.seeOff ? _cThrWarm : _cThrCold,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this._thrMat = thrMat;
    this._mats.push(thrMat);
    this._thrSprites = [new THREE.Sprite(thrMat), new THREE.Sprite(thrMat)];
    for (let i = 0; i < 2; i++) {
      this._thrSprites[i].scale.set(6.5, 6.5, 1);
      this._thrSprites[i].renderOrder = 12;
      this.group.add(this._thrSprites[i]);
    }

    // Twin contrail ribbons (pre-allocated ring buffers — zero per-frame allocations)
    const segs = this.pc ? 56 : 28;
    this._trailSegs = segs;
    this._trailSampleAcc = 0;
    this._trailInit = false;
    this._trails = [];

    const trailMat = new THREE.ShaderMaterial({
      vertexShader: TRAIL_VERT,
      fragmentShader: TRAIL_FRAG,
      uniforms: {
        uColor: { value: (this.seeOff ? _cTrailWarm : _cTrailCold).clone() },
        uOpacity: { value: this.seeOff ? 0.42 : 0.30 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this._trailMat = trailMat;
    this._mats.push(trailMat);

    for (let side = 0; side < 2; side++) {
      const pts = new Float32Array(segs * 3);
      const verts = new Float32Array(segs * 2 * 3);
      const alphas = new Float32Array(segs * 2);
      const idx = new Uint16Array((segs - 1) * 6);
      for (let i = 0; i < segs - 1; i++) {
        const b = i * 2;
        const o = i * 6;
        idx[o] = b; idx[o + 1] = b + 1; idx[o + 2] = b + 2;
        idx[o + 3] = b + 1; idx[o + 4] = b + 3; idx[o + 5] = b + 2;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      const mesh = new THREE.Mesh(geo, trailMat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 10;
      this.group.add(mesh);
      this._geoms.push(geo);
      this._trails.push({
        side: side === 0 ? -1 : 1,
        pts,
        verts,
        alphas,
        posAttr: geo.attributes.position,
        alphaAttr: geo.attributes.aAlpha,
        mesh,
      });
    }
  }

  _initAudio() {
    this._snd = null;
    const a = this.audio;
    if (!a || !a.ctx || !a.world || typeof a.ctx.createGain !== 'function') return;
    try {
      const ctx = a.ctx;
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(1.0, now + 1.8);
      master.connect(a.world);

      // Filtered noise for slipstream wind + cloud punch-through whoosh
      const len = Math.floor(ctx.sampleRate * 2);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      const rng = mulberry32(5519);
      for (let i = 0; i < len; i++) ch[i] = rng() * 2 - 1;

      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = buf;
      noiseSrc.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.setValueAtTime(340, now);
      windFilter.Q.setValueAtTime(1.1, now);

      const windGain = ctx.createGain();
      windGain.gain.setValueAtTime(0.03, now);

      noiseSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      noiseSrc.start(now);

      // Subtle atmospheric harmonic pad (warm fifth/9th for kept; hollow low drone for destroyed)
      const padFilter = ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.setValueAtTime(this.seeOff ? 780 : 320, now);

      const padGain = ctx.createGain();
      padGain.gain.setValueAtTime(this.seeOff ? 0.045 : 0.032, now);
      padFilter.connect(padGain);
      padGain.connect(master);

      const freqs = this.seeOff ? [146.83, 220.0, 329.63] : [65.41, 98.0, 155.56];
      const oscs = [];
      for (let i = 0; i < freqs.length; i++) {
        const osc = ctx.createOscillator();
        osc.type = i === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freqs[i], now);
        const og = ctx.createGain();
        og.gain.setValueAtTime(i === 2 ? 0.35 : 0.55, now);
        osc.connect(og);
        og.connect(padFilter);
        osc.start(now);
        oscs.push(osc);
      }

      this._snd = { ctx, master, noiseSrc, windFilter, windGain, padFilter, padGain, oscs };
    } catch (_) {
      this._snd = null;
    }
  }

  /**
   * Update all return visual effects and synthesized audio.
   * state: {
   *   pl: THREE.Vector3 (player local pos),
   *   quat: THREE.Quaternion (player quat),
   *   camLocal: THREE.Vector3 (camera local pos),
   *   stage?: Icarus stage object with optional getSunState(out),
   *   external?: boolean,
   *   t?: number
   * }
   * Strictly zero memory allocations.
   */
  update(dt, state) {
    if (this._disposed || !state || !state.pl) return;
    const step = dt > 0 ? dt : 0;
    this._t += step;
    const pl = state.pl;
    const quat = state.quat;
    const camL = state.camLocal || pl;
    const y = pl.y;

    // Pull live sun direction & colors from Icarus stage if available
    if (state.stage && typeof state.stage.getSunState === 'function') {
      state.stage.getSunState(_sunState);
    } else {
      _sunState.dir.set(-0.55, this.seeOff ? 0.22 : 0.12, -0.80).normalize();
      _sunState.sunCol.copy(this.seeOff ? _cWarmSun : _cColdSun);
    }

    // Altitude factors
    const punchK = Math.exp(-Math.pow((y - 1290) / 145, 2));
    const aboveCloudsK = smoothstep(1310, 1560, y);
    const spaceK = smoothstep(1450, 2260, y);
    const starK = smoothstep(1520, 2240, y);

    // 1. City haze veil below the cloud deck
    this._hazeMesh.position.x = pl.x;
    this._hazeMesh.position.z = pl.z;
    this._hazeMat.uniforms.uOpacity.value = (this.seeOff ? 0.28 : 0.36) * (1 - aboveCloudsK * 0.72);

    // 2. Multi-layer sunlit cloud sea deck
    for (let i = 0; i < this._cloudLayers.length; i++) {
      const mesh = this._cloudLayers[i];
      mesh.position.x = pl.x;
      mesh.position.z = pl.z;
      const u = mesh.material.uniforms;
      u.uTime.value = this._t;
      u.uOffsetXZ.value.set(pl.x, pl.z);
      u.uSunDir.value.copy(_sunState.dir);
      u.uSunCol.value.copy(_sunState.sunCol);
      u.uCamLocal.value.copy(camL);
    }

    // 3. 3D billowy cloud-top puffs around the deck
    const puffVis = smoothstep(820, 1180, y) * (1 - smoothstep(2200, 2900, y));
    this._puffs.visible = puffVis > 0.01;
    if (this._puffs.visible) {
      this._puffMat.opacity = (this.seeOff ? 0.40 : 0.30) * puffVis;
      for (let i = 0; i < this._puffCount; i++) {
        const o = i * 5;
        _v1.set(pl.x + this._puffData[o], this._puffData[o + 1], pl.z + this._puffData[o + 2]);
        // Billboard horizontally toward camera
        _v2.subVectors(camL, _v1);
        const yaw = Math.atan2(_v2.x, _v2.z);
        _q.setFromAxisAngle(_up.set(0, 1, 0), yaw);
        _scale.set(this._puffData[o + 3], this._puffData[o + 4], 1);
        _m4.compose(_v1, _q, _scale);
        this._puffs.setMatrixAt(i, _m4);
      }
      this._puffs.instanceMatrix.needsUpdate = true;
    }

    // 4. Volumetric light shafts aligned to Icarus sun direction
    const shaftVis = (1 - smoothstep(1450, 1950, y)) * (this.seeOff ? 1.0 : 0.35);
    this._shafts.visible = shaftVis > 0.01;
    if (this._shafts.visible) {
      this._shaftMat.opacity = (this.seeOff ? 0.24 : 0.08) * shaftVis;
      this._shaftMat.color.copy(_sunState.sunCol);
      // Tilt shafts along sun direction
      _v3.copy(_sunState.dir).normalize();
      _q.setFromUnitVectors(_up.set(0, 1, 0), _v3);
      for (let i = 0; i < this._shaftCount; i++) {
        const o = i * 5;
        _v1.set(pl.x + this._shaftData[o], this._shaftData[o + 1], pl.z + this._shaftData[o + 2]);
        _scale.set(this._shaftData[o + 3], this._shaftData[o + 4], 1);
        _m4.compose(_v1, _q, _scale);
        this._shafts.setMatrixAt(i, _m4);
      }
      this._shafts.instanceMatrix.needsUpdate = true;
    }

    // 5. Punch-through rushing cloud wisps
    this._wisps.visible = punchK > 0.02;
    if (this._wisps.visible && quat) {
      this._wispMat.opacity = (this.seeOff ? 0.48 : 0.38) * punchK;
      _fwd.set(0, 0, -1).applyQuaternion(quat).normalize();
      _right.set(1, 0, 0).applyQuaternion(quat).normalize();
      _up.set(0, 1, 0).applyQuaternion(quat).normalize();
      for (let i = 0; i < this._wispCount; i++) {
        const o = i * 5;
        let rz = this._wispData[o + 2] - this._wispData[o + 4] * step;
        if (rz < -160) rz += 320;
        this._wispData[o + 2] = rz;
        _v1.copy(pl)
          .addScaledVector(_right, this._wispData[o])
          .addScaledVector(_up, this._wispData[o + 1])
          .addScaledVector(_fwd, rz);
        const sz = this._wispData[o + 3];
        _scale.set(sz * 1.4, sz * 0.75, 1);
        _m4.compose(_v1, quat, _scale);
        this._wisps.setMatrixAt(i, _m4);
      }
      this._wisps.instanceMatrix.needsUpdate = true;
    }

    // 6. Upper-atmosphere darkening dome & emerging starfield
    this._skyDome.position.copy(camL);
    this._skyDomeMat.uniforms.uAlpha.value = spaceK * (this.seeOff ? 0.88 : 0.94);
    this._skyDomeMat.uniforms.uSunDir.value.copy(_sunState.dir);
    this._skyDomeMat.uniforms.uSunCol.value.copy(_sunState.sunCol);

    this._stars.position.copy(camL);
    this._starMat.uniforms.uTime.value = this._t;
    this._starMat.uniforms.uAlpha.value = starK * (this.seeOff ? 0.95 : 0.82);

    // 7. Aircraft twin thruster glow sprites & contrails (visible in exterior shots)
    const ext = state.external !== false;
    if (quat) {
      _fwd.set(0, 0, -1).applyQuaternion(quat).normalize();
      _right.set(1, 0, 0).applyQuaternion(quat).normalize();
      _up.set(0, 1, 0).applyQuaternion(quat).normalize();

      const pulse = 0.92 + 0.08 * Math.sin(this._t * 28.0);
      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? -1 : 1;
        const sp = this._thrSprites[i];
        sp.visible = ext;
        if (ext) {
          sp.position.copy(pl)
            .addScaledVector(_right, side * 2.1)
            .addScaledVector(_up, -0.4)
            .addScaledVector(_fwd, -7.2);
          const s = (5.8 + 1.4 * spaceK) * pulse;
          sp.scale.set(s, s, 1);
        }
      }

      // Contrail ribbon update
      this._trailSampleAcc += step;
      const shouldPush = !this._trailInit || this._trailSampleAcc >= 0.04;
      if (shouldPush) this._trailSampleAcc = 0;

      const trailOp = (this.seeOff ? 0.42 : 0.30) * (0.5 + 0.5 * aboveCloudsK) * (1 - spaceK * 0.45);
      this._trailMat.uniforms.uOpacity.value = ext ? trailOp : 0;

      const segs = this._trailSegs;
      for (let tIdx = 0; tIdx < 2; tIdx++) {
        const tr = this._trails[tIdx];
        tr.mesh.visible = ext;
        if (!ext) continue;

        _v1.copy(pl)
          .addScaledVector(_right, tr.side * 5.8)
          .addScaledVector(_up, -0.3)
          .addScaledVector(_fwd, -6.5);

        if (!this._trailInit) {
          for (let k = 0; k < segs; k++) {
            const o = k * 3;
            tr.pts[o] = _v1.x;
            tr.pts[o + 1] = _v1.y;
            tr.pts[o + 2] = _v1.z;
          }
        } else if (shouldPush) {
          // Shift points back by 1 slot (zero allocation)
          for (let k = segs - 1; k > 0; k--) {
            const dst = k * 3;
            const src = (k - 1) * 3;
            tr.pts[dst] = tr.pts[src];
            tr.pts[dst + 1] = tr.pts[src + 1];
            tr.pts[dst + 2] = tr.pts[src + 2];
          }
          tr.pts[0] = _v1.x;
          tr.pts[1] = _v1.y;
          tr.pts[2] = _v1.z;
        } else {
          tr.pts[0] = _v1.x;
          tr.pts[1] = _v1.y;
          tr.pts[2] = _v1.z;
        }

        // Build camera-facing ribbon strip
        for (let k = 0; k < segs; k++) {
          const frac = k / (segs - 1);
          const halfW = 0.55 + frac * 3.8;
          const o = k * 3;
          const px = tr.pts[o];
          const py = tr.pts[o + 1];
          const pz = tr.pts[o + 2];
          const vo = k * 6;
          tr.verts[vo] = px - _right.x * halfW;
          tr.verts[vo + 1] = py - _right.y * halfW;
          tr.verts[vo + 2] = pz - _right.z * halfW;
          tr.verts[vo + 3] = px + _right.x * halfW;
          tr.verts[vo + 4] = py + _right.y * halfW;
          tr.verts[vo + 5] = pz + _right.z * halfW;
          const a = (1 - frac) * (1 - frac) * smoothstep(0, 0.08, frac);
          tr.alphas[k * 2] = a;
          tr.alphas[k * 2 + 1] = a;
        }
        tr.posAttr.needsUpdate = true;
        tr.alphaAttr.needsUpdate = true;
      }
      this._trailInit = true;
    }

    // 8. Synthesized ambient wind, punch-through whoosh, and atmospheric pad
    if (this._snd) {
      const s = this._snd;
      const now = s.ctx.currentTime;
      const airThin = 1 - spaceK * 0.85;
      const windLevel = (0.024 + 0.075 * punchK) * airThin;
      const windFreq = 260 + 480 * punchK - 110 * spaceK;
      s.windGain.gain.setTargetAtTime(Math.max(0.0001, windLevel), now, 0.15);
      s.windFilter.frequency.setTargetAtTime(Math.max(90, windFreq), now, 0.15);
      const padLevel = (this.seeOff ? 0.045 : 0.032) * (1 - smoothstep(2050, 2450, y) * 0.65);
      s.padGain.gain.setTargetAtTime(Math.max(0.0001, padLevel), now, 0.25);
    }
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    if (this.group.parent) this.group.parent.remove(this.group);
    for (let i = 0; i < this._geoms.length; i++) this._geoms[i].dispose();
    for (let i = 0; i < this._mats.length; i++) this._mats[i].dispose();
    for (let i = 0; i < this._texs.length; i++) this._texs[i].dispose();
    if (this._snd) {
      try {
        const s = this._snd;
        const now = s.ctx.currentTime;
        s.master.gain.cancelScheduledValues(now);
        s.master.gain.setTargetAtTime(0.0001, now, 0.08);
        s.noiseSrc.stop(now + 0.25);
        for (let i = 0; i < s.oscs.length; i++) s.oscs[i].stop(now + 0.25);
      } catch (_) {
        // Ignore already-stopped audio nodes
      }
      this._snd = null;
    }
  }
}
