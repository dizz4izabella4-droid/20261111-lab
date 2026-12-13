import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decode } from 'fast-png';
import { convertVroid, decodeVroidGlb, neutral } from '../src/export/vroid';
import { skinParts, partPrimitive, readAccessor, usedIndices, transferReferenceSkin } from '../src/export/referenceSkin';
import { auditMasks, matchBodyToFace, readFaceTone, recoverMaskRgb, repairPaintedSkin } from '../src/export/skinMasks';
import { patchSmallSkinHoles } from '../src/export/smallSkinHoles';
import { exportPart } from '../src/export/parts';

const folder = process.env.VROID_SKIN_FIXTURES;
const open = (name:string) => {
 const b=readFileSync(resolve(folder!,name));return Uint8Array.from(b).buffer;
};
const shaped={height:1.05,shoulder:1.18,waist:.91,hips:1.10};

describe.skipIf(!folder)('full skin reference and mask recovery',()=>{
 it('audits the actual candidate VRoid exports',()=>{
  for(const label of ['Base_Male.vrm','AvatarSample_C.vrm']){
   const original=convertVroid(open(label)).buffer,g=decodeVroidGlb(original);
   const parts=skinParts(original);
   console.info(label,parts.map(part=>usedIndices(g,partPrimitive(g,part)).length/3),auditMasks(original));
  }
 },30000);
 it('patches the same model and rejects a different one',()=>{
  const target=convertVroid(open('sports-deleted.vrm'),shaped).buffer;
  const reference=convertVroid(open('sports-reference.vrm'),shaped).buffer;
  const repair=transferReferenceSkin(target,reference,{});
  expect(repair.report.maxSkinMm).toBe(0);
  expect(repair.report.maxBoneMm).toBe(0);
  expect(repair.report.triangles).toBeGreaterThan(100);
  const a=decodeVroidGlb(target).j,b=decodeVroidGlb(repair.buffer).j;
  expect(a.skins).toEqual(b.skins);
  const bodyNodes=new Set(skinParts(target).map(p=>p.node));
  for(const [i,n] of (a.nodes as any[]).entries())if(!bodyNodes.has(i))expect(b.nodes[i]).toEqual(n);
  expect(a.extensions.VRM.blendShapeMaster).toEqual(b.extensions.VRM.blendShapeMaster);
  expect(a.meshes).toEqual(b.meshes.slice(0,a.meshes.length));
  const recovered=decodeVroidGlb(repair.buffer), donor=decodeVroidGlb(reference);
  const recoveredParts=skinParts(repair.buffer,repair.roles), donorParts=skinParts(reference);
  expect(recoveredParts.length).toBe(donorParts.length);
  let matchedFaces=0;
  for(const [i,part] of recoveredParts.entries()){
   const rp=partPrimitive(recovered,part),dp=partPrimitive(donor,donorParts[i]);
   const ri=usedIndices(recovered,rp),di=usedIndices(donor,dp);
   expect(ri).toEqual(di);matchedFaces+=ri.length/3;
   for(const key of ['POSITION','NORMAL','TEXCOORD_0','WEIGHTS_0']){
    expect(readAccessor(recovered,rp.attributes[key])).toEqual(readAccessor(donor,dp.attributes[key]));
   }
  }
  const missingFaces=skinParts(target).reduce((s,p)=>s+usedIndices(decodeVroidGlb(target),partPrimitive(decodeVroidGlb(target),p)).length/3,0);
  expect(matchedFaces-missingFaces).toBe(713);
  expect(auditMasks(reference).transparent).toBe(0);
  expect(transferReferenceSkin(target,reference,{}).report.referenceVertices).toBeGreaterThan(repair.report.sourceVertices);
  expect(()=>transferReferenceSkin(target,convertVroid(open('AvatarSample_C.vrm'),shaped).buffer,{})).toThrow(/一致/);
  expect(decodeVroidGlb(exportPart(repair.buffer,'body',repair.roles)).j.scenes[0].extras.vroidBody.skinCompleteness).toBe('matched-reference');
 },30000);
 it('writes only the explicitly marked paint pixels on a matching UV atlas',()=>{
  const target=convertVroid(open('sports-paint.vrm')).buffer,reference=convertVroid(open('sports-reference.vrm')).buffer;
  const mask=Uint8Array.from(readFileSync(resolve(folder!,'sports-painted-area.png')));
  const repaired=repairPaintedSkin(target,reference,{},mask);
  expect(repaired.report.pixels).toBeGreaterThan(1000);
  expect(decodeVroidGlb(repaired.buffer).j.skins).toEqual(decodeVroidGlb(target).j.skins);
 },30000);
 it('triangulates a small supported hole and preserves its existing vertex data',()=>{
  const base=convertVroid(open('sports-tiny-hole.vrm')).buffer;
  const fixed=patchSmallSkinHoles(base,{});
  expect(fixed.report.holes).toBeGreaterThan(0);
  expect(fixed.report.areaCm2).toBeGreaterThan(0);
  expect(decodeVroidGlb(fixed.buffer).j.skins).toEqual(decodeVroidGlb(base).j.skins);
 },30000);
 it('restores kept RGB and refuses RGB stripped to black',()=>{
  const retained=convertVroid(open('sports-mask-rgb.vrm')).buffer, stripped=convertVroid(open('sports-mask-black.vrm')).buffer;
  const before=auditMasks(retained);
  expect(before.transparent).toBeGreaterThan(1000);
  const recovered=recoverMaskRgb(retained,{});
  expect(recovered.report.pixels).toBe(before.transparent);
  expect(auditMasks(recovered.buffer).transparent).toBe(0);
  const refused=recoverMaskRgb(stripped,{});
  expect(refused.report.pixels).toBe(0);
  expect(refused.report.rejected).toBeGreaterThan(0);
  expect(refused.buffer).toBe(stripped);
 },30000);
 it('uses the original face as the color source for both copied skin and lost mask RGB',()=>{
  const source=convertVroid(open('sports-deleted.vrm'),shaped).buffer;
  const donor=convertVroid(open('sports-reference.vrm'),shaped).buffer;
  const face=readFaceTone(source);
  expect(face).not.toEqual([209,154,125]);
  const merged=transferReferenceSkin(source,donor,{});
  const adapted=matchBodyToFace(merged.buffer,merged.roles,face,false);
  const imageData=(buffer:ArrayBuffer,roles={})=>{
   const g=decodeVroidGlb(buffer);
   const skin=partPrimitive(g,skinParts(buffer,roles)[0]);
   const map=g.j.materials[skin.material].pbrMetallicRoughness.baseColorTexture;
   const image=g.j.images[g.j.textures[map.index].source];
   const view=g.j.bufferViews[image.bufferView], offset=view.byteOffset??0;
   return decode(g.bin.subarray(offset,offset+view.byteLength)).data;
  };
  expect(adapted.report.materials).toBe(1);
  expect(adapted.report.warnings).toEqual([]);
  expect([...imageData(adapted.buffer,merged.roles).slice(0,4)]).toEqual([...face,255]);
  const before=decodeVroidGlb(merged.buffer).j, after=decodeVroidGlb(adapted.buffer).j;
  const head=before.nodes.find((node:any)=>node.name==='Face');
  const headMaterials=before.meshes[head.mesh].primitives.map((p:any)=>p.material);
  for(const id of headMaterials)expect(after.materials[id]).toEqual(before.materials[id]);
  expect(after.skins).toEqual(before.skins);
  const black=convertVroid(open('sports-mask-black.vrm')).buffer;
  const recovered=matchBodyToFace(black,{},face,true);
  expect(recovered.report.filledPixels).toBe(auditMasks(black).transparent);
  expect(auditMasks(recovered.buffer).transparent).toBe(0);
  const firstHole=(105*1024+145)*4;
  expect([...imageData(recovered.buffer).slice(firstHole,firstHole+4)]).toEqual([...face,255]);
  const actual=convertVroid(open('AvatarSample_C.vrm')).buffer;
  const actualMatch=matchBodyToFace(actual,{},readFaceTone(actual),true);
  expect(actualMatch.report.filledPixels).toBe(auditMasks(actual).transparent);
  expect(auditMasks(actualMatch.buffer).transparent).toBe(0);
 },30000);
 it('retains UVs, joints and a usable accessory-free body after refining small chest details',()=>{
  const input=open('sports-reference.vrm');
  const original=convertVroid(input).buffer;
  const resolved=convertVroid(input,{...neutral,chest:{fixedNippleRise:.005,fixedNippleWidth:.006}}).buffer;
  const alternative=convertVroid(input,{...neutral,chest:{fixedNippleRise:.005,fixedNippleWidth:.012}}).buffer;
  const a=decodeVroidGlb(original),b=decodeVroidGlb(resolved),c=decodeVroidGlb(alternative);
  const originalParts=skinParts(original).map(p=>partPrimitive(a,p));
  const resolvedParts=skinParts(resolved).map(p=>partPrimitive(b,p));
  const alternativeParts=skinParts(alternative).map(p=>partPrimitive(c,p));
  const refined=resolvedParts.findIndex((p,i)=>usedIndices(b,p).length>usedIndices(a,originalParts[i]).length);
  expect(refined).toBeGreaterThanOrEqual(0);
  const primitive=resolvedParts[refined],count=b.j.accessors[primitive.attributes.POSITION].count;
  for(const key of ['NORMAL','TEXCOORD_0','JOINTS_0','WEIGHTS_0'])expect(b.j.accessors[primitive.attributes[key]].count).toBe(count);
  expect(readAccessor(b,primitive.attributes.POSITION)).not.toEqual(readAccessor(c,alternativeParts[refined].attributes.POSITION));
  expect(readAccessor(b,primitive.attributes.WEIGHTS_0).every(w=>Math.abs(w.reduce((total,x)=>total+x,0)-1)<1e-4)).toBe(true);
  expect(()=>exportPart(resolved,'body',{})).not.toThrow();
  expect(b.j.skins.map((s:any)=>s.joints)).toEqual(a.j.skins.map((s:any)=>s.joints));
 },30000);
});
