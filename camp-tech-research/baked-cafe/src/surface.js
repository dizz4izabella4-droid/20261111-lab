// Material factory. light: 'dyn' | 'proj' | 'lm' | 'lmdir'   refl: 'env' | 'box' | 'card' | 'none'
import * as THREE from 'three';
import { SKY, LIGHTMAP, PROJECTED, DYNAMIC, PROBE, CARDS, WET, BRDF } from './chunks.js';
const VS = /* glsl */`
in vec2 uv1; in vec3 color; out vec3 vW,vN,vC; out vec2 vU,vL;
void main(){ vW=position; vN=normal; vC=color; vU=uv; vL=uv1; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
const FS = /* glsl */`
precision highp float; precision highp sampler2DShadow;
in vec3 vW,vN,vC; in vec2 vU,vL; out vec4 O;
uniform float uExp; uniform int uOut; // 0 = tone mapped sRGB, 1 = linear, 2 = linear specular only
uniform vec3 uAlb,uLampRad,uSea; uniform float uRough,uDark; uniform sampler2D uC,uN; uniform vec2 uM; uniform float uTexN, uSV[10];
${SKY}${BRDF}
#if LIGHT==0
${DYNAMIC}
#elif LIGHT==1
${PROJECTED}
#endif
${LIGHTMAP}
#if REFL>0
${PROBE}
#endif
#if REFL==3
${CARDS}
#endif
${WET}
float gy(vec3 p){ return p.z<0.?(p.x>4.2?p.z*.06:0.):p.z<3.2?-.02*p.z:p.z<3.36?-.064:-.184+min(.04,(p.z-3.36)*.012); }
vec3 emit(vec3 c){ return uOut>0?c:toSRGB(tone(c*uExp)); }
void main(){
#ifdef LAMP
  O=vec4(uOut==2?vec3(0.):emit(uLampRad),1.); return;
#endif
  vec3 ng=normalize(vN); vec3 V=normalize(cameraPosition-vW);
#ifdef SEA
  { vec3 r=reflect(-V,normalize(ng+.05*vec3(sin(vW.x*3.+vW.z*5.),0.,sin(vW.z*4.-vW.x*2.)))); r.y=abs(r.y); O=vec4(uOut==2?vec3(0.):emit(mix(uSea,skyRad(r,2.),.35)),1.); return; }
#endif
#ifdef GLASS
  { vec3 r=reflect(-V,ng); float F=.04+.96*pow(1.-clamp(abs(dot(V,ng)),0.,1.),5.); vec3 c=vec3(0.);
  #if REFL>1
    c=probeBox(vW,r,.03);
  #elif REFL>0
    c=probeInf(r,.03);
  #endif
    O=vec4(uOut==2?vec3(0.):emit(c*F*1.6),F); return; }
#endif
  vec3 n=ng, a=vC; float rough=uRough, h=.5; vec3 n8=vec3(.5,.5,.5); float sv=0.;
#ifdef TEX
  vec2 tu=vU/uM; vec3 tc=texture(uC,tu).rgb;
  #ifdef GRAIN
    a*=uAlb*tc*2.;
  #else
    a*=tc*uDark;
  #endif
  #ifdef NMAP
  n8=texture(uN,tu).rgb; h=n8.z; vec2 px=dFdx(tu)*uTexN, py=dFdy(tu)*uTexN; float lod=clamp(.5*log2(max(min(dot(px,px),dot(py,py))*4.,1e-6)),0.,8.); int li=int(lod); sv=mix(uSV[li],uSV[li+1],lod-float(li));
  #endif
#else
  a*=uAlb;
#endif
  float pud=0.,wet=0.,fl=1.,F0=.04;
#ifdef GROUND
  vec2 ww=wetAt(vW); pud=smoothstep(0.,.10,ww.x-h); wet=max(ww.y,pud); fl=mix(1.,.5,wet)*(1.-pud*.97); rough=mix(mix(.8,.30,wet),.06,pud); F0=mix(.04,.025,wet); a*=mix(1.,.45,wet);
#endif
#ifdef NMAP
  { vec2 q=(n8.xy*2.-1.)*fl; vec3 dx=dFdx(vW),dy=dFdy(vW); vec2 ux=dFdx(vU),uy=dFdy(vU); vec3 p1=cross(dy,ng),p2=cross(ng,dx); vec3 T=p1*ux.x+p2*uy.x,B=p1*ux.y+p2*uy.y; float im=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20)); n=normalize(T*im*q.x+B*im*q.y+ng*sqrt(max(.01,1.-dot(q,q)))); }
#endif
#ifdef DOUBLE
  if(dot(ng,V)<0.) { ng=-ng; n=-n; }
#endif
  vec3 E;
#if LIGHT==0
  E=dynIrradiance(vW,n,INSIDE);
#elif LIGHT==1
  #ifdef PAGE1
    E=lmIrradiance(vL);
  #else
    E=projIrradiance(vW,n,gy(vW));
  #endif
#else
  E=lmIrradiance(vL);
  #if LIGHT==3 && defined(NMAP)
    E*=lmDirRatio(vL,n,ng);
  #endif
#endif
  vec3 col=a*E*.3183099, sp=vec3(0.);
#if REFL>0 && defined(SPEC)
  float al2=rough*rough; al2*=al2; al2=min(al2+2.*sv*fl*fl,1.); float al=sqrt(al2), rr=sqrt(al), nv=clamp(dot(n,V),.02,1.); vec2 ab=envAB(rr,nv);
  vec3 L=vec3(0.);
  #ifdef GROUND
    // lobe is long in the plane of incidence, narrow (x nv) sideways: a few tilted normals + mip blur sideways
    vec3 tp=V-n*dot(V,n); tp/=max(length(tp),1e-4); float W=0.;
    for(int i=0;i<TAPS;i++){ float k=TAPS>1?(float(i)/float(TAPS-1)*2.-1.):0.; float w=exp(-1.6*k*k); vec3 hn=normalize(n+tp*(k*al*KV)); vec3 r=reflect(-V,hn); if(dot(r,ng)<.005) r=normalize(r+ng*(.01-dot(r,ng))); float bl=al*max(KL*nv,KV*1.1/float(TAPS));
      vec3 c;
      #if REFL==3
        vec4 q=cards(vW,r,bl); c=q.rgb; if(q.a<.995) c+=(1.-q.a)*FALLB;
      #elif REFL==2
        c=probeBox(vW,r,bl);
      #else
        c=probeInf(r,bl);
      #endif
      L+=c*w; W+=w; } L/=W; sp=L*(F0*ab.x+ab.y);
  #else
    vec3 r=reflect(-V,n);
    #if REFL>1
      L=probeBox(vW,r,al);
    #else
      L=probeInf(r,al);
    #endif
    sp=L*(F0*ab.x+ab.y);
    #if LIGHT>1
      sp*=clamp(dot(E,vec3(.33))/(uSkyK*1.6),0.,1.); // baked light doubles as reflection occlusion
    #endif
  #endif
#endif
  O=vec4(uOut==2?sp:emit(col+sp),1.);
}`;
const LV = { dyn:0, proj:1, lm:2, lmdir:3 }, RV = { none:0, env:1, box:2, card:3 };
export function makeSurface(look, page, U, tex, o) {
  const d = { LIGHT:LV[o.light], REFL:RV[o.refl], TAPS:o.taps||3, NCARD:o.ncard||7, INSIDE:page===1?'1.':'0.', KV:(o.kv||1.3).toFixed(3), KL:(o.kl||2).toFixed(3), FALLB:o.skyOnly?'skyRad(r,2.)':'cardMiss(vW,r,bl)' };
  const t = look.tex && tex[look.tex], u = { ...U.common, ...(page===1?U.page1:U.page0) };
  u.uAlb = { value:new THREE.Color(...(look.alb||[1,1,1])) }; u.uRough = { value:look.rough??.8 }; u.uDark = { value:look.dark??1 };
  if (t) { d.TEX=1; if (look.tex==='grain') d.GRAIN=1; u.uC={value:t.c}; u.uN={value:t.n}; u.uM={value:new THREE.Vector2(...t.metres)}; u.uTexN={value:t.w}; u.uSV={value:t.sv}; if (!(o.lite && !look.ground) && look.tex!=='grain') d.NMAP=1; }
  if (look.ground) { d.GROUND=1; d.SPEC=1; } if (page===0 && !look.ground && (look.rough??1)<.6) d.SPEC=1; if (page===1) d.PAGE1=1;
  if (look.lamp) d.LAMP=1; if (look.sea) d.SEA=1; if (look.glass) d.GLASS=1;
  if (look===undefined) throw 0; const leaf = look.alb && look.alb[1]>look.alb[0]*1.4 && look.alb[2]<look.alb[1]*.5; if (leaf) d.DOUBLE=1;
  return new THREE.ShaderMaterial({ glslVersion:THREE.GLSL3, vertexShader:VS, fragmentShader:FS, uniforms:u, defines:d, side:leaf?THREE.DoubleSide:THREE.FrontSide, transparent:!!look.glass, depthWrite:!look.glass, ...(look.glass?{ blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor }:{}) });
}
