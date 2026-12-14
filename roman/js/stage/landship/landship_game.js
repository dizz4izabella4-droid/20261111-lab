// Landship StageGame glue: wires actors, cine, and flow to the StageHost contract.
// Glue layer: no numbers, no meshes, no layer logic.

import { LandshipActors } from './landship_actors.js';
import { createCine } from './landship_cine.js';
import { CONFIG } from './landship_config.js';
import { LandshipFlow } from './landship_flow.js';

export class LandshipGame {
  constructor(ctx, parts = {}) {
    this.ctx = ctx;
    this.THREE = ctx.THREE;
    this.parts = parts;
    this.ship = parts.ship;
    this.pc = ctx.pc !== undefined ? !!ctx.pc : true;
    this.base = ctx.base || new this.THREE.Vector3();
    this.perfPoints = parts.perfPoints || [];

    this._tmpEmit = new this.THREE.Vector3();
    const onHitPlayer = (dmg, lpos, kind) => {
      if (this.ctx && typeof this.ctx.hitPlayer === 'function') {
        this.ctx.hitPlayer(dmg, lpos, kind);
      }
    };
    const onExplode = (pos, size, tint) => {
      if (this.ctx && typeof this.ctx.explode === 'function') {
        this.ctx.explode(pos, size, tint);
      }
    };
    const onShake = (k) => {
      if (this.ctx && typeof this.ctx.shake === 'function') {
        this.ctx.shake(k);
      }
    };

    this.actors = new LandshipActors(this.THREE, {
      ship: this.ship,
      base: this.base,
      stageScene: ctx.stageScene,
      fogU: parts.fogU,
      pc: this.pc,
      burst: parts.burst,
      createMover: (name, boxes) => ctx.mover(name, boxes),
      onShipStep: parts.onShipStep,
      onHitPlayer,
      onExplode,
      onShake,
    });

    this.cine = createCine(this.THREE, this.ship, this.ctx, {
      burst: this.actors.burst,
      shipBoxes: this.actors.shipBoxes,
      getShipPos: () => this._tmpEmit.set(this.actors.shipX, this.actors.shipY, 0),
      onSplit: () => this.actors.markSplit(),
    });

    this.flow = new LandshipFlow(this.ctx, this.actors, this.cine);
  }

  get phase() { return this.flow.phase; }
  get foes() { return this.actors.foes; }
  get rinFoes() { return this.actors.rinFoes; }
  get props() { return null; }

  get shipX() { return this.actors.shipX; }
  get shipY() { return this.actors.shipY; }
  get v() { return this.actors.v; }
  get shipBoxes() { return this.actors.shipBoxes; }
  get mover() { return this.actors.mover; }
  get turrets() { return this.actors.turrets; }
  get covers() { return this.actors.covers; }
  get hubs() { return this.actors.hubs; }
  get valves() { return this.actors.valves; }
  get core() { return this.actors.core; }
  get swarms() { return this.actors.swarms; }
  get enemyPool() { return this.actors.enemyPool; }
  get bolts() { return this.actors.bolts; }
  get burst() { return this.actors.burst; }
  get breakup() { return this.cine.breakup; }

  start() {
    this.flow.start();
  }

  update(dt, playerOverride) {
    return this.flow.update(dt, playerOverride);
  }

  kill(t) {
    return this.flow.kill(t);
  }

  beam(P, D, L, R, thin, _hit) {
    return this.flow.beam(P, D, L, R, thin);
  }

  groundAt(lx, lz, ly) {
    return this.actors.groundAt(lx, lz, ly);
  }

  jump(n) {
    this.flow.jump(n);
  }

  particleCount() {
    let n = this.actors.particleCount() + this.cine.particleCount();
    if (this.parts && typeof this.parts.particleCount === 'function') {
      n += this.parts.particleCount();
    }
    return n;
  }

  onStepDown(step, _name) {
    if (step === 1) {
      const s = CONFIG.flow.stepDownParticleScale;
      this.actors.setParticleScale(s);
      this.cine.setParticleScale(s);
      if (this.parts && typeof this.parts.setParticleScale === 'function') {
        this.parts.setParticleScale(s);
      }
    }
  }

  dispose() {
    this.flow.dispose();
    this.cine.dispose();
    this.actors.dispose();
  }
}
