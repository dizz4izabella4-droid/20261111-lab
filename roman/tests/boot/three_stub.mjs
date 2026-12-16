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
  render(scene, cam) { globalThis.__renders++; if (scene && scene.isObject3D) scene.updateMatrixWorld(); }
  compile() {} compileAsync() { return Promise.resolve(); } clear() {} clearDepth() {} clearColor() {} clearStencil() {}
  setClearColor() {} getClearColor(c) { return c || new T.Color(); } setClearAlpha() {} getClearAlpha() { return 1; }
  setViewport() {} setScissor() {} setScissorTest() {} getContext() { return U; } dispose() {} forceContextLoss() {}
  initTexture() {} initRenderTarget() {} readRenderTargetPixels() {} copyFramebufferToTexture() {} copyTextureToTexture() {}
  setAnimationLoop(f) { globalThis.__animLoop = f; } resetState() {} setOpaqueSort() {} setTransparentSort() {}
  getCurrentViewport(v) { return (v || new T.Vector4()).set(0, 0, this._w, this._h); }
}
export class PMREMGenerator { constructor() {} fromScene() { return new T.WebGLRenderTarget(16, 16); } fromEquirectangular() { return new T.WebGLRenderTarget(16, 16); } fromCubemap() { return new T.WebGLRenderTarget(16, 16); } compileEquirectangularShader() {} compileCubemapShader() {} dispose() {} }
