import { describe,it,expect } from 'vitest';
import { readFileSync,writeFileSync,mkdirSync } from 'node:fs';
import path from 'node:path';
import { decodeVroidGlb,encodeVroidGlb,convertVroid } from '../src/export/vroid';
import { supplementSkin } from '../src/export/skinFill';
import { parseFixedBodyGlb } from '../src/model/fixedBody';
import { exportPart } from '../src/export/parts';

const file=process.env.VROID_TEST_MODEL;
function array(file:string){const b=readFileSync(file);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength) as ArrayBuffer;}
describe.skipIf(!file)('Spare Body skin supplement',()=>{
 it('leaves a model without a supported band untouched and explains why',async()=>{
  const base=convertVroid(array(file!)).buffer,donor=parseFixedBodyGlb(array(path.resolve('src/assets/new_female.glb')));
  const result=await supplementSkin(base,{}, {regions:['torso'],color:'#e4b59e',size:1},donor);
  expect(result.report.triangles).toBe(0);expect(result.report.warnings.length).toBeGreaterThan(0);
  expect(Buffer.from(result.buffer).equals(Buffer.from(base))).toBe(true);
 });
 it('fills a simulated missing torso without deleting source skin or changing the head, clothes or rig',async()=>{
  const input=array(file!),{j,bin}=decodeVroidGlb(input),pieces:Uint8Array[]=[bin];let length=bin.length,removed=0;
  const view=new DataView(bin.buffer,bin.byteOffset,bin.byteLength);
  function read(id:number){const a=j.accessors[id],v=j.bufferViews[a.bufferView],w=a.componentType===5126||a.componentType===5125?4:a.componentType===5123?2:1,d=a.type==='VEC3'?3:1,o=(v.byteOffset??0)+(a.byteOffset??0),s=v.byteStride??w*d;return Array.from({length:a.count},(_,i)=>Array.from({length:d},(_,k)=>a.componentType===5126?view.getFloat32(o+i*s+k*w,true):w===4?view.getUint32(o+i*s,true):w===2?view.getUint16(o+i*s,true):view.getUint8(o+i*s)));}
  for(const m of j.meshes)for(const p of m.primitives){
   if(!/Body.*SKIN/i.test(j.materials[p.material].name))continue;
   const pos=read(p.attributes.POSITION),indices=read(p.indices).flat(),keep:number[]=[];
   for(let i=0;i<indices.length;i+=3){const tri=indices.slice(i,i+3),y=tri.reduce((s,id)=>s+pos[id][1],0)/3;if(y>.98&&y<1.12){removed++;continue;}keep.push(...tri);}
   const pad=(4-length%4)%4;if(pad){pieces.push(new Uint8Array(pad));length+=pad;}const bytes=new Uint8Array(Uint32Array.from(keep).buffer);
   p.indices=j.accessors.push({bufferView:j.bufferViews.length,componentType:5125,count:keep.length,type:'SCALAR'})-1;j.bufferViews.push({buffer:0,byteOffset:length,byteLength:bytes.length});pieces.push(bytes);length+=bytes.length;
  }
  expect(removed).toBeGreaterThan(0);
  const merged=new Uint8Array(length);let at=0;for(const b of pieces){merged.set(b,at);at+=b.length;}j.buffers[0].byteLength=length;
  const fixture=encodeVroidGlb(j,merged),base=convertVroid(fixture,{height:1.05,shoulder:1.2,waist:.8,hips:1.2}).buffer;
  const donor=parseFixedBodyGlb(array(path.resolve('src/assets/new_female.glb')));
  const filled=await supplementSkin(base,{}, {regions:['torso'],color:'#e4b59e',size:1},donor);
  const source=decodeVroidGlb(base),out=decodeVroidGlb(filled.buffer);
  expect(filled.report.triangles,JSON.stringify(filled.report)).toBeGreaterThan(100);
  expect(out.j.nodes.slice(0,source.j.nodes.length)).toEqual(source.j.nodes);
  expect(out.j.meshes.slice(0,source.j.meshes.length)).toEqual(source.j.meshes);
  expect(out.j.accessors.slice(0,source.j.accessors.length)).toEqual(source.j.accessors);
  expect(out.bin.slice(0,source.bin.length)).toEqual(source.bin);
  expect(out.j.skins).toEqual(source.j.skins);
  const p=out.j.meshes.at(-1).primitives[0],a=out.j.accessors[p.attributes.POSITION],v=out.j.bufferViews[a.bufferView],P=new Float32Array(out.bin.buffer,out.bin.byteOffset+v.byteOffset,a.count*3);
  expect([...P].every(Number.isFinite)).toBe(true);
  const neck=out.j.nodes.find((n:any)=>n.name==='neck');expect(neck).toBeDefined();
  expect(Buffer.from(exportPart(filled.buffer,'garment',{})).equals(Buffer.from(exportPart(base,'garment',{})))).toBe(true);
  if(process.env.VROID_FIXTURE_OUTPUT){mkdirSync(process.env.VROID_FIXTURE_OUTPUT,{recursive:true});writeFileSync(path.join(process.env.VROID_FIXTURE_OUTPUT,'simulated-missing-torso.vrm'),new Uint8Array(fixture));writeFileSync(path.join(process.env.VROID_FIXTURE_OUTPUT,'skin-fill-unit-result.json'),JSON.stringify({removedTriangles:removed,...filled.report},null,2));}
 },120000);
});
