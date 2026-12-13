// ORBITAL LANCER — G12 Rescue Events Test Suite (Node + real Three.js)
// Run with: node roman/tests/g12/t_events.mjs
import * as THREE from 'three';
import { TugEvent } from '../../js/rescue/ev_tug.js';
import { TanksEvent } from '../../js/rescue/ev_tanks.js';
import { RobotEvent } from '../../js/rescue/ev_robot.js';

function makeCtx(opts = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, 16 / 9, 1, 50000);
  const player = {
    pos: new THREE.Vector3(0, 0, 500),
    vel: new THREE.Vector3(),
    quat: new THREE.Quaternion(),
    form: 'ms',
    get speed() {
      return this.vel.length();
    },
  };
  const wing = [
    { pos: new THREE.Vector3(-40, 0, 500), vel: new THREE.Vector3(), quat: new THREE.Quaternion(), model: new THREE.Group() },
    { pos: new THREE.Vector3(40, 0, 500), vel: new THREE.Vector3(), quat: new THREE.Quaternion(), model: new THREE.Group() },
  ];
  const said = [];
  const wingShots = [];
  const explosions = [];
  const marker = {
    pos: new THREE.Vector3(),
    label: '',
    set(pos, label) {
      if (pos) this.pos.copy(pos);
      this.label = label || '';
    },
    clear() {
      this.label = '';
    },
  };
  const bar = {
    value: 0,
    label: '',
    set(v, l) {
      this.value = v;
      this.label = l || '';
    },
    clear() {
      this.value = 0;
      this.label = '';
    },
  };

  return {
    THREE,
    scene,
    camera,
    player,
    wing,
    pc: opts.pc !== false,
    at: opts.at ? opts.at.clone() : new THREE.Vector3(0, 0, 0),
    dir: opts.dir ? opts.dir.clone().normalize() : new THREE.Vector3(0, 0, -1),
    said,
    wingShots,
    explosions,
    say(trigger) {
      said.push(trigger);
    },
    talking() {
      return false;
    },
    explode(pos, size) {
      explosions.push({ x: pos.x, y: pos.y, z: pos.z, size });
    },
    shake(_k) {},
    sfx: {
      explosion(_k) {},
      beep(_f, _d, _v) {},
      impact(_k) {},
    },
    hitPlayer(_dmg, _at, _kind) {},
    holdWing(i, goal, _look) {
      if (goal && wing[i]) wing[i].pos.copy(goal);
    },
    wingShot(i, from, to) {
      wingShots.push({ i, fx: from.x, fy: from.y, fz: from.z, tx: to.x, ty: to.y, tz: to.z });
    },
    rinSnipe(_target) {
      return false;
    },
    marker,
    bar,
  };
}

function countSceneNodes(scene) {
  let n = 0;
  scene.traverse(() => {
    n++;
  });
  return n;
}

const results = [];
function record(name, ok, detail = '') {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
}

// (1) Each module's start() says 'start' exactly once
{
  let ok = true;
  let detail = '';
  for (const Cls of [TugEvent, TanksEvent, RobotEvent]) {
    const ctx = makeCtx({ pc: true });
    const ev = new Cls(ctx);
    ev.start();
    const startCount = ctx.said.filter((s) => s === 'start').length;
    if (startCount !== 1 || ctx.said.length !== 1) {
      ok = false;
      detail = `${Cls.id} said=${JSON.stringify(ctx.said)}`;
    }
    ev.dispose();
  }
  record('(1) start() says "start" once per module', ok, detail);
}

// (2) Tug: MS push reaches ring within 50 m in <= 60 s and ends arrive -> thanks;
//          cruise contact moves ship <= 2 m
{
  const dt = 1 / 60;
  // Part A: MS form pushing
  const ctxA = makeCtx({ pc: true });
  const tugA = new TugEvent(ctxA);
  tugA.start();
  ctxA.player.form = 'ms';
  ctxA.player.pos.set(0, 0, 35);
  ctxA.player.vel.set(0, 0, -38);

  let statusA = 'run';
  for (let i = 0; i < 3600; i++) {
    ctxA.player.pos.addScaledVector(ctxA.player.vel, dt);
    statusA = tugA.update(dt);
    if (statusA === 'done') break;
  }
  const distToRing = tugA.shipPos.distanceTo(tugA.ringPos);
  const idxArrive = ctxA.said.indexOf('arrive');
  const idxThanks = ctxA.said.indexOf('thanks');
  const msOk = statusA === 'done' && distToRing <= 50 && idxArrive >= 0 && idxThanks === idxArrive + 1;
  tugA.dispose();

  // Part B: Cruise form contact
  const ctxB = makeCtx({ pc: true });
  const tugB = new TugEvent(ctxB);
  tugB.start();
  const shipStart = tugB.shipPos.clone();
  ctxB.player.form = 'cruise';
  for (let i = 0; i < 300; i++) {
    ctxB.player.pos.set(0, 0, 35);
    ctxB.player.vel.set(0, 0, -38);
    tugB.update(dt);
  }
  const cruiseMove = tugB.shipPos.distanceTo(shipStart);
  const cruiseOk = cruiseMove <= 2;
  tugB.dispose();

  const ok = msOk && cruiseOk;
  record(
    '(2) tug MS push arrives (arrive->thanks) and cruise contact <= 2 m',
    ok,
    `status=${statusA} dist=${distToRing.toFixed(1)}m cruiseMove=${cruiseMove.toFixed(2)}m said=${JSON.stringify(ctxA.said)}`
  );
}

// (3) Tanks: hitting one tank in the group chain-destroys the whole group;
//            straggler is left and removed by Haru within 3 s after 'straggler'; ends clear -> thanks
{
  const dt = 1 / 60;
  const ctx = makeCtx({ pc: true });
  const ev = new TanksEvent(ctx);
  ev.start();

  const list = ev.props ? ev.props.list : [];
  const countOk = list.length >= 10 && list.length <= 14;
  const first = list.find((t) => !t.straggler);
  const strag = list.find((t) => t.straggler);
  ev.props.hit(first, 1, first.pos);

  let status = 'run';
  let stragSayT = -1;
  let stragDeadT = -1;
  let groupGoneAtStrag = false;

  for (let i = 1; i <= 600; i++) {
    const t = i * dt;
    status = ev.update(dt);
    if (stragSayT < 0 && ctx.said.includes('straggler')) {
      stragSayT = t;
      groupGoneAtStrag = list.every((p) => p.straggler || !p.alive) && strag.alive;
    }
    if (stragDeadT < 0 && strag && !strag.alive) {
      stragDeadT = t;
    }
    if (status === 'done') break;
  }

  const haruDelay = stragSayT >= 0 && stragDeadT >= 0 ? stragDeadT - stragSayT : Infinity;
  const idxClear = ctx.said.indexOf('clear');
  const idxThanks = ctx.said.indexOf('thanks');
  const ok =
    countOk &&
    groupGoneAtStrag &&
    haruDelay <= 3.0 &&
    ctx.wingShots.length === 3 &&
    status === 'done' &&
    idxClear >= 0 &&
    idxThanks === idxClear + 1;

  ev.dispose();
  record(
    '(3) tanks chain destroys group, Haru clears straggler <= 3 s (clear->thanks)',
    ok,
    `n=${list.length} haruDelay=${haruDelay.toFixed(2)}s shots=${ctx.wingShots.length} said=${JSON.stringify(ctx.said)}`
  );
}

// (4) Robot: starts following within 300 m, stops beyond 400 m and says 'wait' once,
//            moving player to tender brings it home with 'home' -> 'thanks'
{
  const dt = 1 / 60;
  const ctx = makeCtx({ pc: true });
  const ev = new RobotEvent(ctx);
  ev.start();

  // Far away (> 300 m): should not follow yet
  ctx.player.pos.set(0, 0, 500);
  for (let i = 0; i < 15; i++) ev.update(dt);
  const notFoundYet = !ctx.said.includes('found');

  // Come within 300 m: starts following, says 'found' then 'follow'
  ctx.player.pos.set(0, 0, 150);
  for (let i = 0; i < 45; i++) ev.update(dt);
  const foundAndFollow =
    ctx.said.includes('found') &&
    ctx.said.includes('follow') &&
    ctx.said.indexOf('found') < ctx.said.indexOf('follow');

  // Jump > 400 m away: stops and says 'wait' once
  ctx.player.pos.set(0, 0, -700);
  for (let i = 0; i < 60; i++) ev.update(dt);
  const waitCount1 = ctx.said.filter((s) => s === 'wait').length;
  const stoppedWaiting = waitCount1 === 1 && ev.robotVel.length() < 2.0;

  // Return within 250 m and lead smoothly to the tender
  ctx.player.pos.copy(ev.robotPos).add(new THREE.Vector3(0, 0, -180));
  const toTender = new THREE.Vector3();
  let status = 'run';
  for (let i = 0; i < 2400; i++) {
    toTender.copy(ev.tenderPos).sub(ctx.player.pos);
    const rem = toTender.length();
    if (rem > 5) {
      ctx.player.pos.addScaledVector(toTender.normalize(), Math.min(rem, 85 * dt));
    }
    status = ev.update(dt);
    if (status === 'done') break;
  }

  const waitCountFinal = ctx.said.filter((s) => s === 'wait').length;
  const idxHome = ctx.said.indexOf('home');
  const idxThanks = ctx.said.indexOf('thanks');
  const ok =
    notFoundYet &&
    foundAndFollow &&
    stoppedWaiting &&
    waitCountFinal === 1 &&
    status === 'done' &&
    idxHome >= 0 &&
    idxThanks === idxHome + 1;

  ev.dispose();
  record(
    '(4) robot follows <= 300 m, waits > 400 m once, docks at tender (home->thanks)',
    ok,
    `status=${status} waitCount=${waitCountFinal} said=${JSON.stringify(ctx.said)}`
  );
}

// (5) Each module: 600 updates allocate no new objects per frame; dispose() removes everything added to scene
{
  const dt = 1 / 60;
  let ok = true;
  let detail = '';

  for (const pc of [true, false]) {
    for (const Cls of [TugEvent, TanksEvent, RobotEvent]) {
      const ctx = makeCtx({ pc });
      const beforeChildren = ctx.scene.children.length;
      const ev = new Cls(ctx);
      ev.start();

      // Keep player stationary away from triggers so we measure steady-state update frames
      ctx.player.pos.set(0, 0, 2000);
      for (let i = 0; i < 5; i++) ev.update(dt);

      const childrenDuring = ctx.scene.children.length;
      const nodesBefore = countSceneNodes(ctx.scene);
      const foesRef = ev.foes;
      const propsRef = ev.props;
      const propListRef = ev.props ? ev.props.list : null;

      let stable = true;
      for (let i = 0; i < 600; i++) {
        ev.update(dt);
        if (
          ctx.scene.children.length !== childrenDuring ||
          ev.foes !== foesRef ||
          ev.props !== propsRef ||
          (ev.props && ev.props.list !== propListRef)
        ) {
          stable = false;
          break;
        }
      }
      const nodesAfter = countSceneNodes(ctx.scene);
      ev.dispose();
      const afterChildren = ctx.scene.children.length;

      if (!stable || nodesBefore !== nodesAfter || afterChildren !== beforeChildren) {
        ok = false;
        detail = `${Cls.id}(pc=${pc}) stable=${stable} nodes=${nodesBefore}->${nodesAfter} children=${beforeChildren}->${afterChildren}`;
        break;
      }
    }
    if (!ok) break;
  }

  record('(5) 600 updates stable (zero per-frame allocations) and dispose() cleans scene', ok, detail);
}

const allPassed = results.every(Boolean);
console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
