// [2026-12-11] ワープの行き先：ChatGPT 設計＋Codex 案「段丘式軌道港・第三ドック」
// 原本 orbital-third-dock.html の buildScene() を、下にそのまま移した（中身は変えていない）。頂点は [位置3・法線3・色3] の並び。
// 当たり判定：buildScene() の boxes（重なりを除いた軸平行の箱 150個。orbital-third-dock-checks.json と同じ）。
// 足した物：原本のプレビューにある地面の板（y=−10.1、1800m 四方、同じ色）を見た目と高さ（ground）に。大きさは原本のまま（単位≒m。航路 84×64m）。
// 色：原本は色の値をほぼそのまま画面に出していたので、sRGB として読み、three.js のリニアに直す。

export async function build(THREE) {
  const sc = buildScene();
  const V = sc.vertices, n = V.length / 9;
  const p = new Float32Array(n * 3), nn = new Float32Array(n * 3), c = new Float32Array(n * 3), col = new THREE.Color();
  for (let i = 0; i < n; i++) {
    p.set([V[i * 9], V[i * 9 + 1], V[i * 9 + 2]], i * 3); nn.set([V[i * 9 + 3], V[i * 9 + 4], V[i * 9 + 5]], i * 3);
    col.setRGB(V[i * 9 + 6], V[i * 9 + 7], V[i * 9 + 8], THREE.SRGBColorSpace); c.set([col.r, col.g, col.b], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.computeBoundingSphere();
  const group = new THREE.Group(); group.name = 'dest_thirddock';
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.15, side: THREE.DoubleSide }));
  m.castShadow = true; m.receiveShadow = true; group.add(m);
  const gg = new THREE.PlaneGeometry(1800, 1800); gg.rotateX(-Math.PI / 2); gg.translate(0, -10.1, 0);
  const gm = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.12, 0.16, 0.18, THREE.SRGBColorSpace), roughness: 0.95 }));
  gm.receiveShadow = true; group.add(gm);
  const boxes = sc.boxes.map(b => [b.min[0], b.min[1], b.min[2], b.max[0], b.max[1], b.max[2]]);
  const ground = (x, z) => (Math.abs(x) > 900 || Math.abs(z) > 900) ? null : -10.1;
  // 入口：原本の出発点 [64,40,170] から −Z 向き（原本の flightCheck と同じ）。出口（帰りの輪）：ドックを抜けた先
  return { group, boxes, spawn: [64, 40, 260], yaw: 0, exit: { c: [64, 90, -380], axis: 'z' }, exitR: 90, ground, stats: { tris: n / 3, boxes: boxes.length } };
}

// ---- ここから原本（orbital-third-dock.html の buildScene）----
function buildScene(){
 const vertices=[], parts=[], rawBoxes=[];
 const C={ivory:[.72,.69,.60],pale:[.84,.81,.71],stone:[.29,.32,.33],rock:[.32,.34,.34],steel:[.36,.40,.41],rust:[.42,.29,.22],copper:[.56,.34,.21],patina:[.27,.43,.40],glass:[.12,.26,.30],glass2:[.23,.38,.40],dark:[.08,.12,.14],yellow:[.89,.61,.15],light:[1,.79,.40]};
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 let current=null;
 function tri(a,b,c,col){let n=cross(sub(b,a),sub(c,a)),d=Math.hypot(...n)||1;n=n.map(v=>v/d); for(const p of [a,b,c]){vertices.push(...p,...n,...col);for(let k=0;k<3;k++){current.min[k]=Math.min(current.min[k],p[k]);current.max[k]=Math.max(current.max[k],p[k]);}}}
 function quad(a,b,c,d,col){tri(a,b,c,col);tri(a,c,d,col);}
 function part(name,f){current={name,min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]}; f();parts.push(current);current=null;}
 function box(name,x,y,z,w,h,d,color,solid=false){let lo=[x,y,z],hi=[x+w,y+h,z+d];part(name,()=>{let p=[[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z],[x,y,z+d],[x+w,y,z+d],[x+w,y+h,z+d],[x,y+h,z+d]];for(let q of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]])quad(...q.map(i=>p[i]),color);});if(solid)rawBoxes.push({name,min:lo,max:hi});}
 function prism(name,x,z,w,d,y,h,c,ch=9,solid=true){let p=[[x+ch,z],[x+w-ch,z],[x+w,z+ch],[x+w,z+d-ch],[x+w-ch,z+d],[x+ch,z+d],[x,z+d-ch],[x,z+ch]];part(name,()=>{for(let i=1;i<7;i++){tri([p[0][0],y+h,p[0][1]],[p[i+1][0],y+h,p[i+1][1]],[p[i][0],y+h,p[i][1]],c);}for(let i=0;i<8;i++){let a=p[i],b=p[(i+1)%8];quad([a[0],y,a[1]],[b[0],y,b[1]],[b[0],y+h,b[1]],[a[0],y+h,a[1]],c);}});if(solid)rawBoxes.push({name,min:[x,y,z],max:[x+w,y+h,z+d]});}
 function beam(name,a,b,w,color){let delta=sub(b,a),l=Math.hypot(...delta),u=delta.map(v=>v/l),v=cross(u,Math.abs(u[1])<.9?[0,1,0]:[1,0,0]);let vlen=Math.hypot(...v);v=v.map(x=>x/vlen*w/2);let t=cross(u,v);let p=[];for(let c of [a,b])for(let [s,r] of [[-1,-1],[1,-1],[1,1],[-1,1]])p.push(c.map((x,i)=>x+s*v[i]+r*t[i]));part(name,()=>{for(let q of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]])quad(...q.map(i=>p[i]),color);});}
 // A deliberately irregular rear rock spine, built as faceted volumes, not an image.
 let seed=19;function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
 for(let i=0;i<8;i++){let z=-112+i*29,top=103+rnd()*41,x=-178+rnd()*7;part('岩壁 '+i,()=>{let a=[x,-10,z],b=[-146,-10,z],c=[-145,top*.72,z+6],d=[x+8,top,z],e=[x-4,-10,z+29],f=[-149,-10,z+29],g=[-148,top*.83,z+25],h=[x+4,top-8,z+29];quad(a,b,c,d,C.rock);quad(e,h,g,f,C.stone);quad(d,c,g,h,[.40,.41,.39]);quad(a,d,h,e,[.27,.30,.31]);quad(b,f,g,c,[.36,.37,.35]);});rawBoxes.push({name:'岩壁 '+i,min:[x-4,-10,z],max:[-145,top,z+29]});}
 let levels=[[-165,-104,137,214,0,20],[-160,-97,123,193,20,20],[-153,-87,108,166,40,20],[-147,-77,94,135,60,18]];
 for(let k=0;k<levels.length;k++){let [x,z,w,d,y,h]=levels[k];prism('段丘 '+(k+1),x,z,w,d,y,h,C.ivory,11);prism('張出し笠木 '+k,x-1.8,z-1.8,w+3.6,d+3.6,y+h-2.2,2.2,C.pale,12);let front=z+d;
   // Recessed continuous glazing with many differently lit small windows.
   box('窓帯 '+k,x+14,y+h-9,front+.05,w-28,3.6,.22,C.dark);
   for(let wx=x+15;wx<x+w-15;wx+=4.4){box('小窓',wx,y+h-8.7,front+.30,3.5,2.7,.12,(Math.floor(wx)%3)?C.glass2:C.light);box('窓方立',wx-0.38,y+h-9,front+.4,.3,3.6,.2,C.copper);}
   for(let wx=x+17;wx<x+w-17;wx+=23){box('荷役扉',wx,y+1,front+.12,13,8,.35,C.dark);box('荷役扉内板',wx+1,y+1.2,front+.6,11,6.7,.2,C.steel);box('戸口上照明',wx+1,y+8.5,front+.7,11,.45,.3,C.light);for(let j=1;j<4;j++)box('扉継目',wx+1,y+1+j*1.5,front+.85,11,.13,.13,C.rust);}
   for(let wx=x+12;wx<x+w-6;wx+=26){beam('銅の継ぎ目',[wx,y,front+.6],[wx-2,y+h-2,front+.6],1.6,C.copper);box('緑青',wx-1.5,y+5,front+1.45,.55,5,.1,C.patina);}
   // Fine horizontal stone panel seams and service rail along each terrace.
   for(let yy=y+5;yy<y+h-2;yy+=5)box('石目地',x+11,yy,front+.08,w-22,.16,.1,[.52,.52,.47]);
   let rz=front-1;for(let wx=x+13;wx<x+w-10;wx+=8)beam('段丘手摺柱',[wx,y+h,rz],[wx,y+h+2.5,rz],.32,C.copper);
   beam('段丘手摺',[x+13,y+h+2.5,rz],[x+w-12,y+h+2.5,rz],.35,C.copper);
 }
 // Cathedral-like glazed terminal: vertical walls and a continuous curved crown.
 const cx=-100,base=78,shoulder=103,r=31,z0=-57,z1=37;
 box('ホール左壁',cx-r,base,z0,2,shoulder-base,z1-z0,C.ivory,true);box('ホール右壁',cx+r-2,base,z0,2,shoulder-base,z1-z0,C.ivory,true);
 part('曲面ガラス屋根',()=>{for(let j=0;j<20;j++){let a=j*Math.PI/20,b=(j+1)*Math.PI/20;let p=t=>[cx+r*Math.cos(t),shoulder+r*Math.sin(t)];let u=p(a),v=p(b);quad([u[0],u[1],z0],[v[0],v[1],z0],[v[0],v[1],z1],[u[0],u[1],z1],j%3===0?C.glass2:C.glass);}});
 rawBoxes.push({name:'ホール曲面保守包絡',min:[cx-r,shoulder,z0],max:[cx+r,shoulder+r,z1]});
 part('正面曲面ガラス',()=>{quad([cx-r,base,z1],[cx+r,base,z1],[cx+r,shoulder,z1],[cx-r,shoulder,z1],C.glass);for(let j=0;j<20;j++){let a=j*Math.PI/20,b=(j+1)*Math.PI/20;tri([cx,shoulder,z1],[cx+r*Math.cos(a),shoulder+r*Math.sin(a),z1],[cx+r*Math.cos(b),shoulder+r*Math.sin(b),z1],j%2?C.glass:C.glass2);}});
 rawBoxes.push({name:'ホール正面包絡',min:[cx-r,base,z1-1],max:[cx+r,shoulder,z1+1]});
 for(let z=z0;z<=z1;z+=23.5){beam('銅リブ左',[cx-r-1,base,z],[cx-r-1,shoulder,z],2.3,C.copper);beam('銅リブ右',[cx+r+1,base,z],[cx+r+1,shoulder,z],2.3,C.copper);for(let j=0;j<24;j++){let a=j*Math.PI/24,b=(j+1)*Math.PI/24;beam('曲面銅リブ',[cx+(r+1)*Math.cos(a),shoulder+(r+1)*Math.sin(a),z],[cx+(r+1)*Math.cos(b),shoulder+(r+1)*Math.sin(b),z],2.3,j%5===0?C.patina:C.copper);}}
 for(let x=cx-26;x<=cx+26;x+=6.5){let ymax=shoulder+Math.sqrt(r*r-(x-cx)**2);beam('正面ガラス方立',[x,base,z1+.4],[x,ymax,z1+.4],.65,C.copper);}
 for(let y=84;y<131;y+=9){let half=y<=shoulder?r:Math.sqrt(Math.max(0,r*r-(y-shoulder)**2));beam('正面水平桟',[cx-half,y,z1+.5],[cx+half,y,z1+.5],.55,C.copper);}
 // Dock: low side quays, four monumental portals and longitudinal overhead trusses.
 for(const x of [2,110]){box('ドック岸壁',x,-4,-118,16,9,236,C.steel,true);for(let z=-114;z<118;z+=7){beam('黄色手摺柱',[x+7,5,z],[x+7,8,z],.35,C.yellow);}for(let y of [6.4,8])beam('黄色保守柵',[x+7,y,-114],[x+7,y,114],.32,C.yellow);}
 const portals=[-96,-32,32,96];
 for(let n=0;n<portals.length;n++){let z=portals[n];for(let x of [6,110]){box('門脚 '+n,x,5,z-5,12,77,10,C.steel,true);box('門脚基部',x-2,5,z-7,16,9,14,C.stone,true);box('門脚柱頭',x-1,78,z-7,14,8,14,C.rust,true);box('門脚前面板',x+.7,18,z+5.05,10.6,52,.35,[.43,.46,.45]);for(let yy=17;yy<79;yy+=10){box('脚の継目',x,yy,z+5.5,12,.6,.5,C.rust);}for(let yy=14;yy<80;yy+=2.7)beam('黄色保守梯子',[x+2,yy,z+6],[x+4,yy,z+6],.22,C.yellow);for(let xx of [x+2,x+4])beam('梯子縦桟',[xx,12,z+6],[xx,81,z+6],.25,C.yellow);}
   box('大門上桁 '+n,6,86,z-5,116,10,10,C.steel,true);box('大門下縁 '+n,18,82,z-5,92,4,10,C.rust,true);
   for(let x=20;x<110;x+=15){beam('上桁トラス',[x,86,z+5.3],[x+13,95,z+5.3],.9,C.rust);box('上桁リベット',x,93,z+5.9,.65,.65,.3,C.pale);}
   for(let x=9;x<122;x+=7)beam('上桁黄柵柱',[x,96,z],[x,99,z],.32,C.yellow);beam('上桁黄柵',[9,99,z],[120,99,z],.35,C.yellow);
   // Haunches stay above the protected flight ceiling.
   beam('門の肩',[18,77,z],[29,83,z],3,C.steel);beam('門の肩',[99,83,z],[110,77,z],3,C.steel);
 }
 for(let x of [10,118]){box('航路方向上桁',x,87,-105,4,9,210,C.rust,true);for(let z=-101;z<100;z+=15)beam('縦トラス',[x,87,z],[x,96,z+13],1,C.steel);}
 // One slim glazed link; every part stops left of x=22.
 box('空中回廊床',-61,59,46,73,2,9,C.pale,true);box('空中回廊屋根',-61,68,46,73,1.3,9,C.copper,true);
 for(let z of [46,55]){box('連絡橋ガラス',-61,61,z,73,7,.25,C.glass2);for(let x=-61;x<=12;x+=6)beam('連絡橋リブ',[x,60,z],[x,68,z],.55,C.copper);beam('連絡橋水平桟',[-61,64,z],[12,64,z],.35,C.copper);}
 rawBoxes.push({name:'回廊ガラス包絡',min:[-61,61,46],max:[12,68,55.25]});
 // Observation cabin joins the link to the left service pier.
 box('管制室',2,58,40,16,17,22,C.ivory,true);box('管制室窓',2,63,62.1,16,7,.25,C.glass2);box('管制室庇',1,72,39,18,1.7,24,C.pale,true);
 // Low approach markings and cargo on the terrace, outside the flight volume.
 for(let z=-100;z<110;z+=15)for(let x of [20.5,107])box('航路境界灯',x,4.5,z,.7,.35,3,C.light);
 for(let j=0;j<5;j++)box('貨物箱',-58+j%2*9,20,76-Math.floor(j/2)*13,7,5+(j%2)*2,9,j%2?C.steel:C.rust,true);
 // Canonical non-overlapping AABB union. Earlier boxes keep ownership of shared volume.
 function overlap(a,b){return [0,1,2].every(k=>Math.min(a.max[k],b.max[k])-Math.max(a.min[k],b.min[k])>1e-7);}
 function subtract(a,b){if(!overlap(a,b))return[a];let lo=a.min.slice(),hi=a.max.slice(),out=[];for(let k=0;k<3;k++){if(lo[k]<b.min[k]){let h=hi.slice();h[k]=b.min[k];out.push({name:a.name,min:lo.slice(),max:h});lo[k]=b.min[k];}if(hi[k]>b.max[k]){let l=lo.slice();l[k]=b.max[k];out.push({name:a.name,min:l,max:hi.slice()});hi[k]=b.max[k];}}return out;}
 const boxes=[];for(let b of rawBoxes){let fragments=[b];for(let existing of boxes)fragments=fragments.flatMap(f=>subtract(f,existing));boxes.push(...fragments);}
 const route={min:[22,8,-110],max:[106,72,110]},spawn=[64,40,170];let overlaps=[];for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++)if(overlap(boxes[i],boxes[j]))overlaps.push([i,j]);
 const bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};for(let p of parts)for(let k=0;k<3;k++){bounds.min[k]=Math.min(bounds.min[k],p.min[k]);bounds.max[k]=Math.max(bounds.max[k],p.max[k]);}
 return {vertices,parts,boxes,rawBoxes,route,spawn,bounds,checks:{positive:boxes.every(b=>b.min.every((v,k)=>v<b.max[k])),overlaps,routeHits:boxes.filter(b=>overlap(b,route)).map(b=>b.name),visualRouteHits:parts.filter(b=>overlap(b,route)).map(b=>b.name),spawnHits:boxes.filter(b=>spawn.every((v,k)=>v>b.min[k]&&v<b.max[k])).map(b=>b.name)}};
}
