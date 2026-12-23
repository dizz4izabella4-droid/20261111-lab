// 道ばたの手作りの配置。形はすべて2作の既存部品（麦：石垣・柵・木・花・道しるべ／白石中庭：切石・笠石・ラベンダー・鉢・木）
import { off, at as along, near, pave, LEN, ROAD } from './design.js'; import { w2c, c2w, COURT, YAW, cx } from './frame.js'; import { ground, init } from './ground.js'; import { ss, lerp, vn } from 'gen:util';
export const HAND = []; // 白地図に出す台帳
const note = (kind, s, o, name, dz = 0) => { const [x, z] = off(s, o); HAND.push({ kind, s, x, z, name, dz }); };
const line = (s0, s1, o, step = 3) => { const p = [], n = Math.max(1, Math.round(Math.abs(s1 - s0) / step)); for (let i = 0; i <= n; i++) { const s = lerp(s0, s1, i / n); p.push(off(s, typeof o === 'function' ? o(s) : o)); } return p; };
export function dressRoad({ T, kit, st, f, land, hAt, lite, fence, mark, post }) {
  const S = st.solids, r = f.r, P = off, solid = (x, z, q) => S.push([x, z, x + .01, z, q]), face = (s, o) => { const p = along(s), a = Math.sign(o); return Math.atan2(p.dz * a, -p.dx * a); }; // 道の方を向く角度
  const tree = (s, o, h, R, c, n) => { const [x, z] = P(s, o); f.tree(kit, x, z, h, R, { c, n: n || 50 }); solid(x, z, .06 * h); };
  const rock = (s, o, w, h, d, a = 1) => { const [x, z] = P(s, o); st.rock(x, z, w, h, d, a); };
  // 0〜28m 丘の肩：原作の石垣を引き継ぎ、崩れて終わらせる。ここで街が初めて見える
  st.wall(line(5, 25, (s) => 3.0 + Math.sin(s * .2) * .3), (u) => .60 - .18 * u, { w: .42, unit: .26, miss: .03, fall: .8 }); rock(26.8, 3.1, 1.0, .5, .7); rock(28.6, 3.7, .6, .32, .5, 2);
  rock(16, -2.7, .9, .42, .7, .4); rock(17.2, -3.2, .5, .3, .4, 2);
  for (const [s, o, R] of [[4, -7.5, 1.1], [7, -9.2, 1.3], [11, -8.2, 1.0], [15.5, -10, 1.3], [20, -8.6, 1.1], [24, -10.4, 1.2]]) { const [x, z] = P(s, o); f.bush(x, z, R, { n: 11 }); }
  // 28〜70m 下り：谷側に柵、右は麦
  fence(kit, line(30, 66, -2.5, 6), S); tree(47, -7.2, 4.4, 2.2, '#7f9f3c', 46); { const [x, z] = P(44, -6); f.bush(x, z, .9); }
  // 66〜92m 谷の底：木立が街を一度隠す。大きな木の下に平石の腰掛け
  tree(75, 4.6, 5.6, 2.9, '#86a63e', 64); tree(82, 7.6, 4.6, 2.3, '#7c9a42', 48); tree(69, 8.4, 4.2, 2.1, '#8bab40', 42); tree(88, -5.0, 4.6, 2.3, '#8bab40', 48); tree(80, -8.5, 5.0, 2.5, '#7c9a42', 50);
  for (const [s, o, R] of [[72, 3.2, .7], [78, 5.6, .95], [85, -3.6, .8], [91, -5.8, .9], [83, -7, 1.0], [79.6, 3.5, .5]]) { const [x, z] = P(s, o); f.bush(x, z, R); }
  { const [x, z] = P(73.5, 2.35), a = face(73.5, 1) + Math.PI / 2; st.rock(x, z, 1.5, .42, .55, a, { free: 1, sink: .30 }); solid(x, z, .42); note('腰掛け石', 73.5, 2.35, '木陰の腰掛け石'); rock(76, 2.6, .5, .3, .42, 2); }
  // 92〜135m 登り返し：左は麦、右に街の木立。土の中に白い敷石が混じりはじめる
  st.wall(line(96, 124, (s) => 2.9 + Math.sin(s * .13) * .35), (u) => .46 + .16 * u, { w: .44, unit: .26, miss: .04, fall: .7 }); fence(kit, line(100, 130, -2.7, 6), S);
  { const [x, z] = P(131.5, 2.7), d = along(131.5), t = Math.atan2(-d.dz, d.dx); post(x, z, [[1.72, t + .55, .9], [1.42, t + Math.PI + .45, .8]]); note('指し板', 131.5, 2.7, '街と麦の丘を指す板', 5); }
  { const [x, z] = P(134.4, 2.9); mark(x, z, face(134.4, 1) - .35); note('石柱', 134.4, 2.9, '貝の印の石柱', -6); }
  tree(140, 6.4, 4.8, 2.4, '#a2bf46', 54); { const [x, z] = P(143, 7.6); f.bush(x, z, 1.1, { c: '#8fae44' }); }
  // 135〜190m 街へ下る草地：曲がりの内側に木、開けた左に街が見える
  tree(158, 5.4, 5.0, 2.5, '#a9c448', 56); tree(171, -7.6, 5.2, 2.6, '#a6c24a', 56); tree(178, 8.8, 4.4, 2.1, '#b0c94e', 46);
  for (const [s, o, R] of [[155, 3.8, .7], [161, 6.8, .9], [168, -5.8, .8], [175, -8.6, .9], [181, 7.2, .8]]) { const [x, z] = P(s, o); f.bush(x, z, R, { c: '#8fae44' }); }
  rock(150, -2.4, .7, .36, .5); rock(151.2, -2.9, .42, .26, .36, 2); rock(184, -2.8, .6, .34, .5, 1);
  // 少し離れた斜面の木（原作の遠景用の丸い木は、街道から42m以内では使わない）と、谷の村の手前の木立
  tree(98, 19, 4.8, 2.5, '#7c9a42', 48); tree(108, 24, 5.4, 2.8, '#86a63e', 52); tree(122, 21, 4.4, 2.2, '#8bab40', 44); tree(146, 24, 5.2, 2.6, '#8bab40', 48); tree(20, -14, 4.6, 2.4, '#7f9f3c', 48); tree(29, -11.5, 4.0, 2.1, '#86a63e', 44); tree(37, -14.5, 5.0, 2.6, '#7c9a42', 50); tree(130, -31, 5.0, 2.5, '#86a63e', 48); tree(100, -31, 5.4, 2.8, '#7c9a42', 50);
  // 道に散る平石。石畳が増えるほど減らす
  for (let s = 3; s < 190; s += 1.9) { if (r() > .5 * (1 - pave(s) * .9)) continue; const n = 1 + (r() * 2.2 | 0); for (let k = 0; k < n; k++) { const w = .2 + r() * .3, [x, z] = P(s + (r() - .5) * 1.5, (r() + r() - 1) * .95); st.slab(x, z, w, w * (.6 + r() * .2), r() * 3); } }
  for (let s = 4; s < 205; s += 3.1) for (const q of [-1, 1]) { if (r() > .55) continue; const w = .14 + r() * .24, [x, z] = P(s + r() * 2, q * (along(s).w + .12 + r() * .5)); st.rock(x, z, w * 1.3, w, w * 1.1, r() * 6, { far: 1, free: 1 }); }
  // 野の花：麦の丘の顔ぶれから、紫と白へ少しずつ寄せる
  const A = ['daisy', 'yellow', 'lace', 'daisy1', 'yellow', 'lupin'], B = ['lupin', 'lupin1', 'daisy', 'lace', 'lupin', 'pink'];
  for (let s = 1; s < LEN - 24; s += 1.25) for (const q of [-1, 1]) { const den = Math.max(0, vn(s * .11 + q * 9, 4) * 3.6 - 1.0) * (lite ? .6 : 1) * lerp(1, .45, ss(190, 225, s)); for (let k = 0; k < den; k++) { const o = q * (along(s).w + .35 + r() * 1.3), [x, z] = P(s + (r() - .5) * 1.4, o); if (land.at(x, z)[1] > 120 || land.at(x, z)[2] < 20) continue; const L = r() < ss(60, 165, s) ? B : A; f.flower(L[(vn(s * .16 + q * 5, 40) * 4 + r() * 3) % 6 | 0], x, z); } }
}
// 白石中庭側：座標は中庭のもの。地面の高さは街道の地形に合わせる
export function dressTown({ k, f, r, circ, T, at, lite, solids }) {
  init(lite); const L = (s, o) => { const [x, z] = off(s, o); return [...w2c(x, z), ground(x, z) - COURT.y]; };
  const lift = (dy, fn) => { const n = Object.fromEntries(Object.entries(f.list).map(([q, l]) => [q, l.length])); k.in(at(0, dy, 0), fn); for (const [q, l] of Object.entries(f.list)) for (let i = n[q] || 0; i < l.length; i++) l[i][0].elements[13] += dy; };
  // 切石の低い塀（笠石つき）。外側へ向かって低くなり、崩れて終わる
  const wall = (s0, s1, o, h) => { const n = Math.round(Math.abs(s1 - s0) / 1.5); for (let i = 0; i < n; i++) { const a = L(lerp(s0, s1, i / n), o), b = L(lerp(s0, s1, (i + 1) / n), o), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), y = Math.min(a[2], b[2]) - .12, H = h(i / n) * (i < 3 ? .8 + r() * .2 : 1), ry = Math.atan2(-dz, dx); k.in(at((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, ry), () => { k.box('ashlar', l + .02, H + .12, .36, 0, 0, 0, { c: 0, shade: (x, Y) => .86 + .14 * Math.min(1, Y * 3) }); if (i > 1) k.box('trim', l + .015, .10, .50, 0, H + .12, 0, { c: .025, tone: .05 }); }); solids.push([a[0], a[1], b[0], b[1], .22]); } };
  wall(203, 247, 3.15, (u) => .34 + .36 * ss(0, .35, u)); wall(209, 247, -3.05, (u) => .30 + .40 * ss(0, .35, u));
  note('切石の塀', 225, 3.15, '切石の低い塀'); note('切石の塀', 228, -3.05, '');
  // 塀の終わりの柱
  for (const [s, o] of [[247.4, 3.15], [247.4, -3.05]]) { const p = L(s, o); k.in(at(p[0], p[2] - .1, p[1], -.15), () => { k.box('trim', .56, 1.22, .56, 0, 0, 0, { c: .03 }); k.box('trim', .70, .12, .70, 0, 1.22, 0, { c: .04 }); k.lathe('trim', [[0, 0], [.12, 0], [.08, .08], [.24, .3], [.27, .42], [.22, .42], [0, .36]], 0, 1.34, 0, { seg: 16 }); }); circ(p[0], p[1], .34); f.bush(p[0], p[2] + 1.86, p[1], .26, .2, .26, { n: 50, s: .8, fl: [['white', 40, .9]] }); }
  // ラベンダー：草地にぽつぽつ → 塀の足もとに帯
  for (let s = 150; s < 246; s += 2.1) for (const q of [-1, 1]) { if (r() > lerp(.16, 1, ss(165, 208, s))) continue; const o = q * (s > 206 ? 2.45 : along(s).w + .7 + r() * 1.4), p = L(s + r(), o); f.lavender(p[0], p[2] - .02, p[1], .62, lerp(26, 42, ss(165, 208, s)) | 0, .92); }
  for (const [s, o, fl] of [[199, 3.6, 'violet'], [206, -3.6, 'white2'], [214, 4.4, 'white2'], [222, -4.4, 'violet'], [231, 4.5, 'violet'], [240, -4.6, 'white2']]) { const p = L(s, o); f.bush(p[0], p[2] + .3, p[1], .75, .55, .85, { fl: [[fl, 50, 1.4]] }); }
  const tree = (s, o, h, R, c) => { const p = L(s, o); lift(p[2] - .05, () => f.tree(k, p[0], p[1], h, R, { c, n: 56, tr: .032 * h })); circ(p[0], p[1], .05 * h); };
  tree(193, -6.2, 5.6, 2.0, '#b0cc4c'); tree(203, 6.6, 6.4, 2.2, '#b9d352'); tree(217, -6.4, 6.6, 2.2, '#bcd652'); tree(229, 7.0, 6.8, 2.3, '#c2d85a'); tree(239, -6.8, 7.2, 2.3, '#b5d04e');
  // 街路の家と家の間、裏手の見通しをふさぐ木立
  for (const [x, z, h, R] of [[-17.5, -26, 7.6, 2.6], [-17, -36, 7.2, 2.4], [6.5, -34, 7.4, 2.5], [6, -42, 6.4, 2.2], [11.5, -22, 7.6, 2.5], [-18, -14, 8.2, 2.8]]) f.tree(k, x, z, h, R, { c: '#b3cc4e', n: 40 });
  // 街道に向いた町家の側壁に、つる
  { const side = (z, x, ry, s, w, X, W, H, fl) => { const q = cx(z - .5) - cx(z + .5), F = at(x, 0, z, ry + Math.atan2(-q, 1)).multiply(at(s * w / 2, 0, -2.5, s * Math.PI / 2)); f.vine(k, F, X, W, H, { stems: 4, fan: .9, thick: 1.3, fl, fr: .16, fs: 1.7 }); }; side(-39.6, cx(-39.6) - 2.5, Math.PI / 2, 1, 6, .9, 1.4, 3.6, 'rose'); side(-38.4, cx(-38.4) + 4.2, -Math.PI / 2, -1, 5.6, .7, 1.5, 3.2, 'white2'); }
  // 町家の外側（街道から見える側）
  solids.push([cx(-41) - 1.95, -44, -14, -43.2, .3], [cx(-41) + 2.5, -44, 3, -42.2, .3]);
}
// 原本で街路の先に立っていた並木：地面に合わせて下げ、街道にかかる木は植えない
export function backTree(f, k, x, z, h, R, o) { const [X, Z] = c2w(x, z), nr = near(X, Z), n = Object.fromEntries(Object.entries(f.list).map(([q, l]) => [q, l.length])), b = Object.fromEntries(Object.entries(k.bin).map(([q, l]) => [q, l.length])), dy = ground(X, Z) - COURT.y - .05; k.in(new k.frame.constructor().makeTranslation(0, dy, 0), () => f.tree(k, x, z, h, R, { ...o, tr: .034 * h })); const skip = nr.d < 3.4 && nr.s < LEN; for (const [q, l] of Object.entries(f.list)) if (skip) l.length = n[q] || 0; else for (let i = n[q] || 0; i < l.length; i++) l[i][0].elements[13] += dy; if (skip) for (const [q, l] of Object.entries(k.bin)) l.length = b[q] || 0; else k.solids.push([x, z, x, z, .034 * h]); }
// 原本では見えないので作られていなかった裏手の壁を、同じ切石の壁で閉じる
export function courtShell(k, at) {
  const w = (x, z, ry, a, b, h, ops = []) => k.in(at(x, 0, z, ry), () => { k.wall('ashlar', a, b, h, .35, []); for (const [X, y] of ops) k.window(X, y, .8, 1.15, { recess: -.045, rows: 3 }); });
  w(-14, 0, -Math.PI / 2, -10.9, 2, 7.1, [[-8, 4.6], [-4, 4.6], [0, 4.6], [-6, 1.1]]); w(-11.15, 2, 0, -2.85, 2.85, 7.1);
  w(-10.6, -22, Math.PI, -3.4, 3.4, 5.4); w(-14, 0, -Math.PI / 2, -22, -15.5, 5.4);
  w(3, -20.1, Math.PI, -4.5, 4.5, 5.0, [[-2.6, 2.7]]); /* 街路の木が壁にめり込まないよう、軒の内側に立てる */ w(7.5, 0, Math.PI / 2, 15.6, 21.6, 5.0);
}
