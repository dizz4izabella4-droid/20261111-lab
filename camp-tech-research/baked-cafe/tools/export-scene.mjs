// node export-scene.mjs <texdir> <out scene.bin>
import fs from 'fs'; import { buildScene, PAGES, LIGHTS, PROJ, MAT } from '../src/scene-gen.js'; import { LOOK, TEXN } from '../src/materials.js';
const [td,out]=process.argv.slice(2), S=buildScene(), tx=JSON.parse(fs.readFileSync(td+'/tex.json')); const idx=new Uint32Array(S.groups.flatMap(g=>g.index));
const nv=S.position.length/3, b=[]; b.push(new Int32Array([nv,idx.length/3,PAGES.length,LIGHTS.length])); b.push(new Int32Array(PAGES.flatMap(p=>[p.w||p.size,p.h||p.size]))); b.push(new Float32Array(LIGHTS.flatMap(l=>[...l.p,l.r])));
const g=PROJ.ground,f=PROJ.facade; b.push(new Float32Array([g.x0,g.x1,g.z0,g.z1,g.lift,f.x0,f.x1,f.y0,f.y1,f.z]));
const m=new Float32Array(32*6); for(let i=0;i<32;i++){ const L=LOOK[i]; let a=[.5,.5,.5],t=-1,w=1,h=1; if(L){ if(L.tex){t=TEXN.indexOf(L.tex);[w,h]=tx[L.tex].metres;} a=L.alb||(L.tex?tx[L.tex].avg:a); if(L.dark&&!L.alb)a=a.map(v=>v*L.dark); if(L.ground)a=a.map(v=>v*.5);} m.set([...a,t,w,h],i*6); }
b.push(m,S.position,S.normal,S.uv,S.uv1,S.color,idx,S.mat,S.page); fs.writeFileSync(out,Buffer.concat(b.map(x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength)))); console.log('vertices',nv,'triangles',idx.length/3);
