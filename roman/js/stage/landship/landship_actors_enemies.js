// Landship enemy humanoid squad pool and ray-box intersection helper.
// Layer 3 (actors): imports only config and stage kit.

import { applyStageFog } from '../stage_fog.js';
import { CONFIG } from './landship_config.js';

const E = CONFIG.actors.enemy;
const BEAM = CONFIG.actors.beam;

/**
 * Exact ray vs AABB slab intersection. Returns entry t >= 0 (<= maxL) or -1 on miss.
 */
export function rayBoxT(ox, oy, oz, dx, dy, dz, maxL, b, pad = 0) {
  let t0 = 0;
  let t1 = maxL;
  const x0 = b[0] - pad, y0 = b[1] - pad, z0 = b[2] - pad;
  const x1 = b[3] + pad, y1 = b[4] + pad, z1 = b[5] + pad;

  if (Math.abs(dx) < BEAM.eps) {
    if (ox < x0 || ox > x1) return -1;
  } else {
    let a = (x0 - ox) / dx;
    let c = (x1 - ox) / dx;
    if (a > c) { const tmp = a; a = c; c = tmp; }
    if (a > t0) t0 = a;
    if (c < t1) t1 = c;
    if (t0 > t1) return -1;
  }

  if (Math.abs(dy) < BEAM.eps) {
    if (oy < y0 || oy > y1) return -1;
  } else {
    let a = (y0 - oy) / dy;
    let c = (y1 - oy) / dy;
    if (a > c) { const tmp = a; a = c; c = tmp; }
    if (a > t0) t0 = a;
    if (c < t1) t1 = c;
    if (t0 > t1) return -1;
  }

  if (Math.abs(dz) < BEAM.eps) {
    if (oz < z0 || oz > z1) return -1;
  } else {
    let a = (z0 - oz) / dz;
    let c = (z1 - oz) / dz;
    if (a > c) { const tmp = a; a = c; c = tmp; }
    if (a > t0) t0 = a;
    if (c < t1) t1 = c;
    if (t0 > t1) return -1;
  }

  return t0 >= 0 && t0 <= maxL ? t0 : -1;
}

/**
 * Stage-owned enemy humanoid squad pool (2 squads of 3 + 2 deck guards = 8 units max).
 * Zero per-frame allocations (safe in headless Node).
 */
export class StageEnemyPool {
  constructor(THREE, base, stageScene, fogU, pc) {
    this.THREE = THREE;
    this.base = base;
    this.stageScene = stageScene;
    this.max = E.max;

    this._geo = new THREE.BoxGeometry(E.box[0], E.box[1], E.box[2]);
    this._mat = new THREE.MeshStandardMaterial({
      color: E.color,
      emissive: E.emissive,
      roughness: E.roughness,
      metalness: E.metalness,
    });
    if (fogU) applyStageFog(this._mat, fogU);

    this.mesh = new THREE.InstancedMesh(this._geo, this._mat, this.max);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = !!pc;
    this.mesh.receiveShadow = true;
    if (stageScene) stageScene.add(this.mesh);

    this.units = [];
    for (let i = 0; i < this.max; i++) {
      this.units.push({
        pos: new THREE.Vector3(),
        localPos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        r: E.r,
        hp: E.hp,
        maxHp: E.hp,
        alive: false,
        stage: true,
        rin: true,
        kind: 'enemy',
        squadId: i < E.squadSize ? 0 : i < E.deckStartIndex ? 1 : 2,
        slot: i < E.deckStartIndex ? (i % E.squadSize) : (i - E.deckStartIndex),
        cd: E.initCd,
        deckMode: i >= E.deckStartIndex,
      });
    }

    this._m4 = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._s = new THREE.Vector3(1, 1, 1);
    this._z = new THREE.Vector3(0, 0, 0);
    this._up = new THREE.Vector3(0, 1, 0);
    this._sync();
  }

  activeSquadCount() {
    let n = 0;
    for (let s = 0; s < E.squadCount; s++) {
      for (let k = 0; k < E.squadSize; k++) {
        if (this.units[s * E.squadSize + k].alive) { n++; break; }
      }
    }
    return n;
  }

  launchSquad(portX, portY, portZ, speedX = E.defaultLaunchSpeed) {
    let squad = -1;
    for (let s = 0; s < E.squadCount; s++) {
      let any = false;
      for (let k = 0; k < E.squadSize; k++) if (this.units[s * E.squadSize + k].alive) any = true;
      if (!any) { squad = s; break; }
    }
    if (squad < 0) return false;

    for (let k = 0; k < E.squadSize; k++) {
      const u = this.units[squad * E.squadSize + k];
      u.alive = true;
      u.hp = E.hp;
      u.deckMode = false;
      u.localPos.set(portX - k * E.launchPosXStep, portY + k * E.launchPosYStep, portZ + (k - 1) * E.launchPosZStep);
      u.pos.copy(u.localPos).add(this.base);
      u.vel.set(speedX, E.launchVelY, (k - 1) * E.launchVelZStep);
      u.cd = E.launchCdBase + k * E.launchCdStep;
    }
    this._sync();
    return true;
  }

  spawnDeckUnits(shipX, shipY) {
    for (let k = 0; k < E.deckCount; k++) {
      const sp = E.deckSpots[k];
      const u = this.units[E.deckStartIndex + k];
      u.alive = true;
      u.hp = E.hp;
      u.deckMode = true;
      u.localPos.set(shipX + sp[0], shipY + sp[1], sp[2]);
      u.pos.copy(u.localPos).add(this.base);
      u.vel.set(0, 0, 0);
      u.cd = E.deckCdBase + k * E.deckCdStep;
    }
    this._sync();
  }

  despawnAll() {
    for (let i = 0; i < this.units.length; i++) {
      this.units[i].alive = false;
      this.units[i].hp = 0;
    }
    this._sync();
  }

  update(dt, playerLocal, shipX, shipY, shipV, bolts) {
    if (dt <= 0) return;
    let dirty = false;
    const blend = 1 - Math.exp(-E.blendRate * dt);
    const range2 = E.fireRange * E.fireRange;

    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (!u.alive) continue;
      dirty = true;
      if (u.cd > 0) u.cd -= dt;

      if (u.deckMode) {
        const targetX = shipX + (u.slot === 0 ? E.deckPatrolX0 : E.deckPatrolX1) + Math.sin(u.cd * E.deckSwayXFreq + u.slot) * E.deckSwayX;
        const targetY = shipY + E.deckHoverY;
        const targetZ = (u.slot === 0 ? E.deckPatrolZ0 : E.deckPatrolZ1) + Math.cos(u.cd * E.deckSwayZFreq) * E.deckSwayZ;
        u.vel.set(
          (targetX - u.localPos.x) * E.deckGainXZ + shipV,
          (targetY - u.localPos.y) * E.deckGainY,
          (targetZ - u.localPos.z) * E.deckGainXZ,
        );
        u.localPos.addScaledVector(u.vel, dt);
      } else if (playerLocal) {
        const ox = playerLocal.x + (u.slot - 1) * E.followOffsetX;
        const oy = playerLocal.y + E.followOffsetY + u.slot * E.followOffsetYStep;
        const oz = playerLocal.z + (u.slot === 1 ? -E.followOffsetZ : E.followOffsetZ);
        const dx = ox - u.localPos.x;
        const dy = oy - u.localPos.y;
        const dz = oz - u.localPos.z;
        const d = Math.hypot(dx, dy, dz) || 1;
        const spd = Math.min(E.vmax, d * E.distGain);
        u.vel.x += ((dx / d) * spd - u.vel.x) * blend;
        u.vel.y += ((dy / d) * spd - u.vel.y) * blend;
        u.vel.z += ((dz / d) * spd - u.vel.z) * blend;
        u.localPos.addScaledVector(u.vel, dt);
      }
      u.pos.copy(u.localPos).add(this.base);

      if (u.cd <= 0 && playerLocal && bolts) {
        const dx = playerLocal.x - u.localPos.x;
        const dy = playerLocal.y - u.localPos.y;
        const dz = playerLocal.z - u.localPos.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < range2 && d2 > E.minDistSq) {
          const d = Math.sqrt(d2);
          bolts.fire(
            u.localPos.x, u.localPos.y + E.muzzleY, u.localPos.z,
            (dx / d) * E.boltSpeed, (dy / d) * E.boltSpeed, (dz / d) * E.boltSpeed,
            E.boltDmg, E.boltLife,
          );
          u.cd = E.fireCd;
        }
      }
    }
    if (dirty) this._sync();
  }

  kill(u) {
    if (!u || !u.alive) return false;
    u.alive = false;
    u.hp = 0;
    this._sync();
    return true;
  }

  _sync() {
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (!u.alive) {
        this._m4.compose(u.localPos, this._q, this._z);
      } else {
        const yaw = Math.atan2(u.vel.x, u.vel.z);
        this._q.setFromAxisAngle(this._up, yaw);
        this._m4.compose(u.localPos, this._q, this._s);
      }
      this.mesh.setMatrixAt(i, this._m4);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    if (this.stageScene) this.stageScene.remove(this.mesh);
    this._geo.dispose();
    this._mat.dispose();
  }
}
