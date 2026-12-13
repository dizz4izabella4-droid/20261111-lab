import { Matrix4, Quaternion, Vector3 } from 'three';
import { decodeVroidGlb, encodeVroidGlb } from './vroid';
import { inspectParts, type Part, type PartRoles } from './parts';

type Json = Record<string, any>;
export type Glb = ReturnType<typeof decodeVroidGlb>;
const tolerance = .0005;
const formatBytes: Record<number, number> = {5120:1,5121:1,5122:2,5123:2,5125:4,5126:4};
const components: Record<string, number> = {SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};

export function readAccessor(g: Glb, id: number): number[][] {
 const a = g.j.accessors?.[id];
 const view = g.j.bufferViews?.[a?.bufferView];
 const width = formatBytes[a?.componentType], size = components[a?.type];
 if (!a || !view || a.sparse || !width || !size || !Number.isSafeInteger(a.count) || a.count < 1 || a.count > 2_000_000) throw Error('肌を照合できない頂点形式です。');
 const bytes = new DataView(g.bin.buffer,g.bin.byteOffset,g.bin.byteLength);
 const start = (view.byteOffset??0)+(a.byteOffset??0), stride = view.byteStride??width*size;
 if(start<0 || stride<width*size || start+(a.count-1)*stride+width*size>g.bin.length) throw Error('肌の頂点範囲が不正です。');
 const norm = a.normalized ? (a.componentType===5121?255:a.componentType===5123?65535:1) : 1;
 return Array.from({length:a.count},(_,i)=>Array.from({length:size},(_,k)=>{
  const p=start+i*stride+k*width;
  return (a.componentType===5126?bytes.getFloat32(p,true):a.componentType===5121?bytes.getUint8(p):a.componentType===5123?bytes.getUint16(p,true):bytes.getUint32(p,true))/norm;
 }));
}

export function partPrimitive(g: Glb,p: Part): Json {
 return g.j.meshes[g.j.nodes[p.node].mesh].primitives[p.primitive];
}
export function usedIndices(g: Glb,p: Json): number[] {
 if (p.indices===undefined) return Array.from({length:g.j.accessors[p.attributes.POSITION].count},(_,i)=>i);
 const indices=readAccessor(g,p.indices).map(([i])=>i);
 const n=g.j.accessors[p.attributes.POSITION].count;
 if(indices.some(i=>!Number.isInteger(i)||i<0||i>=n))throw Error('肌の頂点番号が不正です。');
 return indices;
}

function skeleton(g: Glb) {
 const parents=new Map<number,number>();
 const nodes=g.j.nodes as Json[];
 nodes.forEach((n,i)=>(n.children??[]).forEach((k:number)=>parents.set(k,i)));
 const matrices = new Map<number,Matrix4>();
 function world(i:number):Matrix4 {
  const cached=matrices.get(i);if(cached)return cached;
  const n=nodes[i],m=n.matrix?new Matrix4().fromArray(n.matrix):new Matrix4().compose(new Vector3().fromArray(n.translation??[0,0,0]),new Quaternion().fromArray(n.rotation??[0,0,0,1]),new Vector3().fromArray(n.scale??[1,1,1]));
  const parent=parents.get(i);
  if(parent!==undefined)m.premultiply(world(parent));
  matrices.set(i,m);return m;
 }
 const indices=new Set<number>(g.j.skins.flatMap((s:Json)=>s.joints));
 const key=(i:number):string=>{
  const name=nodes[i].name, parent=parents.get(i);
  return indices.has(parent??-1)?key(parent!)+'/'+name:name;
 };
 const joints=new Map<string,Matrix4>();
 for(const i of indices){const k=key(i);if(!k||joints.has(k))throw Error('同名の骨を区別できません。');joints.set(k,world(i));}
 return {joints,key,world};
}

function morphSignature(g: Glb) {
 const ex=g.j.extensions??{};
 const expressions=ex.VRMC_vrm?.expressions;
 const modern=Object.entries({...expressions?.preset,...expressions?.custom}).map(([name,config])=>[name,((config as Json)?.morphTargetBinds??[]).map((b:Json)=>b.index).sort()]);
 const legacy=(ex.VRM?.blendShapeMaster?.blendShapeGroups??[]).map((x:Json)=>[x.name,(x.binds??[]).map((b:Json)=>b.index).sort()]);
 const face=(g.j.nodes as Json[]).filter(n=>n.mesh!==undefined&&/face|head|顔/i.test(n.name??'')).map(n=>(g.j.meshes[n.mesh].primitives as Json[]).map(p=>p.targets?.length??0).sort());
 return JSON.stringify([(modern.length?modern:legacy).sort(),face]);
}

function positions(g:Glb,parts: Part[]) {
 const byAccessor=new Map<number,Set<number>>();
 for(const part of parts){
  const p=partPrimitive(g,part), id=p.attributes.POSITION, used=byAccessor.get(id)??new Set<number>();
  for(const index of usedIndices(g,p))used.add(index);
  byAccessor.set(id,used);
 }
 return [...byAccessor].flatMap(([id,used])=>{
  const points=readAccessor(g,id);return [...used].map(i=>points[i]);
 });
}

function nearestMatch(points: number[][],reference: number[][]): number {
 const voxel=(p:number[])=>p.map(v=>Math.floor(v/tolerance));
 const table=new Map<string,number[][]>();
 for(const p of reference){const key=voxel(p).join(','),list=table.get(key)??[];list.push(p);table.set(key,list);}
 let max=0;
 for(const p of points){
  const [x,y,z]=voxel(p);let distance=Infinity;
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){
   for(const q of table.get([x+dx,y+dy,z+dz].join(','))??[])distance=Math.min(distance,Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]));
  }
  if(distance>tolerance)throw Error('参照の肌が一致しません。体型を変える前の、同じアバターから肌マスクを外したVRMを選んでください。');
  max=Math.max(max,distance);
 }
 return max;
}

export function skinParts(buffer:ArrayBuffer,roles:PartRoles={}) {
 return inspectParts(buffer).filter(p=>(roles[p.key]??p.role)==='body');
}

export function validateReference(source:ArrayBuffer,reference:ArrayBuffer,roles:PartRoles) {
 const a=decodeVroidGlb(source),b=decodeVroidGlb(reference);
 const as=skeleton(a),bs=skeleton(b);
 if(a.j.scenes[a.j.scene??0].extras?.vroidBody?.source!==b.j.scenes[b.j.scene??0].extras?.vroidBody?.source)throw Error('参照VRMは元と同じVRMバージョンで書き出してください。');
 if(as.joints.size!==bs.joints.size||[...as.joints.keys()].some(k=>!bs.joints.has(k)))throw Error('参照の骨の名前・数・親子関係が一致しません。');
 let maxBone=0;
 for(const [key,world] of as.joints){
  const rw=bs.joints.get(key)!;
  const delta=new Vector3().setFromMatrixPosition(world).distanceTo(new Vector3().setFromMatrixPosition(rw));
  if(!Number.isFinite(delta)||delta>tolerance||world.elements.some((x,k)=>![12,13,14].includes(k)&&Math.abs(x-rw.elements[k])>.0005))throw Error('参照の骨の位置または向きが一致しません。');
  maxBone=Math.max(maxBone,delta);
 }
 if(morphSignature(a)!==morphSignature(b))throw Error('参照の顔または表情モーフ構成が一致しません。');
 const ap=skinParts(source,roles),bp=skinParts(reference);
 if(!ap.length||!bp.length)throw Error('元または参照の肌を判別できません。');
 const aPoints=positions(a,ap),bPoints=positions(b,bp);
 if(aPoints.length<32||bPoints.length<32)throw Error('残存肌が少なく、同じアバターか照合できません。');
 const maxSkin=nearestMatch(aPoints,bPoints);
 return {maxBoneMm:maxBone*1000,maxSkinMm:maxSkin*1000,sourceVertices:aPoints.length,referenceVertices:bPoints.length};
}

export function assetWriter(g:Glb) {
 const chunks:Uint8Array[]=[g.bin];let length=g.bin.length;
 function view(bytes:Uint8Array, template:Json={}) {
  const pad=(4-length%4)%4;if(pad){chunks.push(new Uint8Array(pad));length+=pad;}
  const index=g.j.bufferViews.push({...template,buffer:0,byteOffset:length,byteLength:bytes.length})-1;
  chunks.push(bytes);length+=bytes.length;return index;
 }
 function finish(){
  const bytes=new Uint8Array(length);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  g.j.buffers[0].byteLength=length;return encodeVroidGlb(g.j,bytes);
 }
 return {view,finish};
}

export function transferReferenceSkin(source:ArrayBuffer,reference:ArrayBuffer,roles:PartRoles,verified?:ReturnType<typeof validateReference>) {
 const result=verified??validateReference(source,reference,roles);
 const a=decodeVroidGlb(source),b=decodeVroidGlb(reference),writer=assetWriter(a);
 const as=skeleton(a),bs=skeleton(b);
 const ap=skinParts(source,roles),bp=skinParts(reference);
 const sourceNodes=[...new Set(ap.map(p=>p.node))];
 const refNodes=[...new Set(bp.map(p=>p.node))];
 if(sourceNodes.length!==refNodes.length) throw Error('参照の肌メッシュ構成が異なります。');
 const remapRoles:PartRoles={...roles};
 const viewCache=new Map<number,number>(),accessorCache=new Map<number,number>(),textureCache=new Map<number,number>(),materialCache=new Map<number,number>(),imageCache=new Map<number,number>(),samplerCache=new Map<number,number>();
 function copyView(id:number){
  if(!viewCache.has(id)){
   const original=b.j.bufferViews[id],from=original.byteOffset??0;
   viewCache.set(id,writer.view(b.bin.subarray(from,from+original.byteLength),original));
  }return viewCache.get(id)!;
 }
 function copyAccessor(id:number){
  if(!accessorCache.has(id)){
   const c=structuredClone(b.j.accessors[id]);
   if(c.bufferView!==undefined)c.bufferView=copyView(c.bufferView);
   if(c.sparse){c.sparse.indices.bufferView=copyView(c.sparse.indices.bufferView);c.sparse.values.bufferView=copyView(c.sparse.values.bufferView);}
   accessorCache.set(id,a.j.accessors.push(c)-1);
  }return accessorCache.get(id)!;
 }
 function copyTexture(id:number):number{
  if(textureCache.has(id))return textureCache.get(id)!;
  const t=structuredClone(b.j.textures[id]);
  if(t.extensions)throw Error('参照の特殊なテクスチャ形式に対応していません。');
  const imageId=t.source;
  if(!imageCache.has(imageId)){const im=structuredClone(b.j.images[imageId]);im.bufferView=copyView(im.bufferView);imageCache.set(imageId,(a.j.images??=[]).push(im)-1);}
  t.source=imageCache.get(imageId);
  if(t.sampler!==undefined){
   const id=t.sampler;if(!samplerCache.has(id))samplerCache.set(id,(a.j.samplers??=[]).push(structuredClone(b.j.samplers[id]))-1);
   t.sampler=samplerCache.get(id);
  }
  const idx=(a.j.textures??=[]).push(t)-1;textureCache.set(id,idx);return idx;
 }
 function copyMaterial(id:number){
  if(materialCache.has(id))return materialCache.get(id)!;
  const c=structuredClone(b.j.materials[id]);
  const changes=(obj:Json)=>{for(const [key,value] of Object.entries(obj)){if(!value||typeof value!=='object')continue;if(/Texture$/.test(key)&&Number.isInteger(value.index))value.index=copyTexture(value.index);else changes(value);}};
  changes(c);
  c.name='Reference_Body_SKIN '+(c.name??'');
  const index=a.j.materials.push(c)-1;materialCache.set(id,index);return index;
 }
 let triangles=0;
 for(const nodeId of sourceNodes){
  const target=a.j.nodes[nodeId], matching=refNodes.filter(i=>b.j.nodes[i].name===target.name);
  if(matching.length!==1)throw Error('参照の肌ノード名が一致しません。');
  const refId=matching[0],refNode=b.j.nodes[refId];
  const ts=a.j.skins[target.skin],rs=b.j.skins[refNode.skin];
  if(!ts||!rs)throw Error('参照と元の肌には骨が必要です。');
  const targetJoints=new Map(ts.joints.map((id:number,i:number)=>[as.key(id),i]));
  const jointMap=rs.joints.map((id:number)=>targetJoints.get(bs.key(id))) as (number|undefined)[];
  const targetBinds=readAccessor(a,ts.inverseBindMatrices), refBinds=readAccessor(b,rs.inverseBindMatrices);
  const mesh=structuredClone(a.j.meshes[target.mesh]);
  const oldSkin=new Set(ap.filter(p=>p.node===nodeId).map(p=>p.primitive));
  const requiredTargets=mesh.primitives[0].targets?.length??0;
  const next:Json[]=[];
  const retained=(mesh.primitives as Json[]).map((prim,i)=>({prim,label:roles[nodeId+':'+i],i})).filter(({i})=>!oldSkin.has(i));
  for(const i of mesh.primitives.keys())delete remapRoles[nodeId+':'+i];
  for(const part of bp.filter(p=>p.node===refId)){
   const orig=partPrimitive(b,part), p=structuredClone(orig);
   if((p.mode??4)!==4||p.extensions||p.attributes.JOINTS_1!==undefined||p.attributes.WEIGHTS_1!==undefined)throw Error('参照の肌は三角形・4本までの骨に対応しています。');
   const joints=readAccessor(b,orig.attributes.JOINTS_0), weights=readAccessor(b,orig.attributes.WEIGHTS_0);
   const used=new Set(usedIndices(b,orig)),count=joints.length;
   const transferred=new Uint16Array(count*4);
   for(const i of used){
    const w=weights[i], js=joints[i];
    if(!w||!js||w.length!==4||js.length!==4||w.some(x=>!Number.isFinite(x)||x<0)||Math.abs(w.reduce((s,x)=>s+x,0)-1)>.001)throw Error('参照の肌に不正な骨ウェイトがあります。');
    for(let k=0;k<4;k++){
     if(w[k]===0)continue;
     const from=js[k],to=jointMap[from];
     if(typeof to!=='number'||!refBinds[from]||!targetBinds[to]||refBinds[from].some((v,k)=>Math.abs(v-targetBinds[to][k])>.0005))throw Error('参照と元の肌の骨のバインド姿勢が一致しません。');
     transferred[i*4+k]=to;
    }
   }
   for(const name of Object.keys(p.attributes))p.attributes[name]=copyAccessor(p.attributes[name]);
   p.attributes.JOINTS_0=a.j.accessors.push({bufferView:writer.view(new Uint8Array(transferred.buffer)),componentType:5123,count,type:'VEC4'})-1;
   if(p.indices!==undefined)p.indices=copyAccessor(p.indices);
   p.material=copyMaterial(p.material);
   if((p.targets?.length??0)>requiredTargets)throw Error('参照の肌モーフを元の骨格に移せません。');
   if(requiredTargets){
    p.targets=(p.targets??[]).map((t:Json)=>Object.fromEntries(Object.entries(t).map(([k,i])=>[k,copyAccessor(i as number)])));
    if(p.targets.length<requiredTargets){
     const zero=a.j.accessors.push({bufferView:writer.view(new Uint8Array(count*12)),componentType:5126,count,type:'VEC3',min:[0,0,0],max:[0,0,0]})-1;
     while(p.targets.length<requiredTargets)p.targets.push({POSITION:zero});
    }
   }
   remapRoles[nodeId+':'+next.length]='body';next.push(p);
   triangles+=usedIndices(b,orig).length/3;
  }
  for(const {prim,label} of retained){if(label)remapRoles[nodeId+':'+next.length]=label;next.push(prim);}
  mesh.primitives=next;target.mesh=a.j.meshes.push(mesh)-1;
 }
 a.j.extensionsUsed=[...new Set([...(a.j.extensionsUsed??[]),...(b.j.extensionsUsed??[]).filter((s:string)=>s.startsWith('KHR_materials_')||s==='KHR_texture_transform')])];
 const scene=a.j.scenes[a.j.scene??0];
 const report={method:'matched-reference',...result,triangles};
 scene.extras={...scene.extras,skinSupplement:report};
 return {buffer:writer.finish(),roles:remapRoles,report};
}
