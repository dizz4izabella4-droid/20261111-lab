// 造形の道具箱（「藤花の白石中庭」の kit.js から必要な分）：材質ごとにまとめて1メッシュにする
import * as T from 'three';
export const rngOf = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const M = () => new T.Matrix4();
export const at = (x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => M().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s));
const TILE = { rubble: 4, trim: 2, bark: 1.2, shingle: 2.4, wood: 1, plain: 1, cloth: 1, rope: 1 };

export class Kit {
  constructor() { this.bin = {}; this.frame = M(); this.rand = rngOf(77); }
  sub() { const k = new Kit(); return k; }
  in(frame, fn) { const old = this.frame; this.frame = old.clone().multiply(frame); fn(); this.frame = old; }
  // uv: 'box'=実寸の箱投影 / 'keep'=元のまま / 'grain'=木目を長手方向へ
  add(mat, geo, { m, color = '#ffffff', uv, tone = 0, shade } = {}) {
    const key = mat;
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    uv ??= mat === 'wood' || mat === 'bark' ? 'grain' : 'box';
    const tile = TILE[mat] || 1;
    let grain = null;
    if (uv === 'grain') { g.computeBoundingBox(); const s = g.boundingBox.getSize(new T.Vector3()); grain = s.y >= s.x && s.y >= s.z ? 1 : s.x >= s.z ? 0 : 2; this._uv(g, tile, grain); }
    if (m) g.applyMatrix4(m);
    if (uv === 'box') this._uv(g, tile, null);
    const n = g.attributes.position.count, col = new Float32Array(n * 3), c = new T.Color(color);
    const k = 1 + (this.rand() - .5) * 2 * tone, p = g.attributes.position;
    for (let i = 0; i < n; i++) { const s = k * (shade ? shade(p.getX(i), p.getY(i), p.getZ(i)) : 1); col[i * 3] = c.r * s; col[i * 3 + 1] = c.g * s; col[i * 3 + 2] = c.b * s; }
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.applyMatrix4(this.frame);
    (this.bin[key] ??= []).push(g);
  }
  _uv(g, tile, grain) {
    const p = g.attributes.position, n = g.attributes.normal, u = new Float32Array(p.count * 2), o = grain == null ? 0 : this.rand() * 7;
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      let a, b;
      if (grain == null) { if (ay > .72) { a = X; b = -Z; } else if (ax > az) { a = Z; b = Y; } else { a = X; b = Y; } }
      else { const v = [X, Y, Z], r = [0, 1, 2].filter(k => k !== grain); b = v[grain]; a = [ax, ay, az][r[0]] > [ax, ay, az][r[1]] ? v[r[1]] : v[r[0]]; a = a * 1.6 + o; b = b * .8 + o * .37; }
      u[i * 2] = a / tile; u[i * 2 + 1] = b / tile;
    }
    g.setAttribute('uv', new T.BufferAttribute(u, 2));
  }
  box(mat, w, h, d, x, y, z, o = {}) { // 角を落とした直方体。x,zは中心、yは底
    const c = o.c ?? .012; let g;
    if (c <= 0) g = new T.BoxGeometry(w, h, d);
    else { const s = new T.Shape(); const a = w / 2 - c, b = h / 2 - c; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath(); g = new T.ExtrudeGeometry(s, { depth: d - 2 * c, bevelEnabled: true, bevelThickness: c, bevelSize: c, bevelSegments: 1, curveSegments: 1 }); g.translate(0, 0, -(d - 2 * c) / 2); }
    this.add(mat, g, { ...o, m: at(x, y + h / 2, z, o.ry || 0, o.rx || 0, o.rz || 0) });
  }
  lathe(mat, pts, x, y, z, o = {}) { this.add(mat, new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), o.seg || 28), { ...o, m: at(x, y, z) }); }
  tube(mat, pts, r, o = {}) {
    const c = new T.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : new T.Vector3(...p)));
    const n = o.n || Math.max(4, pts.length * 4), k = o.k || 6, g = new T.TubeGeometry(c, n, r, k);
    if (o.taper) { const p = g.attributes.position, v = new T.Vector3(), q = new T.Vector3(); for (let i = 0; i <= n; i++) { c.getPointAt(i / n, q); const f = 1 + (o.taper - 1) * i / n; for (let j = 0; j <= k; j++) { const a = i * (k + 1) + j; v.fromBufferAttribute(p, a).sub(q).multiplyScalar(f).add(q); p.setXYZ(a, v.x, v.y, v.z); } } }
    this.add(mat, g, { uv: 'grain', ...o });
  }
  // 迫石を1つずつ置いたアーチ
  arch(cx, sy, rx, ry, th, depth, z, n, o = {}) {
    const e = o.gap ?? .004;
    for (let i = 0; i < n; i++) {
      const key = o.key && i === (n - 1) / 2, k = th * (key ? 1.35 : 1);
      const a0 = Math.PI * i / n + e, a1 = Math.PI * (i + 1) / n - e, s = new T.Shape(), c = .010, q = 4;
      for (let j = 0; j <= q; j++) { const a = a0 + (a1 - a0) * j / q; s[j ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * (rx + c), sy + Math.sin(a) * (ry + c)); }
      for (let j = q; j >= 0; j--) { const a = a0 + (a1 - a0) * j / q; s.lineTo(cx + Math.cos(a) * (rx + k - c), sy + Math.sin(a) * (ry + k - c)); }
      s.closePath();
      const dd = depth + (key ? .05 : 0), g = new T.ExtrudeGeometry(s, { depth: dd - 2 * c, bevelEnabled: true, bevelSize: c * .8, bevelThickness: c, bevelSegments: 1 });
      g.translate(0, 0, z - dd / 2 + c); this.add('trim', g, { tone: .05, color: o.color || '#ffffff' });
    }
  }
  build(mats, scene, cast = {}) {
    const out = [], CELL = cast.cell || 1e9, c = new T.Vector3();
    for (const [k, all] of Object.entries(this.bin)) { const cells = new Map(); for (const g of all) { g.computeBoundingBox(); g.boundingBox.getCenter(c); const q = Math.floor(c.x / CELL) + ',' + Math.floor(c.z / CELL); (cells.get(q) || cells.set(q, []).get(q)).push(g); }
      for (const list of cells.values()) {
        const n = list.reduce((s, g) => s + g.attributes.position.count, 0), g = new T.BufferGeometry();
        for (const [a, sz] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) { const d = new Float32Array(n * sz); let o = 0; for (const q of list) { d.set(q.attributes[a].array, o); o += q.attributes[a].array.length; } g.setAttribute(a, new T.BufferAttribute(d, sz)); }
        const me = new T.Mesh(g, mats[k]); me.name = k; me.castShadow = cast[k] !== false; me.receiveShadow = true; scene.add(me); out.push(me);
      } }
    this.bin = {}; return out;
  }
}
