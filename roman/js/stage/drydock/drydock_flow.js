// drydock_flow.js — Phase 0-6 state machine, wingmen holds, markers, bars,
// 21 radio trigger keys, 40s idle_hint, and dev jump(n).
// Layer 5 (flow): imports drydock_config.js and ../stage_outline.js. Never creates meshes/materials directly.

import { CONFIG } from './drydock_config.js';
import { Outline } from '../stage_outline.js';

function distToHull(p) {
  const hb = CONFIG.flow.hullBounds;
  const dx = p.x < hb.xMin ? hb.xMin - p.x : (p.x > hb.xMax ? p.x - hb.xMax : 0);
  const dy = p.y < hb.yMin ? hb.yMin - p.y : (p.y > hb.yMax ? p.y - hb.yMax : 0);
  const dz = p.z < hb.zMin ? hb.zMin - p.z : (p.z > hb.zMax ? p.z - hb.zMax : 0);
  return Math.hypot(dx, dy, dz);
}

function isInsideHull(p) {
  return p.x >= CONFIG.ship.sternX && p.x <= CONFIG.ship.bowX &&
    Math.abs(p.y) <= 90 && Math.abs(p.z) <= 75;
}

export function createFlow(THREE, ctx, { world, arms, workers, defense, cine }) {
  const C = CONFIG;
  const outline = new Outline(THREE, { width: 0.6, color: C.colors.outlineCyan });
  const pingTargets = [arms.armsGroup, world.bridgeTowerMesh];

  let phase = 0;
  let done = false;
  let phaseT = 0;
  let idleT = 0;
  let idleHintedThisPhase = false;

  // Sub-state flags
  let mioScanned = false;
  let wave2Spawned = false;
  let rinSnipeCd = 2.0;
  let haruShotCd = 0.8;
  let spineEntered = false;
  let spineMidSaid = false;
  let shutterClosedSaid = false;

  const tmpV0 = new THREE.Vector3();
  const tmpV1 = new THREE.Vector3();
  const originV = new THREE.Vector3(0, 0, 0);
  const bowMarkerV = new THREE.Vector3(...C.flow.bowMarkerPos);
  const exitMarkerV = new THREE.Vector3(...C.flow.exitMarkerPos);
  const nodeMarkerV = new THREE.Vector3(...C.ship.hijackNode.pos);
  const craneSternV = new THREE.Vector3(...C.flow.craneSternPos);
  const craneBowV = new THREE.Vector3(...C.flow.craneBowPos);
  const haruBowWaitV = new THREE.Vector3(...C.flow.haruBowWaitPos);

  const resetProgressTimer = () => {
    idleT = 0;
  };

  const enterPhase = (nextPhase, isJump = false) => {
    phase = nextPhase;
    phaseT = 0;
    idleT = 0;
    idleHintedThisPhase = false;

    if (phase === 0) {
      mioScanned = false;
      ctx.marker.clear();
      ctx.bar.clear();
      ctx.holdWing(0, null);
      ctx.holdWing(1, null);
      if (!isJump) ctx.say('start');
    } else if (phase === 1) {
      wave2Spawned = false;
      defense.spawnSwarm('p1_w1', C.hostiles.swarmPhase1Wave1, C.hostiles.swarmWave1Center, 65);
      ctx.holdWing(1, craneSternV, arms.arms[0].midPos);
      ctx.marker.set(arms.arms[0].midPos, 'ARM A');
      ctx.bar.clear();
      ctx.say('dock_enter');
      ctx.say('swarm');
    } else if (phase === 2) {
      arms.activateArm('A');
      arms.activateArm('B');
      defense.spawnSwarm('p2', C.hostiles.swarmPhase2Count, C.hostiles.swarmPhase2Center, 60);
      rinSnipeCd = 2.5;
      ctx.holdWing(1, craneSternV, arms.arms[0].midPos);
      ctx.say('arms_moving');
    } else if (phase === 3) {
      arms.activateArm('C');
      arms.activateArm('D');
      defense.setTurretsAwake(true);
      defense.spawnSwarm('p3', C.hostiles.swarmPhase3Count, C.hostiles.swarmPhase3Center, 60);
      rinSnipeCd = 2.5;
      ctx.holdWing(1, craneBowV, arms.arms[2].midPos);
      ctx.say('turrets_wake');
      ctx.say('haru_draw');
    } else if (phase === 4) {
      spineEntered = false;
      spineMidSaid = false;
      ctx.holdWing(0, haruBowWaitV, bowMarkerV);
      ctx.holdWing(1, null);
      ctx.marker.set(bowMarkerV, 'BOW OPENING');
      ctx.bar.clear();
      ctx.say('arms_all');
      ctx.say('bow_open');
    } else if (phase === 5) {
      shutterClosedSaid = false;
      defense.setFlakActive(false);
      defense.setShutterActive(true);
      defense.spawnSwarm('phase5', C.hostiles.swarmPhase5Count, C.hostiles.swarmPhase5Center, 55);
      ctx.marker.set(nodeMarkerV, 'HIJACK NODE');
      ctx.say('room_seen');
      ctx.say('shutter_timing');
    } else if (phase === 6) {
      defense.setFlakActive(false);
      defense.setShutterActive(false);
      workers.setWeldingScale(0.15);
      cine.play('lights_out');
      cine.play('exit_blowout');
      ctx.marker.set(exitMarkerV, 'EXIT');
      ctx.bar.clear();
      ctx.say('lights_out');
    }
  };

  const start = () => {
    enterPhase(0, false);
  };

  const jump = (n) => {
    const targetPhase = Math.max(0, Math.min(6, n | 0));
    const j = C.jump[targetPhase];
    done = false;
    cine.reset();
    if (targetPhase < 6) world.restoreExitPanel();
    arms.resetForPhase(targetPhase);
    workers.resetForPhase(targetPhase);
    defense.resetForPhase(targetPhase);

    if (ctx.player && ctx.player.pos && j) {
      ctx.player.pos.set(j.pos[0], j.pos[1], j.pos[2]).add(ctx.base);
      if (ctx.player.vel) ctx.player.vel.set(0, 0, 0);
      if (typeof ctx.player.yaw === 'number') ctx.player.yaw = j.yaw;
    }
    enterPhase(targetPhase, true);
    if (targetPhase === 0) ctx.say('start');
  };

  const getNearestUnlockedArm = (pair, fromPos) => {
    let best = null;
    let bestD2 = Infinity;
    for (let i = 0; i < arms.arms.length; i++) {
      const a = arms.arms[i];
      if (a.pair !== pair || a.locked) continue;
      const d2 = fromPos ? a.midPos.distanceToSquared(fromPos) : 0;
      if (d2 < bestD2) { bestD2 = d2; best = a; }
    }
    return best;
  };

  const runRinSnipe = (dt, pair, cranePos) => {
    rinSnipeCd -= dt;
    if (rinSnipeCd > 0) return;
    const arm = getNearestUnlockedArm(pair, cranePos);
    if (!arm) return;
    if (arm.midPos.distanceTo(cranePos) > C.flow.rinSnipeMaxRange) return;
    const w = workers.getFirstAliveOnArm(arm.index);
    if (w) {
      rinSnipeCd = C.flow.rinSnipeInterval;
      if (ctx.rinSnipe(w)) {
        resetProgressTimer();
        ctx.say('rin_snipe');
      }
    }
  };

  const update = (dt, playerLocal) => {
    if (done) return 'done';
    phaseT += dt;
    idleT += dt;
    outline.update(dt);

    if (!idleHintedThisPhase && idleT >= C.flow.idleHintSec) {
      idleHintedThisPhase = true;
      ctx.say('idle_hint');
    }

    // Check arm events (lock / shield block)
    for (let i = 0; i < arms.arms.length; i++) {
      const a = arms.arms[i];
      if (a.justLocked) {
        resetProgressTimer();
        cine.play('arm_lock', a);
        ctx.say('arm_locked');
      }
      if (a.justShieldBlocked) {
        ctx.say('shield_on');
      }
    }

    if (phase === 0) {
      if (!mioScanned && phaseT >= C.flow.mioScanDelay) {
        mioScanned = true;
        outline.show(pingTargets, C.colors.outlineCyan, C.flow.mioScanDuration);
        ctx.say('mio_scan');
      }
      if (playerLocal && playerLocal.distanceTo(originV) <= C.flow.dockEnterDist) {
        enterPhase(1, false);
      }
    } else if (phase === 1) {
      const w1Alive = defense.getSwarmAlive('p1_w1');
      if (!wave2Spawned && (w1Alive <= C.hostiles.swarmPhase1Wave2TriggerAlive || phaseT >= C.hostiles.swarmPhase1Wave2TriggerSec)) {
        wave2Spawned = true;
        defense.spawnSwarm('p1_w2', C.hostiles.swarmPhase1Wave2, C.hostiles.swarmWave2Center, 75);
      }

      // Haru shoots swarm
      haruShotCd -= dt;
      if (haruShotCd <= 0) {
        haruShotCd = 0.9;
        for (let i = 0; i < defense.foeList.length; i++) {
          const f = defense.foeList[i];
          if (f.kind === 'swarm' && f.alive) {
            tmpV0.copy(playerLocal || originV).add(tmpV1.set(-35, 12, 20));
            ctx.wingShot(0, tmpV0, f.localPos);
            break;
          }
        }
      }

      const dA = playerLocal ? playerLocal.distanceTo(arms.arms[0].midPos) : Infinity;
      const dB = playerLocal ? playerLocal.distanceTo(arms.arms[1].midPos) : Infinity;
      const allP1Down = wave2Spawned && defense.getTotalSwarmAlive() === 0;
      if (allP1Down || dA <= C.flow.sternArmApproachDist || dB <= C.flow.sternArmApproachDist) {
        enterPhase(2, false);
      }
    } else if (phase === 2) {
      ctx.bar.set(arms.getMaxActiveRelease(), 'RELEASE');
      const targetArm = getNearestUnlockedArm(1, playerLocal);
      if (targetArm) ctx.marker.set(targetArm.midPos, `ARM ${targetArm.id}`);

      runRinSnipe(dt, 1, craneSternV);

      if (arms.arePairLocked(1)) {
        enterPhase(3, false);
      }
    } else if (phase === 3) {
      ctx.bar.set(arms.getMaxActiveRelease(), 'RELEASE');
      const targetArm = getNearestUnlockedArm(2, playerLocal);
      if (targetArm) ctx.marker.set(targetArm.midPos, `ARM ${targetArm.id}`);

      runRinSnipe(dt, 2, craneBowV);

      // Haru draws turret fire 120m in front of nearest awake turret
      const nt = defense.getNearestAwakeTurret(playerLocal);
      if (nt) {
        tmpV0.set(nt.localPos.x, nt.localPos.y + 45, nt.localPos.z + (nt.localPos.z >= 0 ? C.flow.haruDrawDist : -C.flow.haruDrawDist));
        ctx.holdWing(0, tmpV0, nt.localPos);
        haruShotCd -= dt;
        if (haruShotCd <= 0) {
          haruShotCd = 0.85;
          ctx.wingShot(0, tmpV0, nt.localPos);
        }
      }

      if (arms.areAllLocked()) {
        enterPhase(4, false);
      }
    } else if (phase === 4) {
      if (playerLocal && isInsideHull(playerLocal)) {
        if (!spineEntered && playerLocal.x < C.ship.bowX) {
          spineEntered = true;
          resetProgressTimer();
          defense.setFlakActive(true);
          cine.play('chase_lights');
          ctx.say('spine_enter');
        }
        if (!spineMidSaid && playerLocal.x < 0) {
          spineMidSaid = true;
          resetProgressTimer();
          ctx.say('spine_mid');
        }
        if (playerLocal.x < -440) {
          enterPhase(5, false);
        }
      }
    } else if (phase === 5) {
      ctx.bar.set(defense.getCycleFrac(), 'SHUTTER');
      if (!shutterClosedSaid && defense.consumeClosedShutterHit()) {
        shutterClosedSaid = true;
        ctx.say('shutter_closed');
      }
      if (defense.consumeCoreHit() || !defense.isNodeAlive()) {
        resetProgressTimer();
        ctx.say('core_hit');
        enterPhase(6, false);
      }
    } else if (phase === 6) {
      if (playerLocal && distToHull(playerLocal) >= C.flow.clearEscapeDist) {
        done = true;
        ctx.marker.clear();
        ctx.bar.clear();
        ctx.say('finish');
        cine.play('finish');
        ctx.end('clear');
        return 'done';
      }
    }

    return 'run';
  };

  return {
    get phase() { return phase; },
    get done() { return done; },
    start,
    jump,
    update,
    resetProgressTimer,
    dispose() {
      outline.dispose();
    },
  };
}

export default createFlow;
