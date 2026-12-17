// G47 溶接の火花（js/stage/stage_weld.js）の試験  [2026-12-17]
// 1. 溶接中と休みのくり返し　2. 火の粉：溶接中は光り、上へ飛んで落ちる・休みが長く続けば全部消える・同じ溶接の間は作り直さない
// 3. 3 ステージ（建造ドック・粉砕リング・軌道エレベーター）× PC・スマホに付く（スマホは PC 以下）　4. 土台の部品が消えたら止まる
// 使い方：node tests/stage/kit/t_weld.mjs <roman フォルダー>
import path from 'node:path';
import * as THREE from 'three';
const R = path.resolve(process.argv[2] || '.');
let ok = true; const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${extra ? ' — ' + extra : ''}`); if (!cond) ok = false; };
const W = await import(path.join(R, 'js/stage/stage_weld.js'));
// 1
const sp = { p: [0, 10, 0], src: null, phase: 0, period: 3, seed: 5 };
check('溶接中と休みのくり返し', W.weldState(sp, 0.5).on && !W.weldState(sp, 2).on && W.weldState(sp, 3.2).on && W.weldState(sp, 3.2).cyc === 1);
// 2
const o = { n: 20, speed: 14, life: 0.9, g: 9.8, tail: 0.045 };
const pos = new Float32Array(o.n * 6), col = new Float32Array(o.n * 6), glow = new Float32Array(1), cell = new Float32Array(1);
W.writeWeld([sp], 0.6, o, pos, col, glow, cell);
let lit = 0, up = 0; for (let i = 0; i < o.n; i++) { if (col[i * 6] > 0) { lit++; if (pos[i * 6 + 1] > 10) up++; } }
check('溶接中：光っていて、火の粉が出て上へ飛ぶ', glow[0] > 0.5 && lit >= 5 && up >= 1 && cell[0] >= 0 && cell[0] < 8, `光 ${glow[0].toFixed(2)}・火の粉 ${lit} 本・上 ${up}`);
check('数値はふつう', Array.from(pos).every(Number.isFinite) && Array.from(col).every((v) => Number.isFinite(v) && v >= 0 && v <= 1.5));
const b0 = sp._burst; W.writeWeld([sp], 0.7, o, pos, col, glow, cell);
check('同じ溶接の間は火の粉の表を作り直さない', sp._burst === b0);
W.writeWeld([sp], 2.9, o, pos, col, glow, cell);
check('休みが長く続くと全部消える', glow[0] === 0 && Array.from(col).every((v) => v === 0));
// 3
for (const n of ['drydock', 'millring', 'tether']) {
  const cnt = {};
  for (const pc of [true, false]) {
    const mod = await import(path.join(R, `js/stage/${n}/${n}_dest.js`)); const d = await mod.build(THREE, { pc });
    const sc = d.stage ? d.stage.scene : d.group; const gs = []; sc.traverse((x) => { if (x.name === 'g47_weld') gs.push(x); });
    const g = gs[0]; const k = g ? g.children[1].geometry.attributes.position.count : 0; cnt[pc] = k;
    check(`${n} ${pc ? 'PC' : 'スマホ'}：溶接の火花が付く`, gs.length === 1 && k >= 1, `${k} か所`);
    if (g) {
      g.children[0].onBeforeRender(null);
      const a = g.children[0].geometry.attributes.position.array;
      check(`${n} ${pc ? 'PC' : 'スマホ'}：描く直前に書けて、値はふつう`, Array.from(a).every(Number.isFinite));
    }
  }
  check(`${n}：スマホは PC 以下`, cnt[false] <= cnt[true], `${cnt[true]} / ${cnt[false]}`);
}
// 4
{ const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial();
  const base = new THREE.Mesh(new THREE.BoxGeometry(200, 10, 200), m); base.position.y = 5;
  const mid = new THREE.Mesh(new THREE.BoxGeometry(40, 40, 40), m); mid.position.set(0, 30, 0);
  const top = new THREE.Mesh(new THREE.BoxGeometry(5, 100, 5), m); top.position.set(80, 50, 80);
  g.add(base, mid, top);
  const r = W.addWeldSparks(THREE, g, { count: 3, gap: 10 });
  const s = r.spots.find((q) => q.src === mid);
  check('中くらいの高さの部品の上面に置く（一番高い所・一番低い所は避ける）', !!s && Math.abs(s.p[1] - 50) < 1e-6 && !r.spots.some((q) => q.src === top || q.src === base));
  if (s) { s.phase = 0; mid.visible = false; const sp2 = [s]; const p2 = new Float32Array(r.opt.n * 6), c2 = new Float32Array(r.opt.n * 6), g2 = new Float32Array(1), k2 = new Float32Array(1);
    W.writeWeld(sp2, 0.5, r.opt, p2, c2, g2, k2); check('土台が消えたら止まる', g2[0] === 0 && Array.from(c2).every((v) => v === 0)); }
}
console.log('ALL_PASSED=' + ok);
process.exit(ok ? 0 : 1);
