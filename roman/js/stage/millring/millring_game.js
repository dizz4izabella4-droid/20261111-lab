// millring_game.js — Glue (StageGame) for `millring`.
// Coordinates actors, cine, and flow in exact order 5a..5i. Zero per-frame allocations.

import { CONFIG } from './millring_config.js';
import { MillringActors } from './millring_actors.js';
import { MillringCine } from './millring_cine.js';
import { MillringFlow } from './millring_flow.js';

export const PLAYER_R = CONFIG.player.radius;

export class MillringGame {
  constructor(ctx, plant, belt) {
    this.ctx = ctx;
    this.THREE = ctx.THREE;
    this.plant = plant;
    this.belt = belt;
    this.pc = ctx.pc != null ? !!ctx.pc : !ctx.phone;

    const T = this.THREE;
    this.base = ctx.base || new T.Vector3();
    this._started = false;

    const fxOpts = {
      pc: this.pc,
      base: this.base,
      explode: ctx.explode ? (p, s, c) => ctx.explode(p, s, c) : null,
      shake: ctx.shake ? (k) => ctx.shake(k) : null,
      hitPlayer: ctx.hitPlayer ? (d, p, k) => ctx.hitPlayer(d, p, k) : null,
    };

    this.actors = new MillringActors(T, plant, belt, fxOpts);
    this.cine = new MillringCine(T, plant, this.actors.burst, fxOpts);
    this.flow = new MillringFlow(ctx, plant, this.actors, this.cine);

    this._pLocal = new T.Vector3();
    this._pVel = new T.Vector3();
  }

  get phase() { return this.flow.phase; }
  get foes() { return this.actors.foes; }
  get rinFoes() { return this.actors.rinFoes; }
  get props() { return null; }
  get slugPoolSize() { return this.actors.slugPoolSize; }
  get activeSlugCount() { return this.actors.activeSlugCount; }
  get omega() { return this.actors.omega; }
  get omegaTarget() { return this.actors.omegaTarget; }
  get collider() { return this.actors.collider; }
  get outline() { return this.cine.outline; }

  start() {
    if (this._started) return;
    this._started = true;

    const hostGroup = this.plant.ringFrame.parent || this.ctx.stageScene || this.ctx.scene;
    this.actors.attachTo(hostGroup);

    if (this.ctx.space) {
      if (typeof this.ctx.space.tint === 'function') {
        this.ctx.space.tint(CONFIG.dest.spaceTintColor, CONFIG.dest.spaceTintAmount);
      }
      if (typeof this.ctx.space.altitude === 'function') {
        this.ctx.space.altitude(CONFIG.dest.spaceAltitude);
      }
    }

    this.actors.initFrame();
    this.flow.start();
  }

  jump(n) {
    this.flow.jump(n);
  }

  kill(t) {
    return this.actors.kill(t);
  }

  beam(P, D, L, R, thin, _hit) {
    const broken = this.actors.beam(P, D, L, R, thin, this.flow.allowCoreHit());
    this.flow.onBeamResult();
    return broken;
  }

  update(dt) {
    if (this.flow.done) return 'done';
    if (!(dt > 0)) return 'run';

    const pl = this.ctx.player;
    const sp = CONFIG.spawn.pos;
    if (pl && pl.pos) this._pLocal.copy(pl.pos).sub(this.base);
    else this._pLocal.set(sp[0], sp[1], sp[2]);

    if (pl && pl.vel) this._pVel.copy(pl.vel);
    else this._pVel.set(0, 0, 0);

    const isMS = !!(pl && pl.form === 'ms' && !pl.xf);

    // 5a. Spin
    this.actors.stepSpin(dt);

    // 5b. Player in ring frame
    this.actors.updatePlayerRingFrame(this._pLocal);

    // 5c. Collision push-out
    this.actors.resolveCollision(this._pLocal, pl, isMS, this.ctx);

    // 5d. Spin gravity, standing (surface), co-rotation assist
    this.actors.updateSpinPhysics(this._pLocal, this._pVel, pl, isMS, this.ctx);
    this.flow.onStandingUpdated();

    // 5e. Ore slugs
    this.actors.updateSlugs(dt, this._pLocal, this.flow.isSlugPowered(), this.ctx);
    this.flow.onSlugsUpdated();

    // 5f. Pads/hatches + Phase machine + staged cine moments
    this.actors.updatePadsAndHatches(dt, isMS);
    if (this.flow.updatePhase(dt, this._pLocal) === 'done') return 'done';

    // 5g. Omega easing + foes, bolts, rocks, dust, outline, burst
    this.actors.easeOmega(dt);
    this.actors.updateFoesAndBelt(dt, this._pLocal, this._pVel, this.ctx.camera);
    this.cine.updateOutline(dt);

    // 5h. Wingmen goals
    this.flow.updateWingmen(this._pLocal);

    // 5i. HUD markers & bars
    this.flow.updateHud(this._pLocal);

    return 'run';
  }

  dispose() {
    this.cine.dispose();
    this.actors.dispose();
  }
}
