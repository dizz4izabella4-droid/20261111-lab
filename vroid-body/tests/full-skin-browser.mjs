import { chromium } from '../_src/node_modules/playwright/index.mjs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
const fixtures=path.resolve(process.env.VROID_SKIN_FIXTURES??'.');
const images=path.resolve(process.env.VROID_SKIN_RESULTS??'results');
await mkdir(images,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const results={settings:[],mask:[],errors:[],requests:[],poses:[]};
const settings={neutral:{height:100,shoulder:100,waist:100,hips:100},changed:{height:105,shoulder:118,waist:91,hips:110},detailed:{height:100,shoulder:100,waist:100,hips:100}};
const decode=b=>JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));
try{
 const context=await browser.newContext({viewport:{width:1200,height:880},acceptDownloads:true});
 const page=await context.newPage();
 page.on('pageerror',e=>results.errors.push(e.message));
 page.on('request',r=>{if(/^https?:/.test(r.url()))results.requests.push(r.url());});
 await page.goto(process.env.VROID_APP_URL??new URL('../releases/vroid-body.html',import.meta.url).href);
 const ready=()=>page.waitForFunction(()=>!document.querySelector('#avatarExport').disabled&&!document.querySelector('#avatarFile').disabled,{},{timeout:60000});
 const choose=async(name)=>{await page.locator('#avatarFile').setInputFiles(path.join(fixtures,name));await ready();};
 const ref=async(name)=>{await page.locator('#avatarReference').setInputFiles(path.join(fixtures,name));await page.locator('#avatarFillStatus').filter({hasText:'参照を読み込みました'}).waitFor();};
 const apply=async()=>{await page.locator('#avatarApply').click();await ready();};
 const status=()=>page.locator('#avatarFillStatus').innerText();
 const take=async name=>page.locator('#avatarCanvas').screenshot({path:path.join(images,name+'.png')});
 const view=async (direction)=>page.locator('#avatar'+direction).click();
 const save=async(id)=>{
   const wait=page.waitForEvent('download');await page.locator('#'+id).click();return readFile(await (await wait).path());
 };
 const puppet=await context.newPage();puppet.on('pageerror',e=>results.errors.push(e.message));
 await puppet.goto((process.env.PUPPET_ORIGIN??'http://127.0.0.1:8787')+'/kugutsu/');
 await puppet.waitForFunction(()=>!!window.__bust?.puppet);
 await puppet.getByText('印を表示',{exact:true}).uncheck().catch(()=>{});
 const angles={
  arms90:{'arm_l.abd':90,'arm_r.abd':90},
  raise:{'arm_l.abd':150,'arm_r.abd':150},
  walk:{'arm_l.abd':10,'arm_r.abd':10,'leg_l.flex':30,'leg_r.flex':-20,'leg_l.knee':40},
  bend:{'arm_l.abd':10,'arm_r.abd':10,'torso.flex':45,'leg_l.flex':70,'leg_l.knee':90},
 };
 for(const [name,setting] of Object.entries(settings).filter(([name])=>!process.env.VROID_CASE||process.env.VROID_CASE===name)){
   await choose('sports-deleted.vrm');
   for(const [k,v] of Object.entries(setting))await page.locator('#avatar-'+k).fill(String(v));
   await apply();
   const neutralDressed=name==='detailed'?await save('avatarExport'):undefined;
   if(name==='detailed'){
    const edits={neckLength:1.5,chestDepth:110,upperArmLength:3,forearmLength:1,thighLength:2,shinLength:3,gluteRoundness:45,seamCorrection:20,jointBlend:75};
    await page.locator('#avatarDetail').evaluate(details=>{details.open=true;for(const item of details.querySelectorAll('details'))item.open=true;});
    if(process.env.VROID_TEST_CHEST_CODE){
     await page.locator('#avatarChestCode').fill(process.env.VROID_TEST_CHEST_CODE);
     await page.locator('#avatarChestSliders').waitFor();
     Object.assign(edits,{chestDepthDelta:5,fixedAreolaRise:1,fixedNippleWidth:6});
    }
    for(const [key,value] of Object.entries(edits)){
     const input=page.locator('#p_vroid_'+key);
     await input.fill(String(value));
     await input.press('Tab');
    }
    await apply();
   }
   const original=await save('avatarExport'),originalGarment=await save('avatarExportGarment');
   if(neutralDressed){
    const base=decode(neutralDressed),changed=decode(original);
    assert(changed.scenes[0].extras.vroidBody.shape.detail.upperArmLength>0);
    assert.notDeepEqual(base.nodes.find(n=>n.name==='forearm_l').translation,changed.nodes.find(n=>n.name==='forearm_l').translation);
    assert.notDeepEqual(base.nodes.find(n=>n.name==='shin_l').translation,changed.nodes.find(n=>n.name==='shin_l').translation);
    if(process.env.VROID_TEST_CHEST_CODE)assert.equal(changed.scenes[0].extras.vroidBody.shape.chest.fixedAreolaRise,.001);
   }
   for(const direction of ['Front','Side','Back']){await view(direction);await take(name+'-before-'+direction);}
   await ref('AvatarSample_C.vrm');await apply();assert.match(await status(),/見送り/);
   assert(original.equals(await save('avatarExport')));
   await ref('sports-reference.vrm');await apply();assert.match(await status(),/肌を移植/);
   assert.match(await status(),/元の顔色 #[0-9a-f]{6} に合わせ/);
   assert(original.equals(await save('avatarExport')),'normal dressed export uses the original mask');
   const body=await save('avatarExportBody');
   assert.equal(decode(body).scenes[0].extras.vroidBody.skinCompleteness,'matched-reference');
   assert.match(decode(body).scenes[0].extras.skinTone.faceColor,/^#[0-9a-f]{6}$/);
   assert.equal(decode(body).scenes[0].extras.headAttached,true);
   assert(originalGarment.equals(await save('avatarExportGarment')),'no changes in the garment file');
   await page.locator('#avatarRepairFull').check();await apply();
   await page.locator('#avatarPreview').selectOption('full');
   const fixed=await save('avatarExport');
   const before=decode(original),after=decode(fixed),rep=after.scenes[0].extras.skinSupplement;
   assert.equal(rep.maxSkinMm,0);assert.equal(rep.maxBoneMm,0);assert.deepEqual(before.skins,after.skins);
   assert.deepEqual(before.extensions.VRM.blendShapeMaster,after.extensions.VRM.blendShapeMaster);
   assert.deepEqual(before.nodes.find(n=>n.name==='Face'),after.nodes.find(n=>n.name==='Face'));
   for(const direction of ['Front','Side','Back']){await view(direction);await take(name+'-after-'+direction);}
   results.settings.push({name,setting,report:rep,tone:after.scenes[0].extras.skinTone,garmentByteIdentical:true});
   for(const [label,glb] of [['before',original],['after',fixed],['body',body]]){
    const fname=name+'-'+label+'.glb';
    await puppet.locator('input[type=file][accept^=".glb"]').setInputFiles({name:fname,mimeType:'model/gltf-binary',buffer:glb});
    await puppet.getByText(fname,{exact:false}).first().waitFor();
    assert.deepEqual(await puppet.evaluate(()=>window.__bust.info().warnings),[]);
    for(const [pose,a] of Object.entries(angles)){
     if(label==='body'&&pose!=='bend')continue;
     const points=await puppet.evaluate(async a=>{await window.__bust.puppet.set(a);return ['head','hand_l','foot_l'].map(k=>window.__bust.puppet.point(k));},a);
     assert(points.every(p=>p?.every(Number.isFinite)));
     results.poses.push({name,label,pose,points});
     if(label==='body')continue;
     for(const side of ['front','left','back']){await puppet.evaluate(side=>window.__bust.setView(side),side);await puppet.locator('canvas').first().screenshot({path:path.join(images,[name,label,pose,side].join('-')+'.png')});}
    }
   }
 }
 for(const [label,expectRecovery] of [['sports-mask-rgb.vrm',true],['sports-mask-black.vrm',false],['AvatarSample_C.vrm',false]]){
   await choose(label);
   await page.locator('#avatarFillEnabled').check();await apply();
   const info=JSON.parse(await page.locator('#avatarFillStatus').getAttribute('data-report'));
   assert.equal(info.mask.pixels>0,expectRecovery);
   assert.equal(info.tone.filledPixels>0,!expectRecovery);
   assert.match(info.tone.faceColor,/^#[0-9a-f]{6}$/);
   results.mask.push({label,info,status:await status()});
 }
 await choose('sports-paint.vrm');
 await ref('sports-reference.vrm');await page.locator('#avatarPaintMask').setInputFiles(path.join(fixtures,'sports-painted-area.png'));await apply();
 const painted=decode(await save('avatarExportBody'));
 assert.equal(painted.scenes[0].extras.skinSupplement.method,'matched-reference-paint-mask');
 assert.match(painted.scenes[0].extras.skinSupplement.faceColor,/^#[0-9a-f]{6}$/);
 results.paint=painted.scenes[0].extras.skinSupplement;
 const external=process.env.VROID_APP_URL?results.requests.filter(url=>!url.startsWith(new URL('.',process.env.VROID_APP_URL).href)):results.requests;
 assert.deepEqual(external,[]);
 assert.deepEqual(results.errors,[]);
 console.log('PASS',results.settings.length,'settings,',results.poses.length,'pose checks, 3 masks, scoped paint and 3 GLB outputs.');
}catch(e){results.failure=e.stack;console.error(e);process.exitCode=1;}
finally{await browser.close();await writeFile(path.join(images,'browser.json'),JSON.stringify(results,null,2));}
