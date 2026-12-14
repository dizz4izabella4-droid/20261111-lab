// comet_cine.js — Layer 5 (cine) for COLD WAKE (stage id: comet).
// Staged cinematic moments invoked by comet_flow.js via play(name):
//   'eruption' (J0 fires 3 s after 4th cable cut)
//   'flip'     (rig tumbles 180 deg within 4.5 s via rig.setFlip)
//   'breakup'  (rig breaks apart over 6 s via rig.setBreakUp + Burst/Sparkles)
//   'gold'     (all 5 jets fire, tail turns gold, space tinted #FFD890)
//   'finish'   (end-card timing + ctx.end('clear'))
// Never decides when moments happen; notifies flow via onDone(name).

import { CONFIG, TIER } from './comet_config.js';
import { Burst, Sparkles } from '../stage_fx.js';

export class CometCine {
  constructor(THREE, tier = TIER.pc, deps = {}) {
    this.THREE = THREE;
    this.tier = tier || TIER.pc;
    this.jets = deps.jets || null;
    this.rig = deps.rig || null;
    this.world = deps.world || null;
    this.ctx = deps.ctx || null;
    this.onDone = typeof deps.onDone === 'function' ? deps.onDone : null;

    this.group = new THREE.Group();
    this.group.name = 'comet_cine_fx';

    this.burst = new Burst(THREE, { pc: this.tier.pc, max: this.tier.burstMax });
    this.burst.gravity = 0;
    this.group.add(this.burst.mesh);

    this.sparkles = new Sparkles(THREE, { pc: this.tier.pc, max: this.tier.sparklesMax });
    if (this.tier.pc && this.tier.sparklesMax > 0) {
      this.group.add(this.sparkles.mesh);
    }

    // Active moment state
    this.activeName = null;
    this.busy = false;
    this.timer = 0;
    this.duration = 0;
    this._burstAcc = 0;
    this._erupted = false;
    this._rng = CONFIG.chunks.seed >>> 0;

    // Preallocated scratch vector (zero per-frame allocation)
    this._tmpPos = new THREE.Vector3();
  }

  _rand() {
    this._rng = (this._rng * CONFIG.math.lcgMul + CONFIG.math.lcgAdd) >>> 0;
    return (this._rng >>> CONFIG.math.lcgShift) / CONFIG.math.lcgDiv;
  }

  get particleCount() {
    return this.burst.alive + this.sparkles.alive;
  }

  play(name) {
    const cCfg = CONFIG.cine;
    this.activeName = name;
    this.busy = true;
    this.timer = 0;
    this._burstAcc = 0;
    this._erupted = false;

    if (name === 'eruption') {
      this.duration = cCfg.eruptionDelay;
    } else if (name === 'flip') {
      this.duration = cCfg.flipDuration;
    } else if (name === 'breakup') {
      this.duration = cCfg.breakupDuration;
      if (this.jets && typeof this.jets.setRateScale === 'function') {
        this.jets.setRateScale(CONFIG.jets.plumeBurstHalfScale);
      }
      this._emitRigBurst();
    } else if (name === 'gold') {
      this.duration = cCfg.goldPhaseDuration;
      if (this.jets) {
        this.jets.setGold(true);
        this.jets.eruptAll(cCfg.goldJetsDuration);
      }
      if (this.world && typeof this.world.setGold === 'function') {
        this.world.setGold(true);
      }
      if (this.ctx && this.ctx.space && typeof this.ctx.space.tint === 'function') {
        this.ctx.space.tint(cCfg.spaceTintColor, cCfg.spaceTintK);
      }
    } else if (name === 'finish') {
      this.duration = cCfg.finishCardDelay;
    } else {
      this.busy = false;
      this.activeName = null;
      this.duration = 0;
    }
  }

  _emitRigBurst() {
    const cCfg = CONFIG.cine;
    const spread = CONFIG.rig.breakupSpread;
    const basePos = this.rig ? this.rig.pos : this._tmpPos.set(0, 0, 0);
    this._tmpPos.set(
      basePos.x + (this._rand() - 0.5) * spread,
      basePos.y + (this._rand() - 0.5) * spread,
      basePos.z + (this._rand() - 0.5) * spread,
    );
    const count = this.tier.pc ? cCfg.breakupBurstCountPC : cCfg.breakupBurstCountPhone;
    this.burst.emit(this._tmpPos, 'shards', count, cCfg.breakupBurstScale);
    if (this.ctx) {
      if (typeof this.ctx.explode === 'function') {
        this.ctx.explode(this._tmpPos, cCfg.explosionSizeLarge);
      }
      if (typeof this.ctx.shake === 'function') {
        this.ctx.shake(cCfg.breakupShake);
      }
    }
  }

  _finishCurrent() {
    const doneName = this.activeName;
    if (doneName === 'eruption') {
      if (this.jets && typeof this.jets.erupt === 'function') {
        this.jets.erupt(CONFIG.rig.jetIndex);
      }
    } else if (doneName === 'flip') {
      if (this.rig && typeof this.rig.setFlip === 'function') {
        this.rig.setFlip(1);
      }
    } else if (doneName === 'breakup') {
      if (this.rig && typeof this.rig.setBreakUp === 'function') {
        this.rig.setBreakUp(1);
      }
      if (this.jets && typeof this.jets.setRateScale === 'function') {
        this.jets.setRateScale(1);
      }
    } else if (doneName === 'finish') {
      if (this.ctx && typeof this.ctx.end === 'function') {
        this.ctx.end('clear');
      }
    }

    this.activeName = null;
    this.busy = false;
    this.timer = 0;
    this.duration = 0;

    if (this.onDone) {
      this.onDone(doneName);
    }
  }

  update(dt, localCamPos) {
    if (dt <= 0) return;

    this.burst.update(dt);
    if (this.tier.pc && this.tier.sparklesMax > 0 && localCamPos) {
      this.sparkles.update(dt, localCamPos, null);
    }

    // Keep jet emission rate at half while burst particles are alive (design §12)
    if (this.jets && typeof this.jets.setRateScale === 'function') {
      const scale = this.burst.alive > 0 ? CONFIG.jets.plumeBurstHalfScale : 1;
      this.jets.setRateScale(scale);
    }

    if (!this.busy || !this.activeName) return;

    this.timer += dt;
    const t = this.duration > 0 ? Math.min(1, this.timer / this.duration) : 1;

    if (this.activeName === 'flip') {
      if (this.rig && typeof this.rig.setFlip === 'function') {
        this.rig.setFlip(t);
      }
    } else if (this.activeName === 'breakup') {
      if (this.rig && typeof this.rig.setBreakUp === 'function') {
        this.rig.setBreakUp(t);
      }
      this._burstAcc += dt;
      if (this._burstAcc >= CONFIG.cine.breakupBurstEvery) {
        this._burstAcc -= CONFIG.cine.breakupBurstEvery;
        this._emitRigBurst();
      }
    }

    if (this.timer >= this.duration) {
      this._finishCurrent();
    }
  }

  dispose() {
    this.burst.dispose();
    this.sparkles.dispose();
  }
}
