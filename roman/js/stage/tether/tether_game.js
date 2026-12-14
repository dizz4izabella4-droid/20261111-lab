// Orbital Elevator (`tether`) stage gameplay controller (G20).
// Implements 60_stage_common.md §6, 73_space_stage_common.md, and 78_stage_tether_design.md §4-§11.
// Rules: zero per-frame allocations inside update(dt); never fail the player (0 damage hits).

import { clamp, smoothstep } from '../../util.js';
import { Collider } from '../stage_collide.js';
import { Outline } from '../stage_outline.js';
import { BoltPool, SwarmGroup, Turret } from '../stage_foes.js';
import { Burst, Streaks, InstancedSprites, FX_CELL } from '../stage_fx.js';
import {
  NODE_YS,
  CAR_START_Y,
  TERMINAL_Y,
  BUMPER_Y,
  DRILL_Y,
  CLAMP_Y,
  CLAMP_R,
} from './tether_build.js';
import { PERF_POINTS, SPAWN_POS } from './tether_dest.js';

const PLAYER_R = 6.5;
const STAND_REACH = PLAYER_R + 4; // 10.5 m
const SHIELD_ARC_RAD = (50 * Math.PI) / 180;
const SHIELD_TURN_RATE = 0.8; // rad/s
const DRILL_SWING_RAD = (70 * Math.PI) / 180;
const ALT_THRESHOLDS = Object.freeze([350, 300, 250, 200, 150]);

/**
 * Altitude in km from stage-local y (400 km at y=0 down to 100 km at y<=-12000).
 */
export function altKm(py) {
  return 400 - 300 * clamp(-py / 12000, 0, 1);
}

/**
 * Wrap angle in radians into (-PI, PI].
 */
export function wrapPI(a) {
  let x = ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  if (x <= -Math.PI) x += Math.PI * 2;
  return x;
}

export class TetherGame {
  constructor(ctx, parts) {
    this.ctx = ctx;
    this.THREE = ctx.THREE;
    this.parts = parts;
    this.pc = ctx.pc != null ? !!ctx.pc : !ctx.phone;
    this.perfPoints = PERF_POINTS;

    // Phase & timing
    this.phaseN = 0;
    this._phaseT = 0;
    this._phaseIdleT = 0;
    this._idleHintSaidInPhase = false;
    this._t = 0;
    this._done = false;
    this._upChase = -1.0;

    // Once-only trigger tracking (repeatable triggers tracked by count/index)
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
    this._altCalled = [false, false, false, false, false];

    // Car state
    this._carY = CAR_START_Y;
    this._carVy = 0;
    this._carLoose = false;
    this._carStopped = false;
    this._carStopReason = null;
    this._carMover = null;
    this._carBoxes = [[-30, CAR_START_Y - 40, -20, 30, CAR_START_Y + 40, 20]];

    // Drill state
    this._clampsDown = 0;
    this._drillSwinging = false;
    this._drillSwingT = 0;
    this._doorT = 0;
    this._coreOpen = false;
    this._drillFalling = false;
    this._drillFallT = 0;
    this._drillFallY = 0;
    this._drillVy = 0;
    this._drillBurnTime = -1;
    this._drillGone = false;
    this._entryAcc = 0;

    // Wave flags
    this._wave1Active = false;
    this._wave2Active = false;
    this._escortActive = false;
    this._escortLastY = CAR_START_Y;

    // Kit objects (created in start())
    this._collider = null;
    this._outline = null;
    this._bolts = null;
    this._burst = null;
    this._entryStreaks = null;
    this._wave1 = null;
    this._wave2 = null;
    this._escort = null;
    this._drillTurrets = null;

    // Foe lists (preallocated, mutated in place)
    this._foes = [];
    this._rinFoes = [];
    this._cutterOutlineObjs = [];

    // Preallocated scratch math objects (ZERO per-frame allocation)
    const V3 = this.THREE.Vector3;
    const Q = this.THREE.Quaternion;
    const M4 = this.THREE.Matrix4;
    this._pLocal = new V3(SPAWN_POS[0], SPAWN_POS[1], SPAWN_POS[2]);
    this._camLocal = new V3(SPAWN_POS[0], SPAWN_POS[1], SPAWN_POS[2]);
    this._haruLocal = new V3();
    this._pushOut = new V3();
    this._surfPoint = new V3();
    this._surfNormal = new V3();
    this._surfVel = new V3();
    this._candPoint = new V3();
    this._candNormal = new V3();
    this._candVel = new V3();
    this._swingPivot = new V3(0, CLAMP_Y, -CLAMP_R);
    this._swingAxis = new V3(1, 0, 0);
    this._swingQ = new Q();
    this._swingOff = new V3();
    this._vTmp = new V3();
    this._vTmp2 = new V3();
    this._hitPt = new V3();
    this._coreLocal = new V3(0, DRILL_Y, 44);
    this._haruGoal = new V3();
    this._haruLook = new V3();
    this._rinGoal = new V3();
    this._rinLook = new V3();
    this._markerStation = new V3(0, 150, 0);
    this._markerCar = new V3(0, CAR_START_Y, 0);
    this._m4Tmp = new M4();
    this._onHitZero = (dmg, localPos, kind) => {
      // Prohibition 6: never damage the player; shake/feedback only
      if (this.ctx.hitPlayer) this.ctx.hitPlayer(0, localPos, kind || 'stage');
      if (this.ctx.shake) this.ctx.shake(0.18);
    };
  }

  get phase() {
    return this.phaseN;
  }

  get foes() {
    return this._foes;
  }

  get rinFoes() {
    return this._rinFoes;
  }

  get props() {
    return null;
  }

  _sayOnce(key) {
    if (this._saidOnce[key]) return false;
    this._saidOnce[key] = true;
    if (this.ctx.say) this.ctx.say(key);
    return true;
  }

  _getHaruUnit() {
    const w = this.ctx.wing;
    if (!w) return null;
    if (Array.isArray(w)) return w[0] || null;
    if (w.units && Array.isArray(w.units)) return w.units[0] || null;
    return null;
  }

  start() {
    const THREE = this.THREE;
    const base = this.ctx.base || new THREE.Vector3();
    const pc = this.pc;

    // Register static boxes
    if (this.ctx.addBoxes && this.parts.staticBoxes) {
      this.ctx.addBoxes(this.parts.staticBoxes);
    }

    // Register movers for car & 5 cutters
    if (this.ctx.mover) {
      this._carMover = this.ctx.mover('tether_car', this._carBoxes);
      for (let i = 0; i < this.parts.cutters.length; i++) {
        const c = this.parts.cutters[i];
        c.boxes = [[-22, c.y - 17, -1, 22, c.y + 17, 36]];
        c.mover = this.ctx.mover(`tether_cutter_${i}`, c.boxes);
      }
    }

    // Drill Collider (1 body box + 12 leg capsules)
    this._collider = new Collider(THREE);
    const drill = this.parts.drill;
    this._collider.addBox(new THREE.Vector3(0, 0, 0), new THREE.Vector3(60, 30, 60), drill.bodyGroup);
    for (let i = 0; i < drill.legs.length; i++) {
      const leg = drill.legs[i];
      this._collider.addCapsule(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(90, 0, 0),
        9,
        leg.hipPivot,
      );
      this._collider.addCapsule(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(110, 0, 0),
        8,
        leg.kneePivot,
      );
    }
    drill.root.updateMatrixWorld(true);
    this._collider.update(1 / 60);

    // Outline ping (for mio_scan on 5 cutters)
    this._outline = new Outline(THREE, { width: 0.7, color: 0x66f0ff, opacity: 0.85 });
    this._cutterOutlineObjs.length = 0;
    for (let i = 0; i < this.parts.cutters.length; i++) {
      this._cutterOutlineObjs.push(this.parts.cutters[i].group);
    }

    // Shared FX (added to parts.group since ctx.stageScene is null in space mode)
    this._burst = new Burst(THREE, { pc, max: pc ? 1200 : 320, opacity: 0.9 });
    this._entryStreaks = new Streaks(THREE, {
      pc,
      max: pc ? 800 : 200,
      cell: FX_CELL.STREAK,
      opacity: 0.92,
      additive: true,
      color: [1.0, 0.72, 0.35],
      size: 16,
    });
    this._bolts = new BoltPool(THREE, { pc, max: pc ? 160 : 64 });
    this.parts.group.add(this._burst.mesh, this._entryStreaks.mesh, this._bolts.mesh);

    // Pre-create all 3 SwarmGroups so phase transitions allocate nothing during update(dt)
    this._wave1 = new SwarmGroup(THREE, {
      count: 8,
      center: new THREE.Vector3(185, 145, 0),
      spread: 55,
      base,
      pc,
    });
    this._wave2 = new SwarmGroup(THREE, {
      count: 10,
      center: new THREE.Vector3(-185, 145, 0),
      spread: 65,
      base,
      pc,
    });
    this._escort = new SwarmGroup(THREE, {
      count: 6,
      center: new THREE.Vector3(120, CAR_START_Y, 80),
      spread: 70,
      base,
      pc,
    });
    this._setSwarmActive(this._wave1, false);
    this._setSwarmActive(this._wave2, false);
    this._setSwarmActive(this._escort, false);
    this.parts.group.add(this._wave1.group, this._wave2.group, this._escort.group);

    // Drill back turrets (hp 10, rin = false per design §6 & §9)
    this._drillTurrets = new Turret(THREE, {
      positions: [
        [-42, DRILL_Y + 34, -35],
        [42, DRILL_Y + 34, -35],
      ],
      base,
      pc,
    });
    for (let i = 0; i < this._drillTurrets.units.length; i++) {
      const tu = this._drillTurrets.units[i];
      tu.hp = 10;
      tu.maxHp = 10;
      tu.rin = false;
    }
    this.parts.group.add(this._drillTurrets.group);

    // Populate flat foe arrays once (rinFoes ONLY gets swarm drones — never bolts, clamps, cutters, turrets)
    this._rebuildFoeLists();

    // Initialise altitude / tint
    if (this.ctx.space) {
      this.ctx.space.altitude(400);
      this.ctx.space.tint(0x9FD0FF, 0);
    }

    // Start at phase 0 (or dev.phase if specified)
    const devPhase = this.ctx.dev && this.ctx.dev.phase != null ? this.ctx.dev.phase : null;
    if (devPhase != null && devPhase >= 0 && devPhase <= 6) {
      this.jump(devPhase);
    } else {
      this._enterPhase(0);
    }
  }

  _setSwarmActive(sw, active) {
    if (!sw) return;
    sw.group.visible = active;
    for (let i = 0; i < sw.units.length; i++) {
      const u = sw.units[i];
      u.alive = active;
      u.hp = active ? u.maxHp : 0;
    }
    sw._syncMatrices();
  }

  _positionSwarmAtHangars(sw, sideSign) {
    if (!sw) return;
    const base = this.ctx.base;
    for (let i = 0; i < sw.units.length; i++) {
      const u = sw.units[i];
      const s = i % 2 === 0 ? sideSign : -sideSign;
      const row = Math.floor(i / 2);
      u.localPos.set(s * (175 + row * 24), 145 + ((i % 3) - 1) * 18, ((i % 5) - 2) * 22);
      if (base) u.pos.copy(u.localPos).add(base);
      else u.pos.copy(u.localPos);
      u.vel.set(s * 60, 0, 0);
      u.alive = true;
      u.hp = u.maxHp;
    }
    sw.group.visible = true;
    sw._syncMatrices();
  }

  _positionEscortAroundCar(carY) {
    if (!this._escort) return;
    const base = this.ctx.base;
    const units = this._escort.units;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      const a = (i / units.length) * Math.PI * 2;
      const r = 90 + (i % 3) * 45; // 80..200 m from ribbon
      u.localPos.set(Math.cos(a) * r, carY + ((i % 3) - 1) * 35, Math.sin(a) * r);
      if (base) u.pos.copy(u.localPos).add(base);
      else u.pos.copy(u.localPos);
      u.vel.set(0, 0, 0);
      u.alive = true;
      u.hp = u.maxHp;
    }
    this._escort.group.visible = true;
    this._escort._syncMatrices();
    this._escortLastY = carY;
  }

  _rebuildFoeLists() {
    this._foes.length = 0;
    this._rinFoes.length = 0;

    // Swarm units (in BOTH foes and rinFoes)
    const groups = [this._wave1, this._wave2, this._escort];
    for (let g = 0; g < groups.length; g++) {
      const sw = groups[g];
      if (!sw) continue;
      for (let i = 0; i < sw.units.length; i++) {
        this._foes.push(sw.units[i]);
        this._rinFoes.push(sw.units[i]);
      }
    }

    // Cutters, brake bolts, clamps, drill turrets (in foes ONLY; NEVER in rinFoes)
    for (let i = 0; i < this.parts.cutters.length; i++) {
      this._foes.push(this.parts.cutters[i]);
    }
    for (let i = 0; i < this.parts.car.bolts.length; i++) {
      this._foes.push(this.parts.car.bolts[i]);
    }
    for (let i = 0; i < this.parts.drill.clamps.length; i++) {
      this._foes.push(this.parts.drill.clamps[i]);
    }
    if (this._drillTurrets) {
      for (let i = 0; i < this._drillTurrets.units.length; i++) {
        this._foes.push(this._drillTurrets.units[i]);
      }
    }
  }

  _enterPhase(n) {
    this.phaseN = n;
    this._phaseT = 0;
    this._phaseIdleT = 0;
    this._idleHintSaidInPhase = false;

    if (n === 0) {
      this._sayOnce('start');
    } else if (n === 1) {
      this._wave1Active = true;
      this._wave2Active = false;
      this._positionSwarmAtHangars(this._wave1, 1);
      this._sayOnce('swarm');
    } else if (n === 2) {
      this._sayOnce('go_down');
    } else if (n === 3) {
      this._carLoose = true;
      this._escortActive = true;
      this._positionEscortAroundCar(this._carY);
      this._sayOnce('car_loose');
    } else if (n === 6) {
      this._upChase = 0;
    }
  }

  _setPlayerLocal(x, y, z) {
    const pl = this.ctx.player;
    if (!pl || !pl.pos) return;
    if (this.ctx.base) pl.pos.set(x, y, z).add(this.ctx.base);
    else pl.pos.set(x, y, z);
    if (pl.vel) pl.vel.set(0, 0, 0);
  }

  _resetCarTo(y, loose, stopped, boltsDownCount) {
    const dy = y - this._carY;
    this._carY = y;
    this._carVy = 0;
    this._carLoose = loose;
    this._carStopped = stopped;
    this._carStopReason = stopped ? 'bolts' : null;
    if (this._carMover && dy !== 0) this._carMover.move(0, dy, 0);
    this.parts.car.group.position.set(0, y, 0);
    for (let i = 0; i < this.parts.car.bolts.length; i++) {
      const b = this.parts.car.bolts[i];
      const alive = i >= boltsDownCount;
      b.alive = alive;
      b.hp = alive ? b.maxHp : 0;
      b.mesh.visible = alive;
      b.localPos.set(b.offset[0], y + b.offset[1], b.offset[2]);
      if (this.ctx.base) b.pos.copy(b.localPos).add(this.ctx.base);
    }
  }

  _resetDrill(gone) {
    const drill = this.parts.drill;
    this._clampsDown = 0;
    this._drillSwinging = false;
    this._drillSwingT = 0;
    this._doorT = 0;
    this._coreOpen = false;
    this._drillFalling = false;
    this._drillFallT = 0;
    this._drillFallY = 0;
    this._drillVy = 0;
    this._drillBurnTime = -1;
    this._drillGone = gone;
    drill.root.visible = !gone;
    drill.root.position.set(0, 0, 0);
    drill.swingGroup.position.set(0, 0, 0);
    drill.swingGroup.quaternion.identity();
    drill.doorLeft.position.x = -14;
    drill.doorRight.position.x = 14;
    drill.bodyMat.emissive.setRGB(0, 0, 0);
    drill.bodyMat.emissiveIntensity = 0;
    drill.legMat.emissive.setRGB(0, 0, 0);
    drill.legMat.emissiveIntensity = 0;
    for (let i = 0; i < drill.legs.length; i++) {
      const leg = drill.legs[i];
      leg.liftT = 0;
      leg.lifted = false;
      leg.hipPivot.rotation.z = leg.hipRestZ;
      leg.kneePivot.rotation.z = leg.kneeRestZ;
    }
    for (let i = 0; i < drill.clamps.length; i++) {
      const cl = drill.clamps[i];
      cl.alive = !gone;
      cl.hp = gone ? 0 : cl.maxHp;
      cl.mesh.visible = !gone;
    }
    if (this._drillTurrets) {
      for (let i = 0; i < this._drillTurrets.units.length; i++) {
        const tu = this._drillTurrets.units[i];
        tu.alive = !gone;
        tu.hp = gone ? 0 : 10;
      }
      this._drillTurrets._syncMatrices();
    }
    drill.root.updateMatrixWorld(true);
    if (this._collider) this._collider.update(1 / 60);
  }

  /**
   * Jump directly to phase n (0..6) for ?stagephase=n (Step 6).
   */
  jump(n) {
    const p = clamp(n | 0, 0, 6);
    this._done = false;
    this._upChase = p === 6 ? 0 : -1.0;

    // Reset swarms
    this._wave1Active = false;
    this._wave2Active = false;
    this._escortActive = false;
    this._setSwarmActive(this._wave1, false);
    this._setSwarmActive(this._wave2, false);
    this._setSwarmActive(this._escort, false);

    // Reset cutters based on target phase
    for (let i = 0; i < this.parts.cutters.length; i++) {
      const c = this.parts.cutters[i];
      const alive = (p <= 2) || (p <= 4 && i >= 3);
      const dy = c.initialY - c.y;
      c.y = c.initialY;
      if (c.mover && dy !== 0) c.mover.move(0, dy, 0);
      c.s = 0;
      c.hp = alive ? c.maxHp : 0;
      c.alive = alive;
      c.dying = false;
      c.dieTimer = 0;
      c.group.visible = alive;
      c.group.position.set(0, c.y, 13);
      c.group.rotation.set(0, 0, 0);
      c.shieldPivot.rotation.y = 0;
      c.localPos.set(0, c.y, 13);
      if (this.ctx.base) c.pos.copy(c.localPos).add(this.ctx.base);
    }

    // Car & drill state + player position per design §8
    if (p === 0) {
      this._resetCarTo(CAR_START_Y, false, false, 0);
      this._resetDrill(false);
      this._setPlayerLocal(SPAWN_POS[0], SPAWN_POS[1], SPAWN_POS[2]);
    } else if (p === 1) {
      this._resetCarTo(CAR_START_Y, false, false, 0);
      this._resetDrill(false);
      this._setPlayerLocal(350, 220, 450);
    } else if (p === 2) {
      this._resetCarTo(CAR_START_Y, false, false, 0);
      this._resetDrill(false);
      this._setPlayerLocal(0, -1700, 300);
    } else if (p === 3) {
      this._resetCarTo(CAR_START_Y, true, false, 0);
      this._resetDrill(false);
      this._setPlayerLocal(90, CAR_START_Y, 180);
    } else if (p === 4) {
      this._resetCarTo(-10200, false, true, 4);
      this._resetDrill(false);
      this._setPlayerLocal(0, -8300, 300);
    } else if (p === 5) {
      this._resetCarTo(-10200, false, true, 4);
      this._resetDrill(false);
      this._setPlayerLocal(0, -11600, 400);
    } else {
      this._resetCarTo(-10200, false, true, 4);
      this._resetDrill(true);
      this._setPlayerLocal(0, -11600, 400);
    }

    this._enterPhase(p);
  }

  _destroyCutter(c) {
    if (!c || !c.alive) return false;
    c.alive = false;
    c.hp = 0;
    c.dying = true;
    c.dieTimer = 2.0;
    c.tumbleVel.set((c.index % 2 === 0 ? 1 : -1) * 18, -14, -65);
    this._phaseIdleT = 0;
    if (this._burst) this._burst.emit(c.localPos, 'fire', 22, 1.3);
    if (this.ctx.explode) this.ctx.explode(c.localPos, 12);
    if (this.ctx.shake) this.ctx.shake(0.28);
    if (this.ctx.say) this.ctx.say('cutter_down');
    return true;
  }

  _destroyBolt(b) {
    if (!b || !b.alive) return false;
    b.alive = false;
    b.hp = 0;
    b.mesh.visible = false;
    this._phaseIdleT = 0;
    if (this._burst) this._burst.emit(b.localPos, 'shards', 18, 1.0);
    if (this.ctx.explode) this.ctx.explode(b.localPos, 9);
    if (this.ctx.shake) this.ctx.shake(0.22);
    this._sayOnce('bolt_hit');
    return true;
  }

  _destroyClamp(cl) {
    if (!cl || !cl.alive) return false;
    cl.alive = false;
    cl.hp = 0;
    cl.mesh.visible = false;
    this._clampsDown++;
    this._phaseIdleT = 0;
    if (this._burst) this._burst.emit(cl.localPos, 'fire', 20, 1.1);
    if (this.ctx.explode) this.ctx.explode(cl.localPos, 11);
    if (this.ctx.shake) this.ctx.shake(0.2);
    if (this._clampsDown === 1 || this._clampsDown === 4) {
      if (this.ctx.say) this.ctx.say('clamp_off');
    }
    if (this._clampsDown >= 4 && !this._drillSwinging && !this._drillFalling) {
      this._beginDrillSwing();
    }
    return true;
  }

  _beginDrillSwing() {
    this._drillSwinging = true;
    this._drillSwingT = 0;
    // Find the 2 remaining alive clamps to define the hinge axis through those 2 feet
    const clamps = this.parts.drill.clamps;
    let first = null;
    let second = null;
    for (let i = 0; i < clamps.length; i++) {
      if (clamps[i].alive) {
        if (!first) first = clamps[i];
        else if (!second) second = clamps[i];
      }
    }
    if (first && second) {
      this._swingPivot.copy(first.localPos).add(second.localPos).multiplyScalar(0.5);
      this._swingAxis.copy(second.localPos).sub(first.localPos);
      this._swingAxis.y = 0;
      if (this._swingAxis.lengthSq() < 1e-4) this._swingAxis.set(1, 0, 0);
      else this._swingAxis.normalize();
    } else {
      this._swingPivot.set(0, CLAMP_Y, -CLAMP_R);
      this._swingAxis.set(1, 0, 0);
    }
  }

  _isInShieldArc(c, hitX, hitZ) {
    const dx = hitX - c.localPos.x;
    const dz = hitZ - c.localPos.z;
    const len = Math.hypot(dx, dz);
    if (len < 1e-5) return false;
    const sx = Math.sin(c.s);
    const sz = Math.cos(c.s);
    const dot = clamp((dx * sx + dz * sz) / len, -1, 1);
    const ang = Math.acos(dot);
    return ang <= SHIELD_ARC_RAD;
  }

  _raySphereEntry(P, D, L, R, cx, cy, cz, cr, outPt) {
    const ox = cx - P.x;
    const oy = cy - P.y;
    const oz = cz - P.z;
    const s = ox * D.x + oy * D.y + oz * D.z;
    const rr = cr + R;
    if (s < -rr || s > L + rr) return false;
    const sc = clamp(s, 0, L);
    const qx = P.x + D.x * sc - cx;
    const qy = P.y + D.y * sc - cy;
    const qz = P.z + D.z * sc - cz;
    const d2 = qx * qx + qy * qy + qz * qz;
    if (d2 > rr * rr) return false;
    const halfChord = Math.sqrt(Math.max(0, rr * rr - d2));
    const sEntry = Math.max(0, sc - halfChord);
    outPt.set(P.x + D.x * sEntry, P.y + D.y * sEntry, P.z + D.z * sEntry);
    return true;
  }

  /**
   * Compute current stage-local position of the drill core (accounts for swing & fall).
   */
  _updateCoreLocal() {
    const drill = this.parts.drill;
    this._coreLocal.set(0, DRILL_Y, 44);
    if (this._drillSwinging) {
      this._coreLocal.sub(this._swingPivot).applyQuaternion(this._swingQ).add(this._swingPivot);
    }
    this._coreLocal.y += this._drillFallY;
    return this._coreLocal;
  }

  /**
   * Beam hit resolution (Step 5).
   * P is stage-local ray origin; D is unit direction; L is length; R is radius; thin=false is thick laser.
   */
  beam(P, D, L, R = 12, thin = false, _hit = null) {
    let broken = 0;

    // 1. Cutters: check shield arc (+-50 deg) first; thick laser on shield spins it +PI/2;
    //    hits outside arc damage the glowing vent.
    for (let i = 0; i < this.parts.cutters.length; i++) {
      const c = this.parts.cutters[i];
      if (!c.alive) continue;
      if (!this._raySphereEntry(P, D, L, R, c.localPos.x, c.localPos.y, c.localPos.z, c.r, this._hitPt)) {
        continue;
      }
      // If origin is inside sphere, fall back to incoming ray direction (-D)
      let hx = this._hitPt.x;
      let hz = this._hitPt.z;
      if (Math.hypot(hx - c.localPos.x, hz - c.localPos.z) < 1e-4) {
        hx = c.localPos.x - D.x * 10;
        hz = c.localPos.z - D.z * 10;
      }
      if (this._isInShieldArc(c, hx, hz)) {
        // Blocked by shield
        if (!thin) {
          c.s = wrapPI(c.s + Math.PI * 0.5);
          c.shieldPivot.rotation.y = c.s;
          this._sayOnce('shield_spin');
          if (this._burst) this._burst.emit(this._hitPt, 'shards', 14, 1.0);
          if (this.ctx.shake) this.ctx.shake(0.15);
        }
        continue;
      }
      // Outside shield arc -> damage vent
      const dmg = thin ? 10 : 20;
      c.hp = Math.max(0, c.hp - dmg);
      this._phaseIdleT = 0;
      if (c.hp <= 0) {
        if (this._destroyCutter(c)) broken++;
      } else if (this._burst) {
        this._burst.emit(this._hitPt, 'fire', 12, 0.9);
      }
    }

    // 2. Brake bolts
    for (let i = 0; i < this.parts.car.bolts.length; i++) {
      const b = this.parts.car.bolts[i];
      if (!b.alive) continue;
      if (this._raySphereEntry(P, D, L, R, b.localPos.x, b.localPos.y, b.localPos.z, b.r, this._hitPt)) {
        b.hp -= thin ? 6 : 12;
        if (b.hp <= 0 && this._destroyBolt(b)) broken++;
      }
    }

    // 3. Drill clamps
    if (!this._drillGone) {
      for (let i = 0; i < this.parts.drill.clamps.length; i++) {
        const cl = this.parts.drill.clamps[i];
        if (!cl.alive) continue;
        if (this._raySphereEntry(P, D, L, R, cl.localPos.x, cl.localPos.y, cl.localPos.z, cl.r, this._hitPt)) {
          cl.hp -= thin ? 15 : 30;
          if (cl.hp <= 0 && this._destroyClamp(cl)) broken++;
        }
      }
    }

    // 4. Drill turrets
    if (this._drillTurrets && !this._drillGone) {
      for (let i = 0; i < this._drillTurrets.units.length; i++) {
        const tu = this._drillTurrets.units[i];
        if (!tu.alive) continue;
        if (this._raySphereEntry(P, D, L, R, tu.localPos.x, tu.localPos.y, tu.localPos.z, tu.r, this._hitPt)) {
          tu.hp -= thin ? 10 : 20;
          if (tu.hp <= 0 && this._drillTurrets.kill(tu)) {
            if (this._burst) this._burst.emit(tu.localPos, 'fire', 16, 1.0);
            if (this.ctx.explode) this.ctx.explode(tu.localPos, 9);
            broken++;
          }
        }
      }
    }

    // 5. Open core (THICK LASER ONLY)
    if (!thin && this._coreOpen && !this._drillFalling && !this._drillGone) {
      const cp = this._updateCoreLocal();
      if (this._raySphereEntry(P, D, L, R, cp.x, cp.y, cp.z, 20, this._hitPt)) {
        this._drillFalling = true;
        this._drillFallT = 0;
        this._drillVy = 0;
        this._phaseIdleT = 0;
        this._sayOnce('core_hit');
        if (this._burst) this._burst.emit(cp, 'fire', 36, 1.8);
        if (this.ctx.explode) this.ctx.explode(cp, 26);
        if (this.ctx.shake) this.ctx.shake(0.75);
        broken++;
      }
    }

    // 6. Swarm
    const groups = [this._wave1, this._wave2, this._escort];
    for (let g = 0; g < groups.length; g++) {
      const sw = groups[g];
      if (!sw || !sw.group.visible) continue;
      for (let i = 0; i < sw.units.length; i++) {
        const u = sw.units[i];
        if (!u.alive) continue;
        if (this._raySphereEntry(P, D, L, R, u.localPos.x, u.localPos.y, u.localPos.z, u.r, this._hitPt)) {
          if (sw.kill(u)) {
            this._phaseIdleT = 0;
            if (this._burst) this._burst.emit(u.localPos, 'fire', 14, 0.9);
            if (this.ctx.explode) this.ctx.explode(u.localPos, 7);
            broken++;
          }
        }
      }
    }

    return broken;
  }

  /**
   * Missile / direct target kill path (Step 5).
   */
  kill(t) {
    if (!t || !t.alive) return false;
    if (t.kind === 'cutter') {
      if (this._isInShieldArc(t, this._pLocal.x, this._pLocal.z)) {
        if (this._burst) this._burst.emit(t.localPos, 'shards', 10, 0.8);
        return false;
      }
      t.hp -= 10;
      if (t.hp <= 0) return this._destroyCutter(t);
      return false;
    }
    if (t.kind === 'brake_bolt') return this._destroyBolt(t);
    if (t.kind === 'clamp') return this._destroyClamp(t);
    if (t.kind === 'turret' && this._drillTurrets) {
      const ok = this._drillTurrets.kill(t);
      if (ok && this.ctx.explode) this.ctx.explode(t.localPos, 9);
      return ok;
    }
    if (t.kind === 'swarm') {
      const groups = [this._wave1, this._wave2, this._escort];
      for (let g = 0; g < groups.length; g++) {
        const sw = groups[g];
        if (sw && sw.units.indexOf(t) >= 0) {
          const ok = sw.kill(t);
          if (ok) {
            this._phaseIdleT = 0;
            if (this._burst) this._burst.emit(t.localPos, 'fire', 14, 0.9);
            if (this.ctx.explode) this.ctx.explode(t.localPos, 7);
          }
          return ok;
        }
      }
    }
    return false;
  }

  /**
   * Main frame update in exact 4a..4i order (zero per-frame allocations).
   */
  update(dt) {
    if (this._done) return 'done';
    if (dt <= 0) return 'run';

    this._t += dt;
    this._phaseT += dt;
    this._phaseIdleT += dt;

    const pl = this.ctx.player;
    const base = this.ctx.base;
    if (pl && pl.pos) {
      if (base) this._pLocal.copy(pl.pos).sub(base);
      else this._pLocal.copy(pl.pos);
    }
    const cam = this.ctx.camera;
    if (cam && cam.position) {
      if (base) this._camLocal.copy(cam.position).sub(base);
      else this._camLocal.copy(cam.position);
    } else {
      this._camLocal.copy(this._pLocal);
    }

    // Update ribbon LOD & rail lamp shader
    this.parts.sections.update(this._camLocal);
    this.parts.lamps.update(this._t, this._upChase);

    // ------------------------------------------------------------------
    // 4a. Altitude & Atmosphere Glow
    // ------------------------------------------------------------------
    const py = this._pLocal.y;
    const alt = altKm(py);
    if (this.ctx.space) {
      this.ctx.space.altitude(alt);
      const glowK = 0.25 * clamp((-py - 9000) / 3000, 0, 1);
      this.ctx.space.tint(0x9FD0FF, glowK);
    }

    // ------------------------------------------------------------------
    // 4b. Cutters (crawl y -= 3*dt, shield turn <= 0.8 rad/s, mover)
    // ------------------------------------------------------------------
    const haru = this._getHaruUnit();
    let hasHaru = false;
    if (haru && haru.pos) {
      if (base) this._haruLocal.copy(haru.pos).sub(base);
      else this._haruLocal.copy(haru.pos);
      hasHaru = true;
    }

    const cutters = this.parts.cutters;
    for (let i = 0; i < cutters.length; i++) {
      const c = cutters[i];
      if (c.dying) {
        c.dieTimer -= dt;
        c.group.position.addScaledVector(c.tumbleVel, dt);
        c.group.rotation.x += 1.4 * dt;
        c.group.rotation.z += 0.9 * dt;
        if (c.dieTimer <= 0) {
          c.dying = false;
          c.group.visible = false;
          if (this._burst) this._burst.emit(c.group.position, 'fire', 20, 1.3);
          if (this.ctx.explode) this.ctx.explode(c.group.position, 14);
        }
        continue;
      }
      if (!c.alive) continue;

      // Crawl downward only for alive cutters of the current phase
      let dy = 0;
      if (c.phase === this.phaseN) {
        dy = -3 * dt;
        c.y += dy;
      }

      // Shield turn: target = nearer of player and Haru (Haru only within 300 m)
      let tx = this._pLocal.x;
      let tz = this._pLocal.z;
      const dp2 = this._pLocal.distanceToSquared(c.localPos);
      if (hasHaru) {
        const dh2 = this._haruLocal.distanceToSquared(c.localPos);
        if (dh2 <= 90000 && dh2 < dp2) {
          tx = this._haruLocal.x;
          tz = this._haruLocal.z;
        }
      }
      const a = Math.atan2(tx - c.localPos.x, tz - c.localPos.z);
      const diff = wrapPI(a - c.s);
      const step = clamp(diff, -SHIELD_TURN_RATE * dt, SHIELD_TURN_RATE * dt);
      c.s = wrapPI(c.s + step);
      c.shieldPivot.rotation.y = c.s;

      if (c.phase === this.phaseN && dp2 < 250000 && Math.abs(step) > 0.002) {
        this._sayOnce('shield_turn');
      }

      if (c.mover && dy !== 0) c.mover.move(0, dy, 0);
      c.group.position.set(0, c.y, 13);
      c.localPos.set(0, c.y, 13);
      if (base) c.pos.copy(c.localPos).add(base);
      else c.pos.copy(c.localPos);
    }

    // ------------------------------------------------------------------
    // 4c. Car (gravity, brake bolts, bumper catch, mover)
    // ------------------------------------------------------------------
    const carBolts = this.parts.car.bolts;
    let boltsDown = 0;
    for (let i = 0; i < carBolts.length; i++) {
      if (!carBolts[i].alive) boltsDown++;
    }
    if (this._carLoose && !this._carStopped) {
      this._carVy = Math.max(this._carVy - 20 * dt, -260);
      if (boltsDown > 0) {
        this._carVy = Math.min(0, this._carVy + 15 * boltsDown * dt);
      }
      let dy = this._carVy * dt;
      this._carY += dy;
      if (this._carMover && dy !== 0) this._carMover.move(0, dy, 0);

      if (this._carVy === 0 && boltsDown === 4) {
        this._carStopped = true;
        this._carStopReason = 'bolts';
        this._sayOnce('car_stop');
      } else if (this._carY <= BUMPER_Y + 40) {
        const corr = (BUMPER_Y + 40) - this._carY;
        this._carY = BUMPER_Y + 40;
        if (this._carMover && corr !== 0) this._carMover.move(0, corr, 0);
        this._carVy = 0;
        this._carStopped = true;
        this._carStopReason = 'bumper';
        if (this.ctx.shake) this.ctx.shake(0.5);
        this._sayOnce('car_bumper');
      }
    }
    this.parts.car.group.position.set(0, this._carY, 0);
    for (let i = 0; i < carBolts.length; i++) {
      const b = carBolts[i];
      b.localPos.set(b.offset[0], this._carY + b.offset[1], b.offset[2]);
      if (base) b.pos.copy(b.localPos).add(base);
      else b.pos.copy(b.localPos);
    }
    // Pulse alarm lamps while loose
    if (this._carLoose && !this._carStopped) {
      const blink = Math.sin(this._t * 10) > 0 ? 1 : 0.25;
      this.parts.car.alarmMat.color.setRGB(1.0 * blink, 0.22 * blink, 0.08 * blink);
    } else {
      this.parts.car.alarmMat.color.setRGB(0.2, 0.85, 0.45);
    }

    // ------------------------------------------------------------------
    // 4d. Drill (leg lifts, swing 0..70 deg over 3 s, doors, fall, heat glow)
    // ------------------------------------------------------------------
    const drill = this.parts.drill;
    if (!this._drillGone) {
      // Leg lift animations
      for (let i = 0; i < drill.legs.length; i++) {
        const leg = drill.legs[i];
        if (!drill.clamps[i].alive && leg.liftT < 1) {
          leg.liftT = Math.min(1, leg.liftT + dt / 1.5);
          const u = smoothstep(0, 1, leg.liftT);
          leg.hipPivot.rotation.z = leg.hipRestZ + 0.85 * u;
          leg.kneePivot.rotation.z = leg.kneeRestZ + 0.55 * u;
        }
      }

      // Swing about hinge axis through 2 remaining feet: 0..70 deg over 3 s (smoothstep)
      if (this._drillSwinging) {
        if (this._drillSwingT < 3.0) {
          this._drillSwingT = Math.min(3.0, this._drillSwingT + dt);
          const u = smoothstep(0, 1, this._drillSwingT / 3.0);
          const ang = u * DRILL_SWING_RAD;
          this._swingQ.setFromAxisAngle(this._swingAxis, ang);
          this._swingOff.copy(this._swingPivot).negate().applyQuaternion(this._swingQ).add(this._swingPivot);
          drill.swingGroup.quaternion.copy(this._swingQ);
          drill.swingGroup.position.copy(this._swingOff);
        }
        // Doors open over 1.5 s starting at t = 1.5 s (fully open at 3.0 s)
        if (this._drillSwingT >= 1.5 && this._doorT < 1) {
          this._doorT = Math.min(1, this._doorT + dt / 1.5);
          const du = smoothstep(0, 1, this._doorT);
          drill.doorLeft.position.x = -14 - 26 * du;
          drill.doorRight.position.x = 14 + 26 * du;
          if (this._doorT >= 1 && !this._coreOpen) {
            this._coreOpen = true;
            this._sayOnce('core_open');
          }
        }
      }

      // Core pulse
      drill.coreMat.emissiveIntensity = 1.8 + 0.8 * Math.sin(this._t * 6.0);

      // Fall + heat glow + reentry streak
      if (this._drillFalling) {
        this._drillFallT += dt;
        this._drillVy -= 12 * dt;
        this._drillFallY += this._drillVy * dt;
        drill.root.position.y = this._drillFallY;

        if (this._drillFallT >= 3.0) {
          if (this._sayOnce('drill_burn')) {
            this._drillBurnTime = this._t;
          }
          const heat = clamp((this._drillFallT - 3.0) / 4.0, 0, 1);
          drill.bodyMat.emissive.setRGB(1.0 * heat, 0.38 * heat, 0.08 * heat);
          drill.bodyMat.emissiveIntensity = 2.6 * heat;
          drill.legMat.emissive.setRGB(1.0 * heat, 0.35 * heat, 0.06 * heat);
          drill.legMat.emissiveIntensity = 2.4 * heat;
        }
        if (this._drillFallT >= 6.0 && this._entryStreaks) {
          this._entryAcc += dt * (this.pc ? 110 : 35);
          const dyNow = DRILL_Y + this._drillFallY;
          while (this._entryAcc >= 1) {
            this._entryAcc -= 1;
            this._entryStreaks.spawn(
              (Math.random() - 0.5) * 90,
              dyNow + (Math.random() - 0.5) * 40,
              (Math.random() - 0.5) * 90,
              (Math.random() - 0.5) * 25,
              140 + Math.random() * 140,
              (Math.random() - 0.5) * 25,
              1.6 + Math.random() * 1.2,
              18 + Math.random() * 20,
              1.0,
              0.55 + Math.random() * 0.35,
              0.2,
              0.9,
              FX_CELL.STREAK,
            );
          }
        }
        if (DRILL_Y + this._drillFallY <= -16000) {
          this._drillGone = true;
          drill.root.visible = false;
        }
      }

      drill.root.updateMatrixWorld(true);
      if (this._collider) this._collider.update(dt);

      // Drill back turrets fire only while clamped in phase 5
      if (this._drillTurrets && !this._drillFalling && !this._drillSwinging && this.phaseN === 5) {
        const pVel = pl && pl.vel ? pl.vel : null;
        this._drillTurrets.update(dt, this._pLocal, pVel, this._bolts, this.parts.staticBoxes);
      }
    }

    // ------------------------------------------------------------------
    // 4e. Standing (MS form, nearest standable face within PLAYER_R + 4)
    // ------------------------------------------------------------------
    this._updateStanding(pl);

    // ------------------------------------------------------------------
    // 4f. Collision push-out for drill's Collider shapes
    // ------------------------------------------------------------------
    if (!this._drillGone && this._collider && this._collider.push(this._pLocal, PLAYER_R, this._pushOut)) {
      if (this.ctx.push) {
        this.ctx.push(this._pushOut.x * 60, this._pushOut.y * 60, this._pushOut.z * 60);
      }
    }

    // Update active swarms, bolts, FX, outline
    if (this._wave1Active && this._wave1) this._wave1.update(dt, this._pLocal, this._onHitZero);
    if (this._wave2Active && this._wave2) this._wave2.update(dt, this._pLocal, this._onHitZero);
    if (this._escortActive && this._escort) {
      const carDy = this._carY - this._escortLastY;
      this._escortLastY = this._carY;
      if (carDy !== 0) {
        const eu = this._escort.units;
        for (let i = 0; i < eu.length; i++) {
          if (eu[i].alive) eu[i].localPos.y += carDy;
        }
      }
      this._escort.update(dt, this._pLocal, this._onHitZero);
    }
    if (this._bolts) this._bolts.update(dt, this._pLocal, this.parts.staticBoxes, this._onHitZero);
    if (this._burst) this._burst.update(dt);
    if (this._entryStreaks) InstancedSprites.prototype.update.call(this._entryStreaks, dt);
    if (this._outline) this._outline.update(dt);

    // ------------------------------------------------------------------
    // 4g. Phase logic (one switch on this.phaseN)
    // ------------------------------------------------------------------
    if (this._phaseIdleT >= 40 && !this._idleHintSaidInPhase && this.phaseN < 6) {
      this._idleHintSaidInPhase = true;
      if (this.ctx.say) this.ctx.say('idle_hint');
    }

    switch (this.phaseN) {
      case 0: {
        if (this._phaseT >= 4.0 && this._sayOnce('mio_scan')) {
          if (this._outline) this._outline.show(this._cutterOutlineObjs, 0x66f0ff, 3.0);
        }
        if (this._phaseT >= 6.0) {
          this._enterPhase(1);
        }
        break;
      }
      case 1: {
        const w1Alive = this._wave1 ? this._wave1.aliveCount : 0;
        if (!this._saidOnce.rin_snipe && this._phaseT >= 2.0 && w1Alive > 0) {
          this._sayOnce('rin_snipe');
          if (this.ctx.rinSnipe && this._wave1) {
            for (let i = 0; i < this._wave1.units.length; i++) {
              if (this._wave1.units[i].alive) {
                this.ctx.rinSnipe(this._wave1.units[i]);
                break;
              }
            }
          }
        }
        if (!this._wave2Active && (w1Alive <= 2 || this._phaseT >= 45.0)) {
          this._wave2Active = true;
          this._positionSwarmAtHangars(this._wave2, -1);
        }
        const w2Alive = this._wave2Active && this._wave2 ? this._wave2.aliveCount : 0;
        if (this._wave2Active && w1Alive === 0 && w2Alive === 0) {
          this._wave1Active = false;
          this._wave2Active = false;
          this._sayOnce('station_clear');
          this._enterPhase(2);
        }
        break;
      }
      case 2: {
        // Altitude callouts at 350, 300, 250 km
        for (let k = 0; k < 3; k++) {
          if (!this._altCalled[k] && alt <= ALT_THRESHOLDS[k]) {
            this._altCalled[k] = true;
            if (this.ctx.say) this.ctx.say('alt_call');
          }
        }
        let alive2 = 0;
        for (let i = 0; i < 3; i++) {
          const c = cutters[i];
          if (!c.alive) continue;
          alive2++;
          if (!this._saidOnce.cutter_seen && this._pLocal.distanceToSquared(c.localPos) < 360000) {
            this._sayOnce('cutter_seen');
          }
        }
        if (alive2 === 0) {
          this._enterPhase(3);
        }
        break;
      }
      case 3: {
        if (this._carStopped) {
          this._escortActive = false;
          this._setSwarmActive(this._escort, false);
          this._enterPhase(4);
        }
        break;
      }
      case 4: {
        // Altitude callouts at 200, 150 km
        for (let k = 3; k < 5; k++) {
          if (!this._altCalled[k] && alt <= ALT_THRESHOLDS[k]) {
            this._altCalled[k] = true;
            if (this.ctx.say) this.ctx.say('alt_call');
          }
        }
        if (py < -9000) {
          this._sayOnce('glow_seen');
        }
        let alive4 = 0;
        for (let i = 3; i < 5; i++) {
          if (cutters[i].alive) alive4++;
        }
        if (alive4 === 0) {
          this._enterPhase(5);
        }
        break;
      }
      case 5: {
        if (py < -11200 || this._pLocal.distanceToSquared(this._updateCoreLocal()) < 810000) {
          this._sayOnce('drill_seen');
        }
        if (this._drillBurnTime >= 0 && this._t - this._drillBurnTime >= 10.0) {
          this._enterPhase(6);
        }
        break;
      }
      case 6: {
        this._upChase = clamp(this._phaseT / 6.0, 0, 1);
        if (this._phaseT >= 8.0) {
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

    // ------------------------------------------------------------------
    // 4h. Wingmen goals (design §9)
    // ------------------------------------------------------------------
    this._updateWingmen(cutters, py);

    // ------------------------------------------------------------------
    // 4i. Markers and bars
    // ------------------------------------------------------------------
    this._updateHud(cutters, boltsDown);

    return 'run';
  }

  _updateStanding(pl) {
    if (!this.ctx.surface) return;
    if (!pl || pl.form !== 'ms' || pl.xf) {
      this.ctx.surface(null);
      return;
    }

    const px = this._pLocal.x;
    const py = this._pLocal.y;
    const pz = this._pLocal.z;
    let bestD = STAND_REACH + 1e-4;
    let found = false;
    let isRibbon = false;

    // 1. Ribbon faces (+Z at z=1, -Z at z=-1)
    if (Math.abs(px) < 15 && py >= -12000 && py <= 0) {
      const dzPos = Math.abs(pz - 1);
      if (pz >= 0 && dzPos <= bestD) {
        bestD = dzPos;
        this._surfPoint.set(px, py, 1);
        this._surfNormal.set(0, 0, 1);
        this._surfVel.set(0, 0, 0);
        found = true;
        isRibbon = true;
      }
      const dzNeg = Math.abs(pz + 1);
      if (pz < 0 && dzNeg <= bestD) {
        bestD = dzNeg;
        this._surfPoint.set(px, py, -1);
        this._surfNormal.set(0, 0, -1);
        this._surfVel.set(0, 0, 0);
        found = true;
        isRibbon = true;
      }
    }

    // 2. Relay node tops (+Y at ny + 20)
    if (Math.abs(px) <= 60 && Math.abs(pz) <= 20) {
      for (let i = 0; i < NODE_YS.length; i++) {
        const top = NODE_YS[i] + 20;
        const dy = py - top;
        if (dy >= -2 && dy <= bestD) {
          bestD = Math.abs(dy);
          this._surfPoint.set(px, top, pz);
          this._surfNormal.set(0, 1, 0);
          this._surfVel.set(0, 0, 0);
          found = true;
          isRibbon = false;
        }
      }
    }

    // 3. Station hub top (y=230) & docking arm tops (y=165)
    if (Math.abs(px) <= 150 && Math.abs(pz) <= 150) {
      const dy = py - 230;
      if (dy >= -2 && dy <= bestD) {
        bestD = Math.abs(dy);
        this._surfPoint.set(px, 230, pz);
        this._surfNormal.set(0, 1, 0);
        this._surfVel.set(0, 0, 0);
        found = true;
        isRibbon = false;
      }
    }
    if ((Math.abs(px) <= 350 && Math.abs(pz) <= 15) || (Math.abs(pz) <= 350 && Math.abs(px) <= 15)) {
      const dy = py - 165;
      if (dy >= -2 && dy <= bestD) {
        bestD = Math.abs(dy);
        this._surfPoint.set(px, 165, pz);
        this._surfNormal.set(0, 1, 0);
        this._surfVel.set(0, 0, 0);
        found = true;
        isRibbon = false;
      }
    }

    // 4. Climber car top (+Y) & sides (+-X, +-Z) with vel (0, carVy, 0)
    const carTop = this._carY + 40;
    const carBot = this._carY - 40;
    if (Math.abs(px) <= 30 && Math.abs(pz) <= 20) {
      const dy = py - carTop;
      if (dy >= -2 && dy <= bestD) {
        bestD = Math.abs(dy);
        this._surfPoint.set(px, carTop, pz);
        this._surfNormal.set(0, 1, 0);
        this._surfVel.set(0, this._carVy, 0);
        found = true;
        isRibbon = false;
      }
    }
    if (py >= carBot && py <= carTop) {
      if (Math.abs(pz) <= 20) {
        const dxPos = Math.abs(px - 30);
        if (px >= 28 && dxPos <= bestD) {
          bestD = dxPos;
          this._surfPoint.set(30, py, pz);
          this._surfNormal.set(1, 0, 0);
          this._surfVel.set(0, this._carVy, 0);
          found = true;
          isRibbon = false;
        }
        const dxNeg = Math.abs(px + 30);
        if (px <= -28 && dxNeg <= bestD) {
          bestD = dxNeg;
          this._surfPoint.set(-30, py, pz);
          this._surfNormal.set(-1, 0, 0);
          this._surfVel.set(0, this._carVy, 0);
          found = true;
          isRibbon = false;
        }
      }
      if (Math.abs(px) <= 30) {
        const dzPos = Math.abs(pz - 20);
        if (pz >= 18 && dzPos <= bestD) {
          bestD = dzPos;
          this._surfPoint.set(px, py, 20);
          this._surfNormal.set(0, 0, 1);
          this._surfVel.set(0, this._carVy, 0);
          found = true;
          isRibbon = false;
        }
        const dzNeg = Math.abs(pz + 20);
        if (pz <= -18 && dzNeg <= bestD) {
          bestD = dzNeg;
          this._surfPoint.set(px, py, -20);
          this._surfNormal.set(0, 0, -1);
          this._surfVel.set(0, this._carVy, 0);
          found = true;
          isRibbon = false;
        }
      }
    }

    // 5. Anchor terminal top (+Y at y = -12070)
    if (Math.abs(px) <= 120 && Math.abs(pz) <= 120) {
      const dy = py - CLAMP_Y;
      if (dy >= -2 && dy <= bestD) {
        bestD = Math.abs(dy);
        this._surfPoint.set(px, CLAMP_Y, pz);
        this._surfNormal.set(0, 1, 0);
        this._surfVel.set(0, 0, 0);
        found = true;
        isRibbon = false;
      }
    }

    if (found) {
      this.ctx.surface(this._surfPoint, this._surfNormal, this._surfVel);
      if (isRibbon) this._sayOnce('ribbon_stand');
    } else {
      this.ctx.surface(null);
    }
  }

  _updateWingmen(cutters, py) {
    if (!this.ctx.holdWing) return;
    if (this.phaseN <= 1) {
      this._haruGoal.set(180, 220, 180);
      this._haruLook.set(0, 150, 0);
      this._rinGoal.set(0, 600, 0);
      this._rinLook.set(0, 150, 0);
      this.ctx.holdWing(0, this._haruGoal, this._haruLook, null);
      this.ctx.holdWing(1, this._rinGoal, this._rinLook, null);
    } else if (this.phaseN === 2 || this.phaseN === 4) {
      const startI = this.phaseN === 2 ? 0 : 3;
      const endI = this.phaseN === 2 ? 3 : 5;
      let tgt = null;
      for (let i = startI; i < endI; i++) {
        if (cutters[i].alive) {
          tgt = cutters[i];
          break;
        }
      }
      if (tgt) {
        this._haruGoal.set(tgt.localPos.x + 110, tgt.localPos.y + 30, tgt.localPos.z + 110);
        this._haruLook.copy(tgt.localPos);
      } else {
        this._haruGoal.set(110, py, 120);
        this._haruLook.set(0, py, 0);
      }
      this._rinGoal.set(0, py + 400, 180);
      this._rinLook.set(0, py, 0);
      this.ctx.holdWing(0, this._haruGoal, this._haruLook, null);
      this.ctx.holdWing(1, this._rinGoal, this._rinLook, null);
    } else if (this.phaseN === 3) {
      this._haruGoal.set(-90, this._carY, 0);
      this._haruLook.set(0, this._carY, 0);
      this._rinGoal.set(0, this._carY + 450, 180);
      this._rinLook.set(0, this._carY, 0);
      this.ctx.holdWing(0, this._haruGoal, this._haruLook, 'tether_car');
      this.ctx.holdWing(1, this._rinGoal, this._rinLook, null);
    } else {
      this._haruGoal.set(180, DRILL_Y + 60, 120);
      this._haruLook.set(0, DRILL_Y, 0);
      this._rinGoal.set(0, DRILL_Y + 450, 180);
      this._rinLook.set(0, DRILL_Y, 0);
      this.ctx.holdWing(0, this._haruGoal, this._haruLook, null);
      this.ctx.holdWing(1, this._rinGoal, this._rinLook, null);
    }
  }

  _updateHud(cutters, boltsDown) {
    const marker = this.ctx.marker;
    const bar = this.ctx.bar;
    if (!marker || !bar) return;

    if (this.phaseN === 0) {
      marker.set(this._markerStation, 'STATION');
      bar.clear();
    } else if (this.phaseN === 1) {
      const w1Alive = this._wave1 ? this._wave1.aliveCount : 0;
      const w2Alive = this._wave2Active && this._wave2 ? this._wave2.aliveCount : 10;
      const rem = w1Alive + w2Alive;
      marker.set(this._markerStation, 'STATION');
      bar.set((18 - rem) / 18, 'STATION SWARM');
    } else if (this.phaseN === 2) {
      let down = 0;
      let nextC = null;
      for (let i = 0; i < 3; i++) {
        if (!cutters[i].alive) down++;
        else if (!nextC) nextC = cutters[i];
      }
      if (nextC) marker.set(nextC.localPos, 'CUTTER');
      else marker.clear();
      bar.set(down / 3, 'UPPER CUTTERS');
    } else if (this.phaseN === 3) {
      this._markerCar.set(0, this._carY, 0);
      marker.set(this._markerCar, 'CLIMBER CAR');
      bar.set(boltsDown / 4, 'BRAKE BOLTS');
    } else if (this.phaseN === 4) {
      let down = 0;
      let nextC = null;
      for (let i = 3; i < 5; i++) {
        if (!cutters[i].alive) down++;
        else if (!nextC) nextC = cutters[i];
      }
      if (nextC) marker.set(nextC.localPos, 'CUTTER');
      else marker.clear();
      bar.set(down / 2, 'LOWER CUTTERS');
    } else if (this.phaseN === 5) {
      if (!this._coreOpen) {
        let nextCl = null;
        const clamps = this.parts.drill.clamps;
        for (let i = 0; i < clamps.length; i++) {
          if (clamps[i].alive) {
            nextCl = clamps[i];
            break;
          }
        }
        if (nextCl) marker.set(nextCl.localPos, 'CLAMP');
        else marker.clear();
        bar.set(Math.min(4, this._clampsDown) / 4, 'DRILL CLAMPS');
      } else if (!this._drillFalling) {
        marker.set(this._updateCoreLocal(), 'DRILL CORE');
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

  dispose() {
    if (this.ctx.removeBoxes && this.parts.staticBoxes) {
      this.ctx.removeBoxes(this.parts.staticBoxes);
    }
    if (this._collider) this._collider.dispose();
    if (this._outline) this._outline.dispose();
    if (this._bolts) this._bolts.dispose();
    if (this._burst) this._burst.dispose();
    if (this._entryStreaks) this._entryStreaks.dispose();
    if (this._wave1) this._wave1.dispose();
    if (this._wave2) this._wave2.dispose();
    if (this._escort) this._escort.dispose();
    if (this._drillTurrets) this._drillTurrets.dispose();
    if (this.parts && typeof this.parts.dispose === 'function') {
      this.parts.dispose();
    }
  }
}
