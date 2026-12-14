// Flat-ish procedural test stage (`stagetest`) exercising every G14 kit feature (G14).
// Reachable via ?dest=stagetest; supports ?stress=0..4 and ?perf=1.

import { createStageRenderer } from './stage_kit.js';
import { loadSet, STAGE_PALETTES } from './stage_tex.js';
import { applyStageFog } from './stage_fog.js';
import { Clipmap, TerrainMaterial } from './stage_terrain.js';
import { Streaks, Curtains, Plume, Burst, Sparkles, BlobShadow, HeatHaze } from './stage_fx.js';
import { BoltPool, SwarmGroup, GunPod } from './stage_foes.js';

function hash2(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uz;
}

/**
 * Deterministic procedural terrain height function for stagetest.
 * heightFn(x, z) = 40 * noise(x / 900, z / 900) + 12 * noise(x / 160, z / 160)
 */
export function testHeightFn(x, z) {
  return 40 * noise2(x / 900, z / 900) + 12 * noise2(x / 160, z / 160);
}

export const STRESS_PROFILES = Object.freeze([
  // 0: phone budget (particles <= 1200, draws <= 70)
  { stress: 0, res: 1024, levels: 5, cell: 4, streaks: 280, curtains: 160, plume: 180, burst: 280, sparkles: 0, pods: 3, swarms: 1, swarmSize: 6, extraProps: 0, heatHaze: false },
  // 1: light PC
  { stress: 1, res: 1024, levels: 5, cell: 3, streaks: 650, curtains: 360, plume: 420, burst: 650, sparkles: 320, pods: 3, swarms: 2, swarmSize: 6, extraProps: 12, heatHaze: true },
  // 2: PC budget (particles <= 6000, draws <= 180)
  { stress: 2, res: 2048, levels: 6, cell: 2, streaks: 1300, curtains: 800, plume: 900, burst: 1300, sparkles: 900, pods: 3, swarms: 2, swarmSize: 6, extraProps: 24, heatHaze: true },
  // 3: 1.5x PC
  { stress: 3, res: 2048, levels: 6, cell: 2, streaks: 2000, curtains: 1200, plume: 1400, burst: 2000, sparkles: 1400, pods: 6, swarms: 3, swarmSize: 8, extraProps: 48, heatHaze: true },
  // 4: 2x PC
  { stress: 4, res: 2048, levels: 6, cell: 2, streaks: 2800, curtains: 1800, plume: 2000, burst: 2900, sparkles: 2000, pods: 9, swarms: 4, swarmSize: 10, extraProps: 80, heatHaze: true },
]);

export function getStressConfig(stressOverride, pc = true) {
  let s = stressOverride;
  if (s == null) {
    try {
      if (typeof location !== 'undefined' && location.search) {
        const raw = new URLSearchParams(location.search).get('stress');
        if (raw !== null && raw !== '' && !Number.isNaN(Number(raw))) s = Number(raw);
      }
    } catch {
      // ignore
    }
  }
  if (s == null) s = pc ? 2 : 0;
  const idx = Math.max(0, Math.min(4, Math.round(s)));
  return STRESS_PROFILES[idx];
}

class TestStageGame {
  constructor(ctx, res) {
    this.ctx = ctx;
    this.THREE = ctx.THREE;
    this.res = res;
    this.cfg = res.cfg;
    this._phase = 0;
    this._done = false;
    this._t = 0;

    // Ship mover state (200 x 40 x 60 moving along +X at 20 m/s between -1500 and +1500)
    this._shipX = -400;
    this._shipY = testHeightFn(-400, -900) + 60;
    this._shipZ = -900;
    this._shipDir = 1;
    this._shipSpeed = 20;
    this._shipBoxes = [[
      this._shipX - 100, this._shipY - 20, this._shipZ - 30,
      this._shipX + 100, this._shipY + 20, this._shipZ + 30,
    ]];
    this._shipMover = null;

    // Reusable scratch vectors (zero per-frame allocation)
    this._pLocal = new this.THREE.Vector3();
    this._shipPos = new this.THREE.Vector3(this._shipX, this._shipY, this._shipZ);
    this._shipVel = new this.THREE.Vector3(this._shipSpeed, 0, 0);
    this._towerGoal = new this.THREE.Vector3(300, res.towerBaseY + 120, -400);
    this._blobItems = [
      { pos: new this.THREE.Vector3(), radius: 14 },
      { pos: new this.THREE.Vector3(), radius: 12 },
      { pos: new this.THREE.Vector3(), radius: 12 },
    ];
    this._foes = [];
    this._rinFoes = [];
    this._swarms = [];
    this._pods = null;
    this._bolts = null;

    this.perfPoints = [
      { pos: [0, 180, 600], look: [300, 120, -400] },
      { pos: [450, 260, -100], look: [-200, 80, -900] },
      { pos: [-800, 140, -600], look: [300, 160, -400] },
      { pos: [200, 80, -1200], look: [0, 60, 0] },
    ];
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
    const fx = this.res.fx;
    return fx.streaks.alive + fx.curtains.alive + fx.plume.alive + fx.burst.alive + fx.sparkles.alive;
  }

  maxParticles() {
    const fx = this.res.fx;
    return fx.streaks.max + fx.curtains.max + fx.plume.max + fx.burst.max + fx.sparkles.max;
  }

  start() {
    const { THREE, stageScene, base, pc } = this.ctx;
    const fogU = this.res.stage.fogU;

    // Register moving ship collider with carry
    this._shipMover = this.ctx.mover('test_ship', this._shipBoxes);
    this.res.shipMesh.position.set(this._shipX, this._shipY, this._shipZ);

    // Build shared bolt pool
    this._bolts = new BoltPool(THREE, { pc });
    if (stageScene) stageScene.add(this._bolts.mesh);

    // Build GunPods (3 at stress 0..2, scaled up at stress 3..4)
    const podPositions = [];
    const podCount = this.cfg.pods;
    for (let i = 0; i < podCount; i++) {
      const a = (i / podCount) * Math.PI * 2 + 0.3;
      const r = 240 + (i % 3) * 90;
      const px = 300 + Math.cos(a) * r;
      const pz = -400 + Math.sin(a) * r;
      const py = this.res.clipmap.heightAt(px, pz);
      podPositions.push([px, py, pz]);
    }
    this._pods = new GunPod(THREE, { positions: podPositions, base, fogU, pc });
    if (stageScene) stageScene.add(this._pods.group);

    // Build SwarmGroups (1..4 depending on stress)
    for (let g = 0; g < this.cfg.swarms; g++) {
      const cx = (g % 2 === 0 ? -250 : 520) + g * 80;
      const cz = -550 - g * 180;
      const cy = this.res.clipmap.heightAt(cx, cz) + 140;
      const sw = new SwarmGroup(THREE, {
        count: this.cfg.swarmSize,
        center: new THREE.Vector3(cx, cy, cz),
        spread: 70,
        base,
        fogU,
        pc,
      });
      this._swarms.push(sw);
      if (stageScene) stageScene.add(sw.group);
    }

    // Flat foe & rinFoe arrays (built once, mutated never)
    this._foes.length = 0;
    this._rinFoes.length = 0;
    for (let i = 0; i < this._pods.units.length; i++) {
      this._foes.push(this._pods.units[i]);
      this._rinFoes.push(this._pods.units[i]);
    }
    for (let g = 0; g < this._swarms.length; g++) {
      const units = this._swarms[g].units;
      for (let i = 0; i < units.length; i++) {
        this._foes.push(units[i]);
        this._rinFoes.push(units[i]);
      }
    }

    this._phase = 0;
    this.ctx.say('start');
    this.ctx.marker.set(this._towerGoal, 'TOWER');
    this.ctx.bar.set(0, 'APPROACH TOWER');
  }

  jump(n) {
    const p = Math.max(0, Math.min(1, n | 0));
    this._phase = p;
    const pl = this.ctx.player;
    if (pl && pl.pos) {
      if (p === 0) {
        pl.pos.set(0, 140, 300).add(this.ctx.base);
      } else {
        pl.pos.set(300, this.res.towerBaseY + 140, -180).add(this.ctx.base);
        this.ctx.say('pods_awake');
        this.ctx.bar.set(0, 'DESTROY GUN PODS');
      }
    }
  }

  onStepDown(step) {
    if (step === 0 && this.res.heatHaze) {
      this.res.heatHaze.enabled = false;
    } else if (step === 1) {
      const fx = this.res.fx;
      fx.sparkles.setScale(0.5);
      fx.curtains.setScale(0.5);
      fx.plume.setScale(0.5);
    }
  }

  kill(t) {
    if (!t || !t.alive) return false;
    let killed = false;
    if (t.kind === 'gunpod' && this._pods) {
      killed = this._pods.kill(t);
    } else {
      for (let g = 0; g < this._swarms.length; g++) {
        if (this._swarms[g].units.includes(t)) {
          killed = this._swarms[g].kill(t);
          break;
        }
      }
    }
    if (killed) {
      this.res.fx.burst.emit(t.localPos, 'fire', 18, 1.1);
      this.ctx.explode(t.localPos, 8);
    }
    return killed;
  }

  beam(P, D, L, R, _thin, _hit) {
    let broken = 0;
    for (let i = 0; i < this._foes.length; i++) {
      const f = this._foes[i];
      if (!f.alive) continue;
      const dx = f.localPos.x - P.x;
      const dy = f.localPos.y - P.y;
      const dz = f.localPos.z - P.z;
      const s = dx * D.x + dy * D.y + dz * D.z;
      if (s < 0 || s > L) continue;
      const px = P.x + D.x * s - f.localPos.x;
      const py = P.y + D.y * s - f.localPos.y;
      const pz = P.z + D.z * s - f.localPos.z;
      const rr = f.r + (R || 12);
      if (px * px + py * py + pz * pz <= rr * rr) {
        if (this.kill(f)) broken++;
      }
    }
    return broken;
  }

  groundAt(lx, lz, ly) {
    const b = this._shipBoxes[0];
    if (lx >= b[0] && lx <= b[3] && lz >= b[2] && lz <= b[5]) {
      if (ly == null || ly >= b[1] - 5) return b[4];
    }
    return null;
  }

  update(dt) {
    if (this._done) return 'done';
    this._t += dt;

    const pl = this.ctx.player;
    if (pl && pl.pos) {
      this._pLocal.copy(pl.pos).sub(this.ctx.base);
    } else {
      this._pLocal.set(0, 140, 0);
    }

    // 1. Move test ship along X between -1500 and +1500
    let dx = this._shipDir * this._shipSpeed * dt;
    const nextX = this._shipX + dx;
    if (nextX > 1500) {
      dx = 1500 - this._shipX;
      this._shipDir = -1;
    } else if (nextX < -1500) {
      dx = -1500 - this._shipX;
      this._shipDir = 1;
    }
    this._shipX += dx;
    if (this._shipMover && dx !== 0) {
      this._shipMover.move(dx, 0, 0);
    }
    this.res.shipMesh.position.set(this._shipX, this._shipY, this._shipZ);
    this._shipPos.set(this._shipX - this._shipDir * 100, this._shipY - 18, this._shipZ);
    this._shipVel.set(this._shipDir * this._shipSpeed, 0, 0);

    // 2. Update terrain clipmap & FX
    const camLocal = this.res.stage.cam.position;
    this.res.clipmap.update(camLocal);
    const fx = this.res.fx;
    fx.streaks.update(dt, camLocal);
    fx.curtains.update(dt);
    fx.plume.update(dt, this._shipPos, this._shipVel);
    fx.burst.update(dt);
    fx.sparkles.update(dt, camLocal, this.res.groundFn);

    // Blob shadows under player + wingmen
    this._blobItems[0].pos.copy(this._pLocal);
    const wUnits = this.ctx.wing && this.ctx.wing.units;
    if (wUnits && wUnits[0] && wUnits[0].pos) {
      this._blobItems[1].pos.copy(wUnits[0].pos).sub(this.ctx.base);
    } else {
      this._blobItems[1].pos.set(this._pLocal.x - 35, this._pLocal.y, this._pLocal.z + 25);
    }
    if (wUnits && wUnits[1] && wUnits[1].pos) {
      this._blobItems[2].pos.copy(wUnits[1].pos).sub(this.ctx.base);
    } else {
      this._blobItems[2].pos.set(this._pLocal.x + 35, this._pLocal.y, this._pLocal.z + 25);
    }
    fx.blob.update(this._blobItems, this.res.groundFn);

    // 3. Update foes & bolts
    const pVel = pl && pl.vel ? pl.vel : null;
    if (this._pods) this._pods.update(dt, this._pLocal, pVel, this._bolts, this.res.staticBoxes);
    for (let g = 0; g < this._swarms.length; g++) {
      this._swarms[g].update(dt, this._pLocal, this.ctx.hitPlayer);
    }
    if (this._bolts) this._bolts.update(dt, this._pLocal, this.res.staticBoxes, this.ctx.hitPlayer);

    // 4. Phase progression (Phase 0: reach tower -> Phase 1: destroy pods -> clear)
    if (this._phase === 0) {
      const dist = this._pLocal.distanceTo(this._towerGoal);
      const prog = Math.max(0, Math.min(1, 1 - (dist - 350) / 700));
      this.ctx.bar.set(prog, 'APPROACH TOWER');
      if (dist <= 350) {
        this._phase = 1;
        this.ctx.say('pods_awake');
        this.ctx.bar.set(0, 'DESTROY GUN PODS');
      }
    } else if (this._phase === 1) {
      const total = this._pods ? this._pods.units.length : 0;
      const alive = this._pods ? this._pods.aliveCount : 0;
      const doneCount = total - alive;
      this.ctx.bar.set(total > 0 ? doneCount / total : 1, `GUN PODS ${doneCount}/${total}`);

      // Mark next living gun pod
      let nextPod = null;
      if (this._pods) {
        for (let i = 0; i < this._pods.units.length; i++) {
          if (this._pods.units[i].alive) {
            nextPod = this._pods.units[i];
            break;
          }
        }
      }
      if (nextPod) {
        this.ctx.marker.set(nextPod.localPos, 'GUN POD');
      } else {
        this._done = true;
        this.ctx.marker.clear();
        this.ctx.bar.clear();
        this.ctx.say('finish');
        this.ctx.end('clear');
        return 'done';
      }
    }

    return 'run';
  }

  dispose() {
    if (this._pods) this._pods.dispose();
    for (let g = 0; g < this._swarms.length; g++) this._swarms[g].dispose();
    if (this._bolts) this._bolts.dispose();
    this.res.clipmap.dispose();
    this.res.fx.streaks.dispose();
    this.res.fx.curtains.dispose();
    this.res.fx.plume.dispose();
    this.res.fx.burst.dispose();
    this.res.fx.sparkles.dispose();
    this.res.fx.blob.dispose();
    this.res.stage.dispose();
  }
}

/**
 * Build the `stagetest` destination module per 60 §4.
 */
export async function build(THREE, opts = {}) {
  const pc = opts.pc != null ? !!opts.pc : !opts.phone;
  const phone = !pc;
  const cfg = getStressConfig(opts.stress, pc);

  const sunDir = new THREE.Vector3(0.55, 0.48, -0.68).normalize();
  const sunColor = 0xFDEFDA;
  const fogColor = 0xC8DDEE;
  const far = pc ? 12000 : 5500;

  const stage = createStageRenderer(THREE, opts.renderer, {
    pc,
    phone,
    far,
    sun: { dir: sunDir, color: sunColor, intensity: 2.9 },
    hemi: { sky: 0x6AA0CC, ground: 0x584D46, intensity: 0.8 },
    sky: { zenith: 0x1D4C72, horizon: fogColor, fogColor, sunColor, wind: [22, 8] },
    fog: { color: fogColor, sunColor, density: 0.00014, heightFalloff: 0.0014, baseY: 0, inscatter: 0.55 },
  });

  // Load texture set (graceful procedural fallbacks when WebP files are absent)
  const texRes = await loadSet(THREE, 'stagetest', [
    { name: 'snow', mean: STAGE_PALETTES.canyon[3] },
    { name: 'rock', mean: STAGE_PALETTES.canyon[6] },
    { name: 'ice', mean: STAGE_PALETTES.canyon[1] },
  ], pc);

  const terrainMat = TerrainMaterial(THREE, [
    { ...texRes.tex.snow, scale: 28, slope0: 0.28 },
    { ...texRes.tex.rock, scale: 36, slope0: 0.28 },
    { ...texRes.tex.ice, scale: 42, heightMin: 30, heightMax: 160 },
  ], {
    pc,
    fogU: stage.fogU,
    snowSparkle: pc,
    sunDir,
  });

  const clipmap = new Clipmap(THREE, testHeightFn, {
    size: 12000,
    res: cfg.res,
    levels: cfg.levels,
    cell: cfg.cell,
    pc,
    material: terrainMat,
    receiveShadow: true,
    castShadow: false,
  });
  stage.add(clipmap.group);
  stage.setTexBytes(texRes.bytes + clipmap.bytes);

  const groundFn = (lx, lz) => clipmap.heightAt(lx, lz);
  stage.setGroundFn(groundFn);

  // Test box tower: 60 x 200 x 60 at (300, hTower, -400)
  const towerBaseY = clipmap.heightAt(300, -400);
  const towerGeo = new THREE.BoxGeometry(60, 200, 60);
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x4A4F57, roughness: 0.78, metalness: 0.3 });
  applyStageFog(towerMat, stage.fogU);
  const towerMesh = new THREE.Mesh(towerGeo, towerMat);
  towerMesh.position.set(300, towerBaseY + 100, -400);
  towerMesh.castShadow = pc;
  towerMesh.receiveShadow = true;
  stage.add(towerMesh);

  // Moving box ship: 200 x 40 x 60
  const shipGeo = new THREE.BoxGeometry(200, 40, 60);
  const shipMat = new THREE.MeshStandardMaterial({ color: 0x7E2B22, roughness: 0.72, metalness: 0.4 });
  applyStageFog(shipMat, stage.fogU);
  const shipMesh = new THREE.Mesh(shipGeo, shipMat);
  shipMesh.castShadow = pc;
  shipMesh.receiveShadow = true;
  stage.add(shipMesh);

  // Optional stress prop boxes (instanced, 1 draw call)
  if (cfg.extraProps > 0) {
    const pGeo = new THREE.BoxGeometry(24, 55, 24);
    const pMat = new THREE.MeshStandardMaterial({ color: 0x585651, roughness: 0.82, metalness: 0.25 });
    applyStageFog(pMat, stage.fogU);
    const pInst = new THREE.InstancedMesh(pGeo, pMat, cfg.extraProps);
    const m4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < cfg.extraProps; i++) {
      const a = i * 2.39996;
      const r = 450 + i * 28;
      const px = Math.cos(a) * r;
      const pz = -400 + Math.sin(a) * r;
      const py = clipmap.heightAt(px, pz) + 25;
      pos.set(px, py, pz);
      m4.compose(pos, quat, scl);
      pInst.setMatrixAt(i, m4);
    }
    pInst.instanceMatrix.needsUpdate = true;
    pInst.castShadow = pc;
    pInst.receiveShadow = true;
    stage.add(pInst);
  }

  // Shared particle FX
  const streaks = new Streaks(THREE, { pc, max: cfg.streaks, wind: [26, -6, 10] });
  const curtains = new Curtains(THREE, {
    pc,
    max: cfg.curtains,
    rims: [[270, towerBaseY + 200, -430, 330, towerBaseY + 200, -370]],
  });
  const plume = new Plume(THREE, { pc, max: cfg.plume });
  const burst = new Burst(THREE, { pc, max: cfg.burst });
  const sparkles = new Sparkles(THREE, { pc, max: cfg.sparkles });
  const blob = new BlobShadow(THREE, 8, { pc });

  stage.add(streaks.mesh);
  stage.add(curtains.mesh);
  stage.add(plume.mesh);
  stage.add(burst.mesh);
  if (pc && cfg.sparkles > 0) stage.add(sparkles.mesh);
  stage.add(blob.mesh);

  const heatHaze = (pc && cfg.heatHaze) ? new HeatHaze(THREE, { pc, enabled: true }) : null;
  if (heatHaze) stage.setHeatHaze(heatHaze);

  // Main-scene matching lights (per 60 §4)
  const group = new THREE.Group();
  const mainSun = new THREE.DirectionalLight(sunColor, 2.6);
  mainSun.position.copy(sunDir).multiplyScalar(1000);
  const mainHemi = new THREE.HemisphereLight(0x7BA9D0, 0x584D46, 0.85);
  group.add(mainSun, mainHemi);

  const staticBoxes = [
    [270, towerBaseY, -430, 330, towerBaseY + 200, -370],
  ];

  const sharedRes = {
    cfg,
    stage,
    clipmap,
    groundFn,
    towerBaseY,
    shipMesh,
    staticBoxes,
    heatHaze,
    fx: { streaks, curtains, plume, burst, sparkles, blob },
  };

  let activeGame = null;
  const spawnY = clipmap.heightAt(0, 300) + 140;

  return {
    group,
    boxes: staticBoxes,
    spawn: [0, spawnY, 300],
    yaw: 0,
    ground(lx, lz, ly) {
      const gh = clipmap.heightAt(lx, lz);
      const ex = activeGame ? activeGame.groundAt(lx, lz, ly) : null;
      return ex != null && ex > gh ? ex : gh;
    },
    gravity: 3.0,
    radius: 6000,
    fog: { color: fogColor, near: 600, far: pc ? 11000 : 5000 },
    wingFollow: true,
    keep: true,
    space: false,
    stage,
    game(ctx) {
      activeGame = new TestStageGame(ctx, sharedRes);
      return activeGame;
    },
    stats() {
      const st = stage.stats();
      return {
        ...st,
        stress: cfg.stress,
        particlesMax: activeGame ? activeGame.maxParticles() : (cfg.streaks + cfg.curtains + cfg.plume + cfg.burst + cfg.sparkles),
        foesTotal: cfg.pods + cfg.swarms * cfg.swarmSize,
      };
    },
  };
}
