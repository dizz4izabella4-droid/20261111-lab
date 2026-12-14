// Layer 3 (actors): Enemies (GunPods, SwarmGroups, BoltPool) and moving/breakable world actors
// (arches, arch chunks, seracs, dam center, sluice gate, maintenance pad) for "canyon".
// Must not know phases or radio lines; must not call ctx.say.

import { CONFIG } from './canyon_config.js';
import {
  FLOOR_Y,
  PORT_Z,
  cx,
  zOfS,
  width,
  rimAt,
  canyonFloor,
  hash1,
} from './canyon_world_shape.js';
import { BoltPool, GunPod, SwarmGroup } from '../stage_foes.js';

const AC = CONFIG.actors;
const POD_CFG = AC.pods;
const SW_CFG = AC.swarms;
const SR_CFG = AC.seracs;
const AR_CFG = AC.arches;
const GT_CFG = AC.gate;
const BM_CFG = AC.beam;
const PAD_CFG = CONFIG.world.pad;
const V3S = CONFIG.world.vec3Stride;

/**
 * Pure helper computing a safe serac landing X at arc-length s so that
 * |x - predX| >= 40 + blockRadius (falls back to farther wall foot if narrow).
 */
export function computeSeracDropX(s, predX, blockRadius, uSeed = 0.5) {
  const z = zOfS(s);
  const cX = cx(z);
  const w = width(s);
  const halfFloor = Math.max(SR_CFG.minHalfFloor, w * 0.5 - blockRadius - SR_CFG.wallPad);
  const xMin = cX - halfFloor;
  const xMax = cX + halfFloor;
  const minDist = SR_CFG.safeDist + blockRadius;

  const leftHi = Math.min(xMax, predX - minDist);
  const rightLo = Math.max(xMin, predX + minDist);
  const leftLen = Math.max(0, leftHi - xMin);
  const rightLen = Math.max(0, xMax - rightLo);
  const total = leftLen + rightLen;

  if (total > SR_CFG.totalEps) {
    const pick = Math.max(0, Math.min(1, uSeed)) * total;
    if (pick <= leftLen && leftLen > 0) {
      return xMin + pick;
    }
    return rightLo + (pick - leftLen);
  }

  const footL = cX - w * 0.5 + SR_CFG.wallPad;
  const footR = cX + w * 0.5 - SR_CFG.wallPad;
  return Math.abs(footL - predX) >= Math.abs(footR - predX) ? footL : footR;
}

/**
 * Ray/segment vs expanded AABB intersection (zero allocation).
 */
export function segHitsBox(P, D, L, R, b) {
  const minX = b[0] - R, minY = b[1] - R, minZ = b[2] - R;
  const maxX = b[3] + R, maxY = b[4] + R, maxZ = b[5] + R;
  let t0 = 0;
  let t1 = L;

  if (Math.abs(D.x) < BM_CFG.eps) {
    if (P.x < minX || P.x > maxX) return false;
  } else {
    let a = (minX - P.x) / D.x;
    let c = (maxX - P.x) / D.x;
    if (a > c) { const tmp = a; a = c; c = tmp; }
    if (a > t0) t0 = a;
    if (c < t1) t1 = c;
    if (t0 > t1) return false;
  }

  if (Math.abs(D.y) < BM_CFG.eps) {
    if (P.y < minY || P.y > maxY) return false;
  } else {
    let a = (minY - P.y) / D.y;
    let c = (maxY - P.y) / D.y;
    if (a > c) { const tmp = a; a = c; c = tmp; }
    if (a > t0) t0 = a;
    if (c < t1) t1 = c;
    if (t0 > t1) return false;
  }

  if (Math.abs(D.z) < BM_CFG.eps) {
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

export class CanyonActors {
  constructor(opts) {
    const THREE = opts.THREE;
    this.THREE = THREE;
    this.canyon = opts.canyon;
    this.base = opts.base || new THREE.Vector3();
    this.pc = opts.pc !== false;
    this._boxApi = opts.boxApi || {
      addBoxes() {},
      removeBoxes() {},
      mover() { return null; },
    };

    const V3 = THREE.Vector3;
    this._v0 = new V3();
    this._v1 = new V3();
    this._m4 = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._s = new V3(1, 1, 1);
    this._zero = new V3(0, 0, 0);

    // Gate mover state
    this._gateMover = null;
    this.gateOpening = false;
    this._gateOpenTime = 0;

    // Pre-allocated scratch results (zero per-frame allocations)
    this._beamResult = {
      killed: 0,
      brokenArchCenters: [],
      unstableArchDropped: false,
      damBroken: false,
      damBreakPos: new V3(),
      brokenSeracPositions: [],
      killedUnits: [],
    };
    this._seracPosPool = [];
    for (let i = 0; i < SR_CFG.sList.length; i++) {
      this._seracPosPool.push(new V3());
    }
    this._landedSeracPositions = [];

    const fogU = opts.fogU || null;
    const stageScene = opts.stageScene || null;
    const base = this.base;

    // ---- BoltPool ----
    this._bolts = new BoltPool(THREE, { pc: this.pc });
    if (stageScene) stageScene.add(this._bolts.mesh);

    // ---- 10 GunPods: 6 S2 shelves + 4 S4 Hakuro terraces ----
    const podPositions = [];
    for (let i = 0; i < this.canyon.shelves.length; i++) {
      podPositions.push(this.canyon.shelves[i].podPos);
    }
    const portPods = opts.portPodPositions || CONFIG.world.portPodPositions;
    for (let i = 0; i < portPods.length; i++) {
      podPositions.push(portPods[i]);
    }

    this._pods = new GunPod(THREE, { positions: podPositions, base, fogU, pc: this.pc });
    this._pods.cfg.fireEvery = POD_CFG.fireEvery;
    this.s2PodCount = this.canyon.shelves.length;
    this.portPodStart = this.s2PodCount;
    this.podAwake = new Uint8Array(this._pods.units.length);
    for (let i = 0; i < this._pods.units.length; i++) {
      const u = this._pods.units[i];
      u.hp = POD_CFG.hp;
      u.maxHp = POD_CFG.hp;
      u.rin = false;
      u.alive = false;
      u.section = i < this.s2PodCount ? 's2' : 'port';
    }
    this._pods._syncMatrices();
    if (stageScene) stageScene.add(this._pods.group);

    // ---- SwarmGroup pools: 3 x 6 (S2 caves), 2 x 4 (lock), 2 x 8 (port) ----
    this.s2Waves = [];
    for (let w = 0; w < SW_CFG.s2WaveCount; w++) {
      const cave = this.canyon.caves[w];
      const sw = new SwarmGroup(THREE, {
        count: SW_CFG.s2Count,
        center: cave
          ? cave.spawnPos.clone()
          : new V3(0, SW_CFG.s2FallbackY, zOfS(SW_CFG.s2FallbackS0 + w * SW_CFG.s2FallbackSStep)),
        spread: SW_CFG.s2Spread,
        base,
        fogU,
        pc: this.pc,
      });
      this._deactivateSwarm(sw);
      this.s2Waves.push(sw);
      if (stageScene) stageScene.add(sw.group);
    }

    this.lockWaves = [];
    const padC = this.canyon.pad.center;
    const damRim = rimAt(CONFIG.world.dam.s);
    for (let w = 0; w < SW_CFG.lockWaveCount; w++) {
      const sw = new SwarmGroup(THREE, {
        count: SW_CFG.lockCount,
        center: new V3(
          padC.x + (w === 0 ? -SW_CFG.lockOffsetX : SW_CFG.lockOffsetX),
          damRim + SW_CFG.lockRimOffY,
          padC.z + SW_CFG.lockOffsetZ,
        ),
        spread: SW_CFG.lockSpread,
        base,
        fogU,
        pc: this.pc,
      });
      this._deactivateSwarm(sw);
      this.lockWaves.push(sw);
      if (stageScene) stageScene.add(sw.group);
    }

    this.portWaves = [];
    for (let w = 0; w < SW_CFG.portWaveCount; w++) {
      const pcOff = SW_CFG.portCenters[w];
      const sw = new SwarmGroup(THREE, {
        count: SW_CFG.portCount,
        center: new V3(pcOff[0], FLOOR_Y + pcOff[1], PORT_Z + pcOff[2]),
        spread: SW_CFG.portSpread,
        base,
        fogU,
        pc: this.pc,
      });
      this._deactivateSwarm(sw);
      this.portWaves.push(sw);
      if (stageScene) stageScene.add(sw.group);
    }

    this.allSwarms = [
      ...this.s2Waves,
      ...this.lockWaves,
      ...this.portWaves,
    ];

    // Flat foe & rinFoe arrays (built once, zero per-frame allocations)
    this.foes = [];
    this.rinFoes = [];
    for (let i = 0; i < this._pods.units.length; i++) {
      this.foes.push(this._pods.units[i]);
    }
    for (let g = 0; g < this.allSwarms.length; g++) {
      const units = this.allSwarms[g].units;
      for (let i = 0; i < units.length; i++) {
        this.foes.push(units[i]);
        this.rinFoes.push(units[i]);
      }
    }

    // ---- 6 Serac ice blocks (1 InstancedMesh) ----
    this._seracGeo = new THREE.DodecahedronGeometry(1, 0);
    this._seracMesh = new THREE.InstancedMesh(this._seracGeo, opts.mats.iceClear, SR_CFG.sList.length);
    this._seracMesh.frustumCulled = false;
    this._seracMesh.castShadow = this.pc;
    this._seracMesh.receiveShadow = true;
    if (stageScene) stageScene.add(this._seracMesh);

    this.seracs = [];
    for (let i = 0; i < SR_CFG.sList.length; i++) {
      const s = SR_CFG.sList[i];
      const z = zOfS(s);
      const r = SR_CFG.radiusBase + SR_CFG.radiusSpan * hash1(i * SR_CFG.seedStep + SR_CFG.seedOff);
      this.seracs.push({
        index: i,
        s,
        z,
        radius: r,
        state: 0, // 0=idle, 1=falling, 2=landed, 3=broken
        t: 0,
        x: cx(z),
        y: rimAt(s),
        rimY: rimAt(s),
        floorY: canyonFloor(s) + r * SR_CFG.floorFactor,
        boxes: [[0, 0, 0, 0, 0, 0]],
      });
      this._m4.compose(this._zero, this._q, this._zero);
      this._seracMesh.setMatrixAt(i, this._m4);
    }
    this._seracMesh.instanceMatrix.needsUpdate = true;

    // ---- Falling arch chunks (8 per arch, up to 24 active) ----
    this._chunkGeo = new THREE.DodecahedronGeometry(AR_CFG.chunkRadius, 0);
    this._chunkMesh = new THREE.InstancedMesh(this._chunkGeo, opts.mats.iceClear, AR_CFG.maxChunks);
    this._chunkMesh.frustumCulled = false;
    if (stageScene) stageScene.add(this._chunkMesh);
    this._chunkPos = new Float32Array(AR_CFG.maxChunks * V3S);
    this._chunkVel = new Float32Array(AR_CFG.maxChunks * V3S);
    this._chunkLife = new Float32Array(AR_CFG.maxChunks);
    this._chunkActive = false;
    for (let i = 0; i < AR_CFG.maxChunks; i++) {
      this._m4.compose(this._zero, this._q, this._zero);
      this._chunkMesh.setMatrixAt(i, this._m4);
    }
    this._chunkMesh.instanceMatrix.needsUpdate = true;
  }

  registerDynamicBoxes() {
    for (let i = 0; i < this.canyon.arches.length; i++) {
      this._boxApi.addBoxes(this.canyon.arches[i].boxes);
    }
    this._boxApi.addBoxes(this.canyon.dam.centerBoxes);
    this._gateMover = this._boxApi.mover('gate', this.canyon.gate.boxes);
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
        cy0 + ((i % SW_CFG.spawnVertMod) - 1) * SW_CFG.spawnVertStep,
        cz0 + Math.sin(a) * spread,
      );
      u.pos.copy(u.localPos).add(this.base);
      u.vel.set(0, 0, 0);
      u.hp = u.maxHp;
      u.alive = true;
      u.ramCd = 0;
    }
    sw._syncMatrices();
  }

  deactivateAllSwarms() {
    for (let g = 0; g < this.allSwarms.length; g++) {
      this._deactivateSwarm(this.allSwarms[g]);
    }
  }

  setPodsState(s2Alive, s2Awake, portAlive, portAwake) {
    for (let i = 0; i < this._pods.units.length; i++) {
      const u = this._pods.units[i];
      if (i < this.s2PodCount) {
        u.alive = s2Alive;
        this.podAwake[i] = s2Awake ? 1 : 0;
      } else {
        u.alive = portAlive;
        this.podAwake[i] = portAwake ? 1 : 0;
      }
    }
    this._pods._syncMatrices();
  }

  wakeS2PodsNear(lx, ly, lz) {
    const wakeSq = POD_CFG.wakeDist * POD_CFG.wakeDist;
    let woken = 0;
    for (let i = 0; i < this.s2PodCount; i++) {
      if (this.podAwake[i]) continue;
      const u = this._pods.units[i];
      const dx = u.localPos.x - lx;
      const dy = u.localPos.y - ly;
      const dz = u.localPos.z - lz;
      if (dx * dx + dy * dy + dz * dz <= wakeSq) {
        this.podAwake[i] = 1;
        u.alive = true;
        u.hp = POD_CFG.hp;
        woken++;
      }
    }
    if (woken > 0) this._pods._syncMatrices();
    return woken;
  }

  spawnS2Wave(w) {
    const cave = this.canyon.caves[w];
    if (!cave) return;
    this._activateSwarm(this.s2Waves[w], cave.spawnPos.x, cave.spawnPos.y, cave.spawnPos.z, SW_CFG.s2ActiveSpread);
    if (cave.glowMesh) cave.glowMesh.visible = false;
  }

  spawnLockWave(w) {
    const pc = this.canyon.pad.center;
    const damRim = rimAt(CONFIG.world.dam.s);
    this._activateSwarm(
      this.lockWaves[w],
      pc.x + (w === 0 ? -SW_CFG.lockActiveOffsetX : SW_CFG.lockActiveOffsetX),
      damRim + SW_CFG.lockActiveRimOffY,
      pc.z + SW_CFG.lockActiveOffsetZ,
      SW_CFG.lockActiveSpread,
    );
  }

  activatePortForces() {
    for (let i = this.portPodStart; i < this._pods.units.length; i++) {
      this.podAwake[i] = 1;
      this._pods.units[i].alive = true;
      this._pods.units[i].hp = POD_CFG.hp;
    }
    this._pods._syncMatrices();
    this.activatePortSwarms();
  }

  activatePortSwarms() {
    for (let w = 0; w < this.portWaves.length; w++) {
      const pcOff = SW_CFG.portCenters[w];
      this._activateSwarm(this.portWaves[w], pcOff[0], FLOOR_Y + pcOff[1], PORT_Z + pcOff[2], SW_CFG.portSpread);
    }
  }

  kill(t) {
    if (!t || !t.alive) return false;
    if (t.kind === 'gunpod') {
      return this._pods.kill(t);
    }
    for (let g = 0; g < this.allSwarms.length; g++) {
      if (this.allSwarms[g].units.includes(t)) {
        return this.allSwarms[g].kill(t);
      }
    }
    return false;
  }

  _spawnArchChunks(center) {
    let slot = 0;
    for (let k = 0; k < AR_CFG.chunksPerArch; k++) {
      while (slot < AR_CFG.maxChunks && this._chunkLife[slot] > 0) slot++;
      const idx = slot < AR_CFG.maxChunks ? slot++ : k;
      const o = idx * V3S;
      const a = (k / AR_CFG.chunksPerArch) * Math.PI * 2;
      this._chunkPos[o] = center.x + Math.cos(a) * AR_CFG.chunkSpreadX;
      this._chunkPos[o + 1] = center.y + (hash1(k * AR_CFG.chunkSeedStep + 1) - 0.5) * AR_CFG.chunkSpreadY;
      this._chunkPos[o + 2] = center.z + Math.sin(a) * AR_CFG.chunkSpreadZ;
      this._chunkVel[o] = Math.cos(a) * (AR_CFG.chunkVelBase + AR_CFG.chunkVelSpan * hash1(k * AR_CFG.chunkSeedStep + AR_CFG.chunkSeedOffV));
      this._chunkVel[o + 1] = AR_CFG.chunkVelYBase + AR_CFG.chunkVelYSpan * hash1(k * AR_CFG.chunkSeedStep + AR_CFG.chunkSeedOffVy);
      this._chunkVel[o + 2] = Math.sin(a) * (AR_CFG.chunkVelBase + AR_CFG.chunkVelSpan * hash1(k * AR_CFG.chunkSeedStep + AR_CFG.chunkSeedOffVz));
      this._chunkLife[idx] = AR_CFG.chunkLife;
    }
    this._chunkActive = true;
  }

  hitBeam(P, D, L, R, thin) {
    const res = this._beamResult;
    res.killed = 0;
    res.brokenArchCenters.length = 0;
    res.unstableArchDropped = false;
    res.damBroken = false;
    res.brokenSeracPositions.length = 0;
    res.killedUnits.length = 0;

    const rad = R || BM_CFG.defaultRadius;
    const dropR2 = AR_CFG.dropKillRadius * AR_CFG.dropKillRadius;

    // 1. Arches: thick breaks any; thin breaks only unstable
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
      this._boxApi.removeBoxes(arch.boxes);
      this._spawnArchChunks(arch.center);
      res.brokenArchCenters.push(arch.center);

      if (arch.unstable) {
        for (let g = 0; g < this.allSwarms.length; g++) {
          const units = this.allSwarms[g].units;
          for (let j = 0; j < units.length; j++) {
            const u = units[j];
            if (!u.alive) continue;
            const dx = u.localPos.x - arch.center.x;
            const dy = u.localPos.y - arch.center.y;
            const dz = u.localPos.z - arch.center.z;
            if (dy <= AR_CFG.dropKillDyMax && (dx * dx + dy * dy + dz * dz) <= dropR2) {
              if (this.kill(u)) {
                res.killed++;
                res.killedUnits.push(u);
              }
            }
          }
        }
        res.unstableArchDropped = true;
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
        this._boxApi.removeBoxes(dam.centerBoxes);
        this._boxApi.removeBoxes(this.canyon.gate.boxes);
        res.damBroken = true;
        res.damBreakPos.set(dam.x, dam.floor + GT_CFG.damBurstYOff, dam.z);
      }
    }

    // 3. Thick beam breaks landed serac blocks
    if (!thin) {
      for (let i = 0; i < this.seracs.length; i++) {
        const sr = this.seracs[i];
        if (sr.state !== 2) continue;
        if (segHitsBox(P, D, L, rad, sr.boxes[0])) {
          sr.state = 3;
          this._boxApi.removeBoxes(sr.boxes);
          this._m4.compose(this._zero, this._q, this._zero);
          this._seracMesh.setMatrixAt(i, this._m4);
          this._seracMesh.instanceMatrix.needsUpdate = true;
          const sp = this._seracPosPool[i];
          sp.set(sr.x, sr.y, sr.z);
          res.brokenSeracPositions.push(sp);
        }
      }
    }

    // 4. Beam vs living foes
    for (let i = 0; i < this.foes.length; i++) {
      const f = this.foes[i];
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
        if (this.kill(f)) {
          res.killed++;
          res.killedUnits.push(f);
        }
      }
    }

    return res;
  }

  groundAt(lx, lz, ly) {
    const pad = this.canyon.pad;
    if (lx >= pad.x0 && lx <= pad.x1 && lz >= pad.z0 && lz <= pad.z1) {
      if (ly == null || ly >= pad.top - PAD_CFG.groundTol) {
        return pad.top;
      }
    }
    return null;
  }

  countS2PodsDown() {
    let down = 0;
    for (let i = 0; i < this.s2PodCount; i++) {
      if (this.podAwake[i] && !this._pods.units[i].alive) down++;
    }
    return down;
  }

  countPortPodsDown() {
    let down = 0;
    for (let i = this.portPodStart; i < this._pods.units.length; i++) {
      if (this.podAwake[i] && !this._pods.units[i].alive) down++;
    }
    return down;
  }

  countLivingS2Swarms() {
    let n = 0;
    for (let w = 0; w < this.s2Waves.length; w++) n += this.s2Waves[w].aliveCount;
    return n;
  }

  countS2SwarmsUnderArch(archIndex) {
    const arch = this.canyon.arches[archIndex];
    if (!arch || arch.broken) return 0;
    const r2 = AR_CFG.unstableMarkRadius * AR_CFG.unstableMarkRadius;
    let count = 0;
    for (let g = 0; g < this.s2Waves.length; g++) {
      const units = this.s2Waves[g].units;
      for (let j = 0; j < units.length; j++) {
        const u = units[j];
        if (!u.alive) continue;
        const dx = u.localPos.x - arch.center.x;
        const dy = u.localPos.y - arch.center.y;
        const dz = u.localPos.z - arch.center.z;
        if (dy <= AR_CFG.unstableMarkDyMax && (dx * dx + dy * dy + dz * dz) <= r2) {
          count++;
        }
      }
    }
    return count;
  }

  findNearestLivingSwarm(lx, ly, lz, outDistSq) {
    let nearSwarm = null;
    let nearD2 = Infinity;
    for (let i = 0; i < this.rinFoes.length; i++) {
      const u = this.rinFoes[i];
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
    if (outDistSq) outDistSq[0] = nearD2;
    return nearSwarm;
  }

  get passageOpen() {
    return this.canyon.gate.opened || this.canyon.dam.broken;
  }

  openGate() {
    if (this.gateOpening) return false;
    this.gateOpening = true;
    this._gateOpenTime = 0;
    this.canyon.gate.opened = true;
    return true;
  }

  snapGateOpen() {
    if (this.canyon.gate.opened) return;
    this.canyon.gate.opened = true;
    const rem = GT_CFG.liftHeight - this.canyon.gate.openY;
    if (rem > 0) {
      this.canyon.gate.openY = GT_CFG.liftHeight;
      this.canyon.gate.mesh.position.y += rem;
      if (this._gateMover) this._gateMover.move(0, rem, 0);
    }
  }

  updateGate(dt) {
    if (!this.gateOpening) return false;
    const remTime = GT_CFG.openDuration - this._gateOpenTime;
    const stepDt = dt < remTime ? dt : remTime;
    let moved = false;
    if (stepDt > 0) {
      const dy = GT_CFG.openSpeed * stepDt;
      this._gateOpenTime += stepDt;
      this.canyon.gate.openY += dy;
      this.canyon.gate.mesh.position.y += dy;
      if (this._gateMover) this._gateMover.move(0, dy, 0);
      moved = true;
    }
    if (this._gateOpenTime >= GT_CFG.openDuration) {
      this.gateOpening = false;
    }
    return moved;
  }

  updateFoes(dt, pLocal, pVel, hitPlayer) {
    const lz = pLocal.z;
    this._pods.update(dt, pLocal, pVel, this._bolts, this.canyon.staticBoxes);
    for (let g = 0; g < this.allSwarms.length; g++) {
      const sw = this.allSwarms[g];
      if (sw.aliveCount === 0) continue;
      let anyNear = false;
      for (let j = 0; j < sw.units.length; j++) {
        const u = sw.units[j];
        if (!u.alive) continue;
        if (u.localPos.z - lz <= SW_CFG.disengageZ) {
          anyNear = true;
          break;
        }
      }
      sw.update(dt, anyNear ? pLocal : null, hitPlayer);
    }
    this._bolts.update(dt, pLocal, this.canyon.staticBoxes, hitPlayer);
  }

  updateSeracs(dt, s, lx, velX, allowTrigger) {
    this._landedSeracPositions.length = 0;
    let seracDirty = false;
    for (let i = 0; i < this.seracs.length; i++) {
      const sr = this.seracs[i];
      if (sr.state === 0 && allowTrigger) {
        const ahead = sr.s - s;
        if (ahead >= SR_CFG.aheadMin && ahead <= SR_CFG.aheadMax) {
          const predX = lx + velX * SR_CFG.fallDuration;
          sr.x = computeSeracDropX(sr.s, predX, sr.radius, hash1(i * SR_CFG.dropSeedStep + SR_CFG.dropSeedOff));
          sr.y = sr.rimY;
          sr.t = 0;
          sr.state = 1;
          seracDirty = true;
        }
      } else if (sr.state === 1) {
        sr.t += dt;
        const frac = Math.min(1, sr.t / SR_CFG.fallDuration);
        sr.y = sr.rimY - (sr.rimY - sr.floorY) * frac * frac;
        this._v0.set(sr.x, sr.y, sr.z);
        this._v1.set(sr.radius, sr.radius * SR_CFG.scaleY, sr.radius);
        this._m4.compose(this._v0, this._q, this._v1);
        this._seracMesh.setMatrixAt(i, this._m4);
        seracDirty = true;

        if (frac >= 1) {
          sr.state = 2;
          const b = sr.boxes[0];
          b[0] = sr.x - sr.radius; b[1] = sr.floorY - sr.radius; b[2] = sr.z - sr.radius;
          b[3] = sr.x + sr.radius; b[4] = sr.floorY + sr.radius; b[5] = sr.z + sr.radius;
          this._boxApi.addBoxes(sr.boxes);
          const lp = this._seracPosPool[i];
          lp.set(sr.x, sr.y, sr.z);
          this._landedSeracPositions.push(lp);
        }
      }
    }
    if (seracDirty) this._seracMesh.instanceMatrix.needsUpdate = true;
    return this._landedSeracPositions;
  }

  updateChunks(dt) {
    if (!this._chunkActive) return;
    let anyAlive = false;
    for (let i = 0; i < AR_CFG.maxChunks; i++) {
      if (this._chunkLife[i] <= 0) continue;
      this._chunkLife[i] -= dt;
      const o = i * V3S;
      if (this._chunkLife[i] <= 0) {
        this._m4.compose(this._zero, this._q, this._zero);
      } else {
        anyAlive = true;
        this._chunkVel[o + 1] -= AR_CFG.fallGravity * dt;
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

  dispose() {
    this._pods.dispose();
    for (let g = 0; g < this.allSwarms.length; g++) this.allSwarms[g].dispose();
    this._bolts.dispose();
    this._seracGeo.dispose();
    this._chunkGeo.dispose();
  }
}
