// comet_skimmers.js — Layer 3 (actor) for COLD WAKE (stage id: comet).
// Pale-grey swarm skimmers that hide in the comet fog (500..1500 m) and attack in passes,
// firing red bolts via stage_foes SwarmGroup and BoltPool. Knows nothing about phases or lines.

import { CONFIG, TIER } from './comet_config.js';
import { SwarmGroup, BoltPool } from '../stage_foes.js';

export class CometSkimmers {
  constructor(THREE, tier = TIER.pc, base = null) {
    this.THREE = THREE;
    this.tier = tier || TIER.pc;
    this.base = base ? base.clone() : new THREE.Vector3();
    this.group = new THREE.Group();
    this.group.name = 'comet_skimmers_root';

    const sCfg = CONFIG.skimmers;
    const totalCap = sCfg.wave1Count + sCfg.wave2Count + sCfg.phase3Count;

    this._swarm = new SwarmGroup(THREE, {
      count: totalCap,
      base: this.base,
      pc: this.tier.pc,
      spread: sCfg.spawnSpread,
    });
    // Pale grey coat per design §5
    if (this._swarm._bodyMat && this._swarm._bodyMat.color) {
      this._swarm._bodyMat.color.setHex(sCfg.coatColor);
    }
    this.group.add(this._swarm.group);

    this.bolts = new BoltPool(THREE, { pc: this.tier.pc, max: this.tier.boltPool });
    this.group.add(this.bolts.mesh);

    // Lightweight outline proxy meshes (visible only during Mio's ping outline)
    this._proxyGeo = new THREE.BoxGeometry(sCfg.wingW, sCfg.bodyH, sCfg.bodyD);
    this._proxyMat = new THREE.MeshBasicMaterial({
      color: sCfg.coatColor,
      colorWrite: false,
      depthWrite: false,
    });

    this._rng = sCfg.seed >>> 0;
    this._t = 0;
    this._outlineActive = false;

    this.units = this._swarm.units;
    this.spawnedCount = 0;
    this.totalKilled = 0;
    this.waveCount = 0;

    // Initialize all slots as inactive until spawnWave() is called
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      u.alive = false;
      u.hp = sCfg.hp;
      u.maxHp = sCfg.hp;
      u.r = sCfg.r;
      u.rin = true;
      u.kind = 'skimmer';
      u.attackTimer = sCfg.attackInterval * this._rand();
      u.attacking = false;
      u.fireCd = sCfg.boltFireEvery * this._rand();
      u.orbitAngle = this._rand() * CONFIG.math.fullCircleRad;
      u.orbitElev = (this._rand() - 0.5) * 0.5;

      const proxy = new THREE.Mesh(this._proxyGeo, this._proxyMat);
      proxy.visible = false;
      proxy.name = `comet_skimmer_proxy_${i}`;
      this.group.add(proxy);
      u.outlineMesh = proxy;
    }

    this._swarm._syncMatrices();

    // Scratch vectors (zero per-frame allocation)
    this._dir = new THREE.Vector3();
    this._side = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this._goal = new THREE.Vector3();
  }

  _rand() {
    this._rng = (this._rng * CONFIG.math.lcgMul + CONFIG.math.lcgAdd) >>> 0;
    return (this._rng >>> CONFIG.math.lcgShift) / CONFIG.math.lcgDiv;
  }

  get aliveCount() {
    let n = 0;
    for (let i = 0; i < this.units.length; i++) {
      if (this.units[i].alive) n++;
    }
    return n;
  }

  /**
   * Activate `count` inactive skimmer slots around `centerLocal` within `spread`.
   */
  spawnWave(count, centerLocal, spread = CONFIG.skimmers.spawnSpread) {
    const sCfg = CONFIG.skimmers;
    const cx = centerLocal ? centerLocal.x : 0;
    const cy = centerLocal ? centerLocal.y : 0;
    const cz = centerLocal ? centerLocal.z : 0;
    let spawned = 0;

    for (let i = 0; i < this.units.length && spawned < count; i++) {
      const u = this.units[i];
      if (u.alive || u.spawnedOnce) continue;
      const ang = (spawned / Math.max(1, count)) * CONFIG.math.fullCircleRad + this._rand() * 0.5;
      const dist = spread * (0.5 + this._rand() * 0.5);
      const elev = (this._rand() - 0.5) * spread;
      u.localPos.set(cx + Math.cos(ang) * dist, cy + elev, cz + Math.sin(ang) * dist);
      u.pos.copy(u.localPos).add(this.base);
      u.vel.set(0, 0, 0);
      u.hp = sCfg.hp;
      u.alive = true;
      u.spawnedOnce = true;
      u.attacking = false;
      u.attackTimer = sCfg.attackInterval * (0.5 + this._rand() * 0.5);
      u.fireCd = sCfg.boltFireEvery * (0.5 + this._rand() * 0.5);
      u.outlineMesh.position.copy(u.localPos);
      u.outlineMesh.visible = this._outlineActive;
      spawned++;
      this.spawnedCount++;
    }

    if (spawned > 0) {
      this.waveCount++;
      this._swarm._syncMatrices();
    }
    return spawned;
  }

  setOutlineActive(on) {
    this._outlineActive = !!on;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      u.outlineMesh.visible = this._outlineActive && u.alive;
    }
  }

  kill(u) {
    if (!u || !u.alive) return false;
    const ok = this._swarm.kill(u);
    if (ok) {
      u.outlineMesh.visible = false;
      this.totalKilled++;
    }
    return ok;
  }

  hit(u, dmg = 1) {
    if (!u || !u.alive) return false;
    u.hp -= dmg;
    if (u.hp <= 0) {
      return this.kill(u);
    }
    return false;
  }

  /**
   * Test beam (P + D * s, 0 <= s <= L, radius R) against alive skimmers. Zero allocation.
   */
  beamTest(P, D, L, R) {
    const beamR = R || CONFIG.collide.beamDefaultR;
    let broken = 0;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (!u.alive) continue;
      const dx = u.localPos.x - P.x;
      const dy = u.localPos.y - P.y;
      const dz = u.localPos.z - P.z;
      const s = dx * D.x + dy * D.y + dz * D.z;
      if (s < -u.r || s > L + u.r) continue;
      const cs = s < 0 ? 0 : (s > L ? L : s);
      const px = P.x + D.x * cs - u.localPos.x;
      const py = P.y + D.y * cs - u.localPos.y;
      const pz = P.z + D.z * cs - u.localPos.z;
      const rr = u.r + beamR;
      if (px * px + py * py + pz * pz <= rr * rr) {
        if (this.kill(u)) broken++;
      }
    }
    return broken;
  }

  update(dt, playerLocal, onHitPlayer) {
    if (dt <= 0) return;
    this._t += dt;

    const sCfg = CONFIG.skimmers;
    const speed = sCfg.speed;
    const sepR = sCfg.sepDist;
    const sepR2 = sepR * sepR;
    const blend = 1 - Math.exp(-sCfg.turn * dt);
    const boltRange2 = sCfg.boltRange * sCfg.boltRange;
    const units = this.units;

    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.alive) continue;
      if (u.ramCd > 0) u.ramCd -= dt;
      if (u.fireCd > 0) u.fireCd -= dt;

      // Toggle between fog-hiding (500..1500 m) and attack passes
      u.attackTimer -= dt;
      if (u.attackTimer <= 0) {
        u.attacking = !u.attacking;
        u.attackTimer = u.attacking ? sCfg.attackDuration : sCfg.attackInterval;
      }

      let gx = 0;
      let gy = 0;
      let gz = 0;

      if (playerLocal) {
        const dx = playerLocal.x - u.localPos.x;
        const dy = playerLocal.y - u.localPos.y;
        const dz = playerLocal.z - u.localPos.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        const d = Math.sqrt(d2) || 1;
        const inv = 1 / d;

        if (u.attacking) {
          // Swoop toward player with lateral wobble
          this._dir.set(dx * inv, dy * inv, dz * inv);
          this._side.crossVectors(this._dir, this._up);
          if (this._side.lengthSq() < CONFIG.math.smallEps) this._side.set(1, 0, 0);
          else this._side.normalize();
          const wob = Math.sin(this._t * sCfg.wobbleFreq + u.phase) * sCfg.wobbleAmp;
          gx = (this._dir.x + this._side.x * wob) * speed;
          gy = (this._dir.y + Math.cos(this._t * sCfg.wobbleFreq + u.phase) * sCfg.wobbleAmp * 0.5) * speed;
          gz = (this._dir.z + this._side.z * wob) * speed;

          if (d < u.r + sCfg.ramDistPad && u.ramCd <= 0) {
            u.ramCd = sCfg.ramCd;
            if (onHitPlayer) onHitPlayer(sCfg.ramDamage, u.localPos, 'ram');
          }

          if (d2 < boltRange2 && u.fireCd <= 0) {
            this.bolts.fire(
              u.localPos.x + this._dir.x * u.r,
              u.localPos.y + this._dir.y * u.r,
              u.localPos.z + this._dir.z * u.r,
              this._dir.x * sCfg.boltSpeed,
              this._dir.y * sCfg.boltSpeed,
              this._dir.z * sCfg.boltSpeed,
              sCfg.boltDamage,
              sCfg.boltLife,
            );
            u.fireCd = sCfg.boltFireEvery;
          }
        } else {
          // Hide inside the fog at 500..1500 m around the player
          u.orbitAngle += dt * 0.5;
          const rTarget = d < sCfg.hideMinDist
            ? sCfg.hideTargetDist
            : (d > sCfg.hideMaxDist ? sCfg.hideTargetDist : d);
          this._goal.set(
            playerLocal.x + Math.cos(u.orbitAngle) * rTarget,
            playerLocal.y + u.orbitElev * rTarget,
            playerLocal.z + Math.sin(u.orbitAngle) * rTarget,
          );
          const tx = this._goal.x - u.localPos.x;
          const ty = this._goal.y - u.localPos.y;
          const tz = this._goal.z - u.localPos.z;
          const td = Math.hypot(tx, ty, tz) || 1;
          gx = (tx / td) * speed;
          gy = (ty / td) * speed;
          gz = (tz / td) * speed;
        }
      }

      // Separation from peer skimmers
      for (let j = 0; j < units.length; j++) {
        if (i === j || !units[j].alive) continue;
        const sx = u.localPos.x - units[j].localPos.x;
        const sy = u.localPos.y - units[j].localPos.y;
        const sz = u.localPos.z - units[j].localPos.z;
        const sd2 = sx * sx + sy * sy + sz * sz;
        if (sd2 > CONFIG.math.smallEps && sd2 < sepR2) {
          const sd = Math.sqrt(sd2);
          const push = (1 - sd / sepR) * sCfg.sepStrength;
          gx += (sx / sd) * push;
          gy += (sy / sd) * push;
          gz += (sz / sd) * push;
        }
      }

      u.vel.x += (gx - u.vel.x) * blend;
      u.vel.y += (gy - u.vel.y) * blend;
      u.vel.z += (gz - u.vel.z) * blend;
      u.localPos.addScaledVector(u.vel, dt);
      u.pos.copy(u.localPos).add(this.base);
      u.outlineMesh.position.copy(u.localPos);
    }

    this._swarm._syncMatrices();
    this.bolts.update(dt, playerLocal, null, onHitPlayer);
  }

  dispose() {
    this._swarm.dispose();
    this.bolts.dispose();
    this._proxyGeo.dispose();
    this._proxyMat.dispose();
  }
}
