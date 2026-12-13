import { Vector3 } from 'three';

type Attribute = { width:number; data:number[] };
type Surface = {
 attributes: Record<string, Attribute>;
 targets: Record<string, Attribute>[];
 indices: Uint32Array;
};

function interpolateWeights(joints: number[], weights: number[], a: number, b: number) {
 const combined = new Map<number, number>();
 for (const vertex of [a, b]) for (let i = vertex * 4; i < vertex * 4 + 4; i++) {
  combined.set(joints[i], (combined.get(joints[i]) ?? 0) + weights[i]);
 }
 const top = [...combined].sort((left,right)=>right[1]-left[1]).slice(0,4);
 const sum = top.reduce((total, pair)=>total+pair[1],0);
 for(let slot=0;slot<4;slot++){
  joints.push(top[slot]?.[0]??0);
  weights.push(sum?(top[slot]?.[1]??0)/sum:slot===0?1:0);
 }
}

/** Add vertices where the fine chest relief is narrower than the source triangles. */
export function refineVroidRelief(surface:Surface, eligible:(point:Vector3)=>boolean) {
 const {attributes,targets}=surface;
 const position=attributes.POSITION.data;
 const fields=[
  ...Object.entries(attributes).filter(([name])=>name!=='JOINTS_0'&&name!=='WEIGHTS_0'),
  ...targets.flatMap(target=>Object.entries(target)),
 ];
 const {JOINTS_0:joints, WEIGHTS_0:weights}=attributes;
 let indices=surface.indices, added=0;
 const point=new Vector3();
 for(let pass=0;pass<4;pass++){
  const count=position.length/3;
  const inside=Array.from({length:count},(_,i)=>eligible(point.fromArray(position,i*3)));
  const midpoints=new Map<number,number>();
  const next:number[]=[];
  function midpoint(a:number,b:number) {
   if(!inside[a]||!inside[b])return -1;
   const key=Math.min(a,b)*count+Math.max(a,b);
   const cached=midpoints.get(key);
   if(cached!==undefined)return cached;
   const index=position.length/3;
   midpoints.set(key,index);
   added++;
   for(const [name,{width,data}] of fields){
    for(let i=0;i<width;i++)data.push(name==='TANGENT'&&i===3?data[a*width+i]:(data[a*width+i]+data[b*width+i])*.5);
   }
   if(joints&&weights)interpolateWeights(joints.data,weights.data,a,b);
   return index;
  }
  for(let i=0;i+2<indices.length;i+=3){
   const tri=[indices[i],indices[i+1],indices[i+2]];
   const mids=[midpoint(tri[0],tri[1]),midpoint(tri[1],tri[2]),midpoint(tri[2],tri[0])];
   const split=mids.filter(index=>index>=0).length;
   if(split===0){next.push(...tri);continue;}
   if(split===3){
    next.push(tri[0],mids[0],mids[2],mids[0],tri[1],mids[1],mids[2],mids[1],tri[2],mids[0],mids[1],mids[2]);
    continue;
   }
   const rotate=mids.findIndex((edge,j)=>edge>=0&&mids[(j+2)%3]<0);
   const a=tri[rotate],b=tri[(rotate+1)%3],c=tri[(rotate+2)%3],ab=mids[rotate],bc=mids[(rotate+1)%3];
   next.push(a,ab,c);
   if(split===1)next.push(ab,b,c);
   else next.push(ab,bc,c,ab,b,bc);
  }
  if(!midpoints.size)break;
  indices=Uint32Array.from(next);
 }
 return added?{attributes,targets,indices,added}:undefined;
}
