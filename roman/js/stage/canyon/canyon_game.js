// Glue layer: StageGame coordinator for the "canyon" ground stage (WHITE VEIN).
// Wires CanyonActors, CanyonCine, and CanyonFlow in the exact original update order.
// Keeps the same exported names and signatures as before the layer split.

import { CONFIG } from './canyon_config.js';
import { CanyonActors, computeSeracDropX } from './canyon_actors.js';
import { CanyonCine } from './canyon_cine.js';
import { CanyonFlow } from './canyon_flow.js';
import { CanyonDevGuide } from './canyon_devguide.js';
import { cx as aiCx, sOfZ as aiSOfZ, zOfS as aiZOfS, canyonFloor as aiFloor } from './canyon_world_shape.js';   // [2026-12-17] 自動操縦の道しるべ   // [2026-12-15] 開発者モードだけ：想定ルートと見どころ

export { computeSeracDropX };

const SPN = CONFIG.coords.spawn;
const DEF_VEL = CONFIG.flow.defaultPlayerVel;

export class CanyonGame {
  constructor(ctx, parts) {
    this.ctx = ctx;
    this.THREE = ctx.THREE;
    this.parts = parts;
    this.canyon = parts.canyon;
    this.stage = parts.stage;
    this.fx = parts.fx;
    this.pc = ctx.pc !== false;
    this.perfPoints = parts.perfPoints || [];

    const V3 = this.THREE.Vector3;
    this._pLocal = new V3();
    this._pVel = new V3();

    const fogU = this.stage ? this.stage.fogU : null;
    const stageScene = ctx.stageScene || (this.stage ? this.stage.scene : null);

    this.actors = new CanyonActors({
      THREE: this.THREE,
      canyon: this.canyon,
      mats: parts.mats,
      base: ctx.base,
      fogU,
      stageScene,
      pc: this.pc,
      portPodPositions: parts.portPodPositions,
      boxApi: {
        addBoxes: (list) => ctx.addBoxes(list),
        removeBoxes: (list) => ctx.removeBoxes(list),
        mover: (name, boxes) => ctx.mover(name, boxes),
      },
    });

    this.cine = new CanyonCine({
      THREE: this.THREE,
      fx: this.fx,
      hakuro: parts.hakuro,
      ctx,
      pc: this.pc,
    });

    this.devGuide = new CanyonDevGuide({ THREE: this.THREE, ctx, stageScene });   // [2026-12-15] 普段は何も作らない

    this.flow = new CanyonFlow({
      ctx,
      actors: this.actors,
      cine: this.cine,
      canyon: this.canyon,
    });
  }

  get phase() {
    return this.flow.phase;
  }

  get foes() {
    return this.actors.foes;
  }

  get rinFoes() {
    return this.actors.rinFoes;
  }

  get props() {
    return null;
  }

  particleCount() {
    return this.cine.particleCount();
  }

  maxParticles() {
    return this.cine.maxParticles();
  }

  start() {
    this.flow.start();
  }

  jump(n) {
    this.flow.jump(n);
  }

  onStepDown(step) {
    this.cine.onStepDown(step);
  }

  kill(t) {
    const killed = this.actors.kill(t);
    if (killed) {
      this.cine.play('foe_kill', t.localPos);
    }
    return killed;
  }

  beam(P, D, L, R, thin, _hit) {
    const res = this.actors.hitBeam(P, D, L, R, thin);
    this.flow.onBeamResult(res);
    return res.killed;
  }

  groundAt(lx, lz, ly) {
    return this.actors.groundAt(lx, lz, ly);
  }

  /** [2026-12-17] 自動操縦（撮影モードのお手本）の道しるべ：今いる所から ahead m 先の、谷の中の点（行き先の中の座標）。谷を抜けたら null */
  aiRoute(lx, ly, lz, ahead, out) {
    const s = Math.max(0, aiSOfZ(lz)) + ahead, z = aiZOfS(s);
    if (z < CONFIG.coords.finishZ) return null;
    return out.set(aiCx(z), aiFloor(s) + 70, z);
  }

  update(dt, playerOverride) {
    if (this.flow.done) return 'done';
    if (dt <= 0) return 'run';

    const pl = playerOverride || this.ctx.player;
    if (pl && pl.pos) {
      this._pLocal.copy(pl.pos).sub(this.ctx.base);
    } else {
      this._pLocal.set(SPN[0], SPN[1], SPN[2]);
    }
    if (pl && pl.vel) {
      this._pVel.copy(pl.vel);
    } else {
      this._pVel.set(DEF_VEL[0], DEF_VEL[1], DEF_VEL[2]);
    }

    const status = this.flow.update(dt, this._pLocal, this._pVel, pl);
    this.devGuide.update(this._pLocal);   // [2026-12-15] 開発者モードだけ
    if (status === 'done') return 'done';

    this.actors.updateChunks(dt);

    const camLocal = (this.stage && this.stage.cam) ? this.stage.cam.position : this._pLocal;
    this.canyon.update(camLocal);

    const wUnits = Array.isArray(this.ctx.wing)
      ? this.ctx.wing
      : (this.ctx.wing && this.ctx.wing.units ? this.ctx.wing.units : null);
    this.cine.update(dt, camLocal, this._pLocal, wUnits, this.ctx.base, this.parts.groundFn);

    return 'run';
  }

  dispose() {
    this.devGuide.dispose();
    this.cine.dispose();
    this.actors.dispose();
    this.canyon.dispose();
    if (this.parts.mats && this.parts.mats.dispose) this.parts.mats.dispose();
    if (this.stage && this.stage.dispose) this.stage.dispose();
  }
}
