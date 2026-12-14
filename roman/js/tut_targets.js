// Practice targets for the rebuilt tutorial (TASK G41).
// Visuals mirror targets.js (icosahedron core + two orthogonal torus rings) in a
// distinct practice cyan/teal colour, using one InstancedMesh per part type
// (3 draw calls on PC/mid, 2 draw calls on low/min; zero extra textures).
import * as THREE from 'three';
import { loadQuality } from './quality.js';

export const TUT_TARGET_R = 9;
const MAX_TARGETS = 32;

const coreGeo = new THREE.IcosahedronGeometry(4.5, 0);
const ringGeo = new THREE.TorusGeometry(8, 0.55, 6, 32);

const coreMat = new THREE.MeshStandardMaterial({
  color: 0x0d2b33,
  emissive: new THREE.Color(0.35, 2.4, 3.0),
  roughness: 0.35,
  metalness: 0.3,
});
const ringMat = new THREE.MeshBasicMaterial({
  color: new THREE.Color(0.3, 2.1, 2.7),
});

const _up = new THREE.Vector3(0, 1, 0);
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up2 = new THREE.Vector3();
const _mat = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _quat2 = new THREE.Quaternion();
const _q90 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

function emptyCounts() {
  return {
    total: 0,
    alive: 0,
    dead: 0,
    by: { msl: 0, lz: 0, lzThick: 0, ndl: 0, orb: 0, blade: 0, other: 0 },
  };
}

function qualityLevelOf(quality) {
  if (typeof quality === 'string') return quality;
  if (quality && typeof quality.level === 'string') return quality.level;
  try {
    if (typeof location !== 'undefined') return loadQuality();
  } catch (e) { /* headless fallback */ }
  return 'high';
}

export class TutTargets {
  constructor(scene, quality) {
    this.scene = scene;
    this.quality = quality;
    this.list = [];
    this.group = new THREE.Group();
    if (scene && scene.add) scene.add(this.group);
    this.counts = emptyCounts();
    this.resolveBy = null;

    this._coreMesh = null;
    this._ring1Mesh = null;
    this._ring2Mesh = null;
  }

  _useSecondRing() {
    const lv = qualityLevelOf(this.quality);
    return lv !== 'low' && lv !== 'min';
  }

  _ensureMeshes() {
    if (!this._coreMesh) {
      this._coreMesh = new THREE.InstancedMesh(coreGeo, coreMat, MAX_TARGETS);
      this._coreMesh.frustumCulled = false;
      this._ring1Mesh = new THREE.InstancedMesh(ringGeo, ringMat, MAX_TARGETS);
      this._ring1Mesh.frustumCulled = false;
      this._ring2Mesh = new THREE.InstancedMesh(ringGeo, ringMat, MAX_TARGETS);
      this._ring2Mesh.frustumCulled = false;
    }
    if (!this._coreMesh.parent) this.group.add(this._coreMesh);
    if (!this._ring1Mesh.parent) this.group.add(this._ring1Mesh);
    if (this._useSecondRing()) {
      if (!this._ring2Mesh.parent) this.group.add(this._ring2Mesh);
    } else if (this._ring2Mesh.parent) {
      this.group.remove(this._ring2Mesh);
    }
  }

  clear() {
    this.list.length = 0;
    this.counts = emptyCounts();
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[this.group.children.length - 1]);
    }
    if (this._coreMesh) this._coreMesh.count = 0;
    if (this._ring1Mesh) this._ring1Mesh.count = 0;
    if (this._ring2Mesh) this._ring2Mesh.count = 0;
  }

  _addTarget(pos, kind, r, hp, extra = null) {
    const idx = this.list.length;
    if (idx >= MAX_TARGETS) return null;
    const t = {
      pos: pos.clone(),
      r,
      alive: true,
      tut: true,
      kind,
      _idx: idx,
      _spin: 0.7 + (idx % 5) * 0.16,
      _ry: (idx * 0.9) % (Math.PI * 2),
      _rx: (idx * 0.4) % (Math.PI * 2),
      _scale: r / TUT_TARGET_R,
    };
    if (hp !== undefined && hp !== null) t.hp = hp;
    if (extra) Object.assign(t, extra);
    this.list.push(t);
    this.counts.total += 1;
    this.counts.alive += 1;
    return t;
  }

  /**
   * Spawn practice targets in front of origin along fwd.
   * kind: 'static' | 'swarm' | 'orbit' | 'tough'
   */
  spawn(kind, origin, fwd, opts = {}) {
    this._ensureMeshes();
    _fwd.copy(fwd).normalize();
    _right.crossVectors(_fwd, _up);
    if (_right.lengthSq() < 1e-6) _right.set(1, 0, 0);
    _right.normalize();
    _up2.crossVectors(_right, _fwd).normalize();

    const p = new THREE.Vector3();

    if (kind === 'static') {
      const count = opts.count ?? 1;
      const layout = opts.layout || 'cone';
      const r = opts.r ?? TUT_TARGET_R;
      const hp = opts.hp;

      if (layout === 'line') {
        const d0 = opts.minDist ?? 500;
        const d1 = opts.maxDist ?? 900;
        for (let i = 0; i < count; i++) {
          const u = count > 1 ? i / (count - 1) : 0.5;
          const d = d0 + (d1 - d0) * u;
          p.copy(origin).addScaledVector(_fwd, d);
          this._addTarget(p, 'static', r, hp);
        }
      } else if (layout === 'cluster') {
        const d = opts.dist ?? 900;
        const rad = opts.radius ?? 32;
        for (let i = 0; i < count; i++) {
          const ring = i === 0 ? 0 : rad;
          const a = (i / Math.max(1, count - 1)) * Math.PI * 2;
          const dz = ((i % 3) - 1) * 16;
          p.copy(origin)
            .addScaledVector(_fwd, d + dz)
            .addScaledVector(_right, Math.cos(a) * ring)
            .addScaledVector(_up2, Math.sin(a) * ring * 0.8);
          this._addTarget(p, 'static', r, hp);
        }
      } else {
        // 'cone': evenly distributed inside the forward lock cone (< 25 deg half-angle)
        const d0 = opts.minDist ?? 700;
        const d1 = opts.maxDist ?? 1300;
        const maxTan = Math.tan(((opts.coneDeg ?? 22) * Math.PI) / 180);
        for (let i = 0; i < count; i++) {
          const u = count > 1 ? i / (count - 1) : 0.5;
          const d = d0 + (d1 - d0) * u;
          const a = i * 2.399963 + 0.35; // golden angle for clean spread
          const frac = count === 1 ? 0 : 0.35 + 0.55 * ((i % 4) / 3);
          const off = d * maxTan * frac;
          p.copy(origin)
            .addScaledVector(_fwd, d)
            .addScaledVector(_right, Math.cos(a) * off)
            .addScaledVector(_up2, Math.sin(a) * off * 0.72);
          this._addTarget(p, 'static', r, hp);
        }
      }
    } else if (kind === 'swarm') {
      const count = opts.count ?? 10;
      const d0 = opts.minDist ?? 250;
      const d1 = opts.maxDist ?? 450;
      const r = opts.r ?? 6;
      const hp = opts.hp ?? 1;
      for (let i = 0; i < count; i++) {
        const u = count > 1 ? i / (count - 1) : 0.5;
        const d = d0 + (d1 - d0) * u;
        const a = i * 2.399963 + 0.7;
        const rad = 28 + (i % 4) * 20;
        p.copy(origin)
          .addScaledVector(_fwd, d)
          .addScaledVector(_right, Math.cos(a) * rad)
          .addScaledVector(_up2, Math.sin(a) * rad * 0.7);
        const vx = Math.cos(a * 1.7) * 7.5;
        const vy = Math.sin(a * 1.3) * 5.5;
        const vz = Math.cos(a * 0.9) * 4.0;
        const vel = new THREE.Vector3()
          .addScaledVector(_right, vx)
          .addScaledVector(_up2, vy)
          .addScaledVector(_fwd, vz);
        this._addTarget(p, 'swarm', r, hp, {
          vel,
          _anchor: p.clone(),
          _driftMax: 36,
        });
      }
    } else if (kind === 'orbit') {
      const count = opts.count ?? 3;
      const dist = opts.dist ?? 800;
      const orbitR = opts.orbitR ?? 120;
      const speed = opts.speed ?? 60;
      const r = opts.r ?? TUT_TARGET_R;
      const hp = opts.hp;
      const center = origin.clone().addScaledVector(_fwd, dist);
      const axisR = _right.clone();
      const axisU = _up2.clone();
      const omega = orbitR > 0 ? speed / orbitR : 0;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2;
        p.copy(center)
          .addScaledVector(axisR, Math.cos(ang) * orbitR)
          .addScaledVector(axisU, Math.sin(ang) * orbitR);
        const vel = new THREE.Vector3()
          .addScaledVector(axisR, -Math.sin(ang) * speed)
          .addScaledVector(axisU, Math.cos(ang) * speed);
        this._addTarget(p, 'orbit', r, hp, {
          vel,
          _center: center,
          _axisR: axisR,
          _axisU: axisU,
          _orbitR: orbitR,
          _omega: omega,
          _ang: ang,
          _speed: speed,
        });
      }
    } else if (kind === 'tough') {
      const count = opts.count ?? 1;
      const dist = opts.dist ?? 180;
      const r = opts.r ?? TUT_TARGET_R;
      const hp = opts.hp ?? 20;
      for (let i = 0; i < count; i++) {
        const off = count > 1 ? (i - (count - 1) * 0.5) * 40 : 0;
        p.copy(origin)
          .addScaledVector(_fwd, dist)
          .addScaledVector(_right, off);
        this._addTarget(p, 'tough', r, hp);
      }
    }

    this._syncInstances();
    return this.list.length;
  }

  kill(t, by) {
    if (!t || !t.alive) return;
    t.alive = false;
    const cause = by || (this.resolveBy ? this.resolveBy(t) : 'other') || 'other';
    t.by = cause;
    this.counts.alive = Math.max(0, this.counts.alive - 1);
    this.counts.dead += 1;
    if (this.counts.by[cause] !== undefined) this.counts.by[cause] += 1;
    else this.counts.by.other += 1;

    if (this._coreMesh && t._idx !== undefined) {
      this._coreMesh.setMatrixAt(t._idx, _zeroMat);
      this._ring1Mesh.setMatrixAt(t._idx, _zeroMat);
      if (this._ring2Mesh) this._ring2Mesh.setMatrixAt(t._idx, _zeroMat);
      this._coreMesh.instanceMatrix.needsUpdate = true;
      this._ring1Mesh.instanceMatrix.needsUpdate = true;
      if (this._ring2Mesh) this._ring2Mesh.instanceMatrix.needsUpdate = true;
    }
  }

  _syncInstances() {
    if (!this._coreMesh) return;
    const n = this.list.length;
    const use2 = this._useSecondRing();
    this._coreMesh.count = n;
    this._ring1Mesh.count = n;
    if (this._ring2Mesh) this._ring2Mesh.count = use2 ? n : 0;

    for (let i = 0; i < n; i++) {
      const t = this.list[i];
      if (!t.alive) {
        this._coreMesh.setMatrixAt(i, _zeroMat);
        this._ring1Mesh.setMatrixAt(i, _zeroMat);
        if (use2) this._ring2Mesh.setMatrixAt(i, _zeroMat);
        continue;
      }
      _euler.set(t._rx, t._ry, 0);
      _quat.setFromEuler(_euler);
      _scale.setScalar(t._scale);
      _mat.compose(t.pos, _quat, _scale);
      this._coreMesh.setMatrixAt(i, _mat);
      this._ring1Mesh.setMatrixAt(i, _mat);
      if (use2) {
        _quat2.copy(_quat).multiply(_q90);
        _mat.compose(t.pos, _quat2, _scale);
        this._ring2Mesh.setMatrixAt(i, _mat);
      }
    }
    this._coreMesh.instanceMatrix.needsUpdate = true;
    this._ring1Mesh.instanceMatrix.needsUpdate = true;
    if (use2) this._ring2Mesh.instanceMatrix.needsUpdate = true;
  }

  update(dt) {
    const n = this.list.length;
    if (n === 0 || dt <= 0) return;
    for (let i = 0; i < n; i++) {
      const t = this.list[i];
      if (!t.alive) continue;
      t._ry += dt * t._spin;
      t._rx += dt * t._spin * 0.4;
      if (t.kind === 'swarm' && t.vel) {
        t.pos.addScaledVector(t.vel, dt);
        if (t._anchor) {
          const dx = t.pos.x - t._anchor.x;
          const dy = t.pos.y - t._anchor.y;
          const dz = t.pos.z - t._anchor.z;
          const max2 = t._driftMax * t._driftMax;
          if (dx * dx + dy * dy + dz * dz > max2) {
            t.vel.negate();
            t.pos.addScaledVector(t.vel, dt * 2);
          }
        }
      } else if (t.kind === 'orbit') {
        t._ang += t._omega * dt;
        const c = Math.cos(t._ang);
        const s = Math.sin(t._ang);
        const r = t._orbitR;
        t.pos.x = t._center.x + t._axisR.x * c * r + t._axisU.x * s * r;
        t.pos.y = t._center.y + t._axisR.y * c * r + t._axisU.y * s * r;
        t.pos.z = t._center.z + t._axisR.z * c * r + t._axisU.z * s * r;
        if (t.vel) {
          t.vel.x = (-t._axisR.x * s + t._axisU.x * c) * t._speed;
          t.vel.y = (-t._axisR.y * s + t._axisU.y * c) * t._speed;
          t.vel.z = (-t._axisR.z * s + t._axisU.z * c) * t._speed;
        }
      }
    }
    this._syncInstances();
  }
}
