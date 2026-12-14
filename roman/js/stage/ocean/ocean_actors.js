// Layer 3 (actors): facade over carrier, enemy fighters/missiles, FX pools, weapon hit routing,
// target lists, and carrier-space collision. Knows nothing about phases or radio lines; never calls ctx.say.
// Zero per-frame allocations.

import { CONFIG, TIER } from './ocean_config.js';
import {
  VENT,
  HULL_BOXES,
  carrierPose,
  toLocal,
  toWorld,
  dirToLocal,
  dirToWorld,
  insideBarrier,
  rayBarrier,
  louvreK,
  fanOpen,
  carrierPushOut,
  rayBox,
  raySphere,
} from './ocean_math.js';
import { buildCarrier } from './ocean_carrier.js';
import { createOceanFighters } from './ocean_fighters.js';
import { Burst, Plume } from '../stage_fx.js';

/**
 * Create the actors layer for the bright-ocean stage.
 * @param {object} THREE
 * @param {object} [opts] - { pc, phone, carrier, sceneRoot }
 */
export function createOceanActors(THREE, opts = {}) {
  const pc = opts.pc != null ? !!opts.pc : !opts.phone;
  const tierCfg = pc ? TIER.pc : TIER.phone;
  const cCfg = CONFIG.carrier;
  const flCfg = cCfg.flak;
  const emCfg = cCfg.emitters;
  const fnCfg = cCfg.fans;
  const vCfg = cCfg.vent;
  const scCfg = cCfg.scorch;
  const fCfg = CONFIG.fighters;
  const fxCfg = CONFIG.fx;
  const flowCfg = CONFIG.flow;

  const sceneRoot = opts.sceneRoot || null;
  const ownsCarrier = !opts.carrier;
  const carrier = opts.carrier || buildCarrier(THREE, {}, { pc });
  if (ownsCarrier && sceneRoot) sceneRoot.add(carrier.group);

  const fighters = createOceanFighters(THREE, { pc });
  if (sceneRoot) sceneRoot.add(fighters.group);

  const burst = new Burst(THREE, { pc, max: tierCfg.burstMax });
  const plume = new Plume(THREE, {
    pc,
    max: tierCfg.plumeMax,
    color: [fxCfg.plumeColor[0], fxCfg.plumeColor[1], fxCfg.plumeColor[2]],
    rate: tierCfg.plumeRate,
    size: fxCfg.plumeSize,
    spread: fxCfg.plumeSpread,
  });
  if (sceneRoot) sceneRoot.add(burst.mesh, plume.mesh);

  // Carrier pose & sinking state (stable object references)
  const pose = {
    pos: new THREE.Vector3(),
    quat: new THREE.Quaternion(),
    vel: new THREE.Vector3(),
  };
  const sink = { lost: 0, sinceLast: 0, since4: 0 };
  const matCarrier = new THREE.Matrix4();
  const matCarrierInv = new THREE.Matrix4();
  const sclOne = new THREE.Vector3(1, 1, 1);

  // Actor combat state
  const state = {
    barrierUp: true,
    emittersAlive: emCfg.count,
    fansAliveMask: fnCfg.allMask,
    fansDestroyed: 0,
    ventHit: false,
    hitCooldown: 0,
  };

  // Stable reusable target lists
  const foes = [];
  const rinFoes = [];
  const props = [];

  // Scratch vectors
  const _cLocal = new THREE.Vector3();
  const _pushN = { x: 0, y: 0, z: 0 };
  const _pushWorldN = new THREE.Vector3();
  const _rayO = new THREE.Vector3();
  const _rayD = new THREE.Vector3();
  const _tmpA = new THREE.Vector3();
  const _tmpB = new THREE.Vector3();
  const _clipHit = new THREE.Vector3();
  const _tmpN = { x: 0, y: 1, z: 0 };
  const _bestN = { x: 0, y: 1, z: 0 };
  const _flakTarget = new THREE.Vector3();

  function syncPose(t, dt) {
    if (sink.lost > 0) sink.sinceLast += dt;
    if (sink.lost >= cCfg.sink.pitchThreshold) sink.since4 += dt;
    carrierPose(t, sink, pose);

    if (!carrier.isSplit) {
      carrier.group.position.copy(pose.pos);
      carrier.group.quaternion.copy(pose.quat);
    }
    matCarrier.compose(pose.pos, pose.quat, sclOne);
    matCarrierInv.copy(matCarrier).invert();

    const p = carrier.parts;
    for (let i = 0; i < p.emitters.length; i++) toWorld(pose, p.emitters[i].localPos, p.emitters[i].pos);
    for (let i = 0; i < p.fans.length; i++) toWorld(pose, p.fans[i].localPos, p.fans[i].pos);
    for (let i = 0; i < p.flak.length; i++) toWorld(pose, p.flak[i].localPos, p.flak[i].pos);
    toWorld(pose, p.vent.localPos, p.vent.pos);
  }

  function rebuildTargetLists() {
    foes.length = 0;
    rinFoes.length = 0;

    const flist = fighters.fighters;
    for (let i = 0; i < flist.length; i++) {
      const f = flist[i];
      if (!f.alive) continue;
      foes.push(f);
      if (!state.barrierUp) {
        rinFoes.push(f);
      } else {
        toLocal(pose, f.pos, _tmpA);
        if (!insideBarrier(_tmpA)) rinFoes.push(f);
      }
    }

    const p = carrier.parts;
    for (let i = 0; i < p.flak.length; i++) {
      if (p.flak[i].alive) foes.push(p.flak[i]);
    }
    for (let i = 0; i < p.emitters.length; i++) {
      if (p.emitters[i].alive) foes.push(p.emitters[i]);
    }
    for (let i = 0; i < p.fans.length; i++) {
      if (p.fans[i].alive && p.fans[i].open) foes.push(p.fans[i]);
    }
    if (p.vent.open && !state.ventHit) foes.push(p.vent);
  }

  function killEmitter(i, ctx, onEvent) {
    const em = carrier.parts.emitters[i];
    if (!em || !em.alive) return;
    em.hp = 0;
    carrier.setEmitter(i, false);
    state.emittersAlive = Math.max(0, state.emittersAlive - 1);
    if (ctx && ctx.explode) ctx.explode(em.pos, emCfg.explodeSize, emCfg.explodeColor);
    burst.emit(em.pos, 'fire', tierCfg.emitterBurstCount, emCfg.burstScale);
    if (onEvent) onEvent('emitter_down', i);

    if (state.emittersAlive === 0 && state.barrierUp) {
      state.barrierUp = false;
      carrier.barrier.startCollapse();
      if (onEvent) onEvent('barrier_down', i);
    }
  }

  function killFlak(i, ctx) {
    const fl = carrier.parts.flak[i];
    if (!fl || !fl.alive) return;
    fl.hp = 0;
    carrier.setFlakAlive(i, false);
    if (ctx && ctx.explode) ctx.explode(fl.pos, flCfg.explodeSize, flCfg.explodeColor);
    burst.emit(fl.pos, 'fire', tierCfg.flakBurstCount, flCfg.burstScale);
  }

  function killFan(i, ctx, onEvent) {
    const fan = carrier.parts.fans[i];
    if (!fan || !fan.alive) return;
    fan.hp = 0;
    fan.alive = false;
    fan.open = false;
    state.fansAliveMask &= ~(1 << i);
    state.fansDestroyed++;
    sink.lost = state.fansDestroyed;
    sink.sinceLast = 0;
    if (state.fansDestroyed === cCfg.sink.pitchThreshold) sink.since4 = 0;
    carrier.setFanOpen(i, 1);

    if (ctx && ctx.explode) ctx.explode(fan.pos, fnCfg.explodeSize, fnCfg.explodeColor);
    burst.emit(fan.pos, 'fire', tierCfg.fanBurstCount, fnCfg.burstScale);
    if (onEvent) onEvent('fan_down', state.fansDestroyed);
  }

  function triggerVentHit(ctx, onEvent) {
    if (state.ventHit) return;
    state.ventHit = true;
    if (ctx && ctx.explode) ctx.explode(carrier.parts.vent.pos, vCfg.explodeSize, vCfg.explodeColor);
    burst.emit(carrier.parts.vent.pos, 'fire', tierCfg.ventHitBurstCount, vCfg.burstScale);
    if (onEvent) onEvent('vent_hit', 0);
  }

  function beamClip(P, D, L) {
    if (!state.barrierUp) return L;
    toLocal(pose, P, _rayO);
    dirToLocal(pose, D, _rayD);
    const t = rayBarrier(_rayO, _rayD, L);
    if (t < L) {
      _clipHit.set(_rayO.x + _rayD.x * t, _rayO.y + _rayD.y * t, _rayO.z + _rayD.z * t);
      carrier.barrier.addRipple(_clipHit);
    }
    return t;
  }

  function kill(t, ctx, onEvent) {
    if (!t || !t.alive) return;
    if (t.kind === 'fighter') {
      t.alive = false;
      t.hp = 0;
      if (ctx && ctx.explode) ctx.explode(t.pos, fCfg.fighterExplodeSize, fCfg.fighterExplodeColor);
      burst.emit(t.pos, 'fire', tierCfg.fighterKillBurstCount, fCfg.fighterBurstScale);
      if (onEvent) onEvent('fighter_down', t.waveId);
    } else if (t.kind === 'emitter') {
      killEmitter(t.id, ctx, onEvent);
    } else if (t.kind === 'flak') {
      killFlak(t.id, ctx);
    } else if (t.kind === 'fan') {
      if (t.open) killFan(t.id, ctx, onEvent);
    } else if (t.kind === 'vent') {
      burst.emit(t.pos, 'fire', tierCfg.hullSparkCount, vCfg.missileSparkScale);
    }
  }

  function beam(P, D, L, R = flowCfg.defaultBeamR, thin = true, lastDt = flowCfg.defaultDt, ctx = null, onEvent = null) {
    if (L <= 0) return 0;
    const dmg = thin ? flowCfg.thinDps * Math.max(flowCfg.defaultDt, lastDt) : flowCfg.thickDmg;
    let kills = 0;

    if (!carrier.isSplit) {
      toLocal(pose, P, _rayO);
      dirToLocal(pose, D, _rayD);
      const ox = _rayO.x, oy = _rayO.y, oz = _rayO.z;
      const dx = _rayD.x, dy = _rayD.y, dz = _rayD.z;

      let bestT = Infinity;
      let bestKind = '';
      let bestIdx = -1;
      const p = carrier.parts;

      if (p.vent.open && !state.ventHit) {
        const tv = rayBox(
          ox, oy, oz, dx, dy, dz, L,
          VENT.x - VENT.w * 0.5, VENT.y + vCfg.hitYMinOff, VENT.z - VENT.l * 0.5,
          VENT.x + VENT.w * 0.5, VENT.y + vCfg.hitYMaxOff, VENT.z + VENT.l * 0.5,
          _tmpN,
        );
        if (tv < bestT) {
          bestT = tv;
          bestKind = 'vent';
          _bestN.x = _tmpN.x; _bestN.y = _tmpN.y; _bestN.z = _tmpN.z;
        }
      }

      for (let i = 0; i < p.fans.length; i++) {
        const f = p.fans[i];
        if (!f.alive || !f.open) continue;
        const tf = raySphere(ox, oy, oz, dx, dy, dz, L, f.localPos.x, f.localPos.y, f.localPos.z, f.r + R);
        if (tf < bestT) { bestT = tf; bestKind = 'fan'; bestIdx = i; }
      }

      for (let i = 0; i < p.emitters.length; i++) {
        const e = p.emitters[i];
        if (!e.alive) continue;
        const te = raySphere(ox, oy, oz, dx, dy, dz, L, e.localPos.x, e.localPos.y, e.localPos.z, e.r + R);
        if (te < bestT) { bestT = te; bestKind = 'emitter'; bestIdx = i; }
      }

      for (let i = 0; i < p.flak.length; i++) {
        const fl = p.flak[i];
        if (!fl.alive) continue;
        const tfl = raySphere(ox, oy, oz, dx, dy, dz, L, fl.localPos.x, fl.localPos.y, fl.localPos.z, fl.r + R);
        if (tfl < bestT) { bestT = tfl; bestKind = 'flak'; bestIdx = i; }
      }

      for (let k = 0; k < HULL_BOXES.length; k++) {
        const b = HULL_BOXES[k];
        const th = rayBox(ox, oy, oz, dx, dy, dz, L, b[0], b[1], b[2], b[3], b[4], b[5], _tmpN);
        if (th < bestT) {
          bestT = th;
          bestKind = 'hull';
          _bestN.x = _tmpN.x; _bestN.y = _tmpN.y; _bestN.z = _tmpN.z;
        }
      }

      if (bestT < Infinity) {
        if (bestKind === 'vent') {
          if (!thin) {
            triggerVentHit(ctx, onEvent);
            return 1;
          }
          burst.emit(p.vent.pos, 'fire', tierCfg.ventSparkCount, vCfg.thinSparkScale);
          return 0;
        }
        if (bestKind === 'fan') {
          const f = p.fans[bestIdx];
          f.hp -= dmg;
          if (f.hp <= 0) { killFan(bestIdx, ctx, onEvent); kills++; }
          return kills;
        }
        if (bestKind === 'emitter') {
          const e = p.emitters[bestIdx];
          e.hp -= dmg;
          if (e.hp <= 0) { killEmitter(bestIdx, ctx, onEvent); kills++; }
          return kills;
        }
        if (bestKind === 'flak') {
          const fl = p.flak[bestIdx];
          fl.hp -= dmg;
          if (fl.hp <= 0) { killFlak(bestIdx, ctx); kills++; }
          return kills;
        }
        if (bestKind === 'hull') {
          _tmpA.set(ox + dx * bestT, oy + dy * bestT, oz + dz * bestT);
          toWorld(pose, _tmpA, _tmpB);
          burst.emit(_tmpB, 'fire', tierCfg.hullSparkCount, scCfg.hullSparkScale);
          if (!thin) {
            carrier.addScorch(_tmpA, _bestN);
            if (onEvent) onEvent('armor_hold', 0);
          }
          return 0;
        }
      }
    }

    const flist = fighters.fighters;
    for (let i = 0; i < flist.length; i++) {
      const f = flist[i];
      if (!f.alive) continue;
      const tf = raySphere(P.x, P.y, P.z, D.x, D.y, D.z, L, f.pos.x, f.pos.y, f.pos.z, f.r + R);
      if (tf < Infinity) {
        f.hp -= dmg;
        if (f.hp <= 0) { kill(f, ctx, onEvent); kills++; }
      }
    }
    return kills;
  }

  function resolveCarrierCollision(pLocal, player, dt, ctx) {
    if (state.hitCooldown > 0) state.hitCooldown -= dt;
    if (carrier.isSplit) return false;

    toLocal(pose, pLocal, _cLocal);
    let hitCarrier = false;
    for (let iter = 0; iter < flowCfg.carrierPushIters; iter++) {
      const depth = carrierPushOut(_cLocal, flowCfg.playerR, _pushN);
      if (depth <= 0) break;
      hitCarrier = true;
      _cLocal.x += _pushN.x * depth;
      _cLocal.y += _pushN.y * depth;
      _cLocal.z += _pushN.z * depth;
    }
    if (hitCarrier) {
      dirToWorld(pose, _pushN, _pushWorldN);
      if (ctx && ctx.push) {
        ctx.push(
          _pushWorldN.x * flowCfg.carrierPushAccel,
          _pushWorldN.y * flowCfg.carrierPushAccel,
          _pushWorldN.z * flowCfg.carrierPushAccel,
        );
      }
      if (player && (player.vel || player.velocity)) {
        const pv = player.vel || player.velocity;
        const relDot = (pv.x - pose.vel.x) * _pushWorldN.x +
                       (pv.y - pose.vel.y) * _pushWorldN.y +
                       (pv.z - pose.vel.z) * _pushWorldN.z;
        if (relDot < 0) {
          pv.x -= _pushWorldN.x * relDot;
          pv.y -= _pushWorldN.y * relDot;
          pv.z -= _pushWorldN.z * relDot;
        }
      }
      if (state.hitCooldown <= 0) {
        state.hitCooldown = flowCfg.hitCooldown;
        if (ctx && ctx.hitPlayer) ctx.hitPlayer(flowCfg.carrierContactDmg, pLocal, 'carrier');
      }
    }
    return hitCarrier;
  }

  const flakRangeSq = flCfg.fireRange * flCfg.fireRange;
  const flakShakeSq = flCfg.shakeDist * flCfg.shakeDist;
  function updateFlak(dt, pLocal, ctx) {
    const flaks = carrier.parts.flak;
    for (let i = 0; i < flaks.length; i++) {
      const fl = flaks[i];
      if (!fl.alive) continue;
      fl.fireCD -= dt;
      if (fl.fireCD <= 0) {
        const dSq = fl.pos.distanceToSquared(pLocal);
        if (dSq < flakRangeSq) {
          fl.fireCD = flCfg.fireCD;
          _flakTarget.set(
            pLocal.x + (((i * flCfg.puffModX) % flCfg.puffSpanX) - flCfg.puffOffX),
            pLocal.y + (((i * flCfg.puffModY) % flCfg.puffSpanY) - flCfg.puffOffY),
            pLocal.z + (((i * flCfg.puffModZ) % flCfg.puffSpanZ) - flCfg.puffOffZ),
          );
          burst.emit(_flakTarget, 'soot', tierCfg.flakPuffCount, flCfg.puffScale);
          if (_flakTarget.distanceToSquared(pLocal) <= flakShakeSq && ctx && ctx.shake) {
            ctx.shake(flCfg.shakeAmp);
          }
        }
      }
    }
  }

  function updateLouvres(t, dt, pLocal, pFwd, onSeeOpen) {
    const fans = carrier.parts.fans;
    const distSqMax = flowCfg.phase3.louvreOpenDist * flowCfg.phase3.louvreOpenDist;
    let nearestOpenIdx = -1;
    let nearestOpenDistSq = Infinity;

    for (let i = 0; i < fans.length; i++) {
      const f = fans[i];
      if (!f.alive) {
        plume.update(dt * fxCfg.fanPlumeDtScale, f.pos, pose.vel);
        continue;
      }
      const k = louvreK(i, t);
      f.open = fanOpen(i, t);
      carrier.setFanOpen(i, k);

      if (f.open) {
        const dSq = f.pos.distanceToSquared(pLocal);
        if (dSq < nearestOpenDistSq) {
          nearestOpenDistSq = dSq;
          nearestOpenIdx = i;
        }
        if (onSeeOpen && dSq <= distSqMax) {
          _tmpA.subVectors(f.pos, pLocal).normalize();
          if (_tmpA.dot(pFwd) > flowCfg.phase3.louvreOpenDot) {
            onSeeOpen(i);
          }
        }
      }
    }
    return nearestOpenIdx;
  }

  function resetAll() {
    state.barrierUp = true;
    state.emittersAlive = emCfg.count;
    state.fansAliveMask = fnCfg.allMask;
    state.fansDestroyed = 0;
    state.ventHit = false;
    sink.lost = 0;
    sink.sinceLast = 0;
    sink.since4 = 0;

    carrier.resetPieces();
    carrier.barrier.reset();
    carrier.setVentOpen(0);
    carrier.setScanFlash(false, 0);
    for (let i = 0; i < emCfg.count; i++) {
      carrier.parts.emitters[i].hp = emCfg.hp;
      carrier.setEmitter(i, true);
    }
    for (let i = 0; i < fnCfg.count; i++) {
      carrier.parts.fans[i].hp = fnCfg.hp;
      carrier.parts.fans[i].alive = true;
      carrier.parts.fans[i].open = false;
      carrier.setFanOpen(i, 0);
    }
    for (let i = 0; i < flCfg.count; i++) {
      carrier.parts.flak[i].hp = flCfg.hp;
      carrier.setFlakAlive(i, true);
    }
    fighters.clear();
  }

  function configureForPhase(target) {
    fighters.clear();
    carrier.resetPieces();
    carrier.setScanFlash(false, 0);

    if (target <= 2) {
      state.barrierUp = true;
      state.emittersAlive = emCfg.count;
      carrier.barrier.reset();
      for (let i = 0; i < emCfg.count; i++) {
        carrier.parts.emitters[i].hp = emCfg.hp;
        carrier.setEmitter(i, true);
      }
      state.fansAliveMask = fnCfg.allMask;
      state.fansDestroyed = 0;
      sink.lost = 0;
      sink.sinceLast = 0;
      sink.since4 = 0;
      state.ventHit = false;
      carrier.setVentOpen(0);
      for (let i = 0; i < fnCfg.count; i++) {
        carrier.parts.fans[i].alive = true;
        carrier.parts.fans[i].hp = fnCfg.hp;
        carrier.setFanOpen(i, 0);
      }
    } else {
      state.barrierUp = false;
      state.emittersAlive = 0;
      carrier.barrier.setDown(true);
      for (let i = 0; i < emCfg.count; i++) carrier.setEmitter(i, false);
    }

    if (target === 3) {
      state.fansAliveMask = fnCfg.allMask;
      state.fansDestroyed = 0;
      sink.lost = 0;
      sink.sinceLast = 0;
      sink.since4 = 0;
      state.ventHit = false;
      carrier.setVentOpen(0);
      for (let i = 0; i < fnCfg.count; i++) {
        carrier.parts.fans[i].alive = true;
        carrier.parts.fans[i].hp = fnCfg.hp;
      }
    } else if (target === 4 || target === 5) {
      const p3 = flowCfg.phase3;
      state.fansDestroyed = p3.fansToOpenVent;
      state.fansAliveMask = p3.jump4AliveMask;
      if (target === 4) {
        for (let i = 0; i < p3.fansToOpenVent; i++) carrier.parts.fans[i].alive = false;
      }
      sink.lost = p3.fansToOpenVent;
      sink.sinceLast = p3.jump4SinkElapsed;
      sink.since4 = p3.jump4SinkElapsed;
      state.ventHit = target === 5;
      carrier.setVentOpen(1);
    }
  }

  return {
    carrier,
    fighters,
    burst,
    plume,
    pose,
    sink,
    state,
    foes,
    rinFoes,
    props,

    syncPose,
    rebuildTargetLists,
    beamClip,
    beam,
    kill,
    resolveCarrierCollision,
    updateFlak,
    updateLouvres,
    resetAll,
    configureForPhase,

    launchWave(count, waveId) {
      return fighters.launchWave(count, waveId, pose, carrier.parts.hangars);
    },

    aliveFighters(waveId) {
      return fighters.aliveCount(waveId);
    },

    firstAliveEmitterPos() {
      const em = carrier.parts.emitters;
      for (let i = 0; i < em.length; i++) {
        if (em[i].alive) return em[i].pos;
      }
      return null;
    },

    isPlayerInsideBarrier(pLocal) {
      toLocal(pose, pLocal, _cLocal);
      return insideBarrier(_cLocal);
    },

    updateFighters(dt, fighterState) {
      return fighters.update(dt, fighterState);
    },

    updateVisuals(dt, t, camPos) {
      carrier.update(dt, t, camPos);
      burst.update(dt);
      plume.update(dt, null, null);
    },

    setParticleScale(factor) {
      burst.setScale(factor);
      plume.setScale(factor);
      fighters.setParticleScale(factor);
    },

    particleCount() {
      return burst.alive + plume.alive + fighters.particleCount();
    },

    dispose() {
      if (sceneRoot) {
        sceneRoot.remove(fighters.group, burst.mesh, plume.mesh);
        if (ownsCarrier) sceneRoot.remove(carrier.group);
      }
      fighters.dispose();
      burst.dispose();
      plume.dispose();
      if (ownsCarrier) carrier.dispose();
    },
  };
}
