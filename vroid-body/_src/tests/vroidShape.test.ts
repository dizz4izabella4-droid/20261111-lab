import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { BoneName } from '../src/model/body';
import type { BodyParams } from '../src/model/params';
import { FIXED_CHEST_SECTIONS, normalizeFixedChest } from '../src/model/fixedChest';
import { adjustVroidSeam, createDetailedVroidWarp, normalizeVroidDetail, vroidSeamSettings, vroidShapeDefaults, vroidShapeGroups } from '../src/export/vroidShape';

const rest: Partial<Record<BoneName, number[]>> = {
 hips:[0,1.01,0],spine:[0,1.12,0],chest:[0,1.23,0],neck:[0,1.44,0],head:[0,1.49,0],
 thigh_l:[.085,.91,0],shin_l:[.083,.50,0],foot_l:[.084,.11,0],toe_l:[.09,.04,.11],
 upperarm_l:[.155,1.40,0],forearm_l:[.42,1.40,0],hand_l:[.65,1.40,0],
};
for(const [name,p] of Object.entries(rest)){
 if(name.endsWith('_l'))rest[name.replace(/_l$/,'_r') as BoneName]=[-p[0],p[1],p[2]];
}
const bone=(name:BoneName)=>{
 const position=rest[name];
 return position&&new Vector3().fromArray(position);
};
const pointGrid=(step:number,lower:number,upper:number)=>Array.from({length:Math.floor((upper-lower)/step)+1},(_,i)=>lower+i*step);
const samples=[
 ...pointGrid(.01,.85,1.45).flatMap(y=>pointGrid(.01,-.18,.18).flatMap(x=>[-.12,-.07,.05,.12].map(z=>({p:new Vector3(x,y,z),arm:0,leg:0})))),
 ...pointGrid(.018,.16,.75).flatMap(x=>[1.35,1.4,1.45].map(y=>({p:new Vector3(x,y,.04),arm:1,leg:0}))),
 ...pointGrid(.018,.02,1.01).flatMap(y=>[-.039,.021,.09].map(z=>({p:new Vector3(.12,y,z),arm:0,leg:1}))),
];

describe('VRoid detailed shape controls',()=>{
 it('uses the imported shape as the exact default',()=>{
  expect(normalizeVroidDetail(vroidShapeDefaults,normalizeFixedChest()).active).toBe(false);
 });
 for(const key of ['hipJointForward','kneeInset','kneeForward','ankleForward','thighFront','calfBack']){
  it(`keeps millimeter movement in meters for ${key}`,()=>{
   const warped=createDetailedVroidWarp(bone,normalizeVroidDetail({[key]:.01},undefined));
   const normal=createDetailedVroidWarp(bone,normalizeVroidDetail(undefined,undefined));
   let maximum=0;
   for(const name of Object.keys(rest) as BoneName[]){
    const p=bone(name)!;
    maximum=Math.max(maximum,warped.joint(p.clone(),name).distanceTo(normal.joint(p.clone(),name)));
   }
   for(const {p,arm,leg} of samples)maximum=Math.max(maximum,warped.point(p.clone(),arm,leg,false,true).distanceTo(normal.point(p.clone(),arm,leg,false,true)));
   expect(maximum).toBeGreaterThan(.00001);
   expect(maximum).toBeLessThan(.02);
  });
 }
 const definitions=vroidShapeGroups.flatMap(group=>group.sections.flatMap(section=>section.params));
 for(const def of definitions.filter(item=>!['seamWidth','seamCorrection','jointBlend'].includes(item.key))){
  it(`changes the model with ${def.key}`,()=>{
   const companion:BodyParams=/^glute(ProjectionScale|Separation|WidthScale|HeightScale|PositionY)/.test(def.key)?{gluteRoundness:50}:{};
   const value=def.max>def.def?def.max:def.min;
   const before=createDetailedVroidWarp(bone,normalizeVroidDetail(companion,undefined));
   const after=createDetailedVroidWarp(bone,normalizeVroidDetail({...companion,[def.key]:value},undefined));
   const changedBone=(Object.keys(rest) as BoneName[]).some(name=>after.joint(bone(name)!,name).distanceTo(before.joint(bone(name)!,name))>1e-6);
   const changedSurface=samples.some(({p,arm,leg})=>after.point(p.clone(),arm,leg,false,true).distanceTo(before.point(p.clone(),arm,leg,false,true))>1e-6);
   expect(changedBone||changedSurface).toBe(true);
  });
 }
 for(const def of FIXED_CHEST_SECTIONS.flatMap(section=>section.params)){
  it(`changes the chest surface with ${def.key}`,()=>{
   const companion=/^(fixedNipple|fixedAreola)/.test(def.key)?{fixedNippleRise:.003,fixedAreolaRise:.001}:undefined;
   const base=normalizeFixedChest(companion);
   const value=def.max>base[def.key]?def.max:def.min;
   const before=createDetailedVroidWarp(bone,normalizeVroidDetail(undefined,base));
   const after=createDetailedVroidWarp(bone,normalizeVroidDetail(undefined,{...base,[def.key]:value}));
   const chest=pointGrid(.001,.037,.11).flatMap(x=>pointGrid(.001,1.25,1.33).map(y=>new Vector3(x,y,.12)));
   expect(chest.some(p=>after.point(p.clone(),0,0,false,true).distanceTo(before.point(p.clone(),0,0,false,true))>1e-7)).toBe(true);
  });
 }
 for(const key of ['seamCorrection','seamWidth','jointBlend']){
  it(`changes a mixed-weight seam with ${key}`,()=>{
   const input={...vroidShapeDefaults,[key]:vroidShapeDefaults[key]===100?50:100};
   const shape=normalizeVroidDetail(input,undefined);
   const seam=vroidSeamSettings(shape.values);
   const p=new Float32Array([0,0,0, 1,0,0, 0,1,0]);
   const result=adjustVroidSeam(p,new Float32Array([.7,.3,0,0, 1,0,0,0, 1,0,0,0]),new Float32Array(12),[],seam,new Uint32Array([0,1,2]));
   expect(key==='seamCorrection'?p[0]>0:result.weights![0]!==Math.fround(.7)).toBe(true);
  });
 }
});
