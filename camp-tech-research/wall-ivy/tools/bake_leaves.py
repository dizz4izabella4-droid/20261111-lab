"""葉の絵と輪郭を作る。 photo_orig.png(S09-001) -> photo atlas / 手続きで描いた葉 -> proc atlas / 輪郭 -> leaves.json"""
import cv2, numpy as np, json, base64
from scipy import ndimage as N
from skimage.morphology import opening, disk
C=256; NP=16
def bleed(rgb,m):
    i=N.distance_transform_edt(~m,return_distances=False,return_indices=True); return rgb[i[0],i[1]]
def outline(mask,n):
    cs,_=cv2.findContours(mask.astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
    c=max(cs,key=cv2.contourArea); e=1.0
    while True:
        p=cv2.approxPolyDP(c,e,True)[:,0].astype(float)
        if len(p)<=n: break
        e*=1.08
    while len(p)<n:
        d=np.hypot(*(np.roll(p,-1,0)-p).T); k=d.argmax(); p=np.insert(p,k+1,(p[k]+p[(k+1)%len(p)])/2,axis=0)
    a=0.5*np.sum(p[:,0]*np.roll(p[:,1],-1)-np.roll(p[:,0],-1)*p[:,1])
    return (p if a<0 else p[::-1])
def entry(poly,base,tip,cell):
    # 葉の付け根を原点、先を-Y、付け根から先までを1とする座標
    ax=(tip-base); L=np.hypot(*ax); ax/=L; px=np.array([-ax[1],ax[0]])
    loc=lambda p:np.stack([-(p-base)@px,-((p-base)@ax)],-1)/L
    ox,oy=(cell%4)*C,(cell//4)*C
    uv=lambda p:np.stack([(p[...,0]+ox)/1024,1-(p[...,1]+oy)/512],-1)
    q=loc(poly); 
    a=0.5*np.sum(q[:,0]*np.roll(q[:,1],-1)-np.roll(q[:,0],-1)*q[:,1])
    if a<0: poly=poly[::-1]; q=q[::-1]
    return dict(p=np.round(q,4).tolist(),uv=np.round(uv(poly),5).tolist(),buv=np.round(uv(base),5).tolist())
out={'photo':[], 'proc':[]}
# --- photo
im=cv2.imread('assets/photo_orig.png',-1); a=im[...,3]
picks=[((906,183),(891,264)),((962,290),(978,349)),((848,344),(861,427)),((767,494),(819,549)),((836,771),(818,864)),((702,893),(745,967)),((712,709),(712,762)),((176,436),(144,472))]
o=opening(a>128,disk(6)); lab,_=N.label(o); atlas=np.zeros((512,1024,3),np.uint8)
for k,(b,t) in enumerate(picks):
    m=lab==lab[b[1],b[0]]; assert lab[b[1],b[0]]
    m=N.binary_dilation(m,iterations=2)&(a>128)
    ys,xs=np.where(m); cx,cy=(xs.min()+xs.max())/2,(ys.min()+ys.max())/2; half=max(np.ptp(xs),np.ptp(ys))/2+5; s=C/(2*half)
    M=np.array([[s,0,C/2-s*cx],[0,s,C/2-s*cy]])
    rgb=bleed(im[...,:3],m&(a>225))
    cell=cv2.warpAffine(rgb,M,(C,C),flags=cv2.INTER_CUBIC); mm=cv2.warpAffine(m.astype(np.float32),M,(C,C),flags=cv2.INTER_CUBIC)>.5
    x,y=(k%4)*C,(k//4)*C; atlas[y:y+C,x:x+C]=cell
    f=lambda p:np.array(p,float)*s+M[:,2]
    B=[(138,84),(115,68),(127,70),(95,97),(139,73),(94,96),(140,77),(164,109)][k]  # 葉脈の集まる点（セル内px）
    out['photo'].append(entry(outline(mm,NP),np.array(B,float),f(t),k))
cv2.imwrite('assets/leaf_photo.webp',atlas,[cv2.IMWRITE_WEBP_QUALITY,90])
# --- procedural（五つに裂けた葉を式で描く）
rng=np.random.default_rng(7); S=4; atlas=np.zeros((512,1024,3),np.uint8)
def noise(n,sig): 
    z=N.gaussian_filter(rng.standard_normal((n,n)),sig,mode='wrap'); return z/z.std()
for k in range(8):
    n=C*S; base=np.array([.5,.36])*n; young=k>=6
    lobes=[(-90,.60),(-90+58+rng.uniform(-6,6),.47),(-90-58+rng.uniform(-6,6),.47),(-90+128+rng.uniform(-8,8),.31),(-90-128+rng.uniform(-8,8),.31)]
    if young: lobes=[(d,r*(.95 if i==0 else .85)) for i,(d,r) in enumerate(lobes)]
    lobes=[(d+rng.uniform(-3,3),r*rng.uniform(.93,1.05)) for d,r in lobes]
    pts=[]; L=sorted(lobes)
    for i,(d,r) in enumerate(L):
        d2,r2=L[(i+1)%5]; d2+=360*(i==4)
        P=lambda dd,rr:base+n*rr*np.array([np.cos(np.radians(dd)),-np.sin(np.radians(dd))])
        v=min(r,r2)*(.76 if i!=4 else .42)*rng.uniform(.95,1.05); A,V,B=P(d,r),P((d+d2)/2,v),P(d2,r2)
        # 裂片のふくらみを二次曲線で
        for a0,b0,sg in((A,V,1),(V,B,1)):
            mid=(a0+b0)/2; w=mid-base; w/=np.hypot(*w); c=mid+w*n*.05*sg
            for u in np.linspace(0,1,12,endpoint=False): pts.append((1-u)**2*a0+2*u*(1-u)*c+u*u*b0)
    pts=np.array(pts); m=np.zeros((n,n),np.uint8); cv2.fillPoly(m,[pts.astype(np.int32)],1)
    col=np.array([[74,98,44],[82,106,50]][k%2] if not young else [112,140,62],float)[::-1]
    img=np.ones((n,n,3))*col*(1+.07*noise(n,40)+.045*noise(n,9)+.02*noise(n,2))[...,None]
    d_edge=N.distance_transform_edt(m); img*=(1-.16*np.exp(-d_edge/(n*.012)))[...,None]
    vein=np.zeros((n,n),np.float32)
    for d,r in lobes:
        e=base+n*r*.95*np.array([np.cos(np.radians(d)),-np.sin(np.radians(d))]); cv2.line(vein,tuple(map(int,base)),tuple(map(int,e)),1.,int(n*.008))
        for s_ in(.25,.42,.58,.74):
            q=base+(e-base)*s_
            for sg in(-1,1):
                dd=d+sg*rng.uniform(38,50); e2=q+n*r*(.42*(1-s_)+.06)*np.array([np.cos(np.radians(dd)),-np.sin(np.radians(dd))]); cv2.line(vein,tuple(map(int,q)),tuple(map(int,e2)),.55,int(n*.004))
    vein=cv2.GaussianBlur(vein,(0,0),n*.0022); halo=cv2.GaussianBlur(vein,(0,0),n*.012)
    img=img*(1-.25*np.clip(halo*1.5,0,1))[...,None]; img=img*(1-.62*vein[...,None])+np.array([128,186,158])*.62*vein[...,None]
    cell=cv2.resize(bleed(np.clip(img,0,255).astype(np.uint8),m>0),(C,C),interpolation=cv2.INTER_AREA)
    x,y=(k%4)*C,(k//4)*C; atlas[y:y+C,x:x+C]=cell
    mm=cv2.resize(m.astype(np.float32),(C,C),interpolation=cv2.INTER_AREA)>.5
    tip=base+n*lobes[0][1]*np.array([np.cos(np.radians(lobes[0][0])),-np.sin(np.radians(lobes[0][0]))])
    out['proc'].append(entry(outline(mm,NP),base/S,tip/S,k))
cv2.imwrite('assets/leaf_proc.webp',atlas,[cv2.IMWRITE_WEBP_QUALITY,90])
# C用: 透過を整えた写真（中身を不透明、もやを0、縁の色を伸ばす）。色とアルファを横に並べない＝PNG相当のWebP
r=cv2.resize(im,(1024,1024),interpolation=cv2.INTER_AREA); al=np.clip((r[...,3].astype(float)-40)/(228-40),0,1); rgb=bleed(r[...,:3],r[...,3]>200)
cv2.imwrite('assets/photo_fixed_rgb.webp',rgb,[cv2.IMWRITE_WEBP_QUALITY,88]); cv2.imwrite('assets/photo_fixed_a.png',(al*255).astype(np.uint8))
json.dump(out,open('assets/leaves.json','w'),separators=(',',':'))
# 確認図
v=[]
for key,f in(('photo','leaf_photo'),('proc','leaf_proc')):
    t=cv2.imread(f'assets/{f}.webp').copy()
    for e in out[key]:
        p=np.array(e['uv'])*[1024,-512]+[0,512]; cv2.polylines(t,[p.astype(np.int32)],True,(0,0,255),1); b=np.array(e['buv'])*[1024,-512]+[0,512]; cv2.circle(t,tuple(map(int,b)),3,(255,0,255),-1)
    v.append(t)
cv2.imwrite('shots/leaves.jpg',np.vstack(v))
