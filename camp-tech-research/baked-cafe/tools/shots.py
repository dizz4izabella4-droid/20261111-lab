import sys,asyncio,json; from playwright.sync_api import sync_playwright
# shots.py out presets views [w h]
out,ps,vs=sys.argv[1:4]; w,h=(int(x) for x in (sys.argv[4:6] or (960,540)))
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); g=b.new_page(viewport=dict(width=w,height=h)); L=[]; g.on('console',lambda m:L.append(m.text)); g.on('pageerror',lambda e:L.append(str(e)))
    g.goto('file:///home/claude/20261111-lab/camp-tech-research/baked-cafe/index.html'); 
    try: g.wait_for_function('window.LAB&&(LAB.ready||LAB.errs.length)',timeout=180000)
    except Exception as e: print(e)
    print(L[:4],g.evaluate('LAB.errs.slice(0,3)')); g.evaluate('LAB.hold=true')
    for v in vs.split(','):
        for q in ps.split(','):
            d=g.evaluate("([q,v,w,h])=>{LAB.preset(q);LAB.setView(v);const s=LAB.shot(w,h);return [s,document.querySelector('#c').toDataURL('image/jpeg',.93)]}",[q,v,w,h]); import base64; open(f'{out}/{v}_{q}.jpg','wb').write(base64.b64decode(d[1].split(',')[1])); print(v,q,d[0])
    print(json.dumps(g.evaluate('LAB.mem')),g.evaluate('LAB.errs.slice(0,3)'),g.evaluate('LAB.glError()'))
