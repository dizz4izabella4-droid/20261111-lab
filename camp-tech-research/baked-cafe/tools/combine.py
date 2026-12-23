#!/usr/bin/env python3
"""combine.py <bakedir> <outdir> <mix.json> : mixes sky+lamp layers, light denoise, writes 8-bit maps + float LM for the reference tracer."""
import sys,json,numpy as np,cv2,os
b,o,m=sys.argv[1:4]; mix=json.load(open(m)); os.makedirs(o,exist_ok=True); pages=[(1024,1024),(512,512),(512,256),(512,256)]; rep={}
for g,(w,h) in enumerate(pages):
    a=np.fromfile(f'{b}/E_{g}.f32',np.float32).reshape(h,w,13); sky=mix['sky']; lc=np.array(mix['lamp'],np.float32); wl=float(lc@[.2126,.7152,.0722])
    E=a[...,:3]*sky+a[...,3:6]*lc; D=a[...,6:9]*sky+a[...,9:12]*wl; L=(E@np.array([.2126,.7152,.0722],np.float32))
    M=D/np.maximum(L,1e-6)[...,None]; ln=np.linalg.norm(M,axis=2,keepdims=True); M*=np.minimum(1,1/np.maximum(ln,1e-6))
    if g<2: np.dstack([E,M]).astype(np.float32).tofile(f'{b}/LM_{g}.f32')
    rng_=mix['range'][g]; q=np.sqrt(np.clip(E/rng_,0,1))*255; q=np.floor(q+np.random.default_rng(1).random(q.shape[:2])[...,None]).clip(0,255).astype(np.uint8)
    # PNG v flips: runtime uses flipY=false, row0 = v0
    cv2.imwrite(f'{o}/lm{g}.webp',q[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,97]); cv2.imwrite(f'{o}/lm{g}.png',q[...,::-1])
    d=((M*.5+.5)*255).round().clip(0,255).astype(np.uint8); cv2.imwrite(f'{o}/dir{g}.webp',d[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,90])
    rep[g]=dict(p50=float(np.median(L[a[...,12]>0])),p99=float(np.percentile(L[a[...,12]>0],99)),max=float(L.max()),png=os.path.getsize(f'{o}/lm{g}.png'),webp=os.path.getsize(f'{o}/lm{g}.webp'),dir=os.path.getsize(f'{o}/dir{g}.webp'))
np.array(list(mix['lampRadiance'])+[sky]+list(mix['sea']),np.float32).tofile(f'{b}/look.f32'); print(json.dumps(rep,indent=0))
