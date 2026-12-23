// 部品の種類ごとの「開く・GPUへ送る・捨てる」と、材質。ストアから見えるのは KINDS だけ
import * as THREE from 'three';
const gunzip = (b) => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const COLOR_DECODE = '#include <color_vertex>\n vColor.rgb*=vColor.rgb;'; // 焼く時に平方根で8bitへ詰めた頂点色を戻す
function geometry(raw, h) {
  const g = new THREE.BufferGeometry(), at = (T, n, k, o, norm) => { const a = new THREE.BufferAttribute(new T(raw, o, h.n * n), n, norm); a.onUpload(function () { this.array = null; }); g.setAttribute(k, a); }; // 送ったら CPU 側の配列は手放す＝二重に持たない
  at(Float32Array, 3, 'position', h.position); at(Int8Array, 4, 'normal', h.normal, true); at(Uint8Array, 4, 'color', h.color, true); if (h.uv !== undefined) at(Float32Array, 2, 'uv', h.uv); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), h.r); return g;
}
export async function openMesh(bytes) { const raw = await gunzip(bytes), n = new DataView(raw).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))), base = 4 + n, o = {}; for (const [k, h] of Object.entries(head)) { for (const q of ['position', 'normal', 'color', 'uv']) if (h[q] !== undefined) h[q] += base; o[k] = geometry(raw, h); } return o; }
export function makeKinds(renderer, { half = false } = {}) {
  const rt = new THREE.WebGLRenderTarget(1, 1), warm = new THREE.Scene(), cam = new THREE.Camera(), mat = new THREE.MeshBasicMaterial();
  return {
    end() { rt.dispose(); mat.dispose(); },
    mesh: {
      decode: openMesh,
      upload(o) { // three は「最初に描いた時」に送るので、1画素の別画面で先に描いて送り切る
        for (const g of Object.values(o)) { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; g.setDrawRange(0, 0); warm.add(m); }
        const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(warm, cam); renderer.setRenderTarget(old); warm.clear(); for (const g of Object.values(o)) g.setDrawRange(0, Infinity); return o;
      },
      dispose(o) { for (const g of Object.values(o)) g.dispose(); },
    },
    texture: {
      decode: (b, a) => createImageBitmap(new Blob([b]), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(half ? { resizeWidth: a.size[0] >> 1, resizeHeight: a.size[1] >> 1, resizeQuality: 'medium' } : {}) }),
      upload(bmp, a) { const t = new THREE.Texture(bmp); t.flipY = false; t.colorSpace = a.colorSpace === 'linear' ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); t.onUpdate = () => bmp.close(); t.needsUpdate = true; renderer.initTexture(t); return t; },
      dispose(t) { t.dispose(); }, drop(b) { b.close(); },
    },
  };
}

/* ---------- 材質：部品（形・絵）は共有、材質は区画ごと。同じ部品でも色味や苔の量を区画で変えられる ---------- */
const px = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
export const FLAT = { c: px(255, 255, 255), n: px(128, 128, 255) }; // 絵が無い時の代わり。色は頂点色と FALL の平均色で出す
const FALL = { bark: [.30, .235, .175], rock: [.62, .57, .52], dirt: [.50, .345, .245], wood: [.42, .33, .25], rubble: [.72, .61, .46], shingle: [.45, .34, .26], litter: [.17, .085, .04] };
const DITHER = 'float hh=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));';
const TRI = `vec3 triW(vec3 n){vec3 w=pow(abs(n),vec3(5.));return w/(w.x+w.y+w.z);}
vec3 tri(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy).rgb*w.x+texture2D(t,p.xz).rgb*w.y+texture2D(t,p.xy).rgb*w.z;}
vec3 triN(sampler2D t,vec3 p,vec3 w,vec3 n,float k){vec2 a=(texture2D(t,p.zy).xy*2.-1.)*k,b=(texture2D(t,p.xz).xy*2.-1.)*k,c=(texture2D(t,p.xy).xy*2.-1.)*k;return normalize(n+vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z);}`;
const NOISE = 'float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}';
// kind: leaf / bark / rock / uv(木・石積み・板葺き) / grass / ground / far。tex は区画の uniform 表（中身を差し替えるだけで絵が入る）
export function surface(kind, tex, u, opt = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: ['leaf', 'grass'].includes(kind) ? THREE.DoubleSide : THREE.FrontSide }), t = opt.tex, has = (n) => kind === n;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, opt.uni || {}); if (t) { s.uniforms.uT = tex[t].t; s.uniforms.uTK = tex[t].k; s.uniforms.uFlat = { value: new THREE.Vector3(...FALL[t]) }; if (tex[t + '_n']) { s.uniforms.uN = tex[t + '_n'].t; s.uniforms.uNK = tex[t + '_n'].k; } }
    if (has('ground')) { s.uniforms.uL = tex.litter.t; s.uniforms.uLK = tex.litter.k; s.uniforms.uFlatL = { value: new THREE.Vector3(...FALL.litter) }; }
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP,vWN;varying vec2 vU;uniform vec3 uCam;${has('ground') ? 'attribute vec2 path;varying vec2 vPath;' : ''}`)
      .replace('#include <color_vertex>', has('ground') ? '#include <color_vertex>' : COLOR_DECODE.replace('vColor.rgb*=vColor.rgb;', `{vec3 c0=color.rgb*color.rgb;vColor.rgb=c0;\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb*=instanceColor;\n#endif\n}`))
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n mat4 iM=mat4(1.);\n#ifdef USE_INSTANCING\n iM=instanceMatrix;\n#endif\n${has('grass') ? ' transformed*=1.-smoothstep(uGrass*.55,uGrass,length((modelMatrix*iM[3]).xz-uCam.xz));' : ''} vWP=(modelMatrix*iM*vec4(transformed,1.)).xyz; vWN=normalize(mat3(modelMatrix)*mat3(iM)*(objectNormal/vec3(dot(iM[0],iM[0]),dot(iM[1],iM[1]),dot(iM[2],iM[2])))); ${has('bark') || has('uv') ? 'vU=uv;' : ''}${has('ground') ? 'vPath=path;' : ''}`);
    if (has('grass')) s.vertexShader = s.vertexShader.replace('uniform vec3 uCam;', 'uniform vec3 uCam;uniform float uGrass;');
    let body = '', nrm = '';
    if (t && !has('ground')) { const tri = has('rock'); body = tri ? `vec3 wN=normalize(vWN),tw=triW(wN),tp=vWP*.62; vec3 tc=mix(uFlat,tri(uT,tp,tw),uTK); float ms=smoothstep(.35,.8,wN.y*.55+vn(vWP.xz*2.3+vWP.y)*.6)*uMoss*1.6; diffuseColor.rgb*=mix(tc,vec3(.20,.235,.06)*(.7+.6*tc.g),clamp(ms,0.,.9));` : 'diffuseColor.rgb*=mix(uFlat,texture2D(uT,vU).rgb,uTK);'; if (tex[t + '_n'] && tri) nrm = 'vec3 wn2=triN(uN,tp,tw,wN,.9*uNK); normal=normalize((viewMatrix*vec4(wn2,0.)).xyz);'; if (has('bark')) nrm = 'vec2 bn=(texture2D(uN,vU).xy*2.-1.)*uNK; vec3 bt=normalize(cross(vec3(0.,1.,.01),normalize(vWN))); normal=normalize((viewMatrix*vec4(normalize(vWN)+bt*bn.x*.9+vec3(0.,bn.y*.5,0.),0.)).xyz);'; }
    if (has('leaf') || has('far')) { body = `vec3 lc=diffuseColor.rgb; diffuseColor.rgb=mix(lc,lc*uLeaf,smoothstep(0.,.02,lc.g-lc.r));`; if (has('leaf')) nrm = 'normal=normalize(vNormal);'; }
    if (has('grass')) { body = 'diffuseColor.rgb*=uGrassC*1.35;'; nrm = 'normal=normalize(vNormal);'; }
    if (has('ground')) { body = `vec2 w=vWP.xz; float n0=vn(w*.35),n1=vn(w*1.7),n2=vn(w*6.); vec3 g=diffuseColor.rgb*(.72+.30*n1+.26*n2)*mix(vec3(1.),vec3(1.12,1.02,.8),n0);
      vec3 d=mix(uFlat,mix(texture2D(uT,w/4.).rgb,texture2D(uT,mat2(.77,.64,-.64,.77)*w/7.3).rgb,.35),uTK)*(.88+.2*n0); vec3 l=mix(uFlatL,mix(texture2D(uL,w/2.6).rgb,texture2D(uL,mat2(.6,.8,-.8,.6)*w/3.9).rgb,.4),uLK);
      float e=abs(vPath.x)+(n1-.5)*.55+(n2-.5)*.35, p=1.-smoothstep(1.05,1.55,e); g=mix(g,l*1.25,vPath.y*smoothstep(.25,.75,n0+.25*n2)*.75*smoothstep(26.,4.,abs(vPath.x))); d=mix(d,l*1.2,vPath.y*(.35+.5*smoothstep(.4,.7,n1+.3*abs(vPath.x)*.6)));
      diffuseColor.rgb=mix(g*(1.-.35*(1.-smoothstep(1.4,2.2,e))),d,p); gp=p;`; nrm = 'vec2 dn=(texture2D(uN,vWP.xz/4.).xy*2.-1.)*uNK*gp; normal=normalize((viewMatrix*vec4(normalize(vWN)+vec3(dn.x,0.,-dn.y)*.9,0.)).xyz);'; }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP,vWN;varying vec2 vU;uniform float uIn,uOut,uMoss;uniform vec3 uLeaf,uGrassC;uniform vec4 uMark;${t ? 'uniform sampler2D uT,uN;uniform float uTK,uNK;uniform vec3 uFlat;' : ''}${has('ground') ? 'varying vec2 vPath;uniform sampler2D uL;uniform float uLK;uniform vec3 uFlatL;float gp=0.;' : ''}\n${NOISE}${has('rock') ? TRI : ''}`)
      .replace('void main() {', `void main() { ${has('ground') ? '' : `${DITHER} if(hh>=uIn||hh<uOut) discard;`}`).replace('#include <color_fragment>', `#include <color_fragment>\n${body}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${nrm}`).replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb=mix(gl_FragColor.rgb,uMark.rgb,uMark.a);');
  };
  m.customProgramCacheKey = () => 'sa-' + kind + (t && tex[t + '_n'] ? 'n' : ''); return m;
}
