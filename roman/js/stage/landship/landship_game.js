// Landship StageGame implementation (G16 Steps 5-7).
// Zero per-frame allocation in update(), exact 10-step frame order,
// moving collision with carry, recess-protected valves, and strict rinFoes filtering.

import { BoltPool, SwarmGroup } from '../stage_foes.js';
import { applyStageFog } from '../stage_fog.js';
import { Burst } from '../stage_fx.js';
import { DECK_Y_ABOVE, pathH, SHIP_X0, SHIP_X1, V0 } from './desert_shape.js';
import { makeBreakup } from './landship_breakup.js';
import { DRIVES } from './landship_model.js';

const DEG = Math.PI / 180;
const TURRET_INTERVAL = 2.2;
const TURRET_RANGE = 2000;
const TURRET_RANGE2 = TURRET_RANGE * TURRET_RANGE;
const BOLT_SPEED = 520;
const BOLT_LEAD = 0.3;
const THIN_DPS = 12;

/**
 * Exact ray vs AABB slab intersection. Returns entry t >= 0 (<= maxL) or -1 on miss.
 */
function rayBoxT(ox, oy, oz, dx, dy, dz, maxL, b, pad = 0) {
  let t0 = 0;
  let t1 = maxL;
  const x0 = b[0] - pad, y0 = b[1] - pad, z0 = b[2] - pad;
  const x1 = b[3] + pad, y1 = b[4] + pad, z1 = b[5] + pad;

  if (Math.abs(dx) < 1e-8) {
    if (ox < x0 || ox > x1) return -1;
  } else {
    let a = (x0 - ox) / dx;
    let c = (x1 - ox) / dx;
    if (a > c) { const tmp = a; a = c; c = tmp; }
    if (a > t0) t0 = a;
    if (c < t1) t1 = c;
    if (t0 > t1) return -1;
  }

  if (Math.abs(dy) < 1e-8) {
    if (oy < y0 || oy > y1) return -1;
  } else {
    let a = (y0 - oy) / dy;
    let c = (y1 - oy) / dy;
    if (a > c) { const tmp = a; a = c; c = tmp; }
    if (a > t0) t0 = a;
    if (c < t1) t1 = c;
    if (t0 > t1) return -1;
  }

  if (Math.abs(dz) < 1e-8) {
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
 * Mirrors enemies.js (vmax 260, fireEvery 1.5, boltSpeed 520, hp 1, r 11) in stageScene
 * with 1 InstancedMesh draw call and zero per-frame allocations (safe in headless Node).
 */
class StageEnemyPool {
  constructor(THREE, base, stageScene, fogU, pc) {
    this.THREE = THREE;
    this.base = base;
    this.stageScene = stageScene;
    this.max = 8; // 2 catapult squads x 3 + 2 deck units

    this._geo = new THREE.BoxGeometry(6, 15, 5);
    this._mat = new THREE.MeshStandardMaterial({
      color: 0x4A4F57,
      emissive: 0x3A120E,
      roughness: 0.72,
      metalness: 0.4,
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
        r: 11,
        hp: 1,
        maxHp: 1,
        alive: false,
        stage: true,
        rin: true,
        kind: 'enemy',
        squadId: i < 3 ? 0 : i < 6 ? 1 : 2,
        slot: i < 6 ? (i % 3) : (i - 6),
        cd: 1.5,
        deckMode: i >= 6,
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
    for (let s = 0; s < 2; s++) {
      for (let k = 0; k < 3; k++) {
        if (this.units[s * 3 + k].alive) { n++; break; }
      }
    }
    return n;
  }

  launchSquad(portX, portY, portZ, speedX = 200) {
    let squad = -1;
    for (let s = 0; s < 2; s++) {
      let any = false;
      for (let k = 0; k < 3; k++) if (this.units[s * 3 + k].alive) any = true;
      if (!any) { squad = s; break; }
    }
    if (squad < 0) return false;

    for (let k = 0; k < 3; k++) {
      const u = this.units[squad * 3 + k];
      u.alive = true;
      u.hp = 1;
      u.deckMode = false;
      u.localPos.set(portX - k * 16, portY + k * 6, portZ + (k - 1) * 14);
      u.pos.copy(u.localPos).add(this.base);
      u.vel.set(speedX, 24, (k - 1) * 18);
      u.cd = 1.4 + k * 0.4;
    }
    this._sync();
    return true;
  }

  spawnDeckUnits(shipX, shipY) {
    const spots = [[-150, 9, -45], [-90, 9, 45]];
    for (let k = 0; k < 2; k++) {
      const u = this.units[6 + k];
      u.alive = true;
      u.hp = 1;
      u.deckMode = true;
      u.localPos.set(shipX + spots[k][0], shipY + spots[k][1], spots[k][2]);
      u.pos.copy(u.localPos).add(this.base);
      u.vel.set(0, 0, 0);
      u.cd = 1.6 + k * 0.5;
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
    const blend = 1 - Math.exp(-2.8 * dt);

    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (!u.alive) continue;
      dirty = true;
      if (u.cd > 0) u.cd -= dt;

      if (u.deckMode) {
        // Low-altitude deck fighter: stays over deck moving with ship
        const targetX = shipX + (u.slot === 0 ? -155 : -85) + Math.sin(u.cd * 1.4 + u.slot) * 28;
        const targetY = shipY + 12;
        const targetZ = (u.slot === 0 ? -48 : 48) + Math.cos(u.cd * 1.1) * 18;
        u.vel.set(
          (targetX - u.localPos.x) * 2.0 + shipV,
          (targetY - u.localPos.y) * 3.0,
          (targetZ - u.localPos.z) * 2.0,
        );
        u.localPos.addScaledVector(u.vel, dt);
      } else if (playerLocal) {
        const ox = playerLocal.x + (u.slot - 1) * 90;
        const oy = playerLocal.y + 35 + u.slot * 18;
        const oz = playerLocal.z + (u.slot === 1 ? -140 : 140);
        const dx = ox - u.localPos.x;
        const dy = oy - u.localPos.y;
        const dz = oz - u.localPos.z;
        const d = Math.hypot(dx, dy, dz) || 1;
        const spd = Math.min(260, d * 1.4);
        u.vel.x += ((dx / d) * spd - u.vel.x) * blend;
        u.vel.y += ((dy / d) * spd - u.vel.y) * blend;
        u.vel.z += ((dz / d) * spd - u.vel.z) * blend;
        u.localPos.addScaledVector(u.vel, dt);
      }
      u.pos.copy(u.localPos).add(this.base);

      // Fire red bolts at player within 1400 m
      if (u.cd <= 0 && playerLocal && bolts) {
        const dx = playerLocal.x - u.localPos.x;
        const dy = playerLocal.y - u.localPos.y;
        const dz = playerLocal.z - u.localPos.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < 1400 * 1400 && d2 > 9) {
          const d = Math.sqrt(d2);
          bolts.fire(
            u.localPos.x, u.localPos.y + 4, u.localPos.z,
            (dx / d) * BOLT_SPEED, (dy / d) * BOLT_SPEED, (dz / d) * BOLT_SPEED,
            8, 3.0,
          );
          u.cd = 1.8;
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

export class LandshipGame {
  constructor(ctx, parts = {}) {
    this.ctx = ctx;
    this.THREE = ctx.THREE;
    this.parts = parts;
    this.ship = parts.ship;
    this.pc = ctx.pc !== undefined ? !!ctx.pc : true;
    this.base = ctx.base || new this.THREE.Vector3();
    this.perfPoints = parts.perfPoints || [];

    this._phase = 0;
    this._phaseTime = 0;
    this._progressTime = 0;
    this._idleHintSaid = false;
    this._lastDt = 1 / 60;
    this._started = false;
    this._done = false;

    // Ship kinematics
    this.shipX = SHIP_X0;
    this.shipY = pathH(SHIP_X0) + DECK_Y_ABOVE;
    this.v = V0;
    this._hubsLost = 0;
    this._turretsDown = 0;
    this._valvesDown = 0;
    this._breakupSplit = false;

    // Scan flash & lurch state
    this._scanTriggered = false;
    this._scanTimer = 0;
    this._shipSeenSaid = false;
    this._lurchTimer = 0;

    // Radio one-shot guards
    this._saidSwarm = false;
    this._saidSquad = false;
    this._saidHaruDecoy = false;
    this._saidHubExposed = false;
    this._saidPlayerHub = false;
    this._saidDeckLanded = false;
    this._rinHubKills = 0;
    this._deckUnitsSpawned = false;

    // Wingman decoy state
    this._haruX = 360;
    this._haruDir = -1;
    this._haruPasses = 0;

    // Hangar & catapult timers
    this._hangarTimer = 8;
    this._hangarSide = 0;
    this._hangarDoorTimer = [0, 0];
    this._catapultTimer = 12;

    // Core hatch opening state (phase 4, 2 s)
    this._hatchT = 0;

    // Pre-allocated scratch vectors (zero per-frame allocations)
    this._tmpP = new this.THREE.Vector3();
    this._tmpV = new this.THREE.Vector3();
    this._tmpGoal = new this.THREE.Vector3();
    this._tmpLook = new this.THREE.Vector3();
    this._tmpEmit = new this.THREE.Vector3();
    this._haruLocal = new this.THREE.Vector3();
    this._onHitPlayer = (dmg, lpos, kind) => {
      if (this.ctx && typeof this.ctx.hitPlayer === 'function') {
        this.ctx.hitPlayer(dmg, lpos, kind);
      }
    };

    // Ship collision boxes in stage-local metres (shifted in place by mover)
    this.shipBoxes = this.ship.boxes.map((b) => [
      b[0] + this.shipX, b[1] + this.shipY, b[2],
      b[3] + this.shipX, b[4] + this.shipY, b[5],
    ]);
    this.mover = ctx.mover('ship', this.shipBoxes);
    this.ship.group.position.set(this.shipX, this.shipY, 0);

    // Pre-allocated burst FX & bolt pool
    this.burst = parts.burst || new Burst(this.THREE, { pc: this.pc, max: this.pc ? 1200 : 280 });
    if (!parts.burst && ctx.stageScene) ctx.stageScene.add(this.burst.mesh);

    this.bolts = new BoltPool(this.THREE, { pc: this.pc, max: this.pc ? 200 : 80 });
    if (ctx.stageScene) ctx.stageScene.add(this.bolts.mesh);

    // Pre-allocated targets: 8 turrets, 4 covers, 4 hubs, 3 valves, 1 core
    this.turrets = this.ship.turrets.map((tm, i) => ({
      id: `turret_${i}`,
      kind: 'turret',
      index: i,
      model: tm,
      localPos: new this.THREE.Vector3(),
      pos: new this.THREE.Vector3(),
      r: 12,
      hp: tm.hp,
      maxHp: tm.hp,
      alive: true,
      stage: true,
      rin: false,
      cd: TURRET_INTERVAL * (0.3 + (i % 4) * 0.2),
    }));

    this.covers = this.ship.covers.map((cm, i) => ({
      id: `cover_${i}`,
      kind: 'cover',
      index: i,
      trackIndex: cm.trackIndex,
      model: cm,
      localPos: new this.THREE.Vector3(),
      pos: new this.THREE.Vector3(),
      r: 22,
      hp: cm.hp,
      maxHp: cm.hp,
      alive: true,
      stage: true,
      rin: false,
    }));

    this.hubs = this.ship.hubs.map((hm, i) => ({
      id: `hub_${i}`,
      kind: 'hub',
      index: i,
      trackIndex: hm.trackIndex,
      model: hm,
      localPos: new this.THREE.Vector3(),
      pos: new this.THREE.Vector3(),
      r: 14,
      hp: hm.hp,
      maxHp: hm.hp,
      alive: true,
      exposed: false,
      rinDelay: 0,
      stage: true,
      rin: true,
    }));

    this.valves = this.ship.valves.map((vm, i) => ({
      id: `valve_${i}`,
      kind: 'valve',
      index: i,
      stackIndex: vm.stackIndex,
      model: vm,
      localPos: new this.THREE.Vector3(),
      pos: new this.THREE.Vector3(),
      r: 8,
      hp: vm.hp,
      maxHp: vm.hp,
      alive: true,
      stage: true,
      rin: false,
    }));

    this.core = {
      id: 'bow_core',
      kind: 'core',
      model: this.ship.core,
      localPos: new this.THREE.Vector3(),
      pos: new this.THREE.Vector3(),
      r: 22,
      hp: this.ship.core.hp,
      maxHp: this.ship.core.hp,
      alive: true,
      stage: true,
      rin: false,
    };

    // Pre-allocated hangar swarm pools (4 groups of 6, inactive at start)
    this.swarms = [];
    for (let g = 0; g < 4; g++) {
      const sg = new SwarmGroup(this.THREE, {
        count: 6,
        base: this.base,
        fogU: parts.fogU,
        pc: this.pc,
        center: new this.THREE.Vector3(this.shipX, this.shipY - 30, 0),
        spread: 24,
      });
      for (let k = 0; k < sg.units.length; k++) {
        sg.units[k].alive = false;
        sg.units[k].hp = 0;
      }
      sg._syncMatrices();
      sg.group.visible = false;
      if (ctx.stageScene) ctx.stageScene.add(sg.group);
      this.swarms.push(sg);
    }

    // Pre-allocated enemy humanoid squads (2 squads of 3 + 2 deck units)
    this.enemyPool = new StageEnemyPool(this.THREE, this.base, ctx.stageScene, parts.fogU, this.pc);

    // Pre-allocated breakup sequence
    this.breakup = makeBreakup(this.THREE, this.ship, this.ctx, {
      burst: this.burst,
      shipBoxes: this.shipBoxes,
      getShipPos: () => this._tmpEmit.set(this.shipX, this.shipY, 0),
      onSplit: () => {
        this._breakupSplit = true;
      },
    });

    // Pre-allocated target arrays (rebuilt in place with zero allocation)
    this._foes = [];
    this._rinFoes = [];
    this._foesDirty = true;

    this._syncShipTargets();
    this._rebuildTargetLists();
  }

  get phase() {
    return this._phase;
  }

  get foes() {
    if (this._foesDirty) this._rebuildTargetLists();
    return this._foes;
  }

  get rinFoes() {
    if (this._foesDirty) this._rebuildTargetLists();
    return this._rinFoes;
  }

  get props() {
    return null;
  }

  start() {
    if (this._started) return;
    this._started = true;
    this._phase = 0;
    this._phaseTime = 0;
    this._progressTime = 0;
    this._idleHintSaid = false;
    this.ctx.say('start');
  }

  _syncShipTargets() {
    const sx = this.shipX;
    const sy = this.shipY;
    const b = this.base;

    for (let i = 0; i < this.turrets.length; i++) {
      const t = this.turrets[i];
      const c = t.model.center;
      t.localPos.set(sx + c.x, sy + c.y, c.z);
      t.pos.set(t.localPos.x + b.x, t.localPos.y + b.y, t.localPos.z + b.z);
    }
    for (let i = 0; i < this.covers.length; i++) {
      const cv = this.covers[i];
      const c = cv.model.center;
      cv.localPos.set(sx + c.x, sy + c.y, c.z);
      cv.pos.set(cv.localPos.x + b.x, cv.localPos.y + b.y, cv.localPos.z + b.z);
    }
    for (let i = 0; i < this.hubs.length; i++) {
      const h = this.hubs[i];
      const c = h.model.center;
      h.localPos.set(sx + c.x, sy + c.y, c.z);
      h.pos.set(h.localPos.x + b.x, h.localPos.y + b.y, h.localPos.z + b.z);
    }
    for (let i = 0; i < this.valves.length; i++) {
      const v = this.valves[i];
      const c = v.model.center;
      v.localPos.set(sx + c.x, sy + c.y, c.z);
      v.pos.set(v.localPos.x + b.x, v.localPos.y + b.y, v.localPos.z + b.z);
    }
    const cc = this.core.model.center;
    this.core.localPos.set(sx + cc.x, sy + cc.y, cc.z);
    this.core.pos.set(this.core.localPos.x + b.x, this.core.localPos.y + b.y, this.core.localPos.z + b.z);
  }

  _rebuildTargetLists() {
    this._foesDirty = false;
    const foes = this._foes;
    const rin = this._rinFoes;
    foes.length = 0;
    rin.length = 0;

    // Swarm drones (lockable + Rin)
    for (let g = 0; g < this.swarms.length; g++) {
      const units = this.swarms[g].units;
      for (let k = 0; k < units.length; k++) {
        const u = units[k];
        if (u.alive) {
          foes.push(u);
          rin.push(u);
        }
      }
    }

    // Enemy humanoid units (lockable + Rin)
    const eUnits = this.enemyPool.units;
    for (let i = 0; i < eUnits.length; i++) {
      const u = eUnits[i];
      if (u.alive) {
        foes.push(u);
        rin.push(u);
      }
    }

    // Deck turrets (lockable, NEVER in rinFoes)
    for (let i = 0; i < this.turrets.length; i++) {
      if (this.turrets[i].alive) foes.push(this.turrets[i]);
    }

    // Covers (lockable, NEVER in rinFoes) & Exposed hubs (lockable + Rin ONLY after cover breaks)
    for (let i = 0; i < this.covers.length; i++) {
      if (this.covers[i].alive) foes.push(this.covers[i]);
      const h = this.hubs[i];
      if (h.alive && h.exposed) {
        foes.push(h);
        rin.push(h);
      }
    }

    // Valves (lockable in phase 3+, NEVER in rinFoes)
    for (let i = 0; i < this.valves.length; i++) {
      if (this.valves[i].alive) foes.push(this.valves[i]);
    }

    // Bow core (lockable in phase 4, NEVER in rinFoes)
    if (this._phase === 4 && this.core.alive) {
      foes.push(this.core);
    }
  }

  _setPhase(next) {
    if (this._phase === next) return;
    const prev = this._phase;
    this._phase = next;
    this._phaseTime = 0;
    this._progressTime = 0;
    this._idleHintSaid = false;
    this._foesDirty = true;

    // Release wingman holds when leaving phase 1 or 3
    if (prev === 1 || prev === 3) {
      this.ctx.holdWing(0, null);
      this.ctx.holdWing(1, null);
    }

    if (next === 1) {
      this.ctx.say('turrets_awake');
    } else if (next === 2) {
      this._updatePhase2Marker();
    } else if (next === 3) {
      this.ctx.say('tracks_down');
      this.ctx.say('deck_order');
      if (!this._deckUnitsSpawned) {
        this._deckUnitsSpawned = true;
        this.enemyPool.spawnDeckUnits(this.shipX, this.shipY);
        this._foesDirty = true;
      }
      this._updatePhase3Marker();
    } else if (next === 4) {
      this.ctx.say('ship_stops');
      this.ctx.say('core_open');
      this._hatchT = 0;
      this.ctx.marker.set(this.core.localPos, 'CORE');
    } else if (next === 5) {
      this.ctx.marker.clear();
      this.ctx.bar.clear();
      this.ctx.say('breakup');
      this.breakup.start(this.shipX, this.shipY);
    } else if (next === 6) {
      this._done = true;
      this.ctx.marker.clear();
      this.ctx.bar.clear();
      this.ctx.end('clear');
    }
  }

  _getPlayerLocal(playerObj, out) {
    const pl = playerObj || this.ctx.player;
    if (!pl || !pl.pos) return null;
    out.set(pl.pos.x - this.base.x, pl.pos.y - this.base.y, pl.pos.z - this.base.z);
    return out;
  }

  _getWingUnit(i) {
    const w = this.ctx.wing;
    if (!w) return null;
    const arr = Array.isArray(w) ? w : w.units;
    return arr && arr[i] ? arr[i] : null;
  }

  _updatePhase2Marker() {
    let best = null;
    let bestD2 = Infinity;
    const pl = this._getPlayerLocal(null, this._tmpP);
    for (let i = 0; i < this.covers.length; i++) {
      const c = this.covers[i];
      if (!c.alive) continue;
      const d2 = pl ? c.localPos.distanceToSquared(pl) : i;
      if (d2 < bestD2) { bestD2 = d2; best = c; }
    }
    if (!best) {
      for (let i = 0; i < this.hubs.length; i++) {
        const h = this.hubs[i];
        if (!h.alive) continue;
        const d2 = pl ? h.localPos.distanceToSquared(pl) : i;
        if (d2 < bestD2) { bestD2 = d2; best = h; }
      }
    }
    if (best) this.ctx.marker.set(best.localPos, best.kind === 'cover' ? 'DRIVE COVER' : 'DRIVE HUB');
    else this.ctx.marker.clear();
  }

  _updatePhase3Marker() {
    let best = null;
    let bestD2 = Infinity;
    const pl = this._getPlayerLocal(null, this._tmpP);
    for (let i = 0; i < this.valves.length; i++) {
      const v = this.valves[i];
      if (!v.alive) continue;
      const d2 = pl ? v.localPos.distanceToSquared(pl) : i;
      if (d2 < bestD2) { bestD2 = d2; best = v; }
    }
    if (best) this.ctx.marker.set(best.localPos, 'VALVE');
    else this.ctx.marker.clear();
  }

  _onCoverBroken(c) {
    if (!c.alive) return;
    c.alive = false;
    c.hp = 0;
    c.model.mesh.visible = false;
    this._progressTime = 0;
    this.burst.emit(c.localPos, 'fire', this.pc ? 20 : 8, 1.4);
    this.ctx.explode(c.localPos, 10, 0xff8a3a);

    const h = this.hubs[c.index];
    if (h && h.alive) {
      h.exposed = true;
      h.rinDelay = 2.0 + Math.random() * 4.0;
      if (!this._saidHubExposed) {
        this._saidHubExposed = true;
        this.ctx.say('hub_exposed');
      }
    }
    this._foesDirty = true;
    if (this._phase === 2) this._updatePhase2Marker();
  }

  _onHubDestroyed(h, byRin = false) {
    if (!h.alive) return;
    h.alive = false;
    h.hp = 0;
    h.model.mesh.visible = false;
    this._hubsLost++;
    this._progressTime = 0;

    // Stop this drive track; when all 4 drives are lost, also stop the 2 idlers
    this.ship.setTrack(DRIVES[h.index], 'stopped');
    if (this._hubsLost >= 4) {
      this.ship.setTrack(1, 'stopped');
      this.ship.setTrack(4, 'stopped');
    }

    // Lurch visual (0.6 deg for 1.5 s) + sand drag burst
    this._lurchTimer = 1.5;
    this.burst.emit(h.localPos, 'dust', this.pc ? 32 : 12, 1.8);
    this.burst.emit(h.localPos, 'fire', this.pc ? 18 : 8, 1.5);
    this.ctx.explode(h.localPos, 14, 0xff8a3a);
    this.ctx.shake(0.22);

    if (byRin) {
      this._rinHubKills++;
      if (this._rinHubKills === 1 || this._hubsLost >= 4) {
        this.ctx.say('rin_hub');
      }
    } else if (!this._saidPlayerHub) {
      this._saidPlayerHub = true;
      this.ctx.say('player_hub');
    }

    this._foesDirty = true;
    if (this._phase === 2) this._updatePhase2Marker();
  }

  _onTurretDestroyed(t) {
    if (!t.alive) return;
    t.alive = false;
    t.hp = 0;
    t.model.group.visible = false;
    this._turretsDown++;
    this._progressTime = 0;
    this.burst.emit(t.localPos, 'fire', this.pc ? 16 : 6, 1.1);
    this.ctx.explode(t.localPos, 8, 0xff5a2a);
    this._foesDirty = true;
  }

  _onValveDestroyed(v) {
    if (!v.alive) return;
    v.alive = false;
    v.hp = 0;
    this._valvesDown++;
    this._progressTime = 0;
    this.ship.setStack(v.stackIndex, 'down');
    this.burst.emit(v.localPos, 'steam', this.pc ? 24 : 10, 1.5);
    this.ctx.explode(v.localPos, 11, 0xff8a3a);
    this.ctx.say('stack_down');
    this._foesDirty = true;
    if (this._phase === 3) this._updatePhase3Marker();
  }

  _onCoreDestroyed() {
    if (!this.core.alive) return;
    this.core.alive = false;
    this.core.hp = 0;
    this.core.model.mesh.visible = false;
    this._progressTime = 0;
    this.burst.emit(this.core.localPos, 'fire', this.pc ? 36 : 14, 2.2);
    this.ctx.explode(this.core.localPos, 20, 0xff8a3a);
    this.ctx.shake(0.4);
    this._foesDirty = true;
  }

  kill(t) {
    if (!t || !t.alive) return false;
    if (t.kind === 'swarm') {
      for (let g = 0; g < this.swarms.length; g++) {
        if (this.swarms[g].units.indexOf(t) >= 0) {
          this.swarms[g].kill(t);
          this.ctx.explode(t.localPos, 5, 0xff4422);
          this._foesDirty = true;
          return true;
        }
      }
      return false;
    }
    if (t.kind === 'enemy') {
      this.enemyPool.kill(t);
      this.ctx.explode(t.localPos, 7, 0xff4422);
      this._foesDirty = true;
      return true;
    }
    if (t.kind === 'turret') {
      this._onTurretDestroyed(t);
      return true;
    }
    if (t.kind === 'cover') {
      this._onCoverBroken(t);
      return true;
    }
    if (t.kind === 'hub') {
      this._onHubDestroyed(t, false);
      return true;
    }
    if (t.kind === 'valve') {
      this._onValveDestroyed(t);
      return true;
    }
    if (t.kind === 'core') {
      this._onCoreDestroyed();
      return true;
    }
    return false;
  }

  /**
   * Step 6: deck / turret / stack support surface query in stage-local metres.
   */
  groundAt(lx, lz, ly) {
    if (this._breakupSplit) return null;
    const sx = lx - this.shipX;
    const sy = ly - this.shipY;
    const sz = lz;
    if (Math.abs(sx) > 360 || Math.abs(sz) > 110) return null;

    const deckTop = sx <= 300 ? 0 : -8 * ((sx - 300) / 60);
    if (sy < deckTop - 4) return null;

    let best = deckTop;
    for (let i = 0; i < this.turrets.length; i++) {
      const t = this.turrets[i];
      if (!t.alive) continue;
      const b = t.model.box;
      if (sx >= b[0] && sx <= b[3] && sz >= b[2] && sz <= b[5] && sy >= b[4] - 4 && b[4] > best) {
        best = b[4];
      }
    }
    for (let i = 0; i < this.ship.stacks.length; i++) {
      const b = this.ship.stacks[i].box;
      if (sx >= b[0] && sx <= b[3] && sz >= b[2] && sz <= b[5] && sy >= b[4] - 4 && b[4] > best) {
        best = b[4];
      }
    }
    return this.shipY + best;
  }

  /**
   * Step 7 beam(): stage-local ray test against covers, turrets, hubs, valves (with recess block),
   * stacks (thick only), and bow core.
   */
  beam(P, D, L, R, thin, _hit) {
    if (!P || !D || L <= 0) return 0;
    const ox = P.x - this.shipX;
    const oy = P.y - this.shipY;
    const oz = P.z;
    const dx = D.x, dy = D.y, dz = D.z;
    const dmg = thin ? THIN_DPS * this._lastDt : Infinity;
    const pad = thin ? Math.min(R || 0, 1.5) : Math.max(R || 0, 2.0);
    let kills = 0;

    // 1. Deck turrets
    for (let i = 0; i < this.turrets.length; i++) {
      const t = this.turrets[i];
      if (!t.alive) continue;
      if (rayBoxT(ox, oy, oz, dx, dy, dz, L, t.model.box, pad) >= 0) {
        t.hp -= dmg;
        if (t.hp <= 0) {
          this._onTurretDestroyed(t);
          kills++;
        }
      }
    }

    // 2. Drive covers & exposed hubs
    for (let i = 0; i < this.covers.length; i++) {
      const c = this.covers[i];
      if (c.alive) {
        if (rayBoxT(ox, oy, oz, dx, dy, dz, L, c.model.box, pad) >= 0) {
          c.hp -= dmg;
          if (c.hp <= 0) {
            this._onCoverBroken(c);
            kills++;
          }
        }
      } else {
        const h = this.hubs[i];
        if (h.alive && h.exposed && rayBoxT(ox, oy, oz, dx, dy, dz, L, h.model.box, pad) >= 0) {
          h.hp -= dmg;
          if (h.hp <= 0) {
            this._onHubDestroyed(h, false);
            kills++;
          }
        }
      }
    }

    // 3. Valves (recess boxes block rays from > 15 deg elevation) & Stacks (thick only)
    for (let i = 0; i < this.valves.length; i++) {
      const v = this.valves[i];
      if (!v.alive) continue;

      // Thick beam on radiator stack counts as its valve down
      if (!thin && rayBoxT(ox, oy, oz, dx, dy, dz, L, this.ship.stacks[v.stackIndex].box, pad) >= 0) {
        this._onValveDestroyed(v);
        kills++;
        continue;
      }

      // Check valve box (small pad so beam never pokes above recess roof)
      const tv = rayBoxT(ox, oy, oz, dx, dy, dz, L, v.model.box, thin ? 0.25 : 0.4);
      if (tv >= 0) {
        // Test all 4 recess boxes (roof + 3 walls); if any hit occurs before tv, valve is shielded
        const rBoxes = v.model.recessBoxes;
        let blocked = false;
        for (let k = 0; k < rBoxes.length; k++) {
          const tr = rayBoxT(ox, oy, oz, dx, dy, dz, tv, rBoxes[k], 0);
          if (tr >= 0 && tr < tv) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          v.hp -= dmg;
          if (v.hp <= 0) {
            this._onValveDestroyed(v);
            kills++;
          }
        }
      }
    }

    // 4. Bow core (active in phase 4)
    if (this._phase === 4 && this.core.alive) {
      if (rayBoxT(ox, oy, oz, dx, dy, dz, L, this.core.model.box, pad) >= 0) {
        this.core.hp -= dmg;
        if (this.core.hp <= 0) {
          this._onCoreDestroyed();
          kills++;
        }
      }
    }

    return kills;
  }

  _countActiveSwarms() {
    let n = 0;
    for (let g = 0; g < this.swarms.length; g++) {
      if (this.swarms[g].aliveCount > 0) n++;
    }
    return n;
  }

  _releaseSwarm(sideIdx) {
    let slot = null;
    for (let g = 0; g < this.swarms.length; g++) {
      if (this.swarms[g].aliveCount === 0) { slot = this.swarms[g]; break; }
    }
    if (!slot) return false;

    const hd = this.ship.hangarDoors[sideIdx];
    const baseX = this.shipX + hd.spawnPos.x;
    const baseY = this.shipY + hd.spawnPos.y;
    const baseZ = hd.spawnPos.z;
    slot.group.visible = true;
    for (let k = 0; k < slot.units.length; k++) {
      const u = slot.units[k];
      u.alive = true;
      u.hp = u.maxHp;
      u.localPos.set(baseX + (k - 2.5) * 14, baseY + (k % 2) * 10, baseZ + hd.side * 12);
      u.pos.copy(u.localPos).add(this.base);
      u.vel.set(this.v + 40, 20, hd.side * 120);
      u.ramCd = 0;
    }
    slot._syncMatrices();
    this._foesDirty = true;
    if (!this._saidSwarm) {
      this._saidSwarm = true;
      this.ctx.say('swarm_hangar');
    }
    return true;
  }

  /**
   * Step 7 update(dt, playerOverride) in exact 10-step order. Zero per-frame allocation.
   */
  update(dt, playerOverride) {
    if (this._done || dt <= 0) return this._done ? 'done' : 'run';
    this._lastDt = dt;
    this._phaseTime += dt;
    this._progressTime += dt;

    const pl = playerOverride || this.ctx.player;
    const plLocal = this._getPlayerLocal(pl, this._tmpP);
    const plVel = pl && pl.vel ? pl.vel : null;

    // ---- 1. Mover (Step 5) and model.update(dt, v) ----
    if (this._valvesDown >= 3) {
      if (this.v > 0) {
        this.v = Math.max(0, this.v - (V0 * 0.25 / 4) * dt);
      }
    } else {
      this.v = V0 * (this._hubsLost < 4 ? Math.pow(0.8, this._hubsLost) : 0.25);
    }

    const oldX = this.shipX;
    this.shipX = Math.min(SHIP_X1, this.shipX + this.v * dt);
    const dx = this.shipX - oldX;
    const oldY = this.shipY;
    this.shipY = pathH(this.shipX) + DECK_Y_ABOVE;
    const dy = this.shipY - oldY;

    if (!this._breakupSplit) {
      this.mover.move(dx, dy, 0);
    }
    this.ship.group.position.set(this.shipX, this.shipY, 0);
    this.ship.update(dt, this.v);

    // Smooth 0.6 deg lurch decay on track loss
    if (this._lurchTimer > 0) {
      this._lurchTimer = Math.max(0, this._lurchTimer - dt);
      const u = this._lurchTimer / 1.5;
      this.ship.setLurch(Math.sin(u * Math.PI) * 0.6 * DEG);
    } else {
      this.ship.setLurch(0);
    }

    this._syncShipTargets();

    // Update desert track furrow & plumes callback
    if (this.parts && typeof this.parts.onShipStep === 'function') {
      this.parts.onShipStep(this.shipX, this.shipY, this.v, dt);
    }

    // ---- 2. Distance & Phase Transitions ----
    let dShip = Infinity;
    if (plLocal) {
      const ex = plLocal.x - this.shipX;
      const ey = plLocal.y - this.shipY;
      const ez = plLocal.z;
      dShip = Math.hypot(ex, ey, ez);
    }

    // Idle hint (40 s without progress, once per phase, phases 1..4)
    if (this._phase >= 1 && this._phase <= 4 && !this._idleHintSaid && this._progressTime >= 40) {
      this._idleHintSaid = true;
      this.ctx.say('idle_hint');
    }

    // ---- 3. Phase 0 scan & ship_seen ----
    if (!this._scanTriggered && dShip < 2500) {
      this._scanTriggered = true;
      this._scanTimer = 1.5;
      this.ship.setScanFlash(1.0);
      this.ctx.say('mio_scan');
    }
    if (this._scanTimer > 0) {
      this._scanTimer = Math.max(0, this._scanTimer - dt);
      this.ship.setScanFlash(this._scanTimer / 1.5);
    }
    if (!this._shipSeenSaid && dShip < 1500) {
      this._shipSeenSaid = true;
      this.ctx.say('ship_seen');
    }

    // Phase transitions per design §3
    if (this._phase === 0 && dShip < 2500) {
      this._setPhase(1);
    } else if (this._phase === 1 && (this._turretsDown >= 5 || this._phaseTime >= 90)) {
      this._setPhase(2);
    } else if (this._phase === 2 && this._hubsLost >= 4) {
      this._setPhase(3);
    } else if (this._phase === 3 && this._valvesDown >= 3 && this.v <= 0.001) {
      this._setPhase(4);
    } else if (this._phase === 4 && !this.core.alive) {
      this._setPhase(5);
    } else if (this._phase === 5 && this.breakup.done && !this.ctx.talking()) {
      this._setPhase(6);
      return 'done';
    }

    // ---- 4. Deck Turrets (phases 1..4) ----
    const haru = this._getWingUnit(0);
    let hasHaru = false;
    if (haru && haru.pos) {
      this._haruLocal.set(haru.pos.x - this.base.x, haru.pos.y - this.base.y, haru.pos.z - this.base.z);
      hasHaru = true;
    }

    if (this._phase >= 1 && this._phase <= 4) {
      for (let i = 0; i < this.turrets.length; i++) {
        const tu = this.turrets[i];
        if (!tu.alive) continue;
        if (tu.cd > 0) tu.cd -= dt;

        // Aim at player by default; in phase 1, 50% coin flip toward Haru if within 2000 m
        let tgt = plLocal;
        let useHaru = false;
        if (hasHaru && this._phase === 1) {
          const hdx = this._haruLocal.x - tu.localPos.x;
          const hdy = this._haruLocal.y - tu.localPos.y;
          const hdz = this._haruLocal.z - tu.localPos.z;
          if (hdx * hdx + hdy * hdy + hdz * hdz <= TURRET_RANGE2 && tu.cd <= 0 && Math.random() < 0.5) {
            tgt = this._haruLocal;
            useHaru = true;
          }
        }
        if (!tgt) continue;

        const leadX = !useHaru && plVel ? plVel.x * BOLT_LEAD : 0;
        const leadY = !useHaru && plVel ? plVel.y * BOLT_LEAD : 0;
        const leadZ = !useHaru && plVel ? plVel.z * BOLT_LEAD : 0;
        const ax = tgt.x + leadX - tu.localPos.x;
        const ay = tgt.y + leadY - tu.localPos.y;
        const az = tgt.z + leadZ - tu.localPos.z;
        const d2 = ax * ax + ay * ay + az * az;
        if (d2 > TURRET_RANGE2 || d2 < 9) continue;

        tu.model.head.rotation.y = Math.atan2(ax, az);

        if (tu.cd <= 0) {
          const d = Math.sqrt(d2);
          const inv = 1 / d;
          this.bolts.fire(
            tu.localPos.x, tu.localPos.y + 6, tu.localPos.z,
            ax * inv * BOLT_SPEED, ay * inv * BOLT_SPEED, az * inv * BOLT_SPEED,
            8, Math.min(3.8, d / BOLT_SPEED + 0.25),
          );
          tu.cd = TURRET_INTERVAL;
        }
      }
    }

    // Update bolts (disappear near Haru without hitting Haru; hit player via ctx.hitPlayer)
    this.bolts.update(dt, plLocal, null, this._onHitPlayer);
    if (hasHaru && this.bolts.count > 0) {
      // Clear any bolt that reaches Haru (Haru is never hit)
      const bPos = this.bolts.pos;
      const bLife = this.bolts.life;
      for (let i = 0; i < this.bolts.count; i++) {
        const i3 = i * 3;
        const hx = bPos[i3] - this._haruLocal.x;
        const hy = bPos[i3 + 1] - this._haruLocal.y;
        const hz = bPos[i3 + 2] - this._haruLocal.z;
        if (hx * hx + hy * hy + hz * hz < 256) {
          bLife[i] = 0;
        }
      }
    }

    // ---- 5. Hangars & Catapult (phases 1..3) ----
    if (this._phase >= 1 && this._phase <= 3) {
      // Hangar door animation (open 1 s, hold 1.5 s, close 1 s)
      for (let s = 0; s < 2; s++) {
        if (this._hangarDoorTimer[s] > 0) {
          this._hangarDoorTimer[s] = Math.max(0, this._hangarDoorTimer[s] - dt);
          const rem = this._hangarDoorTimer[s];
          const openT = rem > 2.5 ? (3.5 - rem) : rem > 1.0 ? 1.0 : rem;
          this.ship.setHangarOpen(s, openT);
        }
      }

      this._hangarTimer -= dt;
      if (this._hangarTimer <= 0) {
        this._hangarTimer = this._phase === 1 ? 25 : 40;
        if (this._countActiveSwarms() < 2) {
          const sideIdx = this._hangarSide;
          this._hangarSide = 1 - this._hangarSide;
          this._hangarDoorTimer[sideIdx] = 3.5;
          this._releaseSwarm(sideIdx);
        }
      }

      this._catapultTimer -= dt;
      if (this._catapultTimer <= 0) {
        this._catapultTimer = this._phase === 1 ? 30 : 40;
        if (this.enemyPool.activeSquadCount() < 2) {
          if (this.enemyPool.launchSquad(this.shipX - 330, this.shipY + 8, 63, this.v + 200)) {
            this._foesDirty = true;
            if (!this._saidSquad) {
              this._saidSquad = true;
              this.ctx.say('squad_launch');
            }
          }
        }
      }
    }

    // Update active swarms & enemy pool
    for (let g = 0; g < this.swarms.length; g++) {
      const sg = this.swarms[g];
      if (sg.aliveCount > 0) {
        sg.update(dt, plLocal, this._onHitPlayer);
      } else if (sg.group.visible) {
        sg.group.visible = false;
      }
    }
    this.enemyPool.update(dt, plLocal, this.shipX, this.shipY, this.v, this.bolts);

    // ---- 6. Wingmen ----
    if (this._phase === 1) {
      // Haru decoy path along -Z side (x: 360 <-> -360 at 120 m/s relative to ship, z = -170, y = deck height)
      this._haruX += this._haruDir * 120 * dt;
      if (this._haruX <= -360) {
        this._haruX = -360;
        this._haruDir = 1;
        this._haruPasses++;
        if (haru && typeof haru.startAcro === 'function') haru.startAcro('roll', 1, 'acro');
      } else if (this._haruX >= 360) {
        this._haruX = 360;
        this._haruDir = -1;
        this._haruPasses++;
        if (haru && typeof haru.startAcro === 'function') haru.startAcro('roll', -1, 'acro');
      }
      if (!this._saidHaruDecoy) {
        this._saidHaruDecoy = true;
        this.ctx.say('haru_decoy');
        if (haru && typeof haru.startAcro === 'function') haru.startAcro('roll', 1, 'acro');
      }
      this._tmpGoal.set(this.shipX + this._haruX, this.shipY + 8, -170);
      this._tmpLook.set(this.shipX + this._haruX + 200, this.shipY + 8, -170);
      this.ctx.holdWing(0, this._tmpGoal, this._tmpLook, 'ship');
    } else if (this._phase === 3) {
      // Hold Haru and Rin 80 m above the deck at x = +-150
      this._tmpGoal.set(this.shipX - 150, this.shipY + 80, -30);
      this._tmpLook.set(this.shipX, this.shipY + 20, 0);
      this.ctx.holdWing(0, this._tmpGoal, this._tmpLook, 'ship');
      this._tmpGoal.set(this.shipX + 150, this.shipY + 80, 30);
      this.ctx.holdWing(1, this._tmpGoal, this._tmpLook, 'ship');
    }

    // ---- 7. Covers and Hubs (Phase 2) ----
    if (this._phase === 2) {
      for (let i = 0; i < this.hubs.length; i++) {
        const h = this.hubs[i];
        if (!h.alive || !h.exposed) continue;
        if (h.rinDelay > 0) {
          h.rinDelay -= dt;
        } else {
          const sniped = this.ctx.rinSnipe(h);
          if (sniped) {
            // If StageHost.rinSnipe called game.kill(h), _onHubDestroyed ran with byRin=false;
            // ensure Rin radio credit is tracked cleanly.
            if (h.alive) {
              this._onHubDestroyed(h, true);
            } else {
              this._rinHubKills++;
              if (this._rinHubKills === 1 || this._hubsLost >= 4) {
                this.ctx.say('rin_hub');
              }
            }
          } else {
            // Retry shortly if Rin's sniper is on cooldown
            h.rinDelay = 1.0;
          }
        }
      }
      this.ctx.bar.set((4 - this._hubsLost) / 4, `DRIVE HUBS ${4 - this._hubsLost}/4`);
    }

    // ---- 8. Deck (Phase 3) ----
    if (this._phase === 3) {
      if (!this._saidDeckLanded && pl && plLocal && pl.form === 'ms' && !pl.boosting) {
        const sx = plLocal.x - this.shipX;
        const sz = plLocal.z;
        const dyDeck = plLocal.y - this.shipY;
        const onDeck = Math.abs(sx) <= 360 && Math.abs(sz) <= 110
          && (pl.grounded === true || (dyDeck >= -4 && dyDeck <= 16));
        if (onDeck) {
          this._saidDeckLanded = true;
          this.ctx.say('deck_landed');
        }
      }
      this.ctx.bar.set((3 - this._valvesDown) / 3, `RADIATOR VALVES ${3 - this._valvesDown}/3`);
    }

    // ---- 9. Core (Phase 4) ----
    if (this._phase === 4) {
      if (this._hatchT < 1) {
        this._hatchT = Math.min(1, this._hatchT + dt / 2.0);
        this.ship.openHatch(this._hatchT);
        if (this._hatchT < 0.95) {
          this.burst.emit(this.core.localPos, 'steam', this.pc ? 4 : 2, 1.3);
        }
      }
      this.ctx.marker.set(this.core.localPos, 'BOW CORE');
      this.ctx.bar.set(Math.max(0, this.core.hp / this.core.maxHp), 'BOW CORE');
    }

    // ---- 10. Breakup (Phase 5) ----
    if (this._phase === 5) {
      this.breakup.update(dt);
    }

    // Update burst particle pool
    this.burst.update(dt);

    return 'run';
  }

  /**
   * Dev jump to phase n (0..5) for ?stagephase=n and viewer controls.
   */
  jump(n) {
    const target = Math.max(0, Math.min(5, n | 0));
    this._done = false;
    this._breakupSplit = false;
    this.breakup.reset();
    this.enemyPool.despawnAll();
    this._deckUnitsSpawned = false;

    // Reset turrets
    this._turretsDown = 0;
    for (let i = 0; i < this.turrets.length; i++) {
      const t = this.turrets[i];
      t.alive = target < 2 || i >= 5;
      t.hp = t.alive ? t.maxHp : 0;
      t.model.group.visible = t.alive;
      if (!t.alive) this._turretsDown++;
    }

    // Reset covers & hubs
    this._hubsLost = 0;
    for (let i = 0; i < this.covers.length; i++) {
      const c = this.covers[i];
      const h = this.hubs[i];
      const broken = target >= 3;
      c.alive = !broken;
      c.hp = c.alive ? c.maxHp : 0;
      c.model.mesh.visible = c.alive;
      h.alive = !broken;
      h.exposed = false;
      h.hp = h.alive ? h.maxHp : 0;
      h.model.mesh.visible = h.alive;
      this.ship.setTrack(DRIVES[i], broken ? 'stopped' : 'moving');
      if (broken) this._hubsLost++;
    }
    this.ship.setTrack(1, target >= 3 ? 'stopped' : 'moving');
    this.ship.setTrack(4, target >= 3 ? 'stopped' : 'moving');

    // Reset valves & stacks
    this._valvesDown = 0;
    for (let i = 0; i < this.valves.length; i++) {
      const v = this.valves[i];
      const down = target >= 4;
      v.alive = !down;
      v.hp = v.alive ? v.maxHp : 0;
      this.ship.setStack(i, down ? 'down' : 'active');
      if (down) this._valvesDown++;
    }

    // Reset core & hatch
    this.core.alive = target < 5;
    this.core.hp = this.core.alive ? this.core.maxHp : 0;
    this.core.model.mesh.visible = this.core.alive;
    this._hatchT = target >= 4 ? 1 : 0;
    this.ship.openHatch(this._hatchT);

    // Speed
    this.v = target >= 4 ? 0 : V0 * (this._hubsLost < 4 ? Math.pow(0.8, this._hubsLost) : 0.25);

    this._syncShipTargets();
    this._foesDirty = true;

    // Position player at a clean phase vantage if present
    const pl = this.ctx.player;
    if (pl && pl.pos) {
      const offsets = [
        [-3600, 340, 2500],
        [-700, 140, -360],
        [-220, -20, -260],
        [-90, 20, 45],
        [520, 120, -180],
        [1560, 300, -450],
      ];
      const off = offsets[target];
      pl.pos.set(
        this.base.x + this.shipX + off[0],
        this.base.y + this.shipY + off[1],
        this.base.z + off[2],
      );
      if (pl.vel) pl.vel.set(0, 0, 0);
    }

    this._phase = -1;
    this._setPhase(target);
  }

  particleCount() {
    let n = this.burst.alive + this.breakup.particleCount();
    if (this.parts && typeof this.parts.particleCount === 'function') {
      n += this.parts.particleCount();
    }
    return n;
  }

  onStepDown(step, _name) {
    if (step === 1) {
      this.burst.setScale(0.5);
      this.breakup.setParticleScale(0.5);
      if (this.parts && typeof this.parts.setParticleScale === 'function') {
        this.parts.setParticleScale(0.5);
      }
    }
  }

  dispose() {
    this.ctx.marker.clear();
    this.ctx.bar.clear();
    this.ctx.holdWing(0, null);
    this.ctx.holdWing(1, null);
    this.breakup.dispose();
    this.enemyPool.dispose();
    if (this.ctx.stageScene) {
      this.ctx.stageScene.remove(this.bolts.mesh);
      if (!this.parts.burst) this.ctx.stageScene.remove(this.burst.mesh);
      for (let g = 0; g < this.swarms.length; g++) {
        this.ctx.stageScene.remove(this.swarms[g].group);
      }
    }
    this.bolts.dispose();
    if (!this.parts.burst) this.burst.dispose();
    for (let g = 0; g < this.swarms.length; g++) this.swarms[g].dispose();
  }
}
