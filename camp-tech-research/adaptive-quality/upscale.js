// 小さく描いて、輪郭を保ったまま画面の大きさへ伸ばす。描画先は満額の大きさで1枚だけ持ち、左下の一部だけを使うので、
// 解像度を変えてもメモリの取り直しが起きない（途中の値へなめらかに動かせる）
import * as T from 'three';
const FRAG = `precision highp float; uniform sampler2D map; uniform vec2 uIn, uFull; uniform int uMode; in vec2 vUv; out vec4 o;
vec3 at(vec2 p){ return texture(map, clamp(p, vec2(.5), uIn - .5)/uFull).rgb; }
void main(){ vec2 p = vUv*uIn; if (uMode == 0) { o = vec4(at(p), 1.); return; }
  // Catmull-Rom（9回の読み出し）。周囲4点の範囲に収めて、縁の白いふちを防ぐ
  vec2 c = floor(p - .5) + .5, f = p - c, w0 = f*(-.5 + f*(1. - .5*f)), w1 = 1. + f*f*(-2.5 + 1.5*f), w2 = f*(.5 + f*(2. - 1.5*f)), w3 = f*f*(-.5 + .5*f), w12 = w1 + w2, a = c - 1., b = c + w2/w12, d = c + 2.;
  vec3 r = (at(vec2(a.x,a.y))*w0.x + at(vec2(b.x,a.y))*w12.x + at(vec2(d.x,a.y))*w3.x)*w0.y + (at(vec2(a.x,b.y))*w0.x + at(vec2(b.x,b.y))*w12.x + at(vec2(d.x,b.y))*w3.x)*w12.y + (at(vec2(a.x,d.y))*w0.x + at(vec2(b.x,d.y))*w12.x + at(vec2(d.x,d.y))*w3.x)*w3.y;
  vec3 q0 = at(c), q1 = at(c + vec2(1,0)), q2 = at(c + vec2(0,1)), q3 = at(c + 1.), lo = min(min(q0,q1),min(q2,q3)), hi = max(max(q0,q1),max(q2,q3)), m = (hi - lo)*.12;
  o = vec4(clamp(r, lo - m, hi + m), 1.); }`;
export class Upscale {
  constructor(R) {
    this.R = R; this.rt = null; this.scene = new T.Scene(); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.w = this.h = 2;
    this.m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { map: { value: null }, uIn: { value: new T.Vector2() }, uFull: { value: new T.Vector2() }, uMode: { value: 1 } }, vertexShader: 'in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy*2., 0., 1.); }', fragmentShader: FRAG });
    const q = new T.Mesh(new T.PlaneGeometry(1, 1), this.m); q.frustumCulled = false; this.scene.add(q);
  }
  setSize(w, h) { this.w = w; this.h = h; this.rt?.dispose(); this.rt = null; }
  target() { if (!this.rt) { this.rt = new T.WebGLRenderTarget(this.w, this.h, { samples: 4, generateMipmaps: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); this.rt.texture.internalFormat = 'RGBA8'; this.rt.isXRRenderTarget = true; this.rt.texture.colorSpace = T.SRGBColorSpace; } return this.rt; } // 印を付けると、画面へ直接描く時と同じ色の計算になる（three r180）
  render(scene, cam, s, mode) {
    const rt = this.target(), w = Math.max(2, Math.round(this.w * s)), h = Math.max(2, Math.round(this.h * s)), u = this.m.uniforms, R = this.R; rt.viewport.set(0, 0, w, h); rt.scissor.set(0, 0, w, h); rt.scissorTest = true; R.setRenderTarget(rt); R.render(scene, cam);
    R.setRenderTarget(null); u.map.value = rt.texture; u.uIn.value.set(w, h); u.uFull.value.set(this.w, this.h); u.uMode.value = mode === 'linear' ? 0 : 1; const su = R.shadowMap.enabled; R.render(this.scene, this.cam); R.shadowMap.enabled = su;
  }
}
