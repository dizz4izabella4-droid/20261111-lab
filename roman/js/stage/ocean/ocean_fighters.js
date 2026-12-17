// Layer 3 (actors - fighters): enemy delta-wing fighters, 6-state dogfight AI,
// wingtip contrails, red bolt pool, and homing missiles with sun-break (<12 deg),
// quick-dodge (<300 m), and 12 s timeout. Zero per-frame allocations.
// Knows nothing about phases or radio lines; never calls ctx.say.

import { CONFIG, TIER } from './ocean_config.js';
import {
  FLOOR,
  MISSILE_V,
  MISSILE_TURN,
  MISSILE_LIFE,
  toWorld,
  dirToWorld,
  missileLosesSun,
} from './ocean_math.js';
import { InstancedSprites, FX_CELL } from '../stage_fx.js';
import { Contrails } from '../stage_contrail.js';
import { plumeGeometry, makePlumeMaterial } from '../stage_plume.js';   // [2026-12-17] G47 S6 噴射の芯   // [2026-12-17] G47 S8 飛行機雲の帯

function playSfx(sfx, kind) {
  if (!sfx) return;
  const fCfg = CONFIG.fighters;
  if (typeof sfx === 'function') {
    sfx(kind);
  } else if (kind === 'warn') {
    if (typeof sfx.beep === 'function') sfx.beep(fCfg.warnBeepFreq, fCfg.warnBeepDur, fCfg.warnBeepVol);
  } else if (kind === 'missile') {
    if (typeof sfx.whoosh === 'function') sfx.whoosh(fCfg.missileWhooshVol);
  }
}

function setMarkerSafe(marker, pos, label) {
  if (!marker) return;
  if (typeof marker === 'function') marker(pos, label);
  else if (typeof marker.set === 'function') marker.set(pos, label);
}

function steerToward(fwd, desired, maxAngle, tmpAxis, tmpQuat) {
  const dot = Math.max(-1, Math.min(1, fwd.dot(desired)));
  const ang = Math.acos(dot);
  if (ang < 1e-5) return 0;
  const step = Math.min(ang, maxAngle);
  tmpAxis.crossVectors(fwd, desired);
  const lenSq = tmpAxis.lengthSq();
  if (lenSq < 1e-8) {
    tmpAxis.set(0, 1, 0);
    if (Math.abs(fwd.y) > 0.9) tmpAxis.set(1, 0, 0);
    tmpAxis.crossVectors(fwd, tmpAxis).normalize();
  } else {
    tmpAxis.multiplyScalar(1 / Math.sqrt(lenSq));
  }
  tmpQuat.setFromAxisAngle(tmpAxis, step);
  fwd.applyQuaternion(tmpQuat).normalize();
  return step;
}

function buildFighterGeo(THREE) {
  const parts = CONFIG.fighters.bodyParts;
  let totalV = 0, totalI = 0;
  const geos = [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const g = new THREE.BoxGeometry(p.w, p.h, p.d);
    g.translate(p.x, p.y, p.z);
    totalV += g.attributes.position.count;
    totalI += g.index.count;
    geos.push(g);
  }
  const pos = new Float32Array(totalV * 3);
  const nrm = new Float32Array(totalV * 3);
  const idx = new Uint16Array(totalI);
  let vo = 0, io = 0;
  for (let i = 0; i < geos.length; i++) {
    const g = geos[i];
    pos.set(g.attributes.position.array, vo * 3);
    nrm.set(g.attributes.normal.array, vo * 3);
    const a = g.index.array;
    for (let j = 0; j < a.length; j++) idx[io + j] = a[j] + vo;
    vo += g.attributes.position.count;
    io += a.length;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/**
 * Create enemy fighters, missiles, bolts, and contrail/smoke particle pools.
 * @param {object} THREE
 * @param {object} [opts] - { pc, phone }
 */
export function createOceanFighters(THREE, opts = {}) {
  const pc = opts.pc != null ? !!opts.pc : !opts.phone;
  const tierCfg = pc ? TIER.pc : TIER.phone;
  const fCfg = CONFIG.fighters;
  const maxFighters = fCfg.maxFighters;
  const maxMissiles = fCfg.maxMissiles;
  const maxBolts = tierCfg.maxBolts;

  const group = new THREE.Group();
  group.name = 'ocean_fighters_group';

  const bodyGeo = buildFighterGeo(THREE);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: fCfg.bodyColor,
    roughness: fCfg.bodyRoughness,
    metalness: fCfg.bodyMetalness,
  });
  const bodyMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, maxFighters);
  bodyMesh.frustumCulled = false;
  bodyMesh.count = 0;

  const eb = fCfg.eyeBox;
  const eyeGeo = new THREE.BoxGeometry(eb[0], eb[1], eb[2]);
  eyeGeo.translate(eb[3], eb[4], eb[5]);
  const accentMat = new THREE.MeshBasicMaterial({ color: fCfg.accentColor });
  const accentMesh = new THREE.InstancedMesh(eyeGeo, accentMat, maxFighters);
  accentMesh.frustumCulled = false;
  accentMesh.count = 0;

  const mslGeo = new THREE.CylinderGeometry(fCfg.mslTopR, fCfg.mslBotR, fCfg.mslLen, fCfg.mslSegs);
  mslGeo.rotateX(Math.PI / 2);
  const mslMat = new THREE.MeshBasicMaterial({ color: fCfg.mslColor });
  const mslMesh = new THREE.InstancedMesh(mslGeo, mslMat, maxMissiles);
  mslMesh.frustumCulled = false;
  mslMesh.count = 0;

  const boltGeo = new THREE.BoxGeometry(fCfg.boltW, fCfg.boltH, fCfg.boltD);
  const boltMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(fCfg.boltColor[0], fCfg.boltColor[1], fCfg.boltColor[2]),
    transparent: true,
    opacity: fCfg.boltOpacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const boltMesh = new THREE.InstancedMesh(boltGeo, boltMat, maxBolts);
  boltMesh.frustumCulled = false;
  boltMesh.count = 0;

  const trails = new InstancedSprites(THREE, tierCfg.trailMax, {
    pc,
    cell: FX_CELL.STREAK,
    opacity: fCfg.trailOpacity,
    drag: fCfg.trailDrag,
  });

  // [2026-12-17] G47 S8：敵機の後ろに長い飛行機雲の帯（PC は両翼の先、スマホは機体の真ん中 1 本）。急旋回で濃くなる。前からの粒の飛行機雲もそのまま
  const ctPer = pc ? 2 : 1;
  const contrails = new Contrails(THREE, { emitters: maxFighters * ctPer, pc, color: fCfg.contrailRGB });
  // [2026-12-17] G47 S6（G46 A1）：敵機の尾に噴射の芯（ノズル＝機体の後ろの端、後ろへ 24m）
  const PLUME_LEN = 24;
  const plumeGeo = plumeGeometry(THREE, PLUME_LEN);
  const plumeMat = makePlumeMaterial(THREE, { color: 0xffa860, k: pc ? 1.1 : 1.0, width: 3.4, phone: !pc });
  const plumeMesh = new THREE.InstancedMesh(plumeGeo, plumeMat, maxFighters);
  plumeMesh.name = 'g47_fighter_plumes'; plumeMesh.frustumCulled = false; plumeMesh.count = 0;
  const _plOff = new THREE.Matrix4().compose(new THREE.Vector3(0, 0.4, 6.0 + PLUME_LEN / 2), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI), new THREE.Vector3(1, 1, 1));
  const _plM = new THREE.Matrix4();
  let _plT = 0;
  group.add(bodyMesh, accentMesh, mslMesh, boltMesh, trails.mesh, contrails.mesh, plumeMesh);

  const fighters = [];
  for (let i = 0; i < maxFighters; i++) {
    fighters.push({
      id: i,
      kind: 'fighter',
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      fwd: new THREE.Vector3(0, 0, -1),
      hp: fCfg.hp,
      maxHp: fCfg.hp,
      state: 'patrol',
      timer: 0,
      burstLeft: 0,
      burstTick: 0,
      burstCD: 0,
      mslCD: fCfg.poolMslCdBase + (i % fCfg.poolMslCdMod),
      headonCD: fCfg.poolHeadonCdBase + (i % fCfg.poolHeadonCdMod) * 2,
      patrolAng: (i / maxFighters) * Math.PI * 2,
      waveId: 0,
      alive: false,
      stage: true,
      r: fCfg.r,
      targetPlayer: (i % fCfg.targetPlayerMod) < fCfg.targetPlayerCutoff,
    });
  }

  const missiles = [];
  for (let i = 0; i < maxMissiles; i++) {
    missiles.push({
      id: i,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      fwd: new THREE.Vector3(0, 0, -1),
      age: 0,
      lost: false,
      lostAge: 0,
      alive: false,
      smokeAcc: 0,
    });
  }

  const bolts = [];
  for (let i = 0; i < maxBolts; i++) {
    bolts.push({
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      life: 0,
      alive: false,
    });
  }

  const _m4 = new THREE.Matrix4();
  const _quat = new THREE.Quaternion();
  const _scl = new THREE.Vector3(1, 1, 1);
  const _zNeg = new THREE.Vector3(0, 0, -1);
  const _desired = new THREE.Vector3();
  const _toTgt = new THREE.Vector3();
  const _sep = new THREE.Vector3();
  const _wingR = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  const _axis = new THREE.Vector3();
  const _tmpQ = new THREE.Quaternion();
  const _localHangar = new THREE.Vector3();
  const _localDir = new THREE.Vector3(0, 0, -1);
  const _worldPos = new THREE.Vector3();
  const _worldDir = new THREE.Vector3();
  const _boltDir = new THREE.Vector3();

  let warnTimer = 0;
  let boltCursor = 0;
  let rngState = fCfg.rngSeed;
  function rand() {
    rngState = (rngState * fCfg.lcgMul + fCfg.lcgAdd) >>> 0;
    return (rngState >>> 8) / fCfg.lcgDiv;
  }

  function spawnBolt(pos, dir, speed) {
    const b = bolts[boltCursor];
    boltCursor = (boltCursor + 1) % maxBolts;
    b.pos.copy(pos);
    b.vel.copy(dir).multiplyScalar(speed);
    b.life = fCfg.boltLife;
    b.alive = true;
  }

  function activeMissileCount() {
    let n = 0;
    for (let i = 0; i < maxMissiles; i++) if (missiles[i].alive) n++;
    return n;
  }

  function spawnMissile(pos, fwd, onFirstMissile) {
    if (activeMissileCount() >= fCfg.maxActiveMissiles) return null;
    for (let i = 0; i < maxMissiles; i++) {
      const m = missiles[i];
      if (!m.alive) {
        m.alive = true;
        m.lost = false;
        m.age = 0;
        m.lostAge = 0;
        m.smokeAcc = 0;
        m.pos.copy(pos);
        m.fwd.copy(fwd).normalize();
        m.vel.copy(m.fwd).multiplyScalar(MISSILE_V);
        if (onFirstMissile) onFirstMissile(m);
        return m;
      }
    }
    return null;
  }

  const hgCfg = CONFIG.carrier.hangar;
  function launchWave(count, waveId, carrierPose, hangarOffsets) {
    let launched = 0;
    for (let i = 0; i < maxFighters && launched < count; i++) {
      const f = fighters[i];
      if (f.alive) continue;
      const h = hangarOffsets && hangarOffsets.length
        ? hangarOffsets[launched % hangarOffsets.length]
        : _localHangar.set(launched % 2 === 0 ? -hgCfg.x : hgCfg.x, hgCfg.launchY, hgCfg.launchZ);

      _localHangar.set(
        h.x + ((launched >> 1) - 1) * fCfg.launchHangarXStep,
        h.y,
        h.z - (launched >> 1) * fCfg.launchHangarZStep,
      );
      _localDir.set(0, fCfg.launchDirY, -1).normalize();

      if (carrierPose) {
        toWorld(carrierPose, _localHangar, _worldPos);
        dirToWorld(carrierPose, _localDir, _worldDir);
      } else {
        _worldPos.copy(_localHangar);
        _worldDir.copy(_localDir);
      }

      f.alive = true;
      f.hp = f.maxHp;
      f.waveId = waveId;
      f.pos.copy(_worldPos);
      f.fwd.copy(_worldDir).normalize();
      f.vel.copy(f.fwd).multiplyScalar(fCfg.launchSpeed);
      f.state = 'pursue';
      f.timer = 2 + (launched % 3);
      f.burstLeft = 0;
      f.burstTick = 0;
      f.burstCD = fCfg.initBurstCdBase + (launched % 4) * fCfg.initBurstCdStep;
      f.mslCD = fCfg.initMslCdBase + (launched % 4) * fCfg.initMslCdStep;
      f.headonCD = fCfg.initHeadonCdBase + (launched % 5) * fCfg.initHeadonCdStep;
      f.patrolAng = (launched / Math.max(1, count)) * Math.PI * 2;
      launched++;
    }
    return launched;
  }

  function aliveCount(waveId) {
    let n = 0;
    for (let i = 0; i < maxFighters; i++) {
      const f = fighters[i];
      if (!f.alive) continue;
      if (waveId == null || f.waveId === waveId) n++;
    }
    return n;
  }

  function clear() {
    for (let i = 0; i < maxFighters; i++) fighters[i].alive = false;
    contrails.clear();
    for (let i = 0; i < maxMissiles; i++) missiles[i].alive = false;
    for (let i = 0; i < maxBolts; i++) bolts[i].alive = false;
    bodyMesh.count = 0;
    accentMesh.count = 0;
    plumeMesh.count = 0;
    mslMesh.count = 0;
    boltMesh.count = 0;
  }

  function update(dt, state) {
    const {
      playerPos,
      playerVel,
      playerQuickDodged,
      haruPos,
      carrierPos,
      allowMissiles,
      ctx,
      onSunBreak,
      onFirstMissile,
      burst,
    } = state;

    let fCount = 0;
    for (let i = 0; i < maxFighters; i++) {
      const f = fighters[i];
      if (!f.alive) { for (let c = 0; c < ctPer; c++) contrails.cut(i * ctPer + c); continue; }

      const tgtPos = (f.targetPlayer || !haruPos) ? playerPos : haruPos;
      const tgtVel = (f.targetPlayer || !haruPos) ? playerVel : null;

      _toTgt.subVectors(tgtPos, f.pos);
      const dist = _toTgt.length() || 1;
      const dirToTgtX = _toTgt.x / dist, dirToTgtY = _toTgt.y / dist, dirToTgtZ = _toTgt.z / dist;

      f.timer -= dt;
      f.headonCD -= dt;
      f.mslCD -= dt;
      f.burstCD -= dt;

      const behindMe = (f.fwd.x * dirToTgtX + f.fwd.y * dirToTgtY + f.fwd.z * dirToTgtZ) < fCfg.behindDot;
      if (f.state !== 'break' && dist < fCfg.breakDist && behindMe) {
        f.state = 'break';
        f.timer = fCfg.breakDurMin + rand() * fCfg.breakDurRange;
      } else if (f.state === 'break' && f.timer <= 0) {
        f.state = 'extend';
        f.timer = fCfg.extendDur;
      } else if (f.state === 'extend' && (dist > fCfg.extendDist || f.timer <= 0)) {
        f.state = 'pursue';
      } else if (f.state === 'headon' && (dist < fCfg.headonExitDist || f.timer <= 0)) {
        f.state = 'extend';
        f.timer = fCfg.headonExtendDur;
      } else if ((f.state === 'pursue' || f.state === 'attack') && f.headonCD <= 0 && dist > fCfg.headonMinDist && dist < fCfg.headonMaxDist) {
        f.state = 'headon';
        f.timer = fCfg.headonDur;
        f.headonCD = fCfg.headonCdMin + rand() * fCfg.headonCdRange;
      } else if (f.state === 'pursue' && dist < fCfg.attackEnterDist) {
        f.state = 'attack';
      } else if (f.state === 'attack' && dist > fCfg.attackExitDist) {
        f.state = 'pursue';
      }

      if (f.state === 'patrol' && carrierPos) {
        f.patrolAng += fCfg.patrolAngRate * dt;
        _desired.set(
          carrierPos.x + Math.cos(f.patrolAng) * fCfg.patrolRadius - f.pos.x,
          carrierPos.y + fCfg.patrolYOff - f.pos.y,
          carrierPos.z + Math.sin(f.patrolAng) * fCfg.patrolRadius - f.pos.z,
        ).normalize();
      } else if (f.state === 'break') {
        _desired.set(-dirToTgtX, -dirToTgtY + fCfg.breakYAdd, -dirToTgtZ).normalize();
      } else if (f.state === 'extend') {
        _desired.set(-dirToTgtX, fCfg.extendY, -dirToTgtZ).normalize();
      } else if (f.state === 'headon') {
        const vx = tgtVel ? tgtVel.x : 0, vy = tgtVel ? tgtVel.y : 0, vz = tgtVel ? tgtVel.z : 0;
        _desired.set(
          tgtPos.x + vx * fCfg.headonLeadSec - f.pos.x,
          tgtPos.y + vy * fCfg.headonLeadSec - f.pos.y,
          tgtPos.z + vz * fCfg.headonLeadSec - f.pos.z,
        ).normalize();
      } else {
        const leadT = dist / fCfg.leadSpeed;
        const vx = tgtVel ? tgtVel.x : 0, vy = tgtVel ? tgtVel.y : 0, vz = tgtVel ? tgtVel.z : 0;
        _desired.set(
          tgtPos.x + vx * leadT - f.pos.x,
          tgtPos.y + vy * leadT - f.pos.y,
          tgtPos.z + vz * leadT - f.pos.z,
        ).normalize();
      }

      _sep.set(0, 0, 0);
      for (let j = 0; j < maxFighters; j++) {
        if (j === i) continue;
        const o = fighters[j];
        if (!o.alive || o.waveId !== f.waveId) continue;
        const dx = f.pos.x - o.pos.x, dy = f.pos.y - o.pos.y, dz = f.pos.z - o.pos.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > 0.01 && d2 < fCfg.sepDistSq) {
          const inv = 1 / Math.sqrt(d2);
          _sep.x += dx * inv;
          _sep.y += dy * inv;
          _sep.z += dz * inv;
        }
      }
      if (_sep.lengthSq() > 0.001) {
        _desired.addScaledVector(_sep, fCfg.sepWeight).normalize();
      }

      if (f.pos.y < FLOOR + fCfg.floorClearance && _desired.y < fCfg.floorCheckY) {
        _desired.y = fCfg.floorDesiredY;
        _desired.normalize();
      }

      const turned = steerToward(f.fwd, _desired, fCfg.turnCap * dt, _axis, _tmpQ);
      const turnRate = dt > 1e-5 ? turned / dt : 0;
      const speed = fCfg.minSpeed + fCfg.speedRange * Math.max(0, 1 - Math.abs(turnRate) / fCfg.turnCap);

      f.vel.copy(f.fwd).multiplyScalar(speed);
      f.pos.addScaledVector(f.vel, dt);
      if (f.pos.y < FLOOR + fCfg.floorMin) f.pos.y = FLOOR + fCfg.floorMin;

      if ((speed * turnRate) / fCfg.gravityG > fCfg.contrailG) {
        _wingR.crossVectors(f.fwd, _up).normalize();
        const emitN = tierCfg.contrailEmit;
        for (let e = 0; e < emitN; e++) {
          const side = e === 0 ? fCfg.wingTipX : -fCfg.wingTipX;
          trails.spawn(
            f.pos.x + _wingR.x * side,
            f.pos.y + _wingR.y * side,
            f.pos.z + _wingR.z * side,
            f.fwd.x * fCfg.contrailBackVel, f.fwd.y * fCfg.contrailBackVel, f.fwd.z * fCfg.contrailBackVel,
            fCfg.contrailLife, fCfg.contrailSize,
            fCfg.contrailRGB[0], fCfg.contrailRGB[1], fCfg.contrailRGB[2], fCfg.contrailAlpha,
            FX_CELL.STREAK,
          );
        }
      }

      { // [2026-12-17] G47 S8：帯の強さ（ふだん薄く、急旋回ほど濃い）
        const gNow = Math.abs(speed * turnRate) / fCfg.gravityG; const x = Math.min(1, Math.max(0, (gNow - 1.5) / (fCfg.contrailG - 1.5)));
        const sT = 0.3 + 0.7 * x * x * (3 - 2 * x); f._ctS = f._ctS == null ? sT : f._ctS + (sT - f._ctS) * Math.min(1, dt * 3);
        if (ctPer === 2) {
          _wingR.crossVectors(f.fwd, _up).normalize();
          for (let c = 0; c < 2; c++) { const sd = c ? -fCfg.wingTipX : fCfg.wingTipX; contrails.feed(i * 2 + c, f.pos.x + _wingR.x * sd, f.pos.y + _wingR.y * sd, f.pos.z + _wingR.z * sd, f._ctS); }
        } else contrails.feed(i, f.pos.x - f.fwd.x * 3, f.pos.y - f.fwd.y * 3, f.pos.z - f.fwd.z * 3, f._ctS);
      }

      const aimCos = f.fwd.x * dirToTgtX + f.fwd.y * dirToTgtY + f.fwd.z * dirToTgtZ;
      if (f.burstLeft > 0) {
        f.burstTick -= dt;
        if (f.burstTick <= 0) {
          f.burstTick = fCfg.burstTick;
          f.burstLeft--;
          _boltDir.copy(f.fwd);
          spawnBolt(f.pos, _boltDir, fCfg.boltSpeed);
        }
      } else if ((f.state === 'attack' || f.state === 'headon') && dist < fCfg.attackEnterDist && aimCos > fCfg.aimCos && f.burstCD <= 0) {
        f.burstLeft = fCfg.burstCount;
        f.burstTick = 0;
        f.burstCD = fCfg.burstCD;
      }

      if (allowMissiles && f.mslCD <= 0 && dist < fCfg.missileMaxDist && dist > fCfg.missileMinDist && aimCos > fCfg.missileAimCos) {
        const m = spawnMissile(f.pos, f.fwd, onFirstMissile);
        if (m) {
          f.mslCD = fCfg.missileCD;
          if (ctx) playSfx(ctx.sfx, 'missile');
        }
      }

      _quat.setFromUnitVectors(_zNeg, f.fwd);
      _m4.compose(f.pos, _quat, _scl);
      bodyMesh.setMatrixAt(fCount, _m4);
      accentMesh.setMatrixAt(fCount, _m4);
      plumeMesh.setMatrixAt(fCount, _plM.multiplyMatrices(_m4, _plOff));
      fCount++;
    }
    bodyMesh.count = fCount;
    accentMesh.count = fCount;
    plumeMesh.count = fCount;
    plumeMat.uniforms.uFlick.value = 0.9 + 0.1 * Math.sin(_plT += dt * 47);   // 少しゆらぐ
    if (fCount > 0) {
      bodyMesh.instanceMatrix.needsUpdate = true;
      accentMesh.instanceMatrix.needsUpdate = true;
      plumeMesh.instanceMatrix.needsUpdate = true;
    }

    // ---- Update enemy missiles ----
    let mCount = 0;
    let nearestThreat = null;
    let nearestThreatDistSq = Infinity;

    for (let i = 0; i < maxMissiles; i++) {
      const m = missiles[i];
      if (!m.alive) continue;

      m.age += dt;
      if (!m.lost) {
        _toTgt.subVectors(playerPos, m.pos);
        const dSq = _toTgt.lengthSq();
        const dist = Math.sqrt(dSq) || 1;
        _desired.copy(_toTgt).multiplyScalar(1 / dist);

        if (missileLosesSun(_desired)) {
          m.lost = true;
          m.lostAge = 0;
          if (onSunBreak) onSunBreak(m);
        } else if (playerQuickDodged && dist < fCfg.dodgeBreakDist) {
          m.lost = true;
          m.lostAge = 0;
        } else if (m.age > MISSILE_LIFE) {
          m.lost = true;
          m.lostAge = 0;
        } else {
          steerToward(m.fwd, _desired, MISSILE_TURN * dt, _axis, _tmpQ);
          if (dSq < nearestThreatDistSq) {
            nearestThreatDistSq = dSq;
            nearestThreat = m;
          }
        }
      } else {
        m.lostAge += dt;
        if (m.lostAge >= fCfg.missileLostLife) {
          m.alive = false;
          if (burst) burst.emit(m.pos, 'fire', tierCfg.missileBurstCount, fCfg.missileBurstScale);
          continue;
        }
      }

      m.vel.copy(m.fwd).multiplyScalar(MISSILE_V);
      m.pos.addScaledVector(m.vel, dt);

      m.smokeAcc += dt * tierCfg.missileSmokeRate;
      while (m.smokeAcc >= 1) {
        m.smokeAcc -= 1;
        trails.spawn(
          m.pos.x, m.pos.y, m.pos.z,
          0, fCfg.smokeVelY, 0,
          fCfg.smokeLife, fCfg.smokeSize,
          fCfg.smokeRGB[0], fCfg.smokeRGB[1], fCfg.smokeRGB[2], fCfg.smokeAlpha,
          FX_CELL.SMOKE,
        );
      }

      if (!m.lost && m.pos.distanceToSquared(playerPos) <= fCfg.missileHitDistSq) {
        m.alive = false;
        if (ctx && ctx.hitPlayer) ctx.hitPlayer(fCfg.missileDmg, m.pos, 'missile');
        if (burst) burst.emit(m.pos, 'fire', tierCfg.missileHitBurstCount, fCfg.missileHitBurstScale);
        continue;
      }

      _quat.setFromUnitVectors(_zNeg, m.fwd);
      _m4.compose(m.pos, _quat, _scl);
      mslMesh.setMatrixAt(mCount++, _m4);
    }
    mslMesh.count = mCount;
    if (mCount > 0) mslMesh.instanceMatrix.needsUpdate = true;

    if (nearestThreat) {
      warnTimer -= dt;
      if (warnTimer <= 0) {
        warnTimer = fCfg.warnInterval;
        if (ctx) playSfx(ctx.sfx, 'warn');
      }
      if (ctx) setMarkerSafe(ctx.marker, nearestThreat.pos, 'MSL');
    } else {
      warnTimer = 0;
    }

    // ---- Update red bolts ----
    let bCount = 0;
    for (let i = 0; i < maxBolts; i++) {
      const b = bolts[i];
      if (!b.alive) continue;
      b.life -= dt;
      if (b.life <= 0) {
        b.alive = false;
        continue;
      }
      b.pos.addScaledVector(b.vel, dt);
      if (b.pos.distanceToSquared(playerPos) <= fCfg.boltHitDistSq) {
        b.alive = false;
        if (ctx && ctx.hitPlayer) ctx.hitPlayer(fCfg.boltDmg, b.pos, 'bolt');
        continue;
      }
      _boltDir.copy(b.vel).normalize();
      _quat.setFromUnitVectors(_zNeg, _boltDir);
      _m4.compose(b.pos, _quat, _scl);
      boltMesh.setMatrixAt(bCount++, _m4);
    }
    boltMesh.count = bCount;
    if (bCount > 0) boltMesh.instanceMatrix.needsUpdate = true;

    trails.update(dt);
    contrails.update(dt);
    return nearestThreat != null;
  }

  return {
    group,
    fighters,
    missiles,
    bolts,
    trails,
    contrails,
    plumeMesh,
    calls: fCfg.calls,
    tris: maxFighters * fCfg.fighterTris + maxMissiles * fCfg.mslTris + maxBolts * fCfg.boltTris,

    launchWave,
    spawnMissile,
    aliveCount,
    clear,
    update,

    setParticleScale(factor) {
      trails.setScale(factor);
    },

    particleCount() {
      return trails.alive;
    },

    dispose() {
      bodyGeo.dispose();
      bodyMat.dispose();
      eyeGeo.dispose();
      accentMat.dispose();
      mslGeo.dispose();
      mslMat.dispose();
      boltGeo.dispose();
      boltMat.dispose();
      trails.dispose();
      contrails.dispose();
      plumeGeo.dispose();
      plumeMat.dispose();
    },
  };
}
