// PERIHELION の通し（本物の three・画面なし）。使い方：node tests/stage/perihelion/perihelion.test.mjs（three が見つかること）
import * as THREE from 'three';
import { build } from '../../../js/stage/perihelion/perihelion_dest.js';
import { PH } from '../../../js/stage/perihelion/perihelion_config.js';
import { surf } from '../../../js/stage/perihelion/perihelion_ice.js';
let ok = true; const T = (n, c, d = '') => { if (!c) ok = false; console.log(`${c ? 'PASS' : 'FAIL'} ${n}${d ? ' — ' + d : ''}`); };
/** mode：'fly'＝低く飛んで噴き口も撃つ／'shoot'＝離れて極太を撃つだけ／'idle'＝何もしない／'dive'＝核へ突っ込み続ける */
async function run(mode, pc = true) {
  const b = await build(THREE, { pc, phone: !pc }), base = new THREE.Vector3(-360000, 0, -360000); let ends = 0, hits = 0, minAlt = 1e9; const bars = new Set();
  const player = { pos: new THREE.Vector3(...b.spawn).add(base), vel: new THREE.Vector3(), form: 'cruise', xf: 0 }, scene = new THREE.Group(); scene.add(b.group);
  const n0 = b.group.children.length, g = b.game({ THREE, base, pc, phone: !pc, player, camera: { position: player.pos, quaternion: new THREE.Quaternion() }, scene, wing: [], marker: { set() {}, clear() {} }, bar: { set(v, l) { bars.add(l.replace(/\d+/g, '#')); if (!(v >= 0 && v <= 1.0001)) ok = false; }, clear() {} }, space: { tint() {} }, push(x, y, z) { player.vel.x += x / 30; player.vel.y += y / 30; player.vel.z += z / 30; }, surface() {}, shake() {}, fogRange() {}, hitPlayer() { hits++; }, end() { ends++; }, sfx: null });
  g.start(); const dt = 1 / 30, seen = [], foes0 = g.foes.length, notFoe = g.foes.every(f => f.stage && f.notFoe); let t = 0; const p = new THREE.Vector3(), q = new THREE.Vector3(), o = new THREE.Vector3(), dir = new THREE.Vector3(), foesAfter = [];
  for (; t < 400 && !g.done; t += dt) {
    if (!seen.includes(g.phase)) seen.push(g.phase); p.copy(player.pos).sub(base);
    if (mode === 'fly') {
      const near = g.foes.find(s => s.localPos.distanceTo(p) < 700); if (g.phase === 1 && near) g.kill(near); g.aiRoute(p.x, p.y, p.z, 500, o);
      player.vel.copy(o.sub(p)).setLength(300);
    } else if (mode === 'dive') player.vel.copy(p).setLength(-800);
    else if (mode === 'shoot' && g.phase <= 1) { dir.set(Math.sin(t * 1.3) * 2400, Math.cos(t * 0.9) * 1500, 0).sub(p).normalize(); const L = g.beamClip(p, dir, 9000); g.beam(p, dir, L, 18, false); }
    player.pos.addScaledVector(player.vel, dt); g.update(dt); if (g.phase >= 2) foesAfter.push(g.foes.length); p.copy(player.pos).sub(base); surf(p, o); minAlt = Math.min(minAlt, p.length() - o.length());
  }
  const r = { mode, ends, hits, t: +t.toFixed(0), seen, foes0, notFoe, foesAfter: Math.max(...foesAfter), ratio: +g.result.ratio.toFixed(2), rank: g.result.rank, opened: g.result.opened, all: g.ice.t.every(x => x < 1e8), minAlt: +minAlt.toFixed(1), amt: g.fx.u.uAmt.value.map(x => +x.toFixed(2)) };
  g.dispose(); r.clean = b.group.children.length === n0; const g2 = b.game({ THREE, base, pc, player, camera: null, marker: null, bar: null, sfx: null, end() {} }); g2.start(); g2.update(dt); r.again = g2.phase === 0 && g2.ice.woken === 0; b.dispose(); return r;
}
const A = await run('fly'); T('低く飛んで撃つと最後まで進む', A.ends === 1 && A.seen.length === 5, JSON.stringify(A));
T('ふつうに飛べば7割以上が目覚める', A.ratio >= 0.7, String(A.ratio)); T('2〜4分で終わる', A.t >= 90 && A.t <= 240, A.t + '秒');
T('標的は噴き口だけで、敵に数えない', A.foes0 === PH.vents.n && A.notFoe && A.foesAfter === 0); T('最後は核の全部が目覚める', A.all); T('片付く・入り直せる', A.clean && A.again);
const B = await run('shoot'); T('離れて撃つだけでも光る・終わる', B.ends === 1 && B.ratio > 0.1, JSON.stringify(B));
const C = await run('idle'); T('何もしなくても終わる', C.ends === 1 && C.ratio === 0 && C.amt.every(x => x > 0), `${C.t}秒 ${C.rank}`);
const D = await run('dive'); T('突っ込み続けても核の中へ入らない・傷つかない', D.ends === 1 && D.minAlt >= PH.floor - 2 && D.hits === 0, `最低高度 ${D.minAlt}m`);
const E = await run('fly', false); T('スマホの設定でも最後まで', E.ends === 1 && E.ratio >= 0.6, JSON.stringify(E));
console.log('ALL_PASSED=' + ok); process.exit(ok ? 0 : 1);
