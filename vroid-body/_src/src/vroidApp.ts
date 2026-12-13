import './style.css';
import './vroid.css';
import { initLegacy } from './main';
import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { convertVroid, type Shape } from './export/vroid';
import { inspectParts, exportPart, type Part, type PartRoles, type Role, type OutputKind } from './export/parts';
import { supplementSkin, type FillRegion } from './export/skinFill';

const by = <E extends HTMLElement=HTMLElement>(id:string) => document.getElementById(id) as E;
const app=by('vroidApp');
app.innerHTML=`<div id="avatarView"><canvas id="avatarCanvas" aria-label="頭付きアバターの3Dプレビュー"></canvas><p id="emptyAvatar">VRoid Studioで書き出したVRMを選ぶと、ここに全身が表示されます。</p><div id="avatarViews" hidden><button id="avatarFront">正面</button><button id="avatarSide">真横</button><button id="avatarBack">背面</button></div></div>
<aside id="avatarPanel"><h1>VRoidアバターの体型</h1><p>体型を主役に、今着ている服も一緒に調整。ファイルは端末内で処理し、アップロードしません。</p>
<label for="avatarFile">VRoid Studioから書き出した .vrm（0.x / 1.0）</label><input id="avatarFile" type="file" accept=".vrm,model/gltf-binary">
<p id="avatarStatus" role="status" aria-live="polite">ファイルを選んでください。</p>
<fieldset id="avatarShape" disabled><legend>体型（元のモデルを100%とする）</legend><div id="avatarSliders"></div>
<button id="avatarApply" type="button">変更をプレビュー</button> <button id="avatarReset" type="button">元の体型に戻す</button></fieldset>
<fieldset id="avatarFill" disabled><legend>足りない肌を補う</legend>
<label><input id="avatarFillEnabled" type="checkbox"> スペアボディで補完する（推定）</label>
<div id="avatarFillControls" hidden><p class="avatar-note">「変更をプレビュー」で反映します。胴の欠損の上下にある肌をつなぎ、既存のスペアボディ「新型女性」の丸みを目安に補います。上下2本の輪郭が取れる帯状の欠損が対象です。</p>
<label><input type="checkbox" name="fillRegion" value="torso" checked> 胴（腰〜胸）</label>
<label class="avatar-part">補完する肌の色 <input id="avatarFillColor" type="color" value="#e4b59e"></label>
<label class="avatar-part">補完面の丸み <input id="avatarFillSize" type="range" min="80" max="115" value="100"><output id="avatarFillSizeValue">100%</output></label>
<p class="avatar-note">消えた元の形・模様を復元する機能ではありません。初版は胴の帯状欠損が対象です。首から上・腕・脚は変更しません。複雑な欠損は理由を表示して補完を見送ります。継ぎ目、色差、動作中の接触を確認してください。肌に描かれた服の模様は残ります。</p></div>
<p id="avatarFillStatus" role="status" class="avatar-note">補完なし：元の肌をそのまま保持します。</p></fieldset>
<button id="avatarExport" type="button" disabled>傀儡用に書き出す（GLB）</button>
<fieldset id="avatarParts" disabled><legend>分けて書き出す</legend>
<p class="avatar-note">同じ体型・座標・骨を保ちます。素体には頭・髪・表情も含みます。</p>
<button id="avatarExportBody" type="button" disabled>頭付き素体のみ（GLB）</button>
<button id="avatarExportGarment" type="button" disabled>服のみ（GLB）</button>
<p id="avatarPartsStatus" role="status"></p>
<details id="avatarPartDetails"><summary>出力の範囲を確認</summary><p class="avatar-note">材質名からの推定です。違う部位や未分類だけ訂正してください。「残す」は頭・髪・目・小物などです。</p><div id="avatarPartRows"></div></details>
<label>表示の確認 <select id="avatarPreview"><option value="full">着用済み全身</option><option value="body">頭付き素体のみ</option><option value="garment">服のみ</option></select></label>
<p class="avatar-note">元VRMで衣装の下の肌が削除・透明化されていると、素体にも欠損が残ります。「足りない肌を補う」で推定補完するか、同じアバターの服なしVRMを使用してください。肌材質に描かれた服・下着の模様は分離できず残ります。肌を新たに消す処理は行いません。</p>
<p class="avatar-note">服GLBは元の服の形状です。仕立て屋の「型JSON」とは異なります。仕立て屋での再編集には、任意の衣服GLBを編集する取込処理が必要です。</p></fieldset>
<p class="avatar-note">元の .vroid / .vrm は上書きしません。体と服を同じ変形で動かす方式です。独立した衣服の自動フィッターではありません。VRM専用の揺れや視線制御は傀儡では再生されません。体型変更後は動かして服のめり込みを確認してください。</p></aside>`;
const status=by('avatarStatus'), file=by<HTMLInputElement>('avatarFile'), out=by<HTMLButtonElement>('avatarExport'), field=by<HTMLFieldSetElement>('avatarShape');
const shape=by('avatarSliders');
const partsField=by<HTMLFieldSetElement>('avatarParts'), bodyOut=by<HTMLButtonElement>('avatarExportBody'), garmentOut=by<HTMLButtonElement>('avatarExportGarment'), preview=by<HTMLSelectElement>('avatarPreview');
const fillField=by<HTMLFieldSetElement>('avatarFill'),fillEnabled=by<HTMLInputElement>('avatarFillEnabled');
function pending(){if(!source||busy)return;applied=false;status.textContent='未反映の変更があります。「変更をプレビュー」を押してください。';out.disabled=true;splitStatus();}
fillEnabled.onchange=()=>{by('avatarFillControls').hidden=!fillEnabled.checked;pending();};
for(const control of fillField.querySelectorAll('input:not(#avatarFillEnabled)'))control.addEventListener('input',()=>{by<HTMLOutputElement>('avatarFillSizeValue').value=by<HTMLInputElement>('avatarFillSize').value+'%';pending();});
let parts:Part[]=[],roles:PartRoles={},applied=true;
function splitStatus(){
 const count=(r:Role)=>parts.filter(p=>(roles[p.key]??p.role)===r).length;
 const ready=!!current&&applied&&!busy;
 bodyOut.disabled=garmentOut.disabled=!ready||!!count('unknown')||!count('body')||!count('garment');
 by('avatarPartsStatus').textContent=`肌 ${count('body')} ／ 残す ${count('keep')} ／ 服 ${count('garment')} ／ 服出力から外す ${count('otherGarment')} ／ 未分類 ${count('unknown')}（部位数）。`+(count('unknown')?'未分類を確認すると分離できます。':'素体の肌欠損と動作中の貫通は未検証です。');
}
function partRows(){
 const rows=by('avatarPartRows');rows.replaceChildren();
 const groups=new Map<string,Part[]>();
 for(const part of parts){const key=part.label.replace(/ #\d+$/,'');groups.set(key,[...groups.get(key)??[],part]);}
 for(const [label,group] of groups){
  const row=document.createElement('label'),select=document.createElement('select');row.className='avatar-part';
  const text=document.createElement('span');text.textContent=label;row.append(text);
  for(const [value,label] of Object.entries({body:'肌',keep:'残す（頭・髪など）',garment:'服',otherGarment:'服（今回の服出力から外す）',unknown:'未分類'}))select.add(new Option(label,value));
  select.value=group[0].role;select.setAttribute('aria-label',label);
  select.onchange=()=>{for(const p of group)roles[p.key]=select.value as Role;splitStatus();void display(false);};row.append(select);rows.append(row);
 }
 (by('avatarPartDetails') as HTMLDetailsElement).open=parts.some(p=>p.role==='unknown');splitStatus();
}
const sliders = new Map<keyof Shape, HTMLInputElement>();
for(const [key,label] of Object.entries({height:'身長',shoulder:'肩幅',waist:'腰のくびれ幅',hips:'腰・ヒップ幅'})){
 const row=document.createElement('label'), range=document.createElement('input'), val=document.createElement('output');
 row.className='avatar-range'; row.append(label);range.type='range';range.min='80';range.max='120';range.value='100';range.id='avatar-'+key;val.value='100%';
 range.oninput=()=>{val.value=range.value+'%'; if(source&&!busy){applied=false;status.textContent='未反映の体型変更があります。「変更をプレビュー」を押してください。';out.disabled=true;splitStatus();}};
 row.append(range,val);shape.append(row);sliders.set(key as keyof Shape,range);
}
function resetRanges(){for(const range of sliders.values()){range.value='100';range.dispatchEvent(new Event('input'));}}
const canvas=by<HTMLCanvasElement>('avatarCanvas');
let renderer:T.WebGLRenderer|undefined, scene:T.Scene, camera:T.PerspectiveCamera, controls:OrbitControls;
let shown:T.Object3D|undefined, source:ArrayBuffer|undefined, current:ArrayBuffer|undefined, stem='spare_body', busy=false;
function render() { if(renderer && !app.hidden)renderer.render(scene,camera); }
function init(){
 if(renderer)return;
 renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));
 scene=new T.Scene();scene.background=new T.Color(0xd9dde5);
 camera=new T.PerspectiveCamera(32,1,.01,50);controls=new OrbitControls(camera,canvas);controls.addEventListener('change',render);
 scene.add(new T.HemisphereLight(0xffffff,0x9fa8bb,2.4));
 const light=new T.DirectionalLight(0xffffff,2);light.position.set(3,6,4);scene.add(light);
 scene.add(new T.GridHelper(3,24,0x969fad,0xc0c9d2));
 const resize=()=>{if(app.hidden)return;const w=canvas.clientWidth||1,h=canvas.clientHeight||1;renderer!.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();render();};
 new ResizeObserver(resize).observe(canvas);resize();
}
function frame(back=false,side=false){
 if(!shown)return;
 shown.updateMatrixWorld(true);
 const box=new T.Box3().setFromObject(shown), s=box.getSize(new T.Vector3()), c=box.getCenter(new T.Vector3());
 const dz=Math.max(s.y,s.x/Math.max(.45,camera.aspect),.7)/(2*Math.tan(Math.PI*camera.fov/360))*1.2;
 camera.position.set(c.x+(side?dz:0),c.y+.025,c.z+(side?0:back?-dz:dz));controls.target.copy(c);controls.update();render();
}
function release(obj:T.Object3D){obj.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh)return;m.geometry.dispose();for(const mat of [m.material].flat()){for(const v of Object.values(mat))if(v?.isTexture)v.dispose();mat.dispose();}});}
async function update(reframe:boolean){
 if(!source||busy)return;
 busy=true;field.disabled=true;partsField.disabled=true;fillField.disabled=true;file.disabled=true;out.disabled=true;
 status.textContent='プレビューを作成しています…';
 try{
  await new Promise(resolve=>requestAnimationFrame(resolve));
  const params=Object.fromEntries([...sliders].map(([k,x])=>[k,Number(x.value)/100])) as Shape;
  const result=convertVroid(source,params);
  current=result.buffer;
  if(fillEnabled.checked){const fill=await supplementSkin(current,roles,{regions:[...fillField.querySelectorAll<HTMLInputElement>('input[name=fillRegion]:checked')].map(x=>x.value as FillRegion),color:by<HTMLInputElement>('avatarFillColor').value,size:Number(by<HTMLInputElement>('avatarFillSize').value)/100});current=fill.buffer;by('avatarFillStatus').dataset.report=JSON.stringify(fill.report);by('avatarFillStatus').textContent=(fill.report.triangles?`推定補完：${fill.report.triangles.toLocaleString()}面。継ぎ目・色差・動作中の貫通を確認してください。`:'補完0面：元の肌を保持しました。')+' '+fill.report.warnings.join(' ');}
  else by('avatarFillStatus').textContent='補完なし：元の肌をそのまま保持します。';
  applied=true;await display(reframe);out.disabled=false;
  by('emptyAvatar').hidden=true;by('avatarViews').hidden=false;
  status.textContent=`${stem}.vrm ／ VRM ${result.version} ／ 頭付き ／ 身長 ${(result.height*100).toFixed(1)} cm`;
 }catch(e){current=undefined;if(reframe){if(shown){scene.remove(shown);release(shown);shown=undefined;render();}by('emptyAvatar').hidden=false;by('avatarViews').hidden=true;}status.textContent=e instanceof Error?e.message:String(e);}
 finally{busy=false;file.disabled=false;field.disabled=!source;fillField.disabled=!source;partsField.disabled=!current;splitStatus();}
}
async function display(reframe:boolean){
 if(!current)return;
 try{
  const bytes=exportPart(current,preview.value as OutputKind,roles);init();
  const model=await new GLTFLoader().parseAsync(bytes,'');
  if(shown){scene.remove(shown);release(shown);}shown=model.scene;scene.add(shown);
  if(reframe)frame();else render();
 }catch(e){by('avatarPartsStatus').textContent=e instanceof Error?e.message:String(e);if(preview.value!=='full'){preview.value='full';await display(reframe);}}
}
preview.onchange=()=>void display(false);
file.onchange=async()=>{
 const f=file.files?.[0];if(!f||busy)return;
 if(f.size>50*1024*1024){status.textContent='50MB以下のVRMを選んでください。';file.value='';return;}
 busy=true;file.disabled=true;field.disabled=true;out.disabled=true;status.textContent='VRMを読み込んでいます…';
 try{source=await f.arrayBuffer();parts=inspectParts(source);roles={};preview.value='full';fillEnabled.checked=false;by('avatarFillControls').hidden=true;partRows();stem=f.name.replace(/\.vrm$/i,'').trim()||'spare_body';resetRanges();}
 catch{source=undefined;current=undefined;status.textContent='VRMファイルを読み取れませんでした。';}
 finally{busy=false;file.disabled=false;file.value='';}
 if(source)await update(true);
};
by('avatarApply').onclick=()=>void update(false);
by('avatarReset').onclick=()=>{resetRanges();void update(true);};
by('avatarFront').onclick=()=>frame();
by('avatarSide').onclick=()=>frame(false,true);
by('avatarBack').onclick=()=>frame(true);
function download(kind:OutputKind){if(!current||!applied||busy)return;try{const bytes=exportPart(current,kind,roles),a=document.createElement('a');a.download=stem+(kind==='full'?'':kind==='body'?'_body':'_garment')+'.glb';a.href=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);}catch(e){by('avatarPartsStatus').textContent=e instanceof Error?e.message:String(e);}}
out.onclick=()=>download('full');bodyOut.onclick=()=>download('body');garmentOut.onclick=()=>download('garment');
let legacy=false;
function mode(vroid:boolean){
 app.hidden=!vroid;by('app').hidden=vroid;
 by('modeVroid').setAttribute('aria-pressed',String(vroid));by('modeLegacy').setAttribute('aria-pressed',String(!vroid));
 if(!vroid&&!legacy){legacy=true;try{initLegacy();}catch(e){by('panel').textContent='従来モードを開けませんでした。';console.error(e);}}
 else requestAnimationFrame(render);
}
by('modeVroid').onclick=()=>mode(true);by('modeLegacy').onclick=()=>mode(false);
