// STARMINE の通し（本物の three・画面なし）。使い方：node tests/stage/starmine/starmine.test.mjs（three が見つかること）
import * as THREE from 'three';
import { build } from '../../../js/stage/starmine/starmine_dest.js';
import { SM } from '../../../js/stage/starmine/starmine_config.js';
let ok = true; const T = (n, c, d = '') => { if (!c) ok = false; console.log(`${c ? 'PASS' : 'FAIL'} ${n}${d ? ' — ' + d : ''}`); };
async function run(shoot, follow, pc = true) {
  const b = await build(THREE, { pc, phone: !pc }), base = new THREE.Vector3(360000, 0, -360000); let ends = 0, hits = 0;
  const player = { pos: new THREE.Vector3(...b.spawn).add(base), vel: new THREE.Vector3(), form: 'cruise', xf: 0 }, cam = { position: player.pos, quaternion: new THREE.Quaternion() };
  const g = b.game({ THREE, base, pc, player, camera: cam, scene: new THREE.Group(), marker: { set() {}, clear() {} }, bar: { set() {}, clear() {} }, space: { tint() {}, altitude() {} }, push() {}, surface() {}, shake() {}, explode() {}, hitPlayer() { hits++; }, end() { ends++; }, sfx: null });
  g.start(); const dt = 1 / 30, seen = new Set(); let maxFw = 0, t = 0, u = -0.02; const out = new THREE.Vector3();
  const foes0 = g.foes.length;
  for (; t < 400 && !g.done; t += dt) {
    seen.add(g.phase);
    if (follow && g.phase === 0) { u = Math.min(1.02, u + 420 * dt / g.path.getLength()); const p = u < 0 ? out.copy(g.path.getPointAt(0)).addScaledVector(g.path.getTangentAt(0), u * g.path.getLength()) : u <= 1 ? g.path.getPointAt(u) : out.copy(g.path.getPointAt(1)).addScaledVector(g.path.getTangentAt(1), 420 * (u - 1) * 30 + 5); player.pos.copy(p).add(base); }
    else if (g.phase >= 2 || !follow) player.pos.set(...SM.view).add(base);
    if (shoot && g.foes.length && Math.random() < 0.12) { const s = g.foes.find(x => x.localPos.distanceTo(out.copy(player.pos).sub(base)) < 2500); if (s) g.kill(s); }
    g.update(dt); maxFw = Math.max(maxFw, g.fw.active);
  }
  const r = { lit: g.lit, total: g.total, ends, hits, t, maxFw, seen: [...seen], best: g.bestChain, rank: g.rank(), foes0, gates: g.gates.filter(x => x.state === 'lit').length, fired: g.fw.fired };
  const p = g.path.getSpacedPoints(200); r.clear = Math.min(...b.belt.rocks._rocks.filter(x => x.alive).map(x => Math.min(...p.map(q => q.distanceTo(x.pos) - x.radius))));
  g.dispose(); b.dispose(); return r;
}
const A = await run(true, true); T('道をたどって撃つと最後まで進む', A.ends === 1 && A.seen.length === 6, JSON.stringify(A));
T('輪は全部くぐれる', A.gates === SM.gates, `${A.gates}/${SM.gates}`); T('借りた舞台の敵は出ない（標的は花火玉だけ）', A.foes0 === A.total - SM.gates - SM.ringShells - SM.big.n);
T('道は岩から離れている', A.clear >= 150, A.clear.toFixed(0) + 'm'); T('点火数は総数を超えない', A.lit <= A.total);
const P = await run(true, true, false); T('スマホの設定でも最後まで', P.ends === 1, `同時の花火 ${P.maxFw}`);
const B = await run(false, true); T('一発も撃たなくても終わる', B.ends === 1 && B.lit === SM.gates, `点火 ${B.lit} ${B.t.toFixed(0)}秒`);
console.log('ALL_PASSED=' + ok); process.exit(ok ? 0 : 1);
