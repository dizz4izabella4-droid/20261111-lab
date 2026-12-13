import './style.css';
import './vroid.css';
import { initLegacy } from './main';
import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { convertVroid, neutral, type Shape } from './export/vroid';
import { inspectParts, exportPart, type Part, type PartRoles, type Role, type OutputKind } from './export/parts';
import { transferReferenceSkin, validateReference } from './export/referenceSkin';
import { auditMasks, matchBodyToFace, readFaceTone, recoverMaskRgb, repairPaintedSkin } from './export/skinMasks';
import { patchSmallSkinHoles } from './export/smallSkinHoles';
import { vroidChestGroups, vroidShapeDefaults, vroidShapeGroups } from './export/vroidShape';
import { normalizeFixedChest } from './model/fixedChest';
import { isPassCode } from './model/skinTexture';
import { paramTree } from './ui/panel';

const by = <E extends HTMLElement=HTMLElement>(id:string) => document.getElementById(id) as E;
const app=by('vroidApp');
app.innerHTML=`<div id="avatarView"><canvas id="avatarCanvas" aria-label="頭付きアバターの3Dプレビュー"></canvas><p id="emptyAvatar">VRoid Studioで書き出したVRMを選ぶと、ここに全身が表示されます。</p><div id="avatarViews" hidden><button id="avatarFront">正面</button><button id="avatarSide">真横</button><button id="avatarBack">背面</button></div></div>
<aside id="avatarPanel"><h1>VRoidアバターの体型</h1><p>体型を主役に、今着ている服も一緒に調整。ファイルは端末内で処理し、アップロードしません。</p>
<label for="avatarFile">VRoid Studioから書き出した .vrm（0.x / 1.0）</label><input id="avatarFile" type="file" accept=".vrm,model/gltf-binary">
<p id="avatarStatus" role="status" aria-live="polite">ファイルを選んでください。</p>
<fieldset id="avatarShape" disabled><legend>体型（元のモデルを100%とする）</legend><div id="avatarSliders"></div>
<details id="avatarDetail"><summary>スペアボディの細部調整</summary>
<div id="avatarDetailSliders"></div>
<label for="avatarChestCode">胸の細部調整のパスコード</label>
<input id="avatarChestCode" type="password" inputmode="numeric" autocomplete="off">
<div id="avatarChestSliders" hidden></div>
</details>
<button id="avatarApply" type="button">変更をプレビュー</button> <button id="avatarReset" type="button">元の体型に戻す</button></fieldset>
<fieldset id="avatarFill" disabled><legend>着せ替え用の肌を復元</legend>
<label for="avatarReference">同じアバターの欠損なし参照VRM</label>
<input id="avatarReference" type="file" accept=".vrm,model/gltf-binary">
<p class="avatar-note">素体の肌色は元のVRMの顔に合わせます。形が削除された場合は、同じ体型のVRoidプロジェクトから衣装と肌マスクを外した参照VRMを指定します。</p>
<details><summary>肌に描いた服の範囲だけ戻す</summary>
<label for="avatarPaintMask">範囲指定の白黒PNG（任意、服の部分を白にする）</label>
<input id="avatarPaintMask" type="file" accept="image/png">
<p class="avatar-note">元と参照で肌のUV・画像サイズが同じ場合に使えます。白で指定した部分に、顔色に合わせた参照の肌を入れます。</p></details>
<label><input id="avatarFillEnabled" type="checkbox"> 参照なしで顔色に合わせる（透明な肌も補う）</label>
<label><input id="avatarRepairFull" type="checkbox"> 着用済み全身にも復元した肌を使う</label>
<p class="avatar-note">衣装との貫通を防いでいた肌も見えるため、全身に適用するときは腕・脚を動かして確認してください。</p>
<p id="avatarFillStatus" role="status" class="avatar-note">参照VRMを選ぶか「参照なしで顔色に合わせる」を選び、「変更をプレビュー」を押してください。</p></fieldset>
<button id="avatarExport" type="button" disabled>傀儡用に書き出す（GLB）</button>
<fieldset id="avatarParts" disabled><legend>分けて書き出す</legend>
<p class="avatar-note">同じ体型・座標・骨を保ちます。素体には頭・髪・表情も含みます。</p>
<button id="avatarExportBody" type="button" disabled>頭付き素体のみ（GLB）</button>
<button id="avatarExportGarment" type="button" disabled>服のみ（GLB）</button>
<p id="avatarPartsStatus" role="status"></p>
<details id="avatarPartDetails"><summary>出力の範囲を確認</summary><p class="avatar-note">材質名からの推定です。違う部位や未分類だけ訂正してください。「残す」は頭・髪・目・小物などです。</p><div id="avatarPartRows"></div></details>
<label>表示の確認 <select id="avatarPreview"><option value="full">着用済み全身</option><option value="body">頭付き素体のみ</option><option value="garment">服のみ</option></select></label>
<p class="avatar-note">形状が削除された場合や、肌に服が描かれている場合は、同じアバターの欠損なし参照VRMを選んでください。</p>
<p class="avatar-note">服GLBは元の服の形状です。仕立て屋の「型JSON」とは異なります。仕立て屋での再編集には、任意の衣服GLBを編集する取込処理が必要です。</p></fieldset>
<p class="avatar-note">元の .vroid / .vrm は上書きしません。体と服を同じ変形で動かす方式です。独立した衣服の自動フィッターではありません。VRM専用の揺れや視線制御は傀儡では再生されません。体型変更後は動かして服のめり込みを確認してください。</p></aside>`;
const status=by('avatarStatus'), file=by<HTMLInputElement>('avatarFile'), out=by<HTMLButtonElement>('avatarExport'), field=by<HTMLFieldSetElement>('avatarShape');
const shape=by('avatarSliders');
const partsField=by<HTMLFieldSetElement>('avatarParts'), bodyOut=by<HTMLButtonElement>('avatarExportBody'), garmentOut=by<HTMLButtonElement>('avatarExportGarment'), preview=by<HTMLSelectElement>('avatarPreview');
const fillField=by<HTMLFieldSetElement>('avatarFill');
const fillEnabled=by<HTMLInputElement>('avatarFillEnabled'), repairFull=by<HTMLInputElement>('avatarRepairFull');
const refFile=by<HTMLInputElement>('avatarReference'), paintFile=by<HTMLInputElement>('avatarPaintMask'), fillStatus=by('avatarFillStatus');
let reference:ArrayBuffer|undefined, referenceName='', repaired:{buffer:ArrayBuffer;roles:PartRoles}|undefined;
function pending(){if(!source||busy)return;applied=false;status.textContent='未反映の変更があります。「変更をプレビュー」を押してください。';out.disabled=true;splitStatus();}
fillEnabled.onchange=repairFull.onchange=paintFile.onchange=pending;
refFile.onchange=async()=>{
 if (!source || busy) return;
 const f=refFile.files?.[0];
 reference=undefined;referenceName='';pending();
 if(!f)return;
 if(f.size>50*1024*1024){fillStatus.textContent='50MB以下の参照VRMを選んでください。';refFile.value='';return;}
 busy=true;file.disabled=true;field.disabled=true;partsField.disabled=true;fillField.disabled=true;
 try{reference=await f.arrayBuffer();referenceName=f.name;fillStatus.textContent='参照を読み込みました。「変更をプレビュー」を押してください。';}
 catch{fillStatus.textContent='参照VRMを読み取れませんでした。';refFile.value='';}
 finally{busy=false;file.disabled=false;field.disabled=false;fillField.disabled=false;partsField.disabled=false;splitStatus();}
};
let parts:Part[]=[],roles:PartRoles={},applied=true;
function splitStatus(){
 const count=(r:Role)=>parts.filter(p=>(roles[p.key]??p.role)===r).length;
 const ready=!!current&&applied&&!busy;
 bodyOut.disabled=!ready||!!count('unknown')||!count('body');
 garmentOut.disabled=bodyOut.disabled||!count('garment');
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
  select.onchange=()=>{for(const p of group)roles[p.key]=select.value as Role;if(reference||fillEnabled.checked){pending();return;}splitStatus();void display(false);};row.append(select);rows.append(row);
 }
 (by('avatarPartDetails') as HTMLDetailsElement).open=parts.some(p=>p.role==='unknown');splitStatus();
}
const sliders = new Map<keyof typeof neutral, HTMLInputElement>();
for(const [key,label] of Object.entries({height:'身長',shoulder:'肩幅',waist:'腰のくびれ幅',hips:'腰・ヒップ幅'})){
 const row=document.createElement('label'), range=document.createElement('input'), val=document.createElement('output');
 row.className='avatar-range'; row.append(label);range.type='range';range.min='80';range.max='120';range.value='100';range.id='avatar-'+key;val.value='100%';
 range.oninput=()=>{val.value=range.value+'%'; if(source&&!busy){applied=false;status.textContent='未反映の体型変更があります。「変更をプレビュー」を押してください。';out.disabled=true;splitStatus();}};
 row.append(range,val);shape.append(row);sliders.set(key as keyof typeof neutral,range);
}
let detailValues={...vroidShapeDefaults},chestValues=normalizeFixedChest();
const detailControls=paramTree(by('avatarDetailSliders'),vroidShapeGroups,detailValues,(key,value)=>{detailValues[key]=value;pending();},[],'vroid_');
const chestControls=paramTree(by('avatarChestSliders'),vroidChestGroups,chestValues,(key,value)=>{chestValues[key]=value;pending();},['fixedChest'],'vroid_');
const chestCode=by<HTMLInputElement>('avatarChestCode');
chestCode.oninput=()=>{
 if(!isPassCode(chestCode.value))return;
 chestCode.value='';
 by('avatarChestSliders').hidden=false;
};
function resetRanges(){
 for(const range of sliders.values()){range.value='100';range.dispatchEvent(new Event('input'));}
 detailValues={...vroidShapeDefaults};chestValues=normalizeFixedChest();
 for(const [key,control] of Object.entries(detailControls))control.set(detailValues[key]);
 for(const [key,control] of Object.entries(chestControls))control.set(chestValues[key]);
}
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
  const fraction=(key:keyof typeof neutral)=>Number(sliders.get(key)!.value)/100;
  const params:Shape={height:fraction('height'),shoulder:fraction('shoulder'),waist:fraction('waist'),hips:fraction('hips'),detail:detailValues,chest:chestValues};
  const result=convertVroid(source,params);
  current=result.buffer;repaired=undefined;
  delete fillStatus.dataset.report;
  let face: ReturnType<typeof readFaceTone> | undefined;
  let faceError = '';
  if (reference || fillEnabled.checked) {
   try { face=readFaceTone(current); }
   catch (error) { faceError=error instanceof Error ? error.message : String(error); }
  }
  if(reference){
   try{
    const ref=convertVroid(reference,params).buffer;
    const mask=auditMasks(ref);
    if(mask.transparent>0)throw Error(`参照の肌にも透明な範囲があります（${mask.transparent.toLocaleString()}画素）。肌マスクを外したVRMが必要です。`);
    const maskFile=paintFile.files?.[0];
    if(maskFile){
     if(maskFile.size>50*1024*1024)throw Error('範囲指定PNGは50MB以下にしてください。');
     const match=validateReference(current,ref,roles);
     const painted=repairPaintedSkin(current,ref,roles,new Uint8Array(await maskFile.arrayBuffer()),face);
     repaired=painted;fillStatus.dataset.report=JSON.stringify({...painted.report,...match});
     fillStatus.textContent=`指定範囲の ${painted.report.pixels.toLocaleString()} 画素を${painted.report.faceColor ? `元の顔色 ${painted.report.faceColor} に合わせて` : '参照の肌色で'}復元しました。 ${faceError}`;
    }else{
     // Surface smoothing depends on the neighboring faces, which differ across
     // a deleted area. Match these VRMs before shaping when smoothing is active.
     const match=detailValues.seamCorrection>0
      ? validateReference(convertVroid(source).buffer,convertVroid(reference).buffer,roles)
      : undefined;
     const replacement=transferReferenceSkin(current,ref,roles,match);
     const tone=face && matchBodyToFace(replacement.buffer,replacement.roles,face,false);
     repaired={buffer:tone?.buffer??replacement.buffer,roles:replacement.roles};
     fillStatus.dataset.report=JSON.stringify({...replacement.report,tone:tone?.report});
     fillStatus.textContent=`${referenceName} から肌を移植しました。照合した肌の最大差 ${replacement.report.maxSkinMm.toFixed(3)} mm。`+
      (tone?.report.materials ? ` 元の顔色 ${tone.report.faceColor} に合わせました。` : '')+
      ' '+[faceError,...(tone?.report.warnings??[])].join(' ');
    }
    if(!repairFull.checked&&preview.value==='full')preview.value='body';
   }catch(error){
    fillStatus.textContent='参照の適用を見送りました。'+(error instanceof Error?error.message:String(error));
    repairFull.checked=false;
   }
  }else if(fillEnabled.checked){
   const recovered=recoverMaskRgb(current,roles);
   const estimate=patchSmallSkinHoles(recovered.buffer,roles);
   const tone=face && matchBodyToFace(estimate.buffer,roles,face,true);
   const buffer=tone?.buffer??estimate.buffer;
   if(buffer!==current)repaired={buffer,roles};
   fillStatus.dataset.report=JSON.stringify({mask:recovered.report,geometry:estimate.report,tone:tone?.report});
   const pixels=recovered.report.pixels,holes=estimate.report.holes;
   const guessed=tone?.report.filledPixels??0;
   fillStatus.textContent=(tone?.report.materials?`素体を元の顔色 ${tone.report.faceColor} に合わせました。 `:'')+
    (pixels?`元の色を使って透明な肌 ${pixels.toLocaleString()} 画素を復元しました。 `:'')+
    (guessed?`透明な肌 ${guessed.toLocaleString()} 画素の色を顔色から推定しました。 `:'')+
    (holes?`${holes}個の小穴を推定で補いました（${estimate.report.areaCm2.toFixed(2)} cm²）。 `:'')+
    [faceError,...(tone?.report.warnings??[]),...(guessed?[]:recovered.report.warnings)].join(' ')+
    ' 広い形状欠損や描き込まれた服には参照VRMが必要です。';
   if(repaired&&!repairFull.checked&&preview.value==='full')preview.value='body';
  }else fillStatus.textContent='肌は元のVRMの状態です。';
  applied=true;await display(reframe);out.disabled=false;
  by('emptyAvatar').hidden=true;by('avatarViews').hidden=false;
  status.textContent=`${stem}.vrm ／ VRM ${result.version} ／ 頭付き ／ 身長 ${(result.height*100).toFixed(1)} cm`;
 }catch(e){current=undefined;if(reframe){if(shown){scene.remove(shown);release(shown);shown=undefined;render();}by('emptyAvatar').hidden=false;by('avatarViews').hidden=true;}status.textContent=e instanceof Error?e.message:String(e);}
 finally{busy=false;file.disabled=false;field.disabled=!source;fillField.disabled=!source;partsField.disabled=!current;splitStatus();}
}
function output(kind:OutputKind){
 const active=kind==='body'||(kind==='full'&&repairFull.checked)?repaired:undefined;
 return exportPart(active?.buffer??current!,kind,active?.roles??roles);
}
let renderVersion=0;
async function display(reframe:boolean){
 if(!current)return;
 const version=++renderVersion;
 try{
  const bytes=output(preview.value as OutputKind);init();
  const model=await new GLTFLoader().parseAsync(bytes,'');
  if(version!==renderVersion){release(model.scene);return;}
  if(shown){scene.remove(shown);release(shown);}shown=model.scene;scene.add(shown);
  if(reframe)frame();else render();
 }catch(e){by('avatarPartsStatus').textContent=e instanceof Error?e.message:String(e);if(preview.value!=='full'){preview.value='full';await display(reframe);}}
}
preview.onchange=()=>void display(false);
file.onchange=async()=>{
 const f=file.files?.[0];if(!f||busy)return;
 if(f.size>50*1024*1024){status.textContent='50MB以下のVRMを選んでください。';file.value='';return;}
 busy=true;file.disabled=true;field.disabled=true;out.disabled=true;status.textContent='VRMを読み込んでいます…';
 try{source=await f.arrayBuffer();parts=inspectParts(source);roles={};preview.value='full';fillEnabled.checked=false;repairFull.checked=false;reference=undefined;refFile.value='';paintFile.value='';repaired=undefined;partRows();stem=f.name.replace(/\.vrm$/i,'').trim()||'spare_body';resetRanges();}
 catch{source=undefined;current=undefined;status.textContent='VRMファイルを読み取れませんでした。';}
 finally{busy=false;file.disabled=false;file.value='';}
 if(source)await update(true);
};
by('avatarApply').onclick=()=>void update(false);
by('avatarReset').onclick=()=>{resetRanges();void update(true);};
by('avatarFront').onclick=()=>frame();
by('avatarSide').onclick=()=>frame(false,true);
by('avatarBack').onclick=()=>frame(true);
function download(kind:OutputKind){if(!current||!applied||busy)return;try{const bytes=output(kind),a=document.createElement('a');a.download=stem+(kind==='full'?'':kind==='body'?'_body':'_garment')+'.glb';a.href=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);}catch(e){by('avatarPartsStatus').textContent=e instanceof Error?e.message:String(e);}}
out.onclick=()=>download('full');bodyOut.onclick=()=>download('body');garmentOut.onclick=()=>download('garment');
let legacy=false;
function mode(vroid:boolean){
 app.hidden=!vroid;by('app').hidden=vroid;
 by('modeVroid').setAttribute('aria-pressed',String(vroid));by('modeLegacy').setAttribute('aria-pressed',String(!vroid));
 if(!vroid&&!legacy){legacy=true;try{initLegacy();}catch(e){by('panel').textContent='従来モードを開けませんでした。';console.error(e);}}
 else requestAnimationFrame(render);
}
by('modeVroid').onclick=()=>mode(true);by('modeLegacy').onclick=()=>mode(false);
