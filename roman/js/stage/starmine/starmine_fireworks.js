// starmine_fireworks.js — 花火。1発＝点の集まり1つ（描画1回）。広がり・残り火・きらめきは全部シェーダーの中なので、毎フレームは時刻を渡すだけ。
// 種類：0 菊（球）／1 輪（輪と芯）／2 千輪（小さい花がたくさん、少し遅れて開く）
const VERT = `
attribute vec3 aCtr; attribute vec4 aP;   // aCtr：小花の中心, aP：x=尾の遅れ y=乱数 z=小花の遅れ w=芯か
uniform float uT, uR, uLife, uPx, uSize; varying float vK; varying float vCore; varying float vTw;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){
  float t = uT - aP.x - aP.z; float on = step(0.0, t); t = max(t, 0.0);
  float ex = 1.0 - exp(-3.0 * t);
  vec3 p = (aCtr * (1.0 - exp(-4.0 * max(uT - aP.x, 0.0))) + position * ex) * uR;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float life = uLife * (0.72 + 0.28 * aP.y);
  float k = clamp(1.0 - uT / life, 0.0, 1.0);
  vK = on * k * (2.0 - k) * (1.0 - aP.x * 4.2);
  vTw = 0.62 + 0.38 * sin(uT * (22.0 + 18.0 * aP.y) + aP.y * 40.0) * smoothstep(0.35, 1.0, uT / life);
  vCore = min(aP.w, 1.0); float fl = step(1.5, aP.w);   // fl：開く瞬間の光（中心の大きな点1つ）
  vK = mix(vK, 0.55 * exp(-3.4 * uT), fl); vTw = mix(vTw, 0.8, fl);
  gl_PointSize = on * clamp(uSize * (1.0 - aP.x * 2.6) * projectionMatrix[1][1] * uPx * 0.5 / max(1.0, -mvPosition.z), 2.4, 30.0);
  gl_PointSize = mix(gl_PointSize, clamp(uSize * 17.0 * projectionMatrix[1][1] * uPx * 0.5 / max(1.0, -mvPosition.z), 4.0, 420.0), fl);
  #include <logdepthbuf_vertex>
}`;
const FRAG = `
uniform vec3 uA, uB; varying float vK; varying float vCore; varying float vTw;
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
  vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); if (r > 1.0 || vK <= 0.004) discard;
  #include <logdepthbuf_fragment>
  float a = (1.0 - r); a *= a;
  vec3 c = mix(uA, uB, max(vCore, smoothstep(0.88, 1.0, vK) * 0.5));
  gl_FragColor = vec4(c * c * (1.7 * vTw + 0.35), a * min(1.0, vK * 1.35));
}`;

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** 形を作る（単位の大きさ）。rays：光の筋の数、tail：1筋の尾の点の数 */
function shape(THREE, kind, rays, tail) {
  const R = rng(77 + kind), pos = [], ctr = [], prm = [];
  const put = (x, y, z, cx, cy, cz, delay, core) => { const rnd = R(); for (let k = 0; k < tail; k++) { pos.push(x, y, z); ctr.push(cx, cy, cz); prm.push(k * 0.034, rnd, delay, core); } };
  const fib = (i, n) => { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  if (kind === 1) {
    const n = Math.round(rays * 0.62);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; put(Math.cos(a), (R() - 0.5) * 0.05, Math.sin(a), 0, 0, 0, 0, 0); }
    for (let i = n; i < rays; i++) { const d = fib(i - n, rays - n); put(d[0] * 0.42, d[1] * 0.42, d[2] * 0.42, 0, 0, 0, 0, 1); }
  } else if (kind === 2) {
    const m = 11, per = Math.floor(rays / m);
    for (let j = 0; j < m; j++) { const c = fib(j, m), s = 0.72, dl = 0.35 + R() * 0.5; for (let i = 0; i < per; i++) { const d = fib(i, per); put(d[0] * 0.3, d[1] * 0.3, d[2] * 0.3, c[0] * s, c[1] * s, c[2] * s, dl, j % 3 === 0 ? 1 : 0); } }
  } else {
    const n = Math.round(rays * 0.76);
    for (let i = 0; i < n; i++) { const d = fib(i, n), s = 0.93 + R() * 0.09; put(d[0] * s, d[1] * s, d[2] * s, 0, 0, 0, 0, 0); }
    for (let i = n; i < rays; i++) { const d = fib(i - n, rays - n); put(d[0] * 0.5, d[1] * 0.5, d[2] * 0.5, 0, 0, 0, 0, 1); }
  }
  pos.push(0, 0, 0); ctr.push(0, 0, 0); prm.push(0, 0.5, 0, 2);   // 開く瞬間の光
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aCtr', new THREE.Float32BufferAttribute(ctr, 3));
  g.setAttribute('aP', new THREE.Float32BufferAttribute(prm, 4));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.2);
  return g;
}

export class Fireworks {
  constructor(THREE, { phone = false, max = phone ? 14 : 28, life = 3.4 } = {}) {
    this.life = life; this.group = new THREE.Group(); this.group.name = 'starmine_fireworks';
    const rays = phone ? 110 : 260, tail = phone ? 4 : 7;
    this.geos = [0, 1, 2].map(k => shape(THREE, k, rays, tail));
    this.pool = []; this.fired = 0;
    for (let i = 0; i < max; i++) {
      const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uT: { value: 0 }, uR: { value: 1 }, uLife: { value: life }, uPx: { value: 900 }, uSize: { value: 8 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() } } });
      const m = new THREE.Points(this.geos[0], mat); m.visible = false; m.frustumCulled = false; m.userData.noNavLight = true;
      this.group.add(m); this.pool.push({ m, u: mat.uniforms, t: 0, wait: 0, on: false });
    }
  }
  get active() { let n = 0; for (const e of this.pool) if (e.on) n++; return n; }
  /** pos：行き先の原点から。col：[外, 芯]。空きが無ければ一番古いものを使い回す */
  bloom(pos, R, col, kind = 0, wait = 0) {
    let e = null; for (const x of this.pool) { if (!x.on) { e = x; break; } if (!e || x.t > e.t) e = x; }
    e.on = true; e.t = 0; e.wait = wait; e.m.visible = wait <= 0; e.m.geometry = this.geos[kind] || this.geos[0];
    e.m.position.copy(pos); e.m.rotation.set(this.fired * 1.7 % 6.28, this.fired * 2.3 % 6.28, 0);
    e.u.uR.value = R; e.u.uSize.value = Math.max(6, R * 0.042); e.u.uLife.value = this.life * (R > 450 ? 1.35 : 1); e.u.uA.value.setHex(col[0]); e.u.uB.value.setHex(col[1]); e.u.uT.value = 0;
    this.fired++; return e;
  }
  update(dt) {
    const px = typeof innerHeight !== 'undefined' ? innerHeight * Math.min(1.5, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1) : 900;
    for (const e of this.pool) {
      if (!e.on) continue;
      if (e.wait > 0) { e.wait -= dt; if (e.wait > 0) continue; e.m.visible = true; }
      e.t += dt; e.u.uT.value = e.t; e.u.uPx.value = px;
      if (e.t >= e.u.uLife.value) { e.on = false; e.m.visible = false; }
    }
  }
  dispose() { this.geos.forEach(g => g.dispose()); this.pool.forEach(e => e.m.material.dispose()); this.group.removeFromParent(); }
}
