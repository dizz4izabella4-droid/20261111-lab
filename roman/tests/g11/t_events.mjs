// ORBITAL LANCER — G11 Rescue Events Node test (uses real 'three' + fake ctx)
// Run: node roman/tests/g11/t_events.mjs
import * as THREE from 'three';
import { CargoEvent } from '../../js/rescue/ev_cargo.js';
import { PodsEvent } from '../../js/rescue/ev_pods.js';
import { BuoyEvent } from '../../js/rescue/ev_buoy.js';

function makeFakeCtx(opts = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 1, 20000);
  const said = [];
  const wingGoals = [null, null];
  const wingShots = [];
  const hits = [];

  const playerVel = new THREE.Vector3(0, 0, -250);
  const player = {
    pos: new THREE.Vector3(0, 0, 2200),
    vel: playerVel,
    quat: new THREE.Quaternion(),
    form: 'cruise',
    get speed() {
      return playerVel.length();
    },
  };

  const wing = [
    { pos: new THREE.Vector3(-40, 0, 2220), vel: new THREE.Vector3(), quat: new THREE.Quaternion(), model: null },
    { pos: new THREE.Vector3(40, 0, 2220), vel: new THREE.Vector3(), quat: new THREE.Quaternion(), model: null },
  ];

  const marker = {
    pos: null,
    label: null,
    set(pos, label) {
      this.pos = pos;
      this.label = label;
    },
    clear() {
      this.pos = null;
      this.label = null;
    },
  };

  const bar = {
    value: 0,
    label: null,
    set(v, label) {
      this.value = v;
      this.label = label;
    },
    clear() {
      this.value = 0;
      this.label = null;
    },
  };

  return {
    THREE,
    scene,
    camera,
    player,
    wing,
    pc: opts.pc !== false,
    at: new THREE.Vector3(0, 0, 0),
    dir: new THREE.Vector3(0, 0, -1),
    said,
    wingGoals,
    wingShots,
    hits,
    say(trigger) {
      said.push(trigger);
    },
    talking() {
      return false;
    },
    explode() {},
    shake() {},
    sfx: {
      explosion() {},
      beep() {},
    },
    hitPlayer(dmg, at, kind) {
      hits.push({ dmg, at, kind });
    },
    holdWing(i, goal, look) {
      wingGoals[i] = goal;
      return look;
    },
    wingShot(i, from, to) {
      wingShots.push({ i, from, to });
    },
    rinSnipe() {
      return false;
    },
    marker,
    bar,
  };
}

function countSceneNodes(root) {
  let n = 0;
  root.traverse(() => {
    n++;
  });
  return n;
}

const results = [];
function report(name, ok, detail = '') {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
}

// (1) each module's start() says 'start' exactly once
{
  let ok = true;
  const details = [];
  for (const Cls of [CargoEvent, PodsEvent, BuoyEvent]) {
    const ctx = makeFakeCtx({ pc: true });
    const ev = new Cls(ctx);
    ev.start();
    const startCount = ctx.said.filter((s) => s === 'start').length;
    if (startCount !== 1 || ctx.said.length !== 1) {
      ok = false;
      details.push(`${Cls.id}: said=${JSON.stringify(ctx.said)}`);
    }
    ev.dispose();
  }
  report('(1) start() says start exactly once', ok, details.join('; '));
}

// (2) cargo: killing all grabbers through kill() leads to 'clear' then 'thanks' then update() returns 'done';
//     containers are never in foes or props
{
  const ctx = makeFakeCtx({ pc: true });
  const ev = new CargoEvent(ctx);
  ev.start();

  const propsNull = ev.props === null;
  const foesCheck =
    Array.isArray(ev.foes) &&
    ev.foes.length === 6 &&
    ev.foes.filter((f) => f.alive).length === 4 &&
    ev.foes.every((f) => f.r === 9 && f.hp === 2 && f.rescue === true);

  // Move player within 1500 m to trigger 'engage'
  ctx.player.pos.set(0, 0, 600);
  ev.update(0.05);

  // Kill all currently alive grabbers
  for (const f of ev.foes) {
    if (f.alive) ev.kill(f);
  }

  let status = 'run';
  for (let i = 0; i < 40 && status !== 'done'; i++) {
    status = ev.update(0.05);
  }

  const iClear = ctx.said.indexOf('clear');
  const iThanks = ctx.said.indexOf('thanks');
  const orderOk = iClear >= 0 && iThanks > iClear && status === 'done';
  const ok = propsNull && foesCheck && orderOk;

  ev.dispose();
  report(
    '(2) cargo kill -> clear -> thanks -> done; containers not in foes/props',
    ok,
    ok ? '' : `propsNull=${propsNull} foesCheck=${foesCheck} status=${status} said=${JSON.stringify(ctx.said)}`
  );
}

// (3) pods: with no foes killed, pods are never removed;
//     after the ship collects 3 pods and foes are killed, the event ends with 'clear' then 'thanks'
{
  const ctx = makeFakeCtx({ pc: true });
  const ev = new PodsEvent(ctx);
  ev.start();

  const propsNull = ev.props === null;
  let podsIntactBeforeCollect = true;
  let status = 'run';

  // Run 65 s with NO foes killed (player stays clear of swarm path)
  ctx.player.pos.set(0, 800, 1200);
  const dt = 0.05;
  for (let step = 0; step < 1300; step++) {
    status = ev.update(dt);
    // Before 19 s, pod 0 has not finished lifting into bay yet — all 3 pods must remain uncollected/intact
    if (step === 300) {
      const intact = ev._pods.length === 3 && ev._pods.every((p) => !p.collected);
      if (!intact) podsIntactBeforeCollect = false;
    }
  }

  const allCollected = ev._pods.length === 3 && ev._pods.every((p) => p.collected);
  const stillRunningWithFoes = status === 'run';

  // Now kill all remaining foes
  for (const f of ev.foes) {
    if (f.alive) ev.kill(f);
  }
  for (let i = 0; i < 40 && status !== 'done'; i++) {
    status = ev.update(dt);
  }

  const iClear = ctx.said.indexOf('clear');
  const iThanks = ctx.said.indexOf('thanks');
  const orderOk = iClear >= 0 && iThanks > iClear && status === 'done';
  const ok = propsNull && podsIntactBeforeCollect && allCollected && stillRunningWithFoes && orderOk;

  ev.dispose();
  report(
    '(3) pods survive unkilled foes; 3 collected + foes killed -> clear -> thanks',
    ok,
    ok
      ? ''
      : `propsNull=${propsNull} intact=${podsIntactBeforeCollect} collected=${allCollected} running=${stillRunningWithFoes} status=${status} said=${JSON.stringify(ctx.said)}`
  );
}

// (4) buoy: 'wave1_clear' comes before 'wave2'; progress reaches 1 in 60 s +/- 2 s;
//     the event ends with 'done' then 'thanks'
{
  const ctx = makeFakeCtx({ pc: true });
  const ev = new BuoyEvent(ctx);
  ev.start();

  ctx.player.pos.set(0, 800, 1200);
  const dt = 0.05;
  let elapsed = 0;
  let progressFullAt = -1;
  let status = 'run';

  for (let step = 0; step < 1500 && status !== 'done'; step++) {
    status = ev.update(dt);
    elapsed += dt;
    if (progressFullAt < 0 && ctx.bar.value >= 1) {
      progressFullAt = elapsed;
    }
    // Kill wave 1 after it spawns (~12 s)
    if (elapsed >= 12 && elapsed < 12.1) {
      for (const f of ev.foes) {
        if (f.alive) ev.kill(f);
      }
    }
    // Kill wave 2 after it spawns (~40 s)
    if (elapsed >= 40 && elapsed < 40.1) {
      for (const f of ev.foes) {
        if (f.alive) ev.kill(f);
      }
    }
  }

  const iW1 = ctx.said.indexOf('wave1_clear');
  const iW2 = ctx.said.indexOf('wave2');
  const iDone = ctx.said.indexOf('done');
  const iThanks = ctx.said.indexOf('thanks');
  const waveOrderOk = iW1 >= 0 && iW2 > iW1;
  const progOk = progressFullAt >= 58 && progressFullAt <= 62;
  const endOrderOk = iDone >= 0 && iThanks > iDone && status === 'done';
  const ok = waveOrderOk && progOk && endOrderOk;

  ev.dispose();
  report(
    '(4) buoy wave1_clear < wave2; progress=1 in 60+/-2s; done -> thanks',
    ok,
    ok
      ? ''
      : `waveOrderOk=${waveOrderOk} progressFullAt=${progressFullAt.toFixed(2)} endOrderOk=${endOrderOk} status=${status} said=${JSON.stringify(ctx.said)}`
  );
}

// (5) each module: 600 updates allocate no new objects per frame; dispose() removes everything added to scene
{
  let ok = true;
  const details = [];
  for (const Cls of [CargoEvent, PodsEvent, BuoyEvent]) {
    for (const pc of [true, false]) {
      const ctx = makeFakeCtx({ pc });
      const ev = new Cls(ctx);
      ev.start();

      const added = ctx.scene.children.length > 0;
      // Warm up 5 frames
      for (let i = 0; i < 5; i++) ev.update(1 / 60);

      const foesRef = ev.foes;
      const nodesBefore = countSceneNodes(ctx.scene);
      const markerPosRef = ctx.marker.pos;
      const haruGoalRef = ctx.wingGoals[0];
      const rinGoalRef = ctx.wingGoals[1];

      let sameFoes = true;
      let sameMarker = true;
      let sameHaru = true;
      let sameRin = true;

      for (let i = 0; i < 600; i++) {
        ev.update(1 / 60);
        if (ev.foes !== foesRef) sameFoes = false;
        if (markerPosRef && ctx.marker.pos && ctx.marker.pos !== markerPosRef) sameMarker = false;
        if (haruGoalRef && ctx.wingGoals[0] && ctx.wingGoals[0] !== haruGoalRef) sameHaru = false;
        if (rinGoalRef && ctx.wingGoals[1] && ctx.wingGoals[1] !== rinGoalRef) sameRin = false;
      }

      const nodesAfter = countSceneNodes(ctx.scene);
      const stableNodes = nodesAfter === nodesBefore;

      ev.dispose();
      const cleaned = ctx.scene.children.length === 0;

      if (!added || !sameFoes || !sameMarker || !sameHaru || !sameRin || !stableNodes || !cleaned) {
        ok = false;
        details.push(
          `${Cls.id}(pc=${pc}): added=${added} sameFoes=${sameFoes} sameMarker=${sameMarker} sameHaru=${sameHaru} sameRin=${sameRin} stableNodes=${stableNodes} cleaned=${cleaned}`
        );
      }
    }
  }
  report('(5) 600 updates zero per-frame alloc & dispose() cleans scene', ok, details.join('; '));
}

const allPassed = results.every(Boolean);
console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
