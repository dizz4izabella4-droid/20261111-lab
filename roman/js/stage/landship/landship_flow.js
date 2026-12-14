// Landship mission flow: phase machine (0..6), radio triggers, wingman orders,
// HUD markers & progress bars, and dev phase jump.
// Layer 5 (flow): imports only config. Creates no meshes or materials.

import { CONFIG } from './landship_config.js';

const F = CONFIG.flow;
const S = CONFIG.ship;
const A = CONFIG.actors;
const SW = A.swarm;

function makeVec(THREE) {
  if (THREE && typeof THREE.Vector3 === 'function') return new THREE.Vector3();
  return {
    x: 0,
    y: 0,
    z: 0,
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; },
  };
}

function distSq(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return dx * dx + dy * dy + dz * dz;
}

export class LandshipFlow {
  constructor(ctx, actors, cine) {
    this.ctx = ctx;
    this.actors = actors;
    this.cine = cine;
    this.base = ctx.base || makeVec(ctx.THREE);

    this._phase = 0;
    this._phaseTime = 0;
    this._progressTime = 0;
    this._idleHintSaid = false;
    this._lastDt = F.defaultDt;
    this._started = false;
    this._done = false;

    this._scanTriggered = false;
    this._shipSeenSaid = false;

    this._saidSwarm = false;
    this._saidSquad = false;
    this._saidHaruDecoy = false;
    this._saidHubExposed = false;
    this._saidPlayerHub = false;
    this._saidDeckLanded = false;
    this._rinHubKills = 0;
    this._deckUnitsSpawned = false;

    this._haruX = F.haru.startX;
    this._haruDir = -1;
    this._haruPasses = 0;

    this._hangarTimer = F.hangarInitTimer;
    this._hangarSide = 0;
    this._catapultTimer = F.catapultInitTimer;

    // Pre-allocated scratch vectors (zero per-frame allocation)
    this._tmpP = makeVec(ctx.THREE);
    this._tmpGoal = makeVec(ctx.THREE);
    this._tmpLook = makeVec(ctx.THREE);
    this._haruLocal = makeVec(ctx.THREE);
  }

  get phase() {
    return this._phase;
  }

  get done() {
    return this._done;
  }

  start() {
    if (this._started) return;
    this._started = true;
    this._phase = 0;
    this._phaseTime = 0;
    this._progressTime = 0;
    this._idleHintSaid = false;
    this.ctx.say('start');
  }

  _getPlayerLocal(playerObj, out) {
    const pl = playerObj || this.ctx.player;
    if (!pl || !pl.pos) return null;
    out.set(pl.pos.x - this.base.x, pl.pos.y - this.base.y, pl.pos.z - this.base.z);
    return out;
  }

  _getWingUnit(i) {
    const w = this.ctx.wing;
    if (!w) return null;
    const arr = Array.isArray(w) ? w : w.units;
    return arr && arr[i] ? arr[i] : null;
  }

  _updatePhase2Marker() {
    let best = null;
    let bestD2 = Infinity;
    const pl = this._getPlayerLocal(null, this._tmpP);
    const covers = this.actors.covers;
    for (let i = 0; i < covers.length; i++) {
      const c = covers[i];
      if (!c.alive) continue;
      const d2 = pl ? distSq(c.localPos, pl) : i;
      if (d2 < bestD2) { bestD2 = d2; best = c; }
    }
    if (!best) {
      const hubs = this.actors.hubs;
      for (let i = 0; i < hubs.length; i++) {
        const h = hubs[i];
        if (!h.alive) continue;
        const d2 = pl ? distSq(h.localPos, pl) : i;
        if (d2 < bestD2) { bestD2 = d2; best = h; }
      }
    }
    if (best) this.ctx.marker.set(best.localPos, best.kind === 'cover' ? 'DRIVE COVER' : 'DRIVE HUB');
    else this.ctx.marker.clear();
  }

  _updatePhase3Marker() {
    let best = null;
    let bestD2 = Infinity;
    const pl = this._getPlayerLocal(null, this._tmpP);
    const valves = this.actors.valves;
    for (let i = 0; i < valves.length; i++) {
      const v = valves[i];
      if (!v.alive) continue;
      const d2 = pl ? distSq(v.localPos, pl) : i;
      if (d2 < bestD2) { bestD2 = d2; best = v; }
    }
    if (best) this.ctx.marker.set(best.localPos, 'VALVE');
    else this.ctx.marker.clear();
  }

  consumeActorEvents() {
    const evs = this.actors.events;
    if (!evs || evs.length === 0) return;
    for (let i = 0; i < evs.length; i++) {
      const ev = evs[i];
      if (ev === 'hub_exposed') {
        if (!this._saidHubExposed) {
          this._saidHubExposed = true;
          this.ctx.say('hub_exposed');
        }
      } else if (ev === 'cover_broken') {
        this._progressTime = 0;
        if (this._phase === 2) this._updatePhase2Marker();
      } else if (ev === 'hub_destroyed_rin') {
        this._progressTime = 0;
        this._rinHubKills++;
        if (this._rinHubKills === 1 || this.actors.hubsLost >= F.p2HubTarget) {
          this.ctx.say('rin_hub');
        }
        if (this._phase === 2) this._updatePhase2Marker();
      } else if (ev === 'hub_destroyed_player') {
        this._progressTime = 0;
        if (!this._saidPlayerHub) {
          this._saidPlayerHub = true;
          this.ctx.say('player_hub');
        }
        if (this._phase === 2) this._updatePhase2Marker();
      } else if (ev === 'turret_destroyed') {
        this._progressTime = 0;
      } else if (ev === 'valve_destroyed') {
        this._progressTime = 0;
        this.ctx.say('stack_down');
        if (this._phase === 3) this._updatePhase3Marker();
      } else if (ev === 'core_destroyed') {
        this._progressTime = 0;
      } else if (ev === 'swarm_released') {
        if (!this._saidSwarm) {
          this._saidSwarm = true;
          this.ctx.say('swarm_hangar');
        }
      } else if (ev === 'squad_launched') {
        if (!this._saidSquad) {
          this._saidSquad = true;
          this.ctx.say('squad_launch');
        }
      }
    }
    evs.length = 0;
  }

  _setPhase(next) {
    if (this._phase === next) return;
    const prev = this._phase;
    this._phase = next;
    this._phaseTime = 0;
    this._progressTime = 0;
    this._idleHintSaid = false;
    this.actors.setCoreLockable(next === 4);

    if (prev === 1 || prev === 3) {
      this.ctx.holdWing(0, null);
      this.ctx.holdWing(1, null);
    }

    if (next === 1) {
      this.ctx.say('turrets_awake');
    } else if (next === 2) {
      this._updatePhase2Marker();
    } else if (next === 3) {
      this.ctx.say('tracks_down');
      this.ctx.say('deck_order');
      if (!this._deckUnitsSpawned) {
        this._deckUnitsSpawned = true;
        this.actors.spawnDeckUnits();
      }
      this._updatePhase3Marker();
    } else if (next === 4) {
      this.ctx.say('ship_stops');
      this.ctx.say('core_open');
      this.actors.resetHatch();
      this.ctx.marker.set(this.actors.core.localPos, 'CORE');
    } else if (next === 5) {
      this.ctx.marker.clear();
      this.ctx.bar.clear();
      this.ctx.say('breakup');
      this.cine.play('breakup', this.actors.shipX, this.actors.shipY);
    } else if (next === 6) {
      this._done = true;
      this.ctx.marker.clear();
      this.ctx.bar.clear();
      this.ctx.end('clear');
    }
  }

  kill(t) {
    const res = this.actors.kill(t, false);
    this.consumeActorEvents();
    return res;
  }

  beam(P, D, L, R, thin) {
    const kills = this.actors.beam(P, D, L, R, thin, this._lastDt);
    this.consumeActorEvents();
    return kills;
  }

  /**
   * 10-step frame update in exact original order. Zero per-frame allocation.
   */
  update(dt, playerOverride) {
    if (this._done || dt <= 0) return this._done ? 'done' : 'run';
    this._lastDt = dt;
    this._phaseTime += dt;
    this._progressTime += dt;

    const pl = playerOverride || this.ctx.player;
    const plLocal = this._getPlayerLocal(pl, this._tmpP);
    const plVel = pl && pl.vel ? pl.vel : null;

    // ---- 1. Ship mover and model.update(dt, v) ----
    this.actors.stepShip(dt);

    // ---- 2. Distance & idle hint ----
    let dShip = Infinity;
    if (plLocal) {
      const ex = plLocal.x - this.actors.shipX;
      const ey = plLocal.y - this.actors.shipY;
      const ez = plLocal.z;
      dShip = Math.hypot(ex, ey, ez);
    }

    if (this._phase >= 1 && this._phase <= 4 && !this._idleHintSaid && this._progressTime >= F.idleHintTime) {
      this._idleHintSaid = true;
      this.ctx.say('idle_hint');
    }

    // ---- 3. Phase 0 scan & ship_seen + Phase transitions ----
    if (!this._scanTriggered && dShip < F.scanDist) {
      this._scanTriggered = true;
      this.cine.play('scan');
      this.ctx.say('mio_scan');
    }
    this.cine.updateScan(dt);
    if (!this._shipSeenSaid && dShip < F.shipSeenDist) {
      this._shipSeenSaid = true;
      this.ctx.say('ship_seen');
    }

    if (this._phase === 0 && dShip < F.scanDist) {
      this._setPhase(1);
    } else if (this._phase === 1 && (this.actors.turretsDown >= F.p1TurretTarget || this._phaseTime >= F.p1Timeout)) {
      this._setPhase(2);
    } else if (this._phase === 2 && this.actors.hubsLost >= F.p2HubTarget) {
      this._setPhase(3);
    } else if (this._phase === 3 && this.actors.valvesDown >= F.p3ValveTarget && this.actors.v <= F.stopEps) {
      this._setPhase(4);
    } else if (this._phase === 4 && !this.actors.core.alive) {
      this._setPhase(5);
    } else if (this._phase === 5 && this.cine.breakupDone && !this.ctx.talking()) {
      this._setPhase(6);
      return 'done';
    }

    // ---- 4. Deck Turrets (phases 1..4) ----
    const haru = this._getWingUnit(0);
    let hasHaru = false;
    if (haru && haru.pos) {
      this._haruLocal.set(haru.pos.x - this.base.x, haru.pos.y - this.base.y, haru.pos.z - this.base.z);
      hasHaru = true;
    }

    this.actors.updateTurrets(
      dt,
      plLocal,
      plVel,
      this._haruLocal,
      hasHaru,
      this._phase === 1,
      this._phase >= 1 && this._phase <= 4,
    );

    // ---- 5. Hangars & Catapult (phases 1..3) ----
    if (this._phase >= 1 && this._phase <= 3) {
      this.actors.updateHangarDoors(dt);

      this._hangarTimer -= dt;
      if (this._hangarTimer <= 0) {
        this._hangarTimer = this._phase === 1 ? F.hangarIntervalP1 : F.hangarIntervalLate;
        if (this.actors.countActiveSwarms() < SW.maxActive) {
          const sideIdx = this._hangarSide;
          this._hangarSide = 1 - this._hangarSide;
          this.actors.releaseSwarm(sideIdx);
          this.consumeActorEvents();
        }
      }

      this._catapultTimer -= dt;
      if (this._catapultTimer <= 0) {
        this._catapultTimer = this._phase === 1 ? F.catapultIntervalP1 : F.catapultIntervalLate;
        this.actors.launchCatapultSquad();
        this.consumeActorEvents();
      }
    }

    this.actors.updateHostiles(dt, plLocal);

    // ---- 6. Wingmen ----
    if (this._phase === 1) {
      const hr = F.haru;
      this._haruX += this._haruDir * hr.speed * dt;
      if (this._haruX <= hr.minX) {
        this._haruX = hr.minX;
        this._haruDir = 1;
        this._haruPasses++;
        if (haru && typeof haru.startAcro === 'function') haru.startAcro('roll', 1, 'acro');
      } else if (this._haruX >= hr.maxX) {
        this._haruX = hr.maxX;
        this._haruDir = -1;
        this._haruPasses++;
        if (haru && typeof haru.startAcro === 'function') haru.startAcro('roll', -1, 'acro');
      }
      if (!this._saidHaruDecoy) {
        this._saidHaruDecoy = true;
        this.ctx.say('haru_decoy');
        if (haru && typeof haru.startAcro === 'function') haru.startAcro('roll', 1, 'acro');
      }
      this._tmpGoal.set(this.actors.shipX + this._haruX, this.actors.shipY + hr.yOffset, hr.z);
      this._tmpLook.set(this.actors.shipX + this._haruX + hr.lookAheadX, this.actors.shipY + hr.yOffset, hr.z);
      this.ctx.holdWing(0, this._tmpGoal, this._tmpLook, 'ship');
    } else if (this._phase === 3) {
      const dh = F.deckHold;
      this._tmpGoal.set(this.actors.shipX + dh.haruPos[0], this.actors.shipY + dh.haruPos[1], dh.haruPos[2]);
      this._tmpLook.set(this.actors.shipX + dh.lookPos[0], this.actors.shipY + dh.lookPos[1], dh.lookPos[2]);
      this.ctx.holdWing(0, this._tmpGoal, this._tmpLook, 'ship');
      this._tmpGoal.set(this.actors.shipX + dh.rinPos[0], this.actors.shipY + dh.rinPos[1], dh.rinPos[2]);
      this.ctx.holdWing(1, this._tmpGoal, this._tmpLook, 'ship');
    }

    // ---- 7. Covers and Hubs (Phase 2) ----
    if (this._phase === 2) {
      const hubs = this.actors.hubs;
      for (let i = 0; i < hubs.length; i++) {
        const h = hubs[i];
        if (!h.alive || !h.exposed) continue;
        if (h.rinDelay > 0) {
          h.rinDelay -= dt;
        } else {
          const sniped = this.ctx.rinSnipe(h);
          if (sniped) {
            if (h.alive) {
              this.actors.destroyHub(h, true);
              this.consumeActorEvents();
            } else {
              this._rinHubKills++;
              if (this._rinHubKills === 1 || this.actors.hubsLost >= F.p2HubTarget) {
                this.ctx.say('rin_hub');
              }
            }
          } else {
            h.rinDelay = A.hub.rinRetryDelay;
          }
        }
      }
      const rem = F.p2HubTarget - this.actors.hubsLost;
      this.ctx.bar.set(rem / F.p2HubTarget, `DRIVE HUBS ${rem}/${F.p2HubTarget}`);
    }

    // ---- 8. Deck (Phase 3) ----
    if (this._phase === 3) {
      if (!this._saidDeckLanded && pl && plLocal && pl.form === 'ms' && !pl.boosting) {
        const sx = plLocal.x - this.actors.shipX;
        const sz = plLocal.z;
        const dyDeck = plLocal.y - this.actors.shipY;
        const onDeck = Math.abs(sx) <= S.halfLen && Math.abs(sz) <= S.halfBeam
          && (pl.grounded === true || (dyDeck >= F.deckLandMinY && dyDeck <= F.deckLandMaxY));
        if (onDeck) {
          this._saidDeckLanded = true;
          this.ctx.say('deck_landed');
        }
      }
      const rem = F.p3ValveTarget - this.actors.valvesDown;
      this.ctx.bar.set(rem / F.p3ValveTarget, `RADIATOR VALVES ${rem}/${F.p3ValveTarget}`);
    }

    // ---- 9. Core (Phase 4) ----
    if (this._phase === 4) {
      this.actors.updateHatch(dt);
      this.ctx.marker.set(this.actors.core.localPos, 'BOW CORE');
      this.ctx.bar.set(Math.max(0, this.actors.core.hp / this.actors.core.maxHp), 'BOW CORE');
    }

    // ---- 10. Breakup (Phase 5) ----
    if (this._phase === 5) {
      this.cine.updateBreakup(dt);
    }

    this.actors.updateBurst(dt);
    return 'run';
  }

  /**
   * Dev jump to phase n (0..5) for ?stagephase=n and viewer controls.
   */
  jump(n) {
    const target = Math.max(0, Math.min(F.maxJumpPhase, n | 0));
    this._done = false;
    this.cine.reset();
    this._deckUnitsSpawned = false;

    this.actors.resetState({
      turretsDownCount: target >= 2 ? F.p1TurretTarget : 0,
      hubsBroken: target >= 3,
      valvesDown: target >= 4,
      coreDead: target >= 5,
      hatchOpen: target >= 4,
      stopShip: target >= 4,
    });

    const pl = this.ctx.player;
    if (pl && pl.pos) {
      const off = F.jumpOffsets[target];
      pl.pos.set(
        this.base.x + this.actors.shipX + off[0],
        this.base.y + this.actors.shipY + off[1],
        this.base.z + off[2],
      );
      if (pl.vel) pl.vel.set(0, 0, 0);
    }

    this._phase = -1;
    this._setPhase(target);
  }

  dispose() {
    this.ctx.marker.clear();
    this.ctx.bar.clear();
    this.ctx.holdWing(0, null);
    this.ctx.holdWing(1, null);
  }
}
