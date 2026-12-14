// comet_flow.js — Layer 4 (flow) for COLD WAKE (stage id: comet).
// Mission phase machine (phases 0..6 per design §7), radio trigger keys (§10),
// wingman goals (§9, rinFoes = ping.revealed), HUD markers/bars, and dev jump(n).
// Creates ZERO meshes/materials and reads all tunable numbers from CONFIG.

import { CONFIG } from './comet_config.js';

const P = CONFIG.phases;

export class CometFlow {
  constructor(deps) {
    this.ctx = deps.ctx;
    this.world = deps.world;
    this.jets = deps.jets;
    this.rig = deps.rig;
    this.skimmers = deps.skimmers;
    this.ping = deps.ping;
    this.cine = deps.cine;

    this.phaseN = P.arrive;
    this.phaseTime = 0;
    this.idleTime = 0;
    this.finished = false;
    this.done = false;

    // Trigger tracking (each said once per run except cable_cut x2 and idle_hint once/phase)
    this._saidOnce = new Set();
    this._cableCutSaidCount = 0;
    this._idleHintSaidPhase = -1;

    // Phase sub-state
    this._wave1Spawned = false;
    this._wave2Spawned = false;
    this._phase3Spawned = false;
    this._eruptionStarted = false;
    this._flipStarted = false;
    this._breakupStarted = false;
    this._goldStarted = false;
    this._finishStarted = false;

    // Wingman timers
    this._haruAngle = 0;
    this._haruShotCd = 0;
    this._rinSnipeCd = 0;
    this._rinKillCount = 0;

    // Preallocated scratch vectors/records (zero per-frame allocation)
    this._haruGoal = { x: 0, y: 0, z: 0 };
    this._rinGoal = { x: 0, y: 0, z: 0 };
    this._exitMarker = {
      x: CONFIG.sunDir[0] * CONFIG.flow.outMarkerDist,
      y: CONFIG.sunDir[1] * CONFIG.flow.outMarkerDist,
      z: CONFIG.sunDir[2] * CONFIG.flow.outMarkerDist,
    };
    this._jetInfo = { index: 0, dist: Infinity, cyclePhase: 0, on: false };
    this._tmpVec = { x: 0, y: 0, z: 0 };

    // Wire cine completion callback
    if (this.cine) {
      this.cine.onDone = (name) => this.onCineDone(name);
    }
  }

  get phase() {
    return this.phaseN;
  }

  get rinFoes() {
    return this.ping ? this.ping.revealed : [];
  }

  _sayOnce(key) {
    if (this._saidOnce.has(key)) return false;
    this._saidOnce.add(key);
    if (this.ctx && typeof this.ctx.say === 'function') {
      this.ctx.say(key);
    }
    return true;
  }

  _sayRepeatable(key) {
    if (this.ctx && typeof this.ctx.say === 'function') {
      this.ctx.say(key);
    }
  }

  _setPhase(next) {
    this.phaseN = next;
    this.phaseTime = 0;
    this.idleTime = 0;
    const pingOn = next >= CONFIG.ping.phaseMin && next <= CONFIG.ping.phaseMax;
    if (this.ping && typeof this.ping.setEnabled === 'function') {
      this.ping.setEnabled(pingOn);
    }
  }

  start() {
    this._setPhase(P.arrive);
    this._sayOnce('start');
  }

  notifyProgress() {
    this.idleTime = 0;
  }

  onIceSplit() {
    this.notifyProgress();
    this._sayOnce('ice_split');
  }

  onStandComet() {
    this._sayOnce('stand_comet');
  }

  onJetPush(playerVel, pushVec) {
    if (!pushVec) return;
    const pMag = Math.hypot(pushVec.x, pushVec.y, pushVec.z);
    if (pMag <= CONFIG.math.smallEps) return;

    this._sayOnce('jet_push');

    if (playerVel) {
      const vMag = Math.hypot(playerVel.x, playerVel.y, playerVel.z);
      if (vMag > CONFIG.jets.rideSpeed) {
        const dot = (playerVel.x * pushVec.x + playerVel.y * pushVec.y + playerVel.z * pushVec.z) / (vMag * pMag);
        if (dot >= CONFIG.jets.rideAngleCos) {
          this._sayOnce('jet_ride');
        }
      }
    }
  }

  onCineDone(name) {
    if (name === 'eruption' && this.phaseN === P.flip && !this._flipStarted) {
      this._flipStarted = true;
      this._sayOnce('rig_flip');
      if (this.cine) this.cine.play('flip');
    } else if (name === 'flip' && this.phaseN === P.flip) {
      this._sayOnce('core_open');
      if (this.ctx && this.ctx.marker && this.rig && this.rig.core) {
        this.ctx.marker.set(this.rig.core.posLocal, 'CORE');
      }
      if (this.ctx && this.ctx.bar) {
        this.ctx.bar.set(1, 'CORE');
      }
    } else if (name === 'breakup' && this.phaseN === P.flip && !this._goldStarted) {
      this._goldStarted = true;
      this._setPhase(P.roll);
      this._sayOnce('gold_tail');
      if (this.cine) this.cine.play('gold');
      if (this.ctx && this.ctx.marker) {
        this.ctx.marker.set(this._exitMarker, 'EXIT');
      }
    } else if (name === 'gold' && this.phaseN === P.roll) {
      this._setPhase(P.out);
      if (this.ctx && typeof this.ctx.holdWing === 'function') {
        this.ctx.holdWing(0, null);
        this.ctx.holdWing(1, null);
      }
      if (this.ctx && this.ctx.marker) {
        this.ctx.marker.set(this._exitMarker, 'EXIT');
      }
    } else if (name === 'finish') {
      this.done = true;
    }
  }

  _updateWingmen(dt, playerLocal) {
    if (!this.ctx || typeof this.ctx.holdWing !== 'function' || !playerLocal) return;
    const fCfg = CONFIG.flow;
    const sun = this.world && this.world.sunDir ? this.world.sunDir : null;
    const sx = sun ? sun.x : CONFIG.sunDir[0];
    const sy = sun ? sun.y : CONFIG.sunDir[1];
    const sz = sun ? sun.z : CONFIG.sunDir[2];

    // Rin (1): phases 1..4 just outside coma on sun side, clamped to |goal| > 5200
    if (this.phaseN >= P.coma && this.phaseN <= P.flip) {
      let rx = playerLocal.x + sx * fCfg.rinSunOffset;
      let ry = playerLocal.y + sy * fCfg.rinSunOffset;
      let rz = playerLocal.z + sz * fCfg.rinSunOffset;
      const rLen = Math.hypot(rx, ry, rz) || 1;
      if (rLen < fCfg.rinMinOriginDist) {
        const s = fCfg.rinMinOriginDist / rLen;
        rx *= s;
        ry *= s;
        rz *= s;
      }
      this._rinGoal.x = rx;
      this._rinGoal.y = ry;
      this._rinGoal.z = rz;
      this.ctx.holdWing(1, this._rinGoal, playerLocal);

      // Rin snipes outlined hostiles during ping reveal window
      if (this._rinSnipeCd > 0) this._rinSnipeCd -= dt;
      const revealed = this.rinFoes;
      if (this._rinSnipeCd <= 0 && revealed.length > 0 && typeof this.ctx.rinSnipe === 'function') {
        for (let i = 0; i < revealed.length; i++) {
          const target = revealed[i];
          if (target && target.alive) {
            const fired = this.ctx.rinSnipe(target);
            if (fired) {
              this._rinSnipeCd = fCfg.rinSnipeEvery;
              this._rinKillCount++;
              this.notifyProgress();
              if (this._rinKillCount === 1) {
                this._sayOnce('rin_snipe');
              }
            }
            break;
          }
        }
      }
    } else if (this.phaseN >= P.roll) {
      this.ctx.holdWing(1, null);
    }

    // Haru (0): phases 1 & 2 formation inside fog (<= 250 m); phase 3 orbits rig at 300 m, shoots turrets
    if (this.phaseN === P.coma || this.phaseN === P.jets) {
      this._haruGoal.x = playerLocal.x - sx * fCfg.haruFogDist;
      this._haruGoal.y = playerLocal.y;
      this._haruGoal.z = playerLocal.z - sz * fCfg.haruFogDist;
      this.ctx.holdWing(0, this._haruGoal, playerLocal);
    } else if (this.phaseN === P.cables && this.rig) {
      this._haruAngle += fCfg.haruOrbitSpeed * dt;
      const rp = this.rig.pos;
      this._haruGoal.x = rp.x + Math.cos(this._haruAngle) * fCfg.haruOrbitRadius;
      this._haruGoal.y = rp.y + fCfg.haruOrbitHeight;
      this._haruGoal.z = rp.z + Math.sin(this._haruAngle) * fCfg.haruOrbitRadius;
      this.ctx.holdWing(0, this._haruGoal, rp);

      if (this._haruShotCd > 0) this._haruShotCd -= dt;
      if (this._haruShotCd <= 0 && typeof this.ctx.wingShot === 'function' && this.rig.turrets) {
        for (let i = 0; i < this.rig.turrets.length; i++) {
          const t = this.rig.turrets[i];
          if (t && t.alive) {
            this.ctx.wingShot(0, this._haruGoal, t.localPos);
            this._haruShotCd = fCfg.haruShotEvery;
            break;
          }
        }
      }
    } else if (this.phaseN >= P.flip) {
      this.ctx.holdWing(0, null);
    }
  }

  _checkPingKeys() {
    if (!this.ping) return;
    if (this.ping.justPinged || this.ping.pingCount > 0) {
      this._sayOnce('ping_first');
      if (this.ping.revealed.length > 0) {
        this._sayOnce('swarm');
      }
    }
  }

  _checkCableKeys() {
    if (!this.rig) return;
    const cut = this.rig.cutCount;
    if (cut >= CONFIG.flow.cableCutFirst && this._cableCutSaidCount === 0) {
      this._cableCutSaidCount = 1;
      this.notifyProgress();
      this._sayRepeatable('cable_cut');
    }
    if (cut >= CONFIG.flow.cableCutLast && this._cableCutSaidCount < 2) {
      this._cableCutSaidCount = 2;
      this.notifyProgress();
      this._sayRepeatable('cable_cut');
    }
  }

  /**
   * Dev helper: ?stagephase=n (design §7).
   */
  jump(n) {
    const fCfg = CONFIG.flow;
    const targetPhase = Math.max(P.arrive, Math.min(P.out, n | 0));
    const pl = this.ctx ? this.ctx.player : null;
    const base = this.ctx && this.ctx.base ? this.ctx.base : { x: 0, y: 0, z: 0 };

    const placeLocal = (lx, ly, lz) => {
      if (pl && pl.pos) {
        pl.pos.set(lx + base.x, ly + base.y, lz + base.z);
        if (pl.vel) pl.vel.set(0, 0, 0);
      }
    };

    const rigPos = this.rig ? this.rig.pos : { x: 0, y: 0, z: 0 };
    const rigNrm = this.rig && this.rig.ventNormal ? this.rig.ventNormal : { x: 0, y: 1, z: 0 };

    this._setPhase(targetPhase);

    if (targetPhase === P.arrive) {
      placeLocal(CONFIG.spawn[0], CONFIG.spawn[1], CONFIG.spawn[2]);
    } else if (targetPhase === P.coma) {
      placeLocal(fCfg.jumpP1[0], fCfg.jumpP1[1], fCfg.jumpP1[2]);
      if (this.skimmers && !this._wave1Spawned) {
        this._wave1Spawned = true;
        this._tmpVec.x = fCfg.jumpP1[0];
        this._tmpVec.y = fCfg.jumpP1[1];
        this._tmpVec.z = fCfg.jumpP1[2];
        this.skimmers.spawnWave(CONFIG.skimmers.wave1Count, this._tmpVec, CONFIG.skimmers.spawnSpread);
      }
    } else if (targetPhase === P.jets) {
      placeLocal(fCfg.jumpP2[0], fCfg.jumpP2[1], fCfg.jumpP2[2]);
      this._wave1Spawned = true;
      this._wave2Spawned = true;
      if (this.ctx && this.ctx.marker && this.rig) {
        this.ctx.marker.set(rigPos, 'RIG');
      }
    } else if (targetPhase === P.cables) {
      placeLocal(
        rigPos.x + rigNrm.x * fCfg.jumpP3RigDist,
        rigPos.y + rigNrm.y * fCfg.jumpP3RigDist,
        rigPos.z + rigNrm.z * fCfg.jumpP3RigDist,
      );
      if (this.rig) this.rig.setTurretsActive(true);
      if (this.skimmers && !this._phase3Spawned) {
        this._phase3Spawned = true;
        this.skimmers.spawnWave(CONFIG.skimmers.phase3Count, rigPos, CONFIG.skimmers.rigSpawnSpread);
      }
    } else if (targetPhase === P.flip) {
      placeLocal(
        rigPos.x + rigNrm.x * fCfg.jumpP4RigDist,
        rigPos.y + rigNrm.y * fCfg.jumpP4RigDist,
        rigPos.z + rigNrm.z * fCfg.jumpP4RigDist,
      );
      if (this.rig) {
        this.rig.setTurretsActive(true);
        this.rig.forceCutCables(fCfg.jumpP4CutCount);
      }
    } else if (targetPhase === P.roll) {
      placeLocal(
        rigPos.x + rigNrm.x * fCfg.jumpP5RigDist,
        rigPos.y + rigNrm.y * fCfg.jumpP5RigDist,
        rigPos.z + rigNrm.z * fCfg.jumpP5RigDist,
      );
      if (this.rig) this.rig.setBreakUp(1);
      this._goldStarted = true;
      if (this.cine) this.cine.play('gold');
    } else if (targetPhase === P.out) {
      placeLocal(
        rigPos.x + rigNrm.x * fCfg.jumpP6RigDist,
        rigPos.y + rigNrm.y * fCfg.jumpP6RigDist,
        rigPos.z + rigNrm.z * fCfg.jumpP6RigDist,
      );
      if (this.rig) this.rig.setBreakUp(1);
      if (this.world && typeof this.world.setGold === 'function') this.world.setGold(true);
      if (this.jets && typeof this.jets.setGold === 'function') this.jets.setGold(true);
    }
  }

  update(dt, playerLocal, zoneInfo) {
    if (this.done) return 'done';
    if (dt > 0) {
      this.phaseTime += dt;
      this.idleTime += dt;
    }

    const fCfg = CONFIG.flow;

    // Idle hint: once per phase if no progress for 40 s
    if (this.idleTime >= fCfg.idleHintDelay && this._idleHintSaidPhase !== this.phaseN) {
      this._idleHintSaidPhase = this.phaseN;
      this._sayRepeatable('idle_hint');
    }

    this._updateWingmen(dt, playerLocal);

    switch (this.phaseN) {
      case P.arrive: {
        if (this.phaseTime >= fCfg.mioScanDelay) {
          this._sayOnce('mio_scan');
          if (this.ctx && this.ctx.marker && this.rig) {
            this.ctx.marker.set(this.rig.pos, 'RIG');
          }
        }
        if (zoneInfo && zoneInfo.zone !== 'outside') {
          this._setPhase(P.coma);
          this._sayOnce('fog_in');
          if (this.skimmers && !this._wave1Spawned) {
            this._wave1Spawned = true;
            this.skimmers.spawnWave(CONFIG.skimmers.wave1Count, playerLocal, CONFIG.skimmers.spawnSpread);
          }
        }
        break;
      }

      case P.coma: {
        this._checkPingKeys();
        const alive = this.skimmers ? this.skimmers.aliveCount : 0;

        if (!this._wave2Spawned) {
          if (alive <= CONFIG.skimmers.wave2TriggerAlive || this.phaseTime >= CONFIG.skimmers.wave2TriggerTime) {
            this._wave2Spawned = true;
            this.notifyProgress();
            if (this.skimmers) {
              this.skimmers.spawnWave(CONFIG.skimmers.wave2Count, playerLocal, CONFIG.skimmers.spawnSpread);
            }
          }
        }

        const totalP1 = CONFIG.skimmers.wave1Count + CONFIG.skimmers.wave2Count;
        const killed = this.skimmers ? this.skimmers.totalKilled : 0;
        if (this.ctx && this.ctx.bar) {
          this.ctx.bar.set(Math.min(1, killed / totalP1), 'SKIMMERS');
        }

        if (this._wave1Spawned && this._wave2Spawned && alive === 0) {
          this._setPhase(P.jets);
          if (this.ctx && this.ctx.marker && this.rig) {
            this.ctx.marker.set(this.rig.pos, 'RIG');
          }
        }
        break;
      }

      case P.jets: {
        this._checkPingKeys();
        if (this.jets && playerLocal) {
          this.jets.nearestInfo(playerLocal, this._jetInfo);
          if (this._jetInfo.dist <= fCfg.jetSeenDist) {
            this._sayOnce('jet_seen');
          }
          if (this.ctx && this.ctx.bar) {
            this.ctx.bar.set(1 - this._jetInfo.cyclePhase / CONFIG.jets.period, 'JET');
          }
        }
        if (this.rig && playerLocal) {
          const dx = playerLocal.x - this.rig.pos.x;
          const dy = playerLocal.y - this.rig.pos.y;
          const dz = playerLocal.z - this.rig.pos.z;
          if (Math.hypot(dx, dy, dz) <= fCfg.rigSeenDist) {
            this._setPhase(P.cables);
            this._sayOnce('rig_seen');
            this.rig.setTurretsActive(true);
            if (this.skimmers && !this._phase3Spawned) {
              this._phase3Spawned = true;
              this.skimmers.spawnWave(CONFIG.skimmers.phase3Count, this.rig.pos, CONFIG.skimmers.rigSpawnSpread);
            }
          }
        }
        break;
      }

      case P.cables: {
        this._checkPingKeys();
        this._checkCableKeys();

        if (this.rig) {
          const cut = this.rig.cutCount;
          if (cut === 0 && this.phaseTime >= fCfg.cableHintDelay) {
            this._sayOnce('cable_hint');
          }
          if (this.ctx && this.ctx.bar) {
            this.ctx.bar.set(cut / CONFIG.rig.cableCount, 'CABLES');
          }

          // Marker on nearest visible uncut cable (within 300 m or during ping reveal)
          if (this.ctx && this.ctx.marker && playerLocal) {
            const pingVis = !!(this.ping && this.ping.revealTimer > 0);
            let bestCable = null;
            let bestDist = Infinity;
            for (let i = 0; i < this.rig.cables.length; i++) {
              const c = this.rig.cables[i];
              if (c.cut) continue;
              const d = Math.hypot(
                playerLocal.x - c.midPos.x,
                playerLocal.y - c.midPos.y,
                playerLocal.z - c.midPos.z,
              );
              if ((pingVis || d <= CONFIG.rig.cableVisibleDist) && d < bestDist) {
                bestDist = d;
                bestCable = c;
              }
            }
            if (bestCable) {
              this.ctx.marker.set(bestCable.midPos, 'CABLE');
            } else {
              this.ctx.marker.clear();
            }
          }

          if (this.rig.allCablesCut) {
            this._setPhase(P.flip);
            if (!this._eruptionStarted) {
              this._eruptionStarted = true;
              if (this.cine) this.cine.play('eruption');
            }
          }
        }
        break;
      }

      case P.flip: {
        this._checkPingKeys();
        this._checkCableKeys();

        if (this.rig && this.rig.allCablesCut && !this._eruptionStarted) {
          this._eruptionStarted = true;
          if (this.cine) this.cine.play('eruption');
        }

        if (this.rig && !this.rig.core.alive && !this._breakupStarted) {
          this._breakupStarted = true;
          this.notifyProgress();
          this._sayOnce('core_hit');
          if (this.ctx && this.ctx.marker) this.ctx.marker.clear();
          if (this.ctx && this.ctx.bar) this.ctx.bar.clear();
          if (this.ping) this.ping.setEnabled(false);
          if (this.cine) this.cine.play('breakup');
        }
        break;
      }

      case P.roll: {
        // Handled by cine.play('gold'); onCineDone('gold') advances to P.out
        break;
      }

      case P.out: {
        const outside = zoneInfo && zoneInfo.zone === 'outside';
        if ((outside || this.phaseTime >= CONFIG.cine.finishOutDuration) && !this._finishStarted) {
          this._finishStarted = true;
          this.finished = true;
          this._sayOnce('finish');
          if (this.ctx && this.ctx.marker) this.ctx.marker.clear();
          if (this.ctx && this.ctx.bar) this.ctx.bar.clear();
          if (this.cine) this.cine.play('finish');
          else this.done = true;
        }
        break;
      }

      default:
        break;
    }

    return this.done ? 'done' : 'run';
  }
}
