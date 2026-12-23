// Offline light baker + reference tracer. No dependencies.  gcc -O3 -march=native -ffast-math -fopenmp bake.c -lm -o bake
//   bake scene.bin outdir texdir spp            -> E_<page>.f32 (13 floats per texel: skyRGB lampRGB skyDir lampDir valid)
//   bake scene.bin outdir texdir ref W H ex ey ez tx ty tz fov spp out.f32  (needs combined LM_<page>.f32 : RGB E, xyz m)
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <stdint.h>
#include <omp.h>
typedef struct{float x,y,z;}v3;
static inline v3 V(float a,float b,float c){v3 r={a,b,c};return r;}
#define ADD(a,b) V((a).x+(b).x,(a).y+(b).y,(a).z+(b).z)
#define SUB(a,b) V((a).x-(b).x,(a).y-(b).y,(a).z-(b).z)
#define MUL(a,s) V((a).x*(s),(a).y*(s),(a).z*(s))
#define HAD(a,b) V((a).x*(b).x,(a).y*(b).y,(a).z*(b).z)
#define DOT(a,b) ((a).x*(b).x+(a).y*(b).y+(a).z*(b).z)
static inline v3 cr(v3 a,v3 b){return V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
static inline v3 nz(v3 a){float l=sqrtf(DOT(a,a))+1e-20f;return MUL(a,1/l);}
static inline float lum(v3 a){return .2126f*a.x+.7152f*a.y+.0722f*a.z;}
static inline float cl(float x,float a,float b){return x<a?a:x>b?b:x;}
static inline float sm(float a,float b,float x){float t=cl((x-a)/(b-a),0,1);return t*t*(3-2*t);}
static inline float mixf(float a,float b,float t){return a+(b-a)*t;}
typedef struct{uint64_t s;}rng;
static inline float rf(rng*r){r->s^=r->s<<13;r->s^=r->s>>7;r->s^=r->s<<17;return (r->s>>40)*(1.f/16777216.f);}
// ---- scene ----
static int nv,nt,np_,nl; static float *P,*N,*U,*L2,*C; static uint8_t *MI,*PG; static uint32_t *T; static v3 alb[32]; static int texOf[32]; static float texM[32][2]; static int pgW[8],pgH[8]; static float LP[8][4]; static float pj[10];
enum{LEAF=13,LAMP=14,GLASS=21,PAVE=3,ROAD=4,CLOTH=18,KERB=5};
typedef struct{v3 a,e1,e2,ng;int id;uint8_t mat;}tri; static tri*tr; static int ntr;
typedef struct{float lo[3],hi[3];int l,n;}node; static node*bn; static int nbn; static int*ord;
static void bld(int id,int a,int b){ node*q=&bn[id]; float clo[3]={1e9,1e9,1e9},chi[3]={-1e9,-1e9,-1e9}; for(int k=0;k<3;k++){q->lo[k]=1e9;q->hi[k]=-1e9;}
  #define PT(t,k,j) (((float*)&(t).a)[j]+(k==1?((float*)&(t).e1)[j]:k==2?((float*)&(t).e2)[j]:0))
  for(int i=a;i<b;i++){tri*t=&tr[ord[i]];for(int j=0;j<3;j++){float mn=1e9,mx=-1e9;for(int k=0;k<3;k++){float v=PT(*t,k,j);if(v<mn)mn=v;if(v>mx)mx=v;} if(mn<q->lo[j])q->lo[j]=mn;if(mx>q->hi[j])q->hi[j]=mx;float c=(mn+mx)/2;if(c<clo[j])clo[j]=c;if(c>chi[j])chi[j]=c;}}
  if(b-a<=3){q->l=a;q->n=b-a;return;}
  float best=1e30;int bx=-1,bs=0; for(int x=0;x<3;x++){float w=chi[x]-clo[x];if(w<1e-6)continue; int cn[16]={0};float bl[16][3],bh[16][3];for(int i=0;i<16;i++)for(int j=0;j<3;j++){bl[i][j]=1e9;bh[i][j]=-1e9;}
    for(int i=a;i<b;i++){tri*t=&tr[ord[i]];float mn[3],mx[3];for(int j=0;j<3;j++){mn[j]=1e9;mx[j]=-1e9;for(int k=0;k<3;k++){float v=PT(*t,k,j);if(v<mn[j])mn[j]=v;if(v>mx[j])mx[j]=v;}} int s=(int)(((mn[x]+mx[x])/2-clo[x])/w*15.99f);cn[s]++;for(int j=0;j<3;j++){if(mn[j]<bl[s][j])bl[s][j]=mn[j];if(mx[j]>bh[s][j])bh[s][j]=mx[j];}}
    for(int s=1;s<16;s++){float c=0;for(int side=0;side<2;side++){float l[3]={1e9,1e9,1e9},h[3]={-1e9,-1e9,-1e9};int n=0;for(int i=side?s:0;i<(side?16:s);i++){n+=cn[i];for(int j=0;j<3;j++){if(bl[i][j]<l[j])l[j]=bl[i][j];if(bh[i][j]>h[j])h[j]=bh[i][j];}} if(!n){c=1e30;break;} float X=h[0]-l[0],Y=h[1]-l[1],Z=h[2]-l[2];c+=n*(X*Y+Y*Z+Z*X);} if(c<best){best=c;bx=x;bs=s;}}}
  int m=(a+b)/2; if(bx>=0){float w=chi[bx]-clo[bx];int i=a,j=b-1;while(i<=j){tri*t=&tr[ord[i]];float mn=1e9,mx=-1e9;for(int k=0;k<3;k++){float v=PT(*t,k,bx);if(v<mn)mn=v;if(v>mx)mx=v;} if((int)(((mn+mx)/2-clo[bx])/w*15.99f)<bs)i++;else{int s=ord[i];ord[i]=ord[j];ord[j--]=s;}} if(i>a&&i<b)m=i;}
  int l=nbn;nbn+=2;q->l=l;q->n=0;bld(l,a,m);bld(l+1,m,b); }
typedef struct{float t,u,v;int k;}hit;
static int isect(v3 o,v3 d,float tmax,int any,hit*h){ float ix=1/(fabsf(d.x)<1e-9f?1e-9f:d.x),iy=1/(fabsf(d.y)<1e-9f?1e-9f:d.y),iz=1/(fabsf(d.z)<1e-9f?1e-9f:d.z); int st[64],sp=0;st[sp++]=0;h->k=-1;h->t=tmax;
  while(sp){node*q=&bn[st[--sp]]; float a=(q->lo[0]-o.x)*ix,b=(q->hi[0]-o.x)*ix,c=(q->lo[1]-o.y)*iy,e=(q->hi[1]-o.y)*iy,f=(q->lo[2]-o.z)*iz,g=(q->hi[2]-o.z)*iz; float t0=fmaxf(fmaxf(fminf(a,b),fminf(c,e)),fminf(f,g)),t1=fminf(fminf(fmaxf(a,b),fmaxf(c,e)),fmaxf(f,g)); if(t1<fmaxf(t0,0)||t0>h->t)continue;
    if(!q->n){ node*A=&bn[q->l],*B=A+1; float ca=(A->lo[0]+A->hi[0]-B->lo[0]-B->hi[0])*d.x+(A->lo[1]+A->hi[1]-B->lo[1]-B->hi[1])*d.y+(A->lo[2]+A->hi[2]-B->lo[2]-B->hi[2])*d.z; if(ca<0){st[sp++]=q->l+1;st[sp++]=q->l;}else{st[sp++]=q->l;st[sp++]=q->l+1;} continue; }
    for(int i=q->l;i<q->l+q->n;i++){tri*t=&tr[ord[i]];v3 p=cr(d,t->e2);float det=DOT(t->e1,p);if(fabsf(det)<1e-12f)continue;float id=1/det;v3 s=SUB(o,t->a);float u=DOT(s,p)*id;if(u<0||u>1)continue;v3 r=cr(s,t->e1);float v=DOT(d,r)*id;if(v<0||u+v>1)continue;float w=DOT(t->e2,r)*id;if(w>1e-4f&&w<h->t){ if(any){if(t->mat==LAMP)continue; h->k=ord[i];return 1;} h->t=w;h->u=u;h->v=v;h->k=ord[i];}}}
  return h->k>=0; }
// ---- shared look: sky, wet map, textures ----
#define SW 1024
#define SH 256
static uint8_t *skyT,*wetT; typedef struct{int w,h;uint8_t*c,*n;float sv[12];}tex; static tex TX[12];
static v3 sky(v3 d){ if(d.y<0)d.y=0; float u=atan2f(d.z,d.x)/6.2831853f;u-=floorf(u); float v=asinf(cl(d.y,0,1))/1.5707963f; float x=u*SW-.5f,y=cl(v*SH-.5f,0,SH-1.001f);int X=(int)floorf(x),Y=(int)y;float fx=x-X,fy=y-Y;v3 r=V(0,0,0);for(int j=0;j<2;j++)for(int i=0;i<2;i++){uint8_t*p=skyT+3*((Y+j)*SW+((X+i+SW)%SW));float w=(i?fx:1-fx)*(j?fy:1-fy);
    #define SQ(k) (p[k]/255.f)*(p[k]/255.f)*2*w
    r=ADD(r,V(SQ(0),SQ(1),SQ(2)));} return r; }
static void bil(uint8_t*t,int w,int h,float u,float v,float*o,int srgb){ static float G[256];static int ini=0;if(!ini){for(int i=0;i<256;i++){float c=i/255.f;G[i]=c<=.04045f?c/12.92f:powf((c+.055f)/1.055f,2.4f);}ini=1;} float x=u*w-.5f,y=(1-v)*h-.5f;int X=(int)floorf(x),Y=(int)floorf(y);float fx=x-X,fy=y-Y;o[0]=o[1]=o[2]=0;for(int j=0;j<2;j++)for(int i=0;i<2;i++){int a=((X+i)%w+w)%w,b=((Y+j)%h+h)%h;uint8_t*p=t+3*(b*w+a);float k=(i?fx:1-fx)*(j?fy:1-fy);for(int c=0;c<3;c++)o[c]+=k*(srgb?G[p[c]]:p[c]/255.f);} }
static void*rd(const char*d,const char*f,size_t*n){char p[512];if(f[0]=='/')snprintf(p,512,"%s",f);else snprintf(p,512,"%s/%s",d,f);FILE*h=fopen(p,"rb");if(!h){fprintf(stderr,"missing %s\n",p);exit(1);}fseek(h,0,2);size_t z=ftell(h);rewind(h);void*b=malloc(z);if(fread(b,1,z,h)!=z)exit(1);fclose(h);if(n)*n=z;return b;}
static void onb(v3 n,v3*a,v3*b){float s=n.z>=0?1:-1,q=-1/(s+n.z),r=n.x*n.y*q;*a=V(1+s*n.x*n.x*q,s*r,-s*n.x);*b=V(r,s+n.y*n.y*q,-n.y);}
typedef struct{v3 p,n;int ok;}txl; static txl*TL[4]; static float*Eb[4]; // 13 floats
static v3 vtx(float*A,int t,float u,float v){int a=T[t*3],b=T[t*3+1],c=T[t*3+2];float w=1-u-v;return V(A[a*3]*w+A[b*3]*u+A[c*3]*v,A[a*3+1]*w+A[b*3+1]*u+A[c*3+1]*v,A[a*3+2]*w+A[b*3+2]*u+A[c*3+2]*v);}
static void lm(float*buf,int nc,int t,float u,float v,float*o,int n){int a=T[t*3],b=T[t*3+1],c=T[t*3+2];float w=1-u-v;int g=PG[a],W=pgW[g],H=pgH[g];float x=(L2[a*2]*w+L2[b*2]*u+L2[c*2]*v)*W-.5f,y=(L2[a*2+1]*w+L2[b*2+1]*u+L2[c*2+1]*v)*H-.5f;int X=(int)cl(x,0,W-2),Y=(int)cl(y,0,H-2);float fx=cl(x-X,0,1),fy=cl(y-Y,0,1);for(int i=0;i<n;i++)o[i]=0;for(int j=0;j<2;j++)for(int k=0;k<2;k++){float q=(k?fx:1-fx)*(j?fy:1-fy);float*p=buf+(size_t)nc*((Y+j)*W+X+k);for(int i=0;i<n;i++)o[i]+=q*p[i];}}
#include "ref.h"
int main(int ac,char**av){ size_t z;uint8_t*b=rd(".",av[1],&z);int*h=(int*)b;nv=h[0];nt=h[1];np_=h[2];nl=h[3];uint8_t*q=b+16; for(int i=0;i<np_;i++){pgW[i]=((int*)q)[i*2];pgH[i]=((int*)q)[i*2+1];}q+=np_*8; memcpy(LP,q,nl*16);q+=nl*16; memcpy(pj,q,40);q+=40; for(int i=0;i<32;i++){float*f=(float*)q;alb[i]=V(f[0],f[1],f[2]);texOf[i]=(int)f[3];texM[i][0]=f[4];texM[i][1]=f[5];q+=24;}
  P=(float*)q;q+=nv*12;N=(float*)q;q+=nv*12;U=(float*)q;q+=nv*8;L2=(float*)q;q+=nv*8;C=(float*)q;q+=nv*12;T=(uint32_t*)q;q+=nt*12;MI=q;q+=nv;PG=q;
  const char*out=av[2],*td=av[3]; skyT=rd(td,"sky.raw",0);wetT=rd(td,"wet.raw",0);
  tr=malloc(sizeof(tri)*nt);ord=malloc(4*nt);bn=malloc(sizeof(node)*nt*2); for(int i=0;i<nt;i++){int a=T[i*3];tri*t=&tr[i];v3 A=V(P[a*3],P[a*3+1],P[a*3+2]);int c=T[i*3+1],d=T[i*3+2];t->a=A;t->e1=SUB(V(P[c*3],P[c*3+1],P[c*3+2]),A);t->e2=SUB(V(P[d*3],P[d*3+1],P[d*3+2]),A);t->ng=nz(cr(t->e1,t->e2));t->id=i;t->mat=MI[a]; if(t->mat!=GLASS)ord[ntr++]=i;}
  nbn=1;bld(0,0,ntr); fprintf(stderr,"tris %d (traced %d) nodes %d\n",nt,ntr,nbn);
  if(!strcmp(av[4],"ref"))return ref(ac,av);
  int spp=atoi(av[4]); int tot=0;
  for(int g=0;g<np_;g++){int W=pgW[g],H=pgH[g];TL[g]=calloc(W*H,sizeof(txl));Eb[g]=calloc((size_t)W*H*13,4);
    if(g>=2){float*r=pj+(g-2)*5;for(int y=0;y<H;y++)for(int x=0;x<W;x++){float s=r[0]+(r[1]-r[0])*(x+.5f)/W,t=r[2]+(r[3]-r[2])*(y+.5f)/H;txl*l=&TL[g][y*W+x];l->ok=1;tot++;if(g==2){float gy=t<3.2f?-.02f*t:t<3.36f?-.064f:-.184f+fminf(.04f,(t-3.36f)*.012f);l->p=V(s,gy+r[4],t);l->n=V(0,1,0);}else{l->p=V(s,t,r[4]);l->n=V(0,0,1);}}continue;}
    for(int i=0;i<nt;i++){int a=T[i*3],b2=T[i*3+1],c=T[i*3+2];if(PG[a]!=g||MI[a]==GLASS)continue;float x0=L2[a*2]*W-.5f,y0=L2[a*2+1]*H-.5f,x1=L2[b2*2]*W-.5f,y1=L2[b2*2+1]*H-.5f,x2=L2[c*2]*W-.5f,y2=L2[c*2+1]*H-.5f;float D=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(fabsf(D)<1e-7f)continue;
      for(int y=(int)floorf(fminf(y0,fminf(y1,y2)));y<=(int)ceilf(fmaxf(y0,fmaxf(y1,y2)));y++)for(int x=(int)floorf(fminf(x0,fminf(x1,x2)));x<=(int)ceilf(fmaxf(x0,fmaxf(x1,x2)));x++){if(x<0||y<0||x>=W||y>=H)continue;float u=((x-x0)*(y2-y0)-(x2-x0)*(y-y0))/D,v=((x1-x0)*(y-y0)-(x-x0)*(y1-y0))/D;if(u<-.02f||v<-.02f||u+v>1.02f)continue;txl*l=&TL[g][y*W+x];if(l->ok)continue;u=cl(u,.004f,.992f);v=cl(v,.004f,.996f-u);l->p=vtx(P,i,u,v);l->n=nz(vtx(N,i,u,v));l->ok=1;tot++;}}}
  fprintf(stderr,"texels %d\n",tot); float*prev[4];for(int g=0;g<np_;g++)prev[g]=calloc((size_t)pgW[g]*pgH[g]*6,4); float*dir[4];
  for(int g=0;g<np_;g++){int W=pgW[g],H=pgH[g];dir[g]=calloc((size_t)W*H*6,4);
    #pragma omp parallel for schedule(dynamic,4)
    for(int y=0;y<H;y++)for(int x=0;x<W;x++){txl*l=&TL[g][y*W+x];if(!l->ok)continue;rng r={0x9E3779B97F4A7C15ull*(uint64_t)(g*7919+y*W+x+1)};for(int i=0;i<4;i++)rf(&r);float e=0;v3 dd=V(0,0,0);v3 o=ADD(l->p,MUL(l->n,2e-3f)); int ns=24;
      for(int k=0;k<nl;k++){v3 c=V(LP[k][0],LP[k][1],LP[k][2]);v3 w0=SUB(c,o);if(DOT(w0,l->n)<-LP[k][3])continue;float R=LP[k][3];for(int s=0;s<ns;s++){float a=rf(&r)*6.2831853f,zz=2*(s+rf(&r))/ns-1,rr=sqrtf(1-zz*zz);v3 w=SUB(ADD(c,V(R*rr*cosf(a),R*zz,R*rr*sinf(a))),o);float d2=DOT(w,w),d=sqrtf(d2);w=MUL(w,1/d);float cs=DOT(w,l->n);if(cs<=0)continue;hit hh;if(isect(o,w,d,1,&hh))continue;float q2=3.14159f*R*R/d2*cs/ns;e+=q2;dd=ADD(dd,MUL(w,q2));}}
      float*p=dir[g]+6*(y*W+x);p[0]=e;p[3]=dd.x;p[4]=dd.y;p[5]=dd.z; float*pv=prev[g]+6*(y*W+x);pv[3]=pv[4]=pv[5]=e;}}
  fprintf(stderr,"direct done %.0fs\n",(double)omp_get_wtime()); int its=3;
  for(int it=0;it<its;it++){int ns=it==its-1?spp:spp/5;double t0=omp_get_wtime();
    for(int g=0;g<np_;g++){if(g>=2&&it<its-1)continue;int W=pgW[g],H=pgH[g];
      #pragma omp parallel for schedule(dynamic,4)
      for(int y=0;y<H;y++)for(int x=0;x<W;x++){txl*l=&TL[g][y*W+x];if(!l->ok)continue;rng r={0x9E3779B97F4A7C15ull*(uint64_t)(g*7919+y*W+x+1+it*99991)};for(int i=0;i<4;i++)rf(&r);v3 a,b2;onb(l->n,&a,&b2);v3 o=ADD(l->p,MUL(l->n,2e-3f));v3 S=V(0,0,0),K=S,ds=S,dk=S;int back=0;float r1=rf(&r),r2=rf(&r);
        for(int s=0;s<ns;s++){float u1=(s+.5f)/ns+r1;u1-=floorf(u1);float u2=s*.61803399f+r2;u2-=floorf(u2);float rr=sqrtf(u1),ph=6.2831853f*u2;v3 d=ADD(ADD(MUL(a,rr*cosf(ph)),MUL(b2,rr*sinf(ph))),MUL(l->n,sqrtf(1-u1)));hit hh;if(!isect(o,d,1e9,0,&hh)){v3 c=sky(d);if(d.y<0)c=MUL(c,.3f);S=ADD(S,c);ds=ADD(ds,MUL(d,lum(c)));continue;}
          tri*t=&tr[hh.k];if(t->mat==LAMP)continue;if(DOT(t->ng,d)>0&&t->mat!=LEAF&&t->mat!=CLOTH){back++;continue;}float q6[6];int g2=PG[T[hh.k*3]];lm(prev[g2],6,hh.k,hh.u,hh.v,q6,6);v3 al=HAD(alb[t->mat],vtx(C,hh.k,hh.u,hh.v));al=V(fminf(al.x,.88f)/3.14159f,fminf(al.y,.88f)/3.14159f,fminf(al.z,.88f)/3.14159f);v3 c=HAD(al,V(q6[0],q6[1],q6[2])),e=HAD(al,V(q6[3],q6[4],q6[5]));S=ADD(S,c);K=ADD(K,e);ds=ADD(ds,MUL(d,lum(c)));dk=ADD(dk,MUL(d,lum(e)));}
        float k=3.14159f/ns;float*o13=Eb[g]+13*(size_t)(y*W+x),*dr=dir[g]+6*(y*W+x);o13[0]=S.x*k;o13[1]=S.y*k;o13[2]=S.z*k;o13[3]=K.x*k+dr[0];o13[4]=K.y*k+dr[0];o13[5]=K.z*k+dr[0];o13[6]=ds.x*k;o13[7]=ds.y*k;o13[8]=ds.z*k;o13[9]=dk.x*k+dr[3];o13[10]=dk.y*k+dr[4];o13[11]=dk.z*k+dr[5];o13[12]=back>ns/2?0:1;}
      // fill invalid texels from neighbours
      for(int ps=0;ps<6;ps++){float*cp=malloc((size_t)W*H*52);memcpy(cp,Eb[g],(size_t)W*H*52);for(int y=0;y<H;y++)for(int x=0;x<W;x++){float*o13=Eb[g]+13*(size_t)(y*W+x);if(o13[12]>0)continue;float w=0,a13[12]={0};for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){int X=x+i,Y=y+j;if(X<0||Y<0||X>=W||Y>=H)continue;float*c=cp+13*(size_t)(Y*W+X);if(c[12]<=0)continue;w++;for(int c2=0;c2<12;c2++)a13[c2]+=c[c2];}if(w>0){for(int c2=0;c2<12;c2++)o13[c2]=a13[c2]/w;o13[12]=.5f;}}free(cp);}
      }
    for(int g=0;g<np_;g++)for(size_t i=0;i<(size_t)pgW[g]*pgH[g];i++)for(int c=0;c<6;c++)prev[g][i*6+c]=Eb[g][i*13+c]; fprintf(stderr,"bounce %d  %.1fs\n",it,omp_get_wtime()-t0); }
  for(int g=0;g<np_;g++){char f[512];snprintf(f,512,"%s/E_%d.f32",out,g);FILE*w=fopen(f,"wb");fwrite(Eb[g],52,(size_t)pgW[g]*pgH[g],w);fclose(w);} return 0; }
