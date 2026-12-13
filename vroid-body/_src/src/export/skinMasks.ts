import { decode, encode } from 'fast-png';
import { decodeVroidGlb } from './vroid';
import { assetWriter, partPrimitive, readAccessor, skinParts, usedIndices, type Glb } from './referenceSkin';
import type { PartRoles } from './parts';

type Json=Record<string,any>;
type Pixels={width:number;height:number;data:Uint8Array;channels:number};
const pixelLimit=16_777_216;
function embedded(g:Glb,image:number){
 const im=g.j.images[image],v=g.j.bufferViews[im.bufferView],off=v.byteOffset??0;
 return {im,bytes:g.bin.subarray(off,off+v.byteLength)};
}
function materialTexture(g:Glb,id:number){
 const mat=g.j.materials[id],info=mat?.pbrMetallicRoughness?.baseColorTexture;
 const t=info?g.j.textures[info.index]:null;
 if(!t||t.source===undefined||t.extensions||info.extensions?.KHR_texture_transform)throw Error('この肌画像の形式またはUV変換には対応していません。');
 return {mat,info,t,image:t.source as number};
}
function pngPixels(g:Glb,id:number):Pixels {
 const {im,bytes}=embedded(g,id);
 if(im.mimeType!=='image/png'||bytes.length<26)throw Error('透明部分のRGB検査には埋め込みPNGが必要です。');
 const header=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const width=header.getUint32(16),height=header.getUint32(20);
 if(!width||!height||width*height>pixelLimit)throw Error('肌画像が大きすぎます（最大16メガピクセル）。');
 const p=decode(bytes);
 if(p.depth!==8||!(p.data instanceof Uint8Array)||(p.channels!==3&&p.channels!==4)||p.palette)throw Error('透明度の検査はRGB/RGBA 8bit PNGに対応しています。');
 return {...p,data:p.data};
}
function coverage(g:Glb,primitives:Json[],w:number,h:number,uvSet:number) {
 const used=new Uint8Array(w*h);
 for(const p of primitives){
  const uv=readAccessor(g,p.attributes['TEXCOORD_'+uvSet]),ids=usedIndices(g,p);
  for(let i=0;i<ids.length;i+=3){
   const points=ids.slice(i,i+3).map(id=>[uv[id][0]*w,uv[id][1]*h]);
   if(points.length!==3||points.some(z=>z.some(v=>!Number.isFinite(v))))throw Error('肌のUVが不正です。');
   const [a,b,c]=points;
   if(points.some(q=>q[0]<-1e-4||q[0]>w+1e-4||q[1]<-1e-4||q[1]>h+1e-4))throw Error('繰り返しを含む肌UVは検査できません。');
   const loX=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))), hiX=Math.min(w-1,Math.ceil(Math.max(a[0],b[0],c[0])));
   const loY=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))), hiY=Math.min(h-1,Math.ceil(Math.max(a[1],b[1],c[1])));
   const edge=(p:number[],q:number[],x:number,y:number)=>(q[0]-p[0])*(y-p[1])-(q[1]-p[1])*(x-p[0]);
   if(Math.abs(edge(a,b,c[0],c[1]))<1e-8)continue;
   for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
    const u=edge(a,b,x+.5,y+.5),v=edge(b,c,x+.5,y+.5),z=edge(c,a,x+.5,y+.5);
    if((u>=0&&v>=0&&z>=0)||(u<=0&&v<=0&&z<=0))used[y*w+x]=1;
   }
  }
 }
 return used;
}
function groups(g:Glb,buffer:ArrayBuffer,roles:PartRoles) {
 const byMaterial=new Map<number,Json[]>();
 for(const part of skinParts(buffer,roles)){
  const p=partPrimitive(g,part),list=byMaterial.get(p.material)??[];
  list.push(p); byMaterial.set(p.material,list);
 }
 return byMaterial;
}

export function auditMasks(buffer:ArrayBuffer,roles:PartRoles={}) {
 const g=decodeVroidGlb(buffer);
 let transparent=0,covered=0,materials=0;
 for(const [id,primitives] of groups(g,buffer,roles)){
  const mat=g.j.materials[id];
  if(!mat.alphaMode||mat.alphaMode==='OPAQUE')continue;
  const {info,image}=materialTexture(g,id), p=pngPixels(g,image);
  if(p.channels===3)continue;
  const inside=coverage(g,primitives,p.width,p.height,info.texCoord??0),factor=mat.pbrMetallicRoughness?.baseColorFactor?.[3]??1;
  const cut=mat.alphaMode==='MASK'?(mat.alphaCutoff??.5):.995;
  materials++;
  for(let i=0;i<inside.length;i++)if(inside[i]){covered++;if(p.data[i*4+3]/255*factor<cut)transparent++;}
 }
 return {transparent,covered,materials};
}

const linear=Array.from({length:256},(_,c)=>{const v=c/255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);});
type Rgb = [number, number, number];
const white: Rgb = [1, 1, 1];
const toSrgb = (v: number) => Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - .055));
const toHex = (rgb: Rgb) => '#' + rgb.map(value => value.toString(16).padStart(2, '0')).join('');

function tintChannels(factor: Rgb) {
 return factor.map(tint => linear.map(value => toSrgb(value * tint)));
}

// Find the dominant opaque color inside the actual UV charts. The upper and
// lower tones in a chart can contain makeup, shadows or other small details.
function dominantTone(samples: Pixels, used: Uint8Array, cut: number, table: number[][]): Rgb | undefined {
 const counts = new Uint32Array(4096);
 const step = Math.max(1, Math.floor(used.length / 120_000));
 const index = (r: number, g: number, b: number) => (r >> 4) * 256 + (g >> 4) * 16 + (b >> 4);
 let total = 0;
 for (let i = 0; i < used.length; i += step) {
  const k = i * samples.channels;
  if (!used[i] || (samples.channels === 4 && samples.data[k + 3] < cut)) continue;
  const id = index(table[0][samples.data[k]], table[1][samples.data[k + 1]], table[2][samples.data[k + 2]]);
  counts[id]++;
  total++;
 }
 if (!total) return undefined;
 const peak = counts.indexOf(Math.max(...counts));
 const center = [((peak >> 8) << 4) + 8, (((peak >> 4) & 15) << 4) + 8, ((peak & 15) << 4) + 8];
 const sum: Rgb = [0, 0, 0];
 let selected = 0;
 for (let i = 0; i < used.length; i += step) {
  const k = i * samples.channels;
  if (!used[i] || (samples.channels === 4 && samples.data[k + 3] < cut)) continue;
  const rgb = [table[0][samples.data[k]], table[1][samples.data[k + 1]], table[2][samples.data[k + 2]]];
  if (rgb.some((value, channel) => Math.abs(value - center[channel]) > 18)) continue;
  rgb.forEach((value, channel) => { sum[channel] += value; });
  selected++;
 }
 return selected ? sum.map(value => Math.round(value / selected)) as Rgb : undefined;
}

export function readFaceTone(buffer: ArrayBuffer): Rgb {
 const g = decodeVroidGlb(buffer);
 const byMaterial = new Map<number, Json[]>();
 for (const node of g.j.nodes as Json[]) {
  if (node.mesh === undefined || !/face|head|顔|頭/i.test(node.name ?? '')) continue;
  for (const primitive of g.j.meshes[node.mesh].primitives as Json[]) {
   const name = g.j.materials[primitive.material]?.name ?? '';
   if (!/skin|肌/i.test(name) || /eye|brow|lash|mouth|tongue|teeth|hair|lip|口|歯|目|眉|髪/i.test(name)) continue;
   const primitives = byMaterial.get(primitive.material) ?? [];
   primitives.push(primitive);
   byMaterial.set(primitive.material, primitives);
  }
 }
 let best: { pixels: number; rgb: Rgb } | undefined;
 for (const [id, primitives] of byMaterial) {
  const material = g.j.materials[id];
  const base = material.pbrMetallicRoughness ?? {};
  const factor = base.baseColorFactor ?? [1, 1, 1, 1];
  if (factor[3] < .95) continue;
  const table = tintChannels(factor);
  if (!base.baseColorTexture) {
   if (base.baseColorFactor && !best) best = { pixels: 0, rgb: [table[0][255], table[1][255], table[2][255]] };
   continue;
  }
  try {
   const {info, image} = materialTexture(g, id);
   const png = pngPixels(g, image);
   const used = coverage(g, primitives, png.width, png.height, info.texCoord ?? 0);
   const rgb = dominantTone(png, used, 240, table);
   const pixels = used.reduce((sum, present) => sum + present, 0);
   if (rgb && pixels > (best?.pixels ?? 0)) best = { pixels, rgb };
  } catch {
   // Other named face-skin materials may have an ordinary embedded PNG.
  }
 }
 if (!best) throw Error('元の顔から肌色を取得できませんでした。顔の肌材質に埋め込み8bit PNGか単色を使ったVRMに対応します。');
 return best.rgb;
}

function toneTable(from: Rgb, to: Rgb) {
 return from.map((anchor, channel) => Array.from({length: 256}, (_, value) => {
  const target = to[channel];
  if (value === anchor) return target;
  return Math.round(value < anchor ? value / anchor * target : target + (value - anchor) / (255 - anchor) * (255 - target));
 }));
}

function shareWithOtherParts(g: Glb, id: number, skin: Json[]) {
 const selected = new Set(skin);
 return g.j.nodes.some((node: Json) => node.mesh !== undefined && g.j.meshes[node.mesh].primitives.some((p: Json) => p.material === id && !selected.has(p)));
}

/** Match body base color to the original face without modifying head or clothing materials. */
export function matchBodyToFace(buffer: ArrayBuffer, roles: PartRoles, face: Rgb, fillMissing: boolean) {
 const g = decodeVroidGlb(buffer);
 const writer = assetWriter(g);
 const report = { method: 'face-skin-tone', faceColor: toHex(face), materials: 0, filledPixels: 0, warnings: [] as string[] };
 for (const [id, primitives] of groups(g, buffer, roles)) {
  const mat = g.j.materials[id];
  try {
   if (shareWithOtherParts(g, id, primitives)) throw Error('肌以外の部位と共有する材質はそのままです。');
   const base = mat.pbrMetallicRoughness ?? {};
   const factor = base.baseColorFactor ?? [1, 1, 1, 1];
   if (!base.baseColorTexture) {
    mat.pbrMetallicRoughness = {...base, baseColorFactor: [...face.map(value => linear[value]), factor[3]]};
    report.materials++;
    continue;
   }
   const {info, image, t} = materialTexture(g, id);
   const png = pngPixels(g, image);
   const {width, height, data, channels} = png;
   const used = coverage(g, primitives, width, height, info.texCoord ?? 0);
   const table = tintChannels(factor);
   const cut = mat.alphaMode === 'MASK' ? Math.max(1, (mat.alphaCutoff ?? .5) * 255) : mat.alphaMode === 'BLEND' ? 240 : 0;
   const fill = fillMissing && mat.alphaMode === 'MASK' && factor[3] === 1;
   const body = dominantTone(png, used, cut, table);
   if (!body && !fill) throw Error('体の肌色を取得できませんでした。');
   const map = body && toneTable(body, face);
   const output = data.slice();
   let filled = 0;
   for (let i = 0; i < used.length; i++) {
    const k = i * channels;
    if (fill && channels === 4 && data[k + 3] < cut) {
     // The unused texture margin also gets the same color for mip filtering.
     output.set(face, k);
     output[k + 3] = 255;
     filled += used[i];
    } else if (map) {
     for (let channel = 0; channel < 3; channel++) output[k + channel] = map[channel][table[channel][data[k + channel]]];
    }
   }
   const imageIndex = g.j.images.push({ mimeType: 'image/png', bufferView: writer.view(encode({ width, height, data: output, channels, depth: 8 })) }) - 1;
   const texture = g.j.textures.push({...t, source: imageIndex}) - 1;
   mat.pbrMetallicRoughness = {...base, baseColorFactor: [...white, factor[3]], baseColorTexture: {...info, index: texture}};
   report.filledPixels += filled;
   report.materials++;
  } catch (error) {
   report.warnings.push(error instanceof Error ? error.message : String(error));
  }
 }
 if (!report.materials) return { buffer, report };
 const scene = g.j.scenes[g.j.scene ?? 0];
 scene.extras = {...scene.extras, skinTone: report};
 if (report.filledPixels && !scene.extras.skinSupplement) scene.extras.skinSupplement = { method: 'face-color-mask-estimate', pixels: report.filledPixels };
 return { buffer: writer.finish(), report };
}

function lab(p:Uint8Array,k:number){
 const r=linear[p[k]],g=linear[p[k+1]],b=linear[p[k+2]];
 const f=(v:number)=>v>.008856?Math.cbrt(v):7.787*v+16/116;
 const x=f((.4124564*r+.3575761*g+.1804375*b)/.95047),y=f(.2126729*r+.7151522*g+.072175*b),z=f((.0193339*r+.119192*g+.9503041*b)/1.08883);
 return [116*y-16,500*(x-y),200*(y-z)];
}
function colorDiff(a:number[],b:number[]){return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);}

export function recoverMaskRgb(buffer:ArrayBuffer,roles:PartRoles) {
 const g=decodeVroidGlb(buffer),writer=assetWriter(g);
 const report={method:'verified-mask-rgb',pixels:0,rejected:0,meanDeltaE:0,warnings:[] as string[]};
 for(const [id,primitives] of groups(g,buffer,roles)){
  const mat=g.j.materials[id];if(mat.alphaMode!=='MASK')continue;
  try{
   if(shareWithOtherParts(g,id,primitives))throw Error('肌以外の部位と共有する材質はそのままです。');
   const {info,image,t}=materialTexture(g,id),p=pngPixels(g,image),{data,width:w,height:h}=p;
   if(p.channels!==4)continue;
   if((mat.pbrMetallicRoughness.baseColorFactor?.[3]??1)!==1)throw Error('材質全体の透明度が設定されています。');
   const used=coverage(g,primitives,w,h,info.texCoord??0),cut=(mat.alphaCutoff??.5)*255;
   const gaps:number[]=[];
   for(let i=0;i<used.length;i++)if(used[i]&&data[i*4+3]<cut)gaps.push(i);
   if(!gaps.length)continue;
   const sampleStep=Math.max(1,Math.floor(gaps.length/4096)),gradient:number[]=[];
   const rgbGradient=(i:number,k:number)=>colorDiff(lab(data,i*4),lab(data,k*4));
   let gapGrad=0,edgeCount=0,delta=0,deltaCount=0;
   const sample= Math.max(1,Math.floor(used.length/18000));
   for(let i=0;i<used.length-1;i+=sample)if(i%w!==w-1&&used[i]&&used[i+1]&&data[i*4+3]>=cut&&data[(i+1)*4+3]>=cut)gradient.push(rgbGradient(i,i+1));
   if(gradient.length<10)throw Error('周囲の肌色を十分に比較できません。');
   gradient.sort((a,b)=>a-b);
   const limit=Math.max(1,gradient[Math.floor((gradient.length-1)*.95)]);
   for(let k=0;k<gaps.length;k++){
    const i=gaps[k],x=i%w,y=Math.floor(i/w),r=data[i*4],green=data[i*4+1],b=data[i*4+2];
    if(Math.max(r,green,b)<12||Math.min(r,green,b)>248)throw Error('透明部分のRGBが欠けているか、肌色として確認できません。');
    if(k%sampleStep!==0)continue;
    for(const next of [x+1<w?i+1:-1,y+1<h?i+w:-1])if(next>=0&&used[next]&&rgbGradient(i,next)>limit)gapGrad++;
    edgeCount+=2;
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
     for(let step=1;step<=10;step++){
      const xx=x+dx*step,yy=y+dy*step;if(xx<0||xx>=w||yy<0||yy>=h)break;
      const at=yy*w+xx;if(!used[at])break;
      if(data[at*4+3]>=cut){delta+=rgbGradient(i,at);deltaCount++;break;}
     }
    }
   }
   const mean=delta/Math.max(1,deltaCount);
   if(deltaCount<4||mean>5||gapGrad/Math.max(1,edgeCount)>.05)throw Error('透明部分の色差や境界が大きいため、参照VRMが必要です。');
   const filled=data.slice();for(const i of gaps)filled[i*4+3]=255;
   // A separate image and texture keep other materials that share the original image unchanged.
   const imageIndex=g.j.images.push({mimeType:'image/png',bufferView:writer.view(encode({width:w,height:h,data:filled,channels:4,depth:8}))})-1;
   const textureIndex=g.j.textures.push({...t,source:imageIndex})-1;
   mat.pbrMetallicRoughness.baseColorTexture={...info,index:textureIndex};
   report.pixels+=gaps.length;report.meanDeltaE=Math.max(report.meanDeltaE,mean);
  }catch(e){report.rejected++;report.warnings.push(e instanceof Error?e.message:String(e));}
 }
 if(!report.pixels)return {buffer,report};
 const scene=g.j.scenes[g.j.scene??0];scene.extras={...scene.extras,skinSupplement:report};
 return {buffer:writer.finish(),report};
}

/** The white pixels of a user-supplied UV mask select painted areas to replace. */
export function repairPaintedSkin(buffer:ArrayBuffer,reference:ArrayBuffer,roles:PartRoles,maskBytes:Uint8Array,face?:Rgb){
 const target=decodeVroidGlb(buffer),donor=decodeVroidGlb(reference),writer=assetWriter(target);
 const a=[...groups(target,buffer,roles)],b=[...groups(donor,reference,{})];
 if(a.length!==1||b.length!==1)throw Error('塗り込みの部分復元は、肌画像が1枚のモデルに対応します。');
 const [[id,primitives]]=a,[[refId,refPrimitives]]=b;
 if(shareWithOtherParts(target,id,primitives))throw Error('肌以外の部位と共有する材質はそのままです。');
 const positionUv=(g:Glb,primitives:Json[],channel:number)=>{
  const result=new Array<string>();
  for(const p of primitives){
   const uv=readAccessor(g,p.attributes['TEXCOORD_'+channel]),pos=readAccessor(g,p.attributes.POSITION);
   const indices=usedIndices(g,p);
   for(let i=0;i<indices.length;i+=3)result.push(indices.slice(i,i+3).map(k=>[...pos[k].map(x=>x.toFixed(5)),...uv[k].map(x=>x.toFixed(6))].join(',')).sort().join('|'));
  }
  return result.sort();
 };
 const src=materialTexture(target,id),ref=materialTexture(donor,refId);
 const srcLayout=positionUv(target,primitives,src.info.texCoord??0),refLayout=positionUv(donor,refPrimitives,ref.info.texCoord??0);
 if(srcLayout.length!==refLayout.length||srcLayout.some((key,i)=>key!==refLayout[i]))throw Error('肌の形状またはUVが異なります。画像の部分復元には同じ形状とUVが必要です。');
 const from=pngPixels(target,src.image),to=pngPixels(donor,ref.image);
 const {width,height}=from;
 if(width!==to.width||height!==to.height||maskBytes.length<26)throw Error('元・参照・範囲指定PNGには同じ画像サイズが必要です。');
 const header=new DataView(maskBytes.buffer,maskBytes.byteOffset,maskBytes.byteLength);
 if(header.getUint32(16)!==width||header.getUint32(20)!==height)throw Error('肌画像と同じ寸法の白黒PNGを選んでください。');
 const mask=decode(maskBytes);
 if(mask.depth!==8||mask.palette||mask.channels>4)throw Error('範囲指定には8bitの白黒PNGを使ってください。');
 const inside=coverage(target,primitives,width,height,src.info.texCoord??0);
 let adjusted: number[][] | undefined;
 let sourceTint: number[][] | undefined;
 if (face) {
  const donorCoverage = coverage(donor, refPrimitives, width, height, ref.info.texCoord ?? 0);
  const donorTable = tintChannels(ref.mat.pbrMetallicRoughness.baseColorFactor ?? white);
  const donorTone = dominantTone(to, donorCoverage, 240, donorTable);
  if (!donorTone) throw Error('指定範囲を顔色に合わせるには、色のある参照画像が必要です。');
  sourceTint = tintChannels(src.mat.pbrMetallicRoughness.baseColorFactor ?? white);
  const shift = toneTable(donorTone, face);
  adjusted = donorTable.map((channel, i) => channel.map(value => shift[i][value]));
 }
 const pixels=new Uint8Array(width*height*4);let changed=0;
 for(let i=0;i<width*height;i++){
  const marker=mask.data[i*mask.channels];
  const selected=inside[i]&&marker>=128;
  const source=selected?to:from;
  for(let k=0;k<3;k++){
   const value=source.data[i*source.channels+k];
   pixels[i*4+k]=selected&&adjusted?adjusted[k][value]:sourceTint?.[k][value]??value;
  }
  pixels[i*4+3]=source.channels===4?source.data[i*source.channels+3]:255;
  if(selected)changed++;
 }
 if(!changed)throw Error('白で指定された範囲に肌のUVがありません。');
 const image=target.j.images.push({mimeType:'image/png',bufferView:writer.view(encode({width,height,data:pixels,channels:4,depth:8}))})-1;
 const texture=target.j.textures.push({...src.t,source:image})-1;
 src.mat.pbrMetallicRoughness.baseColorTexture={...src.info,index:texture};
 if(sourceTint)src.mat.pbrMetallicRoughness.baseColorFactor=[...white,src.mat.pbrMetallicRoughness.baseColorFactor?.[3]??1];
 const report={method:'matched-reference-paint-mask',pixels:changed,...(adjusted&&face?{faceColor:toHex(face)}:{})};
 const scene=target.j.scenes[target.j.scene??0];scene.extras={...scene.extras,skinSupplement:report};
 return {buffer:writer.finish(),roles,report};
}
