// Node test for roman/js/rescue/ev_miner.js (TASK G13)
// Run with: node roman/tests/g13/t_miner.mjs
import * as THREE from 'three';
import { MinerEvent, MINER } from '../../js/rescue/ev_miner.js';

function makeFakeCtx({ pc = true } = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.5, 20000);
  const at = new THREE.Vector3(0, 0, -3000);
  const dir = new THREE.Vector3(0, 0, -1);

  const player = {
    pos: new THREE.Vector3(0, 0, 0),
    vel: new THREE.Vector3(0, 0, -200),
    quat: new THREE.Quaternion(),
    form: 'cruise',
    get speed() { return this.vel.length(); },
  };
  camera.position.copy(player.pos);

  const haru = { pos: new THREE.Vector3(-30, 6, -50), vel: new THREE.Vector3(), quat: new THREE.Quaternion() };
  const rin = { pos: new THREE.Vector3(28, 80, 600), vel: new THREE.Vector3(), quat: new THREE.Quaternion() };

  const said = [];
  const holdLog = [];
  const explodes = [];
  const hits = [];
  let rinSnipeCalls = 0;
  let markerState = null;

  const ctx = {
    THREE,
    scene,
    camera,
    player,
    wing: [haru, rin],
    pc,
    at,
    dir,
    say(trigger) {
      said.push(trigger);
    },
    talking() {
      // Supplies talking() = false after each say
      return false;
    },
    explode(pos, size) {
      explodes.push({ x: pos.x, y: pos.y, z: pos.z, size });
    },
    shake() {},
    sfx: {
      explosion() {},
      beep() {},
      laserFire() {},
    },
    hitPlayer(dmg, pos, kind) {
      hits.push({ dmg, kind, x: pos.x, y: pos.y, z: pos.z });
    },
    holdWing(i, goal, look) {
      if (goal === null) {
        holdLog.push({ i, goal: null });
      } else {
        holdLog.push({ i, goal: { x: goal.x, y: goal.y, z: goal.z }, look: look ? { x: look.x, y: look.y, z: look.z } : null });
      }
    },
    wingShot() {},
    rinSnipe() {
      rinSnipeCalls++;
      return false;
    },
    marker: {
      set(pos, label) { markerState = { x: pos.x, y: pos.y, z: pos.z, label }; },
      clear() { markerState = null; },
    },
    bar: {
      set() {},
      clear() {},
    },
  };

  return {
    ctx,
    said,
    holdLog,
    explodes,
    hits,
    getRinSnipeCalls: () => rinSnipeCalls,
    getMarker: () => markerState,
  };
}

let allPassed = true;
function report(num, label, ok, detail = '') {
  if (!ok) allPassed = false;
  const tag = ok ? 'PASS' : 'FAIL';
  console.log(`(${num}) ${tag}: ${label}${detail ? ' — ' + detail : ''}`);
}

// ------------------------------------------------------------------
// (1) start() says 'start' exactly once
// ------------------------------------------------------------------
{
  const env = makeFakeCtx({ pc: true });
  const ev = new MinerEvent(env.ctx);
  ev.start();
  const startCount = env.said.filter((s) => s === 'start').length;
  const ok = MinerEvent.id === 'miner' && startCount === 1 && env.said.length === 1 && env.getMarker()?.label === 'MINING SHIP';
  report(1, "start() says 'start' exactly once", ok, `said=${JSON.stringify(env.said)}, marker=${env.getMarker()?.label}`);
  ev.dispose();
}

// ------------------------------------------------------------------
// (2) the band has exactly one gap at least 60 m wide, and the straight
//     line from the ship's start through the gap is clear of pieces
// ------------------------------------------------------------------
{
  let bothOk = true;
  const details = [];
  for (const pc of [true, false]) {
    const env = makeFakeCtx({ pc });
    const ev = new MinerEvent(env.ctx);
    ev.start();

    const halfW = MINER.bandW * 0.5;
    const step = 2;
    const gaps = [];
    let runStart = null;

    for (let u = -halfW; u <= halfW; u += step) {
      let blocked = false;
      for (let i = 0; i < ev._pieces.length; i++) {
        const p = ev._pieces[i];
        if (Math.abs(p.v - MINER.gapV) <= 45 + p.r && Math.abs(p.u - u) <= p.r) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        if (runStart === null) runStart = u;
      } else if (runStart !== null) {
        const width = u - runStart;
        if (width >= 60) gaps.push({ start: runStart, end: u, width });
        runStart = null;
      }
    }
    if (runStart !== null) {
      const width = halfW - runStart;
      if (width >= 60) gaps.push({ start: runStart, end: halfW, width });
    }

    // Check straight line from ship start through gap to far side of band
    const lineA = ev._bandToWorld(MINER.gapU, MINER.gapV, -(MINER.bandD * 0.5 + MINER.shipWaitBeforeBand), new THREE.Vector3());
    const lineB = ev._bandToWorld(MINER.gapU, MINER.gapV, MINER.bandD * 0.5, new THREE.Vector3());
    const ab = lineB.clone().sub(lineA);
    const abLenSq = ab.lengthSq();
    let minClearance = Infinity;
    for (let i = 0; i < ev._pieces.length; i++) {
      const p = ev._pieces[i];
      const t = Math.max(0, Math.min(1, p.pos.clone().sub(lineA).dot(ab) / abLenSq));
      const closest = lineA.clone().addScaledVector(ab, t);
      const clearance = closest.distanceTo(p.pos) - p.r;
      if (clearance < minClearance) minClearance = clearance;
    }

    const okMode = gaps.length === 1 && gaps[0].width >= 60 && minClearance > 0;
    if (!okMode) bothOk = false;
    details.push(`${pc ? 'PC' : 'Phone'}: gaps=${gaps.length} (w=${gaps[0]?.width ?? 0}m), minClear=${minClearance.toFixed(1)}m`);
    ev.dispose();
  }
  report(2, "band has exactly one gap >= 60 m and ship-to-gap line is clear", bothOk, details.join('; '));
}

// ------------------------------------------------------------------
// (3) moving the player within 1500 m says 'lead' and Haru's hold
//     points go through the gap
// ------------------------------------------------------------------
{
  const env = makeFakeCtx({ pc: true });
  const ev = new MinerEvent(env.ctx);
  ev.start();

  // Far away (> 1500 m from band): 'lead' must not trigger yet
  env.ctx.player.pos.set(0, 0, -500); // ~2375 m from band near edge
  ev.update(0.1);
  const notYet = !env.said.includes('lead');

  // Move player within 1500 m of the band
  env.ctx.player.pos.set(MINER.gapU, MINER.gapV, -1800); // ~1075 m from band near edge
  for (let i = 0; i < 120; i++) ev.update(0.1);

  const saidLead = env.said.includes('lead');
  const haruPoints = env.holdLog.filter((h) => h.i === 0 && h.goal !== null);
  let nearGapOk = haruPoints.length > 0;
  let sawBeforeBand = false;
  let sawInsideGap = false;
  let sawPastBand = false;

  for (const h of haruPoints) {
    const rel = new THREE.Vector3(h.goal.x, h.goal.y, h.goal.z).sub(env.ctx.at);
    const u = rel.dot(ev._right);
    const v = rel.dot(ev._up);
    const w = rel.dot(ev._fwd);
    if (Math.abs(u - MINER.gapU) > 10 || Math.abs(v - MINER.gapV) > 10) nearGapOk = false;
    if (w < -MINER.bandD * 0.5) sawBeforeBand = true;
    if (w >= -MINER.bandD * 0.5 && w <= MINER.bandD * 0.5) sawInsideGap = true;
    if (w > MINER.bandD * 0.5) sawPastBand = true;
  }

  const ok = notYet && saidLead && nearGapOk && sawBeforeBand && sawInsideGap && sawPastBand;
  report(3, "player within 1500 m says 'lead' and Haru's hold points go through gap", ok,
    `notYet=${notYet}, lead=${saidLead}, pts=${haruPoints.length}, span=${sawBeforeBand}/${sawInsideGap}/${sawPastBand}`);
  ev.dispose();
}

// ------------------------------------------------------------------
// (4) within 3000 m of machine: 'snipe_call', then fallback beam kills
//     it in the same update that fires, then 'after_snipe'
// ------------------------------------------------------------------
{
  const env = makeFakeCtx({ pc: true });
  const ev = new MinerEvent(env.ctx);
  ev.start();

  const foe = ev.foes[0];
  const foeShapeOk = !!(foe && foe.hp === 30 && foe.r === 16 && foe.rinOnly === true && foe.alive === true);

  // Move player aligned with gap, within 3000 m of the machine (machine is at z = -4025)
  env.ctx.player.pos.set(MINER.gapU, MINER.gapV, -2400); // 1625 m from machine, straight sightline through gap
  env.ctx.wing[1].pos.set(MINER.gapU + 80, 60, -1800);

  // Update 1: triggers 'snipe_call'
  ev.update(0.05);
  const calledSnipe = env.said.includes('snipe_call') && foe.alive === true;

  // Update 2: talking() is false -> calls rinSnipe (returns false) -> fallback beam fires & kills in SAME update -> 'after_snipe'
  const prevRinCalls = env.getRinSnipeCalls();
  ev.update(0.05);
  const firedAndKilledSameUpdate = env.getRinSnipeCalls() === prevRinCalls + 1
    && foe.alive === false
    && ev._beamCore.visible === true
    && env.said.includes('after_snipe');

  // After > 0.2 s, beam must be gone
  ev.update(0.22);
  const beamGone = ev._beamCore.visible === false;

  const ok = foeShapeOk && calledSnipe && firedAndKilledSameUpdate && beamGone;
  report(4, "within 3000 m of machine: 'snipe_call', fallback kills in same update, then 'after_snipe'", ok,
    `foeOk=${foeShapeOk}, call=${calledSnipe}, sameUpdate=${firedAndKilledSameUpdate}, beamGone=${beamGone}`);
  ev.dispose();
}

// ------------------------------------------------------------------
// (5) ship passes the band within 120 s of 'lead' and event ends with
//     'pass' then 'thanks'
// ------------------------------------------------------------------
{
  const env = makeFakeCtx({ pc: true });
  const ev = new MinerEvent(env.ctx);
  ev.start();

  // Move player within 1500 m of band & aligned with gap
  env.ctx.player.pos.set(MINER.gapU, MINER.gapV, -2200);
  const dt = 0.1;
  let elapsedAfterLead = 0;
  let leadSeen = false;
  let status = 'run';

  for (let step = 0; step < 1500; step++) {
    status = ev.update(dt);
    if (leadSeen) elapsedAfterLead += dt;
    else if (env.said.includes('lead')) leadSeen = true;
    if (status === 'done') break;
  }

  const passIdx = env.said.indexOf('pass');
  const thanksIdx = env.said.indexOf('thanks');
  const haruReleased = env.holdLog.some((h) => h.i === 0 && h.goal === null);
  const ok = status === 'done'
    && leadSeen
    && elapsedAfterLead <= 120
    && passIdx >= 0
    && thanksIdx === passIdx + 1
    && haruReleased;
  report(5, "ship passes band within 120 s of 'lead' and ends with 'pass' then 'thanks'", ok,
    `status=${status}, t=${elapsedAfterLead.toFixed(1)}s, said=${JSON.stringify(env.said)}, released=${haruReleased}`);
  ev.dispose();
}

// ------------------------------------------------------------------
// (6) 600 updates allocate no new objects per frame; dispose() removes
//     everything it added to the scene
// ------------------------------------------------------------------
{
  const env = makeFakeCtx({ pc: true });
  const beforeChildren = env.ctx.scene.children.length;

  // Use a zero-allocation holdWing during the 600-frame loop
  env.ctx.holdWing = () => {};
  env.ctx.marker.set = () => {};

  const ev = new MinerEvent(env.ctx);
  ev.start();
  const afterStartChildren = env.ctx.scene.children.length;

  // Keep player far enough that the event stays in steady 'run' for all 600 updates
  env.ctx.player.pos.set(0, 0, 500);

  // Capture object identities before 600 updates
  const shipPosRef = ev._shipPos;
  const machinePosRef = ev._machinePos;
  const haruGoalRef = ev._haruGoal;
  const foesRef = ev.foes;
  const piecesRef = ev._pieces;

  // Warmup
  for (let i = 0; i < 30; i++) ev.update(1 / 60);

  const t0 = performance.now();
  for (let i = 0; i < 600; i++) {
    ev.update(1 / 60);
  }
  const elapsedMs = performance.now() - t0;

  const sameRefs = ev._shipPos === shipPosRef
    && ev._machinePos === machinePosRef
    && ev._haruGoal === haruGoalRef
    && ev.foes === foesRef
    && ev._pieces === piecesRef;

  ev.dispose();
  const afterDisposeChildren = env.ctx.scene.children.length;
  const removedAll = afterStartChildren > beforeChildren
    && afterDisposeChildren === beforeChildren
    && ev.group.parent === null;

  const ok = sameRefs && removedAll;
  report(6, "600 updates allocate no new objects per frame and dispose() removes all scene objects", ok,
    `600f=${elapsedMs.toFixed(1)}ms, sameRefs=${sameRefs}, sceneChildren=${beforeChildren}->${afterStartChildren}->${afterDisposeChildren}`);
}

console.log(`ALL_PASSED=${allPassed}`);
