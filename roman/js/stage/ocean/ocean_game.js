// Glue (game): StageGame implementation for the bright-ocean stage (`ocean`, AZURE SPAN / AZURE BREAK).
// Connects actors, cine, flow, and world in the exact per-frame order. No meshes, no magic numbers.

import { CONFIG } from './ocean_config.js';
import { FLOOR, SPAWN } from './ocean_math.js';
import { createOceanActors } from './ocean_actors.js';
import { createOceanCine } from './ocean_cine.js';
import { createOceanFlow } from './ocean_flow.js';

export class OceanGame {
  constructor(ctx, parts = {}) {
    this._ctx = ctx;
    this._THREE = ctx.THREE;
    this._pc = ctx.pc != null ? !!ctx.pc : !ctx.phone;
    this._stage = parts.stage || null;
    this._sea = parts.sea || null;
    this._clouds = parts.clouds || null;
    this._baseFogDensity = parts.baseFogDensity ?? CONFIG.fog.baseDensity;
    this._sceneRoot = (this._stage && this._stage.scene) || ctx.stageScene || ctx.scene || null;

    this._actors = createOceanActors(this._THREE, {
      pc: this._pc,
      carrier: parts.carrier || null,
      sceneRoot: this._sceneRoot,
    });
    this._cine = createOceanCine(this._THREE, {
      pc: this._pc,
      sceneRoot: this._sceneRoot,
      carrier: this._actors.carrier,
      burst: this._actors.burst,
      plume: this._actors.plume,
    });
    this._flow = createOceanFlow(ctx, {
      actors: this._actors,
      cine: this._cine,
    });

    this._t = 0;
    this._lastDt = CONFIG.flow.defaultDt;

    // Preallocated scratch vectors for player input reading (zero per-frame allocation)
    this._pLocal = new this._THREE.Vector3();
    this._pVel = new this._THREE.Vector3();
    this._pFwd = new this._THREE.Vector3(0, 0, -1);
    this._prevVel = new this._THREE.Vector3();
    this._tmpA = new this._THREE.Vector3();
    this._hasPrevVel = false;

    this._onActorEvent = (type, payload) => this._flow.onActorEvent(type, payload);
    this._fighterState = {
      playerPos: this._pLocal,
      playerVel: this._pVel,
      playerQuickDodged: false,
      haruPos: null,
      carrierPos: this._actors.pose.pos,
      allowMissiles: false,
      ctx: this._ctx,
      onSunBreak: () => this._flow.onActorEvent('sun_break', 0),
      onFirstMissile: () => this._flow.onActorEvent('missile_first', 0),
      burst: this._actors.burst,
    };

    // Initial pose & target list sync
    this._actors.syncPose(0, 0);
    this._actors.rebuildTargetLists();
  }

  get phase() { return this._flow.phase; }
  get foes() { return this._actors.foes; }
  get rinFoes() { return this._actors.rinFoes; }
  get props() { return this._actors.props; }
  get carrier() { return this._actors.carrier; }
  get fighters() { return this._actors.fighters; }
  get pose() { return this._actors.pose; }

  groundAt() { return FLOOR; }

  particleCount() {
    return this._actors.particleCount();
  }

  onStepDown(step) {
    const sd = CONFIG.flow.stepDown;
    if (step >= 1) {
      this._actors.setParticleScale(step === 1 ? sd.partScale1 : sd.partScale2);
    }
    if (step >= 2 && this._clouds) {
      this._clouds.setDetailScale(step === 2 ? sd.cloudScale2 : sd.cloudScale3);
    }
    if (step >= 3 && this._stage && this._stage.setShadowEnabled) {
      this._stage.setShadowEnabled(false);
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
      this._pLocal.set(SPAWN.x, SPAWN.y, SPAWN.z);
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

    let qd = !!(player && (player.dodging || player.dodgeT > 0 || player.quickDodged || player.qb || player.dodgeEvent));
    if (!qd && this._hasPrevVel) {
      const dv = this._tmpA.subVectors(this._pVel, this._prevVel).length();
      if (dv > CONFIG.flow.quickDodgeDv) qd = true;
    }
    this._prevVel.copy(this._pVel);
    this._hasPrevVel = true;
    return qd;
  }

  start() {
    this._t = 0;
    this._flow.start();
  }

  jump(n) {
    this._flow.jump(n);
  }

  beamClip(P, D, L) {
    return this._actors.beamClip(P, D, L);
  }

  beam(P, D, L, R = CONFIG.flow.defaultBeamR, thin = true) {
    return this._actors.beam(P, D, L, R, thin, this._lastDt, this._ctx, this._onActorEvent);
  }

  kill(t) {
    this._actors.kill(t, this._ctx, this._onActorEvent);
  }

  update(dt, playerOverride) {
    if (this._flow.finished) return 'done';
    const d = Math.min(CONFIG.flow.dtCap, Math.max(0, dt || 0));
    this._lastDt = d || CONFIG.flow.defaultDt;
    const player = playerOverride || this._ctx.player;

    // 1. Advance time & carrier pose
    this._t += d;
    this._actors.syncPose(this._t, d);
    const quickDodged = this._readPlayer(player);

    // 2. Floor push and carrier hull collision
    this._flow.checkFloorPush(this._pLocal);
    this._actors.resolveCarrierCollision(this._pLocal, player, d, this._ctx);

    // 3..9. Phase logic, cine, wingmen, completion
    const cam = (this._stage && this._stage.cam) || this._ctx.camera || null;
    const camY = (this._stage && this._stage.cam) ? this._stage.cam.position.y : this._pLocal.y;
    const status = this._flow.update(d, this._t, this._pLocal, this._pFwd, camY);
    if (status === 'done') return 'done';

    // Update fighters & missiles
    this._fighterState.playerQuickDodged = quickDodged;
    this._fighterState.allowMissiles = this._flow.allowMissiles;
    this._fighterState.haruPos = (this._ctx.wing && this._ctx.wing[0] && this._ctx.wing[0].pos) ? this._ctx.wing[0].pos : null;
    this._actors.updateFighters(d, this._fighterState);

    // Update carrier visuals, FX, sea, clouds, sky altitude
    const camPos = cam ? cam.position : this._pLocal;
    const altKm = Math.max(0, camPos.y) * CONFIG.sea.altScale;

    this._actors.updateVisuals(d, this._t, camPos);
    if (this._stage && this._stage.sky && this._stage.sky.setAltitudeKm) {
      this._stage.sky.setAltitudeKm(altKm);
    }
    if (this._sea) {
      this._sea.update(d, cam, altKm);
    }
    if (this._clouds) {
      this._clouds.update(d, cam || this._pLocal, this._stage ? this._stage.fogU : null, this._baseFogDensity, this._ctx.sfx);
    }

    this._actors.rebuildTargetLists();
    return 'run';
  }

  dispose() {
    this._flow.dispose();
    this._cine.dispose();
    this._actors.dispose();
  }
}
