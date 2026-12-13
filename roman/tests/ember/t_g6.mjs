import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import * as THREE from 'three';

// Minimal headless DOM shim for Node execution
function makeEl(tag = 'div') {
  const el = {
    tagName: tag.toUpperCase(),
    id: '',
    className: '',
    textContent: '',
    style: {},
    children: [],
    parentNode: null,
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    appendChild(child) { child.parentNode = this; this.children.push(child); return child; },
    insertBefore(child) { child.parentNode = this; this.children.push(child); return child; },
    remove() {},
    querySelector(sel) {
      const cls = sel.startsWith('.') ? sel.slice(1) : sel;
      for (const c of this.children) {
        if (c.className === cls || c.id === cls) return c;
      }
      return null;
    },
    getContext() {
      return {
        createRadialGradient() { return { addColorStop() {} }; },
        fillRect() {},
      };
    },
  };
  let html = '';
  Object.defineProperty(el, 'innerHTML', {
    get() { return html; },
    set(v) {
      html = String(v);
      el.children.length = 0;
      const re = /<div\s+class="([^"]+)"[^>]*><\/div>/g;
      let m;
      while ((m = re.exec(html))) {
        const child = makeEl('div');
        child.className = m[1];
        el.appendChild(child);
      }
    },
  });
  return el;
}

const fakeBody = makeEl('body');
const fakeHud = makeEl('div');
fakeHud.id = 'hud';
fakeBody.appendChild(fakeHud);

globalThis.document = {
  body: fakeBody,
  head: makeEl('head'),   // [Claude] m1_nav.js が head に style を足すため
  createElement(tag) { return makeEl(tag); },
  getElementById(id) { return id === 'hud' ? fakeHud : null; },
};
globalThis.innerWidth = 1280;
globalThis.innerHeight = 720;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const hostilesPath = path.resolve(__dirname, '../../js/hostiles.js');
const descentPath = path.resolve(__dirname, '../../js/descent.js');

const { Hostiles } = await import('../../js/hostiles.js');
const { Descent, DSC } = await import('../../js/descent.js');
const { rng } = await import('../../js/util.js');
const { SPREAD } = await import('../../js/hakoniwa.js');

const results = [];
function check(num, name, fn) {
  try {
    const detail = fn();
    results.push({ num, ok: true });
    console.log(`[${num}] PASS: ${name}${detail ? ' — ' + detail : ''}`);
  } catch (err) {
    results.push({ num, ok: false });
    console.log(`[${num}] FAIL: ${name} — ${err.message}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function near(a, b, eps = 1e-6) {
  return Math.abs(a - b) <= eps;
}

// 1. Default Hostiles(scene) matches original snapshot positions
check(1, 'new Hostiles(scene) default positions snapshot', () => {
  const ORIG_SWARMS = [
    { c: [-2700, 150, -3300], n: 6 },
    { c: [1700, 450, 3600], n: 8 },
    { c: [5100, 400, -3600], n: 6 },
    { c: [1700, 900, -5700], n: 6 },
  ];
  const ORIG_WARDENS = [
    { c: [-3000, -150, -3700] },
    { c: [2900, 450, 4500] },
    { c: [4300, 750, -4500] },
  ];
  const ORIG_PROPS = [
    { c: [-1700, -250, -1800], n: 10, sig: 260 },
    { c: [2000, 250, 3000], n: 10, sig: 320 },
    { c: [-1600, 550, 2200], n: 8, sig: 280 },
    { c: [5300, 650, -1600], n: 8, sig: 280 },
  ];
  const r = rng(1213);
  const expSwarm = [];
  for (const g of ORIG_SWARMS) {
    const home = new THREE.Vector3(...g.c).multiplyScalar(SPREAD);
    for (let i = 0; i < g.n; i++) {
      const off = new THREE.Vector3((r() - 0.5) * 160, (r() - 0.5) * 80, (r() - 0.5) * 160);
      r(); // ph
      expSwarm.push(home.clone().add(off));
    }
  }
  const expWardens = [];
  for (const o of ORIG_WARDENS) {
    r(); // ph
    expWardens.push(new THREE.Vector3(...o.c).multiplyScalar(SPREAD));
  }
  const expProps = [];
  for (const g of ORIG_PROPS) {
    const c = new THREE.Vector3(...g.c).multiplyScalar(SPREAD);
    for (let i = 0; i < g.n; i++) {
      const tank = i % 3 === 2;
      r(); r(); r(); r(); // rot x,y,z + spin
      if (!tank) r(); // crate color
      expProps.push(c.clone());
    }
  }

  const scene = new THREE.Scene();
  const h = new Hostiles(scene);
  assert(h.swarm.length === expSwarm.length, `swarm count ${h.swarm.length} !== ${expSwarm.length}`);
  assert(h.wardens.length === expWardens.length, `warden count ${h.wardens.length} !== ${expWardens.length}`);
  assert(h.propList.length === expProps.length, `prop count ${h.propList.length} !== ${expProps.length}`);
  for (let i = 0; i < expSwarm.length; i++) {
    assert(h.swarm[i].pos.distanceTo(expSwarm[i]) < 1e-6, `swarm[${i}] mismatch`);
  }
  for (let i = 0; i < expWardens.length; i++) {
    assert(h.wardens[i].pos.distanceTo(expWardens[i]) < 1e-6, `warden[${i}] mismatch`);
  }
  for (let i = 0; i < expProps.length; i++) {
    assert(h.propList[i].pos.distanceTo(expProps[i]) < 1e-6, `prop[${i}] mismatch`);
  }
  return `swarm=${expSwarm.length}, wardens=${expWardens.length}, props=${expProps.length}`;
});

// 2. Custom cfg counts, buffer sizing, respawn: false, countAlive, allDown
check(2, 'new Hostiles(scene, cfg) custom layout & respawn:false', () => {
  const scene = new THREE.Scene();
  const cfg = {
    swarms: [{ c: [1000, 100, 1000], n: 5 }, { c: [-1000, 200, -1000], n: 5 }],
    wardens: [{ c: [500, 300, 500] }],
    props: [{ c: [0, 50, 500], n: 6, sig: 200 }],
    spread: 1,
    safeR: 0,
    respawn: false,
    seed: 42,
  };
  const h = new Hostiles(scene, cfg);
  assert(h.swarm.length === 10, `expected 10 swarm, got ${h.swarm.length}`);
  assert(h.wardens.length === 1, `expected 1 warden, got ${h.wardens.length}`);
  assert(h.propList.length === 6, `expected 6 props, got ${h.propList.length}`);
  assert(h.swBody.count === 10 && h.swWing.count === 10, 'swarm instanced buffer count mismatch');
  assert(h.swEyePos.length === 30, `swEyePos length ${h.swEyePos.length} !== 30`);
  assert(h.crates.count + h.tanks.count === 6, 'prop instanced buffer count mismatch');

  let alive = h.countAlive();
  assert(alive.swarm === 10 && alive.warden === 1, 'initial countAlive mismatch');
  assert(!h.allDown(), 'allDown should be false initially');

  h.setActive(true);
  h.kill(h.swarm[0]);
  const player = { pos: new THREE.Vector3(9000, 0, 9000), vel: new THREE.Vector3() };
  for (let i = 0; i < 1200; i++) h.update(0.1, player, 6.5, true);
  assert(!h.swarm[0].alive, 'killed swarm drone respawned despite respawn:false');
  alive = h.countAlive();
  assert(alive.swarm === 9 && alive.warden === 1, `expected 9/1 alive, got ${alive.swarm}/${alive.warden}`);

  for (const d of h.swarm) if (d.alive) h.kill(d);
  for (const w of h.wardens) if (w.alive) h.kill(w);
  assert(h.allDown(), 'allDown should be true after all killed');
  return 'counts=10/1/6, dead after 120s, allDown=true';
});

// 3. lightsOn(false) then lightsOn(true)
check(3, 'lightsOn(false) then lightsOn(true) switches all glows on in same update', () => {
  const scene = new THREE.Scene();
  const h = new Hostiles(scene, {
    swarms: [{ c: [500, 100, 500], n: 4 }],
    wardens: [{ c: [600, 100, 600] }],
    props: [],
    spread: 1,
    safeR: 0,
    respawn: false,
  });
  h.setActive(true);
  const player = { pos: new THREE.Vector3(500, 100, 550), vel: new THREE.Vector3() };

  h.lightsOn(false);
  assert(h.swEyes.visible === false, 'swEyes should be hidden when lightsOn(false)');
  assert(h.wardens.every(w => !w.eye.visible && !w.glow.visible), 'warden glows should be hidden');
  const p0 = h.swarm[0].pos.clone();
  h.update(0.1, player, 6.5, true);
  assert(h.swarm[0].pos.distanceTo(p0) === 0, 'swarm drone moved while lightsOn(false)');

  h.lightsOn(true);
  h.update(0.016, player, 6.5, true);
  assert(h.swEyes.visible === true, 'swEyes should be visible on same update after lightsOn(true)');
  assert(h.wardens.every(w => w.eye.visible && w.glow.visible), 'warden glows should be visible on same update');
  return 'hidden+still on false, all visible on true';
});

// 4. wake('all') makes all swarm drones chase even with player 5 km away
check(4, "wake('all') chases player 5 km away on next update", () => {
  const scene = new THREE.Scene();
  const h = new Hostiles(scene, {
    swarms: [{ c: [0, 0, 0], n: 5 }, { c: [200, 0, 0], n: 5 }],
    wardens: [{ c: [100, 0, 0] }],
    props: [],
    spread: 1,
    safeR: 0,
    respawn: false,
  });
  h.setActive(true);
  const player = { pos: new THREE.Vector3(5000, 0, 0), vel: new THREE.Vector3() };
  h.wake('all');
  h.update(0.016, player, 6.5, true);
  assert(h.swarm.every(d => d.chase === true), 'not all swarm drones chasing after wake("all")');
  assert(h.wardens.every(w => w.aware === true), 'not all wardens aware after wake("all")');
  return '10/10 swarm chasing, 1/1 warden aware at 5km';
});

// 5. Descent without opts (3.4s) and with { burnHold: 20 } (25s ± 0.1, hold white < 0.35 & edge >= 0.85)
check(5, 'Descent default 3.4s & burnHold:20 (25s, glow bounds, shake, ready wait)', () => {
  const scene = new THREE.Scene();
  const d = new Descent({ scene, hud: {} });
  const player = { pos: new THREE.Vector3(0, 0, 0), vel: new THREE.Vector3(), quat: new THREE.Quaternion() };   // [G7 合体] 自動降下が機体の向きと速さも動かす

  // Default (no opts)
  d.begin(null);
  const pre = d.update(0.05, player, true);
  assert(pre.shake === 0 && pre.hold === false && pre.phaseT === 0, 'pre-flame values should be 0/false');
  Object.defineProperty(d.nav, "done", { value: true, configurable: true });   // [Claude] M1Nav の done は getter なので上書きで済ませる
  let elapsed = 0;
  let goAt = null;
  const dt = 0.05;
  for (let i = 0; i < 200; i++) {
    const r = d.update(dt, player, true);
    elapsed += dt;
    if (r.go) { goAt = elapsed; break; }
  }
  assert(goAt !== null && near(goAt, DSC.burn, 0.1), `default go at ${goAt}s, expected ${DSC.burn}s ± 0.1`);

  // With { burnHold: 20 }
  delete d.nav.done;   // [Claude] 前の確認で上書きした done を元の getter に戻す
  d.begin(null, { burnHold: 20 });
  const pre2 = d.update(0.05, player, true);
  assert(pre2.shake === 0 && pre2.hold === false, 'pre-flame shake/hold should be 0/false');
  Object.defineProperty(d.nav, "done", { value: true, configurable: true });   // [Claude] M1Nav の done は getter なので上書きで済ませる
  elapsed = 0;
  goAt = null;
  let sawHold = false;
  let maxHoldWhite = 0;
  let minHoldEdge = 1;
  for (let i = 0; i < 1000; i++) {
    const r = d.update(dt, player, true);
    elapsed += dt;
    if (r.phaseT >= d.rampT && r.phaseT <= d.rampT + d.holdT) {   // [G7 合体] ホールド帯は phaseT で判定（G7 では r.hold は ready 待ちのときだけ）
      sawHold = true;
      assert(r.burn >= 0.8, `burn dropped to ${r.burn} during hold`);
      const edge = parseFloat(d.el.style.opacity);
      const white = parseFloat(d.w.style.opacity);
      if (white > maxHoldWhite) maxHoldWhite = white;
      if (edge < minHoldEdge) minHoldEdge = edge;
      assert(r.shake > 0.2, `shake too weak during hold: ${r.shake}`);   // [G7 合体] 揺れは炎に合わせて揺らぐ
    }
    if (r.go) { goAt = elapsed; break; }
  }
  assert(goAt !== null && near(goAt, 25.0, 0.1), `burnHold:20 go at ${goAt}s, expected 25.0s ± 0.1`);
  assert(sawHold, 'never entered hold state');
  assert(maxHoldWhite < 0.35, `hold white reached ${maxHoldWhite} (>= 0.35)`);
  assert(minHoldEdge >= 0.85, `hold edge dropped to ${minHoldEdge} (< 0.85)`);

  // Reveal shake falls
  const rev1 = d.update(0.5, player, true);
  const rev2 = d.update(1.5, player, true);
  assert(rev2.shake < rev1.shake, 'shake should fall during reveal');

  // Waiting for city to load (ready=false)
  delete d.nav.done;   // [Claude]
  d.begin(null, { burnHold: 2 });
  Object.defineProperty(d.nav, "done", { value: true, configurable: true });   // [Claude] M1Nav の done は getter なので上書きで済ませる
  for (let i = 0; i < 160; i++) {
    const r = d.update(0.05, player, false);
    assert(!r.go, 'go must not trigger while ready=false');
  }
  assert(d.phase === 'burn', 'should stay in burn while waiting for ready');
  let released = false;
  for (let i = 0; i < 120; i++) {   // [G7 合体] 準備ができてから白飛び（peak）を演じてから go
    if (d.update(0.05, player, true).go) { released = true; break; }
  }
  assert(released, 'go should trigger once ready becomes true');

  return `default=${DSC.burn}s, hold20=${goAt.toFixed(2)}s, maxW=${maxHoldWhite.toFixed(3)}, minE=${minHoldEdge.toFixed(3)}`;
});

// 6. node --check passes for both files
check(6, 'node --check passes for hostiles.js and descent.js', () => {
  execFileSync(process.execPath, ['--check', hostilesPath], { stdio: 'pipe' });
  execFileSync(process.execPath, ['--check', descentPath], { stdio: 'pipe' });
  return 'syntax OK';
});

const allPassed = results.every(r => r.ok);
console.log(`ALL_PASSED=${allPassed}`);
process.exitCode = allPassed ? 0 : 1;
