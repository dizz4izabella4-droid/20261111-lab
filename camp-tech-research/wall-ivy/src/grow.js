// ツタを育てる。結果は展開座標 (u,y,h) の茎と葉。A と D は同じ結果を使う
import { U, HT, BAY, H, archDist } from './wall.js';
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const CELL = .06, CW = Math.ceil(U / CELL), CH = Math.ceil(HT / CELL);
export function grow(seed = 11) {
  const R = rng(seed), g = () => (R() + R() + R() - 1.5) * 1.15, occ = new Float32Array(CW * CH);
  const at = (u, y) => { const i = u / CELL | 0, j = y / CELL | 0; return i < 0 || j < 0 || i >= CW || j >= CH ? 9 : occ[j * CW + i]; };
  const put = (u, y, v) => { const i = u / CELL | 0, j = y / CELL | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = i + a, q = j + b; if (p >= 0 && q >= 0 && p < CW && q < CH) occ[q * CW + p] += v * (a || b ? .45 : 1); } };
  const stems = [], leaves = [];
  // 株元: [u, 伸びる長さ, 最初の傾き]。3スパンで量と形を変える（反復させない）
  const roots = [[.35, 4.6, .1], [.75, 3.4, -.1], [3.2, 2.2, .25], [4.0, 5.0, .0], [4.95, 4.4, .05],
    [6.75, 5.2, .0], [7.15, 4.2, .15], [7.45, 3.2, .3], [9.7, 5.2, -.05], [10.35, 4.8, .1], [10.75, 3.0, .2],
    [13.1, 3.0, .2], [16.4, 5.0, .15], [17.0, 4.6, .0], [17.9, 5.0, -.15], [18.9, 3.6, -.1]];
  const q = roots.map(([u, L0, t]) => [u, L0 * 1.3, t]).map(([u, L, t]) => ({ u, y: .02, a: Math.PI / 2 - t, L, L0: L, r: .010 + .0013 * L, gen: 0, bend: 0 }));
  while (q.length) {
    const s = q.shift(), pts = [], ds = .03; let { u, y, a, L } = s, bend = s.bend, side = R() < .5 ? 1 : -1, next = .06 + R() * .05;
    while (L > 0) {
      bend = bend * .82 + g() * .13; a += bend;
      const up = s.gen ? .035 : .10; a += Math.sin(Math.PI / 2 - a) * up;
      // 混んだ方を避ける
      const l = at(u + Math.cos(a + .7) * .12, y + Math.sin(a + .7) * .12), r = at(u + Math.cos(a - .7) * .12, y + Math.sin(a - .7) * .12); a += Math.max(-.16, Math.min(.16, (r - l) * .05));
      // 窓は縁に沿って回り込む
      const e = archDist(u, y); if (e < .22) { const k = .02, nx = (archDist(u + k, y) - e) / k, ny = (archDist(u, y + k) - e) / k; if (Math.cos(a) * nx + Math.sin(a) * ny < .15) { const t1 = Math.atan2(nx, -ny), t2 = Math.atan2(-nx, ny); const d = t => Math.abs(Math.atan2(Math.sin(t - a), Math.cos(t - a))); const t = d(t1) < d(t2) ? t1 : t2; a += Math.atan2(Math.sin(t - a), Math.cos(t - a)) * .45; } }
      u += Math.cos(a) * ds; y += Math.sin(a) * ds; L -= ds;
      if (u < .04 || u > U - .04 || y > HT - .03 || y < .01 || archDist(u, y) < .05) break;
      const f = L / s.L0, rad = s.r * (.28 + .72 * Math.max(0, f)) , crowd = at(u, y);
      if (crowd > 7 && s.gen > 1) break;
      pts.push([u, y, Math.max(H(u, y), H(u, y + .04) - .006, H(u, y - .04) - .006, H(u + .04, y) - .006, H(u - .04, y) - .006) + rad * .55, rad]);
      next -= ds;
      const tip = L < .3 ? L / .3 : 1;      // 先端ほど若い
      if (next <= 0 && pts.length > 1) {
        const n = crowd < 2.2 ? 2 : 1;
        for (let k = 0; k < n; k++) {
          side = -side; const size = (.050 + .052 * Math.pow(R(), .8)) * (.38 + .62 * tip) * (s.gen > 2 ? .85 : 1), pl = size * (.55 + .7 * R()), pa = a + side * (.75 + .7 * R());
          const lu = u + Math.cos(pa) * pl, ly = y + Math.sin(pa) * pl + .01; if (archDist(lu, ly) < size * .45 - .0 || lu < .03 || lu > U - .03 || ly > HT + .04 || ly < .02) continue;
          const crowd2 = at(lu, ly); if (crowd2 > 6.5) continue;
          // 向き: 先は下がりつつ、柄の向きにも寄る
          const hang = -Math.PI / 2, dl = Math.atan2(Math.sin(pa - hang), Math.cos(pa - hang)), dir = hang + dl * .22 + g() * .42;
          leaves.push({ u: lu, y: ly, dir, size, tilt: .22 + .5 * R() , roll: g() * .42, young: 1 - tip > .25 ? 1 : 0, lay: Math.min(crowd2, 6) / 6, rnd: R(), rnd2: R(), stem: [u, y, pts[pts.length - 1][2]] });
          put(lu, ly, 1);
        }
        next = .034 + .03 * R() + (crowd > 3 ? .03 : 0);
      }
      if (R() < (s.gen === 0 ? .085 : .05) && L > .25 && s.gen < 4 && at(u, y) < 4.5) { const sd = R() < .5 ? 1 : -1; q.push({ u, y, a: a + sd * (.5 + .7 * R()), L: L * (.35 + .5 * R()), L0: L * .7, r: rad * .7, gen: s.gen + 1, bend: 0 }); }
    }
    if (pts.length > 3) stems.push(pts);
  }
  // 浮き(h): 重なるほど手前。壁や窓枠に刺さらない高さまで持ち上げる
  for (const l of leaves) {
    const c = Math.cos(l.dir), s = Math.sin(l.dir), ti = l.tilt, ry = l.roll; let need = 0;
    // 葉面の枠: Y軸=付け根→先の逆, 先(-Y)側が手前に浮く
    for (const [a, b] of [[0, 1], [0, .5], [.55, .4], [-.55, .4], [.35, -.3], [-.35, -.3], [0, 0]]) {
      const du = (c * b - s * a) * l.size, dy = (s * b + c * a) * l.size, z = (Math.sin(ti) * b * .55 + Math.sin(ry) * a * .8 - .10 * (a * a + b * b)) * l.size; need = Math.max(need, H(l.u + du, l.y + dy) + .004 - z);
    }
    l.h = need + .004 + l.lay * .035 + l.rnd2 * .012;
  }
  return { stems, leaves };
}
