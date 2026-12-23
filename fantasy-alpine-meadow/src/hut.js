// 石の放牧小屋と、角材の木柵・道しるべ
import * as T from 'three';
import { at, rngOf } from './kit.js';
import { hAt, HUT } from './land.js';
const V = (x, y, z) => new T.Vector3(x, y, z);
// 小屋：+Z が妻面（戸口）。w＝間口、l＝奥行き、壁の高さ 2.0m、棟 3.45m
export function hut(kit, st, f, lite, o = HUT) {
  const r = rngOf(71), { w, l } = o, H = 2.02, RH = 1.42, F = at(o.x, o.y, o.z, o.a), W2 = w / 2, L2 = l / 2, col = ['#efe2cc', '#e3d6c4', '#f6ebd6', '#d5ccc2', '#e9d3b4', '#cfc9c6'];
  const put = (k, x, y, z, s, ry = 0, rx = 0, rz = 0, c) => st.put(k, F.clone().multiply(at(x, y, z, ry, rx, rz, s)), c || col[(r() * 6) | 0]);
  const top = (x) => H + RH * (1 - Math.abs(x) / W2); // 妻面の上端
  // 芯：目地の奥（明るい漆喰色）
  kit.in(F, () => { const s = new T.Shape(); s.moveTo(-W2, -.7); s.lineTo(W2, -.7); s.lineTo(W2, H); s.lineTo(0, H + RH); s.lineTo(-W2, H); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: l, bevelEnabled: false }); g.translate(0, 0, -L2); kit.add('plain', g, { color: '#a8977c', uv: 'keep' }); });
  const D = { x: -.62, w: .92, h: 1.86 }, Wn = { x: .98, w: .62, y: .98, h: .74 }; // 戸口と窓（妻面）
  const hole = (x, y, m) => (Math.abs(x - D.x) < D.w / 2 + m && y < D.h + .02 + m) || (Math.abs(x - Wn.x) < Wn.w / 2 + m && y > Wn.y - m && y < Wn.y + Wn.h + m);
  const wall = (len, pos, ry, lim, gable) => { // 段をずらして積む野石
    let y = -.42, row = 0; while (y < (gable ? H + RH : H)) { const hh = .19 + r() * .10; let s = -len / 2 - r() * .15; while (s < len / 2) { let q = .24 + r() * .36; if (len / 2 - s - q < .14) q = len / 2 - s + .02; const m = s + q / 2, c = y + hh / 2; s += q; if (gable && c > top(m) + .02) continue; if (gable && hole(m, c, .02)) continue; let ww = q, mm = m; if (gable) for (const e of [-1, 1]) if (hole(m + e * q * .5, c, .05)) { ww *= .62; mm -= e * q * .19; } if (gable && hole(mm, c, ww * .42)) continue; const [x, z] = pos(mm); put((lite ? 'c' : 'a') + ((r() * 7) | 0), x + (r() - .5) * .02, c, z + (r() - .5) * .03, [ww * 1.0, hh * 1.02, .26], ry + (r() - .5) * .05, (r() - .5) * .05, (r() - .5) * .06); } y += hh * .97; row++; }
  };
  wall(w, (m) => [m, L2 - .03], 0, 0, true); wall(w, (m) => [m, -L2 + .03], Math.PI, 0, true); wall(l, (m) => [-W2 + .03, m], Math.PI / 2); wall(l, (m) => [W2 - .03, m], Math.PI / 2);
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (let y = -.4, i = 0; y < H - .1; i++) { const h = .24 + r() * .09; put((lite ? 'c' : 'a') + ((r() * 7) | 0), x * (W2 - .10), y + h / 2, z * (L2 - .10), i % 2 ? [.56, h * 1.04, .38] : [.38, h * 1.04, .56], 0, 0, 0, '#f3e7d2'); y += h; }
  kit.in(F, () => {
    const wood = (a, b, c, x, y, z, k = '#9a7a5c', o = {}) => kit.box('wood', a, b, c, x, y, z, { color: k, tone: .1, c: .01, ...o });
    // 戸
    for (let i = 0; i < 5; i++) wood(D.w / 5 - .012, D.h - .06 + (r() - .5) * .02, .06, D.x + (i - 2) * D.w / 5, .02, L2 + .015, ['#8f6844', '#9b7350', '#835d3c'][i % 3]); for (const y of [.36, 1.40]) wood(D.w - .08, .11, .03, D.x, y, L2 + .058, '#77543a'); kit.box('plain', .035, .13, .05, D.x + .32, .92, L2 + .07, { color: '#3a3532', c: .005 });
    wood(D.w + .34, .17, .34, D.x, D.h - .02, L2 - .02, '#8a6b50'); for (const s of [-1, 1]) wood(.10, D.h, .22, D.x + s * (D.w / 2 + .04), 0, L2, '#8a6b50');
    // 窓・よろい戸・花箱
    kit.box('plain', Wn.w, Wn.h, .05, Wn.x, Wn.y, L2 - .01, { color: '#4a6479', c: 0 }); wood(.045, Wn.h, .05, Wn.x, Wn.y, L2 + .02, '#e8dcc6'); wood(Wn.w, .045, .05, Wn.x, Wn.y + Wn.h * .52, L2 + .02, '#e8dcc6'); for (const s of [-1, 1]) { wood(.07, Wn.h + .08, .20, Wn.x + s * (Wn.w / 2 + .02), Wn.y - .03, L2 + .01, '#8a6b50'); for (let i = 0; i < 3; i++) wood(.115, Wn.h + .02, .04, Wn.x + s * (Wn.w / 2 + .12 + i * .118), Wn.y - .01, L2 + .125, i % 2 ? '#a57a54' : '#976c48'); for (const y of [.14, .58]) wood(.36, .07, .025, Wn.x + s * (Wn.w / 2 + .24), Wn.y + y, L2 + .155, '#7f5a3d'); }
    wood(Wn.w + .3, .12, .30, Wn.x, Wn.y + Wn.h, L2 - .01, '#8a6b50'); wood(Wn.w + .36, .17, .22, Wn.x, Wn.y - .22, L2 + .20, '#8d6344');
    // 軒と母屋・破風
    const sl = Math.hypot(W2 + .42, RH * (W2 + .42) / W2), an = Math.atan2(RH, W2); for (const s of [-1, 1]) for (const z of [L2 + .36, -L2 - .36]) kit.add('wood', new T.BoxGeometry(sl, .15, .08), { m: at(s * (W2 + .42) / 2, H + RH - RH * (W2 + .42) / W2 / 2 + .02, z, 0, 0, -s * an), color: '#7d5f47' });
    for (const [x, y] of [[0, H + RH - .13], [-W2 * .52, H + RH * .48 - .11], [W2 * .52, H + RH * .48 - .11], [-W2 - .04, H - .10], [W2 + .04, H - .10]]) wood(.14, .15, l + .74, x, y, 0, '#7d5f47');
    for (const s of [-1, 1]) kit.add('wood', new T.BoxGeometry(sl, .05, l + .74), { m: at(s * (W2 + .42) / 2, H + RH - RH * (W2 + .42) / W2 / 2 + .075, 0, 0, 0, -s * an), color: '#6b523f' });
  });
  // 板石の屋根：軒から棟へ重ね葺き
  { const an = Math.atan2(RH, W2), sl = Math.hypot(W2 + .46, RH * (W2 + .46) / W2), rows = 9, Z = L2 + .44; for (const s of [-1, 1]) for (let j = 0; j < rows; j++) { let z = -Z - r() * .25; while (z < Z) { const q = .30 + r() * .34, m = z + q / 2; z += q * .98; if (m > Z + .05 || m < -Z - .05) continue; const u = (j + .5) / rows, d = sl * (1 - u), x = s * d * Math.cos(an), y = H + RH + .17 - d * Math.sin(an) + r() * .015, mo = r(); if (chim(x, m)) continue; put((lite ? 'p' : 'q') + ((r() * 5) | 0), x, y, m, [sl / rows * 1.62, .075 + r() * .03, q * 1.03], (r() - .5) * .07, (r() - .5) * .05, -s * (an - .085) + (r() - .5) * .04, mo < .16 ? '#a9b06a' : mo < .34 ? '#b9b7a0' : ['#c9c4c0', '#b9b3b2', '#d6cdc2', '#aca9ac'][(r() * 4) | 0]); } }
    for (let z = -Z; z < Z; z += .42) if (!chim(0, z + .2)) put('q' + ((r() * 5) | 0), 0, H + RH + .25, z + .21, [.44, .10, .48], (r() - .5) * .08, 0, (r() - .5) * .08, r() < .4 ? '#aab070' : '#cbc4ba'); }
  function chim(x, z) { return Math.abs(x + .75) < .32 && Math.abs(z + 1.35) < .34; }
  { const cx = -.75, cz = -1.35; let y = H + .55; for (let i = 0; y < H + RH + .62; i++) { const h = .17 + r() * .05; for (const s of [-1, 1]) { put((lite ? 'c' : 'a') + ((r() * 7) | 0), cx + s * .19, y + h / 2, cz + (i % 2 ? .06 : -.06) * s, i % 2 ? [.40, h * 1.05, .62] : [.42, h * 1.05, .74], 0, 0, 0); } y += h; } kit.in(F, () => { kit.box('trim', .92, .10, .92, cx, y, cz, { color: '#dcd2c4', c: .02 }); for (const s of [-1, 1]) kit.box('trim', .16, .16, .7, cx + s * .28, y + .10, cz, { color: '#cfc4b6', c: .02 }); kit.box('trim', .98, .08, .98, cx, y + .25, cz, { color: '#d9d0c4', c: .02 }); }); }
  // 戸口の踏み石
  put('f1', D.x, .02, L2 + .42, [1.25, .34, .62], 0, 0, 0, '#efe6da'); put('f2', D.x + .1, -.12, L2 + .95, [1.35, .30, .6], .1, 0, 0, '#e6ddd2');
  const p = (x, z) => { const v = V(x, 0, z).applyMatrix4(F); return [v.x, v.z]; }, E = .02, c = [p(-W2 - E, -L2 - E), p(W2 + E, -L2 - E), p(W2 + E, L2 + E), p(-W2 - E, L2 + E)]; for (let i = 0; i < 4; i++) st.solids.push([...c[i], ...c[(i + 1) % 4], .16]); st.solids.push([...p(0, -L2 + 1), ...p(0, L2 - 1), W2 - .3]);
  // つた：左の軒から妻の角へ／窓の花
  const face = (x, y, z, n, s) => { const m = F.clone().multiply(at(x, y, z)), P = V().setFromMatrixPosition(m), N = n.clone().transformDirection(F); f.face(r() < .5 ? 'ivy0' : 'ivy1', P, N, s, r() < .2 ? '#c6cc92' : '#9ab07e', .22); };
  for (let i = 0; i < (lite ? 90 : 190); i++) { const u = r(), a = Math.pow(r(), 1.6), z = L2 - .1 - u * 3.6, y = H - .02 - a * (1.9 * Math.pow(Math.abs(Math.sin(u * 4.4 + .7)), 1.2) + .12); face(-W2 - .13 - r() * .06, y, z, V(-1, .25 + r() * .4, (r() - .5) * .7), .9 + r() * .55); }
  for (let i = 0; i < (lite ? 40 : 84); i++) { const y = H + .1 - Math.pow(r(), .9) * 1.9, x = -W2 + .02 + r() * (.16 + .46 * (y / H) * r()); face(x, y, L2 + .13 + r() * .05, V((r() - .5) * .7, .25 + r() * .4, 1), .8 + r() * .5); }
  for (let i = 0; i < 26; i++) { const v = V(Wn.x + (r() - .5) * .9, Wn.y - .02 + r() * .13, L2 + .20 + (r() - .5) * .16).applyMatrix4(F); f.put(i % 3 ? 'boxf' : 'ivy1', at(v.x, v.y, v.z, r() * 6, .3 * r(), 0, i % 3 ? .9 + r() * .5 : .5), i % 3 ? ['#ff7fb0', '#f25c8f', '#ffc3da', '#fff2f4'][(r() * 4) | 0] : '#8fb06a', .1); }
  return { p, F };
}
// 柵：角を落とした割り材。pts=[[x,z,高さ?,太さ?],…]は杭の位置そのもの
export function fence(kit, pts, solids, o = {}) {
  const r = kit.rand, T0 = o.t || .15, H = o.h || 1.08, C = ['#b59a80', '#a88f79', '#bda58b', '#9d8571'], post = (x, z, h, t, ry) => { const y = hAt(x, z); let g = new T.CylinderGeometry(t * .60, t * .66, h + .35, o.lo ? 4 : 7, o.lo ? 1 : 5); const p = g.attributes.position; if (!o.lo) for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), k = 1 + .10 * Math.sin(Math.atan2(Z, X) * 3 + Y * 2 + x) + .05 * Math.sin(Y * 9 + Math.atan2(Z, X) * 5); p.setXYZ(i, X * k, Y + (Y > h / 2 ? (X * .22 + Z * .1) : 0), Z * k); } g = g.toNonIndexed(); g.computeVertexNormals(); kit.add('wood', g, { m: at(x, y + h / 2 - .175, z, ry + .4, (r() - .5) * .06, (r() - .5) * .06), color: C[(r() * 4) | 0], tone: .06, shade: (X, Y) => .74 + .26 * Math.min(1, Math.max(0, (Y - y) / .3)) }); };
  const P = pts.map(([x, z, h = H, t = T0]) => ({ x, z, h: h * (.96 + r() * .08), t, y: hAt(x, z) })); P.forEach((a, i) => { const b = P[i + 1] || P[i - 1]; post(a.x, a.z, a.h, a.t, Math.atan2(b.x - a.x, b.z - a.z)); if (!P[i + 1]) return; const L = Math.hypot(b.x - a.x, b.z - a.z), nx = (b.z - a.z) / L, nz = -(b.x - a.x) / L, off = (o.side ?? 1) * a.t * .46;
    for (const k of [.80, .40]) { const y0 = a.y + a.h * k + (r() - .5) * .04, y1 = b.y + b.h * k + (r() - .5) * .04, A = V(a.x + nx * off, y0, a.z + nz * off), B = V(b.x + nx * off, y1, b.z + nz * off), d = B.clone().sub(A), len = d.length() + a.t * 1.5, hh = a.t * .98, g0 = new T.BoxGeometry(hh * .52, hh, len, o.lo ? 1 : 2, o.lo ? 1 : 2, o.lo ? 1 : 8), p = g0.attributes.position; if (!o.lo) for (let i = 0; i < p.count; i++) { const Z = p.getZ(i), X = p.getX(i), Y = p.getY(i), e = Math.abs(X) > hh * .2 && Math.abs(Y) > hh * .4 ? .80 : 1; p.setXYZ(i, X * e, Y * e * (1 + .07 * Math.sin(Z * 4.1 + k * 9 + a.x)) + .012 * Math.sin(Z * 2.7 + a.z + k), Z); } const g = g0.toNonIndexed(); g.computeVertexNormals(); const m = new T.Matrix4().lookAt(B, A, V(0, 1, 0)); m.setPosition(A.lerp(B, .5)); kit.add('wood', g, { m, color: C[(r() * 4) | 0], tone: .07 }); if (!o.lo && a.t > .16) kit.add('plain', new T.SphereGeometry(.018, 6, 4), { m: at(a.x + nx * (off + hh * .3), y0, a.z + nz * (off + hh * .3)), color: '#5b4a3e' }); }
    solids.push([a.x, a.z, b.x, b.z, .09]); });
}
export function signpost(kit, solids, x, z, arms) { const y = hAt(x, z); kit.tube('wood', [[x, y - .2, z], [x + .03, y + 2.0, z]], .062, { k: 7, n: 1, taper: .85, color: '#a08468' }); for (const [h, a, l] of arms) kit.in(at(x, y + h, z, a), () => { const s = new T.Shape(); s.moveTo(.02, -.09); s.lineTo(l - .12, -.095); s.lineTo(l, 0); s.lineTo(l - .12, .095); s.lineTo(.02, .09); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: .035, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 1 }); g.translate(0, 0, .05); kit.add('wood', g, { color: '#bd9a78' }); }); solids.push([x, z, x + .01, z, .1]); }
// 石の腰かけ
export function bench(kit, st, x, z, a) { const y = hAt(x, z); st.put('f0', at(x, y + .40, z, a, 0, 0, [1.7, .36, .56]), '#dcd8d4'); for (const s of [-1, 1]) st.put('c' + (s + 2), at(x + Math.cos(a) * s * .5, y + .14, z - Math.sin(a) * s * .5, a + .2 * s, 0, 0, [.38, .42, .42]), '#cfccd0'); st.solids.push([x - Math.cos(a) * .7, z + Math.sin(a) * .7, x + Math.cos(a) * .7, z - Math.sin(a) * .7, .24]); }
