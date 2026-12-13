import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { inspectParts, exportPart } from '../src/export/parts';
import { convertVroid, decodeVroidGlb, encodeVroidGlb, neutral } from '../src/export/vroid';

const file=process.env.VROID_TEST_MODEL;
describe.skipIf(!file)('VRoid real-model split (VROID_TEST_MODEL)',()=>{
 const source=()=>{const b=readFileSync(file!);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength) as ArrayBuffer;};
 it('preserves the standard output and original bytes; strips unselected geometry and materials',()=>{
  const input=source(),before=new Uint8Array(input).slice(),full=convertVroid(input,{...neutral,shoulder:1.2,waist:.8,hips:1.2}).buffer;
  expect(new Uint8Array(input)).toEqual(before);
  expect(new Uint8Array(exportPart(full,'full',{}))).toEqual(new Uint8Array(full));
  const original=decodeVroidGlb(full).j;
  for(const kind of ['body','garment'] as const){
   const out=exportPart(full,kind,{}),{j}=decodeVroidGlb(out);
   const roles=inspectParts(out).map(p=>p.role);
   expect(roles.length).toBeGreaterThan(0);
   expect(roles.every(r=>kind==='body'?r!=='garment':r==='garment')).toBe(true);
   expect(j.scenes[0].extras.partType).toBe(kind==='body'?'body':'garment');
   expect(j.scenes[0].extras.headAttached).toBe(kind==='body');
   expect(j.nodes.map((n:any)=>[n.translation,n.rotation,n.scale])).toEqual(original.nodes.map((n:any)=>[n.translation,n.rotation,n.scale]));
   expect(j.skins.map((s:any)=>s.joints)).toEqual(original.skins.map((s:any)=>s.joints));
   expect(j.materials.length).toBeLessThan(original.materials.length);
   for(const m of j.meshes)for(const p of m.primitives){
    const n=j.accessors[p.attributes.POSITION].count;
    expect(n).toBeGreaterThan(0);
    expect(j.accessors[p.attributes.JOINTS_0].count).toBe(n);
    expect(j.accessors[p.attributes.TEXCOORD_0].count).toBe(n);
   }
   expect(j.extensions?.VRM).toBeUndefined();
  }
 });
 it('blocks ambiguous classification and accepts explicit correction',()=>{
  const full=convertVroid(source()).buffer,{j,bin}=decodeVroidGlb(full);
  const part=inspectParts(full).find(p=>p.role==='garment')!;
  const prim=j.meshes[j.nodes[part.node].mesh].primitives[part.primitive];
  j.materials[prim.material].name='mystery';const ambiguous=encodeVroidGlb(j,bin);
  expect(()=>exportPart(ambiguous,'garment',{})).toThrow(/未確認/);
  const roles=Object.fromEntries(inspectParts(ambiguous).filter(p=>p.role==='unknown').map(p=>[p.key,'garment' as const]));
  expect(()=>exportPart(ambiguous,'garment',roles)).not.toThrow();
 });
 it('always recalculates reset from the immutable VRM',()=>{
  const input=source(),initial=convertVroid(input).buffer;
  convertVroid(input,{height:.8,shoulder:1.2,waist:.8,hips:1.2});
  expect(new Uint8Array(convertVroid(input).buffer)).toEqual(new Uint8Array(initial));
 });
});
