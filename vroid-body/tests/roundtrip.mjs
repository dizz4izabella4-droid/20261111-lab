import { chromium } from '../_src/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const files=process.argv.slice(2);
const base=process.env.TEST_ORIGIN ?? 'http://127.0.0.1:8787';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM ?? '/usr/bin/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
function decode(bytes){
 const len=bytes.readUInt32LE(12), j=JSON.parse(bytes.subarray(20,20+len).toString());
 return {j,bin:bytes.subarray(28+len)};
}
try{
const context=await browser.newContext({acceptDownloads:true,viewport:{width:1200,height:830}});
const body=await context.newPage(), puppet=await context.newPage();
for(const p of [body,puppet])p.on('pageerror',e=>console.log('PAGE ERROR',e.message));
await body.goto(base+'/vroid-body/');
await puppet.goto(base+'/kugutsu/');
await puppet.waitForFunction(()=>Boolean(window.__bust),{},{timeout:35000});
for(const f of files){
 const w=path.basename(f,'.vrm')+'.glb';
 try{
 await body.locator('#avatarFile').setInputFiles(f);
 await body.waitForFunction(n=>document.querySelector('#avatarStatus').textContent.startsWith(n+' ／'),path.basename(f),{timeout:25000});
 await body.waitForFunction(()=>document.querySelector('#avatarStatus').textContent!=='プレビューを作成しています…'&&!document.querySelector('#avatarFile').disabled);
 assert.equal(await body.locator('#avatarExport').isEnabled(),true,await body.locator('#avatarStatus').innerText());
 const original=decode(await fs.readFile(f)).j;
 await body.locator('#avatar-height').fill('110');
 await body.locator('#avatar-shoulder').fill('110');
 assert.equal(await body.locator('#avatarExport').isEnabled(),false);
 await body.locator('#avatarApply').click();
 await body.waitForFunction(()=>document.querySelector('#avatarStatus').textContent!=='プレビューを作成しています…'&&!document.querySelector('#avatarFile').disabled);
 assert.equal(await body.locator('#avatarExport').isEnabled(),true,await body.locator('#avatarStatus').innerText());
 const waiting=body.waitForEvent('download'); await body.locator('#avatarExport').click();
 const downloaded=await waiting;assert.equal(downloaded.suggestedFilename(),w);
 const file=await downloaded.path(), binary=await fs.readFile(file);
 const {j}=decode(binary), x=j.scenes[0].extras;
 assert.equal(x.format,'spare-body-glb-v1'); assert.equal(x.headAttached,true);
 assert.equal(x.vroidBody.shape.height,1.1);assert.equal(x.vroidBody.shape.shoulder,1.1);
 assert.equal(j.images?.length,original.images?.length);assert.equal(j.nodes.length,original.nodes.length);
 assert.equal(j.meshes.filter(a=>a.primitives.some(p=>p.targets?.length)).length>=original.meshes.filter(a=>a.primitives.some(p=>p.targets?.length)).length,true);
 await puppet.locator('input[type=file][accept^=".glb"]').setInputFiles({name:w,mimeType:'model/gltf-binary',buffer:binary});
 await puppet.getByText(new RegExp(w.replace('.', '\\.'))).waitFor({timeout:18000});
 assert.deepEqual(await puppet.evaluate(()=>window.__bust.info().warnings),[]);
 const points=()=>puppet.evaluate(()=>['head','hand_l','foot_l'].map(k=>window.__bust.puppet.point(k)));
 await puppet.getByRole('button',{name:'正面',exact:true}).click();
 const before=await points();
 await puppet.evaluate(async()=>{const h=window.__bust.puppet; const p=h.point('hand_l'); await h.drag('hand_l',[p[0]-.12,p[1]-.18,p[2]+.12]); const q=h.point('foot_l'); await h.drag('foot_l',[q[0],q[1]+.15,q[2]+.13]);});
 const after=await points();
 assert.ok(before.every(p=>p?.length===3) && after.every(p=>p?.length===3));
 const move=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 assert.ok(move(before[1],after[1])>.05,JSON.stringify({before,after}));
 assert.ok(move(before[2],after[2])>.05,JSON.stringify({before,after}));
 console.log('PASS',path.basename(f),x.vroidBody.source,'head / textures / morphs preserved; arm '+move(before[1],after[1]).toFixed(2)+'m / foot '+move(before[2],after[2]).toFixed(2)+'m');
 if(process.env.TEST_CAPTURES){
  await fs.mkdir(process.env.TEST_CAPTURES,{recursive:true});
  await puppet.screenshot({path:path.join(process.env.TEST_CAPTURES,w+'.puppet.png')});
  await body.screenshot({path:path.join(process.env.TEST_CAPTURES,w+'.app.png')});
 }
 }catch(e){console.log('FAIL',path.basename(f),e.message);process.exitCode=1;}
}
await body.locator('#modeLegacy').click();
await body.getByText('傀儡用に書き出す（GLB）',{exact:true}).filter({visible:true}).waitFor();
console.log('PASS legacy application visible');
}finally{await browser.close();}
