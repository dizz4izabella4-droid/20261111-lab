import { decodeVroidGlb, encodeVroidGlb } from './vroid';

type Json = Record<string, any>;
export type Role = 'body' | 'keep' | 'garment' | 'otherGarment' | 'unknown';
export type Part = { key:string; node:number; primitive:number; label:string; role:Role };
export type PartRoles = Record<string, Role>;
export type OutputKind = 'full' | 'body' | 'garment';

// Names are hints only. Ambiguous primitives require the user's decision before splitting.
export function inspectParts(data:ArrayBuffer):Part[] {
 const {j}=decodeVroidGlb(data), parts:Part[]=[];
 j.nodes.forEach((n:Json,node:number)=>{
  if(n.mesh===undefined)return;
  j.meshes[n.mesh].primitives.forEach((p:Json,primitive:number)=>{
   const material=j.materials?.[p.material]?.name??'', name=n.name??'mesh';
   const text=material+' '+name;
   let role:Role='unknown';
   if(/hair|face|eye|brow|lash|mouth|teeth|tongue|髪|顔|目/i.test(text))role='keep';
   else if(/cloth|tops|bottoms|shirt|pants|shoes|dress|skirt|衣|服|靴/i.test(material))role='garment';
   else if(/skin|肌/i.test(material))role='body';
   parts.push({key:node+':'+primitive,node,primitive,label:name+' / '+(material||'材質名なし')+' #'+primitive,role});
  });
 });
 return parts;
}

/** Split the already shaped GLB. No fitting, masking, skeleton replacement or recentering. */
export function exportPart(data:ArrayBuffer, kind:OutputKind, roles:PartRoles):ArrayBuffer {
 if(kind==='full')return data.slice(0);
 const {j,bin}=decodeVroidGlb(data), parts=inspectParts(data);
 const role=(p:Part)=>roles[p.key]??p.role;
 if(parts.some(p=>role(p)==='unknown'))throw Error('出力範囲が未確認です。「出力の範囲を確認」で未分類の部位を指定してください。');
 if(!parts.some(p=>role(p)==='garment'))throw Error('服として分離する部位がありません。出力の範囲を確認してください。');
 if(!parts.some(p=>role(p)==='body'))throw Error('肌の部位が確認できないため、素体と服の分離を中止しました。');
 const sourceMeshes=j.meshes, selected:Json[]=[];
 j.nodes.forEach((n:Json,node:number)=>{
  if(n.mesh===undefined)return;
  const mesh=structuredClone(sourceMeshes[n.mesh]);
  mesh.primitives=mesh.primitives.filter((_:Json,primitive:number)=>{
   const p=parts.find(p=>p.node===node&&p.primitive===primitive)!;
   return kind==='garment'?role(p)==='garment':role(p)!=='garment'&&role(p)!=='otherGarment';
  });
  if(!mesh.primitives.length){delete n.mesh;delete n.skin;delete n.weights;return;}
  n.mesh=selected.push(mesh)-1;
  n.extras={...n.extras,partType:kind==='garment'?'garment':'body'};
 });
 if(!selected.length)throw Error('指定した部位の形状がありません。');
 j.meshes=selected;
 if(kind==='garment'){
  // Supplements belong to the body. Do not carry their empty node/skin or status into clothing.
  while(j.nodes.at(-1)?.extras?.skinSupplement){const id=j.nodes.length-1;j.nodes.pop();for(const scene of j.scenes)scene.nodes=scene.nodes.filter((n:number)=>n!==id);}
  while(j.skins.at(-1)?.name==='spare_body_supplement_skin'&&!j.nodes.some((n:Json)=>n.skin===j.skins.length-1))j.skins.pop();
  for(const scene of j.scenes)if(scene.extras)delete scene.extras.skinSupplement;
 }
 // VRM controller extensions refer to original mesh/material numbers. Morph geometry stays intact.
 for(const name of ['VRM','VRMC_vrm','VRMC_springBone','VRMC_node_constraint'])delete j.extensions?.[name];
 const strip=['VRM','VRMC_vrm','VRMC_springBone','VRMC_node_constraint'];
 j.extensionsUsed=j.extensionsUsed?.filter((s:string)=>!strip.includes(s));
 j.extensionsRequired=j.extensionsRequired?.filter((s:string)=>!strip.includes(s));
 for(const n of j.nodes)if(n.extensions)delete n.extensions.VRMC_node_constraint;
 const extras=j.scenes[j.scene??0].extras??{};
 const metadata={schemaVersion:1,partType:kind==='garment'?'garment':'body',coordinateSystem:{up:'Y',forward:'Z',unit:'meter'},
  rig:{skeletonType:'humanoid',boneMapping:Object.fromEntries(j.nodes.filter((n:Json)=>n.name).map((n:Json)=>[n.name,n.name]))},
  source:{application:'vroid-body',version:'0.2',originalSource:extras.vroidBody?.source},
  format:kind==='garment'?'vroid-body-garment-glb-v1':'spare-body-glb-v1',
  units:'meters',up:'+Y',front:'+Z',left:'+X',headAttached:kind==='body',
  vroidBody:{...extras.vroidBody,output:kind,skinCompleteness:kind==='body'?(extras.skinSupplement?'estimated-supplement-requires-review':'unverified-source-may-be-masked'):undefined}};
 j.scenes[j.scene??0].name=kind==='garment'?'garment':'body';
 j.scenes[j.scene??0].extras={...extras,...metadata};
 if(kind==='garment')delete j.scenes[j.scene??0].extras.heightMeters;
 // Metadata at the carrier node as well as the scene is understood by アッセンブル.
 for(const n of j.nodes)if(n.mesh!==undefined)n.extras={...n.extras,schemaVersion:1,partType:metadata.partType,coordinateSystem:metadata.coordinateSystem};
 return compact(j,bin);
}

// Repack only referenced resources, and only indexed vertices. VRoid primitives often share one
// POSITION accessor containing skin AND clothes: removing primitives alone would leak body geometry.
function compact(j:Json, bin:Uint8Array):ArrayBuffer {
 const oldAccessors=j.accessors, oldViews=j.bufferViews, view=new DataView(bin.buffer,bin.byteOffset,bin.byteLength);
 const widths:Record<number,number>={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4};
 const dims:Record<string,number>={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
 const chunks:Uint8Array[]=[],accessors:Json[]=[],views:Json[]=[];let length=0;
 function raw(bytes:Uint8Array){
  const pad=(4-length%4)%4;if(pad){chunks.push(new Uint8Array(pad));length+=pad;}
  const id=views.length;views.push({buffer:0,byteOffset:length,byteLength:bytes.length});chunks.push(bytes);length+=bytes.length;return id;
 }
 function read(id:number):Uint8Array {
  const a=oldAccessors[id],size=widths[a?.componentType]*dims[a?.type];
  if(!size||!Number.isSafeInteger(a.count)||a.count<0||a.count>3e6)throw Error('分離できない頂点形式です。');
  const out=new Uint8Array(a.count*size);
  function copy(v:number,offset:number,count:number,stride:number,target:Uint8Array){
   const bv=oldViews[v],start=(bv?.byteOffset??0)+offset;
   if(!bv||bv.buffer!==0||offset<0||offset+Math.max(0,count-1)*stride+size>bv.byteLength||start+Math.max(0,count-1)*stride+size>bin.length)throw Error('分離する頂点データの範囲が不正です。');
   for(let i=0;i<count;i++)target.set(bin.subarray(start+i*stride,start+i*stride+size),i*size);
  }
  if(a.bufferView!==undefined)copy(a.bufferView,a.byteOffset??0,a.count,oldViews[a.bufferView].byteStride??size,out);
  if(a.sparse){
   const s=a.sparse,iw=widths[s.indices.componentType],bv=oldViews[s.indices.bufferView],start=(bv.byteOffset??0)+(s.indices.byteOffset??0);
   const vals=new Uint8Array(s.count*size);copy(s.values.bufferView,s.values.byteOffset??0,s.count,size,vals);
   for(let k=0;k<s.count;k++){
    const at=start+k*iw,idx=iw===1?view.getUint8(at):iw===2?view.getUint16(at,true):view.getUint32(at,true);
    if(idx>=a.count)throw Error('表情の頂点参照が不正です。');out.set(vals.subarray(k*size,(k+1)*size),idx*size);
   }
  }
  return out;
 }
 function put(id:number,vertices?:number[]){
  const a=structuredClone(oldAccessors[id]),size=widths[a.componentType]*dims[a.type],bytes=read(id);
  const b=vertices?new Uint8Array(vertices.length*size):bytes;
  if(vertices)vertices.forEach((v,i)=>b.set(bytes.subarray(v*size,(v+1)*size),i*size));
  a.count=vertices?.length??a.count;a.bufferView=raw(b);delete a.byteOffset;delete a.sparse;
  if(vertices){delete a.min;delete a.max;if(a.componentType===5126&&a.type==='VEC3'){
   const dv=new DataView(b.buffer);a.min=[Infinity,Infinity,Infinity];a.max=[-Infinity,-Infinity,-Infinity];
   for(let k=0;k<a.count*3;k++){const v=dv.getFloat32(k*4,true),c=k%3;a.min[c]=Math.min(a.min[c],v);a.max[c]=Math.max(a.max[c],v);}
  }}
  return accessors.push(a)-1;
 }
 for(const mesh of j.meshes)for(const p of mesh.primitives){
  const count=oldAccessors[p.attributes.POSITION].count;let ids:number[];
  if(p.indices===undefined)ids=Array.from({length:count},(_,i)=>i);
  else {
   const a=oldAccessors[p.indices],bytes=read(p.indices),v=new DataView(bytes.buffer),w=widths[a.componentType];
   if(a.type!=='SCALAR'||![5121,5123,5125].includes(a.componentType))throw Error('分離できないインデックス形式です。');
   ids=Array.from({length:a.count},(_,i)=>w===1?v.getUint8(i):w===2?v.getUint16(i*2,true):v.getUint32(i*4,true));
  }
  if(ids.some(v=>v>=count))throw Error('頂点の参照が範囲外です。');
  const vertices=[...new Set(ids)],mapping=new Map(vertices.map((v,i)=>[v,i]));
  const indices=Uint32Array.from(ids,v=>mapping.get(v)!);
  p.indices=accessors.push({bufferView:raw(new Uint8Array(indices.buffer)),componentType:5125,count:indices.length,type:'SCALAR'})-1;
  for(const key of Object.keys(p.attributes))p.attributes[key]=put(p.attributes[key],vertices);
  for(const t of p.targets??[])for(const key of Object.keys(t))t[key]=put(t[key],vertices);
 }
 const shared=new Map<number,number>(),reuse=(id:number)=>{if(!shared.has(id))shared.set(id,put(id));return shared.get(id)!;};
 for(const s of j.skins??[])if(s.inverseBindMatrices!==undefined)s.inverseBindMatrices=reuse(s.inverseBindMatrices);
 for(const a of j.animations??[])for(const s of a.samplers){s.input=reuse(s.input);s.output=reuse(s.output);}
 const materialIds=[...new Set<number>(j.meshes.flatMap((m:Json)=>m.primitives.map((p:Json)=>p.material)).filter((v:any)=>v!==undefined))];
 const materialMap=new Map(materialIds.map((v,i)=>[v,i]));j.materials=materialIds.map(id=>j.materials[id]);
 for(const m of j.meshes)for(const p of m.primitives)if(p.material!==undefined)p.material=materialMap.get(p.material);
 const textureIds:number[]=[],textureMap=new Map<number,number>();
 function textureRefs(obj:Json){for(const [key,value] of Object.entries(obj)){
  if(!value||typeof value!=='object')continue;
  if(/Texture$/.test(key)&&(value as Json).index!==undefined){const info=value as Json,id=info.index;if(!textureMap.has(id)){textureMap.set(id,textureIds.length);textureIds.push(id);}info.index=textureMap.get(id);}
  else textureRefs(value as Json);
 }}
 for(const m of j.materials)textureRefs(m);
 j.textures=textureIds.map(id=>j.textures[id]);
 const imageMap=new Map<number,number>(),images:Json[]=[],samplerMap=new Map<number,number>(),samplers:Json[]=[];
 for(const t of j.textures){
  const holders=[t,...Object.values(t.extensions??{})] as Json[];
  for(const holder of holders)if(holder.source!==undefined){const id=holder.source;
   if(!imageMap.has(id)){const im=structuredClone(j.images[id]);if(im.bufferView!==undefined){const v=oldViews[im.bufferView];im.bufferView=raw(bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength));}imageMap.set(id,images.length);images.push(im);}
   holder.source=imageMap.get(id);
  }
  if(t.sampler!==undefined){const id=t.sampler;if(!samplerMap.has(id)){samplerMap.set(id,samplers.length);samplers.push(j.samplers[id]);}t.sampler=samplerMap.get(id);}
 }
 j.images=images;j.samplers=samplers;j.accessors=accessors;j.bufferViews=views;j.buffers=[{byteLength:length}];
 const merged=new Uint8Array(length);let off=0;for(const c of chunks){merged.set(c,off);off+=c.length;}
 return encodeVroidGlb(j,merged);
}
