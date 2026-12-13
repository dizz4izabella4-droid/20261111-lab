import { BufferAttribute,BufferGeometry,Color,Vector3 } from 'three';
import { decodeVroidGlb,encodeVroidGlb } from './vroid';
import { inspectParts,type PartRoles } from './parts';
import { loadNewFemale } from '../model/fixedBody';
import type { BodyMesh } from '../model/body';

type Json=Record<string,any>;
export type FillRegion='torso'|'arms'|'legs';
export type FillOptions={regions:FillRegion[];color:string;size:number};
type Vertex={p:number[];n:number[];uv:number[];j:number[];w:number[];key:string};
type Loop={vertices:Vertex[];meanY:number;region:string};
const TAU=Math.PI*2;
const angle=(p:number[],c:number[])=>((Math.atan2(p[0]-c[0],p[2]-c[2])+TAU)%TAU);
const region=(name:string)=>/^(hips|spine|chest)$/.test(name)?'torso':/^(upperarm|forearm)_/.test(name)?'arm_'+name.slice(-1):/^(thigh|shin)_/.test(name)?'leg_'+name.slice(-1):'other';

/** Patch only a hole bounded by two closed skin loops. Preserve exact source seam positions,
 * normals and weights. Existing Spare Body curvature guides the interior, capped to 3%.
 * Unsupported boundaries stay untouched and are reported; no masking or source deletion.
 */
export async function supplementSkin(data:ArrayBuffer,roles:PartRoles,options:FillOptions,donorInput?:BodyMesh){
 if(!options.regions.length)throw Error('肌を補う部位を1つ以上選んでください。');
 const donor=donorInput??await loadNewFemale(),{j,bin}=decodeVroidGlb(data);
 const dv=new DataView(bin.buffer,bin.byteOffset,bin.byteLength),width:Record<number,number>={5121:1,5123:2,5125:4,5126:4},dims:Record<string,number>={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
 function read(id:number):number[][]{
  const a=j.accessors[id],v=j.bufferViews[a?.bufferView],w=width[a?.componentType],d=dims[a?.type];
  if(!a||!v||a.sparse||!w||!d)throw Error('この肌の頂点形式は補完に未対応です。');
  const off=(v.byteOffset??0)+(a.byteOffset??0),step=v.byteStride??w*d,scale=a.normalized&&a.componentType!==5126?1/(w===1?255:65535):1;
  if(off<0||off+Math.max(0,a.count-1)*step+w*d>bin.length)throw Error('肌のデータ範囲が不正です。');
  return Array.from({length:a.count},(_,i)=>Array.from({length:d},(_,k)=>{const p=off+i*step+k*w;return (a.componentType===5126?dv.getFloat32(p,true):w===1?dv.getUint8(p):w===2?dv.getUint16(p,true):dv.getUint32(p,true))*scale;}));
 }
 const diagnostics={alphaRejectedTriangles:0,boundaryLoops:[] as Json[],seamMaxError:0,finVertices:0,alphaEvaluated:typeof createImageBitmap==='function'};
 const masks=new Map<number,(uv:number[])=>boolean>();
 const parents=new Map<number,number>();j.nodes.forEach((n:Json,i:number)=>(n.children??[]).forEach((c:number)=>parents.set(c,i)));
 function anatomicalRegion(id:number):string{for(let at:number|undefined=id;at!==undefined;at=parents.get(at)){const name=j.nodes[at].name??'',r=region(name);if(r!=='other')return r;if(/^(head$|neck$|hand_|foot_|toe_|thumb_|index_|middle_|ring_|pinky_)/.test(name))return 'other';}return 'other';}
 async function visible(materialId:number){
  if(masks.has(materialId))return masks.get(materialId)!;
  const material=j.materials[materialId],info=material.pbrMetallicRoughness?.baseColorTexture;
  let test=(_:number[])=>true;
  if(material.alphaMode&&material.alphaMode!=='OPAQUE'&&info&&typeof createImageBitmap==='function'){
   const texture=j.textures[info.index],im=j.images[texture.source],bv=j.bufferViews[im.bufferView];
   const bitmap=await createImageBitmap(new Blob([bin.slice(bv.byteOffset??0,(bv.byteOffset??0)+bv.byteLength)],{type:im.mimeType}));
   const canvas=new OffscreenCanvas(bitmap.width,bitmap.height),ctx=canvas.getContext('2d')!;ctx.drawImage(bitmap,0,0);const pixels=ctx.getImageData(0,0,bitmap.width,bitmap.height),w=bitmap.width,h=bitmap.height;bitmap.close();
   const sampler=j.samplers?.[texture.sampler]??{},transform=info.extensions?.KHR_texture_transform??{},offset=transform.offset??[0,0],repeat=transform.scale??[1,1],rot=transform.rotation??0,cut=material.alphaCutoff??.5,factor=material.pbrMetallicRoughness?.baseColorFactor?.[3]??1;
   const wrap=(v:number,mode:number)=>mode===33071?Math.max(0,Math.min(1,v)):mode===33648?1-Math.abs(((v%2)+2)%2-1):((v%1)+1)%1;
   test=(uv:number[])=>{const x=uv[0]*repeat[0],y=uv[1]*repeat[1],u=wrap(x*Math.cos(rot)-y*Math.sin(rot)+offset[0],sampler.wrapS),v=wrap(x*Math.sin(rot)+y*Math.cos(rot)+offset[1],sampler.wrapT);return pixels.data[(Math.min(h-1,Math.floor(v*h))*w+Math.min(w-1,Math.floor(u*w)))*4+3]/255*factor>=cut;};
  }
  masks.set(materialId,test);return test;
 }
 const parts=inspectParts(data).filter(p=>(roles[p.key]??p.role)==='body');
 const sources=new Map<number,typeof parts>();for(const p of parts)sources.set(p.node,[...sources.get(p.node)??[],p]);
 const chunks:Uint8Array[]=[bin];let length=bin.length;
 function append(array:ArrayBufferView,type:string,componentType:number,count:number,bounds=false){const pad=(4-length%4)%4;if(pad){chunks.push(new Uint8Array(pad));length+=pad;}const bytes=new Uint8Array(array.buffer,array.byteOffset,array.byteLength),a:Json={bufferView:j.bufferViews.length,componentType,count,type};j.bufferViews.push({buffer:0,byteOffset:length,byteLength:bytes.length});chunks.push(bytes);length+=bytes.length;if(bounds){const f=array as Float32Array;a.min=[Infinity,Infinity,Infinity];a.max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<f.length;i++){a.min[i%3]=Math.min(a.min[i%3],f[i]);a.max[i%3]=Math.max(a.max[i%3],f[i]);}}return j.accessors.push(a)-1;}
 const warnings:string[]=[],newNodes:number[]=[];let triangleCount=0,vertexCount=0;
 const donorHips=donor.bones.find(b=>b.name==='hips')!.head,donorNeck=donor.bones.find(b=>b.name==='neck')!.head;
 const donorSamples=Array.from({length:donor.positions.length/3},(_,i)=>{
  let best=0;for(let k=1;k<4;k++)if(donor.skinWeight[i*4+k]>donor.skinWeight[i*4+best])best=k;
  if(region(donor.bones[donor.skinIndex[i*4+best]].name)!=='torso')return null;
  const p=[...donor.positions.subarray(i*3,i*3+3)],t=(p[1]-donorHips[1])/(donorNeck[1]-donorHips[1]),c=[donorHips[0],p[1],donorHips[2]+(donorNeck[2]-donorHips[2])*t];return {t,angle:angle(p,c),r:Math.hypot(p[0]-c[0],p[2]-c[2])};
 }).filter(x=>x!==null);
 function profile(t:number,a:number){const near=donorSamples.map(s=>{const d=Math.abs(s.angle-a),da=Math.min(d,TAU-d);return {d:(s.t-t)**2+da*da*.03,r:s.r};}).sort((a,b)=>a.d-b.d).slice(0,4);let sum=0,value=0;for(const p of near){const w=1/(p.d+1e-5);value+=p.r*w;sum+=w;}return value/(sum||1);}
 for(const [nodeId,parts] of sources){
  const node=j.nodes[nodeId];if(node.skin===undefined)continue;
  const skin=j.skins[node.skin],boneRegions=skin.joints.map(anatomicalRegion);
  const edges=new Map<string,{count:number;a:Vertex;b:Vertex}>(),allVertices=new Map<string,Vertex>();
  for(const part of parts){
   const p=j.meshes[node.mesh].primitives[part.primitive];if(p.attributes.JOINTS_0===undefined||p.attributes.WEIGHTS_0===undefined)continue;
   const P=read(p.attributes.POSITION),N=p.attributes.NORMAL===undefined?null:read(p.attributes.NORMAL),J=read(p.attributes.JOINTS_0),W=read(p.attributes.WEIGHTS_0),UV=p.attributes.TEXCOORD_0===undefined?null:read(p.attributes.TEXCOORD_0),I=p.indices===undefined?P.map((_,i)=>[i]):read(p.indices),isVisible=await visible(p.material);
   const vertices=P.map((p,i)=>({p,n:N?.[i]??[0,0,1],j:J[i],w:W[i],uv:UV?.[i]??[0,0],key:p.map(v=>v.toFixed(5)).join(',')}));
   for(let k=0;k<I.length;k+=3){const tri=I.slice(k,k+3).map(a=>vertices[a[0]]);if(tri.length!==3||new Set(tri.map(v=>v.key)).size!==3)continue;
    const uv=[(tri[0].uv[0]+tri[1].uv[0]+tri[2].uv[0])/3,(tri[0].uv[1]+tri[1].uv[1]+tri[2].uv[1])/3];
    if(!tri.every(v=>isVisible(v.uv))||!isVisible(uv)){diagnostics.alphaRejectedTriangles++;continue;}
    for(let e=0;e<3;e++){const a=tri[e],b=tri[(e+1)%3],key=[a.key,b.key].sort().join('|'),edge=edges.get(key);if(edge)edge.count++;else edges.set(key,{count:1,a,b});allVertices.set(a.key,a);allVertices.set(b.key,b);}
   }
  }
  const adjacency=new Map<string,string[]>();for(const edge of edges.values())if(edge.count===1)for(const [a,b] of [[edge.a,edge.b],[edge.b,edge.a]])adjacency.set(a.key,[...adjacency.get(a.key)??[],b.key]);
  const seen=new Set<string>(),loops:Loop[]=[];
  for(const start of adjacency.keys()){
   if(seen.has(start))continue;const component:string[]=[],stack=[start];
   while(stack.length){const key=stack.pop()!;if(seen.has(key))continue;seen.add(key);component.push(key);for(const next of adjacency.get(key)??[])if(!seen.has(next))stack.push(next);}
   if(component.length<6||component.some(k=>adjacency.get(k)?.length!==2))continue;
   const ordered:string[]=[start];let prev='',key=start;
   do{const next=adjacency.get(key)!.find(x=>x!==prev)!;prev=key;key=next;if(key!==start)ordered.push(key);}while(key!==start&&ordered.length<=component.length);
   if(ordered.length!==component.length)continue;
   const vertices=ordered.map(k=>allVertices.get(k)!);const votes=new Map<string,number>();for(const v of vertices)for(let k=0;k<4;k++){const r=boneRegions[v.j[k]];votes.set(r,(votes.get(r)??0)+v.w[k]);}
   const r=[...votes].sort((a,b)=>b[1]-a[1])[0][0],meanY=vertices.reduce((s,v)=>s+v.p[1],0)/vertices.length;
   loops.push({vertices,meanY,region:r});diagnostics.boundaryLoops.push({node:nodeId,vertices:vertices.length,meanY,region:r});
  }
  // Initial implementation accepts a torso band; arbitrary face, hand, foot and branching holes
  // are intentionally not filled. Arms/legs are reported instead of silently replacing limbs.
  for(const requested of options.regions)if(requested!=='torso')warnings.push((requested==='arms'?'腕':'脚')+'：境界の接続は未対応のため元の肌を保持しました。');
  if(!options.regions.includes('torso'))continue;
  const torso=loops.filter(l=>l.region==='torso');
  if(torso.length!==2){warnings.push(`胴：閉じた境界が${torso.length}本です。上下2本の帯状欠損だけ補完できます。`);continue;}
  const [bottom,top]=torso.sort((a,b)=>a.meanY-b.meanY);
  if(Math.min(...top.vertices.map(v=>v.p[1]))<=Math.max(...bottom.vertices.map(v=>v.p[1]))+.008){warnings.push('胴：上下の境界が重なるため補完を見送りました。');continue;}
  const center=(loop:Loop)=>[loop.vertices.reduce((s,v)=>s+v.p[0],0)/loop.vertices.length,loop.meanY,loop.vertices.reduce((s,v)=>s+v.p[2],0)/loop.vertices.length];
  const cb=center(bottom),ct=center(top);
  const parameterize=(loop:Loop,c:number[])=>{
   let vertices=[...loop.vertices];const area=vertices.reduce((sum,v,i)=>{const q=vertices[(i+1)%vertices.length];return sum+(v.p[0]-c[0])*(q.p[2]-c[2])-(v.p[2]-c[2])*(q.p[0]-c[0]);},0);
   if(Math.abs(area)<.0001)return null;if(area>0)vertices.reverse();
   let first=0;for(let i=1;i<vertices.length;i++){const a=angle(vertices[i].p,c),b=angle(vertices[first].p,c);if(Math.min(a,TAU-a)<Math.min(b,TAU-b))first=i;}
   vertices=[...vertices.slice(first),...vertices.slice(0,first)];let total=0;const distances=vertices.map((v,i)=>{const d=total,q=vertices[(i+1)%vertices.length];total+=Math.hypot(...v.p.map((x,k)=>x-q.p[k]));return d;});
   return vertices.map((v,i)=>({v,a:distances[i]/total*TAU}));
  };
  const bot=parameterize(bottom,cb),upper=parameterize(top,ct);if(!bot||!upper){warnings.push('胴：輪郭が胴の軸を一周しないため補完できません。');continue;}
  function blendWeights(a:Vertex,b:Vertex,t:number){const w=new Map<number,number>();for(let k=0;k<4;k++){w.set(a.j[k],(w.get(a.j[k])??0)+a.w[k]*(1-t));w.set(b.j[k],(w.get(b.j[k])??0)+b.w[k]*t);}const sorted=[...w].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=sorted.reduce((s,x)=>s+x[1],0)||1;while(sorted.length<4)sorted.push([0,0]);return {j:sorted.map(x=>x[0]),w:sorted.map(x=>x[1]/sum)};}
  function mix(a:Vertex,b:Vertex,t:number):Vertex{return {p:a.p.map((x,i)=>x+(b.p[i]-x)*t),n:a.n.map((x,i)=>x+(b.n[i]-x)*t),uv:a.uv.map((x,i)=>x+(b.uv[i]-x)*t),...blendWeights(a,b,t),key:''};}
  function atAngle(loop:NonNullable<typeof bot>,a:number){let k=loop.findIndex(p=>p.a>a);if(k<0)k=0;const before=loop[(k+loop.length-1)%loop.length],after=loop[k],span=(after.a-before.a+TAU)%TAU,t=((a-before.a+TAU)%TAU)/(span||1);return mix(before.v,after.v,t);}
  const vertices:Vertex[]=[],indices:number[]=[],boundary=new Set<number>();
  const add=(v:Vertex,seam=false)=>{const i=vertices.push(v)-1;if(seam)boundary.add(i);return i;};
  const bottomRing=bot.map(p=>({a:p.a,id:add(p.v,true)})),topRing=upper.map(p=>({a:p.a,id:add(p.v,true)}));
  const N=Math.max(48,Math.min(192,Math.max(bot.length,upper.length))),steps=Math.max(4,Math.min(16,Math.ceil((top.meanY-bottom.meanY)/.015))),rings=[bottomRing];
  for(let row=1;row<steps;row++){
   const t=row/steps,c=cb.map((v,k)=>v+(ct[k]-v)*t),ring:{a:number;id:number}[]=[];
   for(let k=0;k<N;k++){
    const a=k/N*TAU,b=atAngle(bot,a),u=atAngle(upper,a),v=mix(b,u,t),rb=Math.hypot(b.p[0]-cb[0],b.p[2]-cb[2]),rt=Math.hypot(u.p[0]-ct[0],u.p[2]-ct[2]),dx=v.p[0]-c[0],dz=v.p[2]-c[2],r0=Math.hypot(dx,dz);
    const guide=profile(t,a)-(profile(0,a)*(1-t)+profile(1,a)*t),delta=Math.max(-r0*.03,Math.min(r0*.03,guide*(1+(options.size-1)*4)));
    const radius=Math.max(Math.min(rb,rt)*.95,Math.min(Math.max(rb,rt)*1.05,r0+delta));
    if(radius>1.10*Math.max(rb,rt))diagnostics.finVertices++;
    v.p[0]=c[0]+dx/(r0||1)*radius;v.p[2]=c[2]+dz/(r0||1)*radius;ring.push({a,id:add(v)});
   }
   rings.push(ring);
  }
  rings.push(topRing);
  // Merge the angular order of adjacent rings. Every original boundary vertex is reused exactly;
  // unequal ring counts need no movement, welding tolerance or deletion of source triangles.
  for(let r=0;r<rings.length-1;r++){
   const a=rings[r],b=rings[r+1];let i=0,k=0;
   while(i<a.length||k<b.length){const ai=a[i%a.length].id,bk=b[k%b.length].id,na=i<a.length?(a[(i+1)%a.length].a+(i+1===a.length?TAU:0)):Infinity,nb=k<b.length?(b[(k+1)%b.length].a+(k+1===b.length?TAU:0)):Infinity;
    if(na<nb){indices.push(ai,a[(i+1)%a.length].id,bk);i++;}else{indices.push(ai,b[(k+1)%b.length].id,bk);k++;}
   }
  }
  const P=Float32Array.from(vertices.flatMap(v=>v.p)),J=Uint16Array.from(vertices.flatMap(v=>v.j)),W=Float32Array.from(vertices.flatMap(v=>v.w)),UV=Float32Array.from(vertices.flatMap(v=>v.uv)),I=Uint32Array.from(indices);
  // Check winding on the cylindrical front, then calculate smooth normals. Source seam normals
  // stay exact; source weights also stay exact, so posed seams do not open from weight mismatch.
  let winding=0;for(let k=0;k<I.length;k+=3){const a=new Vector3(...vertices[I[k]].p),b=new Vector3(...vertices[I[k+1]].p),c=new Vector3(...vertices[I[k+2]].p),n=b.clone().sub(a).cross(c.clone().sub(a)),mid=a.add(b).add(c).multiplyScalar(1/3);winding+=n.dot(new Vector3(mid.x-(cb[0]+ct[0])/2,0,mid.z-(cb[2]+ct[2])/2));}
  if(winding<0)for(let k=0;k<I.length;k+=3)[I[k+1],I[k+2]]=[I[k+2],I[k+1]];
  const geometry=new BufferGeometry();geometry.setAttribute('position',new BufferAttribute(P,3));geometry.setIndex(new BufferAttribute(I,1));geometry.computeVertexNormals();const normals=(geometry.attributes.normal.array as Float32Array).slice();geometry.dispose();for(const i of boundary)normals.set(vertices[i].n,i*3);
  const color=new Color(/^#[0-9a-f]{6}$/i.test(options.color)?options.color:'#e4b59e'),material=j.materials.push({name:'spare_body_fill_SKIN',pbrMetallicRoughness:{baseColorFactor:[color.r,color.g,color.b,1],metallicFactor:0,roughnessFactor:.9},doubleSided:false})-1;
  const mesh=j.meshes.push({name:'spare_body_skin_supplement',primitives:[{attributes:{POSITION:append(P,'VEC3',5126,vertices.length,true),NORMAL:append(normals,'VEC3',5126,vertices.length),TEXCOORD_0:append(UV,'VEC2',5126,vertices.length),JOINTS_0:append(J,'VEC4',5123,vertices.length),WEIGHTS_0:append(W,'VEC4',5126,vertices.length)},indices:append(I,'SCALAR',5125,I.length),material,mode:4}]})-1;
  const id=j.nodes.push({name:'spare_body_skin_supplement',mesh,skin:node.skin,extras:{partType:'body',skinSupplement:{estimated:true,sourceNode:nodeId}}})-1;newNodes.push(id);triangleCount+=I.length/3;vertexCount+=vertices.length;
 }
 const report={source:'spare-body/new_female.glb (existing asset)',method:'boundary-loop-loft',estimated:true,regions:options.regions,vertices:vertexCount,triangles:triangleCount,size:options.size,color:options.color,warnings,diagnostics,note:'Only torso bands with two closed visible-skin loops. Exact seam positions/normals/weights; interior shape and color are estimated.'};
 if(!triangleCount)return {buffer:data.slice(0),report};
 const scene=j.scenes[j.scene??0];scene.nodes.push(...newNodes);scene.extras={...scene.extras,skinSupplement:report};
 const merged=new Uint8Array(length);let at=0;for(const c of chunks){merged.set(c,at);at+=c.length;}j.buffers[0].byteLength=length;
 return {buffer:encodeVroidGlb(j,merged),report};
}
