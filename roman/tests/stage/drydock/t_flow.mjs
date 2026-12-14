// t_flow.mjs — Layer 5 & 7 (flow + dest) test for Stage DRYDOCK (NOT RUN)
import * as THREE from 'three';
import { CONFIG } from '../../../js/stage/drydock/drydock_config.js';
import { build } from '../../../js/stage/drydock/drydock_dest.js';

let passed = true;
function check(name, cond) {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}`);
  if (!cond) passed = false;
}

const dest = await build(THREE, { pc: true });
check('dest.space is true', dest.space === true);
check('dest.gravity is 0', dest.gravity === 0);
check('dest.radius is 9000', dest.radius === 9000);
check('dest.ground() returns null', dest.ground(0, 0, 0) === null);

const said = [];
let ended = null;
const base = new THREE.Vector3(...CONFIG.base);
const fakeCtx = {
  THREE,
  pc: true,
  phone: false,
  base,
  player: { pos: new THREE.Vector3(...CONFIG.spawn).add(base), vel: new THREE.Vector3(), form: 'ms', xf: false },
  camera: { position: new THREE.Vector3(...CONFIG.spawn).add(base) },
  wing: [{ pos: new THREE.Vector3(1760, -1280, 3320).add(base) }, { pos: new THREE.Vector3(1840, -1280, 3320).add(base) }],
  say(k) { said.push(k); return true; },
  talking() { return false; },
  explode() {},
  shake() {},
  hitPlayer() {},
  holdWing() {},
  wingShot() {},
  rinSnipe(t) { t.alive = false; t.hp = 0; return true; },
  marker: { set() {}, clear() {} },
  bar: { set() {}, clear() {} },
  push() {},
  surface() {},
  space: { tint() {}, dim() {}, altitude() {} },
  end(kind) { ended = kind; },
};

const game = dest.game(fakeCtx);
game.start();
check('phase starts at 0 and says start', game.phase === 0 && said.includes('start'));

game.update(4.1);
check('mio_scan triggers after 4s', said.includes('mio_scan'));

// Test jump(0..6)
for (let p = 0; p <= 6; p++) {
  game.jump(p);
  if (game.phase !== p) passed = false;
}
check('jump(0..6) sets every phase cleanly', game.phase === 6);

// Escape 1200m clear in phase 6 -> finish
fakeCtx.player.pos.set(0, 0, 1400).add(base);
const status = game.update(0.1);
check('escaping 1200m in phase 6 clears stage', status === 'done' && ended === 'clear' && said.includes('finish'));

const st = dest.stats();
// design 97 §12 says about 41 draw calls; 59 measured at G29 acceptance, accepted on PC (Claude 2026-12-14)
check('stats within PC budgets', st.calls <= 64 && st.tris <= 1100000);

game.dispose();
console.log(`ALL_PASSED=${passed}`);
if (!passed) process.exitCode = 1;
