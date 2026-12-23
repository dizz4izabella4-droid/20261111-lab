// 海：遠浅の青緑、岸に平行に寄せる波と白い泡、砂を上り下りする薄い水
import * as T from 'three';
import { AIR, U, SPL, WATER, REG, FAR } from './mats.js';
const W = WATER.toFixed(3);
const WAVE = `
uniform sampler2D uNoise, uH, uF; uniform float uT; ${SPL}
vec2 sea(vec2 p){ vec2 a = spUv(p), f = (p - vec2(${FAR.x.toFixed(1)},${FAR.z.toFixed(1)}))/${FAR.s.toFixed(1)}; vec2 e = min(a, 1. - a); float k = smoothstep(.0,.03,min(e.x,e.y)); vec2 g = min(f, 1. - f); float kf = smoothstep(0.,.05,min(g.x,g.y));
  vec2 far = mix(vec2(-14., -320.), texture2D(uF, clamp(f,0.,1.)).rg, kf); return mix(far, texture2D(uH, clamp(a,0.,1.)).rg, k); } // 海底の高さ、岸までの距離
float ph(vec2 p, float d){ return (d + (texture2D(uNoise, p/150.).r - .5)*15. + (texture2D(uNoise, p.yx/110.).r - .5)*5.)/15. + uT/7.5; } // 整数が波頭。沖から岸へ進む
float gain(vec2 p, float q){ return smoothstep(.24,.70, texture2D(uNoise, p/83. + floor(q + .5)*vec2(.37,.61)).r); }
float amp(float d){ return smoothstep(2.,11.,d)*(.10 + .90*smoothstep(75.,24.,d)); }
float swash(vec2 p){ return .035 + .075*sin(uT*.84 + texture2D(uNoise, p/640.).r*8.); }
float lift(vec2 p, float d){ float q = ph(p, d), f = fract(q), s = exp(-f*7.) + exp(-(1. - f)*17.) - .1; return amp(d)*s*(.10 + .42*gain(p, q)) + swash(p)*smoothstep(9.,0.,d); }`;
export class Water {
  constructor(scene, lite) {
    const st = lite ? 1.5 : .9, X = [], Z = []; const ax = (o, a, b, lo, hi) => { for (let v = a; v <= b; v += st) o.push(v); let g = st; while (o[o.length - 1] < hi) { g *= 1.16; o.push(o[o.length - 1] + g); } g = st; while (o[0] > lo) { g *= 1.16; o.unshift(o[0] - g); } }; ax(X, -16, 78, -160, 6500); ax(Z, -186, 32, -6500, 6500);
    const p = [], ix = [], nx = X.length; for (const z of Z) for (const x of X) p.push(x, WATER, z); for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    this.me = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, premultipliedAlpha: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendEquation: T.AddEquation, depthWrite: false, toneMapped: false, uniforms: U,
      vertexShader: `varying vec3 w; varying vec3 vOff; varying vec3 vN; varying float vL; ${WAVE}
      void main(){ w = position; float d = -sea(w.xz).y; vec2 e = vec2(.7, 0.); float h = 0.; vN = vec3(0.,1.,0.); if (d < 130. && d > -8.) { h = lift(w.xz, d); vN = normalize(vec3(h - lift(w.xz + e.xy, -sea(w.xz + e.xy).y), .7, h - lift(w.xz + e.yx, -sea(w.xz + e.yx).y))); }
        vL = h; w.y += h; vOff = w - cameraPosition; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying vec3 w; varying vec3 vOff; varying vec3 vN; varying float vL; uniform vec3 uSun; ${WAVE}${AIR}
      void main(){ vec2 s = sea(w.xz); float dep = w.y - s.x, d = -s.y; if (dep < 0.) discard; float dist = length(vOff); vec3 v = vOff/dist; vec2 p = w.xz;
        vec2 a = texture2D(uNoise, p/vec2(9.,6.) + vec2(uT*.020, uT*.013)).gb - .5, b = texture2D(uNoise, (p + (texture2D(uNoise, p/29.).gr - .5)*4.)/vec2(2.6,1.9) - vec2(uT*.031,-uT*.024)).rg - .5, c2 = texture2D(uNoise, p/vec2(60.,34.) + uT*.006).rg - .5; vec2 n = a*.62*exp(-dist/190.) + b*.42*exp(-dist/40.) + c2*.55;
        vec3 N = normalize(vN + vec3(n.x*.34, 0., n.y*.34)); float c = max(dot(-v, N), .02), F = .02 + .98*pow(1. - c, 5.); F = min(F, .36);
        vec3 r = skyCol(reflect(v, vec3(N.x, max(N.y,.2), N.z))*vec3(1.,1.,1.)); r = mix(r, vec3(.36,.62,.93), .35);
        float path = dep/max(.42, sqrt(1. - (1. - c*c)*.565)); float far = smoothstep(34., 175., d + (texture2D(uNoise, p/vec2(230.,120.)).r - .5)*60.);
        vec3 body = mix(vec3(.34,.84,.78), vec3(.02,.62,.69), smoothstep(.2,1.7,dep)); body = mix(body, vec3(.015,.33,.66), far); body = mix(body, vec3(.03,.25,.58), smoothstep(200.,900.,d)); body *= .90 + .22*(a.x + c2.x*1.3);
        float Tr = exp(-path*.95); float q = ph(p, d), f = fract(q), G = gain(p, q), A = amp(d); body = mix(body, vec3(.42,.92,.82), clamp(vL*1.5 - .12, 0., .55)); body *= 1. - .30*A*smoothstep(.90,.985,f)*G; // 波の腹の影
        float sp = pow(max(dot(reflect(v, normalize(N + vec3(n.x*.5,0.,n.y*.5))), uSun), 0.), 90.);
        float al = 1. - (1. - F)*Tr; vec3 col = r*F + body*(1. - F)*(1. - Tr); col += vec3(1.,.98,.93)*sp*.7*exp(-dist/90.);
        // 泡：砕ける波頭、波の後ろに残るレース、砂の上の薄い縁
        vec2 pw = p + (texture2D(uNoise, p/37.).rg - .5)*5.; /* 模様の繰り返しを崩す */ float l1 = texture2D(uNoise, pw/4.3 + vec2(uT*.012,0.)).r, l2 = texture2D(uNoise, pw.yx/3.0 - vec2(0.,uT*.016)).g, l3 = mix(texture2D(uNoise, pw/1.9).g, .5, smoothstep(18.,70.,dist)), web = 1. - min(1., abs(l1 - l2)*3.2), nz = l1*.4 + l2*.35 + l3*.25; web *= .72 + .56*(l3 - .3);
        float br = clamp(smoothstep(24.,11.,d)*smoothstep(.05,.55,G) + smoothstep(.55,.95,G)*smoothstep(50.,20.,d)*.9, 0., 1.);
        float crest = smoothstep(.915,.985,f) + smoothstep(.11,.0,f); float fo = smoothstep(.50,.95, crest*(.62 + .75*nz)*br + .25*crest*br);
        float trail = (smoothstep(.75,.04,f)*smoothstep(22.,7.,d) + smoothstep(.30,0.,f)*br)*.8; fo = max(fo, smoothstep(.62,.98, web + trail*.34 - .10)*min(1., trail*1.25));
        float edge = smoothstep(.075,.0,dep - l2*.04)*smoothstep(-.02,.012,dep)*.9 + smoothstep(.62,.95,web)*smoothstep(.36,.05,dep)*.7; fo = max(fo, min(edge, .92));
        float cap = smoothstep(.70,.86,texture2D(uNoise, p/vec2(120.,26.) + vec2(uT*.004,uT*.006)).r)*smoothstep(.52,.75,texture2D(uNoise, p/vec2(30.,11.)).g)*smoothstep(45.,100.,d)*(1. - smoothstep(420.,1000.,dist)); fo = max(fo, cap*.5);
        vec3 fc = vec3(.965,.985,.985) - .13*(1. - smoothstep(.1,.7,nz)); float k = clamp(fo, 0., 1.); col = mix(col, fc, k); al = mix(al, 1., k); float sh = smoothstep(0.,.02,dep); col *= mix(1.,sh,1.-k); al *= sh;
        vec3 hz = haze(col/max(al,.001), vOff*vec3(.55,1.,.55)); gl_FragColor = vec4(hz*al, clamp(al, 0., 1.)); }` }));
    this.me.renderOrder = 2; this.me.frustumCulled = false; scene.add(this.me);
  }
}
