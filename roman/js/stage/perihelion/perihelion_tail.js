// perihelion_tail.js — 噴き上がる氷の柱・彗星の尾（光の幕と流れる粒）・最後の暈（かさ）。動きは全部シェーダーの中で、毎フレームは時刻と量を渡すだけ。
import { PH } from './perihelion_config.js';
import { PAL_GLSL, palUniform, rng } from './perihelion_ice.js';

const POINT_F = `
varying vec4 vC;
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); if (r > 1.0 || vC.a < 0.004) discard;
  #include <logdepthbuf_fragment>
  float a = 1.0 - r; gl_FragColor = vec4(vC.rgb * (0.55 + 0.9 * a * a * a), a * a * vC.a); }`;
const PX = 'projectionMatrix[1][1] * uPx * 0.5 / max(1.0, -mvPosition.z)';

export class Tail {
  constructor(THREE, { phone = false, tailDir, side, up, vents }) {
    this.group = new THREE.Group(); this.group.name = 'perihelion_tail'; const R = rng(991), V = PH.vents, C = PH.tail, nv = vents.length;
    const u = this.u = { uT: { value: 0 }, uPx: { value: 900 }, uPal: palUniform(THREE), uTail: { value: tailDir.clone() }, uSide: { value: side.clone() }, uUp: { value: up.clone() },
      uGrow: { value: 0 }, uAmt: { value: new Array(7).fill(0) }, uOpen: { value: new Array(nv).fill(1e8) }, uK: { value: 0 }, uSize: { value: PH.haloR } };
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }; this.geos = []; this.mats = [];
    const mk = (cls, g, vs, fs, o = {}) => { const m = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: u, ...add, ...o }), me = new cls(g, m); me.frustumCulled = false; me.userData.noNavLight = true; this.geos.push(g); this.mats.push(m); this.group.add(me); return me; };

    // 噴き上がる柱：全部で1描画。開いた時刻 uOpen[i] から立ち上がり、太陽の光に押されて尾の向きへしなる
    { const per = phone ? V.phone : V.pc, n = per * nv, p = new Float32Array(n * 3), d = new Float32Array(n * 3), a = new Float32Array(n * 4); let k = 0;
      vents.forEach((v, i) => { for (let j = 0; j < per; j++, k++) { p.set([v.at.x, v.at.y, v.at.z], k * 3); d.set([v.n.x, v.n.y, v.n.z], k * 3); a.set([i, R(), R() * 6.283, v.hue], k * 4); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aD', new THREE.BufferAttribute(d, 3)); g.setAttribute('aP', new THREE.BufferAttribute(a, 4));
      this.jets = mk(THREE.Points, g, `
attribute vec3 aD; attribute vec4 aP; uniform float uT, uPx; uniform vec3 uTail; uniform float uOpen[${nv}]; varying vec4 vC;
${PAL_GLSL}
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){
  float open = 1e8; for (int i = 0; i < ${nv}; i++) if (abs(float(i) - aP.x) < 0.5) open = uOpen[i];
  float age = uT - open, rate = 0.17 + 0.05 * fract(aP.y * 7.3), x = age * rate - aP.y, s = fract(x), on = step(0.0, x);
  vec3 ref = abs(aD.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), e1 = normalize(cross(ref, aD)), e2 = cross(aD, e1);
  float h = 1.0 - (1.0 - s) * (1.0 - s), sw = aP.z + h * 3.2, w = (12.0 + 300.0 * h * h) * (0.35 + 0.65 * fract(aP.y * 31.7));
  vec3 p = position + aD * h * ${V.height.toFixed(1)} + (e1 * cos(sw) + e2 * sin(sw)) * w + uTail * s * s * ${V.bend.toFixed(1)};
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
  float tw = 0.7 + 0.3 * sin(uT * 7.0 + aP.y * 90.0);
  vC = vec4(mix(vec3(1.0), pal(aP.w + (s - 0.4) * 0.14), smoothstep(0.0, 0.22, s)) * 1.7 * tw, on * smoothstep(0.0, 0.04, s) * pow(1.0 - s, 1.2) * 0.75);
  gl_PointSize = on * clamp((34.0 + 70.0 * s) * ${PX}, 1.8, 90.0);
  #include <logdepthbuf_vertex>
}`, POINT_F); }

    // 尾の幕：7色が左右に並び、上下2段（スマホは交互に1段）。外から見ると虹の帯、中を飛ぶと光の回廊
    { const seg = phone ? C.segPhone : C.seg, rows = phone ? 1 : 2, pos = [], idx = []; let base = 0;
      for (let r = 0; r < rows; r++) for (let i = 0; i < 7; i++) {
        const dir = rows === 1 ? (i % 2 ? -1 : 1) : (r ? -1 : 1), id = i + dir * 0.25;   // 小数で上下を持つ
        for (let k = 0; k <= seg; k++) for (let v = 0; v <= 3; v++) pos.push(k / seg, v / 3, id);
        for (let k = 0; k < seg; k++) for (let v = 0; v < 3; v++) { const a = base + k * 4 + v; idx.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); }
        base += (seg + 1) * 4;
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      this.curtain = mk(THREE.Mesh, g, `
uniform float uT, uGrow; uniform vec3 uTail, uSide, uUp; uniform float uAmt[7]; varying vec3 vQ; varying float vA; varying vec3 vCol;
${PAL_GLSL}
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){
  float i = floor(position.z + 0.5), dir = position.z > i ? 1.0 : -1.0, al = position.x * ${C.len.toFixed(1)}, f = (i - 3.0) / 3.0;
  float amt = 0.0; for (int k = 0; k < 7; k++) if (abs(float(k) - i) < 0.5) amt = uAmt[k];
  float open = 1500.0 + 0.10 * al, wob = 90.0 + 0.03 * al, ph = i * 1.9 + dir * 0.8;
  float sx = f * open + sin(position.x * 11.0 - uT * 0.55 + ph) * wob + sin(position.x * 27.0 - uT * 0.9 + ph * 2.0) * wob * 0.35;
  float y0 = dir * (160.0 + open * 0.40 * sqrt(max(0.0, 1.12 - f * f))) + sin(position.x * 8.0 - uT * 0.4 + ph) * wob * 0.6;
  float H = (700.0 + 0.10 * al) * (0.55 + 0.6 * amt);
  vec3 p = uTail * (al - 150.0) + uSide * (sx + position.y * H * 0.30 * sin(position.x * 6.0 + ph + uT * 0.2)) + uUp * (y0 + dir * position.y * H);
  vQ = vec3(position.x, position.y, i + dir); vCol = pal(i / 6.0); vA = amt * smoothstep(uGrow, uGrow - 0.10, position.x);
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
}`, `
uniform float uT; varying vec3 vQ; varying float vA; varying vec3 vCol;
#include <common>
#include <logdepthbuf_pars_fragment>
float h1(float x){ return fract(sin(x * 127.1) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
void main(){ if (vA < 0.004) discard;
  #include <logdepthbuf_fragment>
  float x = vQ.x * 100.0 + vQ.z * 37.0, ray = n1(x * 2.3 - uT * 0.5) * 0.55 + n1(x * 7.0 + uT * 0.9) * 0.45; ray = 0.25 + 1.25 * ray * ray;
  float y = vQ.y, prof = smoothstep(0.0, 0.07, y) * exp(-3.0 * y) * (1.0 - y);
  float fade = smoothstep(0.0, 0.05, vQ.x) * (1.0 - smoothstep(0.55, 1.0, vQ.x));
  vec3 c = mix(vCol, vec3(1.0), 0.28 * exp(-9.0 * y)); gl_FragColor = vec4(c * ray * prof * 1.5, fade * vA); }`, { side: THREE.DoubleSide }); }

    // 尾を流れる粒：色の並びは幕と同じ
    { const n = phone ? C.motesPhone : C.motes, p = new Float32Array(n * 3), a = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([R(), R() * 2 - 1, R() * 2 - 1], i * 3); a[i] = R(); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 1));
      this.motes = mk(THREE.Points, g, `
attribute float aR; uniform float uT, uPx, uGrow; uniform vec3 uTail, uSide, uUp; uniform float uAmt[7]; varying vec4 vC;
${PAL_GLSL}
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){
  float s = fract(position.x + uT * (0.018 + 0.02 * aR)), al = s * ${C.len.toFixed(1)}, open = 1500.0 + 0.10 * al, i = floor((position.y * 0.5 + 0.5) * 6.0 + 0.5);
  float amt = 0.0; for (int k = 0; k < 7; k++) if (abs(float(k) - i) < 0.5) amt = uAmt[k];
  vec3 p = uTail * al + uSide * (position.y * open * 1.1 + sin(s * 20.0 + aR * 9.0) * 90.0) + uUp * position.z * open * 0.62;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
  vC = vec4(mix(pal(position.y * 0.5 + 0.5), vec3(1.0), 0.35) * (1.1 + 0.6 * sin(uT * 5.0 + aR * 80.0)), smoothstep(uGrow, uGrow - 0.06, s) * smoothstep(0.0, 0.04, s) * (1.0 - s) * (0.3 + 0.7 * amt));
  gl_PointSize = clamp((8.0 + 18.0 * aR) * ${PX}, 1.8, 34.0);
  #include <logdepthbuf_vertex>
}`, POINT_F); }

    // 暈（かさ）：氷の粒がつくる光の輪。彗星を中心に、いつもこちらを向く
    this.halo = mk(THREE.Mesh, new THREE.PlaneGeometry(2, 2), `
uniform float uSize; varying vec2 vU;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){ vU = position.xy; vec4 mvPosition = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); mvPosition.xy += position.xy * uSize; gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
}`, `
uniform float uK, uT; varying vec2 vU;
${PAL_GLSL}
#include <common>
#include <logdepthbuf_pars_fragment>
float ring(float r, float w){ return exp(-r * r / (w * w)); }
void main(){ float r = length(vU); if (r > 1.0 || uK < 0.004) discard;
  #include <logdepthbuf_fragment>
  float R0 = 0.60 * (0.82 + 0.18 * uK), x = (r - R0) / 0.085, a = atan(vU.y, vU.x);
  vec3 c = pal(clamp(0.92 - x * 0.75, 0.0, 1.0)) * smoothstep(-0.25, 0.1, x) * smoothstep(1.45, 0.6, x);
  float shim = 0.72 + 0.28 * sin(a * 9.0 + uT * 0.35) * sin(a * 23.0 - uT * 0.5);
  vec3 o = c * 0.60 * shim;
  vec2 dq = vec2(abs(vU.x) - R0 - 0.035, vU.y); o += (vec3(1.0, 0.93, 0.8) + c) * exp(-dot(dq * vec2(1.0, 1.4), dq * vec2(1.0, 1.4)) * 420.0) * 0.8;   // 幻日（左右の明るい所）
  o += c.brg * 0.0 + vec3(0.7, 0.85, 1.0) * (ring(vU.y, 0.006) * smoothstep(0.95, 0.3, abs(vU.x)) * 0.16 + ring(vU.x, 0.006) * smoothstep(0.9, 0.2, abs(vU.y)) * 0.16);
  o += vec3(0.55, 0.75, 1.0) * exp(-r * 6.0) * 0.38 + pal(fract(a / 6.2832 + 0.5)) * ring(r - 0.93, 0.02) * 0.10;
  gl_FragColor = vec4(o, uK * smoothstep(1.0, 0.9, r)); }`);
    this.halo.visible = this.curtain.visible = this.motes.visible = false;
  }
  open(i, now) { this.u.uOpen.value[i] = now; }
  update(now) {
    const u = this.u; u.uT.value = now; u.uPx.value = typeof innerHeight !== 'undefined' ? innerHeight * Math.min(1.5, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1) : 900;
    this.curtain.visible = this.motes.visible = u.uGrow.value > 0; this.halo.visible = u.uK.value > 0;
  }
  dispose() { this.geos.forEach(g => g.dispose()); this.mats.forEach(m => m.dispose()); this.group.removeFromParent(); }
}
