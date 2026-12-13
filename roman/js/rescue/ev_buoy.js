// ORBITAL LANCER — Rescue Event: Relay Buoy ('buoy')
// Plain ES module for Three.js r187. Zero external assets; all geometry built in code.
import * as THREE from 'three';
import { rng, clamp } from '../util.js';

const REPAIR_DURATION = 60;   // s for 0 -> 100 % repair progress
const WAVE1_TIME = 8;         // s
const WAVE1_COUNT = 5;
const WAVE2_TIME = 35;        // s (only after wave 1 is all dead)
const WAVE2_COUNT = 7;
const TOTAL_SWARM = WAVE1_COUNT + WAVE2_COUNT;

const SWARM_HP = 1;
const SWARM_R = 5;
const SWARM_SPEED = 380;
const SWARM_TURN = 2.4;
const SWARM_RAM_DMG = 10;
const PLAYER_R = 10;
const WORKER_R = 4.5;
const SPARK_PAUSE_DUR = 1.0;  // s sparks stop when a drone bounces off the worker

// Module-level temporaries — reused across update() for zero per-frame allocations
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _scale = new THREE.Vector3(1, 1, 1);
const _q0 = new THREE.Quaternion();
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

// 40 m tall relay buoy (y = -20 to +20) with dish assembly and junction box
function buildBuoyGeometry(pc) {
  const parts = [
    // Main vertical mast spine (40 m)
    { sx: 2.6, sy: 40, sz: 2.6, x: 0, y: 0, z: 0, color: 0xd9cbb5 },
    // Warm amber hazard bands along mast
    { sx: 3.1, sy: 2.2, sz: 3.1, x: 0, y: -12, z: 0, color: 0xd98428 },
    { sx: 3.1, sy: 2.2, sz: 3.1, x: 0, y:  6,  z: 0, color: 0xd98428 },
    // Lower counterweight / power core module
    { sx: 7.5, sy: 6.5, sz: 7.5, x: 0, y: -16, z: 0, color: 0x625d55 },
    // Central relay junction box (where the worker is repairing)
    { sx: 5.5, sy: 5.0, sz: 5.5, x: 0, y: -2, z: 0, color: 0xc9b9a0 },
    { sx: 2.4, sy: 2.6, sz: 1.0, x: 2.6, y: -2, z: 1.4, color: 0x3b3d42 },
    // Solar / radiator wings on left and right
    { sx: 14, sy: 3.6, sz: 0.5, x: -9.5, y: -8, z: 0, color: 0x364d68 },
    { sx: 14, sy: 3.6, sz: 0.5, x:  9.5, y: -8, z: 0, color: 0x364d68 },
    // Dish mounting boom + box-made dish reflector at y = +11
    { sx: 2.0, sy: 2.0, sz: 4.5, x: 0, y: 11, z: 3.0, color: 0x5c574f },
    { sx: 9.5, sy: 9.5, sz: 1.2, x: 0, y: 11, z: 5.8, rx: -0.25, color: 0xe3dac8 },
    { sx: 11.0, sy: 1.4, sz: 2.0, x: 0, y: 15.2, z: 6.8, rx: -0.25, color: 0xd47828 },
    { sx: 11.0, sy: 1.4, sz: 2.0, x: 0, y:  6.8, z: 4.8, rx: -0.25, color: 0xd47828 },
    // Dish feed horn sticking out from center
    { sx: 1.0, sy: 1.0, sz: 4.6, x: 0, y: 10.4, z: 8.2, rx: -0.25, color: 0x4b4a46 },
    // Top beacon cap
    { sx: 3.6, sy: 1.6, sz: 3.6, x: 0, y: 20.2, z: 0, color: 0x4b4a46 },
  ];

  if (pc) {
    // Extra PC dish rim sides & mast truss cross-braces
    parts.push(
      { sx: 1.4, sy: 9.5, sz: 2.0, x: -4.8, y: 11, z: 5.8, rx: -0.25, color: 0xd47828 },
      { sx: 1.4, sy: 9.5, sz: 2.0, x:  4.8, y: 11, z: 5.8, rx: -0.25, color: 0xd47828 },
      { sx: 4.4, sy: 0.7, sz: 4.4, x: 0, y: 2, z: 0, color: 0x7d7569 },
      { sx: 4.4, sy: 0.7, sz: 4.4, x: 0, y: 16, z: 0, color: 0x7d7569 },
      { sx: 1.0, sy: 5.0, sz: 1.0, x: -3.2, y: -16, z: 3.2, color: 0xd98428 },
      { sx: 1.0, sy: 5.0, sz: 1.0, x:  3.2, y: -16, z: -3.2, color: 0xd98428 }
    );
  }
  return mergeBoxes(parts, 3101, 0.1);
}

// Box-made EVA space suit worker (~3.8 m tall for crisp readability in space) + handheld repair tool
function buildWorkerGeometries() {
  const suitParts = [
    // Torso (high-visibility safety orange)
    { sx: 1.35, sy: 1.5, sz: 0.85, x: 0, y: 0, z: 0, color: 0xe36c24 },
    // Life-support backpack (warm cream)
    { sx: 1.15, sy: 1.45, sz: 0.65, x: 0, y: 0.08, z: 0.7, color: 0xe6dfd0 },
    // Helmet (cream + dark visor)
    { sx: 0.95, sy: 0.95, sz: 0.95, x: 0, y: 1.25, z: -0.05, color: 0xede7da },
    { sx: 0.78, sy: 0.45, sz: 0.18, x: 0, y: 1.22, z: -0.52, color: 0x1b2430 },
    // Left arm reaching forward
    { sx: 0.42, sy: 0.42, sz: 1.35, x: -0.88, y: 0.25, z: -0.65, rx: 0.15, color: 0xe36c24 },
    // Right arm holding repair tool
    { sx: 0.42, sy: 0.42, sz: 1.4, x: 0.88, y: 0.2, z: -0.7, rx: 0.1, color: 0xe36c24 },
    // Repair tool in right hand
    { sx: 0.34, sy: 0.36, sz: 0.95, x: 0.82, y: 0.12, z: -1.65, color: 0x454a52 },
    // Legs (bent slightly in zero-G)
    { sx: 0.48, sy: 1.35, sz: 0.52, x: -0.38, y: -1.35, z: 0.12, rx: -0.22, color: 0xd9cbb5 },
    { sx: 0.48, sy: 1.35, sz: 0.52, x:  0.38, y: -1.35, z: 0.22, rx: -0.35, color: 0xd9cbb5 },
  ];
  const litParts = [
    // Helmet headlamp (bright warm white)
    { sx: 0.36, sy: 0.22, sz: 0.2, x: 0, y: 1.66, z: -0.52, hdr: [3.2, 3.0, 2.4] },
    // Tool tip glow
    { sx: 0.26, sy: 0.26, sz: 0.26, x: 0.82, y: 0.12, z: -2.18, hdr: [3.4, 2.0, 0.7] },
  ];
  return {
    suitGeom: mergeBoxes(suitParts, 3102, 0.08),
    litGeom: mergeBoxes(litParts, 3103, 0),
  };
}

// Small civilian work pod parked next to the buoy (~8.5 m long)
function buildWorkPodGeometries(pc) {
  const hullParts = [
    { sx: 5.4, sy: 4.2, sz: 7.6, x: 0, y: 0, z: 0, color: 0xdfd3be },
    // Registration stripe (warm amber-rust)
    { sx: 5.6, sy: 1.1, sz: 5.8, x: 0, y: -0.3, z: 0.3, color: 0xc75c2a },
    // Utility cargo rack on back
    { sx: 4.2, sy: 2.6, sz: 2.2, x: 0, y: 0.2, z: 4.5, color: 0x5c574f },
    // Landing skids underneath
    { sx: 0.7, sy: 0.7, sz: 6.4, x: -2.2, y: -2.5, z: 0, color: 0x6b665d },
    { sx: 0.7, sy: 0.7, sz: 6.4, x:  2.2, y: -2.5, z: 0, color: 0x6b665d },
  ];
  if (pc) {
    hullParts.push(
      { sx: 0.6, sy: 1.4, sz: 0.6, x: -2.2, y: -1.8, z: -2.0, color: 0x524e47 },
      { sx: 0.6, sy: 1.4, sz: 0.6, x:  2.2, y: -1.8, z: -2.0, color: 0x524e47 },
      { sx: 0.6, sy: 1.4, sz: 0.6, x: -2.2, y: -1.8, z:  2.0, color: 0x524e47 },
      { sx: 0.6, sy: 1.4, sz: 0.6, x:  2.2, y: -1.8, z:  2.0, color: 0x524e47 }
    );
  }
  const litParts = [
    // Forward canopy window (warm gold)
    { sx: 3.8, sy: 1.6, sz: 0.6, x: 0, y: 0.7, z: -3.9, hdr: [2.6, 1.9, 0.9] },
    // Work floodlight aimed toward buoy
    { sx: 1.2, sy: 0.8, sz: 0.5, x: 0, y: 2.35, z: -3.2, hdr: [3.2, 3.0, 2.5] },
  ];
  return {
    hullGeom: mergeBoxes(hullParts, 3104, 0.1),
    litGeom: mergeBoxes(litParts, 3105, 0),
  };
}

function buildSwarmGeometry() {
  return mergeBoxes([
    { sx: 3.0, sy: 1.6, sz: 7.0, x: 0, y: 0, z: 0, color: 0x30353d },
    { sx: 9.0, sy: 0.6, sz: 2.4, x: 0, y: 0, z: 0.4, color: 0x262b32 },
  ], 3106, 0.1);
}

export class BuoyEvent {
  static id = 'buoy';

  constructor(ctx) {
    this.ctx = ctx;
    this.pc = ctx.pc !== false;
    this.group = new THREE.Group();
    this._started = false;
    this._disposed = false;
    this._cancelling = false;
    this._cancelT = 0;

    this._elapsed = 0;
    this._progress = 0;
    this._phase = 'run'; // 'run' | 'done_line' | 'thanks' | 'done'
    this._repaired = false;
    this._sparkPause = 0;

    this._wave1Spawned = false;
    this._wave1Cleared = false;
    this._wave2Spawned = false;
    this._wave1Alive = 0;
    this._totalAlive = 0;

    this._buoyPos = new THREE.Vector3();
    this._fwd = new THREE.Vector3(0, 0, -1);
    this._right = new THREE.Vector3(1, 0, 0);
    this._up = new THREE.Vector3(0, 1, 0);
    this._workerPos = new THREE.Vector3();
    this._workerBasePos = new THREE.Vector3();
    this._sparkOrigin = new THREE.Vector3();
    this._hitPos = new THREE.Vector3();

    this._foes = [];
    this._swarm = [];
    this._sparks = [];
    this._sparkCount = this.pc ? 28 : 10;
    this._sparkCursor = 0;
    this._sparkEmitT = 0;
    this._rand = rng(3307);

    this._geoms = [];
    this._mats = [];
    this._texs = [];
    this._instanced = [];
    this._navLocal = [
      new THREE.Vector3(-2.9, 1.8, -2.5), // port red
      new THREE.Vector3( 2.9, 1.8, -2.5), // starboard green
      new THREE.Vector3( 0.0, 2.2,  4.2), // tail white
    ];

    this._topLightMat = null;
    this._topGlowSprite = null;
    this._arcSprite = null;
    this._workerGroup = null;
    this._podNavMesh = null;
    this._swMesh = null;
    this._swEyePos = null;
    this._swEyes = null;
    this._sparkMesh = null;
  }

  start() {
    if (this._started || this._disposed) return;
    this._started = true;
    const ctx = this.ctx;

    if (ctx.at) this._buoyPos.copy(ctx.at);
    if (ctx.dir && ctx.dir.lengthSq() > 1e-6) this._fwd.copy(ctx.dir).normalize();
    else this._fwd.set(0, 0, -1);

    const refUp = Math.abs(this._fwd.dot(_up)) > 0.95 ? _altUp : _up;
    this._right.crossVectors(this._fwd, refUp).normalize();
    this._up.crossVectors(this._right, this._fwd).normalize();

    // Root station group positioned at _buoyPos
    const stationGroup = new THREE.Group();
    stationGroup.position.copy(this._buoyPos);
    this.group.add(stationGroup);

    // 1. Relay Buoy (40 m mast + dish + red/green top light)
    const buoyGeom = buildBuoyGeometry(this.pc);
    const buoyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.6,
      metalness: 0.36,
    });
    const buoyMesh = new THREE.Mesh(buoyGeom, buoyMat);
    buoyMesh.castShadow = buoyMesh.receiveShadow = false;
    stationGroup.add(buoyMesh);
    this._geoms.push(buoyGeom);
    this._mats.push(buoyMat);

    // Red top light (turns steady green when complete)
    const topGeo = new THREE.BoxGeometry(2.2, 2.2, 2.2);
    this._topLightMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5.0, 0.35, 0.25) });
    const topMesh = new THREE.Mesh(topGeo, this._topLightMat);
    topMesh.position.set(0, 22.0, 0);
    stationGroup.add(topMesh);
    this._geoms.push(topGeo);
    this._mats.push(this._topLightMat);

    const dotTex = this.pc
      ? makeGlowTexture([
          [0, 'rgba(255,255,255,1)'],
          [0.3, 'rgba(255,255,255,0.65)'],
          [1, 'rgba(255,255,255,0)'],
        ])
      : null;
    if (dotTex) this._texs.push(dotTex);

    if (this.pc) {
      const topGlowMat = new THREE.SpriteMaterial({
        map: dotTex,
        color: 0xff3b28,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this._topGlowSprite = new THREE.Sprite(topGlowMat);
      this._topGlowSprite.position.set(0, 22.0, 0);
      this._topGlowSprite.scale.setScalar(18);
      stationGroup.add(this._topGlowSprite);
      this._mats.push(topGlowMat);
    }

    // 2. Repair worker in EVA suit next to the junction box
    const { suitGeom, litGeom: workerLitGeom } = buildWorkerGeometries();
    const suitMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.65,
      metalness: 0.2,
    });
    const workerLitMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
    this._workerGroup = new THREE.Group();
    const suitMesh = new THREE.Mesh(suitGeom, suitMat);
    const workerLitMesh = new THREE.Mesh(workerLitGeom, workerLitMat);
    this._workerGroup.add(suitMesh, workerLitMesh);
    this._geoms.push(suitGeom, workerLitGeom);
    this._mats.push(suitMat, workerLitMat);

    this._workerBasePos.copy(this._buoyPos).add(_v0.set(5.4, -2.0, 2.2));
    this._workerPos.copy(this._workerBasePos);
    this._workerGroup.position.set(5.4, -2.0, 2.2);
    // Face the buoy junction box at (2.6, -2, 1.4)
    this._workerGroup.lookAt(2.6, -2.0, 1.4);
    stationGroup.add(this._workerGroup);

    if (this.pc) {
      const helmGlowMat = new THREE.SpriteMaterial({
        map: dotTex,
        color: 0xfff0cc,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const helmSpr = new THREE.Sprite(helmGlowMat);
      helmSpr.position.set(0, 1.66, -0.65);
      helmSpr.scale.setScalar(4.2);
      this._workerGroup.add(helmSpr);

      const arcGlowMat = new THREE.SpriteMaterial({
        map: dotTex,
        color: 0xffb347,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this._arcSprite = new THREE.Sprite(arcGlowMat);
      this._arcSprite.position.set(0.82, 0.12, -2.25);
      this._arcSprite.scale.setScalar(3.6);
      this._workerGroup.add(this._arcSprite);
      this._mats.push(helmGlowMat, arcGlowMat);
    }

    // Tool spark particles (small additive boxes, zero allocation pool)
    const spGeom = new THREE.BoxGeometry(0.18, 0.18, 0.55);
    const spMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(3.5, 2.1, 0.7),
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this._sparkMesh = new THREE.InstancedMesh(spGeom, spMat, this._sparkCount);
    this._sparkMesh.frustumCulled = false;
    this.group.add(this._sparkMesh);
    this._geoms.push(spGeom);
    this._mats.push(spMat);
    this._instanced.push(this._sparkMesh);

    for (let i = 0; i < this._sparkCount; i++) {
      this._sparks.push({
        active: false,
        life: 0,
        maxLife: 0.4,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
      });
      this._sparkMesh.setMatrixAt(i, _zeroMat);
    }
    this._sparkMesh.instanceMatrix.needsUpdate = true;

    // 3. Small work pod parked next to the buoy
    const { hullGeom: podHullGeom, litGeom: podLitGeom } = buildWorkPodGeometries(this.pc);
    const podHullMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.6,
      metalness: 0.3,
    });
    const podLitMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
    const podGroup = new THREE.Group();
    podGroup.add(new THREE.Mesh(podHullGeom, podHullMat), new THREE.Mesh(podLitGeom, podLitMat));
    podGroup.position.set(-14, -4, 9);
    podGroup.lookAt(0, -2, 0);
    stationGroup.add(podGroup);
    this._geoms.push(podHullGeom, podLitGeom);
    this._mats.push(podHullMat, podLitMat);

    // Work pod blinking nav lights
    const navGeom = new THREE.BoxGeometry(0.75, 0.75, 0.75);
    const navMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this._podNavMesh = new THREE.InstancedMesh(navGeom, navMat, 3);
    this._podNavMesh.frustumCulled = false;
    for (let i = 0; i < 3; i++) {
      _m0.makeTranslation(this._navLocal[i].x, this._navLocal[i].y, this._navLocal[i].z);
      this._podNavMesh.setMatrixAt(i, _m0);
    }
    this._podNavMesh.setColorAt(0, _col.setRGB(5.0, 0.35, 0.25));
    this._podNavMesh.setColorAt(1, _col.setRGB(0.3, 5.0, 0.7));
    this._podNavMesh.setColorAt(2, _col.setRGB(4.5, 4.5, 4.5));
    this._podNavMesh.instanceMatrix.needsUpdate = true;
    if (this._podNavMesh.instanceColor) this._podNavMesh.instanceColor.needsUpdate = true;
    podGroup.add(this._podNavMesh);
    this._geoms.push(navGeom);
    this._mats.push(navMat);
    this._instanced.push(this._podNavMesh);

    if (this.pc) {
      const podWinMat = new THREE.SpriteMaterial({
        map: dotTex,
        color: 0xffd28a,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const podLampMat = new THREE.SpriteMaterial({
        map: dotTex,
        color: 0xfff4d6,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sWin = new THREE.Sprite(podWinMat);
      sWin.position.set(0, 0.7, -4.3);
      sWin.scale.set(7, 4, 1);
      const sLamp = new THREE.Sprite(podLampMat);
      sLamp.position.set(0, 2.4, -3.5);
      sLamp.scale.setScalar(6.5);
      podGroup.add(sWin, sLamp);
      this._mats.push(podWinMat, podLampMat);
    }

    // 4. Swarm drones (Wave 1: 5, Wave 2: 7)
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
        wave: i < WAVE1_COUNT ? 1 : 2,
        foe,
        vel: new THREE.Vector3(),
        quat: new THREE.Quaternion(),
        ph: this._rand() * Math.PI * 2,
        bounceT: 0,
      });
    }

    this._syncSwarm();

    if (ctx.scene) ctx.scene.add(this.group);
    if (ctx.marker) ctx.marker.set(this._buoyPos, 'RELAY BUOY');
    if (ctx.bar) ctx.bar.set(0, 'RELAY REPAIR');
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

  _spawnWave1() {
    this._wave1Spawned = true;
    for (let i = 0; i < WAVE1_COUNT; i++) {
      const d = this._swarm[i];
      const a = (i / WAVE1_COUNT) * Math.PI * 2;
      d.foe.pos
        .copy(this._buoyPos)
        .addScaledVector(this._right, 920 + i * 25)
        .addScaledVector(this._fwd, 180 + Math.cos(a) * 85)
        .addScaledVector(this._up, 40 + Math.sin(a) * 70);
      d.vel.copy(this._right).multiplyScalar(-SWARM_SPEED * 0.7);
      d.foe.hp = SWARM_HP;
      d.foe.alive = true;
      d.bounceT = 0;
    }
  }

  _spawnWave2() {
    this._wave2Spawned = true;
    // Different side from Wave 1 (opposite lateral + aft + elevated)
    for (let k = 0; k < WAVE2_COUNT; k++) {
      const d = this._swarm[WAVE1_COUNT + k];
      const a = (k / WAVE2_COUNT) * Math.PI * 2;
      d.foe.pos
        .copy(this._buoyPos)
        .addScaledVector(this._right, -820 - k * 24)
        .addScaledVector(this._fwd, -440 + Math.cos(a) * 95)
        .addScaledVector(this._up, 150 + Math.sin(a) * 80);
      d.vel.copy(this._right).multiplyScalar(SWARM_SPEED * 0.65);
      d.foe.hp = SWARM_HP;
      d.foe.alive = true;
      d.bounceT = 0;
    }
    if (this.ctx.say) this.ctx.say('wave2');
  }

  _updateSparks(dt) {
    if (this._sparkPause > 0) this._sparkPause = Math.max(0, this._sparkPause - dt);
    const emitting = !this._repaired && this._sparkPause <= 0;

    // Spark origin near buoy junction panel
    this._sparkOrigin.copy(this._buoyPos).add(_v0.set(3.2, -1.9, 1.6));

    if (this._arcSprite) {
      if (emitting) {
        const fl = 0.55 + 0.45 * Math.sin(this._elapsed * 38.0);
        this._arcSprite.visible = true;
        this._arcSprite.material.opacity = 0.85 * fl;
        this._arcSprite.scale.setScalar(2.6 + 1.8 * fl);
      } else {
        this._arcSprite.visible = false;
      }
    }

    if (emitting) {
      const emitInterval = this.pc ? 0.035 : 0.085;
      this._sparkEmitT += dt;
      while (this._sparkEmitT >= emitInterval) {
        this._sparkEmitT -= emitInterval;
        const sp = this._sparks[this._sparkCursor];
        this._sparkCursor = (this._sparkCursor + 1) % this._sparkCount;
        sp.active = true;
        sp.maxLife = 0.25 + this._rand() * 0.28;
        sp.life = sp.maxLife;
        sp.pos.copy(this._sparkOrigin);
        sp.vel.set(
          3.0 + this._rand() * 14.0,
          (this._rand() - 0.5) * 14.0,
          (this._rand() - 0.5) * 14.0
        );
      }
    }

    for (let i = 0; i < this._sparkCount; i++) {
      const sp = this._sparks[i];
      if (!sp.active) {
        this._sparkMesh.setMatrixAt(i, _zeroMat);
        continue;
      }
      sp.life -= dt;
      if (sp.life <= 0) {
        sp.active = false;
        this._sparkMesh.setMatrixAt(i, _zeroMat);
        continue;
      }
      sp.pos.addScaledVector(sp.vel, dt);
      const s = clamp(sp.life / sp.maxLife, 0.15, 1.0);
      _scale.set(s, s, s);
      _q0.identity();
      _m0.compose(sp.pos, _q0, _scale);
      this._sparkMesh.setMatrixAt(i, _m0);
    }
    this._sparkMesh.instanceMatrix.needsUpdate = true;
  }

  _updateSwarm(dt) {
    const playerPos = this.ctx.player && this.ctx.player.pos ? this.ctx.player.pos : null;
    let wave1Alive = 0;
    let totalAlive = 0;

    for (let i = 0; i < this._swarm.length; i++) {
      const d = this._swarm[i];
      if (!d.foe.alive) continue;
      totalAlive++;
      if (d.wave === 1) wave1Alive++;

      d.ph += dt * 3.2;

      if (d.bounceT > 0) {
        d.bounceT = Math.max(0, d.bounceT - dt);
        d.foe.pos.addScaledVector(d.vel, dt);
      } else {
        _v0.copy(this._workerPos).sub(d.foe.pos);
        const dist = _v0.length();
        if (dist > 1e-3) _v0.divideScalar(dist);
        else _v0.set(1, 0, 0);

        const weave = Math.min(1, dist / 500) * 0.3;
        _v1.set(Math.sin(d.ph), Math.cos(d.ph * 1.3), Math.sin(d.ph * 0.7)).multiplyScalar(weave);
        _v0.add(_v1).normalize().multiplyScalar(SWARM_SPEED);

        d.vel.lerp(_v0, 1 - Math.exp(-SWARM_TURN * dt));
        d.foe.pos.addScaledVector(d.vel, dt);

        // Bounce off worker; sparks stop for 1 s
        if (dist < WORKER_R + SWARM_R + 2) {
          this._sparkPause = SPARK_PAUSE_DUR;
          _v2.copy(d.foe.pos).sub(this._workerPos);
          if (_v2.lengthSq() < 1e-4) _v2.copy(this._right);
          _v2.normalize();
          d.foe.pos.copy(this._workerPos).addScaledVector(_v2, WORKER_R + SWARM_R + 4);
          d.vel.copy(_v2).multiplyScalar(SWARM_SPEED * 0.65);
          d.vel.addScaledVector(this._up, (Math.sin(d.ph) * 0.4 + 0.25) * 150);
          d.bounceT = 1.4;
        }
      }

      // Ram player if in the way
      if (playerPos && d.foe.pos.distanceToSquared(playerPos) < (SWARM_R + PLAYER_R) * (SWARM_R + PLAYER_R)) {
        this._hitPos.copy(d.foe.pos);
        if (this.ctx.hitPlayer) this.ctx.hitPlayer(SWARM_RAM_DMG, this._hitPos, 'swarm');
        this.kill(d.foe);
        totalAlive--;
        if (d.wave === 1) wave1Alive--;
        continue;
      }

      if (d.vel.lengthSq() > 4) {
        _v2.copy(d.foe.pos).add(d.vel);
        _m0.lookAt(d.foe.pos, _v2, this._up);
        d.quat.setFromRotationMatrix(_m0);
      }
    }

    this._syncSwarm();
    this._wave1Alive = wave1Alive;
    this._totalAlive = totalAlive;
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
    this._progress = clamp(this._elapsed / REPAIR_DURATION, 0, 1);

    // Subtle worker zero-G bobbing
    const bob = Math.sin(this._elapsed * 1.9) * 0.25;
    this._workerGroup.position.y = -2.0 + bob;
    this._workerPos.copy(this._workerBasePos);
    this._workerPos.y += bob;

    // Work pod blinking nav lights
    const navBlink = Math.sin(this._elapsed * 4.4) > 0.25 ? 1.0 : 0.12;
    this._podNavMesh.setColorAt(0, _col.setRGB(5.0 * navBlink, 0.35 * navBlink, 0.25 * navBlink));
    this._podNavMesh.setColorAt(1, _col.setRGB(0.3 * navBlink, 5.0 * navBlink, 0.7 * navBlink));
    this._podNavMesh.setColorAt(2, _col.setRGB(4.5 * navBlink, 4.5 * navBlink, 4.5 * navBlink));
    if (this._podNavMesh.instanceColor) this._podNavMesh.instanceColor.needsUpdate = true;

    // 1. Wave 1 at ~8 s
    if (!this._wave1Spawned && this._elapsed >= WAVE1_TIME) {
      this._spawnWave1();
    }

    // 2. Update swarm drones & sparks
    this._updateSwarm(step);
    this._updateSparks(step);

    // 3. Wave 1 clear -> say('wave1_clear')
    if (this._wave1Spawned && !this._wave1Cleared && this._wave1Alive === 0) {
      this._wave1Cleared = true;
      if (ctx.say) ctx.say('wave1_clear');
    }

    // 4. Wave 2 at ~35 s, strictly AFTER Wave 1 is dead and 'wave1_clear' has been queued/spoken
    const talking = !!(ctx.talking && ctx.talking());
    if (this._wave1Cleared && !this._wave2Spawned && this._elapsed >= WAVE2_TIME && !talking) {
      this._spawnWave2();
    }

    // 5. Buoy top light: blinking red during repair, steady green when complete
    if (this._repaired) {
      this._topLightMat.color.setRGB(0.35, 4.8, 0.85);
      if (this._topGlowSprite) {
        this._topGlowSprite.material.color.setHex(0x3cff80);
        this._topGlowSprite.material.opacity = 0.92;
      }
    } else {
      const redBlink = Math.sin(this._elapsed * 3.8) > 0.0 ? 1.0 : 0.2;
      this._topLightMat.color.setRGB(5.0 * redBlink, 0.35 * redBlink, 0.25 * redBlink);
      if (this._topGlowSprite) {
        this._topGlowSprite.material.color.setHex(0xff3b28);
        this._topGlowSprite.material.opacity = 0.85 * redBlink;
      }
    }

    // 6. Progress bar & completion check
    if (ctx.bar) ctx.bar.set(this._progress, 'RELAY REPAIR');
    if (ctx.marker) ctx.marker.set(this._buoyPos, 'RELAY BUOY');

    if (this._progress >= 1 && this._wave2Spawned && this._totalAlive === 0) {
      this._repaired = true;
      // Turn top light steady green immediately
      this._topLightMat.color.setRGB(0.35, 4.8, 0.85);
      if (this._topGlowSprite) {
        this._topGlowSprite.material.color.setHex(0x3cff80);
        this._topGlowSprite.material.opacity = 0.92;
      }
      if (this._phase === 'run') {
        this._phase = 'done_line';
        if (ctx.say) ctx.say('done');
      } else if (this._phase === 'done_line' && !talking) {
        this._phase = 'thanks';
        if (ctx.say) ctx.say('thanks');
      } else if (this._phase === 'thanks' && !talking) {
        this._phase = 'done';
        if (ctx.marker) ctx.marker.clear();
        if (ctx.bar) ctx.bar.clear();
        return 'done';
      }
    }

    return 'run';
  }

  cancel() {
    if (this._cancelling || this._disposed) return;
    this._cancelling = true;
    this._cancelT = 0;
    for (let i = 0; i < this._foes.length; i++) this._foes[i].alive = false;
    if (this.ctx.marker) this.ctx.marker.clear();
    if (this.ctx.bar) this.ctx.bar.clear();
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    if (this.ctx.marker) this.ctx.marker.clear();
    if (this.ctx.bar) this.ctx.bar.clear();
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
    this._sparks.length = 0;
  }
}
