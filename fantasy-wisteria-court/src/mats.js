// 材質：明るい絵の色。日向/木もれ日/回り込みの影を全材質で共有する
import * as T from 'three';
export const SUN = new T.Vector3(.5, .95, .65).normalize();
export const U = { uT: { value: 0 }, uDap: { value: null }, uMask: { value: null }, uSun: { value: SUN }, uWind: { value: 1 } };
export const MASK = { x: -15, z: -25, w: 24, h: 36, px: 16 };
const LAM = T.ShaderChunk.lights_lambert_pars_fragment;
export function patch(mat, o = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    const inst = o.sway;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP; uniform float uT, uWind;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 iO = instanceMatrix[3].xyz;
      #else
        vec3 iO = vec3(0.);
      #endif
      ${inst === 'hang' ? `{ float k = -min(position.y, 0.); float ph = iO.x*1.3 + iO.z*1.7;
        float g = .6 + .4*sin(uT*.31 + iO.x*.25 + iO.z*.2);
        transformed.x += (sin(uT*1.05 + ph)*.050 + sin(uT*2.3 + ph*2.1 - k*2.)*.014) * k*k*g*uWind*1.4;
        transformed.z += (cos(uT*.87 + ph*1.3)*.040) * k*k*g*uWind*1.4; }` : ''}
      ${inst === 'leaf' ? `{ float ph = iO.x*2.3 + iO.y*1.9 + iO.z*2.7 + position.x*3.; transformed += normal * sin(uT*1.7 + ph) * ${(o.amp || .012).toFixed(3)} * uWind; }` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w4 = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        w4 = instanceMatrix * w4;
      #endif
      vWP = (modelMatrix * w4).xyz; }`);
    const maskUv = `vec2((q.x - (${MASK.x.toFixed(1)}))/${MASK.w.toFixed(1)}, 1. - (q.y - (${MASK.z.toFixed(1)}))/${MASK.h.toFixed(1)})`;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; uniform float uT, uWind; uniform sampler2D uDap, uMask; uniform vec3 uSun; 
      vec2 mUv(vec2 q){ return ${maskUv}; }
      float dapple(){
        vec2 p = vWP.xz - uSun.xz/uSun.y*vWP.y;
        float m = texture2D(uMask, mUv(p)).r;
        if (m < .02) return 1.;
        vec2 sw = vec2(sin(uT*.6 + p.y*.5), cos(uT*.47 + p.x*.6))*.03*uWind;
        float n = texture2D(uDap, (p + sw)/3.7).r;
        float n2 = texture2D(uDap, (p.yx - sw*1.4)/5.9 + .37).r;
        float n3 = clamp((texture2D(uDap, p/13. + .13, 5.).r - .5)*3.4 + .5, 0., 1.);
        float v = mix(mix(n, n2, .3), n3, .46);
        return smoothstep(m - .07, m + .07, (v - .5)*1.25 + .5);
      }`)
      .replace('#include <normal_fragment_begin>', o.foliage ? T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0') : '#include <normal_fragment_begin>')
      .replace('#include <lights_lambert_pars_fragment>', LAM.replace('vec3 irradiance = dotNL * directLight.color;', o.foliage ? `
        float raw = dot( geometryNormal, directLight.direction );
        float wrap = saturate(raw*.62 + .38);
        float back = pow(saturate(dot(-geometryViewDir, directLight.direction)*.5 + .5), 2.) ;
        vec3 irradiance = directLight.color * (wrap + vec3(${(o.trans || [.44, .46, .16]).map(v => v.toFixed(2)).join(',')}) * back * 1.3);
        irradiance *= mix(.35, 1., dapple());` : `
        vec3 irradiance = dotNL * directLight.color * dapple();`))
      .replace('#include <aomap_fragment>', `{
        float oc = texture2D(uMask, mUv(vWP.xz)).g * exp(-max(vWP.y, 0.)*2.6);
        reflectedLight.indirectDiffuse *= 1. - .62*oc; reflectedLight.directDiffuse *= 1. - .20*oc;
        reflectedLight.indirectDiffuse *= mix(vec3(1.), vec3(1.05,.985,.93), exp(-max(vWP.y,0.)*.55)*.8);
      }`);
  };
  mat.customProgramCacheKey = () => JSON.stringify(o);
  return mat;
}
export async function loadTex(src) {
  const tl = new T.TextureLoader(), out = {};
  await Promise.all(Object.entries(src).map(async ([k, u]) => {
    const t = await tl.loadAsync(u); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8;
    if (!/_n$|dapple/.test(k)) t.colorSpace = T.SRGBColorSpace; out[k] = t;
  })); return out;
}
export function makeMats(tx) {
  U.uDap.value = tx.dapple;
  const L = (k, n, o = {}) => patch(new T.MeshLambertMaterial({ map: tx[k] || null, normalMap: tx[k + '_n'] || null, normalScale: new T.Vector2(n, n), vertexColors: true, ...o }));
  const o = {
    ashlar: L('ashlar', 1.0), trim: L('trim', .8), flag: L('flag', 1.0), slate: L('slate', 1.1, { side: T.DoubleSide }), wood: L('wood', .9),
    plain: L('', 0), 
    glass: new T.MeshStandardMaterial({ color: '#22364f', roughness: .08, metalness: .0, envMapIntensity: 1.5, vertexColors: true }),
    foliage: patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { foliage: 1, sway: 'leaf' }),
    raceme: patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { foliage: 1, sway: 'hang', trans: [.34, .24, .42] }),
    petal: patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { foliage: 1, trans: [.3, .28, .3] }),
  };
  for (const k of ['ashlar', 'trim', 'slate', 'plain']) o[k + '!'] = o[k]; // 「!」＝影を落とさない組
  return o;
}
