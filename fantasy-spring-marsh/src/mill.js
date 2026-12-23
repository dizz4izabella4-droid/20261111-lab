// 石の塔の風車（「麦穂と風車の巡礼路」の mill.js の mill() を無改変で写したもの）
import * as T from 'three';
import { at } from './kit.js';
const V = (x, y, z) => new T.Vector3(x, y, z), WD = '#ab937b', WD2 = '#937c68';
// 戻り値：回る羽根のグループ
export function mill(kit, scene, mats, x, y, z, yaw, s, o = {}) {
  const lo = o.lo, seg = lo ? 20 : 44; let sail;
  kit.in(at(x, y, z, yaw, 0, 0, s), () => { // +Z＝羽根の向き
    const tower = (r0, r1, y0, y1, mat, u = 6) => { const N = 8, g = new T.LatheGeometry(Array.from({ length: N + 1 }, (_, i) => { const t = i / N; return new T.Vector2(r0 + (r1 - r0) * Math.pow(t, .82), y0 + (y1 - y0) * t); }), seg), a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, y0 / 4 + a.getY(i) * (y1 - y0) / 4); kit.add(mat, g, { uv: 'keep', color: '#fff3e0', shade: (X, Y) => 1 - .16 * Math.exp(-Math.max(0, Y) * 1.2) - .12 * Math.exp(-Math.max(0, y1 - Y) * 2.2) }); };
    tower(4.0, 2.85, -.4, 10.2, 'rubble'); kit.lathe('trim', [[2.86, 9.86], [3.02, 9.9], [3.04, 10.12], [2.86, 10.2]], 0, 0, 0, { seg, color: '#d9c4a4' });
    const rad = (Y) => 4.0 + (2.85 - 4.0) * Math.pow((Y + .4) / 10.6, .82);
    const open = (a, Y, w, h, door) => { const R = rad(Y + h / 2) + .055; kit.in(at(Math.sin(a) * R, Y, Math.cos(a) * R, a, -.09), () => { kit.box('plain', w, h - w * .5, .10, 0, 0, 0, { c: 0, color: door ? '#5b3d28' : '#33302f' }); const g = new T.CylinderGeometry(w / 2, w / 2, .10, 12, 1, false, 0, Math.PI); g.rotateX(Math.PI / 2); g.rotateZ(Math.PI / 2); kit.add('plain', g, { m: at(0, h - w * .5, 0, 0, 0, 0), color: door ? '#5b3d28' : '#33302f' }); if (lo) return; kit.arch(0, h - w * .5, w / 2, w / 2, .19, .22, .02, 7, { color: '#f0dcc0' }); const n = Math.round((h - w * .5) / .3); for (const q of [-1, 1]) for (let i = 0; i < n; i++) kit.box('trim', i % 2 ? .20 : .28, (h - w * .5) / n - .01, .20, q * (w / 2 + (i % 2 ? .10 : .14)), (h - w * .5) / n * i, .02, { color: '#efdcc2', tone: .07 }); kit.box('trim', w + .5, .13, .34, 0, -.12, .06, { color: '#e2cfb4' }); if (door) for (let i = 0; i < 4; i++) kit.box('wood', w / 4 - .015, h - w * .35, .05, (i - 1.5) * w / 4, 0, .06, { color: '#8a5f3c', tone: .1, c: .005 }); }); };
    const F = o.face ?? .55; open(F, 0, 1.15, 2.05, 1); open(F, 2.75, .95, 1.75, 1); for (const Y of [5.35, 7.65]) open(F, Y, .62, 1.0); if (!lo) { for (const q of [1.7, 3.4, -1.3]) { open(F + q, 3.4, .6, 1.0); open(F + q + .3, 6.4, .55, .9); } open(F + 3.1, 0, 1.0, 1.9, 1); }
    // 回廊
    const DY = 2.62, DR = 5.5, np = lo ? 14 : 26; { const g = new T.RingGeometry(3.4, DR, lo ? 28 : 52, 1); g.rotateX(-Math.PI / 2); kit.add('wood', g, { m: at(0, DY, 0), color: WD, uv: 'box' }); const h = g.clone(); h.rotateX(Math.PI); kit.add('wood', h, { m: at(0, DY - .14, 0), color: '#7a593f', uv: 'box' }); kit.lathe('wood', [[DR, DY - .22], [DR + .05, DY - .22], [DR + .05, DY + .03], [DR, DY + .03]], 0, 0, 0, { seg: np * 2, uv: 'keep', color: WD2 }); }
    const tor = (R, Y, r, c) => { const g = new T.TorusGeometry(R, r, 5, np * 2); g.rotateX(Math.PI / 2); kit.add('wood', g, { m: at(0, Y, 0), color: c, uv: 'keep' }); }; tor(DR - .08, DY + 1.0, .055, WD); tor(DR - .08, DY + .55, .038, WD2); if (!lo) tor(DR - .08, DY + .22, .03, WD2);
    for (let i = 0; i < np; i++) { const a = i / np * 6.283, c = Math.sin(a), d = Math.cos(a); kit.box('wood', .10, 1.12, .10, c * (DR - .08), DY - .02, d * (DR - .08), { ry: a, color: WD, tone: .1, c: lo ? 0 : .01 }); if (i % 2 === 0) { const R0 = rad(.9); kit.tube('wood', [[c * R0, .85, d * R0], [c * (DR - .3), DY - .2, d * (DR - .3)]], .085, { k: 5, n: 1, color: WD2 }); if (!lo) kit.box('wood', .15, .17, DR - 3.3, c * (DR + 3.5) / 2, DY - .30, d * (DR + 3.5) / 2, { ry: a, color: WD2, c: 0 }); } }
    // 板葺きの帽子：円い軒から前後の棟へ
    { const n = seg, E = 3.45, y0 = 10.02, h = 2.75, pos = [], uv = [], P = (i, k) => { const a = i / n * 6.283, sx = Math.sin(a), cz = Math.cos(a), e = [sx * E, y0 - .05, cz * E * 1.03], t = [sx * .10, y0 + h, Math.max(-1.0, Math.min(1.5, cz * 2.6))], m = Math.pow(k, .92); return [e[0] + (t[0] - e[0]) * k, e[1] + (t[1] - e[1]) * m, e[2] + (t[2] - e[2]) * k]; }; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const k0 = j / 4, k1 = (j + 1) / 4, a = P(i, k0), b = P(i + 1, k0), c = P(i + 1, k1), d = P(i, k1), W = E * 6.283 / 2.4, u = (q, k) => [q / n * W * (1 - .35 * k), k * 1.6]; for (const [p, q, k] of [[a, i, k0], [b, i + 1, k0], [c, i + 1, k1], [a, i, k0], [c, i + 1, k1], [d, i, k1]]) { pos.push(...p); uv.push(...u(q, k)); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); kit.add('shingle', g, { uv: 'keep', color: '#ffffff' }); kit.lathe('wood', [[E - .5, y0 - .12], [E, y0 - .12], [E + .02, y0 - .02]], 0, 0, 0, { seg: n, uv: 'keep', color: '#6f523c' }); kit.box('wood', .22, .2, 2.7, 0, y0 + h - .06, .25, { color: '#93715a' }); kit.box('wood', 1.5, 1.7, .5, 0, y0 - .1, 2.75, { color: '#8b6547' }); }
    // 尾の支え木
    for (const q of lo ? [0] : [-.32, 0, .32]) kit.tube('wood', [[Math.sin(q) * 1.6, 10.6, -2.6], [Math.sin(q) * 1.4, 6.6, -4.4], [Math.sin(q * .2) * 1.5, DY + .1, -5.3]], q ? .075 : .13, { k: 6, n: 4, color: WD2 });
    if (!lo) kit.box('wood', 2.2, .12, .12, 0, 7.4, -4.1, { color: WD2 });
    const hub = V(0, 10.75, 4.35), k2 = kit.sub(); kit.tube('wood', [[0, 10.75, 1.6], [0, 10.75, 4.7]], .24, { k: 10, n: 1, color: '#7b5a42' });
    for (let b = 0; b < 4; b++) k2.in(at(0, 0, 0, 0, 0, b * Math.PI / 2), () => {
      k2.tube('wood', [[0, 0, 0], [0, 8.7, 0]], .125, { k: 6, n: 1, taper: .55, color: '#8c6749' }); const w = 1.02, y0 = 2.35, y1 = 8.45, n = lo ? 6 : 11, tw = (Y) => .16 * (1 - (Y - y0) / (y1 - y0)) + .05;
      for (const q of [-1, 1]) k2.tube('wood', [[q * w, y0 - .1, q * w * tw(y0)], [q * w, y1 + .1, q * w * tw(y1)]], .030, { k: 4, n: 1, color: WD });
      for (let i = 0; i <= n; i++) { const Y = y0 + (y1 - y0) * i / n; k2.tube('wood', [[-w - .12, Y, -(w + .12) * tw(Y)], [w + .12, Y, (w + .12) * tw(Y)]], .021, { k: 4, n: 1, color: WD }); }
      const g = new T.PlaneGeometry(w * 2 - .06, y1 - y0 - .06, 6, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i) + (y0 + y1) / 2; p.setXYZ(i, X, Y, X * tw(Y) - .035 - .05 * Math.abs(Math.sin((Y - y0) / (y1 - y0) * n * Math.PI / 2)) * Math.cos(X / w * 1.4)); } g.computeVertexNormals(); k2.add('cloth', g, { uv: 'keep', color: '#ffffff', shade: (X, Y) => .94 + .06 * Math.sin(Y * 3 + X * 2) });
    });
    k2.lathe('wood', [[0, .5], [.2, .46], [.34, .2], [.36, -.3], [.24, -.4]].map(p => p), 0, 0, 0, { seg: 10, uv: 'keep', color: '#6d4f3a' });
    sail = new T.Group(); k2.build(mats, sail, {}); sail.children.forEach(c => { c.castShadow = false; }); sail.applyMatrix4(kit.frame.clone().multiply(at(hub.x, hub.y, hub.z, 0, -.10, 0))); scene.add(sail);
  });
  return sail;
}
