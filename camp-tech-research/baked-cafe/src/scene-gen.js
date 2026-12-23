// Scene generator. Pure JS (no three.js): the same file feeds the C baker (node) and the browser,
// so lightmap UVs always match. Units: metres. x right, y up, z toward the street.
export const MAT = { stoneA:0, stoneB:1, paint:2, pave:3, road:4, kerb:5, slate:6, metal:7, zinc:8, wood:9,
  plaster:10, floor:11, ceramic:12, leaf:13, lamp:14, dress:15, sea:16, trim:17, cloth:18, rug:19, probe:20, glass:21 };
export const PAGES = [ { name:'ext', size:1024 }, { name:'int', size:512 }, { name:'projG', w:512, h:256 }, { name:'projF', w:512, h:256 } ];
// Fixed lights. Never moved at run time (that is the condition that makes baking valid).
export const LIGHTS = [
  { p:[-1.95,2.02,-1.55], r:.10 }, { p:[-.05,2.15,-2.7], r:.10 }, { p:[1.35,2.02,-1.55], r:.10 }, { p:[2.45,2.10,-2.5], r:.10 },
  { p:[4.62,2.93,-1.3], r:.07 } ];
// planar maps used by the light-weight method: world = o + s*u + t*v
export const PROJ = { ground:{ x0:-6, x1:7.2, z0:0, z1:6.6, lift:.004 }, facade:{ x0:-6, x1:4.2, y0:0, y1:5.1, z:.135 } };
export const AX = [4.2, 7.2]; // alley x range
export const groundY = (x, z) => z < 0 ? z * .06 : z < 3.2 ? -.02 * z : z < 3.36 ? -.064 : -.184 + Math.min(.04, (z - 3.36) * .012);

const V = { add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],
  dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
  len:a=>Math.hypot(...a), norm:a=>{const l=Math.hypot(...a)||1;return[a[0]/l,a[1]/l,a[2]/l]} };

export function buildScene() {
  let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const charts = []; // {page,w,h(m),dens, verts:[{p,n,uv,cu,cv}], idx, mat, col}
  let M = null;      // current transform {yaw,t}
  const tp = p => { if (!M) return p; const c=Math.cos(M.yaw), q=Math.sin(M.yaw); return [c*p[0]+q*p[2]+M.t[0], p[1]+M.t[1], -q*p[0]+c*p[2]+M.t[2]]; };
  const tn = p => { if (!M) return p; const c=Math.cos(M.yaw), q=Math.sin(M.yaw); return [c*p[0]+q*p[2], p[1], -q*p[0]+c*p[2]]; };
  let TAG = 0, D = 1, COL = [1,1,1];
  // planar chart: polys are convex polygons in (u,v) metres on plane o + u*U + v*V
  function planar(mat, page, o, U, W, polys, opt = {}) {
    U = V.norm(U); W = V.norm(W); const n = V.norm(V.cross(U, W));
    let a=1e9,b=1e9,c=-1e9,d=-1e9; polys.forEach(P=>P.forEach(([u,v])=>{a=Math.min(a,u);b=Math.min(b,v);c=Math.max(c,u);d=Math.max(d,v)}));
    const verts=[], idx=[];
    polys.forEach(P=>{ const k=verts.length; P.forEach(([u,v])=>{ const p=V.add(o,V.add(V.mul(U,u),V.mul(W,v)));
        verts.push({ p:tp(p), n:tn(n), uv:opt.local?[u-a,v-b]:[V.dot(p,U),V.dot(p,W)], cu:(u-a)/(c-a), cv:(v-b)/(d-b) }); });
      for(let i=2;i<P.length;i++) idx.push(k,k+i-1,k+i); });
    charts.push({ tag:TAG, mat, page, w:c-a, h:d-b, dens:D*(opt.d||1), verts, idx, col:opt.col||COL });
  }
  const rect=(u0,v0,u1,v1)=>[[u0,v0],[u1,v0],[u1,v1],[u0,v1]];
  const quad=(mat,page,p,eu,ev,opt)=>planar(mat,page,p,eu,ev,[rect(0,0,V.len(eu),V.len(ev))],opt);
  function box(mat,page,a,b,opt={}) { const [x0,y0,z0]=a,[x1,y1,z1]=b,X=x1-x0,Y=y1-y0,Z=z1-z0,k=opt.skip||'';
    if(!k.includes('F'))quad(mat,page,[x0,y0,z1],[X,0,0],[0,Y,0],opt); if(!k.includes('K'))quad(mat,page,[x1,y0,z0],[-X,0,0],[0,Y,0],opt);
    if(!k.includes('R'))quad(mat,page,[x1,y0,z1],[0,0,-Z],[0,Y,0],opt); if(!k.includes('L'))quad(mat,page,[x0,y0,z0],[0,0,Z],[0,Y,0],opt);
    if(!k.includes('T'))quad(mat,page,[x0,y1,z1],[X,0,0],[0,0,-Z],opt); if(!k.includes('B'))quad(mat,page,[x0,y0,z0],[X,0,0],[0,0,Z],opt); }
  // rectangular wall with rectangular holes, one chart
  function wall(mat,page,o,U,W,w,h,holes,opt) { const xs=[...new Set([0,w,...holes.flatMap(q=>[q[0],q[2]])])].sort((a,b)=>a-b), ys=[...new Set([0,h,...holes.flatMap(q=>[q[1],q[3]])])].sort((a,b)=>a-b), P=[];
    for(let i=0;i<xs.length-1;i++)for(let j=0;j<ys.length-1;j++){ const cx=(xs[i]+xs[i+1])/2, cy=(ys[j]+ys[j+1])/2;
      if(!holes.some(q=>cx>q[0]&&cx<q[2]&&cy>q[1]&&cy<q[3])) P.push(rect(xs[i],ys[j],xs[i+1],ys[j+1])); }
    planar(mat,page,o,U,W,P,opt); }
  function lathe(mat,page,cx,cy,cz,prof,seg,opt={}) { const verts=[],idx=[]; let L=[0],rm=0; prof.forEach((q,i)=>{rm=Math.max(rm,q[0]);if(i)L.push(L[i-1]+Math.hypot(q[0]-prof[i-1][0],q[1]-prof[i-1][1]))}); const H=L.at(-1);
    prof.forEach((q,i)=>{ const a=prof[Math.max(0,i-1)],b=prof[Math.min(prof.length-1,i+1)]; const nr=b[1]-a[1],ny=-(b[0]-a[0]);
      for(let k=0;k<=seg;k++){ const t=k/seg*Math.PI*2,c=Math.cos(t),q2=-Math.sin(t); const n=V.norm([c*nr,ny,q2*nr]);
        verts.push({p:tp([cx+c*q[0],cy+q[1],cz+q2*q[0]]),n:tn(n),uv:[k/seg*Math.PI*2*rm,L[i]],cu:k/seg,cv:L[i]/H}); } });
    for(let i=0;i<prof.length-1;i++)for(let k=0;k<seg;k++){const a=i*(seg+1)+k,b=a+1,c=a+seg+1,d=c+1; idx.push(a,b,d,a,d,c);}
    charts.push({tag:TAG,mat,page,w:Math.PI*2*rm,h:H,dens:D*(opt.d||1),verts,idx,col:opt.col||COL}); }
  function tube(mat,page,a,b,r,seg=6,opt={}) { const d=V.norm(V.sub(b,a)),L=V.len(V.sub(b,a)); const u=V.norm(V.cross(Math.abs(d[1])>.9?[1,0,0]:[0,1,0],d)),w=V.cross(d,u),verts=[],idx=[];
    for(let i=0;i<2;i++)for(let k=0;k<=seg;k++){const t=k/seg*6.2831853,n=V.add(V.mul(u,Math.cos(t)),V.mul(w,Math.sin(t))); verts.push({p:tp(V.add(V.add(a,V.mul(d,L*i)),V.mul(n,r))),n:tn(n),uv:[k/seg*6.283*r,L*i],cu:k/seg,cv:i});}
    for(let k=0;k<seg;k++){const p=k,q=k+1,c=k+seg+1,e=c+1; idx.push(p,q,e,p,e,c);} charts.push({tag:TAG,mat,page,w:6.283*r,h:L,dens:D*(opt.d||1),verts,idx,col:opt.col||COL}); }
  const {stoneA,stoneB,paint,pave,road,kerb,slate,metal,zinc,wood,plaster,floor,ceramic,leaf,lamp,dress,sea,trim,cloth,rug,probe,glass}=MAT;
  const E=0,I=1;

  /* ---------- ground ---------- */
  D=1.25; quad(pave,E,[-6,-.064,3.2],[13.2,0,0],[0,.064,-3.2]);
  D=.45;  quad(pave,E,[-9,-.064,3.2],[3,0,0],[0,.064,-3.2]);
  D=.8;   quad(pave,E,[AX[0],0,0],[3,0,0],[0,-.84,-14]);
  D=.7; for(let x=-9;x<7.2;x+=.9) box(kerb,E,[x,-.22,3.19],[Math.min(7.2,x+.9),-.064,3.36],{skip:'KBLR',col:[.85+rnd()*.3,.85+rnd()*.3,.85+rnd()*.3]});
  D=.5; quad(road,E,[-9,-.144,6.7],[16.2,0,0],[0,-.04,-3.34]); D=.35; quad(road,E,[-9,-.144,9.5],[16.2,0,0],[0,0,-2.8]);
  /* ---------- enclosing walls (seen mostly in reflections / when turning round) ---------- */
  D=.4; quad(stoneB,E,[7.2,-.2,9.5],[-16.2,0,0],[0,2.6,0]); box(dress,E,[-9,2.4,9.4],[7.2,2.52,9.8],{skip:'LRF',d:.6});
  quad(stoneB,E,[-9,-.2,9.5],[0,0,-9.5],[0,3,0]);
  wall(stoneA,E,[7.2,-1,-14],[0,0,1],[0,1,0],23.5,5.6,[[11.2,2,12.1,3.4],[16.2,2,17.1,3.4]],{d:1.5});
  for(const z of [-2.8,2.2]) { quad(slate,E,[7.42,.6,z-.4],[0,0,1.7],[0,2.2,0],{col:[.18,.2,.24]}); box(dress,E,[7.02,.88,z-.08],[7.2,1,z+.98]); box(dress,E,[7.1,2.4,z-.12],[7.2,2.62,z+1.02]); box(trim,E,[7.27,1,z+.42],[7.32,2.4,z+.48],{d:.8}); box(trim,E,[7.27,1.68,z],[7.32,1.73,z+.9],{d:.8}); }
  tube(metal,E,[7.1,-.1,.9],[7.1,4.6,.9],.055,8,{col:[.5,.5,.5]});
  // dark skirts just behind every wall foot: hides hairline cracks between wall and ground
  { const o={col:[.25,.25,.25],d:.12}; quad(slate,E,[-9,-.4,-.012],[13.2,0,0],[0,.44,0],o); quad(slate,E,[4.188,-1.3,0],[0,0,-14],[0,1.3,0],o); quad(slate,E,[7.212,-1.3,-14],[0,0,23.5],[0,1.32,0],o); quad(slate,E,[-9.012,-.4,9.5],[0,0,-9.5],[0,.42,0],o); quad(slate,E,[7.2,-.4,9.512],[-16.2,0,0],[0,.42,0],o); }
  /* ---------- cafe outer walls ---------- */
  D=1; const up=[[-2.5,3.7,-1.55,5.0],[1.3,3.7,2.25,5.0]];
  wall(stoneA,E,[-4,0,0],[1,0,0],[0,1,0],8.2,5.4,[[1.1,0,6.9,3.0],...up.map(q=>[q[0]+4,q[1],q[2]+4,q[3]])]);
  D=.7; wall(stoneA,E,[AX[0],-1,0],[0,0,-1],[0,1,0],14,6.4,[[2.4,2,3.2,3.4],[6.4,2,7.2,3.4]]);
  for(const z of [-2.4,-6.4]) { quad(slate,E,[4.02,.6,z+.4],[0,0,-1.6],[0,2.2,0],{col:[.2,.22,.26]}); box(dress,E,[4.2,.88,z-.88],[4.3,1,z+.08]); box(trim,E,[4.08,1,z-.43],[4.13,2.4,z-.37]); }
  { const P=[[0,0],[14,0],[7,3.4]]; planar(stoneA,E,[AX[0],5.4,0],[0,0,-1],[0,1,0],[P],{d:.6}); }
  D=.9; for(const q of up){ const [x0,y0,x1,y1]=q; box(dress,E,[x0-.12,y0-.13,-.02],[x1+.12,y0,.09]); box(dress,E,[x0-.14,y1,-.02],[x1+.14,y1+.22,.025]);
    quad(dress,E,[x0,y0,0],[0,0,-.16],[0,1.3,0]); quad(dress,E,[x1,y0,-.16],[0,0,.16],[0,1.3,0]); quad(dress,E,[x0,y1,-.16],[x1-x0,0,0],[0,0,.16]);
    const z=-.13; for(const a of [x0,x1-.06,(x0+x1)/2-.02]) box(trim,E,[a,y0,z-.03],[a+(a==(x0+x1)/2-.02?.04:.06),y1,z+.03],{skip:'KTB'}); for(const b of [y0,y1-.06,(y0+y1)/2-.03]) box(trim,E,[x0,b,z-.03],[x1,b+.06,z+.04],{skip:'KLR'});
    quad(slate,E,[x0-.5,y0-.5,-.7],[x1-x0+1,0,0],[0,2.2,0],{col:[.09,.09,.11],d:.5}); for(const a of [x0+.04,x1-.3]) for(let k=0;k<4;k++) quad(cloth,E,[a+k*.065,y0+.02,-.2-(k%2)*.03],[.065,0,(k%2)?.03:-.03],[0,1.25,0]); }
  // roof, gutter, chimney
  D=.6; quad(slate,E,[-4.1,5.36,.24],[8.45,0,0],[0,2.6,-2.9]); quad(stoneA,E,[-4.1,5.36,.0],[8.45,0,0],[0,0,.24],{d:1.6}); box(metal,E,[-4.1,5.32,.2],[4.35,5.43,.33],{col:[.6,.6,.6]});
  box(stoneA,E,[-3.9,6.4,-2.6],[-2.8,8.3,-1.8],{skip:'B',d:.6}); lathe(rug,E,-3.6,8.3,-2.2,[[.13,0],[.11,.45],[.13,.5]],10); lathe(rug,E,-3.1,8.3,-2.2,[[.13,0],[.11,.35],[.13,.4]],10);
  D=1; for(const x of [-3.88,4.08]) { tube(metal,E,[x,groundY(x,.1),.1],[x,5.34,.1],.05,10); for(const y of [.5,2.1,3.8]) lathe(metal,E,x,y,.1,[[.05,0],[.068,.01],[.068,.07],[.05,.08]],10); }
  // left neighbour
  D=.7; wall(stoneB,E,[-9,0,0],[1,0,0],[0,1,0],5,3.3,[[3.75,0,4.65,2.1],[1.4,1.1,2.3,2.4]]); quad(slate,E,[-9,3.26,.2],[5.0,0,0],[0,2,-2.4]); box(metal,E,[-9,3.2,.16],[-3.99,3.31,.28]);
  quad(stoneA,E,[-4,3.2,-3],[0,0,3],[0,2.2,0]); quad(stoneB,E,[-4,3.2,0],[0,0,-.3],[0,.4,0]);
  box(paint,E,[-5.27,.0,-.2],[-4.33,1.74,-.14],{skip:'KLR',col:[.42,.5,.66]}); box(trim,E,[-5.25,1.72,-.2],[-4.35,2.1,-.13],{skip:'KLR'}); quad(slate,E,[-5.12,1.8,-.125],[.68,0,0],[0,.22,0],{col:[.2,.2,.23]});
  for(const y of [.2,1.0]) for(const x of [-5.1,-4.75]) box(paint,E,[x,y,-.14],[x+.28,y+.6,-.12],{skip:'K',col:[.42,.5,.66]});
  box(dress,E,[-5.42,2.1,-.02],[-4.18,2.42,.03]); box(dress,E,[-5.3,-.02,-.2],[-4.3,.07,.06]); quad(dress,E,[-5.25,0,0],[0,0,-.2],[0,2.1,0]); quad(dress,E,[-4.35,0,-.2],[0,0,.2],[0,2.1,0]);
  box(dress,E,[-7.7,.98,-.02],[-6.6,1.1,.07]); quad(slate,E,[-8.1,.7,-.32],[1.9,0,0],[0,2.1,0],{col:[.12,.12,.15]}); for(const x of [-7.6,-7.17,-6.76]) box(trim,E,[x,1.1,-.14],[x+.06,2.4,-.08],{skip:'K'}); for(const y of [1.1,1.72,2.34]) box(trim,E,[-7.6,y,-.14],[-6.7,y+.06,-.07],{skip:'K'});
  quad(dress,E,[-7.6,1.1,0],[0,0,-.3],[0,1.3,0]); quad(dress,E,[-6.7,1.1,-.3],[0,0,.3],[0,1.3,0]); quad(dress,E,[-7.6,2.4,-.3],[.9,0,0],[0,0,.3]);
  /* ---------- painted shopfront ---------- */
  D=1.15; for(const sx of [-1,1]) { const L=(a,b)=>sx<0?[-b,-a]:[a,b]; let q=L(.55,2.9);
    box(paint,E,[q[0],0,-.14],[q[1],.62,.06],{skip:'KB'}); box(paint,E,[q[0],.62,-.16],[q[1],.68,.13]); box(paint,E,[q[0],0,.06],[q[1],.1,.085],{skip:'KB'});
    for(const [a,b] of [[.68,1.62],[1.76,2.62]]) { q=L(a,b); const F=[[q[0],.16,q[1],.2],[q[0],.5,q[1],.54],[q[0],.2,q[0]+.04,.5],[q[1]-.04,.2,q[1],.5]]; F.forEach(f=>box(paint,E,[f[0],f[1],.06],[f[2],f[3],.08],{skip:'K',d:.8})); }
    q=L(2.68,2.9); box(paint,E,[q[0],.68,-.14],[q[1],2.5,.1],{skip:'KBT'}); q=L(2.66,2.92); box(paint,E,[q[0],2.36,-.05],[q[1],2.44,.13]); q=L(.55,.66); box(paint,E,[q[0],.68,-.14],[q[1],2.5,.06],{skip:'KBT'});
    q=L(1.64,1.7); box(paint,E,[q[0],.68,-.06],[q[1],2.5,.05],{skip:'BT'}); q=L(.66,2.68); box(paint,E,[q[0],1.93,-.05],[q[1],1.98,.045]);
    // arched heads
    for(const [a,b] of [[.66,1.64],[1.7,2.68]]) { q=L(a,b); const cx=(q[0]+q[1])/2,r=(q[1]-q[0])/2,P=[],N=10; for(let i=0;i<N;i++){const t0=Math.PI*(1-i/N),t1=Math.PI*(1-(i+1)/N),f=t=>[cx+r*Math.cos(t),2.0+.47*Math.sin(t)]; const A=f(t0),B=f(t1); P.push([A,B,[B[0],2.5],[A[0],2.5]]);
        if(i%1==0){ const o=[A[0],A[1],-.03],e=[B[0]-A[0],B[1]-A[1],0]; quad(paint,E,[A[0],A[1],-.03],e,[0,0,.065],{d:.5}); } }
      planar(paint,E,[0,0,.035],[1,0,0],[0,1,0],P); }
    q=L(2.62,2.94); box(paint,E,[q[0],2.5,-.14],[q[1],3.02,.2],{skip:'K'}); q=L(2.6,2.96); box(paint,E,[q[0],3.02,-.1],[q[1],3.12,.34]); }
  box(paint,E,[-2.62,2.5,-.14],[2.62,2.9,.1],{skip:'KLR'}); box(paint,E,[-2.62,2.9,-.14],[2.62,2.96,.26],{skip:'KLR'}); box(paint,E,[-2.62,2.96,-.14],[2.62,3.02,.33],{skip:'KLR'}); quad(slate,E,[-2.96,3.02,.36],[5.92,0,0],[0,.12,-.36],{col:[.6,.62,.68]});
  // recessed door
  quad(paint,E,[-.55,0,.0],[0,0,-.62],[0,2.5,0]); quad(paint,E,[.55,0,-.62],[0,0,.62],[0,2.5,0]); quad(paint,E,[-.55,2.5,-.62],[1.1,0,0],[0,0,.62]); box(dress,E,[-.62,-.02,-.62],[.62,.112,.14],{skip:'KB'});
  wall(paint,E,[-.45,.1,-.6],[1,0,0],[0,1,0],.9,1.98,[[.14,.92,.41,1.86],[.49,.92,.76,1.86]]); quad(paint,E,[.45,.1,-.66],[-.9,0,0],[0,1.98,0]); // back
  charts.pop(); wall(paint,I,[.45,.1,-.66],[-1,0,0],[0,1,0],.9,1.98,[[.14,.92,.41,1.86],[.49,.92,.76,1.86]]);
  box(paint,E,[-.55,2.08,-.66],[.55,2.16,-.56]); for(const x of [-.55,.45]) box(paint,E,[x,.1,-.66],[x+.1,2.08,-.56],{skip:'K'}); for(const x of [-.33,.05]) box(paint,E,[x,.2,-.6],[x+.28,.82,-.575],{skip:'K'});
  box(metal,E,[-.12,.93,-.6],[.12,.985,-.585],{skip:'K',col:[3,2.1,.9]}); lathe(metal,E,-.385,1.02,-.555,[[.0,-.03],[.03,-.02],[.03,.02],[0,.03]],8,{col:[3,2.1,.9]});
  /* ---------- interior ---------- */
  D=1; const X0=-3.3,X1=3.3,Z0=-4.4,Z1=-.14,Y0=.1,Y1=2.75;
  quad(floor,I,[X0,Y0,Z1],[X1-X0,0,0],[0,0,Z0-Z1]); quad(plaster,I,[X0,Y1,Z0],[X1-X0,0,0],[0,0,Z1-Z0],{d:.6,col:[1.05,1.02,.98]}); quad(plaster,I,[X0,Y0,Z0],[X1-X0,0,0],[0,Y1-Y0,0]); quad(plaster,I,[X0,Y0,Z1],[0,0,Z0-Z1],[0,Y1-Y0,0]); quad(plaster,I,[X1,Y0,Z0],[0,0,Z1-Z0],[0,Y1-Y0,0]);
  for(const sx of [-1,1]) { const a=sx<0?-2.9:.55; quad(plaster,I,[a+2.35,Y0,Z1-.01],[-2.35,0,0],[0,.55,0],{d:.6}); quad(plaster,I,[a+2.35,2.5,Z1-.01],[-2.35,0,0],[0,.25,0],{d:.6}); }
  box(wood,I,[-2.6,Y0,-3.5],[2.9,1.02,-3.05],{skip:'KB',d:.8,col:[.62,.5,.42]}); box(wood,I,[-2.7,1.02,-3.55],[3.0,1.08,-3.0],{d:.8});
  for(const y of [1.35,1.72,2.09]) { box(wood,I,[-2.2,y,-4.38],[2.7,y+.035,-4.12],{d:.7,skip:'K',col:[.7,.55,.45]}); for(let x=-2.1;x<2.6;x+=.13+rnd()*.12){ const h=.09+rnd()*.15,r=.035+rnd()*.03,c=[[.9,.86,.78],[.55,.4,.28],[.3,.42,.4],[.75,.6,.4],[.35,.3,.28]][rnd()*5|0]; lathe(ceramic,I,x,y+.035,-4.24,[[r*.9,0],[r,.02],[r,h*.75],[r*.6,h],[0,h]],7,{col:c,d:.7}); } }
  for(let x=-2.3;x<2.7;x+=.2+rnd()*.35){ const h=.07+rnd()*.16,r=.04+rnd()*.05; lathe(ceramic,I,x,1.08,-3.25+rnd()*.12,[[r*.8,0],[r,h*.5],[r*.7,h],[0,h]],8,{col:[[.95,.92,.86],[.4,.45,.42],[.8,.62,.4],[.95,.92,.86]][rnd()*4|0],d:.7}); }
  for(const [x,y,w,h] of [[-3.0,1.5,.38,.52],[3.02-.02,1.45,.3,.6]]) { box(wood,I,[x-w/2,y,-4.4],[x+w/2,y+h,-4.36],{skip:'K',col:[.25,.2,.17]}); }
  for(const [z,y,w,h] of [[-1.3,1.35,.5,.62],[-2.4,1.5,.4,.5]]) { box(wood,I,[-3.3,y,z-w/2],[-3.26,y+h,z+w/2],{skip:'L',col:[.2,.17,.15]}); quad(cloth,I,[-3.255,y+.05,z+w/2-.05],[0,0,-(w-.1)],[0,h-.1,0],{col:[.75,.7,.6]}); }
  const chair=(x,z,yaw,y,page,mt,col)=>{ M={yaw,t:[x,y,z]}; const o={col,d:.75}; box(mt,page,[-.2,.43,-.2],[.2,.465,.2],o); for(const [a,b] of [[-.18,.18],[.18,.18]]) box(mt,page,[a-.017,0,b-.017],[a+.017,.43,b+.017],{...o,skip:'TB'}); for(const a of [-.18,.18]) box(mt,page,[a-.017,0,-.197],[a+.017,.88,-.163],{...o,skip:'B'}); box(mt,page,[-.18,.78,-.195],[.18,.87,-.165],o); for(const a of [-.09,0,.09]) box(mt,page,[a-.012,.465,-.187],[a+.012,.78,-.17],{...o,skip:'TB'}); for(const h of [.2]) { box(mt,page,[-.18,h,.17],[.18,h+.025,.19],{...o,skip:'LR'}); box(mt,page,[-.19,h,-.17],[-.17,h+.025,.17],{...o,skip:'FK'}); box(mt,page,[.17,h,-.17],[.19,h+.025,.17],{...o,skip:'FK'}); } M=null; };
  const cup=(x,y,z,page)=>{ lathe(ceramic,page,x,y,z,[[.03,0],[.04,.03],[.042,.09],[.037,.09],[.034,.02],[0,.02]],10,{col:[.98,.96,.92],d:1.2}); lathe(ceramic,page,x,y,z,[[.07,.012],[.05,.004],[.0,.004]].reverse(),12,{col:[.95,.93,.9],d:1.2}); };
  const plant=(cx,cy,cz,R,H,n,L,col,page,mt=leaf)=>{ for(let i=0;i<n;i++){ const a=rnd()*6.283,e=Math.sqrt(rnd()),h=rnd(),r=R*e*(.55+.6*Math.sin(h*2.6)); const p=[cx+Math.cos(a)*r,cy+H*h,cz+Math.sin(a)*r]; const dir=V.norm([Math.cos(a)*(.5+e),.35+rnd()*.8-(1-h)*.6,Math.sin(a)*(.5+e)]); let sd=V.norm(V.cross([0,1,0],dir)); sd=V.norm(V.add(sd,[0,(rnd()-.5)*.7,0])); let up2=V.cross(dir,sd); if(up2[1]<0) sd=V.mul(sd,-1); const l=L*(.6+rnd()*.7),w=l*.42; const g=.7+rnd()*.6; const sdn=V.norm(V.sub(sd,V.mul(dir,V.dot(sd,dir)))); planar(mt,page,p,dir,sdn,[[[0,0],[l*.45,-w/2],[l,0],[l*.45,w/2]]],{local:1,d:.45,col:[col[0]*g,col[1]*g,col[2]*g]}); } };
  for(const x of [-1.55,1.95]) { box(wood,I,[x-.52,.72,-1.28],[x+.52,.76,-.62],{d:1.1}); for(const a of [-.46,.46]) for(const b of [-1.22,-.68]) box(wood,I,[x+a-.025,Y0,b-.025],[x+a+.025,.72,b+.025],{skip:'TB',d:.8}); box(wood,I,[x-.46,.64,-1.2],[x+.46,.72,-.7],{skip:'T',d:.7});
    chair(x-.78,-.95,Math.PI/2,Y0,I,wood,[1,.9,.8]); chair(x+.78,-.95,-Math.PI/2,Y0,I,wood,[1,.9,.8]); cup(x-.18,.76,-.8,I); cup(x+.24,.76,-1.0,I); lathe(ceramic,I,x-.4+.02,.76,-.98,[[.05,0],[.075,.06],[.06,.15],[.04,.2],[.045,.22]],12,{col:[.62,.72,.7],d:1.2}); plant(x-.38,1.0,-.98,.13,.26,46,.075,[2.6,1.9,.12],I); plant(x-.38,.96,-.98,.09,.2,22,.09,[.7,1,.6],I); }
  lathe(ceramic,I,-1.3,.76,-1.12,[[.03,0],[.04,.08],[.02,.1]],8,{col:[.4,.5,.45]});
  LIGHTS.slice(0,4).forEach(({p})=>{ tube(metal,I,[p[0],p[1]+.17,p[2]],[p[0],Y1,p[2]],.008,4); lathe(lamp,I,p[0],p[1]-.04,p[2],[[.2,0],[.185,.07],[.13,.14],[.05,.19],[0,.2]],16,{d:.5}); });
  quad(rug,I,[-.6,Y0+.01,-1.0],[1.2,0,0],[0,0,-1.6],{col:[.8,.5,.42]});
  /* ---------- wall lamp ---------- */
  { const p=LIGHTS[4].p; tube(metal,E,[4.2,2.98,p[2]],[4.24,2.98,p[2]],.07,8); let q=[4.22,2.98,p[2]]; for(let i=1;i<=8;i++){const t=i/8*Math.PI,n=[4.42-.2*Math.cos(t),3.08+.22*Math.sin(t),p[2]]; tube(metal,E,q,n,.014,5); q=n;} lathe(metal,E,p[0],p[1],p[2],[[.17,.0],[.13,.06],[.05,.1],[.03,.18],[0,.18]],14); lathe(metal,E,p[0],p[1],p[2],[[0,.12],[.05,.095],[.13,.055],[.168,-.002]],14,{col:[2,2,2]}); lathe(lamp,E,p[0],p[1]-.03,p[2],[[0,-.05],[.045,-.03],[.055,0],[.04,.05],[0,.07]],10,{d:.4,col:[2.2,2.2,2.2]}); }
  /* ---------- street furniture ---------- */
  D=1.6; TAG=1; const pot=(x,z,r,h)=>{ const y=groundY(x,z)-.002; lathe(zinc,E,x,y,z,[[r*.78,0],[r*.8,.02],[r*.92,h*.66],[r*.95,h*.68],[r*.93,h*.7],[r,h-.02],[r*1.03,h],[r*.96,h],[r*.95,h-.05],[0,h-.05]],20,{}); };
  pot(-3.42,.42,.21,.42); pot(-2.83,.36,.17,.34); plant(-3.42,.3,.42,.36,.62,230,.13,[.62,1,.5],E); plant(-2.83,.26,.36,.27,.42,150,.1,[.8,.9,.5],E);
  { const y=groundY(3.35,.46)-.002; lathe(wood,E,3.35,y,.46,[[.24,0],[.29,.16],[.305,.3],[.3,.42],[.285,.5],[.26,.5],[.26,.44],[0,.44]],22,{col:[.62,.42,.34]}); for(const [h,r] of [[.07,.268],[.36,.31]]) lathe(metal,E,3.35,y+h,.46,[[r,0],[r+.006,.004],[r+.006,.04],[r,.044]],22,{col:[.9,.6,.45]}); plant(3.35,y+.42,.46,.36,.36,220,.11,[1,1.1,.4],E); }
  TAG=2; { const tx=1.6,tz=1.55,y=groundY(tx,tz)-.001; lathe(metal,E,tx,y,tz,[[.21,0],[.2,.02],[.04,.05],[.025,.09],[.025,.68],[.12,.705]],16,{col:[.7,.75,.72]}); lathe(wood,E,tx,y+.705,tz,[[0,0],[.33,0],[.34,.012],[.33,.03],[0,.03]],24,{col:[.8,.62,.5]}); chair(tx-.62,tz+.05,Math.PI/2-.25,groundY(tx-.62,tz)-.004,E,wood,[.42,.6,.56]); chair(tx+.66,tz-.02,-Math.PI/2-.3,groundY(tx+.66,tz)-.004,E,wood,[.42,.6,.56]); cup(tx-.08,y+.735,tz+.06,E); }
  TAG=0;
  /* ---------- harbour beyond the alley ---------- */
  D=.12; box(stoneB,E,[-12,-1.6,-44],[34,1.2,-42],{skip:'KBLR'}); quad(sea,E,[-12,-1.25,-14],[46,0,0],[0,0,-28],{d:.6}); D=.5; box(dress,E,[4.2,-1.4,-14.3],[7.2,-.84,-14],{skip:'KB'}); lathe(metal,E,5.0,-.84,-13.6,[[.12,0],[.1,.25],[.16,.32],[.14,.4],[0,.42]],10);
  /* ---------- glass (never baked, never blocks light) ---------- */
  D=.02; for(const [a,b] of [[-2.68,-.66],[.66,2.68]]) quad(glass,E,[a,.68,0],[b-a,0,0],[0,1.82,0],{local:1}); quad(glass,E,[-.33,1.0,-.62],[.7,0,0],[0,.98,0],{local:1}); for(const q of up) quad(glass,E,[q[0],q[1],-.12],[q[2]-q[0],0,0],[0,1.3,0],{local:1}); quad(glass,E,[-7.6,1.1,-.12],[.9,0,0],[0,1.3,0],{local:1});

  /* ---------- atlas packing ---------- */
  const packed=[]; PAGES.slice(0,2).forEach((pg,pi)=>{ const C=charts.filter(c=>c.page===pi); const S=pg.size; let lo=4,hi=200,best=null;
    const tryPack=t=>{ C.forEach(c=>{ c.tw=Math.max(2,Math.min(S-2,Math.ceil(c.w*t*c.dens)+1)); c.th=Math.max(2,Math.min(S-2,Math.ceil(c.h*t*c.dens)+1)); c.rot=c.th>c.tw; });
      const L=[...C].sort((a,b)=>Math.min(b.tw,b.th)-Math.min(a.tw,a.th)||Math.max(b.tw,b.th)-Math.max(a.tw,a.th)); const shelves=[]; let y=1; const R=[];
      for(const c of L){ const w=c.rot?c.th:c.tw,h=c.rot?c.tw:c.th; let sh=shelves.find(q=>q.h>=h&&S-1-q.x>=w); if(!sh){ if(y+h+1>S) return null; sh={x:1,y,h}; shelves.push(sh); y+=h+2; } R.push([c,sh.x,sh.y,w,h]); sh.x+=w+2; } return R; };
    for(let i=0;i<18;i++){ const m=(lo+hi)/2,r=tryPack(m); if(r){best=m;lo=m}else hi=m; } pg.texelsPerMetre=best; tryPack(best).forEach(([c,x,y,w,h])=>{ c.ax=x;c.ay=y;c.aw=w;c.ah=h; }); });
  const groups={}, tris=[]; const V3=[],N3=[],U2=[],L2=[],MI=[],PG=[],CO=[];
  for(const c of charts){ const S=PAGES[c.page].size, k=MI.length, key=c.mat+'_'+c.page+'_'+c.tag, g=groups[key]||(groups[key]={mat:c.mat,page:c.page,tag:c.tag,index:[]});
    for(const v of c.verts){ let a=v.cu,b=v.cv; if(c.rot)[a,b]=[b,a]; V3.push(...v.p);N3.push(...v.n);U2.push(...v.uv);L2.push((c.ax+.5+a*(c.aw-1))/S,(c.ay+.5+b*(c.ah-1))/S); MI.push(c.mat);PG.push(c.page);CO.push(...c.col); }
    for(const i of c.idx) g.index.push(k+i); }
  return { position:new Float32Array(V3), normal:new Float32Array(N3), uv:new Float32Array(U2), uv1:new Float32Array(L2), color:new Float32Array(CO), mat:new Uint8Array(MI), page:new Uint8Array(PG), groups:Object.values(groups), charts:charts.length, pages:PAGES };
}
