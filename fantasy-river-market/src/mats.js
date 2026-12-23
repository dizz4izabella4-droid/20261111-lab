// 光・空気・材質：日差し、木もれ日、空気遠近を全部の材質で共有する
import * as T from 'three';
export const SUN = new T.Vector3(.56, .76, .40).normalize();
export const GLOW = new T.Vector3(.62, .20, -.78).normalize(); // 空がわずかに白む向き
export const REG = { x: -66, z: -114, s: 184 }, FAR = { x: -1300, z: -1500, s: 2600 }, WATER = -1.0; // 歩く範囲（高さと分布の地図）／遠景の色地図／水面
export const U = { uT: { value: 0 }, uDap: { value: null }, uNoise: { value: null }, uSplat: { value: null }, uH: { value: null }, uSun: { value: SUN }, uP: { value: new T.Vector3() } };
const v3 = (v) => `vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)})`, f1 = (v) => v.toFixed(3);
// 色は画面に出る値で扱い、最後に距離で空の色へ寄せる
export const AIR = `
vec3 skyCol(vec3 v){ float y = max(v.y, 0.); vec3 c = mix(vec3(.80,.895,.985), vec3(.665,.825,.992), smoothstep(0.,.13,y)); c = mix(c, vec3(.505,.725,.990), smoothstep(.07,.30,y)); c = mix(c, vec3(.27,.53,.915), smoothstep(.26,.95,y));
  float g = max(dot(v, ${v3(GLOW)}), 0.); return mix(c, vec3(1.,.965,.905), .26*pow(g, 22.) + .08*pow(g, 5.)); }
vec3 haze(vec3 c, vec3 o){ float d = length(o); vec3 v = o/max(d, .001); float g = max(dot(v, ${v3(GLOW)}), 0.); float low = exp(-max(o.y + 14., 0.)/42.);
  float f = 1. - exp(-pow(d/2100., 1.10)*(1. + .22*low)); vec3 h = mix(vec3(.44,.65,.93), skyCol(vec3(v.x, .02, v.z)), smoothstep(1800., 5200., d)*.8);
  f += (1. - f)*.05*pow(g, 9.)*smoothstep(8., 160., d); return mix(c, h, min(f, .80)); }`;
T.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vOff;\n#endif';
T.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvOff = transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif';
T.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\nvarying vec3 vOff;\n${AIR}\n#endif`;
T.ShaderChunk.fog_fragment = '#ifdef USE_FOG\ngl_FragColor.rgb = haze(gl_FragColor.rgb, vOff);\n#endif';
export const SPL = `vec2 spUv(vec2 p){ return (p - vec2(${f1(REG.x)},${f1(REG.z)}))/${f1(REG.s)}; }`;
// 風：斜面を渡っていく波
export const WIND = `
float gust(vec2 p){ vec2 q = p*.021 - vec2(uT*.052, uT*.012); return texture2D(uNoise, q).r; }
vec2 windAt(vec2 p, float ph){ float g = smoothstep(.22,.86,gust(p)); return vec2(.20 + .62*g + sin(uT*2.1 + ph + p.x*.7)*(.045 + .06*g), -.05 + .16*g + cos(uT*1.7 + ph*1.4 + p.y*.6)*.05); }`;
const DAP = `
float dapple(vec3 w){ vec2 p = w.xz - uSun.xz/uSun.y*w.y; vec2 u = spUv(p); if (u.x<0.||u.y<0.||u.x>1.||u.y>1.) return 1.; float m = texture2D(uSplat, u).a; if (m < .02) return 1.;
  vec2 sw = vec2(sin(uT*.6 + p.y*.5), cos(uT*.47 + p.x*.6))*.03; float n = texture2D(uDap, (p + sw)/3.1).r, n2 = texture2D(uDap, (p.yx - sw*1.4)/4.9 + .37).r, n3 = clamp((texture2D(uDap, p/15. + .13, 5.).r - .5)*3.4 + .5, 0., 1.);
  float v = mix(mix(n, n2, .3), n3, .36); return smoothstep(m - .08, m + .08, (v - .5)*1.25 + .5); }`;
export const LIT = DAP.replace(', 5.)', ')');
export function patch(mat, o = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying float vId; uniform float uT;' + (o.vpars || ''))
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 iO = instanceMatrix[3].xyz;
      #else
        vec3 iO = vec3(0.);
      #endif
      vId = fract(iO.x*7.13 + iO.z*3.77 + iO.y*5.31);
      ${o.sway ? `{ float ph = iO.x*2.3 + iO.y*1.9 + iO.z*2.7; transformed += vec3(.5,.35,.6)*sin(uT*1.6 + ph)*${f1(o.sway)}; transformed.x += sin(uT*.9 + iO.x + iO.z)*${f1(o.sway)}; }` : ''}${o.vert || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w4 = vec4(transformed, 1.); vec3 wn = objectNormal;
      #ifdef USE_INSTANCING
        w4 = instanceMatrix*w4; wn = mat3(instanceMatrix)*wn;
      #endif
      vWP = (modelMatrix*w4).xyz; vWN = mat3(modelMatrix)*wn; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; varying vec3 vWN; varying float vId; uniform float uT; uniform sampler2D uDap, uSplat, uNoise; uniform vec3 uSun; ${SPL}${DAP} vec3 C3(float r, float g, float b){ return pow(vec3(r,g,b), vec3(2.2)); } ${o.fpars || ''}`)
      .replace('#include <map_fragment>', o.map || '#include <map_fragment>')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (o.nrm || ''))
      .replace('#include <normal_fragment_begin>', o.foliage ? T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0') : '#include <normal_fragment_begin>')
      .replace('#include <lights_lambert_pars_fragment>', T.ShaderChunk.lights_lambert_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', o.foliage ? `
        float raw = dot(geometryNormal, directLight.direction); float wrap = saturate(raw*.62 + .38), back = pow(saturate(dot(-geometryViewDir, directLight.direction)*.5 + .5), 2.);
        vec3 irradiance = directLight.color*(wrap + vec3(${(o.trans || [.40, .40, .06]).map(f1).join(',')})*(.35 + back*1.25)); irradiance *= mix(.55, 1., dapple(vWP));`
        : `vec3 irradiance = ${o.wrap ? `saturate(dot(geometryNormal, directLight.direction)*${f1(1 - o.wrap)} + ${f1(o.wrap)})` : 'dotNL'}*directLight.color*dapple(vWP);${o.bounce ? ' irradiance += vec3(.80,.78,.82)*(1. - abs(vWN.y)*.6);' : ''}`));
  };
  mat.customProgramCacheKey = () => JSON.stringify([o.bounce, o.sway, o.foliage, o.trans, o.wrap, o.map, o.nrm, o.vert]);
  return mat;
}
export async function loadTex(src) {
  const tl = new T.TextureLoader(), out = {};
  await Promise.all(Object.entries(src).map(async ([k, u]) => { const t = await tl.loadAsync(u); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (!/_n$|dapple|noise/.test(k)) t.colorSpace = T.SRGBColorSpace; out[k] = t; })); return out;
}
// 岩：世界座標で三方向から貼るので、どんな形でも模様が伸びない
const TRI = `{ vec3 q = vWP/1.55 + vId*7.3; vec3 b = pow(abs(normalize(vWN)), vec3(5.)); b /= b.x + b.y + b.z; vec3 c = texture2D(uRock, q.zy).rgb*b.x + texture2D(uRock, q.xz).rgb*b.y + texture2D(uRock, q.xy).rgb*b.z; diffuseColor.rgb *= mix(vec3(dot(c, vec3(.34))), c, .72);
  float up = smoothstep(.25,.95,normalize(vWN).y), ms = texture2D(uNoise, vec2(vWP.x + vWP.z*.6, vWP.y + vWP.z*.7)/1.9 + vId).r*.62 + texture2D(uNoise, vec2(vWP.x - vWP.z*.7, vWP.y*1.1 + vWP.z*.6)/.55).g*.38; float m = smoothstep(.76,.93, ms + up*.06 - .02)*MOSS; diffuseColor.rgb = mix(diffuseColor.rgb, C3(.55,.58,.18)*(.7 + .6*ms), m*.85); }`;
const TRIN = `{ vec3 q = vWP/1.55 + vId*7.3; vec3 a = abs(normalize(vWN)); vec2 t; vec3 w; if (a.y > a.x && a.y > a.z){ t = texture2D(uRockN, q.xz).xy*2.-1.; w = vec3(t.x,0.,-t.y); } else if (a.x > a.z){ t = texture2D(uRockN, q.zy).xy*2.-1.; w = vec3(0.,t.y,t.x); } else { t = texture2D(uRockN, q.xy).xy*2.-1.; w = vec3(t.x,t.y,0.); } normal = normalize(normal + (viewMatrix*vec4(w,0.)).xyz*1.5); }`;
export function makeMats(tx) {
  U.uDap.value = tx.dapple; U.uNoise.value = tx.noise;
  const L = (k, n, o = {}, p = {}) => patch(new T.MeshLambertMaterial({ map: tx[k] || null, normalMap: tx[k + '_n'] || null, normalScale: new T.Vector2(n, n), vertexColors: true, ...o }), p);
  const rk = { uRock: { value: tx.rock }, uRockN: { value: tx.rock_n } }, rock = (moss) => patch(new T.MeshLambertMaterial({ vertexColors: true }), { wrap: .28, uniforms: rk, fpars: 'uniform sampler2D uRock, uRockN;', bounce: 1, map: TRI.replace('MOSS', moss), nrm: TRIN });
  const o = {
    rock: rock('1.'), trim: rock('.0'), ashlar: L('ashlar', 1.0, {}, { wrap: .26, bounce: 1 }), slate: L('slate', 1.1, {}, { wrap: .2, map: 'diffuseColor *= texture2D(map, vMapUv); diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.333))), diffuseColor.rgb, 1.05)*vec3(.66,.72,.88);' }), wood: L('wood', .9), bark: L('bark', 1.2, {}, { wrap: .2 }), plain: L('', 0, {}, { wrap: .12 }),
    foliage: patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { foliage: 1, sway: .012 }), canopy: patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { foliage: 1, sway: .010, trans: [.20, .22, .03] }),
    willow: patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { foliage: 1, trans: [.13, .15, .03], vert: 'transformed.x += (sin(uT*1.1 + iO.x*.31 + iO.z*.23)*.5 + sin(uT*1.9 + iO.x + iO.y)*.2)*position.y*position.y*.05; transformed.z += cos(uT*.9 + iO.z*.4)*position.y*position.y*.02;' }),
    tile: patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { wrap: .2, map: `diffuseColor.rgb *= .78 + .30*texture2D(uNoise, vWP.xz/.9 + vId).g + .20*texture2D(uNoise, vWP.zy/.23).b;` }),
    petal: patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { foliage: 1, sway: .006, trans: [.3, .28, .3] }),
    cloth: patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { foliage: 1, trans: [.40, .37, .32], map: 'diffuseColor.rgb *= .93 + .14*texture2D(uNoise, (vWP.xy + vWP.zz)/.35).b;' }),
    blob: patch(new T.MeshLambertMaterial({ vertexColors: true }), { wrap: .42, map: `{ vec3 q = vWP*.55; float a = texture2D(uNoise, q.xy*.42 + q.z*.23).g, b = texture2D(uNoise, q.zy*1.1 + q.x*.4).b; diffuseColor.rgb *= .22 + .70*a + .62*b; diffuseColor.rgb += C3(.42,.46,.10)*smoothstep(.55,.95,a)*.30; }` }),
  };
  return o;
}
