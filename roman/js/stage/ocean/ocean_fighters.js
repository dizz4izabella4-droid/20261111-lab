// Enemy delta-wing fighters, 6-state dogfight AI, wingtip contrails, red bolt pool,
// and homing missiles with sun-break (<12 deg), quick-dodge (<300 m), and 12 s timeout.
// Zero per-frame allocations.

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

const MAX_FIGHTERS = 16;
const MAX_MISSILES = 12;
const TURN_CAP = 0.9; // rad/s
const AIM_COS = Math.cos(6 * Math.PI / 180);

function playSfx(sfx, kind) {
  if (!sfx) return;
  if (typeof sfx === 'function') {
    sfx(kind);
  } else if (kind === 'warn') {
    if (typeof sfx.beep === 'function') sfx.beep(1100, 0.08, 0.07);
  } else if (kind === 'missile') {
    if (typeof sfx.whoosh === 'function') sfx.whoosh(0.5);
  }
}

function setMarkerSafe(marker, pos, label) {
  if (!marker) return;
  if (typeof marker === 'function') marker(pos, label);
  else if (typeof marker.set === 'function') marker.set(pos, label);
}

/**
 * Rotate unit vector `fwd` toward unit vector `desired` by at most `maxAngle` rad.
 * Writes result into `fwd` and returns actual angle turned (rad).
 */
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

/**
 * Build merged angular delta-wing fighter geometry (13 m long, bow along -Z).
 */
function buildFighterGeo(THREE) {
  const parts = [
    // Main angular fuselage
    { w: 2.2, h: 1.4, d: 13.0, x: 0, y: 0, z: 0 },
    // Nose cone
    { w: 1.2, h: 0.9, d: 3.4, x: 0, y: -0.1, z: -6.8 },
    // Swept delta wings (left & right)
    { w: 9.6, h: 0.45, d: 6.2, x: 0, y: -0.15, z: 1.4 },
    { w: 5.8, h: 0.4, d: 3.4, x: 0, y: -0.15, z: -2.4 },
    // Twin angled tail fins
    { w: 0.4, h: 2.4, d: 3.0, x: -2.2, y: 1.1, z: 4.5 },
    { w: 0.4, h: 2.4, d: 3.0, x: 2.2, y: 1.1, z: 4.5 },
  ];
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
  const maxBolts = pc ? 200 : 80;

  const group = new THREE.Group();
  group.name = 'ocean_fighters_group';

  // ---- Fighter visuals (2 instanced meshes: iron grey body + rust-red stripes & red eye/engine glow) ----
  const bodyGeo = buildFighterGeo(THREE);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x4E555E,
    roughness: 0.52,
    metalness: 0.48,
  });
  const bodyMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, MAX_FIGHTERS);
  bodyMesh.frustumCulled = false;
  bodyMesh.count = 0;

  // Canopy red eye + twin engine glow + rust red accent bar (1 merged small accent geometry)
  const eyeGeo = new THREE.BoxGeometry(1.1, 0.6, 1.8);
  eyeGeo.translate(0, 0.75, -3.6);
  const accentMat = new THREE.MeshBasicMaterial({ color: 0xFF3A1E });
  const accentMesh = new THREE.InstancedMesh(eyeGeo, accentMat, MAX_FIGHTERS);
  accentMesh.frustumCulled = false;
  accentMesh.count = 0;

  // ---- Missile visuals (1 instanced mesh) ----
  const mslGeo = new THREE.CylinderGeometry(0.35, 0.45, 5.2, 6);
  mslGeo.rotateX(Math.PI / 2);
  const mslMat = new THREE.MeshBasicMaterial({ color: 0xFFE6C8 });
  const mslMesh = new THREE.InstancedMesh(mslGeo, mslMat, MAX_MISSILES);
  mslMesh.frustumCulled = false;
  mslMesh.count = 0;

  // ---- Red bolts (exact enemies.js style: BoxGeometry(0.9, 0.9, 16) + HDR additive MeshBasicMaterial) ----
  const boltGeo = new THREE.BoxGeometry(0.9, 0.9, 16);
  const boltMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(5, 1.4, 0.4),
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const boltMesh = new THREE.InstancedMesh(boltGeo, boltMat, maxBolts);
  boltMesh.frustumCulled = false;
  boltMesh.count = 0;

  // ---- Contrails & missile smoke (1 InstancedSprites pool) ----
  const trails = new InstancedSprites(THREE, pc ? 1600 : 400, {
    pc,
    cell: FX_CELL.STREAK,
    opacity: 0.65,
    drag: 0.8,
  });

  group.add(bodyMesh, accentMesh, mslMesh, boltMesh, trails.mesh);

  // ---- Preallocated pools ----
  const fighters = [];
  for (let i = 0; i < MAX_FIGHTERS; i++) {
    fighters.push({
      id: i,
      kind: 'fighter',
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      fwd: new THREE.Vector3(0, 0, -1),
      hp: 6,
      maxHp: 6,
      state: 'patrol',
      timer: 0,
      burstLeft: 0,
      burstTick: 0,
      burstCD: 0,
      mslCD: 3 + (i % 5),
      headonCD: 12 + (i % 7) * 2,
      patrolAng: (i / MAX_FIGHTERS) * Math.PI * 2,
      waveId: 0,
      alive: false,
      stage: true,
      r: 7,
      targetPlayer: (i % 10) < 7,
    });
  }

  const missiles = [];
  for (let i = 0; i < MAX_MISSILES; i++) {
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

  // Preallocated scratch objects (zero per-frame allocation)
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
  let rngState = 0x517CC1B7;
  function rand() {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return (rngState >>> 8) / 16777216;
  }

  function spawnBolt(pos, dir, speed) {
    const b = bolts[boltCursor];
    boltCursor = (boltCursor + 1) % maxBolts;
    b.pos.copy(pos);
    b.vel.copy(dir).multiplyScalar(speed);
    b.life = 2.2;
    b.alive = true;
  }

  function activeMissileCount() {
    let n = 0;
    for (let i = 0; i < MAX_MISSILES; i++) if (missiles[i].alive) n++;
    return n;
  }

  function spawnMissile(pos, fwd, onFirstMissile) {
    if (activeMissileCount() >= 3) return null;
    for (let i = 0; i < MAX_MISSILES; i++) {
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

  function launchWave(count, waveId, carrierPose, hangarOffsets) {
    let launched = 0;
    for (let i = 0; i < MAX_FIGHTERS && launched < count; i++) {
      const f = fighters[i];
      if (f.alive) continue;
      const h = hangarOffsets && hangarOffsets.length
        ? hangarOffsets[launched % hangarOffsets.length]
        : _localHangar.set(launched % 2 === 0 ? -90 : 90, 8, -515);

      _localHangar.set(h.x + ((launched >> 1) - 1) * 18, h.y, h.z - (launched >> 1) * 35);
      _localDir.set(0, 0.08, -1).normalize();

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
      f.vel.copy(f.fwd).multiplyScalar(320);
      f.state = 'pursue';
      f.timer = 2 + (launched % 3);
      f.burstLeft = 0;
      f.burstTick = 0;
      f.burstCD = 1.0 + (launched % 4) * 0.4;
      f.mslCD = 4.0 + (launched % 4) * 1.5;
      f.headonCD = 14.0 + (launched % 5) * 3.0;
      f.patrolAng = (launched / Math.max(1, count)) * Math.PI * 2;
      launched++;
    }
    return launched;
  }

  function aliveCount(waveId) {
    let n = 0;
    for (let i = 0; i < MAX_FIGHTERS; i++) {
      const f = fighters[i];
      if (!f.alive) continue;
      if (waveId == null || f.waveId === waveId) n++;
    }
    return n;
  }

  function clear() {
    for (let i = 0; i < MAX_FIGHTERS; i++) fighters[i].alive = false;
    for (let i = 0; i < MAX_MISSILES; i++) missiles[i].alive = false;
    for (let i = 0; i < maxBolts; i++) bolts[i].alive = false;
    bodyMesh.count = 0;
    accentMesh.count = 0;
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
    for (let i = 0; i < MAX_FIGHTERS; i++) {
      const f = fighters[i];
      if (!f.alive) continue;

      const tgtPos = (f.targetPlayer || !haruPos) ? playerPos : haruPos;
      const tgtVel = (f.targetPlayer || !haruPos) ? playerVel : null;

      _toTgt.subVectors(tgtPos, f.pos);
      const dist = _toTgt.length() || 1;
      const dirToTgtX = _toTgt.x / dist, dirToTgtY = _toTgt.y / dist, dirToTgtZ = _toTgt.z / dist;

      f.timer -= dt;
      f.headonCD -= dt;
      f.mslCD -= dt;
      f.burstCD -= dt;

      // State transitions
      const behindMe = (f.fwd.x * dirToTgtX + f.fwd.y * dirToTgtY + f.fwd.z * dirToTgtZ) < -0.55;
      if (f.state !== 'break' && dist < 500 && behindMe) {
        f.state = 'break';
        f.timer = 2.0 + rand() * 2.0;
      } else if (f.state === 'break' && f.timer <= 0) {
        f.state = 'extend';
        f.timer = 4.0;
      } else if (f.state === 'extend' && (dist > 1500 || f.timer <= 0)) {
        f.state = 'pursue';
      } else if (f.state === 'headon' && (dist < 250 || f.timer <= 0)) {
        f.state = 'extend';
        f.timer = 3.0;
      } else if ((f.state === 'pursue' || f.state === 'attack') && f.headonCD <= 0 && dist > 900 && dist < 2400) {
        f.state = 'headon';
        f.timer = 5.0;
        f.headonCD = 18.0 + rand() * 8.0;
      } else if (f.state === 'pursue' && dist < 700) {
        f.state = 'attack';
      } else if (f.state === 'attack' && dist > 850) {
        f.state = 'pursue';
      }

      // Compute desired direction
      if (f.state === 'patrol' && carrierPos) {
        f.patrolAng += 0.14 * dt;
        _desired.set(
          carrierPos.x + Math.cos(f.patrolAng) * 2000 - f.pos.x,
          carrierPos.y + 180 - f.pos.y,
          carrierPos.z + Math.sin(f.patrolAng) * 2000 - f.pos.z,
        ).normalize();
      } else if (f.state === 'break') {
        _desired.set(-dirToTgtX, -dirToTgtY + 0.3, -dirToTgtZ).normalize();
      } else if (f.state === 'extend') {
        _desired.set(-dirToTgtX, 0.15, -dirToTgtZ).normalize();
      } else if (f.state === 'headon') {
        const vx = tgtVel ? tgtVel.x : 0, vy = tgtVel ? tgtVel.y : 0, vz = tgtVel ? tgtVel.z : 0;
        _desired.set(
          tgtPos.x + vx * 1.4 - f.pos.x,
          tgtPos.y + vy * 1.4 - f.pos.y,
          tgtPos.z + vz * 1.4 - f.pos.z,
        ).normalize();
      } else {
        // pursue / attack lead pursuit
        const leadT = dist / 520;
        const vx = tgtVel ? tgtVel.x : 0, vy = tgtVel ? tgtVel.y : 0, vz = tgtVel ? tgtVel.z : 0;
        _desired.set(
          tgtPos.x + vx * leadT - f.pos.x,
          tgtPos.y + vy * leadT - f.pos.y,
          tgtPos.z + vz * leadT - f.pos.z,
        ).normalize();
      }

      // Same-wave separation within 60 m (30 m/s^2)
      _sep.set(0, 0, 0);
      for (let j = 0; j < MAX_FIGHTERS; j++) {
        if (j === i) continue;
        const o = fighters[j];
        if (!o.alive || o.waveId !== f.waveId) continue;
        const dx = f.pos.x - o.pos.x, dy = f.pos.y - o.pos.y, dz = f.pos.z - o.pos.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > 0.01 && d2 < 3600) {
          const inv = 1 / Math.sqrt(d2);
          _sep.x += dx * inv;
          _sep.y += dy * inv;
          _sep.z += dz * inv;
        }
      }
      if (_sep.lengthSq() > 0.001) {
        _desired.addScaledVector(_sep, 0.45).normalize();
      }

      // Altitude floor safety
      if (f.pos.y < FLOOR + 120 && _desired.y < 0.25) {
        _desired.y = 0.35;
        _desired.normalize();
      }

      const turned = steerToward(f.fwd, _desired, TURN_CAP * dt, _axis, _tmpQ);
      const turnRate = dt > 1e-5 ? turned / dt : 0;
      const speed = 260 + 160 * Math.max(0, 1 - Math.abs(turnRate) / TURN_CAP);

      f.vel.copy(f.fwd).multiplyScalar(speed);
      f.pos.addScaledVector(f.vel, dt);
      if (f.pos.y < FLOOR + 60) f.pos.y = FLOOR + 60;

      // Wingtip contrails above 4 g
      if ((speed * turnRate) / 9.8 > 4.0) {
        _wingR.crossVectors(f.fwd, _up).normalize();
        const emitN = pc ? 2 : 1;
        for (let e = 0; e < emitN; e++) {
          const side = e === 0 ? 4.8 : -4.8;
          trails.spawn(
            f.pos.x + _wingR.x * side,
            f.pos.y + _wingR.y * side,
            f.pos.z + _wingR.z * side,
            -f.fwd.x * 15, -f.fwd.y * 15, -f.fwd.z * 15,
            0.9, 3.2, 0.94, 0.97, 1.0, 0.72, FX_CELL.STREAK,
          );
        }
      }

      // Attack fire: within 700 m and aim error < 6 deg -> burst of 6 bolts over 0.6 s, 1.2 s pause
      const aimCos = f.fwd.x * dirToTgtX + f.fwd.y * dirToTgtY + f.fwd.z * dirToTgtZ;
      if (f.burstLeft > 0) {
        f.burstTick -= dt;
        if (f.burstTick <= 0) {
          f.burstTick = 0.1;
          f.burstLeft--;
          _boltDir.copy(f.fwd);
          spawnBolt(f.pos, _boltDir, 760);
        }
      } else if ((f.state === 'attack' || f.state === 'headon') && dist < 700 && aimCos > AIM_COS && f.burstCD <= 0) {
        f.burstLeft = 6;
        f.burstTick = 0;
        f.burstCD = 1.8; // 0.6 s burst + 1.2 s pause
      }

      // Missiles (wave 2+): every 8 s at most per fighter, at most 3 alive
      if (allowMissiles && f.mslCD <= 0 && dist < 1400 && dist > 260 && aimCos > 0.85) {
        const m = spawnMissile(f.pos, f.fwd, onFirstMissile);
        if (m) {
          f.mslCD = 8.0;
          if (ctx) playSfx(ctx.sfx, 'missile');
        }
      }

      // Instance matrices
      _quat.setFromUnitVectors(_zNeg, f.fwd);
      _m4.compose(f.pos, _quat, _scl);
      bodyMesh.setMatrixAt(fCount, _m4);
      accentMesh.setMatrixAt(fCount, _m4);
      fCount++;
    }
    bodyMesh.count = fCount;
    accentMesh.count = fCount;
    if (fCount > 0) {
      bodyMesh.instanceMatrix.needsUpdate = true;
      accentMesh.instanceMatrix.needsUpdate = true;
    }

    // ---- Update enemy missiles ----
    let mCount = 0;
    let nearestThreat = null;
    let nearestThreatDistSq = Infinity;

    for (let i = 0; i < MAX_MISSILES; i++) {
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
        } else if (playerQuickDodged && dist < 300) {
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
        if (m.lostAge >= 2.0) {
          m.alive = false;
          if (burst) burst.emit(m.pos, 'fire', pc ? 10 : 5, 0.7);
          continue;
        }
      }

      m.vel.copy(m.fwd).multiplyScalar(MISSILE_V);
      m.pos.addScaledVector(m.vel, dt);

      // Smoke trail
      m.smokeAcc += dt * (pc ? 28 : 12);
      while (m.smokeAcc >= 1) {
        m.smokeAcc -= 1;
        trails.spawn(
          m.pos.x, m.pos.y, m.pos.z,
          0, 2, 0,
          1.1, 6.5, 0.92, 0.92, 0.94, 0.65, FX_CELL.SMOKE,
        );
      }

      // Hit player within 12 m
      if (!m.lost && m.pos.distanceToSquared(playerPos) <= 144) {
        m.alive = false;
        if (ctx && ctx.hitPlayer) ctx.hitPlayer(8, m.pos, 'missile');
        if (burst) burst.emit(m.pos, 'fire', pc ? 18 : 8, 1.0);
        continue;
      }

      _quat.setFromUnitVectors(_zNeg, m.fwd);
      _m4.compose(m.pos, _quat, _scl);
      mslMesh.setMatrixAt(mCount++, _m4);
    }
    mslMesh.count = mCount;
    if (mCount > 0) mslMesh.instanceMatrix.needsUpdate = true;

    // Warning tone & edge arrow when a tracking missile is active
    if (nearestThreat) {
      warnTimer -= dt;
      if (warnTimer <= 0) {
        warnTimer = 0.8;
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
      if (b.pos.distanceToSquared(playerPos) <= 100) {
        b.alive = false;
        if (ctx && ctx.hitPlayer) ctx.hitPlayer(3, b.pos, 'bolt');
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
    return nearestThreat != null;
  }

  return {
    group,
    fighters,
    missiles,
    bolts,
    trails,
    calls: 5, // body, accent, missiles, bolts, trails
    tris: 16 * 72 + 12 * 24 + maxBolts * 12,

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
    },
  };
}
