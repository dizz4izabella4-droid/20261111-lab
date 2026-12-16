// Glue: StageGame wrapper for Orbital Elevator (`tether`) stage (G35).
// Wires world, actors, cine, and flow in exact 4a..4i update order with zero per-frame allocations.
// Preserves all exported names, signatures, and test-inspected properties.

import { CONFIG } from './tether_config.js';
import { TetherActors, wrapPI } from './tether_actors.js';
import { TetherCine } from './tether_cine.js';
import { TetherFlow, altKm } from './tether_flow.js';

export { altKm, wrapPI };

export class TetherGame {
  constructor(ctx, parts) {
    this.ctx = ctx;
    this.THREE = ctx.THREE;
    this.parts = parts;
    this.pc = ctx.pc != null ? !!ctx.pc : !ctx.phone;
    this.perfPoints = CONFIG.perfPoints;

    this._actors = new TetherActors(this.THREE, parts, {
      group: parts.group,
      base: ctx.base,
      pc: this.pc,
      mover: ctx.mover ? (name, boxes) => ctx.mover(name, boxes) : null,
      explode: ctx.explode ? (pos, size, tint) => ctx.explode(pos, size, tint) : null,
      shake: ctx.shake ? (k) => ctx.shake(k) : null,
      hitPlayer: ctx.hitPlayer ? (dmg, pos, kind) => ctx.hitPlayer(dmg, pos, kind) : null,
      sfx: ctx.sfx || null,   // [2026-12-16] 扉の音のため
    });
    this._cine = new TetherCine(this.THREE, { space: ctx.space });
    this._flow = new TetherFlow(ctx, this._actors, this._cine);

    // Preallocated scratch vectors (ZERO per-frame allocation)
    const V3 = this.THREE.Vector3;
    const sp = CONFIG.spawn.pos;
    this._pLocal = new V3(sp[0], sp[1], sp[2]);
    this._camLocal = new V3(sp[0], sp[1], sp[2]);
    this._haruLocal = new V3();
    this._pushOut = new V3();
  }

  get phase() {
    return this._flow.phaseN;
  }

  get phaseN() {
    return this._flow.phaseN;
  }

  get foes() {
    return this._actors.foes;
  }

  get rinFoes() {
    return this._actors.rinFoes;
  }

  get props() {
    return null;
  }

  // Backward-compatible accessors used by roman/tests/stage/tether/tether.test.mjs
  get _carVy() {
    return this._actors.carVy;
  }

  get _carStopped() {
    return this._actors.carStopped;
  }

  get _carY() {
    return this._actors.carY;
  }

  get _coreOpen() {
    return this._actors.coreOpen;
  }

  get _drillFalling() {
    return this._actors.drillFalling;
  }

  get _wave1() {
    return this._actors.wave1;
  }

  get _wave2() {
    return this._actors.wave2;
  }

  _updateCoreLocal() {
    return this._actors.updateCoreLocal();
  }

  _getHaruUnit() {
    const w = this.ctx.wing;
    if (!w) return null;
    if (Array.isArray(w)) return w[0] || null;
    if (w.units && Array.isArray(w.units)) return w.units[0] || null;
    return null;
  }

  start() {
    if (this.ctx.addBoxes && this.parts.staticBoxes) {
      this.ctx.addBoxes(this.parts.staticBoxes);
    }
    this._actors.init();
    this._cine.init();
    this._flow.start();
  }

  jump(n) {
    this._flow.jump(n);
  }

  beam(P, D, L, R = CONFIG.player.defaultBeamRadius, thin = false, _hit = null) {
    const broken = this._actors.hitBeam(P, D, L, R, thin);
    this._flow.handleActorEvents();
    return broken;
  }

  kill(t) {
    const ok = this._actors.killTarget(t, this._pLocal);
    this._flow.handleActorEvents();
    return ok;
  }

  update(dt) {
    if (this._flow.done) return 'done';
    if (dt <= 0) return 'run';

    this._flow.advanceTime(dt);
    const totalTime = this._flow.totalTime;
    const pl = this.ctx.player;
    const base = this.ctx.base;

    if (pl && pl.pos) {
      if (base) this._pLocal.copy(pl.pos).sub(base);
      else this._pLocal.copy(pl.pos);
    }
    const cam = this.ctx.camera;
    if (cam && cam.position) {
      if (base) this._camLocal.copy(cam.position).sub(base);
      else this._camLocal.copy(cam.position);
    } else {
      this._camLocal.copy(this._pLocal);
    }

    // World LOD & rail lamp shader
    this.parts.sections.update(this._camLocal);
    this.parts.lamps.update(totalTime, this._cine.upChase);

    // 4a. Altitude & Atmosphere Glow
    const py = this._pLocal.y;
    const alt = altKm(py);
    this._cine.updateAtmosphere(py, alt);

    // 4b. Cutters
    const haru = this._getHaruUnit();
    let hasHaru = false;
    if (haru && haru.pos) {
      if (base) this._haruLocal.copy(haru.pos).sub(base);
      else this._haruLocal.copy(haru.pos);
      hasHaru = true;
    }
    this._actors.updateCutters(dt, this._pLocal, hasHaru, this._haruLocal, this._flow.phaseN);

    // 4c. Car
    this._actors.updateCar(dt, totalTime);

    // 4d. Drill
    const pVel = pl && pl.vel ? pl.vel : null;
    const turretsActive = this._flow.phaseN === CONFIG.flow.maxPhase - 1;
    this._actors.updateDrill(dt, totalTime, this._pLocal, pVel, turretsActive, this.parts.staticBoxes);

    // Route actor state events raised in 4b..4d to flow
    this._flow.handleActorEvents();

    // 4e. Standing
    this._flow.updateStanding(pl, this._pLocal);

    // 4f. Drill collision push-out, swarms, FX, outline/cine
    if (this._actors.pushDrill(this._pLocal, CONFIG.player.radius, this._pushOut) && this.ctx.push) {
      const ps = CONFIG.player.pushScale;
      this.ctx.push(this._pushOut.x * ps, this._pushOut.y * ps, this._pushOut.z * ps);
    }
    this._actors.updateSwarmsAndFx(dt, this._pLocal, this.parts.staticBoxes);
    this._cine.update(dt);

    // 4g. Phase logic
    if (this._flow.updatePhase(this._pLocal, alt) === 'done') {
      return 'done';
    }

    // 4h. Wingmen goals
    this._flow.updateWingmen(py);

    // 4i. Markers and bars
    this._flow.updateHud();

    return 'run';
  }

  dispose() {
    if (this.ctx.removeBoxes && this.parts.staticBoxes) {
      this.ctx.removeBoxes(this.parts.staticBoxes);
    }
    this._actors.dispose();
    this._cine.dispose();
    if (this.parts && typeof this.parts.dispose === 'function') {
      this.parts.dispose();
    }
  }
}
