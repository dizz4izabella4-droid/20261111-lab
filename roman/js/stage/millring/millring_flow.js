// millring_flow.js — Layer 4 (flow) for `millring`.
// Mission phase machine (0..6), radio triggers, wingmen goals, HUD markers/bars, dev jump.
// Creates no meshes or materials; reads CONFIG; reads actors state; commands actors & cine.
// Zero per-frame allocations.

import { CONFIG } from './millring_config.js';

const RING = CONFIG.ring;
const DRV = CONFIG.drives;
const SPOKE = CONFIG.spokes;
const RAIL = CONFIG.rail;
const PH = CONFIG.phases;
const WING = CONFIG.wingmen;
const HUD = CONFIG.hud;
const SPAWN = CONFIG.spawn;
const PLAYER_R = CONFIG.player.radius;

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

export class MillringFlow {
  constructor(ctx, plant, actors, cine) {
    this.ctx = ctx;
    this.plant = plant;
    this.actors = actors;
    this.cine = cine;
    const T = ctx.THREE;
    this.base = ctx.base || new T.Vector3();

    this.phaseN = 0;
    this._phaseTime = 0;
    this._progressTime = 0;
    this._done = false;
    this._haruInSaid = false;
    this._mioScanned = false;
    this._rinKills = 0;
    this._wave1Active = false;
    this._wave2Active = false;
    this._hubWaveActive = false;
    this._wingShotCd = 0;
    this._rinSnipeCd = 0;

    this._saidOnce = new Set();
    this._driveDownCount = 0;
    this._idleHintPhase = -1;

    this._tmpA = new T.Vector3();
    this._markerPos = new T.Vector3();
    this._haruGoal = new T.Vector3();
    this._haruLook = new T.Vector3();
    this._rinGoal = new T.Vector3();
    this._rinLook = new T.Vector3();
  }

  get phase() { return this.phaseN; }
  get done() { return this._done; }

  isSlugPowered() {
    return this.phaseN <= PH.lastPoweredPhase;
  }

  allowCoreHit() {
    return this.phaseN === PH.maxPhase - 1;
  }

  _sayOnce(key) {
    if (this._saidOnce.has(key)) return false;
    this._saidOnce.add(key);
    if (this.ctx && typeof this.ctx.say === 'function') this.ctx.say(key);
    return true;
  }

  _sayDriveDown() {
    if (this._driveDownCount >= DRV.count) return false;
    this._driveDownCount++;
    if (this.ctx && typeof this.ctx.say === 'function') this.ctx.say('drive_down');
    return true;
  }

  _noteProgress() {
    this._progressTime = 0;
  }

  start() {
    this._enterPhase(0);
    if (this.ctx.dev && this.ctx.dev.on && this.ctx.dev.phase != null) {
      this.jump(this.ctx.dev.phase);
    }
  }

  _enterPhase(n) {
    this.phaseN = n;
    this._phaseTime = 0;
    this._progressTime = 0;
    this._idleHintPhase = -1;

    if (n === 0) {
      this._sayOnce('start');
    } else if (n === 1) {
      this._sayOnce('belt_enter');
      this._activateWave1();
    } else if (n === 2) {
      this._sayOnce('ring_close');
      this._sayOnce('spoke_timing');
    } else if (n === 3) {
      this.actors.setTurretsAwake(true);
      this._sayOnce('inside_ring');
    } else if (n === 4) {
      this.actors.stopSpinImmediate();
      this.cine.play('ring_stop');
      this._sayOnce('ring_stop');
      this._sayOnce('rail_seen');
      if (!this._hubWaveActive) {
        this._hubWaveActive = true;
        this.actors.setSwarmActive(2, true);
      }
      if (this.ctx.bar) this.ctx.bar.clear();
    } else if (n === 5) {
      this.actors.setFlakAwake(true);
      this._sayOnce('rail_enter');
      this.cine.play('rail_chase');
      if (this.ctx.bar) this.ctx.bar.clear();
    } else if (n === 6) {
      this.actors.destroyCore();
      this.cine.play('chain_explosions');
      if (this.ctx.bar) this.ctx.bar.clear();
    }
  }

  _activateWave1() {
    if (this._wave1Active) return;
    this._wave1Active = true;
    this.actors.setSwarmActive(0, true);
    this._sayOnce('swarm');
  }

  _activateWave2() {
    if (this._wave2Active) return;
    this._wave2Active = true;
    this.actors.setSwarmActive(1, true);
  }

  jump(n) {
    const p = clamp(n | 0, 0, PH.maxPhase);
    const pl = this.ctx.player;

    this.actors.resetForPhase(p);
    if (p < PH.lastPoweredPhase) {
      this.cine.play('normal');
    }

    if (pl && pl.pos) {
      if (pl.vel) pl.vel.set(0, 0, 0);
      const jp = PH.jumpPos;
      if (p === 0) {
        this._tmpA.set(SPAWN.pos[0], SPAWN.pos[1], SPAWN.pos[2]);
      } else if (p === 1) {
        this._tmpA.set(jp.p1[0], jp.p1[1], jp.p1[2]);
      } else if (p === 2) {
        this._tmpA.set(jp.p2[0], jp.p2[1], jp.p2[2]);
      } else if (p === 3) {
        const pad0 = this.plant.drives[0].pad;
        const rStand = RING.rIn - PLAYER_R;
        this._tmpA.set(Math.cos(pad0.angle) * rStand, Math.sin(pad0.angle) * rStand, 0);
        this._tmpA.applyMatrix4(this.plant.ringFrame.matrixWorld);
        if ('form' in pl) pl.form = 'ms';
      } else if (p === 4) {
        this._tmpA.set(jp.p4[0], jp.p4[1], jp.p4[2]);
      } else if (p === 5) {
        this._tmpA.set(jp.p5[0], jp.p5[1], jp.p5[2]);
      } else {
        this._tmpA.set(jp.p6[0], jp.p6[1], jp.p6[2]);
      }
      pl.pos.copy(this._tmpA).add(this.base);
    }

    this._enterPhase(p);
  }

  onStandingUpdated() {
    if (this.actors.standing && this.phaseN === 3) {
      this._sayOnce('spin_gravity');
    }
  }

  onSlugsUpdated() {
    const ss = this.actors.slugState;
    if (ss.warnNear) this._sayOnce('slug_warn');
    if (ss.closeHit) this._sayOnce('slug_close');
  }

  onBeamResult() {
    const bs = this.actors.beamState;
    if (bs.coreHit) {
      this._sayOnce('core_hit');
      this._enterPhase(PH.maxPhase);
    }
    for (let i = 0; i < bs.drivesDestroyedCount; i++) {
      this._noteProgress();
      this._sayDriveDown();
      this.cine.play('seam_sparks');
    }
    if (bs.bigRockSplit) {
      this._sayOnce('rock_split');
    }
  }

  updatePhase(dt, pLocal) {
    this._phaseTime += dt;
    this._progressTime += dt;
    if (this._wingShotCd > 0) this._wingShotCd -= dt;
    if (this._rinSnipeCd > 0) this._rinSnipeCd -= dt;

    const ps = this.actors.padState;
    if (ps.startedHold) this._sayOnce('pad_hold');
    if (ps.openedHatch) {
      this._noteProgress();
      this._sayOnce('hatch_open');
    }

    const q = this.actors.q;
    const rho = this.actors.rho;
    const distOrigin = pLocal.length();

    this.cine.update(dt);

    switch (this.phaseN) {
      case 0: {
        if (!this._mioScanned && this._phaseTime >= PH.mioScanTime) {
          this._mioScanned = true;
          this._sayOnce('mio_scan');
          this.cine.play('mio_scan');
        }
        if (distOrigin < PH.beltEnterDist) this._enterPhase(1);
        break;
      }

      case 1: {
        if (!this._wave2Active && (this.actors.swarmAliveCount(0) <= PH.wave2AliveThreshold || this._phaseTime >= PH.wave2Time)) {
          this._activateWave2();
        }
        if (distOrigin < PH.ringCloseDist) this._enterPhase(2);
        break;
      }

      case 2: {
        if (rho > RING.rIn - PH.insideRingInnerMargin && rho < RING.rIn + PH.insideRingOuterPad && Math.abs(q.z) < RING.halfZ) {
          this._enterPhase(3);
        }
        break;
      }

      case 3: {
        if (this.actors.drivesDestroyed >= DRV.count && this.actors.omega === 0) {
          this._enterPhase(4);
        }
        break;
      }

      case 4: {
        if (Math.abs(q.x) < RAIL.innerHalf && Math.abs(q.y) < RAIL.innerHalf && q.z < RAIL.z1 && q.z > RAIL.z0) {
          this._enterPhase(5);
        }
        break;
      }

      case 5: {
        const distCore = Math.hypot(q.x, q.y, q.z - RAIL.coreZ);
        if (!this.actors.shutterOpening && distCore < PH.coreOpenDist) {
          this.actors.openCoreShutter();
          this._noteProgress();
          this._sayOnce('core_open');
        }
        this.actors.updateCoreShutter(dt);
        break;
      }

      case 6: {
        const cz = clamp(pLocal.z, RAIL.z0, RAIL.z1);
        const distRail = Math.hypot(pLocal.x, pLocal.y, pLocal.z - cz);
        if (distRail >= PH.escapeRailDist) {
          this._done = true;
          if (this.ctx.marker) this.ctx.marker.clear();
          if (this.ctx.bar) this.ctx.bar.clear();
          this._sayOnce('finish');
          if (this.ctx.end) this.ctx.end('clear');
          return 'done';
        }
        break;
      }
    }

    if (this._progressTime >= PH.idleHintTime && this._idleHintPhase !== this.phaseN) {
      this._idleHintPhase = this.phaseN;
      if (this.ctx && typeof this.ctx.say === 'function') this.ctx.say('idle_hint');
    }

    this.cine.updateSeamSparks(dt, this.actors.theta);
    return 'run';
  }

  updateWingmen(pLocal) {
    this.actors.refreshRinFoes(this.phaseN >= 1 && this.phaseN <= PH.lastPoweredPhase);
    const holdWing = this.ctx.holdWing;
    const wingShot = this.ctx.wingShot;
    if (typeof holdWing !== 'function') return;

    if (this.phaseN === 2) {
      const gapAngle = this.actors.theta + Math.PI * 0.5;
      const rMid = WING.haruGapRadius;
      this._haruGoal.set(Math.cos(gapAngle) * rMid, Math.sin(gapAngle) * rMid, WING.haruGapZ);
      this._haruLook.set(0, 0, 0);
      holdWing(0, this._haruGoal, this._haruLook);
      if (!this._haruInSaid && this._phaseTime > PH.haruInTime) {
        this._haruInSaid = true;
        this._sayOnce('haru_in');
      }
    } else if (this.phaseN === 3) {
      const d = this.actors.nearestLivingDrive(pLocal);
      if (d) {
        const a = d.angle + this.actors.theta;
        const rH = RING.rIn - WING.haruDriveAltitude;
        this._haruGoal.set(Math.cos(a) * rH, Math.sin(a) * rH, 0);
        this._haruLook.copy(d.posRing).applyMatrix4(this.plant.ringFrame.matrixWorld);
        holdWing(0, this._haruGoal, this._haruLook);
        if (typeof wingShot === 'function' && this._wingShotCd <= 0) {
          const t = this.actors.findLivingTurretNear(this._haruGoal, WING.haruTurretRange);
          if (t) {
            this._wingShotCd = WING.haruShotCooldown;
            wingShot(0, this._haruGoal, t.localPos);
          }
        }
      }
    } else if (this.phaseN === 5) {
      const mp = WING.haruMuzzlePos;
      this._haruGoal.set(mp[0], mp[1], mp[2]);
      this._haruLook.set(0, 0, RAIL.z1);
      holdWing(0, this._haruGoal, this._haruLook);
    }

    if (this.phaseN >= 1 && this.phaseN <= PH.lastPoweredPhase) {
      this.actors.selectRinRock(pLocal, this._rinGoal);
      this._rinLook.copy(pLocal);
      holdWing(1, this._rinGoal, this._rinLook);

      const rinFoes = this.actors.rinFoes;
      if (rinFoes.length > 0 && this._rinSnipeCd <= 0 && typeof this.ctx.rinSnipe === 'function') {
        const target = rinFoes[0];
        this._rinSnipeCd = WING.rinSnipeCooldown;
        this.ctx.rinSnipe(target);
        if (this.actors.kill(target)) {
          this._rinKills++;
          if (this._rinKills === 1) this._sayOnce('rin_snipe');
        }
      }
    }
  }

  updateHud(pLocal) {
    const marker = this.ctx.marker;
    const bar = this.ctx.bar;
    const activePadHold = this.actors.padState.activePadHold;

    if (this.phaseN === 0) {
      if (this._mioScanned && marker) {
        this._markerPos.copy(this.plant.drives[0].posRing).applyMatrix4(this.plant.ringFrame.matrixWorld);
        marker.set(this._markerPos, 'DRIVE');
      }
    } else if (this.phaseN === 1) {
      if (marker) {
        this._markerPos.set(0, 0, 0);
        marker.set(this._markerPos, 'MINING RING');
      }
    } else if (this.phaseN === 2) {
      const pAng = Math.atan2(pLocal.y, pLocal.x);
      if (marker) {
        this._markerPos.set(Math.cos(pAng) * HUD.spokeGapRadius, Math.sin(pAng) * HUD.spokeGapRadius, 0);
        marker.set(this._markerPos, 'SPOKE GAP');
      }
      if (bar) {
        const halfPi = Math.PI * 0.5;
        const rel = ((pAng - this.actors.theta - SPOKE.angles[0]) % halfPi + halfPi) % halfPi;
        bar.set(1 - rel / halfPi, 'SPOKE');
      }
    } else if (this.phaseN === 3) {
      const d = this.actors.nearestLivingDrive(pLocal);
      if (d && marker) {
        if (d.open >= DRV.openThreshold) {
          this._markerPos.copy(d.posRing).applyMatrix4(this.plant.ringFrame.matrixWorld);
          marker.set(this._markerPos, 'DRIVE');
        } else {
          this._markerPos.copy(d.pad.posRing).applyMatrix4(this.plant.ringFrame.matrixWorld);
          marker.set(this._markerPos, 'PAD');
        }
      }
      if (bar) {
        if (activePadHold >= 0) {
          bar.set(clamp(this.plant.drives[activePadHold].holdTime / DRV.padHoldDuration, 0, 1), 'HATCH');
        } else {
          bar.set(this.actors.drivesDestroyed / DRV.count, 'DRIVES');
        }
      }
    } else if (this.phaseN === 4) {
      if (marker) {
        this._markerPos.set(0, 0, RAIL.z1);
        marker.set(this._markerPos, 'MUZZLE');
      }
    } else if (this.phaseN === 5) {
      if (marker) {
        this._markerPos.set(0, 0, RAIL.coreZ);
        marker.set(this._markerPos, 'CORE');
      }
    } else if (this.phaseN === 6) {
      if (marker) {
        const gapZ = clamp(pLocal.z, RAIL.z0 + HUD.exitGapZPad, RAIL.z1 - HUD.exitGapZPad);
        this._markerPos.set(HUD.exitGapX, 0, gapZ);
        marker.set(this._markerPos, 'EXIT GAP');
      }
    }
  }
}
