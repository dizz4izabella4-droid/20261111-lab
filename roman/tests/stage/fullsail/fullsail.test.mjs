// FULL SAIL の通し（本物の three・画面なし）。使い方：node tests/stage/fullsail/fullsail.test.mjs（three が見つかること）
import * as THREE from 'three';
import { build } from '../../../js/stage/fullsail/fullsail_dest.js';
import { FS } from '../../../js/stage/fullsail/fullsail_config.js';
let ok = true; const T = (n, c, d = '') => { if (!c) ok = false; console.log(`${c ? 'PASS' : 'FAIL'} ${n}${d ? ' — ' + d : ''}`); };
/** mode：'fly'＝ふつうの速さで帆を引く／'shoot'＝金具も撃つ／'idle'＝何もしない／'dive'＝艦へ突っ込み続ける */
async function run(mode, pc = true, from = 0) {
  const b = await build(THREE, { pc, phone: !pc }), base = new THREE.Vector3(360000, 0, 360000); let ends = 0, hits = 0; const bars = new Set();
  const player = { pos: new THREE.Vector3(...b.spawn).add(base), vel: new THREE.Vector3(), form: 'cruise', xf: 0 }, scene = new THREE.Group(), holder = new THREE.Group(); holder.position.copy(base); holder.add(b.group); scene.add(holder); const count = () => { let n = 0; b.group.traverse(() => n++); return n; }, n0 = count();
  const ctx = { THREE, base, pc, phone: !pc, player, camera: { position: player.pos, quaternion: new THREE.Quaternion() }, scene, wing: [], marker: { set(p) { if (!Number.isFinite(p.x + p.y + p.z)) ok = false; }, clear() {} }, bar: { set(v, l) { bars.add(l.replace(/[\d.]+/g, '#')); if (!(v >= 0 && v <= 1.0001)) ok = false; }, clear() {} }, space: { tint() {} }, push(x, y, z) { player.vel.x += x / 30; player.vel.y += y / 30; player.vel.z += z / 30; }, surface() {}, shake() {}, fogRange() {}, hitPlayer() { hits++; }, end() { ends++; }, sfx: null };
  const g = b.game(ctx); g.start(); if (from) g.jump(from); const dt = 1 / 30, seen = [], p = new THREE.Vector3(), o = new THREE.Vector3(); let t = 0, flags = true, foesAfter = 0, passAt = 0, maxLag = 0, inside = 1e9; const at = {};
  for (; t < 500 && !g.done; t += dt) {
    if (!seen.includes(g.phase)) { seen.push(g.phase); at[g.phase] = +t.toFixed(0); } p.copy(player.pos).sub(base);
    if (mode === 'fly' || mode === 'shoot') { g.aiRoute(p.x, p.y, p.z, 500, o); player.vel.copy(o.sub(p)).setLength(g.phase >= 3 ? 60 : 300); }
    else if (mode === 'dive') player.vel.copy(p).setLength(-300);
    player.pos.addScaledVector(player.vel, dt); g.update(dt);
    if (mode === 'shoot' && g.foes.length && Math.random() < 0.03) g.kill(g.foes[0]);
    for (const f of g.foes) if (!f.stage || !f.notFoe) flags = false; if (g.phase >= 2) foesAfter = Math.max(foesAfter, g.foes.length); if (g._passed && !passAt) passAt = +t.toFixed(0);
    if (g.phase < 2 && t > 40) inside = Math.min(inside, Math.hypot(g._w.y, g._w.z));
  }
  const r = { mode, pc, ends, hits, t: +t.toFixed(0), seen, at, passAt, ...g.result, km2: +g.area.toFixed(0), front: g.front, gone: +(g.travel / 1000).toFixed(1), flags, foesAfter, lat: g.rig.u.uLat.value.every(x => x < 1e7) };
  g.dispose(); r.clean = count() === n0 && b.group.children[0].children[0].position.x === 0; const g2 = b.game(ctx); g2.start(); g2.update(dt); r.again = g2.phase === 0 && g2.front === 0; b.dispose(); return r;
}
const A = await run('fly'); T('飛ぶだけで最後まで進む', A.ends === 1 && A.seen.length === 5, JSON.stringify(A)); T('ふつうの速さで7枚とも引ける', A.sails === FS.n && A.rank === '満帆'); T('2〜4分で終わる', A.t >= 100 && A.t <= 240, A.t + '秒');
T('標的は金具だけで、敵に数えない', A.flags && A.foesAfter === 0); T('帆は全部張られる', A.lat && A.front === FS.n, A.km2 + 'km²'); T('艦が機体の横を通りすぎる', A.passAt > 0); T('片付く・入り直せる', A.clean && A.again);
const B = await run('shoot'); T('金具を撃つと早く張れる', B.ends === 1 && B.shots >= 3 && B.at[2] < A.at[2], JSON.stringify(B));
const C = await run('idle'); T('何もしなくても終わる・帆は開く', C.ends === 1 && C.sails === 0 && C.lat && C.t <= 260, JSON.stringify(C));
const D = await run('dive'); T('艦へ突っ込み続けても終わる・傷つかない', D.ends === 1 && D.hits === 0, JSON.stringify(D));
const E = await run('fly', false); T('スマホの設定でも最後まで', E.ends === 1 && E.sails === FS.n && E.clean, JSON.stringify(E));
for (const k of [1, 2, 3, 4]) { const J = await run('idle', true, k); T(`途中（stagephase=${k}）から始めても終わる`, J.ends === 1 && J.front === FS.n && J.clean, J.t + '秒'); }
console.log('ALL_PASSED=' + ok); process.exit(ok ? 0 : 1);
