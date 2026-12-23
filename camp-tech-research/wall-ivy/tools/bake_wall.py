"""石壁1スパン(展開長6.5m x 高さ4.5m)の色・法線・高さを作る。左右はつながる。"""
import numpy as np, cv2
from scipy import ndimage as N
W,Ht=6.5,4.5; w,h=3072,2127; px=W/w; rng=np.random.default_rng(3)
def noise(sig,sy=None):
    z=N.gaussian_filter(rng.standard_normal((h//2,w//2)).astype(np.float32),(sy or sig,sig),mode=('nearest','wrap')); z/=z.std(); return cv2.resize(z,(w,h),interpolation=cv2.INTER_LINEAR)
X=(np.arange(w)+.5)*px; Y=Ht-(np.arange(h)+.5)*px   # 上がy=4.5
# 窓: 中心1.75 幅1.1 腰1.35 起拱2.55 半円
cx,hw,y0,ys=1.75,.55,1.35,2.55
gx,gy=np.meshgrid(X,Y); dx=gx-cx
arch=np.where(gy>ys,np.hypot(dx,gy-ys)-hw,np.maximum(np.abs(dx)-hw,y0-gy)).astype(np.float32)
corners=[4.3,4.55,5.35,5.6]
sid=np.zeros((h,w),np.int32); de=np.full((h,w),9.,np.float32); n=0; off=[];
def add(mask,d): 
    global n; n+=1; sid[mask]=n; de[mask]=d[mask] if d.shape==mask.shape else d
y=0; 
while y<Ht-1e-3:
    ch=rng.uniform(.21,.33); 
    if y+ch>Ht-.17: ch=Ht-y
    x=rng.uniform(0,.5); start=x; js=[x]
    while True:
        s=rng.uniform(.34,.72); 
        if x+s>start+W-.3: break
        c=(x+s)%W
        if min(abs(c-k) for k in corners)<.07: s+=.13
        x+=s; js.append(x)
    r0,r1=np.searchsorted(-Y,-(y+ch)),np.searchsorted(-Y,-y)
    for i,a in enumerate(js):
        b=js[i+1] if i+1<len(js) else start+W
        xx=np.arange(int(round(a/px)),int(round(b/px))); xm=(xx+.5)*px; yy=Y[r0:r1]
        d=np.minimum(np.minimum(xm-a,b-xm)[None],np.minimum(yy-y,y+ch-yy)[:,None]); n+=1
        sid[np.ix_(np.arange(r0,r1),xx%w)]=n; de[np.ix_(np.arange(r0,r1),xx%w)]=d
    y+=ch
# 窓まわりの迫石
band=(arch<.24)&(gy>y0-.17); ang=np.arctan2(gy-ys,dx)
for k in range(9):
    a0,a1=np.pi*k/9,np.pi*(k+1)/9; m=band&(gy>ys)&(ang>=a0)&(ang<a1); r=np.hypot(dx,gy-ys); n+=1
    sid[m]=n; de[m]=np.minimum(np.minimum(ang-a0,a1-ang)*r,np.minimum(.24-arch,arch+.3))[m]
for s in(-1,1):
    for k in range(4):
        a,b=y0+(ys-y0)*k/4,y0+(ys-y0)*(k+1)/4; ex=.24+(.12 if k%2 else 0); m=(gy>=a)&(gy<b)&(dx*s>0)&(np.abs(dx)<hw+ex); n+=1
        sid[m]=n; de[m]=np.minimum(np.minimum(gy-a,b-gy),hw+ex-np.abs(dx))[m]
m=(gy<y0)&(gy>=y0-.17)&(np.abs(dx)<hw+.36); n+=1; sid[m]=n; de[m]=np.minimum(np.minimum(gy-(y0-.17),y0-gy+.3),hw+.36-np.abs(dx))[m]; sill=n
dress=(sid>=n-17)
de+= .004*noise(6)*(~dress)
t=np.clip((de-.006)/.026,0,1); edge=1-(1-t)**2.2
jo=np.clip(1-de/.008,0,1)
so=rng.uniform(-.008,.008,n+1); so[n-17:]=.018+rng.uniform(-.001,.001,18); so[sill]=.045
rough=.0055*noise(26)+.0024*noise(8)+.0009*noise(2.2); rough=np.where(dress,rough*.35,rough)
H=(-.022*(1-edge)+so[sid]*edge+rough*edge)
pl=np.clip((.56-gy)/.05,0,1); H+=.05*pl
H=H.astype(np.float32)
gxn=(np.roll(H,-1,1)-np.roll(H,1,1))/(2*px); gyn=np.zeros_like(H); gyn[1:-1]=(H[:-2]-H[2:])/(2*px)
nr=np.stack([-gxn,-gyn,np.ones_like(H)],-1); nr/=np.linalg.norm(nr,axis=-1,keepdims=True)
# 色: 明るいクリームの石灰岩
base=np.array([206,193,168.]); v=rng.normal(0,1,(n+1,3)); hue=np.stack([v[:,0]*9+v[:,1]*3,v[:,0]*9,v[:,0]*9-v[:,1]*6],-1); hue=np.clip(hue,-22,22); hue[n-17:]=hue[n-17:]*.4+7
c=base+hue[sid]
c*=(1+.045*noise(40)+.035*noise(9)+.03*noise(2))[...,None]
pit=noise(3.2); c*=(1-.16*np.clip(pit-1.7,0,1))[...,None]
c+=np.clip(noise(70),0,2)[...,None]*np.array([4,1,-7])
mort=np.array([186,176,156.]); c=c*edge[...,None]+mort*(1-edge)[...,None]
c*=(1-.38*jo)[...,None]
streak=np.clip(noise(5,160)*.5+.3,0,1); top=np.exp(-(Ht-gy)/.5); under=np.exp(-np.clip(y0-.17-gy,0,9)/.35)*(np.abs(dx)<hw+.3)*(gy<y0-.17)
c*=(1-.20*streak*np.clip(top+under,0,1))[...,None]
moss=np.clip(np.exp(-gy/.28)*1.1+.25*(1-edge)*np.exp(-gy/1.2)+.18*noise(18)*np.exp(-gy/.5),0,1)*np.clip(noise(12)*.4+.5,0,1); moss=np.clip(moss,0,.75)[...,None]
c=c*(1-moss)+np.array([112,122,74.])*moss
cv2.imwrite('assets/wall_rgb.webp',np.clip(c,0,255).astype(np.uint8)[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,84])
cv2.imwrite('assets/wall_nrm.webp',((nr*.5+.5)*255).round().astype(np.uint8)[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,84])
hh=cv2.resize(N.gaussian_filter(H,4,mode=('nearest','wrap')),(652,452),interpolation=cv2.INTER_AREA)
cv2.imwrite('assets/wall_h.png',np.clip((hh+.05)/.15*255,0,255).round().astype(np.uint8))
print(H.min(),H.max(),n)
cv2.imwrite('shots/wall.jpg',cv2.resize(np.clip(c,0,255).astype(np.uint8)[...,::-1],(1300,900)))
