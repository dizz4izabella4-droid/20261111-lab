// Layer 5: Staged cinematic moments for Orbital Elevator (`tether`) stage (G35).
// Manages named moments (mio_scan outline ping, atmosphere altitude/glow, phase-6 upward lamp chase).
// Never decides when a moment happens — flow calls cine.play(name, ...).

import { clamp } from '../../util.js';
import { Outline } from '../stage_outline.js';
import { CONFIG } from './tether_config.js';

export class TetherCine {
  /**
   * @param {object} THREE
   * @param {object} [opts] - { space }
   */
  constructor(THREE, opts = {}) {
    this.THREE = THREE;
    this._space = opts.space || null;
    this._outline = null;

    this._scanTimer = 0;
    this._upChaseActive = false;
    this._upChaseT = 0;
    this.upChase = -1;
    this.endReady = false;
  }

  get busy() {
    return this._scanTimer > 0 || (this._upChaseActive && !this.endReady);
  }

  init() {
    const fl = CONFIG.flow;
    this._outline = new Outline(this.THREE, {
      width: fl.outlineWidth,
      color: CONFIG.palette.outlineColor,
      opacity: fl.outlineOpacity,
    });
    if (this._space) {
      this._space.altitude(CONFIG.altitude.maxKm);
      this._space.tint(CONFIG.palette.glowTint, 0);
    }
  }

  /**
   * Trigger a named staged moment.
   * @param {'mio_scan'|'up_chase'} name
   * @param {Array} [targets] - meshes for 'mio_scan'
   */
  play(name, targets) {
    if (name === 'mio_scan') {
      const dur = CONFIG.flow.p0OutlineDur;
      this._scanTimer = dur;
      if (this._outline && targets) {
        this._outline.show(targets, CONFIG.palette.outlineColor, dur);
      }
      return true;
    }
    if (name === 'up_chase') {
      this._upChaseActive = true;
      this._upChaseT = 0;
      this.upChase = 0;
      this.endReady = false;
      return true;
    }
    return false;
  }

  reset(upChaseActive = false) {
    this._scanTimer = 0;
    this._upChaseActive = upChaseActive;
    this._upChaseT = 0;
    this.upChase = upChaseActive ? 0 : -1;
    this.endReady = false;
  }

  updateAtmosphere(py, altKmVal) {
    if (!this._space) return;
    const al = CONFIG.altitude;
    this._space.altitude(altKmVal);
    const glowK = al.glowMaxK * clamp((-py - al.glowStartDepth) / al.glowSpanY, 0, 1);
    this._space.tint(CONFIG.palette.glowTint, glowK);
  }

  update(dt) {
    if (this._outline) this._outline.update(dt);
    if (this._scanTimer > 0) {
      this._scanTimer = Math.max(0, this._scanTimer - dt);
    }
    if (this._upChaseActive) {
      this._upChaseT += dt;
      this.upChase = clamp(this._upChaseT / CONFIG.flow.p6UpChaseDur, 0, 1);
      if (this._upChaseT >= CONFIG.flow.p6EndTime) {
        this.endReady = true;
      }
    }
  }

  dispose() {
    if (this._outline) this._outline.dispose();
  }
}
