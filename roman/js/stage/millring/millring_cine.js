// millring_cine.js — Layer 5 (cine) for `millring`.
// Staged visual moments: Mio outline scan, drive seam sparks, ring-stop shudder,
// rail chase light, and 12 s coil chain explosions + plant dark + asteroid drift.
// Never decides when a moment happens (flow calls cine.play(name)). Zero per-frame allocations.

import { Outline } from '../stage_outline.js';
import { CONFIG, TIER } from './millring_config.js';

const CINE = CONFIG.cine;
const COL = CONFIG.colors;
const RING = CONFIG.ring;
const RAIL = CONFIG.rail;
const AST = CONFIG.asteroid;

export class MillringCine {
  constructor(THREE, plant, burst, opts = {}) {
    this.THREE = THREE;
    this.plant = plant;
    this.burst = burst;
    this.pc = opts.pc != null ? !!opts.pc : true;
    this.tier = this.pc ? TIER.pc : TIER.phone;
    this._explode = opts.explode || null;
    this._shake = opts.shake || null;

    this.outline = new Outline(THREE, { width: CINE.outlineWidth, color: COL.outline });
    this._outlineTargets = [
      plant.drives[0].housing,
      plant.drives[1].housing,
      plant.drives[2].housing,
      plant.core,
    ];

    this._t = 0;
    this._mode = 'normal';
    this._stopShakeTimer = 0;
    this._seamSparkTimer = 0;
    this._chainTimer = 0;
    this._chainBlown = 0;
    this._plantDark = false;
    this._tmpA = new THREE.Vector3();
  }

  get busy() {
    return (
      this.outline.active ||
      this._stopShakeTimer > 0 ||
      this._seamSparkTimer > 0 ||
      (this._mode === 'chain' && !this._plantDark)
    );
  }

  get plantDark() { return this._plantDark; }
  get chainBlown() { return this._chainBlown; }

  play(name) {
    if (name === 'mio_scan') {
      this.outline.show(this._outlineTargets, COL.outline, CINE.mioScanDuration);
    } else if (name === 'seam_sparks') {
      this._seamSparkTimer = CINE.seamSparkDuration;
    } else if (name === 'ring_stop') {
      this._mode = 'emergency';
      this._stopShakeTimer = CINE.stopShakeDuration;
      this.plant.lamps.setMode('emergency', this._t);
      this.plant.rail.setState('bright', this._t);
    } else if (name === 'rail_chase') {
      this._mode = 'rail_chase';
      this.plant.rail.setState('chase', this._t);
    } else if (name === 'chain_explosions') {
      this._mode = 'chain';
      this._chainTimer = 0;
      this._chainBlown = 0;
      this._plantDark = false;
    } else if (name === 'normal') {
      this._mode = 'normal';
      this._stopShakeTimer = 0;
      this._chainTimer = 0;
      this._chainBlown = 0;
      this._plantDark = false;
    }
  }

  update(dt) {
    this._t += dt;

    if (this._mode === 'emergency') {
      if (this._stopShakeTimer > 0) {
        this._stopShakeTimer -= dt;
        if (this._shake) this._shake(CINE.stopShakeAmount);
      }
      this.plant.lamps.setMode('emergency', this._t);
    } else if (this._mode === 'rail_chase') {
      this.plant.rail.setState('chase', this._t);
      this.plant.lamps.setMode('emergency', this._t);
    } else if (this._mode === 'chain') {
      this._chainTimer += dt;
      const targetBlown = Math.min(RAIL.coilCount, Math.floor(this._chainTimer / CINE.chainInterval) + 1);
      while (this._chainBlown < targetBlown) {
        const z = RAIL.z0 + this._chainBlown * RAIL.coilStep;
        this._tmpA.set(0, 0, z).applyMatrix4(this.plant.ringFrame.matrixWorld);
        if (this.burst) this.burst.emit(this._tmpA, 'fire', this.tier.chainBurstCount, CINE.chainBurstScale);
        if (this._explode) this._explode(this._tmpA, CINE.chainExplodeSize, COL.explodeDrive);
        if (this._shake) this._shake(CINE.chainShake);
        this._chainBlown++;
      }
      if (this._chainBlown >= RAIL.coilCount) {
        if (!this._plantDark) {
          this._plantDark = true;
          this.plant.lamps.setMode('dark', this._t);
          this.plant.rail.setState('dark', this._t);
        }
        this.plant.asteroid.position.z -= AST.driftSpeed * dt;
      } else {
        this.plant.rail.setState('exploding', this._t, this._chainBlown);
      }
    }
  }

  updateSeamSparks(dt, theta) {
    if (this._seamSparkTimer > 0) {
      this._seamSparkTimer -= dt;
      if (this._seamSparkTimer > 0 && this.burst) {
        const sparkAng = theta + this._t * CINE.seamSparkRate;
        const r = RING.rIn - CINE.seamSparkRadialOffset;
        this._tmpA.set(Math.cos(sparkAng) * r, Math.sin(sparkAng) * r, 0);
        this.burst.emit(this._tmpA, 'fire', CINE.seamSparkCount, CINE.seamSparkScale);
      }
    }
  }

  updateOutline(dt) {
    this.outline.update(dt);
  }

  dispose() {
    this.outline.dispose();
  }
}
