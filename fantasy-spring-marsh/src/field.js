// 草と小花：同じ株の並びを区画ごとに使い回し、位置・高さ・風・消える距離は頂点シェーダーで決める
import * as T from 'three';
import { U, REG, SPL, WIND, AIR, LIT, BLOOM } from './mats.js';
import { rngOf } from './kit.js';
import { hAt } from './land.js';
const C = (c) => new T.Color(c);
class B { constructor() { this.p = []; this.c = []; this.n = []; this.t = []; }
  tri(a, b, c, ca, cb, cc, n, ta, tb, tc) { this.p.push(...a, ...b, ...c); for (const q of [ca, cb, cc]) this.c.push(q.r, q.g, q.b); for (let i = 0; i < 3; i++) this.n.push(...n); this.t.push(ta, tb, tc); }
  // 帯：pts=[x,y,z,幅]、dx,dz=幅の向き
  strip(P, dx, dz, c0, c1, n, H) { for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], u = i / (P.length - 1), v = (i + 1) / (P.length - 1), ca = c0.clone().lerp(c1, u), cb = c0.clone().lerp(c1, v), L = (q, s) => [q[0] + dx * q[3] * s, q[1], q[2] + dz * q[3] * s], ta = a[1] / H, tb = b[1] / H; if (a[3] > 0) this.tri(L(a, -1), L(a, 1), L(b, 1), ca, ca, cb, n, ta, ta, tb); if (b[3] > 0 || a[3] > 0) this.tri(L(a, -1), L(b, 1), L(b, -1), ca, cb, cb, n, ta, tb, tb); } }
  geo() { const g = new T.InstancedBufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['color', this.c, 3], ['normal', this.n, 3], ['aT', this.t, 1]]) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); return g; } }
function grass(lv, seed) {
  const b = new B(), r = rngOf(seed), n = [9, 6, 5][lv], g0 = C('#567f26'), g1 = [C('#92bb3e'), C('#aecb4c'), C('#7fae38'), C('#c3d160')], H = .42, R = [.07, .10, .26][lv];
  for (let i = 0; i < n; i++) { const a = i / n * 6.28 + r(), q = R * (.3 + r() * .7), c = Math.cos(a), s = Math.sin(a), h = H * (.55 + r() * .45), l = .06 + r() * .17, w = [.0045, .009, .020][lv], sg = lv === 0 ? 2 : lv === 1 ? 2 : 1, P = []; for (let k = 0; k <= sg; k++) { const u = k / sg; P.push([c * (q + l * u * u), h * (u - .16 * u * u), s * (q + l * u * u), w * (1 - u * u * (k === sg ? 1 : .6))]); } const f = r() * 3.14; b.strip(P, Math.cos(f), Math.sin(f), g0, g1[(r() * 4) | 0], [c * .35, .8, s * .35], H); }
  return b.geo();
}
// 小花の群れ：茎（aT<.9）と花。色はシェーダーで場所ごとに決める
function bloom(lv) {
  const b = new B(), W = C('#ffffff'), W2 = C('#d9d9d9'), g = C('#6f9a3a'), up = [0, .9, .2];
  if (lv === 0) { b.strip([[0, 0, 0, .004], [.012, .5, 0, .0035], [.02, .97, 0, .003]], 1, 0, g, g, up, 1); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, d = .42, P = (q, r, y) => [.02 + Math.cos(q) * r, y, Math.sin(q) * r]; b.tri([.02, .975, 0], P(a - d, .026, .995), P(a + d, .026, .995), W2, W, W, up, 1, 1, 1); b.tri(P(a - d, .026, .995), P(a, .037, 1.0), P(a + d, .026, .995), W, W, W, up, 1, 1, 1); } }
  else { const r = lv === 1 ? .031 : .050, y = .98; for (const k of [0, 1]) { const P = (i) => { const a = i / 3 * 6.283 + k * 1.047 + .3; return [Math.cos(a) * r * 1.2, y + Math.sin(a) * r * .75, Math.sin(a) * r * .9 + k * .002]; }; b.tri(P(0), P(1), P(2), W, W, W2, up, 1, 1, 1); } }
  return b.geo();
}
const VERT = (o) => `
attribute vec3 color; attribute float aT; attribute vec4 iA; uniform sampler2D uSplat, uH, uNoise, uDap; uniform float uT, uS; uniform vec3 uP, uSun; uniform vec4 uL; varying vec3 vC; varying vec3 vOff;
${SPL}${WIND}${LIT}${BLOOM}
void main(){ vec2 o = modelMatrix[3].xz - uS*.5; float hs = fract(sin(dot(floor(o/uS + .5), vec2(12.9898,78.233)))*43758.5453); vec2 q = iA.xy; if (hs > .5) q = uS - q; if (fract(hs*7.) > .5) q = q.yx; vec2 p = o + q; vec2 su = spUv(p);
  vec4 sp = texture2D(uSplat, su); float d = distance(p, cameraPosition.xz), r = iA.w; float keep = step(uL.x + r*uL.z, d)*step(d, uL.y + r*uL.w);
  ${o.bloom ? 'float m = sp.g; keep *= step(.10 + r*.95, m); float S = (.24 + .34*sp.b)*(.80 + .45*fract(r*17.));' : 'float m = sp.b; keep *= step(.10 + r*.34, m); float S = (.26 + .92*m)*(.72 + .55*fract(r*17.));'}
  if (keep < .5) { gl_Position = vec4(2.,2.,2.,0.); vC = vec3(0.); vOff = vec3(0.); return; }
  float a = iA.z, ca = cos(a), sa = sin(a); mat2 Ro = mat2(ca, sa, -sa, ca); vec3 v = position*S; ${o.bloom ? 'float bz = 1. + smoothstep(12., 70., d)*.9; bool pet = aT > .9; vec3 bc = bloomCol(p, r); bool sp3 = bc.b > bc.g*2.4 && bc.b > bc.r*1.2; if (pet) { vec3 q3 = position - vec3(0., .98, 0.); q3 *= bz*(.62 + .5*fract(r*7.)); if (sp3) q3 *= vec3(.62, 1., .62); v = q3 + vec3(0., S + (sp3 ? abs(fract(position.x*31. + position.z*17.) - .5)*.16 : 0.), 0.); }' : 'v.xz *= 1.25/ max(S, .7);'} v.xz = Ro*v.xz; vec3 n = normal; n.xz = Ro*n.xz;
  vec2 w = windAt(p, r*40.); float t = clamp(aT, 0., 1.15), b = t*t; vec2 off = w*b*${o.bloom ? '.14' : '.17'}*S;
  vec2 away = p - uP.xz; float near = 1. - smoothstep(.25, 1.05, length(away)); off += away/max(length(away), .05)*near*b*.45*S; v.y *= 1. - near*.38;
  v.xz += off; v.y -= dot(off, off)*.62/max(S, .4); float h = texture2D(uH, su).r; vec3 wp = vec3(p.x + v.x, h + v.y - .02, p.y + v.z);
  float g = gust(p), dp = mix(.34, 1., dapple(vec3(p.x, h + v.y, p.y))); vec3 V = normalize(wp - cameraPosition); float bk = pow(max(dot(V, uSun)*.5 + .5, 0.), 3.);
  float ao = mix(${o.bloom ? '.92' : '.56'}, 1., smoothstep(0., .8, t));  vec3 c = ${o.bloom ? '(pet ? bc*color*1.12 : color)' : 'color*vec3(.90,.83,.86)'}; float pv = texture2D(uNoise, p/13.).g; 
  ${o.bloom ? '' : 'c *= mix(vec3(.82,.98,.72), vec3(1.16,1.05,.9), smoothstep(.25,.8,pv)); c *= .86 + .3*fract(r*29.);'}
  float df = max(dot(normalize(n), uSun), 0.)*.45 + .55; vec3 L = vec3(.70,.74,.82)*ao + vec3(.86,.80,.68)*dp*ao*(df + bk*.6); L *= 1. + (smoothstep(.45,.85,g) - .35)*.16*t;
  vC = c*L; vOff = wp - cameraPosition; gl_Position = projectionMatrix*viewMatrix*vec4(wp, 1.); }`;
const FRAG = `varying vec3 vC; varying vec3 vOff; ${AIR} void main(){ gl_FragColor = vec4(vC, 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.rgb = haze(gl_FragColor.rgb, vOff); }`;
export class Field {
  constructor(scene, land, lite) {
    this.cells = []; const seedR = rngOf(5);
    // [種類, 形の細かさ, 区画m, 株/m², 近い限界, 遠い限界, ぼかし幅近, 遠]
    const L = lite ? [['grass', 1, 5, 19, 0, 9, 0, 8], ['grass', 2, 9, 3.0, 9, 28, 8, 18], ['bloom', 1, 7, 9, 0, 22, 0, 26]]
      : [['grass', 0, 3, 42, 0, 5.5, 0, 3], ['grass', 1, 3.5, 20, 5.5, 15, 3, 9], ['grass', 2, 8, 5.4, 16, 44, 10, 26], ['bloom', 0, 5, 15, 0, 9, 0, 5], ['bloom', 1, 7, 13, 9, 30, 5, 16], ['bloom', 2, 12, 8, 30, 84, 16, 30]];
    for (const [kind, lv, S, dens, n0, f0, wn, wf] of L) {
      const g = kind === 'bloom' ? bloom(lv) : grass(lv, 9 + lv), N = Math.round(S * S * dens), a = new Float32Array(N * 4), q = Math.ceil(Math.sqrt(N)), r = seedR; let c = 0;
      for (let i = 0; c < N && i < q * q; i++) { const x = (i % q + .5 + (r() - .5) * .95) / q * S, z = ((i / q | 0) + .5 + (r() - .5) * .95) / q * S; a[c * 4] = x; a[c * 4 + 1] = z; a[c * 4 + 2] = r() * 6.28; a[c * 4 + 3] = r(); c++; }
      g.setAttribute('iA', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = c; g.boundingSphere = new T.Sphere(new T.Vector3(0, .5, 0), S * .72 + 1.2); g.boundingBox = new T.Box3(new T.Vector3(-S / 2, -2, -S / 2), new T.Vector3(S / 2, 3, S / 2));
      const m = new T.ShaderMaterial({ vertexShader: VERT({ bloom: kind === 'bloom' }), fragmentShader: FRAG, side: T.DoubleSide, uniforms: { ...U, uS: { value: S }, uL: { value: new T.Vector4(n0, f0, wn, wf) } } });
      const ch = kind === 'bloom' ? 1 : 2, far = f0 + wf + S * .75, near = n0 - S * .75;
      for (let z = REG.z + S * 2; z < REG.z + REG.s - S * 2; z += S) for (let x = REG.x + S * 2; x < REG.x + REG.s - S * 2; x += S) { let ok = 0; for (let j = 0; j <= 6 && !ok; j++) for (let i = 0; i <= 6; i++) if (land.at(x + (i / 6 - .5) * S, z + (j / 6 - .5) * S)[ch] > 34) { ok = 1; break; } if (!ok) continue; this.cells.push([x, z, near, far, null, g, m, S]); }
    }
    this.scene = scene; this.pool = new Map();
  }
  update(cam) { // 見える区画だけ板を出す（使い回し）
    for (const e of this.cells) { const d = Math.hypot(e[0] - cam.x, e[1] - cam.z), on = d < e[3] && d > e[2]; if (on && !e[4]) { const p = this.pool.get(e[5]) || [], me = p.pop() || new T.Mesh(e[5], e[6]); me.layers.set(1); this.pool.set(e[5], p); me.position.set(e[0], hAt(e[0], e[1]), e[1]); me.updateMatrixWorld(); e[4] = me; this.scene.add(me); } else if (!on && e[4]) { this.scene.remove(e[4]); this.pool.get(e[5]).push(e[4]); e[4] = null; } }
  }
}
