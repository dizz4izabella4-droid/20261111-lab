// comet_game.js — Glue (StageGame) for COLD WAKE (stage id: comet).
// Implements StageGame per 60 §6 and G28 Step 7:
//   update(dt) order: 7a zone/fog -> 7b jets/push -> 7c ping -> 7d rig/skimmers
//                     -> 7e collision/standing -> 7f cine -> 7g flow.
//   beam(P, D, L, R, thin, hit): clip L at 7 nucleus spheres, then core -> cables -> turrets -> skimmers -> ice chunks.
// Zero per-frame allocations; zero tunable number literals.

import { CONFIG } from './comet_config.js';
import { CometFlow } from './comet_flow.js';

export class CometGame {
  constructor(ctx, parts) {
    this.ctx = ctx;
    this.THREE = ctx.THREE;
    this.parts = parts;
    this.world = parts.world;
    this.jets = parts.jets;
    this.rig = parts.rig;
    this.skimmers = parts.skimmers;
    this.ping = parts.ping;
    this.cine = parts.cine;
    this.perfPoints = parts.perfPoints || [];

    if (this.cine) {
      this.cine.ctx = ctx;
    }

    this.flow = new CometFlow({
      ctx,
      world: this.world,
      jets: this.jets,
      rig: this.rig,
      skimmers: this.skimmers,
      ping: this.ping,
      cine: this.cine,
    });

    // Flat lockable foes array built once (zero per-frame allocation)
    this._foes = [];
    if (this.skimmers && Array.isArray(this.skimmers.units)) {
      for (let i = 0; i < this.skimmers.units.length; i++) {
        this._foes.push(this.skimmers.units[i]);
      }
    }
    if (this.rig && Array.isArray(this.rig.turrets)) {
      for (let i = 0; i < this.rig.turrets.length; i++) {
        this._foes.push(this.rig.turrets[i]);
      }
    }

    // Preallocated scratch objects (zero per-frame allocation)
    const T = this.THREE;
    this._pLocal = new T.Vector3();
    this._pVel = new T.Vector3();
    this._jetPush = new T.Vector3();
    this._colPush = new T.Vector3();
    this._rockPush = new T.Vector3();
    this._relVel = new T.Vector3();
    this._localCam = {
      position: new T.Vector3(),
      quaternion: new T.Quaternion(),
    };
    this._zoneInfo = {
      zone: 'outside',
      near: CONFIG.fog.outside.near,
      far: CONFIG.fog.outside.far,
      color: CONFIG.fog.outside.color,
      inFog: false,
      along: 0,
      side: 0,
    };
    this._nearestOut = {
      point: new T.Vector3(),
      normal: new T.Vector3(),
      vel: new T.Vector3(),
      dist: Infinity,
    };
    this._chunkNearest = {
      point: new T.Vector3(),
      normal: new T.Vector3(),
      vel: new T.Vector3(),
      dist: Infinity,
    };

    // Bound zero-damage hit callback (Prohibition 6: hits only shake)
    this._onHitPlayer = (_dmg, localPos, kind) => {
      if (this.ctx && typeof this.ctx.hitPlayer === 'function') {
        this.ctx.hitPlayer(0, localPos, kind);
      }
      if (this.ctx && typeof this.ctx.shake === 'function') {
        this.ctx.shake(CONFIG.collide.shakeAmount);
      }
    };
  }

  get phase() {
    return this.flow.phase;
  }

  get foes() {
    return this._foes;
  }

  get rinFoes() {
    return this.flow.rinFoes;
  }

  get props() {
    return null;
  }

  particleCount() {
    const j = this.jets ? this.jets.particleCount : 0;
    const d = this.world && this.world.dust ? this.world.dust.alive : 0;
    const c = this.cine ? this.cine.particleCount : 0;
    return j + d + c;
  }

  start() {
    if (this.world && this.world.colliders) {
      this.world.colliders.update(CONFIG.math.defaultDt);
    }
    this.flow.start();
  }

  jump(n) {
    this.flow.jump(n);
  }

  kill(t) {
    if (!t || !t.alive) return false;
    let killed = false;
    if (t.kind === 'skimmer' && this.skimmers) {
      killed = this.skimmers.kill(t);
    } else if (t.kind === 'turret' && this.rig) {
      killed = this.rig.hitTurret(t, t.maxHp);
    }
    if (killed) {
      this.flow.notifyProgress();
      if (this.ctx && typeof this.ctx.explode === 'function') {
        this.ctx.explode(t.localPos, CONFIG.cine.explosionSizeSmall);
      }
    }
    return killed;
  }

  /**
   * Clip beam length L against the 7 nucleus spheres (nearest ray-sphere hit).
   */
  _clipNucleus(P, D, L) {
    let best = L;
    const spheres = CONFIG.nucleus.spheres;
    for (let i = 0; i < spheres.length; i++) {
      const [cx, cy, cz, r] = spheres[i];
      const ox = P.x - cx;
      const oy = P.y - cy;
      const oz = P.z - cz;
      const b = ox * D.x + oy * D.y + oz * D.z;
      const c = ox * ox + oy * oy + oz * oz - r * r;
      if (c > 0 && b > 0) continue;
      const disc = b * b - c;
      if (disc < 0) continue;
      const sq = Math.sqrt(disc);
      let t = -b - sq;
      if (t < 0) t = -b + sq;
      if (t >= 0 && t < best) best = t;
    }
    return best;
  }

  beamClip(P, D, L) {
    return this._clipNucleus(P, D, L);
  }

  /**
   * Stage-local beam routing per G28 Step 7:
   *   1. Clip L at nucleus spheres.
   *   2. Core (thick only, after flip) -> cable capsules -> turrets -> skimmers -> ice chunks.
   */
  beam(P, D, L, R, thin, _hit) {
    const clippedL = this._clipNucleus(P, D, L);
    let broken = 0;

    // 1-3: Core, cables, turrets
    if (this.rig) {
      const res = this.rig.beamTest(P, D, clippedL, R, thin);
      broken += res.broken;
      if (res.broken > 0) this.flow.notifyProgress();
    }

    // 4: Skimmers
    if (this.skimmers) {
      const skBroken = this.skimmers.beamTest(P, D, clippedL, R);
      broken += skBroken;
      if (skBroken > 0) this.flow.notifyProgress();
    }

    // 5: Ice chunks (thick splits big ones)
    if (!thin && this.world && typeof this.world.splitBigChunkBeam === 'function') {
      const chunksBroken = this.world.splitBigChunkBeam(P, D, clippedL, R);
      broken += chunksBroken;
      if (chunksBroken > 0) {
        this.flow.onIceSplit();
      }
    }

    return broken;
  }

  update(dt) {
    if (dt <= 0) return this.flow.done ? 'done' : 'run';

    const pl = this.ctx.player;
    const base = this.ctx.base;
    if (pl && pl.pos) {
      this._pLocal.copy(pl.pos);
      if (base) this._pLocal.sub(base);
    } else {
      this._pLocal.set(CONFIG.spawn[0], CONFIG.spawn[1], CONFIG.spawn[2]);
    }
    if (pl && pl.vel) {
      this._pVel.copy(pl.vel);
    } else {
      this._pVel.set(0, 0, 0);
    }

    const cam = this.ctx.camera;
    if (cam && cam.position && cam.quaternion) {
      this._localCam.position.copy(cam.position);
      if (base) this._localCam.position.sub(base);
      this._localCam.quaternion.copy(cam.quaternion);
    } else {
      this._localCam.position.copy(this._pLocal);
      this._localCam.quaternion.identity();
    }

    // 7a. world.zoneAt and ctx.fogRange(near, far, color)
    this.world.zoneAt(this._pLocal, this._zoneInfo);
    if (typeof this.ctx.fogRange === 'function') {
      this.ctx.fogRange(this._zoneInfo.near, this._zoneInfo.far, this._zoneInfo.color);
    }
    this.world.update(dt, this._localCam, this._zoneInfo);

    // 7b. jets.update; ctx.push(jets.pushAt(player))
    this.jets.update(dt);
    this.jets.pushAt(this._pLocal, this._jetPush);
    if (this._jetPush.lengthSq() > CONFIG.math.smallEps) {
      if (typeof this.ctx.push === 'function') {
        this.ctx.push(this._jetPush.x, this._jetPush.y, this._jetPush.z);
      }
      this.flow.onJetPush(this._pVel, this._jetPush);
    }
    this.world.carryChunksInJets(dt, this.jets);

    // 7c. ping.update
    this.ping.update(dt, this._pLocal, this._localCam, this.skimmers, this.rig);

    // 7d. rig.update, skimmers.update
    this.rig.update(dt, this._pLocal, this._pVel, this._onHitPlayer);
    this.skimmers.update(dt, this._pLocal, this._onHitPlayer);

    // 7e. collision push-out and standing (design §8, world colliders)
    const cCfg = CONFIG.collide;
    this.world.colliders.update(dt);

    let standing = false;
    if (pl && pl.form === 'ms' && !pl.boosting && typeof this.ctx.surface === 'function') {
      const standReach = cCfg.playerRadius + cCfg.standMaxDist;
      const onNucleus = this.world.colliders.nearest(this._pLocal, standReach, this._nearestOut);
      if (onNucleus) {
        this._relVel.copy(this._pVel).sub(this._nearestOut.vel);
        if (this._relVel.length() <= cCfg.standMaxRelSpeed) {
          this.ctx.surface(this._nearestOut.point, this._nearestOut.normal, this._nearestOut.vel);
          standing = true;
          this.flow.onStandComet();
        }
      }
      if (!standing && this.world.nearestChunkSurface(this._pLocal, standReach, this._chunkNearest)) {
        this._relVel.copy(this._pVel).sub(this._chunkNearest.vel);
        if (this._relVel.length() <= cCfg.standMaxRelSpeed) {
          this.ctx.surface(this._chunkNearest.point, this._chunkNearest.normal, this._chunkNearest.vel);
          standing = true;
        }
      }
      if (!standing) {
        this.ctx.surface(null);
      }
    }

    if (!standing) {
      if (this.world.colliders.push(this._pLocal, cCfg.playerRadius, this._colPush)) {
        const pen = this._colPush.length();
        if (typeof this.ctx.push === 'function') {
          this.ctx.push(
            this._colPush.x * cCfg.pushGain,
            this._colPush.y * cCfg.pushGain,
            this._colPush.z * cCfg.pushGain,
          );
        }
        if (pen > cCfg.shakeOverlap) {
          this._onHitPlayer(0, this._pLocal, 'collide');
        }
      }
      if (this.world.chunks.push(this._pLocal, cCfg.playerRadius, this._rockPush)) {
        const pen = this._rockPush.length();
        if (typeof this.ctx.push === 'function') {
          this.ctx.push(
            this._rockPush.x * cCfg.pushGain,
            this._rockPush.y * cCfg.pushGain,
            this._rockPush.z * cCfg.pushGain,
          );
        }
        if (pen > cCfg.shakeOverlap) {
          this._onHitPlayer(0, this._pLocal, 'chunk');
        }
      }
    }

    // 7f. cine.update
    this.cine.update(dt, this._localCam.position);

    // 7g. flow.update (phases, keys, wingmen, markers, bars)
    return this.flow.update(dt, this._pLocal, this._zoneInfo);
  }

  dispose() {
    if (this.cine) this.cine.dispose();
    if (this.ping) this.ping.dispose();
    if (this.skimmers) this.skimmers.dispose();
    if (this.rig) this.rig.dispose();
    if (this.jets) this.jets.dispose();
    if (this.world) this.world.dispose();
  }
}
