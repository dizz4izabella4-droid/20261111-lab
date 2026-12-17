// three.js の WebGLRenderer に「描かない仮の WebGL」を渡し、本番と同じ最終シェーダー文（onBeforeCompile の書き換え込み）を取り出すための道具。[2026-12-17]
// 使い方：const r = makeFakeRenderer((kind, src) => ..., THREE); r.compile(scene, camera); kind は 'vertex' か 'fragment'。

export function makeFakeRenderer(onSource, T) {   // T：three（起動の通しでは three がすり替わるので、本物を渡す）
  const consts = new Proxy({}, { get: (t, k) => (typeof k === 'string' && /^[A-Z0-9_]+$/.test(k) ? (t[k] ??= 0x8000 + Object.keys(t).length) : undefined) });
  const store = new Map();
  let id = 1;
  const gl = new Proxy({}, {
    get(t, k) {
      if (k in t) return t[k];
      if (typeof k === 'string' && /^[A-Z0-9_]+$/.test(k)) return consts[k];
      switch (k) {
        case 'canvas': return { width: 800, height: 600, style: {}, addEventListener() {}, removeEventListener() {} };
        case 'drawingBufferWidth': return 800; case 'drawingBufferHeight': return 600;
        case 'getContextAttributes': return () => ({ alpha: true, antialias: true, depth: true, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false });
        case 'getExtension': return (n) => ({});
        case 'getSupportedExtensions': return () => [];
        case 'getShaderPrecisionFormat': return () => ({ precision: 23, rangeMin: 127, rangeMax: 127 });
        case 'getParameter': return (p) => { if (p === consts.VERSION) return 'WebGL 2.0'; if (p === consts.SHADING_LANGUAGE_VERSION) return 'WebGL GLSL ES 3.00'; if (p === consts.VIEWPORT || p === consts.SCISSOR_BOX) return new Int32Array([0, 0, 800, 600]); if (p === consts.MAX_TEXTURE_SIZE) return 8192; return 16; };
        case 'createShader': return (type) => { const s = { id: id++, type }; return s; };
        case 'shaderSource': return (s, src) => { s.src = src; onSource(s.type === consts.VERTEX_SHADER ? 'vertex' : 'fragment', src); };
        case 'getShaderParameter': return () => true;
        case 'getProgramParameter': return (p, q) => (q === consts.ACTIVE_UNIFORMS || q === consts.ACTIVE_ATTRIBUTES ? 0 : true);
        case 'getShaderInfoLog': case 'getProgramInfoLog': return () => '';
        case 'getError': return () => 0;
        case 'isContextLost': return () => false;
        case 'checkFramebufferStatus': return () => consts.FRAMEBUFFER_COMPLETE;
        case 'getUniformLocation': return () => ({});
        case 'getAttribLocation': return () => -1;
        default: return () => ({ id: id++ });
      }
    },
  });
  const canvas = { width: 800, height: 600, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => gl };
  const r = new T.WebGLRenderer({ canvas, context: gl });
  return r;
}
