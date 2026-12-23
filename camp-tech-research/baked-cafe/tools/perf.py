"""perf.py WORK : draw calls, triangles, memory (computed), CPU software-raster time, flicker while walking, input tests. No GPU here."""
import sys,json,base64,statistics as st,numpy as np,os; from playwright.sync_api import sync_playwright
W=sys.argv[1]; URL='file://'+os.path.abspath('index.html'); R={}; AR=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
dec=lambda s,w,h:np.frombuffer(base64.b64decode(s),np.float16).reshape(h,w,4)[...,:3].astype(np.float32)
CF={'A':"LAB.preset('A')",'B':"LAB.preset('B')",'C':"LAB.preset('C')",'CL':"LAB.preset('CL')",'C_env':"LAB.preset('C',{refl:'env',taps:1})",'C_box1':"LAB.preset('C',{refl:'box',taps:1})",'C_card1':"LAB.preset('C',{taps:1})",'C_card5':"LAB.preset('C',{taps:5})",'C_noRefl':"LAB.preset('C',{refl:'none'})",'C_noDir':"LAB.preset('C',{light:'lm'})"}
with sync_playwright() as p:
    b=p.chromium.launch(args=AR); req=[]; c=b.new_context(viewport=dict(width=960,height=540)); g=c.new_page(); g.on('request',lambda r:req.append(r.url)); g.goto(URL); g.wait_for_function('window.LAB&&LAB.ready',timeout=180000); g.evaluate('LAB.hold=true'); R['memory_MB']=g.evaluate('LAB.mem'); R['shadow_pass']=g.evaluate('LAB.shadowCalls()')
    T={k:{} for k in CF}; T['A_shadowEveryFrame']={}
    for v in 'main','low','alley':
        g.evaluate(f"LAB.setView('{v}')"); acc={k:[] for k in T}
        for k,e in CF.items(): g.evaluate(e+';LAB.time(640,360,1)')
        for rep in range(9):
            for k,e in CF.items(): acc[k]+=g.evaluate(e+';LAB.time(640,360,1)')
            acc['A_shadowEveryFrame']+=g.evaluate("LAB.preset('A');LAB.time(640,360,1,true)")
        for k in T: T[k][v]=round(st.median(acc[k]),1)
        for k in 'A','C': R.setdefault('draw',{})[f'{v}_{k}']=g.evaluate(f"LAB.preset('{k}');LAB.shot(960,540)")
    R['cpu_ms_640x360']=T; R['cpu_ratio_to_A']={k:round(float(np.mean([T[k][v]/T['A'][v] for v in T[k]])),2) for k in T}
    # flicker: second difference over three frames 2 cm apart, ground+walls, tone mapped, at 6 places on the walk
    tm=lambda x:np.clip((x*2.1)*(2.51*(x*2.1)+.03)/((x*2.1)*(2.43*(x*2.1)+.59)+.14),0,1)**(1/2.2)*255
    g.evaluate('LAB.resetRT()'); F={}
    for k in 'A','B','C','CL','C_env','C_card1':
        q=[]
        for i in range(6):
            f=[]
            for j in range(3): f.append(tm(dec(g.evaluate("([e,t])=>{eval(e);const [a,b]=LAB.pathAt(t);LAB.cam([a[0],1.55,a[1]],[b[0],b[1],b[2]],52);return LAB.linear(480,270,1)}",[CF[k],.1+i*.14+j*.0012]),480,270)).mean(2))
            d=np.abs(f[0]-2*f[1]+f[2]); q.append((d.mean(),np.percentile(d,99.5)))
        F[k]=[round(float(x),2) for x in np.mean(q,0)]
    R['flicker_mean_p99.5']=F
    # walk the whole path with real collision; NaN / black / GL error scan
    bad=g.evaluate("""()=>{let n=0;LAB.preset('C');for(let i=0;i<60;i++){const [a,b]=LAB.pathAt(i/60);if(!LAB.free(a[0],a[1])&&i>0)n++;LAB.cam([a[0],1.55,a[1]],b,52);LAB.linear(96,54,1)}return n}"""); R['path_blocked_points']=bad
    nan=0
    for i in range(24):
        x=dec(g.evaluate("t=>{LAB.preset('C');const [a,b]=LAB.pathAt(t);LAB.cam([a[0],1.55,a[1]],b,52);return LAB.linear(240,135,1)}",i/24),240,135); nan+=int((~np.isfinite(x)).sum())
    R['nan_pixels']=nan; R['gl_error']=g.evaluate('LAB.glError()'); R['js_errors']=g.evaluate('LAB.errs'); R['external_requests']=[u for u in req if not u.startswith(('file:','data:','blob:'))]
    # input
    g.evaluate("LAB.resetRT();LAB.setView('main');LAB.hold=false"); s=lambda:g.evaluate('LAB.state'); I={}
    for key,ax,sg in (('w','z',-1),('s','z',1),('a','x',-1),('d','x',1)):
        g.evaluate("LAB.cam([0,1.5,6],[0,1.4,0],52)"); a=s(); g.keyboard.down(key); g.wait_for_timeout(900); g.keyboard.up(key); q=s(); I['key_'+key]=bool((q[ax]-a[ax])*sg>.05)
    a=s(); g.mouse.move(500,300); g.mouse.down(); g.mouse.move(620,340,steps=4); g.mouse.up(); q=s(); I['mouse_look']=q['yaw']!=a['yaw'] and q['pitch']!=a['pitch']
    g.evaluate("LAB.cam([0,1.5,1],[0,1.4,0],52)"); g.keyboard.down('w'); g.wait_for_timeout(1500); g.keyboard.up('w'); I['stops_at_wall']=bool(s()['z']>=.31); g.get_by_role('button',name='自動で歩く').click(); g.wait_for_timeout(1200); I['auto_walk']=s()['auto']>0; g.get_by_role('button',name='AとCを並べる').click(); g.wait_for_timeout(500); I['split']=g.evaluate("!document.querySelector('#wipe').hidden"); c.close()
    c=b.new_context(viewport=dict(width=390,height=844),has_touch=True,is_mobile=True,device_scale_factor=2); g=c.new_page(); g.goto(URL); g.wait_for_function('window.LAB&&LAB.ready',timeout=180000); I['mobile_default']=g.evaluate('LAB.state.cur'); cd=c.new_cdp_session(g); g.evaluate("LAB.cam([0,1.5,6],[0,1.4,0],52)")
    def touch(a,b_,ms=900):
        cd.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=a[0],y=a[1])])); cd.send('Input.dispatchTouchEvent',dict(type='touchMove',touchPoints=[dict(x=b_[0],y=b_[1])])); g.wait_for_timeout(ms); r=g.evaluate('LAB.state'); cd.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[])); return r
    for n,d,ax,sg in (('up',(0,-60),'z',-1),('down',(0,60),'z',1),('left',(-60,0),'x',-1),('right',(60,0),'x',1)):
        g.evaluate("LAB.cam([0,1.5,6],[0,1.4,0],52)"); a=g.evaluate('LAB.state'); q=touch((90,680),(90+d[0],680+d[1])); I['touch_'+n]=bool((q[ax]-a[ax])*sg>.03)
    a=g.evaluate('LAB.state'); q=touch((300,400),(340,430),200); I['touch_look']=q['yaw']!=a['yaw']; g.wait_for_timeout(400); g.screenshot(path=f'{W}/s/mobile.png'); R['input']=I; b.close()
R['html_MB']=round(os.path.getsize('index.html')/1e6,2); json.dump(R,open(f'{W}/perf.json','w'),indent=1,ensure_ascii=False); print(json.dumps(R,ensure_ascii=False))
