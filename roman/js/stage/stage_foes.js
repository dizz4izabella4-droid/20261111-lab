// Stage-owned hostiles (SwarmGroup, GunPod, Turret) and instanced red bolts (G14).
// World style: boxes, iron grey #4A4F57, rusted red #7E2B22, brass #A88F4C, red eyes/lamps.
// Imports HOSTILE numbers from ../hostiles.js without modifying it. Zero per-frame allocations.

import { HOSTILE } from '../hostiles.js';
import { applyStageFog } from './stage_fog.js';

const COL_IRON = 0x4A4F57;
const COL_RUST = 0x7E2B22;
const COL_BRASS = 0xA88F4C;
const COL_EYE = 0xFF2818;

const ZERO_SCALE = { x: 0, y: 0, z: 0 };

/**
 * Merge an array of axis-aligned box specs [{ w, h, d, x, y, z, color }] into one BufferGeometry with vertex colors.
 */
function mergeBoxSpecs(THREE, specs) {
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const posAttr = unit.attributes.position;
  const nrmAttr = unit.attributes.normal;
  const idxAttr = unit.index;
  const vCount = posAttr.count;
  const iCount = idxAttr.count;

  const positions = new Float32Array(specs.length * vCount * 3);
  const normals = new Float32Array(specs.length * vCount * 3);
  const colors = new Float32Array(specs.length * vCount * 3);
  const indices = new Uint16Array(specs.length * iCount);
  const col = new THREE.Color();

  for (let s = 0; s < specs.length; s++) {
    const sp = specs[s];
    col.setHex(sp.color);
    const vOff = s * vCount;
    for (let i = 0; i < vCount; i++) {
      const o = (vOff + i) * 3;
      positions[o] = posAttr.getX(i) * sp.w + (sp.x || 0);
      positions[o + 1] = posAttr.getY(i) * sp.h + (sp.y || 0);
      positions[o + 2] = posAttr.getZ(i) * sp.d + (sp.z || 0);
      normals[o] = nrmAttr.getX(i);
      normals[o + 1] = nrmAttr.getY(i);
      normals[o + 2] = nrmAttr.getZ(i);
      colors[o] = col.r;
      colors[o + 1] = col.g;
      colors[o + 2] = col.b;
    }
    const iOff = s * iCount;
    for (let i = 0; i < iCount; i++) {
      indices[iOff + i] = idxAttr.getX(i) + vOff;
    }
  }
  unit.dispose();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
}

/**
 * Ray vs AABB test (stage-local) for line-of-sight checks against stage boxes.
 */
function rayBlocked(ox, oy, oz, dx, dy, dz, maxDist, boxes) {
  if (!boxes || boxes.length === 0) return false;
  for (let k = 0; k < boxes.length; k++) {
    const b = boxes[k];
    let t0 = 0;
    let t1 = maxDist;
    // X
    if (Math.abs(dx) < 1e-8) {
      if (ox < b[0] || ox > b[3]) continue;
    } else {
      let a = (b[0] - ox) / dx;
      let c = (b[3] - ox) / dx;
      if (a > c) { const tmp = a; a = c; c = tmp; }
      if (a > t0) t0 = a;
      if (c < t1) t1 = c;
      if (t0 > t1) continue;
    }
    // Y
    if (Math.abs(dy) < 1e-8) {
      if (oy < b[1] || oy > b[4]) continue;
    } else {
      let a = (b[1] - oy) / dy;
      let c = (b[4] - oy) / dy;
      if (a > c) { const tmp = a; a = c; c = tmp; }
      if (a > t0) t0 = a;
      if (c < t1) t1 = c;
      if (t0 > t1) continue;
    }
    // Z
    if (Math.abs(dz) < 1e-8) {
      if (oz < b[2] || oz > b[5]) continue;
    } else {
      let a = (b[2] - oz) / dz;
      let c = (b[5] - oz) / dz;
      if (a > c) { const tmp = a; a = c; c = tmp; }
      if (a > t0) t0 = a;
      if (c < t1) t1 = c;
      if (t0 > t1) continue;
    }
    if (t0 >= 0 && t0 < maxDist) return true;
  }
  return false;
}

/**
 * Shared instanced red bolt pool (PC 200, phone 80). One draw call.
 */
export class BoltPool {
  constructor(THREE, o = {}) {
    this.THREE = THREE;
    const pc = o.pc !== false;
    this.max = o.max ?? (pc ? 200 : 80);
    this.count = 0;
    this.pos = new Float32Array(this.max * 3);
    this.vel = new Float32Array(this.max * 3);
    this.life = new Float32Array(this.max);
    this.dmg = new Float32Array(this.max);

    this._geo = new THREE.BoxGeometry(1.2, 1.2, 14);
    this._mat = new THREE.MeshBasicMaterial({ color: 0xFF3322, fog: false });
    this.mesh = new THREE.InstancedMesh(this._geo, this._mat, this.max);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;

    this._m4 = new THREE.Matrix4();
    this._p = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    this._s = new THREE.Vector3(1, 1, 1);
    this._dir = new THREE.Vector3();
    this._fwd = new THREE.Vector3(0, 0, 1);
  }

  fire(px, py, pz, vx, vy, vz, dmg = HOSTILE.warden.bolt, life = HOSTILE.warden.boltLife) {
    if (this.count >= this.max) return false;
    const i = this.count++;
    const i3 = i * 3;
    this.pos[i3] = px; this.pos[i3 + 1] = py; this.pos[i3 + 2] = pz;
    this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
    this.life[i] = life;
    this.dmg[i] = dmg;
    return true;
  }

  update(dt, playerLocalPos, boxes, onHitPlayer) {
    if (dt <= 0) return;
    const hitR = (HOSTILE.warden.hitR || 6) + 8;
    const hitR2 = hitR * hitR;
    let i = 0;
    while (i < this.count) {
      this.life[i] -= dt;
      const i3 = i * 3;
      const vx = this.vel[i3], vy = this.vel[i3 + 1], vz = this.vel[i3 + 2];
      const ox = this.pos[i3], oy = this.pos[i3 + 1], oz = this.pos[i3 + 2];
      const spd = Math.hypot(vx, vy, vz) || 1;
      const step = spd * dt;
      const nx = ox + vx * dt;
      const ny = oy + vy * dt;
      const nz = oz + vz * dt;

      let kill = this.life[i] <= 0;
      if (!kill && playerLocalPos) {
        const dx = nx - playerLocalPos.x;
        const dy = ny - playerLocalPos.y;
        const dz = nz - playerLocalPos.z;
        if (dx * dx + dy * dy + dz * dz < hitR2) {
          this._p.set(nx, ny, nz);
          if (onHitPlayer) onHitPlayer(this.dmg[i], this._p, 'bolt');
          kill = true;
        }
      }
      if (!kill && boxes && boxes.length > 0) {
        if (rayBlocked(ox, oy, oz, vx / spd, vy / spd, vz / spd, step, boxes)) {
          kill = true;
        }
      }

      if (kill) {
        const last = --this.count;
        if (i < last) {
          const l3 = last * 3;
          this.pos[i3] = this.pos[l3]; this.pos[i3 + 1] = this.pos[l3 + 1]; this.pos[i3 + 2] = this.pos[l3 + 2];
          this.vel[i3] = this.vel[l3]; this.vel[i3 + 1] = this.vel[l3 + 1]; this.vel[i3 + 2] = this.vel[l3 + 2];
          this.life[i] = this.life[last];
          this.dmg[i] = this.dmg[last];
        }
        continue;
      }

      this.pos[i3] = nx; this.pos[i3 + 1] = ny; this.pos[i3 + 2] = nz;
      this._p.set(nx, ny, nz);
      this._dir.set(vx / spd, vy / spd, vz / spd);
      this._q.setFromUnitVectors(this._fwd, this._dir);
      this._m4.compose(this._p, this._q, this._s);
      this.mesh.setMatrixAt(i, this._m4);
      i++;
    }
    this.mesh.count = this.count;
    if (this.count > 0) this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this._geo.dispose();
    this._mat.dispose();
  }
}

/**
 * SwarmGroup: fast box drones seeking the player with lateral sine wobble and 25 m separation.
 * Uses HOSTILE.swarm numbers (r 5, hp 1, speed 380).
 */
export class SwarmGroup {
  constructor(THREE, o = {}) {
    this.THREE = THREE;
    this.base = o.base || new THREE.Vector3();
    const count = Math.max(1, o.count ?? 6);
    const center = o.center || new THREE.Vector3(0, 120, -400);
    const spread = o.spread ?? 60;

    this._bodyGeo = mergeBoxSpecs(THREE, [
      { w: 5.5, h: 2.2, d: 7.5, x: 0, y: 0, z: 0, color: COL_IRON },
      { w: 9.0, h: 0.9, d: 3.0, x: 0, y: 0, z: 1.0, color: COL_RUST },
      { w: 2.4, h: 1.6, d: 2.0, x: 0, y: 0.9, z: -1.5, color: COL_BRASS },
    ]);
    this._eyeGeo = new THREE.BoxGeometry(2.2, 0.8, 0.8);
    this._eyeGeo.translate(0, 0.2, -3.9);

    this._bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.35 });
    if (o.fogU) applyStageFog(this._bodyMat, o.fogU);
    this._eyeMat = new THREE.MeshBasicMaterial({ color: COL_EYE, fog: false });

    this.bodyMesh = new THREE.InstancedMesh(this._bodyGeo, this._bodyMat, count);
    this.eyeMesh = new THREE.InstancedMesh(this._eyeGeo, this._eyeMat, count);
    this.bodyMesh.frustumCulled = false;
    this.eyeMesh.frustumCulled = false;
    this.bodyMesh.castShadow = !!o.pc;
    this.bodyMesh.receiveShadow = true;

    this.group = new THREE.Group();
    this.group.add(this.bodyMesh, this.eyeMesh);

    this.units = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const lx = center.x + Math.cos(a) * spread;
      const ly = center.y + ((i % 3) - 1) * 18;
      const lz = center.z + Math.sin(a) * spread;
      const localPos = new THREE.Vector3(lx, ly, lz);
      const pos = localPos.clone().add(this.base);
      this.units.push({
        pos,
        localPos,
        vel: new THREE.Vector3(),
        r: HOSTILE.swarm.r,
        hp: HOSTILE.swarm.hp,
        maxHp: HOSTILE.swarm.hp,
        alive: true,
        stage: true,
        rin: true,
        kind: 'swarm',
        phase: i * 1.37,
        ramCd: 0,
      });
    }

    this._m4 = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._s = new THREE.Vector3(1, 1, 1);
    this._zero = new THREE.Vector3(0, 0, 0);
    this._dir = new THREE.Vector3();
    this._side = new THREE.Vector3();
    this._fwd = new THREE.Vector3(0, 0, -1);
    this._up = new THREE.Vector3(0, 1, 0);
    this._t = 0;
    this._syncMatrices();
  }

  get aliveCount() {
    let n = 0;
    for (let i = 0; i < this.units.length; i++) if (this.units[i].alive) n++;
    return n;
  }

  _syncMatrices() {
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (!u.alive) {
        this._m4.compose(u.localPos, this._q, this._zero);
      } else {
        const vl = u.vel.length();
        if (vl > 1) {
          this._dir.copy(u.vel).divideScalar(vl);
          this._q.setFromUnitVectors(this._fwd, this._dir);
        }
        this._m4.compose(u.localPos, this._q, this._s);
      }
      this.bodyMesh.setMatrixAt(i, this._m4);
      this.eyeMesh.setMatrixAt(i, this._m4);
    }
    this.bodyMesh.instanceMatrix.needsUpdate = true;
    this.eyeMesh.instanceMatrix.needsUpdate = true;
  }

  update(dt, playerLocalPos, onHitPlayer) {
    if (dt <= 0) return;
    this._t += dt;
    const speed = HOSTILE.swarm.speed;
    const sight = HOSTILE.swarm.sight;
    const sepR = 25;
    const sepR2 = sepR * sepR;
    const units = this.units;

    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.alive) continue;
      if (u.ramCd > 0) u.ramCd -= dt;

      let gx = 0, gy = 0, gz = 0;
      if (playerLocalPos) {
        const dx = playerLocalPos.x - u.localPos.x;
        const dy = playerLocalPos.y - u.localPos.y;
        const dz = playerLocalPos.z - u.localPos.z;
        const d = Math.hypot(dx, dy, dz) || 1;
        if (d < sight) {
          const inv = 1 / d;
          this._dir.set(dx * inv, dy * inv, dz * inv);
          this._side.crossVectors(this._dir, this._up);
          if (this._side.lengthSq() < 1e-4) this._side.set(1, 0, 0);
          else this._side.normalize();
          const wob = Math.sin(this._t * 2.6 + u.phase) * 0.35;
          gx = (this._dir.x + this._side.x * wob) * speed;
          gy = (this._dir.y + Math.cos(this._t * 1.9 + u.phase) * 0.18) * speed;
          gz = (this._dir.z + this._side.z * wob) * speed;

          if (d < u.r + 12 && u.ramCd <= 0) {
            u.ramCd = 1.2;
            if (onHitPlayer) onHitPlayer(HOSTILE.swarm.ram, u.localPos, 'ram');
          }
        }
      }

      // 25 m separation from peers
      for (let j = 0; j < units.length; j++) {
        if (i === j || !units[j].alive) continue;
        const sx = u.localPos.x - units[j].localPos.x;
        const sy = u.localPos.y - units[j].localPos.y;
        const sz = u.localPos.z - units[j].localPos.z;
        const d2 = sx * sx + sy * sy + sz * sz;
        if (d2 > 0.01 && d2 < sepR2) {
          const push = (1 - Math.sqrt(d2) / sepR) * 180;
          const inv = 1 / Math.sqrt(d2);
          gx += sx * inv * push;
          gy += sy * inv * push;
          gz += sz * inv * push;
        }
      }

      const blend = 1 - Math.exp(-HOSTILE.swarm.turn * dt);
      u.vel.x += (gx - u.vel.x) * blend;
      u.vel.y += (gy - u.vel.y) * blend;
      u.vel.z += (gz - u.vel.z) * blend;
      u.localPos.addScaledVector(u.vel, dt);
      u.pos.copy(u.localPos).add(this.base);
    }

    this._syncMatrices();
  }

  kill(u) {
    if (!u || !u.alive) return false;
    u.alive = false;
    u.hp = 0;
    this._syncMatrices();
    return true;
  }

  dispose() {
    this._bodyGeo.dispose();
    this._eyeGeo.dispose();
    this._bodyMat.dispose();
    this._eyeMat.dispose();
  }
}

/**
 * Shared base for instanced GunPod (hp 20, fireEvery 2.0) and Turret (hp 40, fireEvery 1.6).
 */
class EmplacementGroup {
  constructor(THREE, o, cfg) {
    this.THREE = THREE;
    this.base = o.base || new THREE.Vector3();
    this.cfg = cfg;
    const positions = o.positions || [];
    const count = Math.max(1, positions.length);

    this._bodyGeo = mergeBoxSpecs(THREE, cfg.bodySpecs);
    this._eyeGeo = mergeBoxSpecs(THREE, cfg.eyeSpecs);
    this._bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.35 });
    if (o.fogU) applyStageFog(this._bodyMat, o.fogU);
    this._eyeMat = new THREE.MeshBasicMaterial({ color: COL_EYE, fog: false });

    this.bodyMesh = new THREE.InstancedMesh(this._bodyGeo, this._bodyMat, count);
    this.eyeMesh = new THREE.InstancedMesh(this._eyeGeo, this._eyeMat, count);
    this.bodyMesh.frustumCulled = false;
    this.eyeMesh.frustumCulled = false;
    this.bodyMesh.castShadow = !!o.pc;
    this.bodyMesh.receiveShadow = true;

    this.group = new THREE.Group();
    this.group.add(this.bodyMesh, this.eyeMesh);

    this.units = [];
    for (let i = 0; i < positions.length; i++) {
      const p = positions[i];
      const lx = Array.isArray(p) ? p[0] : p.x;
      const ly = Array.isArray(p) ? p[1] : p.y;
      const lz = Array.isArray(p) ? p[2] : p.z;
      const localPos = new THREE.Vector3(lx, ly, lz);
      this.units.push({
        pos: localPos.clone().add(this.base),
        localPos,
        r: cfg.r,
        hp: cfg.hp,
        maxHp: cfg.hp,
        alive: true,
        stage: true,
        rin: true,
        kind: cfg.kind,
        cd: cfg.fireEvery * (0.3 + (i % 5) * 0.15),
        yaw: 0,
      });
    }

    this._m4 = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._s = new THREE.Vector3(1, 1, 1);
    this._zero = new THREE.Vector3(0, 0, 0);
    this._up = new THREE.Vector3(0, 1, 0);
    this._syncMatrices();
  }

  get aliveCount() {
    let n = 0;
    for (let i = 0; i < this.units.length; i++) if (this.units[i].alive) n++;
    return n;
  }

  shiftAll(dx, dy, dz) {
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      u.localPos.x += dx;
      u.localPos.y += dy;
      u.localPos.z += dz;
      u.pos.copy(u.localPos).add(this.base);
    }
    this._syncMatrices();
  }

  _syncMatrices() {
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (!u.alive) {
        this._m4.compose(u.localPos, this._q, this._zero);
      } else {
        this._q.setFromAxisAngle(this._up, u.yaw);
        this._m4.compose(u.localPos, this._q, this._s);
      }
      this.bodyMesh.setMatrixAt(i, this._m4);
      this.eyeMesh.setMatrixAt(i, this._m4);
    }
    this.bodyMesh.count = this.units.length;
    this.eyeMesh.count = this.units.length;
    if (this.units.length > 0) {
      this.bodyMesh.instanceMatrix.needsUpdate = true;
      this.eyeMesh.instanceMatrix.needsUpdate = true;
    }
  }

  update(dt, playerLocalPos, playerVel, bolts, boxes) {
    if (dt <= 0) return;
    const range = 1500;
    const range2 = range * range;
    const boltSpd = HOSTILE.warden.boltSpeed || 520;
    const leadT = 0.3;
    let moved = false;

    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (!u.alive) continue;
      u.pos.copy(u.localPos).add(this.base);
      if (u.cd > 0) u.cd -= dt;
      if (!playerLocalPos) continue;

      const ax = playerLocalPos.x + (playerVel ? playerVel.x * leadT : 0);
      const ay = playerLocalPos.y + (playerVel ? playerVel.y * leadT : 0);
      const az = playerLocalPos.z + (playerVel ? playerVel.z * leadT : 0);
      const dx = ax - u.localPos.x;
      const dy = ay - u.localPos.y;
      const dz = az - u.localPos.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > range2 || d2 < 4) continue;

      u.yaw = Math.atan2(dx, dz);
      moved = true;

      if (u.cd <= 0 && bolts) {
        const d = Math.sqrt(d2);
        const inv = 1 / d;
        const ndx = dx * inv, ndy = dy * inv, ndz = dz * inv;
        const ox = u.localPos.x + ndx * (u.r + 2);
        const oy = u.localPos.y + 4 + ndy * (u.r + 2);
        const oz = u.localPos.z + ndz * (u.r + 2);
        if (!rayBlocked(ox, oy, oz, ndx, ndy, ndz, Math.max(0, d - u.r - 4), boxes)) {
          bolts.fire(ox, oy, oz, ndx * boltSpd, ndy * boltSpd, ndz * boltSpd, HOSTILE.warden.bolt, HOSTILE.warden.boltLife);
          u.cd = this.cfg.fireEvery;
        }
      }
    }
    if (moved) this._syncMatrices();
  }

  kill(u) {
    if (!u || !u.alive) return false;
    u.alive = false;
    u.hp = 0;
    this._syncMatrices();
    return true;
  }

  dispose() {
    this._bodyGeo.dispose();
    this._eyeGeo.dispose();
    this._bodyMat.dispose();
    this._eyeMat.dispose();
  }
}

export class GunPod extends EmplacementGroup {
  constructor(THREE, o = {}) {
    super(THREE, o, {
      kind: 'gunpod',
      r: 12,
      hp: 20,
      fireEvery: 2.0,
      bodySpecs: [
        { w: 12, h: 8, d: 12, x: 0, y: 4, z: 0, color: COL_IRON },
        { w: 14, h: 2.5, d: 14, x: 0, y: 1.25, z: 0, color: COL_RUST },
        { w: 3, h: 3, d: 9, x: 0, y: 6.5, z: 5.5, color: COL_BRASS },
      ],
      eyeSpecs: [
        { w: 4.5, h: 1.6, d: 1.0, x: 0, y: 6.5, z: 6.2, color: COL_EYE },
      ],
    });
  }
}

export class Turret extends EmplacementGroup {
  constructor(THREE, o = {}) {
    super(THREE, o, {
      kind: 'turret',
      r: 14,
      hp: 40,
      fireEvery: HOSTILE.warden.fireEvery || 1.6,
      bodySpecs: [
        { w: 16, h: 9, d: 16, x: 0, y: 4.5, z: 0, color: COL_IRON },
        { w: 18, h: 3.0, d: 18, x: 0, y: 1.5, z: 0, color: COL_RUST },
        { w: 2.6, h: 2.6, d: 13, x: -3.2, y: 7.5, z: 7.0, color: COL_BRASS },
        { w: 2.6, h: 2.6, d: 13, x: 3.2, y: 7.5, z: 7.0, color: COL_BRASS },
      ],
      eyeSpecs: [
        { w: 6.0, h: 1.8, d: 1.2, x: 0, y: 8.2, z: 8.2, color: COL_EYE },
      ],
    });
  }
}
