// 青い丸屋根のあずまや：円い石の壇・三段・八本柱とアーチ・金の稜線。中を通り抜けて一休みできる
import * as T from 'three';
import { at, rngOf } from './kit.js';
import { GZ, hAt } from './land.js';
const V = (x, y, z) => new T.Vector3(x, y, z), S1 = '#f3e6d2', S2 = '#e6d5bd', S3 = '#fbf1e0', GD = '#d9ab4c';
export function gazebo(kit, st, f, S, lite) {
  const a0 = Math.atan2(GZ.dx, GZ.dz), seg = lite ? 32 : 64, R = 1.72, H = 2.42; // a0＝入口の向き
  kit.in(at(GZ.x, GZ.y, GZ.z, a0), () => { // +Z が入口
    kit.lathe('trim', [[GZ.R, -1.2], [GZ.R, -.10], [GZ.R + .05, -.09], [GZ.R + .05, -.01], [GZ.R + .03, 0], [0, 0]], 0, 0, 0, { seg, color: S2 });
    for (const [q, n, o] of [[2.95, 26, 0], [2.15, 20, .1], [1.35, 12, .2]]) for (let i = 0; i < n; i++) { const g = new T.RingGeometry(q - .78, q - .012, 4, 1, i / n * 6.2832 + o + .006, 6.2832 / n - .012); g.rotateX(-Math.PI / 2); kit.add('trim', g, { m: at(0, .004, 0), color: [S1, S2, '#efe0cc'][(kit.rand() * 3) | 0], tone: .07 }); }
    for (let i = 0; i < 3; i++) { const h = GZ.y * (3 - i) / 4; kit.box('trim', 2.1 + i * .08, h + .7, .36, 0, h - GZ.y - .7, GZ.R + .06 + i * .34, { c: .02, color: S1, tone: .04 }); }
    const n = 8; for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.2832, x = Math.sin(a) * R, z = Math.cos(a) * R; kit.box('trim', .46, .30, .46, x, 0, z, { ry: a, c: .02, color: S1 }); kit.lathe('trim', [[.205, .30], [.205, .35], [.165, .40], [.158, 1.2], [.145, H - .30], [.17, H - .27], [.17, H - .23], [.15, H - .20], [.21, H - .10]], x, 0, z, { seg: lite ? 10 : 18, color: S3 }); kit.box('trim', .44, .12, .44, x, H - .10, z, { ry: a, c: .012, color: S1 }); }
    // アーチの帯：柱のあいだを円弧でくり抜いた壁
    const q = 24, r0 = R - .15, r1 = R + .15, top = 3.22, ht = (t) => H + .02 + .50 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, Math.abs(t * 2 - 1) - 0) / .76, 2))), P = [], F = (A, B, C, D) => P.push(...A, ...B, ...C, ...A, ...C, ...D), pt = (r, a, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
    for (let i = 0; i < n; i++) for (let k = 0; k < q; k++) { const t0 = k / q, t1 = (k + 1) / q, a = (i - .5 + t0) / n * 6.2832, b = (i - .5 + t1) / n * 6.2832, h0 = ht(t0), h1 = ht(t1); F(pt(r1, a, h0), pt(r1, b, h1), pt(r1, b, top), pt(r1, a, top)); F(pt(r0, b, h1), pt(r0, a, h0), pt(r0, a, top), pt(r0, b, top)); F(pt(r0, a, h0), pt(r0, b, h1), pt(r1, b, h1), pt(r1, a, h0)); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); kit.add('trim', g, { color: S1 });
    if (!lite) for (let i = 0; i < n; i++) { const L = []; for (let k = 2; k <= q - 2; k++) { const t = k / q; if (Math.abs(t * 2 - 1) < .77) L.push(V(...pt(r1 + .01, (i - .5 + t) / n * 6.2832, ht(t) + .06))); } kit.tube('trim', L, .035, { k: 5, n: 18, color: S3 }); }
    kit.lathe('trim', [[r1, 3.12], [r1 + .06, 3.14], [r1 + .06, 3.2], [r1 + .20, 3.27], [r1 + .22, 3.36], [r1 + .10, 3.40], [r1 - .02, 3.42]], 0, 0, 0, { seg, color: S3 });
    // 屋根：群青の瓦と金の稜
    const D = (t) => [(R + .10) * Math.pow(Math.cos(t * Math.PI / 2), .86), 3.40 + 1.32 * Math.pow(Math.sin(t * Math.PI / 2), .92)], N = lite ? 10 : 18; kit.lathe('dome', Array.from({ length: N + 1 }, (_, i) => D(i / N * .985)), 0, 0, 0, { seg, color: '#ffffff', shade: () => 1 }); 
    kit.lathe('trim', Array.from({ length: 9 }, (_, i) => { const [x, y] = D(1 - i / 8 * .99); return [x * .95, y - .06]; }), 0, 0, 0, { seg: 24, color: '#d8dbe6' });
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832; if (i % 2 && lite) continue; kit.tube('plain', Array.from({ length: 8 }, (_, k) => { const [x, y] = D(k / 7 * .97); return V(Math.sin(a) * (x + .012), y + .008, Math.cos(a) * (x + .012)); }), i % 2 ? .012 : .024, { k: 5, n: 14, color: GD }); }
    for (const [t, w] of [[.02, .03], [.34, .014], [.66, .014]]) { const [x, y] = D(t), g = new T.TorusGeometry(x + .01, w, 5, seg); g.rotateX(Math.PI / 2); kit.add('plain', g, { m: at(0, y, 0), color: GD, uv: 'keep' }); }
    kit.lathe('plain', [[.30, 4.68], [.26, 4.74], [.12, 4.80], [.09, 4.88], [.17, 4.98], [.18, 5.06], [.10, 5.16], [.05, 5.22], [.075, 5.30], [.03, 5.40], [.012, 5.86], [0, 5.92]], 0, 0, 0, { seg: 14, color: GD });
    // 石の腰かけ（奥の半円）
    for (let i = 0; i < 5; i++) { const a = Math.PI + (i - 2) * .40; kit.box('trim', .58, .09, .36, Math.sin(a) * 1.28, .40, Math.cos(a) * 1.28, { ry: a, c: .015, color: S3 }); kit.box('trim', .38, .40, .24, Math.sin(a) * 1.28, 0, Math.cos(a) * 1.28, { ry: a, c: .01, color: S2 }); }
  });
  const w = (x, z) => [GZ.x + Math.cos(a0) * x + Math.sin(a0) * z, GZ.z - Math.sin(a0) * x + Math.cos(a0) * z];
  for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * 6.2832, [x, z] = w(Math.sin(a) * R, Math.cos(a) * R); S.push([x, z, x + .01, z, .22]); }
  { const A = Array.from({ length: 5 }, (_, i) => { const a = Math.PI + (i - 2) * .40; return w(Math.sin(a) * 1.28, Math.cos(a) * 1.28); }); for (let i = 1; i < 5; i++) S.push([...A[i - 1], ...A[i], .2]); }
  // 壇のふち：低い手すり壁（入口だけ開ける）。左は崩れかけの古い石垣へ続く
  const arc = (u, v, n = 9) => Array.from({ length: n }, (_, i) => { const a = u + (v - u) * i / (n - 1); return w(Math.sin(a) * 2.72, Math.cos(a) * 2.72); });
  for (const [u, v] of [[.52, 2.2], [2.3, 3.98], [4.08, 5.76]]) { const L = arc(u, v); for (let i = 1; i < L.length; i++) { const [a, b] = [L[i - 1], L[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); kit.box('trim', l + .03, .46, .26, (a[0] + b[0]) / 2, GZ.y, (a[1] + b[1]) / 2, { ry, c: .01, color: S1, tone: .05 }); kit.box('trim', l + .05, .10, .36, (a[0] + b[0]) / 2, GZ.y + .46, (a[1] + b[1]) / 2, { ry, c: .015, color: S3, tone: .03 }); S.push([...a, ...b, .16]); } }
  st.wall([[-17.4, -29.2], [-18.6, -28.9], [-20.0, -29.2], [-21.2, -30.0], [-22.4, -31.4]], (u) => 1.35 - .75 * u, { w: .50, unit: .28, th: .50, miss: .10, fall: .8 });
  // 藤：左の柱と軒から屋根へ
  const r = f.r, P = (a, R1, y) => { const [x, z] = w(Math.sin(a) * R1, Math.cos(a) * R1); return V(x, GZ.y + y, z); };
  const vine = [[-1.18, 1.95, 0], [-1.05, 1.95, 1.2], [-1.25, 1.98, 2.4], [-1.0, 2.05, 3.3], [-.62, 2.05, 3.5]], vine2 = [[-1.18, 1.95, 0], [-1.4, 1.97, 1.4], [-1.7, 2.0, 2.7], [-2.2, 2.05, 3.4]]; for (const v of [vine, vine2]) { const L = v.map(p => P(...p)); L[0].y -= .5; kit.tube('bark', L, .05, { taper: .4, k: 6, n: 18, color: '#b49c84' }); }
  const cN = lite ? 100 : 210; for (let i = 0; i < cN; i++) { const u = r(), a = -2.3 + u * 1.85, y = 2.55 + r() * 1.15 - Math.abs(u - .5) * .3, R1 = y > 3.42 ? 1.95 - (y - 3.42) * .5 : 1.98 + r() * .16, p = P(a, R1, y), n = V(p.x - GZ.x, .5 + (y > 3.3 ? .8 : 0), p.z - GZ.z).normalize().add(V((r() - .5) * .8, (r() - .5) * .5, (r() - .5) * .8)); f.face(r() < .5 ? 'ivy0' : 'ivy1', p, n, 1.0 + r() * .7, r() < .3 ? '#c4cf86' : '#a5bb7c', .2); }
  for (let i = 0; i < cN * .42; i++) { const y = r() * 2.7, a = -1.18 - .28 * Math.sin(y * 1.3) + (r() - .5) * .5, p = P(a, 1.98 + r() * .12, y); f.face(r() < .5 ? 'ivy0' : 'ivy1', p, V(p.x - GZ.x + (r() - .5), .3, p.z - GZ.z + (r() - .5)).normalize(), .9 + r() * .5, '#9db476', .2); }
  for (let i = 0; i < (lite ? 20 : 38); i++) { const a = -2.2 + r() * 1.75, p = P(a, 2.02 + r() * .22, 2.75 + r() * .45), L = .42 + r() * .34; f.put('rac' + ((r() * 3) | 0), at(p.x, p.y, p.z, r() * 6, 0, 0, [L * .95, L, L * .95]), '#ffffff', .06); }
}
