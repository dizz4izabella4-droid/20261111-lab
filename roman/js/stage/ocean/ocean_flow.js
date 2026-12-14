// Layer 4 (flow): mission phase machine (0..5), all 21 radio triggers, wave pacing,
// wingman hold goals, HUD markers & louvre bar, altitude floor warning, and mission end.
// Creates no meshes or materials; holds no magic numbers (reads CONFIG); works with fake actors & cine.

import { CONFIG } from './ocean_config.js';
import { SOFT, FANS, CLIMB_KM, floorPush, toWorld, louvreBar } from './ocean_math.js';

function setMarkerSafe(marker, pos, label) {
  if (!marker) return;
  if (typeof marker === 'function') marker(pos, label);
  else if (typeof marker.set === 'function') marker.set(pos, label);
}

function clearMarkerSafe(marker) {
  if (marker && typeof marker.clear === 'function') marker.clear();
}

function setBarSafe(bar, v, label) {
  if (bar && typeof bar.set === 'function') bar.set(v, label);
}

function clearBarSafe(bar) {
  if (bar && typeof bar.clear === 'function') bar.clear();
}

/**
 * Create the mission flow state machine for the bright-ocean stage.
 * @param {object} ctx - StageHost ctx
 * @param {object} deps - { actors, cine }
 */
export function createOceanFlow(ctx, deps) {
  const { actors, cine } = deps;
  const fCfg = CONFIG.flow;
  const p0 = fCfg.phase0;
  const p1 = fCfg.phase1;
  const p2 = fCfg.phase2;
  const p3 = fCfg.phase3;
  const p5 = fCfg.phase5;

  let phase = 0;
  let phaseT = 0;
  let phaseIdleT = 0;
  const idleHintSaid = new Uint8Array(fCfg.phaseCount);
  let finished = false;
  let finishSaid = false;

  // One-shot radio flags
  let saidStart = false;
  let saidScan = false;
  let saidLowAlt = false;
  let saidDogfight = false;
  let saidMissileFirst = false;
  let saidSunBreak = false;
  let saidRinBarrier = false;
  let saidMioBarrier = false;
  let saidHaruInside = false;
  let saidBarrierDown = false;
  let saidLouvreRhythm = false;
  let saidLouvreOpen = false;
  let saidVentOpen = false;
  let saidArmorHold = false;
  let saidVentHit = false;
  let saidClimb = false;

  // Wave & wingman tracking
  let waveLaunched = 0;
  let waveTimer = 0;
  const waveCleared = [false, false, false, false];
  let haruInside = false;
  let haruSweepZ = p2.haruSweepStart;
  let haruSweepDir = 1;

  // Preallocated scratch vectors (zero per-frame allocation)
  const _haruLocal = { x: 0, y: 0, z: 0 };
  const _haruGoal = ctx && ctx.THREE ? new ctx.THREE.Vector3() : { x: 0, y: 0, z: 0, clone() { return { ...this }; } };
  const _haruLook = ctx && ctx.THREE ? new ctx.THREE.Vector3() : { x: 0, y: 0, z: 0, clone() { return { ...this }; } };
  const _climbMarker = ctx && ctx.THREE ? new ctx.THREE.Vector3() : { x: 0, y: 0, z: 0, clone() { return { ...this }; } };

  function say(trigger) {
    if (ctx && typeof ctx.say === 'function') ctx.say(trigger);
  }

  function enterPhase1() {
    phase = 1;
    phaseT = 0;
    phaseIdleT = 0;
    cine.play('scanStop');
    waveLaunched = 1;
    waveTimer = 0;
    waveCleared[1] = false;
    waveCleared[2] = false;
    waveCleared[3] = false;
    actors.launchWave(p1.wave1Size, 1);
    if (!saidDogfight) {
      saidDogfight = true;
      say('dogfight');
    }
  }

  function enterPhase2() {
    phase = 2;
    phaseT = 0;
    phaseIdleT = 0;
    haruInside = false;
    cine.play('rinBarrier', {
      pose: actors.pose,
      beamClip: (P, D, L) => actors.beamClip(P, D, L),
      wingShot: ctx && ctx.wingShot ? (i, from, to) => ctx.wingShot(i, from, to) : null,
    });
    if (!saidRinBarrier) {
      saidRinBarrier = true;
      say('rin_barrier');
    }
  }

  function enterPhase3() {
    phase = 3;
    phaseT = 0;
    phaseIdleT = 0;
    actors.launchWave(p3.relaunchCount, p3.relaunchWaveId);
    if (!saidLouvreRhythm) {
      saidLouvreRhythm = true;
      say('louvre_rhythm');
    }
  }

  function enterPhase4() {
    phase = 4;
    phaseT = 0;
    phaseIdleT = 0;
    clearBarSafe(ctx.bar);
    cine.play('ventOpen');
    if (!saidVentOpen) {
      saidVentOpen = true;
      say('vent_open');
    }
    setMarkerSafe(ctx.marker, actors.carrier.parts.vent.pos, 'VENT');
  }

  function enterPhase5() {
    phase = 5;
    phaseT = 0;
    phaseIdleT = 0;
    clearMarkerSafe(ctx.marker);
    clearBarSafe(ctx.bar);
    if (ctx.holdWing) {
      ctx.holdWing(0, null);
      ctx.holdWing(1, null);
    }
    cine.play('fall');
  }

  function onActorEvent(type, payload) {
    if (type === 'fighter_down') {
      phaseIdleT = 0;
    } else if (type === 'emitter_down') {
      phaseIdleT = 0;
      say('emitter_down');
    } else if (type === 'barrier_down') {
      if (!saidBarrierDown) {
        saidBarrierDown = true;
        say('barrier_down');
      }
      if (phase === 2) enterPhase3();
    } else if (type === 'fan_down') {
      phaseIdleT = 0;
      if (payload === 1 || payload === p3.fansToOpenVent) {
        say('fan_down');
      }
      if (payload >= p3.fansToOpenVent && phase === 3) {
        enterPhase4();
      }
    } else if (type === 'vent_hit') {
      phaseIdleT = 0;
      if (!saidVentHit) {
        saidVentHit = true;
        say('vent_hit');
      }
      enterPhase5();
    } else if (type === 'armor_hold') {
      if (!saidArmorHold) {
        saidArmorHold = true;
        say('armor_hold');
      }
    } else if (type === 'sun_break') {
      if (!saidSunBreak) {
        saidSunBreak = true;
        say('sun_break');
      }
    } else if (type === 'missile_first') {
      if (!saidMissileFirst) {
        saidMissileFirst = true;
        say('missile_first');
      }
    }
  }

  function start() {
    phase = 0;
    phaseT = 0;
    phaseIdleT = 0;
    idleHintSaid.fill(0);
    finished = false;
    finishSaid = false;
    waveLaunched = 0;
    waveTimer = 0;
    waveCleared[1] = false;
    waveCleared[2] = false;
    waveCleared[3] = false;
    haruInside = false;

    actors.resetAll();
    cine.reset();
    actors.syncPose(0, 0);
    actors.rebuildTargetLists();

    if (!saidStart) {
      saidStart = true;
      say('start');
    }

    if (ctx.dev && ctx.dev.phase != null && ctx.dev.phase > 0) {
      jump(ctx.dev.phase);
    }
  }

  function jump(n) {
    const target = Math.max(0, Math.min(fCfg.maxPhase, n | 0));
    phase = target;
    phaseT = 0;
    phaseIdleT = 0;
    idleHintSaid.fill(0);
    clearMarkerSafe(ctx.marker);
    clearBarSafe(ctx.bar);

    cine.reset();
    actors.configureForPhase(target);

    if (target <= 3) {
      cine.setVentImmediate(0);
    } else {
      cine.setVentImmediate(1);
    }

    if (target === 1) {
      enterPhase1();
    } else if (target === 2) {
      enterPhase2();
    } else if (target === 3) {
      enterPhase3();
    } else if (target === 4) {
      enterPhase4();
    } else if (target === 5) {
      enterPhase5();
    }

    actors.syncPose(0, 0);
    actors.rebuildTargetLists();
  }

  function checkFloorPush(pLocal) {
    if (pLocal.y < SOFT) {
      const a = floorPush(pLocal.y);
      if (a > 0 && ctx.push) ctx.push(0, a, 0);
      if (!saidLowAlt) {
        saidLowAlt = true;
        say('low_alt');
      }
    }
  }

  function update(dt, t, pLocal, pFwd, camY) {
    if (finished) return 'done';

    phaseT += dt;
    phaseIdleT += dt;

    // Idle hint (once per phase after 40 s with no progress)
    if (phaseIdleT >= fCfg.idleHintSec && !idleHintSaid[phase] && phase < fCfg.maxPhase) {
      idleHintSaid[phase] = 1;
      say('idle_hint');
    }

    if (phase === 0) {
      const dx = pLocal.x - actors.pose.pos.x;
      const dy = pLocal.y - actors.pose.pos.y;
      const dz = pLocal.z - actors.pose.pos.z;
      const dist = Math.hypot(dx, dy, dz);
      if (!saidScan && (phaseT >= p0.scanTime || dist <= p0.scanDist)) {
        saidScan = true;
        say('mio_scan');
        cine.play('scan');
      }
      cine.update(dt, { t, phaseT, pose: actors.pose, ctx });
      if (dist <= p0.engageDist) {
        enterPhase1();
      }
    } else if (phase === 1) {
      waveTimer += dt;
      for (let w = 1; w <= waveLaunched; w++) {
        if (!waveCleared[w] && actors.aliveFighters(w) === 0) {
          waveCleared[w] = true;
          phaseIdleT = 0;
          say('wave_clear');
        }
      }
      if (waveLaunched < p1.totalWaves) {
        const curAlive = actors.aliveFighters(waveLaunched);
        if (curAlive <= p1.nextWaveAlive || waveTimer >= p1.nextWaveSec) {
          waveLaunched++;
          waveTimer = 0;
          actors.launchWave(p1.waveNextSize, waveLaunched);
        }
      } else if (waveCleared[1] && waveCleared[2] && waveCleared[3]) {
        enterPhase2();
      }
    } else if (phase === 2) {
      if (!saidMioBarrier && phaseT >= p2.mioDelay) {
        saidMioBarrier = true;
        say('mio_barrier');
      }
      if (saidMioBarrier) {
        const emPos = actors.firstAliveEmitterPos();
        if (emPos) setMarkerSafe(ctx.marker, emPos, 'EMITTER');
      }
      if (actors.isPlayerInsideBarrier(pLocal) && !haruInside) {
        haruInside = true;
        if (!saidHaruInside) {
          saidHaruInside = true;
          say('haru_inside');
        }
      }
      if (haruInside && ctx.holdWing) {
        haruSweepZ += haruSweepDir * p2.haruSweepSpeed * dt;
        if (haruSweepZ > p2.haruSweepLimit) { haruSweepZ = p2.haruSweepLimit; haruSweepDir = -1; }
        else if (haruSweepZ < -p2.haruSweepLimit) { haruSweepZ = -p2.haruSweepLimit; haruSweepDir = 1; }
        _haruLocal.x = 0; _haruLocal.y = p2.haruLocalY; _haruLocal.z = haruSweepZ;
        toWorld(actors.pose, _haruLocal, _haruGoal);
        _haruLocal.x = 0; _haruLocal.y = p2.haruLocalY; _haruLocal.z = haruSweepZ + haruSweepDir * p2.haruLookAhead;
        toWorld(actors.pose, _haruLocal, _haruLook);
        ctx.holdWing(0, _haruGoal, _haruLook, 'carrier');
      }
      actors.updateFlak(dt, pLocal, ctx);
    } else if (phase === 3) {
      const nearestOpenIdx = actors.updateLouvres(t, dt, pLocal, pFwd, () => {
        if (!saidLouvreOpen) {
          saidLouvreOpen = true;
          say('louvre_open');
        }
      });
      setBarSafe(ctx.bar, louvreBar(t, actors.state.fansAliveMask), 'LOUVRE');

      if (ctx.holdWing) {
        const idx = nearestOpenIdx >= 0 ? nearestOpenIdx : 0;
        const fd = FANS[idx];
        _haruLocal.x = fd.x; _haruLocal.y = p3.haruBellyY; _haruLocal.z = fd.z;
        toWorld(actors.pose, _haruLocal, _haruGoal);
        _haruLocal.x = fd.x; _haruLocal.y = p3.haruFanLookY; _haruLocal.z = fd.z;
        toWorld(actors.pose, _haruLocal, _haruLook);
        ctx.holdWing(0, _haruGoal, _haruLook, 'carrier');
      }
    } else if (phase === 4) {
      cine.update(dt, { t, phaseT, pose: actors.pose, ctx });
      setMarkerSafe(ctx.marker, actors.carrier.parts.vent.pos, 'VENT');
      if (ctx.holdWing) ctx.holdWing(0, null);
    } else if (phase === 5) {
      cine.update(dt, { t, phaseT, pose: actors.pose, ctx });

      if (cine.fallT >= p5.climbOrderSec) {
        if (!saidClimb) {
          saidClimb = true;
          say('climb');
        }
        _climbMarker.x = pLocal.x;
        _climbMarker.y = CLIMB_KM * 1000 + p5.climbMarkerExtraY;
        _climbMarker.z = pLocal.z;
        setMarkerSafe(ctx.marker, _climbMarker, 'CLIMB');
        if (pFwd.y > p5.climbFwdDot && ctx.push) {
          ctx.push(0, p5.climbPushAccel, 0);
        }
      }

      const altM = Math.max(camY, pLocal.y);
      if (altM >= CLIMB_KM * 1000) {
        if (!finishSaid) {
          finishSaid = true;
          say('finish');
        }
        const talking = ctx.talking ? ctx.talking() : false;
        if (!talking) {
          finished = true;
          if (ctx.end) ctx.end('clear');
          return 'done';
        }
      }
    }

    // Wingmen back in formation when not explicitly held
    if (phase !== 2 && phase !== 3 && ctx.holdWing) {
      ctx.holdWing(0, null);
    }

    return 'run';
  }

  return {
    start,
    jump,
    checkFloorPush,
    update,
    onActorEvent,

    get phase() { return phase; },
    get finished() { return finished; },
    get allowMissiles() { return (phase === 1 && waveLaunched >= 2) || phase === 3; },

    dispose() {
      clearMarkerSafe(ctx.marker);
      clearBarSafe(ctx.bar);
    },
  };
}
