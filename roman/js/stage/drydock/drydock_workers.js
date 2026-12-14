// drydock_workers.js — 12 worker bots on mooring arms (3 per arm) and 24/8 welding spark points.
// Layer 3 (actors): imports only drydock_config.js. Does NOT know phases or radio lines.

import { CONFIG, TIER } from './drydock_config.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildWorkers(THREE, opts = {}) {
  const C = CONFIG;
  const pc = opts.pc != null ? !!opts.pc : !opts.phone;
  const tier = pc ? TIER.pc : TIER.phone;
  const base = opts.base || new THREE.Vector3(...C.base);

  const group = new THREE.Group();
  group.name = 'drydock_workers';
  const disposables = [];

  // 1. Worker bots (12 total = 3 per arm, 2 InstancedMeshes: body + red lamp)
  const wSize = C.arms.workerSize;
  const bodyGeo = new THREE.BoxGeometry(wSize[0], wSize[1], wSize[2]);
  const lampGeo = new THREE.BoxGeometry(2.4, 1.4, 2.4);
  lampGeo.translate(0, wSize[1] * 0.5 + 0.7, 0);

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3A414A, roughness: 0.7, metalness: 0.45 });
  const lampMat = new THREE.MeshBasicMaterial({ color: C.colors.redLamp, fog: false });
  disposables.push(bodyGeo, lampGeo, bodyMat, lampMat);

  const totalWorkers = C.arms.defs.length * C.arms.workerFractions.length; // 12
  const bodyInst = new THREE.InstancedMesh(bodyGeo, bodyMat, totalWorkers);
  const lampInst = new THREE.InstancedMesh(lampGeo, lampMat, totalWorkers);
  bodyInst.name = 'worker_bodies';
  lampInst.name = 'worker_lamps';
  group.add(bodyInst, lampInst);

  const units = [];
  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3(1, 1, 1);
  const zeroScl = new THREE.Vector3(0, 0, 0);

  const topY = C.arms.beamSection * 0.5 + wSize[1] * 0.5; // 22
  let idx = 0;
  for (let a = 0; a < C.arms.defs.length; a++) {
    const def = C.arms.defs[a];
    for (let f = 0; f < C.arms.workerFractions.length; f++) {
      const t = C.arms.workerFractions[f];
      const lx = def.tower[0] + (def.hull[0] - def.tower[0]) * t;
      const ly = topY;
      const lz = def.tower[2] + (def.hull[2] - def.tower[2]) * t;
      const localPos = new THREE.Vector3(lx, ly, lz);
      const u = {
        index: idx++,
        armIndex: a,
        armId: def.id,
        localPos,
        pos: localPos.clone().add(base),
        r: C.arms.workerRadius,
        hp: C.arms.workerHp,
        maxHp: C.arms.workerHp,
        alive: true,
        stage: true,
        rin: true,
        kind: 'worker',
        bobPhase: a * 1.1 + f * 2.1,
      };
      units.push(u);
    }
  }

  const syncMatrices = () => {
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.alive) {
        m4.compose(u.localPos, quat, zeroScl);
      } else {
        m4.compose(u.localPos, quat, scl);
      }
      bodyInst.setMatrixAt(i, m4);
      lampInst.setMatrixAt(i, m4);
    }
    bodyInst.instanceMatrix.needsUpdate = true;
    lampInst.instanceMatrix.needsUpdate = true;
  };
  syncMatrices();

  // 2. Welding points (seed 5109, PC 24 / phone 8)
  const randWeld = mulberry32(C.seeds.welding);
  const weldCount = tier.weldingCount;
  const weldingPoints = [];
  for (let i = 0; i < weldCount; i++) {
    const onTower = randWeld() < 0.45;
    let wx, wy, wz;
    if (onTower) {
      const tx = C.dock.towerXMin + Math.floor(randWeld() * C.dock.towerCountPerSide) * C.dock.towerStepX;
      const side = randWeld() < 0.5 ? -1 : 1;
      wx = tx;
      wy = (randWeld() - 0.5) * 320;
      wz = side * C.dock.towerZ;
    } else {
      wx = C.ship.sternX + randWeld() * (C.ship.bowX - C.ship.sternX);
      const angle = randWeld() * Math.PI * 2;
      wy = Math.sin(angle) * 100;
      wz = Math.cos(angle) * 88;
    }
    const cd = C.dock.weldingIntervalMin + randWeld() * (C.dock.weldingIntervalMax - C.dock.weldingIntervalMin);
    weldingPoints.push({
      pos: new THREE.Vector3(wx, wy, wz),
      timer: randWeld() * cd,
      interval: cd,
    });
  }

  let lightsOut = false;
  let weldingScale = 1.0;

  const damage = (unit, dmg = 1) => {
    if (!unit || !unit.alive) return false;
    unit.hp -= dmg;
    if (unit.hp <= 0) {
      unit.hp = 0;
      unit.alive = false;
      syncMatrices();
      return true;
    }
    return false;
  };

  const kill = (unit) => {
    if (!unit || !unit.alive) return false;
    unit.hp = 0;
    unit.alive = false;
    syncMatrices();
    return true;
  };

  const aliveOnArm = (armIndex) => {
    let n = 0;
    for (let i = 0; i < units.length; i++) {
      if (units[i].armIndex === armIndex && units[i].alive) n++;
    }
    return n;
  };

  const getFirstAliveOnArm = (armIndex) => {
    for (let i = 0; i < units.length; i++) {
      if (units[i].armIndex === armIndex && units[i].alive) return units[i];
    }
    return null;
  };

  const setLightsOut = (off) => {
    lightsOut = !!off;
    lampMat.color.setHex(lightsOut ? C.colors.hazardBlack : C.colors.redLamp);
  };

  const setWeldingScale = (s) => {
    weldingScale = Math.max(0, Math.min(1, s));
  };

  const resetForPhase = (phase) => {
    lightsOut = phase >= 6;
    weldingScale = phase >= 6 ? 0.15 : 1.0;
    lampMat.color.setHex(lightsOut ? C.colors.hazardBlack : C.colors.redLamp);
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      const shouldBeDead = (phase >= 3 && u.armIndex < 2) || (phase >= 4);
      u.alive = !shouldBeDead;
      u.hp = shouldBeDead ? 0 : C.arms.workerHp;
    }
    syncMatrices();
  };

  const update = (dt, burst, camLocal) => {
    if (dt <= 0) return;
    if (burst && weldingScale > 0.05) {
      for (let i = 0; i < weldingPoints.length; i++) {
        const wp = weldingPoints[i];
        wp.timer -= dt * weldingScale;
        if (wp.timer <= 0) {
          wp.timer = wp.interval;
          if (!camLocal || wp.pos.distanceToSquared(camLocal) <= 1800 * 1800) {
            burst.emit(wp.pos, 'fire', pc ? 4 : 2, 0.45);
          }
        }
      }
    }
  };

  return {
    group,
    units,
    weldingPoints,
    damage,
    kill,
    aliveOnArm,
    getFirstAliveOnArm,
    setLightsOut,
    setWeldingScale,
    resetForPhase,
    update,
    dispose() {
      for (let i = 0; i < disposables.length; i++) disposables[i].dispose();
    },
  };
}

export default buildWorkers;
