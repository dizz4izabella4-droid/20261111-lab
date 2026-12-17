// Layer 5 (flow): Mission phase machine, radio triggers, wingmen, markers, bars, and finish for "canyon".
// Reads actor state; drives actors and cine. Must not create meshes/materials or hold magic numbers.

import { CONFIG } from './canyon_config.js';
import {
  FLOOR_Y,
  PORT_Z,
  FINISH_Z,
  cx,
  sOfZ,
  zOfS,
  width,
  rimAt,
  canyonFloor,
} from './canyon_world_shape.js';

const FLW = CONFIG.flow;
const WNG = FLW.wing;
const JMP = FLW.jump;
const AR_CFG = CONFIG.actors.arches;
const SW_CFG = CONFIG.actors.swarms;
const POD_CFG = CONFIG.actors.pods;
const SPN = CONFIG.coords.spawn;

export class CanyonFlow {
  constructor(opts) {
    this.ctx = opts.ctx;
    this.actors = opts.actors;
    this.cine = opts.cine;
    this.canyon = opts.canyon;

    const V3 = this.ctx.THREE.Vector3;
    this._v0 = new V3();
    this._v1 = new V3();
    this._v2 = new V3();
    this._trenchMarker = new V3(0, FLOOR_Y + FLW.trenchMarkerOffY, PORT_Z + FLW.trenchMarkerOffZ);
    this._nearDistSq = [Infinity];

    this._phase = 0; // 0, 1, 2, 3, 3.5 (3b), 4, 5
    this._done = false;
    this._started = false;
    this._phaseTime = 0;

    // Stall / idle_hint tracking
    this._stallS = FLW.stallStartS;
    this._stallTimer = 0;
    this._idleHintSaid = false;

    // One-shot flags
    this._haruDived = false;
    this._archFirstSaid = false;
    this._archBrokenSaid = false;
    this._podsAwakeSaid = false;
    this._rinSnipeSaid = false;
    this._narrowsClearSaid = false;
    this._seracFirstSaid = false;
    this._padHoldSaid = false;
    this._gateOpenSaid = false;
    this._damBrokenSaid = false;
    this._portClear = false;
    this._finishSaid = false;
    this._rinSnipeCd = 0;
    this._haruShotCd = 0;

    // Arch tracking (Haru acro + Mio mark)
    const nArch = this.canyon.arches.length;
    this._haruArchDone = new Uint8Array(nArch);
    this._mioArchMarked = new Uint8Array(nArch);

    // Pad & Lock wave state
    this._padTimer = 0;
    this._wasOnPad = false;
    this._lockWaveIdx = 0;
    this._lockWaveCd = 0;

    // S2 Cave wave state
    this._waveSpawned = new Uint8Array(SW_CFG.s2WaveCount);
    this._lastWaveTime = FLW.lastWaveInit;
  }

  get phase() {
    return this._phase;
  }

  get done() {
    return this._done;
  }

  _setPhase(next, curS) {
    this._phase = next;
    this._phaseTime = 0;
    this._stallS = curS;
    this._stallTimer = 0;
    this._idleHintSaid = false;
  }

  start() {
    if (this._started) return;
    this._started = true;
    this.actors.registerDynamicBoxes();
    this._phase = 0;
    this._phaseTime = 0;
    this._stallS = FLW.stallStartS;
    this._stallTimer = 0;
    this._idleHintSaid = false;
    this.ctx.say('start');
  }

  jump(n) {
    const p = (n === '3b' || n === FLW.phaseLock)
      ? FLW.phaseLock
      : Math.max(0, Math.min(FLW.phaseMax, Number(n) | 0));
    this._phase = p;
    this._phaseTime = 0;
    this._stallTimer = 0;
    this._idleHintSaid = false;
    this.ctx.marker.clear();
    this.ctx.bar.clear();
    this.ctx.holdWing(0, null);
    this.ctx.holdWing(1, null);

    this.actors.deactivateAllSwarms();
    this.actors.setPodsState(p === 2, p >= 2, p === FLW.phasePort, p >= FLW.phasePort);

    if (p >= FLW.phasePort) {
      this.actors.snapGateOpen();
    }

    if (p === FLW.phasePort) {
      this.cine.play('port_occupy');
      this.actors.activatePortSwarms();
      this.ctx.bar.set(0, FLW.podLabels[0]);
    } else if (p === FLW.phaseMax) {
      this.cine.play('port_clear');
      this._portClear = true;
      this.ctx.marker.set(this._trenchMarker, 'TRENCH');
    } else {
      this.cine.play('port_clear');
    }

    const pl = this.ctx.player;
    if (pl && pl.pos) {
      let lx = SPN[0], ly = SPN[1], lz = SPN[2];
      if (p === 1) {
        lz = zOfS(JMP.s1); lx = cx(lz); ly = canyonFloor(JMP.s1) + JMP.y1;
      } else if (p === 2) {
        lz = zOfS(JMP.s2); lx = cx(lz); ly = canyonFloor(JMP.s2) + JMP.y2;
      } else if (p === FLW.phaseSerac) {
        lz = zOfS(JMP.s3); lx = cx(lz); ly = canyonFloor(JMP.s3) + JMP.y3;
      } else if (p === FLW.phaseLock) {
        lz = zOfS(JMP.s3b); lx = cx(lz); ly = canyonFloor(JMP.s3b) + JMP.y3b;
        this.ctx.marker.set(this.canyon.pad.center, 'PAD');
      } else if (p === FLW.phasePort) {
        lz = zOfS(JMP.s4); lx = cx(lz); ly = canyonFloor(JMP.s4) + JMP.y4;
      } else if (p === FLW.phaseMax) {
        lz = JMP.z5; lx = 0; ly = FLOOR_Y + JMP.y5;
      }
      pl.pos.set(lx, ly, lz).add(this.ctx.base);
      this._stallS = sOfZ(lz);
    }
  }

  onBeamResult(res) {
    if (!res) return;
    for (let i = 0; i < res.brokenArchCenters.length; i++) {
      this.cine.play('arch_break', res.brokenArchCenters[i]);
      if (!this._archBrokenSaid) {
        this._archBrokenSaid = true;
        this.ctx.say('arch_broken');
      }
    }
    if (res.unstableArchDropped) {
      this.ctx.say('arch_drop');
    }
    if (res.damBroken) {
      this.cine.play('dam_break', res.damBreakPos);
      if (!this._damBrokenSaid) {
        this._damBrokenSaid = true;
        this.ctx.say('dam_broken');
      }
    }
    for (let i = 0; i < res.brokenSeracPositions.length; i++) {
      this.cine.play('serac_break', res.brokenSeracPositions[i]);
    }
    for (let i = 0; i < res.killedUnits.length; i++) {
      this.cine.play('foe_kill', res.killedUnits[i].localPos);
    }
  }

  update(dt, pLocal, pVel, pl) {
    if (this._done) return 'done';
    this._phaseTime += dt;
    if (this._rinSnipeCd > 0) this._rinSnipeCd -= dt;
    if (this._haruShotCd > 0) this._haruShotCd -= dt;

    const lx = pLocal.x;
    const ly = pLocal.y;
    const lz = pLocal.z;

    // ---- 1. Arc length s & stall timer (idle_hint once per phase) ----
    const s = sOfZ(lz);
    if (s - this._stallS >= FLW.stallProgressS) {
      this._stallS = s;
      this._stallTimer = 0;
    } else {
      this._stallTimer += dt;
      if (this._stallTimer >= FLW.stallHintTime && !this._idleHintSaid && this._phase < FLW.phaseMax) {
        this._idleHintSaid = true;
        this.ctx.say('idle_hint');
      }
    }

    // ---- 2. Phase transitions (0 -> 1 -> 2 -> 3 -> 3b -> 4 -> 5) ----
    if (this._phase === 0) {
      if (!this._haruDived && this._phaseTime >= FLW.haruDiveTime) {
        this._haruDived = true;
        this.ctx.say('haru_dive');
      }
      if (s > 0) {
        if (!this._haruDived) {
          this._haruDived = true;
          this.ctx.say('haru_dive');
        }
        this._setPhase(1, s);
        this.ctx.say('canyon_enter');
      }
    } else if (this._phase === 1) {
      if (!this._archFirstSaid && this.canyon.arches.length > 0 && s >= FLW.archFirstS) {   // [2026-12-17] アーチが無ければ言わない
        this._archFirstSaid = true;
        this.ctx.say('arch_first');
      }
      if (s > FLW.s2StartS) {
        this._setPhase(2, s);
      }
    } else if (this._phase === 2) {
      const s2Down = this.actors.countS2PodsDown();
      if (s2Down >= this.actors.s2PodCount && !this._narrowsClearSaid) {
        this._narrowsClearSaid = true;
        this.ctx.say('narrows_clear');
      }
      const allWavesSpent = this._waveSpawned[0] && this._waveSpawned[1] && this._waveSpawned[2]
        && this.actors.countLivingS2Swarms() === 0;
      if (s > FLW.s3StartS || (s2Down >= this.actors.s2PodCount && allWavesSpent)) {
        this._setPhase(FLW.phaseSerac, s);
        this.ctx.marker.clear();
      }
    } else if (this._phase === FLW.phaseSerac) {
      if (s > FLW.s3bStartS) {
        this._setPhase(FLW.phaseLock, s);
        this.ctx.say('lock_seen');
        this.ctx.marker.set(this.canyon.pad.center, 'PAD');
      }
    } else if (this._phase === FLW.phaseLock) {
      if (s > FLW.s4StartS && this.actors.passageOpen) {
        this._setPhase(FLW.phasePort, s);
        this.ctx.marker.clear();
        this.ctx.bar.set(0, FLW.podLabels[0]);
        this.ctx.say('port_seen');
        this.cine.play('port_occupy');
        this.actors.activatePortForces();
      }
    } else if (this._phase === FLW.phasePort) {
      if (this._portClear && lz <= FINISH_Z) {
        this._setPhase(FLW.phaseMax, s);
        this.ctx.marker.clear();
        this.ctx.bar.clear();
      }
    }

    // ---- 3. Wingmen (Haru = 0, Rin = 1) ----
    const wUnits = Array.isArray(this.ctx.wing)
      ? this.ctx.wing
      : (this.ctx.wing && this.ctx.wing.units ? this.ctx.wing.units : null);

    if (this._phase === 1) {
      const sLead = s + WNG.haruLeadS;
      const zLead = zOfS(sLead);
      const sLook = s + WNG.haruLookS;
      const zLook = zOfS(sLook);
      this._v0.set(cx(zLead), canyonFloor(sLead) + WNG.haruAlt, zLead);
      this._v1.set(cx(zLook), canyonFloor(sLook) + WNG.haruAlt, zLook);
      this.ctx.holdWing(0, this._v0, this._v1);
      this.ctx.holdWing(1, null);

      const haru = wUnits && wUnits[0];
      if (haru && haru.pos && typeof haru.startAcro === 'function') {
        const hz = haru.pos.z - this.ctx.base.z;
        for (let i = 0; i < Math.min(WNG.haruAcroCount, this.canyon.arches.length); i++) {   // [2026-12-17] アーチが無ければ回らない
          const arch = this.canyon.arches[i];
          if (!this._haruArchDone[i] && !arch.broken && Math.abs(hz - arch.z) < WNG.haruAcroDistZ) {
            this._haruArchDone[i] = 1;
            haru.startAcro('roll', (i % 2 === 0) ? 1 : -1, 'arch');
          }
        }
      }
    } else if (this._phase === 2 || this._phase === FLW.phasePort) {
      this.ctx.holdWing(0, null);

      const sRin = Math.max(WNG.rinMinS, s - WNG.rinBehindS);
      const zRin = zOfS(sRin);
      const d2cx = cx(zRin - WNG.rinBendStep) - 2 * cx(zRin) + cx(zRin + WNG.rinBendStep);
      const innerSign = d2cx >= 0 ? 1 : -1;
      const rx = cx(zRin) + innerSign * Math.max(WNG.rinMinOffset, width(sRin) * 0.5 - WNG.rinInset);
      const ry = rimAt(sRin) + WNG.rinAltAboveRim;
      this._v0.set(rx, ry, zRin);

      const nearSwarm = this.actors.findNearestLivingSwarm(lx, ly, lz, this._nearDistSq);
      const nearD2 = this._nearDistSq[0];
      const rinRangeSq = WNG.rinSnipeRange * WNG.rinSnipeRange;
      const haruRangeSq = WNG.haruShotRange * WNG.haruShotRange;

      if (nearSwarm) {
        this.ctx.holdWing(1, this._v0, nearSwarm.localPos);
        if (this._rinSnipeCd <= 0 && nearD2 < rinRangeSq) {
          if (this.ctx.rinSnipe(nearSwarm)) {
            this._rinSnipeCd = WNG.rinSnipeCd;
            if (!this._rinSnipeSaid) {
              this._rinSnipeSaid = true;
              this.ctx.say('rin_snipe');
            }
          }
        }
      } else {
        this._v1.set(lx, ly, lz);
        this.ctx.holdWing(1, this._v0, this._v1);
      }

      if (nearSwarm && this._haruShotCd <= 0 && nearD2 < haruRangeSq) {
        this._haruShotCd = WNG.haruShotCd;
        const haru = wUnits && wUnits[0];
        if (haru && haru.pos) {
          this._v2.copy(haru.pos).sub(this.ctx.base);
        } else {
          this._v2.set(lx - WNG.fallbackWingOffX, ly + WNG.fallbackWingOffY, lz + WNG.fallbackWingOffZ);
        }
        this.ctx.wingShot(0, this._v2, nearSwarm.localPos);
      }
    } else if (this._phase === FLW.phaseLock && this._wasOnPad) {
      const pc = this.canyon.pad.center;
      const fl = this.canyon.dam.floor;
      this._v0.set(pc.x - WNG.lockHoldOffX, fl + WNG.lockHoldAlt, pc.z);
      this._v1.set(pc.x + WNG.lockHoldOffX, fl + WNG.lockHoldAlt, pc.z);
      this.ctx.holdWing(0, this._v0, pc);
      this.ctx.holdWing(1, this._v1, pc);
    } else {
      this.ctx.holdWing(0, null);
      this.ctx.holdWing(1, null);
    }

    // ---- 4. Foes: wake S2 pods within 1400 m, S2 cave waves, update foes ----
    if (this._phase >= 2 && this._phase <= FLW.phaseSerac) {
      const woken = this.actors.wakeS2PodsNear(lx, ly, lz);
      if (woken > 0 && !this._podsAwakeSaid) {
        this._podsAwakeSaid = true;
        this.ctx.say('pods_awake');
      }

      for (let w = 0; w < SW_CFG.s2WaveCount; w++) {
        if (this._waveSpawned[w]) continue;
        const cave = this.canyon.caves[w];
        if (s >= cave.s) {
          const prevDead = w === 0 || this.actors.s2Waves[w - 1].aliveCount === 0;
          const timePassed = (this._phaseTime - this._lastWaveTime) >= FLW.waveCooldown;
          if (prevDead || timePassed) {
            this._waveSpawned[w] = 1;
            this._lastWaveTime = this._phaseTime;
            this.actors.spawnS2Wave(w);
            this.ctx.say('swarm_wave');
          }
        }
      }
    }

    this.actors.updateFoes(dt, pLocal, pVel, this.ctx.hitPlayer);

    // ---- 5. Unstable arches (indices 4 & 5): Mio marks when >= 4 drones within 80 m below ----
    for (let i = AR_CFG.unstableStartIdx; i < this.canyon.arches.length; i++) {
      const arch = this.canyon.arches[i];
      if (arch.broken || this._mioArchMarked[i]) continue;
      if (this.actors.countS2SwarmsUnderArch(i) >= AR_CFG.unstableMarkMinCount) {
        this._mioArchMarked[i] = 1;
        this.ctx.marker.set(arch.center, 'UNSTABLE');
        this.ctx.say('mio_mark_arch');
      }
    }

    // ---- 6. Serac falls (Phase 3): 6 drops at fixed s ----
    const landed = this.actors.updateSeracs(dt, s, lx, pVel.x, this._phase >= FLW.phaseSerac);
    for (let i = 0; i < landed.length; i++) {
      this.cine.play('serac_land', landed[i]);
      if (!this._seracFirstSaid) {
        this._seracFirstSaid = true;
        this.ctx.say('serac_first');
      }
    }

    // ---- 7. Maintenance Pad & Sluice Gate (Phase 3b) ----
    if (this._phase === FLW.phaseLock) {
      const pad = this.canyon.pad;
      const inPadXZ = lx >= pad.x0 && lx <= pad.x1 && lz >= pad.z0 && lz <= pad.z1;
      const touching = ly >= pad.top + FLW.padTouchMinOff && ly <= pad.top + FLW.padTouchMaxOff;
      const isMS = !!(pl && pl.form === 'ms');
      const notBoost = !(pl && pl.boosting);
      const groundedOnPad = !this.actors.passageOpen && isMS && notBoost && inPadXZ && touching;

      if (groundedOnPad) {
        if (!this._wasOnPad) {
          this._wasOnPad = true;
          if (!this._padHoldSaid) {
            this._padHoldSaid = true;
            this.ctx.say('pad_hold');
          }
        }
        this._padTimer += dt;
        const frac = this._padTimer < FLW.padHoldDuration ? this._padTimer / FLW.padHoldDuration : 1;
        this.ctx.bar.set(frac, 'PAD');

        this._lockWaveCd -= dt;
        if (this._lockWaveIdx < SW_CFG.lockWaveCount && this._lockWaveCd <= 0) {
          const w = this._lockWaveIdx++;
          this._lockWaveCd = FLW.lockWaveDelay;
          this.actors.spawnLockWave(w);
        }

        if (this._padTimer >= FLW.padHoldDuration && !this.actors.gateOpening) {
          this.actors.openGate();
          this.cine.play('gate_open');
          this.ctx.bar.clear();
          this.ctx.marker.clear();
          if (!this._gateOpenSaid) {
            this._gateOpenSaid = true;
            this.ctx.say('gate_open');
          }
        }
      } else {
        this._wasOnPad = false;
        if (!this.actors.gateOpening && !this.canyon.gate.opened) {
          this._padTimer = 0;
          this.ctx.bar.set(0, 'PAD');
        }
      }
    }

    if (this.actors.updateGate(dt)) {
      this.cine.play('gate_shake');
    }

    // ---- 8. Port (Phase 4): 4 pods down -> restore lights, trench marker, port_clear ----
    if (this._phase === FLW.phasePort) {
      const down = this.actors.countPortPodsDown();
      if (!this._portClear) {
        const idx = down < 0 ? 0 : down > POD_CFG.portCount ? POD_CFG.portCount : down;
        this.ctx.bar.set(idx * FLW.portBarStep, FLW.podLabels[idx]);
        if (down >= POD_CFG.portCount) {
          this._portClear = true;
          this.cine.play('port_clear');
          this.ctx.bar.clear();
          this.ctx.marker.set(this._trenchMarker, 'TRENCH');
          this.ctx.say('port_clear');
        }
      }
    }

    // ---- 9. Finish (Phase 5): say finish, wait until radio quiet, then ctx.end('clear') ----
    if (this._phase === FLW.phaseMax) {
      if (!this._finishSaid) {
        this._finishSaid = true;
        this.ctx.say('finish');
      }
      if (!this.ctx.talking()) {
        this._done = true;
        this.ctx.end('clear');
        return 'done';
      }
    }

    return 'run';
  }
}
