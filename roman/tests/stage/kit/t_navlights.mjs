// G47 の航空灯（js/stage/stage_navlights.js と js/stage/g47/nav_lights.js）の試験  [2026-12-17]
// 1. ストロボの境目が浮動小数でずれない（0.16 秒で点灯、0.22 秒で消灯。位相・負の時刻・周期の何周目でも）　2. ビーコン・舷灯
// 3. 5 つの舞台（PC・スマホ）に灯りが付く・スマホは PC 以下・root の子　4. 土台の部品が消えたら灯りも消える　5. 描く直前の書き換え
// 使い方：node tests/stage/kit/t_navlights.mjs <roman フォルダー>
import path from 'node:path';
import * as THREE from 'three';
const R = path.resolve(process.argv[2] || '.');
const { navLightIntensity } = await import(path.join(R, 'js/stage/g47/nav_lights.js'));
const { addNavLights, writeNavColors } = await import(path.join(R, 'js/stage/stage_navlights.js'));
let ok = true; const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${extra ? ' — ' + extra : ''}`); if (!cond) ok = false; };
// 1
const S = (t, ph = 0) => navLightIntensity('strobe', t, ph);
check('ストロボ：決まった時刻', S(0) === 1 && S(0.059) === 1 && S(0.06) === 0 && S(0.159) === 0 && S(0.16) === 1 && S(0.219) === 1 && S(0.22) === 0 && S(1.199) === 0 && S(1.2) === 1);
{ let bad = 0, first = '';
  for (const ph of [0, 0.25, 0.37, 0.6, 1.1, -0.45]) for (let k = -3600; k <= 12000; k++) {
    const t = k / 1000; const ms = Math.round((t + ph) * 1000); const u = ((ms % 1200) + 1200) % 1200; const want = (u < 60 || (u >= 160 && u < 220)) ? 1 : 0;
    if (S(t, ph) !== want) { bad++; if (!first) first = `t=${t} phase=${ph} want ${want}`; } }
  check('ストロボ：1 ミリ秒ごと・位相 6 種・負の時刻で境目がずれない', bad === 0, bad ? `${bad} 件 例 ${first}` : ''); }
// 2
const B = (t, ph = 0) => navLightIntensity('beacon', t, ph);
check('ビーコン：0.25 秒で最大、0.5 秒以降は消灯、負の時刻も同じ周期', Math.abs(B(0.25) - 1) < 1e-9 && B(0.6) === 0 && B(1.9) === 0 && Math.abs(B(-1.75) - 1) < 1e-9 && B(0.1) > 0 && B(0.1) < 1);
check('舷灯・尾灯は常に 1', navLightIntensity('port', 3.3) === 1 && navLightIntensity('starboard', -2) === 1 && navLightIntensity('tail', 0) === 1 && navLightIntensity('x', 0) === 0);
// 3
for (const n of ['drydock', 'millring', 'tether', 'ocean', 'landship']) {
  const cnt = {};
  for (const pc of [true, false]) {
    const mod = await import(path.join(R, `js/stage/${n}/${n}_dest.js`)); const d = await mod.build(THREE, { pc });
    const sc = d.stage ? d.stage.scene : d.group; const pts = []; sc.traverse((o) => { if (o.name === 'g47_nav_lights') pts.push(o); });
    const k = pts.length ? pts[0].geometry.attributes.position.count : 0; cnt[pc] = k;
    check(`${n} ${pc ? 'PC' : 'スマホ'}：灯りが付く`, pts.length === 1 && k >= (n === 'landship' ? 1 : 3), `${k} 個`);
    if (pts.length) { const p = pts[0]; const col = p.geometry.attributes.color.array; p.onBeforeRender(null); check(`${n} ${pc ? 'PC' : 'スマホ'}：描く直前に色を書けて、値はふつう`, Array.from(col).every((v) => Number.isFinite(v) && v >= 0 && v <= 1)); }
  }
  check(`${n}：スマホは PC 以下`, cnt[false] <= cnt[true], `${cnt[true]} / ${cnt[false]}`);
}
// 4
{ const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial(); const tall = new THREE.Mesh(new THREE.BoxGeometry(4, 40, 4), m); tall.position.set(0, 20, 0); const low = new THREE.Mesh(new THREE.BoxGeometry(60, 4, 10), m);
  g.add(tall, low); const r = addNavLights(THREE, g, { gap: 5 });
  const bi = r.spots.findIndex((s) => s.kind === 'beacon' && s.src === tall);
  const col = new Float32Array(r.spots.length * 3);
  writeNavColors(r.spots, 0.25, col); const on = col[bi * 3];
  tall.visible = false; writeNavColors(r.spots, 0.25, col);
  check('いちばん高い部品の上にビーコン、部品が消えたら灯りも消える', bi >= 0 && Math.abs(r.spots[bi].p[1] - 40.4) < 1e-6 && on > 0.9 && col[bi * 3] === 0);
  check('灯りは root の子・舷灯は左が赤、右が緑', r.points.parent === g && r.spots.some((s) => s.kind === 'port' && s.p[0] < -29) && r.spots.some((s) => s.kind === 'starboard' && s.p[0] > 29)); }
console.log('ALL_PASSED=' + ok);
process.exit(ok ? 0 : 1);
