// G47 greeble（js/stage/stage_greeble.js ＋ js/stage/g47/greeble_layout.js）の試験  [2026-12-17]
// 1. 並び：同じ種なら同じ・重ならない・面の中に収まる・数は目安の ±30%
// 2. 面に乗る：箱の底が面にぴったり、外向きに出る
// 3. 陸上艦（前後の塊に 1 つずつ、塗装の帯のあいだ）・空母（中央部の両舷）に付く。スマホは少なめ
// 使い方：node tests/stage/kit/t_greeble.mjs <roman フォルダー>
import path from 'node:path';
import * as THREE from 'three';
const R = path.resolve(process.argv[2] || '.');
let ok = true; const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${extra ? ' — ' + extra : ''}`); if (!cond) ok = false; };
const { greebleLayout } = await import(path.join(R, 'js/stage/g47/greeble_layout.js'));
const G = await import(path.join(R, 'js/stage/stage_greeble.js'));
// 1
{ const a = { w: 120, h: 40, seed: 4701, density: 0.35, minSize: 2.5, maxSize: 8 };
  const p = greebleLayout(a), q = greebleLayout(a);
  const box = (g) => { const t = g.rot % Math.PI > 0.1; const hx = (t ? g.sy : g.sx) / 2, hy = (t ? g.sx : g.sy) / 2; return [g.x - hx, g.x + hx, g.y - hy, g.y + hy]; };
  let over = 0, out = 0; const B = p.map(box);
  for (let i = 0; i < B.length; i++) { const b = B[i]; if (b[0] < -60 - 1e-6 || b[1] > 60 + 1e-6 || b[2] < -20 - 1e-6 || b[3] > 20 + 1e-6) out++;
    for (let j = 0; j < i; j++) { const c = B[j]; if (b[0] < c[1] - 1e-9 && b[1] > c[0] + 1e-9 && b[2] < c[3] - 1e-9 && b[3] > c[2] + 1e-9) over++; } }
  const target = 0.35 * 120 * 40 / (5.25 * 5.25);
  check('並び：同じ種で同じ・重ならない・はみ出さない', JSON.stringify(p) === JSON.stringify(q) && over === 0 && out === 0, `${p.length}個`);
  check('並び：数は目安の ±30%', Math.abs(p.length - target) <= target * 0.3, `${p.length} / ${target.toFixed(0)}`); }
// 2
{ const panel = { o: [10, 5, 3], u: [0, 0, -1], n: [1, 0, 0], w: 40, h: 20, seed: 7, density: 0.3, minSize: 2, maxSize: 5, depthMin: 0.5, depthK: 0.3 };
  const L = G.layoutPanels(THREE, [panel], {});
  let bad = 0;
  for (const g of L) { const m = new THREE.Matrix4().compose(new THREE.Vector3(...g.pos), new THREE.Quaternion(...g.quat), new THREE.Vector3(...g.size));
    const lo = new THREE.Vector3(0, 0, -0.5).applyMatrix4(m), hi = new THREE.Vector3(0, 0, 0.5).applyMatrix4(m);
    if (Math.abs(lo.x - 10) > 1e-4 || hi.x <= lo.x || Math.abs(g.pos[1] - 5) > 10 + 1e-6 || Math.abs(g.pos[2] - 3) > 20 + 1e-6) bad++; }
  const Lp = G.layoutPanels(THREE, [panel], { phone: true });
  check('面に乗る：底は面に、外へ出る', L.length > 0 && bad === 0, `${L.length}個`);
  check('スマホは少なめ', Lp.length > 0 && Lp.length < L.length * 0.7, `${Lp.length} / ${L.length}`); }
// 3
const bounds = (mesh) => { const bb = new THREE.Box3(), m = new THREE.Matrix4(), v = new THREE.Vector3();
  for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); for (const a of [-0.5, 0.5]) for (const b of [-0.5, 0.5]) for (const c of [-0.5, 0.5]) bb.expandByPoint(v.set(a, b, c).applyMatrix4(m)); } return bb; };
{ const mod = await import(path.join(R, 'js/stage/landship/landship_dest.js'));
  const counts = {};
  for (const pc of [true, false]) { const d = await mod.build(THREE, { pc }); const found = [];
    (d.stage && d.stage.scene ? d.stage.scene : d.group).traverse((o) => { if (o.name === 'g47_greebles') found.push(o); });
    const okPos = found.every((g) => { const b = bounds(g); return b.min.y >= -42 - 1e-3 && b.max.y <= -26 + 1e-3 && b.min.x >= -354 - 1e-3 && b.max.x <= 224 + 1e-3 && Math.min(Math.abs(b.min.z), Math.abs(b.max.z)) >= 110 - 1e-3 && Math.max(Math.abs(b.min.z), Math.abs(b.max.z)) <= 113.5; });
    const parents = new Set(found.map((g) => g.parent));
    counts[pc] = found.reduce((s, g) => s + g.count, 0);
    check(`陸上艦 ${pc ? 'PC' : 'スマホ'}：前後に 1 つずつ・帯のあいだ・両舷`, found.length === 2 && parents.size === 2 && okPos && found.every((g) => g.material.isMeshStandardMaterial), `${counts[pc]}個`);
    if (d.dispose) d.dispose(); }
  check('陸上艦：スマホは PC より少ない', counts[false] < counts[true]); }
{ const { buildCarrier } = await import(path.join(R, 'js/stage/ocean/ocean_carrier.js'));
  const counts = {};
  for (const pc of [true, false]) { const c = buildCarrier(THREE, {}, { pc }); const found = [];
    c.group.traverse((o) => { if (o.name === 'g47_greebles') found.push(o); });
    const g = found[0]; const b = g ? bounds(g) : null;
    counts[pc] = g ? g.count : 0;
    check(`空母 ${pc ? 'PC' : 'スマホ'}：中央部の両舷`, found.length === 1 && g.parent.name === 'carrier_mid' && b.min.x < -190 && b.max.x > 190 && b.max.x <= 190 + 5.5 && b.min.x >= -190 - 5.5 && Math.abs(b.min.z) <= 214 + 1e-3 && b.max.z <= 214 + 1e-3 && b.max.y < 80 - 26, `${counts[pc]}個`);
    if (c.dispose) c.dispose(); }
  check('空母：スマホは PC より少ない', counts[false] < counts[true]); }
console.log('ALL_PASSED=' + ok);
process.exit(ok ? 0 : 1);
