// 造形の道具箱：材質ごとにまとめて1メッシュにする／石のアーチ・壁・窓・屋根
import * as T from 'three';
export const rngOf = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const M = () => new T.Matrix4();
export const at = (x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => M().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s));
const TILE = { ashlar: 4, trim: 2, flag: 7.2, slate: 3, wood: 1, plain: 1, glass: 1, leafless: 1 };

export class Kit {
  constructor() { this.bin = {}; this.frame = M(); this.solids = []; this.rand = rngOf(77); }
  in(frame, fn) { const old = this.frame; this.frame = old.clone().multiply(frame); fn(); this.frame = old; }
  // uv: 'box'=実寸の箱投影 / 'keep'=元のまま / 'grain'=木目を長手方向へ
  add(mat, geo, { m, color = '#ffffff', uv, tone = 0, shade } = {}) {
    const key = this.ghost && mat !== 'wood' ? mat + '!' : mat;
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    uv ??= mat === 'wood' ? 'grain' : 'box';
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
  // 壁：正面が z=0、奥へ厚みt。op={x(中心),y,w,h,arch(起拱から頂部の高さ)}
  wall(mat, x0, x1, h, t, ops = [], o = {}) {
    const s = new T.Shape(), top = o.gable;
    const path = (P, q, first) => { // 開口の輪郭
      const a = q.x - q.w / 2, b = q.x + q.w / 2, r = q.arch || 0, sp = q.y + q.h - r;
      if (first) P.moveTo(a, q.y); else P.lineTo(a, q.y);
      P.lineTo(a, sp);
      if (r) for (let i = 1; i < 20; i++) { const u = Math.PI * (1 - i / 20); P.lineTo(q.x + Math.cos(u) * q.w / 2, sp + Math.sin(u) * r); }
      else P.lineTo(a, q.y + q.h);
      P.lineTo(b, sp); P.lineTo(b, q.y);
    };
    s.moveTo(x0, 0);
    for (const q of ops.filter(q => q.y <= 0).sort((a, b) => a.x - b.x)) path(s, q);
    s.lineTo(x1, 0); s.lineTo(x1, h); if (top) s.lineTo((x0 + x1) / 2, h + top); s.lineTo(x0, h); s.closePath();
    for (const q of ops.filter(q => q.y > 0)) { const p = new T.Path(); path(p, q, true); p.closePath(); s.holes.push(p); }
    const g = new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }); g.translate(0, 0, -t);
    this.add(mat, g, o);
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
  // 屋根の面：軒の左右→棟の右左（3点なら三角形）
  roof(a, b, c, d, o = {}) {
    const P = [a, b, c, d].filter(Boolean).map(p => new T.Vector3(...p)), u = P[1].clone().sub(P[0]).normalize();
    const nn = u.clone().cross(P[P.length - 1].clone().sub(P[0])).normalize(), v = nn.clone().cross(u);
    const idx = P.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2], pos = [], nor = [], uv = [];
    for (const i of idx) { const q = P[i].clone().sub(P[0]); pos.push(...P[i].toArray()); nor.push(...nn.toArray()); uv.push(q.dot(u) / 3 + (o.off || 0), q.dot(v) / 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    this.add('slate', g, { uv: 'keep', color: o.color || '#ffffff' });
  }
  ridge(a, b, o = {}) { // 棟瓦の連なり
    const A = new T.Vector3(...a), B = new T.Vector3(...b), L = A.distanceTo(B), n = Math.max(1, Math.round(L / .34)), dir = B.clone().sub(A).normalize();
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), dir);
    for (let i = 0; i < n; i++) { const g = new T.CylinderGeometry(.075, .082, L / n * 1.04, 7, 1, false); g.rotateZ(-Math.PI / 2); g.applyQuaternion(q); const p = A.clone().lerp(B, (i + .5) / n); g.translate(p.x, p.y - .01, p.z); this.add('plain', g, { color: o.color || '#cda488', tone: .1 }); }
  }
  // 寄棟（棟は長手）。x0..z1は壁の外形
  hip(x0, x1, z0, z1, y, h, o = {}) {
    const e = o.over ?? .38, X0 = x0 - e, X1 = x1 + e, Z0 = z0 - e, Z1 = z1 + e, i = o.inset ?? Math.min(X1 - X0, Z1 - Z0) * .5; let A, B;
    if (X1 - X0 >= Z1 - Z0) {
      const zc = (Z0 + Z1) / 2; A = [X0 + i, y + h, zc]; B = [X1 - i, y + h, zc];
      this.roof([X0, y, Z1], [X1, y, Z1], B, A); this.roof([X1, y, Z0], [X0, y, Z0], A, B); this.roof([X1, y, Z1], [X1, y, Z0], B); this.roof([X0, y, Z0], [X0, y, Z1], A);
      if (o.hips !== 0) for (const [p, q] of [[[X1, y, Z1], B], [[X1, y, Z0], B], [[X0, y, Z1], A], [[X0, y, Z0], A]]) this.ridge(p, q, { color: '#66789a' });
    } else {
      const xc = (X0 + X1) / 2; A = [xc, y + h, Z0 + i]; B = [xc, y + h, Z1 - i];
      this.roof([X1, y, Z1], [X1, y, Z0], A, B); this.roof([X0, y, Z0], [X0, y, Z1], B, A); this.roof([X0, y, Z1], [X1, y, Z1], B); this.roof([X1, y, Z0], [X0, y, Z0], A);
      if (o.hips !== 0) for (const [p, q] of [[[X1, y, Z1], B], [[X0, y, Z1], B], [[X1, y, Z0], A], [[X0, y, Z0], A]]) this.ridge(p, q, { color: '#66789a' });
    }
    this.ridge(A, B, o);
    this.box('trim', X1 - X0 - .14, .13, Z1 - Z0 - .14, (X0 + X1) / 2, y - .15, (Z0 + Z1) / 2, { c: .02, color: '#e6d3b4' });
    this.box('trim', x1 - x0 + .22, .14, z1 - z0 + .22, (x0 + x1) / 2, y - .30, (z0 + z1) / 2, { c: .03 });
    return [A, B];
  }
  // 窓：石の枠・木の建具・ガラス・鎧戸
  window(x, y, w, h, o = {}) {
    const dz = -(o.recess ?? .17), tw = .17, wd = o.wood || '#c98a50';
    if (o.frame !== 0) {
      const f = .035, n = Math.max(2, Math.round(h / .36));
      for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const ww = i % 2 ? tw + .07 : tw; this.box('trim', ww, h / n - .006, .1, x + s * (w / 2 + ww / 2), y + h / n * i, f - .05, { tone: .05 }); }
      this.box('trim', w + tw * 2 + .2, .22, .12, x, y + h, f - .055, { tone: .03 }); this.box('trim', .2, .27, .15, x, y + h - .012, f - .05, {});
      this.box('trim', w + tw * 2 + .16, .11, .26, x, y - .11, .03, { c: .02 });
    }
    this.add('glass', new T.PlaneGeometry(w, h), { m: at(x, y + h / 2, dz - .03), uv: 'keep' });
    const b = (bw, bh, bx, by, d = .05) => this.box('wood', bw, bh, d, x + bx, y + by, dz, { color: wd, c: .006, tone: .06 });
    for (const s of [-1, 1]) { b(.065, h, s * (w / 2 - .032), 0, .08); b(.05, h - .12, s * .027, .06, .07); }
    b(w, .07, 0, 0, .08); b(w, .065, 0, h - .065, .08);
    const rows = o.rows || 3; for (let i = 1; i < rows; i++) b(w - .1, .024, 0, h * i / rows - .012, .04);
    for (const s of [-1, 1]) b(.022, h - .1, s * w / 4, .05, .04);
    if (o.shutters) for (const s of [-1, 1]) {
      const sw = o.sw || w * .5, sx = x + s * (w / 2 + tw + sw / 2 + .03), c = '#7391c0';
      const k = 4; for (let i = 0; i < k; i++) this.box('wood', sw / k - .006, h + .1, .035, sx - sw / 2 + sw / k * (i + .5), y - .05, .075, { color: c, tone: .07, c: .006 });
      for (const v of [.16, .84]) { this.box('wood', sw - .02, .085, .03, sx, y + h * v - .04, .1, { color: '#6482b2', c: .008 }); this.box('plain', sw * .72, .022, .012, sx - s * sw * .12, y + h * v - .01, .12, { color: '#2a3547', c: 0 }); }
      this.box('wood', .07, h * .72, .026, sx, y + h * .14, .098, { color: '#6482b2', rz: s * .28, c: .006 });
    }
    if (o.planter) { this.box('wood', w + .3, .2, .24, x, y - .13, .22, { color: '#9a6a3f' }); }
  }
  wallSolid(ax, az, bx, bz, r = .12) { const f = this.frame, a = new T.Vector3(ax, 0, az).applyMatrix4(f), b = new T.Vector3(bx, 0, bz).applyMatrix4(f); this.solids.push([a.x, a.z, b.x, b.z, r]); }
  build(mats, scene, cast = {}) {
    const out = [];
    for (const [k, list] of Object.entries(this.bin)) {
      const n = list.reduce((s, g) => s + g.attributes.position.count, 0), g = new T.BufferGeometry();
      for (const [a, sz] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) { const d = new Float32Array(n * sz); let o = 0; for (const q of list) { d.set(q.attributes[a].array, o); o += q.attributes[a].array.length; } g.setAttribute(a, new T.BufferAttribute(d, sz)); }
      const me = new T.Mesh(g, mats[k]); me.name = k; me.castShadow = cast[k] !== false && !k.endsWith('!'); me.receiveShadow = true; scene.add(me); out.push(me);
    }
    this.bin = {}; return out;
  }
}
