// 元作品を実行して、照合に使う頂点とシェーダーを控える（元のファイルは読むだけ。乱数の目印は配信時の写しにだけ足す）
// NM=… CHROME=… node tools/dump.mjs <出力先>
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const { chromium } = createRequire(path.join(process.env.NM, 'x.js'))('playwright-core'), REPO = path.resolve(import.meta.dirname, '../../..'), OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const MT = { '.html': 'text/html', '.js': 'text/javascript' }, sha = (a) => crypto.createHash('sha256').update(Buffer.from(a)).digest('hex').slice(0, 16);
const serve = (root, port, patch) => http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = path.join(root, u); try { const d = patch(u, fs.readFileSync(f)); r.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(d); } catch { r.writeHead(404); r.end(); } }).listen(port);
const open = async () => { const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); return { b, p: await b.newPage({ viewport: { width: 640, height: 360 } }) }; };
const s=serve(REPO,8123,(u,d)=>{ if(!u.endsWith('fantasy-wakakusa/index.html'))return d; let t=d.toString(); const a='let d=Ge(8),m=i.hi?2400:700',b='let g=[],_=0;for(let M=0;M<$e.length-1;M++)'; if(t.split(a).length!==2||t.split(b).length!==2)throw Error('patch'); return t.replace(a,'window.__n=0;let __g=Ge(8),d=()=>(window.__n++,__g()),m=i.hi?2400:700').replace(b,'window.__mark=window.__n;window.__path=$e;window.__fence=xs;'+b);});
{const {b,p}=await open(); await p.addInitScript(()=>{window.__TEST={w:320,h:180,q:'high'}}); await p.goto('http://localhost:8123/fantasy-wakakusa/index.html'); await p.waitForFunction('window.__ready',null,{timeout:240000});
 const r=await p.evaluate(()=>{const A=(x)=>Array.from(x),G=(g)=>({p:A(g.attributes.position.array),n:A(g.attributes.normal.array),i:g.index&&A(g.index.array),c:g.attributes.aC&&A(g.attributes.aC.array)});
  const L=__scene.children, out={types:L.map(c=>[c.type,c.children.length]),mark:__mark,path:__path,fence:__fence,g:{}};
  const S=(m)=>({v:m.material.vertexShader,f:m.material.fragmentShader});
  L.forEach((c,i)=>{ (c.type==='Group'?c.children:[c]).forEach((m,j)=>{ const f=m.material.fragmentShader||''; let k=null; if(m.isInstancedMesh&&/vec4 tri\(/.test(f))k='stone'; else if(/in float vK,vG/.test(f))k='fence'; else if(/in vec4 vC;void main/.test(f)&&/vO/.test(f))k='cottage'; if(!k)return; (out.g[k]??=[]).push({i,j,...G(m.geometry),m:m.isInstancedMesh?A(m.instanceMatrix.array):A(m.matrix.elements)}); out[k+'S']??=S(m);});});
  const n=out.fence.length*4+4; out.h={}; const H=(x,z)=>out.h[x+','+z]=STAGE.heightAt(x,z); out.fence.forEach(q=>H(...q));
  // 石垣の足元の高さ：同じ折れ線を細かく標本
  const P=out.path; out.hw=[]; let len=[];let T=0;for(let i=0;i<P.length-1;i++){const l=Math.hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1]);len.push([T,l]);T+=l;} 
  const x0=Math.min(...P.map(q=>q[0]))-1,x1=Math.max(...P.map(q=>q[0]))+1,z0=Math.min(...P.map(q=>q[1]))-1,z1=Math.max(...P.map(q=>q[1]))+1; const hs=.4,X0=-84,Z0=-196; const i0=Math.floor((x0-X0)/hs)-1,i1=Math.ceil((x1-X0)/hs)+1,j0=Math.floor((z0-Z0)/hs)-1,j1=Math.ceil((z1-Z0)/hs)+1; out.grid={i0,j0,w:i1-i0+1,h:j1-j0+1,hs,X0,Z0,d:[]}; for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)out.grid.d.push(STAGE.heightAt(X0+i*hs+1e-7,Z0+j*hs+1e-7));
  return out;}); fs.writeFileSync(OUT+'/waka.json',JSON.stringify(r)); console.log(JSON.stringify(r.types),r.mark,Object.entries(r.g).map(([k,v])=>[k,v.length,v.map(q=>q.p.length/3+'/'+q.m.length/16).join()]));
 await b.close();}
{const {b,p}=await open(); await p.goto('http://localhost:8123/fantasy-forest/index.html#high-test'); await p.waitForFunction('window.forest||window.forestError',null,{timeout:280000});
 const r=await p.evaluate(()=>{const M=forest.F.mats,S=(m)=>({v:m.vertexShader,f:m.fragmentShader,d:m.defines}); const w=M.wood(0,1,[1,1,1],0,1); const parts=[]; forest.F.root.children.forEach(c=>{if(c.isInstancedMesh&&c.geometry.attributes.uv3)parts.push({nv:c.geometry.attributes.position.count,ni:c.geometry.index.count,p:Array.from(c.geometry.attributes.position.array)})}); return{spray:S(M.spray),wood:S(w),parts,sun:forest.U.uSun.value.toArray()}});
 r.parts=r.parts.map(q=>({nv:q.nv,ni:q.ni,sha:sha(Int16Array.from(q.p).buffer)})); fs.writeFileSync(OUT+'/forest.json',JSON.stringify(r)); await b.close();}
s.close();
