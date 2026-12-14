// millring_game.js — MillringGame gameplay controller (G19).
// Follows 75_stage_millring_design.md §4–§9 and 60_stage_common.md §6.
// Strict zero per-frame allocations inside update(dt).

import { Collider } from '../stage_collide.js';
import { Outline } from '../stage_outline.js';
import { BoltPool, SwarmGroup, Turret, GunPod } from '../stage_foes.js';
import { Burst } from '../stage_fx.js';
import {
  R_IN,
  HALF_Z,
  OMEGA0,
  SPOKE_ANGLES,
  RAIL_Z0,
  RAIL_Z1,
  COIL_COUNT,
  COIL_STEP,
  CORE_Z,
} from './millring_plant.js';
import { SPAWN_POS } from './millring_belt.js';

export const PLAYER_R = 6.5; // matches roman/js/main.js
const SLUG_POOL_SIZE = 8;
const SLUG_INTERVAL = 6.0;
const SLUG_SPEED = 1800;
const SLUG_MAX_Z = 9000;
const IDLE_HINT_TIME = 40.0;

function wrapAngle(a) {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

export class MillringGame {
  constructor(ctx, plant, belt) {
    this.ctx = ctx;
    this.THREE = ctx.THREE;
    this.plant = plant;
    this.belt = belt;
    this.pc = ctx.pc != null ? !!ctx.pc : !ctx.phone;

    const T = this.THREE;
    this.base = ctx.base || new T.Vector3();

    // Core simulation state
    this.phaseN = 0;
    this.theta = 0;
    this.omega = OMEGA0;
    this.omegaTarget = OMEGA0;
    this._t = 0;
    this._phaseTime = 0;
    this._progressTime = 0;
    this._done = false;
    this._started = false;

    // Gameplay flags & counters
    this._standing = false;
    this._drivesDestroyed = 0;
    this._coreDestroyed = false;
    this._shutterOpening = false;
    this._stopShakeTimer = 0;
    this._chainTimer = 0;
    this._chainBlown = 0;
    this._plantDark = false;
    this._bumpCd = 0;
    this._haruInSaid = false;
    this._mioScanned = false;
    this._rinKills = 0;
    this._wave1Active = false;
    this._wave2Active = false;
    this._hubWaveActive = false;
    this._wingShotCd = 0;
    this._rinSnipeCd = 0;
    this._seamSparkTimer = 0;

    // Trigger tracking (exact counts per §9)
    this._saidOnce = new Set();
    this._driveDownCount = 0;
    this._idleHintPhase = -1;

    // Collider & outline
    this.collider = new Collider(T);
    this._colHandles = plant.colliderShapes(this.collider);
    this.outline = new Outline(T, { width: 0.8, color: 0x66f0ff });

    // Particles & slug fixed pool (8 slugs + 8 streak trails, 2 draw calls total)
    this._burst = new Burst(T, { pc: this.pc, max: this.pc ? 800 : 220 });
    this._burst.gravity = 0;
    this._burst.drag = 0.6;

    this._slugTimer = 0;
    this._slugs = [];
    for (let i = 0; i < SLUG_POOL_SIZE; i++) {
      this._slugs.push({ active: false, z: RAIL_Z1, warnedClose: false });
    }
    this._slugGeo = new T.BoxGeometry(6, 6, 14);
    this._slugMat = new T.MeshBasicMaterial({ color: 0xFFD9A0, fog: false });
    this._slugMesh = new T.InstancedMesh(this._slugGeo, this._slugMat, SLUG_POOL_SIZE);
    this._slugMesh.count = 0;
    this._slugMesh.frustumCulled = false;

    this._streakGeo = new T.BoxGeometry(2.2, 2.2, 120);
    this._streakMat = new T.MeshBasicMaterial({
      color: 0xFFBC70,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      fog: false,
    });
    this._streakMesh = new T.InstancedMesh(this._streakGeo, this._streakMat, SLUG_POOL_SIZE);
    this._streakMesh.count = 0;
    this._streakMesh.frustumCulled = false;

    // Preallocated foes (zero mid-run allocations)
    this._bolts = new BoltPool(T, { pc: this.pc, max: this.pc ? 180 : 72 });
    this._turrets = null;
    this._flakPods = null;
    this._swarms = [];
    this._foes = [];
    this._rinFoes = [];
    this._rockHitAcc = new Float32Array(belt && belt.rocks ? belt.rocks.maxRocks : 1024);

    // Preallocated scratch vectors, matrices, and quaternions (ZERO new in update)
    this._pLocal = new T.Vector3();
    this._pVel = new T.Vector3();
    this._q = new T.Vector3();
    this._invRing = new T.Matrix4();
    this._ringQuat = new T.Quaternion();
    this._axisZ = new T.Vector3(0, 0, 1);
    this._radialOut = new T.Vector3();
    this._tangent = new T.Vector3();
    this._floorPoint = new T.Vector3();
    this._floorNormal = new T.Vector3();
    this._floorVel = new T.Vector3();
    this._relVel = new T.Vector3();
    this._pushOut = new T.Vector3();
    this._pushOut2 = new T.Vector3();
    this._rockPush = new T.Vector3();
    this._nearestOut = {
      point: new T.Vector3(),
      normal: new T.Vector3(),
      vel: new T.Vector3(),
      dist: Infinity,
    };
    this._rayOut = {
      normal: new T.Vector3(),
      point: new T.Vector3(),
    };
    this._rockRayOut = {
      index: -1,
      normal: new T.Vector3(),
      point: new T.Vector3(),
    };
    this._tmpA = new T.Vector3();
    this._tmpB = new T.Vector3();
    this._tmpC = new T.Vector3();
    this._m4 = new T.Matrix4();
    this._idQuat = new T.Quaternion();
    this._oneScl = new T.Vector3(1, 1, 1);
    this._zeroScl = new T.Vector3(0, 0, 0);
    this._sunDir = new T.Vector3(0.55, 0.42, -0.72).normalize();
    this._localCam = {
      position: new T.Vector3(),
      quaternion: new T.Quaternion(),
    };
    this._markerPos = new T.Vector3();
    this._haruGoal = new T.Vector3();
    this._haruLook = new T.Vector3();
    this._rinGoal = new T.Vector3();
    this._rinLook = new T.Vector3();
    this._slugHitPos = new T.Vector3();
    this._outlineTargets = [
      plant.drives[0].housing,
      plant.drives[1].housing,
      plant.drives[2].housing,
      plant.core,
    ];
    this._turretsAwake = false;
    this._flakAwake = false;
    this._onFoeHitPlayerBound = (_dmg, pos, kind) => {
      if (this.ctx.hitPlayer) this.ctx.hitPlayer(0, pos, kind);
    };

    this._initFoes();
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

  get slugPoolSize() {
    return this._slugs.length;
  }

  get activeSlugCount() {
    let n = 0;
    for (let i = 0; i < SLUG_POOL_SIZE; i++) if (this._slugs[i].active) n++;
    return n;
  }

  _initFoes() {
    const T = this.THREE;
    const base = this.base;

    // 18 Turrets around the 3 drives (hp overridden to 12 per design §2)
    const tPos = [];
    for (let i = 0; i < this.plant.turretAnchors.length; i++) {
      const a = this.plant.turretAnchors[i].posRing;
      tPos.push([a.x, a.y, a.z]);
    }
    this._turrets = new Turret(T, { positions: tPos, base, pc: this.pc });
    for (let i = 0; i < this._turrets.units.length; i++) {
      const u = this._turrets.units[i];
      u.hp = 12;
      u.maxHp = 12;
      u.rin = false;
    }

    // 6 Flak pods inside the rail (hp overridden to 8 per design §7 phase 5)
    const fPos = [];
    for (let i = 0; i < this.plant.flakAnchors.length; i++) {
      const a = this.plant.flakAnchors[i];
      fPos.push([a.x, a.y, a.z]);
    }
    this._flakPods = new GunPod(T, { positions: fPos, base, pc: this.pc });
    for (let i = 0; i < this._flakPods.units.length; i++) {
      const u = this._flakPods.units[i];
      u.hp = 8;
      u.maxHp = 8;
      u.rin = false;
      u.kind = 'flakpod';
    }

    // 3 preallocated SwarmGroups: wave1 (8), wave2 (10), hubWave (8)
    const w1Center = this._pickBigRockPos(0, 1400, 120, 4400);
    const w2Center = this._pickBigRockPos(1, -900, -80, 3400);
    const hubCenter = new T.Vector3(0, 180, 2100);

    const w1 = new SwarmGroup(T, { count: 8, center: w1Center, spread: 90, base, pc: this.pc });
    const w2 = new SwarmGroup(T, { count: 10, center: w2Center, spread: 110, base, pc: this.pc });
    const wHub = new SwarmGroup(T, { count: 8, center: hubCenter, spread: 120, base, pc: this.pc });

    // Start all swarms dormant (alive = false) until activated by phase
    this._setSwarmActive(w1, false);
    this._setSwarmActive(w2, false);
    this._setSwarmActive(wHub, false);
    this._swarms.push(w1, w2, wHub);

    // Build flat foes array once (never reallocated)
    this._foes.length = 0;
    for (let i = 0; i < this._turrets.units.length; i++) this._foes.push(this._turrets.units[i]);
    for (let i = 0; i < this._flakPods.units.length; i++) this._foes.push(this._flakPods.units[i]);
    for (let g = 0; g < this._swarms.length; g++) {
      const units = this._swarms[g].units;
      for (let i = 0; i < units.length; i++) this._foes.push(units[i]);
    }
  }

  _pickBigRockPos(rank, fx, fy, fz) {
    const T = this.THREE;
    if (this.belt && this.belt.placements && this.belt.placements.length > 0) {
      let seen = 0;
      for (let i = 0; i < this.belt.placements.length; i++) {
        const rec = this.belt.placements[i];
        if (!rec.big) continue;
        if (seen === rank) {
          return new T.Vector3(rec.pos[0], rec.pos[1] + rec.radius + 40, rec.pos[2]);
        }
        seen++;
      }
    }
    return new T.Vector3(fx, fy, fz);
  }

  _setSwarmActive(sw, active) {
    for (let i = 0; i < sw.units.length; i++) {
      const u = sw.units[i];
      u.alive = active;
      u.hp = active ? u.maxHp : 0;
      u.vel.set(0, 0, 0);
    }
    sw._syncMatrices();
  }

  _sayOnce(key) {
    if (this._saidOnce.has(key)) return false;
    this._saidOnce.add(key);
    if (this.ctx && typeof this.ctx.say === 'function') this.ctx.say(key);
    return true;
  }

  _sayDriveDown() {
    if (this._driveDownCount >= 3) return false;
    this._driveDownCount++;
    if (this.ctx && typeof this.ctx.say === 'function') this.ctx.say('drive_down');
    return true;
  }

  _noteProgress() {
    this._progressTime = 0;
  }

  start() {
    if (this._started) return;
    this._started = true;

    const hostGroup = this.plant.ringFrame.parent || this.ctx.stageScene || this.ctx.scene;
    if (hostGroup) {
      hostGroup.add(
        this._burst.mesh,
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

    if (this.ctx.space) {
      if (typeof this.ctx.space.tint === 'function') this.ctx.space.tint(0x101824, 0.08);
      if (typeof this.ctx.space.altitude === 'function') this.ctx.space.altitude(900);
    }

    this.plant.ringFrame.rotation.z = this.theta;
    this.plant.ringFrame.updateMatrixWorld(true);
    this.collider.update(1 / 60);
    this._syncTurretPositions();
    this._syncFlakPositions();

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
      this._turretsAwake = true;
      this._sayOnce('inside_ring');
    } else if (n === 4) {
      this.omega = 0;
      this.omegaTarget = 0;
      this._stopShakeTimer = 1.0;
      this.plant.lamps.setMode('emergency', this._t);
      this.plant.rail.setState('bright', this._t);
      this._sayOnce('ring_stop');
      this._sayOnce('rail_seen');
      if (!this._hubWaveActive) {
        this._hubWaveActive = true;
        this._setSwarmActive(this._swarms[2], true);
      }
      if (this.ctx.bar) this.ctx.bar.clear();
    } else if (n === 5) {
      this._flakAwake = true;
      this._sayOnce('rail_enter');
      this.plant.rail.setState('chase', this._t);
      if (this.ctx.bar) this.ctx.bar.clear();
    } else if (n === 6) {
      this._coreDestroyed = true;
      if (this._colHandles && this._colHandles.core) {
        this._colHandles.core.setEnabled(false);
      }
      this.plant.core.visible = false;
      this._chainTimer = 0;
      this._chainBlown = 0;
      if (this.ctx.bar) this.ctx.bar.clear();
    }
  }

  _activateWave1() {
    if (this._wave1Active) return;
    this._wave1Active = true;
    this._setSwarmActive(this._swarms[0], true);
    this._sayOnce('swarm');
  }

  _activateWave2() {
    if (this._wave2Active) return;
    this._wave2Active = true;
    this._setSwarmActive(this._swarms[1], true);
  }

  /**
   * Dev jump(0..6) for ?stagephase=n (Step 7).
   */
  jump(n) {
    const p = clamp(n | 0, 0, 6);
    const pl = this.ctx.player;

    // Reset spin & drives according to target phase
    if (p >= 4) {
      this.omega = 0;
      this.omegaTarget = 0;
      this._drivesDestroyed = 3;
      for (let i = 0; i < 3; i++) {
        this.plant.drives[i].hatch.setOpen(1);
        this.plant.setDriveDestroyed(i);
      }
    } else {
      this.omega = OMEGA0;
      this.omegaTarget = OMEGA0;
      this._drivesDestroyed = 0;
      for (let i = 0; i < 3; i++) {
        const d = this.plant.drives[i];
        d.destroyed = false;
        d.hp = d.maxHp;
        d.holdTime = 0;
        d.opening = false;
        d.hatch.setOpen(0);
      }
    }

    if (p === 6) {
      this.plant.shutter.setOpen(1);
      this._coreDestroyed = true;
      this.plant.core.visible = false;
      if (this._colHandles && this._colHandles.core) this._colHandles.core.setEnabled(false);
    } else {
      this.plant.shutter.setOpen(0);
      this._coreDestroyed = false;
      this.plant.core.visible = true;
      if (this._colHandles && this._colHandles.core) this._colHandles.core.setEnabled(true);
    }

    this.plant.ringFrame.rotation.z = this.theta;
    this.plant.ringFrame.updateMatrixWorld(true);
    this.collider.update(1 / 60);

    if (pl && pl.pos) {
      if (pl.vel) pl.vel.set(0, 0, 0);
      if (p === 0) {
        this._tmpA.set(SPAWN_POS[0], SPAWN_POS[1], SPAWN_POS[2]);
      } else if (p === 1) {
        this._tmpA.set(2000, 200, 6000);
      } else if (p === 2) {
        this._tmpA.set(0, 600, 2200);
      } else if (p === 3) {
        // Standing on pad 1 (drive 0's pad)
        const pad0 = this.plant.drives[0].pad;
        const rStand = R_IN - PLAYER_R;
        this._tmpA.set(Math.cos(pad0.angle) * rStand, Math.sin(pad0.angle) * rStand, 0);
        this._tmpA.applyMatrix4(this.plant.ringFrame.matrixWorld);
        if ('form' in pl) pl.form = 'ms';
      } else if (p === 4) {
        this._tmpA.set(0, 0, 2400);
      } else if (p === 5) {
        this._tmpA.set(0, 0, 1650);
      } else {
        this._tmpA.set(0, 0, 600);
      }
      pl.pos.copy(this._tmpA).add(this.base);
    }

    this._enterPhase(p);
  }

  _syncTurretPositions() {
    const m = this.plant.ringFrame.matrixWorld;
    const anchors = this.plant.turretAnchors;
    const units = this._turrets.units;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      u.localPos.copy(anchors[i].posRing).applyMatrix4(m);
      u.pos.copy(u.localPos).add(this.base);
    }
    this._turrets._syncMatrices();
  }

  _syncFlakPositions() {
    const m = this.plant.ringFrame.matrixWorld;
    const anchors = this.plant.flakAnchors;
    const units = this._flakPods.units;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      u.localPos.copy(anchors[i]).applyMatrix4(m);
      u.pos.copy(u.localPos).add(this.base);
    }
    this._flakPods._syncMatrices();
  }

  _spawnSlug() {
    for (let i = 0; i < SLUG_POOL_SIZE; i++) {
      const s = this._slugs[i];
      if (!s.active) {
        s.active = true;
        s.z = RAIL_Z1;
        s.warnedClose = false;
        return;
      }
    }
  }

  _updateSlugs(dt) {
    // Spawn every 6 s while driver is powered (phases 0..4), none in phase 5+
    if (this.phaseN <= 4) {
      this._slugTimer += dt;
      while (this._slugTimer >= SLUG_INTERVAL - 1e-6) { // [Claude 2026-12-14] float sum of dt
        this._slugTimer -= SLUG_INTERVAL;
        this._spawnSlug();
      }
    }

    const p = this._pLocal;
    const pRad2 = p.x * p.x + p.y * p.y;
    if (this.phaseN <= 4 && pRad2 < 400 * 400 && p.z > RAIL_Z1) {
      this._sayOnce('slug_warn');
    }

    let drawn = 0;
    for (let i = 0; i < SLUG_POOL_SIZE; i++) {
      const s = this._slugs[i];
      if (!s.active) continue;
      const prevZ = s.z;
      s.z += SLUG_SPEED * dt;

      // Pass-by check within 60 m of slug path
      if (!s.warnedClose && pRad2 < 60 * 60 && ((prevZ <= p.z && s.z >= p.z) || Math.abs(s.z - p.z) < 60)) {
        s.warnedClose = true;
        this._slugHitPos.set(0, 0, p.z);
        if (this.ctx.hitPlayer) this.ctx.hitPlayer(0, this._slugHitPos, 'slug');
        this._sayOnce('slug_close');
      }

      if (s.z > SLUG_MAX_Z) {
        s.active = false;
        continue;
      }

      this._tmpA.set(0, 0, s.z);
      this._m4.compose(this._tmpA, this._idQuat, this._oneScl);
      this._slugMesh.setMatrixAt(drawn, this._m4);

      this._tmpA.set(0, 0, s.z - 67);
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

  _destroyDrive(driveIdx) {
    const d = this.plant.drives[driveIdx];
    if (!d || d.destroyed) return;
    this.plant.setDriveDestroyed(driveIdx);
    this._drivesDestroyed++;
    this._noteProgress();

    // Lower omegaTarget by OMEGA0 / 3 per drive (0 after 3rd)
    this.omegaTarget = Math.max(0, (OMEGA0 * (3 - this._drivesDestroyed)) / 3);
    this._sayDriveDown();

    // Visual feedback: sparks & explosion
    this._tmpA.copy(d.posRing).applyMatrix4(this.plant.ringFrame.matrixWorld);
    this._burst.emit(this._tmpA, 'fire', this.pc ? 28 : 12, 1.8);
    if (this.ctx.explode) this.ctx.explode(this._tmpA, 18, 0xffaa44);
    if (this.ctx.shake) this.ctx.shake(0.35);
    this._seamSparkTimer = 2.5;
  }

  _refreshRinFoes() {
    this._rinFoes.length = 0;
    if (this.phaseN < 1 || this.phaseN > 4) return;
    for (let g = 0; g < this._swarms.length; g++) {
      const units = this._swarms[g].units;
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        if (!u.alive) continue;
        // Outside the ring
        const rho2 = u.localPos.x * u.localPos.x + u.localPos.y * u.localPos.y;
        if (rho2 > R_IN * R_IN || Math.abs(u.localPos.z) > HALF_Z + 120) {
          this._rinFoes.push(u);
        }
      }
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
      this._burst.emit(t.localPos, 'fire', this.pc ? 14 : 6, 1.0);
      if (this.ctx.explode) this.ctx.explode(t.localPos, 9);
    }
    return killed;
  }

  /**
   * Step 6: beam(P, D, L, R, thin, hit)
   * Order: collider.ray -> open core (thick only) -> open-hatch drives -> turrets -> flak pods -> swarm -> rocks.
   */
  beam(P, D, L, R, thin, _hit) {
    let broken = 0;
    const beamR = R || (thin ? 8 : 22);

    // 1. Clip beam length against plant collider
    const clipL = this.collider.ray(P, D, L, this._rayOut);

    // 2. Open driver core (thick only -> core_hit)
    if (!this._coreDestroyed && this.phaseN === 5) {
      this._tmpA.set(0, 0, CORE_Z).applyMatrix4(this.plant.ringFrame.matrixWorld);
      const dx = this._tmpA.x - P.x;
      const dy = this._tmpA.y - P.y;
      const dz = this._tmpA.z - P.z;
      const s = dx * D.x + dy * D.y + dz * D.z;
      if (s >= 0 && s <= clipL + 45) {
        const px = P.x + D.x * s - this._tmpA.x;
        const py = P.y + D.y * s - this._tmpA.y;
        const pz = P.z + D.z * s - this._tmpA.z;
        const rr = 25 + beamR;
        if (px * px + py * py + pz * pz <= rr * rr) {
          if (this.plant.shutter.open >= 0.5 && !thin) {
            this._burst.emit(this._tmpA, 'fire', this.pc ? 40 : 16, 2.4);
            if (this.ctx.explode) this.ctx.explode(this._tmpA, 28, 0xffd080);
            if (this.ctx.shake) this.ctx.shake(0.5);
            this._sayOnce('core_hit');
            this._enterPhase(6);
            broken++;
          } else {
            this._burst.emit(this._tmpA, 'shards', this.pc ? 10 : 4, 1.0);
          }
        }
      }
    }

    // 3. Drives with open hatch (any beam, hp 40)
    const driveDmg = thin ? 8 : 20;
    for (let i = 0; i < 3; i++) {
      const d = this.plant.drives[i];
      if (d.destroyed || d.open < 0.5) continue;
      this._tmpA.copy(d.posRing).applyMatrix4(this.plant.ringFrame.matrixWorld);
      const dx = this._tmpA.x - P.x;
      const dy = this._tmpA.y - P.y;
      const dz = this._tmpA.z - P.z;
      const s = dx * D.x + dy * D.y + dz * D.z;
      if (s < 0 || s > clipL + 35) continue;
      const px = P.x + D.x * s - this._tmpA.x;
      const py = P.y + D.y * s - this._tmpA.y;
      const pz = P.z + D.z * s - this._tmpA.z;
      const rr = 24 + beamR;
      if (px * px + py * py + pz * pz <= rr * rr) {
        d.hp -= driveDmg;
        this._burst.emit(this._tmpA, 'fire', this.pc ? 8 : 4, 0.9);
        if (d.hp <= 0) {
          this._destroyDrive(i);
          broken++;
        }
      }
    }

    // 4. Turrets (hp 12)
    const foeDmg = thin ? 6 : 24;
    for (let i = 0; i < this._turrets.units.length; i++) {
      const u = this._turrets.units[i];
      if (!u.alive) continue;
      const dx = u.localPos.x - P.x;
      const dy = u.localPos.y - P.y;
      const dz = u.localPos.z - P.z;
      const s = dx * D.x + dy * D.y + dz * D.z;
      if (s < 0 || s > clipL + u.r) continue;
      const px = P.x + D.x * s - u.localPos.x;
      const py = P.y + D.y * s - u.localPos.y;
      const pz = P.z + D.z * s - u.localPos.z;
      const rr = u.r + beamR;
      if (px * px + py * py + pz * pz <= rr * rr) {
        u.hp -= foeDmg;
        if (u.hp <= 0 && this.kill(u)) broken++;
      }
    }

    // 5. Flak pods (hp 8)
    for (let i = 0; i < this._flakPods.units.length; i++) {
      const u = this._flakPods.units[i];
      if (!u.alive) continue;
      const dx = u.localPos.x - P.x;
      const dy = u.localPos.y - P.y;
      const dz = u.localPos.z - P.z;
      const s = dx * D.x + dy * D.y + dz * D.z;
      if (s < 0 || s > clipL + u.r) continue;
      const px = P.x + D.x * s - u.localPos.x;
      const py = P.y + D.y * s - u.localPos.y;
      const pz = P.z + D.z * s - u.localPos.z;
      const rr = u.r + beamR;
      if (px * px + py * py + pz * pz <= rr * rr) {
        u.hp -= foeDmg;
        if (u.hp <= 0 && this.kill(u)) broken++;
      }
    }

    // 6. Swarm drones
    for (let g = 0; g < this._swarms.length; g++) {
      const units = this._swarms[g].units;
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        if (!u.alive) continue;
        const dx = u.localPos.x - P.x;
        const dy = u.localPos.y - P.y;
        const dz = u.localPos.z - P.z;
        const s = dx * D.x + dy * D.y + dz * D.z;
        if (s < 0 || s > clipL) continue;
        const px = P.x + D.x * s - u.localPos.x;
        const py = P.y + D.y * s - u.localPos.y;
        const pz = P.z + D.z * s - u.localPos.z;
        const rr = u.r + beamR;
        if (px * px + py * py + pz * pz <= rr * rr) {
          if (this.kill(u)) broken++;
        }
      }
    }

    // 7. Rocks (RockField.ray; thick splits big rocks)
    if (this.belt && this.belt.rocks) {
      this._rockRayOut.index = -1;
      const rDist = this.belt.rocks.ray(P, D, clipL, this._rockRayOut);
      if (rDist < clipL && this._rockRayOut.index >= 0) {
        const idx = this._rockRayOut.index;
        const rec = this.belt.rocks._rocks[idx];
        if (rec && rec.alive) {
          const isBig = rec.radius >= 60;
          if (!thin) {
            if (this.belt.rocks.breakAt(idx, 1.3) > 0) {
              broken++;
              if (isBig) this._sayOnce('rock_split');
            }
          } else if (!isBig) {
            this._rockHitAcc[idx] += 0.1;
            if (this._rockHitAcc[idx] >= 0.5) {
              if (this.belt.rocks.breakAt(idx, 1.0) > 0) broken++;
            }
          } else {
            this._burst.emit(this._rockRayOut.point, 'dust', 6, 0.8);
          }
        }
      }
    }

    return broken;
  }

  /**
   * Main frame update: exact sub-steps 5a..5i in order, zero per-frame allocations.
   */
  update(dt) {
    if (this._done) return 'done';
    if (!(dt > 0)) return 'run';

    this._t += dt;
    this._phaseTime += dt;
    this._progressTime += dt;
    if (this._bumpCd > 0) this._bumpCd -= dt;
    if (this._wingShotCd > 0) this._wingShotCd -= dt;
    if (this._rinSnipeCd > 0) this._rinSnipeCd -= dt;

    const pl = this.ctx.player;
    if (pl && pl.pos) {
      this._pLocal.copy(pl.pos).sub(this.base);
    } else {
      this._pLocal.set(SPAWN_POS[0], SPAWN_POS[1], SPAWN_POS[2]);
    }
    if (pl && pl.vel) {
      this._pVel.copy(pl.vel);
    } else {
      this._pVel.set(0, 0, 0);
    }

    const isMS = !!(pl && pl.form === 'ms' && !pl.xf);

    // =========================================================================
    // 5a. Spin: theta += omega * dt; ringFrame.rotation.z = theta; updateMatrixWorld; collider.update
    // =========================================================================
    this.theta += this.omega * dt;
    this.plant.ringFrame.rotation.z = this.theta;
    this.plant.ringFrame.updateMatrixWorld(true);
    this.collider.update(dt);

    // =========================================================================
    // 5b. Player in ring frame: q = inv(ringFrame.matrixWorld) * p_local; rho = hypot(q.x, q.y)
    // =========================================================================
    this._invRing.copy(this.plant.ringFrame.matrixWorld).invert();
    this._q.copy(this._pLocal).applyMatrix4(this._invRing);
    let rho = Math.hypot(this._q.x, this._q.y);

    // =========================================================================
    // 5c. Collision push-out (design §6)
    // =========================================================================
    if (this.collider.push(this._pLocal, PLAYER_R, this._pushOut)) {
      const depth = this._pushOut.length();
      if (this.ctx.push) {
        this.ctx.push(this._pushOut.x * 60, this._pushOut.y * 60, this._pushOut.z * 60);
      }
      if (!isMS && pl && pl.pos) {
        // Ensure cruise player never finishes a frame embedded inside a collider shape
        pl.pos.add(this._pushOut);
        this._pLocal.add(this._pushOut);
        // [Claude 2026-12-14] up to 4 more passes: one push can land inside a neighbouring shape
        for (let k = 0; k < 4 && this.collider.push(this._pLocal, PLAYER_R, this._pushOut2); k++) {
          pl.pos.add(this._pushOut2);
          this._pLocal.add(this._pushOut2);
        }
        this._q.copy(this._pLocal).applyMatrix4(this._invRing);
        rho = Math.hypot(this._q.x, this._q.y);
      }
      if (depth > 2 && this._bumpCd <= 0) {
        this._bumpCd = 0.5;
        if (this.ctx.hitPlayer) this.ctx.hitPlayer(0, this._pLocal, 'bump');
      }
    }

    if (this.belt && this.belt.rocks && this.belt.rocks.push(this._pLocal, PLAYER_R, this._rockPush)) {
      if (this.ctx.push) {
        this.ctx.push(this._rockPush.x * 60, this._rockPush.y * 60, this._rockPush.z * 60);
      }
    }

    // =========================================================================
    // 5d. Spin gravity, standing (ctx.surface) and co-rotation assist (design §5)
    // =========================================================================
    this._ringQuat.setFromAxisAngle(this._axisZ, this.theta);
    const invRho = rho > 1e-5 ? 1 / rho : 0;
    const rqx = rho > 1e-5 ? this._q.x * invRho : 1;
    const rqy = rho > 1e-5 ? this._q.y * invRho : 0;

    // Exact formulas from Step 5d:
    // radialOut = ringFrame rotation applied to (q.x/rho, q.y/rho, 0)
    this._radialOut.set(rqx, rqy, 0).applyQuaternion(this._ringQuat);
    // tangent = ringFrame rotation applied to (-q.y/rho, q.x/rho, 0)
    this._tangent.set(-rqy, rqx, 0).applyQuaternion(this._ringQuat);
    // floorPoint = ringFrame matrix applied to (q.x * 1400/rho, q.y * 1400/rho, q.z)
    this._floorPoint.set(rqx * R_IN, rqy * R_IN, this._q.z).applyMatrix4(this.plant.ringFrame.matrixWorld);
    this._floorNormal.copy(this._radialOut).negate();
    // floorVel = omega x r at player's radius (within 0.46% of omega * R_IN; eliminates 30 s ring-frame drift)
    const velR = rho < R_IN ? rho : R_IN;
    this._floorVel.copy(this._tangent).multiplyScalar(this.omega * velR);

    const inInnerZone = rho > R_IN - 30 && Math.abs(this._q.z) < HALF_Z;
    const wantsLeave = !!(pl && (pl.jump || pl.boosting));

    if (isMS) {
      if (inInnerZone && this.omega > 0) {
        const g = this.omega * this.omega * rho;
        if (this.ctx.push) {
          this.ctx.push(this._radialOut.x * g, this._radialOut.y * g, this._radialOut.z * g);
        }
      }

      let canStand = false;
      if (!wantsLeave && Math.abs(this._q.z) < HALF_Z) {
        if (inInnerZone && rho > R_IN - (PLAYER_R + 4)) {
          this._relVel.copy(this._pVel).sub(this._floorVel);
          if (this._relVel.length() < 40) {
            canStand = true;
            if (this.ctx.surface) {
              this.ctx.surface(this._floorPoint, this._floorNormal, this._floorVel);
            }
          }
        } else if (rho > R_IN - 95 && this.collider.nearest(this._pLocal, PLAYER_R + 4, this._nearestOut)) {
          // Elevated standable ribs, pads, grinder block tops
          if (this._nearestOut.normal.dot(this._floorNormal) > 0.5) {
            this._relVel.copy(this._pVel).sub(this._nearestOut.vel);
            if (this._relVel.length() < 40) {
              canStand = true;
              if (this.ctx.surface) {
                this.ctx.surface(this._nearestOut.point, this._nearestOut.normal, this._nearestOut.vel);
              }
            }
          }
        }
      }

      if (canStand) {
        this._standing = true;
        if (this.phaseN === 3) this._sayOnce('spin_gravity');
      } else if (this._standing && (wantsLeave || rho < R_IN - 60)) {
        this._standing = false;
        if (this.ctx.surface) this.ctx.surface(null);
      } else if (!canStand && this._standing && !inInnerZone) {
        this._standing = false;
        if (this.ctx.surface) this.ctx.surface(null);
      }
    } else {
      // Cruise form: release surface if previously standing, apply co-rotation assist
      if (this._standing) {
        this._standing = false;
        if (this.ctx.surface) this.ctx.surface(null);
      }
      if (this.omega > 0 && rho > R_IN - 120 && Math.abs(this._q.z) < HALF_Z + 40) {
        const vTang = this._pVel.dot(this._tangent);
        const aTang = (this.omega * rho - vTang) * 0.8;
        if (this.ctx.push) {
          this.ctx.push(this._tangent.x * aTang, this._tangent.y * aTang, this._tangent.z * aTang);
        }
      }
    }

    // =========================================================================
    // 5e. Slugs (fixed pool of 8, 6 s interval, z += 1800 * dt, recycle at z > 9000)
    // =========================================================================
    this._updateSlugs(dt);

    // =========================================================================
    // 5f. Phase logic (one switch on this.phaseN)
    // =========================================================================
    const distOrigin = this._pLocal.length();

    // Update pad hold & hatch opening (allowed in phase 3 or whenever testing pads)
    let activePadHold = -1;
    const pAngle = Math.atan2(this._q.y, this._q.x);
    for (let i = 0; i < 3; i++) {
      const d = this.plant.drives[i];
      if (d.destroyed) continue;
      if (d.opening && d.open < 1) {
        d.hatch.setOpen(d.open + dt / 2);
      }
      if (!d.opening && d.open < 1) {
        const arcDist = Math.abs(wrapAngle(pAngle - d.pad.angle)) * R_IN;
        const onPad = isMS && this._standing &&
          rho > R_IN - 25 &&
          Math.abs(this._q.z) <= d.pad.halfSize + PLAYER_R &&
          arcDist <= d.pad.halfSize + PLAYER_R;
        if (onPad) {
          activePadHold = i;
          if (d.holdTime === 0) this._sayOnce('pad_hold');
          d.holdTime += dt;
          if (d.holdTime >= 3.0) {
            d.opening = true;
            this._noteProgress();
            this._sayOnce('hatch_open');
          }
        } else {
          d.holdTime = 0;
        }
      }
    }

    switch (this.phaseN) {
      case 0: {
        // Arrive: after 4 s Mio scans drives & core for 4 s
        if (!this._mioScanned && this._phaseTime >= 4.0) {
          this._mioScanned = true;
          this._sayOnce('mio_scan');
          this.outline.show(this._outlineTargets, 0x66f0ff, 4.0);
        }
        if (distOrigin < 6500) {
          this._enterPhase(1);
        }
        break;
      }

      case 1: {
        // Belt: wave 2 triggers when wave 1 <= 2 alive or after 45 s
        if (!this._wave2Active && (this._swarms[0].aliveCount <= 2 || this._phaseTime >= 45.0)) {
          this._activateWave2();
        }
        if (distOrigin < 2200) {
          this._enterPhase(2);
        }
        break;
      }

      case 2: {
        // Enter: cross into the ring interior
        if (rho > R_IN - 400 && rho < R_IN + 20 && Math.abs(this._q.z) < HALF_Z) {
          this._enterPhase(3);
        }
        break;
      }

      case 3: {
        // Drives: wait for all 3 drives destroyed and ring stopped (omega === 0)
        if (this._drivesDestroyed >= 3 && this.omega === 0) {
          this._enterPhase(4);
        }
        break;
      }

      case 4: {
        // Stopped: shudder shake for 1 s, emergency flicker, enter muzzle -> phase 5
        if (this._stopShakeTimer > 0) {
          this._stopShakeTimer -= dt;
          if (this.ctx.shake) this.ctx.shake(0.4);
        }
        this.plant.lamps.setMode('emergency', this._t);
        if (
          Math.abs(this._q.x) < 35 &&
          Math.abs(this._q.y) < 35 &&
          this._q.z < RAIL_Z1 &&
          this._q.z > RAIL_Z0
        ) {
          this._enterPhase(5);
        }
        break;
      }

      case 5: {
        // Rail: chase light toward core, shutter opens within 300 m of core
        this.plant.rail.setState('chase', this._t);
        this.plant.lamps.setMode('emergency', this._t);

        const distCore = Math.hypot(this._q.x, this._q.y, this._q.z - CORE_Z);
        if (!this._shutterOpening && distCore < 300) {
          this._shutterOpening = true;
          this._noteProgress();
          this._sayOnce('core_open');
        }
        if (this._shutterOpening && this.plant.shutter.open < 1) {
          this.plant.shutter.setOpen(this.plant.shutter.open + dt / 1.5);
        }
        break;
      }

      case 6: {
        // Out: 12 s chain explosions walking outward along coil frames (1 every 0.5 s)
        this._chainTimer += dt;
        const targetBlown = Math.min(COIL_COUNT, Math.floor(this._chainTimer / 0.5) + 1);
        while (this._chainBlown < targetBlown) {
          const z = RAIL_Z0 + this._chainBlown * COIL_STEP;
          this._tmpA.set(0, 0, z).applyMatrix4(this.plant.ringFrame.matrixWorld);
          this._burst.emit(this._tmpA, 'fire', this.pc ? 18 : 8, 1.8);
          if (this.ctx.explode) this.ctx.explode(this._tmpA, 16, 0xffaa44);
          if (this.ctx.shake) this.ctx.shake(0.28);
          this._chainBlown++;
        }
        if (this._chainBlown >= COIL_COUNT) {
          if (!this._plantDark) {
            this._plantDark = true;
            this.plant.lamps.setMode('dark', this._t);
            this.plant.rail.setState('dark', this._t);
          }
          // Asteroid slowly drifts free of the collar along -Z at 2 m/s
          this.plant.asteroid.position.z -= 2 * dt;
        } else {
          this.plant.rail.setState('exploding', this._t, this._chainBlown);
        }

        // Distance from rail segment (0,0,RAIL_Z0)..(0,0,RAIL_Z1)
        const cz = clamp(this._pLocal.z, RAIL_Z0, RAIL_Z1);
        const distRail = Math.hypot(this._pLocal.x, this._pLocal.y, this._pLocal.z - cz);
        if (distRail >= 1500) {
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

    // Idle hint (once per phase after 40 s of no progress)
    if (this._progressTime >= IDLE_HINT_TIME && this._idleHintPhase !== this.phaseN) {
      this._idleHintPhase = this.phaseN;
      if (this.ctx && typeof this.ctx.say === 'function') this.ctx.say('idle_hint');
    }

    // Seam sparks after a drive explodes
    if (this._seamSparkTimer > 0) {
      this._seamSparkTimer -= dt;
      if (this._seamSparkTimer > 0) {
        const sparkAng = this.theta + this._t * 2.1;
        this._tmpA.set(Math.cos(sparkAng) * (R_IN - 8), Math.sin(sparkAng) * (R_IN - 8), 0);
        this._burst.emit(this._tmpA, 'fire', 2, 0.7);
      }
    }

    // =========================================================================
    // 5g. Omega easing: omega += (omegaTarget - omega) * (1 - exp(-dt / 2))
    // =========================================================================
    this.omega += (this.omegaTarget - this.omega) * (1 - Math.exp(-dt / 2));
    if (this.omegaTarget === 0 && this.omega < 0.001) {
      this.omega = 0;
    }

    // =========================================================================
    // Update foes, bolts, rocks, dust, outline, burst (zero allocations)
    // =========================================================================
    this._syncTurretPositions();
    this._syncFlakPositions();

    const noFailHit = this._onFoeHitPlayerBound;

    if (this._turretsAwake) {
      this._turrets.update(dt, this._pLocal, this._pVel, this._bolts, null);
    }
    if (this._flakAwake) {
      this._flakPods.update(dt, this._pLocal, this._pVel, this._bolts, null);
    }
    for (let g = 0; g < this._swarms.length; g++) {
      if (this._swarms[g].aliveCount > 0) {
        this._swarms[g].update(dt, this._pLocal, noFailHit);
      }
    }
    this._bolts.update(dt, this._pLocal, null, noFailHit);

    const cam = this.ctx.camera;
    if (cam && cam.position && cam.quaternion) {
      this._localCam.position.copy(cam.position).sub(this.base);
      this._localCam.quaternion.copy(cam.quaternion);
    } else {
      this._localCam.position.copy(this._pLocal);
      this._localCam.quaternion.identity();
    }

    if (this.belt) {
      if (this.belt.rocks) this.belt.rocks.update(dt, this._localCam.position);
      if (this.belt.dust) this.belt.dust.update(dt, this._localCam, this._sunDir);
    }
    this.outline.update(dt);
    this._burst.update(dt);

    // =========================================================================
    // 5h. Wingmen goals (design §8) with ctx.holdWing & Rin's rinFoes
    // =========================================================================
    this._refreshRinFoes();
    this._updateWingmen();

    // =========================================================================
    // 5i. Markers and bars
    // =========================================================================
    this._updateHud(activePadHold);

    return 'run';
  }

  _updateWingmen() {
    const holdWing = this.ctx.holdWing;
    const wingShot = this.ctx.wingShot;

    // Haru (index 0)
    if (typeof holdWing === 'function') {
      if (this.phaseN === 2) {
        // Haru flies through spoke gap right after a spoke passes
        const gapAngle = this.theta + Math.PI * 0.5;
        const rMid = 900;
        this._haruGoal.set(Math.cos(gapAngle) * rMid, Math.sin(gapAngle) * rMid, -80);
        this._haruLook.set(0, 0, 0);
        holdWing(0, this._haruGoal, this._haruLook);
        if (!this._haruInSaid && this._phaseTime > 3.0) {
          this._haruInSaid = true;
          this._sayOnce('haru_in');
        }
      } else if (this.phaseN === 3) {
        // Haru hovers 120 m above the floor near the nearest living drive and draws turret fire
        const d = this._nearestLivingDrive();
        if (d) {
          const a = d.angle + this.theta;
          const rH = R_IN - 120;
          this._haruGoal.set(Math.cos(a) * rH, Math.sin(a) * rH, 0);
          this._haruLook.copy(d.posRing).applyMatrix4(this.plant.ringFrame.matrixWorld);
          holdWing(0, this._haruGoal, this._haruLook);
          if (typeof wingShot === 'function' && this._wingShotCd <= 0) {
            const t = this._findLivingTurretNear(this._haruGoal, 450);
            if (t) {
              this._wingShotCd = 1.4;
              wingShot(0, this._haruGoal, t.localPos);
            }
          }
        }
      } else if (this.phaseN === 5) {
        // Haru waits outside the muzzle
        this._haruGoal.set(90, 60, RAIL_Z1 + 140);
        this._haruLook.set(0, 0, RAIL_Z1);
        holdWing(0, this._haruGoal, this._haruLook);
      }

      // Rin (index 1): phase 1..4 on a big rock 900..1100 m behind player, outside ring
      if (this.phaseN >= 1 && this.phaseN <= 4) {
        this._selectRinRock(this._rinGoal);
        this._rinLook.copy(this._pLocal);
        holdWing(1, this._rinGoal, this._rinLook);

        if (this._rinFoes.length > 0 && this._rinSnipeCd <= 0 && typeof this.ctx.rinSnipe === 'function') {
          const target = this._rinFoes[0];
          this._rinSnipeCd = 4.5;
          this.ctx.rinSnipe(target);
          if (this.kill(target)) {
            this._rinKills++;
            if (this._rinKills === 1) this._sayOnce('rin_snipe');
          }
        }
      }
    }
  }

  _nearestLivingDrive() {
    let best = null;
    let bestD2 = Infinity;
    for (let i = 0; i < 3; i++) {
      const d = this.plant.drives[i];
      if (d.destroyed) continue;
      this._tmpB.copy(d.posRing).applyMatrix4(this.plant.ringFrame.matrixWorld);
      const d2 = this._tmpB.distanceToSquared(this._pLocal);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = d;
      }
    }
    return best;
  }

  _findLivingTurretNear(pos, maxR) {
    const r2 = maxR * maxR;
    for (let i = 0; i < this._turrets.units.length; i++) {
      const u = this._turrets.units[i];
      if (u.alive && u.localPos.distanceToSquared(pos) <= r2) return u;
    }
    return null;
  }

  _selectRinRock(out) {
    const p = this._pLocal;
    let found = false;
    let bestScore = Infinity;
    if (this.belt && this.belt.placements) {
      const list = this.belt.placements;
      for (let i = 0; i < list.length; i++) {
        const rec = list[i];
        if (!rec.big) continue;
        const dx = rec.pos[0] - p.x;
        const dy = rec.pos[1] - p.y;
        const dz = rec.pos[2] - p.z;
        const d = Math.hypot(dx, dy, dz);
        const score = Math.abs(d - 1000);
        if (score < bestScore) {
          bestScore = score;
          out.set(rec.pos[0], rec.pos[1] + rec.radius + 12, rec.pos[2]);
          found = true;
        }
      }
    }
    if (!found) {
      out.set(p.x, p.y + 120, p.z + 950);
    }
  }

  _updateHud(activePadHold) {
    const marker = this.ctx.marker;
    const bar = this.ctx.bar;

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
      // Gap on the side facing the player + spoke timing bar
      const pAng = Math.atan2(this._pLocal.y, this._pLocal.x);
      if (marker) {
        this._markerPos.set(Math.cos(pAng) * 900, Math.sin(pAng) * 900, 0);
        marker.set(this._markerPos, 'SPOKE GAP');
      }
      if (bar) {
        // Time since last spoke passed pAng (period = 90/4 = 22.5 s at OMEGA0)
        const rel = ((pAng - this.theta - SPOKE_ANGLES[0]) % (Math.PI * 0.5) + Math.PI * 0.5) % (Math.PI * 0.5);
        const frac = rel / (Math.PI * 0.5); // 0..1
        bar.set(1 - frac, 'SPOKE');
      }
    } else if (this.phaseN === 3) {
      const d = this._nearestLivingDrive();
      if (d && marker) {
        if (d.open >= 0.5) {
          this._markerPos.copy(d.posRing).applyMatrix4(this.plant.ringFrame.matrixWorld);
          marker.set(this._markerPos, 'DRIVE');
        } else {
          this._markerPos.copy(d.pad.posRing).applyMatrix4(this.plant.ringFrame.matrixWorld);
          marker.set(this._markerPos, 'PAD');
        }
      }
      if (bar) {
        if (activePadHold >= 0) {
          bar.set(clamp(this.plant.drives[activePadHold].holdTime / 3.0, 0, 1), 'HATCH');
        } else {
          bar.set(this._drivesDestroyed / 3, 'DRIVES');
        }
      }
    } else if (this.phaseN === 4) {
      if (marker) {
        this._markerPos.set(0, 0, RAIL_Z1);
        marker.set(this._markerPos, 'MUZZLE');
      }
    } else if (this.phaseN === 5) {
      if (marker) {
        this._markerPos.set(0, 0, CORE_Z);
        marker.set(this._markerPos, 'CORE');
      }
    } else if (this.phaseN === 6) {
      if (marker) {
        // Nearest side gap along the rail
        const gapZ = clamp(this._pLocal.z, RAIL_Z0 + 60, RAIL_Z1 - 60);
        this._markerPos.set(95, 0, gapZ);
        marker.set(this._markerPos, 'EXIT GAP');
      }
    }
  }

  dispose() {
    this.collider.dispose();
    this.outline.dispose();
    this._burst.dispose();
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
