// GLSL blocks. Each block is usable alone; see README "部品".
export const SKY = /* glsl */`
uniform sampler2D uSky; uniform float uSkyK;
vec3 skyRad(vec3 d, float lod){ d.y=max(d.y,0.); float u=atan(d.z,d.x)*.15915494; vec3 c=textureLod(uSky,vec2(u,asin(clamp(d.y,0.,1.))*.63661977*.996+.002),lod).rgb; return c*c*2.*uSkyK; }`;

// ---- 1. baked light: 8-bit sqrt-encoded irradiance + optional dominant direction ----
export const LIGHTMAP = /* glsl */`
uniform sampler2D uLM, uDirM; uniform float uLMRange;
vec3 lmIrradiance(vec2 uv1){ vec3 c=texture(uLM,uv1).rgb; return c*c*uLMRange; }
// keeps E for the geometric normal exact, bends it for the normal-mapped one
float lmDirRatio(vec2 uv1, vec3 n, vec3 ng){ vec3 m=texture(uDirM,uv1).rgb*2.-1.; return clamp(dot(n,m)/max(dot(ng,m),.2),0.,2.5); }`;

// ---- 2. light-weight: planar projected irradiance (ground xz + facade xy). No second UV needed ----
export const PROJECTED = /* glsl */`
uniform sampler2D uPG, uPF; uniform vec4 uPGr, uPFr; uniform float uPFz, uPRange;
vec3 hemi(vec3 n){ return mix(vec3(.20,.19,.18),vec3(.80,.88,1.0),n.y*.5+.5)*uSkyK*1.55; }
vec3 projIrradiance(vec3 p, vec3 n, float gy){
  vec2 g=(p.xz-uPGr.xz)/(uPGr.yw-uPGr.xz), f=(p.xy-uPFr.xz)/(uPFr.yw-uPFr.xz);
  vec3 G=texture(uPG,clamp(g,.004,.996)).rgb; G*=G*uPRange; vec3 F=texture(uPF,clamp(f,.004,.996)).rgb; F*=F*uPRange;
  vec2 o=max(abs(g-.5)-.5,0.); float ig=1.-smoothstep(0.,.12,max(o.x,o.y)); float h=p.y-gy;
  vec3 E=hemi(n)*mix(.42,.72,smoothstep(0.,.8,h));
  float onG=smoothstep(.7,.95,n.y)*(1.-smoothstep(.06,.2,h));                 // floor
  float onF=smoothstep(.45,.9,n.z)*smoothstep(.55,.2,abs(p.z-uPFz))*step(f.x,1.); // facade
  E+=G*.12*max(-n.y*.5+.5,0.); E=mix(E,G,onG*ig); E=mix(E,F,onF); return E; }`;

// ---- 0. conventional: hemisphere + unshadowed point lights + one shadow-mapped key ----
export const DYNAMIC = /* glsl */`
uniform vec4 uL[5]; uniform vec3 uLcol; uniform mat4 uShM; uniform highp sampler2DShadow uShT; uniform vec3 uKeyD;
vec3 dynIrradiance(vec3 p, vec3 n, float inside){
  vec3 E=mix(vec3(.20,.19,.18),vec3(.80,.88,1.0),n.y*.5+.5)*uSkyK*1.25;
  vec4 s=uShM*vec4(p+n*.02,1.); vec3 q=s.xyz/s.w*.5+.5; float v=0.; for(int j=0;j<2;j++)for(int i=0;i<2;i++) v+=texture(uShT,vec3(q.xy+(vec2(i,j)-.5)/1024.,q.z-.0012)); v*=.25; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) v=1.;
  E+=vec3(.9,.95,1.)*uSkyK*.9*max(dot(n,uKeyD),0.)*v; E*=mix(1.,.35,inside);
  for(int i=0;i<5;i++){ vec3 l=uL[i].xyz-p; float d2=dot(l,l)+.01; E+=uLcol*(3.14159*uL[i].w*uL[i].w/d2*max(dot(n,l*inversesqrt(d2)),0.)); }
  return E; }`;

// ---- reflections -------------------------------------------------------------------------------
export const PROBE = /* glsl */`
uniform samplerCube uCube; uniform vec3 uPPos, uBMin, uBMax; uniform float uCubeN;
float probeLod(float a){ return clamp(log2(max(a*1.6,1e-4)*uCubeN*.6366),0.,7.); }
vec3 probeInf(vec3 d, float a){ return textureLod(uCube,d,probeLod(a)).rgb; }
vec3 probeBox(vec3 p, vec3 d, float a){ vec3 id=1./(d+vec3(1e-6)); vec3 t=max((uBMin-p)*id,(uBMax-p)*id); float k=max(min(min(t.x,t.y),t.z),0.); vec3 q=p+d*k-uPPos; return textureLod(uCube,q,probeLod(a)).rgb; }`;

// "reflection cards": N flat cut-outs with pre-rendered radiance, intersected analytically per pixel.
export const CARDS = /* glsl */`
#ifndef NCARD
#define NCARD 7
#endif
uniform sampler2D uCard[NCARD]; uniform vec3 uCo[NCARD], uCu[NCARD], uCv[NCARD]; uniform vec4 uCs[NCARD]; // cs = 1/w, 1/h, texels per metre, portal flag
uniform vec4 uPortal; uniform float uPortalZ; // opening (x0,y0,x1,y1): a card with flag 1 is the back of the room behind it and is clamped, never missed
void cardOne(sampler2D T, vec3 o, vec3 u, vec3 v, vec4 s, vec3 p, vec3 d, float w, inout vec4 acc){
  vec3 n=cross(u,v); float dn=min(dot(d,n),1e-5), hgt=dot(p-o,n); hgt=hgt>-.12?max(hgt,0.):hgt; float t=hgt/max(-dn,1e-5); vec3 q=p+d*t-o; /* a point up to 12 cm behind the flat card (wall foot, door recess) still hits it */ vec2 c=vec2(dot(q,u)*s.x,dot(q,v)*s.y);
  float ok=step(0.,t)*step(dn,-1e-5); vec2 e=step(vec2(0.),c)*step(c,vec2(1.)); float in1=e.x*e.y;
  if(s.w>.5){ vec2 g=p.xy+d.xy*((uPortalZ-p.z)/min(d.z,-1e-5)); vec2 k=step(uPortal.xy,g)*step(g,uPortal.zw); in1=k.x*k.y; c=clamp(c,.01,.985); }
  vec4 x=textureLod(T,c,clamp(log2(max(w*t*s.z,1.)),0.,6.)); acc+=(1.-acc.a)*x*ok*in1; }
// w = blur width in radians (sideways). returns premultiplied radiance, a = coverage. nearest card first.
vec4 cards(vec3 p, vec3 d, float w){ vec4 a=vec4(0.);
  #define CARD(i) cardOne(uCard[i],uCo[i],uCu[i],uCv[i],uCs[i],p,d,w,a);
  CARD(0) CARD(1) CARD(2) CARD(3) CARD(4)
  #if NCARD>5
  CARD(5) CARD(6)
  #endif
  return a; }
// what is left after the cards: sky beyond the facade line, otherwise the box probe (side and far walls)
vec3 cardMiss(vec3 p, vec3 d, float a){
  if(p.z<uBMin.z) return skyRad(d,clamp(log2(a*160.),0.,6.));
  vec3 id=1./(d+vec3(1e-6)), t=max((uBMin-p)*id,(uBMax-p)*id); float k=min(min(t.x,t.y),t.z);
  return (d.z<0.&&t.z<=k)||t.y<=k ? skyRad(d,clamp(log2(a*160.),0.,6.)) : probeBox(p,d,a); }`;

// ---- wet stone: same formula in tools/ref.h ----
export const WET = /* glsl */`
uniform sampler2D uWet;
vec2 wetAt(vec3 p){ return texture(uWet,vec2((p.x+9.)/16.2,(p.z+14.)/23.5)).rg; }`;
export const BRDF = /* glsl */`
vec2 envAB(float r,float nv){ vec4 c0=vec4(-1.,-.0275,-.572,.022),c1=vec4(1.,.0425,1.04,-.04); vec4 q=r*c0+c1; float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y; return vec2(-1.04,1.04)*a+q.zw; }
vec3 tone(vec3 x){ return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.); }
vec3 toSRGB(vec3 c){ return mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); }`;
