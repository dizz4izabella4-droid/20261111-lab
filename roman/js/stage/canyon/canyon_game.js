// StageGame implementation for the "canyon" ground stage (WHITE VEIN) (G15).
// Implements 60 §6 StageGame contract, phases 0..5 (including 3b Ice Lock),
// pre-allocated foes (10 GunPods, 7 SwarmGroups), seracs, maintenance pad,
// sluice gate mover, breakable arches, Hakuro light tinting, and 20 radio triggers.
// Zero per-frame allocations inside update().

import {
  FLOOR_Y,
  PORT_Z,
  FINISH_Z,
  cx,
  sOfZ,
  zOfS,
  width,
  rimAt,
  canyonFloor,
  hash1,
} from './canyon_shape.js';
import { BoltPool, GunPod, SwarmGroup } from '../stage_foes.js';

const SERAC_S = [6300, 6700, 7100, 7400, 7700, 7950];
const POD_LABELS = ['PODS 0/4', 'PODS 1/4', 'PODS 2/4', 'PODS 3/4', 'PODS 4/4'];
const FALL_GRAVITY = 9.8;
const CHUNKS_PER_ARCH = 8;
const MAX_CHUNKS = 24;

/**
 * Pure helper computing a safe serac landing X at arc-length s so that
 * |x - predX| >= 40 + blockRadius (falls back to farther wall foot if narrow).
 */
export function computeSeracDropX(s, predX, blockRadius, uSeed = 0.5) {
  const z = zOfS(s);
  const cX = cx(z);
  const w = width(s);
  const halfFloor = Math.max(12, w * 0.5 - blockRadius - 4);
  const xMin = cX - halfFloor;
  const xMax = cX + halfFloor;
  const minDist = 40 + blockRadius;

  const leftHi = Math.min(xMax, predX - minDist);
  const rightLo = Math.max(xMin, predX + minDist);
  const leftLen = Math.max(0, leftHi - xMin);
  const rightLen = Math.max(0, xMax - rightLo);
  const total = leftLen + rightLen;

  if (total > 0.001) {
    const pick = Math.max(0, Math.min(1, uSeed)) * total;
    if (pick <= leftLen && leftLen > 0) {
      return xMin + pick;
    }
    return rightLo + (pick - leftLen);
  }

  // Narrow fallback: wall foot farther from predicted player X
  const footL = cX - w * 0.5 + 4;
  const footR = cX + w * 0.5 - 4;
  return Math.abs(footL - predX) >= Math.abs(footR - predX) ? footL : footR;
}

/**
 * Ray/segment vs expanded AABB intersection (zero allocation).
 */
function segHitsBox(P, D, L, R, b) {
  const minX = b[0] - R, minY = b[1] - R, minZ = b[2] - R;
  const maxX = b[3] + R, maxY = b[4] + R, maxZ = b[5] + R;
  let t0 = 0;
  let t1 = L;

  if (Math.abs(D.x) < 1e-8) {
    if (P.x < minX || P.x > maxX) return false;
  } else {
    let a = (minX - P.x) / D.x;
    let c = (maxX - P.x) / D.x;
    if (a > c) { const tmp = a; a = c; c = tmp; }
    if (a > t0) t0 = a;
    if (c < t1) t1 = c;
    if (t0 > t1) return false;
  }

  if (Math.abs(D.y) < 1e-8) {
    if (P.y < minY || P.y > maxY) return false;
  } else {
    let a = (minY - P.y) / D.y;
    let c = (maxY - P.y) / D.y;
    if (a > c) { const tmp = a; a = c; c = tmp; }
    if (a > t0) t0 = a;
    if (c < t1) t1 = c;
    if (t0 > t1) return false;
  }

  if (Math.abs(D.z) < 1e-8) {
    if (P.z < minZ || P.z > maxZ) return false;
  } else {
    let a = (minZ - P.z) / D.z;
    let c = (maxZ - P.z) / D.z;
    if (a > c) { const tmp = a; a = c; c = tmp; }
    if (a > t0) t0 = a;
    if (c < t1) t1 = c;
    if (t0 > t1) return false;
  }

  return t1 >= 0 && t0 <= L;
}

export class CanyonGame {
  constructor(ctx, parts) {
    this.ctx = ctx;
    this.THREE = ctx.THREE;
    this.parts = parts;
    this.canyon = parts.canyon;
    this.stage = parts.stage;
    this.fx = parts.fx;
    this.pc = ctx.pc !== false;
    this.perfPoints = parts.perfPoints || [];

    this._phase = 0; // 0, 1, 2, 3, 3.5 (3b), 4, 5
    this._done = false;
    this._started = false;
    this._phaseTime = 0;

    // Stall / idle_hint tracking
    this._stallS = -1500;
    this._stallTimer = 0;
    this._idleHintSaid = false;

    // One-shot flags
    this._haruDived = false;
    this._archFirstSaid = false;
    this._archBrokenSaid = false;
    this._podsAwakeSaid = false;
    this._rinSnipeSaid = false;
    this._narrowsClearSaid = false;
    this._seracFirstSaid = false;
    this._padHoldSaid = false;
    this._gateOpenSaid = false;
    this._damBrokenSaid = false;
    this._portClear = false;
    this._finishSaid = false;
    this._rinSnipeCd = 0;
    this._haruShotCd = 0;

    // Arch tracking (Haru acro + Mio mark)
    const nArch = this.canyon.arches.length;
    this._haruArchDone = new Uint8Array(nArch);
    this._mioArchMarked = new Uint8Array(nArch);

    // Pad & Gate state
    this._padTimer = 0;
    this._wasOnPad = false;
    this._gateMover = null;
    this._gateOpening = false;
    this._gateOpenTime = 0;
    this._lockWaveIdx = 0;
    this._lockWaveCd = 0;

    // S2 Cave wave state
    this._waveSpawned = new Uint8Array(3);
    this._lastWaveTime = -100;

    // Pre-allocated scratch vectors & transforms (zero per-frame allocations)
    const V3 = this.THREE.Vector3;
    this._pLocal = new V3();
    this._pVel = new V3();
    this._v0 = new V3();
    this._v1 = new V3();
    this._v2 = new V3();
    this._v3 = new V3();
    this._m4 = new this.THREE.Matrix4();
    this._q = new this.THREE.Quaternion();
    this._s = new V3(1, 1, 1);
    this._zero = new V3(0, 0, 0);
    this._up = new V3(0, 1, 0);
    this._trenchMarker = new V3(0, FLOOR_Y + 25, PORT_Z + 220);
    this._blobItems = [
      { pos: new V3(), radius: 14 },
      { pos: new V3(), radius: 12 },
      { pos: new V3(), radius: 12 },
    ];

    // ---- Pre-allocate all foes (10 GunPods + 7 SwarmGroups) ----
    const base = ctx.base;
    const fogU = this.stage ? this.stage.fogU : null;
    const stageScene = ctx.stageScene || (this.stage ? this.stage.scene : null);

    this._bolts = new BoltPool(this.THREE, { pc: this.pc });
    if (stageScene) stageScene.add(this._bolts.mesh);

    // 6 S2 GunPods on shelves + 4 S4 GunPods on Hakuro terraces
    const podPositions = [];
    for (let i = 0; i < this.canyon.shelves.length; i++) {
      podPositions.push(this.canyon.shelves[i].podPos);
    }
    const portPods = parts.portPodPositions || [
      [-80, 44.5, -11000],
      [-80, 44.5, -11400],
      [110, 40.5, -11400],
      [170, 40.5, -11640],
    ];
    for (let i = 0; i < portPods.length; i++) {
      podPositions.push(portPods[i]);
    }

    this._pods = new GunPod(this.THREE, { positions: podPositions, base, fogU, pc: this.pc });
    this._pods.cfg.fireEvery = 1.6;
    this._s2PodCount = this.canyon.shelves.length; // 6
    this._portPodStart = this._s2PodCount;         // index 6..9
    this._podAwake = new Uint8Array(this._pods.units.length);
    for (let i = 0; i < this._pods.units.length; i++) {
      const u = this._pods.units[i];
      u.hp = 24;
      u.maxHp = 24;
      u.rin = false; // Gun pods are armour: NEVER targeted by Rin
      u.alive = false;
      u.section = i < this._s2PodCount ? 's2' : 'port';
    }
    this._pods._syncMatrices();
    if (stageScene) stageScene.add(this._pods.group);

    // SwarmGroup pools: 3 x 6 (S2 caves), 2 x 4 (lock), 2 x 8 (port)
    this._s2Waves = [];
    for (let w = 0; w < 3; w++) {
      const cave = this.canyon.caves[w];
      const sw = new SwarmGroup(this.THREE, {
        count: 6,
        center: cave ? cave.spawnPos.clone() : new V3(0, 90, zOfS(3600 + w * 750)),
        spread: 35,
        base,
        fogU,
        pc: this.pc,
      });
      this._deactivateSwarm(sw);
      this._s2Waves.push(sw);
      if (stageScene) stageScene.add(sw.group);
    }

    this._lockWaves = [];
    const padC = this.canyon.pad.center;
    for (let w = 0; w < 2; w++) {
      const sw = new SwarmGroup(this.THREE, {
        count: 4,
        center: new V3(padC.x + (w === 0 ? -70 : 70), rimAt(8600) + 30, padC.z + 20),
        spread: 30,
        base,
        fogU,
        pc: this.pc,
      });
      this._deactivateSwarm(sw);
      this._lockWaves.push(sw);
      if (stageScene) stageScene.add(sw.group);
    }

    this._portWaves = [];
    for (let w = 0; w < 2; w++) {
      const sw = new SwarmGroup(this.THREE, {
        count: 8,
        center: new V3(w === 0 ? -160 : 180, FLOOR_Y + 120, PORT_Z + (w === 0 ? 180 : -220)),
        spread: 90,
        base,
        fogU,
        pc: this.pc,
      });
      this._deactivateSwarm(sw);
      this._portWaves.push(sw);
      if (stageScene) stageScene.add(sw.group);
    }

    this._allSwarms = [
      ...this._s2Waves,
      ...this._lockWaves,
      ...this._portWaves,
    ];

    // Flat foe & rinFoe arrays (built once, zero per-frame allocations)
    // rinFoes = swarm drones ONLY (gun pods are armour, never Rin's)
    this._foes = [];
    this._rinFoes = [];
    for (let i = 0; i < this._pods.units.length; i++) {
      this._foes.push(this._pods.units[i]);
    }
    for (let g = 0; g < this._allSwarms.length; g++) {
      const units = this._allSwarms[g].units;
      for (let i = 0; i < units.length; i++) {
        this._foes.push(units[i]);
        this._rinFoes.push(units[i]);
      }
    }

    // ---- Pre-allocate 6 serac ice blocks (1 InstancedMesh) ----
    this._seracGeo = new this.THREE.DodecahedronGeometry(1, 0);
    this._seracMesh = new this.THREE.InstancedMesh(this._seracGeo, parts.mats.iceClear, SERAC_S.length);
    this._seracMesh.frustumCulled = false;
    this._seracMesh.castShadow = this.pc;
    this._seracMesh.receiveShadow = true;
    if (stageScene) stageScene.add(this._seracMesh);

    this._seracs = [];
    for (let i = 0; i < SERAC_S.length; i++) {
      const s = SERAC_S[i];
      const z = zOfS(s);
      const r = 15 + 15 * hash1(i * 19 + 401); // radius 15..30 m (size 30..60 m)
      this._seracs.push({
        index: i,
        s,
        z,
        radius: r,
        state: 0, // 0=idle, 1=falling, 2=landed, 3=broken
        t: 0,
        x: cx(z),
        y: rimAt(s),
        rimY: rimAt(s),
        floorY: canyonFloor(s) + r * 0.7,
        boxes: [[0, 0, 0, 0, 0, 0]],
      });
      this._m4.compose(this._zero, this._q, this._zero);
      this._seracMesh.setMatrixAt(i, this._m4);
    }
    this._seracMesh.instanceMatrix.needsUpdate = true;

    // ---- Pre-allocate falling arch chunks (8 per arch, up to 3 arches falling at once) ----
    this._chunkGeo = new this.THREE.DodecahedronGeometry(6, 0);
    this._chunkMesh = new this.THREE.InstancedMesh(this._chunkGeo, parts.mats.iceClear, MAX_CHUNKS);
    this._chunkMesh.frustumCulled = false;
    if (stageScene) stageScene.add(this._chunkMesh);
    this._chunkPos = new Float32Array(MAX_CHUNKS * 3);
    this._chunkVel = new Float32Array(MAX_CHUNKS * 3);
    this._chunkLife = new Float32Array(MAX_CHUNKS);
    this._chunkActive = false;
    for (let i = 0; i < MAX_CHUNKS; i++) {
      this._m4.compose(this._zero, this._q, this._zero);
      this._chunkMesh.setMatrixAt(i, this._m4);
    }
    this._chunkMesh.instanceMatrix.needsUpdate = true;

    // ---- Collect Hakuro emissive materials for Phase 4 red tint / restore ----
    this._hakuroEmissives = [];
    this._hakuroTinted = false;
    if (parts.hakuro && parts.hakuro.group) {
      const seen = new Set();
      parts.hakuro.group.traverse((obj) => {
        if (!obj || !obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (let i = 0; i < mats.length; i++) {
          const m = mats[i];
          if (!m || seen.has(m)) continue;
          seen.add(m);
          if (m.emissive && m.emissive.getHex() !== 0) {
            this._hakuroEmissives.push({ mat: m, origHex: m.emissive.getHex() });
          }
        }
      });
    }
  }

  _deactivateSwarm(sw) {
    for (let i = 0; i < sw.units.length; i++) {
      sw.units[i].alive = false;
      sw.units[i].hp = 0;
    }
    sw._syncMatrices();
  }

  _activateSwarm(sw, cx0, cy0, cz0, spread) {
    const n = sw.units.length;
    for (let i = 0; i < n; i++) {
      const u = sw.units[i];
      const a = (i / n) * Math.PI * 2;
      u.localPos.set(
        cx0 + Math.cos(a) * spread,
        cy0 + ((i % 3) - 1) * 14,
        cz0 + Math.sin(a) * spread,
      );
      u.pos.copy(u.localPos).add(this.ctx.base);
      u.vel.set(0, 0, 0);
      u.hp = u.maxHp;
      u.alive = true;
      u.ramCd = 0;
    }
    sw._syncMatrices();
  }

  _setHakuroTint(red) {
    if (this._hakuroTinted === red) return;
    this._hakuroTinted = red;
    for (let i = 0; i < this._hakuroEmissives.length; i++) {
      const e = this._hakuroEmissives[i];
      e.mat.emissive.setHex(red ? 0xff2418 : e.origHex);
    }
  }

  _spawnArchChunks(center) {
    let slot = 0;
    for (let k = 0; k < CHUNKS_PER_ARCH; k++) {
      // Find a free or oldest slot
      while (slot < MAX_CHUNKS && this._chunkLife[slot] > 0) slot++;
      const idx = slot < MAX_CHUNKS ? slot++ : k;
      const o = idx * 3;
      const a = (k / CHUNKS_PER_ARCH) * Math.PI * 2;
      this._chunkPos[o] = center.x + Math.cos(a) * 18;
      this._chunkPos[o + 1] = center.y + (hash1(k * 7 + 1) - 0.5) * 10;
      this._chunkPos[o + 2] = center.z + Math.sin(a) * 12;
      this._chunkVel[o] = Math.cos(a) * (15 + 20 * hash1(k * 7 + 2));
      this._chunkVel[o + 1] = 8 + 12 * hash1(k * 7 + 3);
      this._chunkVel[o + 2] = Math.sin(a) * (15 + 20 * hash1(k * 7 + 4));
      this._chunkLife[idx] = 3.0;
    }
    this._chunkActive = true;
  }

  get phase() {
    return this._phase;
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

  particleCount() {
    const fx = this.fx;
    if (!fx) return 0;
    return fx.streaks.alive + fx.curtains.alive + fx.burst.alive + fx.sparkles.alive;
  }

  maxParticles() {
    const fx = this.fx;
    if (!fx) return 0;
    return fx.streaks.max + fx.curtains.max + fx.burst.max + fx.sparkles.max;
  }

  start() {
    if (this._started) return;
    this._started = true;

    // Register dynamic collision boxes (arches, breakable dam center, moving sluice gate)
    for (let i = 0; i < this.canyon.arches.length; i++) {
      this.ctx.addBoxes(this.canyon.arches[i].boxes);
    }
    this.ctx.addBoxes(this.canyon.dam.centerBoxes);
    this._gateMover = this.ctx.mover('gate', this.canyon.gate.boxes);

    this._phase = 0;
    this._phaseTime = 0;
    this._stallS = -1500;
    this._stallTimer = 0;
    this._idleHintSaid = false;
    this.ctx.say('start');
  }

  jump(n) {
    const p = (n === '3b' || n === 3.5) ? 3.5 : Math.max(0, Math.min(5, Number(n) | 0));
    this._phase = p;
    this._phaseTime = 0;
    this._stallTimer = 0;
    this._idleHintSaid = false;
    this.ctx.marker.clear();
    this.ctx.bar.clear();
    this.ctx.holdWing(0, null);
    this.ctx.holdWing(1, null);

    // Clear all swarms first
    for (let g = 0; g < this._allSwarms.length; g++) {
      this._deactivateSwarm(this._allSwarms[g]);
    }

    // Set pods according to target phase
    for (let i = 0; i < this._pods.units.length; i++) {
      const u = this._pods.units[i];
      if (i < this._s2PodCount) {
        u.alive = (p === 2);
        this._podAwake[i] = p >= 2 ? 1 : 0;
      } else {
        u.alive = (p === 4);
        this._podAwake[i] = p >= 4 ? 1 : 0;
      }
    }
    this._pods._syncMatrices();

    // Open gate if jumping to phase 4 or 5
    if (p >= 4 && !this.canyon.gate.opened) {
      this.canyon.gate.opened = true;
      const rem = 70 - this.canyon.gate.openY;
      if (rem > 0) {
        this.canyon.gate.openY = 70;
        this.canyon.gate.mesh.position.y += rem;
        if (this._gateMover) this._gateMover.move(0, rem, 0);
      }
    }

    if (p === 4) {
      this._setHakuroTint(true);
      this._activateSwarm(this._portWaves[0], -160, FLOOR_Y + 120, PORT_Z + 180, 90);
      this._activateSwarm(this._portWaves[1], 180, FLOOR_Y + 120, PORT_Z - 220, 90);
      this.ctx.bar.set(0, POD_LABELS[0]);
    } else if (p === 5) {
      this._setHakuroTint(false);
      this._portClear = true;
      this.ctx.marker.set(this._trenchMarker, 'TRENCH');
    } else {
      this._setHakuroTint(false);
    }

    const pl = this.ctx.player;
    if (pl && pl.pos) {
      let lx = 0, ly = 520, lz = 1400;
      if (p === 1) {
        lz = zOfS(200); lx = cx(lz); ly = canyonFloor(200) + 60;
      } else if (p === 2) {
        lz = zOfS(3100); lx = cx(lz); ly = canyonFloor(3100) + 60;
      } else if (p === 3) {
        lz = zOfS(6100); lx = cx(lz); ly = canyonFloor(6100) + 60;
      } else if (p === 3.5) {
        lz = zOfS(8200); lx = cx(lz); ly = canyonFloor(8200) + 50;
        this.ctx.marker.set(this.canyon.pad.center, 'PAD');
      } else if (p === 4) {
        lz = zOfS(9200); lx = cx(lz); ly = canyonFloor(9200) + 80;
      } else if (p === 5) {
        lz = -11800; lx = 0; ly = FLOOR_Y + 60;
      }
      pl.pos.set(lx, ly, lz).add(this.ctx.base);
      this._stallS = sOfZ(lz);
    }
  }

  onStepDown(step) {
    if (step === 1 && this.fx) {
      this.fx.sparkles.setScale(0.5);
      this.fx.curtains.setScale(0.5);
    }
  }

  kill(t) {
    if (!t || !t.alive) return false;
    let killed = false;
    if (t.kind === 'gunpod') {
      killed = this._pods.kill(t);
    } else {
      for (let g = 0; g < this._allSwarms.length; g++) {
        if (this._allSwarms[g].units.includes(t)) {
          killed = this._allSwarms[g].kill(t);
          break;
        }
      }
    }
    if (killed) {
      if (this.fx) this.fx.burst.emit(t.localPos, 'fire', this.pc ? 24 : 10, 1.1);
      this.ctx.explode(t.localPos, 8);
    }
    return killed;
  }

  beam(P, D, L, R, thin, _hit) {
    const rad = R || 12;
    let killed = 0;

    // 1. Test arches: thick beam breaks any arch; thin beam breaks only unstable arches
    const arches = this.canyon.arches;
    for (let i = 0; i < arches.length; i++) {
      const arch = arches[i];
      if (arch.broken) continue;
      if (thin && !arch.unstable) continue;

      let hitArch = false;
      for (let b = 0; b < arch.boxes.length; b++) {
        if (segHitsBox(P, D, L, rad, arch.boxes[b])) {
          hitArch = true;
          break;
        }
      }
      if (!hitArch) continue;

      arch.broken = true;
      arch.mesh.visible = false;
      this.ctx.removeBoxes(arch.boxes);
      if (this.fx) this.fx.burst.emit(arch.center, 'shards', this.pc ? 400 : 100, 1.5);
      this._spawnArchChunks(arch.center);
      this.ctx.shake(0.35);

      if (!this._archBrokenSaid) {
        this._archBrokenSaid = true;
        this.ctx.say('arch_broken');
      }

      if (arch.unstable) {
        let dropKills = 0;
        for (let g = 0; g < this._allSwarms.length; g++) {
          const units = this._allSwarms[g].units;
          for (let j = 0; j < units.length; j++) {
            const u = units[j];
            if (!u.alive) continue;
            const dx = u.localPos.x - arch.center.x;
            const dy = u.localPos.y - arch.center.y;
            const dz = u.localPos.z - arch.center.z;
            if (dy <= 10 && (dx * dx + dy * dy + dz * dz) <= 60 * 60) {
              if (this.kill(u)) {
                killed++;
                dropKills++;
              }
            }
          }
        }
        if (dropKills > 0 || arch.unstable) {
          this.ctx.say('arch_drop');
        }
      }
    }

    // 2. Thick beam on dam: opens a 90 m hole through center column + gate
    const dam = this.canyon.dam;
    if (!thin && !dam.broken) {
      let hitDam = false;
      for (let b = 0; b < dam.centerBoxes.length; b++) {
        if (segHitsBox(P, D, L, rad, dam.centerBoxes[b])) { hitDam = true; break; }
      }
      if (!hitDam) {
        for (let b = 0; b < this.canyon.gate.boxes.length; b++) {
          if (segHitsBox(P, D, L, rad, this.canyon.gate.boxes[b])) { hitDam = true; break; }
        }
      }
      if (hitDam) {
        dam.broken = true;
        dam.centerMesh.visible = false;
        this.canyon.gate.mesh.visible = false;
        this.canyon.gate.opened = true;
        this.ctx.removeBoxes(dam.centerBoxes);
        this.ctx.removeBoxes(this.canyon.gate.boxes);
        this._v0.set(dam.x, dam.floor + 50, dam.z);
        if (this.fx) this.fx.burst.emit(this._v0, 'shards', this.pc ? 400 : 100, 1.8);
        this.ctx.shake(0.5);
        if (!this._damBrokenSaid) {
          this._damBrokenSaid = true;
          this.ctx.say('dam_broken');
        }
      }
    }

    // 3. Thick beam breaks landed serac blocks
    if (!thin) {
      for (let i = 0; i < this._seracs.length; i++) {
        const sr = this._seracs[i];
        if (sr.state !== 2) continue;
        if (segHitsBox(P, D, L, rad, sr.boxes[0])) {
          sr.state = 3;
          this.ctx.removeBoxes(sr.boxes);
          this._m4.compose(this._zero, this._q, this._zero);
          this._seracMesh.setMatrixAt(i, this._m4);
          this._seracMesh.instanceMatrix.needsUpdate = true;
          this._v0.set(sr.x, sr.y, sr.z);
          if (this.fx) this.fx.burst.emit(this._v0, 'shards', this.pc ? 240 : 80, 1.3);
        }
      }
    }

    // 4. Beam vs living foes
    for (let i = 0; i < this._foes.length; i++) {
      const f = this._foes[i];
      if (!f.alive) continue;
      const dx = f.localPos.x - P.x;
      const dy = f.localPos.y - P.y;
      const dz = f.localPos.z - P.z;
      const proj = dx * D.x + dy * D.y + dz * D.z;
      if (proj < 0 || proj > L) continue;
      const px = P.x + D.x * proj - f.localPos.x;
      const py = P.y + D.y * proj - f.localPos.y;
      const pz = P.z + D.z * proj - f.localPos.z;
      const rr = f.r + rad;
      if (px * px + py * py + pz * pz <= rr * rr) {
        if (this.kill(f)) killed++;
      }
    }

    return killed;
  }

  groundAt(lx, lz, ly) {
    const pad = this.canyon.pad;
    if (lx >= pad.x0 && lx <= pad.x1 && lz >= pad.z0 && lz <= pad.z1) {
      if (ly == null || ly >= pad.top - 2) {
        return pad.top;
      }
    }
    return null;
  }

  _countAliveS2Pods() {
    let n = 0;
    for (let i = 0; i < this._s2PodCount; i++) {
      if (this._pods.units[i].alive || !this._podAwake[i]) n++;
    }
    return n;
  }

  _countS2PodsDown() {
    let down = 0;
    for (let i = 0; i < this._s2PodCount; i++) {
      if (this._podAwake[i] && !this._pods.units[i].alive) down++;
    }
    return down;
  }

  _countPortPodsDown() {
    let down = 0;
    for (let i = this._portPodStart; i < this._pods.units.length; i++) {
      if (this._podAwake[i] && !this._pods.units[i].alive) down++;
    }
    return down;
  }

  _countLivingS2Swarms() {
    let n = 0;
    for (let w = 0; w < this._s2Waves.length; w++) n += this._s2Waves[w].aliveCount;
    return n;
  }

  _setPhase(next, curS) {
    this._phase = next;
    this._phaseTime = 0;
    this._stallS = curS;
    this._stallTimer = 0;
    this._idleHintSaid = false;
  }

  update(dt, playerOverride) {
    if (this._done) return 'done';
    if (dt <= 0) return 'run';
    this._phaseTime += dt;
    if (this._rinSnipeCd > 0) this._rinSnipeCd -= dt;
    if (this._haruShotCd > 0) this._haruShotCd -= dt;

    const pl = playerOverride || this.ctx.player;
    if (pl && pl.pos) {
      this._pLocal.copy(pl.pos).sub(this.ctx.base);
    } else {
      this._pLocal.set(0, 520, 1400);
    }
    if (pl && pl.vel) {
      this._pVel.copy(pl.vel);
    } else {
      this._pVel.set(0, 0, -250);
    }

    const lx = this._pLocal.x;
    const ly = this._pLocal.y;
    const lz = this._pLocal.z;

    // ---- 1. Arc length s & stall timer (idle_hint once per phase) ----
    const s = sOfZ(lz);
    if (s - this._stallS >= 50) {
      this._stallS = s;
      this._stallTimer = 0;
    } else {
      this._stallTimer += dt;
      if (this._stallTimer >= 40 && !this._idleHintSaid && this._phase < 5) {
        this._idleHintSaid = true;
        this.ctx.say('idle_hint');
      }
    }

    // ---- 2. Phase transitions (0 -> 1 -> 2 -> 3 -> 3b -> 4 -> 5) ----
    if (this._phase === 0) {
      if (!this._haruDived && this._phaseTime >= 4.0) {
        this._haruDived = true;
        this.ctx.say('haru_dive');
      }
      if (s > 0) {
        if (!this._haruDived) {
          this._haruDived = true;
          this.ctx.say('haru_dive');
        }
        this._setPhase(1, s);
        this.ctx.say('canyon_enter');
      }
    } else if (this._phase === 1) {
      if (!this._archFirstSaid && s >= 700) {
        this._archFirstSaid = true;
        this.ctx.say('arch_first');
      }
      if (s > 3000) {
        this._setPhase(2, s);
      }
    } else if (this._phase === 2) {
      const s2Down = this._countS2PodsDown();
      if (s2Down >= this._s2PodCount && !this._narrowsClearSaid) {
        this._narrowsClearSaid = true;
        this.ctx.say('narrows_clear');
      }
      const allWavesSpent = this._waveSpawned[0] && this._waveSpawned[1] && this._waveSpawned[2] && this._countLivingS2Swarms() === 0;
      if (s > 6000 || (s2Down >= this._s2PodCount && allWavesSpent)) {
        this._setPhase(3, s);
        this.ctx.marker.clear();
      }
    } else if (this._phase === 3) {
      if (s > 8000) {
        this._setPhase(3.5, s);
        this.ctx.say('lock_seen');
        this.ctx.marker.set(this.canyon.pad.center, 'PAD');
      }
    } else if (this._phase === 3.5) {
      const passageOpen = this.canyon.gate.opened || this.canyon.dam.broken;
      if (s > 9000 && passageOpen) {
        this._setPhase(4, s);
        this.ctx.marker.clear();
        this.ctx.bar.set(0, POD_LABELS[0]);
        this.ctx.say('port_seen');
        this._setHakuroTint(true);
        // Wake 4 port pods and 2 port swarm groups
        for (let i = this._portPodStart; i < this._pods.units.length; i++) {
          this._podAwake[i] = 1;
          this._pods.units[i].alive = true;
          this._pods.units[i].hp = 24;
        }
        this._pods._syncMatrices();
        this._activateSwarm(this._portWaves[0], -160, FLOOR_Y + 120, PORT_Z + 180, 90);
        this._activateSwarm(this._portWaves[1], 180, FLOOR_Y + 120, PORT_Z - 220, 90);
      }
    } else if (this._phase === 4) {
      if (this._portClear && lz <= FINISH_Z) {
        this._setPhase(5, s);
        this.ctx.marker.clear();
        this.ctx.bar.clear();
      }
    }

    // ---- 3. Wingmen (Haru = 0, Rin = 1) ----
    const wUnits = Array.isArray(this.ctx.wing)
      ? this.ctx.wing
      : (this.ctx.wing && this.ctx.wing.units ? this.ctx.wing.units : null);

    if (this._phase === 1) {
      const sLead = s + 150;
      const zLead = zOfS(sLead);
      const sLook = s + 300;
      const zLook = zOfS(sLook);
      this._v0.set(cx(zLead), canyonFloor(sLead) + 50, zLead);
      this._v1.set(cx(zLook), canyonFloor(sLook) + 50, zLook);
      this.ctx.holdWing(0, this._v0, this._v1);
      this.ctx.holdWing(1, null);

      // Haru acrobatics under each S1 arch (once per arch)
      const haru = wUnits && wUnits[0];
      if (haru && haru.pos && typeof haru.startAcro === 'function') {
        const hz = haru.pos.z - this.ctx.base.z;
        for (let i = 0; i < 4; i++) {
          const arch = this.canyon.arches[i];
          if (!this._haruArchDone[i] && !arch.broken && Math.abs(hz - arch.z) < 45) {
            this._haruArchDone[i] = 1;
            haru.startAcro('roll', (i % 2 === 0) ? 1 : -1, 'arch');
          }
        }
      }
    } else if (this._phase === 2 || this._phase === 4) {
      this.ctx.holdWing(0, null);

      // Rin on the rim 500 m behind on the inner side of the bend, y = rimAt + 80
      const sRin = Math.max(200, s - 500);
      const zRin = zOfS(sRin);
      // Sign of d^2cx/dz^2 (central difference) gives inner side of the bend
      const d2cx = cx(zRin - 50) - 2 * cx(zRin) + cx(zRin + 50);
      const innerSign = d2cx >= 0 ? 1 : -1;
      const rx = cx(zRin) + innerSign * Math.max(20, width(sRin) * 0.5 - 20);
      const ry = rimAt(sRin) + 80;
      this._v0.set(rx, ry, zRin);

      // Find nearest living swarm drone for Rin to look at & snipe
      let nearSwarm = null;
      let nearD2 = Infinity;
      for (let i = 0; i < this._rinFoes.length; i++) {
        const u = this._rinFoes[i];
        if (!u.alive) continue;
        const dx = u.localPos.x - lx;
        const dy = u.localPos.y - ly;
        const dz = u.localPos.z - lz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < nearD2) {
          nearD2 = d2;
          nearSwarm = u;
        }
      }
      if (nearSwarm) {
        this.ctx.holdWing(1, this._v0, nearSwarm.localPos);
        if (this._rinSnipeCd <= 0 && nearD2 < 1200 * 1200) {
          if (this.ctx.rinSnipe(nearSwarm)) {
            this._rinSnipeCd = 2.4;
            if (!this._rinSnipeSaid) {
              this._rinSnipeSaid = true;
              this.ctx.say('rin_snipe');
            }
          }
        }
      } else {
        this._v1.set(lx, ly, lz);
        this.ctx.holdWing(1, this._v0, this._v1);
      }

      // Haru rifle shots at nearby swarm drones
      if (nearSwarm && this._haruShotCd <= 0 && nearD2 < 900 * 900) {
        this._haruShotCd = 1.4;
        const haru = wUnits && wUnits[0];
        if (haru && haru.pos) {
          this._v2.copy(haru.pos).sub(this.ctx.base);
        } else {
          this._v2.set(lx - 35, ly + 10, lz + 25);
        }
        this.ctx.wingShot(0, this._v2, nearSwarm.localPos);
      }
    } else if (this._phase === 3.5 && this._wasOnPad) {
      const pc = this.canyon.pad.center;
      const fl = this.canyon.dam.floor;
      this._v0.set(pc.x - 40, fl + 120, pc.z);
      this._v1.set(pc.x + 40, fl + 120, pc.z);
      this.ctx.holdWing(0, this._v0, pc);
      this.ctx.holdWing(1, this._v1, pc);
    } else {
      this.ctx.holdWing(0, null);
      this.ctx.holdWing(1, null);
    }

    // ---- 4. Foes: wake pods within 1400 m, S2 cave waves, stop chasing > 1500 m behind ----
    if (this._phase >= 2 && this._phase <= 3) {
      let podChanged = false;
      for (let i = 0; i < this._s2PodCount; i++) {
        if (this._podAwake[i]) continue;
        const u = this._pods.units[i];
        const dx = u.localPos.x - lx;
        const dy = u.localPos.y - ly;
        const dz = u.localPos.z - lz;
        if (dx * dx + dy * dy + dz * dz <= 1400 * 1400) {
          this._podAwake[i] = 1;
          u.alive = true;
          u.hp = 24;
          podChanged = true;
          if (!this._podsAwakeSaid) {
            this._podsAwakeSaid = true;
            this.ctx.say('pods_awake');
          }
        }
      }
      if (podChanged) this._pods._syncMatrices();

      // S2 cave waves at s = 3600, 4400, 5100
      for (let w = 0; w < 3; w++) {
        if (this._waveSpawned[w]) continue;
        const cave = this.canyon.caves[w];
        if (s >= cave.s) {
          const prevDead = w === 0 || this._s2Waves[w - 1].aliveCount === 0;
          const timePassed = (this._phaseTime - this._lastWaveTime) >= 25.0;
          if (prevDead || timePassed) {
            this._waveSpawned[w] = 1;
            this._lastWaveTime = this._phaseTime;
            this._activateSwarm(this._s2Waves[w], cave.spawnPos.x, cave.spawnPos.y, cave.spawnPos.z, 26);
            if (cave.glowMesh) cave.glowMesh.visible = false;
            this.ctx.say('swarm_wave');
          }
        }
      }
    }

    // Update GunPods, Swarms (disengaging > 1500 m behind player), and Bolts
    this._pods.update(dt, this._pLocal, this._pVel, this._bolts, this.canyon.staticBoxes);
    for (let g = 0; g < this._allSwarms.length; g++) {
      const sw = this._allSwarms[g];
      if (sw.aliveCount === 0) continue;
      // Check if swarm is > 1500 m behind player (larger z than player z + 1500)
      let anyNear = false;
      for (let j = 0; j < sw.units.length; j++) {
        const u = sw.units[j];
        if (!u.alive) continue;
        if (u.localPos.z - lz <= 1500) {
          anyNear = true;
          break;
        }
      }
      sw.update(dt, anyNear ? this._pLocal : null, this.ctx.hitPlayer);
    }
    this._bolts.update(dt, this._pLocal, this.canyon.staticBoxes, this.ctx.hitPlayer);

    // ---- 5. Unstable arches (indices 4 & 5): Mio marks when >= 4 drones within 80 m below ----
    for (let i = 4; i < this.canyon.arches.length; i++) {
      const arch = this.canyon.arches[i];
      if (arch.broken || this._mioArchMarked[i]) continue;
      let count = 0;
      for (let g = 0; g < this._s2Waves.length; g++) {
        const units = this._s2Waves[g].units;
        for (let j = 0; j < units.length; j++) {
          const u = units[j];
          if (!u.alive) continue;
          const dx = u.localPos.x - arch.center.x;
          const dy = u.localPos.y - arch.center.y;
          const dz = u.localPos.z - arch.center.z;
          if (dy <= 15 && (dx * dx + dy * dy + dz * dz) <= 80 * 80) {
            count++;
          }
        }
      }
      if (count >= 4) {
        this._mioArchMarked[i] = 1;
        this.ctx.marker.set(arch.center, 'UNSTABLE');
        this.ctx.say('mio_mark_arch');
      }
    }

    // ---- 6. Serac falls (Phase 3): 6 drops at fixed s ----
    let seracDirty = false;
    for (let i = 0; i < this._seracs.length; i++) {
      const sr = this._seracs[i];
      if (sr.state === 0 && this._phase >= 3) {
        const ahead = sr.s - s;
        if (ahead >= 600 && ahead <= 900) {
          const predX = lx + this._pVel.x * 2.5;
          sr.x = computeSeracDropX(sr.s, predX, sr.radius, hash1(i * 31 + 709));
          sr.y = sr.rimY;
          sr.t = 0;
          sr.state = 1;
          seracDirty = true;
        }
      } else if (sr.state === 1) {
        sr.t += dt;
        const frac = Math.min(1, sr.t / 2.5);
        sr.y = sr.rimY - (sr.rimY - sr.floorY) * frac * frac;
        this._v0.set(sr.x, sr.y, sr.z);
        this._v1.set(sr.radius, sr.radius * 0.85, sr.radius);
        this._m4.compose(this._v0, this._q, this._v1);
        this._seracMesh.setMatrixAt(i, this._m4);
        seracDirty = true;

        if (frac >= 1) {
          sr.state = 2;
          const b = sr.boxes[0];
          b[0] = sr.x - sr.radius; b[1] = sr.floorY - sr.radius; b[2] = sr.z - sr.radius;
          b[3] = sr.x + sr.radius; b[4] = sr.floorY + sr.radius; b[5] = sr.z + sr.radius;
          this.ctx.addBoxes(sr.boxes);
          if (this.fx) this.fx.burst.emit(this._v0, 'dust', this.pc ? 240 : 80, 1.4);
          this.ctx.shake(0.3);
          if (!this._seracFirstSaid) {
            this._seracFirstSaid = true;
            this.ctx.say('serac_first');
          }
        }
      }
    }
    if (seracDirty) this._seracMesh.instanceMatrix.needsUpdate = true;

    // ---- 7. Maintenance Pad & Sluice Gate (Phase 3b) ----
    if (this._phase === 3.5) {
      const pad = this.canyon.pad;
      const inPadXZ = lx >= pad.x0 && lx <= pad.x1 && lz >= pad.z0 && lz <= pad.z1;
      const touching = ly >= pad.top - 1.5 && ly <= pad.top + 9.0;
      const isMS = !!(pl && pl.form === 'ms');
      const notBoost = !(pl && pl.boosting);
      const groundedOnPad = !this.canyon.gate.opened && !this.canyon.dam.broken && isMS && notBoost && inPadXZ && touching;

      if (groundedOnPad) {
        if (!this._wasOnPad) {
          this._wasOnPad = true;
          if (!this._padHoldSaid) {
            this._padHoldSaid = true;
            this.ctx.say('pad_hold');
          }
        }
        this._padTimer += dt;
        const frac = this._padTimer < 3 ? this._padTimer / 3 : 1;
        this.ctx.bar.set(frac, 'PAD');

        // Spawn 2 small lock swarm groups of 4 from the rim ONLY while on the pad
        this._lockWaveCd -= dt;
        if (this._lockWaveIdx < 2 && this._lockWaveCd <= 0) {
          const w = this._lockWaveIdx++;
          this._lockWaveCd = 1.4;
          const pc = pad.center;
          this._activateSwarm(this._lockWaves[w], pc.x + (w === 0 ? -65 : 65), rimAt(8600) + 25, pc.z + 15, 25);
        }

        if (this._padTimer >= 3.0 && !this._gateOpening) {
          this._gateOpening = true;
          this._gateOpenTime = 0;
          this.canyon.gate.opened = true;
          this.ctx.bar.clear();
          this.ctx.marker.clear();
          if (!this._gateOpenSaid) {
            this._gateOpenSaid = true;
            this.ctx.say('gate_open');
          }
        }
      } else {
        this._wasOnPad = false;
        if (!this._gateOpening && !this.canyon.gate.opened) {
          this._padTimer = 0;
          this.ctx.bar.set(0, 'PAD');
        }
      }
    }

    // Animate gate sliding up +70 m over 2 s (35 m/s)
    if (this._gateOpening) {
      const remTime = 2.0 - this._gateOpenTime;
      const stepDt = dt < remTime ? dt : remTime;
      if (stepDt > 0) {
        const dy = 35 * stepDt;
        this._gateOpenTime += stepDt;
        this.canyon.gate.openY += dy;
        this.canyon.gate.mesh.position.y += dy;
        if (this._gateMover) this._gateMover.move(0, dy, 0);
        this.ctx.shake(0.4);
      }
      if (this._gateOpenTime >= 2.0) {
        this._gateOpening = false;
      }
    }

    // ---- 8. Port (Phase 4): 4 pods down -> restore lights, trench marker, port_clear ----
    if (this._phase === 4) {
      const down = this._countPortPodsDown();
      if (!this._portClear) {
        const idx = down < 0 ? 0 : down > 4 ? 4 : down;
        this.ctx.bar.set(idx * 0.25, POD_LABELS[idx]);
        if (down >= 4) {
          this._portClear = true;
          this._setHakuroTint(false);
          this.ctx.bar.clear();
          this.ctx.marker.set(this._trenchMarker, 'TRENCH');
          this.ctx.say('port_clear');
        }
      }
    }

    // ---- 9. Finish (Phase 5): say finish, wait until radio quiet, then ctx.end('clear') ----
    if (this._phase === 5) {
      if (!this._finishSaid) {
        this._finishSaid = true;
        this.ctx.say('finish');
      }
      if (!this.ctx.talking()) {
        this._done = true;
        this.ctx.end('clear');
        return 'done';
      }
    }

    // ---- Update falling arch chunks ----
    if (this._chunkActive) {
      let anyAlive = false;
      for (let i = 0; i < MAX_CHUNKS; i++) {
        if (this._chunkLife[i] <= 0) continue;
        this._chunkLife[i] -= dt;
        const o = i * 3;
        if (this._chunkLife[i] <= 0) {
          this._m4.compose(this._zero, this._q, this._zero);
        } else {
          anyAlive = true;
          this._chunkVel[o + 1] -= FALL_GRAVITY * dt;
          this._chunkPos[o] += this._chunkVel[o] * dt;
          this._chunkPos[o + 1] += this._chunkVel[o + 1] * dt;
          this._chunkPos[o + 2] += this._chunkVel[o + 2] * dt;
          this._v0.set(this._chunkPos[o], this._chunkPos[o + 1], this._chunkPos[o + 2]);
          this._m4.compose(this._v0, this._q, this._s);
        }
        this._chunkMesh.setMatrixAt(i, this._m4);
      }
      this._chunkMesh.instanceMatrix.needsUpdate = true;
      this._chunkActive = anyAlive;
    }

    // ---- Update canyon LOD, Clipmap, and Particle FX ----
    const camLocal = (this.stage && this.stage.cam) ? this.stage.cam.position : this._pLocal;
    this.canyon.update(camLocal);

    if (this.fx) {
      this.fx.streaks.update(dt, camLocal);
      this.fx.curtains.update(dt);
      this.fx.burst.update(dt);
      this.fx.sparkles.update(dt, camLocal, this.parts.groundFn);

      this._blobItems[0].pos.copy(this._pLocal);
      if (wUnits && wUnits[0] && wUnits[0].pos) {
        this._blobItems[1].pos.copy(wUnits[0].pos).sub(this.ctx.base);
      } else {
        this._blobItems[1].pos.set(lx - 35, ly, lz + 25);
      }
      if (wUnits && wUnits[1] && wUnits[1].pos) {
        this._blobItems[2].pos.copy(wUnits[1].pos).sub(this.ctx.base);
      } else {
        this._blobItems[2].pos.set(lx + 35, ly, lz + 25);
      }
      this.fx.blob.update(this._blobItems, this.parts.groundFn);
    }

    return 'run';
  }

  dispose() {
    this._setHakuroTint(false);
    this._pods.dispose();
    for (let g = 0; g < this._allSwarms.length; g++) this._allSwarms[g].dispose();
    this._bolts.dispose();
    this._seracGeo.dispose();
    this._chunkGeo.dispose();
    if (this.fx) {
      this.fx.streaks.dispose();
      this.fx.curtains.dispose();
      this.fx.burst.dispose();
      this.fx.sparkles.dispose();
      this.fx.blob.dispose();
    }
    this.canyon.dispose();
    if (this.parts.mats && this.parts.mats.dispose) this.parts.mats.dispose();
    if (this.stage && this.stage.dispose) this.stage.dispose();
  }
}
