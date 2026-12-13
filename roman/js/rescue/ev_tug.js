// ORBITAL LANCER — Rescue Event: Work Ship Tug (id: 'tug')
// Plain ES module for Three.js r187. Zero external assets; all geometry built in code.
import * as THREE from 'three';
import { rng, clamp, damp } from '../util.js';

// Ship hull box half-extents (m): ~22 m wide x 18 m tall x 60 m long
const HULL_HX = 11;
const HULL_HY = 9;
const HULL_HZ = 30;
const CONTACT_PAD = 6; // player within hull box + 6 m

const RING_DIST = 900;
const RING_RADIUS = 40; // ~80 m wide
const ARRIVE_DIST = 50;
const MAX_PUSH_SPEED = 40;
const PUSH_DAMP = 1.5; // reaches ~95% of player speed in ~2 s
const COAST_DAMP = 0.08;
const ARRIVE_DAMP = 2.4;
const STEER_COS = Math.cos((25 * Math.PI) / 180); // 25 degrees
const CANCEL_FADE = 1.0;

// Module-level scratch objects (reused across update() for zero per-frame allocations)
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _localPos = new THREE.Vector3();
const _nLocal = new THREE.Vector3();
const _nWorld = new THREE.Vector3();
const _pushDir = new THREE.Vector3();
const _pushLocal = new THREE.Vector3();
const _tauLocal = new THREE.Vector3();
const _shipFwd = new THREE.Vector3();
const _toRing = new THREE.Vector3();
const _qInv = new THREE.Quaternion();
const _dq = new THREE.Quaternion();
const _m0 = new THREE.Matrix4();
const _e0 = new THREE.Euler(0, 0, 0, 'YXZ');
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

function mergeParts(parts, seed) {
  const rand = rng(seed);
  const geoms = [];
  let totalVerts = 0;
  let totalIdx = 0;

  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    let g;
    if (p.kind === 'cyl') {
      g = new THREE.CylinderGeometry(p.rt, p.rb, p.h, p.seg || 10, 1, !!p.open);
    } else {
      g = new THREE.BoxGeometry(p.sx, p.sy, p.sz);
    }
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
    const pAttr = g.attributes.position;
    const nAttr = g.attributes.normal;
    const count = pAttr.count;
    _col.setHex(color);

    for (let v = 0; v < count; v++) {
      const k = (vOff + v) * 3;
      pos[k] = pAttr.getX(v);
      pos[k + 1] = pAttr.getY(v);
      pos[k + 2] = pAttr.getZ(v);
      nrm[k] = nAttr.getX(v);
      nrm[k + 1] = nAttr.getY(v);
      nrm[k + 2] = nAttr.getZ(v);
      const w = wear ? 0.9 + rand() * 0.16 : 1.0;
      col[k] = clamp(_col.r * w, 0, 1);
      col[k + 1] = clamp(_col.g * w, 0, 1);
      col[k + 2] = clamp(_col.b * w, 0, 1);
    }

    if (g.index) {
      const srcIdx = g.index.array;
      for (let j = 0; j < srcIdx.length; j++) idx[iOff + j] = srcIdx[j] + vOff;
      iOff += srcIdx.length;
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

// Civilian work ship (~60 m long, bow toward -Z): warm ochre/cream hull, registration stripe,
// raised bridge with front window, foredeck crane arm, dark unlit stern engine.
function buildWorkShipParts(pc) {
  const hull = [
    // Main lower hull (warm industrial cream/tan)
    { sx: 16, sy: 9.5, sz: 46, x: 0, y: -1.5, z: 2, color: 0xd8c7a8 },
    // Bow pusher bumper block (warm yellow-ochre)
    { sx: 14, sy: 8, sz: 10, x: 0, y: -2, z: -24, color: 0xd99b38 },
    // Bow rubber/dark fender pads
    { sx: 3.5, sy: 6.5, sz: 2, x: -4.8, y: -2, z: -29.2, color: 0x2a2e34 },
    { sx: 3.5, sy: 6.5, sz: 2, x: 4.8, y: -2, z: -29.2, color: 0x2a2e34 },
    // Port & starboard work pontoons
    { sx: 3.4, sy: 6.5, sz: 36, x: -9.4, y: -2.2, z: 3, color: 0xc9b594 },
    { sx: 3.4, sy: 6.5, sz: 36, x: 9.4, y: -2.2, z: 3, color: 0xc9b594 },
    // Civilian registration-style stripes (warm terracotta-orange)
    { sx: 0.4, sy: 2.0, sz: 32, x: -11.2, y: -1.0, z: 3, color: 0xc84c24, wear: false },
    { sx: 0.4, sy: 2.0, sz: 32, x: 11.2, y: -1.0, z: 3, color: 0xc84c24, wear: false },
    // Bridge superstructure (aft-mid)
    { sx: 11, sy: 7.5, sz: 14, x: 0, y: 6.2, z: 8, color: 0xe2d6be },
    { sx: 9.2, sy: 3.8, sz: 10, x: 0, y: 11.2, z: 7, color: 0xd89b3c },
    // Dark stern engine housing (no flame / dead engine)
    { sx: 13, sy: 7.5, sz: 8, x: 0, y: -1.5, z: 26, color: 0x2c3038 },
    { kind: 'cyl', rt: 2.6, rb: 3.2, h: 4.2, seg: pc ? 12 : 8, rx: Math.PI / 2, x: -3.8, y: -1.5, z: 30.2, color: 0x1a1d22 },
    { kind: 'cyl', rt: 2.6, rb: 3.2, h: 4.2, seg: pc ? 12 : 8, rx: Math.PI / 2, x: 3.8, y: -1.5, z: 30.2, color: 0x1a1d22 },
    // Foredeck crane base + main boom + jib arm
    { sx: 3.6, sy: 3.2, sz: 3.6, x: 3.2, y: 4.6, z: -12, color: 0xd89b3c },
    { sx: 1.5, sy: 1.5, sz: 15, x: 3.2, y: 9.2, z: -17.5, rx: 0.48, color: 0xe0a43b },
    { sx: 1.1, sy: 1.1, sz: 9.5, x: 3.2, y: 11.6, z: -26.5, rx: -0.25, color: 0x3b4048 },
  ];

  if (pc) {
    // Extra PC detail: deck ribs, cargo winch, antenna mast, grapple hook, keel frame
    hull.push(
      { sx: 13, sy: 1.0, sz: 1.8, x: 0, y: 3.5, z: -4, color: 0x454b54 },
      { sx: 13, sy: 1.0, sz: 1.8, x: 0, y: 3.5, z: -18, color: 0x454b54 },
      { sx: 4.5, sy: 2.8, sz: 4.5, x: -3.6, y: 4.4, z: -9, color: 0x525a64 },
      { sx: 1.4, sy: 1.4, sz: 1.8, x: 3.2, y: 9.8, z: -30.2, color: 0x25282e },
      { sx: 0.6, sy: 6.5, sz: 0.6, x: -3.2, y: 15.8, z: 9.5, color: 0x5c646e },
      { sx: 4.0, sy: 0.45, sz: 0.45, x: -3.2, y: 17.6, z: 9.5, color: 0x5c646e },
      { sx: 10, sy: 2.2, sz: 34, x: 0, y: -7.2, z: 2, color: 0x343a42 },
      // Secondary white accent trim along upper hull
      { sx: 0.35, sy: 0.8, sz: 28, x: -8.1, y: 1.8, z: 1, color: 0xf0ece2, wear: false },
      { sx: 0.35, sy: 0.8, sz: 28, x: 8.1, y: 1.8, z: 1, color: 0xf0ece2, wear: false },
      // Crane hydraulic piston
      { sx: 0.7, sy: 0.7, sz: 7.5, x: 3.2, y: 6.8, z: -14.2, rx: 0.65, color: 0x8a929c },
      // Dark inner engine exhaust recesses
      { kind: 'cyl', rt: 2.0, rb: 2.0, h: 1.0, seg: 10, rx: Math.PI / 2, x: -3.8, y: -1.5, z: 31.8, color: 0x0b0c0f },
      { kind: 'cyl', rt: 2.0, rb: 2.0, h: 1.0, seg: 10, rx: Math.PI / 2, x: 3.8, y: -1.5, z: 31.8, color: 0x0b0c0f },
    );
  }

  const windows = [
    // Front bridge window (faces -Z)
    { sx: 7.4, sy: 1.8, sz: 0.45, x: 0, y: 11.3, z: 1.9, color: 0xffd58a, wear: false },
    // Side bridge windows
    { sx: 0.4, sy: 1.4, sz: 5.2, x: -4.7, y: 11.3, z: 6.2, color: 0xffc870, wear: false },
    { sx: 0.4, sy: 1.4, sz: 5.2, x: 4.7, y: 11.3, z: 6.2, color: 0xffc870, wear: false },
  ];
  if (pc) {
    // Lower cabin porthole strips
    windows.push(
      { sx: 0.35, sy: 0.9, sz: 7.0, x: -5.6, y: 6.4, z: 7.5, color: 0xffe0a0, wear: false },
      { sx: 0.35, sy: 0.9, sz: 7.0, x: 5.6, y: 6.4, z: 7.5, color: 0xffe0a0, wear: false },
    );
  }

  return { hull, windows };
}

export class TugEvent {
  static id = 'tug';

  constructor(ctx) {
    this.ctx = ctx;
    this._pc = ctx.pc !== false;
    this._foes = [];
    this._started = false;
    this._disposed = false;
    this._cancelling = false;
    this._cancelT = 0;

    this.group = new THREE.Group();
    this.shipGroup = new THREE.Group();
    this.ringGroup = new THREE.Group();

    this.shipPos = new THREE.Vector3();
    this.shipVel = new THREE.Vector3();
    this.shipAngVel = new THREE.Vector3();
    this.shipQuat = new THREE.Quaternion();
    this.ringPos = new THREE.Vector3();

    this._windowLocal = new THREE.Vector3(0, 11.3, 1.8);
    this._windowWorld = new THREE.Vector3();
    this._wingGoal = new THREE.Vector3();
    this._signalPos = new THREE.Vector3();

    this._time = 0;
    this._hasPushed = false;
    this._saidSteer = false;
    this._arrived = false;
    this._endState = 'run'; // 'run' | 'arrive_wait' | 'thanks_wait' | 'done'
    this._bumpCd = 0;

    this._geoms = [];
    this._mats = [];
    this._texs = [];
    this._instanced = [];

    this._navMesh = null;
    this._navSpecs = [];
    this._hazardPoints = null;
    this._hazardPosArr = null;
    this._hazardColArr = null;
    this._bridgeGlow = null;
    this._ringInner = null;
    this._ringMat = null;
    this._ringHaloMat = null;
    this._haruSignal = null;
    this._haruSignalMat = null;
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
    if (at) this.shipPos.copy(at);
    else this.shipPos.set(0, 0, 0);

    // Direction from ship to harbour ring (900 m away along ctx.dir)
    if (dir && dir.lengthSq() > 1e-6) _v0.copy(dir).normalize();
    else _v0.set(0, 0, -1);

    this.ringPos.copy(this.shipPos).addScaledVector(_v0, RING_DIST);

    // Orient ship so bow (-Z) points toward the harbour ring
    const upRef = Math.abs(_v0.y) > 0.95 ? _altUp : _up;
    _v1.copy(this.shipPos).add(_v0);
    _m0.lookAt(this.shipPos, _v1, upRef);
    this.shipQuat.setFromRotationMatrix(_m0);

    this._buildScene();
    this.shipGroup.position.copy(this.shipPos);
    this.shipGroup.quaternion.copy(this.shipQuat);

    this.ringGroup.position.copy(this.ringPos);
    this.ringGroup.quaternion.copy(this.shipQuat);

    if (scene) scene.add(this.group);

    if (this.ctx.marker && this.ctx.marker.set) {
      this.ctx.marker.set(this.shipPos, 'WORK SHIP');
    }
    this._say('start');
  }

  _buildScene() {
    const pc = this._pc;
    const { hull, windows } = buildWorkShipParts(pc);

    // 1. Ship hull (merged boxes + engine cylinders)
    const hullGeo = mergeParts(hull, 1201);
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.62,
      metalness: 0.35,
    });
    const hullMesh = new THREE.Mesh(hullGeo, hullMat);
    hullMesh.castShadow = false;
    hullMesh.receiveShadow = false;
    this.shipGroup.add(hullMesh);
    this._geoms.push(hullGeo);
    this._mats.push(hullMat);

    // 2. Lit civilian windows (emissive)
    const winGeo = mergeParts(windows, 1202);
    const winMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
      transparent: true,
      opacity: 1,
    });
    const winMesh = new THREE.Mesh(winGeo, winMat);
    this.shipGroup.add(winMesh);
    this._geoms.push(winGeo);
    this._mats.push(winMat);

    // 3. Nav lights (red port, green starboard, white tail) + slow blinking hazard lights
    this._navSpecs = [
      { kind: 'nav_r', x: -11.3, y: 0.6, z: -12, r: 2.8, g: 0.2, b: 0.15 },
      { kind: 'nav_g', x: 11.3, y: 0.6, z: -12, r: 0.2, g: 2.8, b: 0.5 },
      { kind: 'nav_w', x: 0, y: 13.4, z: 12, r: 2.2, g: 2.2, b: 2.2 },
      { kind: 'haz', x: -8.6, y: 4.0, z: -22, r: 3.0, g: 1.6, b: 0.15 },
      { kind: 'haz', x: 8.6, y: 4.0, z: 22, r: 3.0, g: 1.6, b: 0.15 },
    ];
    if (pc) {
      this._navSpecs.push(
        { kind: 'haz', x: 8.6, y: 4.0, z: -22, r: 3.0, g: 1.6, b: 0.15 },
        { kind: 'haz', x: -8.6, y: 4.0, z: 22, r: 3.0, g: 1.6, b: 0.15 },
      );
    }

    const navGeo = new THREE.BoxGeometry(1.1, 1.1, 1.1);
    const navMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
    const navMesh = new THREE.InstancedMesh(navGeo, navMat, this._navSpecs.length);
    for (let i = 0; i < this._navSpecs.length; i++) {
      const s = this._navSpecs[i];
      _m0.makeTranslation(s.x, s.y, s.z);
      navMesh.setMatrixAt(i, _m0);
      _col.setRGB(s.r, s.g, s.b);
      navMesh.setColorAt(i, _col);
    }
    navMesh.instanceMatrix.needsUpdate = true;
    if (navMesh.instanceColor) navMesh.instanceColor.needsUpdate = true;
    this.shipGroup.add(navMesh);
    this._navMesh = navMesh;
    this._geoms.push(navGeo);
    this._mats.push(navMat);
    this._instanced.push(navMesh);

    const glowTex = makeGlowTexture([
      [0, 'rgba(255,245,220,1)'],
      [0.3, 'rgba(255,180,80,0.85)'],
      [1, 'rgba(255,120,20,0)'],
    ]);
    if (glowTex) this._texs.push(glowTex);

    if (pc) {
      // Bridge window warm glow sprite
      const bMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffd088,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const bSpr = new THREE.Sprite(bMat);
      bSpr.position.set(0, 11.3, 1.2);
      bSpr.scale.set(14, 5.5, 1);
      this.shipGroup.add(bSpr);
      this._bridgeGlow = bSpr;
      this._mats.push(bMat);

      // Long-range hazard/nav glow points (1 draw call for all ship lights)
      const nL = this._navSpecs.length;
      this._hazardPosArr = new Float32Array(nL * 3);
      this._hazardColArr = new Float32Array(nL * 3);
      for (let i = 0; i < nL; i++) {
        const s = this._navSpecs[i];
        this._hazardPosArr[i * 3] = s.x;
        this._hazardPosArr[i * 3 + 1] = s.y;
        this._hazardPosArr[i * 3 + 2] = s.z;
        this._hazardColArr[i * 3] = s.r * 0.5;
        this._hazardColArr[i * 3 + 1] = s.g * 0.5;
        this._hazardColArr[i * 3 + 2] = s.b * 0.5;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(this._hazardPosArr, 3));
      pGeo.setAttribute('color', new THREE.BufferAttribute(this._hazardColArr, 3).setUsage(THREE.DynamicDrawUsage));
      const pMat = new THREE.PointsMaterial({
        map: glowTex,
        size: 16,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this._hazardPoints = new THREE.Points(pGeo, pMat);
      this._hazardPoints.frustumCulled = false;
      this.shipGroup.add(this._hazardPoints);
      this._geoms.push(pGeo);
      this._mats.push(pMat);
    }

    // 4. Harbour entrance marker ring (~80 m wide)
    const ringGeo = new THREE.TorusGeometry(RING_RADIUS, 1.5, pc ? 12 : 8, pc ? 48 : 28);
    this._ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.35, 1.5, 1.85),
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(ringGeo, this._ringMat);
    this.ringGroup.add(ringMesh);
    this._geoms.push(ringGeo);
    this._mats.push(this._ringMat);

    // Ring structural beacon pods (InstancedMesh)
    const podCount = pc ? 8 : 4;
    const podGeo = new THREE.BoxGeometry(3.2, 3.2, 5.2);
    const podMat = new THREE.MeshStandardMaterial({
      color: 0xd0d6de,
      emissive: new THREE.Color(0.15, 0.5, 0.65),
      roughness: 0.45,
      metalness: 0.55,
      transparent: true,
      opacity: 1,
    });
    const podMesh = new THREE.InstancedMesh(podGeo, podMat, podCount);
    for (let i = 0; i < podCount; i++) {
      const a = (i / podCount) * Math.PI * 2;
      _e0.set(0, 0, a);
      _dq.setFromEuler(_e0);
      _v0.set(Math.cos(a) * RING_RADIUS, Math.sin(a) * RING_RADIUS, 0);
      _m0.compose(_v0, _dq, _v1.set(1, 1, 1));
      podMesh.setMatrixAt(i, _m0);
    }
    podMesh.instanceMatrix.needsUpdate = true;
    this.ringGroup.add(podMesh);
    this._geoms.push(podGeo);
    this._mats.push(podMat);
    this._instanced.push(podMesh);

    if (pc) {
      // Soft outer glow halo around the ring
      const haloGeo = new THREE.TorusGeometry(RING_RADIUS, 4.2, 8, 40);
      this._ringHaloMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.25, 0.95, 1.25),
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const haloMesh = new THREE.Mesh(haloGeo, this._ringHaloMat);
      this.ringGroup.add(haloMesh);
      this._geoms.push(haloGeo);
      this._mats.push(this._ringHaloMat);

      // Thin rotating inner guide ring
      const innerGeo = new THREE.TorusGeometry(RING_RADIUS - 3.6, 0.45, 6, 32);
      const innerMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.85, 1.6, 1.9),
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this._ringInner = new THREE.Mesh(innerGeo, innerMat);
      this.ringGroup.add(this._ringInner);
      this._geoms.push(innerGeo);
      this._mats.push(innerMat);
    }

    // 5. Haru's blinking signal light (shown after 'steer', hidden until then)
    const sigTex = makeGlowTexture([
      [0, 'rgba(255,255,255,1)'],
      [0.3, 'rgba(130,235,255,0.9)'],
      [1, 'rgba(40,180,255,0)'],
    ]);
    if (sigTex) this._texs.push(sigTex);
    this._haruSignalMat = new THREE.SpriteMaterial({
      map: sigTex,
      color: 0x99eeff,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this._haruSignal = new THREE.Sprite(this._haruSignalMat);
    this._haruSignal.scale.setScalar(0.036);
    this._haruSignal.visible = false;
    this._haruSignal.renderOrder = 6;

    this.group.add(this.shipGroup);
    this.group.add(this.ringGroup);
    this.group.add(this._haruSignal);
  }

  _updateLights(fade) {
    const t = this._time;
    const navBlink = Math.sin(t * 4.0) > 0.25 ? 1.0 : 0.18;
    const hazBlink = this._arrived ? 1.0 : (0.15 + 0.85 * (0.5 + 0.5 * Math.sin(t * 2.2)));

    for (let i = 0; i < this._navSpecs.length; i++) {
      const s = this._navSpecs[i];
      const k = (s.kind === 'haz' ? hazBlink : navBlink) * fade;
      _col.setRGB(s.r * k, s.g * k, s.b * k);
      this._navMesh.setColorAt(i, _col);
      if (this._hazardColArr) {
        this._hazardColArr[i * 3] = Math.min(1, s.r * k * 0.45);
        this._hazardColArr[i * 3 + 1] = Math.min(1, s.g * k * 0.45);
        this._hazardColArr[i * 3 + 2] = Math.min(1, s.b * k * 0.45);
      }
    }
    if (this._navMesh.instanceColor) this._navMesh.instanceColor.needsUpdate = true;
    if (this._hazardPoints) this._hazardPoints.geometry.attributes.color.needsUpdate = true;

    const ringPulse = (0.78 + 0.22 * Math.sin(t * 2.4)) * fade;
    if (this._ringMat) {
      if (this._arrived) this._ringMat.color.setRGB(0.35, 1.85, 0.75);
      this._ringMat.opacity = 0.85 * ringPulse;
    }
    if (this._ringHaloMat) {
      if (this._arrived) this._ringHaloMat.color.setRGB(0.25, 1.15, 0.55);
      this._ringHaloMat.opacity = 0.28 * ringPulse;
    }
    if (this._bridgeGlow) this._bridgeGlow.material.opacity = 0.65 * fade;
  }

  update(dt) {
    if (this._disposed || !this._started) return 'done';
    if (this._endState === 'done') return 'done';
    if (!(dt > 0)) return 'run';

    this._time += dt;
    if (this._bumpCd > 0) this._bumpCd = Math.max(0, this._bumpCd - dt);

    // Quiet cancel fade-out over 1 s
    if (this._cancelling) {
      this._cancelT += dt;
      const fade = clamp(1 - this._cancelT / CANCEL_FADE, 0, 1);
      this.group.scale.setScalar(0.95 + 0.05 * fade);
      this._updateLights(fade);
      for (let i = 0; i < this._mats.length; i++) {
        const m = this._mats[i];
        if (m.transparent) m.opacity = Math.min(m.opacity, fade);
      }
      if (this._cancelT >= CANCEL_FADE) {
        this._endState = 'done';
        return 'done';
      }
      return 'run';
    }

    const player = this.ctx.player;
    let pushedNow = false;

    // Contact & pushing physics (only before arrival)
    if (!this._arrived && player && player.pos) {
      _qInv.copy(this.shipQuat).invert();
      _localPos.copy(player.pos).sub(this.shipPos).applyQuaternion(_qInv);

      const hx = HULL_HX + CONTACT_PAD;
      const hy = HULL_HY + CONTACT_PAD;
      const hz = HULL_HZ + CONTACT_PAD;
      const ax = Math.abs(_localPos.x);
      const ay = Math.abs(_localPos.y);
      const az = Math.abs(_localPos.z);

      if (ax <= hx && ay <= hy && az <= hz) {
        const px = hx - ax;
        const py = hy - ay;
        const pz = hz - az;

        let pen = 0;
        if (px <= py && px <= pz) {
          _nLocal.set(_localPos.x >= 0 ? 1 : -1, 0, 0);
          pen = px;
        } else if (py <= pz) {
          _nLocal.set(0, _localPos.y >= 0 ? 1 : -1, 0);
          pen = py;
        } else {
          _nLocal.set(0, 0, _localPos.z >= 0 ? 1 : -1);
          pen = pz;
        }

        // Outward normal from ship toward player
        _nWorld.copy(_nLocal).applyQuaternion(this.shipQuat).normalize();

        // Keep player outside the hull (no damage)
        player.pos.addScaledVector(_nWorld, pen);

        // Push direction into the ship
        _pushDir.copy(_nWorld).negate();
        const vPush = player.vel ? player.vel.dot(_pushDir) : 0;

        if (player.form === 'ms') {
          if (vPush > 0.1) {
            pushedNow = true;
            const targetSpd = Math.min(MAX_PUSH_SPEED, vPush);
            const curAlong = this.shipVel.dot(_pushDir);
            const nextAlong = damp(curAlong, targetSpd, PUSH_DAMP, dt);
            this.shipVel.addScaledVector(_pushDir, nextAlong - curAlong);

            // Clamp total ship speed to MAX_PUSH_SPEED
            const spd = this.shipVel.length();
            if (spd > MAX_PUSH_SPEED) this.shipVel.multiplyScalar(MAX_PUSH_SPEED / spd);

            // Turn slowly toward the push when pushing off-centre
            _pushLocal.copy(_nLocal).negate();
            _tauLocal.crossVectors(_localPos, _pushLocal);
            this.shipAngVel.addScaledVector(_tauLocal, 0.00055 * targetSpd * dt);
            const angSpd = this.shipAngVel.length();
            if (angSpd > 0.35) this.shipAngVel.multiplyScalar(0.35 / angSpd);

            if (!this._hasPushed) {
              this._hasPushed = true;
              this._say('contact');
              if (this.ctx.marker && this.ctx.marker.set) {
                this.ctx.marker.set(this.ringPos, 'HARBOR');
              }
            }
          }
        } else {
          // Cruise form: contact only bumps (no push on ship)
          if (player.vel && vPush > 0) {
            player.vel.addScaledVector(_nWorld, vPush * 1.15);
          }
          if (this._bumpCd <= 0) {
            this._bumpCd = 0.45;
            if (this.ctx.shake) this.ctx.shake(0.12);
            if (this.ctx.sfx && this.ctx.sfx.impact) this.ctx.sfx.impact(0.3);
          }
        }
      }
    }

    // Integrate ship velocity & rotation
    if (this._arrived) {
      this.shipVel.multiplyScalar(Math.exp(-ARRIVE_DAMP * dt));
      this.shipAngVel.multiplyScalar(Math.exp(-3.0 * dt));
    } else if (!pushedNow) {
      this.shipVel.multiplyScalar(Math.exp(-COAST_DAMP * dt));
      this.shipAngVel.multiplyScalar(Math.exp(-1.8 * dt));
    } else {
      this.shipAngVel.multiplyScalar(Math.exp(-0.8 * dt));
    }

    this.shipPos.addScaledVector(this.shipVel, dt);
    const ang = this.shipAngVel.length() * dt;
    if (ang > 1e-6) {
      _v0.copy(this.shipAngVel).normalize();
      _dq.setFromAxisAngle(_v0, ang);
      this.shipQuat.multiply(_dq).normalize();
    }

    this.shipGroup.position.copy(this.shipPos);
    this.shipGroup.quaternion.copy(this.shipQuat);

    if (this._ringInner) {
      this._ringInner.rotation.z += dt * 0.45;
    }

    // Check off-course steering trigger (> 25 deg away from ring while speed > 5 m/s)
    if (!this._arrived && !this._saidSteer) {
      const spd = this.shipVel.length();
      if (spd > 5) {
        _toRing.copy(this.ringPos).sub(this.shipPos);
        const distToRing = _toRing.length();
        if (distToRing > 1) {
          const cosAng = this.shipVel.dot(_toRing) / (spd * distToRing);
          if (cosAng < STEER_COS) {
            this._saidSteer = true;
            this._say('steer');
          }
        }
      }
    }

    // Haru signaling after 'steer' until arrival
    if (this._saidSteer && !this._arrived) {
      this._windowWorld.copy(this._windowLocal).applyQuaternion(this.shipQuat).add(this.shipPos);
      _shipFwd.set(0, 0, -1).applyQuaternion(this.shipQuat);
      _toRing.copy(this.ringPos).sub(this._windowWorld);
      if (_toRing.lengthSq() > 1e-4) _toRing.normalize();
      else _toRing.copy(_shipFwd);

      // 40 m in front of the ship's window, offset toward the ring
      this._wingGoal.copy(this._windowWorld).addScaledVector(_shipFwd, 40).addScaledVector(_toRing, 16);
      if (this.ctx.holdWing) this.ctx.holdWing(0, this._wingGoal, this._windowWorld);

      const haru = this.ctx.wing && this.ctx.wing[0];
      if (haru && haru.pos) this._signalPos.copy(haru.pos);
      else this._signalPos.copy(this._wingGoal);

      this._haruSignal.position.copy(this._signalPos);
      this._haruSignal.visible = true;
      const blink = 0.5 + 0.5 * Math.sin(this._time * 8.5);
      this._haruSignalMat.opacity = 0.2 + 0.8 * blink;
      this._haruSignal.scale.setScalar(0.026 + 0.018 * blink);
    } else if (this._haruSignal.visible) {
      this._haruSignal.visible = false;
    }

    // Check arrival (ship centre within 50 m of ring centre)
    if (!this._arrived && this.shipPos.distanceTo(this.ringPos) <= ARRIVE_DIST) {
      this._arrived = true;
      if (this.ctx.holdWing) this.ctx.holdWing(0, null);
      if (this.ctx.marker && this.ctx.marker.clear) this.ctx.marker.clear();
      this._haruSignal.visible = false;
      this._say('arrive');
      this._endState = 'arrive_wait';
    }

    // Dialogue completion chain: arrive -> thanks -> done
    if (this._endState === 'arrive_wait') {
      if (!this._talking()) {
        this._say('thanks');
        this._endState = 'thanks_wait';
      }
    } else if (this._endState === 'thanks_wait') {
      if (!this._talking()) {
        this._endState = 'done';
        this._updateLights(1);
        return 'done';
      }
    }

    this._updateLights(1);
    return 'run';
  }

  get foes() {
    return this._foes;
  }

  kill(_t) {
    // No foes in tug event
  }

  get props() {
    return null;
  }

  cancel() {
    if (this._cancelling || this._disposed) return;
    this._cancelling = true;
    this._cancelT = 0;
    if (this.ctx.holdWing) this.ctx.holdWing(0, null);
    if (this.ctx.marker && this.ctx.marker.clear) this.ctx.marker.clear();
    if (this._haruSignal) this._haruSignal.visible = false;
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    if (this.ctx.holdWing) this.ctx.holdWing(0, null);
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
