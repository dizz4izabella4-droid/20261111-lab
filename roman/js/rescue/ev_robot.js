// ORBITAL LANCER — Rescue Event: Lost Work Robot (id: 'robot')
// Plain ES module for Three.js r187. Zero external assets; all geometry built in code.
import * as THREE from 'three';
import { rng, clamp, damp } from '../util.js';

const TENDER_DIST = 1200; // m away from ctx.at
const FOUND_DIST = 300; // m: starts following
const FOLLOW_DIST = 60; // m behind player
const MAX_FOLLOW_SPEED = 120; // m/s
const WAIT_DIST = 400; // m: stops and waits
const RESUME_DIST = 250; // m: resumes following
const HOME_DIST = 40; // m from tender hatch
const HOMING_PULL_DIST = 120; // m: robot recognizes open tender hatch and heads in
const DOCK_DURATION = 1.1; // s to fly inside bay
const CANCEL_FADE = 1.0;

// Module-level scratch objects (reused across update() for zero per-frame allocations)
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

function mergeBoxes(parts, seed) {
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
    geoms.push({ g, color: p.color, wear: p.wear !== false });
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
    const { g, color, wear } = geoms[i];
    const pA = g.attributes.position;
    const nA = g.attributes.normal;
    const count = pA.count;
    _col.setHex(color);

    for (let v = 0; v < count; v++) {
      const k = (vOff + v) * 3;
      pos[k] = pA.getX(v);
      pos[k + 1] = pA.getY(v);
      pos[k + 2] = pA.getZ(v);
      nrm[k] = nA.getX(v);
      nrm[k + 1] = nA.getY(v);
      nrm[k + 2] = nA.getZ(v);
      const w = wear ? 0.91 + rand() * 0.14 : 1.0;
      col[k] = clamp(_col.r * w, 0, 1);
      col[k + 1] = clamp(_col.g * w, 0, 1);
      col[k + 2] = clamp(_col.b * w, 0, 1);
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

// Cute, box-made ~3 m work robot (faces -Z)
function buildRobotParts(pc) {
  const body = [
    // Main boxy torso (friendly safety yellow-ochre)
    { sx: 1.7, sy: 1.85, sz: 1.55, x: 0, y: 0, z: 0, color: 0xe6b547 },
    // Dark recessed face plate around the round eye
    { sx: 1.25, sy: 0.95, sz: 0.18, x: 0, y: 0.25, z: -0.78, color: 0x262b32 },
    // Cute rounded-off top cap / visor hood (warm cream)
    { sx: 1.55, sy: 0.42, sz: 1.45, x: 0, y: 1.05, z: -0.05, color: 0xeee5d4 },
    // Rear mini thruster backpack
    { sx: 1.15, sy: 1.05, sz: 0.55, x: 0, y: -0.05, z: 0.95, color: 0x454d58 },
    // Little registration stripe around belly
    { sx: 1.76, sy: 0.24, sz: 1.6, x: 0, y: -0.45, z: 0, color: 0xc84c24, wear: false },
    // Stubby bottom skids
    { sx: 0.42, sy: 0.3, sz: 1.2, x: -0.48, y: -1.05, z: 0, color: 0x343942 },
    { sx: 0.42, sy: 0.3, sz: 1.2, x: 0.48, y: -1.05, z: 0, color: 0x343942 },
  ];
  if (pc) {
    // Extra PC detail: stubby top antenna, shoulder collars, tiny thruster nozzles
    body.push(
      { sx: 0.12, sy: 0.65, sz: 0.12, x: 0.42, y: 1.5, z: 0.15, color: 0x9aa4b0 },
      { sx: 0.24, sy: 0.24, sz: 0.24, x: 0.42, y: 1.86, z: 0.15, color: 0xe85a2c, wear: false },
      { sx: 0.25, sy: 0.45, sz: 0.45, x: -0.95, y: 0.1, z: -0.05, color: 0x3b424c },
      { sx: 0.25, sy: 0.45, sz: 0.45, x: 0.95, y: 0.1, z: -0.05, color: 0x3b424c },
      { sx: 0.34, sy: 0.34, sz: 0.28, x: -0.32, y: -0.25, z: 1.3, color: 0x22262c },
      { sx: 0.34, sy: 0.34, sz: 0.28, x: 0.32, y: -0.25, z: 1.3, color: 0x22262c },
    );
  }
  return body;
}

// Supply depot pickup tender (~30 m long, open lit hatch at front -Z facing the approaching robot)
function buildTenderParts(pc) {
  const hull = [
    // Aft main hull (warm civilian cream/ivory)
    { sx: 13.5, sy: 8.5, sz: 19, x: 0, y: 0, z: 4.5, color: 0xe0d5c0 },
    // Open bay side walls (framing the open front hatch at z = -14)
    { sx: 2.4, sy: 8.0, sz: 10, x: -5.6, y: -0.2, z: -9.5, color: 0xd4c4a8 },
    { sx: 2.4, sy: 8.0, sz: 10, x: 5.6, y: -0.2, z: -9.5, color: 0xd4c4a8 },
    // Open bay roof & floor
    { sx: 13.6, sy: 1.6, sz: 10, x: 0, y: 3.6, z: -9.5, color: 0xd8a244 },
    { sx: 13.6, sy: 1.6, sz: 10, x: 0, y: -4.0, z: -9.5, color: 0x454c56 },
    // Dark recessed interior back wall of the bay
    { sx: 8.8, sy: 6.2, sz: 1.0, x: 0, y: -0.2, z: -4.8, color: 0x181c22 },
    // Upper cockpit module
    { sx: 7.4, sy: 3.6, sz: 8.5, x: 0, y: 5.8, z: 3.5, color: 0xeae0cc },
    // Civilian registration-style stripes (warm depot orange)
    { sx: 0.35, sy: 1.5, sz: 24, x: -6.95, y: 0.4, z: 0.5, color: 0xc84c24, wear: false },
    { sx: 0.35, sy: 1.5, sz: 24, x: 6.95, y: 0.4, z: 0.5, color: 0xc84c24, wear: false },
    // Stern engine block
    { sx: 9.5, sy: 5.5, sz: 3.2, x: 0, y: -0.4, z: 15.2, color: 0x303640 },
  ];

  if (pc) {
    hull.push(
      // Open hatch doors hinged outward at the front corners
      { sx: 0.8, sy: 6.4, sz: 4.5, x: -7.4, y: -0.2, z: -15.5, ry: 0.38, color: 0xd8a244 },
      { sx: 0.8, sy: 6.4, sz: 4.5, x: 7.4, y: -0.2, z: -15.5, ry: -0.38, color: 0xd8a244 },
      // Side cargo pods
      { sx: 2.2, sy: 4.2, sz: 12, x: -7.6, y: -1.6, z: 5.5, color: 0x6c7580 },
      { sx: 2.2, sy: 4.2, sz: 12, x: 7.6, y: -1.6, z: 5.5, color: 0x6c7580 },
      // Comm mast & dish
      { sx: 0.45, sy: 4.5, sz: 0.45, x: 2.4, y: 9.2, z: 5.5, color: 0x7a8490 },
      { sx: 2.4, sy: 0.4, sz: 0.4, x: 2.4, y: 10.6, z: 5.5, color: 0x7a8490 },
      // Engine nozzle rims
      { sx: 2.6, sy: 2.6, sz: 1.8, x: -2.6, y: -0.4, z: 17.2, color: 0x1d2128 },
      { sx: 2.6, sy: 2.6, sz: 1.8, x: 2.6, y: -0.4, z: 17.2, color: 0x1d2128 },
    );
  }

  const windows = [
    // Cockpit front window
    { sx: 5.8, sy: 1.35, sz: 0.35, x: 0, y: 6.1, z: -0.85, color: 0xffd78c, wear: false },
    // Side cabin windows
    { sx: 0.35, sy: 1.0, sz: 4.5, x: -3.8, y: 6.1, z: 3.5, color: 0xffcc78, wear: false },
    { sx: 0.35, sy: 1.0, sz: 4.5, x: 3.8, y: 6.1, z: 3.5, color: 0xffcc78, wear: false },
  ];

  // Open hatch glowing trim strips (will turn green on docking)
  const hatchLights = [
    { sx: 9.2, sy: 0.45, sz: 0.6, x: 0, y: 2.7, z: -14.4, color: 0xffffff, wear: false },
    { sx: 9.2, sy: 0.45, sz: 0.6, x: 0, y: -3.1, z: -14.4, color: 0xffffff, wear: false },
    { sx: 0.45, sy: 5.8, sz: 0.6, x: -4.3, y: -0.2, z: -14.4, color: 0xffffff, wear: false },
    { sx: 0.45, sy: 5.8, sz: 0.6, x: 4.3, y: -0.2, z: -14.4, color: 0xffffff, wear: false },
    // Interior bay ceiling light
    { sx: 6.4, sy: 0.35, sz: 6.4, x: 0, y: 2.6, z: -9.2, color: 0xffffff, wear: false },
  ];

  return { hull, windows, hatchLights };
}

export class RobotEvent {
  static id = 'robot';

  constructor(ctx) {
    this.ctx = ctx;
    this._pc = ctx.pc !== false;
    this._foes = [];
    this._started = false;
    this._disposed = false;
    this._cancelling = false;
    this._cancelT = 0;

    this.group = new THREE.Group();
    this.robotGroup = new THREE.Group();
    this.tenderGroup = new THREE.Group();

    this.robotPos = new THREE.Vector3();
    this.robotVel = new THREE.Vector3();
    this.robotQuat = new THREE.Quaternion();
    this._robotOrigin = new THREE.Vector3();

    this.tenderPos = new THREE.Vector3();
    this.tenderQuat = new THREE.Quaternion();
    this.hatchPos = new THREE.Vector3();
    this._bayPos = new THREE.Vector3();
    this._dockStartPos = new THREE.Vector3();

    this._time = 0;
    this._state = 'lost'; // 'lost' | 'follow' | 'wait' | 'docking' | 'home_wait' | 'thanks_wait' | 'done'
    this._foundWait = false;
    this._saidFollow = false;
    this._saidWait = false;
    this._dockT = 0;
    this._hatchGreen = false;

    this._geoms = [];
    this._mats = [];
    this._texs = [];
    this._instanced = [];

    this._armMesh = null;
    this._eyeMat = null;
    this._eyeGlow = null;
    this._eyeGlowMat = null;
    this._hatchLightMat = null;
    this._guideSprite = null;
    this._guideMat = null;
    this._winGlow = null;
    this._navMesh = null;
    this._navSpecs = [];

    // Pre-allocated tiny thruster puff particle pool
    this._puffCount = this._pc ? 14 : 6;
    this._puffs = [];
    this._puffCursor = 0;
    this._puffEmitT = 0;
    this._puffMesh = null;
    this._rand = rng(1215);
  }

  _say(trigger) {
    if (this.ctx && typeof this.ctx.say === 'function') this.ctx.say(trigger);
  }

  _talking() {
    return !!(this.ctx && typeof this.ctx.talking === 'function' && this.ctx.talking());
  }

  start() {
    if (this._started) return;
    this._started = true;

    const { scene, at, dir } = this.ctx;
    if (at) this.robotPos.copy(at);
    else this.robotPos.set(0, 0, 0);
    this._robotOrigin.copy(this.robotPos);

    if (dir && dir.lengthSq() > 1e-6) _v0.copy(dir).normalize();
    else _v0.set(0, 0, -1);

    // Tender waits 1200 m away, with its open front hatch (-Z) facing back toward the robot
    this.tenderPos.copy(this.robotPos).addScaledVector(_v0, TENDER_DIST);
    const upRef = Math.abs(_v0.y) > 0.95 ? _altUp : _up;
    _m0.lookAt(this.tenderPos, this.robotPos, upRef);
    this.tenderQuat.setFromRotationMatrix(_m0);

    // Hatch entrance is at local (0, -0.2, -14.5), bay interior at (0, -0.2, -8.0)
    this.hatchPos.set(0, -0.2, -14.5).applyQuaternion(this.tenderQuat).add(this.tenderPos);
    this._bayPos.set(0, -0.2, -8.0).applyQuaternion(this.tenderQuat).add(this.tenderPos);

    this._buildScene();
    this.robotGroup.position.copy(this.robotPos);
    this.robotGroup.quaternion.copy(this.robotQuat);
    this.tenderGroup.position.copy(this.tenderPos);
    this.tenderGroup.quaternion.copy(this.tenderQuat);

    if (scene) scene.add(this.group);

    if (this.ctx.marker && this.ctx.marker.set) {
      this.ctx.marker.set(this.robotPos, 'WORK ROBOT');
    }
    this._say('start');
  }

  _buildScene() {
    const pc = this._pc;

    // ---- 1. Lost Work Robot (~3 m, box-made)
    const rBodyGeo = mergeBoxes(buildRobotParts(pc), 1301);
    const rBodyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.55,
      metalness: 0.35,
      transparent: true,
      opacity: 1,
    });
    const rBodyMesh = new THREE.Mesh(rBodyGeo, rBodyMat);
    rBodyMesh.castShadow = false;
    rBodyMesh.receiveShadow = false;
    this.robotGroup.add(rBodyMesh);
    this._geoms.push(rBodyGeo);
    this._mats.push(rBodyMat);

    // Two short articulated arms (1 InstancedMesh of 2 arms)
    const armGeo = mergeBoxes([
      { sx: 0.34, sy: 0.34, sz: 1.05, x: 0, y: 0, z: -0.45, color: 0x545d68 },
      { sx: 0.42, sy: 0.28, sz: 0.32, x: 0, y: 0, z: -1.02, color: 0xd99b38 },
    ], 1302);
    this._armMesh = new THREE.InstancedMesh(armGeo, rBodyMat, 2);
    this._armMesh.frustumCulled = false;
    this.robotGroup.add(this._armMesh);
    this._geoms.push(armGeo);
    this._instanced.push(this._armMesh);

    // One round eye light
    const eyeGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.16, pc ? 16 : 10);
    eyeGeo.rotateX(Math.PI / 2);
    eyeGeo.translate(0, 0.25, -0.88);
    this._eyeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.55, 2.4, 2.8),
      transparent: true,
      opacity: 1,
    });
    const eyeMesh = new THREE.Mesh(eyeGeo, this._eyeMat);
    this.robotGroup.add(eyeMesh);
    this._geoms.push(eyeGeo);
    this._mats.push(this._eyeMat);

    // Eye glow sprite (readable from afar & blinks clearly when waiting)
    const eyeTex = makeGlowTexture([
      [0, 'rgba(255,255,255,1)'],
      [0.3, 'rgba(120,240,255,0.9)'],
      [1, 'rgba(40,180,255,0)'],
    ]);
    if (eyeTex) this._texs.push(eyeTex);
    this._eyeGlowMat = new THREE.SpriteMaterial({
      map: eyeTex,
      color: 0x70f0ff,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this._eyeGlow = new THREE.Sprite(this._eyeGlowMat);
    this._eyeGlow.position.set(0, 0.25, -0.98);
    this._eyeGlow.scale.setScalar(0.026);
    this._eyeGlow.renderOrder = 6;
    this.robotGroup.add(this._eyeGlow);
    this._mats.push(this._eyeGlowMat);

    // Tiny thruster puff particles (InstancedMesh in world space)
    const puffGeo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
    const puffMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.85, 1.35, 1.75),
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this._puffMesh = new THREE.InstancedMesh(puffGeo, puffMat, this._puffCount);
    this._puffMesh.frustumCulled = false;
    this.group.add(this._puffMesh);
    this._geoms.push(puffGeo);
    this._mats.push(puffMat);
    this._instanced.push(this._puffMesh);

    this._puffs.length = 0;
    for (let i = 0; i < this._puffCount; i++) {
      this._puffs.push({
        active: false,
        life: 0,
        maxLife: 0.4,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
      });
      this._puffMesh.setMatrixAt(i, _zeroMat);
    }
    this._puffMesh.instanceMatrix.needsUpdate = true;

    // ---- 2. Supply Depot Pickup Tender (~30 m)
    const { hull, windows, hatchLights } = buildTenderParts(pc);

    const tHullGeo = mergeBoxes(hull, 1303);
    const tHullMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.58,
      metalness: 0.38,
      transparent: true,
      opacity: 1,
    });
    const tHullMesh = new THREE.Mesh(tHullGeo, tHullMat);
    tHullMesh.castShadow = false;
    tHullMesh.receiveShadow = false;
    this.tenderGroup.add(tHullMesh);
    this._geoms.push(tHullGeo);
    this._mats.push(tHullMat);

    // Tender lit windows
    const tWinGeo = mergeBoxes(windows, 1304);
    const tWinMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
      transparent: true,
      opacity: 1,
    });
    const tWinMesh = new THREE.Mesh(tWinGeo, tWinMat);
    this.tenderGroup.add(tWinMesh);
    this._geoms.push(tWinGeo);
    this._mats.push(tWinMat);

    // Open hatch emissive light frame (warm amber -> turns green on docking)
    const hatchGeo = mergeBoxes(hatchLights, 1305);
    this._hatchLightMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.4, 1.7, 0.65),
      transparent: true,
      opacity: 1,
    });
    const hatchMesh = new THREE.Mesh(hatchGeo, this._hatchLightMat);
    this.tenderGroup.add(hatchMesh);
    this._geoms.push(hatchGeo);
    this._mats.push(this._hatchLightMat);

    // Tender civilian nav lights (red port, green starboard, white tail)
    this._navSpecs = [
      { x: -7.1, y: 2.2, z: -4.0, r: 2.8, g: 0.2, b: 0.15 },
      { x: 7.1, y: 2.2, z: -4.0, r: 0.2, g: 2.8, b: 0.5 },
      { x: 0, y: 7.8, z: 8.2, r: 2.2, g: 2.2, b: 2.2 },
    ];
    const navGeo = new THREE.BoxGeometry(0.85, 0.85, 0.85);
    const navMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
    this._navMesh = new THREE.InstancedMesh(navGeo, navMat, this._navSpecs.length);
    for (let i = 0; i < this._navSpecs.length; i++) {
      const s = this._navSpecs[i];
      _m0.makeTranslation(s.x, s.y, s.z);
      this._navMesh.setMatrixAt(i, _m0);
      _col.setRGB(s.r, s.g, s.b);
      this._navMesh.setColorAt(i, _col);
    }
    this._navMesh.instanceMatrix.needsUpdate = true;
    if (this._navMesh.instanceColor) this._navMesh.instanceColor.needsUpdate = true;
    this.tenderGroup.add(this._navMesh);
    this._geoms.push(navGeo);
    this._mats.push(navMat);
    this._instanced.push(this._navMesh);

    // Hatch guide light sprite (turns green when robot docks)
    const warmTex = makeGlowTexture([
      [0, 'rgba(255,250,230,1)'],
      [0.32, 'rgba(255,210,120,0.88)'],
      [1, 'rgba(255,160,60,0)'],
    ]);
    if (warmTex) this._texs.push(warmTex);
    this._guideMat = new THREE.SpriteMaterial({
      map: warmTex,
      color: 0xffd27a,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this._guideSprite = new THREE.Sprite(this._guideMat);
    this._guideSprite.position.set(0, -0.2, -15.2);
    this._guideSprite.scale.setScalar(0.042);
    this._guideSprite.renderOrder = 5;
    this.tenderGroup.add(this._guideSprite);
    this._mats.push(this._guideMat);

    if (pc) {
      // Soft warm glow sprite on cockpit window
      const wMat = new THREE.SpriteMaterial({
        map: warmTex,
        color: 0xffd088,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this._winGlow = new THREE.Sprite(wMat);
      this._winGlow.position.set(0, 6.1, -1.2);
      this._winGlow.scale.set(9.5, 3.6, 1);
      this.tenderGroup.add(this._winGlow);
      this._mats.push(wMat);
    }

    this.group.add(this.robotGroup);
    this.group.add(this.tenderGroup);
    this._updateArms(0);
  }

  _updateArms(swing) {
    _scale.set(1, 1, 1);
    // Left arm
    _v0.set(-1.12, 0.05, -0.05);
    _e0.set(swing, 0.08, 0.12);
    _q0.setFromEuler(_e0);
    _m0.compose(_v0, _q0, _scale);
    this._armMesh.setMatrixAt(0, _m0);
    // Right arm
    _v0.set(1.12, 0.05, -0.05);
    _e0.set(-swing, -0.08, -0.12);
    _q0.setFromEuler(_e0);
    _m0.compose(_v0, _q0, _scale);
    this._armMesh.setMatrixAt(1, _m0);
    this._armMesh.instanceMatrix.needsUpdate = true;
  }

  _emitPuff() {
    const pf = this._puffs[this._puffCursor];
    this._puffCursor = (this._puffCursor + 1) % this._puffCount;
    pf.active = true;
    pf.maxLife = 0.28 + this._rand() * 0.2;
    pf.life = pf.maxLife;
    // Emit behind the robot's rear thruster pack (+Z local)
    _v0.set((this._rand() - 0.5) * 0.5, -0.25 + (this._rand() - 0.5) * 0.25, 1.4)
      .applyQuaternion(this.robotQuat)
      .add(this.robotPos);
    pf.pos.copy(_v0);
    _v1.set((this._rand() - 0.5) * 2.5, (this._rand() - 0.5) * 2.5, 6.5)
      .applyQuaternion(this.robotQuat);
    pf.vel.copy(_v1);
  }

  _updatePuffs(dt, fade) {
    for (let i = 0; i < this._puffCount; i++) {
      const pf = this._puffs[i];
      if (!pf.active) {
        this._puffMesh.setMatrixAt(i, _zeroMat);
        continue;
      }
      pf.life -= dt;
      if (pf.life <= 0) {
        pf.active = false;
        this._puffMesh.setMatrixAt(i, _zeroMat);
        continue;
      }
      pf.pos.addScaledVector(pf.vel, dt);
      const u = pf.life / pf.maxLife;
      const sc = (0.35 + (1 - u) * 1.15) * fade;
      _scale.setScalar(Math.max(0.01, sc));
      _q0.identity();
      _m0.compose(pf.pos, _q0, _scale);
      this._puffMesh.setMatrixAt(i, _m0);
    }
    this._puffMesh.instanceMatrix.needsUpdate = true;
  }

  _turnRobotToward(targetPos, rate, dt) {
    _v3.copy(targetPos).sub(this.robotPos);
    if (_v3.lengthSq() < 1e-4) return;
    const upRef = Math.abs(_v3.y) > _v3.length() * 0.95 ? _altUp : _up;
    _m0.lookAt(this.robotPos, targetPos, upRef);
    _q0.setFromRotationMatrix(_m0);
    this.robotQuat.slerp(_q0, 1 - Math.exp(-rate * dt));
  }

  _updateLights(fade) {
    const t = this._time;
    const navBlink = Math.sin(t * 3.8) > 0.2 ? 1.0 : 0.16;
    for (let i = 0; i < this._navSpecs.length; i++) {
      const s = this._navSpecs[i];
      const k = navBlink * fade;
      _col.setRGB(s.r * k, s.g * k, s.b * k);
      this._navMesh.setColorAt(i, _col);
    }
    if (this._navMesh.instanceColor) this._navMesh.instanceColor.needsUpdate = true;

    // Robot eye light: blinks amber/cyan when waiting, warm bright cyan when following
    if (this._state === 'wait') {
      const blink = Math.sin(t * 7.5) > 0 ? 1.0 : 0.12;
      this._eyeMat.color.setRGB(2.6 * blink, 1.65 * blink, 0.35 * blink);
      this._eyeGlowMat.color.setHex(0xffb84a);
      this._eyeGlowMat.opacity = (0.15 + 0.85 * blink) * fade;
      this._eyeGlow.scale.setScalar(0.02 + 0.014 * blink);
    } else {
      const pulse = 0.88 + 0.12 * Math.sin(t * 3.0);
      this._eyeMat.color.setRGB(0.55 * pulse, 2.4 * pulse, 2.8 * pulse);
      this._eyeGlowMat.color.setHex(0x70f0ff);
      this._eyeGlowMat.opacity = 0.92 * fade;
      this._eyeGlow.scale.setScalar(0.026);
    }

    // Tender hatch & guide light (amber while open waiting -> bright green on docking)
    if (this._hatchGreen) {
      this._hatchLightMat.color.setRGB(0.45, 2.6, 0.95);
      this._guideMat.color.setHex(0x4dff9a);
      this._guideMat.opacity = 0.95 * fade;
      this._guideSprite.scale.setScalar(0.044);
    } else {
      const gp = 0.65 + 0.35 * Math.sin(t * 3.2);
      this._hatchLightMat.color.setRGB(2.4 * gp, 1.7 * gp, 0.65 * gp);
      this._guideMat.color.setHex(0xffd27a);
      this._guideMat.opacity = (0.55 + 0.38 * gp) * fade;
      this._guideSprite.scale.setScalar(0.036 + 0.01 * gp);
    }
    if (this._winGlow) this._winGlow.material.opacity = 0.55 * fade;
  }

  update(dt) {
    if (this._disposed || !this._started) return 'done';
    if (this._state === 'done') return 'done';
    if (!(dt > 0)) return 'run';

    this._time += dt;

    // Quiet cancel fade-out over 1 s
    if (this._cancelling) {
      this._cancelT += dt;
      const fade = clamp(1 - this._cancelT / CANCEL_FADE, 0, 1);
      for (let i = 0; i < this._mats.length; i++) {
        const m = this._mats[i];
        if (m.transparent) m.opacity = Math.min(m.opacity, fade);
      }
      this._updateLights(fade);
      this._updatePuffs(dt, fade);
      if (this._cancelT >= CANCEL_FADE) {
        this._state = 'done';
        return 'done';
      }
      return 'run';
    }

    // Handle 'follow' line queued right after 'found' finishes
    if (this._foundWait && !this._saidFollow && !this._talking()) {
      this._foundWait = false;
      this._saidFollow = true;
      this._say('follow');
    }

    const player = this.ctx.player;
    const playerPos = player && player.pos ? player.pos : null;
    const distToPlayer = playerPos ? this.robotPos.distanceTo(playerPos) : Infinity;
    const distToHatch = this.robotPos.distanceTo(this.hatchPos);

    let armSwing = Math.sin(this._time * 2.2) * 0.16;

    if (this._state === 'lost') {
      // Drift and turn slowly near origin
      _v0.set(
        this._robotOrigin.x + Math.sin(this._time * 0.45) * 4.5,
        this._robotOrigin.y + Math.sin(this._time * 0.72) * 2.5,
        this._robotOrigin.z + Math.cos(this._time * 0.38) * 4.5
      );
      this.robotPos.lerp(_v0, 1 - Math.exp(-1.5 * dt));
      _e0.set(dt * 0.22, dt * 0.42, dt * 0.18);
      _q0.setFromEuler(_e0);
      this.robotQuat.multiply(_q0).normalize();

      if (distToPlayer <= FOUND_DIST) {
        this._state = 'follow';
        this._foundWait = true;
        this._say('found');
        if (this.ctx.marker && this.ctx.marker.set) {
          this.ctx.marker.set(this.tenderPos, 'DEPOT PICKUP');
        }
      }
    } else if (this._state === 'follow') {
      // Check home arrival first (within 40 m of tender's hatch)
      if (distToHatch <= HOME_DIST) {
        this._enterDocking();
      } else if (distToPlayer > WAIT_DIST) {
        this._state = 'wait';
        if (!this._saidWait) {
          this._saidWait = true;
          this._say('wait');
        }
      } else if (playerPos) {
        // If near the tender's open hatch (or player is right at the tender), pull toward the hatch
        const playerNearHatch = playerPos.distanceTo(this.hatchPos) <= HOMING_PULL_DIST;
        const homingIn = distToHatch <= HOMING_PULL_DIST || playerNearHatch;

        if (homingIn) {
          _v0.copy(this.hatchPos);
        } else {
          // Follow at ~60 m behind the player
          _v1.copy(this.robotPos).sub(playerPos);
          const d = _v1.length();
          if (d > 1e-3) _v1.multiplyScalar(FOLLOW_DIST / d);
          else _v1.set(0, 0, FOLLOW_DIST);
          _v0.copy(playerPos).add(_v1);
        }

        // Cute clumsy wobble offset while moving
        const wobX = Math.sin(this._time * 3.1) * 2.2;
        const wobY = Math.cos(this._time * 2.4) * 1.8;
        const wobZ = Math.sin(this._time * 2.7 + 1.1) * 1.6;
        _v0.x += wobX;
        _v0.y += wobY;
        _v0.z += wobZ;

        _v2.copy(_v0).sub(this.robotPos);
        const rem = _v2.length();
        const desiredSpd = rem > 1 ? Math.min(MAX_FOLLOW_SPEED, rem * 2.4) : 0;
        if (rem > 1e-3) _v2.multiplyScalar(desiredSpd / rem);
        else _v2.set(0, 0, 0);

        // Smooth acceleration with slight clumsy lag
        this.robotVel.lerp(_v2, 1 - Math.exp(-3.2 * dt));
        const spd = this.robotVel.length();
        if (spd > MAX_FOLLOW_SPEED) this.robotVel.multiplyScalar(MAX_FOLLOW_SPEED / spd);
        this.robotPos.addScaledVector(this.robotVel, dt);

        this._turnRobotToward(homingIn ? this.hatchPos : playerPos, 4.2, dt);

        // Cute arm wiggle and tiny thruster puffs when moving
        armSwing = Math.sin(this._time * 8.5) * 0.45;
        if (spd > 3) {
          const emitGap = this._pc ? 0.07 : 0.14;
          this._puffEmitT += dt;
          if (this._puffEmitT >= emitGap) {
            this._puffEmitT -= emitGap;
            this._emitPuff();
          }
        }

        // Re-check home arrival after movement step
        if (this.robotPos.distanceTo(this.hatchPos) <= HOME_DIST) {
          this._enterDocking();
        }
      }
    } else if (this._state === 'wait') {
      // Stop gently and look toward player, eye blinks
      this.robotVel.multiplyScalar(Math.exp(-5.0 * dt));
      this.robotPos.addScaledVector(this.robotVel, dt);
      if (playerPos) this._turnRobotToward(playerPos, 3.0, dt);
      armSwing = Math.sin(this._time * 4.0) * 0.25;

      if (distToHatch <= HOME_DIST) {
        this._enterDocking();
      } else if (distToPlayer <= RESUME_DIST) {
        this._state = 'follow';
      }
    } else if (this._state === 'docking') {
      // Fly smoothly inside the tender's open hatch
      this._dockT += dt;
      const u = clamp(this._dockT / DOCK_DURATION, 0, 1);
      const ease = u * u * (3 - 2 * u);
      this.robotPos.lerpVectors(this._dockStartPos, this._bayPos, ease);
      this._turnRobotToward(this._bayPos, 6.0, dt);
      armSwing = Math.sin(this._time * 10.0) * 0.35;

      if (u >= 1) {
        this.robotGroup.visible = false;
        this._state = 'home_wait';
      }
    } else if (this._state === 'home_wait') {
      if (!this._talking()) {
        this._say('thanks');
        this._state = 'thanks_wait';
      }
    } else if (this._state === 'thanks_wait') {
      if (!this._talking()) {
        this._state = 'done';
        this._updateLights(1);
        this._updatePuffs(dt, 1);
        return 'done';
      }
    }

    // Apply subtle clumsy visual tilt while following
    this.robotGroup.position.copy(this.robotPos);
    _q1.copy(this.robotQuat);
    if (this._state === 'follow') {
      _e0.set(Math.sin(this._time * 3.8) * 0.14, 0, Math.cos(this._time * 3.2) * 0.18);
      _q0.setFromEuler(_e0);
      _q1.multiply(_q0);
    }
    this.robotGroup.quaternion.copy(_q1);

    this._updateArms(armSwing);
    this._updateLights(1);
    this._updatePuffs(dt, 1);

    return 'run';
  }

  _enterDocking() {
    this._state = 'docking';
    this._dockT = 0;
    this._dockStartPos.copy(this.robotPos);
    this.robotVel.set(0, 0, 0);
    this._hatchGreen = true;
    this._foundWait = false;
    if (this.ctx.marker && this.ctx.marker.clear) this.ctx.marker.clear();
    if (this.ctx.sfx && this.ctx.sfx.beep) this.ctx.sfx.beep(1320, 0.12, 0.06);
    this._say('home');
  }

  get foes() {
    return this._foes;
  }

  kill(_t) {
    // No foes in robot event
  }

  get props() {
    return null;
  }

  cancel() {
    if (this._cancelling || this._disposed) return;
    this._cancelling = true;
    this._cancelT = 0;
    if (this.ctx.marker && this.ctx.marker.clear) this.ctx.marker.clear();
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    if (this.ctx.marker && this.ctx.marker.clear) this.ctx.marker.clear();
    if (this.ctx.scene && this.group) this.ctx.scene.remove(this.group);

    for (let i = 0; i < this._instanced.length; i++) this._instanced[i].dispose();
    for (let i = 0; i < this._geoms.length; i++) this._geoms[i].dispose();
    for (let i = 0; i < this._mats.length; i++) this._mats[i].dispose();
    for (let i = 0; i < this._texs.length; i++) this._texs[i].dispose();

    this._instanced.length = 0;
    this._geoms.length = 0;
    this._mats.length = 0;
    this._texs.length = 0;
  }
}
