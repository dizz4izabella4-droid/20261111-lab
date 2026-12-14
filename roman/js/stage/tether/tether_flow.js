// Layer 4: Mission flow for Orbital Elevator (`tether`) stage (G35).
// Owns phase machine (0..6), radio triggers, altitude callouts, standing surface dispatch,
// wingman goals, HUD markers/bars, and dev jump.
// Creates no meshes or materials; reads all numbers from CONFIG; talks to actors & cine via methods/state.

import { clamp } from '../../util.js';
import { CONFIG } from './tether_config.js';
import { findStaticSurface } from './tether_world.js';

/**
 * Altitude in km from stage-local y (400 km at y=0 down to 100 km at y<=-12000).
 */
export function altKm(py) {
  const al = CONFIG.altitude;
  return al.maxKm - al.spanKm * clamp(-py / al.spanY, 0, 1);
}

export class TetherFlow {
  /**
   * @param {object} ctx - StageHost ctx
   * @param {object} actors - TetherActors (or fake actors in unit tests)
   * @param {object} cine - TetherCine (or fake cine in unit tests)
   */
  constructor(ctx, actors, cine) {
    this.ctx = ctx;
    this.actors = actors;
    this.cine = cine;
    const V3 = ctx.THREE.Vector3;

    this.phaseN = 0;
    this._phaseT = 0;
    this._phaseIdleT = 0;
    this._idleHintSaidInPhase = false;
    this._t = 0;
    this._done = false;
    this._drillBurnTime = -1;

    this._saidOnce = {
      start: false,
      mio_scan: false,
      swarm: false,
      rin_snipe: false,
      station_clear: false,
      go_down: false,
      cutter_seen: false,
      shield_turn: false,
      shield_spin: false,
      ribbon_stand: false,
      car_loose: false,
      bolt_hit: false,
      car_stop: false,
      car_bumper: false,
      glow_seen: false,
      drill_seen: false,
      core_open: false,
      core_hit: false,
      drill_burn: false,
      finish: false,
    };
    this._altCalled = CONFIG.altitude.thresholds.map(() => false);

    // Preallocated scratch vectors & state (ZERO per-frame allocation)
    this._surfPoint = new V3();
    this._surfNormal = new V3();
    this._surfVel = new V3();
    this._surfState = { found: false, bestD: 0, isRibbon: false };
    this._haruGoal = new V3();
    this._haruLook = new V3();
    this._rinGoal = new V3();
    this._rinLook = new V3();
    const ms = CONFIG.flow.markerStation;
    this._markerStation = new V3(ms[0], ms[1], ms[2]);
    this._markerCar = new V3(0, CONFIG.car.startY, 0);
  }

  get phase() {
    return this.phaseN;
  }

  get done() {
    return this._done;
  }

  get totalTime() {
    return this._t;
  }

  _sayOnce(key) {
    if (this._saidOnce[key]) return false;
    this._saidOnce[key] = true;
    if (this.ctx.say) this.ctx.say(key);
    return true;
  }

  start() {
    const fl = CONFIG.flow;
    const devPhase = this.ctx.dev && this.ctx.dev.phase != null ? this.ctx.dev.phase : null;
    if (devPhase != null && devPhase >= fl.minPhase && devPhase <= fl.maxPhase) {
      this.jump(devPhase);
    } else {
      this.enterPhase(0);
    }
  }

  enterPhase(n) {
    this.phaseN = n;
    this._phaseT = 0;
    this._phaseIdleT = 0;
    this._idleHintSaidInPhase = false;

    if (n === 0) {
      this._sayOnce('start');
    } else if (n === 1) {
      this.actors.startWave1();
      this._sayOnce('swarm');
    } else if (n === 2) {
      this._sayOnce('go_down');
    } else if (n === 3) {
      this.actors.releaseCar();
      this._sayOnce('car_loose');
    } else if (n === CONFIG.flow.maxPhase) {
      this.cine.play('up_chase');
    }
  }

  _setPlayerLocal(x, y, z) {
    const pl = this.ctx.player;
    if (!pl || !pl.pos) return;
    if (this.ctx.base) pl.pos.set(x, y, z).add(this.ctx.base);
    else pl.pos.set(x, y, z);
    if (pl.vel) pl.vel.set(0, 0, 0);
  }

  jump(n) {
    const fl = CONFIG.flow;
    const cc = CONFIG.car;
    const p = clamp(n | 0, fl.minPhase, fl.maxPhase);
    this._done = false;
    this._drillBurnTime = -1;
    this.cine.reset(p === fl.maxPhase);

    this.actors.resetSwarms();
    this.actors.resetCutters(p);

    if (p <= 2) {
      this.actors.resetCarTo(cc.startY, false, false, 0);
      this.actors.resetDrill(false);
    } else if (p === 3) {
      this.actors.resetCarTo(cc.startY, true, false, 0);
      this.actors.resetDrill(false);
    } else if (p <= 5) {
      this.actors.resetCarTo(fl.jumpCarStoppedY, false, true, cc.boltCount);
      this.actors.resetDrill(false);
    } else {
      this.actors.resetCarTo(fl.jumpCarStoppedY, false, true, cc.boltCount);
      this.actors.resetDrill(true);
    }

    const jp = fl.jumpPlayerPos[p];
    this._setPlayerLocal(jp[0], jp[1], jp[2]);
    this.enterPhase(p);
  }

  /**
   * Consume state events raised by actors (from update, beam, or kill).
   */
  handleActorEvents() {
    const ev = this.actors.events;
    if (!ev) return;

    if (ev.progress) this._phaseIdleT = 0;
    if (ev.shieldTurned) this._sayOnce('shield_turn');
    if (ev.shieldSpin) this._sayOnce('shield_spin');
    for (let i = 0; i < ev.cutterDownCount; i++) {
      if (this.ctx.say) this.ctx.say('cutter_down');
    }
    if (ev.boltHit) this._sayOnce('bolt_hit');
    if (ev.carStop) this._sayOnce('car_stop');
    if (ev.carBumper) this._sayOnce('car_bumper');
    for (let i = 0; i < ev.clampSayCount; i++) {
      if (this.ctx.say) this.ctx.say('clamp_off');
    }
    if (ev.coreOpen) this._sayOnce('core_open');
    if (ev.coreHit) this._sayOnce('core_hit');
    if (ev.drillBurn && this._sayOnce('drill_burn')) {
      this._drillBurnTime = this._t;
    }

    this.actors.clearEvents();
  }

  advanceTime(dt) {
    this._t += dt;
    this._phaseT += dt;
    this._phaseIdleT += dt;
  }

  updateStanding(pl, pLocal) {
    if (!this.ctx.surface) return;
    if (!pl || pl.form !== 'ms' || pl.xf) {
      this.ctx.surface(null);
      return;
    }

    const maxDist = CONFIG.player.radius + CONFIG.player.standMargin + CONFIG.player.standEps;
    const st = findStaticSurface(
      pLocal.x,
      pLocal.y,
      pLocal.z,
      maxDist,
      this._surfPoint,
      this._surfNormal,
      this._surfVel,
      this._surfState,
    );
    this.actors.findCarSurface(
      pLocal.x,
      pLocal.y,
      pLocal.z,
      this._surfPoint,
      this._surfNormal,
      this._surfVel,
      st,
    );

    if (st.found) {
      this.ctx.surface(this._surfPoint, this._surfNormal, this._surfVel);
      if (st.isRibbon) this._sayOnce('ribbon_stand');
    } else {
      this.ctx.surface(null);
    }
  }

  updatePhase(pLocal, alt) {
    const fl = CONFIG.flow;
    const al = CONFIG.altitude;
    const ct = CONFIG.cutters;
    const dr = CONFIG.drill;
    const sc = CONFIG.swarms;
    const actors = this.actors;
    const cutters = actors.cutters;
    const py = pLocal.y;

    if (this._phaseIdleT >= fl.idleHintTime && !this._idleHintSaidInPhase && this.phaseN < fl.maxPhase) {
      this._idleHintSaidInPhase = true;
      if (this.ctx.say) this.ctx.say('idle_hint');
    }

    switch (this.phaseN) {
      case 0: {
        if (this._phaseT >= fl.p0ScanTime && this._sayOnce('mio_scan')) {
          this.cine.play('mio_scan', actors.cutterOutlineObjs);
        }
        if (this._phaseT >= fl.p0EndTime) {
          this.enterPhase(1);
        }
        break;
      }
      case 1: {
        const w1Alive = actors.wave1 ? actors.wave1.aliveCount : 0;
        if (!this._saidOnce.rin_snipe && this._phaseT >= fl.p1RinSnipeTime && w1Alive > 0) {
          this._sayOnce('rin_snipe');
          if (this.ctx.rinSnipe && actors.wave1) {
            for (let i = 0; i < actors.wave1.units.length; i++) {
              if (actors.wave1.units[i].alive) {
                this.ctx.rinSnipe(actors.wave1.units[i]);
                break;
              }
            }
          }
        }
        if (!actors.wave2Active && (w1Alive <= sc.wave2TriggerAlive || this._phaseT >= sc.wave2TriggerTime)) {
          actors.startWave2();
        }
        const w2Alive = actors.wave2Active && actors.wave2 ? actors.wave2.aliveCount : 0;
        if (actors.wave2Active && w1Alive === 0 && w2Alive === 0) {
          actors.stopStationWaves();
          this._sayOnce('station_clear');
          this.enterPhase(2);
        }
        break;
      }
      case 2: {
        for (let k = 0; k < al.phase2ThresholdCount; k++) {
          if (!this._altCalled[k] && alt <= al.thresholds[k]) {
            this._altCalled[k] = true;
            if (this.ctx.say) this.ctx.say('alt_call');
          }
        }
        let alive2 = 0;
        for (let i = 0; i < ct.upperCount; i++) {
          const c = cutters[i];
          if (!c.alive) continue;
          alive2++;
          if (!this._saidOnce.cutter_seen && pLocal.distanceToSquared(c.localPos) < ct.seenDistSq) {
            this._sayOnce('cutter_seen');
          }
        }
        if (alive2 === 0) {
          this.enterPhase(3);
        }
        break;
      }
      case 3: {
        if (actors.carStopped) {
          actors.stopEscort();
          this.enterPhase(4);
        }
        break;
      }
      case 4: {
        for (let k = al.phase2ThresholdCount; k < al.thresholds.length; k++) {
          if (!this._altCalled[k] && alt <= al.thresholds[k]) {
            this._altCalled[k] = true;
            if (this.ctx.say) this.ctx.say('alt_call');
          }
        }
        if (py < al.glowStartY) {
          this._sayOnce('glow_seen');
        }
        let alive4 = 0;
        for (let i = ct.upperCount; i < cutters.length; i++) {
          if (cutters[i].alive) alive4++;
        }
        if (alive4 === 0) {
          this.enterPhase(5);
        }
        break;
      }
      case 5: {
        if (py < dr.seenY || pLocal.distanceToSquared(actors.updateCoreLocal()) < dr.seenDistSq) {
          this._sayOnce('drill_seen');
        }
        if (this._drillBurnTime >= 0 && this._t - this._drillBurnTime >= dr.burnToEndDelay) {
          this.enterPhase(fl.maxPhase);
        }
        break;
      }
      case 6: {
        if (this._phaseT >= fl.p6EndTime) {
          this._sayOnce('finish');
          if (this.ctx.marker) this.ctx.marker.clear();
          if (this.ctx.bar) this.ctx.bar.clear();
          if (this.ctx.end) this.ctx.end('clear');
          this._done = true;
          return 'done';
        }
        break;
      }
    }

    return 'run';
  }

  updateWingmen(py) {
    if (!this.ctx.holdWing) return;
    const wm = CONFIG.flow.wingmen;
    const ct = CONFIG.cutters;
    const dr = CONFIG.drill;
    const cutters = this.actors.cutters;

    if (this.phaseN <= 1) {
      this._haruGoal.set(wm.p01HaruGoal[0], wm.p01HaruGoal[1], wm.p01HaruGoal[2]);
      this._haruLook.set(wm.p01HaruLook[0], wm.p01HaruLook[1], wm.p01HaruLook[2]);
      this._rinGoal.set(wm.p01RinGoal[0], wm.p01RinGoal[1], wm.p01RinGoal[2]);
      this._rinLook.set(wm.p01RinLook[0], wm.p01RinLook[1], wm.p01RinLook[2]);
      this.ctx.holdWing(0, this._haruGoal, this._haruLook, null);
      this.ctx.holdWing(1, this._rinGoal, this._rinLook, null);
    } else if (this.phaseN === ct.phaseUpper || this.phaseN === ct.phaseLower) {
      const startI = this.phaseN === ct.phaseUpper ? 0 : ct.upperCount;
      const endI = this.phaseN === ct.phaseUpper ? ct.upperCount : cutters.length;
      let tgt = null;
      for (let i = startI; i < endI; i++) {
        if (cutters[i].alive) {
          tgt = cutters[i];
          break;
        }
      }
      if (tgt) {
        this._haruGoal.set(
          tgt.localPos.x + wm.p24HaruOffX,
          tgt.localPos.y + wm.p24HaruOffY,
          tgt.localPos.z + wm.p24HaruOffZ,
        );
        this._haruLook.copy(tgt.localPos);
      } else {
        this._haruGoal.set(wm.p24HaruFallbackX, py, wm.p24HaruFallbackZ);
        this._haruLook.set(0, py, 0);
      }
      this._rinGoal.set(0, py + wm.p24RinOffY, wm.p24RinZ);
      this._rinLook.set(0, py, 0);
      this.ctx.holdWing(0, this._haruGoal, this._haruLook, null);
      this.ctx.holdWing(1, this._rinGoal, this._rinLook, null);
    } else if (this.phaseN === 3) {
      const carY = this.actors.carY;
      this._haruGoal.set(wm.p3HaruX, carY, 0);
      this._haruLook.set(0, carY, 0);
      this._rinGoal.set(0, carY + wm.p3RinOffY, wm.p3RinZ);
      this._rinLook.set(0, carY, 0);
      this.ctx.holdWing(0, this._haruGoal, this._haruLook, 'tether_car');
      this.ctx.holdWing(1, this._rinGoal, this._rinLook, null);
    } else {
      this._haruGoal.set(wm.p56HaruX, dr.y + wm.p56HaruOffY, wm.p56HaruZ);
      this._haruLook.set(0, dr.y, 0);
      this._rinGoal.set(0, dr.y + wm.p56RinOffY, wm.p56RinZ);
      this._rinLook.set(0, dr.y, 0);
      this.ctx.holdWing(0, this._haruGoal, this._haruLook, null);
      this.ctx.holdWing(1, this._rinGoal, this._rinLook, null);
    }
  }

  updateHud() {
    const marker = this.ctx.marker;
    const bar = this.ctx.bar;
    if (!marker || !bar) return;

    const ct = CONFIG.cutters;
    const cc = CONFIG.car;
    const dr = CONFIG.drill;
    const sc = CONFIG.swarms;
    const actors = this.actors;
    const cutters = actors.cutters;

    if (this.phaseN === 0) {
      marker.set(this._markerStation, 'STATION');
      bar.clear();
    } else if (this.phaseN === 1) {
      const w1Alive = actors.wave1 ? actors.wave1.aliveCount : 0;
      const w2Alive = actors.wave2Active && actors.wave2 ? actors.wave2.aliveCount : sc.wave2DefaultAlive;
      const rem = w1Alive + w2Alive;
      marker.set(this._markerStation, 'STATION');
      bar.set((sc.totalStationCount - rem) / sc.totalStationCount, 'STATION SWARM');
    } else if (this.phaseN === ct.phaseUpper) {
      let down = 0;
      let nextC = null;
      for (let i = 0; i < ct.upperCount; i++) {
        if (!cutters[i].alive) down++;
        else if (!nextC) nextC = cutters[i];
      }
      if (nextC) marker.set(nextC.localPos, 'CUTTER');
      else marker.clear();
      bar.set(down / ct.upperCount, 'UPPER CUTTERS');
    } else if (this.phaseN === 3) {
      this._markerCar.set(0, actors.carY, 0);
      marker.set(this._markerCar, 'CLIMBER CAR');
      bar.set(actors.boltsDown / cc.boltCount, 'BRAKE BOLTS');
    } else if (this.phaseN === ct.phaseLower) {
      const lowerCount = cutters.length - ct.upperCount;
      let down = 0;
      let nextC = null;
      for (let i = ct.upperCount; i < cutters.length; i++) {
        if (!cutters[i].alive) down++;
        else if (!nextC) nextC = cutters[i];
      }
      if (nextC) marker.set(nextC.localPos, 'CUTTER');
      else marker.clear();
      bar.set(down / lowerCount, 'LOWER CUTTERS');
    } else if (this.phaseN === 5) {
      if (!actors.coreOpen) {
        let nextCl = null;
        const clamps = actors.drill.clamps;
        for (let i = 0; i < clamps.length; i++) {
          if (clamps[i].alive) {
            nextCl = clamps[i];
            break;
          }
        }
        if (nextCl) marker.set(nextCl.localPos, 'CLAMP');
        else marker.clear();
        bar.set(Math.min(dr.clampsToSwing, actors.clampsDown) / dr.clampsToSwing, 'DRILL CLAMPS');
      } else if (!actors.drillFalling) {
        marker.set(actors.updateCoreLocal(), 'DRILL CORE');
        bar.set(1, 'DRILL CORE OPEN');
      } else {
        marker.clear();
        bar.clear();
      }
    } else {
      marker.clear();
      bar.clear();
    }
  }
}
