// ORBITAL LANCER — Rescue Event: Mining Ship Escort ('miner')
// Plain ES module for Three.js r187. Zero external assets; all geometry and textures generated in code.
// Contract: roman/docs/relay/40_rescue_events_spec.md section 4.
import * as THREE from 'three';
import { rng, clamp, makeNoise3D, fbm3 } from '../util.js';

export const MINER = {
  // Band dimensions (m)
  bandW: 1500,
  bandH: 600,
  bandD: 250,
  gapU: 260,          // right of centre (matches Haru's "右の隙間、通れる")
  gapV: 0,
  gapWidth: 74,       // ~70 m wide clear corridor (>= 60 m guaranteed)
  gapHeight: 110,     // clear height for the 220 m mining ship

  // Counts
  piecesPC: 600,
  piecesPhone: 200,

  // Ship
  shipLen: 220,
  shipWaitBeforeBand: 300, // waits 300 m before near side of band
  shipSpeed: 25,           // m/s following Haru's trail
  playerRadius: 8,         // player bump radius (m)

  // Haru & trail
  leadTriggerDist: 1500,
  haruSpeed: 80,
  trailLife: 20,           // ribbon fades after 20 s
  trailSegsPC: 64,
  trailSegsPhone: 32,

  // Hostile heavy machine
  machineBehindBand: 900,  // 900 m behind far side of band, in line with gap
  machineHp: 30,
  machineR: 16,
  snipeTriggerDist: 3000,
  beamLife: 0.18,          // gone within 0.2 s
  shardsPC: 48,
  shardsPhone: 20,

  // Cancel fade
  cancelFade: 1.0,
  markerLabel: 'MINING SHIP',
};

// Module-level reusable temporaries — zero allocations inside update()
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _v5 = new THREE.Vector3();
const _scale = new THREE.Vector3(1, 1, 1);
const _q0 = new THREE.Quaternion();
const _q1 = new THREE.Quaternion();
const _e0 = new THREE.Euler(0, 0, 0, 'YXZ');
const _m0 = new THREE.Matrix4();
const _col = new THREE.Color();
const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
const _upWorld = new THREE.Vector3(0, 1, 0);
const _altUp = new THREE.Vector3(0, 0, 1);
const _yAxis = new THREE.Vector3(0, 1, 0);

function makeRadialTexture(stops) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (!g) return null;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (let i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
}

// Merge multiple box parts with per-part vertex colors into a single indexed BufferGeometry
function mergeColoredBoxes(parts, seed) {
  const rand = rng(seed);
  const built = [];
  let totalVerts = 0;
  let totalIdx = 0;

  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const g = new THREE.BoxGeometry(p.sx, p.sy, p.sz);
    if (p.rx || p.ry || p.rz) {
      _e0.set(p.rx || 0, p.ry || 0, p.rz || 0);
      _m0.makeRotationFromEuler(_e0);
      g.applyMatrix4(_m0);
    }
    if (p.x || p.y || p.z) g.translate(p.x || 0, p.y || 0, p.z || 0);
    built.push({ g, color: p.color, wear: p.wear !== false });
    totalVerts += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : g.attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const col = new Float32Array(totalVerts * 3);
  const idx = new Uint32Array(totalIdx);
  const baseCol = new THREE.Color();

  let vOff = 0;
  let iOff = 0;
  for (let i = 0; i < built.length; i++) {
    const { g, color, wear } = built[i];
    const pa = g.attributes.position;
    const na = g.attributes.normal;
    const count = pa.count;
    baseCol.setHex(color);

    for (let v = 0; v < count; v++) {
      const k = (vOff + v) * 3;
      pos[k] = pa.getX(v);
      pos[k + 1] = pa.getY(v);
      pos[k + 2] = pa.getZ(v);
      nrm[k] = na.getX(v);
      nrm[k + 1] = na.getY(v);
      nrm[k + 2] = na.getZ(v);
      const w = wear ? 0.9 + rand() * 0.18 : 1.0;
      col[k] = clamp(baseCol.r * w, 0, 1);
      col[k + 1] = clamp(baseCol.g * w, 0, 1);
      col[k + 2] = clamp(baseCol.b * w, 0, 1);
    }

    if (g.index) {
      const src = g.index.array;
      for (let j = 0; j < src.length; j++) idx[iOff + j] = src[j] + vOff;
      iOff += src.length;
    } else {
      for (let j = 0; j < count; j++) idx[iOff + j] = vOff + j;
      iOff += count;
    }
    vOff += count;
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}

// Merge simple non-colored BufferGeometries (positions + normals + optional uvs)
function mergeSimpleGeoms(geoms) {
  let totalVerts = 0;
  let totalIdx = 0;
  let hasUv = true;
  for (let i = 0; i < geoms.length; i++) {
    const g = geoms[i];
    totalVerts += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : g.attributes.position.count;
    if (!g.attributes.uv) hasUv = false;
  }
  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const uv = hasUv ? new Float32Array(totalVerts * 2) : null;
  const idx = new Uint32Array(totalIdx);

  let vOff = 0;
  let iOff = 0;
  for (let i = 0; i < geoms.length; i++) {
    const g = geoms[i];
    const pa = g.attributes.position;
    const na = g.attributes.normal;
    const ua = hasUv ? g.attributes.uv : null;
    const count = pa.count;
    for (let v = 0; v < count; v++) {
      const k = (vOff + v) * 3;
      pos[k] = pa.getX(v);
      pos[k + 1] = pa.getY(v);
      pos[k + 2] = pa.getZ(v);
      nrm[k] = na ? na.getX(v) : 0;
      nrm[k + 1] = na ? na.getY(v) : 1;
      nrm[k + 2] = na ? na.getZ(v) : 0;
      if (uv && ua) {
        const u = (vOff + v) * 2;
        uv[u] = ua.getX(v);
        uv[u + 1] = ua.getY(v);
      }
    }
    if (g.index) {
      const src = g.index.array;
      for (let j = 0; j < src.length; j++) idx[iOff + j] = src[j] + vOff;
      iOff += src.length;
    } else {
      for (let j = 0; j < count; j++) idx[iOff + j] = vOff + j;
      iOff += count;
    }
    vOff += count;
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}

// Displaced faceted rock geometry (unit radius, flat-shaded look)
function buildRockGeometry(seed, detail) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const n1 = makeNoise3D(seed);
  const n2 = makeNoise3D(seed + 17);
  const pa = g.attributes.position;
  for (let i = 0; i < pa.count; i++) {
    _v0.fromBufferAttribute(pa, i).normalize();
    let d = 0.92 + fbm3(n1, _v0.x * 1.5, _v0.y * 1.5, _v0.z * 1.5, 4) * 0.45;
    d -= Math.max(0, n2(_v0.x * 3.5 + 4, _v0.y * 3.5, _v0.z * 3.5) - 0.45) * 0.35;
    _v0.multiplyScalar(clamp(d, 0.55, 1.35));
    _v0.y *= 0.78;
    pa.setXYZ(i, _v0.x, _v0.y, _v0.z);
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// Broken hull plate geometry (unit scale)
function buildPlateGeometry() {
  const parts = [
    { sx: 2.0, sy: 0.22, sz: 1.5, x: 0, y: 0, z: 0, color: 0xb2b6bc },
    { sx: 1.7, sy: 0.18, sz: 0.22, x: 0, y: 0.16, z: -0.45, color: 0x7c828a },
    { sx: 1.4, sy: 0.18, sz: 0.22, x: 0.15, y: 0.16, z: 0.4, color: 0x7c828a },
    { sx: 0.65, sy: 0.2, sz: 0.85, x: -0.85, y: -0.04, z: 0.35, rz: 0.22, color: 0x9b866e },
  ];
  return mergeColoredBoxes(parts, 3101);
}

// Structural broken beam/girder geometry (unit scale)
function buildBeamGeometry() {
  const parts = [
    { sx: 0.32, sy: 0.32, sz: 2.8, x: -0.28, y: 0.24, z: 0, color: 0x767c84 },
    { sx: 0.32, sy: 0.32, sz: 2.8, x: 0.28, y: 0.24, z: 0, color: 0x767c84 },
    { sx: 0.32, sy: 0.32, sz: 2.6, x: 0, y: -0.24, z: 0.05, color: 0x626870 },
    { sx: 0.75, sy: 0.14, sz: 0.14, x: 0, y: 0.24, z: -0.9, color: 0x8e7250 },
    { sx: 0.75, sy: 0.14, sz: 0.14, x: 0, y: 0.24, z: 0, color: 0x8e7250 },
    { sx: 0.75, sy: 0.14, sz: 0.14, x: 0, y: 0.24, z: 0.9, color: 0x8e7250 },
  ];
  return mergeColoredBoxes(parts, 3102);
}

// Soft additive light cone shader (used for mining ship floodlights and machine scan beam)
function makeConeMaterial(colorRGB, power, fadeEdge) {
  return new THREE.ShaderMaterial({
    uniforms: {
      color: { value: new THREE.Color(colorRGB[0], colorRGB[1], colorRGB[2]) },
      opacity: { value: 1.0 },
      power: { value: power },
      fadeEdge: { value: fadeEdge },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 color;
      uniform float opacity;
      uniform float power;
      uniform float fadeEdge;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float fres = pow(abs(dot(normalize(vN), normalize(vV))), fadeEdge);
        float along = pow(clamp(vUv.y, 0.0, 1.0), power);
        float tipFade = smoothstep(0.0, 0.14, vUv.y);
        float a = along * tipFade * fres * opacity;
        gl_FragColor = vec4(color * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export class MinerEvent {
  static id = 'miner';

  constructor(ctx) {
    this.ctx = ctx;
    this.scene = ctx.scene;
    this.pc = ctx.pc !== false;

    this.group = new THREE.Group();
    this._geoms = [];
    this._mats = [];
    this._textures = [];
    this._instanced = [];

    // Orthonormal basis from ctx.at & ctx.dir
    this._at = new THREE.Vector3().copy(ctx.at);
    this._fwd = new THREE.Vector3().copy(ctx.dir);
    if (this._fwd.lengthSq() < 1e-6) this._fwd.set(0, 0, -1);
    this._fwd.normalize();

    this._right = new THREE.Vector3().crossVectors(this._fwd, _upWorld);
    if (this._right.lengthSq() < 1e-4) this._right.crossVectors(this._fwd, _altUp);
    this._right.normalize();
    this._up = new THREE.Vector3().crossVectors(this._right, this._fwd).normalize();

    // Basis rotation matrix (local -Z = fwd, +X = right, +Y = up)
    this._basisMat = new THREE.Matrix4().makeBasis(
      this._right,
      this._up,
      _v0.copy(this._fwd).negate()
    );
    this._basisQuat = new THREE.Quaternion().setFromRotationMatrix(this._basisMat);

    // State
    this._started = false;
    this._disposed = false;
    this._cancelling = false;
    this._cancelT = 0;
    this._time = 0;
    this._bumpCooldown = 0;

    // Event progression
    this._leadStarted = false;
    this._shipMoving = false;
    this._haruReleased = false;
    this._endState = 'run'; // 'run' | 'pass_said' | 'thanks_said' | 'done'

    // Haru path along the gap
    this._haruGoal = new THREE.Vector3();
    this._haruLook = new THREE.Vector3();
    this._haruW = -(MINER.bandD * 0.5 + 155); // starts just ahead of ship bow
    this._haruEndW = MINER.bandD * 0.5 + 210; // past far side of band

    // Mining ship state (centre along fwd)
    this._shipW = -(MINER.bandD * 0.5 + MINER.shipWaitBeforeBand); // -425 m
    this._shipPos = new THREE.Vector3();
    this._hitPos = new THREE.Vector3();

    // Machine & Rin snipe state
    this._machineW = MINER.bandD * 0.5 + MINER.machineBehindBand; // +1025 m
    this._machineHome = new THREE.Vector3();
    this._machinePos = new THREE.Vector3();
    this._machineFoe = {
      pos: this._machinePos,
      r: MINER.machineR,
      alive: true,
      hp: MINER.machineHp,
      rescue: true,
      rinOnly: true,
      lockable: true,
    };
    this._foes = [this._machineFoe];
    this._snipeState = 'idle'; // 'idle' | 'waiting_talk' | 'rin_external' | 'sniped' | 'killed_by_player'
    this._beamTimer = 0;
    this._blastTimer = 0;
    this._blastActive = false;
    this._blastOrigin = new THREE.Vector3();

    // Trail ribbon state (fixed-size ring / shift buffer, zero allocation)
    this._trailMax = this.pc ? MINER.trailSegsPC : MINER.trailSegsPhone;
    this._trailPts = new Float32Array(this._trailMax * 3);
    this._trailAge = new Float32Array(this._trailMax);
    this._trailCount = 0;
    this._trailEmitT = 0;

    // Debris piece storage (populated in start())
    this._pieces = [];
    this._platesMesh = null;
    this._beamsMesh = null;
    this._rocksMesh = null;

    // Scene object handles
    this._shipGroup = null;
    this._drillMesh = null;
    this._navMesh = null;
    this._engineMat = null;
    this._floodLight = null;
    this._trailMesh = null;
    this._trailPosAttr = null;
    this._trailAlphaAttr = null;
    this._machineGroup = null;
    this._machineRing = null;
    this._machineScan = null;
    this._beamCore = null;
    this._beamOuter = null;
    this._flashSprite = null;
    this._ringMesh = null;
    this._shardMesh = null;
    this._shards = [];
  }

  // Convert local band coordinates (u: right, v: up, w: fwd) to world position
  _bandToWorld(u, v, w, out) {
    return out
      .copy(this._at)
      .addScaledVector(this._right, u)
      .addScaledVector(this._up, v)
      .addScaledVector(this._fwd, w);
  }

  _trackGeo(g) { this._geoms.push(g); return g; }
  _trackMat(m) { this._mats.push(m); return m; }
  _trackTex(t) { if (t) this._textures.push(t); return t; }
  _trackIM(im) { this._instanced.push(im); return im; }

  start() {
    if (this._started) return;
    this._started = true;

    this._buildDebrisBand();
    this._buildMiningShip();
    this._buildTrailRibbon();
    this._buildHostileMachine();
    this._buildSniperFx();

    if (this.scene) this.scene.add(this.group);

    // Position ship & machine
    this._bandToWorld(MINER.gapU, MINER.gapV, this._shipW, this._shipPos);
    this._shipGroup.position.copy(this._shipPos);
    this._shipGroup.quaternion.copy(this._basisQuat);

    this._bandToWorld(MINER.gapU, MINER.gapV, this._machineW, this._machineHome);
    this._machinePos.copy(this._machineHome);
    this._machineGroup.position.copy(this._machinePos);
    // Face back toward the band (-fwd)
    this._machineGroup.quaternion.copy(this._basisQuat);
    _q0.setFromAxisAngle(_yAxis, Math.PI);
    this._machineGroup.quaternion.multiply(_q0);

    // Initial debris matrix upload
    this._updateDebris(0);

    // Marker and opening radio
    if (this.ctx.marker && this.ctx.marker.set) {
      this.ctx.marker.set(this._shipPos, MINER.markerLabel);
    }
    if (this.ctx.say) this.ctx.say('start');
  }

  _buildDebrisBand() {
    const rand = rng(13007);
    const total = this.pc ? MINER.piecesPC : MINER.piecesPhone;
    const halfW = MINER.bandW * 0.5;
    const halfH = MINER.bandH * 0.5;
    const halfD = MINER.bandD * 0.5;
    const gapHalfW = MINER.gapWidth * 0.5;
    const gapHalfH = MINER.gapHeight * 0.5;

    // Shared geometries (3 InstancedMeshes = 3 draw calls total)
    const plateGeo = this._trackGeo(buildPlateGeometry());
    const beamGeo = this._trackGeo(buildBeamGeometry());
    const rockGeo = this._trackGeo(buildRockGeometry(13011, this.pc ? 2 : 1));

    const plateMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.62,
      metalness: 0.52,
    }));
    const beamMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.52,
      metalness: 0.72,
    }));
    const rockMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x9b9288,
      roughness: 0.9,
      metalness: 0.08,
      flatShading: true,
    }));

    // Build stratified wall grid first so NO accidental second >=60m gap exists anywhere in the wall,
    // then fill remaining budget with extra depth/framing pieces.
    const cols = this.pc ? 30 : 28;
    const rows = this.pc ? 12 : 7;
    const cellW = MINER.bandW / cols;
    const cellH = MINER.bandH / rows;

    const specs = [];
    const pushIfClear = (u, v, w, kind, sc) => {
      const baseR = kind === 0 ? 1.15 : kind === 1 ? 1.35 : 1.05;
      const r = sc * baseR;
      const driftAmp = 1.6 + rand() * 1.4; // bounded <= 3.0 m
      // Keep the single gap corridor strictly clear of piece radius + drift margin
      const clearU = gapHalfW + r + driftAmp + 2.0;
      const clearV = gapHalfH + r + driftAmp + 2.0;
      if (Math.abs(u - MINER.gapU) < clearU && Math.abs(v - MINER.gapV) < clearV) {
        return false;
      }
      specs.push({ u, v, w, kind, sc, r, driftAmp });
      return true;
    };

    // Pass 1: Stratified grid covering the entire 1500 x 600 m wall face
    for (let ci = 0; ci < cols; ci++) {
      for (let ri = 0; ri < rows; ri++) {
        if (specs.length >= total) break;
        const u = -halfW + (ci + 0.32 + rand() * 0.36) * cellW;
        const v = -halfH + (ri + 0.25 + rand() * 0.5) * cellH;
        const w = (rand() - 0.5) * (MINER.bandD - 36);
        const roll = rand();
        const kind = roll < 0.37 ? 0 : roll < 0.64 ? 1 : 2;
        const sc = this.pc
          ? (kind === 2 ? 10.5 + rand() * 10 : 9.5 + rand() * 8.5)
          : (kind === 2 ? 14.0 + rand() * 10 : 13.0 + rand() * 9);
        pushIfClear(u, v, w, kind, sc);
      }
    }

    // Pass 2: Frame the left & right edges of the gap so the opening reads crisply at a distance
    const frameCount = this.pc ? 24 : 12;
    for (let i = 0; i < frameCount && specs.length < total; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const kind = i % 3;
      const sc = 8 + rand() * 7;
      const baseR = kind === 0 ? 1.15 : kind === 1 ? 1.35 : 1.05;
      const r = sc * baseR;
      const u = MINER.gapU + side * (gapHalfW + r + 8 + rand() * 14);
      const v = MINER.gapV + (rand() - 0.5) * (MINER.gapHeight * 1.45);
      const w = (rand() - 0.5) * (MINER.bandD - 28);
      pushIfClear(u, v, w, kind, sc);
    }

    // Pass 3: Fill remaining budget across the band volume for rich PC density
    let guard = 0;
    while (specs.length < total && guard < total * 6) {
      guard++;
      const u = (rand() - 0.5) * MINER.bandW;
      const v = (rand() - 0.5) * MINER.bandH;
      const w = (rand() - 0.5) * (MINER.bandD - 24);
      const roll = rand();
      const kind = roll < 0.37 ? 0 : roll < 0.64 ? 1 : 2;
      const sc = kind === 2 ? 7 + rand() * 14 : 6 + rand() * 11;
      pushIfClear(u, v, w, kind, sc);
    }

    // Count per kind
    const counts = [0, 0, 0];
    for (let i = 0; i < specs.length; i++) counts[specs[i].kind]++;

    this._platesMesh = this._trackIM(new THREE.InstancedMesh(plateGeo, plateMat, Math.max(1, counts[0])));
    this._beamsMesh = this._trackIM(new THREE.InstancedMesh(beamGeo, beamMat, Math.max(1, counts[1])));
    this._rocksMesh = this._trackIM(new THREE.InstancedMesh(rockGeo, rockMat, Math.max(1, counts[2])));
    this._platesMesh.count = counts[0];
    this._beamsMesh.count = counts[1];
    this._rocksMesh.count = counts[2];

    const meshes = [this._platesMesh, this._beamsMesh, this._rocksMesh];
    for (let i = 0; i < 3; i++) {
      meshes[i].frustumCulled = false;
      meshes[i].instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(meshes[i]);
    }

    const plateCols = [0x9e9a92, 0x8a7d6c, 0x7c838a, 0xa48a6b];
    const beamCols = [0x707780, 0x856d54, 0x5c626a];
    const rockCols = [0x8b8378, 0x766c62, 0x998f82, 0x69625c];
    const cursors = [0, 0, 0];

    this._pieces = new Array(specs.length);
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const idx = cursors[s.kind]++;
      const home = this._bandToWorld(s.u, s.v, s.w, new THREE.Vector3());
      const axis = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5);
      if (axis.lengthSq() < 1e-4) axis.set(0, 1, 0);
      axis.normalize();

      const palette = s.kind === 0 ? plateCols : s.kind === 1 ? beamCols : rockCols;
      _col.setHex(palette[(rand() * palette.length) | 0]);
      meshes[s.kind].setColorAt(idx, _col);

      this._pieces[i] = {
        kind: s.kind,
        idx,
        u: s.u,
        v: s.v,
        w: s.w,
        home,
        pos: home.clone(),
        quat: new THREE.Quaternion().setFromEuler(
          new THREE.Euler(rand() * 6.28, rand() * 6.28, rand() * 6.28)
        ),
        axis,
        spin: (rand() - 0.5) * 0.22,
        scale: s.sc,
        r: s.r,
        driftAmp: s.driftAmp,
        driftFreq: 0.14 + rand() * 0.16,
        driftPh: rand() * 6.28,
      };
    }

    for (let i = 0; i < 3; i++) {
      if (meshes[i].instanceColor) meshes[i].instanceColor.needsUpdate = true;
    }
  }

  _buildMiningShip() {
    this._shipGroup = new THREE.Group();
    this.group.add(this._shipGroup);

    // Warm civilian industrial palette: ochre hull, cream registration stripe, dark steel frame, rusty ore bins
    const HULL_MAIN = 0xc98a42;
    const HULL_LIGHT = 0xdba45a;
    const HULL_DARK = 0x4b4640;
    const FRAME = 0x35383e;
    const STRIPE = 0xefe6d5;
    const ACCENT = 0xc44825;
    const ORE_BIN = 0x8f6239;
    const ORE_TOP = 0x614b3c;

    // 1) Main hull + ore bins + bridge + registration stripe (merged into 1 draw call)
    const hullParts = [
      // Central heavy hull spine (~220 m total with drill at -110 and stern thrusters at +110)
      { sx: 30, sy: 24, sz: 162, x: 0, y: 0, z: 4, color: HULL_MAIN },
      // Forward armored prow collar
      { sx: 26, sy: 20, sz: 22, x: 0, y: -1, z: -84, color: HULL_LIGHT },
      { sx: 34, sy: 6, sz: 14, x: 0, y: 10, z: -78, color: FRAME },
      { sx: 34, sy: 6, sz: 14, x: 0, y: -11, z: -78, color: FRAME },
      // Dorsal keel & heavy gantry spine
      { sx: 14, sy: 6, sz: 120, x: 0, y: 15, z: -12, color: HULL_DARK },
      // Registration-style stripes (port & starboard)
      { sx: 0.8, sy: 4.5, sz: 132, x: -15.4, y: 4.5, z: -4, color: STRIPE, wear: false },
      { sx: 0.8, sy: 4.5, sz: 132, x: 15.4, y: 4.5, z: -4, color: STRIPE, wear: false },
      { sx: 0.9, sy: 2.0, sz: 118, x: -15.5, y: 0.5, z: -4, color: ACCENT, wear: false },
      { sx: 0.9, sy: 2.0, sz: 118, x: 15.5, y: 0.5, z: -4, color: ACCENT, wear: false },
      // Elevated civilian bridge superstructure (aft)
      { sx: 22, sy: 18, sz: 34, x: 0, y: 21, z: 48, color: HULL_LIGHT },
      { sx: 18, sy: 10, sz: 22, x: 0, y: 34, z: 52, color: STRIPE },
      { sx: 1.5, sy: 14, sz: 1.5, x: -6, y: 46, z: 56, color: FRAME },
      { sx: 1.5, sy: 10, sz: 1.5, x: 6, y: 44, z: 54, color: FRAME },
      // Heavy stern engine block & 4 thruster cowls
      { sx: 38, sy: 26, sz: 26, x: 0, y: 0, z: 92, color: HULL_DARK },
      { sx: 11, sy: 11, sz: 14, x: -13, y: 7, z: 104, color: FRAME },
      { sx: 11, sy: 11, sz: 14, x: 13, y: 7, z: 104, color: FRAME },
      { sx: 11, sy: 11, sz: 14, x: -13, y: -7, z: 104, color: FRAME },
      { sx: 11, sy: 11, sz: 14, x: 13, y: -7, z: 104, color: FRAME },
      // Work floodlight housings on bow shoulders
      { sx: 5, sy: 4, sz: 6, x: -18, y: 7, z: -78, color: FRAME },
      { sx: 5, sy: 4, sz: 6, x: 18, y: 7, z: -78, color: FRAME },
    ];

    if (this.pc) {
      hullParts.push(
        { sx: 5, sy: 4, sz: 6, x: -18, y: -7, z: -78, color: FRAME },
        { sx: 5, sy: 4, sz: 6, x: 18, y: -7, z: -78, color: FRAME }
      );
    }

    // Ore bins along port & starboard sides (4 pairs on PC, 3 pairs on Phone)
    const binZs = this.pc ? [-54, -22, 10, 42] : [-48, -6, 36];
    for (let i = 0; i < binZs.length; i++) {
      const bz = binZs[i];
      for (const sx of [-1, 1]) {
        hullParts.push(
          // Clamp strut
          { sx: 8, sy: 10, sz: 6, x: sx * 17, y: -2, z: bz, color: FRAME },
          // Main ore hopper bin
          { sx: 13, sy: 16, sz: 22, x: sx * 24, y: -2, z: bz, color: ORE_BIN },
          // Ore mound / top rim
          { sx: 10, sy: 3.5, sz: 18, x: sx * 24, y: 7.5, z: bz, color: ORE_TOP },
          // Hazard trim band on bin
          { sx: 13.4, sy: 2.2, sz: 4, x: sx * 24, y: -6, z: bz, color: ACCENT, wear: false }
        );
      }
    }

    const hullGeo = this._trackGeo(mergeColoredBoxes(hullParts, 13101));
    const hullMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.58,
      metalness: 0.42,
    }));
    this._shipGroup.add(new THREE.Mesh(hullGeo, hullMat));

    // 2) Rotating drill head at the front (z = -92 .. -112 m, 1 draw call)
    const drillParts = [
      { sx: 15, sy: 15, sz: 8, x: 0, y: 0, z: -3, color: FRAME },
      { sx: 11, sy: 11, sz: 9, x: 0, y: 0, z: -10, color: 0x52565e },
      { sx: 6.5, sy: 6.5, sz: 8, x: 0, y: 0, z: -17, color: 0xd9a520 },
      // 4 angled cutter blades
      { sx: 19, sy: 2.4, sz: 14, x: 0, y: 0, z: -7, rz: 0, color: 0xd9a520 },
      { sx: 19, sy: 2.4, sz: 14, x: 0, y: 0, z: -7, rz: Math.PI * 0.5, color: 0xd9a520 },
      { sx: 14, sy: 2.0, sz: 11, x: 0, y: 0, z: -13, rz: Math.PI * 0.25, color: 0x80868e },
      { sx: 14, sy: 2.0, sz: 11, x: 0, y: 0, z: -13, rz: -Math.PI * 0.25, color: 0x80868e },
    ];
    const drillGeo = this._trackGeo(mergeColoredBoxes(drillParts, 13102));
    const drillMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.45,
      metalness: 0.72,
    }));
    this._drillMesh = new THREE.Mesh(drillGeo, drillMat);
    this._drillMesh.position.set(0, -1, -92);
    this._shipGroup.add(this._drillMesh);

    // 3) Lit bridge windows & floodlight lenses (1 draw call)
    const winGeoms = [
      // Panoramic bridge front window
      new THREE.BoxGeometry(15.5, 3.2, 0.8).translate(0, 34.8, 40.8),
      // Bridge side windows
      new THREE.BoxGeometry(0.8, 2.8, 13).translate(-9.1, 34.8, 49),
      new THREE.BoxGeometry(0.8, 2.8, 13).translate(9.1, 34.8, 49),
      // Lower deck cabin windows
      new THREE.BoxGeometry(16, 2.2, 0.8).translate(0, 23.5, 30.8),
      new THREE.BoxGeometry(0.8, 1.8, 22).translate(-11.2, 23.5, 48),
      new THREE.BoxGeometry(0.8, 1.8, 22).translate(11.2, 23.5, 48),
      // Work floodlight bright lenses
      new THREE.BoxGeometry(4.2, 3.0, 0.8).translate(-18, 7, -81.2),
      new THREE.BoxGeometry(4.2, 3.0, 0.8).translate(18, 7, -81.2),
    ];
    if (this.pc) {
      winGeoms.push(
        new THREE.BoxGeometry(4.2, 3.0, 0.8).translate(-18, -7, -81.2),
        new THREE.BoxGeometry(4.2, 3.0, 0.8).translate(18, -7, -81.2)
      );
    }
    const winGeo = this._trackGeo(mergeSimpleGeoms(winGeoms));
    const winMat = this._trackMat(new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.4, 1.9, 1.05),
    }));
    this._shipGroup.add(new THREE.Mesh(winGeo, winMat));

    // 4) Stern engine thruster glows (1 draw call)
    const engGeoms = [
      new THREE.BoxGeometry(7.5, 7.5, 1.2).translate(-13, 7, 111.2),
      new THREE.BoxGeometry(7.5, 7.5, 1.2).translate(13, 7, 111.2),
      new THREE.BoxGeometry(7.5, 7.5, 1.2).translate(-13, -7, 111.2),
      new THREE.BoxGeometry(7.5, 7.5, 1.2).translate(13, -7, 111.2),
    ];
    const engGeo = this._trackGeo(mergeSimpleGeoms(engGeoms));
    this._engineMat = this._trackMat(new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.9, 1.3, 2.0),
    }));
    this._shipGroup.add(new THREE.Mesh(engGeo, this._engineMat));

    // 5) Blinking navigation lights: red port, green starboard, white tail + mast (1 InstancedMesh = 1 draw call)
    const navGeo = this._trackGeo(new THREE.BoxGeometry(2.2, 2.2, 2.2));
    const navMat = this._trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    this._navMesh = this._trackIM(new THREE.InstancedMesh(navGeo, navMat, 4));
    this._navPositions = [
      [-31.2, 5.5, -24], // 0: port (red)
      [31.2, 5.5, -24],  // 1: starboard (green)
      [0, 14, 107],      // 2: tail (white)
      [-6, 53.5, 56],    // 3: dorsal mast (white)
    ];
    for (let i = 0; i < 4; i++) {
      const p = this._navPositions[i];
      _m0.makeTranslation(p[0], p[1], p[2]);
      this._navMesh.setMatrixAt(i, _m0);
      this._navMesh.setColorAt(i, _col.setRGB(1, 1, 1));
    }
    this._navMesh.instanceMatrix.needsUpdate = true;
    if (this._navMesh.instanceColor) this._navMesh.instanceColor.needsUpdate = true;
    this._shipGroup.add(this._navMesh);

    // 6) Work floodlight cones (PC: 4 cones with soft shader glow + 1 PointLight; Phone: 2 cones, no PointLight)
    const conePositions = this.pc
      ? [[-18, 7, -81], [18, 7, -81], [-18, -7, -81], [18, -7, -81]]
      : [[-18, 7, -81], [18, 7, -81]];
    const coneGeoms = [];
    const coneLen = this.pc ? 190 : 150;
    const coneRad = this.pc ? 32 : 26;
    const coneSeg = this.pc ? 16 : 10;
    for (let i = 0; i < conePositions.length; i++) {
      const p = conePositions[i];
      const cg = new THREE.ConeGeometry(coneRad, coneLen, coneSeg, 1, true);
      // ConeGeometry apex is at +Y, base at -Y; rotate so apex is at z=0 and beam opens toward -Z
      cg.translate(0, -coneLen * 0.5, 0);
      cg.rotateX(Math.PI * 0.5);
      cg.translate(p[0], p[1], p[2]);
      coneGeoms.push(cg);
    }
    const floodGeo = this._trackGeo(mergeSimpleGeoms(coneGeoms));
    const floodMat = this._trackMat(makeConeMaterial([1.5, 1.35, 0.95], 1.7, this.pc ? 1.5 : 1.1));
    floodMat.uniforms.opacity.value = this.pc ? 0.34 : 0.26;
    const floodMesh = new THREE.Mesh(floodGeo, floodMat);
    floodMesh.frustumCulled = false;
    floodMesh.renderOrder = 4;
    this._shipGroup.add(floodMesh);

    if (this.pc) {
      this._floodLight = new THREE.PointLight(0xffdfa8, 3500, 420, 1.5);
      this._floodLight.position.set(0, 6, -98);
      this._shipGroup.add(this._floodLight);
    }
  }

  _buildTrailRibbon() {
    const N = this._trailMax;
    const g = this._trackGeo(new THREE.BufferGeometry());
    const pos = new Float32Array(N * 2 * 3);
    const al = new Float32Array(N * 2);
    const sideU = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      sideU[i * 2] = 0;
      sideU[i * 2 + 1] = 1;
    }
    const idx = new Uint16Array((N - 1) * 6);
    for (let i = 0; i < N - 1; i++) {
      const a = i * 2;
      const o = i * 6;
      idx[o] = a;
      idx[o + 1] = a + 1;
      idx[o + 2] = a + 2;
      idx[o + 3] = a + 1;
      idx[o + 4] = a + 3;
      idx[o + 5] = a + 2;
    }
    this._trailPosAttr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
    this._trailAlphaAttr = new THREE.BufferAttribute(al, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this._trailPosAttr);
    g.setAttribute('alpha', this._trailAlphaAttr);
    g.setAttribute('sideU', new THREE.BufferAttribute(sideU, 1));
    g.setIndex(new THREE.BufferAttribute(idx, 1));

    const mat = this._trackMat(new THREE.ShaderMaterial({
      uniforms: {
        color: { value: new THREE.Color(0.55, 1.45, 2.3) },
        core: { value: new THREE.Color(1.4, 2.2, 2.8) },
        fade: { value: 1.0 },
      },
      vertexShader: /* glsl */`
        attribute float alpha;
        attribute float sideU;
        varying float vA;
        varying float vU;
        void main() {
          vA = alpha;
          vU = sideU;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */`
        uniform vec3 color;
        uniform vec3 core;
        uniform float fade;
        varying float vA;
        varying float vU;
        void main() {
          float edge = sin(vU * 3.14159265);
          float soft = pow(max(edge, 0.0), 1.3);
          float inner = pow(max(edge, 0.0), 5.0);
          vec3 c = mix(color, core, inner) * (soft * vA * fade);
          gl_FragColor = vec4(c, soft * vA * fade);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }));

    this._trailMesh = new THREE.Mesh(g, mat);
    this._trailMesh.frustumCulled = false;
    this._trailMesh.visible = false;
    this._trailMesh.renderOrder = 4;
    this.group.add(this._trailMesh);
  }

  _buildHostileMachine() {
    this._machineGroup = new THREE.Group();
    this.group.add(this._machineGroup);

    // ~30 m box-made heavy hostile machine (warden aesthetic from hostiles.js)
    const ARMOR = 0x483e36;
    const DARK = 0x1d2126;
    const RUST = 0x6f281f;
    const parts = [
      // Heavy core body
      { sx: 18, sy: 18, sz: 20, x: 0, y: 0, z: 0, color: ARMOR },
      // Angled armor plates on flanks (30 m span)
      { sx: 6, sy: 14, sz: 16, x: -13, y: 0, z: 1, color: DARK },
      { sx: 6, sy: 14, sz: 16, x: 13, y: 0, z: 1, color: DARK },
      { sx: 14, sy: 5, sz: 14, x: 0, y: 12, z: 2, color: DARK },
      { sx: 14, sy: 5, sz: 14, x: 0, y: -12, z: 2, color: DARK },
      // Rusty hostile accent fins
      { sx: 2.5, sy: 18, sz: 8, x: -16.5, y: 0, z: 3, color: RUST },
      { sx: 2.5, sy: 18, sz: 8, x: 16.5, y: 0, z: 3, color: RUST },
      // Forward visor brow
      { sx: 14, sy: 3.5, sz: 5, x: 0, y: 4.5, z: -10.5, color: DARK },
      { sx: 14, sy: 3.0, sz: 4, x: 0, y: -3.5, z: -10.0, color: DARK },
    ];
    const bodyGeo = this._trackGeo(mergeColoredBoxes(parts, 13201));
    const bodyMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.52,
      metalness: 0.62,
    }));
    this._machineGroup.add(new THREE.Mesh(bodyGeo, bodyMat));

    // Rotating orange-red energy ring (like hostiles.js wardens)
    const ringGeo = this._trackGeo(new THREE.TorusGeometry(23, 1.15, 6, this.pc ? 32 : 18));
    const ringMat = this._trackMat(new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.8, 0.85, 0.25),
    }));
    this._machineRing = new THREE.Mesh(ringGeo, ringMat);
    this._machineGroup.add(this._machineRing);

    // Red glowing eyes (front -Z)
    const eyeGeoms = [
      new THREE.BoxGeometry(9.5, 2.2, 1.2).translate(0, 1.0, -10.6),
      new THREE.BoxGeometry(2.6, 1.4, 1.2).translate(-6.2, -0.8, -10.4),
      new THREE.BoxGeometry(2.6, 1.4, 1.2).translate(6.2, -0.8, -10.4),
    ];
    const eyeGeo = this._trackGeo(mergeSimpleGeoms(eyeGeoms));
    const eyeMat = this._trackMat(new THREE.MeshBasicMaterial({
      color: new THREE.Color(4.5, 0.45, 0.25),
    }));
    this._machineGroup.add(new THREE.Mesh(eyeGeo, eyeMat));

    // Red glow sprite (readable at 3000 m, matching hostiles.js)
    const glowTex = this._trackTex(makeRadialTexture([
      [0, 'rgba(255,220,190,1)'],
      [0.28, 'rgba(255,75,35,0.85)'],
      [1, 'rgba(255,20,0,0)'],
    ]));
    const glowMat = this._trackMat(new THREE.SpriteMaterial({
      map: glowTex,
      color: new THREE.Color(1.4, 0.45, 0.3),
      sizeAttenuation: false,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    const glowSprite = new THREE.Sprite(glowMat);
    glowSprite.scale.setScalar(0.036);
    glowSprite.renderOrder = 5;
    this._machineGroup.add(glowSprite);

    // Slow scanning red light cone pointing forward (-Z)
    const scanLen = this.pc ? 340 : 240;
    const scanRad = this.pc ? 44 : 36;
    const scanGeo = this._trackGeo(new THREE.ConeGeometry(scanRad, scanLen, this.pc ? 14 : 10, 1, true));
    scanGeo.translate(0, -scanLen * 0.5, 0);
    scanGeo.rotateX(Math.PI * 0.5);
    const scanMat = this._trackMat(makeConeMaterial([2.6, 0.3, 0.2], 1.5, 1.3));
    scanMat.uniforms.opacity.value = 0.35;
    this._machineScan = new THREE.Mesh(scanGeo, scanMat);
    this._machineScan.position.set(0, 1.0, -10.8);
    this._machineScan.frustumCulled = false;
    this._machineScan.renderOrder = 4;
    this._machineGroup.add(this._machineScan);
  }

  _buildSniperFx() {
    // Thin, very bright sniper beam (unit length along +Y, centered at midpoint)
    const coreGeo = this._trackGeo(new THREE.CylinderGeometry(0.9, 0.9, 1, this.pc ? 10 : 6, 1, true));
    const coreMat = this._trackMat(new THREE.MeshBasicMaterial({
      color: new THREE.Color(5.5, 5.0, 5.8),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    this._beamCore = new THREE.Mesh(coreGeo, coreMat);
    this._beamCore.visible = false;
    this._beamCore.frustumCulled = false;
    this._beamCore.renderOrder = 8;
    this.group.add(this._beamCore);

    if (this.pc) {
      const outerGeo = this._trackGeo(new THREE.CylinderGeometry(3.2, 3.2, 1, 10, 1, true));
      const outerMat = this._trackMat(new THREE.MeshBasicMaterial({
        color: new THREE.Color(3.4, 0.75, 3.8),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }));
      this._beamOuter = new THREE.Mesh(outerGeo, outerMat);
      this._beamOuter.visible = false;
      this._beamOuter.frustumCulled = false;
      this._beamOuter.renderOrder = 7;
      this.group.add(this._beamOuter);
    }

    // Sharp bright flash readable at 3000 m
    const flashTex = this._trackTex(makeRadialTexture([
      [0, 'rgba(255,255,255,1)'],
      [0.2, 'rgba(255,235,255,0.95)'],
      [0.5, 'rgba(255,150,220,0.45)'],
      [1, 'rgba(180,60,255,0)'],
    ]));
    const flashMat = this._trackMat(new THREE.SpriteMaterial({
      map: flashTex,
      color: new THREE.Color(6.0, 5.2, 5.8),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    this._flashSprite = new THREE.Sprite(flashMat);
    this._flashSprite.visible = false;
    this._flashSprite.frustumCulled = false;
    this._flashSprite.renderOrder = 9;
    this.group.add(this._flashSprite);

    // Short shock ring readable at 3000 m
    const ringGeo = this._trackGeo(new THREE.RingGeometry(0.78, 1.0, this.pc ? 36 : 20));
    const ringMat = this._trackMat(new THREE.MeshBasicMaterial({
      color: new THREE.Color(3.6, 2.8, 4.2),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }));
    this._ringMesh = new THREE.Mesh(ringGeo, ringMat);
    this._ringMesh.visible = false;
    this._ringMesh.frustumCulled = false;
    this._ringMesh.renderOrder = 8;
    this.group.add(this._ringMesh);

    // Debris shards from destroyed machine (1 InstancedMesh)
    const nShards = this.pc ? MINER.shardsPC : MINER.shardsPhone;
    const shardGeo = this._trackGeo(new THREE.BoxGeometry(2.6, 1.4, 3.6));
    const shardMat = this._trackMat(new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.4, 1.3, 0.65),
      transparent: true,
      opacity: 1,
    }));
    this._shardMesh = this._trackIM(new THREE.InstancedMesh(shardGeo, shardMat, nShards));
    this._shardMesh.visible = false;
    this._shardMesh.frustumCulled = false;
    this._shardMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this._shardMesh);

    this._shards = new Array(nShards);
    for (let i = 0; i < nShards; i++) {
      this._shards[i] = {
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        spin: new THREE.Vector3(),
        scale: 1,
      };
    }
  }

  get foes() {
    return this._foes;
  }

  get props() {
    return null;
  }

  kill(t) {
    if (!t || t !== this._machineFoe || !this._machineFoe.alive) return;
    this._machineFoe.alive = false;
    if (this._machineGroup) this._machineGroup.visible = false;

    if (this._snipeState === 'rin_external') {
      // Killed by G8 RinSniper
      this._snipeState = 'sniped';
      if (this.ctx.say) this.ctx.say('after_snipe');
    } else if (this._snipeState !== 'sniped') {
      // Killed by player first — skip 'after_snipe'
      this._snipeState = 'killed_by_player';
      if (this.ctx.explode) this.ctx.explode(this._machinePos, 18);
      if (this.ctx.sfx && this.ctx.sfx.explosion) this.ctx.sfx.explosion(0.9);
    }
  }

  cancel() {
    if (this._cancelling || this._disposed) return;
    this._cancelling = true;
    this._cancelT = 0;
    this._machineFoe.alive = false;
    if (!this._haruReleased && this.ctx.holdWing) {
      this._haruReleased = true;
      this.ctx.holdWing(0, null);
    }
    if (this.ctx.marker && this.ctx.marker.clear) this.ctx.marker.clear();
  }

  _distToBand(p) {
    _v0.copy(p).sub(this._at);
    const u = _v0.dot(this._right);
    const v = _v0.dot(this._up);
    const w = _v0.dot(this._fwd);
    const du = Math.max(0, Math.abs(u) - MINER.bandW * 0.5);
    const dv = Math.max(0, Math.abs(v) - MINER.bandH * 0.5);
    const dw = Math.max(0, Math.abs(w) - MINER.bandD * 0.5);
    return Math.sqrt(du * du + dv * dv + dw * dw);
  }

  _isMachineVisibleFrom(playerPos) {
    // Check if the direct line from playerPos to machinePos is obstructed by any debris piece
    _v0.copy(this._machinePos).sub(playerPos);
    const segLenSq = _v0.lengthSq();
    if (segLenSq < 1) return true;
    const invLen = 1 / Math.sqrt(segLenSq);
    _v1.copy(_v0).multiplyScalar(invLen); // unit dir
    const segLen = segLenSq * invLen;

    for (let i = 0; i < this._pieces.length; i++) {
      const pc = this._pieces[i];
      _v2.copy(pc.pos).sub(playerPos);
      const proj = _v2.dot(_v1);
      if (proj <= 0 || proj >= segLen) continue;
      _v3.copy(playerPos).addScaledVector(_v1, proj).sub(pc.pos);
      const blockR = pc.r * 0.55;
      if (_v3.lengthSq() < blockR * blockR) return false;
    }
    return true;
  }

  _fireFallbackSnipe() {
    // Origin: Rin's position (ctx.wing[1].pos), with safe fallback if wing[1] is absent
    const rin = this.ctx.wing && this.ctx.wing[1];
    if (rin && rin.pos) {
      _v0.copy(rin.pos);
    } else if (this.ctx.player && this.ctx.player.pos) {
      _v0.copy(this.ctx.player.pos)
        .addScaledVector(this._fwd, -650)
        .addScaledVector(this._up, 80)
        .addScaledVector(this._right, 110);
    } else {
      this._bandToWorld(MINER.gapU + 120, MINER.gapV + 80, -850, _v0);
    }

    // Place & orient beam from Rin (_v0) to machine (this._machinePos)
    _v1.copy(this._machinePos).sub(_v0);
    const len = _v1.length();
    if (len > 1e-3) {
      _v2.copy(_v0).addScaledVector(_v1, 0.5); // midpoint
      _v1.multiplyScalar(1 / len);             // direction
      _q0.setFromUnitVectors(_yAxis, _v1);

      this._beamCore.position.copy(_v2);
      this._beamCore.quaternion.copy(_q0);
      this._beamCore.scale.set(1, len, 1);
      this._beamCore.material.opacity = 1;
      this._beamCore.visible = true;

      if (this._beamOuter) {
        this._beamOuter.position.copy(_v2);
        this._beamOuter.quaternion.copy(_q0);
        this._beamOuter.scale.set(1, len, 1);
        this._beamOuter.material.opacity = 0.78;
        this._beamOuter.visible = true;
      }
    }
    this._beamTimer = MINER.beamLife;

    // Kill machine immediately in the same update
    this._machineFoe.alive = false;
    this._machineGroup.visible = false;
    this._snipeState = 'sniped';

    // Sharp bright flash, shock ring, and debris burst readable at 3000 m
    this._blastOrigin.copy(this._machinePos);
    this._blastActive = true;
    this._blastTimer = 0;

    this._flashSprite.position.copy(this._blastOrigin);
    this._flashSprite.scale.setScalar(260);
    this._flashSprite.material.opacity = 1;
    this._flashSprite.visible = true;

    this._ringMesh.position.copy(this._blastOrigin);
    this._ringMesh.scale.setScalar(24);
    this._ringMesh.material.opacity = 1;
    this._ringMesh.visible = true;

    const rand = rng(13999);
    const n = this._shards.length;
    for (let i = 0; i < n; i++) {
      const sh = this._shards[i];
      sh.pos.copy(this._blastOrigin);
      const th = rand() * Math.PI * 2;
      const cz = rand() * 2 - 1;
      const sr = Math.sqrt(Math.max(0, 1 - cz * cz));
      const spd = 90 + rand() * 190;
      sh.vel.set(sr * Math.cos(th) * spd, cz * spd, sr * Math.sin(th) * spd);
      sh.rot.set(rand() * 6.28, rand() * 6.28, rand() * 6.28);
      sh.spin.set((rand() - 0.5) * 8, (rand() - 0.5) * 8, (rand() - 0.5) * 8);
      sh.scale = 0.8 + rand() * 1.4;
    }
    this._shardMesh.visible = true;
    this._shardMesh.material.opacity = 1;

    // Existing effects & sound hooks (only call methods that exist today)
    if (this.ctx.explode) this.ctx.explode(this._blastOrigin, 24);
    if (this.ctx.shake) this.ctx.shake(0.22);
    if (this.ctx.sfx) {
      if (this.ctx.sfx.laserFire) this.ctx.sfx.laserFire(false);
      else if (this.ctx.sfx.beep) this.ctx.sfx.beep(2400, 0.05, 0.07);
      if (this.ctx.sfx.explosion) this.ctx.sfx.explosion(1.1);
    }

    if (this.ctx.say) this.ctx.say('after_snipe');
  }

  _updateDebris(dt) {
    const pieces = this._pieces;
    const t = this._time;
    for (let i = 0; i < pieces.length; i++) {
      const pc = pieces[i];
      if (dt > 0) {
        const d = Math.sin(t * pc.driftFreq + pc.driftPh) * pc.driftAmp;
        pc.pos.copy(pc.home).addScaledVector(this._up, d);
        _q0.setFromAxisAngle(pc.axis, pc.spin * dt);
        pc.quat.premultiply(_q0);
      }
      _scale.setScalar(pc.scale);
      _m0.compose(pc.pos, pc.quat, _scale);
      if (pc.kind === 0) this._platesMesh.setMatrixAt(pc.idx, _m0);
      else if (pc.kind === 1) this._beamsMesh.setMatrixAt(pc.idx, _m0);
      else this._rocksMesh.setMatrixAt(pc.idx, _m0);
    }
    if (this._platesMesh) this._platesMesh.instanceMatrix.needsUpdate = true;
    if (this._beamsMesh) this._beamsMesh.instanceMatrix.needsUpdate = true;
    if (this._rocksMesh) this._rocksMesh.instanceMatrix.needsUpdate = true;
  }

  _updatePlayerDebrisBump(dt) {
    if (this._bumpCooldown > 0) this._bumpCooldown = Math.max(0, this._bumpCooldown - dt);
    const player = this.ctx.player;
    if (!player || !player.pos) return;

    // Fast OBB rejection against the debris band
    if (this._distToBand(player.pos) > 45) return;

    const pieces = this._pieces;
    const pr = MINER.playerRadius;
    for (let i = 0; i < pieces.length; i++) {
      const pc = pieces[i];
      _v0.copy(player.pos).sub(pc.pos);
      const minD = pc.r + pr;
      const d2 = _v0.lengthSq();
      if (d2 < minD * minD) {
        const d = Math.sqrt(d2);
        if (d > 1e-4) _v0.multiplyScalar(1 / d);
        else _v0.copy(this._fwd).negate();

        // Push player outside piece surface
        const pen = minD - d;
        player.pos.addScaledVector(_v0, pen + 0.5);

        // Bounce velocity if moving into the piece
        if (player.vel) {
          const vn = player.vel.dot(_v0);
          if (vn < 0) player.vel.addScaledVector(_v0, -1.4 * vn);
        }

        if (this._bumpCooldown <= 0) {
          this._bumpCooldown = 0.35;
          this._hitPos.copy(pc.pos).addScaledVector(_v0, pc.r);
          if (this.ctx.hitPlayer) this.ctx.hitPlayer(0, this._hitPos, 'debris');
        }
        break;
      }
    }
  }

  _pushTrailPoint(p) {
    const maxN = this._trailMax;
    const pts = this._trailPts;
    const ages = this._trailAge;
    const count = Math.min(this._trailCount, maxN - 1);
    for (let i = count; i > 0; i--) {
      const dst = i * 3;
      const src = (i - 1) * 3;
      pts[dst] = pts[src];
      pts[dst + 1] = pts[src + 1];
      pts[dst + 2] = pts[src + 2];
      ages[i] = ages[i - 1];
    }
    pts[0] = p.x;
    pts[1] = p.y;
    pts[2] = p.z;
    ages[0] = 0;
    if (this._trailCount < maxN) this._trailCount++;
  }

  _updateTrail(dt, emitting, headPos) {
    const ages = this._trailAge;
    const pts = this._trailPts;
    let aliveAny = false;

    for (let i = 0; i < this._trailCount; i++) {
      ages[i] += dt;
      if (ages[i] < MINER.trailLife) aliveAny = true;
    }

    if (emitting) {
      this._trailEmitT -= dt;
      if (this._trailEmitT <= 0 || this._trailCount === 0) {
        this._trailEmitT = this.pc ? 0.14 : 0.28;
        this._pushTrailPoint(headPos);
        aliveAny = true;
      } else {
        pts[0] = headPos.x;
        pts[1] = headPos.y;
        pts[2] = headPos.z;
        ages[0] = 0;
        aliveAny = true;
      }
    }

    if (!aliveAny || this._trailCount < 2) {
      this._trailMesh.visible = false;
      return;
    }

    this._trailMesh.visible = true;
    const camPos = (this.ctx.camera && this.ctx.camera.position)
      || (this.ctx.player && this.ctx.player.pos)
      || this._shipPos;
    const posArr = this._trailPosAttr.array;
    const alArr = this._trailAlphaAttr.array;
    const n = this._trailCount;
    const width = this.pc ? 7.5 : 6.0;

    for (let i = 0; i < this._trailMax; i++) {
      const idx = i < n ? i : n - 1;
      const nxt = idx + 1 < n ? idx + 1 : Math.max(0, idx - 1);
      const o = idx * 3;
      const o2 = nxt * 3;
      _v0.set(pts[o], pts[o + 1], pts[o + 2]);
      _v1.set(pts[o2], pts[o2 + 1], pts[o2 + 2]).sub(_v0);
      if (idx === n - 1) _v1.negate();
      if (_v1.lengthSq() < 1e-6) _v1.copy(this._fwd);

      _v2.copy(camPos).sub(_v0);
      _v3.crossVectors(_v1, _v2);
      if (_v3.lengthSq() < 1e-6) _v3.copy(this._right);
      else _v3.normalize();

      const lifeFrac = i < n ? clamp(1 - ages[idx] / MINER.trailLife, 0, 1) : 0;
      const w = width * (0.45 + 0.55 * lifeFrac);
      const po = i * 6;
      posArr[po] = _v0.x + _v3.x * w;
      posArr[po + 1] = _v0.y + _v3.y * w;
      posArr[po + 2] = _v0.z + _v3.z * w;
      posArr[po + 3] = _v0.x - _v3.x * w;
      posArr[po + 4] = _v0.y - _v3.y * w;
      posArr[po + 5] = _v0.z - _v3.z * w;

      const a = lifeFrac * lifeFrac * 0.85;
      alArr[i * 2] = a;
      alArr[i * 2 + 1] = a;
    }

    this._trailPosAttr.needsUpdate = true;
    this._trailAlphaAttr.needsUpdate = true;
  }

  _updateSniperFx(dt) {
    if (this._beamTimer > 0) {
      this._beamTimer -= dt;
      if (this._beamTimer <= 0) {
        this._beamTimer = 0;
        this._beamCore.visible = false;
        if (this._beamOuter) this._beamOuter.visible = false;
      } else {
        const k = clamp(this._beamTimer / MINER.beamLife, 0, 1);
        this._beamCore.material.opacity = k;
        if (this._beamOuter) this._beamOuter.material.opacity = k * k * 0.78;
      }
    }

    if (this._blastActive) {
      this._blastTimer += dt;
      const bt = this._blastTimer;

      // Sharp bright flash (0.45 s)
      if (bt < 0.45) {
        const fk = 1 - bt / 0.45;
        this._flashSprite.scale.setScalar(260 + bt * 180);
        this._flashSprite.material.opacity = fk * fk;
      } else {
        this._flashSprite.visible = false;
      }

      // Short shock ring (0.55 s), faces camera
      if (bt < 0.55) {
        const rk = bt / 0.55;
        this._ringMesh.scale.setScalar(24 + rk * 220);
        this._ringMesh.material.opacity = (1 - rk) * (1 - rk);
        if (this.ctx.camera && this.ctx.camera.quaternion) {
          this._ringMesh.quaternion.copy(this.ctx.camera.quaternion);
        }
      } else {
        this._ringMesh.visible = false;
      }

      // Flying debris shards (2.2 s)
      if (bt < 2.2) {
        const sk = 1 - bt / 2.2;
        const n = this._shards.length;
        for (let i = 0; i < n; i++) {
          const sh = this._shards[i];
          sh.pos.addScaledVector(sh.vel, dt);
          sh.rot.x += sh.spin.x * dt;
          sh.rot.y += sh.spin.y * dt;
          sh.rot.z += sh.spin.z * dt;
          _q0.setFromEuler(sh.rot);
          _scale.setScalar(sh.scale * (0.25 + 0.75 * sk));
          _m0.compose(sh.pos, _q0, _scale);
          this._shardMesh.setMatrixAt(i, _m0);
        }
        this._shardMesh.instanceMatrix.needsUpdate = true;
        this._shardMesh.material.opacity = sk;
      } else {
        this._shardMesh.visible = false;
        this._blastActive = false;
      }
    }
  }

  update(dt) {
    if (this._disposed || !this._started) return 'run';
    if (this._endState === 'done') return 'done';
    if (!(dt > 0)) return 'run';

    // Quiet fade-out on cancel()
    if (this._cancelling) {
      this._cancelT += dt;
      const frac = clamp(1 - this._cancelT / MINER.cancelFade, 0, 1);
      this.group.scale.setScalar(Math.max(0.001, frac));
      if (this._floodLight) this._floodLight.intensity = 3500 * frac;
      if (this._cancelT >= MINER.cancelFade) {
        this.group.visible = false;
        this._endState = 'done';
        return 'done';
      }
      return 'run';
    }

    this._time += dt;
    const player = this.ctx.player;
    const playerPos = player && player.pos ? player.pos : null;

    // 1) Animate debris band & handle player bumps
    this._updateDebris(dt);
    this._updatePlayerDebrisBump(dt);

    // 2) Mining ship idle/active visuals: drill spin, nav light blink, engine glow
    if (this._drillMesh) {
      this._drillMesh.rotation.z += dt * (this._shipMoving ? 0.9 : 0.35);
    }
    if (this._navMesh) {
      const blink = Math.sin(this._time * 3.8) > 0.25 ? 1.0 : 0.08;
      const tailBlink = Math.sin(this._time * 3.8 + 1.6) > 0.35 ? 1.0 : 0.1;
      this._navMesh.setColorAt(0, _col.setRGB(5.5 * blink, 0.25 * blink, 0.2 * blink));
      this._navMesh.setColorAt(1, _col.setRGB(0.25 * blink, 5.5 * blink, 0.7 * blink));
      this._navMesh.setColorAt(2, _col.setRGB(4.5 * tailBlink, 4.5 * tailBlink, 4.8 * tailBlink));
      this._navMesh.setColorAt(3, _col.setRGB(4.5 * tailBlink, 4.5 * tailBlink, 4.8 * tailBlink));
      if (this._navMesh.instanceColor) this._navMesh.instanceColor.needsUpdate = true;
    }
    if (this._engineMat) {
      if (this._shipMoving) this._engineMat.color.setRGB(1.4, 2.2, 3.6);
      else this._engineMat.color.setRGB(0.6, 0.9, 1.4);
    }

    // 3) Trigger 'lead' when player first comes within 1500 m of the band
    if (!this._leadStarted && playerPos && this._distToBand(playerPos) <= MINER.leadTriggerDist) {
      this._leadStarted = true;
      if (this.ctx.say) this.ctx.say('lead');
    }

    // 4) Haru leads through the gap at 80 m/s & emits soft light trail
    let emittingTrail = false;
    if (this._leadStarted && !this._haruReleased) {
      if (this._haruW < this._haruEndW) {
        this._haruW = Math.min(this._haruEndW, this._haruW + MINER.haruSpeed * dt);
        emittingTrail = true;
      }
      this._bandToWorld(MINER.gapU, MINER.gapV, this._haruW, this._haruGoal);
      this._haruLook.copy(this._haruGoal).addScaledVector(this._fwd, 120);
      if (this.ctx.holdWing) this.ctx.holdWing(0, this._haruGoal, this._haruLook);

      // Ship starts to follow Haru's trail at 25 m/s once Haru has entered the gap (w >= -bandD/2)
      if (!this._shipMoving && this._haruW >= -MINER.bandD * 0.5) {
        this._shipMoving = true;
      }
    }

    // Trail head: use Haru's actual position if close to the gap guide, else the guide point
    const haru = this.ctx.wing && this.ctx.wing[0];
    if (emittingTrail && haru && haru.pos && haru.pos.distanceToSquared(this._haruGoal) < 220 * 220) {
      _v5.copy(haru.pos);
    } else {
      _v5.copy(this._haruGoal);
    }
    this._updateTrail(dt, emittingTrail, _v5);

    // 5) Move mining ship through the gap at 25 m/s
    if (this._shipMoving) {
      this._shipW += MINER.shipSpeed * dt;
      this._bandToWorld(MINER.gapU, MINER.gapV, this._shipW, this._shipPos);
      this._shipGroup.position.copy(this._shipPos);
      if (this.ctx.marker && this.ctx.marker.set && this._endState === 'run') {
        this.ctx.marker.set(this._shipPos, MINER.markerLabel);
      }
    }

    // 6) Hostile heavy machine hover, scan light & Rin snipe sequence
    if (this._machineFoe.alive) {
      const bob = Math.sin(this._time * 0.65) * 4.5;
      this._machinePos.copy(this._machineHome).addScaledVector(this._up, bob);
      this._machineGroup.position.copy(this._machinePos);
      if (this._machineRing) {
        this._machineRing.rotation.x += dt * 0.6;
        this._machineRing.rotation.y += dt * 1.1;
      }
      if (this._machineScan) {
        this._machineScan.rotation.y = Math.sin(this._time * 0.55) * 0.42;
      }

      if (this._snipeState === 'idle' && playerPos) {
        const distToMachine = playerPos.distanceTo(this._machinePos);
        if (distToMachine <= MINER.snipeTriggerDist && this._isMachineVisibleFrom(playerPos)) {
          this._snipeState = 'waiting_talk';
          if (this.ctx.say) this.ctx.say('snipe_call');
        }
      } else if (this._snipeState === 'waiting_talk') {
        const isTalking = this.ctx.talking ? !!this.ctx.talking() : false;
        if (!isTalking) {
          const handled = this.ctx.rinSnipe ? !!this.ctx.rinSnipe(this._machineFoe) : false;
          if (handled) {
            this._snipeState = 'rin_external';
          } else {
            this._fireFallbackSnipe();
          }
        }
      }
    }

    // 7) Update sniper beam & burst FX
    this._updateSniperFx(dt);

    // 8) Check ship stern passing far side of band: 'pass' -> 'thanks' -> 'done'
    const sternW = this._shipW - MINER.shipLen * 0.5;
    if (this._endState === 'run' && sternW > MINER.bandD * 0.5) {
      this._endState = 'pass_said';
      if (!this._haruReleased && this.ctx.holdWing) {
        this._haruReleased = true;
        this.ctx.holdWing(0, null);
      }
      if (this.ctx.say) this.ctx.say('pass');
    } else if (this._endState === 'pass_said') {
      const isTalking = this.ctx.talking ? !!this.ctx.talking() : false;
      if (!isTalking) {
        this._endState = 'thanks_said';
        if (this.ctx.say) this.ctx.say('thanks');
      }
    } else if (this._endState === 'thanks_said') {
      const isTalking = this.ctx.talking ? !!this.ctx.talking() : false;
      if (!isTalking) {
        this._endState = 'done';
        if (this.ctx.marker && this.ctx.marker.clear) this.ctx.marker.clear();
        return 'done';
      }
    }

    return 'run';
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;

    if (!this._haruReleased && this.ctx && this.ctx.holdWing) {
      this._haruReleased = true;
      this.ctx.holdWing(0, null);
    }
    if (this.ctx && this.ctx.marker && this.ctx.marker.clear) {
      this.ctx.marker.clear();
    }
    if (this.scene && this.group) {
      this.scene.remove(this.group);
    }

    for (let i = 0; i < this._instanced.length; i++) this._instanced[i].dispose();
    for (let i = 0; i < this._geoms.length; i++) this._geoms[i].dispose();
    for (let i = 0; i < this._mats.length; i++) this._mats[i].dispose();
    for (let i = 0; i < this._textures.length; i++) this._textures[i].dispose();

    this._instanced.length = 0;
    this._geoms.length = 0;
    this._mats.length = 0;
    this._textures.length = 0;
    this._pieces.length = 0;
    this._shards.length = 0;
  }
}
