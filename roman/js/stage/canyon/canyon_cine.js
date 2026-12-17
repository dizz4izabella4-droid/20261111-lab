// Layer 4 (cine): Staged moments, Hakuro emissive tinting, bursts/shakes, and particle FX for "canyon".
// Flow decides when moments happen and calls cine.play(name, data).

import { CONFIG, TIER } from './canyon_config.js';

const FX_CFG = CONFIG.fx;
const SC = CONFIG.actors.fxScales;
const WING_CFG = CONFIG.flow.wing;
const GT_CFG = CONFIG.actors.gate;

export class CanyonCine {
  constructor(opts) {
    const THREE = opts.THREE;
    this.fx = opts.fx || null;
    this.ctx = opts.ctx;
    this.pc = opts.pc !== false;
    this._tier = this.pc ? TIER.pc : TIER.phone;
    this._gateRumbleTimer = 0;

    const V3 = THREE.Vector3;
    this._blobItems = [
      { pos: new V3(), radius: FX_CFG.blobRadii[0] },
      { pos: new V3(), radius: FX_CFG.blobRadii[1] },
      { pos: new V3(), radius: FX_CFG.blobRadii[2] },
    ];

    // Collect Hakuro emissive materials for Phase 4 red tint / restore
    this._hakuroEmissives = [];
    this._hakuroTinted = false;
    if (opts.hakuro && opts.hakuro.group) {
      const seen = new Set();
      opts.hakuro.group.traverse((obj) => {
        if (!obj || !obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (let i = 0; i < mats.length; i++) {
          const m = mats[i];
          if (!m || seen.has(m)) continue;
          seen.add(m);
          if (m.emissive && m.emissive.getHex() !== 0) {
            this._hakuroEmissives.push({ mat: m, origHex: m.emissive.getHex() });
          }
        }
      });
    }
  }

  get busy() {
    return this._gateRumbleTimer > 0;
  }

  setHakuroTint(red) {
    if (this._hakuroTinted === red) return;
    this._hakuroTinted = red;
    for (let i = 0; i < this._hakuroEmissives.length; i++) {
      const e = this._hakuroEmissives[i];
      e.mat.emissive.setHex(red ? CONFIG.palette.hakuroRedTint : e.origHex);
    }
  }

  play(name, pos) {
    const t = this._tier;
    if (name === 'foe_kill') {
      if (this.fx && pos) this.fx.burst.emit(pos, 'fire', t.killBurstCount, SC.killBurstScale);
      if (this.ctx && pos) this.ctx.explode(pos, SC.killExplodeRadius);
    } else if (name === 'arch_break') {
      if (this.fx && pos) this.fx.burst.emit(pos, 'shards', t.archBurstCount, SC.archBurstScale);
      if (this.ctx) this.ctx.shake(SC.archShake);
    } else if (name === 'dam_break') {
      if (this.fx && pos) this.fx.burst.emit(pos, 'shards', t.damBurstCount, SC.damBurstScale);
      if (this.ctx) this.ctx.shake(SC.damShake);
    } else if (name === 'serac_break') {
      if (this.fx && pos) this.fx.burst.emit(pos, 'shards', t.seracBurstCount, SC.seracBreakBurstScale);
    } else if (name === 'serac_land') {
      if (this.fx && pos) this.fx.burst.emit(pos, 'dust', t.seracBurstCount, SC.seracLandBurstScale);
      if (this.ctx) this.ctx.shake(SC.seracLandShake);
    } else if (name === 'gate_open') {
      this._gateRumbleTimer = GT_CFG.openDuration;
    } else if (name === 'gate_shake') {
      if (this.ctx) this.ctx.shake(SC.gateShake);
    } else if (name === 'port_occupy') {
      this.setHakuroTint(true);
    } else if (name === 'port_clear') {
      this.setHakuroTint(false);
    }
  }

  onStepDown(step) {
    if (step === 1 && this.fx) {
      this.fx.sparkles.setScale(FX_CFG.stepDownScale);
      this.fx.curtains.setScale(FX_CFG.stepDownScale);
    }
  }

  particleCount() {
    const fx = this.fx;
    if (!fx) return 0;
    return fx.streaks.alive + fx.curtains.alive + fx.burst.alive + fx.sparkles.alive;
  }

  maxParticles() {
    const fx = this.fx;
    if (!fx) return 0;
    return fx.streaks.max + fx.curtains.max + fx.burst.max + fx.sparkles.max;
  }

  update(dt, camLocal, pLocal, wUnits, base, groundFn) {
    if (this._gateRumbleTimer > 0) {
      this._gateRumbleTimer = Math.max(0, this._gateRumbleTimer - dt);
    }
    if (!this.fx) return;

    this.fx.streaks.update(dt, camLocal);
    if (this.fx.blizzard) this.fx.blizzard.update(dt);
    if (this.fx.tanks) this.fx.tanks.update(dt);
    this.fx.curtains.update(dt);
    this.fx.burst.update(dt);
    this.fx.sparkles.update(dt, camLocal, groundFn);

    this._blobItems[0].pos.copy(pLocal);
    if (wUnits && wUnits[0] && wUnits[0].pos) {
      this._blobItems[1].pos.copy(wUnits[0].pos).sub(base);
    } else {
      this._blobItems[1].pos.set(
        pLocal.x - WING_CFG.fallbackWingOffX,
        pLocal.y,
        pLocal.z + WING_CFG.fallbackWingOffZ,
      );
    }
    if (wUnits && wUnits[1] && wUnits[1].pos) {
      this._blobItems[2].pos.copy(wUnits[1].pos).sub(base);
    } else {
      this._blobItems[2].pos.set(
        pLocal.x + WING_CFG.fallbackWingOffX,
        pLocal.y,
        pLocal.z + WING_CFG.fallbackWingOffZ,
      );
    }
    this.fx.blob.update(this._blobItems, groundFn);
  }

  dispose() {
    this.setHakuroTint(false);
    if (this.fx) {
      this.fx.streaks.dispose();
      if (this.fx.blizzard) this.fx.blizzard.dispose();
      if (this.fx.tanks) this.fx.tanks.dispose();
      this.fx.curtains.dispose();
      this.fx.burst.dispose();
      this.fx.sparkles.dispose();
      this.fx.blob.dispose();
    }
  }
}
