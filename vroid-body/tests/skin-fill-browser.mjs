import { chromium } from '../_src/node_modules/playwright/index.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../../../',import.meta.url)),out=path.join(root,'work/verification');
const result={entry:'standalone HTML via file://',fixture:'simulated-missing-torso.vrm; public sample copy with 446 skin triangles removed only for testing',errors:[],network:[],settings:[]};
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
function json(b){return JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));}
try{
 const context=await browser.newContext({viewport:{width:1380,height:1100},acceptDownloads:true});
 const app=await context.newPage();app.on('pageerror',e=>result.errors.push(e.message));app.on('request',r=>{if(/^https?:/.test(r.url()))result.network.push(r.url());});
 await app.goto(new URL('../releases/vroid-body.html',import.meta.url).href);
 const ready=()=>app.waitForFunction(()=>!document.querySelector('#avatarExport').disabled&&!document.querySelector('#avatarFile').disabled,null,{timeout:120000});
 const save=async(button,name)=>{const waiting=app.waitForEvent('download');await app.locator(button).click();const d=await waiting;await d.saveAs(path.join(out,name));return fs.readFile(path.join(out,name));};
 await app.locator('#avatarFile').setInputFiles(path.join(out,'simulated-missing-torso.vrm'));await ready();
 await app.locator('#avatarPreview').selectOption('body');await app.waitForTimeout(500);
 await app.locator('#avatarFront').click();await app.screenshot({path:path.join(out,'skin-hole-before.png')});
 await app.locator('#avatarFillEnabled').check();
 assert.equal(await app.locator('#avatarExport').isEnabled(),false);
 for(const [name,shape] of [['initial',{height:100,shoulder:100,waist:100,hips:100}],['wide',{height:105,shoulder:120,waist:80,hips:120}],['slim',{height:95,shoulder:80,waist:120,hips:80}]]){
  for(const [key,value] of Object.entries(shape))await app.locator('#avatar-'+key).fill(String(value));
  const start=Date.now();await app.locator('#avatarApply').click();await ready();
  const full=await save('#avatarExport','fill-'+name+'.glb'),body=await save('#avatarExportBody','fill-'+name+'-body.glb'),cloth=await save('#avatarExportGarment','fill-'+name+'-garment.glb');
  const j=json(full),patch=j.nodes.find(n=>n.extras?.skinSupplement);result.lastReport=await app.locator('#avatarFillStatus').getAttribute('data-report');if(!patch)await app.screenshot({path:path.join(out,'skin-fill-rejected.png')});assert(patch,result.lastReport);
  assert.equal(j.skins[patch.skin].joints.length,125);assert.equal(json(cloth).nodes.some(n=>n.extras?.skinSupplement),false);
  result.settings.push({name,shape,elapsedMs:Date.now()-start,supplement:j.scenes[0].extras.skinSupplement});
  for(const [view,button] of [['front','#avatarFront'],['side','#avatarSide']]){await app.locator(button).click();await app.screenshot({path:path.join(out,'fill-'+name+'-'+view+'.png')});}
 }
 // Selected region, color and curvature survive export. No selection is a clear error.
 await app.locator('input[name=fillRegion][value=torso]').uncheck();await app.locator('#avatarApply').click();
 await app.waitForFunction(()=>!document.querySelector('#avatarFile').disabled);assert.equal(await app.locator('#avatarExport').isEnabled(),false);assert.match(await app.locator('#avatarStatus').innerText(),/部位/);
 await app.locator('input[name=fillRegion][value=torso]').check();
 await app.locator('#avatarFillColor').fill('#d5a48f');await app.locator('#avatarFillSize').fill('95');await app.locator('#avatarApply').click();await ready();
 const all=await save('#avatarExport','fill-adjusted.glb');result.adjusted=json(all).scenes[0].extras.skinSupplement;assert.deepEqual(result.adjusted.regions,['torso']);assert.equal(result.adjusted.color,'#d5a48f');
 await app.screenshot({path:path.join(out,'fill-adjusted.png')});
 // Top only, leaving skirt/shoes out of both separated outputs while preserving standard full output.
 await app.locator('#avatarFile').setInputFiles(path.join(root,'work/AvatarSample_B.vrm'));await ready();
 await app.locator('#avatarPartDetails').evaluate(x=>x.open=true);
 for(const suffix of ['Bottoms','Shoes'])await app.locator('#avatarPartRows select').filter({hasNot:app.locator('option[value="impossible"]')}).evaluateAll((xs,suffix)=>{const x=xs.find(x=>x.getAttribute('aria-label').includes(suffix));x.value='otherGarment';x.dispatchEvent(new Event('change'));},suffix);
 const top=await save('#avatarExportGarment','top-only.glb');assert.equal(json(top).meshes.reduce((s,m)=>s+m.primitives.length,0),1);result.topOnly=true;
 for(const [key,value] of Object.entries({height:105,shoulder:120,waist:80,hips:120}))await app.locator('#avatar-'+key).fill(String(value));await app.locator('#avatarApply').click();await ready();
 const wideTop=await save('#avatarExportGarment','top-only-wide.glb');assert.equal(json(wideTop).meshes.reduce((s,m)=>s+m.primitives.length,0),1);result.topOnlyWide=true;
 await app.locator('#avatarPreview').selectOption('garment');await app.waitForTimeout(500);await app.locator('#avatarFront').click();await app.screenshot({path:path.join(out,'top-only.png')});
 // Head, torso supplement and limbs remain in the real puppet, including high arm raise.
 const puppet=await context.newPage();await puppet.goto('http://127.0.0.1:8787/kugutsu/');await puppet.waitForFunction(()=>!!window.__bust?.puppet);
 await puppet.locator('input[type=file][accept^=".glb"]').setInputFiles({name:'fill-wide.glb',mimeType:'model/gltf-binary',buffer:await fs.readFile(path.join(out,'fill-wide.glb'))});
 await puppet.getByText('fill-wide.glb',{exact:false}).first().waitFor();assert.deepEqual(await puppet.evaluate(()=>window.__bust.info().warnings),[]);
 for(const [name,angles] of [['A',{'arm_l.abd':90,'arm_r.abd':90}],['B',{'arm_l.abd':165,'arm_r.abd':165}],['C',{'arm_l.abd':10,'arm_r.abd':10,'leg_l.flex':30,'leg_l.knee':20,'leg_r.flex':-12}]]){
  await puppet.evaluate(a=>window.__bust.puppet.set(a),angles);
  for(const view of ['front','left']){await puppet.evaluate(v=>window.__bust.setView(v),view);await puppet.screenshot({path:path.join(out,'fill-puppet-'+name+'-'+view+'.png')});}
 }
 result.puppet=true;assert.deepEqual(result.errors,[]);assert.deepEqual(result.network,[]);
 console.log('PASS',JSON.stringify(result));
}catch(e){result.failure=e.stack;console.error(e);process.exitCode=1;}
finally{await fs.writeFile(path.join(out,'skin-fill-browser-results.json'),JSON.stringify(result,null,2));await browser.close();}
