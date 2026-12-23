# python3 tools/report.py … 記録（tests/*.json）と比較画（img/）から report.html を作る
import json,base64,os
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')+'/';J=lambda f:json.load(open(R+'tests/'+f));C=J('closed.json');S=J('sim.json')
img=lambda f,a:f'<figure><img src="data:image/jpeg;base64,{base64.b64encode(open(R+"img/"+f,"rb").read()).decode()}" alt="{a}"><figcaption>{a}</figcaption></figure>'
N={'固定・満額':'固定・満額','固定・最低':'固定・最低','fpsで解像度を段階切替':'解像度の段階切替','fpsで設定ごと切替':'設定ごと切替','自動調整（採用案）':'自動調整（採用）'}
def jumps(m):
    t=m['trace'];return sum(max(abs(a-b) for a,b in zip(t[i][2:],t[i-1][2:]))>.02 for i in range(1,len(t)))
closed=''.join(f"<tr{' class=on' if '採用' in N[m['name']] else ''}><th>{N[m['name']]}</th><td>{m['fps']}</td><td>{m['late']}%</td><td>{m['err']}</td><td>{jumps(m)}回</td></tr>" for m in C['res'])
use=['自動調整（採用案）','採用案＋GPU時間が読める時','固定・満額','fpsで解像度を段階切替','解像度を下げたら戻さない','fpsで設定ごと切替'];lab=['自動調整（採用）','採用＋GPU時間','固定・満額','段階切替','下げたら戻さない','設定ごと切替']
f=lambda x:f'{x:.1f}';sim=''.join(f'<tr><th>{d}</th>'+''.join(f"<td{' class=on' if '採用' in m else ''}>{f(v[m]['late'])}% ／ {v[m]['err']:.2f} ／ {v[m]['flips']:.0f}</td>" for m in use)+'</tr>' for d,v in S.items())
basis=''.join(f'<tr><th>{d}</th>'+''.join(f"<td{' class=on' if '採用' in m else ''}>{f(v[m]['late60'])}% ／ {f(v[m]['late30'])}% ／ {v[m]['held']:.0f}%</td>" for m in use)+'</tr>' for d,v in S.items() if v[use[0]]['held'])
P=J('soft.json');K=J('knobs.json');rec=lambda k:sum(x[0] for x in K[k].values())/len(K[k]);tm=lambda k:(lambda t:f"{t['中央']:.2f}（{t['四分位'][0]:.2f}〜{t['四分位'][1]:.2f}）" if t else '―')(P['時間の比'].get(k))
soft=''.join(f"<tr><th>{l}</th><td>{u}</td><td>{rec(r):.4f}</td><td>{P['色差'][k]['平均']:.4f}</td><td>{tm(k)}</td></tr>" for l,u,r,k in (('0.40','0.012','soft1','soft=0.4'),('0.15（下限）','0.030','soft2','soft=0.15'),('0（使わない）','―','soft3','soft=0')))
# 図：解像度と草麦の本数の動き
def chart():
    W,H,L,T=860,92,150,18;o='';rows=[('fpsで解像度を段階切替','解像度の段階切替'),('fpsで設定ごと切替','設定ごと切替'),('自動調整（採用案）','自動調整（採用）')]
    for j,(n,l) in enumerate(rows):
        t=next(m for m in C['res'] if m['name']==n)['trace'];y0=T+j*(H+44);X=lambda s:L+s/66*(W-L-10);Y=lambda v:y0+(1-v)*H
        for g in (0,.5,1): o+=f'<line x1="{L}" x2="{W-10}" y1="{Y(g):.1f}" y2="{Y(g):.1f}" class="g"/><text x="{L-8}" y="{Y(g)+4:.1f}" text-anchor="end">{int(g*100)}%</text>'
        o+=f'<text x="0" y="{y0+H/2+4}" class="n">{l}</text>'
        for x in t:
            if x[1]>21: o+=f'<line x1="{X(x[0]):.1f}" x2="{X(x[0]):.1f}" y1="{y0+H+2}" y2="{y0+H+10}" class="late"/>'
        for k,c in ((3,'v'),(2,'r')):
            p=[];q=None
            for i,x in enumerate(t):
                if x[k]!=q or i==len(t)-1:
                    if q is not None:p.append(f'{X(x[0]):.1f},{Y(q):.1f}')
                    p.append(f'{X(x[0]):.1f},{Y(x[k]):.1f}');q=x[k]
            o+=f'<polyline points="{" ".join(p)}" class="{c}"><title>{l}：{"解像度" if c=="r" else "草と麦の本数"}</title></polyline>'
    y=T+3*(H+44);o+=''.join(f'<text x="{L+s/66*(W-L-10):.0f}" y="{y+8}" text-anchor="middle">{s}秒</text>' for s in (0,20,40,60))
    return f'<svg viewBox="0 0 {W} {y+14}" role="img" aria-label="66秒の道での解像度と草麦の本数の動き">{o}</svg>'
t=open(R+'tools/report-body.html').read()
for a,b in {'{{closed}}':closed,'{{sim}}':sim,'{{basis}}':basis,'{{soft}}':soft,'{{simhead}}':''.join(f'<th>{x}</th>' for x in lab),'{{chart}}':chart(),'{{same}}':img('compare-same-view.jpg','同じ場所・同じ時刻・同じ画角。左から固定の満額、段階切替、自動調整、固定の最低'),'{{crop}}':img('compare-crop.jpg','中央を等倍で切り出したもの。12秒の自動調整は最低まで下がっていて、右の麦が細く緑寄りに見える'),'{{moment}}':img('switch-moment.jpg','画質が変わる瞬間。カメラを止め、画質だけを1コマ分変えて比べた。一番下は画質を変えずに1コマ歩いた時の差')}.items(): t=t.replace(a,b)
open(R+'report.html','w').write(t);print(len(t)//1000,'KB')
