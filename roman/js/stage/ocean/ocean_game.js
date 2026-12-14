// OceanGame: full StageGame controller for the bright-ocean air combat stage (AZURE BREAK).
// Fixed-order per-frame update, barrier clipping, carrier-space push-out collision,
// 6-phase progression (0..5), louvre timing, dorsal vent shot, carrier split/fall/climb,
// wingman scripting, and all 21 radio trigger keys. Zero per-frame allocations.

import {
  FLOOR,
  SOFT,
  CIRCLE_C,
  EMITTERS,
  FANS,
  VENT,
  HULL_BOXES,
  CLIMB_KM,
  floorPush,
  carrierPose,
  toLocal,
  toWorld,
  dirToLocal,
  dirToWorld,
  insideBarrier,
  rayBarrier,
  louvreK,
  fanOpen,
  louvreBar,
  carrierPushOut,
} from './ocean_math.js';
import { buildCarrier } from './ocean_carrier.js';
import { createOceanFighters } from './ocean_fighters.js';
import { Burst, Plume } from '../stage_fx.js';

const PLAYER_R = 8;

function setMarkerSafe(marker, pos, label) {
  if (!marker) return;
  if (typeof marker === 'function') marker(pos, label);
  else if (typeof marker.set === 'function') marker.set(pos, label);
}

function clearMarkerSafe(marker) {
  if (marker && typeof marker.clear === 'function') marker.clear();
}

function setBarSafe(bar, v, label) {
  if (bar && typeof bar.set === 'function') bar.set(v, label);
}

function clearBarSafe(bar) {
  if (bar && typeof bar.clear === 'function') bar.clear();
}

/**
 * Ray-AABB intersection in local space. Returns t in [0, L] or Infinity, and writes hit normal into outN.
 */
function rayBox(ox, oy, oz, dx, dy, dz, L, x0, y0, z0, x1, y1, z1, outN) {
  let tmin = 0;
  let tmax = L;
  let nx = 0, ny = 1, nz = 0;

  if (Math.abs(dx) < 1e-8) {
    if (ox < x0 || ox > x1) return Infinity;
  } else {
    const inv = 1 / dx;
    let t1 = (x0 - ox) * inv;
    let t2 = (x1 - ox) * inv;
    let s = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
    if (t1 > tmin) { tmin = t1; nx = s; ny = 0; nz = 0; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return Infinity;
  }

  if (Math.abs(dy) < 1e-8) {
    if (oy < y0 || oy > y1) return Infinity;
  } else {
    const inv = 1 / dy;
    let t1 = (y0 - oy) * inv;
    let t2 = (y1 - oy) * inv;
    let s = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
    if (t1 > tmin) { tmin = t1; nx = 0; ny = s; nz = 0; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return Infinity;
  }

  if (Math.abs(dz) < 1e-8) {
    if (oz < z0 || oz > z1) return Infinity;
  } else {
    const inv = 1 / dz;
    let t1 = (z0 - oz) * inv;
    let t2 = (z1 - oz) * inv;
    let s = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
    if (t1 > tmin) { tmin = t1; nx = 0; ny = 0; nz = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return Infinity;
  }

  if (outN) { outN.x = nx; outN.y = ny; outN.z = nz; }
  return tmin;
}

/**
 * Ray-sphere intersection. Returns smallest t in [0, L] or Infinity.
 */
function raySphere(ox, oy, oz, dx, dy, dz, L, cx, cy, cz, r) {
  const mx = ox - cx, my = oy - cy, mz = oz - cz;
  const b = mx * dx + my * dy + mz * dz;
  const c = mx * mx + my * my + mz * mz - r * r;
  if (c <= 0) return 0;
  if (b > 0) return Infinity;
  const disc = b * b - c;
  if (disc < 0) return Infinity;
  const t = -b - Math.sqrt(disc);
  return t <= L ? Math.max(0, t) : Infinity;
}

export class OceanGame {
  constructor(ctx, parts = {}) {
    this._ctx = ctx;
    this._THREE = ctx.THREE;
    this._pc = ctx.pc != null ? !!ctx.pc : !ctx.phone;
    this._stage = parts.stage || null;
    this._sea = parts.sea || null;
    this._clouds = parts.clouds || null;
    this._baseFogDensity = parts.baseFogDensity ?? 0.000032;
    this._ownsCarrier = !parts.carrier;
    this._carrier = parts.carrier || buildCarrier(this._THREE, {}, { pc: this._pc });
    this._sceneRoot = (this._stage && this._stage.scene) || ctx.stageScene || ctx.scene || null;

    if (this._ownsCarrier && this._sceneRoot) {
      this._sceneRoot.add(this._carrier.group);
    }

    // Enemy fighters + missiles + red bolts + contrails
    this._fighters = createOceanFighters(this._THREE, { pc: this._pc });
    if (this._sceneRoot) this._sceneRoot.add(this._fighters.group);

    // Stage FX pools (zero per-frame allocation)
    this._burst = new Burst(this._THREE, { pc: this._pc, max: this._pc ? 1400 : 320 });
    this._plume = new Plume(this._THREE, {
      pc: this._pc,
      max: this._pc ? 1200 : 240,
      color: [0.22, 0.22, 0.24],
      rate: this._pc ? 90 : 30,
      size: 36,
      spread: 24,
    });
    if (this._sceneRoot) {
      this._sceneRoot.add(this._burst.mesh, this._plume.mesh);
    }

    // 3 expanding white splash ring cards at y = 0 for Phase 5 carrier pieces
    this._splashGeo = new this._THREE.RingGeometry(18, 42, 32);
    this._splashGeo.rotateX(-Math.PI / 2);
    this._splashRings = [];
    for (let i = 0; i < 3; i++) {
      const m = new this._THREE.MeshBasicMaterial({
        color: 0xF5FBFF,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: this._THREE.DoubleSide,
      });
      const mesh = new this._THREE.Mesh(this._splashGeo, m);
      mesh.visible = false;
      if (this._sceneRoot) this._sceneRoot.add(mesh);
      this._splashRings.push({ mesh, mat: m, active: false, age: 0 });
    }

    // Carrier pose & sinking state
    this._t = 0;
    this._lastDt = 1 / 60;
    this._pose = {
      pos: new this._THREE.Vector3(),
      quat: new this._THREE.Quaternion(),
      vel: new this._THREE.Vector3(),
    };
    this._sink = { lost: 0, sinceLast: 0, since4: 0 };
    this._matCarrier = new this._THREE.Matrix4();
    this._matCarrierInv = new this._THREE.Matrix4();
    this._sclOne = new this._THREE.Vector3(1, 1, 1);

    // Phase & progression state
    this._phase = 0;
    this._phaseT = 0;
    this._phaseIdleT = 0;
    this._idleHintSaid = new Uint8Array(6);
    this._barrierUp = true;
    this._emittersAlive = 4;
    this._fansAliveMask = 63; // 6 bits
    this._fansDestroyed = 0;
    this._ventOpenT = 0;
    this._ventHit = false;
    this._finished = false;
    this._finishSaid = false;
    this._hitCooldown = 0;

    // One-shot radio flags
    this._saidStart = false;
    this._saidScan = false;
    this._saidLowAlt = false;
    this._saidDogfight = false;
    this._saidMissileFirst = false;
    this._saidSunBreak = false;
    this._saidRinBarrier = false;
    this._saidMioBarrier = false;
    this._saidHaruInside = false;
    this._saidBarrierDown = false;
    this._saidLouvreRhythm = false;
    this._saidLouvreOpen = false;
    this._saidVentOpen = false;
    this._saidArmorHold = false;
    this._saidVentHit = false;
    this._saidClimb = false;

    // Wave tracking (phase 1: waves 1, 2, 3 -> sizes 4, 6, 6)
    this._waveLaunched = 0;
    this._waveTimer = 0;
    this._waveCleared = [false, false, false, false];
    this._haruInside = false;
    this._haruSweepZ = -500;
    this._haruSweepDir = 1;

    // Phase 5 fall timers
    this._fallT = 0;
    this._chainTimer = 0;
    this._chainIdx = 0;

    // Reusable target lists (zero per-frame allocation)
    this._foes = [];
    this._rinFoes = [];
    this._props = [];

    // Scratch vectors (zero per-frame allocation)
    this._pLocal = new this._THREE.Vector3();
    this._pVel = new this._THREE.Vector3();
    this._pFwd = new this._THREE.Vector3(0, 0, -1);
    this._prevVel = new this._THREE.Vector3();
    this._hasPrevVel = false;
    this._cLocal = new this._THREE.Vector3();
    this._pushN = { x: 0, y: 0, z: 0 };
    this._pushWorldN = new this._THREE.Vector3();
    this._rayO = new this._THREE.Vector3();
    this._rayD = new this._THREE.Vector3();
    this._tmpA = new this._THREE.Vector3();
    this._tmpB = new this._THREE.Vector3();
    this._tmpC = new this._THREE.Vector3();
    this._clipHit = new this._THREE.Vector3();
    this._tmpN = { x: 0, y: 1, z: 0 };
    this._bestN = { x: 0, y: 1, z: 0 };
    this._haruLocal = new this._THREE.Vector3();
    this._haruGoal = new this._THREE.Vector3();
    this._haruLook = new this._THREE.Vector3();
    this._flakTarget = new this._THREE.Vector3();
    this._fighterState = {
      playerPos: this._pLocal,
      playerVel: this._pVel,
      playerQuickDodged: false,
      haruPos: null,
      carrierPos: this._pose.pos,
      allowMissiles: false,
      ctx: this._ctx,
      onSunBreak: () => {
        if (!this._saidSunBreak) {
          this._saidSunBreak = true;
          this._say('sun_break');
        }
      },
      onFirstMissile: () => {
        if (!this._saidMissileFirst) {
          this._saidMissileFirst = true;
          this._say('missile_first');
        }
      },
      burst: this._burst,
    };

    // Initial pose sync
    this._syncCarrierPose(0);
    this._rebuildTargetLists();
  }

  get phase() { return this._phase; }
  get foes() { return this._foes; }
  get rinFoes() { return this._rinFoes; }
  get props() { return this._props; }
  get carrier() { return this._carrier; }
  get fighters() { return this._fighters; }
  get pose() { return this._pose; }

  groundAt() { return FLOOR; }

  particleCount() {
    return this._burst.alive + this._plume.alive + this._fighters.particleCount();
  }

  onStepDown(step) {
    if (step >= 1) {
      const f = step === 1 ? 0.5 : 0.3;
      this._burst.setScale(f);
      this._plume.setScale(f);
      this._fighters.setParticleScale(f);
    }
    if (step >= 2 && this._clouds) {
      this._clouds.setDetailScale(step === 2 ? 0.65 : 0.45);
    }
    if (step >= 3 && this._stage && this._stage.setShadowEnabled) {
      this._stage.setShadowEnabled(false);
    }
  }

  _say(trigger) {
    if (this._ctx && typeof this._ctx.say === 'function') {
      this._ctx.say(trigger);
    }
  }

  _syncCarrierPose(dt) {
    if (this._sink.lost > 0) this._sink.sinceLast += dt;
    if (this._sink.lost >= 4) this._sink.since4 += dt;
    carrierPose(this._t, this._sink, this._pose);

    if (!this._carrier.isSplit) {
      this._carrier.group.position.copy(this._pose.pos);
      this._carrier.group.quaternion.copy(this._pose.quat);
    }
    this._matCarrier.compose(this._pose.pos, this._pose.quat, this._sclOne);
    this._matCarrierInv.copy(this._matCarrier).invert();

    // Update world positions of all carrier-mounted targets
    const p = this._carrier.parts;
    for (let i = 0; i < p.emitters.length; i++) {
      toWorld(this._pose, p.emitters[i].localPos, p.emitters[i].pos);
    }
    for (let i = 0; i < p.fans.length; i++) {
      toWorld(this._pose, p.fans[i].localPos, p.fans[i].pos);
    }
    for (let i = 0; i < p.flak.length; i++) {
      toWorld(this._pose, p.flak[i].localPos, p.flak[i].pos);
    }
    toWorld(this._pose, p.vent.localPos, p.vent.pos);
  }

  _rebuildTargetLists() {
    this._foes.length = 0;
    this._rinFoes.length = 0;

    // Fighters: in foes always; in rinFoes only when outside barrier (or barrier down)
    const flist = this._fighters.fighters;
    for (let i = 0; i < flist.length; i++) {
      const f = flist[i];
      if (!f.alive) continue;
      this._foes.push(f);
      if (!this._barrierUp) {
        this._rinFoes.push(f);
      } else {
        toLocal(this._pose, f.pos, this._tmpA);
        if (!insideBarrier(this._tmpA)) {
          this._rinFoes.push(f);
        }
      }
    }

    const p = this._carrier.parts;
    // Flak (never in rinFoes)
    for (let i = 0; i < p.flak.length; i++) {
      if (p.flak[i].alive) this._foes.push(p.flak[i]);
    }
    // Emitters (always in foes while alive so missiles can lock from outside; never in rinFoes)
    for (let i = 0; i < p.emitters.length; i++) {
      if (p.emitters[i].alive) this._foes.push(p.emitters[i]);
    }
    // Fans (only while alive and open; never in rinFoes)
    for (let i = 0; i < p.fans.length; i++) {
      if (p.fans[i].alive && p.fans[i].open) this._foes.push(p.fans[i]);
    }
    // Vent (only while open and not yet hit; never in rinFoes)
    if (p.vent.open && !this._ventHit) {
      this._foes.push(p.vent);
    }
  }

  _readPlayer(player) {
    const base = this._ctx.base;
    const rawPos = player ? (player.pos || player.position) : null;
    if (rawPos) {
      this._pLocal.set(
        rawPos.x - (base ? base.x : 0),
        rawPos.y - (base ? base.y : 0),
        rawPos.z - (base ? base.z : 0),
      );
    } else {
      this._pLocal.set(-9000, 2600, 4000);
    }

    const rawVel = player ? (player.vel || player.velocity) : null;
    if (rawVel) {
      this._pVel.set(rawVel.x, rawVel.y, rawVel.z);
    } else {
      this._pVel.set(0, 0, 0);
    }

    if (player && player.forward) {
      this._pFwd.set(player.forward.x, player.forward.y, player.forward.z).normalize();
    } else if (player && player.quat) {
      this._pFwd.set(0, 0, -1).applyQuaternion(player.quat).normalize();
    } else {
      this._pFwd.set(0, 0, -1);
    }

    // Quick-dodge detection (explicit flag or sudden lateral impulse)
    let qd = !!(player && (player.dodging || player.dodgeT > 0 || player.quickDodged || player.qb || player.dodgeEvent));
    if (!qd && this._hasPrevVel) {
      const dv = this._tmpA.subVectors(this._pVel, this._prevVel).length();
      if (dv > 140) qd = true;
    }
    this._prevVel.copy(this._pVel);
    this._hasPrevVel = true;
    return qd;
  }

  start() {
    this._t = 0;
    this._phase = 0;
    this._phaseT = 0;
    this._phaseIdleT = 0;
    this._idleHintSaid.fill(0);
    this._barrierUp = true;
    this._emittersAlive = 4;
    this._fansAliveMask = 63;
    this._fansDestroyed = 0;
    this._ventOpenT = 0;
    this._ventHit = false;
    this._finished = false;
    this._finishSaid = false;
    this._sink.lost = 0;
    this._sink.sinceLast = 0;
    this._sink.since4 = 0;
    this._waveLaunched = 0;
    this._waveTimer = 0;
    this._waveCleared[1] = false;
    this._waveCleared[2] = false;
    this._waveCleared[3] = false;
    this._haruInside = false;

    this._carrier.resetPieces();
    this._carrier.barrier.reset();
    this._carrier.setVentOpen(0);
    this._carrier.setScanFlash(false, 0);
    for (let i = 0; i < 4; i++) {
      this._carrier.parts.emitters[i].hp = 40;
      this._carrier.setEmitter(i, true);
    }
    for (let i = 0; i < 6; i++) {
      this._carrier.parts.fans[i].hp = 30;
      this._carrier.parts.fans[i].alive = true;
      this._carrier.parts.fans[i].open = false;
      this._carrier.setFanOpen(i, 0);
    }
    for (let i = 0; i < 12; i++) {
      this._carrier.parts.flak[i].hp = 12;
      this._carrier.setFlakAlive(i, true);
    }
    this._fighters.clear();
    for (let i = 0; i < 3; i++) {
      this._splashRings[i].active = false;
      this._splashRings[i].mesh.visible = false;
    }

    this._syncCarrierPose(0);
    this._rebuildTargetLists();

    if (!this._saidStart) {
      this._saidStart = true;
      this._say('start');
    }

    if (this._ctx.dev && this._ctx.dev.phase != null && this._ctx.dev.phase > 0) {
      this.jump(this._ctx.dev.phase);
    }
  }

  jump(n) {
    const target = Math.max(0, Math.min(5, n | 0));
    this._phase = target;
    this._phaseT = 0;
    this._phaseIdleT = 0;
    this._idleHintSaid.fill(0);
    this._fighters.clear();
    this._carrier.resetPieces();
    this._carrier.setScanFlash(false, 0);
    clearMarkerSafe(this._ctx.marker);
    clearBarSafe(this._ctx.bar);

    for (let i = 0; i < 3; i++) {
      this._splashRings[i].active = false;
      this._splashRings[i].mesh.visible = false;
    }

    if (target <= 2) {
      this._barrierUp = true;
      this._emittersAlive = 4;
      this._carrier.barrier.reset();
      for (let i = 0; i < 4; i++) {
        this._carrier.parts.emitters[i].hp = 40;
        this._carrier.setEmitter(i, true);
      }
      this._fansAliveMask = 63;
      this._fansDestroyed = 0;
      this._sink.lost = 0;
      this._sink.sinceLast = 0;
      this._sink.since4 = 0;
      this._ventOpenT = 0;
      this._ventHit = false;
      this._carrier.setVentOpen(0);
      for (let i = 0; i < 6; i++) {
        this._carrier.parts.fans[i].alive = true;
        this._carrier.parts.fans[i].hp = 30;
        this._carrier.setFanOpen(i, 0);
      }
    } else {
      this._barrierUp = false;
      this._emittersAlive = 0;
      this._carrier.barrier.setDown(true);
      for (let i = 0; i < 4; i++) this._carrier.setEmitter(i, false);
    }

    if (target === 1) {
      this._enterPhase1();
    } else if (target === 2) {
      this._enterPhase2();
    } else if (target === 3) {
      this._fansAliveMask = 63;
      this._fansDestroyed = 0;
      this._sink.lost = 0;
      this._sink.sinceLast = 0;
      this._sink.since4 = 0;
      this._ventOpenT = 0;
      this._ventHit = false;
      this._carrier.setVentOpen(0);
      for (let i = 0; i < 6; i++) {
        this._carrier.parts.fans[i].alive = true;
        this._carrier.parts.fans[i].hp = 30;
      }
      this._enterPhase3();
    } else if (target === 4) {
      this._fansDestroyed = 4;
      this._fansAliveMask = 0b110000;
      for (let i = 0; i < 4; i++) this._carrier.parts.fans[i].alive = false;
      this._sink.lost = 4;
      this._sink.sinceLast = 4;
      this._sink.since4 = 4;
      this._ventOpenT = 1;
      this._ventHit = false;
      this._carrier.setVentOpen(1);
      this._enterPhase4();
    } else if (target === 5) {
      this._fansDestroyed = 4;
      this._fansAliveMask = 0b110000;
      this._sink.lost = 4;
      this._sink.sinceLast = 4;
      this._sink.since4 = 4;
      this._ventOpenT = 1;
      this._ventHit = true;
      this._carrier.setVentOpen(1);
      this._enterPhase5();
    }

    this._syncCarrierPose(0);
    this._rebuildTargetLists();
  }

  _enterPhase1() {
    this._phase = 1;
    this._phaseT = 0;
    this._phaseIdleT = 0;
    this._carrier.setScanFlash(false, 0);
    this._waveLaunched = 1;
    this._waveTimer = 0;
    this._waveCleared[1] = false;
    this._waveCleared[2] = false;
    this._waveCleared[3] = false;
    this._fighters.launchWave(4, 1, this._pose, this._carrier.parts.hangars);
    if (!this._saidDogfight) {
      this._saidDogfight = true;
      this._say('dogfight');
    }
  }

  _enterPhase2() {
    this._phase = 2;
    this._phaseT = 0;
    this._phaseIdleT = 0;
    this._haruInside = false;

    // Scripted Rin shot splashing on the barrier
    const rinPos = this._tmpA.set(this._pose.pos.x - 1400, this._pose.pos.y + 380, this._pose.pos.z + 600);
    const dir = this._tmpB.subVectors(this._pose.pos, rinPos);
    const dist = dir.length() || 1;
    dir.multiplyScalar(1 / dist);
    const clipped = this.beamClip(rinPos, dir, dist);
    this._tmpC.copy(rinPos).addScaledVector(dir, clipped);
    if (this._ctx.wingShot) this._ctx.wingShot(1, rinPos, this._tmpC);
    if (!this._saidRinBarrier) {
      this._saidRinBarrier = true;
      this._say('rin_barrier');
    }
  }

  _enterPhase3() {
    this._phase = 3;
    this._phaseT = 0;
    this._phaseIdleT = 0;
    this._fighters.launchWave(4, 4, this._pose, this._carrier.parts.hangars);
    if (!this._saidLouvreRhythm) {
      this._saidLouvreRhythm = true;
      this._say('louvre_rhythm');
    }
  }

  _enterPhase4() {
    this._phase = 4;
    this._phaseT = 0;
    this._phaseIdleT = 0;
    clearBarSafe(this._ctx.bar);
    if (!this._saidVentOpen) {
      this._saidVentOpen = true;
      this._say('vent_open');
    }
    setMarkerSafe(this._ctx.marker, this._carrier.parts.vent.pos, 'VENT');
  }

  _enterPhase5() {
    this._phase = 5;
    this._phaseT = 0;
    this._phaseIdleT = 0;
    this._fallT = 0;
    this._chainTimer = 0;
    this._chainIdx = 0;
    clearMarkerSafe(this._ctx.marker);
    clearBarSafe(this._ctx.bar);
    if (this._ctx.holdWing) {
      this._ctx.holdWing(0, null);
      this._ctx.holdWing(1, null);
    }
  }

  _killEmitter(i) {
    const em = this._carrier.parts.emitters[i];
    if (!em || !em.alive) return;
    em.hp = 0;
    this._carrier.setEmitter(i, false);
    this._emittersAlive = Math.max(0, this._emittersAlive - 1);
    this._phaseIdleT = 0;
    if (this._ctx.explode) this._ctx.explode(em.pos, 36, 0xFF8833);
    this._burst.emit(em.pos, 'fire', this._pc ? 24 : 10, 1.3);
    this._say('emitter_down');

    if (this._emittersAlive === 0 && this._barrierUp) {
      this._barrierUp = false;
      this._carrier.barrier.startCollapse();
      if (!this._saidBarrierDown) {
        this._saidBarrierDown = true;
        this._say('barrier_down');
      }
      if (this._phase === 2) {
        this._enterPhase3();
      }
    }
  }

  _killFlak(i) {
    const fl = this._carrier.parts.flak[i];
    if (!fl || !fl.alive) return;
    fl.hp = 0;
    this._carrier.setFlakAlive(i, false);
    if (this._ctx.explode) this._ctx.explode(fl.pos, 18, 0xFF6622);
    this._burst.emit(fl.pos, 'fire', this._pc ? 14 : 6, 0.9);
  }

  _killFan(i) {
    const fan = this._carrier.parts.fans[i];
    if (!fan || !fan.alive) return;
    fan.hp = 0;
    fan.alive = false;
    fan.open = false;
    this._fansAliveMask &= ~(1 << i);
    this._fansDestroyed++;
    this._sink.lost = this._fansDestroyed;
    this._sink.sinceLast = 0;
    if (this._fansDestroyed === 4) this._sink.since4 = 0;
    this._phaseIdleT = 0;
    this._carrier.setFanOpen(i, 1);

    if (this._ctx.explode) this._ctx.explode(fan.pos, 42, 0xFF7722);
    this._burst.emit(fan.pos, 'fire', this._pc ? 28 : 12, 1.5);

    if (this._fansDestroyed === 1 || this._fansDestroyed === 4) {
      this._say('fan_down');
    }

    if (this._fansDestroyed >= 4 && this._phase === 3) {
      this._enterPhase4();
    }
  }

  _onVentHit() {
    if (this._ventHit) return;
    this._ventHit = true;
    this._phaseIdleT = 0;
    if (this._ctx.explode) this._ctx.explode(this._carrier.parts.vent.pos, 70, 0xFFBB55);
    this._burst.emit(this._carrier.parts.vent.pos, 'fire', this._pc ? 40 : 16, 2.0);
    if (!this._saidVentHit) {
      this._saidVentHit = true;
      this._say('vent_hit');
    }
    this._enterPhase5();
  }

  /**
   * Shorten every player laser to the first barrier crossing (stage-local P, unit D, length L).
   * Adds a ripple at the crossing point when clipped.
   */
  beamClip(P, D, L) {
    if (!this._barrierUp) return L;
    toLocal(this._pose, P, this._rayO);
    dirToLocal(this._pose, D, this._rayD);
    const t = rayBarrier(this._rayO, this._rayD, L);
    if (t < L) {
      this._clipHit.set(
        this._rayO.x + this._rayD.x * t,
        this._rayO.y + this._rayD.y * t,
        this._rayO.z + this._rayD.z * t,
      );
      this._carrier.barrier.addRipple(this._clipHit);
    }
    return t;
  }

  /**
   * Handle player beams against carrier weak points, hull, and fighters.
   * Host has already clipped L with beamClip.
   * Priority: vent (if open) -> open fans -> emitters -> flak -> hull; first hit wins.
   */
  beam(P, D, L, R = 4, thin = true) {
    if (L <= 0) return 0;
    const dmg = thin ? 12 * Math.max(1 / 60, this._lastDt) : 9999;
    let kills = 0;

    // 1. Check carrier parts in carrier space (if carrier has not split)
    if (!this._carrier.isSplit) {
      toLocal(this._pose, P, this._rayO);
      dirToLocal(this._pose, D, this._rayD);
      const ox = this._rayO.x, oy = this._rayO.y, oz = this._rayO.z;
      const dx = this._rayD.x, dy = this._rayD.y, dz = this._rayD.z;

      let bestT = Infinity;
      let bestKind = '';
      let bestIdx = -1;

      const p = this._carrier.parts;

      // (a) Vent opening box tested BEFORE hull box
      if (p.vent.open && !this._ventHit) {
        const tv = rayBox(
          ox, oy, oz, dx, dy, dz, L,
          VENT.x - VENT.w * 0.5, VENT.y - 12, VENT.z - VENT.l * 0.5,
          VENT.x + VENT.w * 0.5, VENT.y + 14, VENT.z + VENT.l * 0.5,
          this._tmpN,
        );
        if (tv < bestT) {
          bestT = tv;
          bestKind = 'vent';
          this._bestN.x = this._tmpN.x; this._bestN.y = this._tmpN.y; this._bestN.z = this._tmpN.z;
        }
      }

      // (b) Open lift fans
      for (let i = 0; i < p.fans.length; i++) {
        const f = p.fans[i];
        if (!f.alive || !f.open) continue;
        const tf = raySphere(ox, oy, oz, dx, dy, dz, L, f.localPos.x, f.localPos.y, f.localPos.z, f.r + R);
        if (tf < bestT) {
          bestT = tf;
          bestKind = 'fan';
          bestIdx = i;
        }
      }

      // (c) Emitters
      for (let i = 0; i < p.emitters.length; i++) {
        const e = p.emitters[i];
        if (!e.alive) continue;
        const te = raySphere(ox, oy, oz, dx, dy, dz, L, e.localPos.x, e.localPos.y, e.localPos.z, e.r + R);
        if (te < bestT) {
          bestT = te;
          bestKind = 'emitter';
          bestIdx = i;
        }
      }

      // (d) Flak guns
      for (let i = 0; i < p.flak.length; i++) {
        const fl = p.flak[i];
        if (!fl.alive) continue;
        const tfl = raySphere(ox, oy, oz, dx, dy, dz, L, fl.localPos.x, fl.localPos.y, fl.localPos.z, fl.r + R);
        if (tfl < bestT) {
          bestT = tfl;
          bestKind = 'flak';
          bestIdx = i;
        }
      }

      // (e) Hull boxes
      for (let k = 0; k < HULL_BOXES.length; k++) {
        const b = HULL_BOXES[k];
        const th = rayBox(ox, oy, oz, dx, dy, dz, L, b[0], b[1], b[2], b[3], b[4], b[5], this._tmpN);
        if (th < bestT) {
          bestT = th;
          bestKind = 'hull';
          this._bestN.x = this._tmpN.x; this._bestN.y = this._tmpN.y; this._bestN.z = this._tmpN.z;
        }
      }

      if (bestT < Infinity) {
        if (bestKind === 'vent') {
          if (!thin) {
            this._onVentHit();
            return 1;
          }
          // Thin laser on vent -> sparks only
          this._burst.emit(p.vent.pos, 'fire', this._pc ? 6 : 3, 0.7);
          return 0;
        }
        if (bestKind === 'fan') {
          const f = p.fans[bestIdx];
          f.hp -= dmg;
          if (f.hp <= 0) {
            this._killFan(bestIdx);
            kills++;
          }
          return kills;
        }
        if (bestKind === 'emitter') {
          const e = p.emitters[bestIdx];
          e.hp -= dmg;
          if (e.hp <= 0) {
            this._killEmitter(bestIdx);
            kills++;
          }
          return kills;
        }
        if (bestKind === 'flak') {
          const fl = p.flak[bestIdx];
          fl.hp -= dmg;
          if (fl.hp <= 0) {
            this._killFlak(bestIdx);
            kills++;
          }
          return kills;
        }
        if (bestKind === 'hull') {
          this._tmpA.set(ox + dx * bestT, oy + dy * bestT, oz + dz * bestT);
          toWorld(this._pose, this._tmpA, this._tmpB);
          this._burst.emit(this._tmpB, 'fire', this._pc ? 8 : 4, 0.8);
          if (!thin) {
            this._carrier.addScorch(this._tmpA, this._bestN);
            if (!this._saidArmorHold) {
              this._saidArmorHold = true;
              this._say('armor_hold');
            }
          }
          return 0;
        }
      }
    }

    // 2. Check enemy fighters in stage-local space
    const flist = this._fighters.fighters;
    for (let i = 0; i < flist.length; i++) {
      const f = flist[i];
      if (!f.alive) continue;
      const tf = raySphere(P.x, P.y, P.z, D.x, D.y, D.z, L, f.pos.x, f.pos.y, f.pos.z, f.r + R);
      if (tf < Infinity) {
        f.hp -= dmg;
        if (f.hp <= 0) {
          this.kill(f);
          kills++;
        }
      }
    }
    return kills;
  }

  /**
   * Called by StageHost when missiles or Rin snipe destroy a target from game.foes.
   */
  kill(t) {
    if (!t || !t.alive) return;
    if (t.kind === 'fighter') {
      t.alive = false;
      t.hp = 0;
      this._phaseIdleT = 0;
      if (this._ctx.explode) this._ctx.explode(t.pos, 20, 0xFF6A22);
      this._burst.emit(t.pos, 'fire', this._pc ? 18 : 8, 1.0);
    } else if (t.kind === 'emitter') {
      this._killEmitter(t.id);
    } else if (t.kind === 'flak') {
      this._killFlak(t.id);
    } else if (t.kind === 'fan') {
      if (t.open) this._killFan(t.id);
    } else if (t.kind === 'vent') {
      // Missiles only make sparks on the vent
      this._burst.emit(t.pos, 'fire', this._pc ? 8 : 4, 0.8);
    }
  }

  update(dt, playerOverride) {
    if (this._finished) return 'done';
    const d = Math.min(0.1, Math.max(0, dt || 0));
    this._lastDt = d || 1 / 60;
    const player = playerOverride || this._ctx.player;

    // 1. Advance time, carrier pose, toLocal matrix
    this._t += d;
    this._phaseT += d;
    this._phaseIdleT += d;
    this._syncCarrierPose(d);

    const quickDodged = this._readPlayer(player);

    // 2. Floor push and carrier collision (before anything else)
    if (this._pLocal.y < SOFT) {
      const a = floorPush(this._pLocal.y);
      if (a > 0 && this._ctx.push) this._ctx.push(0, a, 0);
      if (!this._saidLowAlt) {
        this._saidLowAlt = true;
        this._say('low_alt');
      }
    }

    if (this._hitCooldown > 0) this._hitCooldown -= d;
    if (!this._carrier.isSplit) {
      toLocal(this._pose, this._pLocal, this._cLocal);
      let hitCarrier = false;
      for (let iter = 0; iter < 3; iter++) {
        const depth = carrierPushOut(this._cLocal, PLAYER_R, this._pushN);
        if (depth <= 0) break;
        hitCarrier = true;
        this._cLocal.x += this._pushN.x * depth;
        this._cLocal.y += this._pushN.y * depth;
        this._cLocal.z += this._pushN.z * depth;
      }
      if (hitCarrier) {
        dirToWorld(this._pose, this._pushN, this._pushWorldN);
        if (this._ctx.push) {
          this._ctx.push(this._pushWorldN.x * 600, this._pushWorldN.y * 600, this._pushWorldN.z * 600);
        }
        // Slide player velocity along carrier surface
        if (player && (player.vel || player.velocity)) {
          const pv = player.vel || player.velocity;
          const relDot = (pv.x - this._pose.vel.x) * this._pushWorldN.x +
                         (pv.y - this._pose.vel.y) * this._pushWorldN.y +
                         (pv.z - this._pose.vel.z) * this._pushWorldN.z;
          if (relDot < 0) {
            pv.x -= this._pushWorldN.x * relDot;
            pv.y -= this._pushWorldN.y * relDot;
            pv.z -= this._pushWorldN.z * relDot;
          }
        }
        if (this._hitCooldown <= 0) {
          this._hitCooldown = 0.5;
          if (this._ctx.hitPlayer) this._ctx.hitPlayer(4, this._pLocal, 'carrier');
        }
      }
    }

    // Idle hint (once per phase after 40 s with no progress)
    if (this._phaseIdleT >= 40 && !this._idleHintSaid[this._phase] && this._phase < 5) {
      this._idleHintSaid[this._phase] = 1;
      this._say('idle_hint');
    }

    // 3..8. Phase logic
    if (this._phase === 0) {
      const dist = this._pLocal.distanceTo(this._pose.pos);
      if (!this._saidScan && (this._phaseT >= 4.0 || dist <= 6800)) {
        this._saidScan = true;
        this._say('mio_scan');
      }
      this._carrier.setScanFlash(this._saidScan && this._phaseT < 10.0, this._t);
      if (dist <= 6000) {
        this._enterPhase1();
      }
    } else if (this._phase === 1) {
      this._waveTimer += d;
      // Check wave clears (waves 1, 2, 3)
      for (let w = 1; w <= this._waveLaunched; w++) {
        if (!this._waveCleared[w] && this._fighters.aliveCount(w) === 0) {
          this._waveCleared[w] = true;
          this._phaseIdleT = 0;
          this._say('wave_clear');
        }
      }
      // Launch next wave when current wave alive <= 1 or 50 s passed
      if (this._waveLaunched < 3) {
        const curAlive = this._fighters.aliveCount(this._waveLaunched);
        if (curAlive <= 1 || this._waveTimer >= 50) {
          this._waveLaunched++;
          this._waveTimer = 0;
          this._fighters.launchWave(6, this._waveLaunched, this._pose, this._carrier.parts.hangars);
        }
      } else if (this._waveCleared[1] && this._waveCleared[2] && this._waveCleared[3]) {
        this._enterPhase2();
      }
    } else if (this._phase === 2) {
      if (!this._saidMioBarrier && this._phaseT >= 1.0) {
        this._saidMioBarrier = true;
        this._say('mio_barrier');
      }
      // Mark first alive emitter
      for (let i = 0; i < 4; i++) {
        if (this._carrier.parts.emitters[i].alive) {
          if (this._saidMioBarrier) setMarkerSafe(this._ctx.marker, this._carrier.parts.emitters[i].pos, 'EMITTER');
          break;
        }
      }
      // Player inside barrier -> Haru dives in as decoy
      toLocal(this._pose, this._pLocal, this._cLocal);
      if (insideBarrier(this._cLocal) && !this._haruInside) {
        this._haruInside = true;
        if (!this._saidHaruInside) {
          this._saidHaruInside = true;
          this._say('haru_inside');
        }
      }
      if (this._haruInside && this._ctx.holdWing) {
        this._haruSweepZ += this._haruSweepDir * 80 * d;
        if (this._haruSweepZ > 500) { this._haruSweepZ = 500; this._haruSweepDir = -1; }
        else if (this._haruSweepZ < -500) { this._haruSweepZ = -500; this._haruSweepDir = 1; }
        this._haruLocal.set(0, 120, this._haruSweepZ);
        toWorld(this._pose, this._haruLocal, this._haruGoal);
        this._haruLocal.set(0, 120, this._haruSweepZ + this._haruSweepDir * 120);
        toWorld(this._pose, this._haruLocal, this._haruLook);
        this._ctx.holdWing(0, this._haruGoal, this._haruLook, 'carrier');
      }

      // Flak proximity puffs (every 1.5 s per living gun within 1200 m; shake only within 40 m)
      const flaks = this._carrier.parts.flak;
      for (let i = 0; i < flaks.length; i++) {
        const fl = flaks[i];
        if (!fl.alive) continue;
        fl.fireCD -= d;
        if (fl.fireCD <= 0) {
          const dSq = fl.pos.distanceToSquared(this._pLocal);
          if (dSq < 1200 * 1200) {
            fl.fireCD = 1.5;
            // Puff near player
            this._flakTarget.set(
              this._pLocal.x + (((i * 37) % 60) - 30),
              this._pLocal.y + (((i * 23) % 40) - 20),
              this._pLocal.z + (((i * 53) % 60) - 30),
            );
            this._burst.emit(this._flakTarget, 'soot', this._pc ? 6 : 3, 1.1);
            if (this._flakTarget.distanceToSquared(this._pLocal) <= 1600 && this._ctx.shake) {
              this._ctx.shake(0.15);
            }
          }
        }
      }
    } else if (this._phase === 3) {
      // Louvre timing & fan open state
      const fans = this._carrier.parts.fans;
      let nearestOpenIdx = -1;
      let nearestOpenDistSq = Infinity;
      for (let i = 0; i < fans.length; i++) {
        const f = fans[i];
        if (!f.alive) {
          // Burning plume on destroyed fan
          this._plume.update(d * 0.25, f.pos, this._pose.vel);
          continue;
        }
        const k = louvreK(i, this._t);
        f.open = fanOpen(i, this._t);
        this._carrier.setFanOpen(i, k);

        if (f.open) {
          const dSq = f.pos.distanceToSquared(this._pLocal);
          if (dSq < nearestOpenDistSq) {
            nearestOpenDistSq = dSq;
            nearestOpenIdx = i;
          }
          // First time an open fan is within 600 m and in front of player
          if (!this._saidLouvreOpen && dSq <= 600 * 600) {
            this._tmpA.subVectors(f.pos, this._pLocal).normalize();
            if (this._tmpA.dot(this._pFwd) > 0.3) {
              this._saidLouvreOpen = true;
              this._say('louvre_open');
            }
          }
        }
      }
      setBarSafe(this._ctx.bar, louvreBar(this._t, this._fansAliveMask), 'LOUVRE');

      // Haru holds under belly (y -200 local) near nearest open fan
      if (this._ctx.holdWing) {
        const idx = nearestOpenIdx >= 0 ? nearestOpenIdx : 0;
        const fd = FANS[idx];
        this._haruLocal.set(fd.x, -200, fd.z);
        toWorld(this._pose, this._haruLocal, this._haruGoal);
        this._haruLocal.set(fd.x, -80, fd.z);
        toWorld(this._pose, this._haruLocal, this._haruLook);
        this._ctx.holdWing(0, this._haruGoal, this._haruLook, 'carrier');
      }
    } else if (this._phase === 4) {
      if (this._ventOpenT < 1) {
        this._ventOpenT = Math.min(1, this._ventOpenT + d * 0.5);
        this._carrier.setVentOpen(this._ventOpenT);
      }
      setMarkerSafe(this._ctx.marker, this._carrier.parts.vent.pos, 'VENT');
      if (this._ctx.holdWing) this._ctx.holdWing(0, null);
    } else if (this._phase === 5) {
      this._fallT += d;
      // 0..6 s: chain explosions from vent outward every 0.3 s
      if (this._fallT < 6.0) {
        this._chainTimer -= d;
        if (this._chainTimer <= 0) {
          this._chainTimer = 0.3;
          this._chainIdx++;
          const zOff = (this._chainIdx % 2 === 0 ? 1 : -1) * Math.min(540, this._chainIdx * 42);
          this._tmpA.set(((this._chainIdx * 47) % 160) - 80, 60, VENT.z + zOff);
          toWorld(this._pose, this._tmpA, this._tmpB);
          if (this._ctx.explode) this._ctx.explode(this._tmpB, 45, 0xFF8833);
          this._burst.emit(this._tmpB, 'fire', this._pc ? 14 : 6, 1.5);
        }
      } else {
        // Split at 6 s into 3 tumbling pieces falling under gravity 9.8
        if (!this._carrier.isSplit) {
          this._carrier.split(this._pose.vel);
        }
        const pieces = this._carrier.parts.pieces;
        for (let i = 0; i < pieces.length; i++) {
          const pcObj = pieces[i];
          if (pcObj.splashed) continue;
          pcObj.vel.y -= 9.8 * d;
          pcObj.group.position.x += pcObj.vel.x * d;
          pcObj.group.position.y += pcObj.vel.y * d;
          pcObj.group.position.z += pcObj.vel.z * d;
          pcObj.group.rotation.x += pcObj.ang.x * d;
          pcObj.group.rotation.y += pcObj.ang.y * d;
          pcObj.group.rotation.z += pcObj.ang.z * d;

          // World pos of piece center (approximate from carrier group pos + piece local offset)
          this._tmpA.copy(this._carrier.group.position).add(pcObj.group.position);
          this._plume.update(d * 0.35, this._tmpA, pcObj.vel);

          if (this._tmpA.y <= 0) {
            pcObj.splashed = true;
            this._tmpA.y = 2;
            this._burst.emit(this._tmpA, 'steam', this._pc ? 40 : 16, 4.5);
            const ring = this._splashRings[i];
            ring.active = true;
            ring.age = 0;
            ring.mesh.position.set(this._tmpA.x, 4, this._tmpA.z);
            ring.mesh.scale.set(1, 1, 1);
            ring.mesh.visible = true;
          }
        }
      }

      // Animate expanding splash rings at y = 0
      for (let i = 0; i < 3; i++) {
        const r = this._splashRings[i];
        if (!r.active) continue;
        r.age += d;
        const sc = 1 + r.age * 16;
        r.mesh.scale.set(sc, 1, sc);
        r.mat.opacity = Math.max(0, 0.85 * (1 - r.age / 8.0));
        if (r.age >= 8.0) {
          r.active = false;
          r.mesh.visible = false;
        }
      }

      // After 20 s: climb order + upward assist when pointing up
      if (this._fallT >= 20.0) {
        if (!this._saidClimb) {
          this._saidClimb = true;
          this._say('climb');
        }
        this._tmpA.set(this._pLocal.x, CLIMB_KM * 1000 + 500, this._pLocal.z);
        setMarkerSafe(this._ctx.marker, this._tmpA, 'CLIMB');
        if (this._pFwd.y > 0.5 && this._ctx.push) {
          this._ctx.push(0, 20, 0);
        }
      }

      // Check climb completion at 15 km
      const camY = (this._stage && this._stage.cam) ? this._stage.cam.position.y : this._pLocal.y;
      const altM = Math.max(camY, this._pLocal.y);
      if (altM >= CLIMB_KM * 1000) {
        if (!this._finishSaid) {
          this._finishSaid = true;
          this._say('finish');
        }
        const talking = this._ctx.talking ? this._ctx.talking() : false;
        if (!talking) {
          this._finished = true;
          if (this._ctx.end) this._ctx.end('clear');
          return 'done';
        }
      }
    }

    // 9. Wingmen in formation when not explicitly held
    if (this._phase !== 2 && this._phase !== 3 && this._ctx.holdWing) {
      this._ctx.holdWing(0, null);
    }

    // Update fighters & missiles
    const allowMissiles = (this._phase === 1 && this._waveLaunched >= 2) || this._phase === 3;
    this._fighterState.playerQuickDodged = quickDodged;
    this._fighterState.allowMissiles = allowMissiles;
    this._fighterState.haruPos = (this._ctx.wing && this._ctx.wing[0] && this._ctx.wing[0].pos) ? this._ctx.wing[0].pos : null;
    this._fighters.update(d, this._fighterState);

    // Update carrier visuals, FX, sea, clouds, sky altitude
    const cam = (this._stage && this._stage.cam) || this._ctx.camera || null;
    const camPos = cam ? cam.position : this._pLocal;
    const altKm = Math.max(0, camPos.y) * 0.001;

    this._carrier.update(d, this._t, camPos);
    this._burst.update(d);
    this._plume.update(d, null, null);

    if (this._stage && this._stage.sky && this._stage.sky.setAltitudeKm) {
      this._stage.sky.setAltitudeKm(altKm);
    }
    if (this._sea) {
      this._sea.update(d, cam, altKm);
    }
    if (this._clouds) {
      this._clouds.update(d, cam || this._pLocal, this._stage ? this._stage.fogU : null, this._baseFogDensity, this._ctx.sfx);
    }

    this._rebuildTargetLists();
    return 'run';
  }

  dispose() {
    clearMarkerSafe(this._ctx.marker);
    clearBarSafe(this._ctx.bar);
    if (this._sceneRoot) {
      this._sceneRoot.remove(this._fighters.group, this._burst.mesh, this._plume.mesh);
      if (this._ownsCarrier) this._sceneRoot.remove(this._carrier.group);
      for (let i = 0; i < 3; i++) this._sceneRoot.remove(this._splashRings[i].mesh);
    }
    this._fighters.dispose();
    this._burst.dispose();
    this._plume.dispose();
    if (this._ownsCarrier) this._carrier.dispose();
    this._splashGeo.dispose();
    for (let i = 0; i < 3; i++) this._splashRings[i].mat.dispose();
  }
}
