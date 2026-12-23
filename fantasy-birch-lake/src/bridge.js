// 古い石橋：低い3連アーチ。輪石・壁石・縁石・路面の石を1つずつ置く
import * as T from 'three';
import { rngOf, at } from './kit.js';
import { BR, WATER } from './land.js';
export function bridge(kit, st, lite) {
  const r = rngOf(318), L = BR.L, F = at(BR.A[0], 0, BR.A[1], BR.yaw), W = 1.55, AR = [[4.15, 2.0, 1.12], [L / 2, 2.5, 1.42], [L - 4.15, 2.0, 1.12]], SP = WATER - .02, e = BR.ext;
  const put = (k, x, y, z, s, rx = 0, ry = 0, rz = 0, c) => st.put(k, F.clone().multiply(at(x, y, z, ry, rx, rz, s)), c || ['#e9e8e2', '#dcdcd8', '#f3eee2', '#d2d3d2'][(r() * 4) | 0]);
  // 芯：アーチを抜いた壁。目地の奥の暗さになる
  { const s = new T.Shape(); s.moveTo(-e, WATER - 2); for (const [c, R, H] of AR) { s.lineTo(c - R, WATER - 2); s.lineTo(c - R, SP); for (let i = 1; i < 16; i++) { const t = Math.PI * (1 - i / 16); s.lineTo(c + Math.cos(t) * R, SP + Math.sin(t) * H); } s.lineTo(c + R, SP); s.lineTo(c + R, WATER - 2); } s.lineTo(L + e, WATER - 2); for (let i = 0; i <= 24; i++) { const x = L + e - (L + 2 * e) * i / 24; s.lineTo(x, BR.y(x) - .04); } s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: W * 2 - .12, bevelEnabled: false }); g.translate(0, 0, -W + .06); kit.in(F, () => kit.add('rock', g, { color: '#a89c8a' })); }
  const inArch = (x, y, m) => AR.some(([c, R, H]) => ((x - c) / (R + m)) ** 2 + ((y - SP) / (H + m)) ** 2 < 1 && y > SP - .3) || (y <= SP - .3 && AR.some(([c, R]) => Math.abs(x - c) < R + m * .3));
  for (const z of [-1, 1]) { const k = 'c';
    for (const [c, R, H] of AR) { const n = R > 2.2 ? 15 : 13; for (let i = 0; i < n; i++) { const t = Math.PI * (i + .5) / n, x = c + Math.cos(t) * (R + .15), y = SP + Math.sin(t) * (H + .15), len = Math.hypot(Math.sin(t) * R, Math.cos(t) * H) * Math.PI / n, key = i === (n - 1) / 2; put(k + ((r() * 7) | 0), x, y, z * (W - .12), [len * 1.04, (key ? .46 : .36) * (.94 + r() * .14), .46], 0, 0, tilt(t, R, H), r() < .5 ? '#f1efe6' : '#e4e2da'); } }
    for (let y = WATER - .34, row = 0; y < -.2; y += .235, row++) for (let x = -e - r() * .3; x < L + e;) { const w = .30 + r() * .42, m = x + w / 2; x += w; const top = BR.y(Math.max(0, Math.min(L, m))) - .02; if (y + .11 > top || inArch(m, y, .34) || inArch(m - w * .4, y, .26) || inArch(m + w * .4, y, .26)) continue; put(k + ((r() * 7) | 0), m, y, z * (W - .13 + r() * .03), [w * 1.0, .245 * (.95 + r() * .14), .40], 0, (r() - .5) * .06, (r() - .5) * .05); }
    for (let x = -e + .1; x < L + e - .1;) { const w = .42 + r() * .46, m = x + w / 2; x += w * .97; const d = (BR.y(m + .1) - BR.y(m - .1)) / .2, h = .34 + r() * .13; put((lite ? 'c' : 'a') + ((r() * 7) | 0), m, BR.y(m) + h * .36, z * (W - .16) + (r() - .5) * .03, [w, h, .40 + r() * .05], (r() - .5) * .06, (r() - .5) * .10, Math.atan(d) + (r() - .5) * .07); }
  }
  // 路面：踏み石を敷きつめ、すき間は土色の芯
  for (let x = -e + .1; x < L + e;) { const w = .36 + r() * .20; let z = -BR.half - .02; while (z < BR.half) { const q = .34 + r() * .36; put('g' + ((r() * 4) | 0), x + w / 2 + (r() - .5) * .07, BR.y(x + w / 2) - .03 + r() * .012, z + q / 2, [w * 1.12, .22, q * 1.10], (r() - .5) * .03, (r() - .5) * .2, Math.atan((BR.y(x + .1) - BR.y(x - .1)) / .2), ['#e2ddd2', '#d6d2c9', '#ece5d9'][(r() * 3) | 0]); z += q * .97; } x += w; }
  // 橋脚の水切りと、根元の大石
  const P = (s, c) => [BR.A[0] + BR.d[0] * s + BR.d[1] * c, BR.A[1] + BR.d[1] * s - BR.d[0] * c];
  for (const s of [(AR[0][0] + AR[0][1] + AR[1][0] - AR[1][1]) / 2, (AR[1][0] + AR[1][1] + AR[2][0] - AR[2][1]) / 2]) for (const c of [-1, 1]) for (let i = 0; i < 3; i++) { const [x, z] = P(s + (i - 1) * .55 + (r() - .5) * .2, c * (W + .22 + (i === 1 ? .22 : 0))); st.rock(x, z, .85, .75, .75, r() * 6, { y: WATER - .28 + r() * .1, free: 1 }); }
  for (const s of [-1.3, -.5, .5, 1.5, L - 1.4, L - .5, L + .5, L + 1.3]) for (const c of [-1, 1]) { const [x, z] = P(s, c * (W + .35 + r() * .35)); st.rock(x, z, .7 + r() * .7, .6 + r() * .5, .6 + r() * .5, r() * 6, { free: 1, sink: .2 }); }
  // 縁石の内側を歩く範囲にする
  for (const c of [-1, 1]) { const a = P(-e + .1, c * (W - .14)), b = P(L + e - .1, c * (W - .14)); st.solids.push([...a, ...b, .20]); }
}
// アーチの接線の傾き
const tilt = (t, R, H) => Math.atan2(Math.cos(t) * H, -Math.sin(t) * R) + Math.PI;
