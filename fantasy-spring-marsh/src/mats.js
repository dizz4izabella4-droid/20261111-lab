// 光・空気・材質：日差し、木もれ日、空気遠近を全部の材質で共有する
import * as T from 'three';
export const SUN = new T.Vector3(-.60, .74, .12).normalize();
export const GLOW = new T.Vector3(-.66, .36, -.76).normalize(); // 空がほのかに白む向き
export const REG = { x: -90, z: -150, s: 210 }, FAR = { x: -500, z: -1300, s: 1500 }, WATER = -.7; // 歩く範囲／丘の色地図／水面の高さ
export const U = { uT: { value: 0 }, uDap: { value: null }, uNoise: { value: null }, uSplat: { value: null }, uH: { value: null }, uSun: { value: SUN }, uP: { value: new T.Vector3() } };
const v3 = (v) => `vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)})`, f1 = (v) => v.toFixed(3);
// 色は画面に出る値で扱い、最後に距離で空の色へ寄せる
export const AIR = `
vec3 skyCol(vec3 v){ float y = max(v.y, 0.); vec3 c = mix(vec3(.78,.89,.985), vec3(.55,.765,.985), smoothstep(0.,.12,y)); c = mix(c, vec3(.33,.615,.955), smoothstep(.07,.27,y)); c = mix(c, vec3(.17,.43,.86), smoothstep(.24,.95,y));
  float g = max(dot(v, ${v3(GLOW)}), 0.); return mix(c, vec3(1.,.965,.905), .20*pow(g, 14.) + .08*pow(g, 4.)); }
vec3 haze(vec3 c, vec3 o){ float d = length(o); vec3 v = o/max(d, .001); float g = max(dot(v, ${v3(GLOW)}), 0.); float low = exp(-max(o.y + 4., 0.)/60.);
  float f = 1. - exp(-pow(d/4300., 1.10)*(1. + .22*low)); vec3 h = mix(vec3(.30,.53,.86), skyCol(vec3(v.x, .02, v.z)), smoothstep(1900., 5600., d)); h = mix(h, vec3(.93,.95,.96), .10*pow(g, 12.));
  return mix(c, h, min(f, .92)); }`;
T.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vOff;\n#endif';
T.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvOff = transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif';
T.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\nvarying vec3 vOff;\n${AIR}\n#endif`;
T.ShaderChunk.fog_fragment = '#ifdef USE_FOG\ngl_FragColor.rgb = haze(gl_FragColor.rgb, vOff);\n#endif';
export const SPL = `vec2 spUv(vec2 p){ return (p - vec2(${f1(REG.x)},${f1(REG.z)}))/${f1(REG.s)}; }`;
// 花の群れの色：場所ごとに桃・白・紫がまとまる。r＝粒ごとの乱数
export const BLOOM = `
vec3 bloomCol(vec2 p, float r){ vec2 q = mat2(.82,-.57,.57,.82)*p; float k = texture2D(uNoise, q/vec2(41.,17.) + .31).g + (r - .5)*.42; vec3 c = k < .40 ? vec3(.96,.56,.76) : k < .74 ? vec3(.99,.98,.94) : k < .80 ? vec3(.62,.46,.88) : vec3(1.,.84,.26); if (fract(r*37.) > .92) c = vec3(1.,.84,.30); return pow(c*(.88 + .16*fract(r*13.)), vec3(2.2)); }`;
// 風：湿原の草を渡っていく波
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
      ${o.sway ? `{ float ph = iO.x*2.3 + iO.y*1.9 + iO.z*2.7 + position.x*2.; transformed += objectNormal*sin(uT*1.6 + ph)*${f1(o.sway)}; transformed.x += sin(uT*.9 + iO.x + iO.z)*${f1(o.sway)}; }` : ''}${o.vert || ''}`)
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
  float up = smoothstep(.10,.85,normalize(vWN).y); vec3 q2 = vWP/1.35 + vId*3.1; vec3 m1 = texture2D(uNoise, q2.zy).rgb*b.x + texture2D(uNoise, q2.xz).rgb*b.y + texture2D(uNoise, q2.xy).rgb*b.z; CRACK float ms = m1.r*.66 + m1.g*.34; float m = clamp(smoothstep(.64,.76, ms*.80 + up*.24 - .10)*MOSS, 0., 1.); diffuseColor.rgb = mix(diffuseColor.rgb, C3(.45,.50,.15)*(.50 + .62*m1.b), m*.92); }`;
const TRIN = `{ vec3 q = vWP/1.55 + vId*7.3; vec3 a = abs(normalize(vWN)); vec2 t; vec3 w; if (a.y > a.x && a.y > a.z){ t = texture2D(uRockN, q.xz).xy*2.-1.; w = vec3(t.x,0.,-t.y); } else if (a.x > a.z){ t = texture2D(uRockN, q.zy).xy*2.-1.; w = vec3(0.,t.y,t.x); } else { t = texture2D(uRockN, q.xy).xy*2.-1.; w = vec3(t.x,t.y,0.); } normal = normalize(normal + (viewMatrix*vec4(w,0.)).xyz*1.5); }`;
export function makeMats(tx) {
  U.uDap.value = tx.dapple; U.uNoise.value = tx.noise;
  const L = (k, n, o = {}, p = {}) => patch(new T.MeshLambertMaterial({ map: tx[k] || null, normalMap: tx[k + '_n'] || null, normalScale: new T.Vector2(n, n), vertexColors: true, ...o }), p);
  const rk = { uRock: { value: tx.rock }, uRockN: { value: tx.rock_n } }, rock = (moss, cr) => patch(new T.MeshLambertMaterial({ vertexColors: true }), { wrap: cr ? .06 : .28, uniforms: rk, fpars: 'uniform sampler2D uRock, uRockN;', bounce: cr ? 0 : 1, map: TRI.replaceAll('MOSS', moss).replace('CRACK', cr ? 'vec3 q4 = vWP/3.7 + vId*5.; float w1 = texture2D(uNoise, q4.zy).r*b.x + texture2D(uNoise, q4.xz).r*b.y + texture2D(uNoise, q4.xy).r*b.z; diffuseColor.rgb *= (.80 + .34*m1.g)*(1. - .42*smoothstep(.022,.004, abs(w1 - .5 + (m1.b - .5)*.05))*smoothstep(.35,.6,m1.g));' : ''), nrm: TRIN });
  const o = {
    rock: rock('1.'), crag: rock('1.', 1), trim: rock('.0'), rubble: L('rubble', 1.0, {}, { wrap: .34 }), shingle: L('shingle', 1.1, { side: T.DoubleSide }), wood: L('wood', .9), rope: L('rope', 1.2, {}, { wrap: .3 }), cloth: patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { foliage: 1, trans: [.60, .56, .48] }), stone: patch(new T.MeshLambertMaterial({ vertexColors: true }), { wrap: .46 }), glow: new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), dome: patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { wrap: .24, map: `{ float a = atan(vWP.x + 15.4, vWP.z + 33.)*7.64, y = vWP.y*7.; float rw = floor(y), f = fract(y), g = fract(a + rw*.5); float n = fract(sin(dot(vec2(floor(a + rw*.5), rw), vec2(12.99,78.23)))*43758.5); diffuseColor.rgb = C3(.21,.40,.70)*(.74 + .42*n)*(.72 + .28*smoothstep(.0,.25,f))*(.80 + .20*smoothstep(0.,.10,g)); }` }), bark: L('bark', 1.2, {}, { wrap: .2 }), plain: L('', 0, {}, { wrap: .12 }),
    foliage: patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { foliage: 1, sway: .012 }), canopy: patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { foliage: 1, sway: .010, trans: [.34, .36, .03] }),
    petal: patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { foliage: 1, sway: .006, trans: [.3, .28, .3] }),
    needle: patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { foliage: 1, trans: [.12, .15, .04] }),
    blob: patch(new T.MeshLambertMaterial({ vertexColors: true }), { wrap: .42, map: `{ vec3 q = vWP*.55; float a = texture2D(uNoise, q.xy*.42 + q.z*.23).g, b = texture2D(uNoise, q.zy*1.1 + q.x*.4).b; diffuseColor.rgb *= .22 + .70*a + .62*b; diffuseColor.rgb += C3(.42,.46,.10)*smoothstep(.55,.95,a)*.30; }` }),
  };
  return o;
}
