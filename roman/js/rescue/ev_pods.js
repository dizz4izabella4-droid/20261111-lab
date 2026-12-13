// ORBITAL LANCER — Rescue Event: Life Pods ('pods')
// Plain ES module for Three.js r187. Zero external assets; all geometry built in code.
import * as THREE from 'three';
import { rng, clamp, smoothstep, damp } from '../util.js';

const SWARM_HP = 1;
const SWARM_R = 5;
const SWARM_SPEED = 380;
const SWARM_TURN = 2.4;
const SWARM_RAM_DMG = 10;
const PLAYER_R = 10;
const POD_R = 4;

// Recovery timing: 20 s per pod (7 s approach + 5 s tractor lock + 8 s lift into bay)
const APPROACH_DUR = 7;
const TRACTOR_DUR = 5;
const LIFT_DUR = 8;
const SHIP_HOVER_Y = 34;

// 3 waves of 4, 5, 5 swarm drones, 15 s apart
const WAVE_TIMES = [5, 20, 35];
const WAVE_COUNTS = [4, 5, 5];
const TOTAL_SWARM = 14;

// 3 life pod offsets around ctx.at (pairwise distances: ~214 m, ~219 m, ~247 m — all within 150..300 m)
const POD_OFFSETS = [
  [-110,  10, -70],
  [ 100, -15, -40],
  [   0,  30, 150],
];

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
const _up = new THREE.Vector3(0, 1, 0);
const _altUp = new THREE.Vector3(1, 0, 0);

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

function mergeBoxes(parts, seed, wearAmt = 0.12) {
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

// 120 m civilian recovery ship with lit open ventral bay (nose at -Z = -60, stern at +Z = +60)
function buildRecoveryShipGeometries(pc) {
  const hullParts = [
    // Upper main dorsal hull above the open bay
    { sx: 30, sy: 12, sz: 112, x: 0, y: 10, z: 0, color: 0xe2d8c5 },
    // Forward nose & bridge section (-60 to -24)
    { sx: 26, sy: 16, sz: 34, x: 0, y: 2, z: -42, color: 0xd9cbb5 },
    // Elevated bridge tower
    { sx: 16, sy: 9, sz: 18, x: 0, y: 19, z: -38, color: 0xeae2d2 },
    // Open ventral bay side walls (leaving central 18 m x 44 m bay open underneath!)
    { sx: 7, sy: 14, sz: 52, x: -12.5, y: -3, z: 2, color: 0xd0c2ab },
    { sx: 7, sy: 14, sz: 52, x:  12.5, y: -3, z: 2, color: 0xd0c2ab },
    // Dark recessed bay ceiling
    { sx: 18, sy: 2, sz: 46, x: 0, y: 4.5, z: 2, color: 0x383c42 },
    // Rescue orange registration stripes along both sides
    { sx: 30.8, sy: 3.4, sz: 86, x: 0, y: 10, z: -4, color: 0xd96828 },
    // Rear engine block (+28 to +58)
    { sx: 32, sy: 18, sz: 28, x: 0, y: 2, z: 43, color: 0xcabca6 },
    // Twin thruster shrouds
    { sx: 9, sy: 10, sz: 8, x: -10, y: 1, z: 58, color: 0x474540 },
    { sx: 9, sy: 10, sz: 8, x:  10, y: 1, z: 58, color: 0x474540 },
  ];

  if (pc) {
    // PC details: bay guide rails, rescue cross-bars, comms antenna, side pods
    hullParts.push(
      { sx: 2.2, sy: 2.2, sz: 46, x: -9.5, y: -9.5, z: 2, color: 0xd98a28 },
      { sx: 2.2, sy: 2.2, sz: 46, x:  9.5, y: -9.5, z: 2, color: 0xd98a28 },
      { sx: 1.2, sy: 9, sz: 1.2, x: -5, y: 27, z: -34, color: 0x8d867a },
      { sx: 4.5, sy: 1.2, sz: 1.2, x: -5, y: 29, z: -34, color: 0xd96828 },
      { sx: 4, sy: 7, sz: 24, x: -18, y: 8, z: 32, color: 0xbcae96 },
      { sx: 4, sy: 7, sz: 24, x:  18, y: 8, z: 32, color: 0xbcae96 }
    );
  }

  const litParts = [
    // Bridge windows (warm gold)
    { sx: 12.5, sy: 2.8, sz: 0.8, x: 0, y: 19.5, z: -47.2, hdr: [2.6, 1.95, 0.9] },
    { sx: 0.8, sy: 2.4, sz: 10, x: -8.2, y: 19.5, z: -39, hdr: [2.2, 1.65, 0.8] },
    { sx: 0.8, sy: 2.4, sz: 10, x:  8.2, y: 19.5, z: -39, hdr: [2.2, 1.65, 0.8] },
    // Lit open bay interior guide light strips (bright warm-cyan)
    { sx: 1.2, sy: 1.4, sz: 40, x: -8.8, y: 2.2, z: 2, hdr: [1.8, 2.7, 3.0] },
    { sx: 1.2, sy: 1.4, sz: 40, x:  8.8, y: 2.2, z: 2, hdr: [1.8, 2.7, 3.0] },
    { sx: 12, sy: 1.2, sz: 12, x: 0, y: 3.3, z: 2, hdr: [1.6, 2.8, 3.2] },
    // Engine cores
    { sx: 6.8, sy: 7.6, sz: 0.8, x: -10, y: 1, z: 62.2, hdr: [1.3, 2.1, 3.5] },
    { sx: 6.8, sy: 7.6, sz: 0.8, x:  10, y: 1, z: 62.2, hdr: [1.3, 2.1, 3.5] },
  ];

  return {
    hullGeom: mergeBoxes(hullParts, 2101, 0.1),
    litGeom: mergeBoxes(litParts, 2102, 0),
  };
}

// 6 m life pod capsule (warm white + rescue orange band)
function buildPodGeometries(pc) {
  const bodyParts = [
    { sx: 3.4, sy: 3.2, sz: 5.2, x: 0, y: 0, z: 0, color: 0xe6dfd0 },
    // Tapered fore/aft caps (made of boxes)
    { sx: 2.6, sy: 2.4, sz: 0.8, x: 0, y: 0, z: -2.9, color: 0xd96828 },
    { sx: 2.6, sy: 2.4, sz: 0.8, x: 0, y: 0, z:  2.9, color: 0x5c5a56 },
    // Rescue orange band around middle
    { sx: 3.6, sy: 3.4, sz: 1.3, x: 0, y: 0, z: 0.4, color: 0xd96828 },
  ];
  if (pc) {
    bodyParts.push(
      { sx: 0.7, sy: 0.7, sz: 3.2, x: -1.9, y: -1.2, z: 0, color: 0x706c64 },
      { sx: 0.7, sy: 0.7, sz: 3.2, x:  1.9, y: -1.2, z: 0, color: 0x706c64 }
    );
  }
  const portholeParts = [
    { sx: 1.2, sy: 1.0, sz: 0.5, x: 0, y: 0.35, z: -3.15, hdr: [2.8, 2.1, 1.0] },
    { sx: 0.4, sy: 0.8, sz: 1.2, x: -1.75, y: 0.35, z: -1.1, hdr: [2.5, 1.9, 0.9] },
    { sx: 0.4, sy: 0.8, sz: 1.2, x:  1.75, y: 0.35, z: -1.1, hdr: [2.5, 1.9, 0.9] },
  ];
  const beaconGeom = new THREE.BoxGeometry(0.75, 0.75, 0.75);
  beaconGeom.translate(0, 2.05, 0);
  return {
    bodyGeom: mergeBoxes(bodyParts, 2103, 0.08),
    portholeGeom: mergeBoxes(portholeParts, 2104, 0),
    beaconGeom,
  };
}

// Swarm drone geometry (matching hostiles.js HOSTILE.swarm: box body + flat wings)
function buildSwarmGeometry() {
  return mergeBoxes([
    { sx: 3.0, sy: 1.6, sz: 7.0, x: 0, y: 0, z: 0, color: 0x30353d },
    { sx: 9.0, sy: 0.6, sz: 2.4, x: 0, y: 0, z: 0.4, color: 0x262b32 },
  ], 2105, 0.1);
}

export class PodsEvent {
  static id = 'pods';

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
    this._phase = 'run'; // 'run' | 'clear' | 'thanks' | 'done'
    this._guardSaid = false;
    this._wingHeld = false;

    this._center = new THREE.Vector3();
    this._fwd = new THREE.Vector3(0, 0, -1);
    this._right = new THREE.Vector3(1, 0, 0);
    this._up = new THREE.Vector3(0, 1, 0);

    // Recovery ship state
    this._shipPos = new THREE.Vector3();
    this._shipStartPos = new THREE.Vector3();
    this._shipGoalPos = new THREE.Vector3();
    this._shipQuat = new THREE.Quaternion();
    this._podTargetIdx = 0;
    this._recStage = 'approach'; // 'approach' | 'tractor' | 'lift' | 'done'
    this._recT = 0;

    // Wingman & marker scratch vectors
    this._haruGoal = new THREE.Vector3();
    this._rinGoal = new THREE.Vector3();
    this._markerPos = new THREE.Vector3();
    this._hitPos = new THREE.Vector3();

    this._pods = [];
    this._foes = [];
    this._swarm = [];
    this._wavesSpawned = 0;

    this._geoms = [];
    this._mats = [];
    this._texs = [];
    this._instanced = [];
    this._navLocal = [
      new THREE.Vector3(-16, 10, -28), // port red
      new THREE.Vector3( 16, 10, -28), // starboard green
      new THREE.Vector3(  0, 13,  57), // tail white
    ];
    this._navGlowPoints = null;
    this._beaconGlowPos = null;
    this._beaconGlowPoints = null;
    this._swEyePos = null;
    this._swEyes = null;
    this._tractorCore = null;
    this._tractorOuter = null;
  }

  start() {
    if (this._started || this._disposed) return;
    this._started = true;
    const ctx = this.ctx;
    const rand = rng(2209);

    if (ctx.at) this._center.copy(ctx.at);
    if (ctx.dir && ctx.dir.lengthSq() > 1e-6) this._fwd.copy(ctx.dir).normalize();
    else this._fwd.set(0, 0, -1);

    const refUp = Math.abs(this._fwd.dot(_up)) > 0.95 ? _altUp : _up;
    this._right.crossVectors(this._fwd, refUp).normalize();
    this._up.crossVectors(this._right, this._fwd).normalize();

    // 1. Recovery ship (~120 m)
    const { hullGeom, litGeom } = buildRecoveryShipGeometries(this.pc);
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.58,
      metalness: 0.34,
    });
    const litMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
    this._geoms.push(hullGeom, litGeom);
    this._mats.push(hullMat, litMat);

    const hullMesh = new THREE.Mesh(hullGeom, hullMat);
    const litMesh = new THREE.Mesh(litGeom, litMat);
    hullMesh.castShadow = hullMesh.receiveShadow = false;
    litMesh.castShadow = litMesh.receiveShadow = false;
    this._shipGroup.add(hullMesh, litMesh);

    // Nav lights (3 instances)
    const navGeom = new THREE.BoxGeometry(1.6, 1.6, 1.6);
    const navMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const navMesh = new THREE.InstancedMesh(navGeom, navMat, 3);
    navMesh.frustumCulled = false;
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

    // Tractor light beam (projects down -Y from open bay)
    const tCoreGeo = new THREE.CylinderGeometry(3.2, 6.5, 1, 10, 1, true);
    tCoreGeo.translate(0, -0.5, 0);
    const tCoreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.9, 2.2, 2.6),
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this._tractorCore = new THREE.Mesh(tCoreGeo, tCoreMat);
    this._tractorCore.position.set(0, 2.0, 2.0);
    this._tractorCore.visible = false;
    this._shipGroup.add(this._tractorCore);
    this._geoms.push(tCoreGeo);
    this._mats.push(tCoreMat);

    if (this.pc) {
      const tOuterGeo = new THREE.CylinderGeometry(5.5, 11.5, 1, 12, 1, true);
      tOuterGeo.translate(0, -0.5, 0);
      const tOuterMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.5, 1.5, 2.0),
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      this._tractorOuter = new THREE.Mesh(tOuterGeo, tOuterMat);
      this._tractorOuter.position.set(0, 2.0, 2.0);
      this._tractorOuter.visible = false;
      this._shipGroup.add(this._tractorOuter);
      this._geoms.push(tOuterGeo);
      this._mats.push(tOuterMat);

      // Glow sprites for bridge, bay interior, engines + nav glow Points
      const warmTex = makeGlowTexture([
        [0, 'rgba(255,240,200,0.95)'],
        [0.35, 'rgba(255,180,90,0.45)'],
        [1, 'rgba(255,140,40,0)'],
      ]);
      const bayTex = makeGlowTexture([
        [0, 'rgba(220,255,255,0.95)'],
        [0.4, 'rgba(100,220,245,0.45)'],
        [1, 'rgba(40,160,220,0)'],
      ]);
      const dotTex = makeGlowTexture([
        [0, 'rgba(255,255,255,1)'],
        [0.3, 'rgba(255,255,255,0.6)'],
        [1, 'rgba(255,255,255,0)'],
      ]);
      if (warmTex) this._texs.push(warmTex);
      if (bayTex) this._texs.push(bayTex);
      if (dotTex) this._texs.push(dotTex);

      const bridgeMat = new THREE.SpriteMaterial({
        map: warmTex,
        color: 0xffd28a,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const bayMat = new THREE.SpriteMaterial({
        map: bayTex,
        color: 0x8ceeff,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this._mats.push(bridgeMat, bayMat);

      const sBridge = new THREE.Sprite(bridgeMat);
      sBridge.position.set(0, 19.5, -48);
      sBridge.scale.set(20, 8, 1);
      const sBay1 = new THREE.Sprite(bayMat);
      sBay1.position.set(0, 1.0, -8);
      sBay1.scale.set(22, 12, 1);
      const sBay2 = new THREE.Sprite(bayMat);
      sBay2.position.set(0, 1.0, 12);
      sBay2.scale.set(22, 12, 1);
      const sEngL = new THREE.Sprite(bayMat);
      sEngL.position.set(-10, 1, 64);
      sEngL.scale.setScalar(16);
      const sEngR = new THREE.Sprite(bayMat);
      sEngR.position.set(10, 1, 64);
      sEngR.scale.setScalar(16);
      this._shipGroup.add(sBridge, sBay1, sBay2, sEngL, sEngR);

      const ngPos = new Float32Array(9);
      const ngCol = new Float32Array([1, 0.2, 0.15, 0.2, 1, 0.35, 1, 1, 1]);
      for (let i = 0; i < 3; i++) {
        ngPos[i * 3] = this._navLocal[i].x;
        ngPos[i * 3 + 1] = this._navLocal[i].y;
        ngPos[i * 3 + 2] = this._navLocal[i].z;
      }
      const ngGeo = new THREE.BufferGeometry();
      ngGeo.setAttribute('position', new THREE.BufferAttribute(ngPos, 3));
      ngGeo.setAttribute('color', new THREE.BufferAttribute(ngCol, 3));
      const ngMat = new THREE.PointsMaterial({
        map: dotTex,
        size: 14,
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

    this.group.add(this._shipGroup);

    // 2. Life Pods (3 instances, never in foes or props)
    const { bodyGeom, portholeGeom, beaconGeom } = buildPodGeometries(this.pc);
    const podBodyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.55,
      metalness: 0.3,
    });
    const podPortMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
    const podBeaconMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this._podBodyMesh = new THREE.InstancedMesh(bodyGeom, podBodyMat, 3);
    this._podPortMesh = new THREE.InstancedMesh(portholeGeom, podPortMat, 3);
    this._podBeaconMesh = new THREE.InstancedMesh(beaconGeom, podBeaconMat, 3);
    this._podBodyMesh.frustumCulled = this._podPortMesh.frustumCulled = this._podBeaconMesh.frustumCulled = false;
    this.group.add(this._podBodyMesh, this._podPortMesh, this._podBeaconMesh);
    this._geoms.push(bodyGeom, portholeGeom, beaconGeom);
    this._mats.push(podBodyMat, podPortMat, podBeaconMat);
    this._instanced.push(this._podBodyMesh, this._podPortMesh, this._podBeaconMesh);

    if (this.pc) {
      const bTex = makeGlowTexture([
        [0, 'rgba(255,240,200,1)'],
        [0.3, 'rgba(255,175,65,0.85)'],
        [1, 'rgba(255,110,20,0)'],
      ]);
      if (bTex) this._texs.push(bTex);
      this._beaconGlowPos = new Float32Array(9);
      const bgGeo = new THREE.BufferGeometry();
      bgGeo.setAttribute('position', new THREE.BufferAttribute(this._beaconGlowPos, 3).setUsage(THREE.DynamicDrawUsage));
      const bgMat = new THREE.PointsMaterial({
        map: bTex,
        size: 18,
        sizeAttenuation: false,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: 0xffc864,
      });
      this._beaconGlowPoints = new THREE.Points(bgGeo, bgMat);
      this._beaconGlowPoints.frustumCulled = false;
      this.group.add(this._beaconGlowPoints);
      this._geoms.push(bgGeo);
      this._mats.push(bgMat);
    }

    for (let i = 0; i < 3; i++) {
      const o = POD_OFFSETS[i];
      const basePos = new THREE.Vector3()
        .copy(this._center)
        .addScaledVector(this._right, o[0])
        .addScaledVector(this._up, o[1])
        .addScaledVector(this._fwd, o[2]);
      this._pods.push({
        idx: i,
        basePos,
        pos: basePos.clone(),
        liftStartPos: basePos.clone(),
        rot: new THREE.Euler(0, i * 1.1, 0),
        ph: i * 2.1,
        rockAmp: 0,
        rockPh: 0,
        collected: false,
      });
    }

    // Place recovery ship arriving from the +right side of Pod 0
    this._shipPos
      .copy(this._pods[0].basePos)
      .addScaledVector(this._right, 340)
      .addScaledVector(this._up, SHIP_HOVER_Y + 25);
    this._shipStartPos.copy(this._shipPos);
    this._shipGoalPos.copy(this._pods[0].basePos).addScaledVector(this._up, SHIP_HOVER_Y);
    _m0.lookAt(this._shipPos, this._shipGoalPos, this._up);
    this._shipQuat.setFromRotationMatrix(_m0);
    this._shipGroup.position.copy(this._shipPos);
    this._shipGroup.quaternion.copy(this._shipQuat);

    // 3. Swarm drones (14 total across 3 groups: 4 + 5 + 5)
    const swGeom = buildSwarmGeometry();
    const swMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.55,
      metalness: 0.55,
    });
    this._swMesh = new THREE.InstancedMesh(swGeom, swMat, TOTAL_SWARM);
    this._swMesh.frustumCulled = false;
    this.group.add(this._swMesh);
    this._geoms.push(swGeom);
    this._mats.push(swMat);
    this._instanced.push(this._swMesh);

    const redTex = makeGlowTexture([
      [0, 'rgba(255,230,200,1)'],
      [0.25, 'rgba(255,100,40,0.9)'],
      [1, 'rgba(255,30,0,0)'],
    ]);
    if (redTex) this._texs.push(redTex);
    this._swEyePos = new Float32Array(TOTAL_SWARM * 3);
    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute('position', new THREE.BufferAttribute(this._swEyePos, 3).setUsage(THREE.DynamicDrawUsage));
    const eMat = new THREE.PointsMaterial({
      map: redTex,
      size: 13,
      sizeAttenuation: false,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xffffff,
    });
    this._swEyes = new THREE.Points(eGeo, eMat);
    this._swEyes.frustumCulled = false;
    this.group.add(this._swEyes);
    this._geoms.push(eGeo);
    this._mats.push(eMat);

    for (let i = 0; i < TOTAL_SWARM; i++) {
      const foe = {
        pos: new THREE.Vector3(),
        r: SWARM_R,
        alive: false,
        hp: SWARM_HP,
        rescue: true,
      };
      this._foes.push(foe);
      this._swarm.push({
        idx: i,
        foe,
        vel: new THREE.Vector3(),
        quat: new THREE.Quaternion(),
        ph: rand() * Math.PI * 2,
        targetPod: i % 3,
        bounceT: 0,
      });
    }

    this._syncPods();
    this._syncSwarm();

    if (ctx.scene) ctx.scene.add(this.group);
    this._markerPos.copy(this._pods[0].pos);
    if (ctx.marker) ctx.marker.set(this._markerPos, 'LIFE PODS');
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
    t.alive = false;
    t.hp = 0;
    if (this.ctx.explode) this.ctx.explode(t.pos, 6);
    if (this.ctx.sfx && this.ctx.sfx.explosion) this.ctx.sfx.explosion(0.45);
  }

  _spawnWave(waveIdx) {
    let startIdx = 0;
    for (let i = 0; i < waveIdx; i++) startIdx += WAVE_COUNTS[i];
    const count = WAVE_COUNTS[waveIdx];
    const spreadY = waveIdx === 1 ? 75 : -45;
    const spreadZ = (waveIdx - 1) * 140;

    for (let k = 0; k < count; k++) {
      const d = this._swarm[startIdx + k];
      if (!d) continue;
      const a = (k / count) * Math.PI * 2;
      // Spawn from the drone side (-right ~950 m outside the pods)
      d.foe.pos
        .copy(this._center)
        .addScaledVector(this._right, -950 - k * 25)
        .addScaledVector(this._up, spreadY + Math.sin(a) * 65)
        .addScaledVector(this._fwd, spreadZ + Math.cos(a) * 85);
      d.vel.copy(this._right).multiplyScalar(SWARM_SPEED * 0.7);
      d.foe.hp = SWARM_HP;
      d.foe.alive = true;
      d.bounceT = 0;
      d.targetPod = (k + waveIdx) % 3;
    }
  }

  _updateRecoveryShip(dt) {
    if (this._recStage === 'done') {
      // Hold station gently after all 3 pods are inside
      this._tractorCore.visible = false;
      if (this._tractorOuter) this._tractorOuter.visible = false;
      return;
    }

    const pod = this._pods[this._podTargetIdx];
    this._recT += dt;

    if (this._recStage === 'approach') {
      const k = smoothstep(0, APPROACH_DUR, this._recT);
      this._shipGoalPos.copy(pod.basePos).addScaledVector(this._up, SHIP_HOVER_Y);
      this._shipPos.lerpVectors(this._shipStartPos, this._shipGoalPos, k);

      _v0.copy(this._shipGoalPos).sub(this._shipStartPos);
      if (_v0.lengthSq() > 1) {
        _v1.copy(this._shipPos).add(_v0);
        _m0.lookAt(this._shipPos, _v1, this._up);
        _q0.setFromRotationMatrix(_m0);
        this._shipQuat.slerp(_q0, 1 - Math.exp(-3.0 * dt));
      }

      this._tractorCore.visible = false;
      if (this._tractorOuter) this._tractorOuter.visible = false;

      if (this._recT >= APPROACH_DUR) {
        this._shipPos.copy(this._shipGoalPos);
        this._recStage = 'tractor';
        this._recT = 0;
        if (!this._guardSaid) {
          this._guardSaid = true;
          if (this.ctx.say) this.ctx.say('guard');
        }
      }
    } else if (this._recStage === 'tractor') {
      this._shipPos.copy(pod.basePos).addScaledVector(this._up, SHIP_HOVER_Y);
      const beamLen = Math.max(4, SHIP_HOVER_Y - 1.5);
      const pulse = 0.85 + 0.15 * Math.sin(this._elapsed * 9);
      this._tractorCore.visible = true;
      this._tractorCore.scale.set(pulse, beamLen, pulse);
      if (this._tractorOuter) {
        this._tractorOuter.visible = true;
        this._tractorOuter.scale.set(pulse * 1.08, beamLen, pulse * 1.08);
      }
      if (this._recT >= TRACTOR_DUR) {
        this._recStage = 'lift';
        this._recT = 0;
        pod.liftStartPos.copy(pod.pos);
      }
    } else if (this._recStage === 'lift') {
      const k = smoothstep(0, LIFT_DUR, this._recT);
      // Pod rises smoothly into the open ventral bay
      _v0.copy(this._shipPos).addScaledVector(this._up, -2);
      pod.pos.lerpVectors(pod.liftStartPos, _v0, k);
      const beamLen = Math.max(2, this._shipPos.distanceTo(pod.pos));
      const pulse = 0.9 + 0.1 * Math.sin(this._elapsed * 12);
      this._tractorCore.visible = true;
      this._tractorCore.scale.set(pulse, beamLen, pulse);
      if (this._tractorOuter) {
        this._tractorOuter.visible = true;
        this._tractorOuter.scale.set(pulse * 1.1, beamLen, pulse * 1.1);
      }

      if (this._recT >= LIFT_DUR) {
        pod.collected = true;
        this._tractorCore.visible = false;
        if (this._tractorOuter) this._tractorOuter.visible = false;
        this._podTargetIdx++;
        if (this._podTargetIdx >= this._pods.length) {
          this._recStage = 'done';
        } else {
          this._shipStartPos.copy(this._shipPos);
          this._recStage = 'approach';
          this._recT = 0;
        }
      }
    }

    this._shipGroup.position.copy(this._shipPos);
    this._shipGroup.quaternion.copy(this._shipQuat);
  }

  _updateSwarm(dt) {
    const playerPos = this.ctx.player && this.ctx.player.pos ? this.ctx.player.pos : null;
    let aliveCount = 0;

    for (let i = 0; i < this._swarm.length; i++) {
      const d = this._swarm[i];
      if (!d.foe.alive) continue;
      aliveCount++;

      d.ph += dt * 3.2;

      // Pick an uncollected pod (or fallback to recovery ship if all 3 are collected)
      let pod = this._pods[d.targetPod];
      if (!pod || pod.collected) {
        pod = null;
        for (let p = 0; p < this._pods.length; p++) {
          if (!this._pods[p].collected) {
            pod = this._pods[p];
            d.targetPod = p;
            break;
          }
        }
      }

      if (d.bounceT > 0) {
        d.bounceT = Math.max(0, d.bounceT - dt);
        // Coast away briefly after bouncing off pod
        d.foe.pos.addScaledVector(d.vel, dt);
      } else {
        const goal = pod ? pod.pos : this._shipPos;
        _v0.copy(goal).sub(d.foe.pos);
        const dist = _v0.length();
        if (dist > 1e-3) _v0.divideScalar(dist);
        else _v0.set(1, 0, 0);

        // Slight weaving like hostiles.js swarm
        const weave = Math.min(1, dist / 500) * 0.3;
        _v1.set(Math.sin(d.ph), Math.cos(d.ph * 1.3), Math.sin(d.ph * 0.7)).multiplyScalar(weave);
        _v0.add(_v1).normalize().multiplyScalar(SWARM_SPEED);

        d.vel.lerp(_v0, 1 - Math.exp(-SWARM_TURN * dt));
        d.foe.pos.addScaledVector(d.vel, dt);

        // Bounce off pod (pod rocks, never destroyed)
        if (pod && dist < POD_R + SWARM_R + 3) {
          pod.rockAmp = Math.min(1.0, pod.rockAmp + 0.85);
          // Reflect away from pod
          _v2.copy(d.foe.pos).sub(pod.pos);
          if (_v2.lengthSq() < 1e-4) _v2.copy(this._right).negate();
          _v2.normalize();
          d.foe.pos.copy(pod.pos).addScaledVector(_v2, POD_R + SWARM_R + 4);
          d.vel.copy(_v2).multiplyScalar(SWARM_SPEED * 0.65);
          d.vel.addScaledVector(this._up, (Math.sin(d.ph) * 0.4 + 0.25) * 160);
          d.bounceT = 1.4;
        }
      }

      // If player flies directly into the swarm drone's path, ram player
      if (playerPos && d.foe.pos.distanceToSquared(playerPos) < (SWARM_R + PLAYER_R) * (SWARM_R + PLAYER_R)) {
        this._hitPos.copy(d.foe.pos);
        if (this.ctx.hitPlayer) this.ctx.hitPlayer(SWARM_RAM_DMG, this._hitPos, 'swarm');
        this.kill(d.foe);
        aliveCount--;
        continue;
      }

      if (d.vel.lengthSq() > 4) {
        _v2.copy(d.foe.pos).add(d.vel);
        _m0.lookAt(d.foe.pos, _v2, this._up);
        d.quat.setFromRotationMatrix(_m0);
      }
    }

    this._syncSwarm();
    return aliveCount;
  }

  _syncPods() {
    const beaconOn = Math.sin(this._elapsed * 2.2) > 0.15 ? 1.0 : 0.12;
    for (let i = 0; i < this._pods.length; i++) {
      const p = this._pods[i];
      if (p.collected) {
        this._podBodyMesh.setMatrixAt(i, _zeroMat);
        this._podPortMesh.setMatrixAt(i, _zeroMat);
        this._podBeaconMesh.setMatrixAt(i, _zeroMat);
        if (this._beaconGlowPos) {
          this._beaconGlowPos[i * 3] = this._beaconGlowPos[i * 3 + 1] = this._beaconGlowPos[i * 3 + 2] = 1e7;
        }
        continue;
      }

      // Gentle drift when not being lifted
      const beingLifted = (this._recStage === 'lift' && i === this._podTargetIdx);
      if (!beingLifted) {
        p.pos.copy(p.basePos);
        p.pos.addScaledVector(this._up, Math.sin(p.ph + this._elapsed * 0.8) * 1.4);
      }

      const rockX = p.rockAmp * Math.sin(p.rockPh) * 0.55;
      const rockZ = p.rockAmp * Math.cos(p.rockPh * 1.3) * 0.55;
      _e0.set(rockX, p.rot.y + this._elapsed * 0.12, rockZ);
      _q0.setFromEuler(_e0);
      _scale.set(1, 1, 1);
      _m0.compose(p.pos, _q0, _scale);
      this._podBodyMesh.setMatrixAt(i, _m0);
      this._podPortMesh.setMatrixAt(i, _m0);
      this._podBeaconMesh.setMatrixAt(i, _m0);

      const b = Math.sin(this._elapsed * 2.2 + i * 1.7) > 0.15 ? 1.0 : 0.12;
      this._podBeaconMesh.setColorAt(i, _col.setRGB(4.2 * b, 2.2 * b, 0.5 * b));

      if (this._beaconGlowPos) {
        _v0.set(0, 2.2, 0).applyQuaternion(_q0).add(p.pos);
        this._beaconGlowPos[i * 3] = _v0.x;
        this._beaconGlowPos[i * 3 + 1] = _v0.y;
        this._beaconGlowPos[i * 3 + 2] = _v0.z;
      }
    }
    this._podBodyMesh.instanceMatrix.needsUpdate = true;
    this._podPortMesh.instanceMatrix.needsUpdate = true;
    this._podBeaconMesh.instanceMatrix.needsUpdate = true;
    if (this._podBeaconMesh.instanceColor) this._podBeaconMesh.instanceColor.needsUpdate = true;
    if (this._beaconGlowPoints) {
      this._beaconGlowPoints.geometry.attributes.position.needsUpdate = true;
      this._beaconGlowPoints.material.opacity = 0.75 * beaconOn + 0.15;
    }
  }

  _syncSwarm() {
    const e = this._swEyePos;
    for (let i = 0; i < this._swarm.length; i++) {
      const d = this._swarm[i];
      if (!d.foe.alive) {
        this._swMesh.setMatrixAt(i, _zeroMat);
        e[i * 3] = e[i * 3 + 1] = e[i * 3 + 2] = 1e7;
        continue;
      }
      _scale.set(1, 1, 1);
      _m0.compose(d.foe.pos, d.quat, _scale);
      this._swMesh.setMatrixAt(i, _m0);
      _v0.set(0, 0.3, -3.8).applyQuaternion(d.quat).add(d.foe.pos);
      e[i * 3] = _v0.x;
      e[i * 3 + 1] = _v0.y;
      e[i * 3 + 2] = _v0.z;
    }
    this._swMesh.instanceMatrix.needsUpdate = true;
    this._swEyes.geometry.attributes.position.needsUpdate = true;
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

    // 1. Decay pod rocking
    for (let i = 0; i < this._pods.length; i++) {
      const p = this._pods[i];
      if (p.rockAmp > 0.001) {
        p.rockPh += step * 11.0;
        p.rockAmp = damp(p.rockAmp, 0, 2.2, step);
      } else {
        p.rockAmp = 0;
      }
    }

    // 2. Blinking ship nav lights
    const blinkOn = Math.sin(this._elapsed * 4.2) > 0.25 ? 1.0 : 0.12;
    this._navMesh.setColorAt(0, _col.setRGB(5.0 * blinkOn, 0.35 * blinkOn, 0.25 * blinkOn));
    this._navMesh.setColorAt(1, _col.setRGB(0.3 * blinkOn, 5.0 * blinkOn, 0.7 * blinkOn));
    this._navMesh.setColorAt(2, _col.setRGB(4.5 * blinkOn, 4.5 * blinkOn, 4.5 * blinkOn));
    if (this._navMesh.instanceColor) this._navMesh.instanceColor.needsUpdate = true;
    if (this._navGlowPoints) this._navGlowPoints.material.opacity = 0.85 * blinkOn;

    // 3. Spawn swarm waves every 15 s (at 5 s, 20 s, 35 s)
    while (this._wavesSpawned < WAVE_TIMES.length && this._elapsed >= WAVE_TIMES[this._wavesSpawned]) {
      this._spawnWave(this._wavesSpawned);
      this._wavesSpawned++;
    }

    // 4. Advance recovery ship & pod lifting
    this._updateRecoveryShip(step);
    this._syncPods();

    // 5. Advance swarm drones
    const aliveSwarm = this._updateSwarm(step);

    // 6. Check completion: all 3 pods collected, all 3 waves spawned, and no drones left
    let nextPod = null;
    for (let i = 0; i < this._pods.length; i++) {
      if (!this._pods[i].collected) {
        nextPod = this._pods[i];
        break;
      }
    }

    const allPodsIn = nextPod === null;
    const allWavesOut = this._wavesSpawned >= WAVE_TIMES.length;

    if (allPodsIn && allWavesOut && aliveSwarm === 0) {
      if (this._wingHeld) {
        this._wingHeld = false;
        if (ctx.holdWing) {
          ctx.holdWing(0, null);
          ctx.holdWing(1, null);
        }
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
    } else {
      // Position Haru 80 m beside the next pod; Rin 600 m outside on the drone approach side (-right)
      const focusPos = nextPod ? nextPod.pos : this._shipPos;
      this._haruGoal
        .copy(focusPos)
        .addScaledVector(this._fwd, 64)
        .addScaledVector(this._right, -48);
      this._rinGoal
        .copy(this._center)
        .addScaledVector(this._right, -600)
        .addScaledVector(this._up, 40);
      if (ctx.holdWing) {
        ctx.holdWing(0, this._haruGoal, this._rinGoal);
        ctx.holdWing(1, this._rinGoal, this._center);
      }
      this._wingHeld = true;
    }

    this._markerPos.copy(nextPod ? nextPod.pos : this._shipPos);
    if (ctx.marker) ctx.marker.set(this._markerPos, 'LIFE PODS');
    return 'run';
  }

  cancel() {
    if (this._cancelling || this._disposed) return;
    this._cancelling = true;
    this._cancelT = 0;
    for (let i = 0; i < this._foes.length; i++) this._foes[i].alive = false;
    if (this._wingHeld) {
      this._wingHeld = false;
      if (this.ctx.holdWing) {
        this.ctx.holdWing(0, null);
        this.ctx.holdWing(1, null);
      }
    }
    if (this.ctx.marker) this.ctx.marker.clear();
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    if (this._wingHeld) {
      this._wingHeld = false;
      if (this.ctx.holdWing) {
        this.ctx.holdWing(0, null);
        this.ctx.holdWing(1, null);
      }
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
    this._swarm.length = 0;
    this._pods.length = 0;
  }
}
