// millring_actors.js — Layer 3 (actors) for `millring`.
// Owns ring spin/collision/gravity physics, ore slugs, drives/pads/hatches, core/shutter,
// and preallocated hostiles (turrets, flak pods, swarm groups, bolts, burst).
// Never knows phases or radio lines; never calls ctx.say. Zero per-frame allocations.

import { Collider } from '../stage_collide.js';
import { BoltPool, SwarmGroup, Turret, GunPod } from '../stage_foes.js';
import { Burst } from '../stage_fx.js';
import { plumeGeometry, makePlumeMaterial } from '../stage_plume.js';   // [2026-12-17] G47 S6
import { CONFIG, TIER } from './millring_config.js';

const RING = CONFIG.ring;
const DRV = CONFIG.drives;
const RAIL = CONFIG.rail;
const PHYS = CONFIG.physics;
const SLUG = CONFIG.slug;
const COMBAT = CONFIG.combat;
const COL = CONFIG.colors;
const PLAYER_R = CONFIG.player.radius;

function wrapAngle(a) {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

export class MillringActors {
  constructor(THREE, plant, belt, opts = {}) {
    this.THREE = THREE;
    this.plant = plant;
    this.belt = belt;
    this.pc = opts.pc != null ? !!opts.pc : true;
    this.tier = this.pc ? TIER.pc : TIER.phone;
    this.base = opts.base || new THREE.Vector3();
    this._explode = opts.explode || null;
    this._shake = opts.shake || null;
    this._hitPlayer = opts.hitPlayer || null;

    // Readable simulation state
    this.theta = 0;
    this.omega = RING.omega0;
    this.omegaTarget = RING.omega0;
    this.standing = false;
    this.drivesDestroyed = 0;
    this.coreDestroyed = false;
    this.shutterOpening = false;
    this.turretsAwake = false;
    this.flakAwake = false;
    this.rho = 0;
    this._bumpCd = 0;

    // Preallocated state outputs (actors talk upward through state, zero alloc)
    this.padState = { activePadHold: -1, startedHold: false, openedHatch: false };
    this.slugState = { warnNear: false, closeHit: false };
    this.beamState = { broken: 0, coreHit: false, drivesDestroyedCount: 0, bigRockSplit: false };

    // Collider & shared burst particles
    this.collider = new Collider(THREE);
    this._colHandles = plant.colliderShapes(this.collider);
    this.burst = new Burst(THREE, { pc: this.pc, max: this.tier.burstMax });
    this.burst.gravity = COMBAT.burstGravity;
    this.burst.drag = COMBAT.burstDrag;

    // Fixed slug & streak pool
    this._slugTimer = 0;
    this._slugs = [];
    for (let i = 0; i < SLUG.poolSize; i++) {
      this._slugs.push({ active: false, z: RAIL.z1, warnedClose: false });
    }
    const sb = SLUG.boxSize;
    this._slugGeo = new THREE.BoxGeometry(sb[0], sb[1], sb[2]);
    this._slugMat = new THREE.MeshBasicMaterial({ color: COL.slug, fog: false });
    this._slugMesh = new THREE.InstancedMesh(this._slugGeo, this._slugMat, SLUG.poolSize);
    this._slugMesh.count = 0;
    this._slugMesh.frustumCulled = false;

    // [2026-12-17] G47 S6（G46 M1・M2）：塊の後ろの尾を、半透明の箱から「塊の側が明るく後ろへ細く消える」光の板へ（長さは前と同じ）
    const ss = SLUG.streakSize;
    this._streakGeo = plumeGeometry(THREE, ss[2]);
    this._streakMat = makePlumeMaterial(THREE, { color: COL.streak, k: 1.25, width: ss[0] * 3.6, phone: !this.pc });
    this._streakMesh = new THREE.InstancedMesh(this._streakGeo, this._streakMat, SLUG.poolSize);
    this._streakMesh.count = 0;
    this._streakMesh.frustumCulled = false;

    // Preallocated hostiles
    this._bolts = new BoltPool(THREE, { pc: this.pc, max: this.tier.boltMax });
    this._turrets = null;
    this._flakPods = null;
    this._swarms = [];
    this._foes = [];
    this._rinFoes = [];
    const maxRocks = belt && belt.rocks ? belt.rocks.maxRocks : CONFIG.belt.defaultMaxRocks;
    this._rockHitAcc = new Float32Array(maxRocks);

    // Preallocated scratch objects (zero per-frame alloc)
    this.q = new THREE.Vector3();
    this._invRing = new THREE.Matrix4();
    this._ringQuat = new THREE.Quaternion();
    this._axisZ = new THREE.Vector3(0, 0, 1);
    this._radialOut = new THREE.Vector3();
    this._tangent = new THREE.Vector3();
    this._floorPoint = new THREE.Vector3();
    this._floorNormal = new THREE.Vector3();
    this._floorVel = new THREE.Vector3();
    this._relVel = new THREE.Vector3();
    this._pushOut = new THREE.Vector3();
    this._pushOut2 = new THREE.Vector3();
    this._rockPush = new THREE.Vector3();
    this._nearestOut = { point: new THREE.Vector3(), normal: new THREE.Vector3(), vel: new THREE.Vector3(), dist: Infinity };
    this._rayOut = { normal: new THREE.Vector3(), point: new THREE.Vector3() };
    this._rockRayOut = { index: -1, normal: new THREE.Vector3(), point: new THREE.Vector3() };
    this._tmpA = new THREE.Vector3();
    this._tmpB = new THREE.Vector3();
    this._m4 = new THREE.Matrix4();
    this._idQuat = new THREE.Quaternion();
    this._oneScl = new THREE.Vector3(1, 1, 1);
    const sd = CONFIG.dest.sunDir;
    this._sunDir = new THREE.Vector3(sd[0], sd[1], sd[2]).normalize();
    this._localCam = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };
    this._slugHitPos = new THREE.Vector3();

    this._onFoeHitPlayerBound = (_dmg, pos, kind) => {
      if (this._hitPlayer) this._hitPlayer(0, pos, kind);
    };

    this._initFoes();
  }

  get foes() { return this._foes; }
  get rinFoes() { return this._rinFoes; }
  get slugPoolSize() { return this._slugs.length; }
  get activeSlugCount() {
    let n = 0;
    for (let i = 0; i < SLUG.poolSize; i++) if (this._slugs[i].active) n++;
    return n;
  }

  _initFoes() {
    const T = this.THREE;
    const base = this.base;

    const tPos = [];
    for (let i = 0; i < this.plant.turretAnchors.length; i++) {
      const a = this.plant.turretAnchors[i].posRing;
      tPos.push([a.x, a.y, a.z]);
    }
    this._turrets = new Turret(T, { positions: tPos, base, pc: this.pc });
    for (let i = 0; i < this._turrets.units.length; i++) {
      const u = this._turrets.units[i];
      u.hp = COMBAT.turretHp;
      u.maxHp = COMBAT.turretHp;
      u.rin = false;
    }

    const fPos = [];
    for (let i = 0; i < this.plant.flakAnchors.length; i++) {
      const a = this.plant.flakAnchors[i];
      fPos.push([a.x, a.y, a.z]);
    }
    this._flakPods = new GunPod(T, { positions: fPos, base, pc: this.pc });
    for (let i = 0; i < this._flakPods.units.length; i++) {
      const u = this._flakPods.units[i];
      u.hp = COMBAT.flakHp;
      u.maxHp = COMBAT.flakHp;
      u.rin = false;
      u.kind = 'flakpod';
    }

    const swCfg = COMBAT.swarms;
    const w1Center = this._pickBigRockPos(0, swCfg.wave1Fallback);
    const w2Center = this._pickBigRockPos(1, swCfg.wave2Fallback);
    const hc = swCfg.hubCenter;
    const hubCenter = new T.Vector3(hc[0], hc[1], hc[2]);

    const w1 = new SwarmGroup(T, { count: swCfg.wave1Count, center: w1Center, spread: swCfg.wave1Spread, base, pc: this.pc });
    const w2 = new SwarmGroup(T, { count: swCfg.wave2Count, center: w2Center, spread: swCfg.wave2Spread, base, pc: this.pc });
    const wHub = new SwarmGroup(T, { count: swCfg.hubCount, center: hubCenter, spread: swCfg.hubSpread, base, pc: this.pc });

    this.setSwarmActive(w1, false);
    this.setSwarmActive(w2, false);
    this.setSwarmActive(wHub, false);
    this._swarms.push(w1, w2, wHub);

    this._foes.length = 0;
    for (let i = 0; i < this._turrets.units.length; i++) this._foes.push(this._turrets.units[i]);
    for (let i = 0; i < this._flakPods.units.length; i++) this._foes.push(this._flakPods.units[i]);
    for (let g = 0; g < this._swarms.length; g++) {
      const units = this._swarms[g].units;
      for (let i = 0; i < units.length; i++) this._foes.push(units[i]);
    }
  }

  _pickBigRockPos(rank, fallback) {
    const T = this.THREE;
    if (this.belt && this.belt.placements && this.belt.placements.length > 0) {
      let seen = 0;
      for (let i = 0; i < this.belt.placements.length; i++) {
        const rec = this.belt.placements[i];
        if (!rec.big) continue;
        if (seen === rank) {
          return new T.Vector3(rec.pos[0], rec.pos[1] + rec.radius + COMBAT.swarms.rockYOffset, rec.pos[2]);
        }
        seen++;
      }
    }
    return new T.Vector3(fallback[0], fallback[1], fallback[2]);
  }

  attachTo(hostGroup) {
    if (!hostGroup) return;
    hostGroup.add(
      this.burst.mesh,
      this._slugMesh,
      this._streakMesh,
      this._bolts.mesh,
      this._turrets.group,
      this._flakPods.group,
      this._swarms[0].group,
      this._swarms[1].group,
      this._swarms[2].group,
    );
  }

  initFrame() {
    this.plant.ringFrame.rotation.z = this.theta;
    this.plant.ringFrame.updateMatrixWorld(true);
    this.collider.update(CONFIG.dest.fixedDt);
    this.syncFoePositions();
  }

  setSwarmActive(swOrIdx, active) {
    const sw = typeof swOrIdx === 'number' ? this._swarms[swOrIdx] : swOrIdx;
    if (!sw) return;
    for (let i = 0; i < sw.units.length; i++) {
      const u = sw.units[i];
      u.alive = active;
      u.hp = active ? u.maxHp : 0;
      u.vel.set(0, 0, 0);
    }
    sw._syncMatrices();
  }

  swarmAliveCount(idx) {
    const sw = this._swarms[idx];
    return sw ? sw.aliveCount : 0;
  }

  setTurretsAwake(v) { this.turretsAwake = !!v; }
  setFlakAwake(v) { this.flakAwake = !!v; }
  openCoreShutter() { this.shutterOpening = true; }

  updateCoreShutter(dt) {
    if (this.shutterOpening && this.plant.shutter.open < 1) {
      this.plant.shutter.setOpen(this.plant.shutter.open + dt / RAIL.shutterOpenDuration);
    }
  }

  destroyCore() {
    this.coreDestroyed = true;
    if (this._colHandles && this._colHandles.core) this._colHandles.core.setEnabled(false);
    this.plant.core.visible = false;
  }

  stopSpinImmediate() {
    this.omega = 0;
    this.omegaTarget = 0;
  }

  resetForPhase(p) {
    if (p >= CONFIG.phases.lastPoweredPhase) {
      this.omega = 0;
      this.omegaTarget = 0;
      this.drivesDestroyed = DRV.count;
      for (let i = 0; i < DRV.count; i++) {
        this.plant.drives[i].hatch.setOpen(1);
        this.plant.setDriveDestroyed(i);
      }
    } else {
      this.omega = RING.omega0;
      this.omegaTarget = RING.omega0;
      this.drivesDestroyed = 0;
      for (let i = 0; i < DRV.count; i++) {
        const d = this.plant.drives[i];
        d.destroyed = false;
        d.hp = d.maxHp;
        d.holdTime = 0;
        d.opening = false;
        d.hatch.setOpen(0);
      }
    }

    if (p === CONFIG.phases.maxPhase) {
      this.plant.shutter.setOpen(1);
      this.coreDestroyed = true;
      this.plant.core.visible = false;
      if (this._colHandles && this._colHandles.core) this._colHandles.core.setEnabled(false);
    } else {
      this.plant.shutter.setOpen(0);
      this.coreDestroyed = false;
      this.plant.core.visible = true;
      if (this._colHandles && this._colHandles.core) this._colHandles.core.setEnabled(true);
    }

    this.plant.ringFrame.rotation.z = this.theta;
    this.plant.ringFrame.updateMatrixWorld(true);
    this.collider.update(CONFIG.dest.fixedDt);
  }

  // 5a: Ring rotation & collider update
  stepSpin(dt) {
    if (this._bumpCd > 0) this._bumpCd -= dt;
    this.theta += this.omega * dt;
    this.plant.ringFrame.rotation.z = this.theta;
    this.plant.ringFrame.updateMatrixWorld(true);
    this.collider.update(dt);
  }

  // 5b: Player position in ring frame
  updatePlayerRingFrame(pLocal) {
    this._invRing.copy(this.plant.ringFrame.matrixWorld).invert();
    this.q.copy(pLocal).applyMatrix4(this._invRing);
    this.rho = Math.hypot(this.q.x, this.q.y);
  }

  // 5c: Collision push-out
  resolveCollision(pLocal, pl, isMS, cb) {
    if (this.collider.push(pLocal, PLAYER_R, this._pushOut)) {
      const depth = this._pushOut.length();
      if (cb && cb.push) {
        cb.push(
          this._pushOut.x * PHYS.pushAccelScale,
          this._pushOut.y * PHYS.pushAccelScale,
          this._pushOut.z * PHYS.pushAccelScale,
        );
      }
      if (!isMS && pl && pl.pos) {
        pl.pos.add(this._pushOut);
        pLocal.add(this._pushOut);
        for (let k = 0; k < PHYS.cruiseExtraPushPasses && this.collider.push(pLocal, PLAYER_R, this._pushOut2); k++) {
          pl.pos.add(this._pushOut2);
          pLocal.add(this._pushOut2);
        }
        this.q.copy(pLocal).applyMatrix4(this._invRing);
        this.rho = Math.hypot(this.q.x, this.q.y);
      }
      if (depth > PHYS.bumpDepthThreshold && this._bumpCd <= 0) {
        this._bumpCd = PHYS.bumpCooldown;
        if (cb && cb.hitPlayer) cb.hitPlayer(0, pLocal, 'bump');
      }
    }

    if (this.belt && this.belt.rocks && this.belt.rocks.push(pLocal, PLAYER_R, this._rockPush)) {
      if (cb && cb.push) {
        cb.push(
          this._rockPush.x * PHYS.pushAccelScale,
          this._rockPush.y * PHYS.pushAccelScale,
          this._rockPush.z * PHYS.pushAccelScale,
        );
      }
    }
  }

  // 5d: Spin gravity, standing (surface), co-rotation assist
  updateSpinPhysics(pLocal, pVel, pl, isMS, cb) {
    const rho = this.rho;
    const q = this.q;

    this._ringQuat.setFromAxisAngle(this._axisZ, this.theta);
    const invRho = rho > PHYS.rhoEps ? 1 / rho : 0;
    const rqx = rho > PHYS.rhoEps ? q.x * invRho : 1;
    const rqy = rho > PHYS.rhoEps ? q.y * invRho : 0;

    this._radialOut.set(rqx, rqy, 0).applyQuaternion(this._ringQuat);
    this._tangent.set(-rqy, rqx, 0).applyQuaternion(this._ringQuat);
    this._floorPoint.set(rqx * RING.rIn, rqy * RING.rIn, q.z).applyMatrix4(this.plant.ringFrame.matrixWorld);
    this._floorNormal.copy(this._radialOut).negate();
    const velR = rho < RING.rIn ? rho : RING.rIn;
    this._floorVel.copy(this._tangent).multiplyScalar(this.omega * velR);

    const inInnerZone = rho > RING.rIn - PHYS.innerZoneMargin && Math.abs(q.z) < RING.halfZ;
    const wantsLeave = !!(pl && (pl.jump || pl.boosting));

    if (isMS) {
      if (inInnerZone && this.omega > 0) {
        const g = this.omega * this.omega * rho;
        if (cb && cb.push) cb.push(this._radialOut.x * g, this._radialOut.y * g, this._radialOut.z * g);
      }

      let canStand = false;
      if (!wantsLeave && Math.abs(q.z) < RING.halfZ) {
        if (inInnerZone && rho > RING.rIn - (PLAYER_R + PHYS.standMargin)) {
          this._relVel.copy(pVel).sub(this._floorVel);
          if (this._relVel.length() < PHYS.standRelVelMax) {
            canStand = true;
            if (cb && cb.surface) cb.surface(this._floorPoint, this._floorNormal, this._floorVel);
          }
        } else if (rho > RING.rIn - PHYS.elevatedStandMargin && this.collider.nearest(pLocal, PLAYER_R + PHYS.standMargin, this._nearestOut)) {
          if (this._nearestOut.normal.dot(this._floorNormal) > PHYS.elevatedNormalDotMin) {
            this._relVel.copy(pVel).sub(this._nearestOut.vel);
            if (this._relVel.length() < PHYS.standRelVelMax) {
              canStand = true;
              if (cb && cb.surface) cb.surface(this._nearestOut.point, this._nearestOut.normal, this._nearestOut.vel);
            }
          }
        }
      }

      if (canStand) {
        this.standing = true;
      } else if (this.standing && (wantsLeave || rho < RING.rIn - PHYS.leaveMargin)) {
        this.standing = false;
        if (cb && cb.surface) cb.surface(null);
      } else if (!canStand && this.standing && !inInnerZone) {
        this.standing = false;
        if (cb && cb.surface) cb.surface(null);
      }
    } else {
      if (this.standing) {
        this.standing = false;
        if (cb && cb.surface) cb.surface(null);
      }
      if (this.omega > 0 && rho > RING.rIn - PHYS.corotMargin && Math.abs(q.z) < RING.halfZ + PHYS.corotZPad) {
        const vTang = pVel.dot(this._tangent);
        const aTang = (this.omega * rho - vTang) * PHYS.corotGain;
        if (cb && cb.push) cb.push(this._tangent.x * aTang, this._tangent.y * aTang, this._tangent.z * aTang);
      }
    }
  }

  _spawnSlug() {
    for (let i = 0; i < SLUG.poolSize; i++) {
      const s = this._slugs[i];
      if (!s.active) {
        s.active = true;
        s.z = RAIL.z1;
        s.warnedClose = false;
        return;
      }
    }
  }

  // 5e: Ore slugs hazard
  updateSlugs(dt, pLocal, powered, cb) {
    this.slugState.warnNear = false;
    this.slugState.closeHit = false;

    if (powered) {
      this._slugTimer += dt;
      while (this._slugTimer >= SLUG.interval - SLUG.intervalEps) {
        this._slugTimer -= SLUG.interval;
        this._spawnSlug();
      }
    }

    const pRad2 = pLocal.x * pLocal.x + pLocal.y * pLocal.y;
    const warnR = SLUG.warnRadius;
    if (powered && pRad2 < warnR * warnR && pLocal.z > RAIL.z1) {
      this.slugState.warnNear = true;
    }

    const closeR = SLUG.closeRadius;
    const closeR2 = closeR * closeR;
    let drawn = 0;
    for (let i = 0; i < SLUG.poolSize; i++) {
      const s = this._slugs[i];
      if (!s.active) continue;
      const prevZ = s.z;
      s.z += SLUG.speed * dt;

      if (!s.warnedClose && pRad2 < closeR2 && ((prevZ <= pLocal.z && s.z >= pLocal.z) || Math.abs(s.z - pLocal.z) < closeR)) {
        s.warnedClose = true;
        this._slugHitPos.set(0, 0, pLocal.z);
        if (cb && cb.hitPlayer) cb.hitPlayer(0, this._slugHitPos, 'slug');
        this.slugState.closeHit = true;
      }

      if (s.z > SLUG.maxZ) {
        s.active = false;
        continue;
      }

      this._tmpA.set(0, 0, s.z);
      this._m4.compose(this._tmpA, this._idQuat, this._oneScl);
      this._slugMesh.setMatrixAt(drawn, this._m4);

      this._tmpA.set(0, 0, s.z - SLUG.streakOffsetZ);
      this._m4.compose(this._tmpA, this._idQuat, this._oneScl);
      this._streakMesh.setMatrixAt(drawn, this._m4);
      drawn++;
    }

    this._slugMesh.count = drawn;
    this._streakMesh.count = drawn;
    if (drawn > 0) {
      this._slugMesh.instanceMatrix.needsUpdate = true;
      this._streakMesh.instanceMatrix.needsUpdate = true;
    }
  }

  // Pad hold & hatch opening gimmick
  updatePadsAndHatches(dt, isMS) {
    const st = this.padState;
    st.activePadHold = -1;
    st.startedHold = false;
    st.openedHatch = false;

    const pAngle = Math.atan2(this.q.y, this.q.x);
    for (let i = 0; i < DRV.count; i++) {
      const d = this.plant.drives[i];
      if (d.destroyed) continue;
      if (d.opening && d.open < 1) {
        d.hatch.setOpen(d.open + dt / DRV.hatchOpenDuration);
      }
      if (!d.opening && d.open < 1) {
        const arcDist = Math.abs(wrapAngle(pAngle - d.pad.angle)) * RING.rIn;
        const onPad = isMS && this.standing &&
          this.rho > RING.rIn - DRV.padMaxRadialMargin &&
          Math.abs(this.q.z) <= d.pad.halfSize + PLAYER_R &&
          arcDist <= d.pad.halfSize + PLAYER_R;
        if (onPad) {
          st.activePadHold = i;
          if (d.holdTime === 0) st.startedHold = true;
          d.holdTime += dt;
          if (d.holdTime >= DRV.padHoldDuration) {
            d.opening = true;
            st.openedHatch = true;
          }
        } else {
          d.holdTime = 0;
        }
      }
    }
  }

  destroyDrive(driveIdx) {
    const d = this.plant.drives[driveIdx];
    if (!d || d.destroyed) return false;
    this.plant.setDriveDestroyed(driveIdx);
    this.drivesDestroyed++;
    this.omegaTarget = Math.max(0, (RING.omega0 * (DRV.count - this.drivesDestroyed)) / DRV.count);

    this._tmpA.copy(d.posRing).applyMatrix4(this.plant.ringFrame.matrixWorld);
    this.burst.emit(this._tmpA, 'fire', this.tier.driveBurstCount, COMBAT.driveBurstScale);
    if (this._explode) this._explode(this._tmpA, COMBAT.explodeDriveSize, COL.explodeDrive);
    if (this._shake) this._shake(COMBAT.shakeDrive);
    return true;
  }

  // 5g: Omega easing
  easeOmega(dt) {
    this.omega += (this.omegaTarget - this.omega) * (1 - Math.exp(-dt / RING.omegaEaseTau));
    if (this.omegaTarget === 0 && this.omega < RING.omegaSnapEps) {
      this.omega = 0;
    }
  }

  syncFoePositions() {
    const m = this.plant.ringFrame.matrixWorld;
    const tAnchors = this.plant.turretAnchors;
    const tUnits = this._turrets.units;
    for (let i = 0; i < tUnits.length; i++) {
      const u = tUnits[i];
      u.localPos.copy(tAnchors[i].posRing).applyMatrix4(m);
      u.pos.copy(u.localPos).add(this.base);
    }
    this._turrets._syncMatrices();

    const fAnchors = this.plant.flakAnchors;
    const fUnits = this._flakPods.units;
    for (let i = 0; i < fUnits.length; i++) {
      const u = fUnits[i];
      u.localPos.copy(fAnchors[i]).applyMatrix4(m);
      u.pos.copy(u.localPos).add(this.base);
    }
    this._flakPods._syncMatrices();
  }

  updateFoesAndBelt(dt, pLocal, pVel, cam) {
    this.syncFoePositions();
    const noFailHit = this._onFoeHitPlayerBound;

    if (this.turretsAwake) this._turrets.update(dt, pLocal, pVel, this._bolts, null);
    if (this.flakAwake) this._flakPods.update(dt, pLocal, pVel, this._bolts, null);
    for (let g = 0; g < this._swarms.length; g++) {
      if (this._swarms[g].aliveCount > 0) this._swarms[g].update(dt, pLocal, noFailHit);
    }
    this._bolts.update(dt, pLocal, null, noFailHit);

    if (cam && cam.position && cam.quaternion) {
      this._localCam.position.copy(cam.position).sub(this.base);
      this._localCam.quaternion.copy(cam.quaternion);
    } else {
      this._localCam.position.copy(pLocal);
      this._localCam.quaternion.identity();
    }

    if (this.belt) {
      if (this.belt.rocks) this.belt.rocks.update(dt, this._localCam.position);
      if (this.belt.dust) this.belt.dust.update(dt, this._localCam, this._sunDir);
    }
    this.burst.update(dt);
  }

  refreshRinFoes(allowRin) {
    this._rinFoes.length = 0;
    if (!allowRin) return;
    const rIn2 = RING.rIn * RING.rIn;
    const zLimit = RING.halfZ + COMBAT.rinRingZPad;
    for (let g = 0; g < this._swarms.length; g++) {
      const units = this._swarms[g].units;
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        if (!u.alive) continue;
        const rho2 = u.localPos.x * u.localPos.x + u.localPos.y * u.localPos.y;
        if (rho2 > rIn2 || Math.abs(u.localPos.z) > zLimit) {
          this._rinFoes.push(u);
        }
      }
    }
  }

  nearestLivingDrive(pLocal) {
    let best = null;
    let bestD2 = Infinity;
    for (let i = 0; i < DRV.count; i++) {
      const d = this.plant.drives[i];
      if (d.destroyed) continue;
      this._tmpB.copy(d.posRing).applyMatrix4(this.plant.ringFrame.matrixWorld);
      const d2 = this._tmpB.distanceToSquared(pLocal);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = d;
      }
    }
    return best;
  }

  findLivingTurretNear(pos, maxR) {
    const r2 = maxR * maxR;
    for (let i = 0; i < this._turrets.units.length; i++) {
      const u = this._turrets.units[i];
      if (u.alive && u.localPos.distanceToSquared(pos) <= r2) return u;
    }
    return null;
  }

  selectRinRock(pLocal, out) {
    let found = false;
    let bestScore = Infinity;
    const wCfg = CONFIG.wingmen;
    if (this.belt && this.belt.placements) {
      const list = this.belt.placements;
      for (let i = 0; i < list.length; i++) {
        const rec = list[i];
        if (!rec.big) continue;
        const d = Math.hypot(rec.pos[0] - pLocal.x, rec.pos[1] - pLocal.y, rec.pos[2] - pLocal.z);
        const score = Math.abs(d - wCfg.rinTargetDist);
        if (score < bestScore) {
          bestScore = score;
          out.set(rec.pos[0], rec.pos[1] + rec.radius + wCfg.rinRockYOffset, rec.pos[2]);
          found = true;
        }
      }
    }
    if (!found) {
      const fb = wCfg.rinFallbackOffset;
      out.set(pLocal.x + fb[0], pLocal.y + fb[1], pLocal.z + fb[2]);
    }
  }

  kill(t) {
    if (!t || !t.alive) return false;
    let killed = false;
    if (t.kind === 'turret') {
      killed = this._turrets.kill(t);
    } else if (t.kind === 'flakpod') {
      killed = this._flakPods.kill(t);
    } else if (t.kind === 'swarm') {
      for (let g = 0; g < this._swarms.length; g++) {
        if (this._swarms[g].units.indexOf(t) >= 0) {
          killed = this._swarms[g].kill(t);
          break;
        }
      }
    }
    if (killed) {
      this.burst.emit(t.localPos, 'fire', this.tier.killBurstCount, COMBAT.killBurstScale);
      if (this._explode) this._explode(t.localPos, COMBAT.explodeFoeSize);
    }
    return killed;
  }

  beam(P, D, L, R, thin, allowCoreHit) {
    const bs = this.beamState;
    bs.broken = 0;
    bs.coreHit = false;
    bs.drivesDestroyedCount = 0;
    bs.bigRockSplit = false;

    const beamR = R || (thin ? COMBAT.beamRadiusThin : COMBAT.beamRadiusThick);
    const clipL = this.collider.ray(P, D, L, this._rayOut);

    // 2. Open driver core (thick only)
    if (!this.coreDestroyed && allowCoreHit) {
      this._tmpA.set(0, 0, RAIL.coreZ).applyMatrix4(this.plant.ringFrame.matrixWorld);
      const dx = this._tmpA.x - P.x, dy = this._tmpA.y - P.y, dz = this._tmpA.z - P.z;
      const s = dx * D.x + dy * D.y + dz * D.z;
      if (s >= 0 && s <= clipL + RAIL.coreRayClipPad) {
        const px = P.x + D.x * s - this._tmpA.x;
        const py = P.y + D.y * s - this._tmpA.y;
        const pz = P.z + D.z * s - this._tmpA.z;
        const rr = RAIL.coreHitRadius + beamR;
        if (px * px + py * py + pz * pz <= rr * rr) {
          if (this.plant.shutter.open >= DRV.openThreshold && !thin) {
            this.burst.emit(this._tmpA, 'fire', this.tier.coreBurstCount, COMBAT.coreBurstScale);
            if (this._explode) this._explode(this._tmpA, COMBAT.explodeCoreSize, COL.explodeCore);
            if (this._shake) this._shake(COMBAT.shakeCore);
            bs.coreHit = true;
            bs.broken++;
          } else {
            this.burst.emit(this._tmpA, 'shards', this.tier.coreShardCount, COMBAT.coreShardScale);
          }
        }
      }
    }

    // 3. Drives with open hatch
    const driveDmg = thin ? COMBAT.driveDmgThin : COMBAT.driveDmgThick;
    for (let i = 0; i < DRV.count; i++) {
      const d = this.plant.drives[i];
      if (d.destroyed || d.open < DRV.openThreshold) continue;
      this._tmpA.copy(d.posRing).applyMatrix4(this.plant.ringFrame.matrixWorld);
      const dx = this._tmpA.x - P.x, dy = this._tmpA.y - P.y, dz = this._tmpA.z - P.z;
      const s = dx * D.x + dy * D.y + dz * D.z;
      if (s < 0 || s > clipL + DRV.rayClipPad) continue;
      const px = P.x + D.x * s - this._tmpA.x;
      const py = P.y + D.y * s - this._tmpA.y;
      const pz = P.z + D.z * s - this._tmpA.z;
      const rr = DRV.hitRadius + beamR;
      if (px * px + py * py + pz * pz <= rr * rr) {
        d.hp -= driveDmg;
        this.burst.emit(this._tmpA, 'fire', this.tier.driveHitBurstCount, COMBAT.driveHitBurstScale);
        if (d.hp <= 0 && this.destroyDrive(i)) {
          bs.drivesDestroyedCount++;
          bs.broken++;
        }
      }
    }

    // 4. Turrets
    const foeDmg = thin ? COMBAT.foeDmgThin : COMBAT.foeDmgThick;
    for (let i = 0; i < this._turrets.units.length; i++) {
      const u = this._turrets.units[i];
      if (!u.alive) continue;
      const dx = u.localPos.x - P.x, dy = u.localPos.y - P.y, dz = u.localPos.z - P.z;
      const s = dx * D.x + dy * D.y + dz * D.z;
      if (s < 0 || s > clipL + u.r) continue;
      const px = P.x + D.x * s - u.localPos.x;
      const py = P.y + D.y * s - u.localPos.y;
      const pz = P.z + D.z * s - u.localPos.z;
      const rr = u.r + beamR;
      if (px * px + py * py + pz * pz <= rr * rr) {
        u.hp -= foeDmg;
        if (u.hp <= 0 && this.kill(u)) bs.broken++;
      }
    }

    // 5. Flak pods
    for (let i = 0; i < this._flakPods.units.length; i++) {
      const u = this._flakPods.units[i];
      if (!u.alive) continue;
      const dx = u.localPos.x - P.x, dy = u.localPos.y - P.y, dz = u.localPos.z - P.z;
      const s = dx * D.x + dy * D.y + dz * D.z;
      if (s < 0 || s > clipL + u.r) continue;
      const px = P.x + D.x * s - u.localPos.x;
      const py = P.y + D.y * s - u.localPos.y;
      const pz = P.z + D.z * s - u.localPos.z;
      const rr = u.r + beamR;
      if (px * px + py * py + pz * pz <= rr * rr) {
        u.hp -= foeDmg;
        if (u.hp <= 0 && this.kill(u)) bs.broken++;
      }
    }

    // 6. Swarm drones
    for (let g = 0; g < this._swarms.length; g++) {
      const units = this._swarms[g].units;
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        if (!u.alive) continue;
        const dx = u.localPos.x - P.x, dy = u.localPos.y - P.y, dz = u.localPos.z - P.z;
        const s = dx * D.x + dy * D.y + dz * D.z;
        if (s < 0 || s > clipL) continue;
        const px = P.x + D.x * s - u.localPos.x;
        const py = P.y + D.y * s - u.localPos.y;
        const pz = P.z + D.z * s - u.localPos.z;
        const rr = u.r + beamR;
        if (px * px + py * py + pz * pz <= rr * rr) {
          if (this.kill(u)) bs.broken++;
        }
      }
    }

    // 7. Rocks
    if (this.belt && this.belt.rocks) {
      this._rockRayOut.index = -1;
      const rDist = this.belt.rocks.ray(P, D, clipL, this._rockRayOut);
      if (rDist < clipL && this._rockRayOut.index >= 0) {
        const idx = this._rockRayOut.index;
        const rec = this.belt.rocks._rocks[idx];
        if (rec && rec.alive) {
          const isBig = rec.radius >= COMBAT.bigRockThreshold;
          if (!thin) {
            if (this.belt.rocks.breakAt(idx, COMBAT.bigRockBreakScale) > 0) {
              bs.broken++;
              if (isBig) bs.bigRockSplit = true;
            }
          } else if (!isBig) {
            this._rockHitAcc[idx] += COMBAT.smallRockHitStep;
            if (this._rockHitAcc[idx] >= COMBAT.smallRockBreakThreshold) {
              if (this.belt.rocks.breakAt(idx, COMBAT.smallRockBreakScale) > 0) bs.broken++;
            }
          } else {
            this.burst.emit(this._rockRayOut.point, 'dust', COMBAT.rockDustCount, COMBAT.rockDustScale);
          }
        }
      }
    }

    return bs.broken;
  }

  dispose() {
    this.collider.dispose();
    this.burst.dispose();
    this._bolts.dispose();
    this._turrets.dispose();
    this._flakPods.dispose();
    for (let g = 0; g < this._swarms.length; g++) this._swarms[g].dispose();
    this._slugGeo.dispose();
    this._slugMat.dispose();
    this._streakGeo.dispose();
    this._streakMat.dispose();
  }
}
