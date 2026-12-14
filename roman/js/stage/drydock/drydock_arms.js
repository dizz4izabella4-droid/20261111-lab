// drydock_arms.js — 4 gantry cranes, 4 mooring arms A-D, sliding clamps, actuators,
// red shields, and lock state transitions.
// Layer 3 (actors): imports only drydock_config.js. Does NOT know phases or radio lines.

import { CONFIG } from './drydock_config.js';

export function buildArms(THREE, collider, baseVec) {
  const C = CONFIG;
  const base = baseVec || new THREE.Vector3(...C.base);
  const group = new THREE.Group();
  group.name = 'drydock_arms_cranes';
  const disposables = [];
  const standableSurfaces = [];

  // Shared materials
  const matCrane = new THREE.MeshStandardMaterial({ color: C.colors.craneBody, roughness: 0.65, metalness: 0.45 });
  const matCable = new THREE.MeshStandardMaterial({ color: C.colors.craneCable, roughness: 0.85, metalness: 0.3 });
  const matBeam = new THREE.MeshStandardMaterial({ color: C.colors.armBeam, roughness: 0.7, metalness: 0.5 });
  const matClamp = new THREE.MeshStandardMaterial({ color: C.colors.armClamp, roughness: 0.68, metalness: 0.52 });
  const matActuator = new THREE.MeshStandardMaterial({ color: C.colors.actuatorMetal, roughness: 0.45, metalness: 0.72 });
  const matShield = new THREE.MeshBasicMaterial({
    color: C.colors.shieldRed,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    fog: false,
  });
  disposables.push(matCrane, matCable, matBeam, matClamp, matActuator, matShield);

  // 1. Gantry Cranes x4 (instanced bridge + trolley + cable = 3 draw calls total)
  const craneCount = C.dock.craneXs.length;
  const bridgeGeo = new THREE.BoxGeometry(C.dock.craneBeamSection, C.dock.craneBeamSection, C.dock.craneLengthZ);
  const trolleyGeo = new THREE.BoxGeometry(C.dock.trolleySize[0], C.dock.trolleySize[1], C.dock.trolleySize[2]);
  const cableLen = C.dock.craneY - C.dock.hookBottomY;
  const cableGeo = new THREE.BoxGeometry(2.5, cableLen, 2.5);
  disposables.push(bridgeGeo, trolleyGeo, cableGeo);

  const bridgeInst = new THREE.InstancedMesh(bridgeGeo, matCrane, craneCount);
  const trolleyInst = new THREE.InstancedMesh(trolleyGeo, matClamp, craneCount);
  const cableInst = new THREE.InstancedMesh(cableGeo, matCable, craneCount);
  bridgeInst.name = 'gantry_bridges';
  trolleyInst.name = 'gantry_trolleys';
  cableInst.name = 'gantry_cables';

  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3(1, 1, 1);

  for (let i = 0; i < craneCount; i++) {
    const cx = C.dock.craneXs[i];
    const cy = C.dock.craneY;
    pos.set(cx, cy, 0);
    m4.compose(pos, quat, scl);
    bridgeInst.setMatrixAt(i, m4);

    pos.set(cx, cy + 10, 0);
    m4.compose(pos, quat, scl);
    trolleyInst.setMatrixAt(i, m4);

    pos.set(cx, cy - cableLen * 0.5, 0);
    m4.compose(pos, quat, scl);
    cableInst.setMatrixAt(i, m4);

    if (collider) {
      collider.addBox(
        new THREE.Vector3(cx, cy, 0),
        new THREE.Vector3(C.dock.craneBeamSection * 0.5, C.dock.craneBeamSection * 0.5, C.dock.craneLengthZ * 0.5),
        null,
      );
      collider.addBox(
        new THREE.Vector3(cx, cy + 10, 0),
        new THREE.Vector3(C.dock.trolleySize[0] * 0.5, C.dock.trolleySize[1] * 0.5, C.dock.trolleySize[2] * 0.5),
        null,
      );
    }
    // Standable top faces of crane bridge & trolley
    standableSurfaces.push({
      x0: cx - C.dock.craneBeamSection * 0.5,
      x1: cx + C.dock.craneBeamSection * 0.5,
      y: cy + C.dock.craneBeamSection * 0.5,
      z0: -C.dock.craneLengthZ * 0.5,
      z1: C.dock.craneLengthZ * 0.5,
    });
    standableSurfaces.push({
      x0: cx - C.dock.trolleySize[0] * 0.5,
      x1: cx + C.dock.trolleySize[0] * 0.5,
      y: cy + 10 + C.dock.trolleySize[1] * 0.5,
      z0: -C.dock.trolleySize[2] * 0.5,
      z1: C.dock.trolleySize[2] * 0.5,
    });
  }
  bridgeInst.instanceMatrix.needsUpdate = true;
  trolleyInst.instanceMatrix.needsUpdate = true;
  cableInst.instanceMatrix.needsUpdate = true;
  group.add(bridgeInst, trolleyInst, cableInst);

  // 2. Mooring Arms A-D
  const armLen = 110; // |200 - 90|
  const beamGeo = new THREE.BoxGeometry(C.arms.beamSection, C.arms.beamSection, armLen);
  const clampGeo = new THREE.BoxGeometry(C.arms.clampSize[0], C.arms.clampSize[1], C.arms.clampSize[2]);
  const actGeo = new THREE.CylinderGeometry(C.arms.actuatorRadius, C.arms.actuatorRadius, C.arms.actuatorLength, 10);
  actGeo.rotateX(Math.PI * 0.5);
  const shieldGeo = new THREE.SphereGeometry(C.arms.shieldRadius, 12, 10);
  const lampGeo = new THREE.BoxGeometry(8, 3, 8);
  disposables.push(beamGeo, clampGeo, actGeo, shieldGeo, lampGeo);

  const arms = [];
  const armsGroup = new THREE.Group();
  armsGroup.name = 'mooring_arms';
  group.add(armsGroup);

  const propList = [];

  for (let i = 0; i < C.arms.defs.length; i++) {
    const def = C.arms.defs[i];
    const signZ = def.tower[2] >= 0 ? 1 : -1;
    const x = def.tower[0];
    const y = def.tower[1];
    const zMid = (def.tower[2] + def.hull[2]) * 0.5; // +-145
    const zHull = def.hull[2]; // +-90
    const zAct = def.tower[2] - signZ * 35; // near tower end
    const yAct = y + C.arms.beamSection * 0.5 + C.arms.actuatorRadius; // +28

    const armRoot = new THREE.Group();
    armRoot.name = `arm_${def.id}`;
    armsGroup.add(armRoot);

    const beamMesh = new THREE.Mesh(beamGeo, matBeam);
    beamMesh.position.set(x, y, zMid);
    armRoot.add(beamMesh);

    const clampFrame = new THREE.Group();
    clampFrame.position.set(x, y, zHull);
    const clampMesh = new THREE.Mesh(clampGeo, matClamp);
    clampFrame.add(clampMesh);
    armRoot.add(clampFrame);

    const actMesh = new THREE.Mesh(actGeo, matActuator);
    actMesh.position.set(x, yAct, zAct);
    armRoot.add(actMesh);

    const shieldMesh = new THREE.Mesh(shieldGeo, matShield);
    shieldMesh.position.set(x, yAct, zAct);
    armRoot.add(shieldMesh);

    const lampMat = new THREE.MeshBasicMaterial({ color: C.colors.redLamp, fog: false });
    disposables.push(lampMat);
    const lampMesh = new THREE.Mesh(lampGeo, lampMat);
    lampMesh.position.set(x, y + C.arms.beamSection * 0.5 + 2, zMid);
    armRoot.add(lampMesh);

    if (collider) {
      collider.addBox(
        new THREE.Vector3(x, y, zMid),
        new THREE.Vector3(C.arms.beamSection * 0.5, C.arms.beamSection * 0.5, armLen * 0.5),
        null,
      );
      collider.addBox(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(C.arms.clampSize[0] * 0.5, C.arms.clampSize[1] * 0.5, C.arms.clampSize[2] * 0.5),
        clampFrame,
      );
    }

    // Standable arm top face
    const zMin = Math.min(def.tower[2], def.hull[2]);
    const zMax = Math.max(def.tower[2], def.hull[2]);
    standableSurfaces.push({
      x0: x - C.arms.beamSection * 0.5,
      x1: x + C.arms.beamSection * 0.5,
      y: y + C.arms.beamSection * 0.5,
      z0: zMin,
      z1: zMax,
    });

    const actLocalPos = new THREE.Vector3(x, yAct, zAct);
    const armObj = {
      index: i,
      id: def.id,
      pair: def.pair,
      side: def.side,
      signZ,
      towerPos: new THREE.Vector3(...def.tower),
      hullPos: new THREE.Vector3(...def.hull),
      midPos: new THREE.Vector3(x, y, zMid),
      actLocalPos,
      armRoot,
      beamMesh,
      clampFrame,
      actMesh,
      shieldMesh,
      lampMat,
      active: false,
      locked: false,
      release: 0,
      lockSlideStartRelease: 0,
      lockAnimT: 0,
      shieldOn: true,
      actuatorHp: C.arms.actuatorHp,
      maxActuatorHp: C.arms.actuatorHp,
      actuatorAlive: true,
      shudderPhase: i * 1.7,
      justLocked: false,
      justShieldBlocked: false,
      // Prop interface for weapons/missiles
      prop: {
        pos: actLocalPos.clone().add(base),
        localPos: actLocalPos,
        r: C.arms.shieldRadius + 2,
        alive: true,
        armIndex: i,
        kind: 'actuator',
      },
    };
    propList.push(armObj.prop);
    arms.push(armObj);
  }

  const activateArm = (armOrId) => {
    const arm = typeof armOrId === 'string'
      ? arms.find((a) => a.id === armOrId)
      : (typeof armOrId === 'number' ? arms[armOrId] : armOrId);
    if (!arm || arm.locked) return;
    arm.active = true;
  };

  const lockArm = (armOrId) => {
    const arm = typeof armOrId === 'string'
      ? arms.find((a) => a.id === armOrId)
      : (typeof armOrId === 'number' ? arms[armOrId] : armOrId);
    if (!arm || arm.locked) return;
    arm.locked = true;
    arm.active = false;
    arm.actuatorAlive = false;
    arm.actuatorHp = 0;
    arm.shieldOn = false;
    arm.prop.alive = false;
    arm.lockSlideStartRelease = arm.release;
    arm.lockAnimT = 0;
    arm.actMesh.visible = false;
    arm.shieldMesh.visible = false;
    arm.lampMat.color.setHex(C.colors.greenLamp);
    arm.justLocked = true;
  };

  const hitActuator = (arm, dmg) => {
    if (!arm || !arm.actuatorAlive || arm.locked) return 'none';
    if (arm.shieldOn) {
      arm.justShieldBlocked = true;
      return 'shielded';
    }
    arm.actuatorHp = Math.max(0, arm.actuatorHp - dmg);
    if (arm.actuatorHp <= 0) {
      lockArm(arm);
      return 'locked';
    }
    return 'damaged';
  };

  const setLightsOut = (off) => {
    for (let i = 0; i < arms.length; i++) {
      arms[i].lampMat.color.setHex(off ? C.colors.hazardBlack : (arms[i].locked ? C.colors.greenLamp : C.colors.redLamp));
    }
  };

  const rayHit = (P, D, L) => {
    let bestT = L;
    let bestArm = null;
    for (let i = 0; i < arms.length; i++) {
      const arm = arms[i];
      if (!arm.actuatorAlive || arm.locked) continue;
      const c = arm.actLocalPos;
      const r = arm.shieldOn ? C.arms.shieldRadius : (C.arms.actuatorRadius + 6);
      const dx = c.x - P.x;
      const dy = c.y - P.y;
      const dz = c.z - P.z;
      const s = dx * D.x + dy * D.y + dz * D.z;
      if (s < 0 || s > bestT) continue;
      const px = P.x + D.x * s - c.x;
      const py = P.y + D.y * s - c.y;
      const pz = P.z + D.z * s - c.z;
      if (px * px + py * py + pz * pz <= r * r) {
        bestT = s;
        bestArm = arm;
      }
    }
    return bestArm ? { arm: bestArm, dist: bestT } : null;
  };

  const update = (dt, getAliveWorkerCount) => {
    for (let i = 0; i < arms.length; i++) {
      const arm = arms[i];
      arm.justLocked = false;
      arm.justShieldBlocked = false;

      if (typeof getAliveWorkerCount === 'function') {
        arm.shieldOn = arm.actuatorAlive && getAliveWorkerCount(i) > 0;
      }
      arm.shieldMesh.visible = arm.shieldOn;

      if (arm.active && !arm.locked) {
        arm.release = Math.min(C.arms.releaseCap, arm.release + dt * C.arms.releaseRate);
      } else if (arm.locked && arm.lockAnimT < C.arms.lockSlideTime) {
        arm.lockAnimT = Math.min(C.arms.lockSlideTime, arm.lockAnimT + dt);
        const k = 1 - arm.lockAnimT / C.arms.lockSlideTime;
        arm.release = arm.lockSlideStartRelease * k;
      }

      // Slide clamp back toward tower by release * 30m (+ shudder at 0.95)
      let sx = 0;
      let sy = 0;
      if (arm.active && !arm.locked && arm.release >= C.arms.releaseCap - 0.001) {
        arm.shudderPhase += dt * C.arms.shudderFreq;
        sx = Math.sin(arm.shudderPhase) * C.arms.shudderAmp;
        sy = Math.cos(arm.shudderPhase * 1.3) * C.arms.shudderAmp * 0.6;
      }
      arm.clampFrame.position.set(
        arm.hullPos.x + sx,
        arm.hullPos.y + sy,
        arm.hullPos.z + arm.signZ * arm.release * C.arms.clampSlideDist,
      );
      arm.clampFrame.updateMatrixWorld(true);
    }
  };

  const resetForPhase = (phase) => {
    for (let i = 0; i < arms.length; i++) {
      const arm = arms[i];
      arm.justLocked = false;
      arm.justShieldBlocked = false;
      const shouldLock = (phase >= 3 && arm.pair === 1) || (phase >= 4);
      if (shouldLock) {
        arm.locked = true;
        arm.active = false;
        arm.actuatorAlive = false;
        arm.actuatorHp = 0;
        arm.shieldOn = false;
        arm.prop.alive = false;
        arm.release = 0;
        arm.lockAnimT = C.arms.lockSlideTime;
        arm.actMesh.visible = false;
        arm.shieldMesh.visible = false;
        arm.lampMat.color.setHex(C.colors.greenLamp);
      } else {
        arm.locked = false;
        arm.active = (phase === 2 && arm.pair === 1) || (phase === 3 && arm.pair === 2);
        arm.actuatorAlive = true;
        arm.actuatorHp = C.arms.actuatorHp;
        arm.shieldOn = true;
        arm.prop.alive = true;
        arm.release = 0;
        arm.lockAnimT = 0;
        arm.actMesh.visible = true;
        arm.shieldMesh.visible = true;
        arm.lampMat.color.setHex(C.colors.redLamp);
      }
      arm.clampFrame.position.copy(arm.hullPos);
      arm.clampFrame.updateMatrixWorld(true);
    }
  };

  return {
    group,
    armsGroup,
    arms,
    propList,
    standableSurfaces,
    activateArm,
    lockArm,
    hitActuator,
    setLightsOut,
    rayHit,
    update,
    resetForPhase,
    getMaxActiveRelease() {
      let mx = 0;
      for (let i = 0; i < arms.length; i++) {
        if (arms[i].active && !arms[i].locked && arms[i].release > mx) mx = arms[i].release;
      }
      return mx;
    },
    arePairLocked(pair) {
      for (let i = 0; i < arms.length; i++) {
        if (arms[i].pair === pair && !arms[i].locked) return false;
      }
      return true;
    },
    areAllLocked() {
      for (let i = 0; i < arms.length; i++) {
        if (!arms[i].locked) return false;
      }
      return true;
    },
    dispose() {
      for (let i = 0; i < disposables.length; i++) disposables[i].dispose();
    },
  };
}

export default buildArms;
