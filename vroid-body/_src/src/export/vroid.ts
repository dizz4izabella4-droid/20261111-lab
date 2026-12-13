import { Matrix4, Vector3, Quaternion, Matrix3 } from 'three';
type Json = Record<string, any>;
const map: Record<string,string> = {hips:'hips',spine:'spine',chest:'chest',neck:'neck',head:'head'};
for (const [s,a] of [['left','l'],['right','r']]) {
 for (const [v,b] of Object.entries({Shoulder:'clavicle',UpperArm:'upperarm',LowerArm:'forearm',Hand:'hand',UpperLeg:'thigh',LowerLeg:'shin',Foot:'foot',Toes:'toe'})) map[s+v]=b+'_'+a;
 for (const [digit,label] of Object.entries({Index:'index',Middle:'middle',Ring:'ring',Little:'pinky'})) for (const [segment,joint] of Object.entries({Proximal:'mcp',Intermediate:'pip',Distal:'dip'})) map[s+digit+segment]=label+'_'+joint+'_'+a;
}
const required = ['hips','spine','chest','neck','head','upperarm_l','forearm_l','hand_l','upperarm_r','forearm_r','hand_r','thigh_l','shin_l','foot_l','thigh_r','shin_r','foot_r'];
export type Shape = { height:number; shoulder:number; waist:number; hips:number };
export const neutral: Shape = { height:1,shoulder:1,waist:1,hips:1 };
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
 const shape=Object.fromEntries(Object.entries(neutral).map(([k])=>{const v=input[k as keyof Shape]; return [k,Number.isFinite(v)?Math.min(1.2,Math.max(.8,v)):1]})) as Shape;
 const dirty=Object.keys(neutral).some(k=>shape[k as keyof Shape]!==1);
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
   newWorld.setPosition(warp(new Vector3().setFromMatrixPosition(newWorld)));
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
 function read(id:number,d:number):Float32Array {
  const a=j.accessors?.[id];
  if(!a||a.normalized||a.componentType!==5126||a.type!==({3:'VEC3',4:'VEC4',16:'MAT4'} as Record<number,string>)[d])throw Error('頂点・骨の形式が未対応です。');
  if(!Number.isSafeInteger(a.count)||a.count<0||a.count>3_000_000)throw Error('頂点数が不正です。');
  function view(id:number,offset:number,required:number) {
   const v=j.bufferViews?.[id],start=(v?.byteOffset??0)+offset;
   if(!v||v.buffer!==0||!Number.isSafeInteger(start)||start<0||offset<0||offset+required>v.byteLength||start+required>bin.length)throw Error('頂点データの範囲が不正です。');
   return start;
  }
  const out=new Float32Array(a.count*d);
  if(a.bufferView!==undefined){
   const step=j.bufferViews?.[a.bufferView]?.byteStride??d*4;
   if(step<d*4)throw Error('頂点の並びが不正です。');
   const start=view(a.bufferView,a.byteOffset??0,step*Math.max(0,a.count-1)+d*4);
   for(let i=0;i<a.count;i++)for(let k=0;k<d;k++)out[i*d+k]=dv.getFloat32(start+step*i+k*4,true);
  }
  if(a.sparse){
   const {count,indices,values}=a.sparse;
   const width=({5121:1,5123:2,5125:4} as Record<number,number>)[indices.componentType];
   if(!width||!Number.isSafeInteger(count)||count<0||count>a.count)throw Error('表情の頂点情報が不正です。');
   const from=view(indices.bufferView,indices.byteOffset??0,count*width);
   const vals=view(values.bufferView,values.byteOffset??0,count*d*4);
   for(let i=0;i<count;i++){
    const at=from+i*width, vertex=width===1?dv.getUint8(at):width===2?dv.getUint16(at,true):dv.getUint32(at,true);
    if(vertex>=a.count)throw Error('表情の頂点位置が不正です。');
    for(let k=0;k<d;k++)out[vertex*d+k]=dv.getFloat32(vals+(i*d+k)*4,true);
   }
  }
  return out;
 }
 function append(f:Float32Array,type:string, count:number, bounds=false) {
  const raw=new Uint8Array(f.buffer); const a:Json={bufferView:j.bufferViews.length,componentType:5126,count,type};
  if(bounds){a.min=[Infinity,Infinity,Infinity];a.max=[-Infinity,-Infinity,-Infinity]; for(let i=0;i<f.length;i++){const k=i%3;a.min[k]=Math.min(a.min[k],f[i]);a.max[k]=Math.max(a.max[k],f[i]);}}
  j.bufferViews.push({buffer:0,byteOffset:length,byteLength:raw.length}); pieces.push(raw); length+=raw.length; return j.accessors.push(a)-1;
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
  const positionMap=(x:Vector3)=>warp(x.applyMatrix4(xm)).applyMatrix4(inv);
  const edit=dirty||(is0&&skinned)||(!skinned&&!xm.equals(next[id]));
  const newMesh=edit?structuredClone(mesh):mesh;
  let minNode=Infinity,maxNode=-Infinity;
  newMesh.primitives.forEach((prim:Json,i:number)=>{
   const oldPrim=mesh.primitives[i];
   const a=read(oldPrim.attributes.POSITION,3), b=a.slice(), posCount=a.length/3;
   for(let k=0;k<a.length;k+=3){
    p.fromArray(a,k); q.copy(p).applyMatrix4(xm); warp(q); min=Math.min(min,q.y);max=Math.max(max,q.y);minNode=Math.min(minNode,q.y);maxNode=Math.max(maxNode,q.y);
    if(edit) q.applyMatrix4(inv).toArray(b,k);
   }
   if(!edit)return;
   prim.attributes.POSITION=append(b,'VEC3',posCount,true);
   for(const [idx,target] of (prim.targets??[]).entries()){
    if(target.POSITION===undefined)continue;
    const delta=read(oldPrim.targets[idx].POSITION,3);
    if(delta.length!==a.length)throw Error('表情データと頂点数が一致しません。');
    for(let k=0;k<a.length;k+=3){p.fromArray(a,k);q.fromArray(delta,k);positionMap(p.add(q));p.sub(outV.fromArray(b,k)).toArray(delta,k);}
    target.POSITION=append(delta,'VEC3',posCount,true);
   }
   // Transform shading normals and tangents with the local Jacobian of the deformation.
   const normal=prim.attributes.NORMAL===undefined?null:read(oldPrim.attributes.NORMAL,3);
   const tangent=prim.attributes.TANGENT===undefined?null:read(oldPrim.attributes.TANGENT,4);
   if(normal||tangent) {
    const m=new Matrix3(),nm=new Matrix3(),x=new Vector3(),y=new Vector3(),z=new Vector3(),base=new Vector3(),eps=1e-4;
    for(let k=0;k<posCount;k++){
     p.fromArray(a,k*3);base.copy(p);positionMap(base);
     x.copy(p);x.x+=eps;positionMap(x);x.sub(base).divideScalar(eps);
     y.copy(p);y.y+=eps;positionMap(y);y.sub(base).divideScalar(eps);
     z.copy(p);z.z+=eps;positionMap(z);z.sub(base).divideScalar(eps);
     m.set(x.x,y.x,z.x,x.y,y.y,z.y,x.z,y.z,z.z);nm.copy(m).invert().transpose();
     if(normal)q.fromArray(normal,k*3).applyMatrix3(nm).normalize().toArray(normal,k*3);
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
