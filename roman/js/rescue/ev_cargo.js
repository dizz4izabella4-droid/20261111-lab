// ORBITAL LANCER — Rescue Event: Cargo Ship ('cargo')
// Plain ES module for Three.js r187. Zero external assets; all geometry built in code.
import * as THREE from 'three';
import { rng, clamp, smoothstep } from '../util.js';

const SHIP_SPEED = 60;         // m/s along ctx.dir
const ENGAGE_DIST = 1500;      // m from cargo ship to trigger 'engage' and reinforcement timer
const REINFORCE_DELAY = 15;    // s after engage before 2 more grabbers arrive from ahead
const PULL_DIST_MAX = 40;      // m container pulled off rack
const PULL_DURATION = 25;      // s to pull 0 -> 40 m
const RETURN_DURATION = 4;     // s for freed container to drift back onto rack
const HARU_OFFSET = 120;       // m off the farthest grabber
const HARU_SHOT_INTERVAL = 2.5;// s between distraction shots
const GRABBER_HP = 2;
const GRABBER_R = 9;
const GRABBER_APPROACH_SPEED = 260;

// Module-level temporaries — reused across update() for zero per-frame allocations
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _scale = new THREE.Vector3(1, 1, 1);
const _q0 = new THREE.Quaternion();
const _q1 = new THREE.Quaternion();
const _e0 = new THREE.Euler(0, 0, 0, 'YXZ');
const _m0 = new THREE.Matrix4();
const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
const _col = new THREE.Color();
const _fwd = new THREE.Vector3(0, 0, -1);
const _up = new THREE.Vector3(0, 1, 0);
const _altUp = new THREE.Vector3(1, 0, 0);
const _yAxis = new THREE.Vector3(0, 1, 0);

function makeGlowTexture(stops) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (!g) return null;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (let i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function mergeBoxes(parts, seed, wearAmt = 0.14) {
  const rand = rng(seed);
  const geoms = [];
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
    geoms.push({ g, color: p.color, hdr: p.hdr || null });
    totalVerts += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : g.attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const col = new Float32Array(totalVerts * 3);
  const idx = new Uint32Array(totalIdx);

  let vOff = 0;
  let iOff = 0;
  for (let i = 0; i < geoms.length; i++) {
    const { g, color, hdr } = geoms[i];
    const pAttr = g.attributes.position;
    const nAttr = g.attributes.normal;
    const count = pAttr.count;
    if (hdr) _col.setRGB(hdr[0], hdr[1], hdr[2]);
    else _col.setHex(color);

    for (let v = 0; v < count; v++) {
      const k = (vOff + v) * 3;
      pos[k] = pAttr.getX(v);
      pos[k + 1] = pAttr.getY(v);
      pos[k + 2] = pAttr.getZ(v);
      nrm[k] = nAttr.getX(v);
      nrm[k + 1] = nAttr.getY(v);
      nrm[k + 2] = nAttr.getZ(v);
      if (hdr) {
        col[k] = _col.r;
        col[k + 1] = _col.g;
        col[k + 2] = _col.b;
      } else {
        const w = 1 - wearAmt * 0.5 + rand() * wearAmt;
        col[k] = clamp(_col.r * w, 0, 1);
        col[k + 1] = clamp(_col.g * w, 0, 1);
        col[k + 2] = clamp(_col.b * w, 0, 1);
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
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}

// Build 180 m civilian cargo ship (nose at -Z = -90, stern at +Z = +90)
function buildShipGeometries(pc) {
  const hullParts = [
    // Forward cab / command module (-88 to -52)
    { sx: 26, sy: 18, sz: 34, x: 0, y: 2, z: -69, color: 0xd9cbb5 },
    // Upper bridge house on cab
    { sx: 18, sy: 10, sz: 18, x: 0, y: 15, z: -67, color: 0xe3d7c3 },
    // Forward nose bumper & sensor chin
    { sx: 20, sy: 11, sz: 6, x: 0, y: -1, z: -88, color: 0xc2853e },
    // Registration stripes along cab sides (warm rust-terracotta)
    { sx: 26.6, sy: 2.8, sz: 28, x: 0, y: 2.5, z: -69, color: 0xb8492c },
    // Central spine keel through the open cargo rack (-52 to +52)
    { sx: 9, sy: 8, sz: 108, x: 0, y: 0, z: 0, color: 0x5c574f },
    // Top and bottom longitudinal rack rails
    { sx: 5, sy: 2.5, sz: 104, x: 0, y: 9.5, z: 0, color: 0x7a7368 },
    { sx: 5, sy: 2.5, sz: 104, x: 0, y: -9.5, z: 0, color: 0x7a7368 },
    // Rear engineering / drive block (+52 to +86)
    { sx: 30, sy: 20, sz: 32, x: 0, y: 1, z: 68, color: 0xcfc1aa },
    // Rear registration stripe
    { sx: 30.6, sy: 3.2, sz: 24, x: 0, y: 1, z: 68, color: 0xb8492c },
    // Rear thruster housings (port & starboard)
    { sx: 10, sy: 11, sz: 10, x: -9.5, y: 0, z: 86, color: 0x45423d },
    { sx: 10, sy: 11, sz: 10, x: 9.5, y: 0, z: 86, color: 0x45423d },
    // Dorsal fuel pods on rear block
    { sx: 18, sy: 6, sz: 20, x: 0, y: 13.5, z: 66, color: 0xc79246 },
  ];

  // Transverse rack bulkheads separating the 4 bays (z = -46, -15, +15, +46)
  const bulkZ = [-46, -15, 15, 46];
  for (let i = 0; i < bulkZ.length; i++) {
    const z = bulkZ[i];
    hullParts.push({ sx: 36, sy: 2.4, sz: 3.2, x: 0, y: 9.5, z, color: 0x8a8173 });
    hullParts.push({ sx: 36, sy: 2.4, sz: 3.2, x: 0, y: -9.5, z, color: 0x8a8173 });
    if (pc) {
      hullParts.push({ sx: 2.0, sy: 19, sz: 2.4, x: -17, y: 0, z, color: 0x6b645a });
      hullParts.push({ sx: 2.0, sy: 19, sz: 2.4, x: 17, y: 0, z, color: 0x6b645a });
    }
  }

  if (pc) {
    // Extra PC greebles: roof comms mast, cab armor cheeks, engine radiator fins
    hullParts.push(
      { sx: 1.2, sy: 10, sz: 1.2, x: 5.5, y: 24, z: -64, color: 0x8e8679 },
      { sx: 5.5, sy: 1.2, sz: 1.2, x: 5.5, y: 27, z: -64, color: 0xc79246 },
      { sx: 4, sy: 8, sz: 20, x: -15, y: -1, z: -68, color: 0xbcae96 },
      { sx: 4, sy: 8, sz: 20, x: 15, y: -1, z: -68, color: 0xbcae96 },
      { sx: 2.2, sy: 16, sz: 18, x: -17, y: 1, z: 72, color: 0x5c564e },
      { sx: 2.2, sy: 16, sz: 18, x: 17, y: 1, z: 72, color: 0x5c564e }
    );
  }

  const litParts = [
    // Bridge front wrap-around window
    { sx: 14, sy: 3.0, sz: 0.8, x: 0, y: 15.5, z: -76.2, hdr: [2.6, 1.9, 0.85] },
    // Bridge side windows
    { sx: 0.8, sy: 2.6, sz: 10, x: -9.2, y: 15.5, z: -68, hdr: [2.3, 1.65, 0.75] },
    { sx: 0.8, sy: 2.6, sz: 10, x: 9.2, y: 15.5, z: -68, hdr: [2.3, 1.65, 0.75] },
    // Crew deck side window strips on cab
    { sx: 0.8, sy: 2.0, sz: 14, x: -13.3, y: 6.5, z: -68, hdr: [2.1, 1.5, 0.7] },
    { sx: 0.8, sy: 2.0, sz: 14, x: 13.3, y: 6.5, z: -68, hdr: [2.1, 1.5, 0.7] },
    // Rear engine glow cores (warm amber-blue)
    { sx: 7.4, sy: 8.4, sz: 1.0, x: -9.5, y: 0, z: 91.2, hdr: [1.4, 2.1, 3.4] },
    { sx: 7.4, sy: 8.4, sz: 1.0, x: 9.5, y: 0, z: 91.2, hdr: [1.4, 2.1, 3.4] },
  ];

  return {
    hullGeom: mergeBoxes(hullParts, 1101, 0.12),
    litGeom: mergeBoxes(litParts, 1102, 0),
  };
}

function buildContainerGeometry(pc) {
  const parts = [
    { sx: 14, sy: 10, sz: 22, x: 0, y: 0, z: 0, color: 0xffffff },
  ];
  if (pc) {
    // Structural ribs for richer silhouette
    parts.push(
      { sx: 14.8, sy: 10.8, sz: 1.8, x: 0, y: 0, z: -9, color: 0xd8d8d8 },
      { sx: 14.8, sy: 10.8, sz: 1.8, x: 0, y: 0, z: 0, color: 0xd8d8d8 },
      { sx: 14.8, sy: 10.8, sz: 1.8, x: 0, y: 0, z: 9, color: 0xd8d8d8 }
    );
  }
  return mergeBoxes(parts, 1103, 0.08);
}

// Grabber drone: box-made dark hull, two claw arms pointing toward -Z
function buildGrabberGeometries(pc) {
  const bodyParts = [
    // Main armored chassis
    { sx: 8.5, sy: 5.2, sz: 9.5, x: 0, y: 0, z: 0, color: 0x2b3038 },
    // Top sensor cowl
    { sx: 5.5, sy: 2.2, sz: 6.5, x: 0, y: 3.4, z: -0.5, color: 0x393f48 },
    // Rear thruster block
    { sx: 6.5, sy: 3.6, sz: 3.0, x: 0, y: 0, z: 5.6, color: 0x1e2228 },
    // Left claw arm (upper boom + inward pincer)
    { sx: 1.8, sy: 2.0, sz: 7.5, x: -4.8, y: -0.6, z: -5.8, ry: 0.16, color: 0x3d434d },
    { sx: 1.6, sy: 1.8, sz: 4.5, x: -3.2, y: -0.6, z: -10.6, ry: -0.42, color: 0x6b3228 },
    // Right claw arm (upper boom + inward pincer)
    { sx: 1.8, sy: 2.0, sz: 7.5, x: 4.8, y: -0.6, z: -5.8, ry: -0.16, color: 0x3d434d },
    { sx: 1.6, sy: 1.8, sz: 4.5, x: 3.2, y: -0.6, z: -10.6, ry: 0.42, color: 0x6b3228 },
  ];
  if (pc) {
    // Side stabilizer fins
    bodyParts.push(
      { sx: 3.2, sy: 1.0, sz: 4.5, x: -5.4, y: 1.2, z: 2.2, rz: 0.25, color: 0x252a31 },
      { sx: 3.2, sy: 1.0, sz: 4.5, x: 5.4, y: 1.2, z: 2.2, rz: -0.25, color: 0x252a31 }
    );
  }
  const eyeParts = [
    { sx: 2.0, sy: 1.1, sz: 0.8, x: -1.7, y: 1.0, z: -4.9, hdr: [4.2, 0.45, 0.25] },
    { sx: 2.0, sy: 1.1, sz: 0.8, x: 1.7, y: 1.0, z: -4.9, hdr: [4.2, 0.45, 0.25] },
  ];
  return {
    bodyGeom: mergeBoxes(bodyParts, 1104, 0.12),
    eyeGeom: mergeBoxes(eyeParts, 1105, 0),
  };
}

// Clean non-overlapping 4x2 layout (z = -36, -12, +12, +36)
const BAY_SLOTS = [
  { x: -15, y: 0, z: -36, side: -1, color: 0xc26d3a },
  { x: -15, y: 0, z: -12, side: -1, color: 0x4f7482 },
  { x: -15, y: 0, z:  12, side: -1, color: 0xc99c47 },
  { x: -15, y: 0, z:  36, side: -1, color: 0x788255 },
  { x:  15, y: 0, z: -36, side:  1, color: 0xb8523d },
  { x:  15, y: 0, z: -12, side:  1, color: 0x5c727d },
  { x:  15, y: 0, z:  12, side:  1, color: 0xc78942 },
  { x:  15, y: 0, z:  36, side:  1, color: 0x857863 },
];

// Initial 4 grabbers latch onto bays 0, 3, 4, 7; 2 reinforcements target bays 1 and 6
const INITIAL_BAYS = [0, 3, 4, 7];
const REINFORCE_BAYS = [1, 6];

export class CargoEvent {
  static id = 'cargo';

  constructor(ctx) {
    this.ctx = ctx;
    this.pc = ctx.pc !== false;
    this.group = new THREE.Group();
    this._shipGroup = new THREE.Group();
    this._started = false;
    this._disposed = false;
    this._cancelling = false;
    this._cancelT = 0;

    this._elapsed = 0;
    this._engaged = false;
    this._engageT = 0;
    this._reinforceSpawned = false;
    this._phase = 'run'; // 'run' | 'clear' | 'thanks' | 'done'

    this._shipPos = new THREE.Vector3();
    this._shipDir = new THREE.Vector3(0, 0, -1);
    this._shipQuat = new THREE.Quaternion();
    this._shipRight = new THREE.Vector3(1, 0, 0);
    this._shipUp = new THREE.Vector3(0, 1, 0);

    // Haru distraction state
    this._haruGoal = new THREE.Vector3();
    this._haruFrom = new THREE.Vector3();
    this._haruHeld = false;
    this._haruShotT = 1.2;

    this._foes = [];
    this._grabbers = [];
    this._containers = [];
    this._geoms = [];
    this._mats = [];
    this._texs = [];
    this._instanced = [];
    this._navLocal = [
      new THREE.Vector3(-17, 10.5, -62), // port red
      new THREE.Vector3(17, 10.5, -62),  // starboard green
      new THREE.Vector3(0, 15.5, 86),    // tail white
    ];
    this._navGlowPos = null;
    this._navGlowPoints = null;
    this._grabGlowPos = null;
    this._grabGlowPoints = null;
  }

  start() {
    if (this._started || this._disposed) return;
    this._started = true;
    const ctx = this.ctx;

    if (ctx.at) this._shipPos.copy(ctx.at);
    if (ctx.dir && ctx.dir.lengthSq() > 1e-6) this._shipDir.copy(ctx.dir).normalize();
    else this._shipDir.set(0, 0, -1);

    // Build ship basis (local -Z points along _shipDir)
    const refUp = Math.abs(this._shipDir.dot(_up)) > 0.95 ? _altUp : _up;
    this._shipRight.crossVectors(this._shipDir, refUp).normalize();
    this._shipUp.crossVectors(this._shipRight, this._shipDir).normalize();
    _m0.makeBasis(this._shipRight, this._shipUp, _v0.copy(this._shipDir).negate());
    this._shipQuat.setFromRotationMatrix(_m0);

    // 1. Cargo ship meshes
    const { hullGeom, litGeom } = buildShipGeometries(this.pc);
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.62,
      metalness: 0.32,
    });
    const litMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
    });
    this._geoms.push(hullGeom, litGeom);
    this._mats.push(hullMat, litMat);

    const hullMesh = new THREE.Mesh(hullGeom, hullMat);
    const litMesh = new THREE.Mesh(litGeom, litMat);
    hullMesh.castShadow = hullMesh.receiveShadow = false;
    litMesh.castShadow = litMesh.receiveShadow = false;
    this._shipGroup.add(hullMesh, litMesh);

    // Navigation lights (3 instances: red port, green starboard, white tail)
    const navGeom = new THREE.BoxGeometry(1.8, 1.8, 1.8);
    const navMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const navMesh = new THREE.InstancedMesh(navGeom, navMat, 3);
    navMesh.frustumCulled = false;
    navMesh.castShadow = navMesh.receiveShadow = false;
    for (let i = 0; i < 3; i++) {
      _m0.makeTranslation(this._navLocal[i].x, this._navLocal[i].y, this._navLocal[i].z);
      navMesh.setMatrixAt(i, _m0);
    }
    navMesh.setColorAt(0, _col.setRGB(5.0, 0.35, 0.25));
    navMesh.setColorAt(1, _col.setRGB(0.3, 5.0, 0.7));
    navMesh.setColorAt(2, _col.setRGB(4.5, 4.5, 4.5));
    navMesh.instanceMatrix.needsUpdate = true;
    if (navMesh.instanceColor) navMesh.instanceColor.needsUpdate = true;
    this._shipGroup.add(navMesh);
    this._navMesh = navMesh;
    this._geoms.push(navGeom);
    this._mats.push(navMat);
    this._instanced.push(navMesh);

    // PC-only glow sprites for cab windows, engine plumes, and nav lights
    if (this.pc) {
      const warmTex = makeGlowTexture([
        [0, 'rgba(255,240,200,0.95)'],
        [0.35, 'rgba(255,180,85,0.45)'],
        [1, 'rgba(255,140,40,0)'],
      ]);
      const engTex = makeGlowTexture([
        [0, 'rgba(220,240,255,0.95)'],
        [0.35, 'rgba(110,175,255,0.45)'],
        [1, 'rgba(60,120,255,0)'],
      ]);
      const dotTex = makeGlowTexture([
        [0, 'rgba(255,255,255,1)'],
        [0.3, 'rgba(255,255,255,0.6)'],
        [1, 'rgba(255,255,255,0)'],
      ]);
      if (warmTex) this._texs.push(warmTex);
      if (engTex) this._texs.push(engTex);
      if (dotTex) this._texs.push(dotTex);

      const winGlowMat = new THREE.SpriteMaterial({
        map: warmTex,
        color: 0xffd28a,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const engGlowMat = new THREE.SpriteMaterial({
        map: engTex,
        color: 0x99ccff,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this._mats.push(winGlowMat, engGlowMat);

      const sBridge = new THREE.Sprite(winGlowMat);
      sBridge.position.set(0, 15.5, -77);
      sBridge.scale.set(22, 9, 1);
      const sCab = new THREE.Sprite(winGlowMat);
      sCab.position.set(0, 5.5, -70);
      sCab.scale.set(32, 11, 1);
      const sEngL = new THREE.Sprite(engGlowMat);
      sEngL.position.set(-9.5, 0, 93);
      sEngL.scale.setScalar(20);
      const sEngR = new THREE.Sprite(engGlowMat);
      sEngR.position.set(9.5, 0, 93);
      sEngR.scale.setScalar(20);
      this._shipGroup.add(sBridge, sCab, sEngL, sEngR);

      // Nav light halos as a single Points draw call
      this._navGlowPos = new Float32Array(9);
      const ngCol = new Float32Array([1, 0.2, 0.15, 0.2, 1, 0.35, 1, 1, 1]);
      for (let i = 0; i < 3; i++) {
        this._navGlowPos[i * 3] = this._navLocal[i].x;
        this._navGlowPos[i * 3 + 1] = this._navLocal[i].y;
        this._navGlowPos[i * 3 + 2] = this._navLocal[i].z;
      }
      const ngGeo = new THREE.BufferGeometry();
      ngGeo.setAttribute('position', new THREE.BufferAttribute(this._navGlowPos, 3));
      ngGeo.setAttribute('color', new THREE.BufferAttribute(ngCol, 3));
      const ngMat = new THREE.PointsMaterial({
        map: dotTex,
        size: 16,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this._navGlowPoints = new THREE.Points(ngGeo, ngMat);
      this._shipGroup.add(this._navGlowPoints);
      this._geoms.push(ngGeo);
      this._mats.push(ngMat);
    }

    this._shipGroup.position.copy(this._shipPos);
    this._shipGroup.quaternion.copy(this._shipQuat);
    this.group.add(this._shipGroup);

    // 2. Containers (8 instances, never in foes or props)
    const contGeom = buildContainerGeometry(this.pc);
    const contMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.68,
      metalness: 0.28,
    });
    const contMesh = new THREE.InstancedMesh(contGeom, contMat, BAY_SLOTS.length);
    contMesh.frustumCulled = false;
    contMesh.castShadow = contMesh.receiveShadow = false;
    for (let i = 0; i < BAY_SLOTS.length; i++) {
      const s = BAY_SLOTS[i];
      contMesh.setColorAt(i, _col.setHex(s.color));
      this._containers.push({
        idx: i,
        localX: s.x,
        localY: s.y,
        localZ: s.z,
        side: s.side,
        pos: new THREE.Vector3(),
        pullDist: 0,
        pullT: 0,
        returning: false,
        returnT: 0,
        returnStartDist: 0,
        wobblePh: i * 1.1,
      });
    }
    if (contMesh.instanceColor) contMesh.instanceColor.needsUpdate = true;
    this.group.add(contMesh);
    this._contMesh = contMesh;
    this._geoms.push(contGeom);
    this._mats.push(contMat);
    this._instanced.push(contMesh);

    // 3. Grabber drones (6 total: 4 active + 2 reinforcements)
    const { bodyGeom, eyeGeom } = buildGrabberGeometries(this.pc);
    const grabBodyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.55,
      metalness: 0.55,
    });
    const grabEyeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
    });
    const grabBodyMesh = new THREE.InstancedMesh(bodyGeom, grabBodyMat, 6);
    const grabEyeMesh = new THREE.InstancedMesh(eyeGeom, grabEyeMat, 6);
    grabBodyMesh.frustumCulled = grabEyeMesh.frustumCulled = false;
    grabBodyMesh.castShadow = grabBodyMesh.receiveShadow = false;
    grabEyeMesh.castShadow = grabEyeMesh.receiveShadow = false;
    this.group.add(grabBodyMesh, grabEyeMesh);
    this._grabBodyMesh = grabBodyMesh;
    this._grabEyeMesh = grabEyeMesh;
    this._geoms.push(bodyGeom, eyeGeom);
    this._mats.push(grabBodyMat, grabEyeMat);
    this._instanced.push(grabBodyMesh, grabEyeMesh);

    // Red-orange glow points for grabber visibility at range
    const redGlowTex = makeGlowTexture([
      [0, 'rgba(255,225,200,1)'],
      [0.25, 'rgba(255,80,40,0.9)'],
      [1, 'rgba(255,20,0,0)'],
    ]);
    if (redGlowTex) this._texs.push(redGlowTex);
    this._grabGlowPos = new Float32Array(6 * 3);
    const ggGeo = new THREE.BufferGeometry();
    ggGeo.setAttribute('position', new THREE.BufferAttribute(this._grabGlowPos, 3).setUsage(THREE.DynamicDrawUsage));
    const ggMat = new THREE.PointsMaterial({
      map: redGlowTex,
      size: 16,
      sizeAttenuation: false,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xffffff,
    });
    this._grabGlowPoints = new THREE.Points(ggGeo, ggMat);
    this._grabGlowPoints.frustumCulled = false;
    this.group.add(this._grabGlowPoints);
    this._geoms.push(ggGeo);
    this._mats.push(ggMat);

    // 4. Tether beams (inner core + PC outer soft glow)
    const beamCoreGeom = new THREE.CylinderGeometry(0.45, 0.45, 1, 6, 1, true);
    const beamCoreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(3.2, 1.1, 0.35),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this._beamCoreMesh = new THREE.InstancedMesh(beamCoreGeom, beamCoreMat, 6);
    this._beamCoreMesh.frustumCulled = false;
    this.group.add(this._beamCoreMesh);
    this._geoms.push(beamCoreGeom);
    this._mats.push(beamCoreMat);
    this._instanced.push(this._beamCoreMesh);

    this._beamOuterMesh = null;
    if (this.pc) {
      const beamOuterGeom = new THREE.CylinderGeometry(1.5, 1.5, 1, 8, 1, true);
      const beamOuterMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.2, 0.5, 0.2),
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      this._beamOuterMesh = new THREE.InstancedMesh(beamOuterGeom, beamOuterMat, 6);
      this._beamOuterMesh.frustumCulled = false;
      this.group.add(this._beamOuterMesh);
      this._geoms.push(beamOuterGeom);
      this._mats.push(beamOuterMat);
      this._instanced.push(this._beamOuterMesh);
    }

    // Populate the 6 grabber records (4 initial + 2 reinforcements)
    const allBays = [
      INITIAL_BAYS[0], INITIAL_BAYS[1], INITIAL_BAYS[2], INITIAL_BAYS[3],
      REINFORCE_BAYS[0], REINFORCE_BAYS[1],
    ];
    for (let i = 0; i < 6; i++) {
      const initial = i < 4;
      const foe = {
        pos: new THREE.Vector3(),
        r: GRABBER_R,
        alive: initial,
        hp: GRABBER_HP,
        rescue: true,
      };
      this._foes.push(foe);
      this._grabbers.push({
        idx: i,
        foe,
        bayIdx: allBays[i],
        state: initial ? 'pull' : 'pending', // 'pending' | 'approach' | 'pull'
        quat: new THREE.Quaternion(),
        ph: i * 1.37,
      });
    }

    // Place containers and initial grabbers immediately
    this._updateContainersAndGrabbers(0);

    if (ctx.scene) ctx.scene.add(this.group);
    if (ctx.marker) ctx.marker.set(this._shipPos, 'CARGO SHIP');
    if (ctx.say) ctx.say('start');
  }

  get foes() {
    return this._foes;
  }

  get props() {
    return null;
  }

  kill(t) {
    if (!t || !t.alive) return;
    let grab = null;
    for (let i = 0; i < this._grabbers.length; i++) {
      if (this._grabbers[i].foe === t) {
        grab = this._grabbers[i];
        break;
      }
    }
    if (!grab) return;
    t.alive = false;
    t.hp = 0;
    const c = this._containers[grab.bayIdx];
    if (c && c.pullDist > 0) {
      c.returning = true;
      c.returnT = 0;
      c.returnStartDist = c.pullDist;
    }
    if (this.ctx.explode) this.ctx.explode(t.pos, 9);
    if (this.ctx.sfx && this.ctx.sfx.explosion) this.ctx.sfx.explosion(0.6);
  }

  _spawnReinforcements() {
    this._reinforceSpawned = true;
    for (let i = 4; i < 6; i++) {
      const g = this._grabbers[i];
      if (g.state !== 'pending') continue;
      const sideSign = i === 4 ? -1 : 1;
      g.foe.pos
        .copy(this._shipPos)
        .addScaledVector(this._shipDir, 620 + (i - 4) * 90)
        .addScaledVector(this._shipRight, sideSign * 170)
        .addScaledVector(this._shipUp, sideSign * 45);
      g.foe.hp = GRABBER_HP;
      g.foe.alive = true;
      g.state = 'approach';
    }
  }

  _updateContainersAndGrabbers(dt) {
    // Update containers
    for (let i = 0; i < this._containers.length; i++) {
      const c = this._containers[i];
      if (c.returning) {
        c.returnT = Math.min(RETURN_DURATION, c.returnT + dt);
        const k = smoothstep(0, RETURN_DURATION, c.returnT);
        c.pullDist = c.returnStartDist * (1 - k);
        if (c.returnT >= RETURN_DURATION) {
          c.pullDist = 0;
          c.returning = false;
        }
      }
      c.wobblePh += dt * 1.4;
      const pullOut = c.pullDist;
      const lx = c.localX + c.side * pullOut;
      const ly = c.localY + (pullOut > 0.1 ? Math.sin(c.wobblePh) * 0.6 : 0);
      const lz = c.localZ;
      c.pos.set(lx, ly, lz).applyQuaternion(this._shipQuat).add(this._shipPos);
      _scale.set(1, 1, 1);
      _m0.compose(c.pos, this._shipQuat, _scale);
      this._contMesh.setMatrixAt(i, _m0);
    }
    this._contMesh.instanceMatrix.needsUpdate = true;

    // Update grabbers and tether beams
    const ggPos = this._grabGlowPos;
    const pulse = 0.85 + 0.15 * Math.sin(this._elapsed * 10);
    for (let i = 0; i < this._grabbers.length; i++) {
      const g = this._grabbers[i];
      if (!g.foe.alive) {
        this._grabBodyMesh.setMatrixAt(i, _zeroMat);
        this._grabEyeMesh.setMatrixAt(i, _zeroMat);
        this._beamCoreMesh.setMatrixAt(i, _zeroMat);
        if (this._beamOuterMesh) this._beamOuterMesh.setMatrixAt(i, _zeroMat);
        ggPos[i * 3] = ggPos[i * 3 + 1] = ggPos[i * 3 + 2] = 1e7;
        continue;
      }

      const c = this._containers[g.bayIdx];
      g.ph += dt * 2.1;

      // Latch hover position: 15 m outward from container
      _v0.copy(this._shipRight).multiplyScalar(c.side * 15.5);
      _v1.copy(c.pos).add(_v0);
      _v1.addScaledVector(this._shipUp, Math.sin(g.ph) * 1.1);

      if (g.state === 'approach') {
        _v2.copy(_v1).sub(g.foe.pos);
        const rem = _v2.length();
        const step = GRABBER_APPROACH_SPEED * dt;
        if (rem <= step + 12) {
          g.foe.pos.copy(_v1);
          g.state = 'pull';
          c.returning = false;
        } else {
          g.foe.pos.addScaledVector(_v2, step / rem);
        }
        // Face velocity direction toward container
        if (rem > 1e-3) {
          _m0.lookAt(g.foe.pos, _v1, this._shipUp);
          g.quat.setFromRotationMatrix(_m0);
        }
      } else {
        // Pulling container 0..40 m over 25 s
        if (dt > 0) {
          c.pullT = Math.min(PULL_DURATION, c.pullT + dt);
          c.pullDist = (c.pullT / PULL_DURATION) * PULL_DIST_MAX;
          // Recompute container & latch position with updated pullDist
          const lx = c.localX + c.side * c.pullDist;
          const ly = c.localY + Math.sin(c.wobblePh) * 0.6;
          c.pos.set(lx, ly, c.localZ).applyQuaternion(this._shipQuat).add(this._shipPos);
          _v1.copy(c.pos).add(_v0).addScaledVector(this._shipUp, Math.sin(g.ph) * 1.1);
        }
        g.foe.pos.copy(_v1);
        // Face the container
        _m0.lookAt(g.foe.pos, c.pos, this._shipUp);
        g.quat.setFromRotationMatrix(_m0);
      }

      _scale.set(1, 1, 1);
      _m0.compose(g.foe.pos, g.quat, _scale);
      this._grabBodyMesh.setMatrixAt(i, _m0);
      this._grabEyeMesh.setMatrixAt(i, _m0);

      // Glow point slightly in front of eyes
      _v2.set(0, 1.0, -5.5).applyQuaternion(g.quat).add(g.foe.pos);
      ggPos[i * 3] = _v2.x;
      ggPos[i * 3 + 1] = _v2.y;
      ggPos[i * 3 + 2] = _v2.z;

      // Tether beam (visible while latched/pulling)
      if (g.state === 'pull') {
        _v2.set(0, -0.5, -6.0).applyQuaternion(g.quat).add(g.foe.pos); // claw origin
        _v3.copy(c.pos).sub(_v2);
        const len = _v3.length();
        if (len > 0.2) {
          _v0.copy(_v2).addScaledVector(_v3, 0.5);
          _v3.divideScalar(len);
          _q0.setFromUnitVectors(_yAxis, _v3);
          _scale.set(pulse, len, pulse);
          _m0.compose(_v0, _q0, _scale);
          this._beamCoreMesh.setMatrixAt(i, _m0);
          if (this._beamOuterMesh) {
            _scale.set(pulse * 1.15, len, pulse * 1.15);
            _m0.compose(_v0, _q0, _scale);
            this._beamOuterMesh.setMatrixAt(i, _m0);
          }
        } else {
          this._beamCoreMesh.setMatrixAt(i, _zeroMat);
          if (this._beamOuterMesh) this._beamOuterMesh.setMatrixAt(i, _zeroMat);
        }
      } else {
        this._beamCoreMesh.setMatrixAt(i, _zeroMat);
        if (this._beamOuterMesh) this._beamOuterMesh.setMatrixAt(i, _zeroMat);
      }
    }

    this._grabBodyMesh.instanceMatrix.needsUpdate = true;
    this._grabEyeMesh.instanceMatrix.needsUpdate = true;
    this._beamCoreMesh.instanceMatrix.needsUpdate = true;
    if (this._beamOuterMesh) this._beamOuterMesh.instanceMatrix.needsUpdate = true;
    this._grabGlowPoints.geometry.attributes.position.needsUpdate = true;
  }

  update(dt) {
    if (this._disposed || !this._started) return 'done';
    const step = clamp(dt || 0, 0, 0.1);
    const ctx = this.ctx;

    if (this._cancelling) {
      this._cancelT += step;
      const k = clamp(1 - this._cancelT, 0, 1);
      this.group.scale.setScalar(Math.max(0.001, k));
      if (this._cancelT >= 1) {
        this.group.visible = false;
        return 'done';
      }
      return 'run';
    }

    this._elapsed += step;

    // 1. Advance cargo ship along ctx.dir at 60 m/s
    this._shipPos.addScaledVector(this._shipDir, SHIP_SPEED * step);
    this._shipGroup.position.copy(this._shipPos);

    // Blinking navigation lights (red port, green starboard, white tail)
    const blinkOn = Math.sin(this._elapsed * 4.5) > 0.25 ? 1.0 : 0.12;
    this._navMesh.setColorAt(0, _col.setRGB(5.0 * blinkOn, 0.35 * blinkOn, 0.25 * blinkOn));
    this._navMesh.setColorAt(1, _col.setRGB(0.3 * blinkOn, 5.0 * blinkOn, 0.7 * blinkOn));
    this._navMesh.setColorAt(2, _col.setRGB(4.5 * blinkOn, 4.5 * blinkOn, 4.5 * blinkOn));
    if (this._navMesh.instanceColor) this._navMesh.instanceColor.needsUpdate = true;
    if (this._navGlowPoints) this._navGlowPoints.material.opacity = 0.85 * blinkOn;

    // 2. Check player proximity for 'engage'
    if (!this._engaged && ctx.player && ctx.player.pos) {
      if (ctx.player.pos.distanceTo(this._shipPos) <= ENGAGE_DIST) {
        this._engaged = true;
        this._engageT = 0;
        if (ctx.say) ctx.say('engage');
      }
    }

    // 3. Spawn 2 reinforcement grabbers 15 s after engage (if event still active)
    if (this._engaged && !this._reinforceSpawned && this._phase === 'run') {
      this._engageT += step;
      if (this._engageT >= REINFORCE_DELAY) {
        this._spawnReinforcements();
      }
    }

    // 4. Update containers, grabbers, and tether beams
    this._updateContainersAndGrabbers(step);

    // 5. Find alive grabbers & farthest grabber for Haru
    let aliveCount = 0;
    let farthest = null;
    let farthestDistSq = -1;
    for (let i = 0; i < this._grabbers.length; i++) {
      const g = this._grabbers[i];
      if (!g.foe.alive) continue;
      aliveCount++;
      const d2 = g.foe.pos.distanceToSquared(this._shipPos);
      if (d2 > farthestDistSq) {
        farthestDistSq = d2;
        farthest = g;
      }
    }

    if (aliveCount > 0 && farthest) {
      const c = this._containers[farthest.bayIdx];
      // Hold Haru 120 m off the farthest grabber (outward + slightly up)
      this._haruGoal
        .copy(farthest.foe.pos)
        .addScaledVector(this._shipRight, c.side * HARU_OFFSET * 0.86)
        .addScaledVector(this._shipUp, HARU_OFFSET * 0.5);
      if (ctx.holdWing) ctx.holdWing(0, this._haruGoal, farthest.foe.pos);
      this._haruHeld = true;

      // Distraction rifle bolt every 2.5 s (without killing)
      this._haruShotT -= step;
      if (this._haruShotT <= 0) {
        this._haruShotT = HARU_SHOT_INTERVAL;
        if (ctx.wingShot) {
          const haru = ctx.wing && ctx.wing[0];
          if (haru && haru.pos) this._haruFrom.copy(haru.pos);
          else this._haruFrom.copy(this._haruGoal);
          ctx.wingShot(0, this._haruFrom, farthest.foe.pos);
        }
      }
    } else {
      // All grabbers dead — release Haru and run closing dialogue sequence
      if (this._haruHeld) {
        this._haruHeld = false;
        if (ctx.holdWing) ctx.holdWing(0, null);
      }
      const talking = !!(ctx.talking && ctx.talking());
      if (this._phase === 'run') {
        this._phase = 'clear';
        if (ctx.say) ctx.say('clear');
      } else if (this._phase === 'clear' && !talking) {
        this._phase = 'thanks';
        if (ctx.say) ctx.say('thanks');
      } else if (this._phase === 'thanks' && !talking) {
        this._phase = 'done';
        if (ctx.marker) ctx.marker.clear();
        return 'done';
      }
    }

    if (ctx.marker) ctx.marker.set(this._shipPos, 'CARGO SHIP');
    return 'run';
  }

  cancel() {
    if (this._cancelling || this._disposed) return;
    this._cancelling = true;
    this._cancelT = 0;
    for (let i = 0; i < this._foes.length; i++) this._foes[i].alive = false;
    if (this._haruHeld) {
      this._haruHeld = false;
      if (this.ctx.holdWing) this.ctx.holdWing(0, null);
    }
    if (this.ctx.marker) this.ctx.marker.clear();
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    if (this._haruHeld) {
      this._haruHeld = false;
      if (this.ctx.holdWing) this.ctx.holdWing(0, null);
    }
    if (this.ctx.marker) this.ctx.marker.clear();
    if (this.ctx.scene && this.group) this.ctx.scene.remove(this.group);

    for (let i = 0; i < this._instanced.length; i++) this._instanced[i].dispose();
    for (let i = 0; i < this._geoms.length; i++) this._geoms[i].dispose();
    for (let i = 0; i < this._mats.length; i++) this._mats[i].dispose();
    for (let i = 0; i < this._texs.length; i++) this._texs[i].dispose();

    this._instanced.length = 0;
    this._geoms.length = 0;
    this._mats.length = 0;
    this._texs.length = 0;
    this._foes.length = 0;
    this._grabbers.length = 0;
    this._containers.length = 0;
  }
}
