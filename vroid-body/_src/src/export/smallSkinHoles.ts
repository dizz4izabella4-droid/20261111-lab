import { ShapeUtils, Vector2, Vector3 } from 'three';
import { decodeVroidGlb } from './vroid';
import { assetWriter, partPrimitive, readAccessor, skinParts, usedIndices } from './referenceSkin';
import type { PartRoles } from './parts';

type Edge = {from:number;to:number;count:number};
const diameterLimit = .03;

/** Triangulate small, nearly planar, closed holes when every boundary vertex belongs to one skin primitive. */
export function patchSmallSkinHoles(buffer:ArrayBuffer, roles:PartRoles) {
 const glb=decodeVroidGlb(buffer),writer=assetWriter(glb);
 const report={method:'estimated-small-geometry',holes:0,triangles:0,areaCm2:0,skipped:0};
 const parts=skinParts(buffer,roles);
 for(const nodeId of new Set(parts.map(p=>p.node))){
  const node=glb.j.nodes[nodeId],mesh=structuredClone(glb.j.meshes[node.mesh]);
  const local=parts.filter(p=>p.node===nodeId);
  const points:Vector3[]=[],welded=new Map<string,number>();
  const edges=new Map<string,Edge>();
  const inputs=local.map(p=>{
   const primitive=partPrimitive(glb,p);
   const pos=readAccessor(glb,primitive.attributes.POSITION),indices=usedIndices(glb,primitive);
   const vertices=pos.map(p=>{
    const key=p.map(v=>Math.round(v*100000)).join(',');
    if(!welded.has(key))welded.set(key,points.push(new Vector3().fromArray(p))-1);
    return welded.get(key)!;
   });
   const used=new Map<number,number>();
   for(const index of indices)used.set(vertices[index],index);
   for(let k=0;k<indices.length;k+=3){
    const tri=indices.slice(k,k+3).map(i=>vertices[i]);if(new Set(tri).size!==3)continue;
    for(let i=0;i<3;i++){
     const from=tri[i],to=tri[(i+1)%3],key=from<to?from+':'+to:to+':'+from;
     const edge=edges.get(key);if(edge)edge.count++;else edges.set(key,{from,to,count:1});
    }
   }
   return {part:p,primitive,used,indices,add:[] as number[]};
  });
  const boundary=[...edges.values()].filter(e=>e.count===1);
  const outgoing=new Map<number,Edge[]>(),incoming=new Map<number,number>();
  for(const e of boundary){const rows=outgoing.get(e.from)??[];rows.push(e);outgoing.set(e.from,rows);incoming.set(e.to,(incoming.get(e.to)??0)+1);}
  const seen=new Set<number>();
  for(const start of outgoing.keys()){
   if(seen.has(start))continue;
   const loop:number[]=[];let k=start;
   while(!seen.has(k)&&outgoing.get(k)?.length===1&&incoming.get(k)===1){seen.add(k);loop.push(k);k=outgoing.get(k)![0].to;}
   if(k!==start||loop.length<4||loop.length>48){report.skipped++;continue;}
   const region=loop.map(i=>points[i]);
   const center=region.reduce((s,p)=>s.add(p),new Vector3()).multiplyScalar(1/region.length);
   if(region.some(p=>region.some(q=>p.distanceToSquared(q)>diameterLimit*diameterLimit))){report.skipped++;continue;}
   const carrier=inputs.find(x=>loop.every(i=>x.used.has(i)));
   if(!carrier||carrier.primitive.attributes.JOINTS_0===undefined){report.skipped++;continue;}
   const uvId=carrier.primitive.attributes.TEXCOORD_0;
   if(uvId===undefined){report.skipped++;continue;}
   const initialEdge=region[1].clone().sub(region[0]).normalize();
   const normal=region.reduce((sum,p,i)=>sum.add(p.clone().sub(center).cross(region[(i+1)%region.length].clone().sub(center))),new Vector3()).normalize();
   const up=normal.clone().cross(initialEdge).normalize();
   if(normal.lengthSq()<.9||region.some(p=>Math.abs(p.clone().sub(center).dot(normal))>.002)){report.skipped++;continue;}
   const polygon=region.map(p=>new Vector2(p.clone().sub(center).dot(initialEdge),p.clone().sub(center).dot(up)));
   const faces=ShapeUtils.triangulateShape(polygon,[]);
   const uv=readAccessor(glb,uvId);
   if(faces.length!==region.length-2||loop.some((id,i)=>{const a=uv[carrier.used.get(id)!],b=uv[carrier.used.get(loop[(i+1)%loop.length])!];return Math.hypot(a[0]-b[0],a[1]-b[1])>.08;})){report.skipped++;continue;}
   for(const f of faces){
    const [a,b,c]=f.map(i=>region[i]);
    const cross=b.clone().sub(a).cross(c.clone().sub(a));
    if(cross.dot(normal)>0)[f[1],f[2]]=[f[2],f[1]];
    carrier.add.push(...f.map(i=>carrier.used.get(loop[i])!));
    report.triangles++;report.areaCm2+=cross.length()*5000;
   }
   report.holes++;
  }
  if(inputs.some(p=>p.add.length)){
   for(const p of inputs){
    if(!p.add.length)continue;
    const indices=Uint32Array.from([...p.indices,...p.add]);
    mesh.primitives[p.part.primitive].indices=glb.j.accessors.push({bufferView:writer.view(new Uint8Array(indices.buffer)),componentType:5125,count:indices.length,type:'SCALAR'})-1;
   }
   node.mesh=glb.j.meshes.push(mesh)-1;
  }
 }
 if(!report.holes)return {buffer,report};
 const scene=glb.j.scenes[glb.j.scene??0];
 scene.extras={...scene.extras,skinSupplement:report};
 return {buffer:writer.finish(),report};
}
