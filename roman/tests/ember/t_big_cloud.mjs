// [2026-12-16] EMBER LINE：大きな雲（始めから出てリングを隠す・浮島とリングを広く囲む・中に街の棟なし・渦）／街に出る向き／緑の光の位置／浮島の上面に立てる
// 使い方：node tests/ember/t_big_cloud.mjs <roman のフォルダ（node_modules/three があるところ）>
import fs from 'node:fs';
const R = process.argv[2] || '.';
const THREE = await import(R + '/node_modules/three/build/three.module.js');
globalThis.document = { createElement: () => ({ getContext: () => null, style: {}, appendChild() {} }), body: { appendChild() {} } };
globalThis.Image = class { set src(v) {} };
globalThis.window = { devicePixelRatio: 1, innerWidth: 1, innerHeight: 1, addEventListener() {} };
const ICARUS = R + '/../icarus/index.html';
const srcPath = fs.existsSync(ICARUS) ? ICARUS : new URL('../../../icarus/index.html', import.meta.url).pathname;
globalThis.fetch = async (u) => ({ ok: true, text: async () => fs.readFileSync(String(u).includes('icarus') ? srcPath : R + '/' + u, 'utf8'), json: async () => JSON.parse(fs.readFileSync(R + '/' + u, 'utf8')) });
const { EMBER, EmberLine } = await import(R + '/js/ember/ember_line.js');
const { CloudWall } = await import(R + '/js/ember/cloud_wall.js');
const { DSC, dscRevealStart } = await import(R + '/js/descent.js');
const icarus = await import(R + '/js/dest/icarus.js');

let all = true;
const check = (name, ok, info = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); all = all && ok; };
const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const fakeR = { capabilities: { getMaxAnisotropy: () => 1 }, getPixelRatio: () => 1 };
const D = await icarus.build(THREE, { renderer: fakeR, pc: true });
const W = D.stage.W, WC = EMBER.wall;
const wallPc = new CloudWall(null, { pc: true, center: WC.center, radii: WC.radii, thick: WC.thick, swirl: WC.swirl, twist: WC.twist });
const wallPh = new CloudWall(null, { pc: false, center: WC.center, radii: WC.radii, thick: WC.thick, swirl: WC.swirl, twist: WC.twist });

// 1. 浮島とリングを、内側の空間で余裕をもって囲む
{
  let minM = Infinity;
  for (const I of W.ISL) for (let a = 0; a < 6.283; a += 0.2) {
    const p = V([I.x + Math.cos(a) * I.R, I.y, I.z + Math.sin(a) * I.R]);
    const k = Math.hypot((p.x - WC.center[0]) / wallPc.innerRadii.x, (p.y - WC.center[1]) / wallPc.innerRadii.y, (p.z - WC.center[2]) / wallPc.innerRadii.z);
    minM = Math.min(minM, (1 - k) * wallPc.innerRadii.x);
  }
  const ringIn = [0, 1.57, 3.14, 4.71].every(a => wallPc.inside(V([EMBER.ring[0] + Math.cos(a) * EMBER.ringR, EMBER.ring[1] + Math.sin(a) * EMBER.ringR, EMBER.ring[2]])));
  check('islands_and_ring_inside_with_room', minM > 400 && ringIn, `浮島の縁から内側の雲まで少なくとも ${minM.toFixed(0)}m`);
  const yTop = WC.center[1] + WC.radii[1], yBot = WC.center[1] - WC.radii[1];
  check('tall_cloud', yBot < 0 && yTop > 2000, `雲の上下 ${yBot}〜${yTop}m`);
}
// 2. 渦（PC・スマホとも）、塊の数
{
  const pu = (w) => w.group.children.find(m => m.material && m.material.uniforms && m.material.uniforms.uMap && m.geometry.instanceCount > 100);
  const a = pu(wallPc), b = pu(wallPh);
  check('swirl_uniforms', wallPc._shellMats.every(m => m.uniforms.uSwirl.value > 0) && a.material.uniforms.uSwirl.value > 0 && b.material.uniforms.uSwirl.value > 0);
  check('puff_counts', a.geometry.instanceCount <= 1800 && b.geometry.instanceCount <= 400 && a.geometry.instanceCount > 720, `PC ${a.geometry.instanceCount}・スマホ ${b.geometry.instanceCount}`);
  const def = new CloudWall(null, { pc: true });
  check('default_wall_unchanged', def.radii.x === 1150 && def.thick === 260 && def.swirl === 0);
}
// 3. 街の棟：雲の円の中は出ない（当たり判定も）・外は出る
{
  const cnt = (x, z) => W.blockInfo(Math.round(x / W.BP), Math.round(z / W.BP));
  let before = 0; for (let x = -1500; x <= 1500; x += 100) for (let z = -5300; z <= -2300; z += 100) before += cnt(x + WC.center[0], z);
  D.stage.setVoid([WC.center[0], WC.center[2], WC.voidR]);
  let inside = 0; for (let x = -1500; x <= 1500; x += 100) for (let z = -5300; z <= -2300; z += 100) inside += cnt(x + WC.center[0], z);
  let out = 0; for (let x = 2600; x <= 3600; x += 100) for (let z = -4400; z <= -3400; z += 100) out += cnt(x, z);
  const fixedN = D.stage.targets.filter(T => !T.dead).reduce((n, T) => n + T.boxes.length, 0);
  const boxes = D.boxesAt(-80, -3880).slice(0, -fixedN || undefined);   // 街の棟の箱だけ（浮島・遺構の箱は後ろに付く）
  check('void_inside_cloud', before > 50 && inside === 0 && out > 20 && boxes.length === 0, `中の棟 ${before}→${inside}、外 ${out}`);
  D.stage.setVoid(null);
  let back = 0; for (let x = -1500; x <= 1500; x += 100) for (let z = -5300; z <= -2300; z += 100) back += cnt(x + WC.center[0], z);
  check('void_cleared', back === before);
}
// 4. 浮島の上面に立てる（縁でも沈まない）
{
  let ok = true, info = '';
  for (const I of W.ISL) for (const f of [0, 0.5, 0.9]) {
    const x = I.x + I.R * f, z = I.z, top = I.y + 0.07 * I.R * Math.sqrt(1 - f * f);
    const g = D.ground(x, z, top + 30), under = D.ground(x, z, I.y - 120);
    if (Math.abs(g - top) > 0.01 || under !== 0) { ok = false; info = `島 ${I.x},${I.z} f=${f} g=${g} top=${top}`; }
  }
  check('island_tops_are_ground', ok && D.ground(-50, 2000, 200) === 0, info);
}
// 5. 街に出る向き：リング（大きな雲）は真正面にない。出た位置は雲の外
{
  const yaw = DSC.arriveYaw * Math.PI / 180, fw = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const e = DSC.arriveEnd, toR = new THREE.Vector3(EMBER.ring[0] - e[0], 0, EMBER.ring[2] - e[2]).normalize();
  const ang = Math.acos(fw.dot(toR)) * 180 / Math.PI;
  const rs = dscRevealStart();
  const dir = new THREE.Vector3(e[0] - rs[0], 0, e[2] - rs[2]).normalize();
  check('arrive_heading_off_ring', ang > 50 && dir.dot(fw) > 0.999 && !wallPc.inside(V(e)) && wallPc.whiteness(V(e)) === 0, `リングまでの角度 ${ang.toFixed(0)}°`);
}
// 6. 緑の光：最初は雲の外に出て雲の中へ入る／追う光は修理の位置（出た位置から 1km 以上先）から雲の中へ
{
  const e = V(DSC.arriveEnd), m = V(EMBER.repairAt[2]), last = V(EMBER.guidePath[EMBER.guidePath.length - 1]);
  const kOut = (p) => Math.hypot((p.x - WC.center[0]) / WC.radii[0], (p.y - WC.center[1]) / WC.radii[1], (p.z - WC.center[2]) / WC.radii[2]);
  check('glimpse_outside_then_in', kOut(V(EMBER.glimpseAt)) > 1 && wallPc.whiteness(V(EMBER.glimpseTo)) > 0);
  check('chase_from_far_into_cloud', m.distanceTo(e) > 1000 && kOut(m) > 1.3 && wallPc.whiteness(last) > 0 && EMBER.guidePath.slice(0, -1).every(p => kOut(V(p)) > 1));
}
// 7. 雲は街に出たときから出ている。払えるのは雲の壁の場面だけ
{
  const player = { pos: V(DSC.arriveEnd), vel: new THREE.Vector3(0, 0, -100), quat: new THREE.Quaternion(), angVel: new THREE.Vector3() };
  const voids = [];
  const stage = { W, setVoid: (v) => voids.push(v), setReturnMood() {}, getSunState(o) { return o; } };
  const ember = new EmberLine({ scene: new THREE.Scene(), player, radio: { busy: () => false, external: () => true, clear() {} }, audio: {}, bgm: {}, weapons: { setNarrow() {}, locked: () => false },
    hostiles: { swarm: [], wardens: [], propList: [], swGroups: [], setActive() {} }, propMux: { add() {}, remove() {} }, descent: { phase: 'off', nav: { i: 0 } }, explosions: { spawn() {} }, shake: { add() {} }, pc: true, playerR: 6.5, mode: () => 'flight', toEpisodes() {} });
  await new Promise(r => setTimeout(r, 60));
  ember.begin(); ember.arrived({ base: new THREE.Vector3(), stage });
  ember.update(1 / 60, '');
  const shown = ember.wallState === 'shown' && ember.wall._fade.value === 1 && voids.length === 1 && voids[0][2] === WC.voidR;
  const P = V([575, 700, -1300]), Dr = V([-0.1, 0, -1]).normalize();
  ember.phase = 'city'; ember.beam(P, Dr, 5000, false); const keep = ember.wallState === 'shown';
  ember.phase = 'wall'; ember.beam(P, Dr, 5000, false); const cleared = ember.wallState === 'out';
  ember.stop(); const restored = voids[voids.length - 1] === null;
  check('wall_from_start_and_clear_only_in_wall_phase', shown && keep && cleared && restored, `shown=${shown} keep=${keep} cleared=${cleared} restored=${restored}`);
}
// 8. 時刻：街に出たら午後、場面とともに進み、浮島に降りると夕陽（215）。戻らない。止めると元の進みへ
{
  let tod = 'none', snap = false; const sets = [];
  const stage = { W, setVoid() {}, setReturnMood() {}, getSunState(o) { return o; }, setTod: (v, s) => { tod = v; if (s) snap = true; sets.push(v); } };
  const player = { pos: V(DSC.arriveEnd), vel: new THREE.Vector3(0, 0, -100), quat: new THREE.Quaternion(), angVel: new THREE.Vector3() };
  const ember = new EmberLine({ scene: new THREE.Scene(), player, radio: { busy: () => false, external: () => true, clear() {} }, audio: {}, bgm: {}, weapons: { setNarrow() {}, locked: () => false },
    hostiles: { swarm: [], wardens: [], propList: [], swGroups: [], setActive() {} }, propMux: { add() {}, remove() {} }, descent: { phase: 'off', nav: { i: 0 } }, explosions: { spawn() {} }, shake: { add() {} }, pc: false, playerR: 6.5, mode: () => 'flight', toEpisodes() {} });
  await new Promise(r => setTimeout(r, 60));
  ember.begin(); ember.arrived({ base: new THREE.Vector3(), stage });
  const t0 = tod, s0 = snap;
  for (let i = 0; i < 600; i++) ember._tod(0.1);   // 街で60秒
  const tCity = tod;
  ember.phase = 'wall'; for (let i = 0; i < 2000; i++) ember._tod(0.1);
  const tWall = tod;
  ember.phase = 'discover'; ember.forced = 'landed'; for (let i = 0; i < 2000; i++) ember._tod(0.1);
  const tLand = tod;
  ember.phase = 'city'; ember.forced = null; ember._tod(0.1); const noBack = tod === tLand;
  let mono = true; for (let i = 1; i < sets.length; i++) if (sets[i] != null && sets[i - 1] != null && sets[i] < sets[i - 1]) mono = false;
  ember.stop(); const cleared = tod === null;
  check('time_to_sunset', s0 && t0 === EMBER.tod.start && tCity > t0 && tCity <= EMBER.tod.city && tWall === EMBER.tod.wall && tLand === 215 && noBack && mono && cleared, `街に出た ${t0} → 60秒後 ${tCity.toFixed(1)} → 雲 ${tWall} → 浮島 ${tLand}`);
}
// 9. 視線：強制移動中だけ、場面ごとの見せたいもの（光を失う1機目・残骸・作業中の機体・リング）を返す
{
  const player = { pos: V(DSC.arriveEnd), vel: new THREE.Vector3(), quat: new THREE.Quaternion(), angVel: new THREE.Vector3() };
  const ember = new EmberLine({ scene: new THREE.Scene(), player, radio: { busy: () => false, external: () => true, clear() {} }, audio: {}, bgm: {}, weapons: { setNarrow() {}, locked: () => false },
    hostiles: { swarm: [], wardens: [], propList: [], swGroups: [], setActive() {} }, propMux: { add() {}, remove() {} }, descent: { phase: 'off', nav: { i: 0 } }, explosions: { spawn() {} }, shake: { add() {} }, pc: true, playerR: 6.5, mode: () => 'flight', toEpisodes() {} });
  await new Promise(r => setTimeout(r, 60));
  ember.begin(); ember.arrived({ base: new THREE.Vector3(10, 0, 0), stage: { W, setVoid() {}, setReturnMood() {}, getSunState(o) { return o; }, setTod() {} } });
  const none = ember.lookTarget() === null;
  ember.phase = 'discover'; ember.forced = 'landed'; ember._ringScene();
  const ring = ember.lookTarget(), ringOk = ring && Math.abs(ring.pos.x - (EMBER.ring[0] + 10)) < 1e-6;
  ember.said.add('discover'); ember.said.add('discover_repair'); ember.said.add('retire_first'); ember.drones.retire('ring0');
  const r0 = ember.drones.list.find(x => x.id === 'ring0'), lt = ember.lookTarget();
  const fallOk = r0 && lt && lt.pos.distanceTo(new THREE.Vector3(r0.pos.x + 10, r0.pos.y, r0.pos.z)) < 1e-6 && lt.max > 1.3;
  ember.said.add('wreck_seen'); const wr = ember.lookTarget(), wrOk = wr && Math.abs(wr.pos.y - EMBER.wreckAt[1]) < 1e-6;
  ember.phase = 'return'; const off = ember.lookTarget() === null;
  check('look_targets', none && ringOk && fallOk && wrOk && off, `none=${none} ring=${!!ringOk} fall=${!!fallOk} wreck=${!!wrOk} off=${off}`);
}
console.log('ALL_PASSED=' + all);
process.exit(0);
