// ゆるく流れる川（「白樺の湖畔と古い石橋」の water.js を川向けに調整）：映り込み（上下を返した別カメラの絵）＋湖底の透け。手前は底が見え、遠くは鏡になる
import * as T from 'three';
import { AIR, U, SPL, WATER } from './mats.js';
export class Water {
  constructor(scene, R, lite) {
    this.lite = lite; this.R = R; this.cam = new T.PerspectiveCamera(); this.M = new T.Matrix4(); this.rt = new T.WebGLRenderTarget(8, 8, { samples: 0 });
    this.rt.isXRRenderTarget = true; this.rt.texture.colorSpace = T.SRGBColorSpace; // 画面と同じ色の扱い（トーンマップ・sRGB）で描き、そのまま読む
    const g = new T.PlaneGeometry(2600, 2600); g.rotateX(-Math.PI / 2); g.translate(0, WATER, -300);
    this.me = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, premultipliedAlpha: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendEquation: T.AddEquation, depthWrite: false, toneMapped: false, uniforms: { ...U, uR: { value: this.rt.texture }, uM: { value: this.M } },
      vertexShader: 'varying vec3 w; varying vec3 vOff; varying vec4 vS; uniform mat4 uM; void main(){ w = position; vOff = w - cameraPosition; vS = uM*vec4(w,1.); gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }',
      fragmentShader: `varying vec3 w; varying vec3 vOff; varying vec4 vS; uniform float uT; uniform sampler2D uNoise, uR, uH; uniform vec3 uSun; ${AIR}${SPL}
      void main(){ float dist = length(vOff); vec3 v = vOff/dist; vec2 su = spUv(w.xz); float inr = step(0.,su.x)*step(0.,su.y)*step(su.x,1.)*step(su.y,1.); float dep = mix(1.2, ${WATER.toFixed(3)} - texture2D(uH, su).r, inr); if (dep < -.03) discard; dep = max(dep, 0.);
        float br = smoothstep(.42,.78, texture2D(uNoise, w.xz/vec2(170.,64.) + vec2(uT*.0011, -uT*.0030)).r); // 風の通る帯
        vec2 a = texture2D(uNoise, w.xz/vec2(7.4,4.2) + vec2(uT*.008, -uT*.021)).gb - .5, b = texture2D(uNoise, w.xz/vec2(2.3,1.5) - vec2(uT*.021,-uT*.017)).rg - .5, c2 = texture2D(uNoise, w.xz/vec2(41.,19.) + uT*.003).rg - .5; vec2 n = (a*.55 + b*.30*exp(-dist/26.) + c2*.7)*(.20 + .85*br);
        vec3 N = normalize(vec3(n.x*.10, 1., n.y*.10)); float c = max(dot(-v, N), .0), F = .025 + .975*pow(1. - c, 3.7);
        vec2 uv = vS.xy/vS.w; uv += n*vec2(.020, .050)*smoothstep(0.,.35,dep); vec3 r = texture2D(uR, clamp(uv, .002, .998)).rgb; r = mix(r, r*vec3(.80,.94,1.08), .8) + vec3(.03,.045,.06)*br;
        float path = dep/max(.62, sqrt(1. - (1. - c*c)*.565)); vec3 deep = mix(vec3(.16,.47,.62), vec3(.05,.29,.52), smoothstep(.3, 2.2, dep)); float Tr = exp(-path*.46);
        float sp = pow(max(dot(reflect(v, normalize(vec3(n.x*.9, 1., n.y*.9))), uSun), 0.), 220.); 
        float edge = smoothstep(.0,.05,dep), al = 1. - (1. - F)*Tr; vec3 col = r*F + deep*(1. - F)*(1. - Tr); col += vec3(1.,.97,.9)*sp*.5; float line = smoothstep(.10,.02,dep)*smoothstep(.0,.015,dep)*(.35 + .65*smoothstep(.4,.7,texture2D(uNoise, w.xz/1.1 + uT*.02).g)); col = col*edge + vec3(.9,.95,.94)*line*.20; al = al*edge + line*.20*(1. - al*edge);
        gl_FragColor = vec4(col, clamp(al, 0., 1.)); }` }));
    this.me.renderOrder = 2; this.me.frustumCulled = false; scene.add(this.me);
  }
  size(w, h) { const k = this.lite ? .5 : .62, m = Math.min(1, (this.lite ? 720 : 1280) / (Math.max(w, h) * k)); this.rt.setSize(Math.max(8, Math.round(w * k * m)), Math.max(8, Math.round(h * k * m))); }
  render(scene, cam) { // 水面で折り返したカメラで、水より上だけを描く
    const c = this.cam, e = new T.Vector3().setFromMatrixPosition(cam.matrixWorld), f = new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), up = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    c.position.set(e.x, 2 * WATER - e.y, e.z); f.y *= -1; c.up.set(-up.x, up.y, -up.z); c.lookAt(c.position.clone().add(f)); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix.copy(cam.projectionMatrix);
    this.M.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const pl = new T.Plane(new T.Vector3(0, 1, 0), -(WATER - .03)).applyMatrix4(c.matrixWorldInverse), p = new T.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = c.projectionMatrix.elements, q = new T.Vector4((Math.sign(p.x) + P[8]) / P[0], (Math.sign(p.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); p.multiplyScalar(2 / p.dot(q)); P[2] = p.x; P[6] = p.y; P[10] = p.z + 1; P[14] = p.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    this.me.visible = false; const off = this.hide || []; for (const m of off) m.visible = false; const back = this.simplify?.(); /* 映り込みは粗い形で描く */ this.R.setRenderTarget(this.rt); this.R.clear(); this.R.render(scene, c); this.R.setRenderTarget(null); this.me.visible = true; for (const m of off) m.visible = true; back?.();
  }
}
