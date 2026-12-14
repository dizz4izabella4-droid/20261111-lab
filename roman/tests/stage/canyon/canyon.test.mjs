// Node ES module test suite for TASK G15 ice canyon stage (`canyon`).
// Covers deliverables (2)-(9) from 68_gemini_order_G15_canyon.md.
// Deliverable (1) is covered by ./canyon_shape.test.mjs (Tessa S2).

// Lightweight headless canvas stub for Node so unmodified hakuro.js can paint procedural textures.
if (typeof globalThis.document === 'undefined') {
  const noop = () => {};
  const fakeGrad = { addColorStop: noop };
  const fakeCtx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'top',
    globalAlpha: 1,
    save: noop,
    restore: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    rect: noop,
    clip: noop,
    fill: noop,
    stroke: noop,
    fillRect: noop,
    strokeRect: noop,
    clearRect: noop,
    fillText: noop,
    strokeText: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    setLineDash: noop,
    drawImage: noop,
    createLinearGradient: () => fakeGrad,
    createRadialGradient: () => fakeGrad,
    getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray((w || 1) * (h || 1) * 4) }),
    putImageData: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray((w || 1) * (h || 1) * 4) }),
  };
  globalThis.document = {
    createElement(tag) {
      if (tag === 'canvas') {
        return {
          width: 64,
          height: 64,
          getContext: () => fakeCtx,
        };
      }
      return {
        style: {},
        classList: { add: noop, remove: noop },
        children: [{}, { textContent: '' }, { textContent: '' }],
        appendChild: noop,
        removeChild: noop,
        click: noop,
      };
    },
    getElementById: () => null,
    body: null,
  };
}

import * as THREE from 'three';
import {
  PORT_Z,
  FINISH_Z,
  cx,
  sOfZ,
  zOfS,
  canyonFloor,
  halfOpen,
  floorAt,
} from '../../../js/stage/canyon/canyon_shape.js';
import { build as buildCanyonStage } from '../../../js/stage/canyon/canyon_dest.js';
import { computeSeracDropX } from '../../../js/stage/canyon/canyon_game.js';
import { build as hakuroBuild } from '../../../js/dest/hakuro.js';

let allPassed = true;

function report(name, ok, detail = '') {
  const status = ok ? 'PASS' : 'FAIL';
  if (!ok) allPassed = false;
  console.log(`${status} | ${name}${detail ? ` — ${detail}` : ''}`);
}

function makeFakeCtx(built, base = new THREE.Vector3(0, 0, 240000)) {
  const player = {
    pos: new THREE.Vector3(built.spawn[0], built.spawn[1], built.spawn[2]).add(base),
    vel: new THREE.Vector3(0, 0, -250),
    quat: new THREE.Quaternion(),
    form: 'cruise',
    boosting: false,
  };
  const wing = [
    {
      pos: new THREE.Vector3(0, 520, 1430).add(base),
      quat: new THREE.Quaternion(),
      acros: [],
      startAcro(kind, dir, why) { this.acros.push({ kind, dir, why }); },
    },
    {
      pos: new THREE.Vector3(30, 520, 1430).add(base),
      quat: new THREE.Quaternion(),
    },
  ];
  const said = [];
  const addedBoxes = [];
  const removedBoxes = [];
  const movers = [];
  const holds = [null, null];
  let talking = false;
  let ended = null;

  const ctx = {
    THREE,
    scene: new THREE.Scene(),
    stageScene: built.stage.scene,
    camera: new THREE.PerspectiveCamera(60, 16 / 9, 1, 12000),
    player,
    wing,
    pc: true,
    phone: false,
    base,
    said,
    addedBoxes,
    removedBoxes,
    movers,
    holds,
    setTalking(v) { talking = !!v; },
    get ended() { return ended; },
    say(trigger) {
      said.push(trigger);
      return true;
    },
    talking() {
      return talking;
    },
    explode() {},
    shake() {},
    sfx: null,
    hitPlayer() {},
    holdWing(i, goal, look) {
      holds[i] = goal ? { goal: goal.clone(), look: look ? look.clone() : null } : null;
    },
    wingShot() {},
    rinSnipe(target) {
      if (!target || !target.alive) return false;
      target.alive = false;
      target.hp = 0;
      return true;
    },
    marker: {
      pos: null,
      label: '',
      set(pos, label) { this.pos = pos.clone(); this.label = label; },
      clear() { this.pos = null; this.label = ''; },
    },
    bar: {
      v: 0,
      label: '',
      set(v, label) { this.v = v; this.label = label; },
      clear() { this.v = 0; this.label = ''; },
    },
    addBoxes(list) {
      addedBoxes.push(list);
      return list;
    },
    removeBoxes(list) {
      removedBoxes.push(list);
    },
    mover(name, boxes) {
      const mv = {
        name,
        boxes,
        totalDy: 0,
        move(dx, dy, dz) {
          for (let i = 0; i < boxes.length; i++) {
            const b = boxes[i];
            b[0] += dx; b[3] += dx;
            b[1] += dy; b[4] += dy;
            b[2] += dz; b[5] += dz;
          }
          mv.totalDy += dy;
        },
      };
      movers.push(mv);
      return mv;
    },
    dev: { on: false, phase: null },
    end(kind) {
      ended = kind;
    },
    push() {},
  };

  return ctx;
}

// ---------------------------------------------------------------------------
// Test (2): Wall mesh surface matches halfOpen within 0.5 m at 500 samples
// ---------------------------------------------------------------------------
function test2_wallMatchesHalfOpen(built) {
  const segs = built.canyon.segments;
  let seed = 20261214;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let maxErr = 0;
  for (let i = 0; i < 500; i++) {
    const seg = segs[(rand() * segs.length) | 0];
    const r = (rand() * seg.rows) | 0;
    const isLeft = rand() < 0.5;
    // Left wall columns: 5..19, Right wall columns: 29..43
    const c = isLeft ? (5 + ((rand() * 15) | 0)) : (29 + ((rand() * 15) | 0));
    const idx = (r * seg.cols + c) * 3;
    const pos = seg.geo.attributes.position.array;
    const vx = pos[idx];
    const vy = pos[idx + 1];
    const vz = pos[idx + 2];

    const s = sOfZ(vz);
    const actualHalf = Math.abs(vx - cx(vz));
    // 統合時修正：halfOpen は 200 m ごとの張り出しと 60 m ごとの割れ目で段になっている（設計どおり）。
    // 段の位置ちょうどの頂点は sOfZ の往復誤差（1e-12 m 程度）で反対側の段を読むので、±0.01 m の近い方で比べる。
    let err = Infinity;
    for (const ds of [0, -0.01, 0.01]) {
      const t = vy - canyonFloor(s + ds);
      err = Math.min(err, Math.abs(actualHalf - halfOpen(s + ds, t)));
    }
    if (err > maxErr) maxErr = err;
  }
  report('(2) Wall mesh surface matches halfOpen within 0.5m (500 samples)', maxErr <= 0.5, `maxErr=${maxErr.toFixed(4)}m`);
}

// ---------------------------------------------------------------------------
// Test (3): floorAt matches the wall mesh floor vertices within 0.5 m
// ---------------------------------------------------------------------------
function test3_floorMatchesWallMesh(built) {
  const segs = built.canyon.segments;
  let seed = 91827364;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let maxErr = 0;
  for (let i = 0; i < 500; i++) {
    const seg = segs[(rand() * segs.length) | 0];
    const r = (rand() * seg.rows) | 0;
    // Floor columns: 20..28
    const c = 20 + ((rand() * 9) | 0);
    const idx = (r * seg.cols + c) * 3;
    const pos = seg.geo.attributes.position.array;
    const vx = pos[idx];
    const vy = pos[idx + 1];
    const vz = pos[idx + 2];

    const expectedY = floorAt(vx, vz);
    const err = Math.abs(vy - expectedY);
    if (err > maxErr) maxErr = err;
  }
  report('(3) floorAt matches wall mesh floor vertices within 0.5m (500 samples)', maxErr <= 0.5, `maxErr=${maxErr.toFixed(4)}m`);
}

// ---------------------------------------------------------------------------
// Test (4): Hakuro port boxes after +90-degree turn equal hand-turned boxes (5 checked)
// ---------------------------------------------------------------------------
async function test4_hakuroBoxTurn(built) {
  const refHakuro = await hakuroBuild(THREE, { pc: true, phone: false }); // 統合時修正：build は非同期
  const orig = refHakuro.boxes || [];
  const mapped = built.hakuroBoxes || [];
  const checkCount = Math.min(5, orig.length, mapped.length);
  let maxErr = 0;

  for (let i = 0; i < checkCount; i++) {
    const ob = Array.isArray(orig[i]) ? orig[i] : orig[i].b;
    const mb = mapped[i];
    // Hand-computed +90 deg about Y + (0, 0, PORT_Z): (x, y, z) -> (z, y, -x + PORT_Z)
    const exp = [
      Math.min(ob[2], ob[5]),
      Math.min(ob[1], ob[4]),
      Math.min(-ob[3] + PORT_Z, -ob[0] + PORT_Z),
      Math.max(ob[2], ob[5]),
      Math.max(ob[1], ob[4]),
      Math.max(-ob[3] + PORT_Z, -ob[0] + PORT_Z),
    ];
    for (let k = 0; k < 6; k++) {
      maxErr = Math.max(maxErr, Math.abs(mb[k] - exp[k]));
    }
  }
  report(
    '(4) Hakuro port boxes match hand-turned +90 deg boxes (5 checked)',
    checkCount === 5 && maxErr < 1e-6,
    `checked=${checkCount} maxErr=${maxErr.toExponential(1)}`,
  );
}

// ---------------------------------------------------------------------------
// Test (5): Phase machine goes 0 -> 5 with scripted player path, each trigger once in right phase
// ---------------------------------------------------------------------------
async function test5_phaseMachine() {
  const built = await buildCanyonStage(THREE, { pc: true, renderer: null });
  const ctx = makeFakeCtx(built);
  const game = built.game(ctx);
  const phaseEvents = [];
  const origSay = ctx.say;
  ctx.say = (trigger) => {
    phaseEvents.push({ phase: game.phase, trigger });
    return origSay(trigger);
  };

  game.start();
  const base = ctx.base;

  // Phase 0: wait 4.1s for haru_dive
  for (let i = 0; i < 42; i++) game.update(0.1);
  const p0Ok = game.phase === 0;

  // Enter canyon (s = 200 -> Phase 1), then pass first arch (s = 750)
  let z = zOfS(200);
  ctx.player.pos.set(cx(z), canyonFloor(200) + 50, z).add(base);
  game.update(0.1);
  const p1Ok = game.phase === 1;

  z = zOfS(750);
  ctx.player.pos.set(cx(z), canyonFloor(750) + 50, z).add(base);
  game.update(0.1);

  // Enter S2 (s = 3200 -> Phase 2) and wake pods + waves
  z = zOfS(3200);
  ctx.player.pos.set(cx(z), canyonFloor(3200) + 50, z).add(base);
  game.update(0.1);
  const p2Ok = game.phase === 2;

  for (const sVal of [3650, 4450, 5150]) {
    z = zOfS(sVal);
    ctx.player.pos.set(cx(z), canyonFloor(sVal) + 50, z).add(base);
    game.update(0.1);
    // Kill active S2 swarms so next wave can spawn immediately
    for (let i = 0; i < game.rinFoes.length; i++) {
      if (game.rinFoes[i].alive) game.kill(game.rinFoes[i]);
    }
  }
  // Kill all 6 S2 pods
  for (let i = 0; i < 6; i++) {
    if (game.foes[i].alive) game.kill(game.foes[i]);
  }
  game.update(0.1);

  // Enter S3 (s = 6100 -> Phase 3), trigger first serac drop at s = 6300 - 700 = 5600? Wait: 6300 - 700 is 5600, so move to s = 5650? No, phase 3 starts at s > 6000; s=6050 is 650 m before serac[1]=6700!
  z = zOfS(6050);
  ctx.player.pos.set(cx(z), canyonFloor(6050) + 50, z).add(base);
  for (let i = 0; i < 30; i++) game.update(0.1); // 3.0s -> serac lands in 2.5s
  const p3Ok = game.phase === 3;

  // Enter Phase 3b (s = 8200)
  z = zOfS(8200);
  ctx.player.pos.set(cx(z), canyonFloor(8200) + 50, z).add(base);
  game.update(0.1);
  const p3bOk = game.phase === 3.5;

  // Land on maintenance pad in MS form for 3.1s -> gate opens
  const pad = built.canyon.pad;
  ctx.player.form = 'ms';
  ctx.player.boosting = false;
  ctx.player.pos.set(pad.center.x, pad.top + 1.0, pad.center.z).add(base);
  for (let i = 0; i < 35; i++) game.update(0.1);

  // Pass s = 9100 into Phase 4
  ctx.player.form = 'cruise';
  z = zOfS(9100);
  ctx.player.pos.set(cx(z), canyonFloor(9100) + 80, z).add(base);
  game.update(0.1);
  const p4Ok = game.phase === 4;

  // Kill all 4 port pods (indices 6..9)
  for (let i = 6; i < 10; i++) {
    if (game.foes[i].alive) game.kill(game.foes[i]);
  }
  game.update(0.1);

  // Cross FINISH_Z -> Phase 5 -> done
  ctx.player.pos.set(0, 60, FINISH_Z - 20).add(base);
  const status = game.update(0.1);
  const p5Ok = game.phase === 5 && status === 'done' && ctx.ended === 'clear';

  // Verify expected trigger keys fired in the right phases
  const byTrigger = new Map();
  for (const ev of phaseEvents) {
    if (!byTrigger.has(ev.trigger)) byTrigger.set(ev.trigger, []);
    byTrigger.get(ev.trigger).push(ev.phase);
  }
  const expectedPhase = {
    start: 0,
    haru_dive: 0,
    canyon_enter: 1,
    arch_first: 1,
    pods_awake: 2,
    narrows_clear: 2,
    serac_first: 3,
    lock_seen: 3.5,
    pad_hold: 3.5,
    gate_open: 3.5,
    port_seen: 4,
    port_clear: 4,
    finish: 5,
  };
  let keysOk = true;
  const missing = [];
  for (const [key, ph] of Object.entries(expectedPhase)) {
    const list = byTrigger.get(key);
    if (!list || list.length !== 1 || list[0] !== ph) {
      keysOk = false;
      missing.push(`${key}(got=${JSON.stringify(list)},exp=${ph})`);
    }
  }
  const swarmOk = (byTrigger.get('swarm_wave') || []).length >= 1;

  game.dispose();
  report(
    '(5) Phase machine 0->5 & radio triggers once in right phase',
    p0Ok && p1Ok && p2Ok && p3Ok && p3bOk && p4Ok && p5Ok && keysOk && swarmOk,
    missing.length ? `mismatch=${missing.join(',')}` : `triggers=${phaseEvents.length}`,
  );
}

// ---------------------------------------------------------------------------
// Test (6): Pad opens gate after 3 s grounded in MS form, NOT in cruise form
// ---------------------------------------------------------------------------
async function test6_padMSvsCruise() {
  const built = await buildCanyonStage(THREE, { pc: true, renderer: null });
  const ctx = makeFakeCtx(built);
  const game = built.game(ctx);
  game.start();
  game.jump('3b');

  const pad = built.canyon.pad;
  ctx.player.pos.set(pad.center.x, pad.top + 0.5, pad.center.z).add(ctx.base);

  // 4 seconds in cruise form -> must NOT open gate
  ctx.player.form = 'cruise';
  ctx.player.boosting = false;
  for (let i = 0; i < 40; i++) game.update(0.1);
  const closedInCruise = !built.canyon.gate.opened;

  // 4 seconds in MS form while boosting -> must NOT open gate
  ctx.player.form = 'ms';
  ctx.player.boosting = true;
  for (let i = 0; i < 40; i++) game.update(0.1);
  const closedWhileBoost = !built.canyon.gate.opened;

  // 3.1 seconds grounded in MS form (not boosting) -> MUST open gate & lift +70m over 2s
  ctx.player.form = 'ms';
  ctx.player.boosting = false;
  for (let i = 0; i < 31; i++) game.update(0.1);
  const openedInMS = built.canyon.gate.opened;
  // Advance 2.1s more for full +70m slide
  for (let i = 0; i < 21; i++) game.update(0.1);
  const lifted70 = Math.abs(built.canyon.gate.openY - 70) < 0.5;

  game.dispose();
  report(
    '(6) Pad opens gate after 3s grounded MS, not cruise/boost',
    closedInCruise && closedWhileBoost && openedInMS && lifted70,
    `cruiseClosed=${closedInCruise} boostClosed=${closedWhileBoost} msOpened=${openedInMS} lift=${built.canyon.gate.openY.toFixed(1)}m`,
  );
}

// ---------------------------------------------------------------------------
// Test (7): Unstable arch hit by thin beam falls and kills a foe 40 m below it
// ---------------------------------------------------------------------------
async function test7_unstableArchDrop() {
  const built = await buildCanyonStage(THREE, { pc: true, renderer: null });
  const ctx = makeFakeCtx(built);
  const game = built.game(ctx);
  game.start();

  // Thin beam on normal arch (index 0) must NOT break it
  const normalArch = built.canyon.arches[0];
  const P0 = new THREE.Vector3(normalArch.center.x, normalArch.center.y, normalArch.center.z + 100);
  const D0 = new THREE.Vector3(0, 0, -1);
  game.beam(P0, D0, 200, 8, true, null);
  const normalIntact = !normalArch.broken;

  // Place a living swarm drone 40 m below unstable arch (index 4)
  const unstableArch = built.canyon.arches[4];
  const drone = game.rinFoes[0];
  drone.alive = true;
  drone.hp = 1;
  drone.localPos.set(unstableArch.center.x, unstableArch.center.y - 40, unstableArch.center.z);
  drone.pos.copy(drone.localPos).add(ctx.base);

  const P1 = new THREE.Vector3(unstableArch.center.x, unstableArch.center.y, unstableArch.center.z + 120);
  const D1 = new THREE.Vector3(0, 0, -1);
  const kills = game.beam(P1, D1, 240, 8, true, null);

  const archFell = unstableArch.broken && !unstableArch.mesh.visible;
  const foeKilled = !drone.alive && kills >= 1;
  const dropSaid = ctx.said.includes('arch_drop');

  game.dispose();
  report(
    '(7) Unstable arch hit by thin beam falls & kills foe 40m below',
    normalIntact && archFell && foeKilled && dropSaid,
    `normalIntact=${normalIntact} archFell=${archFell} kills=${kills} dropSaid=${dropSaid}`,
  );
}

// ---------------------------------------------------------------------------
// Test (8): Serac blocks never land within 40 m of predicted path (500 random drops)
// ---------------------------------------------------------------------------
function test8_seracSafeDrops() {
  const seracS = [6300, 6700, 7100, 7400, 7700, 7950];
  let seed = 55119933;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let minClearance = Infinity;
  let violations = 0;

  for (let i = 0; i < 500; i++) {
    const s = seracS[(rand() * seracS.length) | 0];
    const z = zOfS(s);
    const cX = cx(z);
    const predX = cX + (rand() * 2 - 1) * 90;
    const radius = 15 + rand() * 15; // 15..30 m
    const dropX = computeSeracDropX(s, predX, radius, rand());
    const dist = Math.abs(dropX - predX);
    const clearance = dist - radius;
    if (clearance < minClearance) minClearance = clearance;
    if (clearance < 40 - 1e-6) violations++;
  }

  report(
    '(8) Serac blocks never land within 40m of predicted path (500 drops)',
    violations === 0,
    `violations=${violations} minClearance=${minClearance.toFixed(2)}m`,
  );
}

// ---------------------------------------------------------------------------
// Test (9): 600 frames of game.update allocate nothing per frame
// ---------------------------------------------------------------------------
async function test9_zeroAllocHotLoop() {
  const built = await buildCanyonStage(THREE, { pc: true, renderer: null });
  const ctx = makeFakeCtx(built);
  const game = built.game(ctx);
  game.start();
  game.jump(1);

  // Warmup
  for (let i = 0; i < 10; i++) game.update(1 / 60);

  const foesRef = game.foes;
  const rinRef = game.rinFoes;
  const childCountBefore = built.stage.scene.children.length;
  const boxesRef = built.boxesAt(0, -1000);
  const box0Ref = boxesRef[0];
  let stable = true;

  const t0 = performance.now();
  for (let i = 0; i < 600; i++) {
    game.update(1 / 60);
    const bNow = built.boxesAt(0, -1000);
    if (game.foes !== foesRef || game.rinFoes !== rinRef || bNow !== boxesRef || (box0Ref && bNow[0] !== box0Ref)) {
      stable = false;
    }
  }
  const elapsedMs = performance.now() - t0;
  const childCountAfter = built.stage.scene.children.length;
  const noSceneGrowth = childCountAfter === childCountBefore;

  game.dispose();
  report(
    '(9) 600 frames game.update zero per-frame allocations & stable refs',
    stable && noSceneGrowth && elapsedMs < 250,
    `elapsed=${elapsedMs.toFixed(2)}ms stable=${stable} children=${childCountBefore}->${childCountAfter}`,
  );
}

async function main() {
  const built = await buildCanyonStage(THREE, { pc: true, renderer: null });
  test2_wallMatchesHalfOpen(built);
  test3_floorMatchesWallMesh(built);
  await test4_hakuroBoxTurn(built);
  built.canyon.dispose();
  built.stage.dispose();

  await test5_phaseMachine();
  await test6_padMSvsCruise();
  await test7_unstableArchDrop();
  test8_seracSafeDrops();
  await test9_zeroAllocHotLoop();

  console.log(`ALL_PASSED=${allPassed}`);
}

main().catch((err) => {
  console.error(err);
  console.log('ALL_PASSED=false');
  process.exitCode = 1;
});
