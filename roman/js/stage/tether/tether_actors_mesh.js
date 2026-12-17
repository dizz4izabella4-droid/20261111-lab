// Layer 3 (meshes): Actor meshes for Orbital Elevator (`tether`) stage (G35).
// Builds climber car (with 4 brake bolts), 5 ribbon cutters (with rotating shield & vent),
// and 6-legged anchor drill boss (with 6 clamps, 2 sliding doors, and pulsing core).
// Imports only tether_config.js and tether_world.js (mergeBoxSpecs).

import { CONFIG } from './tether_config.js';
import { mergeBoxSpecs } from './tether_world.js';
import { plumeGeometry, makePlumeMaterial } from '../stage_plume.js';   // [2026-12-17] G47 S6

export function buildCar(THREE, disposables, pc = true) {
  const cc = CONFIG.car;
  const cm = cc.materials;
  const group = new THREE.Group();
  group.name = 'tether_car';
  group.position.set(0, cc.startY, 0);

  const bodyGeo = mergeBoxSpecs(THREE, cc.bodySpecs);
  const bodyMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: cm.bodyRough,
    metalness: cm.bodyMetal,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  group.add(bodyMesh);
  disposables.push(bodyGeo, bodyMat);

  const alarmGeo = mergeBoxSpecs(THREE, cc.alarmSpecs);
  const alarmMat = new THREE.MeshBasicMaterial({ color: CONFIG.palette.alarm, fog: false });
  const alarmMesh = new THREE.Mesh(alarmGeo, alarmMat);
  group.add(alarmMesh);
  disposables.push(alarmGeo, alarmMat);

  const boltGeo = new THREE.BoxGeometry(cc.boltSize[0], cc.boltSize[1], cc.boltSize[2]);
  const boltMat = new THREE.MeshStandardMaterial({
    color: CONFIG.palette.bolt,
    emissive: CONFIG.palette.boltEmissive,
    emissiveIntensity: cm.boltEmissiveIntensity,
    roughness: cm.boltRough,
    metalness: cm.boltMetal,
  });
  disposables.push(boltGeo, boltMat);

  const bolts = [];
  for (let i = 0; i < cc.boltOffsets.length; i++) {
    const off = cc.boltOffsets[i];
    const mesh = new THREE.Mesh(boltGeo, boltMat);
    mesh.position.set(off[0], off[1], off[2]);
    group.add(mesh);
    bolts.push({
      index: i,
      offset: [off[0], off[1], off[2]],
      mesh,
      localPos: new THREE.Vector3(off[0], cc.startY + off[1], off[2]),
      pos: new THREE.Vector3(),
      r: cc.boltR,
      hp: cc.boltHp,
      maxHp: cc.boltHp,
      alive: true,
      stage: true,
      rin: false,
      kind: 'brake_bolt',
    });
  }

  // [2026-12-17] G47 S6（G46 T1・T2）：底の四隅（スマホは対角の 2 か所）から下向きの噴射。止めようとして途切れ途切れに吹く。
  // 車が動いていない間は消す（描く直前に前の高さと比べる）。当たり判定はなし。
  const jetLen = pc ? 55 : 45;
  const jetGeo = plumeGeometry(THREE, jetLen);
  const jetMat = makePlumeMaterial(THREE, { color: 0xff8a3a, k: 1.15, width: 9, phone: !pc });
  disposables.push(jetGeo, jetMat);
  const corners = pc ? [[-24, -14], [24, -14], [-24, 14], [24, 14]] : [[-24, -14], [24, 14]];
  const jets = new THREE.InstancedMesh(jetGeo, jetMat, corners.length);
  jets.name = 'g47_car_jets'; jets.frustumCulled = false;
  { const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), s1 = new THREE.Vector3(1, 1, 1), m4 = new THREE.Matrix4();
    for (let i = 0; i < corners.length; i++) jets.setMatrixAt(i, m4.compose(new THREE.Vector3(corners[i][0], -cc.halfH - jetLen / 2 + 1, corners[i][1]), q, s1)); }
  let jetN = 0, jetY = null, jetOn = 0;
  jets.onBeforeRender = () => {
    const y = group.position.y; const moving = jetY != null && Math.abs(y - jetY) > 0.01; jetY = y; jetN++;
    jetOn += ((moving ? 1 : 0) - jetOn) * 0.15;
    const sput = 0.7 + 0.3 * Math.sin(jetN * 0.83) * Math.sin(jetN * 0.31 + 1.7);   // 途切れ途切れ
    jetMat.uniforms.uFlick.value = jetOn * sput;
  };
  group.add(jets);

  return {
    group,
    bodyMesh,
    jets,
    alarmMat,
    bolts,
    baseY: cc.startY,
  };
}

export function buildCutters(THREE, disposables) {
  const ct = CONFIG.cutters;
  const cm = ct.materials;
  const bodyGeo = mergeBoxSpecs(THREE, ct.bodySpecs);
  const shieldGeo = mergeBoxSpecs(THREE, ct.shieldSpecs);
  const ventGeo = mergeBoxSpecs(THREE, ct.ventSpecs);

  const bodyMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: cm.bodyRough,
    metalness: cm.bodyMetal,
  });
  const shieldMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: cm.shieldRough,
    metalness: cm.shieldMetal,
  });
  const ventMat = new THREE.MeshStandardMaterial({
    color: CONFIG.palette.vent,
    emissive: CONFIG.palette.ventEmissive,
    emissiveIntensity: cm.ventEmissiveIntensity,
    roughness: cm.ventRough,
    metalness: cm.ventMetal,
  });
  disposables.push(bodyGeo, shieldGeo, ventGeo, bodyMat, shieldMat, ventMat);

  const cutters = [];
  for (let i = 0; i < ct.ys.length; i++) {
    const initialY = ct.ys[i];
    const group = new THREE.Group();
    group.name = `tether_cutter_${i}`;
    group.position.set(0, initialY, ct.z);

    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    const shieldPivot = new THREE.Object3D();
    shieldPivot.name = `tether_cutter_shield_${i}`;
    const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    const ventMesh = new THREE.Mesh(ventGeo, ventMat);
    shieldPivot.add(shieldMesh, ventMesh);
    group.add(bodyMesh, shieldPivot);

    cutters.push({
      index: i,
      phase: i < ct.upperCount ? ct.phaseUpper : ct.phaseLower,
      group,
      bodyMesh,
      shieldPivot,
      shieldMesh,
      ventMesh,
      initialY,
      y: initialY,
      s: 0,
      localPos: new THREE.Vector3(0, initialY, ct.z),
      pos: new THREE.Vector3(),
      r: ct.r,
      hp: ct.hp,
      maxHp: ct.hp,
      alive: true,
      dying: false,
      dieTimer: 0,
      tumbleVel: new THREE.Vector3(),
      stage: true,
      rin: false,
      kind: 'cutter',
    });
  }

  return cutters;
}

export function buildDrill(THREE, disposables) {
  const dr = CONFIG.drill;
  const dm = dr.materials;

  const root = new THREE.Group();
  root.name = 'tether_drill_root';

  const swingGroup = new THREE.Group();
  swingGroup.name = 'tether_drill_swing';
  root.add(swingGroup);

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'tether_drill_body';
  bodyGroup.position.set(0, dr.y, 0);
  swingGroup.add(bodyGroup);

  const bodyGeo = mergeBoxSpecs(THREE, dr.bodySpecs);
  const bodyMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: dm.bodyRough,
    metalness: dm.bodyMetal,
    emissive: new THREE.Color(0),
    emissiveIntensity: 0,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyGroup.add(bodyMesh);
  disposables.push(bodyGeo, bodyMat);

  const coreGeo = new THREE.SphereGeometry(dr.coreRadius, dr.coreSegW, dr.coreSegH);
  const coreMat = new THREE.MeshStandardMaterial({
    color: CONFIG.palette.vent,
    emissive: CONFIG.palette.coreEmissive,
    emissiveIntensity: dm.coreEmissiveIntensity,
    roughness: dm.coreRough,
    metalness: dm.coreMetal,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.position.set(0, 0, dr.coreOffsetZ);
  bodyGroup.add(coreMesh);
  disposables.push(coreGeo, coreMat);

  const doorGeo = mergeBoxSpecs(THREE, dr.doorSpecs);
  const doorMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: dm.doorRough,
    metalness: dm.doorMetal,
  });
  const doorLeft = new THREE.Mesh(doorGeo, doorMat);
  const doorRight = new THREE.Mesh(doorGeo, doorMat);
  doorLeft.position.set(-dr.doorClosedX, 0, dr.doorZ);
  doorRight.position.set(dr.doorClosedX, 0, dr.doorZ);
  bodyGroup.add(doorLeft, doorRight);
  disposables.push(doorGeo, doorMat);

  const upperGeo = mergeBoxSpecs(THREE, dr.upperSpecs);
  const lowerGeo = mergeBoxSpecs(THREE, dr.lowerSpecs);
  const legMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: dm.legRough,
    metalness: dm.legMetal,
    emissive: new THREE.Color(0),
    emissiveIntensity: 0,
  });
  const clampGeo = mergeBoxSpecs(THREE, dr.clampSpecs);
  const clampMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    emissive: CONFIG.palette.clampEmissive,
    emissiveIntensity: dm.clampEmissiveIntensity,
    roughness: dm.clampRough,
    metalness: dm.clampMetal,
  });
  disposables.push(upperGeo, lowerGeo, legMat, clampGeo, clampMat);

  const hipR = dr.hipR;
  const dxFoot = dr.clampR - hipR;
  const dyFoot = dr.clampY - dr.y;
  const L1 = dr.upperLen;
  const L2 = dr.lowerLen;
  const D = Math.hypot(dxFoot, dyFoot);
  const baseAng = Math.atan2(dyFoot, dxFoot);
  const cosA = Math.max(-1, Math.min(1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D)));
  const cosB = Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2)));
  const hipRestZ = baseAng + Math.acos(cosA);
  const kneeRestZ = -(Math.PI - Math.acos(cosB));

  const legs = [];
  const clamps = [];
  for (let i = 0; i < dr.legCount; i++) {
    const angle = i * dr.legAngleStep;
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);

    const radialPivot = new THREE.Object3D();
    radialPivot.position.set(ca * hipR, 0, sa * hipR);
    radialPivot.rotation.y = -angle;
    bodyGroup.add(radialPivot);

    const hipPivot = new THREE.Object3D();
    hipPivot.rotation.z = hipRestZ;
    radialPivot.add(hipPivot);

    const upperMesh = new THREE.Mesh(upperGeo, legMat);
    hipPivot.add(upperMesh);

    const kneePivot = new THREE.Object3D();
    kneePivot.position.set(L1, 0, 0);
    kneePivot.rotation.z = kneeRestZ;
    hipPivot.add(kneePivot);

    const lowerMesh = new THREE.Mesh(lowerGeo, legMat);
    kneePivot.add(lowerMesh);

    const fx = ca * dr.clampR;
    const fy = dr.clampY;
    const fz = sa * dr.clampR;

    const clampMesh = new THREE.Mesh(clampGeo, clampMat);
    clampMesh.position.set(fx, fy, fz);
    swingGroup.add(clampMesh);

    legs.push({
      index: i,
      angle,
      radialPivot,
      hipPivot,
      kneePivot,
      upperMesh,
      lowerMesh,
      hipRestZ,
      kneeRestZ,
      liftT: 0,
      lifted: false,
      footRest: new THREE.Vector3(fx, fy, fz),
    });

    clamps.push({
      index: i,
      angle,
      mesh: clampMesh,
      localPos: new THREE.Vector3(fx, fy, fz),
      pos: new THREE.Vector3(),
      r: dr.clampHitR,
      hp: dr.clampHp,
      maxHp: dr.clampHp,
      alive: true,
      stage: true,
      rin: false,
      kind: 'clamp',
    });
  }

  return {
    root,
    swingGroup,
    bodyGroup,
    bodyMesh,
    bodyMat,
    legMat,
    coreMesh,
    coreMat,
    doorLeft,
    doorRight,
    legs,
    clamps,
    turretOffsets: dr.turretOffsets.map((o) => [o[0], o[1], o[2]]),
  };
}

/**
 * Build all actor meshes (climber car, 5 cutters, anchor drill) and return them with dispose().
 */
export function buildActorMeshes(THREE, opts = {}) {
  const disposables = [];
  const car = buildCar(THREE, disposables, opts.pc !== false);
  const cutters = buildCutters(THREE, disposables);
  const drill = buildDrill(THREE, disposables);
  return {
    car,
    cutters,
    drill,
    dispose() {
      for (let i = 0; i < disposables.length; i++) {
        if (disposables[i] && typeof disposables[i].dispose === 'function') {
          disposables[i].dispose();
        }
      }
      disposables.length = 0;
    },
  };
}
