// perihelion_ice.js — 核の表面の見た目：氷の結晶（インスタンス1描画）と、割れ目を走る光（核と同じ形の薄い膜1枚）。
// どちらも「いつ目覚めたか」の時刻を持つだけ。伸び方・光り方はシェーダーの中。
import { surfacePoint } from '../comet/comet_world.js';
import { fbm3 } from '../stage_rocks.js';
import { PH } from './perihelion_config.js';

export const ASLEEP = 1e8;
/** 地表の点（借りた彗星の形 × 倍率 ＋ 細かい起伏）。dir は長さを問わない。n：外向きの向き。戻り値は中心からの距離 */
export function surf(dir, out, n) {
  surfacePoint(dir, out, n); const K = PH.scale, l = out.length(), h = fbm3(out.x / 46, out.y / 46, out.z / 46) * PH.relief, r = l * K + h; out.multiplyScalar(r / l); return r;
}
/** 核の細かい形（借りた核の粗い形の代わりに、同じ式で細かく作る）。向きはなめらか */
export function fineNucleus(THREE, detail) {
  const g = new THREE.IcosahedronGeometry(1, detail), P = g.attributes.position, N = g.attributes.normal, d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), memo = new Map();
  for (let i = 0; i < P.count; i++) {
    d.fromBufferAttribute(P, i).normalize(); const key = `${Math.round(d.x * 1e4)},${Math.round(d.y * 1e4)},${Math.round(d.z * 1e4)}`; let e = memo.get(key);
    if (!e) { surf(d, a); u.set(Math.abs(d.y) < 0.9 ? 0 : 1, Math.abs(d.y) < 0.9 ? 1 : 0, 0).cross(d).normalize(); v.crossVectors(d, u); surf(c.copy(d).addScaledVector(u, 0.02), b); u.copy(b).sub(a); surf(c.copy(d).addScaledVector(v, 0.02), b); v.copy(b).sub(a); u.cross(v).normalize(); if (u.dot(d) < 0) u.negate(); e = [a.x, a.y, a.z, u.x, u.y, u.z]; memo.set(key, e); }
    P.setXYZ(i, e[0], e[1], e[2]); N.setXYZ(i, e[3], e[4], e[5]);
  }
  g.computeBoundingSphere(); return g;
}
export const PAL_GLSL = `uniform vec3 uPal[7];
vec3 pal(float h){ float x = clamp(h, 0.0, 1.0) * 6.0; vec3 c = uPal[0];
  for (int i = 1; i < 7; i++) c = mix(c, uPal[i], smoothstep(0.0, 1.0, clamp(x - float(i - 1), 0.0, 1.0)));
  return c; }`;
export const palUniform = (THREE) => ({ value: PH.palette.map(c => new THREE.Color(c)) });

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const fib = (i, n) => { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; };

/** 六角の結晶を何本か束ねた形（高さ1が一番長い1本） */
export function crystalGeometry(THREE, spikes, seed = 5) {
  const R = rng(seed), pos = [], nor = [], up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  const tri = (A, B, C) => { n.copy(B).sub(A).cross(c.copy(C).sub(A)).normalize(); for (const v of [A, B, C]) { pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); } };
  for (let k = 0; k < spikes; k++) {
    const h = k ? 0.38 + R() * 0.42 : 1, r = 0.075 + 0.045 * R(), lean = k ? 0.35 + R() * 0.55 : 0.05, az = k * 2.4 + R();
    d.set(Math.cos(az) * Math.sin(lean), Math.cos(lean), Math.sin(az) * Math.sin(lean)); q.setFromUnitVectors(up, d);
    const at = (i, y, s) => new THREE.Vector3(Math.cos(i / 6 * 6.28318) * r * s, y * h, Math.sin(i / 6 * 6.28318) * r * s).applyQuaternion(q).add(a.set(d.x * 0.1, -0.06, d.z * 0.1));
    const tip = at(0, 1, 0);
    for (let i = 0; i < 6; i++) { const p0 = at(i, 0, 0.8).clone(), p1 = at(i + 1, 0, 0.8).clone(), t0 = at(i, 0.74, 1).clone(), t1 = at(i + 1, 0.74, 1).clone(); tri(p0, t0, p1); tri(p1, t0, t1); tri(t0, tip, t1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}

const CRYSTAL_V = `
attribute vec3 iPos; attribute vec3 iN; attribute vec4 iP; attribute float iT;   // iP：大きさ, 乱数, 色の位置, 回転
uniform float uT; varying vec3 vN; varying vec3 vV; varying float vY; varying float vH; varying float vAge; varying float vR; varying vec3 vP;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){
  float t = uT - iT, on = step(0.0, t); t = max(t, 0.0);
  float g = mix(0.24, 1.0 - exp(-3.2 * t) * cos(6.5 * t) * 0.8, on);
  vec3 n = normalize(iN), ref = abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), x = normalize(cross(ref, n)), z = cross(n, x);
  float c = cos(iP.w), s = sin(iP.w); vec3 x2 = x * c + z * s, z2 = z * c - x * s;
  vec3 q = position * iP.x * vec3(0.6 + 0.4 * g, g, 0.6 + 0.4 * g);
  vec3 p = iPos + x2 * q.x + n * q.y + z2 * q.z;
  vN = normalize(x2 * normal.x + n * normal.y + z2 * normal.z); vY = position.y; vH = iP.z; vAge = on > 0.5 ? t : -1.0; vR = iP.y; vP = p;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); vV = (vec4(normalize(-mvPosition.xyz), 0.0) * viewMatrix).xyz;
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
}`;
const CRYSTAL_F = `
uniform float uT, uFront, uPhase; uniform vec3 uSun, uTail; varying vec3 vN; varying vec3 vV; varying float vY; varying float vH; varying float vAge; varying float vR; varying vec3 vP;
${PAL_GLSL}
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
  #include <logdepthbuf_fragment>
  vec3 n = normalize(vN); float lit = max(dot(n, uSun), 0.0), fr = pow(1.0 - abs(dot(n, normalize(vV))), 2.0), y = clamp(vY, 0.0, 1.0);
  vec3 c = pal(vH + (vR - 0.5) * 0.10);
  vec3 sleep = vec3(0.045, 0.06, 0.085) * (0.35 + 1.4 * lit) + vec3(0.03, 0.05, 0.08) * fr;
  float a = max(vAge, 0.0), flash = exp(-1.7 * a), breathe = 0.86 + 0.14 * sin(uT * 1.3 + vR * 6.28 + vP.x * 0.004);
  float wave = exp(-pow((dot(vP, uTail) - uFront) / 420.0, 2.0)) * uPhase;
  vec3 glow = c * (0.30 + 1.45 * y * y) * breathe + mix(c, vec3(1.0), 0.55) * (fr * 0.55 + pow(y, 5.0) * 0.9) + vec3(0.75, 0.88, 1.0) * lit * 0.22;
  glow += mix(c, vec3(1.0), 0.4) * (flash * 1.9 + wave * 2.2) * (0.3 + y);
  gl_FragColor = vec4(mix(sleep, glow, step(0.0, vAge)), 1.0);
}`;
const SKIN_V = `
attribute float aT; attribute float aH; uniform float uT; varying vec3 vP; varying float vH; varying float vAge; varying float vOn;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){ vP = position; vH = aH; float t = uT - aT; vOn = step(0.0, t); vAge = clamp(t, 0.0, 30.0);
  vOn *= smoothstep(0.0, 0.7, t);
  vec4 mvPosition = modelViewMatrix * vec4(position + normal * 1.5, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
}`;
const SKIN_F = `
uniform float uT, uFront, uPhase; uniform vec3 uTail; varying vec3 vP; varying float vH; varying float vAge; varying float vOn;
${PAL_GLSL}
#include <common>
#include <logdepthbuf_pars_fragment>
float h3(vec3 p){ p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  if (vOn < 0.004) discard;
  #include <logdepthbuf_fragment>
  float w = n3(vP / 95.0) * 0.6, a1 = abs(n3(vP / 150.0 + w) - 0.5), a2 = abs(n3(vP / 52.0 + 7.3 + w) - 0.5);   // 光の筋（枝分かれした脈）
  float vein = smoothstep(0.03, 0.0, a1) + 0.6 * smoothstep(0.035, 0.0, a2);
  float flow = 0.55 + 0.45 * sin(n3(vP / 330.0) * 26.0 - uT * 2.1);
  vec3 c = pal(vH + (n3(vP / 420.0) - 0.5) * 0.16);
  float wave = exp(-pow((dot(vP, uTail) - uFront) / 480.0, 2.0)) * uPhase;
  float k = vein * (0.55 + 1.5 * flow) + 0.05 + 0.20 * pow(n3(vP / 170.0), 2.0) + exp(-1.3 * vAge) * (0.35 + 1.6 * vein) + wave * (0.5 + vein);
  gl_FragColor = vec4(c * k, vOn);
}`;

export class Ice {
  constructor(THREE, world, { phone = false, hueAt }) {
    this.group = new THREE.Group(); this.group.name = 'perihelion_ice'; this.dirty = true;
    const u = this.u = { uT: { value: 0 }, uFront: { value: -9999 }, uPhase: { value: 0 }, uSun: { value: world.sunDir.clone() }, uTail: { value: world.tailDir.clone() }, uPal: palUniform(THREE) };
    const C = PH.crystals, gn = phone ? C.grovesPhone : C.groves, per = phone ? C.perPhone : C.per, n = this.n = gn * per, R = rng(4127), p = new THREE.Vector3(), nn = new THREE.Vector3();
    this.pos = new Float32Array(n * 3); this.hue = new Float32Array(n); this.t = new Float32Array(n).fill(ASLEEP);
    const N = new Float32Array(n * 3), P = new Float32Array(n * 4), [s0, s1] = C.size, spread = C.spread / 2500;
    for (let i = 0; i < n; i++) {
      const j = i % per, d = fib((i / per) | 0, gn), q = rng(((i / per) | 0) * 7919 + 3), w = j ? spread * (0.45 + 1.3 * R()) : 0;   // 群れ：真ん中に大きい1つ、まわりに小さいの
      for (let k = 0; k < 3; k++) d[k] += (q() - 0.5) * 0.11 + (R() - 0.5) * 2 * w; surf(p.set(...d), p, nn);
      this.pos.set([p.x, p.y, p.z], i * 3); N.set([nn.x, nn.y, nn.z], i * 3); this.hue[i] = hueAt(p);
      P.set([j ? s0 + (s1 - s0) * 0.55 * Math.pow(R(), 1.7) : s1 * (0.55 + 0.45 * R()), R(), this.hue[i], R() * 6.283], i * 4);
    }
    const src = crystalGeometry(THREE, 4), g = this.geo = new THREE.InstancedBufferGeometry(); g.instanceCount = n;
    g.setAttribute('position', src.attributes.position); g.setAttribute('normal', src.attributes.normal);
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(this.pos, 3)); g.setAttribute('iN', new THREE.InstancedBufferAttribute(N, 3)); g.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 4));
    this.aT = new THREE.InstancedBufferAttribute(this.t, 1); g.setAttribute('iT', this.aT); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4200);
    this.mat = new THREE.ShaderMaterial({ vertexShader: CRYSTAL_V, fragmentShader: CRYSTAL_F, uniforms: u, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.name = 'perihelion_crystals';
    // 光の膜：核の形（comet_world のメッシュ）の頂点をそのまま使う
    const cg = world.mesh.geometry, m = cg.attributes.position.count, sg = this.skinGeo = new THREE.BufferGeometry();
    this.sp = cg.attributes.position.clone(); for (let i = 0; i < this.sp.array.length; i++) this.sp.array[i] *= PH.scale; this.st = new Float32Array(m).fill(ASLEEP); const sh = new Float32Array(m);
    for (let i = 0; i < m; i++) sh[i] = hueAt(p.fromBufferAttribute(this.sp, i));
    sg.setAttribute('position', this.sp); sg.setAttribute('normal', cg.attributes.normal.clone()); this.sT = new THREE.BufferAttribute(this.st, 1);
    sg.setAttribute('aT', this.sT); sg.setAttribute('aH', new THREE.BufferAttribute(sh, 1)); if (cg.index) sg.setIndex(cg.index.clone());
    this.skinMat = new THREE.ShaderMaterial({ vertexShader: SKIN_V, fragmentShader: SKIN_F, uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.skin = new THREE.Mesh(sg, this.skinMat); this.skin.name = 'perihelion_skin'; this.group.add(this.skin, this.mesh);
    this.woken = 0; this.zone = new Float32Array(7); this.zoneN = new Float32Array(7);
    for (let i = 0; i < n; i++) this.zoneN[Math.round(this.hue[i] * 6)]++;
  }
  /** c を中心に半径 r を起こす。now から、遠いほど遅れて光る。新しく起きた結晶の数を返す */
  wake(c, r, now, speed) {
    let k = 0; const r2 = r * r;
    for (let i = 0; i < this.n; i++) {
      if (this.t[i] < ASLEEP) continue; const o = i * 3, x = this.pos[o] - c.x, y = this.pos[o + 1] - c.y, z = this.pos[o + 2] - c.z, d = x * x + y * y + z * z;
      if (d < r2) { this.t[i] = now + Math.sqrt(d) / speed; this.zone[Math.round(this.hue[i] * 6)]++; k++; }
    }
    this.woken += k; const a = this.sp.array;
    const r3 = (r + 80) * (r + 80); let s = 0;
    for (let i = 0; i < this.st.length; i++) { const o = i * 3, x = a[o] - c.x, y = a[o + 1] - c.y, z = a[o + 2] - c.z, d = x * x + y * y + z * z; if (d < r3) { const t = now + Math.sqrt(d) / speed; if (t < this.st[i]) { this.st[i] = t; s++; } } }
    if (k) this.aT.needsUpdate = true; if (s) this.sT.needsUpdate = true;
    return k;
  }
  get ratio() { return this.woken / this.n; }
  zoneRatio(i) { return this.zoneN[i] ? this.zone[i] / this.zoneN[i] : 0; }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.skinGeo.dispose(); this.skinMat.dispose(); this.group.removeFromParent(); }
}
