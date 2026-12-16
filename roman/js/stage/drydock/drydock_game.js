// drydock_game.js — DrydockGame glue: update order, Collider push & MS surfaces,
// beam() occlusion & routing, kill(), props, and disposal.
// Layer 6 (game): imports config, actors, cine, flow, and ../stage_fx.js.

import { CONFIG, TIER } from './drydock_config.js';
import { buildArms } from './drydock_arms.js';
import { buildWorkers } from './drydock_workers.js';
import { buildDefense } from './drydock_defense.js';
import { createCine } from './drydock_cine.js';
import { createFlow } from './drydock_flow.js';
import { Burst } from '../stage_fx.js';

export class DrydockGame {
  constructor(ctx, world) {
    this.ctx = ctx;
    this.THREE = ctx.THREE;
    this.world = world;
    this.pc = ctx.pc != null ? !!ctx.pc : !ctx.phone;
    this.tier = this.pc ? TIER.pc : TIER.phone;
    this.base = ctx.base || new this.THREE.Vector3(...CONFIG.base);
    this.perfPoints = CONFIG.perfPoints;

    // Actors & FX
    this.burst = new Burst(this.THREE, { pc: this.pc, max: this.tier.burstMax });
    this.world.group.add(this.burst.mesh);

    this.arms = buildArms(this.THREE, this.world.collider, this.base);
    this.world.group.add(this.arms.group);

    this.workers = buildWorkers(this.THREE, { pc: this.pc, base: this.base });
    this.world.group.add(this.workers.group);

    this.defense = buildDefense(this.THREE, {
      pc: this.pc,
      base: this.base,
      collider: this.world.collider,
    });
    this.world.group.add(this.defense.group);

    // Combine standable surfaces (world + arms/cranes)
    this._standables = [
      ...this.world.standableSurfaces,
      ...this.arms.standableSurfaces,
    ];

    // Cine & Flow
    this.cine = createCine({
      world: this.world,
      arms: this.arms,
      workers: this.workers,
      defense: this.defense,
      burst: this.burst,
      shake: ctx.shake,
      explode: ctx.explode,
    });
    this.flow = createFlow(this.THREE, ctx, {
      world: this.world,
      arms: this.arms,
      workers: this.workers,
      defense: this.defense,
      cine: this.cine,
    });

    // Cached foe & prop arrays
    this._foes = [];
    this._rinFoes = [];
    this._syncFoeArrays();

    const self = this;
    this._propList = [...this.arms.propList, ...this.defense.propList];
    this._props = {
      list: this._propList,
      hit(p, dmg) {
        if (!p || !p.alive) return;
        if (p.kind === 'actuator') {
          const arm = self.arms.arms[p.armIndex];
          const res = self.arms.hitActuator(arm, dmg);
          if (res === 'shielded') {
            self.burst.emit(arm.actLocalPos, 'fire', 8, 0.55);
          } else if (res === 'damaged' || res === 'locked') {
            self.burst.emit(arm.actLocalPos, 'fire', 12, 0.8);
            self.flow.resetProgressTimer();
          }
        } else if (p.kind === 'hijack_node') {
          // Missiles only spark on hijack node (requires thick laser per 97 §6)
          self.burst.emit(p.localPos, 'fire', 8, 0.6);
        }
      },
    };

    // Scratch vectors (zero per-frame allocation)
    this._pLocal = new this.THREE.Vector3();
    this._camLocal = new this.THREE.Vector3();
    this._haruLocal = new this.THREE.Vector3();
    this._pushOut = new this.THREE.Vector3();
    this._rayOut = { normal: new this.THREE.Vector3(), point: new this.THREE.Vector3() };
    this._surfPt = new this.THREE.Vector3();
    this._surfN = new this.THREE.Vector3(0, 1, 0);
    this._surfVel = new this.THREE.Vector3(0, 0, 0);
  }

  _syncFoeArrays() {
    const expected = this.workers.units.length + this.defense.foeList.length;
    if (this._foes.length === expected) return;
    this._foes.length = 0;
    this._rinFoes.length = 0;
    for (let i = 0; i < this.workers.units.length; i++) {
      this._foes.push(this.workers.units[i]);
      this._rinFoes.push(this.workers.units[i]);
    }
    for (let i = 0; i < this.defense.foeList.length; i++) {
      this._foes.push(this.defense.foeList[i]);
      this._rinFoes.push(this.defense.rinFoeList[i]);
    }
  }

  get phase() { return this.flow.phase; }
  get foes() { this._syncFoeArrays(); return this._foes; }
  get rinFoes() { this._syncFoeArrays(); return this._rinFoes; }
  get props() { return this._props; }

  particleCount() {
    return this.burst.alive;
  }

  maxParticles() {
    return this.tier.burstMax;
  }

  start() {
    if (this.ctx.space) {
      this.ctx.space.tint(CONFIG.colors.spaceTint, 0.16);
      this.ctx.space.altitude(460);
    }
    this.world.collider.update(1 / 60);
    this.flow.start();
  }

  jump(n) {
    this.flow.jump(n);
    this._syncFoeArrays();
  }

  kill(t) {
    if (!t || !t.alive) return false;
    let killed = false;
    if (t.kind === 'worker') {
      killed = this.workers.kill(t);
    } else {
      killed = this.defense.killUnit(t, this.burst);
    }
    if (killed) {
      this.burst.emit(t.localPos, 'fire', 12, 0.8);
      this.ctx.explode(t.localPos, 5);
      this.flow.resetProgressTimer();
    }
    return killed;
  }

  beam(P, D, L, R, thin, _hit) {
    // 1. Clip against Collider first (97 §8)
    const clippedL = this.world.collider.ray(P, D, L, this._rayOut);
    let broken = 0;

    // 2. Check shutter / hijack node
    if (this.defense.checkCoreBeam(P, D, clippedL + 4, R, thin, this.burst)) {
      broken++;
      this.flow.resetProgressTimer();
    }

    // 3. Check mooring arm actuators / shields
    const armHit = this.arms.rayHit(P, D, clippedL + 4);
    if (armHit) {
      const dmg = thin ? 2 : CONFIG.arms.actuatorHp;   // [2026-12-16] 極太は基本一発（本人）。盾が開いている時だけ当たる仕組みはそのまま（旧 10＝2フレームで破壊）
      const res = this.arms.hitActuator(armHit.arm, dmg);
      if (res === 'shielded') {
        this.burst.emit(armHit.arm.actLocalPos, 'fire', 8, 0.55);
      } else if (res === 'locked' || res === 'damaged') {
        this.burst.emit(armHit.arm.actLocalPos, 'fire', 14, 0.9);
        this.flow.resetProgressTimer();
        if (res === 'locked') broken++;
      }
    }

    // 4. Check workers + hostiles
    this._syncFoeArrays();
    const beamR = R || 10;
    const dmg = thin ? 1 : 12;
    for (let i = 0; i < this._foes.length; i++) {
      const f = this._foes[i];
      if (!f.alive) continue;
      const dx = f.localPos.x - P.x;
      const dy = f.localPos.y - P.y;
      const dz = f.localPos.z - P.z;
      const s = dx * D.x + dy * D.y + dz * D.z;
      if (s < 0 || s > clippedL + f.r) continue;
      const px = P.x + D.x * s - f.localPos.x;
      const py = P.y + D.y * s - f.localPos.y;
      const pz = P.z + D.z * s - f.localPos.z;
      const rr = f.r + beamR;
      if (px * px + py * py + pz * pz <= rr * rr) {
        if (f.kind === 'worker') {
          if (this.workers.damage(f, dmg)) {
            broken++;
            this.burst.emit(f.localPos, 'fire', 10, 0.7);
            this.ctx.explode(f.localPos, 4);
          } else {
            this.burst.emit(f.localPos, 'fire', 4, 0.4);
          }
          this.flow.resetProgressTimer();
        } else if (this.defense.hitUnit(f, dmg, this.burst)) {
          broken++;
          this.ctx.explode(f.localPos, 5);
          this.flow.resetProgressTimer();
        }
      }
    }
    return broken;
  }

  groundAt(lx, lz, ly) {
    let bestY = null;
    for (let i = 0; i < this._standables.length; i++) {
      const s = this._standables[i];
      if (lx >= s.x0 && lx <= s.x1 && lz >= s.z0 && lz <= s.z1) {
        if (ly == null || ly >= s.y - 6) {
          if (bestY === null || s.y > bestY) bestY = s.y;
        }
      }
    }
    return bestY;
  }

  update(dt) {
    if (dt <= 0) return 'run';
    const pl = this.ctx.player;
    if (pl && pl.pos) this._pLocal.copy(pl.pos).sub(this.base);
    else this._pLocal.set(...CONFIG.spawn);

    const cam = this.ctx.camera;
    if (cam && cam.position) this._camLocal.copy(cam.position).sub(this.base);
    else this._camLocal.copy(this._pLocal);

    const wUnits = Array.isArray(this.ctx.wing) ? this.ctx.wing : (this.ctx.wing && this.ctx.wing.units);
    let haruPos = null;
    if (wUnits && wUnits[0] && wUnits[0].pos) {
      this._haruLocal.copy(wUnits[0].pos).sub(this.base);
      haruPos = this._haruLocal;
    }

    // 1. World broadphase culling & collider matrix update
    this.world.updateColliderCulling(this._pLocal);
    this.world.updateBraceCulling(this._camLocal);
    this.world.collider.update(dt);

    // 2. Actors
    this.arms.update(dt, this.workers.aliveOnArm);
    this.workers.update(dt, this.burst, this._camLocal);
    const pVel = pl && pl.vel ? pl.vel : null;
    this.defense.update(dt, this._pLocal, pVel, haruPos, this.ctx.hitPlayer);

    // 3. Cine & lights
    this.cine.update(dt);
    this.world.updateRealLights(this._pLocal, this.cine.chaseActive || this.flow.phase === 4, this.cine.lightsOutDone);
    this.burst.update(dt);

    // 4. Flow
    const status = this.flow.update(dt, this._pLocal);
    this._syncFoeArrays();

    // 5. Standable MS surfaces & sphere push-out (97 §8)
    if (pl && pl.form === 'ms' && !pl.xf) {
      const sy = this.groundAt(this._pLocal.x, this._pLocal.z, this._pLocal.y);
      if (sy != null && this._pLocal.y >= sy - 4 && this._pLocal.y <= sy + 18) {
        this._surfPt.set(this._pLocal.x, sy, this._pLocal.z);
        this.ctx.surface(this._surfPt, this._surfN, this._surfVel);
      }
    }

    if (this.world.collider.push(this._pLocal, CONFIG.playerRadius, this._pushOut)) {
      const depth = this._pushOut.length();
      if (depth > 0.001) {
        const gain = 1 / Math.max(dt, 1 / 120);
        this.ctx.push(this._pushOut.x * gain, this._pushOut.y * gain, this._pushOut.z * gain);
        if (depth > CONFIG.bumpDamageThreshold) {
          this.ctx.hitPlayer(0, this._pLocal, 'bump');
        }
      }
    }

    return status;
  }

  dispose() {
    this.flow.dispose();
    this.defense.dispose();
    this.workers.dispose();
    this.arms.dispose();
    this.burst.dispose();
    this.world.dispose();
  }
}

export default DrydockGame;
