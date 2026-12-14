// comet_jets.js — Layer 3 (actor) for COLD WAKE (stage id: comet).
// Manages the 5 sunlit comet gas jets (J0..J4): surface vents, tilted directions,
// stage_fx Plume particle cones, 16 s on/off cycles with 1 s visual ramp, forced
// eruptions, and zero-allocation cone push queries.

import { CONFIG, TIER } from './comet_config.js';
import { surfacePoint } from './comet_world.js';
import { Plume, FX_CELL } from '../stage_fx.js';

function clamp01(v) {
  return v < 0 ? 0 : (v > 1 ? 1 : v);
}

export class CometJets {
  constructor(THREE, tier = TIER.pc, sunDirOverride = null) {
    this.THREE = THREE;
    this.tier = tier || TIER.pc;
    this.group = new THREE.Group();
    this.group.name = 'comet_jets';

    const jCfg = CONFIG.jets;
    this.sunDir = new THREE.Vector3(
      sunDirOverride ? sunDirOverride.x : CONFIG.sunDir[0],
      sunDirOverride ? sunDirOverride.y : CONFIG.sunDir[1],
      sunDirOverride ? sunDirOverride.z : CONFIG.sunDir[2],
    ).normalize();

    this.time = 0;
    this.gold = false;
    this._rateScale = 1;
    this._rng = CONFIG.chunks.seed >>> 0;

    // Preallocated scratch vectors (zero per-frame allocation)
    this._upA = new THREE.Vector3(0, 1, 0);
    this._upB = new THREE.Vector3(1, 0, 0);
    this._tmpA = new THREE.Vector3();

    this.jets = [];
    for (let i = 0; i < jCfg.dirs.length; i++) {
      const rawDir = jCfg.dirs[i];
      const vent = new THREE.Vector3();
      const normal = new THREE.Vector3();
      surfacePoint(rawDir, vent, normal);

      // Jet direction = normalize(lerp(surface normal, SUN, sin(20 deg)))
      const dir = normal.clone().lerp(this.sunDir, jCfg.tiltSin).normalize();

      // Orthonormal tangent basis perpendicular to dir
      const refUp = Math.abs(dir.dot(this._upA)) < 0.5 ? this._upA : this._upB;
      const tanU = new THREE.Vector3().crossVectors(dir, refUp).normalize();
      const tanV = new THREE.Vector3().crossVectors(dir, tanU).normalize();

      const plume = new Plume(THREE, {
        pc: this.tier.pc,
        max: this.tier.jetParticles,
        color: jCfg.color,
        opacity: jCfg.plumeOpacity,
        size: jCfg.plumeSizeStart,
      });
      plume.gravity = 0;
      plume.drag = jCfg.plumeDrag;
      plume.mesh.name = `comet_jet_plume_${i}`;
      this.group.add(plume.mesh);

      this.jets.push({
        index: i,
        vent,
        normal,
        dir,
        tanU,
        tanV,
        offset: jCfg.offsets[i],
        plume,
        on: false,
        ramp: 0,
        cyclePhase: 0,
        forceTimer: 0,
        emitAcc: 0,
      });
    }

    this._syncState(0);
  }

  _rand() {
    this._rng = (this._rng * CONFIG.math.lcgMul + CONFIG.math.lcgAdd) >>> 0;
    return (this._rng >>> CONFIG.math.lcgShift) / CONFIG.math.lcgDiv;
  }

  /**
   * Deterministic cycle evaluation for all 5 jets at `this.time`.
   */
  _syncState(dt) {
    const jCfg = CONFIG.jets;
    const period = jCfg.period;
    const onDur = jCfg.onDuration;
    const rampDur = jCfg.rampDuration;

    for (let i = 0; i < this.jets.length; i++) {
      const jet = this.jets[i];
      if (jet.forceTimer > 0 && dt > 0) {
        jet.forceTimer -= dt;
        if (jet.forceTimer < 0) jet.forceTimer = 0;
      }

      const raw = this.time + jet.offset;
      const phase = ((raw % period) + period) % period;
      jet.cyclePhase = phase;

      const cycleOn = phase < onDur;
      jet.on = cycleOn || jet.forceTimer > 0;

      if (jet.forceTimer > 0) {
        jet.ramp = 1;
      } else if (!cycleOn) {
        jet.ramp = 0;
      } else if (phase < rampDur) {
        jet.ramp = clamp01(phase / rampDur);
      } else if (phase > onDur - rampDur) {
        jet.ramp = clamp01((onDur - phase) / rampDur);
      } else {
        jet.ramp = 1;
      }
    }
  }

  /**
   * Set absolute time (for deterministic tests).
   */
  setTime(t) {
    this.time = t;
    this._syncState(0);
  }

  /**
   * Force jet `j` to erupt immediately for `duration` seconds.
   */
  erupt(j, duration = CONFIG.jets.onDuration) {
    const jet = this.jets[j];
    if (!jet) return;
    jet.forceTimer = duration;
    jet.on = true;
    jet.ramp = 1;
  }

  /**
   * Force all 5 jets to fire simultaneously (phase 5 gold roll).
   */
  eruptAll(duration = CONFIG.cine.goldJetsDuration) {
    for (let i = 0; i < this.jets.length; i++) {
      this.erupt(i, duration);
    }
  }

  /**
   * Switch jet plume colour to golden sunlight mode.
   */
  setGold(on) {
    this.gold = !!on;
  }

  /**
   * Scale jet emission rate (0.5 while a big burst is alive per design §12).
   */
  setRateScale(scale) {
    this._rateScale = clamp01(scale);
  }

  get particleCount() {
    let total = 0;
    for (let i = 0; i < this.jets.length; i++) {
      total += this.jets[i].plume.alive;
    }
    return total;
  }

  update(dt) {
    if (dt > 0) this.time += dt;
    this._syncState(dt);

    const jCfg = CONFIG.jets;
    const col = this.gold ? jCfg.goldColor : jCfg.color;
    const rSpread = jCfg.radiusEnd - jCfg.radiusStart;
    const speedBase = jCfg.plumeSpeed;
    const lifeBase = jCfg.plumeLife;
    const sizeStart = jCfg.plumeSizeStart;
    const sizeSpan = jCfg.plumeSizeEnd - sizeStart;

    for (let i = 0; i < this.jets.length; i++) {
      const jet = this.jets[i];
      const plume = jet.plume;

      if (dt > 0 && jet.ramp > 0 && plume.cap > 0) {
        const rate = this.tier.jetParticles * jCfg.plumeEmitRateScale * jet.ramp * this._rateScale;
        jet.emitAcc += dt * rate;
        while (jet.emitAcc >= 1 && plume.count < plume.cap) {
          jet.emitAcc -= 1;
          const ang = this._rand() * CONFIG.math.fullCircleRad;
          const radFrac = this._rand();
          const r0 = jCfg.radiusStart * radFrac;
          const cu = Math.cos(ang);
          const cv = Math.sin(ang);

          const px = jet.vent.x + (jet.tanU.x * cu + jet.tanV.x * cv) * r0;
          const py = jet.vent.y + (jet.tanU.y * cu + jet.tanV.y * cv) * r0;
          const pz = jet.vent.z + (jet.tanU.z * cu + jet.tanV.z * cv) * r0;

          const spd = speedBase * (1 + (this._rand() - 0.5) * jCfg.plumeSpeedVar);
          const latSpd = (rSpread / jCfg.length) * spd * radFrac;
          const vx = jet.dir.x * spd + (jet.tanU.x * cu + jet.tanV.x * cv) * latSpd;
          const vy = jet.dir.y * spd + (jet.tanU.y * cu + jet.tanV.y * cv) * latSpd;
          const vz = jet.dir.z * spd + (jet.tanU.z * cu + jet.tanV.z * cv) * latSpd;

          const sz = sizeStart + this._rand() * sizeSpan;
          const cell = FX_CELL.SMOKE_VAR0 + ((this._rand() * CONFIG.math.eight) | 0);
          plume.spawn(
            px, py, pz,
            vx, vy, vz,
            lifeBase * (0.5 + this._rand() * 0.5),
            sz,
            col[0], col[1], col[2],
            jCfg.plumeAlphaBase * jet.ramp,
            cell,
          );
        }
      }

      // Advance existing particles without invoking Plume's default upward emitter
      plume.update(dt, null, null);
    }
  }

  /**
   * Compute push acceleration at stage-local position `p` per design §3.
   * Inside an active cone: 0 <= s <= 1800 and perp <= 20 + 200 * s / 1800 ->
   *   dir * 120 * (1 - s / 1800).
   * Zero outside or while the jet is off. Zero allocation when `out` is passed.
   */
  pushAt(p, out) {
    let ox = 0;
    let oy = 0;
    let oz = 0;

    const jCfg = CONFIG.jets;
    const maxLen = jCfg.length;
    const r0 = jCfg.radiusStart;
    const rDiff = jCfg.radiusEnd - r0;
    const pushMax = jCfg.pushMax;

    for (let i = 0; i < this.jets.length; i++) {
      const jet = this.jets[i];
      if (!jet.on) continue;

      const dx = p.x - jet.vent.x;
      const dy = p.y - jet.vent.y;
      const dz = p.z - jet.vent.z;

      const s = dx * jet.dir.x + dy * jet.dir.y + dz * jet.dir.z;
      if (s < 0 || s > maxLen) continue;

      const t = s / maxLen;
      const coneR = r0 + rDiff * t;
      const rx = dx - jet.dir.x * s;
      const ry = dy - jet.dir.y * s;
      const rz = dz - jet.dir.z * s;
      const perp2 = rx * rx + ry * ry + rz * rz;
      if (perp2 > coneR * coneR) continue;

      const mag = pushMax * (1 - t);
      ox += jet.dir.x * mag;
      oy += jet.dir.y * mag;
      oz += jet.dir.z * mag;
    }

    if (out) {
      if (typeof out.set === 'function') out.set(ox, oy, oz);
      else { out.x = ox; out.y = oy; out.z = oz; }
      return out;
    }
    return { x: ox, y: oy, z: oz };
  }

  /**
   * Find the nearest jet vent to `p` and write { index, dist, cyclePhase, on } into `out`.
   */
  nearestInfo(p, out) {
    let bestIdx = 0;
    let bestD2 = Infinity;
    for (let i = 0; i < this.jets.length; i++) {
      const v = this.jets[i].vent;
      const dx = p.x - v.x;
      const dy = p.y - v.y;
      const dz = p.z - v.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = i;
      }
    }
    const jet = this.jets[bestIdx];
    const res = out || { index: 0, dist: 0, cyclePhase: 0, on: false };
    res.index = bestIdx;
    res.dist = Math.sqrt(bestD2);
    res.cyclePhase = jet.cyclePhase;
    res.on = jet.on;
    return res;
  }

  dispose() {
    for (let i = 0; i < this.jets.length; i++) {
      this.jets[i].plume.dispose();
    }
    this.jets.length = 0;
  }
}
