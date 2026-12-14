// [CINE G22] Five automatic "feel" moments built on top of Cine:
// E-01 Big kill (silence -> deep boom), E-02 Last enemy slow motion,
// I-01 Silence before thick laser, I-02 Ringing ears, K-01 Radio dropout.
import * as THREE from 'three';

export const FEEL = {
  bigR: 12,            // Minimum target radius (m) counted as a big kill (E-01)
  bigDuck: 0.05,       // World volume duck level on a big kill (E-01)
  bigDuckIn: 0.03,     // Seconds to ramp into big-kill silence (E-01)
  bigGap: 0.22,        // Real-time seconds of silence before the deep boom hits (E-01)
  boomHzStart: 70,     // Starting sine frequency (Hz) of the deep boom sweep (E-01)
  boomHzEnd: 32,       // Ending sine frequency (Hz) of the deep boom sweep (E-01)
  boomSec: 1.2,        // Duration (s) of the synthesized deep boom (E-01)
  boomGain: 0.9,       // Peak gain of the synthesized deep boom (E-01)
  boomAttack: 0.01,    // Attack time (s) for the boom gain envelope (E-01)
  boomTailMin: 0.0001, // Exponential decay floor for boom and ring envelopes (E-01/I-02)
  boomNoiseHz: 180,    // Lowpass cutoff frequency (Hz) for boom noise layer (E-01)
  boomNoiseGain: 0.45, // Peak gain of the filtered boom noise layer (E-01)
  boomNoiseSec: 0.7,   // Duration (s) of the filtered boom noise layer (E-01)
  fightMin: 2,         // Minimum live foes within fightR to enter a fight (E-02)
  fightR: 3000,        // Radius (m) around player that counts foes in a fight (E-02)
  fightCool: 6,        // Seconds after last nearby foe is gone before inFight clears (E-02)
  lastSlow: 0.3,       // Time scale for last-enemy slow motion (E-02)
  lastHold: 0.4,       // Real-time seconds to hold last-enemy slow motion (E-02)
  lastIn: 0.05,        // Seconds to ease into last-enemy slow motion (E-02)
  lastOut: 0.45,       // Seconds to ease out of last-enemy slow motion (E-02)
  lastCool: 8,         // Cooldown (s) between last-enemy slow-motion triggers (E-02)
  holdMin: 0.15,       // Seconds of laser charge before ducking world audio (I-01)
  chargeDuck: 0.12,    // World volume duck level while charging the thick laser (I-01)
  chargeDuckIn: 0.25,  // Seconds to ramp into laser-charge silence (I-01)
  fireUnduck: 0.04,    // Seconds to restore world audio when the thick laser fires (I-01)
  cancelUnduck: 0.3,   // Seconds to restore world audio when laser charge is cancelled (I-01)
  ringR: 120,          // Base blast distance (m per unit size) that triggers ear ringing (I-02)
  ringBigMul: 2,       // Multiplier on ringR for big-kill ear ringing distance (I-02)
  ringHz: 3600,        // High sine frequency (Hz) for ear ringing tone (I-02)
  ringGain: 0.035,     // Peak gain of the ear-ringing sine tone (I-02)
  ringAttack: 0.02,    // Attack time (s) for the ear-ringing tone (I-02)
  ringSec: 2.2,        // Fade-out duration (s) of the ear-ringing tone (I-02)
  ringDuck: 0.35,      // World volume duck level while ears are ringing (I-02)
  ringDuckIn: 0.05,    // Seconds to ramp into ear-ringing muffle (I-02)
  ringDuckMul: 0.6,    // Fraction of ringSec to hold world audio muffled (I-02)
  ringCool: 5,         // Cooldown (s) between ear-ringing triggers (I-02)
  dropR: 300,          // Maximum distance (m) for a blast or big kill to drop radio (K-01)
  dropSec: 1.4,        // Duration (s) of automatic radio dropout (K-01)
  devDropSec: 2,       // Duration (s) of dev-key radio dropout trigger (K-01)
  devKillDist: 800,    // Distance (m) in front of player for dev-key big kill test
  devKillR: 16,        // Target radius (m) for dev-key big kill test
  devBlastDist: 60,    // Distance (m) in front of player for dev-key close blast test
  devBlastSize: 1,     // Blast size for dev-key close blast test
  maxStep: 0.1,        // Maximum real-time delta step (s) processed per update
};

const _devPos = new THREE.Vector3();
const _devFwd = new THREE.Vector3();

export class Feel {
  constructor({ cine, audio, radio, player, camera, pc } = {}) {
    this.cine = cine || null;
    this.audio = audio || null;
    this.radio = radio || null;
    this.player = player || null;
    this.camera = camera || null;
    this.pc = !!pc;

    this._boomPending = false;
    this._boomT = 0;
    this._inFight = false;
    this._fightZeroT = 0;
    this._lastFoes = null;
    this._lastCoolT = 0;
    this._chargeT = 0;
    this._chargeDucked = false;
    this._ringCoolT = 0;
    this._noiseBuf = null;
    this._onKey = null;

    if (typeof window !== 'undefined' && typeof location !== 'undefined') {
      try {
        if (new URLSearchParams(location.search).get('feel') === 'test') {
          this._onKey = (e) => {
            if (!e) return;
            if (e.code === 'KeyK') {
              if (this.radio && this.radio.dropout) this.radio.dropout(FEEL.devDropSec);
            } else if (e.code === 'KeyL') {
              this._frontPoint(FEEL.devKillDist, _devPos);
              this.kill({ warden: true, pos: _devPos, r: FEEL.devKillR, alive: false });
            } else if (e.code === 'KeyJ') {
              this._frontPoint(FEEL.devBlastDist, _devPos);
              this.blast(_devPos, FEEL.devBlastSize);
            }
          };
          window.addEventListener('keydown', this._onKey);
        }
      } catch (_e) { /* non-browser environment */ }
    }
  }

  _frontPoint(dist, out) {
    const p = this.player && this.player.pos;
    if (!p) {
      out.set(0, 0, -dist);
      return out;
    }
    _devFwd.set(0, 0, -1);
    if (this.player.quat) _devFwd.applyQuaternion(this.player.quat);
    out.copy(p).addScaledVector(_devFwd, dist);
    return out;
  }

  _distSq(pos) {
    const p = this.player && this.player.pos;
    if (!p || !pos) return Infinity;
    const dx = pos.x - p.x;
    const dy = pos.y - p.y;
    const dz = pos.z - p.z;
    return dx * dx + dy * dy + dz * dz;
  }

  _triggerRing() {
    if (this._ringCoolT > 0) return;
    this._ringCoolT = FEEL.ringCool;
    this._playRing();
    if (this.cine && this.cine.duck) {
      this.cine.duck(FEEL.ringDuck, FEEL.ringDuckIn, FEEL.ringSec * FEEL.ringDuckMul);
    }
  }

  _triggerDrop() {
    if (this.radio && this.radio.speaking && this.radio.speaking() && this.radio.dropout) {
      this.radio.dropout(FEEL.dropSec);
    }
  }

  _playBoom() {
    const a = this.audio;
    if (!a || !a.ready || !a.ctx || !a.world) return;
    try {
      const ctx = a.ctx;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(FEEL.boomHzStart, now);
      osc.frequency.exponentialRampToValueAtTime(FEEL.boomHzEnd, now + FEEL.boomSec);

      gain.gain.setValueAtTime(FEEL.boomTailMin, now);
      gain.gain.linearRampToValueAtTime(FEEL.boomGain, now + FEEL.boomAttack);
      gain.gain.exponentialRampToValueAtTime(FEEL.boomTailMin, now + FEEL.boomSec);

      osc.connect(gain);
      gain.connect(a.world);
      osc.start(now);
      osc.stop(now + FEEL.boomSec);

      const len = Math.max(1, Math.floor(ctx.sampleRate * FEEL.boomNoiseSec));
      if (!this._noiseBuf || this._noiseBuf.length !== len) {
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
        this._noiseBuf = buf;
      }
      const src = ctx.createBufferSource();
      src.buffer = this._noiseBuf;
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(FEEL.boomNoiseHz, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(FEEL.boomNoiseGain, now);
      nGain.gain.exponentialRampToValueAtTime(FEEL.boomTailMin, now + FEEL.boomNoiseSec);

      src.connect(filt);
      filt.connect(nGain);
      nGain.connect(a.world);
      src.start(now);
      src.stop(now + FEEL.boomNoiseSec);
    } catch (_e) { /* audio context unavailable */ }
  }

  _playRing() {
    const a = this.audio;
    if (!a || !a.ready || !a.ctx || !a.master) return;
    try {
      const ctx = a.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(FEEL.ringHz, now);
      gain.gain.setValueAtTime(FEEL.boomTailMin, now);
      gain.gain.linearRampToValueAtTime(FEEL.ringGain, now + FEEL.ringAttack);
      gain.gain.exponentialRampToValueAtTime(FEEL.boomTailMin, now + FEEL.ringSec);

      osc.connect(gain);
      gain.connect(a.master);
      osc.start(now);
      osc.stop(now + FEEL.ringSec);
    } catch (_e) { /* audio context unavailable */ }
  }

  kill(t) {
    const isBig = !!(t && (t.warden || t.big || (t.r >= FEEL.bigR)));
    if (isBig) {
      if (this.cine && this.cine.duck) {
        this.cine.duck(FEEL.bigDuck, FEEL.bigDuckIn, FEEL.bigGap);
      }
      this._boomPending = true;
      this._boomT = FEEL.bigGap;

      const dSq = t.pos ? this._distSq(t.pos) : Infinity;
      const ringLim = FEEL.ringR * FEEL.ringBigMul;
      if (dSq < ringLim * ringLim) this._triggerRing();
      if (dSq < FEEL.dropR * FEEL.dropR) this._triggerDrop();
    }

    if (this._inFight && this._lastCoolT <= 0 && (!this.cine || !this.cine.active)) {
      const foes = this._lastFoes;
      const p = this.player && this.player.pos;
      if (foes && p) {
        const limSq = FEEL.fightR * FEEL.fightR;
        let remain = 0;
        for (let i = 0; i < foes.length; i++) {
          const f = foes[i];
          if (!f || f === t || !f.alive || !f.pos) continue;
          const dx = f.pos.x - p.x;
          const dy = f.pos.y - p.y;
          const dz = f.pos.z - p.z;
          if (dx * dx + dy * dy + dz * dz <= limSq) {
            remain = 1;
            break;
          }
        }
        if (remain === 0) {
          this._inFight = false;
          this._fightZeroT = 0;
          this._lastCoolT = FEEL.lastCool;
          if (this.cine && this.cine.slow) {
            this.cine.slow(FEEL.lastSlow, FEEL.lastHold, FEEL.lastIn, FEEL.lastOut);
          }
        }
      }
    }
  }

  bigFire() {
    if (this._chargeDucked) {
      if (this.cine && this.cine.unduck) this.cine.unduck(FEEL.fireUnduck);
    }
    this._chargeDucked = false;
    this._chargeT = 0;
  }

  blast(pos, size = 1) {
    if (!pos || !(size > 0)) return;
    const dSq = this._distSq(pos);
    const ringLim = FEEL.ringR * size;
    if (dSq < ringLim * ringLim) this._triggerRing();
    if (dSq < FEEL.dropR * FEEL.dropR) this._triggerDrop();
  }

  update(dt, raw, ctx) {
    const r = raw > 0 ? (raw < FEEL.maxStep ? raw : FEEL.maxStep) : (dt > 0 ? (dt < FEEL.maxStep ? dt : FEEL.maxStep) : 0);

    if (this._lastCoolT > 0) {
      this._lastCoolT -= r;
      if (this._lastCoolT < 0) this._lastCoolT = 0;
    }
    if (this._ringCoolT > 0) {
      this._ringCoolT -= r;
      if (this._ringCoolT < 0) this._ringCoolT = 0;
    }

    if (this._boomPending) {
      this._boomT -= r;
      if (this._boomT <= 0) {
        this._boomPending = false;
        this._boomT = 0;
        this._playBoom();
      }
    }

    const foes = ctx && ctx.foes ? ctx.foes : null;
    this._lastFoes = foes;
    const p = this.player && this.player.pos;
    if (foes && p) {
      const limSq = FEEL.fightR * FEEL.fightR;
      let near = 0;
      for (let i = 0; i < foes.length; i++) {
        const f = foes[i];
        if (!f || !f.alive || !f.pos) continue;
        const dx = f.pos.x - p.x;
        const dy = f.pos.y - p.y;
        const dz = f.pos.z - p.z;
        if (dx * dx + dy * dy + dz * dz <= limSq) near++;
      }
      if (near >= FEEL.fightMin) {
        this._inFight = true;
        this._fightZeroT = 0;
      } else if (near === 0) {
        if (this._inFight) {
          this._fightZeroT += r;
          if (this._fightZeroT >= FEEL.fightCool) {
            this._inFight = false;
            this._fightZeroT = 0;
          }
        }
      } else {
        this._fightZeroT = 0;
      }
    }

    const charging = !!(ctx && ctx.charging);
    if (charging) {
      this._chargeT += r;
      if (!this._chargeDucked && this._chargeT > FEEL.holdMin) {
        this._chargeDucked = true;
        if (this.cine && this.cine.duck) {
          this.cine.duck(FEEL.chargeDuck, FEEL.chargeDuckIn, null);
        }
      }
    } else {
      if (this._chargeDucked) {
        this._chargeDucked = false;
        if (this.cine && this.cine.unduck) {
          this.cine.unduck(FEEL.cancelUnduck);
        }
      }
      this._chargeT = 0;
    }
  }

  reset() {
    this._boomPending = false;
    this._boomT = 0;
    this._inFight = false;
    this._fightZeroT = 0;
    this._lastFoes = null;
    this._lastCoolT = 0;
    this._chargeT = 0;
    this._chargeDucked = false;
    this._ringCoolT = 0;
  }
}
