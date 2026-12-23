"""compare.py WORK : reference tracer vs every light/reflection choice, same camera, wet ground pixels only (linear light)."""
import sys,json,base64,subprocess,numpy as np,cv2; from playwright.sync_api import sync_playwright
W=sys.argv[1]; mode=sys.argv[2] if len(sys.argv)>2 else 'full'; w,h=640,360; URL='file://'+__import__('os').path.abspath('index.html')
VI={'main':([3.0,1.6,8.0],[.5,1.75,0],52),'low':([-.4,.62,4.9],[.3,.75,0],50),'alley':([5.3,1.6,4.6],[5.35,.55,-6],55),'contact':([-1.35,1.15,2.5],[-3.35,.3,.2],42),'table':([3.2,1.35,3.7],[1.35,.45,1.1],42)}
if mode=='walk': VI={}
def refimg(n,e,t,f,spp=256):
    fn=f'{W}/r_{n}.f32'; subprocess.run([f'{W}/bake',f'{W}/b/scene.bin',f'{W}/b',f'{W}/t','ref',str(w),str(h),*map(str,e),*map(str,t),str(f),str(spp),fn],check=True,stderr=subprocess.DEVNULL); return np.fromfile(fn,np.float32).reshape(h,w,7)
def dec(s): return np.frombuffer(base64.b64decode(s),np.float16).reshape(h,w,4)[::-1,:,:3].astype(np.float32)
Y=np.array([.2126,.7152,.0722],np.float32); tm=lambda x:np.clip((x*2.1)*(2.51*(x*2.1)+.03)/((x*2.1)*(2.43*(x*2.1)+.59)+.14),0,1)**(1/2.2)*255
def met(a,r,m):
    A,R=tm(a),tm(r); rm=np.sqrt(((A-R)[m]**2).mean()); b=lambda x:cv2.GaussianBlur(x@Y,(0,0),3)[m]; c=np.corrcoef(b(a),b(r))[0,1]; return dict(rmse=round(float(rm),2),corr=round(float(c),3),mean=round(float((a@Y)[m].mean()/(r@Y)[m].mean()),3))
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); g=b.new_page(viewport=dict(width=w,height=h)); g.goto(URL); g.wait_for_function('window.LAB&&LAB.ready',timeout=180000); g.evaluate('LAB.hold=true')
    if mode=='walk':
        for i in range(8):
            q=g.evaluate('t=>LAB.pathAt(t)',.04+i*.125); a,t=q; gy=0 if a[1]<0 else -.02*a[1] if a[1]<3.2 else -.144
            if a[1]<0: gy=a[1]*.06
            VI[f'w{i}']=([a[0],1.6+gy,a[1]],t,52)
    out={}
    for n,(e,t,f) in VI.items():
        r=refimg(n,e,t,f); m=r[...,6]>.99; out[n]={'ground_px':int(m.sum())}
        if mode=='tune': C=[(f'kv{a}kl{c}',dict(light='lmdir',refl='card',taps=5,ncard=7,kv=a,kl=c)) for a in (.9,1.3,1.8,2.4) for c in (1.,2.,4.)]
        else: C=[('env',dict(light='lmdir',refl='env',taps=1)),('box',dict(light='lmdir',refl='box',taps=1)),('box5',dict(light='lmdir',refl='box',taps=5)),('card7x5',dict(light='lmdir',refl='card',taps=5,ncard=7)),('card7x3',dict(light='lmdir',refl='card',taps=3,ncard=7)),('card7x1',dict(light='lmdir',refl='card',taps=1,ncard=7)),('card5x1',dict(light='lmdir',refl='card',taps=1,ncard=5))]
        for k,o in C:
            s=dec(g.evaluate("([o,e,t,f,w,h])=>{LAB.preset('C',{half:false,lite:false,...o});LAB.cam(e,t,f);return LAB.linear(w,h,2)}",[o,e,t,f,w,h])); out[n][k]=met(s,r[...,3:6],m); s.astype(np.float16).tofile(f'{W}/s/sp_{n}_{k}.f16')
        if mode!='tune':
            for k in 'A','B','C','CL':
                s=dec(g.evaluate("([o,e,t,f,w,h])=>{LAB.preset(o);LAB.cam(e,t,f);return LAB.linear(w,h,1)}",[k,e,t,f,w,h])); out[n]['total_'+k]=met(s,r[...,:3],m); cv2.imwrite(f'{W}/s/tot_{n}_{k}.png',tm(s)[...,::-1])
            nm=(r[...,6]==0)&(dec(g.evaluate("([e,t,f,w,h])=>{LAB.preset('C',{refl:'none',taps:1});LAB.cam(e,t,f);return LAB.linear(w,h,1)}",[e,t,f,w,h])).sum(2)>0)&((r[...,:3]@Y)<2)
            for k in 'dyn','proj','lm','lmdir':
                s=dec(g.evaluate("([o,e,t,f,w,h])=>{LAB.preset('C',{half:false,lite:false,refl:'none',taps:1,light:o});LAB.cam(e,t,f);return LAB.linear(w,h,1)}",[k,e,t,f,w,h])); out[n]['walls_'+k]=met(s,r[...,:3],nm)
        cv2.imwrite(f'{W}/s/tot_{n}_ref.png',tm(r[...,:3])[...,::-1]); cv2.imwrite(f'{W}/s/sp_{n}_ref.png',tm(r[...,3:6]*m[...,None])[...,::-1]); print(n,json.dumps(out[n]),flush=True)
    json.dump(out,open(f'{W}/compare_{mode}.json','w'),indent=1)
    ks=[k for k in next(iter(out.values())) if k!='ground_px']; print({k:tuple(round(float(np.mean([o[k][c] for o in out.values()])),3) for c in ('rmse','corr','mean')) for k in ks}, g.evaluate('LAB.errs'))
