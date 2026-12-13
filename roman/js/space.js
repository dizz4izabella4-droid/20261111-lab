import * as THREE from 'three';
import { GLSL_NOISE, rng } from './util.js';
import { glowTexture } from './textures.js';

// Background universe, rendered first in its own scene (units: km).
// Earth radius 6371, we orbit 400 km above. The playfield (meters) is mapped in with scale 0.001.
export const SUN_DIR = new THREE.Vector3(0.5, 0.15, 0.85).normalize();

const EQUI = /* glsl */`
vec2 equi(vec3 p){ return vec2(atan(p.x,p.z)/6.2831853+0.5, asin(clamp(p.y,-1.0,1.0))/3.14159265+0.5); }
vec4 sampleEq(sampler2D t, vec3 p){
  vec2 uv=equi(p); vec2 uv2=vec2(fract(uv.x+0.5)-0.5, uv.y);
  vec2 dx=dFdx(uv), dy=dFdy(uv), dx2=dFdx(uv2), dy2=dFdy(uv2);
  if(abs(dx2.x)+abs(dy2.x) < abs(dx.x)+abs(dy.x)){ dx=dx2; dy=dy2; }
  return textureGrad(t, uv, dx, dy);
}
vec3 rotY(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(c*p.x+s*p.z, p.y, -s*p.x+c*p.z); }
`;

function bakeEarth(renderer, W = 4096) {
  const H = W / 2;   // [2026-12-09] 画質「低」では 2048×1024（js/quality.js）
  const mk = () => new THREE.WebGLRenderTarget(W, H, {
    generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, depthBuffer: false });
  const rtA = mk(), rtB = mk();
  rtA.texture.anisotropy = rtB.texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const mat = new THREE.ShaderMaterial({
    uniforms: { mode: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: GLSL_NOISE + /* glsl */`
      uniform int mode; varying vec2 vUv;
      void main(){
        float lon=(vUv.x-0.5)*6.2831853, lat=(vUv.y-0.5)*3.14159265;
        vec3 p=vec3(cos(lat)*sin(lon), sin(lat), cos(lat)*cos(lon));
        vec3 q=p*1.7;
        vec3 w=vec3(fbm(q+vec3(3.1),4), fbm(q+vec3(7.7,1.1,2.0),4), fbm(q+vec3(1.3,5.5,8.0),4));
        float h=fbm(q+w*0.7, 10);
        float land=smoothstep(0.035,0.06,h);
        float alat=abs(p.y);
        if(mode==0){
          float dry=fbm(p*2.6+vec3(5.0),6)*0.5+0.5;
          float band=1.0-abs(alat-0.32)*3.0;
          vec3 green=vec3(0.05,0.10,0.03), forest=vec3(0.025,0.06,0.02), desert=vec3(0.42,0.30,0.16), tundra=vec3(0.20,0.18,0.14);
          vec3 lc=mix(green, forest, smoothstep(0.4,0.6,fbm(p*9.0,5)*0.5+0.5));
          lc=mix(lc, desert, smoothstep(0.5,0.68, dry+band*0.15));
          lc=mix(lc, tundra, smoothstep(0.55,0.75,alat));
          lc=mix(lc, vec3(0.15,0.13,0.11), smoothstep(0.22,0.4,h));
          lc*=0.8+0.4*(fbm(p*40.0,4)*0.5+0.5);
          gl_FragColor=vec4(pow(lc, vec3(1.0/2.2)), clamp(h*0.5+0.5,0.0,1.0));
        } else {
          vec3 cp=p*2.6;
          vec3 cw=vec3(fbm(cp*0.6,3), fbm(cp*0.6+vec3(4.0),3), 0.0);
          float c=fbm(cp+cw*1.2, 9);
          c+=0.16*sin(p.y*18.0+fbm(p*3.0,3)*4.0);
          c=max(c, (fbm(p*14.0,5)-0.1)*0.6);
          float city=smoothstep(0.62,0.9, snoise(p*140.0)*0.5+0.5)*smoothstep(0.35,0.8, fbm(p*16.0,3)*0.5+0.5);
          city=max(city, smoothstep(0.82,0.95, snoise(p*420.0)*0.5+0.5)*0.6*smoothstep(0.3,0.7,fbm(p*20.0,3)*0.5+0.5));
          city*=land*(1.0-smoothstep(0.7,0.8,alat));
          float ice=smoothstep(0.8,0.86, alat+fbm(p*7.0,4)*0.06);
          gl_FragColor=vec4(clamp(c*0.5+0.5,0.0,1.0), city, ice, 1.0);
        }
      }`,
    depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  const sc = new THREE.Scene(); sc.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const prev = renderer.getRenderTarget();
  mat.uniforms.mode.value = 0; renderer.setRenderTarget(rtA); renderer.render(sc, cam);
  mat.uniforms.mode.value = 1; renderer.setRenderTarget(rtB); renderer.render(sc, cam);
  renderer.setRenderTarget(prev);
  mat.dispose(); quad.geometry.dispose();
  return { tA: rtA.texture, tB: rtB.texture };
}

export function createSpace(renderer, opts = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(72, 1, 1, 400000);
  const R = 6371, ALT = 400;
  const earthCenter = new THREE.Vector3(0, -(R + ALT), 0);
  const poleAxis = new THREE.Vector3(0, 0.788, -0.616).normalize();
  const sunDir = SUN_DIR.clone();
  const { tA, tB } = bakeEarth(renderer, opts.earth);

  // ---------- Earth
  const earthMat = new THREE.ShaderMaterial({
    uniforms: { tA: { value: tA }, tB: { value: tB }, sunDir: { value: sunDir }, sunObj: { value: new THREE.Vector3() }, spin: { value: 0 }, cloudShift: { value: 0 },
      // [2026-12-10] 実写の地球（Gemini 指示書18）。画像が3枚そろって読めたら useTex を 1 にして切り替える（それまでは従来の手続き模様）
      useTex: { value: 0 }, eDay: { value: null }, eCloud: { value: null }, eNight: { value: null } },
    vertexShader: /* glsl */`
      varying vec3 vObjN; varying vec3 vWN; varying vec3 vWP;
      void main(){ vObjN=normalize(position); vec4 wp=modelMatrix*vec4(position,1.0); vWP=wp.xyz;
        vWN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: GLSL_NOISE + EQUI + /* glsl */`
      uniform sampler2D tA, tB, eDay, eCloud, eNight; uniform vec3 sunDir, sunObj; uniform float spin, cloudShift, useTex;
      varying vec3 vObjN; varying vec3 vWN; varying vec3 vWP;
      float detail(vec3 p){ return snoise(p*170.0)*0.5+snoise(p*430.0)*0.3+snoise(p*1150.0)*0.2; }
      void main(){
        vec3 o=normalize(vObjN);
        vec3 p=rotY(o, spin), pc=rotY(o, spin+cloudShift);
        vec3 N=normalize(vWN), V=normalize(cameraPosition-vWP);
        float NdL=dot(N,sunDir);
        float dist=length(cameraPosition-vWP);
        float dk=1.0-smoothstep(500.0,2600.0,dist);
        vec4 A=sampleEq(tA,p); vec3 landCol=pow(A.rgb, vec3(2.2)); float h=A.a*2.0-1.0;
        vec4 B=sampleEq(tB,p);
        float dl=dk>0.001 ? detail(p)*dk : 0.0;
        h+=dl*0.035;
        float land=smoothstep(0.035,0.055,h);
        float depth=smoothstep(0.05,-0.35,h);
        vec3 ocean=mix(vec3(0.02,0.12,0.2), vec3(0.002,0.018,0.06), depth);
        ocean=mix(ocean, vec3(0.03,0.2,0.24), smoothstep(0.0,0.035,h)*0.7);
        landCol*=1.0+dl*0.5;
        vec3 alb=mix(ocean, landCol, land);
        alb=mix(alb, vec3(0.75,0.8,0.86), B.b);
        float landT=land, iceT=B.b, cityT=B.g;
        if(useTex>0.5){
          vec3 dc=pow(sampleEq(eDay,p).rgb, vec3(2.2));
          alb=dc*(1.0+dl*0.35);          // 近くでは細かいノイズで少しだけ精細に
          landT=smoothstep(-0.01,0.05, dc.r-dc.b*0.85); iceT=0.0;
          cityT=dot(sampleEq(eNight,p).rgb, vec3(0.45,0.4,0.15));
        }
        // clouds: baked large scale field + real-time detail for crisp edges
        float cf=useTex>0.5 ? sampleEq(eCloud,pc).r*1.5-0.55 : sampleEq(tB,pc).r*2.0-1.0;
        float dc=dk>0.001 ? detail(pc*1.3+vec3(7.0))*dk : 0.0;
        float clouds=smoothstep(0.08,0.42, cf+dc*0.16);
        clouds*=0.85+0.15*dc;
        float day=smoothstep(-0.10,0.22,NdL);
        float diff=max(NdL,0.0);
        vec3 col=alb*(diff*1.8+0.003);
        vec3 H=normalize(sunDir+V);
        float nh=max(dot(N,H),0.0);
        float glint=pow(nh,260.0)*5.0+pow(nh,28.0)*0.18;
        col+=vec3(1.0,0.88,0.7)*glint*(1.0-landT)*(1.0-iceT)*(1.0-clouds)*step(0.0,NdL);
        float term=smoothstep(0.3,0.0,NdL)*smoothstep(-0.12,0.04,NdL);
        vec3 cloudCol=vec3(0.96,0.97,1.0)*(diff*1.55+0.002);
        cloudCol*=mix(vec3(1.0), vec3(1.0,0.48,0.22), term);
        vec3 pcs=rotY(normalize(o+sunObj*0.004), spin+cloudShift);
        float cs=smoothstep(0.08,0.42, useTex>0.5 ? sampleEq(eCloud,pcs).r*1.5-0.55 : sampleEq(tB,pcs).r*2.0-1.0);
        col*=1.0-cs*0.45*day;
        col=mix(col, cloudCol, clouds);
        float city=cityT*(1.0-day)*(1.0-clouds*0.85)*(useTex>0.5 ? 2.2 : land);
        col+=vec3(1.0,0.62,0.28)*city*1.6;
        float fres=pow(1.0-max(dot(N,V),0.0), 5.0);
        col=mix(col, vec3(0.3,0.55,1.0)*day*0.6, fres*0.35);
        gl_FragColor=vec4(col,1.0);
      }`,
  });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(R, 384, 192), earthMat);
  earth.position.copy(earthCenter);
  earth.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), poleAxis);
  scene.add(earth);
  earthMat.uniforms.sunObj.value.copy(sunDir).applyQuaternion(earth.quaternion.clone().invert());

  // ---------- atmosphere shells
  const RA = R + 120;
  const atmMat = new THREE.ShaderMaterial({
    uniforms: { sunDir: { value: sunDir }, center: { value: earthCenter }, R: { value: R }, RA: { value: RA }, reentry: { value: 0 } }, // [EMBER G7]
    vertexShader: `varying vec3 vWP; void main(){ vec4 wp=modelMatrix*vec4(position,1.0); vWP=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: /* glsl */`uniform vec3 sunDir, center; uniform float R, RA, reentry; varying vec3 vWP; // [EMBER G7]
      void main(){
        vec3 ro=cameraPosition-center, rd=normalize(vWP-cameraPosition);
        float b=dot(ro,rd), c=dot(ro,ro)-RA*RA, hh=b*b-c;
        if(hh<=0.0) discard;
        float sq=sqrt(hh); float t0=max(-b-sq,0.0), t1=-b+sq;
        float c2=dot(ro,ro)-R*R, h2=b*b-c2; bool hitE=false;
        if(h2>0.0){ float te=-b-sqrt(h2); if(te>0.0){ t1=min(t1,te); hitE=true; } }
        float L=max(t1-t0,0.0);
        // closest approach altitude -> density
        float tm=clamp(-b,t0,t1); vec3 pm=ro+rd*tm; float alt=length(pm)-R;
        float dens=exp(-max(alt,0.0)/28.0);
        float od=L*dens/260.0;
        if(hitE) od=L/(RA-R)*0.04;
        float sc=1.0-exp(-od);
        vec3 n=normalize(pm); float s=dot(n,sunDir);
        float lit=hitE ? smoothstep(-0.04,0.3,s) : smoothstep(-0.28,0.2,s);
        vec3 col=mix(vec3(1.0,0.35,0.1), vec3(0.22,0.48,1.0), hitE ? smoothstep(-0.08,0.12,s) : smoothstep(-0.12,0.3,s));
        col=mix(col, vec3(0.75,0.85,1.0), pow(sc,4.0)*0.4);
        // [EMBER G7] 大気圏突入中は大気縁を赤橙〜白熱側へ寄せて強調
        col=mix(col, vec3(1.25,0.42,0.10), reentry*0.65);
        float boost=1.5 + reentry*1.35;
        gl_FragColor=vec4(col*sc*max(lit, reentry*0.45)*boost,1.0);
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  });
  const atm = new THREE.Mesh(new THREE.SphereGeometry(RA, 512, 256), atmMat);
  atm.position.copy(earthCenter); scene.add(atm);

  // ---------- aurora (sun-fixed oval around the pole)
  const auroraLat = 23 * Math.PI / 180;
  const aR = R * Math.sin(auroraLat), aH = 320;
  const aGeo = new THREE.CylinderGeometry(aR, aR, aH, 720, 1, true);
  const auroraMat = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, sunDir: { value: sunDir }, center: { value: earthCenter } },
    vertexShader: /* glsl */`
      uniform float time; varying vec2 vUv; varying vec3 vWP;
      void main(){ vUv=uv; vec3 p=position;
        float a=uv.x*6.2831853;
        float wob=sin(a*7.0+time*0.07)*90.0+sin(a*19.0-time*0.11)*35.0+sin(a*53.0+time*0.3)*10.0;
        p.xz*=1.0+wob/${aR.toFixed(1)};
        vec4 wp=modelMatrix*vec4(p,1.0); vWP=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: GLSL_NOISE + /* glsl */`
      uniform float time; uniform vec3 sunDir, center; varying vec2 vUv; varying vec3 vWP;
      void main(){
        float y=vUv.y, a=vUv.x;
        float rays=0.55+0.45*snoise(vec3(a*900.0, y*1.5, time*0.25));
        rays*=0.6+0.4*snoise(vec3(a*260.0, 0.0, time*0.08));
        float pch=smoothstep(-0.25,0.6, snoise(vec3(a*22.0, 0.0, time*0.02)));
        float base=smoothstep(0.0,0.06,y)*pow(clamp(1.0-y,0.0,1.0),1.6);
        float edge=smoothstep(0.0,0.03,y)*(1.0-smoothstep(0.03,0.12,y));
        vec3 green=vec3(0.15,1.0,0.45), red=vec3(0.85,0.15,0.55);
        vec3 c=mix(green, red, smoothstep(0.35,0.95,y));
        c+=vec3(0.6,1.0,0.8)*edge*0.8;
        float night=1.0-smoothstep(-0.25,0.15, dot(normalize(vWP-center), sunDir));
        float I=base*rays*pch*night*1.6;
        gl_FragColor=vec4(c*I,1.0);
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const aurora = new THREE.Mesh(aGeo, auroraMat);
  aurora.quaternion.copy(earth.quaternion);
  aurora.position.copy(earthCenter).addScaledVector(poleAxis, R * Math.cos(auroraLat) + 100 + aH / 2);
  scene.add(aurora);

  // ---------- milky way + stars
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300000, 64, 32), new THREE.ShaderMaterial({
    uniforms: { useTex: { value: 0 }, tMW: { value: null }, tNW: { value: null }, tNC: { value: null } },
    vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position=p.xyww; }`,
    fragmentShader: GLSL_NOISE + EQUI + /* glsl */`varying vec3 vD; uniform float useTex; uniform sampler2D tMW, tNW, tNC;
      void main(){ vec3 d=normalize(vD);
        vec3 bn=normalize(vec3(0.3,0.85,0.42));
        float b=dot(d,bn);
        float band=exp(-pow(b/0.16,2.0));
        float n=fbm(d*3.0,6)*0.5+0.5;
        float dust=smoothstep(0.45,0.8,fbm(d*6.0+vec3(3.0),5)*0.5+0.5);
        vec3 c=vec3(0.55,0.6,0.8)*band*n*0.028*(1.0-dust*0.8);
        c+=vec3(0.9,0.6,0.4)*band*exp(-pow(b/0.05,2.0))*n*0.025;
        c+=vec3(0.25,0.12,0.4)*smoothstep(0.55,0.9,fbm(d*1.5+vec3(9.0),4)*0.5+0.5)*0.03;
        if(useTex>0.5){   // 実写の天の川と星雲（Gemini 指示書18）に差し替え。星の点（下の Points）は残す
          c=pow(sampleEq(tMW,d).rgb, vec3(2.2))*0.55 + pow(sampleEq(tNW,d).rgb, vec3(2.2))*0.6 + pow(sampleEq(tNC,d).rgb, vec3(2.2))*0.6;
        }
        gl_FragColor=vec4(c,1.0); }`,
    side: THREE.BackSide, depthWrite: false,
  }));
  sky.renderOrder = -10; scene.add(sky);

  const NS = Math.round(14000 * (opts.stars || 1)), r = rng(77);   // [2026-12-11] 画質「最軽量」は星を減らす
  const sp = new Float32Array(NS * 3), ss = new Float32Array(NS), sc = new Float32Array(NS * 3);
  const bn = new THREE.Vector3(0.3, 0.85, 0.42).normalize();
  for (let i = 0; i < NS; i++) {
    let v = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1);
    if (v.lengthSq() > 1 || v.lengthSq() < 0.01) { i--; continue; }
    v.normalize();
    if (r() < 0.35) { v.addScaledVector(bn, -v.dot(bn) * (0.85 + r() * 0.15)).normalize(); }
    v.multiplyScalar(250000); sp.set([v.x, v.y, v.z], i * 3);
    const m = Math.pow(r(), 6);
    ss[i] = 0.9 + m * 3.2;
    const t = r();
    const c = t < 0.2 ? [1.0, 0.75, 0.55] : t < 0.75 ? [1, 0.97, 0.92] : [0.7, 0.82, 1.0];
    const br = 0.1 + m * 2.4;
    sc.set([c[0] * br, c[1] * br, c[2] * br], i * 3);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sg.setAttribute('size', new THREE.BufferAttribute(ss, 1));
  sg.setAttribute('scol', new THREE.BufferAttribute(sc, 3));
  const starMat = new THREE.ShaderMaterial({
    uniforms: { pr: { value: renderer.getPixelRatio() } },
    vertexShader: `attribute float size; attribute vec3 scol; uniform float pr; varying vec3 vC;
      void main(){ vC=scol; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position=p.xyww; gl_PointSize=size*pr; }`,
    fragmentShader: `varying vec3 vC; void main(){ float d=length(gl_PointCoord-0.5); float a=smoothstep(0.5,0.0,d); gl_FragColor=vec4(vC*a*a,1.0); }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  });
  const stars = new THREE.Points(sg, starMat); stars.renderOrder = -9; stars.frustumCulled = false;
  scene.add(stars);

  // ---------- moon
  const moonDir = new THREE.Vector3(-0.45, 0.32, -0.83).normalize();
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1500, 96, 48), new THREE.ShaderMaterial({
    uniforms: { sunDir: { value: sunDir }, tMoon: { value: null }, useTex: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vO; void main(){ vO=normalize(position); vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: GLSL_NOISE + EQUI + `uniform vec3 sunDir; uniform float useTex; uniform sampler2D tMoon; varying vec3 vN; varying vec3 vO;
      void main(){ float m=fbm(vO*2.5,4); float cr=fbm(vO*14.0,4);
        vec3 c=vec3(0.55,0.54,0.52)*(0.75+0.25*cr)*(1.0-smoothstep(0.0,0.35,m)*0.45);
        if(useTex>0.5) c=pow(sampleEq(tMoon,normalize(vO)).rgb, vec3(2.2))*1.9;
        float l=max(dot(normalize(vN),sunDir),0.0);
        gl_FragColor=vec4(c*l*1.4,1.0); }`,
  }));
  moon.position.copy(moonDir).multiplyScalar(120000); scene.add(moon);

  // ---------- sun
  const glow = glowTexture(256, [[0, 'rgba(255,255,255,1)'], [0.08, 'rgba(255,250,235,0.85)'], [0.25, 'rgba(255,220,170,0.18)'], [1, 'rgba(255,200,150,0)']]);
  const sunCore = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(14, 12.5, 10.5), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  sunCore.scale.setScalar(5200); sunCore.position.copy(sunDir).multiplyScalar(200000);
  const sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(1.1, 0.95, 0.8), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  sunHalo.scale.setScalar(52000); sunHalo.position.copy(sunCore.position);
  scene.add(sunHalo, sunCore);
  // [2026-12-10] 太陽の光の実写画像（Gemini 指示書20、真円・端は黒）。読めたら芯の光だけ差し替える
  new THREE.TextureLoader().load('textures/tex_sun_glare.webp', (tx) => { tx.colorSpace = THREE.SRGBColorSpace; sunCore.material.map = tx; sunCore.material.color.setRGB(9, 8.4, 7.6); sunCore.material.needsUpdate = true; });

  // ---------- 遠くの星の円盤画像（Gemini 指示書21）。黒い地の真円の絵を、板（スプライト）にして空に浮かべる（球に貼らないので伸びない）
  // 黒に近い所は透明にして星空の上に重ねる（明るさから不透明度を作る）。読めなければ何も出さない（既存表示のまま）
  const discs = [];
  const addDisc = (file, dir, angDeg, frac, opt = {}) => {
    if ((opts.discSkip || []).some(p => file.startsWith(p))) return;   // [2026-12-13] 軽い段階：遠景の飾りを読まない
    const dist = 200000, size = 2 * dist * Math.tan(angDeg * Math.PI / 360) / frac;
    const place = (tx) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, color: new THREE.Color(opt.gain || 1, opt.gain || 1, opt.gain || 1), transparent: true, depthWrite: false, blending: opt.add ? THREE.AdditiveBlending : THREE.NormalBlending, rotation: opt.rot || 0 }));
      sp.scale.setScalar(size); sp.position.copy(new THREE.Vector3(...dir).normalize()).multiplyScalar(dist); sp.renderOrder = -8; scene.add(sp); discs.push(sp); if (opt.onPlace) opt.onPlace();
    };
    if (opt.add) { new THREE.TextureLoader().load(`textures/${file}.webp`, (tx) => { tx.colorSpace = THREE.SRGBColorSpace; place(tx); }); return; }
    const img = new Image();
    img.onload = () => {
      // [2026-12-13] 軽い段階：長い辺を opts.discMax(px) 以下にしてから透明度を作る（元の大きさの作業用の画像を作らない）
      const k = opts.discMax ? Math.min(1, opts.discMax / Math.max(img.width, img.height)) : 1;
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
      const d = g.getImageData(0, 0, c.width, c.height), q = d.data;
      for (let i = 0; i < q.length; i += 4) q[i + 3] = Math.min(255, Math.max(q[i], q[i + 1], q[i + 2]) * 10);
      g.putImageData(d, 0, 0);
      const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.anisotropy = renderer.capabilities.getMaxAnisotropy();
      place(tx);
    };
    img.src = `textures/${file}.webp`;
  };
  // 星の大きさは画像の幅に対する割合（frac）。方向・見かけの大きさ（度）は空のバランスで決めた（太陽・月から離す）
  addDisc('tex_planet_gas', [0.55, 0.30, -0.78], 4.5, 0.80);
  addDisc('tex_planet_ice', [-0.85, 0.25, 0.46], 2.0, 0.74);
  addDisc('tex_planet_mars', [0.15, 0.62, 0.77], 1.3, 0.80);
  addDisc('tex_planet_lava', [-0.95, 0.12, -0.30], 1.0, 0.79);
  // 指示書32：遠景の天体8点（黒背景の円盤。画像の光は左上から）。太陽・月・既存の星から離して置く
  addDisc('disc_ringed_giant', [0.05, 0.55, -0.83], 3.0, 0.76);
  addDisc('disc_banded_orange', [0.966, 0.051, 0.254], 1.6, 0.76);
  addDisc('disc_cloud_blue', [-0.449, 0.1, 0.888], 1.2, 0.76);
  addDisc('disc_cratered_brown', [0.2, 0.12, -0.972], 1.0, 0.76);
  addDisc('disc_night_city', [-0.249, 0.798, 0.549], 1.8, 0.76);
  addDisc('disc_crescent_haze', [0.855, -0.252, -0.453], 2.2, 0.76);
  addDisc('disc_ice_moon', [0.844, 0.298, 0.447], 0.9, 0.76);
  addDisc('disc_red_dwarf', [-0.71, 0.608, -0.355], 0.8, 0.76);
  // 指示書33：遠景の銀河4・星雲4（黒地・四辺は真っ黒。加算で薄く重ねる）。frac は画像の幅に対する天体の広がり
  addDisc('neb_spiral_face', [-0.35, 0.549, -0.759], 6.0, 0.75, { add: true, gain: 0.9 });
  addDisc('neb_spiral_edge', [0.451, 0.702, 0.551], 7.0, 0.75, { add: true, gain: 0.9 });
  addDisc('neb_barred_spiral', [-0.798, 0.549, 0.249], 5.0, 0.72, { add: true, gain: 0.9 });
  addDisc('neb_elliptical', [0.0, 0.25, 0.97], 4.0, 0.70, { add: true, gain: 0.9 });
  addDisc('neb_emission_red', [0.35, 0.80, -0.50], 11.0, 0.65, { add: true, gain: 0.9 });
  addDisc('neb_reflection_blue', [-0.251, 0.902, -0.351], 9.0, 0.65, { add: true, gain: 0.9 });
  addDisc('neb_planetary_ring', [-0.619, 0.1, -0.779], 3.0, 0.584, { add: true, gain: 0.9 });
  addDisc('neb_dust_dark', [0.983, 0.151, -0.1], 12.0, 0.65, { add: true, gain: 0.9 });
  // 指示書34：遠景の小天体12点（岩10・氷2。黒地の画像で、外側は透明になる）。大きさは長い方向の見かけの角度
  addDisc('sb_rock_potato', [-0.160, 0.024, -0.987], 0.5, 0.72);
  addDisc('sb_rock_elongated', [-0.461, 0.481, 0.746], 0.7, 0.72);
  addDisc('sb_rock_peanut', [0.637, 0.739, 0.219], 0.6, 0.72);
  addDisc('sb_rock_angular', [0.332, 0.931, -0.154], 0.4, 0.72);
  addDisc('sb_rock_cratered', [-0.774, 0.334, -0.538], 0.8, 0.72);
  addDisc('sb_rock_rust', [0.818, -0.217, 0.533], 0.5, 0.72);
  addDisc('sb_metal_ore', [0.843, 0.536, 0.048], 0.6, 0.72);
  addDisc('sb_rock_split', [0.781, 0.193, -0.594], 0.7, 0.72);
  addDisc('sb_ice_chunk', [0.355, -0.236, -0.904], 0.5, 0.72);
  addDisc('sb_ice_dirty', [-0.726, -0.053, 0.686], 0.6, 0.72);
  addDisc('sb_rock_pitted', [-0.518, 0.834, -0.188], 0.4, 0.72);
  addDisc('sb_rock_banded', [-0.979, 0.167, 0.114], 0.9, 0.72);
  // 指示書37：遠景の架空の施設11点（黒地の画像。外側は透明になる。st_dish は条件外のため保留）
  addDisc('st_array', [-0.085, 0.693, 0.716], 0.9, 0.72);
  addDisc('st_asteroid_base', [0.474, 0.066, -0.878], 0.7, 0.72);
  addDisc('st_beacon', [-0.589, 0.706, 0.394], 0.5, 0.72);
  addDisc('st_cylinder', [0.383, 0.465, 0.798], 1.0, 0.72);
  addDisc('st_derelict', [0.048, 0.966, 0.253], 0.6, 0.72);
  addDisc('st_lattice', [-0.685, 0.334, 0.647], 0.5, 0.72);
  addDisc('st_module_chain', [0.297, 0.526, -0.797], 0.8, 0.72);
  addDisc('st_ring', [0.912, 0.375, -0.164], 1.1, 0.72);
  addDisc('st_solar', [0.088, 0.853, -0.515], 0.9, 0.72);
  addDisc('st_spindle', [-0.823, 0.556, -0.118], 0.7, 0.72);
  addDisc('st_tank_farm', [0.586, 0.589, -0.557], 0.6, 0.72);
  // 指示書38：遠景の天体12点（黒地の円盤。外側は透明になる）
  addDisc('disc2_dark_basalt', [-0.687, 0.723, 0.070], 1.2, 0.76);
  addDisc('disc2_desert_rust', [-0.089, 0.431, 0.898], 1.0, 0.76);
  addDisc('disc2_frozen_ocean', [0.820, 0.086, 0.566], 2.2, 0.76);
  addDisc('disc2_green_world', [-0.903, 0.379, -0.203], 1.4, 0.76);
  addDisc('disc2_ocean', [-0.140, 0.691, -0.709], 1.1, 0.76);
  addDisc('disc2_pocked_grey', [0.596, 0.340, 0.727], 1.8, 0.76);
  addDisc('disc2_purple_gas', [-0.165, 0.954, 0.250], 1.5, 0.76);
  addDisc('disc2_storm_giant', [0.731, 0.586, 0.349], 0.9, 0.76);
  addDisc('disc2_sulfur_moon', [0.694, 0.409, -0.593], 1.0, 0.76);
  addDisc('disc2_teal_ice_giant', [0.266, 0.960, 0.089], 2.6, 0.76);
  addDisc('disc2_twilight', [0.641, 0.766, -0.049], 1.3, 0.76);
  addDisc('disc2_white_cloud', [0.301, 0.302, -0.905], 1.6, 0.76);
  addDisc('tex_comet', [0.78, 0.50, -0.37], 14, 1.0, { add: true, gain: 2.2 });
  // 月：太陽が背後にあるので満月に近い向き（画像の光は左上から）。画像が読めたら手続きの球は隠す
  addDisc('tex_planet_moon', moonDir.toArray(), 1.43, 0.713, { onPlace: () => { moon.visible = false; } });

  // ---------- 実写の背景画像（Gemini 指示書18）。読めた分から差し替える。地球は3枚そろったら
  const ld = new THREE.TextureLoader();
  const eq = (file, done) => ld.load(`textures/${file}.webp`, (tx) => {
    tx.colorSpace = THREE.NoColorSpace; tx.wrapS = THREE.RepeatWrapping; tx.wrapT = THREE.ClampToEdgeWrapping;
    tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.anisotropy = renderer.capabilities.getMaxAnisotropy(); done(tx); });   // 色空間は変換しない（シェーダー内で pow(2.2) する）
  // [2026-12-10] 地球・月の実写（指示書18）は画像が横長（16:9）で球に貼ると引き伸ばされるため、既存の手続き表示に戻した（読み込まない）。シェーダーの useTex 分岐は残してある（画像が正しい縦横比で来たら再び読み込む）
  { const u = sky.material.uniforms, e = {}; const tryS = () => { if (e.a && e.b && e.c) { u.tMW.value = e.a; u.tNW.value = e.b; u.tNC.value = e.c; u.useTex.value = 1; } };
    eq('tex_milkyway', (tx) => { e.a = tx; tryS(); }); eq('tex_nebula_warm', (tx) => { e.b = tx; tryS(); }); eq('tex_nebula_cool', (tx) => { e.c = tx; tryS(); }); }

  let t = 0;
  const tmpV = new THREE.Vector3();
  return {
    scene, camera, sunDir, earthCenter, R, ALT, earth, discs,
    setReentry(v) { atmMat.uniforms.reentry.value = Math.max(0, Math.min(1, v || 0)); }, // [EMBER G7]
    update(dt, mainCam) {
      t += dt;
      earthMat.uniforms.spin.value = t * 0.0009;
      earthMat.uniforms.cloudShift.value = t * 0.00025;
      auroraMat.uniforms.time.value = t;
      camera.quaternion.copy(mainCam.quaternion);
      camera.fov = mainCam.fov; camera.aspect = mainCam.aspect; camera.updateProjectionMatrix();
      camera.position.copy(mainCam.position).multiplyScalar(0.001);
    },
    setPixelRatio(pr) { starMat.uniforms.pr.value = pr; },
    /** is the sun hidden behind the Earth from the current bg camera? */
    sunBehindEarth() {
      const o = camera.position, L = earthCenter.clone().sub(o);
      const tca = L.dot(sunDir); if (tca < 0) return false;
      const d2 = L.lengthSq() - tca * tca; return d2 < (R + 40) * (R + 40);
    },
  };
}
