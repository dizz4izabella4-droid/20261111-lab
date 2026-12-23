from PIL import Image, ImageDraw, ImageFont
import sys, os
out=sys.argv[1]; F=ImageFont.truetype(os.path.expanduser('~/.fonts/NotoSansJP.ttf'),24); F.set_variation_by_axes([600])
N={'B':'写真の1枚板','C':'写真を壁に沿わせる','E':'壁に焼き込む','A':'立体（描いた葉）','D':'立体（写真の葉）','F':'距離で切り替え（採用案）'}
def lab(im,t):
    d=ImageDraw.Draw(im); w=d.textlength(t,font=F); d.rounded_rectangle((10,10,30+w,50),8,fill=(252,250,243)); d.text((20,12),t,font=F,fill=(34,48,28)); return im
def sheet(v,box=None,cell=(800,450)):
    W=Image.new('RGB',(cell[0]*3+16,cell[1]*2+8),'white')
    for i,m in enumerate('BCEADF'):
        im=Image.open(f'shots/{v}_{m}.jpg'); im=im.crop(box) if box else im
        W.paste(lab(im.resize(cell,Image.LANCZOS),N[m]),((i%3)*(cell[0]+8),(i//3)*(cell[1]+8)))
    W.save(f'{out}/{v}.jpg',quality=86)
sheet('near'); sheet('mid'); sheet('far',(150,200,1130,560),(800,294)); sheet('side',(0,0,800,720),(500,450))
W=Image.new('RGB',(3*640+16,480),'white')
for i,(m,t) in enumerate((('B','写真の1枚板'),('D','立体（写真の葉）'),('E','壁に焼き込む'))): W.paste(lab(Image.open(f'shots/far_{m}.jpg').crop((560,270,720,390)).resize((640,480),Image.NEAREST),t+' 4倍拡大'),(i*648,0))
W.save(f'{out}/far-zoom.jpg',quality=88)
W=Image.new('RGB',(1936,3*360+16),'white')
for j,z in enumerate(('9','11.5','14.5')):
    for i,(m,t) in enumerate((('D','立体'),('F','切り替え'),('E','焼き込み'))): W.paste(lab(Image.open(f'shots/t{z}_{m}.jpg').crop((160,90,800,450)),f'{t} {z}m'),(i*648,j*368))
W.save(f'{out}/transition.jpg',quality=86)
