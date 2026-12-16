// ORBITAL LANCER — EPISODE "EMBER LINE": Repair Drones module
// Plain ES module for Three.js r187. Zero external assets, all geometry built from BoxGeometry.
import * as THREE from 'three';
import { rng, clamp, damp } from '../util.js';

export const REPAIR = {
  r: 6,               // hit radius (m)
  light: 0x4dff9a,    // green
  pathSpeed: 90,      // m/s while following a path
  waitDist: 1800,     // if the player is farther than this, the drone stops and hovers, turning toward the player
  resumeDist: 1200,   // resume the path when the player is closer than this
  retireFade: 1.5,    // seconds for the light to fade out before the drop
  fallMax: 900,       // a retired drone falls at most this far (m), then lies still
  maxActive: 8,
  wreckPC: 300,
  wreckPhone: 120,
};

const CARRY_SPEED = 40;
const GRAVITY = 9.8;
const WOBBLE_RAD = (10 * Math.PI) / 180; // ~10 degrees
const SPARK_LIFE = 0.3;
const WOBBLE_LIFE = 0.35;
const WELD_DUR = 0.1;

// Module-level temporaries — reused across update() to guarantee zero allocations per frame
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _scale = new THREE.Vector3(1, 1, 1);
const _q0 = new THREE.Quaternion();
const _q1 = new THREE.Quaternion();
const _qWobble = new THREE.Quaternion();
const _qArm = new THREE.Quaternion();
const _e0 = new THREE.Euler(0, 0, 0, 'YXZ');
const _m0 = new THREE.Matrix4();
const _m1 = new THREE.Matrix4();
const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
const _up = new THREE.Vector3(0, 1, 0);

function readVec3(src, out) {
  if (!src) return out.set(0, 0, 0);
  if (Array.isArray(src)) return out.set(src[0] || 0, src[1] || 0, src[2] || 0);
  return out.set(src.x || 0, src.y || 0, src.z || 0);
}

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

// Merge multiple BoxGeometry parts with per-part vertex color shading into a single BufferGeometry.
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
    geoms.push({ g, color: p.color });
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
  for (let i = 0; i < geoms.length; i++) {
    const { g, color } = geoms[i];
    const pAttr = g.attributes.position;
    const nAttr = g.attributes.normal;
    const count = pAttr.count;
    baseCol.setHex(color);

    for (let v = 0; v < count; v++) {
      const k = (vOff + v) * 3;
      pos[k] = pAttr.getX(v);
      pos[k + 1] = pAttr.getY(v);
      pos[k + 2] = pAttr.getZ(v);
      nrm[k] = nAttr.getX(v);
      nrm[k + 1] = nAttr.getY(v);
      nrm[k + 2] = nAttr.getZ(v);
      // Slight worn metal variation per vertex
      const wear = 0.88 + rand() * 0.22;
      col[k] = clamp(baseCol.r * wear, 0, 1);
      col[k + 1] = clamp(baseCol.g * wear, 0, 1);
      col[k + 2] = clamp(baseCol.b * wear, 0, 1);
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

// Drone geometry layout (~4 m wide total: core + 2 arms + top sensor + rear pack = 5 boxes)
const DRONE_BODY_PARTS = [
  // Core hull (2.2 x 1.35 x 2.5 m)
  { sx: 2.2, sy: 1.35, sz: 2.5, x: 0, y: 0, z: 0, color: 0x67756b },
  // Left arm (fixed stabilizer arm, outer edge at x = -2.0 m)
  { sx: 0.65, sy: 0.55, sz: 1.9, x: -1.675, y: -0.15, z: -0.35, color: 0x56635a },
  // Top sensor pod
  { sx: 0.95, sy: 0.5, sz: 1.15, x: 0, y: 0.9, z: -0.45, color: 0x76857a },
  // Rear thruster pack
  { sx: 1.45, sy: 0.85, sz: 0.7, x: 0, y: 0.05, z: 1.55, color: 0x4b564f },
];

// Right arm (articulated for 'vines' cutting, outer edge at x = +2.0 m)
const RIGHT_ARM_OFFSET_X = 1.675;
const RIGHT_ARM_OFFSET_Y = -0.15;
const RIGHT_ARM_OFFSET_Z = -0.15;

// Full static drone shape (same 5 boxes) for wreck field InstancedMesh
const WRECK_PARTS = [
  { sx: 2.2, sy: 1.35, sz: 2.5, x: 0, y: 0, z: 0, color: 0x3b423e },
  { sx: 0.65, sy: 0.55, sz: 1.9, x: -1.675, y: -0.15, z: -0.35, color: 0x313834 },
  { sx: 0.65, sy: 0.55, sz: 1.9, x: 1.675, y: -0.15, z: -0.35, color: 0x313834 },
  { sx: 0.95, sy: 0.5, sz: 1.15, x: 0, y: 0.9, z: -0.45, color: 0x434b46 },
  { sx: 1.45, sy: 0.85, sz: 0.7, x: 0, y: 0.05, z: 1.55, color: 0x2b302d },
];

export class RepairDrones {
  constructor(scene, opts = {}) {
    this.scene = scene;
    this.opts = opts || {};
    this.pc = this.opts.pc !== false;
    this.group = new THREE.Group();
    if (scene) scene.add(this.group);

    this._rand = rng(4201);
    this._drones = [];
    this._byId = new Map();
    this._list = [];
    this._disposed = false;

    const maxN = REPAIR.maxActive;
    this._leavesPerDrone = this.pc ? 40 : 20;
    this._sparksPerDrone = this.pc ? 16 : 8;

    // Shared geometries & materials (no textures on meshes, vertex colors for worn gray-green metal)
    this._bodyGeom = mergeBoxes(DRONE_BODY_PARTS, 701);
    this._armGeom = mergeBoxes(
      [{ sx: 0.65, sy: 0.55, sz: 1.9, x: 0, y: 0, z: -0.55, color: 0x56635a }],
      702
    );
    this._cargoGeom = mergeBoxes(
      [{ sx: 2.0, sy: 1.0, sz: 1.0, x: 0, y: 0, z: 0, color: 0x6f6754 }],
      703
    );
    this._wreckGeom = mergeBoxes(WRECK_PARTS, 704);
    this._leafGeom = new THREE.BoxGeometry(0.28, 0.08, 0.42);
    this._sparkGeom = new THREE.BoxGeometry(0.22, 0.22, 0.65);

    this._bodyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.68,
      metalness: 0.42,
    });
    this._cargoMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.25,
    });
    this._wreckMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.35,
    });
    this._leafMat = new THREE.MeshStandardMaterial({
      color: 0x4b7a44,
      roughness: 0.85,
      metalness: 0.05,
    });
    this._sparkMat = new THREE.MeshBasicMaterial({
      color: 0xff8c2b,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    // InstancedMeshes for active drones (<= maxActive)
    this._bodyMesh = new THREE.InstancedMesh(this._bodyGeom, this._bodyMat, maxN);
    this._armMesh = new THREE.InstancedMesh(this._armGeom, this._bodyMat, maxN);
    this._cargoMesh = new THREE.InstancedMesh(this._cargoGeom, this._cargoMat, maxN);
    this._leafMesh = new THREE.InstancedMesh(this._leafGeom, this._leafMat, maxN * this._leavesPerDrone);
    this._sparkMesh = new THREE.InstancedMesh(this._sparkGeom, this._sparkMat, maxN * this._sparksPerDrone);

    const meshes = [this._bodyMesh, this._armMesh, this._cargoMesh, this._leafMesh, this._sparkMesh];
    for (let i = 0; i < meshes.length; i++) {
      const m = meshes[i];
      m.frustumCulled = false;
      m.castShadow = this.pc && i < 3;
      m.receiveShadow = this.pc && i < 3;
      m.count = 0;
      this.group.add(m);
    }

    // Green glow sprites (visible from 3 km via sizeAttenuation: false, matching hostiles.js)
    this._greenGlowTex = makeGlowTexture([
      [0, 'rgba(220,255,235,1)'],
      [0.28, 'rgba(77,255,154,0.92)'],
      [1, 'rgba(20,180,90,0)'],
    ]);
    this._weldGlowTex = makeGlowTexture([
      [0, 'rgba(255,255,255,1)'],
      [0.35, 'rgba(165,225,255,0.92)'],
      [1, 'rgba(80,170,255,0)'],
    ]);

    this._glowSprites = [];
    this._weldSprites = [];
    // [2026-12-16] 緑の光を Kenney Particle Pack（CC0）の丸いにじみ＋星形のきらめきへ（textures/ember/CREDITS.md）。読めるまで・読めないときは上の描いた光のまま
    this._kGlowTex = null;
    if (typeof Image !== 'undefined') {
      const im = new Image();
      im.onload = () => {
        if (this._disposed) return;
        const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
        this._kGlowTex = t;
        for (const s of this._glowSprites) { s.material.map = t; s.material.needsUpdate = true; }
      };
      im.onerror = () => {};
      im.src = `textures/ember/${this.pc ? 'pc' : 'sp'}/drone_glow.webp`;
    }
    for (let i = 0; i < maxN; i++) {
      const gMat = new THREE.SpriteMaterial({
        map: this._greenGlowTex,
        color: REPAIR.light,
        sizeAttenuation: false,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const gSpr = new THREE.Sprite(gMat);
      gSpr.scale.setScalar(0.032);
      gSpr.renderOrder = 5;
      gSpr.visible = false;
      this.group.add(gSpr);
      this._glowSprites.push(gSpr);

      const wMat = new THREE.SpriteMaterial({
        map: this._weldGlowTex,
        color: 0xd8f3ff,
        sizeAttenuation: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const wSpr = new THREE.Sprite(wMat);
      wSpr.scale.setScalar(3.2);
      wSpr.renderOrder = 6;
      wSpr.visible = false;
      this.group.add(wSpr);
      this._weldSprites.push(wSpr);
    }

    // Pre-allocated particle pools (zero allocations in update())
    const totalLeaves = maxN * this._leavesPerDrone;
    this._leaves = new Array(totalLeaves);
    for (let i = 0; i < totalLeaves; i++) {
      this._leaves[i] = {
        active: false,
        life: 0,
        maxLife: 1,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        spin: new THREE.Vector3(),
      };
    }

    const totalSparks = maxN * this._sparksPerDrone;
    this._sparks = new Array(totalSparks);
    for (let i = 0; i < totalSparks; i++) {
      this._sparks[i] = {
        active: false,
        life: 0,
        maxLife: SPARK_LIFE,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
      };
    }

    this._wreckMesh = null;
    this.props = {
      list: this._list,
      hit: (p, dmg, at) => this.hit(p, dmg, at),
    };
  }

  spawn(defs) {
    if (!Array.isArray(defs)) return;
    for (let i = 0; i < defs.length; i++) {
      const def = defs[i];
      if (!def || !def.id) continue;

      let d = this._byId.get(def.id);
      if (!d) {
        if (this._drones.length >= REPAIR.maxActive) break;
        const slot = this._drones.length;
        const pos = readVec3(def.pos, new THREE.Vector3());
        const entry = {
          id: def.id,
          pos,
          r: REPAIR.r,
          alive: true,
          hp: Infinity,
          repair: true,
          lockable: false,
          lightLevel: 1,
        };
        d = {
          id: def.id,
          slot,
          entry,
          pos,
          quat: new THREE.Quaternion(),
          vel: new THREE.Vector3(),
          job: def.job || 'mend',
          at: readVec3(def.at, new THREE.Vector3()),
          to: readVec3(def.to, new THREE.Vector3()),
          hasTo: !!def.to,
          // Mode: 'job' | 'path' | 'moveTo' | 'retire'
          mode: 'job',
          // Job state
          phase: this._rand() * Math.PI * 2,
          carryLeg: 0, // 0: going to `to`, 1: returning to `at`
          carrySag: 0,
          armAngle: 0,
          leafEmitTimer: 0,
          leafCursor: 0,
          weldCooldown: 0.3 + this._rand() * 0.9,
          weldFlashTimer: 0,
          // Hit reaction
          wobbleTimer: 0,
          wobbleAxis: new THREE.Vector3(0, 0, 1),
          sparkTimer: 0,
          // Path state
          pathPts: [],
          pathSegLens: [],
          pathTotalLen: 0,
          pathDist: 0,
          waiting: false,
          // moveTo state
          moveTarget: new THREE.Vector3(),
          moveSpeed: REPAIR.pathSpeed,
          // lookAt state
          lookTarget: new THREE.Vector3(),
          hasLookTarget: false,
          // Light state
          lightBase: 1,
          lightLevel: 1,
          blinkHz: 0,
          blinkPhase: 0,
          // Retire state
          retireState: 'none', // 'none' | 'fading' | 'falling' | 'landed'
          retireTimer: 0,
          retireStartLight: 1,
          fallStartY: pos.y,
          tumbleVel: new THREE.Vector3(),
        };
        if (!d.hasTo) d.to.copy(d.at).add(_v0.set(40, 0, 0));
        this._drones.push(d);
        this._byId.set(d.id, d);
        this._list.push(entry);
      } else {
        readVec3(def.pos, d.pos);
        d.job = def.job || d.job;
        readVec3(def.at, d.at);
        d.hasTo = !!def.to;
        if (def.to) readVec3(def.to, d.to);
        else d.to.copy(d.at).add(_v0.set(40, 0, 0));
        d.mode = 'job';
        d.retireState = 'none';
        d.entry.alive = true;
        d.entry.hp = Infinity;
        d.lightBase = 1;
        d.lightLevel = 1;
        d.entry.lightLevel = 1;
      }
    }
    this._syncVisuals();
  }

  get list() {
    return this._list;
  }

  hit(p, dmg, at) {
    const id = typeof p === 'string' ? p : p && p.id;
    const d = id ? this._byId.get(id) : null;
    if (!d) return;

    // Never destroys the drone; wobble + orange sparks, keeps working
    d.wobbleTimer = WOBBLE_LIFE;
    d.sparkTimer = SPARK_LIFE;
    const a = this._rand() * Math.PI * 2;
    d.wobbleAxis.set(Math.cos(a), 0, Math.sin(a)).normalize();

    if (at) readVec3(at, _v0);
    else _v0.copy(d.pos);

    const base = d.slot * this._sparksPerDrone;
    for (let i = 0; i < this._sparksPerDrone; i++) {
      const sp = this._sparks[base + i];
      sp.active = true;
      sp.life = SPARK_LIFE * (0.65 + this._rand() * 0.35);
      sp.maxLife = sp.life;
      sp.pos.copy(_v0);
      sp.vel.set(
        (this._rand() - 0.5) * 28,
        (this._rand() - 0.3) * 24,
        (this._rand() - 0.5) * 28
      );
    }

    if (typeof this.opts.onShot === 'function') {
      this.opts.onShot(d.id);
    }
  }

  setPath(id, pts) {
    const d = this._byId.get(id);
    if (!d || !Array.isArray(pts)) return;
    d.pathPts.length = 0;
    d.pathSegLens.length = 0;
    let total = 0;
    for (let i = 0; i < pts.length; i++) {
      const v = readVec3(pts[i], new THREE.Vector3());
      d.pathPts.push(v);
      if (i > 0) {
        const len = d.pathPts[i - 1].distanceTo(v);
        d.pathSegLens.push(len);
        total += len;
      }
    }
    d.pathTotalLen = total;
    d.pathDist = 0;
    d.waiting = false;
  }

  follow(id) {
    const d = this._byId.get(id);
    if (!d || d.retireState !== 'none') return;
    if (d.pathPts.length === 0) return;
    d.mode = 'path';
    d.waiting = false;
  }

  progress(id) {
    const d = this._byId.get(id);
    if (!d) return 0;
    if (d.pathPts.length === 0) return 0;
    if (d.pathTotalLen <= 0) return 1;
    return clamp(d.pathDist / d.pathTotalLen, 0, 1);
  }

  moveTo(id, pos, speed = REPAIR.pathSpeed) {
    const d = this._byId.get(id);
    if (!d || d.retireState !== 'none') return;
    readVec3(pos, d.moveTarget);
    d.moveSpeed = speed > 0 ? speed : REPAIR.pathSpeed;
    d.mode = 'moveTo';
    d.waiting = false;
  }

  lookAt(id, pos) {
    const d = this._byId.get(id);
    if (!d) return;
    readVec3(pos, d.lookTarget);
    d.hasLookTarget = true;
  }

  /** [緑の光 2026-12-15] 追いかける光として目立たせる */
  setGuide(id, on) {
    const d = this._byId.get(id);
    if (d) d.guide = !!on;
  }

  setLight(id, level, blinkHz = 0) {
    const d = this._byId.get(id);
    if (!d) return;
    d.lightBase = clamp(Number(level) || 0, 0, 1);
    d.blinkHz = Math.max(0, Number(blinkHz) || 0);
    if (d.retireState === 'none') {
      d.lightLevel = d.lightBase;
      d.entry.lightLevel = d.lightLevel;
    }
  }

  // [Claude] 使い終わった機体を外して枠（maxActive）を空ける。残りの機体の枠番号は詰め直す。
  remove(id) {
    const d = this._byId.get(id);
    if (!d) return;
    const i = this._drones.indexOf(d);
    if (i >= 0) this._drones.splice(i, 1);
    const j = this._list.indexOf(d.entry);
    if (j >= 0) this._list.splice(j, 1);
    this._byId.delete(id);
    for (let k = 0; k < this._drones.length; k++) this._drones[k].slot = k;
    this._syncVisuals();
  }

  // [Claude] 道案内の途中でプレイヤーを待っているか。
  waiting(id) {
    const d = this._byId.get(id);
    return !!(d && d.waiting);
  }

  retire(id) {
    const d = this._byId.get(id);
    if (!d || d.retireState !== 'none') return;
    d.mode = 'retire';
    d.retireState = 'fading';
    d.retireTimer = 0;
    d.retireStartLight = d.lightLevel;
    d.vel.set(0, 0, 0);
  }

  makeWreckField(center, radius, count) {
    if (this._wreckMesh) {
      this.group.remove(this._wreckMesh);
      this._wreckMesh.dispose();
      this._wreckMesh = null;
    }
    const cap = this.pc ? REPAIR.wreckPC : REPAIR.wreckPhone;
    const n = Math.max(0, Math.min(Math.floor(count || 0), cap));
    const mesh = new THREE.InstancedMesh(this._wreckGeom, this._wreckMat, n);
    mesh.frustumCulled = false;
    mesh.castShadow = this.pc;
    mesh.receiveShadow = this.pc;

    readVec3(center, _v0);
    const rMax = Math.max(1, Number(radius) || 100);
    const rand = rng(9013);
    for (let i = 0; i < n; i++) {
      // Uniform-ish distribution in sphere/disk
      const ang = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * rMax;
      const elev = (rand() - 0.5) * rMax * 0.45;
      _v1.set(_v0.x + Math.cos(ang) * dist, _v0.y + elev, _v0.z + Math.sin(ang) * dist);
      _e0.set(rand() * Math.PI * 2, rand() * Math.PI * 2, rand() * Math.PI * 2);
      _q0.setFromEuler(_e0);
      const sc = 0.85 + rand() * 0.3;
      _scale.set(sc, sc, sc);
      _m0.compose(_v1, _q0, _scale);
      mesh.setMatrixAt(i, _m0);
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    this.group.add(mesh);
    this._wreckMesh = mesh;
    return mesh;
  }

  _turnToward(d, targetPos, rate, dt) {
    _v3.copy(targetPos).sub(d.pos);
    if (_v3.lengthSq() < 1e-6) return;
    _m0.lookAt(d.pos, targetPos, _up);
    _q0.setFromRotationMatrix(_m0);
    const alpha = 1 - Math.exp(-rate * dt);
    d.quat.slerp(_q0, alpha);
  }

  _samplePath(d, dist, outPos, outDir) {
    const pts = d.pathPts;
    const segs = d.pathSegLens;
    if (pts.length === 1) {
      outPos.copy(pts[0]);
      outDir.set(0, 0, -1);
      return;
    }
    let rem = clamp(dist, 0, d.pathTotalLen);
    for (let i = 0; i < segs.length; i++) {
      const len = segs[i];
      if (rem <= len || i === segs.length - 1) {
        const t = len > 1e-6 ? clamp(rem / len, 0, 1) : 1;
        outPos.lerpVectors(pts[i], pts[i + 1], t);
        outDir.copy(pts[i + 1]).sub(pts[i]);
        if (outDir.lengthSq() > 1e-8) outDir.normalize();
        else outDir.set(0, 0, -1);
        return;
      }
      rem -= len;
    }
  }

  _emitLeaf(d) {
    const base = d.slot * this._leavesPerDrone;
    const lf = this._leaves[base + d.leafCursor];
    d.leafCursor = (d.leafCursor + 1) % this._leavesPerDrone;

    lf.active = true;
    lf.maxLife = 1.6 + this._rand() * 1.4;
    lf.life = lf.maxLife;
    // Emit near the vines point / right arm reach
    _v2.copy(d.at).sub(d.pos);
    if (_v2.lengthSq() > 1e-4) _v2.normalize().multiplyScalar(2.6);
    lf.pos.copy(d.pos).add(_v2);
    lf.pos.x += (this._rand() - 0.5) * 1.6;
    lf.pos.y += (this._rand() - 0.5) * 1.2;
    lf.pos.z += (this._rand() - 0.5) * 1.6;
    lf.vel.set(
      (this._rand() - 0.5) * 2.4,
      -(1.5 + this._rand() * 2.2),
      (this._rand() - 0.5) * 2.4
    );
    lf.rot.set(this._rand() * 6.28, this._rand() * 6.28, this._rand() * 6.28);
    lf.spin.set(
      (this._rand() - 0.5) * 5,
      (this._rand() - 0.5) * 5,
      (this._rand() - 0.5) * 5
    );
  }

  update(dt, player) {
    if (this._disposed || !(dt > 0)) return;
    const playerPos = player && player.pos ? player.pos : null;
    const n = this._drones.length;

    for (let i = 0; i < n; i++) {
      const d = this._drones[i];
      d.phase += dt;

      // Decay hit wobble & sparks timer
      if (d.wobbleTimer > 0) d.wobbleTimer = Math.max(0, d.wobbleTimer - dt);
      if (d.sparkTimer > 0) d.sparkTimer = Math.max(0, d.sparkTimer - dt);

      // Update drone state by mode
      if (d.mode === 'retire') {
        d.weldFlashTimer = 0;
        d.carrySag = damp(d.carrySag, 0, 5, dt);
        d.armAngle = damp(d.armAngle, 0, 5, dt);
        if (d.retireState === 'fading') {
          d.retireTimer += dt;
          const frac = clamp(1 - d.retireTimer / REPAIR.retireFade, 0, 1);
          d.lightLevel = d.retireStartLight * frac;
          d.entry.lightLevel = d.lightLevel;
          if (d.retireTimer >= REPAIR.retireFade) {
            d.lightLevel = 0;
            d.entry.lightLevel = 0;
            d.entry.alive = false;
            d.retireState = 'falling';
            d.fallStartY = d.pos.y;
            d.vel.set(0, 0, 0);
            d.tumbleVel.set(
              (this._rand() - 0.5) * 1.6,
              (this._rand() - 0.5) * 1.2,
              (this._rand() - 0.5) * 1.6
            );
          }
        } else if (d.retireState === 'falling') {
          d.vel.y -= GRAVITY * dt;
          d.pos.y += d.vel.y * dt;

          // Slow random tumbling
          _e0.set(d.tumbleVel.x * dt, d.tumbleVel.y * dt, d.tumbleVel.z * dt);
          _q0.setFromEuler(_e0);
          d.quat.multiply(_q0).normalize();

          const fallen = d.fallStartY - d.pos.y;
          const hasGround = typeof this.opts.groundY === 'number' && Number.isFinite(this.opts.groundY);
          const hitGround = hasGround && d.pos.y <= this.opts.groundY;
          if (fallen >= REPAIR.fallMax || hitGround) {
            const minY = d.fallStartY - REPAIR.fallMax;
            if (hitGround && this.opts.groundY >= minY) d.pos.y = this.opts.groundY;
            else d.pos.y = minY;
            d.vel.set(0, 0, 0);
            d.retireState = 'landed';
          }
        }
        continue;
      }

      // Light level (steady or blinking)
      if (d.blinkHz > 0) {
        d.blinkPhase += dt * d.blinkHz * Math.PI * 2;
        d.lightLevel = d.lightBase * (0.5 + 0.5 * Math.sin(d.blinkPhase));
      } else {
        d.lightLevel = d.lightBase;
      }
      d.entry.lightLevel = d.lightLevel;

      if (d.mode === 'path') {
        d.weldFlashTimer = 0;
        d.carrySag = damp(d.carrySag, 0, 5, dt);
        d.armAngle = damp(d.armAngle, 0, 5, dt);

        if (playerPos) {
          const distToPlayer = d.pos.distanceTo(playerPos);
          if (!d.waiting && distToPlayer > REPAIR.waitDist) d.waiting = true;
          else if (d.waiting && distToPlayer < REPAIR.resumeDist) d.waiting = false;
        }

        if (d.waiting) {
          // Hover gently and turn toward the player
          if (playerPos) this._turnToward(d, playerPos, 3.2, dt);
        } else if (d.pathTotalLen > 0 && d.pathDist < d.pathTotalLen) {
          d.pathDist = Math.min(d.pathTotalLen, d.pathDist + REPAIR.pathSpeed * dt);
          this._samplePath(d, d.pathDist, _v0, _v1);
          d.pos.copy(_v0);
          if (d.hasLookTarget) {
            this._turnToward(d, d.lookTarget, 4.0, dt);
          } else {
            _v2.copy(d.pos).add(_v1);
            this._turnToward(d, _v2, 5.0, dt);
          }
        } else if (d.hasLookTarget) {
          this._turnToward(d, d.lookTarget, 4.0, dt);
        }
      } else if (d.mode === 'moveTo') {
        d.weldFlashTimer = 0;
        d.carrySag = damp(d.carrySag, 0, 5, dt);
        d.armAngle = damp(d.armAngle, 0, 5, dt);

        _v0.copy(d.moveTarget).sub(d.pos);
        const rem = _v0.length();
        const step = d.moveSpeed * dt;
        if (rem <= step || rem < 1e-4) {
          d.pos.copy(d.moveTarget);
        } else {
          d.pos.addScaledVector(_v0, step / rem);
        }
        if (d.hasLookTarget) this._turnToward(d, d.lookTarget, 4.0, dt);
        else if (rem > 1e-3) this._turnToward(d, d.moveTarget, 4.5, dt);
      } else {
        // Active job behaviors: 'vines' | 'carry' | 'mend'
        if (d.job === 'vines') {
          d.weldFlashTimer = 0;
          d.carrySag = damp(d.carrySag, 0, 5, dt);
          // Hover 6-10 m from `at` (mean 8 m, oscillating gently within 6..10 m)
          const hoverDist = 8.0 + Math.sin(d.phase * 0.7) * 1.4;
          const orbitAng = d.phase * 0.28;
          _v0.set(
            d.at.x + Math.cos(orbitAng) * hoverDist,
            d.at.y + Math.sin(d.phase * 1.5) * 0.9,
            d.at.z + Math.sin(orbitAng) * hoverDist
          );
          d.pos.lerp(_v0, 1 - Math.exp(-3.0 * dt));
          this._turnToward(d, d.hasLookTarget ? d.lookTarget : d.at, 4.5, dt);

          // Swing right arm
          d.armAngle = Math.sin(d.phase * 7.5) * 0.55;

          // Emit falling leaf bits (reused pool)
          const emitInterval = this.pc ? 0.09 : 0.18;
          d.leafEmitTimer += dt;
          if (d.leafEmitTimer >= emitInterval) {
            d.leafEmitTimer -= emitInterval;
            this._emitLeaf(d);
          }
        } else if (d.job === 'carry') {
          d.weldFlashTimer = 0;
          d.armAngle = damp(d.armAngle, 0, 5, dt);
          // Fly between `at` and `to` at 40 m/s
          const goal = d.carryLeg === 0 ? d.to : d.at;
          _v0.copy(goal).sub(d.pos);
          const rem = _v0.length();
          const step = CARRY_SPEED * dt;
          if (rem <= step || rem < 0.5) {
            d.pos.copy(goal);
            d.carryLeg = d.carryLeg === 0 ? 1 : 0;
          } else {
            d.pos.addScaledVector(_v0, step / rem);
          }
          // Heavy sag oscillation
          d.carrySag = -0.35 + Math.sin(d.phase * 2.2) * 0.16;
          if (d.hasLookTarget) this._turnToward(d, d.lookTarget, 3.5, dt);
          else if (rem > 1e-3) this._turnToward(d, goal, 3.5, dt);
        } else {
          // 'mend': hover at `at`, short white-blue weld flashes every 0.3-1.2 s
          d.carrySag = damp(d.carrySag, 0, 5, dt);
          d.armAngle = damp(d.armAngle, 0, 5, dt);
          _v0.set(
            d.at.x + Math.cos(d.phase * 0.6) * 0.8,
            d.at.y + Math.sin(d.phase * 1.4) * 0.6,
            d.at.z + Math.sin(d.phase * 0.6) * 0.8
          );
          d.pos.lerp(_v0, 1 - Math.exp(-3.5 * dt));
          if (d.hasLookTarget) this._turnToward(d, d.lookTarget, 4.0, dt);

          if (d.weldFlashTimer > 0) {
            d.weldFlashTimer = Math.max(0, d.weldFlashTimer - dt);
          } else {
            d.weldCooldown -= dt;
            if (d.weldCooldown <= 0) {
              d.weldFlashTimer = WELD_DUR;
              d.weldCooldown = 0.3 + this._rand() * 0.9;
            }
          }
        }
      }
    }

    // Update leaf particles (zero allocation)
    const leafCount = n * this._leavesPerDrone;
    for (let i = 0; i < leafCount; i++) {
      const lf = this._leaves[i];
      if (!lf.active) {
        this._leafMesh.setMatrixAt(i, _zeroMat);
        continue;
      }
      lf.life -= dt;
      if (lf.life <= 0) {
        lf.active = false;
        this._leafMesh.setMatrixAt(i, _zeroMat);
        continue;
      }
      lf.pos.addScaledVector(lf.vel, dt);
      lf.pos.x += Math.sin(lf.life * 6.0) * 0.5 * dt;
      lf.rot.x += lf.spin.x * dt;
      lf.rot.y += lf.spin.y * dt;
      lf.rot.z += lf.spin.z * dt;
      const s = clamp(lf.life / lf.maxLife, 0.2, 1);
      _scale.set(s, s, s);
      _q0.setFromEuler(lf.rot);
      _m0.compose(lf.pos, _q0, _scale);
      this._leafMesh.setMatrixAt(i, _m0);
    }
    this._leafMesh.count = leafCount;
    if (leafCount > 0) this._leafMesh.instanceMatrix.needsUpdate = true;

    // Update orange hit-spark particles (zero allocation)
    const sparkCount = n * this._sparksPerDrone;
    for (let i = 0; i < sparkCount; i++) {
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
      sp.vel.y -= 12.0 * dt;
      sp.pos.addScaledVector(sp.vel, dt);
      const s = clamp(sp.life / sp.maxLife, 0.1, 1);
      _scale.set(s, s, s);
      _q0.identity();
      _m0.compose(sp.pos, _q0, _scale);
      this._sparkMesh.setMatrixAt(i, _m0);
    }
    this._sparkMesh.count = sparkCount;
    if (sparkCount > 0) this._sparkMesh.instanceMatrix.needsUpdate = true;

    this._syncVisuals();
  }

  _syncVisuals() {
    const n = this._drones.length;
    this._bodyMesh.count = n;
    this._armMesh.count = n;
    this._cargoMesh.count = n;

    for (let i = 0; i < REPAIR.maxActive; i++) {
      if (i >= n) {
        this._glowSprites[i].visible = false;
        this._weldSprites[i].visible = false;
        continue;
      }
      const d = this._drones[i];

      // Base orientation + carry heavy tilt + hit wobble (~10 deg)
      _q1.copy(d.quat);
      if (d.mode === 'job' && d.job === 'carry') {
        _e0.set(-0.14, 0, Math.sin(d.phase * 2.2) * 0.08);
        _q0.setFromEuler(_e0);
        _q1.multiply(_q0);
      }
      if (d.wobbleTimer > 0) {
        const decay = d.wobbleTimer / WOBBLE_LIFE;
        const ang = Math.sin(decay * Math.PI * 4) * WOBBLE_RAD * decay;
        _qWobble.setFromAxisAngle(d.wobbleAxis, ang);
        _q1.multiply(_qWobble);
      }

      // Render position (including subtle heavy sag for 'carry')
      _v0.copy(d.pos);
      if (d.carrySag !== 0) _v0.y += d.carrySag;

      _scale.set(1, 1, 1);
      _m0.compose(_v0, _q1, _scale);
      this._bodyMesh.setMatrixAt(i, _m0);

      // Right articulated arm
      _v1.set(RIGHT_ARM_OFFSET_X, RIGHT_ARM_OFFSET_Y, RIGHT_ARM_OFFSET_Z);
      _e0.set(d.armAngle, 0, 0);
      _qArm.setFromEuler(_e0);
      _m1.compose(_v1, _qArm, _scale);
      _m1.premultiply(_m0);
      this._armMesh.setMatrixAt(i, _m1);

      // Cargo box under body for 'carry' (only while doing carry job)
      if (d.job === 'carry' && d.mode === 'job') {
        _v1.set(0, -1.35, 0);
        _q0.identity();
        _m1.compose(_v1, _q0, _scale);
        _m1.premultiply(_m0);
        this._cargoMesh.setMatrixAt(i, _m1);
      } else {
        this._cargoMesh.setMatrixAt(i, _zeroMat);
      }

      // Green glow sprite on top sensor (visible from 3 km)
      const gSpr = this._glowSprites[i];
      if (d.lightLevel > 0.002) {
        _v1.set(0, 1.05, -0.75).applyQuaternion(_q1).add(_v0);
        gSpr.position.copy(_v1);
        // [緑の光 2026-12-15] 追う光（setGuide）は大きく、ゆっくり脈打つ
        const gk = d.guide ? 2.4 * (1 + 0.18 * Math.sin(performance.now() * 0.006)) : 1;
        gSpr.scale.setScalar(0.032 * gk * (0.45 + 0.55 * d.lightLevel));
        gSpr.material.opacity = d.lightLevel;
        gSpr.visible = true;
      } else {
        gSpr.visible = false;
      }

      // White-blue weld flash sprite for 'mend'
      const wSpr = this._weldSprites[i];
      if (d.weldFlashTimer > 0) {
        _v1.set(0.6, -0.1, -1.9).applyQuaternion(_q1).add(_v0);
        wSpr.position.copy(_v1);
        const f = clamp(d.weldFlashTimer / WELD_DUR, 0, 1);
        wSpr.scale.setScalar(2.4 + f * 2.2);
        wSpr.material.opacity = f;
        wSpr.visible = true;
      } else {
        wSpr.visible = false;
      }
    }

    if (n > 0) {
      this._bodyMesh.instanceMatrix.needsUpdate = true;
      this._armMesh.instanceMatrix.needsUpdate = true;
      this._cargoMesh.instanceMatrix.needsUpdate = true;
    }
  }

  setVisible(on) {
    this.group.visible = !!on;
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    if (this.scene && this.group) this.scene.remove(this.group);

    this._bodyGeom.dispose();
    this._armGeom.dispose();
    this._cargoGeom.dispose();
    this._wreckGeom.dispose();
    this._leafGeom.dispose();
    this._sparkGeom.dispose();

    this._bodyMat.dispose();
    this._cargoMat.dispose();
    this._wreckMat.dispose();
    this._leafMat.dispose();
    this._sparkMat.dispose();

    this._bodyMesh.dispose();
    this._armMesh.dispose();
    this._cargoMesh.dispose();
    this._leafMesh.dispose();
    this._sparkMesh.dispose();

    if (this._wreckMesh) {
      this._wreckMesh.dispose();
      this._wreckMesh = null;
    }
    if (this._greenGlowTex) this._greenGlowTex.dispose();
    if (this._kGlowTex) this._kGlowTex.dispose();   // [2026-12-16]
    this._disposed = true;
    if (this._weldGlowTex) this._weldGlowTex.dispose();
    for (let i = 0; i < this._glowSprites.length; i++) this._glowSprites[i].material.dispose();
    for (let i = 0; i < this._weldSprites.length; i++) this._weldSprites[i].material.dispose();

    this._drones.length = 0;
    this._byId.clear();
    this._list.length = 0;
  }
}
