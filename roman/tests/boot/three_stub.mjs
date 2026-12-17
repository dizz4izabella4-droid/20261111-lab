// 起動の通し（t_boot.mjs）用：three そのまま＋画面を描かない WebGLRenderer / PMREMGenerator  [2026-12-17]
import * as T from 'three';
export * from 'three';
const U = globalThis.__U;
export class WebGLRenderer {
  constructor(o = {}) {
    this.domElement = o.canvas || globalThis.document.createElement('canvas');
    this.shadowMap = { enabled: false, type: 0, autoUpdate: true, needsUpdate: false };
    this.capabilities = { getMaxAnisotropy: () => 8, isWebGL2: true, maxTextureSize: 8192, maxSamples: 4, precision: 'highp', logarithmicDepthBuffer: false };
    this.info = { render: { calls: 0, triangles: 0, frame: 0 }, memory: { geometries: 0, textures: 0 }, programs: [], reset() {} };
    this.extensions = { get: () => null, has: () => false };
    this.xr = U; this.properties = U; this.state = U;
    this.toneMapping = 0; this.toneMappingExposure = 1; this.outputColorSpace = T.SRGBColorSpace; this.autoClear = true;
    this._pr = 1; this._w = 1280; this._h = 720; this._rt = null; globalThis.__renders = 0;
  }
  setPixelRatio(p) { this._pr = p; } getPixelRatio() { return this._pr; }
  setSize(w, h) { this._w = w; this._h = h; } getSize(v) { return (v || new T.Vector2()).set(this._w, this._h); }
  getDrawingBufferSize(v) { return (v || new T.Vector2()).set(this._w * this._pr, this._h * this._pr); }
  setRenderTarget(rt) { this._rt = rt; } getRenderTarget() { return this._rt; }
  getActiveCubeFace() { return 0; } getActiveMipmapLevel() { return 0; }
  render(scene, cam) { globalThis.__renders++; if (scene && scene.isObject3D) scene.updateMatrixWorld(); if (globalThis.__glslGrab && scene && cam) globalThis.__glslGrab(scene, cam); }
  compile() {} compileAsync() { return Promise.resolve(); } clear() {} clearDepth() {} clearColor() {} clearStencil() {}
  setClearColor() {} getClearColor(c) { return c || new T.Color(); } setClearAlpha() {} getClearAlpha() { return 1; }
  setViewport() {} setScissor() {} setScissorTest() {} getContext() { return U; } dispose() {} forceContextLoss() {}
  initTexture() {} initRenderTarget() {} readRenderTargetPixels() {} copyFramebufferToTexture() {} copyTextureToTexture() {}
  setAnimationLoop(f) { globalThis.__animLoop = f; } resetState() {} setOpaqueSort() {} setTransparentSort() {}
  getCurrentViewport(v) { return (v || new T.Vector4()).set(0, 0, this._w, this._h); }
}
export class PMREMGenerator { constructor() {} fromScene() { return new T.WebGLRenderTarget(16, 16); } fromEquirectangular() { return new T.WebGLRenderTarget(16, 16); } fromCubemap() { return new T.WebGLRenderTarget(16, 16); } compileEquirectangularShader() {} compileCubemapShader() {} dispose() {} }

// [2026-12-17] GLSL_OUT=<フォルダー> のとき：描く場面を時々、描かない仮の WebGL を持った本物の WebGLRenderer で compile し、
// 本番と同じ最終シェーダー文を集めて終わりにフォルダーへ書く（tests/boot/t_boot_glsl.mjs が glslangValidator で調べる）。
if (process.env.GLSL_OUT) {
  const { makeFakeRenderer } = await import(new URL('../../tools/glsl_check/fake_gl.mjs', import.meta.url).href);
  const fs = await import('node:fs'); const path = await import('node:path');
  const got = new Map(); let pend = null; let n = 0;
  const real = makeFakeRenderer((t, s) => { if (t === 'vertex') pend = s; else if (pend != null) { got.set(pend + '\u0000' + s, [pend, s]); pend = null; } }, T);
  const cnt = new WeakMap();   // 場面ごとに数える（1 フレームに何度も描くので、全体で数えると同じ場面ばかり拾う）
  globalThis.__glslGrab = (scene, cam) => { const c = cnt.get(scene) || 0; cnt.set(scene, c + 1); if ((c % 15) !== 0) return; n++; try { real.compile(scene, cam); } catch (e) { (globalThis.__glslErr ||= []).push(String(e && e.message || e)); } };
  process.on('exit', () => {
    const dir = process.env.GLSL_OUT; fs.mkdirSync(dir, { recursive: true }); let i = 0;
    for (const [v, f] of got.values()) { i++; fs.writeFileSync(path.join(dir, `p${i}.vert`), v); fs.writeFileSync(path.join(dir, `p${i}.frag`), f); }
    fs.writeFileSync(path.join(dir, 'errors.txt'), (globalThis.__glslErr || []).join('\n'));
  });
}
