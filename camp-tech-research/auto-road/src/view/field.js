// 麦と草：同じ株の並びを区画ごとに使い回し、位置・高さ・風・消える距離は頂点シェーダーで決める
import * as T from 'three';
import { U, SPL, WIND, AIR, LIT } from './mats.js';
import { rngOf } from './kit.js';
const C = (c) => new T.Color(c);
class B { constructor() { this.p = []; this.c = []; this.n = []; this.t = []; }
  tri(a, b, c, ca, cb, cc, n, ta, tb, tc) { this.p.push(...a, ...b, ...c); for (const q of [ca, cb, cc]) this.c.push(q.r, q.g, q.b); for (let i = 0; i < 3; i++) this.n.push(...n); this.t.push(ta, tb, tc); }
  // 帯：pts=[x,y,z,幅]、dx,dz=幅の向き
  strip(P, dx, dz, c0, c1, n, H) { for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], u = i / (P.length - 1), v = (i + 1) / (P.length - 1), ca = c0.clone().lerp(c1, u), cb = c0.clone().lerp(c1, v), L = (q, s) => [q[0] + dx * q[3] * s, q[1], q[2] + dz * q[3] * s], ta = a[1] / H, tb = b[1] / H; if (a[3] > 0) this.tri(L(a, -1), L(a, 1), L(b, 1), ca, ca, cb, n, ta, ta, tb); if (b[3] > 0 || a[3] > 0) this.tri(L(a, -1), L(b, 1), L(b, -1), ca, cb, cb, n, ta, tb, tb); } }
  geo() { const g = new T.InstancedBufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['color', this.c, 3], ['normal', this.n, 3], ['aT', this.t, 1]]) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); return g; } }
const stemLo = C('#93aa46'), stemHi = C('#c9bc5e'), leafA = C('#88a83e'), leafB = C('#aebc52'), earD = C('#b88a35'), earM = C('#e0bd62'), earL = C('#f3da8e'), awn = C('#edcb72');
function ear(b, x, y, z, a, lv, r, H, L = .155) { // 穂：左右交互の小穂＋のぎ。a＝しなる向き
  const dx = Math.cos(a), dz = Math.sin(a), pt = (u) => { const s = u * L, k = .16 + u * .30; return [x + dx * s * k, y + s * (1 - k * .34), z + dz * s * k]; };
  if (lv === 0) {
    const n = 7; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const u = (i + (s > 0 ? .5 : 0)) / n, o = pt(u), tp = pt(Math.min(1.12, u + .26)), w = .0235 * (1 - .55 * Math.abs(u - .38)), sx = -dz * s, sz = dx * s, f = .0155;
      const bx = o[0], by = o[1], bz = o[2], mx = (o[0] + tp[0]) / 2, my = (o[1] + tp[1]) / 2 - .004, mz = (o[2] + tp[2]) / 2, T0 = by / H, T1 = tp[1] / H, tip = [tp[0] + sx * w * 1.15, tp[1], tp[2] + sz * w * 1.15], out = [mx + sx * w * 1.9, my, mz + sz * w * 1.9];
      for (const q of [-1, 1]) { const fr = [mx + sx * w * .75 + dx * f * q, my + .003, mz + sz * w * .75 + dz * f * q], nn = [sx * .5 + dx * q * .7, .35, sz * .5 + dz * q * .7]; b.tri([bx, by, bz], out, fr, earD, earM, earL, nn, T0, T0, T0); b.tri(out, tip, fr, earM, earL, earL, nn, T0, T1, T0); b.tri([bx, by, bz], fr, [mx, my, mz], earD, earL, earM, nn, T0, T0, T0); }
      if (i % 2 === (s > 0 ? 0 : 1) || i > 5) { const e = .13 + r() * .07, ax = tip[0] + (sx * .30 + dx * .55) * e, ay = tip[1] + e * .82, az = tip[2] + (sz * .30 + dz * .55) * e; b.tri([tip[0] - .0019, tip[1], tip[2]], [tip[0] + .0019, tip[1], tip[2] + .0012], [ax, ay, az], earM, earM, awn, [sx, .5, sz], T1, T1, T1); } }
  } else if (lv === 1) {
    const a0 = pt(0), m = pt(.42), t1 = pt(1.1), w = .021, H0 = a0[1] / H; for (const [px, pz] of [[1, 0], [0, 1]]) { const n = [dx * .3 + px * .3, .6, dz * .3 + pz * .3], l = [m[0] - px * w, m[1], m[2] - pz * w], q = [m[0] + px * w, m[1], m[2] + pz * w]; b.tri(a0, q, l, earD, earM, earL, n, H0, H0, H0); b.tri(l, q, t1, earL, earM, earL, n, H0, H0, H0); }
    for (let i = 0; i < 3; i++) { const e = .10 + r() * .04, q = pt(.35 + i * .3), s = i - 1; b.tri([q[0] - .0022, q[1], q[2]], [q[0] + .0022, q[1], q[2] + .001], [q[0] + dx * e * .6 - dz * s * e * .35, q[1] + e * .8, q[2] + dz * e * .6 + dx * s * e * .35], earM, earL, awn, [0, .8, .2], H0, H0, H0); }
  } else { const o = pt(0), t1 = pt(1.45), w = lv === 2 ? .0165 : .036; b.tri([o[0] - w, o[1] + .02, o[2]], [o[0] + w * .7, o[1] + .05, o[2] + w * .6], t1, earM, earL, awn, [0, .75, .2], o[1] / H, o[1] / H, 1); }
}
function wheat(lv, seed) {
  const b = new B(), r = rngOf(seed), H = 1.18, n = [1, 1, 8, 9][lv], R = [0, 0, .25, .45][lv];
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, q = Math.sqrt(r()) * R, x = Math.cos(a) * q, z = Math.sin(a) * q, h = .93 + (n > 1 ? (r() - .5) * .16 : 0), la = -.1 + (r() - .5) * 1.1, lx = Math.cos(la), lz = Math.sin(la), w = [.0040, .0062, .009, .020][lv], fa = r() * 3.14, st = (y) => [x + lx * .10 * y * y, y, z + lz * .10 * y * y];
    const up = [0, .8, .15]; if (lv < 2) { const P = (lv ? [0, .55, 1] : [0, .4, .75, 1]).map(u => [...st(u * h), w * (1.25 - u * .5)]); b.strip(P, Math.cos(fa), Math.sin(fa), stemLo, stemHi, up, H); } else b.strip([[...st(0), w * 1.7], [...st(h), w * .7]], Math.cos(fa), Math.sin(fa), stemLo, stemHi, up, H);
    const nl = [3, 3, 0, 0][lv]; for (let k = 0; k < nl; k++) { const y0 = h * (.08 + k * .19 + r() * .1), aa = r() * 6.28, L = .24 + r() * .14, c = Math.cos(aa), s = Math.sin(aa), o = st(y0), ww = [.0095, .013, .026][lv], sg = lv ? 2 : 3, P = []; for (let i = 0; i <= sg; i++) { const u = i / sg; P.push([o[0] + c * L * (.25 * u + .45 * u * u), Math.max(.03, y0 + L * (1.05 * u - .85 * u * u)), o[2] + s * L * (.25 * u + .45 * u * u), ww * (i === 0 ? .7 : 1 - u * u * .98)]); } b.strip(P, -s, c, leafA, leafB, [c * .3, .7, s * .3], H); }
    const o = st(h); ear(b, o[0], o[1] - .006, o[2], la, lv, r, H, lv > 1 ? .22 : .225);
  }
  return b.geo();
}
function grass(lv, seed) {
  const b = new B(), r = rngOf(seed), n = [9, 6, 5][lv], g0 = C('#5f7d2a'), g1 = [C('#97b244'), C('#abbf50'), C('#86a53c'), C('#bfc766')], H = .42, R = [.07, .10, .26][lv];
  for (let i = 0; i < n; i++) { const a = i / n * 6.28 + r(), q = R * (.3 + r() * .7), c = Math.cos(a), s = Math.sin(a), h = H * (.55 + r() * .45), l = .06 + r() * .17, w = [.0045, .009, .020][lv], sg = lv === 0 ? 2 : lv === 1 ? 2 : 1, P = []; for (let k = 0; k <= sg; k++) { const u = k / sg; P.push([c * (q + l * u * u), h * (u - .16 * u * u), s * (q + l * u * u), w * (1 - u * u * (k === sg ? 1 : .6))]); } const f = r() * 3.14; b.strip(P, Math.cos(f), Math.sin(f), g0, g1[(r() * 4) | 0], [c * .35, .8, s * .35], H); }
  return b.geo();
}
const VERT = (o) => `
attribute vec3 color; attribute float aT; attribute vec4 iA; uniform sampler2D uSplat, uH, uNoise, uDap, uCol; uniform float uT, uS, uR; uniform vec3 uP, uSun; uniform vec4 uL; varying vec3 vC; varying vec3 vOff;
${SPL}${WIND}${LIT}
void main(){ vec2 o = modelMatrix[3].xz - uS*.5; float hs = fract(sin(dot(floor(o/uS + .5), vec2(12.9898,78.233)))*43758.5453); vec2 q = iA.xy; if (hs > .5) q = uS - q; if (fract(hs*7.) > .5) q = q.yx; vec2 p = o + q; vec2 su = spUv(p);
  vec4 sp = texture2D(uSplat, su); float d = distance(p, cameraPosition.xz), r = iA.w; float keep = step(uL.x + r*uL.z, d)*step(d, uL.y + r*uL.w);
  ${o.wheat ? 'float m = sp.g; keep *= step(.18 + r*.55, m); float S = (.84 + .26*fract(r*17.) + .10*(texture2D(uNoise, p/9.).r - .5))*mix(.56, 1., smoothstep(.40,.96, sp.g))*(fract(r*53.) < .24 ? .62 + .25*fract(r*91.) : 1.);' : 'float m = sp.b; keep *= step(.10 + r*.34, m); float S = (.26 + .72*m)*(.75 + .5*fract(r*17.));'}
  if (d > uR) keep = 0.;
  if (keep < .5) { gl_Position = vec4(2.,2.,2.,0.); vC = vec3(0.); vOff = vec3(0.); return; }
  float a = iA.z, ca = cos(a), sa = sin(a); mat2 Ro = mat2(ca, sa, -sa, ca); vec3 v = position*S; ${o.wheat ? '' : 'v.xz *= 1.25/ max(S, .7);'} v.xz = Ro*v.xz; vec3 n = normal; n.xz = Ro*n.xz;
  vec2 w = windAt(p, r*40.); float t = clamp(aT, 0., 1.15), b = t*t; vec2 off = w*b*${o.wheat ? '.235' : '.16'}*S; ${o.wheat ? 'off += vec2(.05,.0)*b;' : ''}
  vec2 away = p - uP.xz; float near = 1. - smoothstep(.25, 1.05, length(away)); off += away/max(length(away), .05)*near*b*.45*S; v.y *= 1. - near*.38;
  v.xz += off; v.y -= dot(off, off)*.62/max(S, .4); float h = texture2D(uH, su + .5/256.).r; vec3 wp = vec3(p.x + v.x, h + v.y - .02, p.y + v.z);
  float g = gust(p), dp = mix(${o.wheat ? '.45' : '.34'}, 1., dapple(vec3(p.x, h + v.y, p.y))); vec3 V = normalize(wp - cameraPosition); float bk = pow(max(dot(V, uSun)*.5 + .5, 0.), 3.);
  float ao = mix(${o.wheat ? '.50' : '.62'}, 1., smoothstep(0., ${o.wheat ? '.86' : '.7'}, t)); ${o.wheat ? 'ao = mix(ao, 1., .62*(1. - smoothstep(.55, 1., m)));' : ''} vec3 c = ${o.wheat ? 'color*.82' : 'mix(color*vec3(.95,.83,.74), pow(texture2D(uCol, su).rgb, vec3(2.2))*(.42 + .75*clamp(aT,0.,1.)), .78)'}; float pv = texture2D(uNoise, p/13.).g; 
  ${o.wheat ? 'c *= mix(vec3(.90,1.02,.80), vec3(1.10,1.0,.98), smoothstep(.25,.75,pv)); c *= .90 + .24*fract(r*29.);' : 'c *= mix(vec3(.82,.98,.72), vec3(1.16,1.05,.9), smoothstep(.25,.8,pv)); c *= .86 + .3*fract(r*29.);'}
  float df = max(dot(normalize(n), uSun), 0.)*.45 + .55; vec3 L = vec3(.70,.74,.82)*ao + vec3(.86,.80,.68)*dp*ao*(df + bk*${o.wheat ? '.62' : '.55'}); ${o.wheat ? 'L *= 1. + (smoothstep(.45,.85,g) - .35)*.17*t;' : ''}
  vC = c*L; vOff = wp - cameraPosition; gl_Position = projectionMatrix*viewMatrix*vec4(wp, 1.); }`;
const FRAG = `varying vec3 vC; varying vec3 vOff; ${AIR} void main(){ gl_FragColor = vec4(vC, 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.rgb = haze(gl_FragColor.rgb, vOff); }`;
export class Field {
  constructor(scene, land, lite) { // land.cell(x,z) → [麦, 草] の最大値。区画がまだ届いていない所は null
    this.scene = scene; this.land = land; this.L = []; const r = rngOf(5);
    // [種類, 形の細かさ, 区画m, 株/m², 近い限界, 遠い限界, ぼかし幅近, 遠]
    const L = lite ? [['wheat', 1, 4, 20, 0, 9, 0, 5], ['wheat', 2, 10, 2.4, 9, 40, 5, 24], ['grass', 1, 5, 15, 0, 9, 0, 8], ['grass', 2, 9, 2.4, 9, 26, 8, 16]]
      : [['wheat', 0, 3, 30, 0, 4.6, 0, 2.4], ['wheat', 1, 4, 26, 4.6, 14, 2.4, 7], ['wheat', 2, 8, 4.4, 14, 42, 7, 20], ['wheat', 3, 14, 1.8, 42, 74, 20, 20], ['grass', 0, 3, 42, 0, 5, 0, 3], ['grass', 1, 3.5, 21, 5, 15, 3, 10], ['grass', 2, 8, 4.6, 15, 44, 10, 26]];
    for (const [kind, lv, S, dens, n0, f0, wn, wf] of L) { const g = kind === 'wheat' ? wheat(lv, 3 + lv) : grass(lv, 9 + lv), N = Math.round(S * S * dens), a = new Float32Array(N * 4), q = Math.ceil(Math.sqrt(N)); let c = 0;
      for (let i = 0; c < N && i < q * q; i++) { a[c * 4] = (i % q + .5 + (r() - .5) * .95) / q * S; a[c * 4 + 1] = ((i / q | 0) + .5 + (r() - .5) * .95) / q * S; a[c * 4 + 2] = kind === 'wheat' ? (r() - .5) * (lv > 1 ? 1.2 : 1.5) : r() * 6.28; a[c * 4 + 3] = r(); c++; }
      g.setAttribute('iA', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = c; g.boundingSphere = new T.Sphere(new T.Vector3(0, .5, 0), S * .72 + 1.6);
      this.L.push({ g, S, ch: kind === 'wheat' ? 0 : 1, far: f0 + wf + S * .75, near: n0 - S * .75, on: new Map(), pool: [], m: new T.ShaderMaterial({ vertexShader: VERT({ wheat: kind === 'wheat' }), fragmentShader: FRAG, side: T.DoubleSide, uniforms: { ...U, uS: { value: S }, uL: { value: new T.Vector4(n0, f0, wn, wf) } } }) }); }
    this.x = 1e9; this.z = 1e9;
  }
  dirty() { this.x = 1e9; }
  update(cam) { // 1m 動くごとに、カメラのまわりの区画だけを出し入れする
    if (Math.hypot(cam.x - this.x, cam.z - this.z) < 1) return; this.x = cam.x; this.z = cam.z;
    for (const l of this.L) { const { S, on, pool } = l, n = Math.ceil(l.far / S), ci = Math.round(cam.x / S), cj = Math.round(cam.z / S), keep = new Set();
      for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const X = (ci + i) * S, Z = (cj + j) * S, d = Math.hypot(X - cam.x, Z - cam.z); if (d > l.far || d < l.near) continue; let ok = false; for (let v = -1; v <= 1 && !ok; v++) for (let u = -1; u <= 1; u++) { const c = this.land.cell(X + u * S * .5, Z + v * S * .5, l.ch); if (c > 30) { ok = true; break; } } if (!ok) continue; const k = (ci + i) + ',' + (cj + j); keep.add(k); if (on.has(k)) continue; const me = pool.pop() || new T.Mesh(l.g, l.m); me.position.set(X, this.land.h(X, Z), Z); me.updateMatrixWorld(); on.set(k, me); this.scene.add(me); }
      for (const [k, me] of on) if (!keep.has(k)) { this.scene.remove(me); pool.push(me); on.delete(k); } }
  }
}
