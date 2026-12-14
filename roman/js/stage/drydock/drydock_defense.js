// drydock_defense.js — Shutter (9s cycle), hijack node, 12 turrets, 6 flak pods,
// SwarmGroup waves, and BoltPool.
// Layer 3 (actors): imports only drydock_config.js and ../stage_foes.js.
// Does NOT know phases or radio lines.

import { CONFIG, TIER } from './drydock_config.js';
import { BoltPool, SwarmGroup, Turret, GunPod } from '../stage_foes.js';

export function buildDefense(THREE, opts = {}) {
  const C = CONFIG;
  const pc = opts.pc != null ? !!opts.pc : !opts.phone;
  const tier = pc ? TIER.pc : TIER.phone;
  const base = opts.base || new THREE.Vector3(...C.base);
  const collider = opts.collider || null;

  const group = new THREE.Group();
  group.name = 'drydock_defense';
  const disposables = [];

  // 1. Hijack node & Armoured Shutter
  const nodePos = new THREE.Vector3(...C.ship.hijackNode.pos);
  const nodeGeo = new THREE.CylinderGeometry(C.ship.hijackNode.radius, C.ship.hijackNode.radius, C.ship.hijackNode.height, 14);
  const nodeMat = new THREE.MeshBasicMaterial({ color: C.colors.hijackNode, fog: false });
  const nodeMesh = new THREE.Mesh(nodeGeo, nodeMat);
  nodeMesh.name = 'hijack_node';
  nodeMesh.position.copy(nodePos);
  group.add(nodeMesh);
  disposables.push(nodeGeo, nodeMat);

  const shPos = new THREE.Vector3(...C.ship.shutter.pos);
  const doorGeo = new THREE.BoxGeometry(C.ship.shutter.thickness, C.ship.shutter.height * 0.5, C.ship.shutter.width);
  const doorMat = new THREE.MeshStandardMaterial({ color: C.colors.shutterMetal, roughness: 0.65, metalness: 0.6 });
  const doorTop = new THREE.Mesh(doorGeo, doorMat);
  const doorBot = new THREE.Mesh(doorGeo, doorMat);
  doorTop.name = 'shutter_top';
  doorBot.name = 'shutter_bot';
  doorTop.position.set(shPos.x, shPos.y + C.ship.shutter.height * 0.25, shPos.z);
  doorBot.position.set(shPos.x, shPos.y - C.ship.shutter.height * 0.25, shPos.z);
  group.add(doorTop, doorBot);
  disposables.push(doorGeo, doorMat);

  let shutterCollider = null;
  let nodeCollider = null;
  if (collider) {
    shutterCollider = collider.addBox(
      shPos,
      new THREE.Vector3(C.ship.shutter.thickness * 0.5, C.ship.shutter.height * 0.5, C.ship.shutter.width * 0.5),
      null,
    );
    nodeCollider = collider.addBox(
      nodePos,
      new THREE.Vector3(C.ship.hijackNode.radius, C.ship.hijackNode.height * 0.5, C.ship.hijackNode.radius),
      null,
    );
    nodeCollider.setEnabled(false);
  }

  // 2. BoltPool
  const bolts = new BoltPool(THREE, { pc, max: tier.boltPoolMax });
  group.add(bolts.mesh);

  // 3. Anti-air turrets x12 (hp 12, asleep until woken)
  const turretPositions = [];
  for (let i = 0; i < C.hostiles.turretXs.length; i++) {
    const tx = C.hostiles.turretXs[i];
    const side = (i % 2 === 0) ? 1 : -1;
    turretPositions.push([tx, C.hostiles.turretY, side * C.hostiles.turretZ]);
    turretPositions.push([tx, C.hostiles.turretY, -side * C.hostiles.turretZ]);
  }
  const turrets = new Turret(THREE, { positions: turretPositions, base, pc });
  for (let i = 0; i < turrets.units.length; i++) {
    turrets.units[i].hp = C.hostiles.turretHp;
    turrets.units[i].maxHp = C.hostiles.turretHp;
    turrets.units[i].r = C.hostiles.turretRadius;
  }
  group.add(turrets.group);

  // 4. Flak pods x6 inside hull (hp 8, active only during flakActive)
  const flakPositions = [];
  for (let i = 0; i < C.hostiles.flakXs.length; i++) {
    const fx = C.hostiles.flakXs[i];
    const fy = (i % 2 === 0) ? C.hostiles.flakTopY : C.hostiles.flakBotY;
    flakPositions.push([fx, fy, 0]);
  }
  const flaks = new GunPod(THREE, { positions: flakPositions, base, pc });
  for (let i = 0; i < flaks.units.length; i++) {
    const u = flaks.units[i];
    u.hp = C.hostiles.flakHp;
    u.maxHp = C.hostiles.flakHp;
    u.r = C.hostiles.flakRadius;
    u.kind = 'flak';
    u.burstLeft = 0;
    u.burstTimer = 0;
  }
  group.add(flaks.group);

  // 5. Dynamic SwarmGroups (by tag)
  const swarms = new Map(); // tag -> SwarmGroup
  const foeList = [];
  const rinFoeList = [];
  const propList = [
    {
      pos: nodePos.clone().add(base),
      localPos: nodePos,
      r: C.ship.hijackNode.radius + 2,
      alive: true,
      kind: 'hijack_node',
    },
  ];

  const rebuildFoeArrays = () => {
    foeList.length = 0;
    rinFoeList.length = 0;
    for (let i = 0; i < turrets.units.length; i++) {
      foeList.push(turrets.units[i]);
      rinFoeList.push(turrets.units[i]);
    }
    for (let i = 0; i < flaks.units.length; i++) {
      foeList.push(flaks.units[i]);
      rinFoeList.push(flaks.units[i]);
    }
    for (const sw of swarms.values()) {
      for (let i = 0; i < sw.units.length; i++) {
        foeList.push(sw.units[i]);
        rinFoeList.push(sw.units[i]);
      }
    }
  };
  rebuildFoeArrays();

  const spawnSwarm = (tag, count, centerArr, spread = 60) => {
    if (swarms.has(tag)) return swarms.get(tag);
    const sw = new SwarmGroup(THREE, {
      count,
      center: new THREE.Vector3(centerArr[0], centerArr[1], centerArr[2]),
      spread,
      base,
      pc,
    });
    swarms.set(tag, sw);
    group.add(sw.group);
    rebuildFoeArrays();
    return sw;
  };

  const clearSwarms = () => {
    for (const sw of swarms.values()) {
      group.remove(sw.group);
      sw.dispose();
    }
    swarms.clear();
    rebuildFoeArrays();
  };

  const getSwarmAlive = (tag) => {
    const sw = swarms.get(tag);
    return sw ? sw.aliveCount : 0;
  };

  const getTotalSwarmAlive = () => {
    let n = 0;
    for (const sw of swarms.values()) n += sw.aliveCount;
    return n;
  };

  // Defense state
  let turretsAwake = false;
  let flakActive = false;
  let shutterActive = false;
  let cycleT = 0;
  let openFrac = 0;
  let nodeAlive = true;
  let justHitCore = false;
  let justHitClosedShutter = false;

  const rayOut = { normal: new THREE.Vector3(), point: new THREE.Vector3() };
  const tmpDir = new THREE.Vector3();
  const tmpOrigin = new THREE.Vector3();

  const updateShutter = (dt) => {
    const sc = C.shutterCycle;
    if (shutterActive && nodeAlive) {
      cycleT = (cycleT + dt) % sc.totalSec;
      if (cycleT < sc.closedSec) {
        openFrac = 0;
      } else if (cycleT < sc.closedSec + sc.openingSec) {
        openFrac = (cycleT - sc.closedSec) / sc.openingSec;
      } else if (cycleT < sc.closedSec + sc.openingSec + sc.openSec) {
        openFrac = 1;
      } else {
        openFrac = 1 - (cycleT - sc.closedSec - sc.openingSec - sc.openSec) / sc.closingSec;
      }
    } else if (!nodeAlive) {
      openFrac = 1;
    } else {
      openFrac = 0;
    }

    const slide = openFrac * sc.doorSlideY;
    doorTop.position.y = shPos.y + C.ship.shutter.height * 0.25 + slide;
    doorBot.position.y = shPos.y - C.ship.shutter.height * 0.25 - slide;

    const isOpen = openFrac > 0.5;
    if (shutterCollider) shutterCollider.setEnabled(!isOpen);
    if (nodeCollider) nodeCollider.setEnabled(isOpen && nodeAlive);
  };

  const update = (dt, playerLocal, playerVel, haruLocal, onHitPlayer) => {
    justHitCore = false;
    justHitClosedShutter = false;
    if (dt <= 0) return;

    updateShutter(dt);

    // 1. Turrets (target nearer of player and Haru)
    if (turretsAwake) {
      for (let i = 0; i < turrets.units.length; i++) {
        const u = turrets.units[i];
        if (!u.alive) continue;
        u.pos.copy(u.localPos).add(base);
        if (u.cd > 0) u.cd -= dt;

        let target = playerLocal;
        let useVel = playerVel;
        if (haruLocal && playerLocal) {
          const dp = playerLocal.distanceToSquared(u.localPos);
          const dh = haruLocal.distanceToSquared(u.localPos);
          if (dh < dp) {
            target = haruLocal;
            useVel = null;
          }
        }
        if (!target) continue;

        const leadT = 0.28;
        const ax = target.x + (useVel ? useVel.x * leadT : 0);
        const ay = target.y + (useVel ? useVel.y * leadT : 0);
        const az = target.z + (useVel ? useVel.z * leadT : 0);
        const dx = ax - u.localPos.x;
        const dy = ay - u.localPos.y;
        const dz = az - u.localPos.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > 1500 * 1500 || d2 < 4) continue;

        u.yaw = Math.atan2(dx, dz);
        if (u.cd <= 0) {
          const d = Math.sqrt(d2);
          tmpDir.set(dx / d, dy / d, dz / d);
          tmpOrigin.set(
            u.localPos.x + tmpDir.x * (u.r + 3),
            u.localPos.y + 4 + tmpDir.y * (u.r + 3),
            u.localPos.z + tmpDir.z * (u.r + 3),
          );
          const hitDist = collider ? collider.ray(tmpOrigin, tmpDir, d - u.r - 4, rayOut) : (d - u.r - 4);
          if (hitDist >= d - u.r - 6) {
            const spd = 480;
            bolts.fire(tmpOrigin.x, tmpOrigin.y, tmpOrigin.z, tmpDir.x * spd, tmpDir.y * spd, tmpDir.z * spd, 0, 3.2);
            u.cd = 1.6;
          }
        }
      }
      turrets._syncMatrices();
    }

    // 2. Flak pods (phase 4 only, short bursts inside hull)
    if (flakActive && playerLocal) {
      for (let i = 0; i < flaks.units.length; i++) {
        const u = flaks.units[i];
        if (!u.alive) continue;
        u.pos.copy(u.localPos).add(base);
        if (u.cd > 0) u.cd -= dt;

        const dx = playerLocal.x - u.localPos.x;
        const dy = playerLocal.y - u.localPos.y;
        const dz = playerLocal.z - u.localPos.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > 900 * 900 || d2 < 4) continue;
        u.yaw = Math.atan2(dx, dz);

        if (u.burstLeft <= 0 && u.cd <= 0) {
          u.burstLeft = C.hostiles.flakBurstCount;
          u.burstTimer = 0;
          u.cd = C.hostiles.flakFireEvery;
        }
        if (u.burstLeft > 0) {
          u.burstTimer -= dt;
          if (u.burstTimer <= 0) {
            u.burstLeft--;
            u.burstTimer = C.hostiles.flakBurstGap;
            const d = Math.sqrt(d2);
            tmpDir.set(dx / d, dy / d, dz / d);
            tmpOrigin.set(
              u.localPos.x + tmpDir.x * (u.r + 2),
              u.localPos.y + tmpDir.y * (u.r + 2),
              u.localPos.z + tmpDir.z * (u.r + 2),
            );
            const spd = 440;
            bolts.fire(tmpOrigin.x, tmpOrigin.y, tmpOrigin.z, tmpDir.x * spd, tmpDir.y * spd, tmpDir.z * spd, 0, 2.2);
          }
        }
      }
      flaks._syncMatrices();
    }

    // 3. Swarms (phase 5 swarm stays outside bridge tower if player is inside room)
    for (const [tag, sw] of swarms.entries()) {
      let target = playerLocal;
      if (tag === 'phase5' && playerLocal && playerLocal.x < -440 && playerLocal.y < 60 && Math.abs(playerLocal.z) < 60) {
        // Keep phase 5 swarm outside the control room
        target = new THREE.Vector3(-560, 210, 0);
      }
      sw.update(dt, target, onHitPlayer ? (dmg, p, kind) => onHitPlayer(0, p, kind) : null);
    }

    // 4. Bolts (damage = 0: shake only per 97 §5)
    bolts.update(dt, playerLocal, null, onHitPlayer ? (_dmg, p, kind) => onHitPlayer(0, p, kind) : null);
  };

  const hitUnit = (u, dmg = 1, burst = null) => {
    if (!u || !u.alive) return false;
    u.hp -= dmg;
    if (u.hp <= 0) {
      u.hp = 0;
      if (u.kind === 'turret') turrets.kill(u);
      else if (u.kind === 'flak') flaks.kill(u);
      else {
        for (const sw of swarms.values()) {
          if (sw.units.includes(u)) {
            sw.kill(u);
            break;
          }
        }
      }
      if (burst) burst.emit(u.localPos, 'fire', 14, 0.9);
      return true;
    }
    if (burst) burst.emit(u.localPos, 'fire', 4, 0.45);
    return false;
  };

  const killUnit = (u, burst = null) => hitUnit(u, 9999, burst);

  const checkCoreBeam = (P, D, L, R, thin, burst = null) => {
    if (!nodeAlive) return false;
    const isOpen = openFrac > 0.5;
    // Check shutter plane near x = -546 if closed
    if (!isOpen) {
      const dx = shPos.x - P.x;
      const dy = shPos.y - P.y;
      const dz = shPos.z - P.z;
      const s = dx * D.x + dy * D.y + dz * D.z;
      if (s >= 0 && s <= L) {
        const px = P.x + D.x * s - shPos.x;
        const py = P.y + D.y * s - shPos.y;
        const pz = P.z + D.z * s - shPos.z;
        if (px * px + py * py + pz * pz <= (20 + (R || 8)) ** 2) {
          if (burst) burst.emit(shPos, 'fire', 10, 0.65);
          if (!thin) justHitClosedShutter = true;
          return false;
        }
      }
      return false;
    }

    // Open: check hijack node
    const dx = nodePos.x - P.x;
    const dy = nodePos.y - P.y;
    const dz = nodePos.z - P.z;
    const s = dx * D.x + dy * D.y + dz * D.z;
    if (s >= 0 && s <= L) {
      const px = P.x + D.x * s - nodePos.x;
      const py = P.y + D.y * s - nodePos.y;
      const pz = P.z + D.z * s - nodePos.z;
      const rr = C.ship.hijackNode.radius + (R || 8);
      if (px * px + py * py + pz * pz <= rr * rr) {
        if (burst) burst.emit(nodePos, 'fire', 18, 1.0);
        if (!thin) {
          nodeAlive = false;
          propList[0].alive = false;
          nodeMesh.visible = false;
          if (nodeCollider) nodeCollider.setEnabled(false);
          justHitCore = true;
          return true;
        }
      }
    }
    return false;
  };

  const setLightsOut = (off) => {
    nodeMat.color.setHex(off ? C.colors.hazardBlack : C.colors.hijackNode);
  };

  const resetForPhase = (phase) => {
    clearSwarms();
    turretsAwake = phase >= 3 && phase < 6;
    flakActive = phase === 4;
    shutterActive = phase === 5;
    cycleT = 0;
    nodeAlive = phase < 6;
    propList[0].alive = nodeAlive;
    nodeMesh.visible = nodeAlive;
    setLightsOut(phase >= 6);
    for (let i = 0; i < turrets.units.length; i++) {
      turrets.units[i].alive = phase < 6;
      turrets.units[i].hp = C.hostiles.turretHp;
    }
    turrets._syncMatrices();
    for (let i = 0; i < flaks.units.length; i++) {
      flaks.units[i].alive = phase <= 4;
      flaks.units[i].hp = C.hostiles.flakHp;
    }
    flaks._syncMatrices();
    updateShutter(0);
  };

  return {
    group,
    bolts,
    turrets,
    flaks,
    foeList,
    rinFoeList,
    propList,
    spawnSwarm,
    clearSwarms,
    getSwarmAlive,
    getTotalSwarmAlive,
    setTurretsAwake(v) { turretsAwake = !!v; },
    setFlakActive(v) { flakActive = !!v; },
    setShutterActive(v) { shutterActive = !!v; },
    getCycleFrac() { return cycleT / C.shutterCycle.totalSec; },
    getOpenFrac() { return openFrac; },
    isNodeAlive() { return nodeAlive; },
    consumeCoreHit() { const v = justHitCore; justHitCore = false; return v; },
    consumeClosedShutterHit() { const v = justHitClosedShutter; justHitClosedShutter = false; return v; },
    getNearestAwakeTurret(fromPos) {
      let best = null;
      let bestD2 = Infinity;
      for (let i = 0; i < turrets.units.length; i++) {
        const u = turrets.units[i];
        if (!u.alive) continue;
        const d2 = fromPos ? u.localPos.distanceToSquared(fromPos) : 0;
        if (d2 < bestD2) { bestD2 = d2; best = u; }
      }
      return best;
    },
    hitUnit,
    killUnit,
    checkCoreBeam,
    setLightsOut,
    resetForPhase,
    update,
    dispose() {
      clearSwarms();
      turrets.dispose();
      flaks.dispose();
      bolts.dispose();
      for (let i = 0; i < disposables.length; i++) disposables[i].dispose();
    },
  };
}

export default buildDefense;
