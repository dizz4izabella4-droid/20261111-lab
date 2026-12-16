// Layer 3: Actors for Orbital Elevator (`tether`) stage (G35).
// Manages cutters, runaway climber car + brake bolts, anchor drill + clamps/core/turrets,
// swarm waves, escort drones, projectile bolts, and actor FX.
// Knows nothing about mission phases or radio lines (never calls ctx.say).
// Communicates upward strictly through readable state and preallocated event flags.

import { clamp, smoothstep } from '../../util.js';
import { Collider } from '../stage_collide.js';
import { BoltPool, SwarmGroup, Turret } from '../stage_foes.js';
import { Burst, Streaks, InstancedSprites, FX_CELL } from '../stage_fx.js';
import { CONFIG, TIER } from './tether_config.js';
import { buildActorMeshes } from './tether_actors_mesh.js';

export { buildActorMeshes };

/**
 * Wrap angle in radians into (-PI, PI].
 */
export function wrapPI(a) {
  let x = ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  if (x <= -Math.PI) x += Math.PI * 2;
  return x;
}

/**
 * Ray-sphere entry point test (zero allocation).
 */
export function raySphereEntry(P, D, L, R, cx, cy, cz, cr, outPt) {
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

export class TetherActors {
  /**
   * @param {object} THREE
   * @param {object} meshes - { car, cutters, drill } from buildActorMeshes
   * @param {object} opts - { group, base, pc, mover, explode, shake, hitPlayer }
   */
  constructor(THREE, meshes, opts = {}) {
    this.THREE = THREE;
    this.car = meshes.car;
    this.cutters = meshes.cutters;
    this.drill = meshes.drill;
    this.group = opts.group || null;
    this.base = opts.base || null;
    this.pc = opts.pc != null ? !!opts.pc : true;
    this.tier = this.pc ? TIER.pc : TIER.phone;
    this._moverFn = opts.mover || null;
    this._explodeFn = opts.explode || null;
    this._shakeFn = opts.shake || null;
    this._hitPlayerFn = opts.hitPlayer || null;
    this._sfx = opts.sfx || null;   // [2026-12-16] AudioSys（扉が開く音）。無ければ無音のまま

    const cc = CONFIG.car;
    const dr = CONFIG.drill;

    // Car state
    this.carY = cc.startY;
    this.carVy = 0;
    this.carLoose = false;
    this.carStopped = false;
    this.carStopReason = null;
    this.boltsDown = 0;
    this._carMover = null;
    this._carBoxes = [[-cc.halfW, cc.startY - cc.halfH, -cc.halfD, cc.halfW, cc.startY + cc.halfH, cc.halfD]];

    // Drill state
    this.clampsDown = 0;
    this.drillSwinging = false;
    this.drillSwingT = 0;
    this.doorT = 0;
    this.coreOpen = false;
    this.drillFalling = false;
    this.drillFallT = 0;
    this.drillFallY = 0;
    this.drillVy = 0;
    this.drillGone = false;
    this._drillBurnEmitted = false;
    this._entryAcc = 0;

    // Swarm state
    this.wave1Active = false;
    this.wave2Active = false;
    this.escortActive = false;
    this._escortLastY = cc.startY;

    // Kit objects (created in init())
    this.collider = null;
    this.bolts = null;
    this.burst = null;
    this.entryStreaks = null;
    this.wave1 = null;
    this.wave2 = null;
    this.escort = null;
    this.drillTurrets = null;

    // Flat target lists (mutated in place)
    this.foes = [];
    this.rinFoes = [];
    this.cutterOutlineObjs = [];

    // Preallocated scratch objects (ZERO per-frame allocation)
    const V3 = THREE.Vector3;
    const Q = THREE.Quaternion;
    this._swingPivot = new V3(0, dr.clampY, -dr.clampR);
    this._swingAxis = new V3(1, 0, 0);
    this._swingQ = new Q();
    this._swingOff = new V3();
    this._hitPt = new V3();
    this._coreLocal = new V3(0, dr.y, dr.coreOffsetZ);

    // Preallocated event flags read by flow (never allocates)
    this.events = {
      progress: false,
      shieldTurned: false,
      shieldSpin: false,
      cutterDownCount: 0,
      boltHit: false,
      carStop: false,
      carBumper: false,
      clampSayCount: 0,
      coreOpen: false,
      coreHit: false,
      drillBurn: false,
    };

    this._onHitZero = (_dmg, localPos, kind) => {
      if (this._hitPlayerFn) this._hitPlayerFn(0, localPos, kind || 'stage');
      if (this._shakeFn) this._shakeFn(CONFIG.player.hitShake);
    };
  }

  clearEvents() {
    const ev = this.events;
    ev.progress = false;
    ev.shieldTurned = false;
    ev.shieldSpin = false;
    ev.cutterDownCount = 0;
    ev.boltHit = false;
    ev.carStop = false;
    ev.carBumper = false;
    ev.clampSayCount = 0;
    ev.coreOpen = false;
    ev.coreHit = false;
    ev.drillBurn = false;
  }

  init() {
    const THREE = this.THREE;
    const base = this.base || new THREE.Vector3();
    const pc = this.pc;
    const tier = this.tier;
    const ct = CONFIG.cutters;
    const dr = CONFIG.drill;
    const sw = CONFIG.swarms;

    // Movers for car and 5 cutters
    if (this._moverFn) {
      this._carMover = this._moverFn('tether_car', this._carBoxes);
      const mb = ct.moverBox;
      for (let i = 0; i < this.cutters.length; i++) {
        const c = this.cutters[i];
        c.boxes = [[mb[0], c.y + mb[1], mb[2], mb[3], c.y + mb[4], mb[5]]];
        c.mover = this._moverFn(`tether_cutter_${i}`, c.boxes);
      }
    }

    // Drill Collider (1 body box + 12 leg capsules)
    this.collider = new Collider(THREE);
    const bh = dr.bodyColliderHalf;
    this.collider.addBox(new THREE.Vector3(0, 0, 0), new THREE.Vector3(bh[0], bh[1], bh[2]), this.drill.bodyGroup);
    for (let i = 0; i < this.drill.legs.length; i++) {
      const leg = this.drill.legs[i];
      this.collider.addCapsule(new THREE.Vector3(0, 0, 0), new THREE.Vector3(dr.upperLen, 0, 0), dr.upperCapR, leg.hipPivot);
      this.collider.addCapsule(new THREE.Vector3(0, 0, 0), new THREE.Vector3(dr.lowerLen, 0, 0), dr.lowerCapR, leg.kneePivot);
    }
    this.drill.root.updateMatrixWorld(true);
    this.collider.update(CONFIG.stage.fixedDt);

    // Cutter outline list
    this.cutterOutlineObjs.length = 0;
    for (let i = 0; i < this.cutters.length; i++) {
      this.cutterOutlineObjs.push(this.cutters[i].group);
    }

    // Shared FX
    const es = dr.entryStreak;
    this.burst = new Burst(THREE, { pc, max: tier.burstMax, opacity: sw.burstOpacity });
    this.entryStreaks = new Streaks(THREE, {
      pc,
      max: tier.entryStreaksMax,
      cell: FX_CELL.STREAK,
      opacity: es.opacity,
      additive: true,
      color: [es.color[0], es.color[1], es.color[2]],
      size: es.baseSize,
    });
    this.bolts = new BoltPool(THREE, { pc, max: tier.boltsMax });
    if (this.group) {
      this.group.add(this.burst.mesh, this.entryStreaks.mesh, this.bolts.mesh);
    }

    // Pre-create all 3 SwarmGroups (zero per-frame allocation)
    this.wave1 = new SwarmGroup(THREE, {
      count: sw.wave1.count,
      center: new THREE.Vector3(sw.wave1.center[0], sw.wave1.center[1], sw.wave1.center[2]),
      spread: sw.wave1.spread,
      base,
      pc,
    });
    this.wave2 = new SwarmGroup(THREE, {
      count: sw.wave2.count,
      center: new THREE.Vector3(sw.wave2.center[0], sw.wave2.center[1], sw.wave2.center[2]),
      spread: sw.wave2.spread,
      base,
      pc,
    });
    this.escort = new SwarmGroup(THREE, {
      count: sw.escort.count,
      center: new THREE.Vector3(sw.escort.center[0], sw.escort.center[1], sw.escort.center[2]),
      spread: sw.escort.spread,
      base,
      pc,
    });
    this.setSwarmActive(this.wave1, false);
    this.setSwarmActive(this.wave2, false);
    this.setSwarmActive(this.escort, false);
    if (this.group) {
      this.group.add(this.wave1.group, this.wave2.group, this.escort.group);
    }

    // Drill back turrets (hp 10, rin = false)
    this.drillTurrets = new Turret(THREE, {
      positions: dr.turretOffsets.map((o) => [o[0], dr.y + o[1], o[2]]),
      base,
      pc,
    });
    for (let i = 0; i < this.drillTurrets.units.length; i++) {
      const tu = this.drillTurrets.units[i];
      tu.hp = dr.turretHp;
      tu.maxHp = dr.turretHp;
      tu.rin = false;
    }
    if (this.group) {
      this.group.add(this.drillTurrets.group);
    }

    this.rebuildFoeLists();
  }

  setSwarmActive(sw, active) {
    if (!sw) return;
    sw.group.visible = active;
    for (let i = 0; i < sw.units.length; i++) {
      const u = sw.units[i];
      u.alive = active;
      u.hp = active ? u.maxHp : 0;
    }
    sw._syncMatrices();
  }

  positionSwarmAtHangars(sw, sideSign) {
    if (!sw) return;
    const sc = CONFIG.swarms;
    const base = this.base;
    for (let i = 0; i < sw.units.length; i++) {
      const u = sw.units[i];
      const s = i % 2 === 0 ? sideSign : -sideSign;
      const row = Math.floor(i / 2);
      u.localPos.set(
        s * (sc.hangarX + row * sc.hangarRowStep),
        sc.hangarY + ((i % sc.hangarYMod) - 1) * sc.hangarYStep,
        ((i % sc.hangarZMod) - 2) * sc.hangarZStep,
      );
      if (base) u.pos.copy(u.localPos).add(base);
      else u.pos.copy(u.localPos);
      u.vel.set(s * sc.launchVx, 0, 0);
      u.alive = true;
      u.hp = u.maxHp;
    }
    sw.group.visible = true;
    sw._syncMatrices();
  }

  positionEscortAroundCar(carY) {
    if (!this.escort) return;
    const ec = CONFIG.swarms.escort;
    const base = this.base;
    const units = this.escort.units;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      const a = (i / units.length) * Math.PI * 2;
      const r = ec.baseR + (i % ec.ringMod) * ec.stepR;
      u.localPos.set(Math.cos(a) * r, carY + ((i % ec.ringMod) - 1) * ec.yStep, Math.sin(a) * r);
      if (base) u.pos.copy(u.localPos).add(base);
      else u.pos.copy(u.localPos);
      u.vel.set(0, 0, 0);
      u.alive = true;
      u.hp = u.maxHp;
    }
    this.escort.group.visible = true;
    this.escort._syncMatrices();
    this._escortLastY = carY;
  }

  rebuildFoeLists() {
    this.foes.length = 0;
    this.rinFoes.length = 0;

    const groups = [this.wave1, this.wave2, this.escort];
    for (let g = 0; g < groups.length; g++) {
      const sw = groups[g];
      if (!sw) continue;
      for (let i = 0; i < sw.units.length; i++) {
        this.foes.push(sw.units[i]);
        this.rinFoes.push(sw.units[i]);
      }
    }

    for (let i = 0; i < this.cutters.length; i++) this.foes.push(this.cutters[i]);
    for (let i = 0; i < this.car.bolts.length; i++) this.foes.push(this.car.bolts[i]);
    for (let i = 0; i < this.drill.clamps.length; i++) this.foes.push(this.drill.clamps[i]);
    if (this.drillTurrets) {
      for (let i = 0; i < this.drillTurrets.units.length; i++) this.foes.push(this.drillTurrets.units[i]);
    }
  }

  startWave1() {
    this.wave1Active = true;
    this.wave2Active = false;
    this.positionSwarmAtHangars(this.wave1, 1);
  }

  startWave2() {
    this.wave2Active = true;
    this.positionSwarmAtHangars(this.wave2, -1);
  }

  stopStationWaves() {
    this.wave1Active = false;
    this.wave2Active = false;
  }

  releaseCar() {
    this.carLoose = true;
    this.escortActive = true;
    this.positionEscortAroundCar(this.carY);
  }

  stopEscort() {
    this.escortActive = false;
    this.setSwarmActive(this.escort, false);
  }

  resetSwarms() {
    this.wave1Active = false;
    this.wave2Active = false;
    this.escortActive = false;
    this.setSwarmActive(this.wave1, false);
    this.setSwarmActive(this.wave2, false);
    this.setSwarmActive(this.escort, false);
  }

  resetCutters(targetPhase) {
    const ct = CONFIG.cutters;
    const base = this.base;
    for (let i = 0; i < this.cutters.length; i++) {
      const c = this.cutters[i];
      const alive = (targetPhase <= ct.phaseUpper) || (targetPhase <= ct.phaseLower && i >= ct.upperCount);
      const dy = c.initialY - c.y;
      c.y = c.initialY;
      if (c.mover && dy !== 0) c.mover.move(0, dy, 0);
      c.s = 0;
      c.hp = alive ? c.maxHp : 0;
      c.alive = alive;
      c.dying = false;
      c.dieTimer = 0;
      c.group.visible = alive;
      c.group.position.set(0, c.y, ct.z);
      c.group.rotation.set(0, 0, 0);
      c.shieldPivot.rotation.y = 0;
      c.localPos.set(0, c.y, ct.z);
      if (base) c.pos.copy(c.localPos).add(base);
    }
  }

  resetCarTo(y, loose, stopped, boltsDownCount) {
    const dy = y - this.carY;
    this.carY = y;
    this.carVy = 0;
    this.carLoose = loose;
    this.carStopped = stopped;
    this.carStopReason = stopped ? 'bolts' : null;
    this.boltsDown = boltsDownCount;
    if (this._carMover && dy !== 0) this._carMover.move(0, dy, 0);
    this.car.group.position.set(0, y, 0);
    for (let i = 0; i < this.car.bolts.length; i++) {
      const b = this.car.bolts[i];
      const alive = i >= boltsDownCount;
      b.alive = alive;
      b.hp = alive ? b.maxHp : 0;
      b.mesh.visible = alive;
      b.localPos.set(b.offset[0], y + b.offset[1], b.offset[2]);
      if (this.base) b.pos.copy(b.localPos).add(this.base);
    }
  }

  resetDrill(gone) {
    const dr = CONFIG.drill;
    const drill = this.drill;
    this.clampsDown = 0;
    this.drillSwinging = false;
    this.drillSwingT = 0;
    this.doorT = 0;
    this.coreOpen = false;
    this.drillFalling = false;
    this.drillFallT = 0;
    this.drillFallY = 0;
    this.drillVy = 0;
    this.drillGone = gone;
    this._drillBurnEmitted = false;
    drill.root.visible = !gone;
    drill.root.position.set(0, 0, 0);
    drill.swingGroup.position.set(0, 0, 0);
    drill.swingGroup.quaternion.identity();
    drill.doorLeft.position.x = -dr.doorClosedX;
    drill.doorRight.position.x = dr.doorClosedX;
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
    if (this.drillTurrets) {
      for (let i = 0; i < this.drillTurrets.units.length; i++) {
        const tu = this.drillTurrets.units[i];
        tu.alive = !gone;
        tu.hp = gone ? 0 : dr.turretHp;
      }
      this.drillTurrets._syncMatrices();
    }
    drill.root.updateMatrixWorld(true);
    if (this.collider) this.collider.update(CONFIG.stage.fixedDt);
  }

  isInShieldArc(c, hitX, hitZ) {
    const ct = CONFIG.cutters;
    const dx = hitX - c.localPos.x;
    const dz = hitZ - c.localPos.z;
    const len = Math.hypot(dx, dz);
    if (len < ct.arcEps) return false;
    const sx = Math.sin(c.s);
    const sz = Math.cos(c.s);
    const dot = clamp((dx * sx + dz * sz) / len, -1, 1);
    return Math.acos(dot) <= ct.shieldArcRad;
  }

  destroyCutter(c) {
    if (!c || !c.alive) return false;
    const ct = CONFIG.cutters;
    const fx = ct.fx;
    c.alive = false;
    c.hp = 0;
    c.dying = true;
    c.dieTimer = ct.dieDuration;
    c.tumbleVel.set((c.index % 2 === 0 ? 1 : -1) * ct.tumbleVelX, ct.tumbleVelY, ct.tumbleVelZ);
    this.events.progress = true;
    this.events.cutterDownCount++;
    if (this.burst) this.burst.emit(c.localPos, 'fire', fx.destroyBurstCount, fx.destroyBurstScale);
    if (this._explodeFn) this._explodeFn(c.localPos, fx.destroyExplodeSize);
    if (this._shakeFn) this._shakeFn(fx.destroyShake);
    return true;
  }

  destroyBolt(b) {
    if (!b || !b.alive) return false;
    const cc = CONFIG.car;
    b.alive = false;
    b.hp = 0;
    b.mesh.visible = false;
    this.events.progress = true;
    this.events.boltHit = true;
    if (this.burst) this.burst.emit(b.localPos, 'shards', cc.boltBurstCount, cc.boltBurstScale);
    if (this._explodeFn) this._explodeFn(b.localPos, cc.boltExplodeSize);
    if (this._shakeFn) this._shakeFn(cc.boltShake);
    return true;
  }

  _beginDrillSwing() {
    const dr = CONFIG.drill;
    this.drillSwinging = true;
    this.drillSwingT = 0;
    const clamps = this.drill.clamps;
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
      if (this._swingAxis.lengthSq() < dr.swingAxisEpsSq) this._swingAxis.set(1, 0, 0);
      else this._swingAxis.normalize();
    } else {
      this._swingPivot.set(0, dr.clampY, -dr.clampR);
      this._swingAxis.set(1, 0, 0);
    }
  }

  destroyClamp(cl) {
    if (!cl || !cl.alive) return false;
    const dr = CONFIG.drill;
    const fx = dr.fx;
    cl.alive = false;
    cl.hp = 0;
    cl.mesh.visible = false;
    this.clampsDown++;
    this.events.progress = true;
    if (this.burst) this.burst.emit(cl.localPos, 'fire', fx.clampBurstCount, fx.clampBurstScale);
    if (this._explodeFn) this._explodeFn(cl.localPos, fx.clampExplodeSize);
    if (this._shakeFn) this._shakeFn(fx.clampShake);
    if (this.clampsDown === dr.clampSayCounts[0] || this.clampsDown === dr.clampSayCounts[1]) {
      this.events.clampSayCount++;
    }
    if (this.clampsDown >= dr.clampsToSwing && !this.drillSwinging && !this.drillFalling) {
      this._beginDrillSwing();
    }
    return true;
  }

  updateCoreLocal() {
    const dr = CONFIG.drill;
    this._coreLocal.set(0, dr.y, dr.coreOffsetZ);
    if (this.drillSwinging) {
      this._coreLocal.sub(this._swingPivot).applyQuaternion(this._swingQ).add(this._swingPivot);
    }
    this._coreLocal.y += this.drillFallY;
    return this._coreLocal;
  }

  hitBeam(P, D, L, R = CONFIG.player.defaultBeamRadius, thin = false) {
    const ct = CONFIG.cutters;
    const cc = CONFIG.car;
    const dr = CONFIG.drill;
    const sc = CONFIG.swarms;
    let broken = 0;

    // 1. Cutters
    for (let i = 0; i < this.cutters.length; i++) {
      const c = this.cutters[i];
      if (!c.alive) continue;
      if (!raySphereEntry(P, D, L, R, c.localPos.x, c.localPos.y, c.localPos.z, c.r, this._hitPt)) continue;
      let hx = this._hitPt.x;
      let hz = this._hitPt.z;
      if (Math.hypot(hx - c.localPos.x, hz - c.localPos.z) < ct.entryEps) {
        hx = c.localPos.x - D.x * ct.fallbackRayBack;
        hz = c.localPos.z - D.z * ct.fallbackRayBack;
      }
      if (this.isInShieldArc(c, hx, hz)) {
        if (!thin) {
          c.s = wrapPI(c.s + Math.PI * 0.5);
          c.shieldPivot.rotation.y = c.s;
          this.events.shieldSpin = true;
          if (this.burst) this.burst.emit(this._hitPt, 'shards', ct.fx.spinBurstCount, ct.fx.spinBurstScale);
          if (this._shakeFn) this._shakeFn(ct.fx.spinShake);
        }
        continue;
      }
      const dmg = thin ? ct.thinDmg : ct.thickDmg;
      c.hp = Math.max(0, c.hp - dmg);
      this.events.progress = true;
      if (c.hp <= 0) {
        if (this.destroyCutter(c)) broken++;
      } else if (this.burst) {
        this.burst.emit(this._hitPt, 'fire', ct.fx.hitBurstCount, ct.fx.hitBurstScale);
      }
    }

    // 2. Brake bolts
    for (let i = 0; i < this.car.bolts.length; i++) {
      const b = this.car.bolts[i];
      if (!b.alive) continue;
      if (raySphereEntry(P, D, L, R, b.localPos.x, b.localPos.y, b.localPos.z, b.r, this._hitPt)) {
        b.hp -= thin ? cc.boltThinDmg : cc.boltThickDmg;
        if (b.hp <= 0 && this.destroyBolt(b)) broken++;
      }
    }

    // 3. Drill clamps
    if (!this.drillGone) {
      for (let i = 0; i < this.drill.clamps.length; i++) {
        const cl = this.drill.clamps[i];
        if (!cl.alive) continue;
        if (raySphereEntry(P, D, L, R, cl.localPos.x, cl.localPos.y, cl.localPos.z, cl.r, this._hitPt)) {
          cl.hp -= thin ? dr.clampThinDmg : dr.clampThickDmg;
          if (cl.hp <= 0 && this.destroyClamp(cl)) broken++;
        }
      }
    }

    // 4. Drill turrets
    if (this.drillTurrets && !this.drillGone) {
      for (let i = 0; i < this.drillTurrets.units.length; i++) {
        const tu = this.drillTurrets.units[i];
        if (!tu.alive) continue;
        if (raySphereEntry(P, D, L, R, tu.localPos.x, tu.localPos.y, tu.localPos.z, tu.r, this._hitPt)) {
          tu.hp -= thin ? dr.turretThinDmg : dr.turretThickDmg;
          if (tu.hp <= 0 && this.drillTurrets.kill(tu)) {
            if (this.burst) this.burst.emit(tu.localPos, 'fire', dr.fx.turretBurstCount, dr.fx.turretBurstScale);
            if (this._explodeFn) this._explodeFn(tu.localPos, dr.fx.turretExplodeSize);
            broken++;
          }
        }
      }
    }

    // 5. Open core (THICK LASER ONLY)
    if (!thin && this.coreOpen && !this.drillFalling && !this.drillGone) {
      const cp = this.updateCoreLocal();
      if (raySphereEntry(P, D, L, R, cp.x, cp.y, cp.z, dr.coreHitR, this._hitPt)) {
        this.drillFalling = true;
        this.drillFallT = 0;
        this.drillVy = 0;
        this.events.progress = true;
        this.events.coreHit = true;
        if (this.burst) this.burst.emit(cp, 'fire', dr.fx.coreBurstCount, dr.fx.coreBurstScale);
        if (this._explodeFn) this._explodeFn(cp, dr.fx.coreExplodeSize);
        if (this._shakeFn) this._shakeFn(dr.fx.coreShake);
        broken++;
      }
    }

    // 6. Swarm
    const groups = [this.wave1, this.wave2, this.escort];
    for (let g = 0; g < groups.length; g++) {
      const sw = groups[g];
      if (!sw || !sw.group.visible) continue;
      for (let i = 0; i < sw.units.length; i++) {
        const u = sw.units[i];
        if (!u.alive) continue;
        if (raySphereEntry(P, D, L, R, u.localPos.x, u.localPos.y, u.localPos.z, u.r, this._hitPt)) {
          if (sw.kill(u)) {
            this.events.progress = true;
            if (this.burst) this.burst.emit(u.localPos, 'fire', sc.burstCount, sc.burstScale);
            if (this._explodeFn) this._explodeFn(u.localPos, sc.explodeSize);
            broken++;
          }
        }
      }
    }

    return broken;
  }

  killTarget(t, pLocal) {
    if (!t || !t.alive) return false;
    const ct = CONFIG.cutters;
    const dr = CONFIG.drill;
    const sc = CONFIG.swarms;
    if (t.kind === 'cutter') {
      if (this.isInShieldArc(t, pLocal.x, pLocal.z)) {
        if (this.burst) this.burst.emit(t.localPos, 'shards', ct.fx.missileBlockedBurstCount, ct.fx.missileBlockedBurstScale);
        return false;
      }
      t.hp -= ct.missileDmg;
      if (t.hp <= 0) return this.destroyCutter(t);
      return false;
    }
    if (t.kind === 'brake_bolt') return this.destroyBolt(t);
    if (t.kind === 'clamp') return this.destroyClamp(t);
    if (t.kind === 'turret' && this.drillTurrets) {
      const ok = this.drillTurrets.kill(t);
      if (ok && this._explodeFn) this._explodeFn(t.localPos, dr.fx.turretExplodeSize);
      return ok;
    }
    if (t.kind === 'swarm') {
      const groups = [this.wave1, this.wave2, this.escort];
      for (let g = 0; g < groups.length; g++) {
        const sw = groups[g];
        if (sw && sw.units.indexOf(t) >= 0) {
          const ok = sw.kill(t);
          if (ok) {
            this.events.progress = true;
            if (this.burst) this.burst.emit(t.localPos, 'fire', sc.burstCount, sc.burstScale);
            if (this._explodeFn) this._explodeFn(t.localPos, sc.explodeSize);
          }
          return ok;
        }
      }
    }
    return false;
  }

  updateCutters(dt, pLocal, hasHaru, haruLocal, activePhase) {
    const ct = CONFIG.cutters;
    const base = this.base;
    for (let i = 0; i < this.cutters.length; i++) {
      const c = this.cutters[i];
      if (c.dying) {
        c.dieTimer -= dt;
        c.group.position.addScaledVector(c.tumbleVel, dt);
        c.group.rotation.x += ct.tumbleRotX * dt;
        c.group.rotation.z += ct.tumbleRotZ * dt;
        if (c.dieTimer <= 0) {
          c.dying = false;
          c.group.visible = false;
          if (this.burst) this.burst.emit(c.group.position, 'fire', ct.fx.finalBurstCount, ct.fx.finalBurstScale);
          if (this._explodeFn) this._explodeFn(c.group.position, ct.fx.finalExplodeSize);
        }
        continue;
      }
      if (!c.alive) continue;

      let dy = 0;
      if (c.phase === activePhase) {
        dy = -ct.crawlSpeed * dt;
        c.y += dy;
      }

      let tx = pLocal.x;
      let tz = pLocal.z;
      const dp2 = pLocal.distanceToSquared(c.localPos);
      if (hasHaru) {
        const dh2 = haruLocal.distanceToSquared(c.localPos);
        if (dh2 <= ct.haruDecoyRangeSq && dh2 < dp2) {
          tx = haruLocal.x;
          tz = haruLocal.z;
        }
      }
      const a = Math.atan2(tx - c.localPos.x, tz - c.localPos.z);
      const diff = wrapPI(a - c.s);
      const step = clamp(diff, -ct.shieldTurnRate * dt, ct.shieldTurnRate * dt);
      c.s = wrapPI(c.s + step);
      c.shieldPivot.rotation.y = c.s;

      if (c.phase === activePhase && dp2 < ct.shieldTurnTriggerDistSq && Math.abs(step) > ct.shieldTurnTriggerStep) {
        this.events.shieldTurned = true;
      }

      if (c.mover && dy !== 0) c.mover.move(0, dy, 0);
      c.group.position.set(0, c.y, ct.z);
      c.localPos.set(0, c.y, ct.z);
      if (base) c.pos.copy(c.localPos).add(base);
      else c.pos.copy(c.localPos);
    }
  }

  updateCar(dt, totalTime) {
    const cc = CONFIG.car;
    const base = this.base;
    const carBolts = this.car.bolts;
    let boltsDown = 0;
    for (let i = 0; i < carBolts.length; i++) {
      if (!carBolts[i].alive) boltsDown++;
    }
    this.boltsDown = boltsDown;

    if (this.carLoose && !this.carStopped) {
      this.carVy = Math.max(this.carVy - cc.gravity * dt, cc.maxFallSpeed);
      if (boltsDown > 0) {
        this.carVy = Math.min(0, this.carVy + cc.brakePerBolt * boltsDown * dt);
      }
      const dy = this.carVy * dt;
      this.carY += dy;
      if (this._carMover && dy !== 0) this._carMover.move(0, dy, 0);

      const stopY = CONFIG.structures.bumperY + cc.bumperStopOffset;
      if (this.carVy === 0 && boltsDown === cc.boltCount) {
        this.carStopped = true;
        this.carStopReason = 'bolts';
        this.events.carStop = true;
      } else if (this.carY <= stopY) {
        const corr = stopY - this.carY;
        this.carY = stopY;
        if (this._carMover && corr !== 0) this._carMover.move(0, corr, 0);
        this.carVy = 0;
        this.carStopped = true;
        this.carStopReason = 'bumper';
        if (this._shakeFn) this._shakeFn(cc.bumperShake);
        this.events.carBumper = true;
      }
    }
    this.car.group.position.set(0, this.carY, 0);
    for (let i = 0; i < carBolts.length; i++) {
      const b = carBolts[i];
      b.localPos.set(b.offset[0], this.carY + b.offset[1], b.offset[2]);
      if (base) b.pos.copy(b.localPos).add(base);
      else b.pos.copy(b.localPos);
    }
    if (this.carLoose && !this.carStopped) {
      const blink = Math.sin(totalTime * cc.alarmBlinkFreq) > 0 ? 1 : cc.alarmBlinkDim;
      this.car.alarmMat.color.setRGB(cc.alarmRed[0] * blink, cc.alarmRed[1] * blink, cc.alarmRed[2] * blink);
    } else {
      this.car.alarmMat.color.setRGB(cc.alarmGreen[0], cc.alarmGreen[1], cc.alarmGreen[2]);
    }
  }

  updateDrill(dt, totalTime, pLocal, pVel, turretsActive, staticBoxes) {
    if (this.drillGone) return;
    const dr = CONFIG.drill;
    const drill = this.drill;

    for (let i = 0; i < drill.legs.length; i++) {
      const leg = drill.legs[i];
      if (!drill.clamps[i].alive && leg.liftT < 1) {
        leg.liftT = Math.min(1, leg.liftT + dt / dr.legLiftDuration);
        const u = smoothstep(0, 1, leg.liftT);
        leg.hipPivot.rotation.z = leg.hipRestZ + dr.hipLiftDelta * u;
        leg.kneePivot.rotation.z = leg.kneeRestZ + dr.kneeLiftDelta * u;
      }
    }

    if (this.drillSwinging) {
      if (this.drillSwingT < dr.swingDuration) {
        this.drillSwingT = Math.min(dr.swingDuration, this.drillSwingT + dt);
        const u = smoothstep(0, 1, this.drillSwingT / dr.swingDuration);
        const ang = u * dr.swingRad;
        this._swingQ.setFromAxisAngle(this._swingAxis, ang);
        this._swingOff.copy(this._swingPivot).negate().applyQuaternion(this._swingQ).add(this._swingPivot);
        drill.swingGroup.quaternion.copy(this._swingQ);
        drill.swingGroup.position.copy(this._swingOff);
      }
      if (this.drillSwingT >= dr.doorStartT && this.doorT < 1) {
        if (this.doorT === 0 && this._sfx && this._sfx.sfx) this._sfx.sfx('door_slide_01', 0.8, 0, 0.9);   // [2026-12-16] 扉が開き始めたら1回（素材の長さ1.6秒≒開く時間1.5秒）
        this.doorT = Math.min(1, this.doorT + dt / dr.doorDuration);
        const du = smoothstep(0, 1, this.doorT);
        drill.doorLeft.position.x = -dr.doorClosedX - dr.doorSlideDist * du;
        drill.doorRight.position.x = dr.doorClosedX + dr.doorSlideDist * du;
        if (this.doorT >= 1 && !this.coreOpen) {
          this.coreOpen = true;
          this.events.coreOpen = true;
        }
      }
    }

    drill.coreMat.emissiveIntensity = dr.corePulseBase + dr.corePulseAmp * Math.sin(totalTime * dr.corePulseFreq);

    if (this.drillFalling) {
      this.drillFallT += dt;
      this.drillVy -= dr.fallAccel * dt;
      this.drillFallY += this.drillVy * dt;
      drill.root.position.y = this.drillFallY;

      if (this.drillFallT >= dr.burnStartT) {
        if (!this._drillBurnEmitted) {
          this._drillBurnEmitted = true;
          this.events.drillBurn = true;
        }
        const heat = clamp((this.drillFallT - dr.burnStartT) / dr.burnRampDuration, 0, 1);
        drill.bodyMat.emissive.setRGB(dr.bodyHeatRgb[0] * heat, dr.bodyHeatRgb[1] * heat, dr.bodyHeatRgb[2] * heat);
        drill.bodyMat.emissiveIntensity = dr.bodyHeatIntensity * heat;
        drill.legMat.emissive.setRGB(dr.legHeatRgb[0] * heat, dr.legHeatRgb[1] * heat, dr.legHeatRgb[2] * heat);
        drill.legMat.emissiveIntensity = dr.legHeatIntensity * heat;
      }
      if (this.drillFallT >= dr.streakStartT && this.entryStreaks) {
        const es = dr.entryStreak;
        this._entryAcc += dt * this.tier.entrySpawnRate;
        const dyNow = dr.y + this.drillFallY;
        while (this._entryAcc >= 1) {
          this._entryAcc -= 1;
          this.entryStreaks.spawn(
            (Math.random() - 0.5) * es.posSpreadXZ,
            dyNow + (Math.random() - 0.5) * es.posSpreadY,
            (Math.random() - 0.5) * es.posSpreadXZ,
            (Math.random() - 0.5) * es.velSpreadXZ,
            es.velYBase + Math.random() * es.velYSpan,
            (Math.random() - 0.5) * es.velSpreadXZ,
            es.lifeBase + Math.random() * es.lifeSpan,
            es.sizeBase + Math.random() * es.sizeSpan,
            es.colR,
            es.colGBase + Math.random() * es.colGSpan,
            es.colB,
            es.colA,
            FX_CELL.STREAK,
          );
        }
      }
      if (dr.y + this.drillFallY <= dr.goneY) {
        this.drillGone = true;
        drill.root.visible = false;
      }
    }

    drill.root.updateMatrixWorld(true);
    if (this.collider) this.collider.update(dt);

    if (this.drillTurrets && !this.drillFalling && !this.drillSwinging && turretsActive) {
      this.drillTurrets.update(dt, pLocal, pVel, this.bolts, staticBoxes);
    }
  }

  pushDrill(pLocal, radius, outVec) {
    if (this.drillGone || !this.collider) return false;
    return this.collider.push(pLocal, radius, outVec);
  }

  findCarSurface(px, py, pz, outPoint, outNormal, outVel, state) {
    const cc = CONFIG.car;
    const belowTol = CONFIG.player.standBelowTol;
    const carTop = this.carY + cc.halfH;
    const carBot = this.carY - cc.halfH;

    if (Math.abs(px) <= cc.halfW && Math.abs(pz) <= cc.halfD) {
      const dy = py - carTop;
      if (dy >= belowTol && dy <= state.bestD) {
        state.bestD = Math.abs(dy);
        outPoint.set(px, carTop, pz);
        outNormal.set(0, 1, 0);
        outVel.set(0, this.carVy, 0);
        state.found = true;
        state.isRibbon = false;
      }
    }
    if (py >= carBot && py <= carTop) {
      if (Math.abs(pz) <= cc.halfD) {
        const dxPos = Math.abs(px - cc.halfW);
        if (px >= cc.sideEdgeX && dxPos <= state.bestD) {
          state.bestD = dxPos;
          outPoint.set(cc.halfW, py, pz);
          outNormal.set(1, 0, 0);
          outVel.set(0, this.carVy, 0);
          state.found = true;
          state.isRibbon = false;
        }
        const dxNeg = Math.abs(px + cc.halfW);
        if (px <= -cc.sideEdgeX && dxNeg <= state.bestD) {
          state.bestD = dxNeg;
          outPoint.set(-cc.halfW, py, pz);
          outNormal.set(-1, 0, 0);
          outVel.set(0, this.carVy, 0);
          state.found = true;
          state.isRibbon = false;
        }
      }
      if (Math.abs(px) <= cc.halfW) {
        const dzPos = Math.abs(pz - cc.halfD);
        if (pz >= cc.sideEdgeZ && dzPos <= state.bestD) {
          state.bestD = dzPos;
          outPoint.set(px, py, cc.halfD);
          outNormal.set(0, 0, 1);
          outVel.set(0, this.carVy, 0);
          state.found = true;
          state.isRibbon = false;
        }
        const dzNeg = Math.abs(pz + cc.halfD);
        if (pz <= -cc.sideEdgeZ && dzNeg <= state.bestD) {
          state.bestD = dzNeg;
          outPoint.set(px, py, -cc.halfD);
          outNormal.set(0, 0, -1);
          outVel.set(0, this.carVy, 0);
          state.found = true;
          state.isRibbon = false;
        }
      }
    }
  }

  updateSwarmsAndFx(dt, pLocal, staticBoxes) {
    if (this.wave1Active && this.wave1) this.wave1.update(dt, pLocal, this._onHitZero);
    if (this.wave2Active && this.wave2) this.wave2.update(dt, pLocal, this._onHitZero);
    if (this.escortActive && this.escort) {
      const carDy = this.carY - this._escortLastY;
      this._escortLastY = this.carY;
      if (carDy !== 0) {
        const eu = this.escort.units;
        for (let i = 0; i < eu.length; i++) {
          if (eu[i].alive) eu[i].localPos.y += carDy;
        }
      }
      this.escort.update(dt, pLocal, this._onHitZero);
    }
    if (this.bolts) this.bolts.update(dt, pLocal, staticBoxes, this._onHitZero);
    if (this.burst) this.burst.update(dt);
    if (this.entryStreaks) InstancedSprites.prototype.update.call(this.entryStreaks, dt);
  }

  dispose() {
    if (this.collider) this.collider.dispose();
    if (this.bolts) this.bolts.dispose();
    if (this.burst) this.burst.dispose();
    if (this.entryStreaks) this.entryStreaks.dispose();
    if (this.wave1) this.wave1.dispose();
    if (this.wave2) this.wave2.dispose();
    if (this.escort) this.escort.dispose();
    if (this.drillTurrets) this.drillTurrets.dispose();
  }
}
