// [2026-12-18] G49 ローポリ近景モデル（js/stage/g49/）と組み込みの試験
//  1. 6つとも PC・スマホで作れて、三角形が発注の予算内（煙は48/16個ぶん）、スマホのほうが少ない
//  2. flatShading・頂点色・画像なし、描画は最大4（煙は1）
//  3. update を回しても形が崩れない（NaN なし）、煙は出して消える
//  4. 氷原：重戦車が PC 4・スマホ 2、谷の中（壁の内側）、s が減る向きに進み、煙が出る
//  5. 砂漠：ワーム PC 2・スマホ 1、サソリ PC 3・スマホ 1、道から 500m 以上、サソリが歩く
//  6. 組み込み（canyon_dest・canyon_cine・landship_world）と片付け
import path from 'node:path'; import fs from 'node:fs';
const R = path.resolve(process.argv[2] || '.');
const THREE = await import(path.join(R, 'node_modules/three/build/three.module.js'));
const G = (f) => import(path.join(R, 'js/stage/g49', f));
const { createWormMech } = await G('worm_mech.js'); const { createScorpionMech } = await G('scorpion_mech.js');
const { createHeavyTank } = await G('heavy_tank.js'); const { createDesertMonolith } = await G('desert_monolith.js');
const { createSnowDrift } = await G('snow_drift.js'); const { createSmokePuffs } = await G('smoke_puffs.js');
let all = true;
const report = (n, ok, d = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} | ${n}${d ? ' — ' + d : ''}`); if (!ok) all = false; };
function stats(g) {
  let tris = 0, draws = 0, flat = true, vc = true, map = false, nan = false;
  g.traverse((o) => {
    if (!o.isMesh) return;
    draws++;
    const geo = o.geometry, n = geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3;
    tris += n * (o.isInstancedMesh ? o.count : 1);
    const m = o.material; flat = flat && !!m.flatShading; vc = vc && !!m.vertexColors; map = map || !!m.map;
    const a = geo.attributes.position.array; for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) { nan = true; break; }
    if (o.isInstancedMesh) { const b = o.instanceMatrix.array; for (let i = 0; i < b.length; i++) if (!Number.isFinite(b[i])) { nan = true; break; } }
  });
  return { tris, draws, flat, vc, map, nan };
}
const BUD = { worm: [3000, 1200], scorp: [4000, 1600], tank: [2500, 1000], mono: [1500, 500], drift: [400, 150], smoke: [48 * 80, 16 * 20] };
const mk = { worm: createWormMech, scorp: createScorpionMech, tank: createHeavyTank, mono: createDesertMonolith, drift: createSnowDrift, smoke: createSmokePuffs };
let ok1 = true, ok2 = true, ok3 = true; const det = [];
for (const k of Object.keys(mk)) {
  const a = mk[k](THREE, { pc: true, seed: 3 }), b = mk[k](THREE, { pc: false, seed: 3 });
  for (let i = 0; i < 90; i++) { a.update(0.05, i * 0.05); b.update(0.05, i * 0.05); }
  const sa = stats(a.group), sb = stats(b.group);
  ok1 = ok1 && sa.tris <= BUD[k][0] && sb.tris <= BUD[k][1] && sb.tris <= sa.tris;
  ok2 = ok2 && sa.flat && sa.vc && !sa.map && sa.draws <= (k === 'smoke' ? 1 : 4);
  ok3 = ok3 && !sa.nan && !sb.nan;
  det.push(`${k}=${sa.tris}/${sb.tris}(${sa.draws})`);
  a.dispose(); b.dispose();
}
report('1 三角形', ok1, det.join(' '));
report('2 ローポリ・描画', ok2);
const sm = createSmokePuffs(THREE, { pc: true }); sm.emit(0, 0, 0, true); sm.update(1, 1);
const live = sm.group.children[0].instanceMatrix.array[0] !== 0; for (let i = 0; i < 60; i++) sm.update(0.1, 1 + i * 0.1);
const gone = Math.abs(sm.group.children[0].instanceMatrix.array[0]) < 1e-9; sm.dispose();
report('3 動き・煙', ok3 && live && gone);
const { buildCanyonTanks, TANKS } = await import(path.join(R, 'js/stage/canyon/canyon_tanks.js'));
const { cx, zOfS, halfOpen } = await import(path.join(R, 'js/stage/canyon/canyon_world_shape.js'));
const tp = buildCanyonTanks(THREE, { pc: true }), ts = buildCanyonTanks(THREE, { pc: false });
const s0 = tp.tanks.map((t) => t.s);
for (let i = 0; i < 200; i++) tp.update(0.05);
const moved = tp.tanks.every((t, i) => t.s < s0[i]);
const inside = tp.tanks.every((t) => { const p = t.m.group.position; return Math.abs(p.x - cx(p.z)) < halfOpen(t.s, 1.5) - 10 && Math.abs(p.z - zOfS(t.s)) < 1; });
let puffs = 0; const pm = tp.smoke.group.children[0].instanceMatrix.array; for (let i = 0; i < 48; i++) if (Math.abs(pm[i * 16]) > 1e-6) puffs++;
report('4 氷原の重戦車', tp.tanks.length === 4 && ts.tanks.length === 2 && moved && inside && puffs > 8, `走行=${moved} 谷の中=${inside} 煙=${puffs}`);
tp.dispose(); ts.dispose();
const { buildDesertMechs, MECHS } = await import(path.join(R, 'js/stage/landship/desert_mechs.js'));
const mp = buildDesertMechs(THREE, { pc: true }), ms = buildDesertMechs(THREE, { pc: false });
const x0 = mp.scorps.map((s) => s.x); for (let i = 0; i < 100; i++) mp.update(0.05);
const walk = mp.scorps.every((s, i) => Math.abs(s.x - x0[i] - s.dir * MECHS.speed * 5) < 1e-6);
const far = [...mp.worms.map((w) => w.m.group.position), ...mp.scorps.map((s) => s.m.group.position)].every((p) => Math.abs(p.z) >= 500);
report('5 砂漠の虫型メカ', mp.worms.length === 2 && ms.worms.length === 1 && mp.scorps.length === 3 && ms.scorps.length === 1 && walk && far, `歩く=${walk} 道から=${far}`);
mp.dispose(); ms.dispose();
const rd = (f) => fs.readFileSync(path.join(R, f), 'utf8');
const d = rd('js/stage/canyon/canyon_dest.js'), c = rd('js/stage/canyon/canyon_cine.js'), l = rd('js/stage/landship/landship_world.js');
report('6 組み込み', /buildCanyonTanks\(THREE/.test(d) && /stage\.add\(tanks\.group\)/.test(d) && /blizzard, tanks \}/.test(d)
  && /fx\.tanks\.update\(dt\)/.test(c) && /fx\.tanks\.dispose\(\)/.test(c)
  && /buildDesertMechs\(THREE/.test(l) && /stage\.add\(mechs\.group\)/.test(l) && /mechs\.update\(dt\)/.test(l) && /mechs\.dispose\(\)/.test(l));
console.log(`ALL_PASSED=${all}`);
