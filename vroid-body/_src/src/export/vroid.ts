import { Matrix4, Vector3, Quaternion, Matrix3 } from 'three';
import type { BodyParams } from '../model/params';
import type { FixedChestSettings } from '../model/fixedChest';
import { adjustVroidSeam, createDetailedVroidWarp, jointRegion, normalizeVroidDetail, vroidSeamSettings } from './vroidShape';
import { refineVroidRelief } from './vroidRelief';
type Json = Record<string, any>;
const map: Record<string,string> = {hips:'hips',spine:'spine',chest:'chest',neck:'neck',head:'head'};
for (const [s,a] of [['left','l'],['right','r']]) {
 for (const [v,b] of Object.entries({Shoulder:'clavicle',UpperArm:'upperarm',LowerArm:'forearm',Hand:'hand',UpperLeg:'thigh',LowerLeg:'shin',Foot:'foot',Toes:'toe'})) map[s+v]=b+'_'+a;
 for (const [digit,label] of Object.entries({Index:'index',Middle:'middle',Ring:'ring',Little:'pinky'})) for (const [segment,joint] of Object.entries({Proximal:'mcp',Intermediate:'pip',Distal:'dip'})) map[s+digit+segment]=label+'_'+joint+'_'+a;
}
const required = ['hips','spine','chest','neck','head','upperarm_l','forearm_l','hand_l','upperarm_r','forearm_r','hand_r','thigh_l','shin_l','foot_l','thigh_r','shin_r','foot_r'];
export const neutral = { height:1,shoulder:1,waist:1,hips:1 };
type PrimaryShape = typeof neutral;
export type Shape = PrimaryShape & {detail?: BodyParams; chest?: FixedChestSettings};
export function decodeVroidGlb(data:ArrayBuffer) {
 const dv=new DataView(data);
 if (dv.byteLength<28 || dv.getUint32(0,true)!==0x46546c67 || dv.getUint32(4,true)!==2 || dv.getUint32(8,true)!==dv.byteLength) throw Error('VRoid Studioから書き出したVRMを選んでください。');
 const n=dv.getUint32(12,true), p=20+n;
 if (n>12*1024*1024 || p+8>data.byteLength || dv.getUint32(16,true)!==0x4e4f534a || dv.getUint32(p+4,true)!==0x004e4942 || p+8+dv.getUint32(p,true)!==data.byteLength) throw Error('外部ファイルのない、単一ファイルのVRMが必要です。');
 const j=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,n))) as Json;
 if(j.buffers?.length!==1 || j.buffers[0].uri || j.images?.some((i:Json)=>i.uri) || j.extensionsRequired?.some((x:string)=>/draco|meshopt|quantization|basisu/i.test(x))) throw Error('外部テクスチャ・一部の圧縮には未対応です。VRoid Studioで書き出し直してください。');
 return { j, bin: new Uint8Array(data,p+8) };
}
export function encodeVroidGlb(j:Json, bin:Uint8Array) {
 const txt=new TextEncoder().encode(JSON.stringify(j)), n=(txt.length+3)&~3, b=(bin.length+3)&~3;
 const out=new ArrayBuffer(28+n+b), dv=new DataView(out), u8=new Uint8Array(out);
 [0x46546c67,2,out.byteLength,n,0x4e4f534a].forEach((v,i)=>dv.setUint32(i*4,v,true));
 u8.fill(32,20,20+n); u8.set(txt,20); dv.setUint32(20+n,b,true); dv.setUint32(24+n,0x004e4942,true); u8.set(bin,28+n);
 return out;
}
export function convertVroid(data:ArrayBuffer, input:Shape=neutral) {
 const {j,bin}=decodeVroidGlb(data);
 const is0=!!j.extensions?.VRM;
 const modern=j.extensions?.VRMC_vrm?.humanoid?.humanBones;
 const legacy=j.extensions?.VRM?.humanoid?.humanBones;
 if (!modern && !Array.isArray(legacy)) throw Error('VRM 0.x / 1.0 の人型モデルを選んでください（.vroidの編集ファイルではなくVRMです）。');
 const nodes=j.nodes as Json[], skins=j.skins as Json[], meshes=j.meshes as Json[];
 if(!nodes?.length||!skins?.length||!meshes?.length||!j.scenes?.[j.scene??0]) throw Error('頭・体・骨のあるVRMが必要です。');
 const used=new Map<string,number>();
 for (const [name,node] of (modern ? Object.entries(modern).map(([n,v])=>[n,(v as Json).node]) : legacy.map((v:Json)=>[v.bone,v.node]))) {
  const side=name.startsWith('left')?'l':'r';
  const thumb=(name.startsWith('left')||name.startsWith('right')) ? name.match(/Thumb(Metacarpal|Proximal|Intermediate|Distal)$/)?.[1] : undefined;
  const thumbName=thumb? 'thumb_'+(is0?{Proximal:'cmc',Intermediate:'mcp',Distal:'ip'}:{Metacarpal:'cmc',Proximal:'mcp',Distal:'ip'})[thumb as 'Proximal'|'Distal']+'_'+side:undefined;
  const label=map[name]??thumbName;
  if(label&&!label.includes('undefined')&&Number.isInteger(node)&&nodes[node]) used.set(label,node);
 }
 // A missing optional VRM chest/neck is not silently passed as usable in 傀儡.
 const missing=required.filter(x=>!used.has(x));
 if (missing.length) throw Error('傀儡に必要な骨が見つかりません：'+missing.join('、'));
 const named=new Map([...used].map(([k,v])=>[v,k]));
 if(named.size!==used.size) throw Error('人型骨の割り当てが重複しています。');
 const rigIds=[...used].filter(([k])=>required.includes(k)).map(([,id])=>id);
 if(!nodes.some(n=>n.mesh!==undefined&&n.skin!==undefined)) throw Error('骨格で動くVRMメッシュが必要です。');
 const primary=(key:keyof PrimaryShape)=>Number.isFinite(input[key])?Math.min(1.2,Math.max(.8,input[key])):1;
 const shape:Shape={height:primary('height'),shoulder:primary('shoulder'),waist:primary('waist'),hips:primary('hips')};
 const details=normalizeVroidDetail(input.detail,input.chest);
 const seam=vroidSeamSettings(details.values);
 const dirty=details.active||Object.keys(neutral).some(k=>shape[k as keyof PrimaryShape]!==1);
 if(details.bodyActive)shape.detail=details.values;
 if(details.chestWarp.chestActive||details.chestWarp.reliefActive)shape.chest=details.chestValues;
 const parent=Array(nodes.length).fill(-1) as number[];
 nodes.forEach((n,i)=>(n.children??[]).forEach((c:number)=>{ if(!nodes[c]||parent[c]!==-1) throw Error('未対応のノード構造です。'); parent[c]=i; }));
 const local=nodes.map((n)=>n.matrix?new Matrix4().fromArray(n.matrix):new Matrix4().compose(new Vector3().fromArray(n.translation??[0,0,0]),new Quaternion().fromArray(n.rotation??[0,0,0,1]),new Vector3().fromArray(n.scale??[1,1,1])));
 function worlds(l:Matrix4[]) {
  const out:Matrix4[]=[], visiting=new Set<number>();
  function visit(i:number):Matrix4 {if(out[i])return out[i];if(visiting.has(i))throw Error('骨の階層に循環があります。');visiting.add(i);out[i]=parent[i]<0?l[i].clone():visit(parent[i]).clone().multiply(l[i]);visiting.delete(i);return out[i];}
  return l.map((_,i)=>visit(i));
 }
 const old=worlds(local), C=is0?new Matrix4().makeRotationY(Math.PI):new Matrix4();
 const ci=C.clone().invert(), identity=new Matrix4();
 const norm=old.map(m=>C.clone().multiply(m));
 const bone=(k:string)=>new Vector3().setFromMatrixPosition(norm[used.get(k)!]);
 const yH=bone('hips').y,yC=bone('chest').y,yN=bone('neck').y,yHead=bone('head').y;
 if(!(yH>0&&yH<yC&&yC<yN&&yN<=yHead&&yHead<5)) throw Error('直立・メートル単位のVRoidモデルを使用してください。');
 const pelvisX=bone('hips').x;
 const detailed=details.active?createDetailedVroidWarp(name=>used.has(name)?bone(name):undefined,details):undefined;
 function mappedAncestor(id:number):number|undefined {
  for(let node=id;node>=0;node=parent[node])if(named.has(node))return node;
 }
 const ancestors=nodes.map((_,id)=>mappedAncestor(id));
 function bump(y:number,lo:number,mid:number,hi:number) {
  if(y<=lo||y>=hi)return 0;
  const t=y<=mid?(y-lo)/(mid-lo):(hi-y)/(hi-mid);return t*t*(3-2*t);
 }
 function warp(p:Vector3) {
  if(!dirty)return p;
  const y=p.y;
  const shoulder = bump(y,yC-.015,(yC+yN)*.5,yHead);
  const waist = bump(y,yH*.96,(yH+yC)*.5,yC);
  const hip = bump(y,yH*.75,yH,(yH+yC)*.55);
  p.x=pelvisX+(p.x-pelvisX)*(1+(shape.shoulder-1)*shoulder+(shape.waist-1)*waist+(shape.hips-1)*hip);
  // Keep head geometry unchanged in size. Adjust below neck; bones and mesh use the same map.
  p.y=y+(shape.height-1)*Math.min(y,yN);
  return p;
 }
 // Move skeleton origins with the shape but keep rotations/scales, relative bone hierarchy and names.
 const joints=new Set<number>([...skins.flatMap(s=>s.joints),...rigIds]);
 const wrappers=new Set<number>();
 for(const id of joints)for(let p=parent[id];p>=0;p=parent[p])if(!joints.has(p))wrappers.add(p);
 const provisional:Matrix4[]=[];
 const newLocal:Matrix4[]=[];
 function deformNode(i:number):Matrix4 {
  if(provisional[i])return provisional[i];
  const parentMat=parent[i]<0?null:deformNode(parent[i]);
  if(wrappers.has(i)){
   // Three's Skeleton.pose assumes a non-bone parent of root joints is identity.
   newLocal[i]=parentMat?parentMat.clone().invert():new Matrix4();
  } else if(joints.has(i)){
   const newWorld=norm[i].clone();
   const position=new Vector3().setFromMatrixPosition(newWorld);
   if(detailed){
    const anchor=ancestors[i];
    if(anchor!==undefined){
     const original=new Vector3().setFromMatrixPosition(norm[anchor]);
     position.add(detailed.joint(original.clone(),named.get(anchor)!).sub(original));
    }else detailed.point(position,0,0,false,false);
   }
   newWorld.setPosition(warp(position));
   newLocal[i]=parentMat?parentMat.clone().invert().multiply(newWorld):newWorld;
  } else newLocal[i]=parentMat?local[i]:norm[i];
  return provisional[i]=parentMat?parentMat.clone().multiply(newLocal[i]):newLocal[i];
 }
 nodes.forEach((_,i)=>deformNode(i));
 const next=worlds(newLocal);
 nodes.forEach((n,i)=>{
  if(!named.has(i) && new Set(named.values()).has(n.name)) n.name='source_'+n.name+'_'+i;
  if(named.has(i)) n.name=named.get(i);
  if(!newLocal[i].equals(local[i])) {
   const t=new Vector3(),q=new Quaternion(),s=new Vector3(); newLocal[i].decompose(t,q,s);
   delete n.matrix; n.translation=t.toArray(); n.rotation=q.toArray(); n.scale=s.toArray();
  }
 });
 if(dirty && j.animations?.some((a:Json)=>a.channels?.some((ch:Json)=>ch.target.path==='translation'&&joints.has(ch.target.node)))) throw Error('移動アニメーション入りのVRMは体型調整できません。');
 const pieces:Uint8Array[]=[bin]; let length=bin.length;
 const dv=new DataView(bin.buffer,bin.byteOffset,bin.byteLength);
 function read(id:number,d:number,integer=false):Float32Array {
  const a=j.accessors?.[id];
  const sizes:Record<number,number>={5121:1,5123:2,5125:4,5126:4};
  const size=sizes[a?.componentType];
  if(!a||!size||(!integer&&(a.normalized||a.componentType!==5126))||a.type!==({1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4',16:'MAT4'} as Record<number,string>)[d])throw Error('頂点・骨の形式が未対応です。');
  const scale=a.normalized?(a.componentType===5121?255:a.componentType===5123?65535:1):1;
  const get=(offset:number)=>a.componentType===5126?dv.getFloat32(offset,true):(size===1?dv.getUint8(offset):size===2?dv.getUint16(offset,true):dv.getUint32(offset,true))/scale;
  if(!Number.isSafeInteger(a.count)||a.count<0||a.count>3_000_000)throw Error('頂点数が不正です。');
  function view(id:number,offset:number,required:number) {
   const v=j.bufferViews?.[id],start=(v?.byteOffset??0)+offset;
   if(!v||v.buffer!==0||!Number.isSafeInteger(start)||start<0||offset<0||offset+required>v.byteLength||start+required>bin.length)throw Error('頂点データの範囲が不正です。');
   return start;
  }
  const out=new Float32Array(a.count*d);
  if(a.bufferView!==undefined){
   const step=j.bufferViews?.[a.bufferView]?.byteStride??d*size;
   if(step<d*size)throw Error('頂点の並びが不正です。');
   const start=view(a.bufferView,a.byteOffset??0,step*Math.max(0,a.count-1)+d*size);
   for(let i=0;i<a.count;i++)for(let k=0;k<d;k++)out[i*d+k]=get(start+step*i+k*size);
  }
  if(a.sparse){
   const {count,indices,values}=a.sparse;
   const width=({5121:1,5123:2,5125:4} as Record<number,number>)[indices.componentType];
   if(!width||!Number.isSafeInteger(count)||count<0||count>a.count)throw Error('表情の頂点情報が不正です。');
   const from=view(indices.bufferView,indices.byteOffset??0,count*width);
   const vals=view(values.bufferView,values.byteOffset??0,count*d*size);
   for(let i=0;i<count;i++){
    const at=from+i*width, vertex=width===1?dv.getUint8(at):width===2?dv.getUint16(at,true):dv.getUint32(at,true);
    if(vertex>=a.count)throw Error('表情の頂点位置が不正です。');
    for(let k=0;k<d;k++)out[vertex*d+k]=get(vals+(i*d+k)*size);
   }
  }
  return out;
 }
 function append(f:Float32Array,type:string, count:number, bounds=false) {
  const raw=new Uint8Array(f.buffer); const a:Json={bufferView:j.bufferViews.length,componentType:5126,count,type};
  if(bounds){a.min=[Infinity,Infinity,Infinity];a.max=[-Infinity,-Infinity,-Infinity]; for(let i=0;i<f.length;i++){const k=i%3;a.min[k]=Math.min(a.min[k],f[i]);a.max[k]=Math.max(a.max[k],f[i]);}}
  j.bufferViews.push({buffer:0,byteOffset:length,byteLength:raw.length}); pieces.push(raw); length+=raw.length; return j.accessors.push(a)-1;
 }
 function appendIntegers(array:Uint16Array|Uint32Array,type:string,count:number) {
  const raw=new Uint8Array(array.buffer);
  const accessor={bufferView:j.bufferViews.length,componentType:array instanceof Uint16Array?5123:5125,count,type};
  j.bufferViews.push({buffer:0,byteOffset:length,byteLength:raw.length});pieces.push(raw);length+=raw.length;
  return j.accessors.push(accessor)-1;
 }
 function dataFields(attributes:Record<string,number>) {
  const widths:Record<string,number>={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
  return Object.fromEntries(Object.entries(attributes).map(([name,id])=>{
   const width=widths[j.accessors[id].type];
   if(!width||/^(JOINTS|WEIGHTS)_[1-9]/.test(name))throw Error('この頂点形式では胸の細部を細分化できません。');
   return [name,{width,data:[...read(id,width,true)]}];
  }));
 }
 for(const s of skins) {
  const previous=s.joints as number[], extra=rigIds.filter(i=>!previous.includes(i));
  if(!dirty&&!is0&&!extra.length&&previous.every(id=>next[id].equals(old[id])))continue;
  const a=s.inverseBindMatrices===undefined?null:read(s.inverseBindMatrices,16);
  s.joints=[...previous,...extra];
  const f=new Float32Array(s.joints.length*16);
  s.joints.forEach((id:number,i:number)=>{
   const b=next[id].clone().invert();
   if(i<previous.length) {
    if(a) b.multiply(norm[id]).multiply(new Matrix4().fromArray(a,i*16)).multiply(ci);
    else b.multiply(norm[id]);
   }
   b.toArray(f,i*16);
  });
  s.inverseBindMatrices=append(f,'MAT4',s.joints.length);
 }
 let min=Infinity,max=-Infinity;
 const rootScore=new Map<number,number>();
 const originals=meshes.slice();
 const p=new Vector3(),q=new Vector3(),outV=new Vector3();
 nodes.forEach((n,id)=>{
  if(n.mesh===undefined)return;
  const mesh=originals[n.mesh];
  if(!mesh)throw Error('メッシュが見つかりません。');
  // glTF skinning applies inverse binds to the model-space geometry; skin node transforms are not used.
  const skinned=n.skin!==undefined;
  const inv=skinned?identity:next[id].clone().invert();
  const xm=skinned?C:norm[id];
  const edit=dirty||(is0&&skinned)||(!skinned&&!xm.equals(next[id]));
  const newMesh=edit?structuredClone(mesh):mesh;
  const facesByPosition=new Map<number,Uint32Array>();
  const stableJoints=skinned?(skins[n.skin].joints as number[]):[];
  const regions=stableJoints.map(id=>jointRegion(named.get(ancestors[id]??-1)));
  const fingers=stableJoints.map(id=>/^(thumb|index|middle|ring|pinky)_/.test(named.get(ancestors[id]??-1)??''));
  if(seam.smooth&&skinned){
   const pooled=new Map<number,number[]>();
   for(const prim of mesh.primitives as Json[]){
    const id=prim.attributes.POSITION;
    const faces=pooled.get(id)??[];
    if(prim.indices===undefined)for(let i=0;i<j.accessors[id].count;i++)faces.push(i);
    else for(const index of read(prim.indices,1,true))faces.push(index);
    pooled.set(id,faces);
   }
   for(const [position,faces] of pooled)facesByPosition.set(position,Uint32Array.from(faces));
  }
  let minNode=Infinity,maxNode=-Infinity;
  newMesh.primitives.forEach((prim:Json,i:number)=>{
   const oldPrim=mesh.primitives[i];
   const material=j.materials?.[oldPrim.material]?.name??'';
   const keepHead=/face|head|eye|hair|顔|頭|目|髪/i.test(material+' '+(n.name??''));
   const skinMaterial=/skin|肌/i.test(material)&&!keepHead;
   const rawPosition=read(oldPrim.attributes.POSITION,3);
   const refined=detailed&&skinMaterial&&details.chestWarp.reliefActive&&(prim.mode??4)===4
    ?refineVroidRelief({
     attributes:dataFields(oldPrim.attributes),targets:(oldPrim.targets??[]).map(dataFields),
     indices:oldPrim.indices===undefined?Uint32Array.from({length:rawPosition.length/3},(_,i)=>i):Uint32Array.from(read(oldPrim.indices,1,true)),
    },position=>detailed.refines(position.applyMatrix4(xm)))
    :undefined;
   const a=refined?Float32Array.from(refined.attributes.POSITION.data):rawPosition, b=a.slice(), posCount=a.length/3;
   const joints=detailed&&skinned&&!keepHead&&oldPrim.attributes.JOINTS_0!==undefined
    ?refined?Float32Array.from(refined.attributes.JOINTS_0.data):read(oldPrim.attributes.JOINTS_0,4,true)
    :undefined;
   const weights=joints?refined?Float32Array.from(refined.attributes.WEIGHTS_0.data):read(oldPrim.attributes.WEIGHTS_0,4,true):undefined;
   let arm=0,leg=0;
   function setRegion(vertex:number) {
    arm=0;leg=0;
    if(!joints||!weights)return;
    const start=vertex*4;
    for(let i=start;i<start+4;i++){
     const region=regions[joints[i]];
     if(region==='arm')arm+=weights[i];
     if(region==='leg')leg+=weights[i];
    }
    const sum=Math.max(1,arm+leg);
    arm/=sum;leg/=sum;
   }
   function mapModel(position:Vector3) {
    detailed?.point(position,arm,leg,keepHead,skinMaterial);
    if(detailed&&keepHead){
     position.y+=(shape.height-1)*yN;
     return position;
    }
    return warp(position);
   }
   const positionMap=(position:Vector3)=>mapModel(position.applyMatrix4(xm)).applyMatrix4(inv);
   for(let k=0;k<a.length;k+=3){
    setRegion(k/3);
    p.fromArray(a,k); q.copy(p).applyMatrix4(xm); mapModel(q); min=Math.min(min,q.y);max=Math.max(max,q.y);minNode=Math.min(minNode,q.y);maxNode=Math.max(maxNode,q.y);
    if(edit) q.applyMatrix4(inv).toArray(b,k);
   }
   if(!edit)return;
   if(refined){
    prim.indices=appendIntegers(refined.indices,'SCALAR',refined.indices.length);
    const handled=new Set(['POSITION','NORMAL','TANGENT','JOINTS_0','WEIGHTS_0']);
    for(const [name,{width,data}] of Object.entries(refined.attributes)){
     if(!handled.has(name))prim.attributes[name]=append(Float32Array.from(data),j.accessors[oldPrim.attributes[name]].type,data.length/width);
    }
    if(joints&&weights){
     prim.attributes.JOINTS_0=appendIntegers(Uint16Array.from(joints),'VEC4',posCount);
     prim.attributes.WEIGHTS_0=append(weights,'VEC4',posCount);
    }
   }
   const faces=refined?.indices??facesByPosition.get(oldPrim.attributes.POSITION);
   const adjusted=seam.active&&weights&&joints?adjustVroidSeam(b,weights,joints,fingers,seam,faces):undefined;
   if(adjusted?.weights)prim.attributes.WEIGHTS_0=append(adjusted.weights,'VEC4',posCount);
   prim.attributes.POSITION=append(b,'VEC3',posCount,true);
   for(const [idx,target] of (prim.targets??[]).entries()){
    if(refined)for(const [name,{width,data}] of Object.entries(refined.targets[idx])){
     if(name!=='POSITION')target[name]=append(Float32Array.from(data),j.accessors[target[name]].type,data.length/width);
    }
    if(target.POSITION===undefined)continue;
    const delta=refined?Float32Array.from(refined.targets[idx].POSITION.data):read(oldPrim.targets[idx].POSITION,3);
    if(delta.length!==a.length)throw Error('表情データと頂点数が一致しません。');
    for(let k=0;k<a.length;k+=3){setRegion(k/3);p.fromArray(a,k);q.fromArray(delta,k);positionMap(p.add(q));p.sub(outV.fromArray(adjusted?.unsmoothed??b,k)).toArray(delta,k);}
    target.POSITION=append(delta,'VEC3',posCount,true);
   }
   // Transform shading normals and tangents with the local Jacobian of the deformation.
   const normal=prim.attributes.NORMAL===undefined?null:refined?Float32Array.from(refined.attributes.NORMAL.data):read(oldPrim.attributes.NORMAL,3);
   const tangent=prim.attributes.TANGENT===undefined?null:refined?Float32Array.from(refined.attributes.TANGENT.data):read(oldPrim.attributes.TANGENT,4);
   if(normal||tangent) {
    const m=new Matrix3(),nm=new Matrix3(),x=new Vector3(),y=new Vector3(),z=new Vector3(),base=new Vector3(),eps=1e-4;
    for(let k=0;k<posCount;k++){
     setRegion(k);
     p.fromArray(a,k*3);base.copy(p);positionMap(base);
     x.copy(p);x.x+=eps;positionMap(x);x.sub(base).divideScalar(eps);
     y.copy(p);y.y+=eps;positionMap(y);y.sub(base).divideScalar(eps);
     z.copy(p);z.z+=eps;positionMap(z);z.sub(base).divideScalar(eps);
     m.set(x.x,y.x,z.x,x.y,y.y,z.y,x.z,y.z,z.z);nm.copy(m).invert().transpose();
     if(normal){
      q.fromArray(normal,k*3).applyMatrix3(nm);
      if(adjusted?.normals)q.add(p.fromArray(adjusted.normals,k*3));
      q.normalize().toArray(normal,k*3);
     }
     if(tangent){q.fromArray(tangent,k*4).applyMatrix3(m).normalize().toArray(tangent,k*4);}
    }
    if(normal)prim.attributes.NORMAL=append(normal,'VEC3',posCount);
    if(tangent)prim.attributes.TANGENT=append(tangent,'VEC4',posCount);
   }
  });
  if(edit)n.mesh=meshes.push(newMesh)-1;
  if(skinned)rootScore.set(id,maxNode-minNode);
 });
 if(!Number.isFinite(max)||max-min<=0)throw Error('モデルの高さを取得できません。');
 // Keep underlying meshes, textures, UVs, weights and morphs. Legacy apps consume normal GLB.
 // VRM-only physics, expressions controllers and look-at logic are not promised by this export.
 const scene=j.scenes[j.scene??0];
 // Put the full-height body ahead of face-only/hair-only skin meshes, for older consumers that pick the first skin.
 const subtreeScore=(ids:number[]):number=>Math.max(0,...ids.map(i=>Math.max(rootScore.get(i)??0,subtreeScore(nodes[i].children??[]))));
 const sort=(ids:number[])=>ids.sort((a,b)=>subtreeScore([b])-subtreeScore([a]));
 sort(scene.nodes);
 nodes.forEach(n=>{if(n.children)sort(n.children);});
 scene.name='body';
 scene.extras={...scene.extras,format:'spare-body-glb-v1',partType:'body',units:'meters',up:'+Y',front:'+Z',left:'+X',heightMeters:max-Math.min(min,0),headAttached:true,vroidBody:{source:is0?'VRM 0.x':'VRM 1.0',shape}};
 if(j.scene && j.scene!==0){const previous=j.scenes[0];j.scenes[0]=scene;j.scenes[j.scene]=previous;j.scene=0;}
 const merged=new Uint8Array(length);let byte=0;for(const a of pieces){merged.set(a,byte);byte+=a.length;}
 j.buffers[0].byteLength=merged.length;
 return { buffer:encodeVroidGlb(j,merged),height:scene.extras.heightMeters as number,version:is0?'0.x':'1.0' };
}
