import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {Triangle,Vector3} from '../_src/node_modules/three/build/three.module.js';
const root=fileURLToPath(new URL('../../../',import.meta.url)),dir=path.join(root,'work/verification');
function decode(file){const b=fs.readFileSync(file),n=b.readUInt32LE(12);return {j:JSON.parse(b.subarray(20,20+n)),bin:b.subarray(28+n)};}
function read(g,id){const a=g.j.accessors[id],v=g.j.bufferViews[a.bufferView],d={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type],w={5121:1,5123:2,5125:4,5126:4}[a.componentType],fn={5121:'readUInt8',5123:'readUInt16LE',5125:'readUInt32LE',5126:'readFloatLE'}[a.componentType],o=(v.byteOffset??0)+(a.byteOffset??0);return Array.from({length:a.count},(_,i)=>Array.from({length:d},(_,k)=>g.bin[fn](o+i*(v.byteStride??d*w)+k*w)));}
const raw=decode(path.join(root,'work/AvatarSample_B.vrm')),result={fixture:'446 source skin triangles removed only in a test copy',settings:[]};
for(const name of ['initial','wide','slim']){
 const reference=decode(path.join(dir,name+'.glb')),filled=decode(path.join(dir,'fill-'+name+'.glb')),patch=filled.j.meshes[filled.j.nodes.find(n=>n.extras?.skinSupplement).mesh].primitives[0],P=read(filled,patch.attributes.POSITION),I=read(filled,patch.indices).flat(),triangles=[];
 for(let i=0;i<I.length;i+=3)triangles.push(new Triangle(...I.slice(i,i+3).map(id=>new Vector3(...P[id]))));
 const rawMesh=raw.j.meshes[raw.j.nodes.find(n=>n.name==='Body').mesh],refMesh=reference.j.meshes[reference.j.nodes.find(n=>n.name==='Body').mesh],samples=[];
 for(let pi=0;pi<rawMesh.primitives.length;pi++){
  const p=rawMesh.primitives[pi];if(!/Body.*SKIN/.test(raw.j.materials[p.material].name))continue;
  const orig=read(raw,p.attributes.POSITION),pos=read(reference,refMesh.primitives[pi].attributes.POSITION),indices=read(raw,p.indices).flat();
  for(let k=0;k<indices.length;k+=3){const ids=indices.slice(k,k+3),y=ids.reduce((s,id)=>s+orig[id][1],0)/3;if(y<=.98||y>=1.12)continue;
   const points=ids.map(id=>new Vector3(...pos[id]));samples.push(...points,points[0].clone().add(points[1]).add(points[2]).multiplyScalar(1/3));
  }
 }
 const tmp=new Vector3(),distances=samples.map(p=>{let min=Infinity;for(const tri of triangles){tri.closestPointToPoint(p,tmp);min=Math.min(min,tmp.distanceTo(p));}return min;});
 const metric={name,samples:samples.length,meanMm:distances.reduce((a,b)=>a+b,0)/distances.length*1000,maxMm:Math.max(...distances)*1000,diagnostics:filled.j.scenes[0].extras.skinSupplement.diagnostics};
 const sourcePrim=refMesh.primitives[0],sourceP=read(reference,sourcePrim.attributes.POSITION),sourceJ=read(reference,sourcePrim.attributes.JOINTS_0),sourceW=read(reference,sourcePrim.attributes.WEIGHTS_0),sourceN=read(reference,sourcePrim.attributes.NORMAL),patchJ=read(filled,patch.attributes.JOINTS_0),patchW=read(filled,patch.attributes.WEIGHTS_0),patchN=read(filled,patch.attributes.NORMAL),boundaryCount=metric.diagnostics.boundaryLoops.filter(l=>l.region==='torso').reduce((s,l)=>s+l.vertices,0);
 let seamMax=0,normalMax=0,weightMax=0;
 for(let i=0;i<boundaryCount;i++){
  let closest=-1,best=Infinity;
  for(let k=0;k<sourceP.length;k++){const d=Math.hypot(...P[i].map((v,c)=>v-sourceP[k][c]));if(d<best){best=d;closest=k;}}
  seamMax=Math.max(seamMax,best);weightMax=Math.max(weightMax,...patchW[i].map((w,k)=>Math.abs(w-sourceW[closest][k])),...patchJ[i].map((w,k)=>Math.abs(w-sourceJ[closest][k])));
  normalMax=Math.max(normalMax,new Vector3(...patchN[i]).angleTo(new Vector3(...sourceN[closest]))*180/Math.PI);
 }
 metric.seam={vertices:boundaryCount,maxGapMm:seamMax*1000,maxWeightOrJointDifference:weightMax,maxNormalAngleDegrees:normalMax};
 metric.referenceSimilarityPass=metric.meanMm<=3&&metric.maxMm<=10;
 result.settings.push(metric);
}
fs.writeFileSync(path.join(dir,'patch-metrics.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
