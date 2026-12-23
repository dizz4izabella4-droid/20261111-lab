#!/usr/bin/env python3
"""Makes every texture + sky + wet map. usage: textures.py <dir with CC0 ambientCG sets> <outdir>
Writes *_c.jpg (sRGB colour), *_n.jpg (R,G = normal xy (GL), B = height), sky.png, wet.png, tex.json, and raw u8 copies for the C tracer."""
import sys,os,json,numpy as np,cv2
src,out=sys.argv[1:3]; os.makedirs(out,exist_ok=True); rng=np.random.default_rng(5); meta={}
def tile_noise(h,w,beta=1.0,lo=1,seed=0,ax=1,ay=1):
    r=np.random.default_rng(seed); f=np.fft.fft2(r.standard_normal((h,w))); fy=np.fft.fftfreq(h)*h*ay; fx=np.fft.fftfreq(w)*w*ax
    k=np.hypot(fy[:,None],fx[None]); k[0,0]=1; g=np.where(k<lo,0,k**-beta); g[0,0]=0; n=np.fft.ifft2(f*g).real; return ((n-n.mean())/n.std()).astype(np.float32)
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def lin(c): c=c/255.; return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def srgb(c): c=np.clip(c,0,1); return np.where(c<=.0031308,c*12.92,1.055*c**(1/2.4)-.055)*255
def save(name,col,hgt,metres,depth,nrm=None):
    """col linear RGB HxWx3; hgt 0..1; metres=(w,h) of one tile; depth = metres of height range"""
    H,W=hgt.shape
    if nrm is None:
        dx=(np.roll(hgt,-1,1)-np.roll(hgt,1,1))*depth/(2*metres[0]/W); dy=(np.roll(hgt,-1,0)-np.roll(hgt,1,0))*depth/(2*metres[1]/H)
        n=np.dstack([-dx,dy,np.ones_like(dx)]); n/=np.linalg.norm(n,axis=2,keepdims=True)
    else: n=nrm
    c8=np.round(srgb(col)).astype(np.uint8); n8=np.dstack([n[...,0]*127.5+127.5,n[...,1]*127.5+127.5,hgt*255]).round().clip(0,255).astype(np.uint8)
    cv2.imwrite(f'{out}/{name}_c.jpg',c8[...,::-1],[1,86,cv2.IMWRITE_JPEG_SAMPLING_FACTOR,0x111111]); cv2.imwrite(f'{out}/{name}_n.jpg',n8[...,::-1],[1,88,cv2.IMWRITE_JPEG_SAMPLING_FACTOR,0x111111])
    c8.tofile(f'{out}/{name}_c.raw'); n8.tofile(f'{out}/{name}_n.raw')
    s=n[...,:2]/n[...,2:3]; v=[]; q=s**2
    while min(s.shape[:2])>=2: v.append(float((q-s**2).mean())); s=cv2.resize(s,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA); q=cv2.resize(q,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA)
    meta[name]=dict(w=W,h=H,metres=list(metres),avg=[round(float(x),4) for x in col.mean((0,1))],slopeVar=[round(x,5) for x in v])
def photo(d,n):
    R=lambda k,f=1: cv2.imread(f'{src}/{d}/{n}_1K-JPG_{k}.jpg',f)
    c=lin(R('Color')[...,::-1].astype(np.float64)); h=R('Displacement',0)/255.; q=R('NormalGL')[...,::-1]/127.5-1; q/=np.linalg.norm(q,axis=2,keepdims=True); return c,h.astype(np.float32),q
def grade(c,sat,tint,gain): l=c@[.2126,.7152,.0722]; return np.clip((l[...,None]+(c-l[...,None])*sat)*tint*gain,0,1)
lum=lambda c:c@np.array([.2126,.7152,.0722])
# photographs (CC0)
c,h,n=photo('B089','Bricks089'); H,W=h.shape
vary=tile_noise(H,W,1.6,1,3)[...,None]; pink=np.array([1.12,.93,.9]); tan=np.array([1.1,1.0,.8]); t=sm(-.6,.6,vary); dk=1-sm(.12,.34,cv2.GaussianBlur(lum(c),(0,0),3))[...,None]; save('stoneA',grade(c,.42,(np.array([1.38,.97,.9])*dk+np.array([.60,.56,.50])*(1-dk))*(1-t)+(np.array([1.28,1.02,.78])*dk+np.array([.60,.56,.48])*(1-dk))*t,1.5),h,(3.4,1.7),.03,n)
c2,h2,n2=photo('B087','Bricks087'); save('stoneB',grade(c2,.4,[1.02,1,.95],1.1),h2,(2.6,2.6),.05,n2)
c3,h3,n3=photo('P151','PavingStones151'); save('road',grade(c3,.6,[1,1,1.03],1.15),h3,(3.2,3.2),.012,n3)
# flagstones: my own layout, stone surface detail taken from the big slabs of PavingStones149 (CC0)
c4,h4,_=photo('P149','PavingStones149'); c4=cv2.resize(c4,(2048,1024),interpolation=cv2.INTER_CUBIC); h4=cv2.resize(h4,(2048,1024),interpolation=cv2.INTER_CUBIC)
P=np.clip(c4[380:560,460:780],.02,1); Ph=h4[380:560,460:780]; P=P/cv2.GaussianBlur(P,(0,0),40); Ph=Ph-cv2.GaussianBlur(Ph,(0,0),30)
N=2048; T=4.096; col=np.zeros((N,N,3)); hg=np.zeros((N,N),np.float32); warp=tile_noise(N,N,1.5,6,11)*2.2; warp2=tile_noise(N,N,1.5,6,12)*2.2
yy,xx=np.mgrid[0:N,0:N].astype(np.float32); rows=np.array([.52,.40,.60,.46,.56,.42,.64,.496]); rows=rows/rows.sum()*N; y0=0; micro=tile_noise(N,N,.7,60,13); dent=tile_noise(N,N,1.4,10,14)
bigP=np.tile(np.vstack([np.hstack([P,P[:,::-1]]),np.hstack([P[::-1],P[::-1,::-1]])]),(6,4,1))[:N,:N]; bigH=np.tile(np.vstack([np.hstack([Ph,Ph[:,::-1]]),np.hstack([Ph[::-1],Ph[::-1,::-1]])]),(6,4))[:N,:N]
for rh in rows:
    ws=[]; 
    while sum(ws)<N-150: ws.append(rng.uniform(.45,1.0)/T*N)
    ws=np.array(ws)/sum(ws)*N; x0=rng.uniform(0,N)
    for w in ws:
        cx=x0+w/2; dx=(xx+warp-cx+N/2)%N-N/2; dy=(yy+warp2-(y0+rh/2)+N/2)%N-N/2
        r=14; qx=np.abs(dx)-(w/2-5)+r; qy=np.abs(dy)-(rh/2-5)+r; d=np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-r  # signed distance px (2mm)
        m=d<7
        if not m.any(): x0+=w; continue
        ox,oy=rng.integers(0,N,2); my,mx=np.nonzero(m); my=(my+oy)%N; mx=(mx+ox)%N
        a=1-sm(-1.5,2.5,d[m]); e=sm(-26,0,d[m]); tl=rng.normal(0,.0022,2); base=rng.normal(0,.05)
        hh=.72+base-.16*e**2+(dx[m]*tl[0]+dy[m]*tl[1])*.35+dent[m]*.035+micro[m]*.008+bigH[my,mx]*.25
        g=np.array([.125,.112,.102])*np.exp(rng.normal(0,.2))*(1+rng.normal(0,.028,3)); cc=g*np.clip(bigP[my,mx],.4,1.8)**1.5*(1+.1*micro[m][:,None])*(1-.22*e[:,None])
        hg[m]=np.maximum(hg[m],a*hh); col[m]=col[m]*(1-a[:,None])+cc*a[:,None]; x0+=w
    y0+=rh
j=hg<.4; k=sm(.45,.2,hg)[...,None]; moss=sm(.2,1.2,tile_noise(N,N,1.3,4,15))[...,None]; col=col*(1-k)+k*(np.array([.035,.03,.025])*(1-moss)+np.array([.05,.06,.018])*moss)*(1+.3*micro[...,None]); hg=np.maximum(hg,.12+.04*micro); hg=cv2.GaussianBlur(np.pad(hg,8,mode='wrap'),(0,0),1.1)[8:-8,8:-8]
save('pave',col,np.clip(hg,0,1),(T,T),.022)
# dressed stone, slate, paint, wood, grain: generated
S=1024; b=np.tile(np.vstack([np.hstack([P,P[:,::-1]]),np.hstack([P[::-1],P[::-1,::-1]])]),(3,3,1))[:S,:S]; b=cv2.resize(b[:350,:600],(S,S)); g=tile_noise(S,S,1.3,3,21); mi=tile_noise(S,S,.6,40,22)
save('dress',np.clip(np.array([.27,.225,.175])*b**1.2*(1+.12*g[...,None]+.09*mi[...,None]),.01,1),np.clip(.5+.1*g+.06*mi,0,1),(1.6,1.6),.012)
hg=np.zeros((S,S),np.float32); col=np.zeros((S,S,3)); R=8; y,x=np.mgrid[0:S,0:S]; rh=S//R
for r in range(R):
    nS=6; off=(r%2)*.5+rng.uniform(-.06,.06); u=(x/S*nS+off)%nS; i=u.astype(int); fr=u-i; jit=rng.uniform(-.5,.5,nS); cj=rng.normal(0,1,(nS,3)); m=(y//rh)==r; v=(y%rh)/rh; ed=np.minimum(fr,1-fr)*S/nS
    hh=.35+.5*v+.05*jit[i]+.03*tile_noise(S,S,1.2,8,31+r); hh=np.where(ed<2,.15,hh); hg[m]=hh[m]; cc=np.array([.085,.09,.105])*np.exp(.22*cj[i][...,:1]+.05*cj[i]); col[m]=(cc*np.where(ed<2,.3,1)[...,None]*(1-.55*sm(.94,1,v))[...,None])[m]
ln=sm(.9,1.9,tile_noise(S,S,1.2,5,40)); col=col*(1-ln[...,None]*.6)+np.array([.2,.17,.06])*ln[...,None]*.6; col*=1+.12*tile_noise(S,S,.7,20,41)[...,None]; save('slate',col,np.clip(hg,0,1),(1.9,1.9),.02)
gr=tile_noise(S,S,1.1,3,50,ax=1,ay=9); fi=tile_noise(S,S,.7,30,51,ax=1,ay=10); chip=sm(1.75,1.95,tile_noise(S,S,1.05,6,52,ax=1,ay=2)+.35*fi); base=np.array([.135,.255,.25]); col=base*(1+.07*gr[...,None]+.06*fi[...,None]); und=np.array([.36,.33,.27])*(1+.2*fi[...,None]); col=col*(1-chip[...,None])+und*chip[...,None]; dirt=sm(.3,2,tile_noise(S,S,1.6,2,53)); col*=(1-.3*dirt[...,None]); save('paint',np.clip(col,.01,1),np.clip(.6+.05*fi+.03*gr-.25*chip,0,1),(1.5,1.5),.004)
ring=np.sin(gr*2.6)*.5+.5; col=np.array([.32,.185,.09])*(.72+.45*ring[...,None])*(1+.12*fi[...,None]); bd=(x%(S//4))<3; col[bd]*=.25; save('wood',np.clip(col,.01,1),np.clip(.6+.06*fi-.4*bd,0,1),(.8,1.6),.004)
g2=tile_noise(512,512,1.0,4,60); m2=tile_noise(512,512,.5,30,61); save('grain',np.clip(np.full((512,512,3),.5)*(1+.13*g2[...,None]+.06*m2[...,None]),0,1),np.clip(.5+.1*g2+.08*m2,0,1),(.9,.9),.004)
# overcast sky, equirect, upper hemisphere (v=0 horizon, v=1 zenith). linear = (px/255)^2 * 2
W,H=1024,256; a=(np.arange(W)+.5)/W*2*np.pi; e=(np.arange(H)+.5)/H*np.pi/2; A,E=np.meshgrid(a,e); dx,dy,dz=np.cos(E)*np.cos(A),np.sin(E),np.cos(E)*np.sin(A); s=1/(dy+.13); cl=tile_noise(1024,1024,1.55,2,70); cl2=tile_noise(1024,1024,1.2,5,71)
def smp(n,u,v): return cv2.remap(np.pad(n,((0,1),(0,1)),mode='wrap'),((u*90)%1024).astype(np.float32),((v*90)%1024).astype(np.float32),cv2.INTER_LINEAR)
q=smp(cl,dx*s,dz*s)*.75+smp(cl2,dx*s*1.7+3,dz*s*1.7)*.35; q*=sm(0,.22,dy); L=(1+2*dy)/3*(1+.27*np.tanh(q*.9))+.16*(1-dy)**5; hue=np.array([.80,.92,1.13]); warm=np.array([1.02,1.0,.98]); w=sm(-.6,1.5,q)[...,None]; w=np.maximum(w,.6*(1-sm(0,.2,dy))[...,None]); sky=L[...,None]*(hue*(1-w)+warm*w)*.95
sky8=(np.sqrt(np.clip(sky/2,0,1))*255).round().astype(np.uint8); cv2.imwrite(f'{out}/sky.png',sky8[::-1,:,::-1]); sky8.tofile(f'{out}/sky.raw')
# wet map over x[-9,7.2] z[-14,9.5] : R puddle level, G wetness
W=H=256; X=-9+16.2*(np.arange(W)+.5)/W; Z=-14+23.5*(np.arange(H)+.5)/H; XX,ZZ=np.meshgrid(X,Z); f=lambda sd,b,lo:cv2.resize(tile_noise(1024,1024,b,lo,sd),(W,H),interpolation=cv2.INTER_AREA)
pl=.60+.085*f(80,1.3,7)+.10*np.exp(-((ZZ-2.9)/.35)**2)+.12*np.exp(-((ZZ-3.5)/.25)**2); under=np.exp(-np.clip(ZZ,0,9)/.16)*((XX>-3)&(XX<3)&(ZZ>=0)); door=((np.abs(XX)<.55)&(ZZ>-.1)&(ZZ<.35))
wet=np.clip(.93+.09*f(81,1.2,6)-.65*under-.3*door,0,1); pl=np.clip(pl-.3*under,0,1); w8=np.dstack([pl,wet,np.zeros_like(wet)]); w8=(np.clip(w8,0,1)*255).round().astype(np.uint8); cv2.imwrite(f'{out}/wet.png',w8[...,::-1]); w8.tofile(f'{out}/wet.raw')
json.dump(meta,open(f'{out}/tex.json','w')); print(json.dumps({k:(v['avg'],v['slopeVar'][:8]) for k,v in meta.items()},indent=0))
