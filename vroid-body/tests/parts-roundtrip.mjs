import { chromium } from '../_src/node_modules/playwright/index.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root=process.env.VROID_TEST_ROOT??fileURLToPath(new URL('../../../',import.meta.url));
const output=path.resolve(process.env.VROID_TEST_OUTPUT??path.join(root,'work/verification'));
const model=path.resolve(process.argv[2]);
const origin=process.env.TEST_ORIGIN??'http://127.0.0.1:8787';
await fs.mkdir(output,{recursive:true});
const result={browser:'Mac Google Chrome headless / SwiftShader',model:path.basename(model),settings:[],errors:[],tailor:{},assembly:{}};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
function decode(bytes){const n=bytes.readUInt32LE(12);return {j:JSON.parse(bytes.subarray(20,20+n)),bin:bytes.subarray(28+n)};}
function values(g,id){
 const a=g.j.accessors[id],v=g.j.bufferViews[a.bufferView],dims={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type],w={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4}[a.componentType];
 const raw=g.bin,read={5120:'readInt8',5121:'readUInt8',5122:'readInt16LE',5123:'readUInt16LE',5125:'readUInt32LE',5126:'readFloatLE'}[a.componentType],offset=(v.byteOffset??0)+(a.byteOffset??0),stride=v.byteStride??dims*w;
 return Array.from({length:a.count},(_,i)=>Array.from({length:dims},(_,k)=>raw[read](offset+i*stride+k*w)));
}
function verifySplit(full,split,kind){
 const f=decode(full),s=decode(split),out=[];
 assert.equal(s.j.scenes[0].extras.partType,kind==='body'?'body':'garment');
 assert.equal(s.j.scenes[0].extras.headAttached,kind==='body');
 assert.deepEqual(s.j.nodes.map(n=>[n.translation,n.rotation,n.scale]),f.j.nodes.map(n=>[n.translation,n.rotation,n.scale]));
 assert.deepEqual(s.j.skins.map(n=>n.joints),f.j.skins.map(n=>n.joints));
 for(let ni=0;ni<s.j.nodes.length;ni++){
  const n=s.j.nodes[ni];if(n.mesh===undefined)continue;
  const old=f.j.meshes[f.j.nodes[ni].mesh];
  for(const p of s.j.meshes[n.mesh].primitives){
   const mat=s.j.materials[p.material],name=mat.name,original=old.primitives.find(p=>f.j.materials[p.material].name===name&&!out.includes(p));
   assert(original,`material ${name}`);out.push(original);
   const materialSignature=(g,mat)=>{
    const copy=structuredClone(mat),visit=o=>{for(const [key,v] of Object.entries(o)){if(!v||typeof v!=='object')continue;
     if(/Texture$/.test(key)&&v.index!==undefined){const tex=g.j.textures[v.index],im=g.j.images[tex.source],bv=g.j.bufferViews[im.bufferView];v.index={mimeType:im.mimeType,image:createHash('sha256').update(g.bin.subarray(bv.byteOffset??0,(bv.byteOffset??0)+bv.byteLength)).digest('hex'),sampler:g.j.samplers?.[tex.sampler]};}
     else visit(v);
    }};visit(copy);return copy;
   };
   assert.deepEqual(materialSignature(s,mat),materialSignature(f,f.j.materials[original.material]),'material and texture pixels preserved');
   const garment=/CLOTH|Tops|Bottoms|Shoes/i.test(name);assert.equal(garment,kind==='garment',name);
   const ix=values(f,original.indices).flat(),iy=values(s,p.indices).flat();assert.equal(ix.length,iy.length);
   const seen=new Set();
   for(const key of Object.keys(p.attributes)){
    const a=values(f,original.attributes[key]),b=values(s,p.attributes[key]);
    for(let k=0;k<ix.length;k++){assert.deepEqual(b[iy[k]],a[ix[k]],`${name} ${key}`);seen.add(iy[k]);}
   }
   assert.equal(seen.size,s.j.accessors[p.attributes.POSITION].count,'unused vertices removed');
   for(let t=0;t<(p.targets?.length??0);t++)for(const key of Object.keys(p.targets[t])){
    const a=values(f,original.targets[t][key]),b=values(s,p.targets[t][key]);
    for(let k=0;k<ix.length;k++)assert.deepEqual(b[iy[k]],a[ix[k]],`morph ${t} ${key}`);
   }
  }
 }
 return {primitives:out.length,materials:s.j.materials.length,images:s.j.images.length,bytes:split.length};
}
try{
 const context=await browser.newContext({viewport:{width:1380,height:1000},acceptDownloads:true});
 const app=await context.newPage(),baseline=await context.newPage(),puppet=await context.newPage();
 for(const [name,p] of [['app',app],['baseline',baseline],['puppet',puppet]])p.on('pageerror',e=>result.errors.push(name+': '+e.message));
 const ready=async p=>p.waitForFunction(()=>!document.querySelector('#avatarExport').disabled&&!document.querySelector('#avatarFile').disabled,null,{timeout:60000});
 const download=async(p,button,file)=>{const wait=p.waitForEvent('download',{timeout:60000});await p.locator(button).click();const d=await wait;const location=path.join(output,file);await d.saveAs(location);return fs.readFile(location);};
 await app.goto(origin+'/vroid-body/');await baseline.goto(origin+'/baseline/');
 await app.locator('#avatarFile').setInputFiles(model);await baseline.locator('#avatarFile').setInputFiles(model);await ready(app);await ready(baseline);
 const settings=[{name:'initial',height:100,shoulder:100,waist:100,hips:100},{name:'wide',height:105,shoulder:120,waist:80,hips:120},{name:'slim',height:95,shoulder:80,waist:120,hips:80}];
 const fulls=[],bodies=[],garments=[];
 for(const setting of settings){
  const {name,...shape}=setting;const t=Date.now();
  for(const p of [app,baseline]){for(const [key,value] of Object.entries(shape))await p.locator('#avatar-'+key).fill(String(value));await p.locator('#avatarApply').click();await ready(p);}
  const full=await download(app,'#avatarExport',name+'.glb'),old=await download(baseline,'#avatarExport',name+'-baseline.glb');
  assert(full.equals(old),'default GLB identical to original converter');
  const body=await download(app,'#avatarExportBody',name+'-body.glb'),garment=await download(app,'#avatarExportGarment',name+'-garment.glb');
  const check={name,shape,elapsedMs:Date.now()-t,body:verifySplit(full,body,'body'),garment:verifySplit(full,garment,'garment'),defaultIdenticalToBaseline:true};
  fulls.push(full);bodies.push(body);garments.push(garment);result.settings.push(check);
  for(const [view,button] of [['front','#avatarFront'],['side','#avatarSide']]){await app.locator(button).click();await app.screenshot({path:path.join(output,name+'-'+view+'.png')});}
  for(const kind of ['body','garment']){await app.locator('#avatarPreview').selectOption(kind);await app.waitForTimeout(600);await app.locator('#avatarFront').click();await app.screenshot({path:path.join(output,name+'-'+kind+'.png')});}
  await app.locator('#avatarPreview').selectOption('full');
  console.log('PASS export',JSON.stringify(check));
 }
 await app.locator('#avatarReset').click();await ready(app);assert((await download(app,'#avatarExport','reset.glb')).equals(fulls[0]));
 await puppet.goto(origin+'/kugutsu/');await puppet.waitForFunction(()=>!!window.__bust?.puppet,null,{timeout:60000});
 const points=()=>puppet.evaluate(()=>['head','hand_l','foot_l'].map(id=>window.__bust.puppet.point(id)));
 for(let i=0;i<settings.length;i++){
  const name=settings[i].name;
  await puppet.locator('input[type=file][accept^=".glb"]').setInputFiles({name:name+'.glb',mimeType:'model/gltf-binary',buffer:fulls[i]});
  await puppet.getByText(name+'.glb',{exact:false}).first().waitFor();await puppet.waitForTimeout(300);
  assert.deepEqual(await puppet.evaluate(()=>window.__bust.info().warnings),[]);
  const before=await points(),poses=[['A-arms90',{'arm_l.abd':90,'arm_r.abd':90}],['B-arms-up',{'arm_l.abd':165,'arm_r.abd':165}],['C-step',{'arm_l.abd':10,'arm_r.abd':10,'arm_l.flex':-15,'arm_r.flex':20,'leg_l.flex':30,'leg_l.knee':20,'leg_r.flex':-12,'leg_r.knee':10}]];
  for(const [pose,angles] of poses){
   await puppet.evaluate(a=>window.__bust.puppet.set(a),angles);
   for(const view of ['front','left']){await puppet.evaluate(v=>window.__bust.setView(v),view);await puppet.screenshot({path:path.join(output,name+'-'+pose+'-'+view+'.png')});}
  }
  const after=await points(),distance=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));
  result.settings[i].puppet={warnings:[],head:after[0],handMovement:distance(before[1],after[1]),footMovement:distance(before[2],after[2])};
  assert(result.settings[i].puppet.footMovement>.05);assert(result.settings[i].puppet.handMovement>.05);
  console.log('PASS puppet',name,result.settings[i].puppet);
 }
 // Also load the body-only output through the same receiving button.
 await puppet.locator('input[type=file][accept^=".glb"]').setInputFiles({name:'wide-body.glb',mimeType:'model/gltf-binary',buffer:bodies[1]});await puppet.getByText('wide-body.glb',{exact:false}).first().waitFor();
 assert.deepEqual(await puppet.evaluate(()=>window.__bust.info().warnings),[]);
 await puppet.evaluate(()=>window.__bust.puppet.set({'arm_l.abd':165,'leg_l.flex':30,'leg_l.knee':20}));
 await puppet.screenshot({path:path.join(output,'body-only-puppet.png')});
 result.bodyOnlyPuppet=true;
 // Use the unchanged tailor's real input. Opening as a body is distinct from editing the garment.
 const tailor=await context.newPage();tailor.on('pageerror',e=>result.errors.push('tailor: '+e.message));
 await tailor.goto(origin+'/shitateya/');await tailor.waitForFunction(()=>!document.querySelector('#export').disabled,null,{timeout:120000});
 await tailor.locator('#open-body').setInputFiles({name:'wide-garment.glb',mimeType:'model/gltf-binary',buffer:garments[1]});
 await tailor.waitForTimeout(10000);result.tailor.garmentStatus=await tailor.locator('#status').innerText();
 result.tailor.inputs=await tailor.locator('input[type=file]').evaluateAll(xs=>xs.map(x=>({id:x.id,accept:x.accept})));
 await tailor.screenshot({path:path.join(output,'tailor-garment-input.png')});
 result.tailor.editable=false;result.tailor.reason='GLB input measures a body and generates its own parametric clothes; no arbitrary garment-to-pattern/mesh editor input.';
 // Verify assembly metadata detection and original-skeleton following via its real file chooser.
 const assembly=await context.newPage();assembly.on('pageerror',e=>result.errors.push('assembly: '+e.message));
 await assembly.goto(origin+'/parts-studio/');await assembly.waitForFunction(()=>!!window.__studio,null,{timeout:60000});
 await assembly.locator('input[type=file][multiple]').first().setInputFiles([{name:'wide-body.glb',mimeType:'model/gltf-binary',buffer:bodies[1]},{name:'wide-garment.glb',mimeType:'model/gltf-binary',buffer:garments[1]}]);
 await assembly.waitForFunction(()=>window.__studio.asm.parts.length===2,null,{timeout:60000});
 result.assembly=await assembly.evaluate(()=>window.__studio.asm.parts.map(p=>({type:p.type,source:p.typeSource,name:p.name,garment:p.garment,body:p.bodyOpts,meta:p.meta})));
 assert.deepEqual(result.assembly.map(p=>p.type).sort(),['body','garment']);
 await assembly.screenshot({path:path.join(output,'assembly-body-garment.png')});
 await app.setViewportSize({width:390,height:844});await app.screenshot({path:path.join(output,'mobile.png')});
 assert(await app.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.deepEqual(result.errors,[]);
 console.log('PASS all real entrances; tailor garment editing unsupported');
}catch(e){result.failure=e.stack;console.error(e);process.exitCode=1;}
finally{await fs.writeFile(path.join(output,'results.json'),JSON.stringify(result,null,2));await browser.close();}
