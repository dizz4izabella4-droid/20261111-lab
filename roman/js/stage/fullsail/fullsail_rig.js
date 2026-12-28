// fullsail_rig.js — 帆柱7本・根元の輪・帆7枚・引き綱・光の粒。艦（ship グループ）に付ける。
// 帆の形は全部シェーダーの中で決まる：帆の端がどこまで来たか（uFront、単位は枚）と帆柱の角度を渡すだけで、たたんだ帆がひだを伸ばして開く。
import { FS } from './fullsail_config.js';

const N = FS.n, STEP = Math.PI * 2 / N, f1 = (x) => x.toFixed(4);
export const angOf = (k) => FS.theta0 - k * STEP;
/** 帆柱 k の、根元から r の所（艦の座標）。a＝帆柱の角度 */
export function mastPoint(out, k, r, a) { const t = angOf(k), R = FS.r0 + r * Math.cos(a); return out.set(FS.hubX - r * Math.sin(a), Math.cos(t) * R, Math.sin(t) * R); }

const SHAPE = `
uniform float uT, uFront, uFill, uA[${N + 1}], uLat[${N}]; uniform vec3 uShip;
vec3 mastP(float k, float r, float a){ float t = ${f1(FS.theta0)} - k * ${f1(STEP)}, R = ${f1(FS.r0)} + r * cos(a); return vec3(${f1(FS.hubX)} - r * sin(a), cos(t) * R, sin(t) * R); }
vec3 sail(float s, float v, float k, out float f){
  int i = int(k + 0.5); f = clamp(uFront - k, 0.0, 1.0); float a0 = uA[i], a1 = mix(a0, uA[i + 1], f);
  float r = mix(${f1(FS.cloth.inner)}, ${f1(FS.mast - 60)}, v), sag = s * (1.0 - s) * 4.0;
  vec3 A = mastP(k, r, a0), B = mastP(k + f, r - (1.0 - f) * f * 420.0 * sin(3.14159 * v), a1), P = mix(A, B, s);
  float t = ${f1(FS.theta0)} - (k + s * f) * ${f1(STEP)}; vec3 Rd = vec3(0.0, cos(t), sin(t)), Tg = vec3(0.0, -sin(t), cos(t)); P += Rd * sag * f * v * v * v * ${f1(FS.cloth.petal)};   // 外の縁は花びらのようにふくらむ
  float ro = (1.0 - f) * (1.0 - f) * (1.0 - f) * (34.0 + 22.0 * sin(v * 60.0) * sin(v * 60.0)); P += (Tg * cos(s * 18.85) + vec3(sin(s * 18.85), 0.0, 0.0)) * ro;   // たたんでいる間は、帆柱に巻いた太い束
  float age = max(0.0, uT - uLat[i]), taut = step(uLat[i], uT);
  // ひだ：開くほど浅くなる
  float z = smoothstep(0.0, 0.12, f) * (abs(fract(s * 9.0) * 2.0 - 1.0) * 2.0 - 1.0); P.x += z * min(95.0, 20.0 + r * 0.03) * sqrt(max(0.0, 1.0 - f * f)) + (1.0 - f) * 12.0;
  // 風（光の圧力）のふくらみ・ばたつき・張った瞬間の波
  float b = sag * sin(3.14159 * (0.12 + 0.8 * v)); P.x += b * f * mix(${f1(FS.cloth.billow)}, ${f1(FS.cloth.billowFull)}, uFill);
  P.x += b * f * (1.0 - taut) * 95.0 * (sin(s * 13.0 + v * 5.0 - uT * 4.6) + 0.6 * sin(v * 17.0 + s * 4.0 - uT * 6.3));
  P.x += b * taut * 230.0 * exp(-age * 0.75) * sin(age * 6.5 - s * 5.0 - v * 7.0);
  P.x += b * 16.0 * sin(s * 9.0 - v * 6.0 - uT * 0.9);
  // 機体の近くは、布が押されてへこむ
  vec3 d = P - uShip; float g = exp(-dot(d, d) / ${f1(FS.cloth.pushR * FS.cloth.pushR)}); P.x += g * f * ${f1(FS.cloth.push)} * (d.x >= -60.0 ? 1.0 : -1.0);
  return P;
}`;

export class Rig {
  constructor(THREE, { phone = false, sun }) {
    this.THREE = THREE; this.group = new THREE.Group(); this.group.name = 'fullsail_rig'; this.geos = []; this.mats = [];
    const u = this.u = { uT: { value: 0 }, uFront: { value: 0 }, uFill: { value: 0 }, uWave: { value: 0 }, uA: { value: new Array(N + 1).fill(FS.fold) }, uLat: { value: new Array(N).fill(1e8) },
      uShip: { value: new THREE.Vector3(1e6, 0, 0) }, uEye: { value: new THREE.Vector3() }, uSun: { value: sun.clone() }, uPx: { value: 900 }, uGold: { value: 0 } };
    this._masts(phone); this._sails(phone); this._hub(); this._lines(); this._motes(phone, u);
  }
  _keep(g, m) { if (g) this.geos.push(g); if (m) this.mats.push(m); }

  _masts(phone) {   // 三角の骨組み（長さ5.2km・太さ約60m）。+Y へ伸ばして作り、帆柱ごとに根元で回す
    const T = this.THREE, L = FS.mast, parts = [], w = (y) => 34 - 20 * y / L, bays = phone ? 20 : 40, v = new T.Vector3(), up = new T.Vector3(0, 1, 0);
    const bar = (a, b, t) => { const g = new T.BoxGeometry(t, a.distanceTo(b), t); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, v.copy(b).sub(a).normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); parts.push(g); };
    const c = (i, y) => { const t = i * Math.PI * 2 / 3; return new T.Vector3(Math.cos(t) * w(y), y, Math.sin(t) * w(y)); };
    for (let i = 0; i < 3; i++) bar(c(i, 0), c(i, L), 9);
    for (let b = 0; b < bays; b++) for (let i = 0; i < 3; i++) { const y0 = b * L / bays, y1 = (b + 1) * L / bays; bar(c(i, y0), c((i + 1) % 3, y1), 5); if (!phone) bar(c(i, y0), c((i + 1) % 3, y0), 5); }
    const geo = merge(T, parts), mat = new T.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.55, metalness: 0.6, emissive: 0x2a2418, emissiveIntensity: 0.6 }); this._keep(geo, mat);
    // 帆柱に並ぶ灯り（大きさの目安になる。離れても 1.6px は残す）
    const n = 27, p = new Float32Array(n * 3), col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p.set([0, i * L / (n - 1), 0], i * 3); col.set(i === n - 1 ? [2.6, 0.5, 0.3] : i % 5 ? [1.0, 0.72, 0.4] : [1.6, 1.5, 1.35], i * 3); }
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.BufferAttribute(p, 3)); lg.setAttribute('aC', new T.BufferAttribute(col, 3));
    const lm = new T.ShaderMaterial({ uniforms: { uPx: this.u.uPx }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'attribute vec3 aC; uniform float uPx; varying vec3 vC; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = clamp(34.0 * uPx / max(1.0, -m.z), 2.2, 40.0); vC = aC; }',
      fragmentShader: 'varying vec3 vC; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float a = max(0.0, 1.0 - dot(q, q)); gl_FragColor = vec4(vC * (0.4 + a * a), a * a); }' }); this._keep(lg, lm);
    this.masts = []; this._m = new T.Matrix4(); this._x = new T.Vector3(); this._y = new T.Vector3(); this._z = new T.Vector3();
    for (let k = 0; k < N; k++) { const g = new T.Group(), a = new T.Mesh(geo, mat), l = new T.Points(lg, lm); a.frustumCulled = l.frustumCulled = false; g.add(a, l); this.group.add(g); this.masts.push(g); this.setMast(k, FS.fold); }
  }
  setMast(k, a) {
    this.u.uA.value[k] = a; if (k === 0) this.u.uA.value[N] = a; const g = this.masts[k], t = angOf(k); mastPoint(g.position, k, 0, a);
    this._y.set(-Math.sin(a), Math.cos(t) * Math.cos(a), Math.sin(t) * Math.cos(a)); this._x.set(0, -Math.sin(t), Math.cos(t)); this._z.crossVectors(this._x, this._y); g.quaternion.setFromRotationMatrix(this._m.makeBasis(this._x, this._y, this._z));
  }

  _sails(phone) {
    const T = this.THREE, [a, b] = phone ? FS.cloth.segPhone : FS.cloth.seg, pos = [], idx = []; let base = 0;
    for (let k = 0; k < N; k++) {
      for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) pos.push(i / a, j / b, k);
      for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const p = base + i * (b + 1) + j; idx.push(p, p + 1, p + b + 1, p + 1, p + b + 2, p + b + 1); }
      base += (a + 1) * (b + 1);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new T.ShaderMaterial({ uniforms: this.u, side: T.DoubleSide, vertexShader: `
${SHAPE}
varying vec3 vP, vN, vS; varying float vF;
void main(){ float f, q; vec3 P = sail(position.x, position.y, position.z, f), A = sail(position.x + 0.006, position.y, position.z, q), B = sail(position.x, position.y + 0.006, position.z, q);
  vP = P; vN = cross(B - P, A - P) + vec3(1e-3, 0.0, 0.0); vS = position; vF = f; gl_Position = projectionMatrix * modelViewMatrix * vec4(P, 1.0); }`, fragmentShader: `
uniform float uT, uFill, uWave, uFront; uniform vec3 uEye, uSun, uShip; varying vec3 vP, vN, vS; varying float vF;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float seam(float x, float w){ float d = abs(fract(x - 0.5) - 0.5), a = fwidth(x) * 0.8; return (1.0 - smoothstep(w, w + a, d)) * min(1.0, w * 2.4 / a + 0.12); }
void main(){
  vec3 V = uEye - vP; float D = length(V); V /= D;
  float near = distance(vP, uShip); if (near < ${f1(FS.cloth.hole)} * (0.75 + 0.25 * h2(floor(vP.yz / 9.0)))) discard;   // 機体のまわりだけ布がよける
  vec3 n = normalize(vN); if (dot(n, V) < 0.0) n = -n;
  float R = length(vP.yz), wave = smoothstep(uWave, uWave - 900.0, R), hot = exp(-pow((R - uWave) / 260.0, 2.0)) * step(1.0, uWave);
  // 布の継ぎ目：1枚およそ 200m×170m。中に細い縫い目
  vec2 q = vec2(vS.x * 14.0, vS.y * 30.0); float pan = h2(floor(q) + vS.z * 17.0), big = max(seam(q.x, 0.022), seam(q.y, 0.022)), fine = max(seam(q.x * 6.0, 0.05), seam(q.y * 6.0, 0.05)) * smoothstep(2600.0, 500.0, D);
  float batten = seam(vS.x * 3.5, 0.012);
  float ndl = dot(n, uSun), lit = max(ndl, 0.0), back = max(-ndl, 0.0); vec3 H = normalize(V + uSun), r = reflect(-V, n);
  float k = mix(0.42, 1.0, wave), fres = pow(1.0 - max(dot(n, V), 0.0), 4.0);
  float od = mod(vS.z, 2.0); vec3 gold = mix(mix(vec3(0.95, 0.30, 0.10), vec3(1.0, 0.58, 0.19), smoothstep(0.0, 0.55, vS.y)), vec3(1.0, 0.74, 0.40), smoothstep(0.45, 1.0, vS.y)) * mix(vec3(1.0), vec3(1.0, 0.86, 0.72), od), rose = mix(vec3(1.0, 0.24, 0.08), vec3(1.0, 0.55, 0.19), vS.y);
  vec3 c = gold * (0.03 + 0.62 * lit * k) * (0.86 + 0.24 * pan);
  c += rose * back * k * 0.62 * (0.8 + 0.4 * pan) + vec3(1.0, 0.72, 0.36) * pow(max(dot(-V, uSun), 0.0), 26.0) * 1.7 * k;          // 裏から差す光が布を透ける
  c += vec3(1.0, 0.80, 0.50) * pow(max(dot(n, H), 0.0), 60.0) * 0.75 * k * step(0.0, ndl);
  c += mix(vec3(0.02, 0.035, 0.08), vec3(0.10, 0.17, 0.30), smoothstep(0.25, -0.5, r.y)) * (0.35 + fres);
  c *= 1.0 - 0.42 * big - 0.16 * fine; c += gold * batten * 0.16 * k;
  // 継ぎ目の交わる所の小さな灯り（街の明かりのように、大きさの目安になる）
  vec2 e = abs(fract(q * 0.5 - 0.5) - 0.5) * vec2(400.0, 340.0); float px = D * 0.0011, lamp = smoothstep(5.0 + px * 1.5, 1.0, length(e)) * step(0.45, h2(floor(q * 0.5) + vS.z)); c += vec3(1.7, 1.25, 0.7) * lamp * (1.0 - 0.6 * wave) / (1.0 + px * 0.10);
  // 引いている端の綱と、張った縁
  float edge = smoothstep(0.93, 1.0, vS.x) * step(0.001, vF) * step(vF, 0.999); c += vec3(2.4, 1.6, 0.75) * edge * edge * (0.75 + 0.25 * sin(uT * 7.0 - vS.y * 40.0));
  c += gold * 0.5 * k * smoothstep(0.985, 1.0, vS.y) + vec3(2.6, 1.9, 1.1) * hot + vec3(1.6, 1.1, 0.6) * smoothstep(${f1(FS.cloth.hole)} * 1.5, ${f1(FS.cloth.hole)}, near);
  gl_FragColor = vec4(c, 1.0);
}` }); this._keep(g, m); this.sails = new T.Mesh(g, m); this.sails.frustumCulled = false; this.group.add(this.sails);
  }

  _hub() {   // 根元の輪と、船首から輪を支える腕
    const T = this.THREE, parts = [], X = FS.hubX, up = new T.Vector3(0, 1, 0), t = new T.TorusGeometry(FS.r0, 26, 8, 84); t.rotateY(Math.PI / 2); t.translate(X, 0, 0); parts.push(t.toNonIndexed());
    const bar = (a, b, w) => { const d = b.clone().sub(a), g = new T.BoxGeometry(w, d.length(), w); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); parts.push(g); };
    for (let k = 0; k < N * 2; k++) { const a = angOf(k / 2), c = Math.cos(a), s = Math.sin(a); bar(new T.Vector3(X - 170, c * 230, s * 200), new T.Vector3(X, c * FS.r0, s * FS.r0), k % 2 ? 12 : 26); }
    const g = merge(T, parts), m = new T.MeshStandardMaterial({ color: 0x8a939e, roughness: 0.5, metalness: 0.6, emissive: 0x2a2418, emissiveIntensity: 0.6 }); this._keep(g, m); this.hub = new T.Mesh(g, m); this.hub.frustumCulled = false; this.group.add(this.hub);
  }

  _lines() {   // 引き綱（機体→帆の端）と、先の帆柱の金具
    const T = this.THREE, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array([0.5, 0.34, 0.16, 2.4, 1.6, 0.8, 2.4, 1.6, 0.8]), 3));
    const m = new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false, fog: false }); this._keep(g, m);
    this.tow = new T.Line(g, m); this.tow.frustumCulled = false; this.tow.visible = false; this.group.add(this.tow);
    const cg = new T.TorusGeometry(92, 13, 8, 28), cm = new T.MeshBasicMaterial({ color: 0xffffff, fog: false }), bg = new T.OctahedronGeometry(44, 0); this._keep(cg, cm); this._keep(bg);
    this.clasp = new T.Group(); this.clasp.add(new T.Mesh(cg, cm), new T.Mesh(bg, cm)); this.claspMat = cm; this.clasp.visible = false; this.group.add(this.clasp);
  }

  _motes(phone, u) {   // 帆からこぼれる光の粒。艦といっしょに進むので、艦が動くと機体の横を流れていく
    const T = this.THREE, M = FS.motes, n = phone ? M.phone : M.pc, p = new Float32Array(n * 3); let s = 77; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let i = 0; i < n * 3; i++) p[i] = R() * M.box;
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3));
    const m = new T.ShaderMaterial({ uniforms: { uT: u.uT, uEye: u.uEye, uPx: u.uPx, uGold: u.uGold }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `
uniform float uT, uPx, uGold; uniform vec3 uEye; varying vec4 vC;
void main(){ float B = ${f1(M.box)}; vec3 p = position + vec3(uT * 9.0, sin(uT * 0.3 + position.x) * 8.0, 0.0); p = uEye + mod(p - uEye + B * 0.5, B) - B * 0.5; vec4 mv = modelViewMatrix * vec4(p, 1.0); float d = length(mv.xyz);
  gl_Position = projectionMatrix * mv; gl_PointSize = clamp(1.5 * uPx / max(1.0, -mv.z), 1.2, 9.0); float tw = 0.55 + 0.45 * sin(uT * 3.0 + position.y);
  vC = vec4(mix(vec3(0.5, 0.6, 0.8), vec3(1.7, 1.15, 0.55), uGold), smoothstep(B * 0.5, B * 0.2, d) * smoothstep(12.0, 40.0, d) * tw * mix(0.4, 0.95, uGold)); }`,
      fragmentShader: 'varying vec4 vC; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float a = max(0.0, 1.0 - dot(q, q)); gl_FragColor = vec4(vC.rgb, vC.a * a); }' }); this._keep(g, m);
    this.motes = new T.Points(g, m); this.motes.frustumCulled = false; this.group.add(this.motes);
  }

  /** 帆の端の綱の上で、軸から r の所 */
  frontPoint(out, r) { const f = this.u.uFront.value; mastPoint(out, f, Math.min(FS.mast - 80, Math.max(FS.cloth.inner, r - FS.r0)), FS.raised); return out; }
  setTow(a, b) { const p = this.tow.geometry.attributes.position; p.setXYZ(0, a.x, a.y, a.z); p.setXYZ(1, b.x, b.y, b.z); p.setXYZ(2, b.x, b.y, b.z); p.needsUpdate = true; this.tow.visible = true; }
  dispose() { this.group.removeFromParent(); for (const g of this.geos) g.dispose(); for (const m of this.mats) m.dispose(); }
}

function merge(T, list) {   // 位置と法線だけをつなぐ
  const gs = list.map(g => g.index ? g.toNonIndexed() : g), n = gs.reduce((a, g) => a + g.attributes.position.count, 0), p = new Float32Array(n * 3), q = new Float32Array(n * 3); let o = 0;
  for (const g of gs) { p.set(g.attributes.position.array, o); q.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(q, 3)); for (const x of new Set([...list, ...gs])) x.dispose(); return g;
}
