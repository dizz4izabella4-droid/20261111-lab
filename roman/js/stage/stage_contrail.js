// [2026-12-17] G47 S8：飛行機雲の帯（翼の先から後ろへ長く伸び、時間とともに太く薄くなって消える）
// 帯は点の列（一定距離ごとに 1 点）で持ち、頂点シェーダーで常にカメラへ向ける。いちばん新しい点は今の位置に付いていく。
// 模様は textures/g47/contrail_{pc|sp}.webp（横に続く筋。tools/g47/bake_contrail.py）を飛んだ距離に沿って貼る。読むまでは筋なしで描く。
// 使い方：const c = new Contrails(THREE, { emitters, pc }); 毎フレーム c.feed(i, x, y, z, 強さ) か c.cut(i)、最後に c.update(dt)。
import { loadShared } from '../tex_shared.js';

export const CONTRAIL_VERT = `
attribute vec3 aTan; attribute vec4 aD;   // aD：横（-1/1）、経過（0〜1）、強さ、飛んだ距離
uniform float uW0; uniform float uW1; uniform float uTile;
varying vec2 vCtUv; varying float vCtA; varying float vCtDist;
void main() {
  vec4 wp = modelMatrix * vec4( position, 1.0 );
  vec3 t = normalize( mat3( modelMatrix ) * aTan + vec3( 1e-6 ) );
  vec3 toCam = cameraPosition - wp.xyz;
  vec3 side = cross( t, toCam ); float sl = length( side );
  side = sl > 1e-4 ? side / sl : vec3( 0.0, 1.0, 0.0 );
  float age = aD.y;
  wp.xyz += side * aD.x * mix( uW0, uW1, sqrt( age ) );
  vCtUv = vec2( aD.w / uTile, aD.x * 0.5 + 0.5 );
  vCtA = aD.z * pow( 1.0 - age, 1.6 ) * smoothstep( 0.0, 0.04, age + 0.02 );
  vec4 mv = viewMatrix * wp; vCtDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
export const CONTRAIL_FRAG = `
uniform vec3 uCol; uniform float uAlpha; uniform sampler2D uTex; uniform float uHas; uniform vec2 uFade;
varying vec2 vCtUv; varying float vCtA; varying float vCtDist;
void main() {
  float across = 1.0 - abs( vCtUv.y * 2.0 - 1.0 );
  float m = uHas > 0.5 ? texture2D( uTex, vCtUv ).r : across * across;
  float a = m * vCtA * uAlpha * ( 1.0 - smoothstep( uFade.x, uFade.y, vCtDist ) );
  if ( a < 0.003 ) discard;
  gl_FragColor = vec4( uCol, a );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const CONTRAIL_TIER = {
  pc: { points: 64, step: 25, life: 3.6, w0: 1.2, w1: 9, alpha: 0.55 },
  phone: { points: 32, step: 40, life: 2.6, w0: 1.6, w1: 8, alpha: 0.5 },
};

export class Contrails {
  constructor(THREE, o = {}) {
    const pc = o.pc !== false; const tier = { ...(pc ? CONTRAIL_TIER.pc : CONTRAIL_TIER.phone), ...(o.tier || {}) };
    this.pc = pc; this.E = o.emitters || 1; this.M = tier.points; this.step = tier.step; this.life = tier.life; this.t = 0;
    const E = this.E, M = this.M, S = M + 1;   // 保存する点 M 個＋今の位置 1 個
    this.px = new Float32Array(E * M * 3); this.pt = new Float32Array(E * M); this.ps = new Float32Array(E * M); this.po = new Float32Array(E * M);
    this.head = new Int32Array(E); this.cnt = new Int32Array(E); this.live = new Uint8Array(E);
    this.cur = new Float32Array(E * 3); this.curS = new Float32Array(E); this.odo = new Float32Array(E);
    const nV = E * S * 2;
    this.pos = new Float32Array(nV * 3); this.tan = new Float32Array(nV * 3); this.dat = new Float32Array(nV * 4);
    const idx = new (nV > 65535 ? Uint32Array : Uint16Array)(E * M * 6); let k = 0;
    for (let e = 0; e < E; e++) for (let j = 0; j < M; j++) { const a = (e * S + j) * 2, b = a + 2; idx.set([a, a + 1, b, a + 1, b + 1, b], k); k += 6; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aTan', new THREE.BufferAttribute(this.tan, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aD', new THREE.BufferAttribute(this.dat, 4).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const c = o.color || [0.96, 0.98, 1.0];
    this.mat = new THREE.ShaderMaterial({
      name: 'g47_contrail',
      uniforms: { uW0: { value: tier.w0 }, uW1: { value: tier.w1 }, uTile: { value: o.tile || 240 }, uCol: { value: new THREE.Color(c[0], c[1], c[2]) }, uAlpha: { value: tier.alpha },
        uTex: { value: null }, uHas: { value: 0 }, uFade: { value: new THREE.Vector2(o.fadeNear || 2500, o.fadeFar || 6500) } },
      vertexShader: CONTRAIL_VERT, fragmentShader: CONTRAIL_FRAG,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    this.geo = g; this.mesh = new THREE.Mesh(g, this.mat); this.mesh.name = 'g47_contrails'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
    if (typeof document !== 'undefined') loadShared(`textures/g47/contrail_${pc ? 'pc' : 'sp'}.webp`, (t) => {
      t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
      this.mat.uniforms.uTex.value = t; this.mat.uniforms.uHas.value = 1; this._tex = t;
    });
  }
  /** 点を 1 つ保存（ring） */
  _push(e, x, y, z, s) {
    const M = this.M, h = (this.head[e] + 1) % M; this.head[e] = h; if (this.cnt[e] < M) this.cnt[e]++;
    const i = e * M + h; this.px[i * 3] = x; this.px[i * 3 + 1] = y; this.px[i * 3 + 2] = z; this.pt[i] = this.t; this.ps[i] = s; this.po[i] = this.odo[e];
  }
  /** 今の位置と強さ（0〜1）。前の点から step 以上離れたら点を足す */
  feed(e, x, y, z, s) {
    const c = e * 3;
    if (!this.live[e]) {   // 途切れの後：前の帯とつながないよう、強さ 0 の点を 2 つはさむ
      if (this.cnt[e]) { const i = (e * this.M + this.head[e]) * 3; this._push(e, this.px[i], this.px[i + 1], this.px[i + 2], 0); }
      this._push(e, x, y, z, 0); this._push(e, x, y, z, s);
      this.live[e] = 1; this.cur[c] = x; this.cur[c + 1] = y; this.cur[c + 2] = z; this.curS[e] = s; return;
    }
    const dx = x - this.cur[c], dy = y - this.cur[c + 1], dz = z - this.cur[c + 2]; const d = Math.hypot(dx, dy, dz);
    if (d > this.step * 40) { this.cut(e); this.feed(e, x, y, z, s); return; }   // 一瞬で遠くへ移った（出し直し）
    this.odo[e] += d; this.cur[c] = x; this.cur[c + 1] = y; this.cur[c + 2] = z; this.curS[e] = s;
    const i = (e * this.M + this.head[e]) * 3;
    if (Math.hypot(x - this.px[i], y - this.px[i + 1], z - this.px[i + 2]) >= this.step) this._push(e, x, y, z, s);
  }
  /** 帯を切る（撃ち落とされた・いなくなった）。残った帯はそのまま消えていく */
  cut(e) {
    if (!this.live[e]) return; this.live[e] = 0;
    const c = e * 3; this._push(e, this.cur[c], this.cur[c + 1], this.cur[c + 2], this.curS[e]);
  }
  clear() { this.cnt.fill(0); this.live.fill(0); }
  /** 頂点を書き直す */
  update(dt) {
    this.t += dt; const E = this.E, M = this.M, S = M + 1, P = this.pos, T = this.tan, D = this.dat, life = this.life;
    const tmp = this._tmp || (this._tmp = new Float32Array(S * 6));   // 点ごと x y z 経過 強さ 距離（古い順）
    let any = 0;
    for (let e = 0; e < E; e++) {
      let n = 0;
      for (let k = this.cnt[e] - 1; k >= 0; k--) {
        const i = e * M + ((this.head[e] - k + M) % M); const age = (this.t - this.pt[i]) / life;
        if (age >= 1) continue;
        tmp[n * 6] = this.px[i * 3]; tmp[n * 6 + 1] = this.px[i * 3 + 1]; tmp[n * 6 + 2] = this.px[i * 3 + 2]; tmp[n * 6 + 3] = age; tmp[n * 6 + 4] = this.ps[i]; tmp[n * 6 + 5] = this.po[i]; n++;
      }
      if (this.live[e] && n > 0) { const c = e * 3; tmp[n * 6] = this.cur[c]; tmp[n * 6 + 1] = this.cur[c + 1]; tmp[n * 6 + 2] = this.cur[c + 2]; tmp[n * 6 + 3] = 0; tmp[n * 6 + 4] = this.curS[e]; tmp[n * 6 + 5] = this.odo[e]; n++; }
      any += n;
      for (let j = 0; j < S; j++) {
        const q = Math.min(j, Math.max(0, n - 1)), on = j < n && n > 1;
        const a = Math.max(0, q - 1), b = Math.min(n - 1, q + 1);
        const tx = n > 1 ? tmp[b * 6] - tmp[a * 6] : 0, ty = n > 1 ? tmp[b * 6 + 1] - tmp[a * 6 + 1] : 0, tz = n > 1 ? tmp[b * 6 + 2] - tmp[a * 6 + 2] : 1;
        for (let sd = 0; sd < 2; sd++) {
          const v = (e * S + j) * 2 + sd;
          P[v * 3] = n ? tmp[q * 6] : 0; P[v * 3 + 1] = n ? tmp[q * 6 + 1] : 0; P[v * 3 + 2] = n ? tmp[q * 6 + 2] : 0;
          T[v * 3] = tx; T[v * 3 + 1] = ty; T[v * 3 + 2] = tz;
          D[v * 4] = sd ? 1 : -1; D[v * 4 + 1] = n ? tmp[q * 6 + 3] : 1; D[v * 4 + 2] = on ? tmp[q * 6 + 4] : 0; D[v * 4 + 3] = n ? tmp[q * 6 + 5] : 0;
        }
      }
    }
    const at = this.geo.attributes; at.position.needsUpdate = at.aTan.needsUpdate = at.aD.needsUpdate = true;
    this.mesh.visible = any > 1;
  }
  /** 今見えている点の数（試験用） */
  pointCount() { let n = 0; for (let e = 0; e < this.E; e++) for (let k = 0; k < this.cnt[e]; k++) { const i = e * this.M + ((this.head[e] - k + this.M) % this.M); if ((this.t - this.pt[i]) / this.life < 1) n++; } return n; }
  dispose() { this.geo.dispose(); this.mat.dispose(); if (this._tex) this._tex.dispose(); }
}
