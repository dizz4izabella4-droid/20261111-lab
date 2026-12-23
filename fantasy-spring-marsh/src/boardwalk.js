// 木道：床板・縁木・杭・縄の手すり・灯り。線（PATHS の deck）を渡すと、分かれ道の切れ目まで自動で組む
import * as T from 'three';
import { at, rngOf } from './kit.js';
import { hAt, PATHS, ISLE, WATER } from './land.js';
const V = (x, y, z) => new T.Vector3(x, y, z);
const MAINFIX = [-1, -1]; // 原画の柱の位置に合わせる微調整
const PL = ['#f0cfb4', '#e2c1a4', '#f6dcc4', '#d6b597', '#ebc9aa', '#e4c9b4'], BM = '#cfb097', PO = '#c4a68c';
// 線に沿った長さ s（m）→ 位置と向き
export function along(pts) { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z)); const len = L[L.length - 1]; return { len, at: (s) => { s = Math.max(0, Math.min(len, s)); let a = 0, b = L.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (L[m] <= s) a = m; else b = m; } const t = (s - L[a]) / (L[b] - L[a] || 1), p = pts[a], q = pts[b], p0 = pts[Math.max(0, a - 1)], q0 = pts[Math.min(pts.length - 1, b + 1)]; const tx = (q.x - p0.x) * (1 - t) + (q0.x - p.x) * t, tz = (q.z - p0.z) * (1 - t) + (q0.z - p.z) * t, l = Math.hypot(tx, tz) || 1; return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t, tx: tx / l, tz: tz / l, sl: (q.y - p.y) / (Math.hypot(q.x - p.x, q.z - p.z) || 1) }; } }; }
// 角材を線に沿って通す。prof=[横, 縦]…（時計まわり）
function sweep(kit, mat, P, prof, color, tile = .8) {
  const p = [], uv = [], n = prof.length; let v = 0; const R = P.map((c, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l; return prof.map(([o, y]) => [c.x + nx * o, c.y + y, c.z + nz * o]); });
  for (let i = 1; i < P.length; i++) { const l = P[i].distanceTo(P[i - 1]), v2 = v + l * tile; let u = 0; for (let k = 0; k < n; k++) { const m = (k + 1) % n, w = Math.hypot(prof[m][0] - prof[k][0], prof[m][1] - prof[k][1]) * 1.6, a = R[i - 1][k], b = R[i - 1][m], c = R[i][m], d = R[i][k]; p.push(...a, ...d, ...b, ...b, ...d, ...c); uv.push(u, v, u, v2, u + w, v, u + w, v, u, v2, u + w, v2); u += w; } v = v2; }
  for (const [r, f] of [[R[0], 0], [R[R.length - 1], 1]]) for (let k = 1; k < n - 1; k++) { p.push(...r[0], ...(f ? r[k + 1] : r[k]), ...(f ? r[k] : r[k + 1])); uv.push(0, 0, .1, .1, .1, 0); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); kit.add(mat, g, { uv: 'keep', color, tone: .05 });
}
const beam = (w, h, y, c = .02) => [[-w / 2 + c, y], [-w / 2, y + c], [-w / 2, y + h - c], [-w / 2 + c, y + h], [w / 2 - c, y + h], [w / 2, y + h - c], [w / 2, y + c], [w / 2 - c, y]].reverse();
export function rope(kit, P, r, k = 7, n = 10) { const c = new T.CatmullRomCurve3(P), g = new T.TubeGeometry(c, n, r, k), u = g.attributes.uv, L = c.getLength(); for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * L / (r * 7), u.getY(i)); kit.add('rope', g, { uv: 'keep' }); }
// 四角い柱（角を落とし、頭を面取り）＋縄の巻きつけ
export function post(kit, x, y0, y1, z, ry, w, lo, wrap) {
  const c = lo ? 0 : .022, h = y1 - y0, s = new T.Shape(), a = w / 2; s.moveTo(-a + c, -a); s.lineTo(a - c, -a); if (c) s.lineTo(a, -a + c); s.lineTo(a, a - c); if (c) s.lineTo(a - c, a); s.lineTo(-a + c, a); if (c) s.lineTo(-a, a - c); s.lineTo(-a, -a + c); s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: h - .03, bevelEnabled: true, bevelThickness: .03, bevelSize: .022, bevelOffset: -.022, bevelSegments: 1, curveSegments: 1 }); g.rotateX(-Math.PI / 2); kit.add('wood', g, { m: at(x, y0, z, ry), color: PO, tone: .10, shade: (X, Y) => 1 - .30 * Math.max(0, Math.min(1, (y0 + .75 - Y) / .5)) });
  if (wrap != null) for (let j = 0; j < (lo ? 1 : 3); j++) { const R = a + .022, P = []; for (let i = 0; i < 12; i++) { const t = i / 12 * 6.2832, C = Math.cos(t), S = Math.sin(t), q = R / Math.pow(Math.abs(C) ** 6 + Math.abs(S) ** 6, 1 / 6); P.push(V(C * q, wrap + (j - 1) * .052 + i / 12 * .012, S * q)); } const cu = new T.CatmullRomCurve3(P, true), k = lo ? 4 : 6, N = lo ? 12 : 20, G = new T.TubeGeometry(cu, N, lo ? .05 : .028, k, true), u = G.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 5, u.getY(i)); kit.in(at(x, 0, z, ry), () => kit.add('rope', G, { uv: 'keep' })); }
}
const other = (P, x, z, m) => { for (const Q of PATHS) if (Q !== P && Q.deck) { const w = (Q.w + m) ** 2; for (const p of Q.pts) { const X = p.x - x, Z = p.z - z; if (X * X + Z * Z < w) return true; } } return Math.hypot(x - ISLE[0], z - ISLE[1]) < ISLE[2]; };
export function boardwalk(kit, top, S, lite) {
  const r = rngOf(31);
  for (const P of PATHS) if (P.deck) {
    const A = along(P.pts), w = P.w, n = Math.round(A.len / .25), d = A.len / n;
    for (let i = 0; i < n; i++) { const c = A.at((i + .5) * d), hid = P !== PATHS[0] && other(P, c.x, c.z, -.25) && Math.hypot(c.x - ISLE[0], c.z - ISLE[1]) > 3; if (hid) continue; const a = Math.atan2(-c.tx, -c.tz), W = w * 2 + (r() - .5) * .05, near = Math.hypot(c.x, c.z) < (lite ? 9 : 22);
      top.box('wood', W, .05, d - .012 - r() * .006, c.x, c.y - .05 + (r() - .5) * .005 - (P === PATHS[0] ? 0 : .003), c.z, { ry: a + (r() - .5) * .008, rx: Math.atan(c.sl), rz: (r() - .5) * .003, c: near ? .006 : 0, color: PL[(r() * 6) | 0], tone: .06 });
      if (near && !lite && Math.hypot(c.x, c.z) < 12) for (const q of [-1, 1]) for (const e of [-.055, .055]) top.add('plain', new T.CircleGeometry(.0075, 6).rotateX(-Math.PI / 2), { m: at(c.x - c.tz * q * (w - .30) + c.tx * e, c.y + .0045, c.z + c.tx * q * (w - .30) + c.tz * e), color: '#4a3a30', uv: 'keep' }); }
    // 桁（床の下を通る太い材）と杭
    const line = (s0, s1, o, y, st = .55) => { const m = Math.max(2, Math.ceil((s1 - s0) / st)), L = []; for (let i = 0; i <= m; i++) { const c = A.at(s0 + (s1 - s0) * i / m); L.push(V(c.x - c.tz * o, c.y + y, c.z + c.tx * o)); } return L; };
    for (const q of [-1, 1]) sweep(kit, 'wood', line(0, A.len, q * (w - .16), 0, lite ? 1.1 : .55), beam(.14, .17, -.22, .012), '#9c8069');
    const np = Math.round(A.len / 2.35); for (let i = 0; i <= np; i++) { const c = A.at(A.len * i / np), a = Math.atan2(-c.tx, -c.tz); if (P !== PATHS[0] && other(P, c.x, c.z, -.1)) continue; for (const q of [-1, 1]) { const x = c.x - c.tz * q * (w - .16), z = c.z + c.tx * q * (w - .16), g = hAt(x, z); if (g > -.24) continue; kit.add('wood', new T.CylinderGeometry(.10, .11, c.y - .2 - g + .35, lite ? 6 : 9, 1, true), { m: at(x, (c.y - .2 + g - .35) / 2, z, r() * 3), color: '#a58a73', tone: .1, shade: (X, Y) => .55 + .45 * Math.max(0, Math.min(1, (Y - WATER + .02) / .14)) }); } kit.box('wood', w * 2 + .1, .13, .15, c.x, c.y - .35, c.z, { ry: a, c: lite ? 0 : .01, color: '#967b65' }); }
    // 縁木・柱・縄：ほかの木道や降り口に重なる所は切る
    for (const q of [-1, 1]) { const o = q * (w - .02), runs = []; let s0 = null; const M = Math.ceil(A.len / .08); for (let i = 0; i <= M; i++) { const s = A.len * i / M, c = A.at(s), cut = other(P, c.x - c.tz * o, c.z + c.tx * o, .06); if (!cut && s0 === null) s0 = s; if ((cut || i === M) && s0 !== null) { if (s - s0 > .6) runs.push([s0, s]); s0 = null; } }
      for (const [a, b] of runs) { const near = 26, L = line(a, b, o, 0, lite ? .7 : .4); sweep(kit, 'wood', L, beam(.19, .15, -.03), BM); for (let i = 0; i < L.length - 1; i += 2) { const e = L[Math.min(L.length - 1, i + 2)]; S.push([L[i].x, L[i].z, e.x, e.z, .10]); }
        const main = P === PATHS[0], m = Math.max(1, Math.round((b - a - .24) / (main ? 2.38 : 2.6)) + (main && a < 1 ? MAINFIX[q < 0 ? 0 : 1] : 0)), pw = main ? .225 : .165, ph = main ? .80 : .66; let last = null; for (let i = 0; i <= m; i++) { const s = a + .12 + (b - a - .24) * i / m, c = A.at(s), x = c.x - c.tz * o, z = c.z + c.tx * o, dd = Math.hypot(x, z), lo = lite ? dd > 9 : dd > near, ry = Math.atan2(-c.tx, -c.tz) + (r() - .5) * .10, h = ph + (r() - .5) * .05, wy = c.y + h - .235; post(kit, x, Math.min(c.y - .32, c.y - .3), c.y + h, z, ry, pw, lo, wy); S.push([x, z, x + .01, z, .15]);
          const e = V(x, wy, z); if (last) { const t = e.clone().sub(last).normalize().multiplyScalar(.12), g = .12 + r() * .05, p0 = last.clone().add(t), p1 = e.clone().sub(t), Q = []; for (let k = 0; k <= 4; k++) { const u = k / 4; Q.push(p0.clone().lerp(p1, u).add(V(0, -g * 4 * u * (1 - u), 0))); } rope(kit, Q, main ? .029 : .022, lo ? 4 : 7, lo ? 5 : 12); } last = e; } } }
  }
}
// 腕木に吊った灯り。x,z=柱の根元、a=腕の向き（+X が腕の先）
export function lamp(kit, S, x, z, y, a, h = 2.42, lo) {
  const D = '#5a4a3a', B = '#8a6b3c'; S.push([x, z, x + .01, z, .13]);
  kit.in(at(x, y, z, a), () => { post(kit, 0, -.75, h, 0, 0, .165, lo); kit.box('wood', .24, .05, .24, 0, h, 0, { c: .01, color: '#bb9d84' }); kit.box('wood', .92, .10, .10, .36, h - .24, 0, { c: .012, color: PO }); kit.box('wood', .20, .07, .20, 0, h - .56, 0, { c: .01, color: '#b1937a' });
    kit.tube('wood', [[.05, h - .52, 0], [.20, h - .34, 0], [.42, h - .20, 0]], .034, { k: 5, n: lo ? 2 : 6, color: PO });
    const X = .66, Y = h - .30; kit.tube('plain', [[X, Y + .06, 0], [X, Y - .08, 0]], .010, { k: 4, n: 1, color: D }); const t = new T.TorusGeometry(.028, .007, 4, lo ? 6 : 12); kit.add('plain', t, { m: at(X, Y - .10, 0), color: D, uv: 'keep' });
    kit.lathe('plain', [[0, .10], [.022, .09], [.03, .06], [.05, .045], [.145, -.035], [.150, -.055], [.12, -.055]], X, Y - .22, 0, { seg: 6, color: B }); kit.lathe('glow', [[.088, -.055], [.098, -.10], [.074, -.29]], X, Y - .22, 0, { seg: 6, uv: 'keep', color: '#ffe9b0' });
    kit.lathe('plain', [[.080, -.28], [.100, -.285], [.095, -.31], [.03, -.33], [.018, -.36], [0, -.37]], X, Y - .22, 0, { seg: 6, color: B }); for (let i = 0; i < 6; i++) { const q = i / 6 * 6.2832 + Math.PI / 2; kit.tube('plain', [[X + Math.cos(q) * .108, Y - .27, Math.sin(q) * .108], [X + Math.cos(q) * .084, Y - .505, Math.sin(q) * .084]], .008, { k: 4, n: 1, color: D }); } });
}
