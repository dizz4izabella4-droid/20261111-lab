import sys; from PIL import Image,ImageDraw,ImageFont; W=sys.argv[1]; F=lambda s:ImageFont.truetype(sys.argv[2],s,index=0)
P=[('A','A 従来（影なし点光源＋位置補正なし反射）'),('B','B 軽い投影（地面と正面だけ焼く＋箱補正反射）'),('CL','C 軽量（半分のライトマップ＋反射板7枚）'),('C','C 標準（向きつきライトマップ＋反射板7枚）')]; V=[('main','正面'),('low','石畳を低い目線で'),('alley','坂の小路'),('contact','鉢と軒下'),('table','家具の接地')]
def lab(im,t): d=ImageDraw.Draw(im); f=F(24); w=d.textlength(t,f); d.rectangle((0,0,w+24,40),fill=(18,21,24)); d.text((12,5),t,font=f,fill=(245,240,230)); return im
for i,(v,n) in enumerate(V):
    S=Image.new('RGB',(1928,1088),(255,255,255))
    for k,(p,t) in enumerate(P): S.paste(lab(Image.open(f'{W}/s/{v}_{p}.jpg').resize((960,540),Image.LANCZOS),t),((k%2)*968,(k//2)*548))
    S.save(f'images/{i+1:02d}_{v}.jpg',quality=90)
R=[('ref','正解（全反射を総当たりで計算）'),('C','C 標準'),('CL','C 軽量'),('B','B 軽い投影'),('A','A 従来')]
S=Image.new('RGB',(5*644-4,3*364-4),(255,255,255))
for r,v in enumerate(['main','low','alley']):
    for c,(k,t) in enumerate(R): S.paste(lab(Image.open(f'{W}/s/tot_{v}_{k}.png').convert('RGB'),t),(c*644,r*364))
S.save('images/06_vs_reference.jpg',quality=88)
