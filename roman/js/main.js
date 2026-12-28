/* 自作部分のみ：無許可の情報取得・抽出・分析・再現・再利用・改変・公開等は許諾しません。例外・正規制作AIの許諾範囲はRIGHTS参照。 Original portions only: unauthorized information acquisition, extraction, analysis, reproduction, reuse, modification or publication is not permitted where authorization is required. Ordinary play, existing permissions, third-party licenses, legal/GitHub rights and authorized production agents are unaffected. RIGHTS: https://github.com/dizz4izabella4-droid/20261111-lab/blob/main/RIGHTS.md */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Pass } from 'three/addons/postprocessing/Pass.js';

import { clamp, damp, smoothstep } from './util.js';
import { panelTextures, rockTexture, solarTexture, containerTexture, setAniso } from './textures.js';
import { createSpace, SUN_DIR } from './space.js';
import { buildCarrier, CARRIER } from './models.js';
import { buildMobileSuit, poseMS, MS_CROUCH_H, MS_STAND_H } from './ms.js';
import { buildFlier, poseFlier, attachFlier, setShownForm } from './flier.js';   // [G40] 巡航形態の戦闘機
import { DebrisField } from './debris.js';
import { Cockpit, CENTER_RADAR_OLD } from './cockpit.js';
import { AceFx, ACE } from './acefx.js';   // [2026-12-13] 操縦席から見えるエース感の演出
import { subsButtons } from './subspos.js';   // [2026-12-13] 字幕の大きさ・位置（一時停止画面）
import { EPISODES_SHOWN, epById, epByStart, thickLocked } from './episodes.js';   // [2026-12-13] 各話のコード名と並び順（並べ替えは episodes.js だけ）
import { Descent, DSC } from './descent.js';   // [2026-12-13] EMBER LINE：宇宙から街へ途切れずに降りる
import { EmberLine, makePropMux } from './ember/ember_line.js';   // [EMBER 骨組み] 第二話 EMBER LINE の進行役
import { RescueDirector } from './rescue/director.js';   // [RESCUE G10]
import { StageHost } from './stage/stage_host.js'; // [STAGE G14]
const STAGE_EMPTY = []; // [STAGE G14]
const FREE_TGT_OLD = typeof location !== 'undefined' && /[?&]freetgt=old(&|$)/.test(location.search || '');   // [2026-12-19] フリーフライトの的を前の数（16）に
import { HeadLook, headLookButtons } from './headlook.js';   // [2026-12-13] 首の動き（スクリーン側とバイザー側の表示を分ける）
import { SpeedStreaks, Particles, Explosions, Shake, Trail } from './fx.js';
import { AudioSys } from './audio.js';
import { Radio, LINES as RADIO_LINES, linesOff as radioLinesOff } from './radio.js';
import { Weapons, rayAABB, LASER, MISSILE, visR, AMMO } from './weapons.js';
import { indexVisuals, destroyBox, restoreAll, beamHitsBox, breakHooks } from './destruct.js';
import { Collapse } from './collapse.js';
import { Drones } from './drones.js';
import { EnemyFleet, WingGuns, CB, ENEMY_MARK } from './enemies.js';   // [2026-12-12] 待機する敵艦隊から3機編隊が発艦／僚機のライフル
import { RinSniper } from './rin_sniper.js'; // [G8]
import { MON } from './monitor.js';   // [2026-12-13] 軽い画質で計器の文字を太く
import { PlayerArms } from './playerarms.js';
import { EdgeArrows } from './edgearrows.js';   // [2026-12-12] 画面外の敵の方向   // [2026-12-12] 自機の追加武器
import { Targets } from './targets.js';
import { TutTargets } from './tut_targets.js'; // [G41]
import { Hostiles, HOSTILE } from './hostiles.js';   // [2026-12-13] 群れ（特攻自爆ドローン）・番機・浮遊物
import { Bgm } from './bgm.js';
import { Cine, CINE } from './cine/cine.js'; // [CINE G21]
import { Feel } from './cine/feel.js'; // [CINE G22]
import { SpaceShots } from './cine/space_shots.js'; // [CINE G23]
import { EpFrame } from './cine/epframe.js'; // [CINE G24]
import { WingShots } from './cine/wing_shots.js'; // [CINE G25]
const _wsBolts = []; // [CINE G25]
const _wsCtx = { inDest: false, bolts: _wsBolts, foesNear: 0 }; // [CINE G25]
import { TouchControls } from './touch.js';
import { Quality, LEVELS, chooseQuality, qualityButtons, memFor, installTextureCap, LOWVIS, IS_PHONE, PHONE_TUNE } from './quality.js';
import { Input } from './input.js';
import { Player, FLIGHT, FLIGHT_DEFAULT, dashFull } from './player.js';
import { Range, RANGE_Z0 } from './range.js';
import { StructureCourse, COURSES } from './course.js';
import { Hakoniwa, SHELVE_LANDMARKS } from './hakoniwa.js';
import { polyTitle } from './title_poly.js';   // [2026-12-12] タイトルのローポリ背景
import { placePractice } from './practice.js';   // [2026-12-11] 自由飛行の練習用の構造物
import { Warp, DESTS, DEST_R } from './warp.js';   // [2026-12-11] ワープの輪と三つの行き先
import { AIDirector } from './director.js';
import { TunePanel } from './tune.js';
import { createFlightLog } from './flightlog/flight_log.js';   // [2026-12-15] 出撃記録（反省会ボード）
import { createFlightLogPanel } from './flightlog/flight_log_panel.js';   // [2026-12-15]
import { createRadioLog } from './radiolog/radio_log.js';   // [2026-12-15] 無線の聞き返し
import { createRadioLogPanel } from './radiolog/radio_log_panel.js';   // [2026-12-15]
import { createComfortSettings } from './comfort/comfort_settings.js';   // [2026-12-15] 演出の強さ（目にやさしい設定）
import { applyComfortCss } from './comfort/comfort_css.js';   // [2026-12-15]
import { createComfortPanel } from './comfort/comfort_panel.js';   // [2026-12-15]
import { createTroubleLog } from './troublelog/trouble_log.js';   // [2026-12-15] 不具合の控え
import { createTroublePanel } from './troublelog/trouble_panel.js';   // [2026-12-15]
import { Wingman } from './wingmen.js';
import { HUD } from './hud.js';
import { PadMap } from './padmap.js';
import { isDevMode, setDevMode } from './devmode.js';   // [2026-12-16] 開発者モードの判定を1か所に
import { createDevMenu } from './devtools/dev_menu.js';
import { createDevShot } from './devtools/devshot.js';   // [2026-12-17] 試し撮り（開発者モードだけ。自動撮影と R3／F8）
import { createShoot } from './shoot/shoot_game.js';   // [2026-12-16] 撮影モード（操作記録・お手本の自動操縦・撮影ツールの再生役）。開発者モードか ?shoot= のときだけ動く   // [2026-12-16] 開発者メニュー（一時停止画面の「開発者：」の行）
import { StoryRunner } from './story/story_runner.js';   // [2026-12-16] ストーリーボード（開発者モードの ?board= だけ）
import { createStoryPanel } from './story/story_panel.js';
import { stageEnter } from './episodes/stage_entry.js';
import { showBrief } from './mini_brief.js';   // [2026-12-28] ミニゲームの開始前の説明
import { TUNE_GROUPS, WEAPONS_OLD, LASER_V2, NEEDLE_V2 } from './tuning.js';   // [2026-12-16] 調整値の表（開発者メニューのスライダー）
import { EP_ENTRY } from './episodes/index.js'; import * as EP_SPEARPOINT from './episodes/spearpoint.js'; import * as EP_EMBER from './episodes/ember_line.js'; import { carrierEnter } from './episodes/carrier_entry.js';   // [2026-12-16] 各話の入口を話ごとのファイルに
import { KeyConfig } from './keycfg.js';
import { Tutorial } from './tutorial.js';
import { RadioEpisodes, RADIO_EP } from './radio_ep.js';
import { LAYOUT } from './hakoniwa.js';
import { MissionM1 } from './mission_m1.js';
import { GrazeCombo, GRAZE } from './graze.js';   // [2026-12-16] すれすれ通過のコンボ
import { DeckTaxi } from './taxi.js';
import { LaunchLift, LIFT, LAUNCH_OLD } from './launch_lift.js';   // [2026-12-19] NO ORDERS の発艦イベント（試作）   // [2026-12-16] 甲板を歩いてカタパルトへ（いきなり射出位置へワープしない）
import { PadNav } from './padnav.js';   // [2026-12-14] メニューをコントローラーで   // [2026-12-11] 初回任務

const $ = (id) => document.getElementById(id);

// ---- 画面の背景画像（指示書24）：タイトル／ゲームオーバー／一時停止。読めなければ従来の見た目のまま ----
(function screenBackgrounds() {
  const SETS = {
    title: ['bg_title_carrier', 'bg_title_ring', 'bg_title_belt', 'bg_title_planet', 'bg2_title_cylinder', 'bg2_title_comet', 'bg2_title_array', 'bg2_title_binary', 'bg3_title_dock', 'bg3_title_planetrise', 'bg3_title_relay', 'bg3_title_ringedge'],
    over: ['bg_over_wreck', 'bg_over_debris', 'bg_over_planet_dark', 'bg2_over_hull', 'bg2_over_cargo', 'bg2_over_moon_dark', 'bg3_over_ice', 'bg3_over_tank', 'bg3_over_crater', 'bg3_over_sparse'],
    pause: ['bg_pause_nebula', 'bg_pause_stars', 'bg_pause_limb', 'bg2_pause_dust', 'bg2_pause_aurora', 'bg2_pause_cluster', 'bg2_pause_gas', 'bg3_pause_veil', 'bg3_pause_belt', 'bg3_pause_arm', 'bg3_pause_limb'],
  };
  // 主役が画像の上端・下端にある画像は、16:9 に敷くと上下22%が切れて見えなくなるので、寄せる位置を指定する
  const POS = { bg2_pause_aurora: 'center bottom', bg2_pause_gas: 'center bottom', bg2_pause_cluster: 'center top', bg3_pause_arm: 'center bottom', bg3_pause_limb: 'center bottom', bg3_title_planetrise: 'center 70%' };
  const ok = {};
  const apply = (id, name) => { const el = $(id); if (!el || !name) return; el.style.setProperty('--bg', 'url(' + new URL('textures/' + name + '.webp', document.baseURI).href + ')'); el.style.setProperty('--bgpos', POS[name] || 'center'); el.classList.add('hasbg'); };
  const pick = (id) => { const l = (ok[id] || []); return l.length ? l[Math.floor(Math.random() * l.length)] : null; };
  // [2026-12-12] タイトルの描き込んだ背景はお蔵入り（一覧とファイルは残す）。代わりにローポリの一枚絵（title_poly.js）を起動時に描く
  const TITLE_SHELVED = true;
  if (TITLE_SHELVED) { const url = polyTitle(); const el = $('title'); if (url && el) { el.style.setProperty('--bg', 'url(' + url + ')'); el.style.setProperty('--bgpos', 'center'); el.classList.add('hasbg'); } }
  for (const id of Object.keys(SETS)) {
    ok[id] = [];
    if (id === 'title' && TITLE_SHELVED) continue;
    for (const name of SETS[id]) {
      const im = new Image();
      im.onload = () => { ok[id].push(name); if (id === 'title' && ok[id].length === 1) apply('title', name); };
      im.src = 'textures/' + name + '.webp';
    }
  }
  const watch = (id, isOn) => {
    const el = $(id); if (!el) return; let was = isOn(el);
    new MutationObserver(() => { const now = isOn(el); if (now && !was) apply(id, pick(id)); was = now; }).observe(el, { attributes: true, attributeFilter: ['class'] });
  };
  watch('over', (el) => el.classList.contains('on'));
  watch('pause', (el) => !el.classList.contains('hidden'));
})();
// [2026-12-15] 不具合の控え：エラー・長い描画の停止・前回の異常な終わり方を、この端末の中だけに控える（送信しない。保存名 'roman.troublelog'）
const tlog = createTroubleLog(); tlog.install();
const loadMsg = $('loadmsg'), startBtn = $('start');
const tick = (msg) => { loadMsg.textContent = msg; return new Promise(r => setTimeout(r, 16)); };

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _m3 = V(0, 0, 0), _m4 = V(0, 0, 0), _v = V(0, 0, 0), _v2 = V(0, 0, 0), _cp = V(0, 0, 0), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
const EYE = V(0, 3.2, -0.7);
const PLAYER_R = 6.5;
const DECK_POS_Y = 40 + 1.4 + 8.1;
const FIELD_R = 16000;   // [2026-12-10] 人工惑星（中心 z=-10500、外形 約±1.6km）まで入る広さ（13000→16000）

// ---------------------------------------------------------------- final screen shader
const FinalShader = {
  uniforms: {
    tDiffuse: { value: null }, time: { value: 0 }, ca: { value: 0.004 }, gBlack: { value: 0 }, dmg: { value: 0 },
    speedK: { value: 0 }, flashC: { value: new THREE.Vector3() }, thrK: { value: 0 }, thrDir: { value: new THREE.Vector2(0, -1) },   // [2026-12-13] 速さの線・風防への閃き（acefx.js）
    spdC: { value: new THREE.Vector2() },   // [2026-12-13] 速さの線の中心（首を振ったときは進む向きの画面位置）
    sunPos: { value: new THREE.Vector2(0.5, 0.5) }, sunVis: { value: 0 }, blur: { value: 0 }, aspect: { value: 1.7 }, glitch: { value: 0 },
    // [2026-12-10] 画面の実写素材（Gemini 指示書22）。読めたら useOv を 1 にして、被弾の赤い縁・通信乱れのノイズ・フィルムの粒を画像に差し替える（読めなければ従来の手続き）
    tWarn: { value: null }, tStatic: { value: null }, tGrain: { value: null }, useOv: { value: 0 },
    // [2026-12-13] 軽い画質の見やすさ（vis 0〜1）：輪郭を立て、暗い所を持ち上げ、周辺減光を弱める。texel は1画素の大きさ
    vis: { value: 0 }, texel: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    heatShimmer: { value: 0 }, heatGlow: { value: 0 }, cloudWhite: { value: 0 }, // [EMBER G7]
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float time, ca, gBlack, dmg, sunVis, blur, aspect, glitch, useOv, speedK, thrK, vis, heatShimmer, heatGlow, cloudWhite; uniform vec2 texel; uniform vec3 flashC; uniform vec2 thrDir, spdC; uniform vec2 sunPos; uniform sampler2D tWarn, tStatic, tGrain; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    vec3 sampleCA(vec2 uv){ vec2 c=uv-0.5; vec2 o=c*ca*(0.3+dot(c,c)*2.0);
      return vec3(texture2D(tDiffuse, uv+o).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv-o).b); }
    void main(){
      vec2 uv=vUv;
      // [EMBER G7] 大気圏突入時のヒートシマー（熱ゆらぎ歪み）
      if(heatShimmer>0.005){
        float edge=smoothstep(0.18,0.88,length((uv-0.5)*vec2(aspect,1.0)));
        float w1=sin(uv.y*48.0 - time*26.0 + uv.x*9.0);
        float w2=cos(uv.x*36.0 + time*21.0 - uv.y*12.0);
        uv+=vec2(w1,w2)*0.0065*heatShimmer*(0.35+0.65*edge);
      }
      if(glitch>0.01){ float row=floor(uv.y*46.0), fr=floor(time*24.0);
        float gb=step(0.78, hash(vec2(row, fr))); uv.x+=(hash(vec2(row+3.0, fr))-0.5)*0.05*glitch*gb; }
      vec2 c=uv-0.5;
      vec3 col=sampleCA(uv);
      // [2026-12-13] 軽い画質：周り4画素との差を足して輪郭を立てる（小さくした画像のぼやけを補う）
      if(vis>0.01){ vec3 nb=texture2D(tDiffuse,uv+vec2(texel.x,0.0)).rgb+texture2D(tDiffuse,uv-vec2(texel.x,0.0)).rgb
          +texture2D(tDiffuse,uv+vec2(0.0,texel.y)).rgb+texture2D(tDiffuse,uv-vec2(0.0,texel.y)).rgb;
        col=max(col+(col-nb*0.25)*0.65*vis, 0.0); }
      if(glitch>0.01){ if(useOv>0.5){ vec2 so=vec2(hash(vec2(floor(time*24.0),1.0)), hash(vec2(floor(time*24.0),2.0)));
          col+=(texture2D(tStatic, uv*vec2(5.0*aspect/1.78,2.8)+so).r-0.354)*0.22*glitch; }
        else col+=(hash(uv*vec2(731.0,377.0)+time)-0.5)*0.12*glitch; }
      if(blur>0.01){ vec3 acc=col; float r2=dot(c,c);
        for(int i=1;i<6;i++){ float k=float(i)/5.0*blur*0.05*r2*3.0; acc+=sampleCA(uv-c*k); }
        col=acc/6.0; }
      // lens flare from the sun
      if(sunVis>0.001){
        vec2 d=vec2((uv.x-sunPos.x)*aspect, uv.y-sunPos.y);
        float streak=exp(-abs(d.y)*110.0)*exp(-abs(d.x)*1.6);
        col+=vec3(0.55,0.75,1.0)*streak*0.45*sunVis;
        float halo=smoothstep(0.32,0.30,length(d))*smoothstep(0.26,0.31,length(d));
        col+=vec3(0.5,0.6,1.0)*halo*0.05*sunVis;
        vec2 axis=vec2(0.5)-sunPos;
        float ts[5]; ts[0]=0.55; ts[1]=0.95; ts[2]=1.35; ts[3]=1.65; ts[4]=2.15;
        float rs[5]; rs[0]=0.025; rs[1]=0.06; rs[2]=0.018; rs[3]=0.09; rs[4]=0.04;
        vec3 cs[5]; cs[0]=vec3(1.0,0.7,0.3); cs[1]=vec3(0.3,0.6,1.0); cs[2]=vec3(0.6,1.0,0.6); cs[3]=vec3(0.5,0.4,1.0); cs[4]=vec3(1.0,0.5,0.4);
        for(int i=0;i<5;i++){ vec2 gp=sunPos+axis*ts[i]; float l=length(vec2((uv.x-gp.x)*aspect, uv.y-gp.y));
          col+=cs[i]*smoothstep(rs[i], rs[i]*0.55, l)*0.05*sunVis; }
      }
      // [2026-12-13] 速さの線：画面の外周に放射状の細い線が外へ流れる（中央はあけて照準を邪魔しない）
      if(speedK>0.01){ vec2 pc=vec2((c.x-spdC.x)*aspect, c.y-spdC.y); float rr=length(pc);
        float an=atan(pc.y, pc.x)*(90.0/6.2831853); float id=floor(an), fa=fract(an)-0.5;
        float on=step(0.55, hash(vec2(id, 7.0)));
        float sp=1.2+hash(vec2(id, 3.0))*2.2;
        float seg=fract(rr*1.6 - time*sp + hash(vec2(id, 11.0)));
        float ln=exp(-fa*fa*900.0)*smoothstep(0.0,0.08,seg)*(1.0-smoothstep(0.12,0.45,seg));
        col+=vec3(0.62,0.82,1.0)*ln*on*smoothstep(0.32,0.85,rr)*0.32*speedK; }
      // [2026-12-13] 風防への閃き：自分の武器の光・近くの爆発（外周ほど少し強い）
      col+=flashC*(0.55+0.45*smoothstep(0.0,0.9,length(c*2.0)));
      // [2026-12-13] 狙われている向き：その方向の画面の縁が赤く脈打つ
      if(thrK>0.01){ vec2 pc=vec2(c.x*aspect, c.y); float rl=length(pc)+1e-4;
        float al=dot(pc/rl, thrDir); float gw=smoothstep(0.45,1.0,al)*smoothstep(0.22,0.8,rl);
        col+=vec3(1.0,0.07,0.03)*gw*thrK*0.42*(0.55+0.45*sin(time*(10.0+14.0*thrK))); }
      // vignette
      float v=length(c*vec2(aspect*0.75,1.0));
      col*=mix(1.0, smoothstep(1.05,0.25,v), 0.5*(1.0-0.7*vis));
      // [2026-12-13] 軽い画質：暗い所を持ち上げて全体を少し明るく（真っ黒な宇宙は黒のまま）
      if(vis>0.01) col=pow(max(col,vec3(0.0)), vec3(1.0-0.2*vis))*(1.0+0.15*vis);
      // G blackout tunnel
      float gl=dot(col,vec3(0.299,0.587,0.114));
      col=mix(col, vec3(gl)*0.6, gBlack*0.7);
      col*=1.0-gBlack*smoothstep(0.1,0.65,v*(0.7+gBlack*0.6));
      // damage
      col=mix(col, col*vec3(1.4,0.35,0.3)+vec3(0.15,0.0,0.0), dmg*0.55);
      if(useOv>0.5) col+=texture2D(tWarn, uv).rgb*0.6*dmg;
      else col+=vec3(0.5,0.02,0.0)*dmg*smoothstep(0.3,0.9,v);
      // [EMBER G7] 突入プラズマ縁光と雲層ホワイトアウト
      if(heatGlow>0.005){
        float rim=smoothstep(0.28,1.05,v);
        vec3 pcol=mix(vec3(1.15,0.22,0.03), vec3(1.5,0.88,0.55), clamp(heatGlow,0.0,1.0));
        col+=pcol*rim*heatGlow*0.52;
      }
      if(cloudWhite>0.005){
        col=mix(col, vec3(0.92,0.95,0.99), clamp(cloudWhite,0.0,0.88));
      }
      // grain
      if(useOv>0.5) col+=(texture2D(tGrain, uv*vec2(5.0*aspect/1.78,2.8)+vec2(hash(vec2(fract(time),3.0)),hash(vec2(fract(time),4.0)))).r-0.505)*0.08;
      else col+=(hash(uv*vec2(1733.0,977.0)+fract(time)*31.0)-0.5)*0.014;
      gl_FragColor=vec4(col,1.0);
    }`,
};

// ---------------------------------------------------------------- boot
async function boot() {
  // [2026-12-11] 一番最初に負荷（画質）を選ぶ。選んでから重い読み込みを始めるので、起動時に決まる項目（地球・模様・星・デブリ・粒子）もすぐ効く
  loadMsg.textContent = 'Choose graphics quality';
  const qLevel = await chooseQuality(), Q0 = LEVELS[qLevel];
  // [2026-12-13] スマホで落ちる対策：読む画像の大きさ・遠景の飾り・声の作り置きを段階（とスマホかどうか）で決める。?full ならスマホでも段階どおり
  const MEM0 = memFor(qLevel); installTextureCap(MEM0);
  await tick('Starting renderer…');
  const canvas = $('c');
  tlog.watchCanvas(canvas);   // [2026-12-15] 不具合の控え：WebGL が落ちた・戻った
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  // [2026-12-09] 画質（高・中・低）は js/quality.js。解像度・影・ブルーム・MSAA は下の quality.apply() で決める
  renderer.setPixelRatio(Math.min(devicePixelRatio, Q0.pr));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  setAniso(Math.min(Q0.aniso, renderer.capabilities.getMaxAnisotropy()));

  await tick('Building Earth…');
  const space = createSpace(renderer, { earth: Q0.earth, stars: Q0.stars, discMax: MEM0.discMax, discSkip: MEM0.discSkip });

  await tick('Building textures…');
  const T = {
    fighter: panelTextures({ size: 1024 * Q0.tex, seed: 3, base: [232, 234, 238], minPanel: 36, grime: 0.16 }),
    hull: panelTextures({ size: 1024 * Q0.tex, seed: 7, base: [196, 200, 206], minPanel: 28, grime: 0.42 }),
  };
  await tick('Building textures… (2)');
  T.deck = panelTextures({ size: 1024 * Q0.tex, seed: 11, base: [140, 145, 152], minPanel: 48, grime: 0.5 });
  T.hulk = panelTextures({ size: 1024 * Q0.tex, seed: 23, base: [170, 174, 180], minPanel: 24, grime: 0.55, burn: 0.5 });
  await tick('Building textures… (3)');
  T.wreck = panelTextures({ size: 512 * Q0.tex, seed: 19, base: [208, 208, 204], minPanel: 20, grime: 0.5, burn: 0.55, decals: false });
  T.cockpit = panelTextures({ size: 512 * Q0.tex, seed: 31, base: [128, 132, 138], minPanel: 22, grime: 0.22 });
  T.rock = rockTexture(5); T.solar = solarTexture(); T.container = containerTexture();

  await tick('Placing the carrier and debris belt…');
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.5, 40000);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(space.scene, 0, 1, 400000);
  scene.environment = envRT.texture;

  const sun = new THREE.DirectionalLight(0xfff3e4, 4.2);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -260, right: 260, top: 260, bottom: -260, near: 1, far: 3000 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.8;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0x060912, 0x1b3254, 0.4));

  const carrier = buildCarrier(T); scene.add(carrier.group);
  const field = new DebrisField(scene, T, { seed: 42, radius: 8500, clear: 1300, density: Q0.debris });
  // [Claude追記 2026-12-09] 本編＝箱庭：本物の母艦を原点に、箱庭の構造物（見た目だけの母艦は除く）を並べる
  await tick('Placing landmarks…');
  // [2026-12-12] スマホで落ちるため、名所とワープの輪はお蔵入り（SHELVE_LANDMARKS。?full で今までどおり）。代わりに練習用のグリッド構造物を開始地点から見える近さに置く
  const world = new Hakoniwa(scene, { exclude: ['carrier'], viewDist: Q0.view || 0, shelve: SHELVE_LANDMARKS });
  // [2026-12-11] ワープの輪（行き先ごと）と、練習用の構造物（シード固定。母艦のまわり・名所・輪と重ならない）
  const warp = new Warp(world, { off: SHELVE_LANDMARKS });
  world.practiceCount = placePractice(world, [...warp.avoidBoxes(), [-1400, -900, -2600, 1400, 900, 1600]],
    SHELVE_LANDMARKS ? { count: IS_PHONE ? 14 : 28, rMin: 2000, rMax: IS_PHONE ? 6500 : 8500, yMax: 900, front: 1.3, margin: 350 } : {});   // [2026-12-13] 壊せる物を増やす：PC は 28 個（スマホは 14 個のまま）
  world.update(world.spawn, true);
  // [2026-12-11] 試作：?proto=city のときだけ、上の街（pl_city）の見た目を作り直した版に差し替える（当たり判定は同じ）
  let protoCityG = null;
  if (new URLSearchParams(location.search).get('proto') === 'city') import('./proto_city.js').then(m => { protoCityG = m.protoCity(scene, world); }).catch(e => console.error('proto_city', e));
  const inWorld = (p, m) => world.parts.some(pt => { const b = pt.bb; return p.x > b[0] - m && p.y > b[1] - m && p.z > b[2] - m && p.x < b[3] + m && p.y < b[4] + m && p.z < b[5] + m; });
  {
    // 大きな残骸（hulk）が構造物と重なるなら、空いている場所へ動かす
    const spots = [[5600, 700, 2600], [-5600, -500, 1800], [6800, -300, -3600], [-2800, 1200, -12800], [800, -1300, 12000], [-9200, 600, 4600]];
    field.hulks.forEach((h, i) => {
      const its = field.items.filter(o => o.kind === 'hulk' && o.hulk === i);
      const hit = () => its.some(o => inWorld(o.pos, o.r + 150));
      for (let k = 0; k < spots.length && hit(); k++) {
        const d = new THREE.Vector3(...spots[k]).sub(h.group.position);
        if (its.some(o => inWorld(o.pos.clone().add(d), o.r + 150))) continue;
        h.group.position.add(d); h.group.updateMatrixWorld(true); for (const o of its) o.pos.add(d);
        spots.splice(k, 1); break;
      }
    });
    // 構造物の中や近くに漂うデブリは、構造物の外の群れへ移す（移せなければ消す）
    for (const it of field.items) if (it.kind !== 'hulk' && inWorld(it.pos, (it.r || 0) + 80)) relocateItem(it);
  }
  function relocateItem(it) {
    for (let k = 0; k < 12; k++) {
      const cl = field.clusters[Math.random() * field.clusters.length | 0];
      it.pos.set(Math.random() - 0.5, (Math.random() - 0.5) * 0.6, Math.random() - 0.5).multiplyScalar(cl.sigma * 2).add(cl.c);
      if (!inWorld(it.pos, (it.r || it.baseR || 0) + 80)) return true;
    }
    it.dead = true; it.baseScale = it.baseScale || it.scale; it.baseR = it.baseR || it.r; it.scale = 0.0001; it.r = 0; return false;
  }

  const player = new Player();
  // [G40] 機体は人型（MS）と戦闘機（巡航形態）の2つの見た目を持つ。戦闘機は人型の子で、見せる方を一瞬で切り替える
  const msWithFlier = (s) => { const m = buildMobileSuit(T, s); attachFlier(m, buildFlier(T, s)); return m; };
  const SHOW_OWN_ROBOT = false;   // [2026-12-16] 自機のロボットを外からの場面で見せるか（本人「デザインがダサいから基本不要」）。戻すなら true
  const playerModel = msWithFlier('lead'); scene.add(playerModel);
  const playerFlier = playerModel.userData.flier;
  const pTrails = playerModel.userData.nozzles.main.map(() => new Trail(scene, 26, 0.35));
  const wing = [
    new Wingman(scene, msWithFlier('two'), V(-45, 4, -120),   /* [2026-12-15] 前の左（元 -42,-6,34） */ 'L2', new THREE.Color(1.4, 0.9, 0.4)),
    new Wingman(scene, msWithFlier('three'), V(45, 4, -120), 'L3', new THREE.Color(1.4, 0.6, 1.5)),
  ];
  wing[0].role = 'haru'; wing[1].role = 'rin';   // [2026-12-13] 僚機の性格（wingmen.js の WING）
  wing[0].onAcro = (kind, why) => { wingShots.onHaruAcro(kind, why); (why === 'dodge' ? wingSay('haru_dodge', 1, 0.5) : wingSay('haru_acro', 1, 0.3)); }; // [CINE G25] ハルの曲芸・回避ロールの無線（間引いて鳴らす）

  let range = new Range(scene); range.group.visible = false; const baseRange = range; let courseName = null;
  let tune = null;

  await tick('Assembling the cockpit…');
  const cockpit = new Cockpit(T); cockpit.setEnvironment(envRT.texture);
  const streaks = new SpeedStreaks(scene, Math.round(700 * Q0.fx));
  const particles = new Particles(scene, Math.round(1500 * Q0.fx));
  const explosions = new Explosions(scene, particles);
  const shake = new Shake();
  const audio = new AudioSys(); audio.voiceMB = MEM0.voiceMB;   // [2026-12-13] 声の作り置きの上限（軽い段階・スマホ）
  const radio = new Radio(audio);   // 会話データの読み込みは下（発射シークエンスの台詞と一緒に）
  // [2026-12-15] 出撃記録：発艦・ワープ・行き先から始め、帰艦・撃墜・誤射で締める（テスト場は数えない）。帰艦後は甲板で表示、一時停止画面からも見られる
  const flog = createFlightLog(), flogPanel = createFlightLogPanel({}); let flogLast = null;
  const flogEnd = (why) => { const r = flog.finish(why); if (r) flogLast = r; return r; };
  // [2026-12-15] 無線ログ：字幕に出た台詞を直近50件まで覚え、一時停止画面から読み返す・聞き返す（保存はしない）
  const rlog = createRadioLog(), rlogPanel = createRadioLogPanel({ createVoice: (url) => audio.voice(url), isVoiceEnabled: () => radio.voiceOn });
  radio.onLine = (l) => rlog.add(l, S.time);
  // [2026-12-15] 演出の強さ：ゆれ・視野の広がり・閃光・速さの線・画面の乱れ・にじみ・振動・点滅を弱める（端末に保存 'roman.comfort'）。敵の攻撃の予告や被弾の向きは弱めない
  const tlogPanel = createTroublePanel({ log: tlog });   // [2026-12-15] 不具合の控え（一時停止画面から開く）
  const cmf = createComfortSettings(), cmfK = (k) => cmf.scale(k), cmfPanel = createComfortPanel({ settings: cmf });
  applyComfortCss(cmf);
  const cmfSync = (st) => { input.rumbleScale = cmf.scale('vibration'); radio.calmBlink = !!(st && st.values && st.values.calmBlink); };
  const flogKind = (t) => !t ? 'target' : t.swarm ? 'swarm' : t.warden ? 'warden' : t.enemy ? 'enemy' : t.drone ? 'drone' : 'target';
  const radioEp = new RadioEpisodes(radio); radioEp.load();   // [2026-12-11] 追加無線56話（字幕のみ）
  // [2026-12-14 試遊] 特別な場面（EMBER LINE の各話・降下・ランダムイベントなど S.evtQuiet）の最中は、普段の会話（僚機の雑談・定型無線・機体AIの実況・追加無線）を流さない。場面の台本（radio.external）だけ
  const evtQuiet = () => !!(S.evtQuiet || S.mini || (ember && ember.active));   // [2026-12-27] S.mini：ミニゲームの間（startDest で決める）
  { const _say = radio.say.bind(radio), _ep = radio.episode.bind(radio); radio.say = (k, p, f) => (evtQuiet() && !(S.mini && k.startsWith('gz_')) ? false : _say(k, p, f));   /* ミニゲームでは、すれすれ通過のハルとリンの声だけ通す */ radio.episode = (e) => (evtQuiet() ? false : _ep(e)); }
  const bgm = new Bgm(audio);
  const input = new Input(canvas);
  cmfSync(cmf.get()); cmf.subscribe(cmfSync);   // [2026-12-15] 演出の強さ：振動と点滅を本体へ伝える
  const cine = new Cine({ camera, cockpit, playerModel, player, wing, audio, bgm, pc: !PHONE_TUNE, input }); // [CINE G21]
  const feel = new Feel({ cine, audio, radio, player, camera, pc: !PHONE_TUNE }); // [CINE G22]
  const _feelFoes = [], _feelCtx = { foes: _feelFoes, charging: false }; // [CINE G22]
  const epFrame = new EpFrame({ cine, audio, pc: !PHONE_TUNE }); // [CINE G24]
  const EPF_TEST = new URLSearchParams(location.search).get('epf') === 'test'; // [CINE G24]
  let epGoing = false; // [CINE G24]
  const CINE_DEMO = new URLSearchParams(location.search).get('cine') === 'demo'; // [CINE G21]
  let cineDemoPlayed = false; // [CINE G21]
  const lastInp = input.out;
  const hud = new HUD();
  const padmap = new PadMap($('hud'));
  // [2026-12-13] エース感の演出（acefx.js）。武器の音が鳴る所で風防に光を入れる（音の関数を包むだけ。音そのものは変えない）
  const ace = new AceFx({ hudEl: $('hud'), audio });
  // [2026-12-13] 首の動き。オンのときだけ視線が旋回の先・着艦の甲板へ向く（headlook.js）
  const headLook = new HeadLook();
  let shoot = null;   // [2026-12-16] 撮影モード（下の開発者メニューのあとで作る）
  let devShot = null;   // [2026-12-17] 試し撮り（開発者メニューのあとで作る）
  const emberLook = () => (ember && ember.forcedOn && S.mode === 'flight' && ember.lookTarget) ? ember.lookTarget() : null;   // [2026-12-16] EMBER：強制移動中に見せたいもの
  const _nose = { x: 0, y: 0 }, _noseV = new THREE.Vector3();
  const syncLookClass = () => document.body.classList.toggle('headlook', headLook.on);
  headLook.onChange(syncLookClass); syncLookClass();
  for (const [m, kind] of [['missileLaunch', 'missile'], ['needle', 'needle'], ['orb', 'orb'], ['bladeSwing', 'blade']]) {
    if (typeof audio[m] !== 'function') continue; const f = audio[m].bind(audio); audio[m] = (...a) => { ace.flash(kind); shake.add(ACE.recoil[kind] || 0); return f(...a); };
  }
  if (typeof audio.laserFire === 'function') { const f = audio.laserFire.bind(audio); audio.laserFire = (thick, ...a) => { const k = thick ? 'laserThick' : 'laser'; ace.flash(k); shake.add(ACE.recoil[k] || 0); return f(thick, ...a); }; }
  // ---- 武器と標的
  const targets = new Targets(scene);
  const tutTargets = new TutTargets(scene, qLevel); // [G41]
  // [2026-12-10] 敵ドローン（体当たり型）。武器からは標的と同じに見えるよう、標的とまとめて渡す
  const drones = new Drones(scene);
  // [2026-12-12] 敵艦隊（戦場跡の奥で待機）と、僚機のライフル。敵機も標的と同じ形 { pos, r, alive } で武器に渡す
  const fleet = new EnemyFleet(scene, T, world), wingGuns = new WingGuns(scene);
  const spaceShots = new SpaceShots({ cine, player, wing, fleet, radio, pc: !PHONE_TUNE }); // [CINE G23]
  const _ssCtx = { mode: 'title', inDest: false, foesNear: 0, foesNear1500: 0, start: null }; // [CINE G23]
  function fillSpaceShotsCtx() { // [CINE G23]
    let n5 = 0, n15 = 0; const p = player.pos; // [CINE G23]
    if (drones.active) for (let i = 0; i < drones.list.length; i++) { const u = drones.list[i]; if (!u.alive) continue; const d2 = u.pos.distanceToSquared(p); if (d2 < 25000000) { n5++; if (d2 < 2250000) n15++; } } // [CINE G23]
    if (hostiles.active && !S.dest) { for (let i = 0; i < hostiles.swarm.length; i++) { const u = hostiles.swarm[i]; if (!u.alive) continue; const d2 = u.pos.distanceToSquared(p); if (d2 < 25000000) { n5++; if (d2 < 2250000) n15++; } } for (let i = 0; i < hostiles.wardens.length; i++) { const u = hostiles.wardens[i]; if (!u.alive) continue; const d2 = u.pos.distanceToSquared(p); if (d2 < 25000000) { n5++; if (d2 < 2250000) n15++; } } } // [CINE G23]
    if (fleetOn()) for (let i = 0; i < fleet.squads.length; i++) { const us = fleet.squads[i].units; for (let j = 0; j < us.length; j++) { const u = us[j]; if (!u.alive) continue; const d2 = u.pos.distanceToSquared(p); if (d2 < 25000000) { n5++; if (d2 < 2250000) n15++; } } } // [CINE G23]
    _ssCtx.mode = S.mode; _ssCtx.inDest = !!S.dest; _ssCtx.foesNear = n5; _ssCtx.foesNear1500 = n15; _ssCtx.start = curStart(); // [CINE G23]
    return _ssCtx; // [CINE G23]
  } // [CINE G23]
  const rinSniper = new RinSniper(scene, { pc: !PHONE_TUNE, audio }); // [G8]
  const wingShots = new WingShots({ cine, player, wing, rinSniper, camera, pc: !PHONE_TUNE }); // [CINE G25]
  function updateWingShots(dt) { // [CINE G25]
    _wsBolts.length = 0;
    if (fleetOn() && fleet.bolts && fleet.bolts.list) {
      const fb = fleet.bolts.list;
      for (let i = 0; i < fb.length; i++) if (fb[i].on) _wsBolts.push(fb[i].p);
    }
    if (hostiles.active && hostiles.bolts) {
      const hb = hostiles.bolts;
      for (let i = 0; i < hb.length; i++) if (hb[i].on) _wsBolts.push(hb[i].pos);
    }
    let foesNear = 0;
    const pp = player.pos;
    const r2 = 3000 * 3000;
    if (fleetOn()) {
      for (let i = 0; i < fleet.squads.length; i++) {
        const us = fleet.squads[i].units;
        for (let j = 0; j < us.length; j++) if (us[j].alive && us[j].pos && us[j].pos.distanceToSquared(pp) <= r2) foesNear++;
      }
    }
    if (drones.active) {
      for (let i = 0; i < drones.list.length; i++) if (drones.list[i].alive && drones.list[i].pos && drones.list[i].pos.distanceToSquared(pp) <= r2) foesNear++;
    }
    if (hostiles.active) {
      for (let i = 0; i < hostiles.swarm.length; i++) if (hostiles.swarm[i].alive && hostiles.swarm[i].pos && hostiles.swarm[i].pos.distanceToSquared(pp) <= r2) foesNear++;
      for (let i = 0; i < hostiles.wardens.length; i++) if (hostiles.wardens[i].alive && hostiles.wardens[i].pos && hostiles.wardens[i].pos.distanceToSquared(pp) <= r2) foesNear++;
    }
    if (S.dest && S.stageHost && S.stageHost.foes) {
      const sf = S.stageHost.foes;
      for (let i = 0; i < sf.length; i++) if (sf[i].alive && !sf[i].notFoe && sf[i].pos && sf[i].pos.distanceToSquared(pp) <= r2) foesNear++;   // [2026-12-27] notFoe：花火玉（STARMINE）は敵に数えない
    }
    if (rescue && rescue.foes) {
      const rf = rescue.foes;
      for (let i = 0; i < rf.length; i++) if (rf[i].alive && rf[i].pos && rf[i].pos.distanceToSquared(pp) <= r2) foesNear++;
    }
    _wsCtx.inDest = !!S.dest;
    _wsCtx.foesNear = foesNear;
    wingShots.update(dt, _wsCtx);
  }
  const _haruOnly = [wing[0]], _rinFoes = [], _rinDir = V(0, 0, 0); // [G8]
  function rinBlocked(a, b) { // [G8] 行き先（イカロスの街など）の建物箱で射線が遮られるか判定
    if (!S.dest || !world.boxes.length) return false; // [G8]
    _rinDir.copy(b).sub(a); const L = _rinDir.length(); if (L < 1) return false; // [G8]
    _rinDir.multiplyScalar(1 / L); // [G8]
    for (let i = 0; i < world.boxes.length; i++) { if (rayAABB(a, _rinDir, L, world.boxes[i].b) < L) return true; } // [G8]
    return false; // [G8]
  } // [G8]
  const rinSnipe = (t, kill) => rinSniper.shoot(wing[1], player, t, kill || ((x) => { tgtAll.kill(x); mlog('L3 SNIPE', 'g'); }));   // [G8 作業側] イベントからの狙撃（G13 の ctx.rinSnipe に渡す）
  function collectRinFoes() { // [G8] 毎フレーム配列を再利用し、割り当てゼロでリンの狙撃候補を集める
    _rinFoes.length = 0; // [G8]
    if (S.range || inM1()) return _rinFoes; // [G8]
    if (S.dest) { // [G8]
      if (hostiles.active && hostiles._lights !== false) for (let i = 0; i < hostiles.swarm.length; i++) _rinFoes.push(hostiles.swarm[i]); // [G8] 赤い灯が消えて眠っている群れ（EMBER LINE の襲撃前）は撃たない
      if (S.stageHost) { const rf = S.stageHost.rinFoes; for (let i = 0; i < rf.length; i++) _rinFoes.push(rf[i]); } // [STAGE G14]
    } else { // [G8]
      if (fleetOn()) { for (let i = 0; i < fleet.squads.length; i++) { const us = fleet.squads[i].units; for (let j = 0; j < us.length; j++) _rinFoes.push(us[j]); } } // [G8]
      if (drones.active) { for (let i = 0; i < drones.list.length; i++) _rinFoes.push(drones.list[i]); } // [G8]
      if (hostiles.active) { for (let i = 0; i < hostiles.swarm.length; i++) _rinFoes.push(hostiles.swarm[i]); } // [G8]
    } // [G8]
    return _rinFoes; // [G8]
  } // [G8]
  // [2026-12-13] 敵艦を極太レーザーで壊し切った（箱が4割を切った）：大きな爆発を艦首から艦尾へ並べる。その艦からは発艦しなくなる
  fleet.onSunk = (i, port) => {
    mlog(`ENEMY SHIP ${i + 1} DOWN`, 'g'); audio.explosion(1.5); shake.add(0.5); input.rumble(0.8, 0.8, 500); feel.blast(port, 30 / 20); // [CINE G22]
    for (let k = 0; k < 6; k++) setTimeout(() => { const ep = port.clone().add(V((Math.random() - 0.5) * 80, (Math.random() - 0.5) * 60, 30 + k * 60)), es = 40 + Math.random() * 30; explosions.spawn(ep, es); feel.blast(ep, es / 20); }, k * 180); // [CINE G22]
  };
  // [2026-12-12] 敵弾が近くをかすめたら通過音（左右は機体から見た向き）
  const _fbV = V(0, 0, 0), _fbQ = new THREE.Quaternion();
  const _scrDir = V(0, 0, -1), _scrQ = new THREE.Quaternion();   // [2026-12-13] 全周スクリーンの乱れ：当たった向き（機体基準）
  const _thrD = V(0, 0, 0), _thrQ = new THREE.Quaternion();   // [2026-12-13] 狙われている向き   // 敵弾の通過音の左右（名前の重なりを避ける）
  fleet.bolts.onPass = (p, k) => { const x = _fbV.copy(p).sub(player.pos).applyQuaternion(_fbQ.copy(player.quat).invert()).x; audio.flyby(clamp(x / 40, -1, 1), k); ace.pass(k); shake.add(0.1 * k); wingSay('enemy_pass', 1, 0.5); };
  const fleetOn = () => fleet.active && !S.dest && !inM1();
  // [2026-12-13] 攻撃できる相手を増やした（hostiles.js）：群れと番機はロックできる。浮遊物（コンテナ・燃料タンク）はロックできないが壊れる
  const hostiles = new Hostiles(scene); hostiles.explosions = explosions; hostiles.audio = audio;
  let rescue = null;   // [RESCUE G10] tgtAll より前に置く（宣言前の参照を避ける）
  const tgtAll = { get list() { return targets.list.concat(tutTargets.list, drones.list, fleet.list, hostiles.list, rescue ? rescue.foes : [], S.stageHost ? S.stageHost.foes : STAGE_EMPTY); }, kill: (t) => (t.tut ? tutTargets.kill(t) : t.stage ? (S.stageHost && S.stageHost.kill(t)) : t.rescue && rescue ? rescue.kill(t) : t.enemy ? fleet.kill(t) : t.drone ? drones.kill(t) : (t.swarm || t.warden) ? hostiles.kill(t) : targets.kill(t)) }; // [STAGE G14] // [G41]
  const weapons = new Weapons({ scene, particles, explosions, shake, input, targets: tgtAll, obstacle: (o, d, L) => rayObstacle(o, d, L),
    log: (t, k) => mlog(t, k),
    onKill: (t) => { flog.event({ type: 'kill', kind: flogKind(t) }); ace.kill(t, camera, camera.position); S.score.pts += 50; $('tgtCount').textContent = weapons.kills; audio.explosion(0.5); mlog(t && t.swarm ? 'SWARM DOWN' : t && t.warden ? 'WARDEN DOWN' : t && t.enemy ? 'ENEMY DOWN' : t && t.drone ? 'DRONE DOWN' : 'TARGET DOWN', 'g'); director.notify('kill', { type: 'drone' }); wingSay('player_kill', 1, 0.6); feel.kill(t); }, // [CINE G22]
    onLaser: (k) => { S.glitch = Math.max(S.glitch || 0, 0.35 + 0.3 * k); },
    // MS形態のレーザーは右手の銃の先から出す（[Claude追記] 2026-12-09）
    msMuzzle: (out) => { const mz = playerModel.userData.J && playerModel.userData.J.muzzle; if (!mz) return false; mz.getWorldPosition(out); return true; },
    // 一撃必殺：射線上の物を壊す／母艦・僚機ならゲームオーバー（[Claude追記] 2026-12-09）
    destroy: (P, D, L) => laserDestroy(P, D, L), audio,
    // 発射シークエンスの台詞（[Claude追記] 2026-12-09 夜。ai_voice/laser_lines.json）
    onChargeStart: () => seqStart(), onReady: () => seqPlay(seqLine('ready'), false, true),
    onAbort: () => seqPlay(seqLine('abort'), true, true), onFire: () => { seqPlay(seqLine('fire'), true, true); feel.bigFire(); }, // [CINE G22]
    onFireEnd: () => { seqPlay(seqLine('after'), true, false); if (Math.random() < 0.7) S.afterT = S.time + 2.8; } });
  // [2026-12-12] 自機の追加武器（拡散ニードル・追尾光弾・光刃）。撃墜は weapons と同じ流れ（得点・爆発・記録）
  // [2026-12-19] 細いレーザーで1本に2体以上：音とブーストのゲージ（すれすれと同じ溜まり方）。拡散で当てた敵はミサイルの自動ロック候補（NEEDLE_V2.tag 秒）
  if (!WEAPONS_OLD) {
    weapons.ndTagSec = NEEDLE_V2.tag;
    weapons.onLine = (n) => { if (player.nitroGauge != null) player.nitroGauge = Math.min(1, player.nitroGauge + LASER_V2.lineGain * (n - 1)); audio.graze?.(n + 1, n >= 3, 0); };
  }
  const lift = new LaunchLift({ scene, x: CARRIER.catX[0], z: CARRIER.catStartZ, deckY: CARRIER.deckY, posY: DECK_POS_Y, phone: !!PHONE_TUNE, canvas: renderer.domElement });   // [2026-12-19] 発艦イベントの昇降路と全周の画面
  const arms = new PlayerArms({ scene, targets: tgtAll, weapons, audio, shake, input, muzzle: (out) => { const mz = playerModel.userData.J && playerModel.userData.J.muzzle; if (!mz) return false; mz.getWorldPosition(out); return true; } });
  const propMux = makePropMux(hostiles.props);   // [EMBER 骨組み] 浮遊物の当たり判定に、修復ドローン・リングを足せるように
  const stageHostProps = { get list() { return (S.stageHost && S.stageHost.props && S.stageHost.props.list) || STAGE_EMPTY; }, hit(p, dmg, at) { return S.stageHost && S.stageHost.props && S.stageHost.props.hit(p, dmg, at); } }; propMux.add(stageHostProps); // [STAGE G14]
  weapons.props = arms.props = propMux; hostiles.onBlast = (p, R, dmg) => { arms.blast(p, R, dmg); feel.blast(p, R / 20); }; // [CINE G22] // [2026-12-13] 浮遊物の当たり判定と、燃料タンクの誘爆
  // [2026-12-13] バイザー表示：自分の状態（速度・推力・ブースト・耐久・武装・警告など）を #visor にまとめる。照準・印・ロック枠は #hud の直下（スクリーン側）
  const visorEl = document.createElement('div'); visorEl.id = 'visor'; $('hud').appendChild(visorEl);
  for (const id of ['leftCol', 'rightCol', 'modes', 'status', 'score', 'nearmiss', 'xform', 'warn', 'prompt', 'skiphint', 'wpn', 'wsetFlash', 'acefx']) { const e = $(id); if (e) visorEl.appendChild(e); }
  const graze = new GrazeCombo(visorEl, { phone: !!PHONE_TUNE });   // [2026-12-16] すれすれ通過のコンボ表示（graze.js）
  const reticleEl = $('reticle'), stickEl = $('stick');
  // [2026-12-19] 照準の下に、照準の先の敵までの距離（細いレーザーは遠いほど強い）
  const retDist = document.createElement('div'); retDist.id = 'retDist'; if (reticleEl && !WEAPONS_OLD) reticleEl.appendChild(retDist); let _rdF = 0;
  ace.markRoot = $('hud');
  fleet.threats = arms.nd;   // [2026-12-12] 敵の回避：追尾しない拡散ニードルだけを見る（ミサイル・光弾は当たりやすいまま）
  const edgeArrows = new EdgeArrows();
  const cityArrows = new EdgeArrows({ marks: 24 });
  const m1Arrows = new EdgeArrows();   // [2026-12-15] 初回任務の案内：砲台（倒したあとは母艦）が画面の外なら、画面のふちに矢印
  const _m1G = [{ pos: null, alive: true }];   // [2026-12-15] EMBER の街の敵ドローン：画面外は矢印、画面内は赤い四角
  const _emberGT = new THREE.Vector3();   // [緑の光 2026-12-15]
  // UI表示: 最小(既定)／フル。F2か一時停止中のボタンで切替
  let uiMin = true, hintT = 0;
  try { uiMin = localStorage.getItem('roman.uiMin') !== '0'; } catch (e) { /* */ }
  const applyUi = () => {
    $('hud').classList.toggle('min', uiMin);
    if (typeof cockpit !== 'undefined' && cockpit && cockpit.hud360) cockpit.hud360.setMinimal(uiMin);
    const b = $('uiBtn'); if (b) b.textContent = uiMin ? 'UI：最小' : 'UI：フル';
    try { localStorage.setItem('roman.uiMin', uiMin ? '1' : '0'); } catch (e) { /* */ }
  };
  const toggleUi = () => { uiMin = !uiMin; applyUi(); };
  // スマホ（タッチ端末、または ?touch）: 画面タッチ操作を有効にする
  const isTouch = IS_PHONE || /[?&]touch\b/.test(location.search);   // [2026-12-14] Galaxy など Android でも出す（判定は quality.js の IS_PHONE）
  const doPause = () => { if (S.title) return; S.paused = !S.paused; $('pause').classList.toggle('hidden', !S.paused); if (S.range && tune) tune.show(S.paused); };
  const touch = isTouch ? new TouchControls({ onPause: doPause }) : null;
  if (touch) input.touch = touch;
  renderer.info.autoReset = false;

  // ---------------------------------------------------------------- post
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(innerWidth, innerHeight);
  const bgPass = new RenderPass(space.scene, space.camera);
  const mainPass = new RenderPass(scene, camera); mainPass.clear = false; mainPass.clearDepth = true;
  const cockPass = new RenderPass(cockpit.scene, cockpit.camera); cockPass.clear = false; cockPass.clearDepth = true;
  // [2026-12-13] 自前の描き方を持つ行き先（イカロスの舞台）：宇宙の背景のあとに舞台を描き、その深度のまま本編（僚機・帰りの輪）を重ねる
  class StagePass extends Pass { constructor() { super(); this.needsSwap = false; this.enabled = false; this.stage = null; }
    render(r, writeBuffer, readBuffer) { if (this.stage) this.stage.render(r, this.renderToScreen ? null : readBuffer); } }
  const stagePass = new StagePass();
  class SpaceLookPass extends Pass { constructor() { super(); this.needsSwap = false; this.enabled = false; this.look = null; } // [STAGE G18]
    render(r, writeBuffer, readBuffer) { if (this.look) this.look.render(r, this.renderToScreen ? null : readBuffer); } } // [STAGE G18]
  const spaceLookPass = new SpaceLookPass(); // [STAGE G18]
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.42, 0.4, 1.3);
  // [2026-12-13] スマホ：光のにじみ（ブルーム）を半分の解像度で作る（にじみはぼかしなので見た目はほぼ同じ、重さは約4分の1）
  if (PHONE_TUNE) { const ss = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => ss(Math.max(2, Math.round(w / 2)), Math.max(2, Math.round(h / 2))); }
  const finalPass = new ShaderPass(FinalShader);
  { // 画面の実写素材（指示書22）。3枚そろって読めたときだけ切り替える
    const o = {}, tryO = () => { if (o.w && o.s && o.g) { const u = finalPass.uniforms; u.tWarn.value = o.w; u.tStatic.value = o.s; u.tGrain.value = o.g; u.useOv.value = 1; } };
    const lo = (f, k, rep) => new THREE.TextureLoader().load(`textures/${f}.webp`, (tx) => { tx.colorSpace = THREE.NoColorSpace; if (rep) tx.wrapS = tx.wrapT = THREE.RepeatWrapping; o[k] = tx; tryO(); });
    lo('tex_screen_warning', 'w', false); lo('tex_screen_static', 's', true); lo('tex_screen_grain', 'g', true);
  }
  // guard: a single NaN/Inf pixel would black out the whole frame through the bloom chain
  const scrubPass = new ShaderPass({ uniforms: { tDiffuse: { value: null } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c=texture2D(tDiffuse,vUv);
      if(any(isnan(c))||any(isinf(c))) c=vec4(0.0,0.0,0.0,1.0); gl_FragColor=vec4(min(c.rgb,vec3(80.0)),1.0); }` });
  composer.addPass(bgPass); composer.addPass(spaceLookPass); composer.addPass(stagePass); composer.addPass(mainPass); composer.addPass(cockPass); composer.addPass(scrubPass); // [STAGE G18]
  composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(finalPass);

  // [2026-12-17] 撮影ツールの書き出しの大きさ。resize() は S より先に呼ばれるので、ここで持つ（S.shootSize は下で S につなぐ）
  let shootSize = null;
  function resize() {
    const innerWidth = shootSize ? shootSize.w : window.innerWidth, innerHeight = shootSize ? shootSize.h : window.innerHeight;   // [2026-12-16] 撮影ツールの書き出し中は決まった大きさ（1920×1080 など）で描く
    renderer.setSize(innerWidth, innerHeight, false);
    composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    cockpit.camera.aspect = camera.aspect; cockpit.camera.updateProjectionMatrix();
    if (cockpit.hud360) cockpit.hud360.fit(camera.aspect);   // [2026-12-16] 操縦席の左右の表示を画面の縦横比に合わせて収める（monitor.js）
    finalPass.uniforms.aspect.value = camera.aspect;
    { const pr = renderer.getPixelRatio(); finalPass.uniforms.texel.value.set(1 / Math.max(1, innerWidth * pr), 1 / Math.max(1, innerHeight * pr)); }
    space.setPixelRatio(renderer.getPixelRatio());
    particles.mat.uniforms.scale.value = innerHeight * renderer.getPixelRatio() * 0.9;
  }
  addEventListener('resize', resize); resize();
  const quality = new Quality(qLevel, { renderer, composer, bloom, sun, resize });
  quality.apply();
  // [2026-12-13] 軽い画質（低・最軽量）の見やすさ：画面の輪郭と明るさ、敵の目印、太いHUD。HUDの太さはスマホでも入れる（画面が小さいので）
  const applyVis = (lv) => {
    const on = !!LOWVIS[lv]; finalPass.uniforms.vis.value = on ? 1 : 0; ENEMY_MARK.on = on;
    MON.bold = on || IS_PHONE; document.body.classList.toggle('lowvis', on || IS_PHONE);
  };
  quality.onChange(applyVis); applyVis(quality.level);

  // ---------------------------------------------------------------- game state
  const S = {
    mode: 'title', t: 0, view: 'cockpit', paused: false, hadLock: false,
    score: { cc: 0, chain: 0, lastT: -99, pts: 0 }, near: new Map(), land: null, impactT: 0, dmg: 0,
    flightT: 0, kickAvail: false, prox: 9999, perf: { fps: 60, ms: 16, calls: 0, tris: 0 }, thr: [0, 0, 0, 0, 0, 0, 0, 0], chatT: 40, offerT: 0, hulkSaid: new Set(), wingSched: [], launchDist: 0, fov: 72, time: 0,
    title: true, prevInp: { p: 0, y: 0, r: 0 }, glitch: 0, range: false, rangeLast: new THREE.Vector3(), pPrev: new THREE.Vector3(),
    dest: null, warping: false,   // [2026-12-11] ワープの行き先にいる間（warp.js の行き先の情報）／暗転中
    stageHost: null, // [STAGE G14]
    surfN: null, // [STAGE G18]
  };
  Object.defineProperty(S, 'shootSize', { get: () => shootSize, set: (v) => { shootSize = v; }, enumerable: true });   // [2026-12-17] 撮影ツール（shoot_game.js）がここに書く
  const chase = { q: new THREE.Quaternion(), pos: V(0, 0, 0) };
  const _lkQ = new THREE.Quaternion(), _lkE = new THREE.Euler();   // [2026-12-15] 右スティックの見回し
  const fadeEl = $('fade');
  const fade = (on) => { fadeEl.style.opacity = on ? 1 : 0; };

  function setupLaunch() {
    if (flog.state === 'recording') flogEnd('abort');   // [2026-12-15] 出撃記録：飛行中にやり直し・各話選択へ
    tlog.note('launch', '出撃準備');   // [2026-12-15] 不具合の控え
    bgm.set('launch');   // [2026-12-13] 甲板に戻るたび（帰艦・やり直しも）出撃準備の曲へ。音がまだ許可されていなければ何もしない
    if (S.stageHost) { S.stageHost.dispose(); S.stageHost = null; } // [STAGE G14]
    S.surfN = null; // [STAGE G18]
    if (S.dest) { if (S.dest.fog) { scene.fog = S.fogPrev || null; S.fogPrev = null; } world.setDest(null); S.dest = null; field.meshes.forEach(m => (m.visible = true)); showDestUi(); }
    graze.reset();   // [2026-12-16] コンボ表示も消す
    S.destFoes = null;   // [2026-12-16] 行き先に入る前の敵の状態の控えも捨てる（下で出撃し直しの状態にする）   // [2026-12-13] 霧も戻す   // [2026-12-11] 行き先から出撃し直すときは、本編へ戻す
    radioEp.newMission();   // [2026-12-11] 追加無線：ここから次の出撃準備までを1任務と数える
    // [2026-12-16] 本人「いきなり射出の位置にワープするけど、違和感すごいから移動するシーンを足して」：
    // 出撃準備（prep）の最初に、甲板の待機場所（帰艦のあとは止まった所）からカタパルトまで歩く（js/taxi.js）。
    // 位置はここではカタパルトのまま（タイトル画面の甲板の絵はこのまま）。歩き出しは prep の最初のフレームで決める
    const fromLand = S.taxiFromNext || null; S.taxiFromNext = null;
    S.taxi = S.range ? null : 'pending'; S.taxiFrom = fromLand; S.taxiHold = false; S.keepBoot = !!fromLand;
    // [2026-12-19] NO ORDERS のはじめ（帰艦のあとではない）：甲板を歩く代わりに、甲板の下の昇降路から上がる（?launch=old で今までの甲板歩き）
    if (S.lift) { S.lift.end(); S.lift = null; }
    // [2026-12-20] 本人「スピアポイントとフリーフライトくらいは」「電源オンからの昇降ね」「入れて」→ SPEARPOINT（m1）のはじめも昇降路から（任務説明は暗闇の中から流れ、終わるか Enter で飛ばすまで発進しない）
    if (!fromLand && !S.range && !LAUNCH_OLD && (curStart() === 'free' || curStart() === 'm1')) { S.taxi = null; S.lift = 'pending'; }
    const landAt = fromLand ? player.pos.clone() : null, landQ = fromLand ? player.quat.clone() : null;
    player.reset();
    if (fromLand) { player.pos.copy(landAt); player.quat.copy(landQ); }   // 帰艦のあと：止まった所・向きのまま
    else { player.pos.set(CARRIER.catX[0], DECK_POS_Y, CARRIER.catStartZ); player.quat.identity(); }
    const wDock = [[CARRIER.catX[1], CARRIER.catStartZ], [CARRIER.catX[1], CARRIER.catStartZ + 55]];
    wing.forEach((w, i) => { if (!(fromLand && (w.state === 'park' || w.state === 'docked'))) w.dock(wDock[i][0], wDock[i][1], DECK_POS_Y); });   // 帰艦のあと：自分で待機位置へ降りている僚機はそのまま
    if (!fromLand) cockpit.setBoot(0); S.glitch = 0; S.scrHit = 0; S.scrDmg = 0;   // 帰艦のあとは計器をつけたまま
    carrier.shuttle.position.z = CARRIER.catStartZ;
    S.mode = 'prep'; S.t = 0; S.land = null; S.near.clear(); S.wingSched = []; S.flightT = 0;
    pTrails.forEach(t => t.reset());
    if (!fromLand) radio.clear();   // [2026-12-16] 帰艦のあとは「着艦」の無線を切らない
    placeTargets(); weapons.reset(); arms.reset(); weapons.unlimited = !!S.range || !AMMO.limit;   // [2026-12-13] AMMO.limit=false で常に無制限。[2026-12-10] 出撃＝補給。テスト場は弾数無制限
    drones.setActive(!S.range); drones.reset();
    if (!S.range && !hostiles.placed) hostiles.place(gapAt);   // [2026-12-13] 置き場所は世界ができてから1回だけ決める
    hostiles.setActive(!S.range); hostiles.reset();
    fleet.setActive(!S.range); fleet.reset(); wingGuns.clear(); rinSniper.clear(); edgeArrows.hide(); cityArrows.hide(); m1Arrows.hide();   // [G8] 敵艦隊・僚機武器を初期化
    cine.stop(); // [CINE G21]
    feel.reset(); // [CINE G22]
    spaceShots.resetSortie(); // [CINE G23]
    epFrame.cancel(); epGoing = false; // [CINE G24]
    wingShots.resetEpisode(); // [CINE G25]
    cockpit.headPos.set(0, 0, 0); cockpit.headVel.set(0, 0, 0); headLook.reset();
    // レーザーで壊した大きな残骸を戻す（[Claude追記] 2026-12-09）
    for (const it of field.items) if (it.kind === 'hulk' && it.dead) { it.dead = false; it.r = it.baseR; }
    if (!S.range) { field.hulks.forEach(h => (h.group.visible = true)); wing.forEach(w => (w.model.visible = true)); }
    collapse.clear(); world.restoreAll(); world.group.visible = !S.range;   // レーザーで壊した構造物を戻す
    for (const v of warp.dests.values()) if (v.stage && v.stage.restore) { v.stage.restore(); v._bk = null; }   // [2026-12-13] イカロスの街も戻す
    if (inM1()) { drones.setActive(false); fleet.setActive(false); hostiles.setActive(false); mission.begin(); }   // [2026-12-11] 初回任務：甲板から始め直す（敵ドローンは出さない）
    // [2026-12-13] EMBER LINE：甲板から降下の航路を出す。話と敵の配置はこれからなので、今は敵を出さない。街はここで読み込み始める
    if (descent) {
      if (curStart() === 'descent' && !S.range) { descent.begin(pathFree); descent.prewarm(renderer, camera, scene); if (S.dscInfo) warmStage(S.dscInfo); drones.setActive(false); hostiles.setActive(false); fleet.setActive(false); dscPreload(); if (ember) ember.begin(); }   // [EMBER 骨組み] [2026-12-14] prewarm：リング1でのフリーズ対策
      else { descent.stop(); descent.disarm(); if (ember) ember.stop(); }
    }
    if (rescue) rescue.reset();   // [RESCUE G10]
  }
  /** ワープ：箱庭の名所の手前から、僚機を連れて飛行中の状態で始める [2026-12-09] */
  function warpTo(name) {
    const part = world.parts.find(p => p.name === name); if (!part) return;
    setupLaunch();
    S.mode = 'flight'; S.t = 0; S.flightT = 0; cockpit.setBoot(1.1);
    flog.start({ episodeId: S.episode });   // [2026-12-15] 出撃記録
    player.pos.copy(part.spawn); player.quat.setFromAxisAngle(V(0, 1, 0), part.yaw); player.throttle = 0.65;
    player.vel.set(0, 0, -250).applyQuaternion(player.quat); player.prevVel.copy(player.vel); S.pPrev.copy(player.pos);
    for (const w of wing) { w.state = 'formation'; w.pos.copy(w.slot).applyQuaternion(player.quat).add(player.pos); w.vel.copy(player.vel); w.quat.copy(player.quat); w.trails.forEach(t => t.reset()); }
    world.update(player.pos, true);
    targets.place(part.spawn, V(0, 0, -1).applyQuaternion(player.quat), gapAt, 16, 5, losFree);
    S.wingSched = [[2.5, () => radio.say('formation', 2, true)]];
    mlog(`WARP > ${part.label}`, 'i');
  }

  // ---------------------------------------------------------------- [2026-12-11] ワープの輪と行き先（warp.js）
  // 自機だけが行き先へ移る。僚機は輪の手前で待ち（state 'hold'：動かない）、戻ったら隊形へ戻ってくる。敵ドローン・ミサイルは本編に残る
  const _wq = new THREE.Quaternion();
  function placePlayer(pos, yaw, speed) {
    player.pos.copy(pos); player.quat.setFromAxisAngle(V(0, 1, 0), yaw); player.angVel.set(0, 0, 0);
    player.vel.set(0, 0, -speed).applyQuaternion(player.quat); player.prevVel.copy(player.vel); S.pPrev.copy(player.pos);
    pTrails.forEach(t => t.reset()); S.near.clear(); S.stick = null; S.gv = 0;
  }
  const destOpts = () => ({ lite: quality.level === 'low' || quality.level === 'min', renderer, pc: !IS_PHONE && quality.level === 'high', phone: PHONE_TUNE });
  async function enterDest(gate, dir) {
    if (S.warping || S.dest) return; S.warping = true;
    fade(true); audio.whoosh(0, 1); shake.add(0.3);   // [2026-12-13] ワープの案内（ログ・画面の案内文）は出さない
    let info;
    try { [info] = await Promise.all([warp.ensure(gate.d.id, destOpts()), new Promise(r => setTimeout(r, 450))]); }
    catch (e) { console.error('warp', e); mlog('WARP FAILED', 'w'); fade(false); S.warping = false; return; }
    destSwitch(gate, info, dir, () => placePlayer(info.spawn, info.yaw, 160));
    S.warping = false; fade(false);
  }
  /** [2026-12-13] 行き先の中へ切り替える（暗転の中から／EMBER LINE は突入の炎の中から）。place()：自機を置く */
  function destSwitch(gate, info, dir, place) {
    rinSniper.clear(); // [G8]
    cine.stop(); // [CINE G21]
    feel.reset(); // [CINE G22]
    spaceShots.resetSortie(); // [CINE G23]
    epFrame.cancel(); epGoing = false; // [CINE G24]
    wingShots.resetEpisode(); // [CINE G25]
    weapons.clearFlying(); arms.clearFlying();
    if (rescue) rescue.reset();   // [RESCUE G10]
    if (!info.wingFollow) for (const w of wing) if (w.state === 'formation' || w.state === 'launching') { w.state = 'hold'; w.vel.set(0, 0, 0); }
    world.setDest(gate.d.id);
    S.dest = Object.assign(info, { gate, dir: dir || -1, _bk: null });
    // 本編は120km先でカメラの遠景40kmより外。常時描画のデブリも送らない。
    field.meshes.forEach(m => (m.visible = false));
    place();
    // [2026-12-13] 僚機も一緒に来る行き先（イカロスの街）：隊形の位置へ並べる。霧もその行き先の間だけ
    if (info.wingFollow) wingAlong();
    if (info.fog) { S.fogPrev = scene.fog; scene.fog = new THREE.Fog(info.fog.color, info.fog.near, info.fog.far); }
    world.update(player.pos, true);
    if (!S.destFoes) S.destFoes = { drones: !!drones.active, hostiles: !!hostiles.active };   // [2026-12-16] 本人「PCでも止めてください」：入る前の状態を覚えて、戻ったときにそのまま戻す
    drones.setActive(false); hostiles.setActive(false);   // [2026-12-13] 行き先（120km先）では本編の敵を動かさない・描かない（もともと見えない距離）。[2026-12-16] スマホだけ→PCでも（艦隊は fleetOn() が行き先では止めている）
    if (S.stageHost) { S.stageHost.dispose(); S.stageHost = null; } // [STAGE G14]
    if (info.game) { S.stageHost = new StageHost({ THREE, scene, camera, renderer, space, player, wing, world, weapons, radio, audio, explosions, shake, hitPlayer, mlog, devMode, pause: (on) => { S.paused = !!on; }, rinSnipe, pc: !IS_PHONE && quality.level === 'high', phone: PHONE_TUNE, S }, info); S.stageHost.start(); } // [STAGE G18]
    showDestUi();
  }
  // ---------------------------------------------------------------- [2026-12-13] EMBER LINE（descent.js）：宇宙から街の空へ
  /** 街（イカロス）を発進準備の間に読み込んでおく（降下中に読み込みで止まらないように） */
  function dscPreload() {
    if (S.dscInfo || S.dscLoading) return; S.dscLoading = true; S.dscFail = false;
    warp.ensure('icarus', destOpts()).then(i => { S.dscInfo = i; if (descent && descent.active) warmStage(i); })   // 降下の航路が出た後（炎の光が数に入った後）に作る。先に読めたときは下の begin の所で作る
      .catch(e => { console.error('descent preload', e); S.dscFail = true; mlog('街の空の読み込みに失敗', 'w'); })
      .finally(() => { S.dscLoading = false; });
  }
  /** [2026-12-15] 街の舞台の材質（シェーダー）を、甲板にいる間に前もって作る。
   *  作っていないと、雲海の上へ出た瞬間に約30個まとめて作り、そこで画面が引っかかる。
   *  舞台は画面効果の途中の絵（readBuffer）へ描くので、同じ描き先にしてから作る（描き先で材質の作りが変わるため） */
  /*  本編の場面（自機・僚機など）も同じ：降下の演出カメラが外から自機・僚機を映した瞬間（炎の始まり、約17個）と、
   *  街へ移って霧がかかった瞬間（霧ありの作り直し、約9個）に作っていた。霧なし・霧ありの両方を作っておく。
   *  街へ移ると街の光（太陽・空の光）も数に入り材質が変わるので、その状態でも作る。
   *  compile は隠れている物の材質も作る。見えるかどうかを変えると、隠れている光まで数えて別の材質になるので触らない */
  function warmStage(info) {
    const st = info && info.stage; if (!st || !st.W || !st.W.scene || st._warm) return; st._warm = true;
    const comp = (sc, cam) => { const pr = renderer.compileAsync ? renderer.compileAsync(sc, cam) : renderer.compile(sc, cam); if (pr && pr.catch) pr.catch(e => console.warn('warm', e)); };
    const prev = renderer.getRenderTarget(), fog0 = scene.fog, dest0 = world.destOn || null, gate = warp.gates.find(g => g.d.id === 'icarus');
    try {
      renderer.setRenderTarget(composer.readBuffer);
      comp(st.W.scene, st.cam);
      comp(scene, camera);
      // 街の中の状態（街の光＝太陽と空の光が数に入る・霧あり）でも作る。終わったら元へ戻す
      world.setDest(gate ? gate.d.id : 'icarus');
      if (info.fog) scene.fog = new THREE.Fog(info.fog.color, info.fog.near, info.fog.far);
      comp(scene, camera);
    } catch (e) { console.warn('stage warm', e); }
    finally { scene.fog = fog0; world.setDest(dest0); renderer.setRenderTarget(prev); }
  }
  /** 航路を決めるとき：a→b の間に構造物（遠くの区画も）・母艦・デブリが無いか */
  const _pa = V(0, 0, 0), _pbb = [0, 0, 0, 0, 0, 0];
  function pathFree(a, b) {
    _pa.copy(b).sub(a); const L = _pa.length(); if (L < 1) return true; _pa.divideScalar(L);
    const m = 150;
    for (const p of world.parts) {
      if (p.dest || p.mission || !p.bb) continue;
      for (let i = 0; i < 3; i++) { _pbb[i] = p.bb[i] - m; _pbb[i + 3] = p.bb[i + 3] + m; }
      if (rayAABB(a, _pa, L, _pbb) > L) continue;
      for (const bx of p.own.boxes) { for (let i = 0; i < 3; i++) { _pbb[i] = bx.b[i] - m; _pbb[i + 3] = bx.b[i + 3] + m; } if (rayAABB(a, _pa, L, _pbb) <= L) return false; }
    }
    return rayObstacle(a, _pa, L) >= L;
  }
  const _dqA = new THREE.Quaternion(), _df = V(0, 0, 0);
  /** 突入の炎が一番明るいときに、イカロスの街の上空へ移す。上下の向き・傾き・速さはそのまま（進む向きだけ街の方 −Z へそろえる。白い炎の中で回す） */
  function descentArrive() {
    const gate = warp.gates.find(g => g.d.id === 'icarus'), info = S.dscInfo;
    if (!gate || !info || S.dest) return false;
    _df.set(0, 0, -1).applyQuaternion(player.quat);
    _dqA.setFromAxisAngle(V(0, 1, 0), -Math.atan2(-_df.x, -_df.z));
    destSwitch(gate, info, -1, () => {
      if (descent && descent.onArrive) {   // [EMBER G7] 雲海の上空からダイブ→街のお披露目へ
        descent.onArrive(info, player, wing);
        S.pPrev.copy(player.pos);
        pTrails.forEach(t => t.reset()); S.near.clear(); S.stick = null; S.gv = 0;
      } else {
        player.quat.premultiply(_dqA); player.angVel.set(0, 0, 0);
        const sp = player.vel.length();
        if (sp > 1) player.vel.applyQuaternion(_dqA).setLength(clamp(sp, 140, DSC.arriveSpeed));
        else player.vel.set(0, 0, -160).applyQuaternion(player.quat);
        player.prevVel.copy(player.vel);
        player.pos.set(...DSC.arrive).add(info.base); S.pPrev.copy(player.pos);
        pTrails.forEach(t => t.reset()); S.near.clear(); S.stick = null; S.gv = 0;
      }
    });
    if (ember) ember.arrived(info);   // [EMBER 骨組み]
    shake.add(0.5); audio.impact(0.6); input.rumble(0.9, 0.9, 600);
    return true;
  }
  const _pf = V(0, 0, 0), _pp = V(0, 0, 0), _pv = V(0, 0, 0), PLASMA = new THREE.Color(4.2, 1.7, 0.5);
  /** 突入中：揺れ・轟音・機首の前の炎（スマホは粒を少なく） */
  function dscBurnFx(dt, k) {
    if (shake.trauma < 0.55 * k) shake.add(dt * 3);
    S.dscSnd = (S.dscSnd || 0) - dt;
    if (S.dscSnd <= 0) { S.dscSnd = 0.28; input.rumble(0.25 + 0.5 * k, 0.4 + 0.5 * k, 300); }   // [2026-12-14 試遊] 突入中の「シュッ」という繰り返しの効果音をカット（揺れ・振動は残す）
    _pf.set(0, 0, -1).applyQuaternion(player.quat);
    const n = Math.round((PHONE_TUNE ? 2 : 5) * k);
    if (n > 0) particles.emit(_pp.copy(player.pos).addScaledVector(_pf, 14), _pv.copy(player.vel).addScaledVector(_pf, -140), 6 + 6 * k, n, PLASMA, 1.1, 0.28);
  }
  function leaveDest() {
    rinSniper.clear(); // [G8]
    cine.stop(); // [CINE G21]
    feel.reset(); // [CINE G22]
    spaceShots.resetSortie(); // [CINE G23]
    epFrame.cancel(); epGoing = false; // [CINE G24]
    wingShots.resetEpisode(); // [CINE G25]
    if (!S.dest || S.warping) return; S.warping = true;
    const g = S.dest.gate, dir = S.dest.dir;
    fade(true); audio.whoosh(0, 1);
    setTimeout(() => {
      const follow = S.dest.wingFollow, hadFog = !!S.dest.fog;
      if (S.stageHost) { S.stageHost.dispose(); S.stageHost = null; } // [STAGE G14]
      S.surfN = null; // [STAGE G18]
      weapons.clearFlying(); arms.clearFlying(); world.setDest(null); S.dest = null;
      if (hadFog) { scene.fog = S.fogPrev || null; S.fogPrev = null; }
      field.meshes.forEach(m => (m.visible = true));
      // くぐった輪の向こう側に、くぐった向きのまま出る
      placePlayer(_v.copy(g.c).add(V(0, 0, 300 * dir)), dir < 0 ? 0 : Math.PI, 160);
      for (const w of wing) if (w.state === 'hold') w.state = 'formation';
      { const was = S.destFoes || { drones: true, hostiles: true }; S.destFoes = null; if (!S.range && !inM1()) { drones.setActive(was.drones); hostiles.setActive(was.hostiles); } }   // [2026-12-16] PCでも：入る前に動いていたものだけ再開
      if (follow) wingAlong();
      world.update(player.pos, true); showDestUi(); S.warping = false; fade(false);
    }, 450);
  }
  /** [2026-12-13] 隊形にいる僚機を、自機の隊形の位置へ移す（一緒にワープする行き先の出入り） */
  function wingAlong() {
    for (const w of wing) if (w.state === 'formation' || w.state === 'launching') {
      w.state = 'formation'; w.pos.copy(w.slot).applyQuaternion(player.quat).add(player.pos); w.vel.copy(player.vel); w.quat.copy(player.quat); w.trails.forEach(t => t.reset());
    }
  }
  /** [2026-12-13] 一緒に来た僚機が建物にめり込まないよう、近くの箱の上へ逃がす（僚機の動きは障害物の街を想定していないため） */
  function wingLift(dt) {
    const B = world.boxes, m = 14;
    for (const w of wing) {
      if (w.state !== 'formation') continue;
      const p = w.pos;
      if (p.y < 1 + m) { p.y += (1 + m - p.y) * Math.min(1, dt * 6); if (w.vel.y < 0) w.vel.y = 0; }
      for (let i = 0; i < B.length; i++) {
        const b = B[i].b;
        if (p.x < b[0] - m || p.x > b[3] + m || p.z < b[2] - m || p.z > b[5] + m || p.y < b[1] - m || p.y > b[4] + m) continue;
        const top = b[4] + m; p.y += (top - p.y) * Math.min(1, dt * 6); if (w.vel.y < 0) w.vel.y = 0;
      }
    }
  }
  /** [2026-12-13] 街が自機のまわりに続く行き先（イカロス）：区画が変わったら、まわりの当たり判定を入れ替える */
  function destBoxes(D) {
    const lx = player.pos.x - D.base.x, lz = player.pos.z - D.base.z, key = Math.round(lx / 100) + ',' + Math.round(lz / 100);
    if (key === D._bk) return; D._bk = key;
    const part = D.part, own = part.own, o = D.base;
    for (const bx of own.boxes) world.partOf.delete(bx);
    own.boxes = D.boxesAt(lx, lz).map(b => { b[0] += o.x; b[1] += o.y; b[2] += o.z; b[3] += o.x; b[4] += o.y; b[5] += o.z; return { b, graze: Math.min(b[3] - b[0], b[4] - b[1], b[5] - b[2]) <= 30 }; });
    const bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (const bx of own.boxes) { world.partOf.set(bx, part); for (let i = 0; i < 3; i++) { bb[i] = Math.min(bb[i], bx.b[i]); bb[i + 3] = Math.max(bb[i + 3], bx.b[i + 3]); } }
    part.bb = bb; world.update(player.pos, true);
  }
  /** 行き先の中だけ：弱い重力・地面・空域の端 */
  function destPhysics(dt) {
    const D = S.dest; if (!D) return '';
    if (D.boxesAt) destBoxes(D);
    if (D.wingFollow) wingLift(dt);
    // 機体の姿勢制御（MS の停止・巡航の速度の向きそろえ）に消されないよう、重力で落ちる速さ S.gv は別に持って位置に足す。
    // 上昇しているとき（自分の上向きの速さ 8m/s 以上）は打ち消されていく。落ちる速さの上限は 45m/s
    // [2026-12-13] 極太レーザーの溜め・照射の間は、重力があってもその場に止まる（スラスターで自動で高さを保つ。下へ小さく噴く）
    if (!S.stick && weapons.locked()) {
      S.gv = 0;
      if (D.gravity > 0 && Math.random() < dt * 40) {
        const dn = _thrV.set(0, -1, 0);
        for (const sx of [-1, 1]) particles.emit(_thrP.set(sx * 3.5, -2.5, 1).applyQuaternion(player.quat).add(player.pos), _v2.copy(dn).multiplyScalar(60).add(player.vel), 8, 3, THR_COL, 0.5, 0.35);
      }
      if (!S.hoverSaid) { S.hoverSaid = true; mlog('ATTITUDE HOLD ― 姿勢・高度を自動保持', 'i'); }
    } else if (!S.stick) {
      S.hoverSaid = false;
      // [2026-12-15] 本人「重力下は、自然落下を入れるが、方向キー前後左右で移動している間は、垂直の位置を維持する」「スティック離すと落下」：
      //   アサルトで左スティックを倒している間は高さを保つ（切り返しで真ん中を通るときのため 0.3秒は保つ）。離すと落ちる
      const io = input.out, mv = player.form === 'ms' && Math.max(Math.abs(io.slideX || 0), io.fwd || 0, io.rev || 0) > 0.15;
      S.altHoldT = mv ? 0.3 : Math.max(0, (S.altHoldT || 0) - dt);
      if (player.form === 'ms' && S.altHoldT > 0) { S.gv = 0; }
      else {
      S.gv = Math.max(-45, (S.gv || 0) - D.gravity * dt);
      if (player.vel.y > 8) S.gv *= Math.exp(-2.5 * dt);
      player.pos.y += S.gv * dt;
      }
    } else S.gv = 0;
    if (D.ground && !S.stick) {
      const lx = player.pos.x - D.base.x, lz = player.pos.z - D.base.z, ly = player.pos.y - D.base.y;
      const sh = S.stageHost ? S.stageHost.groundAt(lx, lz, ly) : null, gh = D.ground(lx, lz, ly);
      const h = (sh != null && (gh == null || sh >= gh)) ? sh : gh; // [STAGE G14]
      if (h != null) { const y0 = D.base.y + h + PLAYER_R + 1.5; if (player.pos.y < y0) { player.pos.y = y0; S.gv = 0; if (player.vel.y < 0) player.vel.y = 0; } }
    }
    const d = _v.copy(player.pos).sub(D.base), R = D.radius || DEST_R; // [STAGE G14]
    if (d.length() > R) { player.vel.addScaledVector(d.normalize(), -160 * dt); return 'LEAVING AREA'; }
    return '';
  }
  function showDestUi() {}   // [2026-12-13] 一時停止の「各話選択へ」はどの話でも出す（以前は行き先の中だけ「ワープ元へ戻る」）
  /** ?dest=<id>：スタートからその行き先へ直接入る（戻ると、自由飛行のその行き先の輪の向こう側） */
  function startDest(id) {
    const gate = warp.gates.find(g => g.d.id === id); if (!gate) return false;
    tlog.note('dest', id);   // [2026-12-15] 不具合の控え
    S.mini = !!(epByStart(id) || {}).mini; document.body.classList.toggle('mini', S.mini); if (S.mini) radio.clear();   // [2026-12-27] ミニゲーム：普段の会話と字幕の窓を止め、すれすれ通過のハルとリンの声だけ残す
    setupLaunch();
    S.mode = 'flight'; S.t = 0; S.flightT = 0; cockpit.setBoot(1.1);
    flog.start({ episodeId: S.episode });   // [2026-12-15] 出撃記録
    placePlayer(_v.copy(gate.c).add(V(0, 0, 400)), 0, 160);
    for (const w of wing) { w.state = 'formation'; w.pos.copy(w.slot).applyQuaternion(player.quat).add(player.pos); w.vel.copy(player.vel); w.quat.copy(player.quat); w.trails.forEach(t => t.reset()); }
    world.update(player.pos, true);
    // [2026-12-14] 本人「各ステージ 始める時に一瞬 宇宙から始まるので修正頼む」：暗転は行き先の読み込みが済んでから明ける（呼ぶ側では明けない）
    S.destLoading = true;   // [2026-12-16] 撮影モード：読み込みが済むまでは操作記録を始めない
    enterDest(gate, -1).finally(() => { S.destLoading = false; fade(false); });
    return true;
  }

  function nearMiss(minGap, pan, thresh) {
    if ((ember && ember.autoOn) || (descent && descent.autoOn) || cine.locked) return;   // [2026-12-16] 自動で飛ばされている間は数えない
    flog.event({ type: 'near', gap: minGap });   // [2026-12-15] 出撃記録
    if (shoot) shoot.recorder.note(0, 'graze', +minGap.toFixed(1));   // [2026-12-16] 撮影ツール：見どころ（すれすれ）の印
    const now = S.time;
    S.score.cc++;
    S.score.chain = now - S.score.lastT < GRAZE.window ? S.score.chain + 1 : 1;
    S.score.lastT = now;
    const razor = minGap < GRAZE.razor;
    const gained = Math.round((thresh - minGap) * 12 * S.score.chain * (player.speed / 200)) + (razor ? 200 : 0);
    if (player.nitroGauge != null) player.nitroGauge = Math.min(1, player.nitroGauge + (razor ? FLIGHT.nitroRazorGain : FLIGHT.nitroGrazeGain));   // [2026-12-18] すれすれで避けるとブーストのゲージが溜まる
    S.score.pts += gained;
    // [2026-12-16] コンボ：画面上の大きな数字・残り時間の帯・画面の縁の光と、回数で上がっていく音
    { const up = graze.hit(S.score.chain, gained, razor); audio.obstacleGraze?.(S.score.chain, razor, pan); if (up) audio.obstacleGrazeEnd?.(S.score.chain);
      if (up) grazeSay(['', 'gz_hot', 'gz_wild', 'gz_ace'][graze.tier] || 'gz_ace'); else grazeSay(razor ? 'gz_razor' : 'gz_near', razor ? 0.5 : 0.3); }   // [2026-12-16] 僚機のひと言
    hud.nearMiss(minGap, S.score.chain, razor); mlog(`${razor ? 'RAZOR' : 'GRAZE'} ${minGap.toFixed(1)}m`, 'g');
    audio.whoosh(pan, razor ? 1.2 : 0.8);
    shake.add(razor ? 0.3 : 0.16); ace.kick(razor ? 'near' : 1.2);
    director.notify('near', { d: `${Math.max(1, Math.round(minGap))}メートル` });
    // [2026-12-14 試遊] ニアミスの僚機の無線（字幕つき）は出さない（衝突の警告がうるさいため）
  }

  function hitPlayer(dmg, point, src = 'collision') {
    if (wingShots.shielding) return; // [CINE G25]
    flog.event({ type: 'hit', source: src });   // [2026-12-15] 出撃記録
    // [2026-12-09] 接触しても損傷しない（すれすれを攻める遊びのため）。手応え（音・揺れ・画面）だけ
    mlog('CONTACT', 'w'); dmg = Math.min(dmg, 30); S.hitT = S.time; S.hitN = (S.hitN || 0) + 1; S.hitSrc = src;   // [2026-12-17] 何に当たったかの数（自動操縦の通し試験が数える）
    // [2026-12-16] ぶつかったらすれすれのコンボは途切れる
    if (src === 'collision' && S.time - S.score.lastT < GRAZE.window) { const n = graze.broken(); S.score.chain = 0; S.score.lastT = -99; if (n > 1) { audio.grazeBreak?.(); grazeSay('gz_broken'); } }
    // [2026-12-14 試遊] 建物・岩への接触（collision）は画面を乱さない程度にする（街で何度も当たると前が見えなくなっていた）。敵の攻撃は従来どおり
    const bump = src === 'collision', vk = bump ? 0.25 : 1;
    S.dmg = Math.min(1, S.dmg + dmg / 40 * vk); S.impactT = 0.7; S.glitch = Math.min(1, (S.glitch || 0) + dmg / 25 * vk);
    // [2026-12-13] 全周スクリーン：当たった向きのタイルが乱れ、損傷が積もると一部が映らなくなる（見た目だけ。1分ほどで戻る）
    S.scrHit = Math.max(S.scrHit || 0, bump ? 0.2 : clamp(dmg / 18, 0.35, 1)); if (!bump) S.scrDmg = Math.min(1, (S.scrDmg || 0) + dmg / 70);
    if (point) _scrDir.copy(point).sub(player.pos).applyQuaternion(_scrQ.copy(player.quat).invert()).normalize();
    audio.impact(clamp(dmg / 25, 0.3, 1.2) * 0.45); shake.add(clamp(dmg / 35, 0.25, 0.9)); input.rumble(clamp(dmg / 30, 0.3, 1), 0.5, 220);
    particles.emit(point, _v2.copy(player.vel).multiplyScalar(0.3), 60, 40, new THREE.Color(4, 2.2, 0.8), 0.35, 0.7);
    explosions.sprite('sparks', point, 10 + clamp(dmg, 0, 30) * 0.5, 0.6); explosions.sprite('ripple', point, 30, 0.9, 0.7); // [指示書19] 見た目のみ
    if (point) ace.hit(_thrD.copy(point).sub(camera.position).applyQuaternion(_thrQ.copy(camera.quaternion).invert()), clamp(dmg / 20, 0.4, 1));   // [2026-12-13] 被弾した向きの縁を赤く
    director.notify('hit', { src, dmg }); // 被弾・船体・シールドの報告は機体AI（ディレクター）が話す [2026-12-09]
    if (src === 'enemy_fire') wingSay('player_hit', 1); else if (src === 'drone') wingSay('drone_ram', 2);   // [2026-12-13] 僚機の反応
  }

  function respawnItem(it) {
    const cl = field.clusters[Math.random() * field.clusters.length | 0];
    it.pos.set(Math.random() - 0.5, (Math.random() - 0.5) * 0.6, Math.random() - 0.5).multiplyScalar(cl.sigma * 2).add(cl.c);
    if (it.pos.distanceTo(player.pos) < 1500) it.pos.add(_v.set(0, 2000, 0));
    it.scale = it.baseScale; it.r = it.baseR; it.dead = false; it.vel.set(0, 0, 0);
    if (inWorld(it.pos, it.r + 80)) relocateItem(it);
  }

  // ---------------------------------------------------------------- 機体AI（AIDirector v2）＋英語音声（ai_voice）[Claude追記 2026-12-09]
  // 字幕は無線の字幕欄（日本語＋英語）。声は ai_voice（ミオの声のクリップをつなぐ）。無線（僚機・艦長）とは順番に話す。
  let tut = null;   // チュートリアル（下で作る）
  let mission = null;   // [2026-12-11] 初回任務（下で作る）。mission.active のときだけ動く
  const _emV = new THREE.Vector3(), _emQ = new THREE.Quaternion();   // [EMBER G5] 自動帰還中に操作の動きを戻すための控え
  let descent = null, ember = null;   // [2026-12-13] EMBER LINE の降下（下で作る）   // [EMBER 骨組み] ember：第二話の進行役（下で作る）
  const curStart = () => { const e = epById(S.episode); return e ? e.start : null; };   // [2026-12-13] 今の話の始め方（episodes.js の start）
  /** [2026-12-16] 各話の並びで次の話（各話選択に出ている並び。開発者モードでは開発中の話も入る）。最後の話なら null */
  const nextEpOf = (id) => { const list = EPISODES_SHOWN.filter(e => !e.mini && (!e.dev || devMode())); const i = list.findIndex(e => e.id === id); return i >= 0 ? list[i + 1] || null : null; };
  // [2026-12-13] 開発者モード：タイトル画面右下の ⚙ で切り替え。オンの間は初回任務のクリア前でも全部解放（クリアの記録 roman.m1Cleared は書き換えない）
  const devMode = isDevMode;   // [2026-12-16] オン判定は devmode.js の1か所に
  { const b = document.getElementById('devBtn');
    const sync = () => { const on = devMode(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); };
    if (b) { sync(); b.addEventListener('click', (e) => { e.stopPropagation(); setDevMode(!devMode()); sync(); }); } }
  // [2026-12-14] 本人「とりあえず極太レーザー 一般開放する 各話作ったら制限かけよう」。true＝誰でも極太を撃てる。false に戻すと元の解放条件（初回任務のクリア）
  const THICK_OPEN = true;
  const m1Cleared = () => { if (devMode()) return true; try { return localStorage.getItem('roman.m1Cleared') === '1'; } catch (e) { return false; } };   // [2026-12-11] 初回任務をクリアした（自機が改修され、極太を単独で撃てる）
  const inM1 = () => !!(mission && mission.active);
  /** [2026-12-13] 僚機セリフ（conversation/wing_lines.json）の鳴らし口。初回任務・チュートリアル・射撃場・僚機が編隊にいないときは鳴らさない。
   *  pri 1 の反応は無線が空いているときだけ（radio.say）、さらに前の反応から6秒あける。p：鳴らす確率 */
  function wingSay(key, pri = 1, p = 1) {
    if (inM1() || S.range || (tut && tut.active) || S.mode !== 'flight' || !withWing()) return false;
    if (Math.random() > p || (pri <= 1 && S.time < (S.wingReactT || 0))) return false;
    const ok = radio.say(key, pri);
    if (ok && pri <= 1) S.wingReactT = S.time + 6;
    return ok;
  }
  /** [2026-12-16] すれすれ通過のコンボの僚機の台詞（wing_lines.json の gz_*）。
   *  p=1（段が上がった・ぶつからずに終わった・ぶつかって切れた）：毎回。ほかの僚機の台詞が話し中なら、その後に続けて言う（追加無線の雑談の最中は割り込まず言わない）
   *  p<1（1回ずつのかすめ）：その確率で、しかも無線が空いていて前の僚機の反応から6秒あいているときだけ
   *  同じ場面の台詞は、全部を一度ずつ使い切るまで同じものを出さない（radio.js の say） */
  function grazeSay(key, p = 1) {
    if (inM1() || S.range || (tut && tut.active) || S.mode !== 'flight' || !withWing() || (evtQuiet() && !S.mini)) return false;
    if (p < 1 && S.mini) { if (Math.random() > p || S.time < (S.wingReactT || 0)) return false; }   // [2026-12-27] ミニゲーム：間引き方は wingSay と同じ
    else if (p < 1) return wingSay(key, 1, p);
    if (radio.episodeActive()) return false;
    const ok = radio.say(key, 1.5);   // 1.5：雑談は打ち切らない（2以上で打ち切る）、話し中でも後ろに並ぶ（1以下だと捨てる）
    if (ok) S.wingReactT = S.time + 6;
    return ok;
  }
  const AIV = window.AIVoice || null;
  const COLLIDE_TOPICS = new Set(['collision', 'impact', 'near', 'zone_enter', 'zone_exit', 'zone_speed', 'zone_form']), COLLIDE_VOL = 0.35;   // [2026-12-14 試遊]
  const director = new AIDirector({
    cfg: { world: {
      rayObstacle: (o, d, L) => { const h = rayObstacle(o, d, L); return h > L ? Infinity : h; },
      losFree: (a, b) => losFree(a, b) } },
    onSay: (m) => {
      if (tut && tut.active) return;
      if (evtQuiet()) return;   // [2026-12-14 試遊] 特別な場面の最中は機体AIの実況も止める
      if (COLLIDE_TOPICS.has(m.topic)) {   // [2026-12-14 試遊] 衝突・障害物・ニアミスの警告：字幕は出さない、声は小さく
        if (AIV && AIV.enabled && radio.voiceOn && !AIV.isBusy() && !(radio.cur || radio.queue.length)) { AIV.volume = COLLIDE_VOL; AIV.say({ ...m, interrupt: false }); AIV.idle().then(() => { AIV.volume = 1; }); }
        return;
      }
      if (AIV) AIV.volume = 1;                              // チュートリアル中は機体AIの実況を止める（僚機とミオの台本だけ）
      const urgent = m.pri <= 1 || m.interrupt;
      if (weapons.locked() && m.pri > 0) return;                 // 発射シークエンス中は、最優先の警告だけ
      if (!urgent && (radio.cur || radio.queue.length || !radio.ready())) return;   // 無線が話している間・順番待ちがある間、急がない話は流す [2026-12-09 待ちも追加]　[2026-12-16] 前の台詞から RADIO_GAP.talk 秒たつまでも流す（台詞の間）
      let en = '';
      if (AIV) { const pc = AIV.compose(m.topic, m.lvl, m.idx, m.ctx || {}); if (pc && !AIV.missing(pc).length) en = enText(m, pc); }
      let done = null;
      if (AIV && AIV.enabled && radio.voiceOn) { if (urgent) AIV.stop(); AIV.say({ ...m, interrupt: false }); done = AIV.idle(); }
      radio.external({ s: 'AI', ja: m.text, en }, done, urgent);
    } });
  radio.blocked = () => !!(AIV && AIV.isBusy());
  // [2026-12-10] レーザーのため・照射中と、撃ち終わって2.5秒は、艦長の台詞も声だけ（字幕は機体AIのシークエンスに使う）
  radio.quiet = () => weapons.locked() || (!weapons.lz.thin && weapons.lz.cool > LASER.cool - 2.5);
  // [2026-12-09] 機体AIの声も Web Audio で鳴らす（スマホで黙らないように）。部品は最初の操作のあと先に読んでおく
  if (AIV) AIV.makeAudio = (url, vol) => audio.voice(url, vol);

  // ---- 発射シークエンスの台詞（機体AI＝ミオ）[2026-12-09 夜]。声が演出を引っぱる：1つ言い終えたら次の段階へ（ため時間＝台詞の長さ）
  // 台詞と音声の長さは ai_voice/laser_lines.json（声の担当が作った一覧）。無線の掛け合い（退避・発射後）も同じ一覧から
  const SEQ = { ai: {}, ok: false };
  radio.loadData().then(() => fetch('ai_voice/laser_lines.json')).then(r => r.json()).then(list => {
    const wingVars = {};
    for (const l of list) {
      const id = l.file.replace(/^.*\//, '').replace(/\.mp3$/, ''); l.id = id;
      if (l.s === 'AI') { const cue = id.replace(/^seq_/, '').replace(/_[ab]$/, ''); (SEQ.ai[cue] = SEQ.ai[cue] || []).push(l); continue; }
      const m = /^(laser_\w+?)_([a-z])_(\d+)$/.exec(id); if (!m) continue;
      const v = ((wingVars[m[1]] = wingVars[m[1]] || {})[m[2]] = wingVars[m[1]][m[2]] || []); v[+m[3]] = { id, s: l.s, en: l.en, ja: l.ja, voiced: true, dur: l.dur };
    }
    for (const k in wingVars) RADIO_LINES[k] = Object.values(wingVars[k]).map(v => v.filter(Boolean));   // laser_clear（退避）・laser_after（発射後）
    SEQ.ok = true; weapons.seqDriven = true;
  }).catch(() => {});
  // 読み上げの順番と、画面の段階（SEQ_STEPS の番号）・出力%の目標
  const SEQ_ORDER = ['start', 'generator', 'safety', 'charge', 'fifty', 'convergence', 'solution', 'lock', 'count', 'full', 'ready'];
  const SEQ_PH = { start: 0, generator: 1, safety: 2, charge: 3, fifty: 3, convergence: 4, solution: 5, lock: 6, count: 6, full: 6 };
  const SEQ_E = { start: 0, generator: 0, safety: 0, charge: 40, fifty: 50, convergence: 56, solution: 62, lock: 68, count: 90, full: 100 };
  const SEQ_GAP = 0.3, SEQ_GAP_READY = 0.9;    // 台詞の間（「撃てます」の前だけ長くためる）
  let seqAudio = null, seqBusyUntil = 0, seqIdx = 0, seqWaitUntil = 0;
  const seqLine = (cue) => { const a = SEQ.ai[cue]; return a && a[Math.random() * a.length | 0]; };
  function seqStop() { if (seqAudio) { try { seqAudio.pause(); } catch (e) { /* */ } seqAudio = null; } seqBusyUntil = 0; }
  /** 台詞を1つ言う。toSubs=true は無線の字幕欄、false は発射シークエンスの画面に出す。cut=true は今の台詞を切って言う */
  function seqPlay(line, toSubs, cut) {
    if (!line) return;
    if (cut) seqStop(); else if (S.time < seqBusyUntil) return;
    seqBusyUntil = S.time + (line.dur || 1);
    if (radio.voiceOn) { const a = seqAudio = audio.voice(line.file); a.onended = () => { if (seqAudio === a) seqAudio = null; }; a.play().catch(() => {}); }
    // [2026-12-11] セリフ最優先：声が出る台詞は、必ず字幕欄にも出す（待っている無線の台詞は消さない）。発射画面の表示は従来どおり
    radio.external({ s: 'AI', ja: line.ja, en: line.en, dur: line.dur, file: line.file, id: line.id }, null, true, true);   // file：[2026-12-15] 無線ログで聞き返すため
    if (!toSubs && !radioLinesOff()) weapons.seqSay(`${line.ja}　${line.en}`);   // [2026-12-18] 台詞を止めている間は発射画面にも台詞の文字を出さない
  }
  const withWing = () => !S.range && wing.some(w => w.state === 'formation');
  function seqStart() {
    seqStop(); seqIdx = 0; seqWaitUntil = 0; weapons.seqSay('');
    if (AIV) AIV.stop();
    if (withWing()) { wingSay('laser_clear', 3); mlog('LANCER 2/3 : BREAK ― CLEAR OF BEAM', 'i'); }   // [2026-12-13] wingSay：初回任務では鳴らさない
  }
  function seqUpdate() {
    if (S.afterT && S.time >= S.afterT) { S.afterT = 0; wingSay('laser_after', 2); }
    const L = weapons.lz; if (!SEQ.ok || L.state !== 'charge' || L.full) return;
    if (S.time < seqWaitUntil || seqIdx >= SEQ_ORDER.length) return;
    const cue = SEQ_ORDER[seqIdx++];
    if (cue === 'ready') { weapons.setReady(); seqWaitUntil = Infinity; return; }   // onReady で「撃てます」
    const line = seqLine(cue), dur = line ? line.dur : 1, gap = SEQ_ORDER[seqIdx] === 'ready' ? SEQ_GAP_READY : SEQ_GAP;
    seqPlay(line, false, true);
    weapons.seqStep(SEQ_PH[cue], SEQ_E[cue], cue === 'charge' ? dur + gap : cue === 'count' ? dur : 0.35);
    seqWaitUntil = S.time + dur + gap;
  }
  /** 英語の字幕：テンプレートの句読点を残したまま、空欄に部品をはめる */
  function enText(m, pc) {
    const T = window.AI_VOICE_DATA, tpl = T && T.templates[m.topic] && T.templates[m.topic][m.lvl] && T.templates[m.topic][m.lvl][m.idx];
    if (!tpl) return pc.map(x => x.text).join(' ');
    const norm = (x) => x.replace(/^[\s,.;:!?]+/, '').trim();
    const parts = tpl.split(/(\{\w+\})/).filter(Boolean); let i = 0, out = '';
    for (let k = 0; k < parts.length; k++) {
      const part = parts[k];
      if (/^\{\w+\}$/.test(part)) {
        const name = part.slice(1, -1), w = [];
        while (i < pc.length && pc[i].slot === name) w.push(pc[i++].text);
        // 数字は字幕では数字のまま（声は英単語で読む）
        const raw = m.ctx && m.ctx[name], u = /^([\d.]+)(キロ|メートル毎秒|メートル)?$/.exec(String(raw ?? ''));
        out += u ? u[1] + ({ 'キロ': ' km', 'メートル毎秒': ' m/s', 'メートル': ' m' }[u[2]] || '') : w.join(' ');
      } else { if (norm(part)) i++; out += part; }
    }
    return out.replace(/\s+/g, ' ').trim();
  }
  const dState = { weapons: { laser: { state: 'ready' }, missile: { ammo: 24, reload: 0, locks: 0 } }, wingmen: [] };
  const ZONE_OF = { reactor: 'reactor', hangar: 'hangar', lattice: 'lattice', depot: 'gate', trench: 'trench', rockfield: 'clutter', shards: 'clutter', panels: 'clutter', cargo: 'clutter' };
  const inBox = (p, b) => p.x > b[0] && p.y > b[1] && p.z > b[2] && p.x < b[3] && p.y < b[4] && p.z < b[5];
  function zoneNow() {
    const p = player.pos;
    if (!S.range) { for (const part of world.parts) if (ZONE_OF[part.name] && inBox(p, part.bb)) return ZONE_OF[part.name]; return 'open'; }
    if (!courseName) return 'open';
    if (range.parts) { for (const part of range.parts) if (ZONE_OF[part.name] && inBox(p, part.bb)) return ZONE_OF[part.name]; return 'open'; }
    const z = ZONE_OF[courseName]; if (!z) return 'open';
    if (!range._zb) { const o = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const { b } of range.boxes) for (let i = 0; i < 3; i++) { o[i] = Math.min(o[i], b[i]); o[i + 3] = Math.max(o[i + 3], b[i + 3]); } range._zb = o; }
    return inBox(p, range._zb) ? z : 'open';
  }
  function updateDirector(dt) {
    const s = dState, lz = weapons.lz;
    s.shield = player.shield; s.hull = player.hull; s.speed = player.speed; s.vel = player.vel; s.pos = player.pos; s.noBound = inM1();   /* [2026-12-11] 初回任務の目標は空域の外：空域の端の警告だけ出さない */ s.boost = player.boost;
    s.mode = player.form === 'ms' ? 'ms' : 'cruise'; s.fa = !player.drift; s.testCourse = !!S.range; s.zone = zoneNow();
    s.weapons.laser.state = lz.state === 'charge' || lz.state === 'fire' ? 'charging' : lz.cool > 0 ? 'cooldown' : 'ready';
    s.weapons.missile.reload = Math.max(0, weapons.mslCool); s.weapons.missile.locks = weapons.locks.length;
    s.wingmen = S.range ? [] : wing.filter(w => w.state === 'formation').map(w => ({ id: w.name, dist: w.pos.distanceTo(player.pos) }));
    director.cfg.BOUNDARY = S.range || S.dest ? 1e9 : FIELD_R;
    // 最高速の更新（500m/s 以上で、前の記録より50m/s 速いとき）
    if (player.speed > Math.max(500, (S.vmax || 0) + 50)) { S.vmax = player.speed; director.notify('speed_record', { v: `${Math.round(player.speed)}メートル毎秒` }); }
    director.update(s, dt);
  }

  // ---------------------------------------------------------------- 敵ドローンの接近を知らせる [2026-12-11]
  // ドローンは弾を撃たず、体当たりして自爆する。向かってきている機を：画面の赤い印（画面外は端の矢印）、接近音（近いほど速く）、
  // 機体AIの「敵、◯時、◯メートル」「後方！」（director の contact / rear。台詞と声は既存のもの）、警告欄の表示で知らせる
  const dThr = [], _dl = V(0, 0, 0), _dq = new THREE.Quaternion();
  let dBeepT = 0, dWasN = 0;
  function droneAlert(dt, fl) {
    dThr.length = 0;
    if (fl && drones.active) {
      _dq.copy(player.quat).invert();
      for (const d of drones.list) {
        if (!d.alive || !d.chase) continue;
        _dl.copy(d.pos).sub(player.pos); const dist = _dl.length(); _dl.applyQuaternion(_dq);
        const bearing = (Math.atan2(_dl.x, -_dl.z) * 180 / Math.PI + 360) % 360;   // 0＝正面（12時）、90＝右（3時）、180＝後ろ（6時）
        const closing = -_v.copy(d.vel).sub(player.vel).dot(_v2.copy(d.pos).sub(player.pos).normalize());
        dThr.push({ d, id: 'drone' + drones.list.indexOf(d), type: 'enemy', dist, bearing, closing, pos: d.pos });
      }
    }
    if (fl && hostiles.active && !S.dest) {   // [2026-12-13] 向かってくる群れ（近い4機まで）と、撃ってくる番機も同じように知らせる
      _dq.copy(player.quat).invert();
      const near = [];
      for (const d of hostiles.swarm) if (d.alive && d.chase) near.push(d);
      near.sort((a, b) => a.pos.distanceToSquared(player.pos) - b.pos.distanceToSquared(player.pos));
      for (const d of near.slice(0, 4).concat(hostiles.wardens.filter(w => w.alive && w.aware))) {
        _dl.copy(d.pos).sub(player.pos); const dist = _dl.length(); _dl.applyQuaternion(_dq);
        const bearing = (Math.atan2(_dl.x, -_dl.z) * 180 / Math.PI + 360) % 360;
        const closing = d.vel ? -_v.copy(d.vel).sub(player.vel).dot(_v2.copy(d.pos).sub(player.pos).normalize()) : 0;
        dThr.push({ d, id: (d.swarm ? 'swarm' + d.idx : 'warden' + hostiles.wardens.indexOf(d)), type: 'enemy', label: d.swarm ? 'SWARM' : 'WARDEN', dist, bearing, closing, pos: d.pos });
      }
    }
    if (fl && fleetOn()) {   // [2026-12-12] 艦隊から出た敵機も、同じ印・接近音・機体AIの読み上げで知らせる
      _dq.copy(player.quat).invert();
      fleet.list.forEach((d, i) => {
        if (!d.alive) return;
        _dl.copy(d.pos).sub(player.pos); const dist = _dl.length(); if (dist > 5000) return; _dl.applyQuaternion(_dq);
        const bearing = (Math.atan2(_dl.x, -_dl.z) * 180 / Math.PI + 360) % 360;
        const closing = -_v.copy(d.vel).sub(player.vel).dot(_v2.copy(d.pos).sub(player.pos).normalize());
        dThr.push({ d, id: 'enemy' + i, type: 'enemy', label: 'ENEMY', dist, bearing, closing, pos: d.pos });
      });
    }
    if (dThr.length) {
      dThr.sort((a, b) => a.dist - b.dist);
    }
    dState.threats = dThr;
    if (dThr.length) S.dangerT = S.time;   // 最後に敵が向かってきていた時刻（追加無線の「危険が去ってから」に使う）
    // 接近音：向かってきている間、近いほど速く高く鳴る（1600m で1秒おき → 150m で0.12秒おき）。気づかれた瞬間は二音
    if (dThr.length > dWasN) { if (!audio.proximity()) { audio.beep(660, 0.12, 0.08); setTimeout(() => audio.beep(990, 0.16, 0.08), 140); } dBeepT = 0.5; }
    dWasN = dThr.length;
    if (dThr.length) {
      const k = clamp((dThr[0].dist - 150) / 1450, 0, 1);
      dBeepT -= dt; if (dBeepT <= 0) { dBeepT = 0.12 + 0.88 * k; audio.beep(1250 - 450 * k, 0.05, 0.06); }
    }
  }
  // ---------------------------------------------------------------- 追加無線の場面判定 [2026-12-11]（台本の「｜」の後ろの条件を、ゲームで分かる状態に当てた）
  const _colony = V(...LAYOUT.colony_wings), _toHome = V(0, 0, 0);
  // [2026-12-12] 映画回の場面判定に使う：光沢のある外壁の名所、構造物の外形との距離、速度の安定
  const GLOSSY = new Set(['station', 'wheel', 'colony_wings']), NATURAL = /^(rock|asteroid|shards|wreck)/;   // 建物群に数えない岩・残骸
  const gapBB = (b, q) => Math.hypot(Math.max(b[0] - q.x, q.x - b[3], 0), Math.max(b[1] - q.y, q.y - b[4], 0), Math.max(b[2] - q.z, q.z - b[5], 0));
  let lmT = 0, lmOrange = false, spdAvg = 0, spdDev = 999;
  function radioEpUpdate(dt, warn) {
    // [2026-12-11] 初回任務中は追加無線（雑談）を流さない。[試遊] ただし往路（5〜7行目のあと、砲に着くまで）は流す
    const m1Cruise = inM1() && mission.phase === 'P1' && mission.said(7);
    if (inM1() && !m1Cruise) { if (radioEp.radio.episodeActive()) radioEp.radio.cutEpisode(); return; }
    if (evtQuiet()) { if (radioEp.radio.episodeActive()) radioEp.radio.cutEpisode(); return; }   // [2026-12-14 試遊] 特別な場面の最中は追加無線も流さない
    const sc = [], ago = (t) => (t === undefined ? 1e9 : S.time - t);
    let ctx = { scenes: sc, prep: false, wing: false, captain: !S.range, mio: true, calm: true };
    if (S.range || (tut && tut.active)) { ctx.calm = false; }
    else if (S.mode === 'prep') {
      ctx.prep = true; ctx.wing = true;
      if (S.said2 && S.t > 3) sc.push(S.returned ? 'landed' : 'prep');   // 帰着後の待機は「着艦済み」の話だけ、最初の待機は「発艦前」の話だけ
    } else if (S.mode === 'flight') {
      ctx.wing = wing.every(w => w.state === 'formation' || (m1Cruise && (w.state === 'weave' || w.state === 'escort')));
      ctx.calm = !warn && !dThr.length && weapons.lz.state !== 'charge' && !(weapons.lz.state === 'fire' && !weapons.lz.thin) && ago(S.hitT) > 6;
      const dHome = player.pos.length(), ft = S.flightT;
      if (ft > 20 && ft < 60) sc.push('post_launch');
      if (ft > 60 && dHome > 3500) sc.push('cruise');
      if (ft > 150 && dHome > 3500) sc.push('cruise_long');
      if (player.pos.distanceTo(_colony) < 4000 && world.shown(world.part('colony_wings') || {})) sc.push('colony');   // [2026-12-12] コロニーが出ているときだけ（自由飛行ではお蔵入り）
      if (ago(S.denseT) > 10 && ago(S.denseT) < 90) sc.push('after_debris');
      if (ago(S.hitT) > 10 && ago(S.hitT) < 60) sc.push('after_hit');
      if (ago(S.hulkT) > 15 && ago(S.hulkT) < 90) sc.push('after_hulk');
      if (ago(S.dangerT) > 8 && ago(S.dangerT) < 90) sc.push('after_danger');
      _toHome.copy(player.pos).negate().normalize();
      const closing = player.vel.dot(_toHome);
      if (ft > 90 && dHome > 1500 && dHome < 6000 && closing > 60) sc.push('rtb');
      if (ft > 60 && dHome > 1500 && dHome < 4000 && _v.set(0, 0, -1).applyQuaternion(player.quat).dot(_toHome) > 0.77) sc.push('mother_view');
      // [2026-12-12] 映画回の場面：近くの名所・練習構造物を0.5秒ごとに調べる
      if ((lmT -= dt) <= 0) {
        lmT = 0.5; lmOrange = false;
        for (const p of world.parts) {
          if (p.mission || p.dest || p.name === 'carrier' || !p.bb) continue;
          const g = gapBB(p.bb, player.pos);
          if (p.free && (p.own.color === 0xff8a28 || p.own.color === 0xffa030) && g < 2500) lmOrange = true;   // 橙色に光る練習構造物（柱の林・橙のリング）が見える
          if (g < 600) { if (!NATURAL.test(p.name)) S.townT = S.time;   /* [2026-12-12] 名所をお蔵入りにしたので、練習のグリッド構造物も「建物群」に数える */ if (GLOSSY.has(p.name)) S.glossT = S.time; }
        }
      }
      spdAvg += (player.speed - spdAvg) * Math.min(1, dt / 4); spdDev += (Math.abs(player.speed - spdAvg) - spdDev) * Math.min(1, dt / 4);
      if (ft > 60 && lmOrange) sc.push('orange_view');                                         // 57 橙色の照明が見える穏やかな巡航
      if (ago(S.glossT) > 10 && ago(S.glossT) < 90) sc.push('after_gloss');                   // 58 光沢のある外壁を通過後（ステーション・車輪・コロニー）
      if (ago(S.townT) > 15 && ago(S.townT) < 120 && dHome > 3500) sc.push('after_town');     // 63 建物群を離れ、余裕のある巡航
      if (ft > 60 && dHome > 3500 && player.speed > 150 && spdDev < 15) sc.push('cruise_steady'); // 60 速度が安定した巡航
    } else { ctx.calm = false; }   // 発進・着艦誘導・大破・ゲームオーバーの間は流さない（流れていたら打ち切る）
    radioEp.update(dt, ctx);
  }
  const clockJa = (b) => (Math.round(b / 30) % 12 || 12) + '時';

  // ---------------------------------------------------------------- レーザーで壊す・誤射でゲームオーバー（[Claude追記] 2026-12-09）
  const BEAM_NEAR = LASER.taperLen, BEAM_NEAR_R = 6; // 銃口から taperLen(m) まではビームが細いので、当たり幅も細くする
  const DEB_COL = new THREE.Color(1.6, 1.1, 0.7);
  let fxBudget = 0;
  function boomAt(p, size) {
    if (size >= 20) feel.blast(p, size / 20); // [CINE G22]（下の if/else を切らないよう前に置く：統合時に移動）
    if (fxBudget-- > 0) explosions.spawn(p.clone(), size);
    else particles.emit(p, _v.set(0, 0, 0), size * 7, 20, DEB_COL, size * 0.35, 1.4);
  }
  // [2026-12-10] 壊れた部品は破片になって飛ぶ。箱庭の構造物は、ある程度壊れたら残りも連鎖して崩れる（見た目。collapse.js）
  const collapse = new Collapse(scene);
  breakHooks.onBreak = (recs) => collapse.shatter(recs);
  let cascAudioT = 0;
  const cascBoom = (p, size, big) => {
    explosions.spawn(p, size);
    if (big || size >= 20) feel.blast(p, size / 20); // [CINE G22]
    const now = performance.now();
    if (big || now - cascAudioT > 260) { cascAudioT = now; audio.explosion(big ? 1.6 : 0.55); shake.add(big ? 0.6 : 0.06); }
  };
  function laserDestroy(P, D, L) {
    if (S.mode !== 'flight') return;
    if (S.stageHost) L = S.stageHost.clip(P, D, L); // [STAGE G14]
    fxBudget = 3; let n = 0;
    const thin = !!weapons.lz.thin;   // 通常（細い）レーザーは、母艦・コロニー・僚機に当たっても壊さず、ゲームオーバーにもならない [2026-12-11]（細いレーザーは同日廃止。thin は常に偽）
    if (ember && ember.active) ember.beam(P, D, L, thin);   // [EMBER 骨組み] 雲の壁に穴を開ける
    // [2026-12-11 試遊の手直し] 極太：当たり幅＝見えているビームの太さ（visR。根元の細い所も同じ式）。射線上の物は手前で止めずにまとめて壊す
    const R = thin ? LASER.radius : visR(L), NR = thin ? BEAM_NEAR_R : visR(BEAM_NEAR / 2);
    const hitsBox = (b) => Math.min(beamHitsBox(P, D, 0, BEAM_NEAR, NR, b), beamHitsBox(P, D, BEAM_NEAR, L, R, b));
    if (S.stageHost) n += S.stageHost.beam(P, D, L, R, thin, hitsBox); // [STAGE G14]
    if (S.range) {
      const mother = courseName === 'carrier' || courseName === 'hangar'; // 母艦アルバトロス（外と格納庫）は味方
      const hits = [];
      for (const bx of range.boxes) { const t = hitsBox(bx.b); if (t < Infinity) hits.push([bx, t]); }
      for (const [bx, t] of hits) {
        const b = bx.b;
        _v2.copy(P).addScaledVector(D, t); _cp.set(clamp(_v2.x, b[0], b[3]), clamp(_v2.y, b[1], b[4]), clamp(_v2.z, b[2], b[5]));
        if (mother || (range.isMother && range.isMother(bx))) { if (thin) continue; gameOver('mother', _cp.clone()); return; }   // 通常のレーザーは味方を壊さない
        collapse.from.copy(_cp); collapse.dir = D;
        const gone = range.destroyBox ? range.destroyBox(bx) : destroyBox(range, bx); if (!gone.length) continue;
        for (const x of gone) S.near.delete(x);
        n += gone.length;
        boomAt(_cp, clamp(Math.cbrt((b[3] - b[0]) * (b[4] - b[1]) * (b[5] - b[2])) / 4, 3, 28));
      }
    } else {
      // [2026-12-17] 本人「僚機が自機の前にいるから、極太レーザーを撃つと当たってゲームオーバーになる」「あ、すり抜けて当たらないのは全ステージ同じで」：
      //   極太は僚機をすり抜ける（当たり判定なし・ゲームオーバーにならない）。そのうえで初回任務以外は、僚機がチャージ中に射線から離れる
      //   （本人「他は正面から離れる設定を活かして」。wingmen.js の brk と weapons.laserLine の R）。僚機への誤射のゲームオーバー（gameOver の kind wing）の仕組み自体は残してある
      if (!thin && carrier.group.visible) for (const b of CARRIER.boxes) { const t = hitsBox(b); if (t < Infinity) { gameOver('mother', P.clone().addScaledVector(D, t)); return; } }
      // 箱庭の構造物
      const hits = [];
      const cand = thin ? world.boxes : world.beamBoxes(P, D, L, R, (bb, r) => beamHitsBox(P, D, 0, L, r, bb));   // 極太は 3.5km の外の構造物にも届く
      for (const bx of cand) { if (thin) { const pn = world.partOf.get(bx); if (world.isMother(bx) || (pn && pn.name === 'colony_wings')) continue; } const t = hitsBox(bx.b); if (t < Infinity) hits.push([bx, t]); }
      // [2026-12-11] 初回任務：極太でコロニーを撃つとゲームオーバー。[試遊の手直し] 砲は、見えているビームがどこかに当たれば崩れる（核に限らない）。敵基地も射線上なら壊れる
      if (inM1() && EP_SPEARPOINT.beamHits(EPG, hits, P, D, thin)) return;   // [2026-12-16] 中身は js/episodes/spearpoint.js（砲・コロニーに当たったとき）
      if (inM1() && !thin) n += mission.beamRocks(P, D, L, R);   // 道中の岩
      for (const [bx, t] of hits) {
        const b = bx.b; _v2.copy(P).addScaledVector(D, t); _cp.set(clamp(_v2.x, b[0], b[3]), clamp(_v2.y, b[1], b[4]), clamp(_v2.z, b[2], b[5]));
        collapse.from.copy(_cp); collapse.dir = D;
        const gone = world.destroyBox(bx); if (!gone.length) continue;
        for (const x of gone) S.near.delete(x);
        n += gone.length; boomAt(_cp, clamp(Math.cbrt((b[3] - b[0]) * (b[4] - b[1]) * (b[5] - b[2])) / 4, 3, 28));
        // レーザーが当たった構造物は、当たった所から外へ連鎖して崩れる（母艦は除く）
        const part = world.partOf.get(bx), own = part && part.own;
        if (own && !own._casc && !world.isMother(bx)) {
            collapse.cascade(own, _cp, (x) => { const g = world.destroyBox(x); for (const y of g) S.near.delete(y); return g; }, cascBoom);
        }
      }
      if (!thin && S.dest && S.dest.stage && S.dest.stage.breakBeam) n += icarusBreak(P, D, L, R, hitsBox);   // [2026-12-13] イカロスの街：極太だけが何でも壊す
      for (const it of field.items) {
        if (it.dead || !(it.r > 0)) continue;
        _v2.copy(it.pos).sub(P); const s = clamp(_v2.dot(D), 0, L);
        const rr = it.r + it.h + (s < BEAM_NEAR ? NR : R);
        if (_v2.addScaledVector(D, -s).lengthSq() > rr * rr) continue;
        if (it.kind === 'hulk') { // 大きな残骸は丸ごと壊す
          const h = field.hulks[it.hulk];
          for (const o of field.items) if (o.kind === 'hulk' && o.hulk === it.hulk) { o.dead = true; o.baseR = o.baseR || o.r; o.r = 0; }
          if (h) { h.group.visible = false; explosions.spawn(it.pos.clone(), 40); feel.blast(it.pos, 40 / 20); } // [CINE G22]
          n += 3; continue;
        }
        it.dead = true; it.baseScale = it.baseScale || it.scale; it.baseR = it.baseR || it.r; it.scale = 0.0001; it.r = 0;
        boomAt(it.pos, clamp(it.r || it.baseR, 2, 14)); n++;
        setTimeout(() => respawnItem(it), 25000);
      }
    }
    if (n) { audio.explosion(Math.min(1.5, 0.35 + n * 0.08)); shake.add(Math.min(0.5, 0.08 * n)); }
  }
  // [2026-12-13] イカロスの街を極太レーザーで壊す。本人「基本的にオブジェクトは壊れないが、極太レーザーは、なんでも壊す」
  // 舞台（dest/icarus_stage.js）が、街の棟・橋・高架・浮島・環・遺構・漂う岩を見た目と当たり判定から外す。ここは爆発と破片だけ
  const _ib = [0, 0, 0, 0, 0, 0], _ibP = new THREE.Vector3();
  let debGeo = null, debMat = null;
  function icarusBreak(P, D, L, R, hitsBox) {
    const Dd = S.dest, o = Dd.base;
    _ibP.copy(P).sub(o);
    const hit = (b) => { _ib[0] = b[0] + o.x; _ib[1] = b[1] + o.y; _ib[2] = b[2] + o.z; _ib[3] = b[3] + o.x; _ib[4] = b[4] + o.y; _ib[5] = b[5] + o.z; return hitsBox(_ib); };
    const out = Dd.stage.breakBeam(_ibP, D, L, R, hit);
    if (!out.length) return 0;
    Dd._bk = null;   // 当たり判定を作り直す
    if (!debGeo) { debGeo = new THREE.BoxGeometry(1, 1, 1); debMat = new THREE.MeshStandardMaterial({ color: 0x8c8178, roughness: 0.95, metalness: 0.05 }); }
    const recs = [];
    for (const h of out) {
      const b = h.b, c = _v2.set(h.c[0] + o.x, h.c[1] + o.y, h.c[2] + o.z);
      const sx = b[3] - b[0], sy = b[4] - b[1], sz = b[5] - b[2];
      collapse.from.copy(c); collapse.dir = D;
      if (h.big) {   // 浮島・環：大きな爆発をいくつも
        explosions.spawn(c.clone(), 60); feel.blast(c, 60 / 20); // [CINE G22]
        for (const q of h.parts.slice(0, 6)) { const qp = new THREE.Vector3((q[0] + q[3]) / 2 + o.x, (q[1] + q[4]) / 2 + o.y, (q[2] + q[5]) / 2 + o.z); explosions.spawn(qp, 30); feel.blast(qp, 30 / 20); } // [CINE G22]
        audio.explosion(1.6); shake.add(0.7);
      } else boomAt(c, clamp(Math.cbrt(sx * sy * sz) / 4, 3, 28));
      // 破片：壊れた箱の中から、大きさに合わせた石の塊を飛ばす（collapse.js が回しながら小さくして消す）
      const k = h.big ? 8 : Math.min(3, 1 + Math.floor(Math.cbrt(sx * sy * sz) / 20));
      for (let i = 0; i < k && recs.length < 20; i++) {
        const m = new THREE.Mesh(debGeo, debMat), f = h.big ? 0.12 : 0.35;
        m.scale.set(Math.min(60, sx * f * (0.5 + Math.random())), Math.min(60, sy * f * (0.3 + Math.random() * 0.6)), Math.min(60, sz * f * (0.5 + Math.random())));
        m.position.set(b[0] + sx * Math.random() + o.x, b[1] + sy * Math.random() + o.y, b[2] + sz * Math.random() + o.z);
        m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        recs.push({ o: m, i: -1 });
      }
    }
    collapse.shatter(recs);
    return out.length;
  }
  /** 誤射でゲームオーバー（kind: 'mother' 母艦／'wing' 僚機） */
  function gameOver(kind, at, w) {
    if (S.mode === 'over') return;
    flogEnd(kind === 'late' ? 'abort' : 'friendly_fire');   // [2026-12-15] 出撃記録
    tlog.note('over', String(kind));   // [2026-12-15] 不具合の控え
    if (S.stageHost) { S.stageHost.dispose(); S.stageHost = null; } // [STAGE G14]
    if (rescue) rescue.reset();   // [RESCUE G10]
    S.mode = 'over'; S.t = 0; S.overClick = false;
    weapons.reset(); arms.reset(); radio.clear(); if (AIV) AIV.stop();
    explosions.spawn(at, 24, 'blue'); feel.blast(at, 24 / 20); audio.explosion(1.8); shake.add(1); input.rumble(1, 1, 1200); S.glitch = 1; // [CINE G22]
    if (w) { w.state = 'lost'; w.model.visible = false; }
    const big = kind === 'mother' || kind === 'colony' || kind === 'late';
    S.overBooms = [0.18, 0.42, 0.7, 1.0, 1.35].map((t, i) => ({ t, p: at.clone().add(_v.set(Math.sin(i * 2.1), Math.cos(i * 1.7), Math.sin(i * 3.3)).multiplyScalar(big ? 60 : 14)), s: big ? 18 : 9 }));
    const el = $('over');
    el.querySelector('p').textContent = kind === 'mother' ? '母艦を撃ってしまった ― 味方への誤射' : kind === 'colony' ? 'コロニーを撃ってしまった ― 味方への誤射' : kind === 'late' ? '間に合わなかった ― 砲が撃った' : '僚機を撃ってしまった ― 味方への誤射';   // [2026-12-11] colony・late は初回任務（文言は仮）
    el.className = 'on';
    mlog(kind === 'mother' ? 'FRIENDLY FIRE : MOTHERSHIP' : kind === 'colony' ? 'FRIENDLY FIRE : COLONY' : kind === 'late' ? 'MISSION FAILED : TIME' : 'FRIENDLY FIRE : WINGMAN', 'w');
  }
  function restartAfterOver() {
    $('over').className = '';
    if (S.range) { setupRange(false); return; }
    for (const w of wing) w.model.visible = true;
    if (curStart() === 'icarus' && startDest('icarus')) { bgm.set('flight'); return; }   // [2026-12-13] STEEL GARDEN はイカロスの街からやり直す（EMBER LINE は母艦から降下をやり直す）
    setupLaunch();
  }
  addEventListener('mousedown', () => { if (S.mode === 'over' && S.t > 2) S.overClick = true; });

  // ---------------------------------------------------------------- collisions & near misses
  function physicsWorld(dt) {
    const sp = player.speed;
    const thresh = 7 + sp * 0.035;
    for (const tr of S.near.values()) tr.seen = false;
    field.query(player.pos, 40 + sp * 0.1, (it) => {
      if (it.dead) return;
      const gap = field.dist(it, player.pos, _cp) - PLAYER_R;
      if (gap < 0) {
        const n = _v.copy(player.pos).sub(_cp); const l = n.length() || 1; n.divideScalar(l);
        player.pos.addScaledVector(n, -gap + 0.05);
        const relV = _v2.copy(player.vel).sub(it.vel); const vn = relV.dot(n);
        let tr = S.near.get(it); if (!tr) S.near.set(it, tr = { min: 0, seen: true, hit: true, pan: 0 }); tr.hit = true; tr.seen = true;
        if (vn < 0) {
          const mp = 300, mi = it.static ? Infinity : it.mass;
          const j = -(1.35) * vn / (1 / mp + 1 / mi);
          player.vel.addScaledVector(n, j / mp);
          if (!it.static) it.vel.addScaledVector(n, -j / mi);
          const share = it.static ? 1 : mi / (mi + mp);
          const dmg = clamp(-vn * 0.15 * share + 2, 2, 70);
          const point = _v.copy(_cp).addScaledVector(n, it.r);
          if (!it.static && it.mass < 40 && -vn > 140) { // smash small debris
            it.dead = true; it.baseScale = it.baseScale || it.scale; it.baseR = it.baseR || it.r; it.scale = 0.0001; it.r = 0;
            explosions.spawn(point, 3); audio.explosion(0.35);
            setTimeout(() => respawnItem(it), 25000);
            hitPlayer(dmg * 0.4, point);
          } else if (S.time - (it.hitT || -9) > 0.25) { it.hitT = S.time; hitPlayer(dmg, point); }
        }
        return;
      }
      const relSp = _v2.copy(player.vel).sub(it.vel).length();
      if (gap < thresh && relSp > 70) {
        let tr = S.near.get(it);
        if (!tr) { tr = { min: gap, seen: true, hit: false, pan: 0 }; S.near.set(it, tr); }
        tr.min = Math.min(tr.min, gap); tr.seen = true;
        _v.copy(it.pos).sub(player.pos).applyQuaternion(_q.copy(player.quat).invert());
        tr.pan = clamp(_v.x / (Math.abs(_v.z) + Math.abs(_v.x) + 1), -1, 1);
      }
    });
    if (S.mode === 'flight') worldBoxes(world.boxes, thresh, sp);
    for (const [it, tr] of S.near) {
      if (tr.seen) continue;
      if (!tr.hit) nearMiss(tr.min, tr.pan, thresh);
      S.near.delete(it);
    }
    // carrier
    if (S.mode === 'flight') {
      const p = player.pos;
      for (const b of CARRIER.boxes) {
        _cp.set(clamp(p.x, b[0], b[3]), clamp(p.y, b[1], b[4]), clamp(p.z, b[2], b[5]));
        let d = p.distanceTo(_cp);
        if (d < PLAYER_R) {
          let n;
          if (d < 1e-3) { // inside: push along smallest axis
            const pen = [p.x - b[0], b[3] - p.x, p.y - b[1], b[4] - p.y, p.z - b[2], b[5] - p.z];
            const k = pen.indexOf(Math.min(...pen)); n = [V(-1, 0, 0), V(1, 0, 0), V(0, -1, 0), V(0, 1, 0), V(0, 0, -1), V(0, 0, 1)][k];
            p.addScaledVector(n, pen[k] + PLAYER_R);
          } else { n = _v.copy(p).sub(_cp).divideScalar(d); p.addScaledVector(n, PLAYER_R - d); }
          const vn = player.vel.dot(n);
          if (vn < 0) { player.vel.addScaledVector(n, -1.4 * vn); hitPlayer(clamp(-vn * 0.12 + 3, 3, 70), _cp.clone()); }
        }
      }
    }
  }

  /** 高速でも小さなデブリを素通りしないよう、移動経路を約10m刻みで調べる */
  const _sw = V(0, 0, 0);
  function sweepWorld(dt) {
    const d = S.pPrev.distanceTo(player.pos), n = Math.min(6, Math.ceil(d / 10));
    if (n > 1) {
      _sw.copy(player.pos);
      for (let k = 1; k < n; k++) {
        player.pos.lerpVectors(S.pPrev, _sw, k / n);
        const before = player.sinceHit; physicsWorld(dt);
        if (player.sinceHit === 0 && before !== 0) return; // 衝突した地点で止める
      }
      player.pos.copy(_sw);
    }
    physicsWorld(dt);
  }

  /** 箱庭の構造物の箱との接触（跳ね返るだけ）と、かすめ（細い物だけ）[2026-12-09] */
  function worldBoxes(boxes, thresh, sp) {
    const p = player.pos;
    for (const bx of boxes) {
      const b = bx.b;
      if (p.x < b[0] - 60 || p.x > b[3] + 60 || p.y < b[1] - 60 || p.y > b[4] + 60 || p.z < b[2] - 60 || p.z > b[5] + 60) continue;
      const d = Range.closest(b, p, _cp);
      if (d < PLAYER_R) {
        let n;
        if (d < 1e-3) { const pen = [p.x - b[0], b[3] - p.x, p.y - b[1], b[4] - p.y, p.z - b[2], b[5] - p.z]; const k = pen.indexOf(Math.min(...pen)); n = [V(-1, 0, 0), V(1, 0, 0), V(0, -1, 0), V(0, 1, 0), V(0, 0, -1), V(0, 0, 1)][k]; p.addScaledVector(n, pen[k] + PLAYER_R); }
        else { n = _v.copy(p).sub(_cp).divideScalar(d); p.addScaledVector(n, PLAYER_R - d); }
        const vn = player.vel.dot(n);
        if (vn < 0) { player.vel.addScaledVector(n, -1.35 * vn); if (S.time - (S.boxHitT || -9) > 0.25) { S.boxHitT = S.time; hitPlayer(clamp(-vn * 0.12 + 3, 3, 70), _cp.clone()); } }
        let tr = S.near.get(bx); if (!tr) S.near.set(bx, tr = { min: 0, seen: true, hit: true, pan: 0 }); tr.hit = true; tr.seen = true;
        continue;
      }
      // [2026-12-16] 細い物に加えて、建物の壁ぞい・下くぐりも数える（屋上・地面の上をなめるのは数えない）
      if (sp < 70 || (!bx.graze && p.y >= b[4] - 1)) continue;
      const gap = d - PLAYER_R; if (gap >= thresh) continue;
      let tr = S.near.get(bx); if (!tr) { tr = { min: gap, seen: true, hit: false, pan: 0 }; S.near.set(bx, tr); }
      tr.min = Math.min(tr.min, gap); tr.seen = true;
      _v.copy(_cp).sub(p).applyQuaternion(_q.copy(player.quat).invert());
      tr.pan = clamp(_v.x / (Math.abs(_v.z) + Math.abs(_v.x) + 1), -1, 1);
    }
  }
  /** 線分（点oから単位方向dへ長さL）が最初に当たる障害物までの距離。当たらなければ L より大きい値 */
  function rayObstacle(o, d, L) {
    let best = L + 1;
    if (S.range) { for (const bx of range.boxes) { const t = rayAABB(o, d, best, bx.b); if (t < best) best = t; } return best; }
    if (carrier.group.visible) for (const b of CARRIER.boxes) { const t = rayAABB(o, d, best, b); if (t < best) best = t; }
    for (const bx of world.boxes) { const t = rayAABB(o, d, best, bx.b); if (t < best) best = t; }
    for (const it of field.items) {
      if (it.dead || !(it.r > 0)) continue;
      const R = it.r + it.h, ox = it.pos.x - o.x, oy = it.pos.y - o.y, oz = it.pos.z - o.z;
      const tc = ox * d.x + oy * d.y + oz * d.z; if (tc < -R || tc > best + R) continue;
      const pp = ox * ox + oy * oy + oz * oz - tc * tc; if (pp > R * R) continue;
      let t;
      if (it.h > 0 && it.axisW) { // カプセル：光線と軸の線分の最接近点
        const a = it.axisW, wx = -ox, wy = -oy, wz = -oz;
        const b = d.x * a.x + d.y * a.y + d.z * a.z, dd = d.x * wx + d.y * wy + d.z * wz, e = a.x * wx + a.y * wy + a.z * wz;
        const den = 1 - b * b; let s = den > 1e-6 ? (b * e - dd) / den : -dd;
        s = clamp(s, 0, best); let u = clamp(e + b * s, -it.h, it.h); s = clamp(b * u - dd, 0, best); u = clamp(e + b * s, -it.h, it.h);
        const qx = wx + d.x * s - a.x * u, qy = wy + d.y * s - a.y * u, qz = wz + d.z * s - a.z * u, q2 = qx * qx + qy * qy + qz * qz;
        if (q2 > it.r * it.r) continue; t = s - Math.sqrt(it.r * it.r - q2);
      } else { const hh = it.r * it.r - pp; if (hh < 0) continue; t = tc - Math.sqrt(hh); }
      if (t < 0) t = 0; if (t < best) best = t;
    }
    return best;
  }
  /** 点pから最寄りの障害物の表面までの距離（標的を置く場所選び用） */
  function gapAt(p) {
    let g = 1e9;
    if (S.range) { for (const bx of range.boxes) g = Math.min(g, Range.closest(bx.b, p, _cp)); return g; }
    for (const b of CARRIER.boxes) g = Math.min(g, Range.closest(b, p, _cp));
    for (const bx of world.boxes) g = Math.min(g, Range.closest(bx.b, p, _cp));
    for (const it of field.items) { if (it.dead) continue; if (p.distanceTo(it.pos) - it.r - it.h > g) continue; g = Math.min(g, field.dist(it, p, _cp)); }
    return g;
  }
  const _la = V(0, 0, 0);
  function losFree(a, b) { _la.copy(b).sub(a); const L = _la.length(); if (L < 1) return true; _la.divideScalar(L); return rayObstacle(a, _la, L) >= L; }
  function placeTargets() {
    if (S.range) {
      const sp = courseName ? range.spawn : V(0, 0, RANGE_Z0 + 150);
      const fwd = V(0, 0, -1).applyAxisAngle(V(0, 1, 0), courseName ? range.yaw : 0);
      targets.place(sp, fwd, gapAt, 14, courseName ? courseName.length * 11 : 3, losFree);
    } else targets.place(V(-1500, -300, -900), V(-0.62, 0, -0.78).normalize(), gapAt, 16, 5, losFree);   // [2026-12-13] 本人「出発してすぐターゲットあるのは嫌」：航路の正面から、左前の低い所（訓練空域）へ移した
    // [2026-12-19] 本人「ロックオンで遊べるように　フリーフライトでロックオンできる対象を増やして」：NO ORDERS だけ、同じ的を2つの空域に 10 個ずつ足す
    //   （発進の正面は避けて右前の高い所と、左奥の遠い所。撃っても少しして戻る）。ほかの話の敵・的の置き方は変えない。?missile=old でも同じ
    if (!S.range && curStart() === 'free' && !FREE_TGT_OLD) {
      targets.place(V(1700, 450, -1400), V(0.55, 0.1, -0.83).normalize(), gapAt, 10, 11, losFree, true);
      targets.place(V(-2600, 150, -4200), V(-0.3, 0, -0.95).normalize(), gapAt, 10, 23, losFree, true);
    }
  }

  /** 最寄りの障害物までの隙間（m） */
  function proxDist() {
    let best = 9999;
    if (S.range) { for (const bx of range.boxes) best = Math.min(best, Range.closest(bx.b, player.pos, _cp) - PLAYER_R); }
    else {
      for (const b of CARRIER.boxes) { _cp.set(clamp(player.pos.x, b[0], b[3]), clamp(player.pos.y, b[1], b[4]), clamp(player.pos.z, b[2], b[5])); best = Math.min(best, player.pos.distanceTo(_cp) - PLAYER_R); }
      field.query(player.pos, 300, (it) => { if (!it.dead) best = Math.min(best, field.dist(it, player.pos, _cp) - PLAYER_R); });
      for (const bx of world.boxes) best = Math.min(best, Range.closest(bx.b, player.pos, _cp) - PLAYER_R);
    }
    return Math.max(0, best);
  }

  // ---------------------------------------------------------------- 飛行テスト場
  function setupRange(first, name) {
    if (first) {
      S.range = true;
      if (name) { courseName = name; range = name === 'hakoniwa' ? new Hakoniwa(scene) : new StructureCourse(scene, name); } else { courseName = null; range = baseRange; range.group.visible = true; }
      world.group.visible = false;   // テスト用のコースでは本編の箱庭を隠す
      if (!range.vis) { const st = indexVisuals(range); S.visStat = st; }
      carrier.group.visible = false; field.meshes.forEach(m => (m.visible = false)); field.hulks.forEach(h => (h.group.visible = false));
      wing.forEach(w => (w.model.visible = false));
      if (!tune) tune = new TunePanel(FLIGHT, FLIGHT_DEFAULT);   // [2026-12-10] チュートリアル→テスト場で2つ作らない
    }
    collapse.clear(); if (range.restoreAll) range.restoreAll(); else restoreAll(range); // レーザーで壊した箱を戻す（[Claude追記] 2026-12-09）
    cockpit.setBoot(1.1); S.glitch = 0; S.scrHit = 0; S.scrDmg = 0;
    player.reset(); player.throttle = 0.65;
    if (courseName) { player.pos.copy(range.spawn); player.quat.setFromAxisAngle(V(0, 1, 0), range.yaw); }
    else { player.pos.set(0, 0, RANGE_Z0 + 150); player.quat.identity(); }
    player.vel.set(0, 0, -250).applyQuaternion(player.quat); player.prevVel.copy(player.vel);
    S.mode = 'flight'; S.t = 0; S.flightT = 0; S.near.clear(); S.score.cc = 0; S.score.chain = 0; S.score.pts = 0; S.score.lastT = -99; graze.reset();
    range.resetGates(); S.rangeLast.copy(player.pos);
    pTrails.forEach(t => t.reset());
    placeTargets(); weapons.reset(); arms.reset(); weapons.unlimited = true; drones.setActive(false);   // [2026-12-10] テスト場：弾数無制限・ドローンなし
  }

  function physicsRange(dt) {
    const R = PLAYER_R, prev = S.rangeLast, p = player.pos;
    // 1) 衝突（高速でも壁を抜けないよう、移動経路を4m刻みで調べる）
    const steps = Math.max(1, Math.ceil(prev.distanceTo(p) / 4));
    const end = _v2.copy(p);
    let hit = false;
    for (let k = 1; k <= steps && !hit; k++) {
      p.lerpVectors(prev, end, k / steps);
      for (const bx of range.boxes) {
        const b = bx.b, d = Range.closest(b, p, _cp);
        if (d >= R) continue;
        let n;
        if (d < 1e-3) { // 中心が箱の内側: 最も浅い面から押し出す
          const pen = [p.x - b[0], b[3] - p.x, p.y - b[1], b[4] - p.y, p.z - b[2], b[5] - p.z];
          const i = pen.indexOf(Math.min(...pen));
          n = [V(-1, 0, 0), V(1, 0, 0), V(0, -1, 0), V(0, 1, 0), V(0, 0, -1), V(0, 0, 1)][i];
          p.addScaledVector(n, pen[i] + R);
        } else { n = _v.copy(p).sub(_cp).divideScalar(d); p.addScaledVector(n, R - d); }
        const vn = player.vel.dot(n);
        if (vn < 0) { player.vel.addScaledVector(n, -1.35 * vn); hitPlayer(clamp(-vn * 0.12 + 3, 3, 70), _cp.clone()); player.hull = 100; player.shield = 100; }
        hit = true; break;
      }
    }
    // 2) かすめ判定（柱・ゲート枠だけ。回廊の壁は対象外）
    const sp = player.speed, thresh = 7 + sp * 0.035;
    for (const tr of S.near.values()) tr.seen = false;
    for (const bx of range.boxes) {
      if (!bx.graze) continue;
      const b = bx.b;
      if (p.x < b[0] - 60 || p.x > b[3] + 60 || p.y < b[1] - 60 || p.y > b[4] + 60 || p.z < b[2] - 60 || p.z > b[5] + 60) continue;
      const gap = Range.closest(b, p, _cp) - R;
      if (gap < 0 || gap >= thresh || sp < 70) continue;
      let tr = S.near.get(bx); if (!tr) { tr = { min: gap, seen: true, hit: false, pan: 0 }; S.near.set(bx, tr); }
      tr.min = Math.min(tr.min, gap); tr.seen = true;
      _v.copy(_cp).sub(p).applyQuaternion(_q.copy(player.quat).invert());
      tr.pan = clamp(_v.x / (Math.abs(_v.z) + Math.abs(_v.x) + 1), -1, 1);
    }
    for (const [k, tr] of S.near) { if (tr.seen) continue; nearMiss(tr.min, tr.pan, thresh); S.near.delete(k); }
    // 3) ゲート通過
    if (range.checkGates(prev, p)) { audio.success(1500);   /* [2026-12-16] 成功音 */ mlog(`GATE ${range.passed}/${range.gates.length}`, 'g'); }
    prev.copy(p);
  }

  // ---------------------------------------------------------------- 操縦（巡航形態 / MS形態 共通）
  const mlog = (t, k) => cockpit.hud360.log(t, k);
  const kickN = V(0, 0, 0), kickP = V(0, 0, 0), _kc = V(0, 0, 0), _kn = V(0, 0, 0), _qd = V(0, 0, 0);
  const dustCol = new THREE.Color(1.1, 1.15, 1.3);
  /** 進みたい方向 dir に対して、背中側に蹴れる面があるか。あれば kickN/kickP に入れて true */
  function findKick(dir, apply) {
    const reach = FLIGHT.kickRange + PLAYER_R; let best = reach, hitItem = null;
    const test = (d, cp, item) => {
      if (d >= best) return;
      _kn.copy(player.pos).sub(cp); const l = _kn.length(); if (l < 1e-3) return; _kn.divideScalar(l);
      // [2026-12-09] 壁蹴りを易しく：入力の向きが壁と合っていなくても蹴れる（向きは pilot で壁から離れる側へ直す）。真正面の壁へ突っ込む入力だけは除く
      if (_kn.dot(dir) < -0.7) return;
      best = d; kickN.copy(_kn); kickP.copy(cp); hitItem = item;
    };
    if (S.range) { for (const bx of range.boxes) test(Range.closest(bx.b, player.pos, _kc), _kc, null); }
    else {
      for (const b of CARRIER.boxes) { _kc.set(clamp(player.pos.x, b[0], b[3]), clamp(player.pos.y, b[1], b[4]), clamp(player.pos.z, b[2], b[5])); test(player.pos.distanceTo(_kc), _kc, null); }
      for (const bx of world.boxes) test(Range.closest(bx.b, player.pos, _kc), _kc, null);
      field.query(player.pos, reach + 60, (it) => {
        if (it.dead || it.r < 5) return;
        const d = field.dist(it, player.pos, _kc); if (d >= best) return;
        _kc.addScaledVector(_qd.copy(player.pos).sub(_kc).normalize(), it.r); // 表面の点
        test(d, _kc, it);
      });
    }
    if (S.surfN && S.stageHost && S.stageHost.surface && S.stageHost.surface.on && S.dest) { // [STAGE G18]
      _kc.copy(S.stageHost.surface.point).add(S.dest.base); test(player.pos.distanceTo(_kc), _kc, null); // [STAGE G18]
    } // [STAGE G18]
    if (best >= reach) return false;
    if (apply && hitItem && !hitItem.static) hitItem.vel.addScaledVector(kickN, -Math.min(220, FLIGHT.kickSpeed * 300 / hitItem.mass));
    return true;
  }

  // ---------------------------------------------------------------- 着陸面に吸い付く（謎の重力）[2026-12-09]
  // 着陸面（巨大隕石の pads）の上 PAD_H 以内に入ると、面へ引き寄せられ、機体の「上」が面の向きにそろう。触れたら吸い付いて止まる。
  // 吸い付いている間：面に沿った動きだけ残す（ゆっくり）。クイックブースト（＝壁蹴り）かブーストで面から離れると外れる。巡航で降りたら MS に変形する
  const PAD_H = 90, _pn = V(0, 0, 0), _pc = V(0, 0, 0), _pu = V(0, 0, 0), _pq = new THREE.Quaternion(), _pI = new THREE.Quaternion();
  function padsNow() { return (S.range ? range && range.pads : world && world.pads) || null; }
  function alignUp(n, k) {   // 機体の上を n に向ける（k：0〜1 の寄せ具合）
    _pu.set(0, 1, 0).applyQuaternion(player.quat);
    _pq.setFromUnitVectors(_pu, n); _pI.identity().slerp(_pq, k); player.quat.premultiply(_pI).normalize();
  }
  // [2026-12-13] 地面の上にいるか（着陸面に吸い付いている／行き先の地面・建物の屋上のすぐ上）。いれば n に地面の上向きを入れる
  const _gn = V(0, 0, 0);
  function groundUp(n) {
    if (S.surfN) { n.copy(S.surfN); return true; } // [STAGE G18]
    if (S.stick) { n.fromArray(S.stick.n); return true; }
    const D = S.dest; if (!D || !D.ground) return false;
    const p = player.pos, R = PLAYER_R, reach = R + 8;
    const lx = p.x - D.base.x, lz = p.z - D.base.z, ly = p.y - D.base.y;
    const sh = S.stageHost ? S.stageHost.groundAt(lx, lz, ly) : null, gh = D.ground(lx, lz, ly);
    const h = (sh != null && (gh == null || sh >= gh)) ? sh : gh; // [STAGE G14]
    if (h != null && p.y - (D.base.y + h) < reach + 1.5) { n.set(0, 1, 0); return true; }
    for (const bx of world.boxes) {
      const b = bx.b, m = R * 0.5;
      if (p.x < b[0] - m || p.x > b[3] + m || p.z < b[2] - m || p.z > b[5] + m) continue;
      const dy = p.y - b[4]; if (dy > -2 && dy < reach) { n.set(0, 1, 0); return true; }
    }
    return false;
  }
  const rotInput = (inp) => Math.abs(inp.roll || 0) > 0.1 || Math.abs(inp.pitch || 0) > 0.15;
  function padGravity(dt) {
    const pads = padsNow(); if (!pads || !pads.length || dt <= 0) { S.stick = null; return; }
    if (S.stickCd > 0) S.stickCd -= dt;
    const p = player.pos;
    if (S.stick) {
      const pd = S.stick; _pn.fromArray(pd.n); _pc.fromArray(pd.c);
      const vn = player.vel.dot(_pn);
      if (vn > 40 || player.boosting || player.qb) { S.stick = null; S.stickCd = 0.8; mlog('LIFT OFF', 'k'); return; }
      player.vel.addScaledVector(_pn, -vn).multiplyScalar(Math.exp(-4 * dt));
      p.addScaledVector(_pn, PLAYER_R + 0.5 - _v.copy(p).sub(_pc).dot(_pn));
      // [2026-12-13] 吸い付き中の姿勢合わせは pilot() の地上の姿勢制御（ゆっくり・ロール優先）に任せる
      return '着陸中　クイックブースト（壁蹴り）かブーストで飛び立つ';
    }
    if (S.stickCd > 0) return;
    let best = null, bh = PAD_H;
    for (const pd of pads) {
      _pn.fromArray(pd.n); _pc.fromArray(pd.c); _v.copy(p).sub(_pc);
      const h = _v.dot(_pn); if (h <= 0 || h >= bh) continue;
      _v.addScaledVector(_pn, -h);   // 面の上での位置
      const ax = Math.abs(pd.n[0]) ? ['y', 'z'] : Math.abs(pd.n[1]) ? ['x', 'z'] : ['x', 'y'];
      if (Math.abs(_v[ax[0]]) > pd.w / 2 + 12 || Math.abs(_v[ax[1]]) > pd.d / 2 + 12) continue;
      best = pd; bh = h;
    }
    if (!best) return;
    _pn.fromArray(best.n);
    // 巡航形態は、面へ向かって降りてくるときだけ引く（横を素通りするときは何もしない）。近づいたら MS に変形して降りる
    if (player.form === 'cruise' && !player.xf) {
      if (player.vel.dot(_pn) > -15) return;
      if (bh < 70) { player.xf = { t: 0, to: 'ms' }; audio.transform(true); S.xfFlash = 1; }
    }
    const k = 1 - bh / PAD_H;   // 近いほど強い
    // 速度ではなく位置を直接寄せる（MS の姿勢制御が速度を0へ戻そうとしても、引き寄せが消えないように）
    p.addScaledVector(_pn, -Math.min(bh - (PLAYER_R + 0.5), (25 + 140 * k) * dt));
    const vn = player.vel.dot(_pn); if (vn < -60) player.vel.addScaledVector(_pn, -60 - vn);   // 叩きつけない
    if (!rotInput(input.out)) alignUp(_pn, (1 - Math.exp(-3 * dt)) * k);   // [2026-12-13] ロール・ピッチ中は寄せない
    bh = _v.copy(p).sub(_pc.fromArray(best.c)).dot(_pn);
    if (bh < PLAYER_R + 3) {
      S.stick = best; player.vel.addScaledVector(_pn, -player.vel.dot(_pn));
      if (player.form === 'cruise' && !player.xf) { player.xf = { t: 0, to: 'ms' }; audio.transform(true); S.xfFlash = 1; }
      audio.clunk(); shake.add(0.35); input.rumble(0.6, 0.4, 200); mlog('LANDED', 'k');
      explosions.sprite('dust', _v.copy(p).addScaledVector(_pn, -(PLAYER_R + 1)), 22, 1.4, 0.8); // [指示書19] 見た目のみ
    }
  }

  const _lockV = V(0, 0, 0), _lockInp = {};
  const _thrR = V(0, 0, 0), _thrP = V(0, 0, 0), _thrV = V(0, 0, 0), THR_COL = new THREE.Color(1.6, 2.4, 3.2);   // [2026-12-12] 姿勢制御の噴射（回避・ターン）
  function pilot(dt, inp, chatty) {
    if (S.mode === 'flight') flog.update(dt, { speed: player.speed, form: player.form, boosting: player.boosting });   // [2026-12-15] 出撃記録（記録中だけ数える）
    if (cine.locked) { inp = Object.assign(_lockInp, inp, { pitch: 0, yaw: 0, roll: 0, steer: false, steerX: 0, throttleDelta: 0, thrStick: null, thrSet: null, side: 0, lookX: 0, lookY: 0, boost: false, brake: false, xform: false, flip: false, slideX: 0, slideY: 0, fwd: 0, rev: 0, dash: 0, thrust: false, drift: false, barrel: 0, qb: false, jump: false, dodge: null, land: false, mainThr: 0, ndl: false, orb: false, atkHit: false, laser: false, msl: false, mslHeld: false }); } // [CINE G21]
    if (weapons.locked() || (descent && descent.autoOn)) { inp = Object.assign(_lockInp, inp, { drift: false, barrel: 0, side: 0, qb: false, jump: false, dodge: null }); } // [EMBER G7]
    if (ember && ember.forcedOn) { inp = Object.assign(_lockInp, inp, { drift: false, barrel: 0, side: 0, qb: false, jump: false, dodge: null, xform: false, boost: false, nitro: false, flip: false, land: false }); }   // [2026-12-16] EMBER の強制移動中は変形・加速もしない（見回しだけ）
    input.rangeMode = !!S.range; input.dodgeTap = FLIGHT.dodgeTap; input.dodgeTilt = FLIGHT.dodgeTilt;
    if (inp.dodge && player.form === 'cruise') {   // [2026-12-12] 巡航のクイック回避（機体から見た左右・上下へ横滑り）
      _qd.set(inp.dodge.x, inp.dodge.y, 0).applyQuaternion(player.quat);
      if (player.dodge(_qd)) { flog.event({ type: 'move', name: 'dodge' }); ace.kick('dodge'); particles.emit(_thrP.copy(player.pos).addScaledVector(_qd, -6), _thrV.copy(_qd).multiplyScalar(-70).add(player.vel), 12, 26, THR_COL, 0.8, 0.4); audio.whoosh(clamp(inp.dodge.x, -1, 1), 0.8); wingSay('player_dodge', 1, 0.35); input.rumble(0.25, 0.5, 160); shake.add(0.15); }
    }
    if (inp.drift) { player.drift = !player.drift; audio.beep(player.drift ? 700 : 1100, 0.09); }
    if (inp.barrel && player.startRoll(inp.barrel)) { audio.whoosh(-0.6 * inp.barrel, 0.5); input.rumble(0.1, 0.4, 200); if (chatty && Math.random() < 0.25) radio.say('roll', 1); }
    if (inp.qb && player.form === 'ms' && !player.xf) {
      player.inputDir(inp, _qd);
      const kick = findKick(_qd, true);
      // 入力が壁と平行・壁向き寄りなら、壁から離れる向きを足して「蹴って飛び出す」にする [2026-12-09]
      if (kick && _qd.dot(kickN) < 0.3) _qd.addScaledVector(kickN, 0.3 - _qd.dot(kickN) + 0.4).normalize();
      const r = player.quickBoost(_qd, kick ? { n: kickN } : null);
      if (r && tut) tut.event(r);
      if (r === 'kick') {
        ace.kick('kick'); mlog('WALL KICK', 'k');
        audio.impact(0.75); audio.thrPulse(0, 1); shake.add(0.55); input.rumble(1, 0.6, 220);   // [2026-12-12] QB の音を差し替え
        particles.emit(kickP, _v.copy(kickN).multiplyScalar(18), 26, 70, dustCol, 1.6, 1.1);
        particles.emit(kickP, _v.set(0, 0, 0), 60, 30, new THREE.Color(3, 2, 1), 0.4, 0.35);
      } else if (r === 'qb') {
        ace.kick('qb'); mlog('QUICK BOOST');
        audio.thrPulse(-0.6 * clamp(_v.copy(_qd).applyQuaternion(_q.copy(player.quat).invert()).x, -1, 1), 1); shake.add(0.3);   // [2026-12-13] QB の音＝スラスターと同じ噴射音 input.rumble(0.55, 0.5, 140);   // [2026-12-12 試遊] うるさい点火音→ガスの噴射音
      } else audio.beep(380, 0.08, 0.04);
    }
    S.pPrev.copy(player.pos); _emV.copy(player.vel); _emQ.copy(player.quat);   // [EMBER G5]
    // 照射体制（チャージ中・照射中）は動けない：向きだけ変えられる。速度は素早く0へ、変形・ブースト・ドリフトも止める [2026-12-09 夜]
    // [2026-12-13] 地上で A（上へのメインスラスター）を押した瞬間：ジャンプのように地面から飛び上がる
    if (inp.jump && player.form === 'ms' && !player.xf && groundUp(_gn)) {
      player.vel.addScaledVector(_gn, -Math.min(0, player.vel.dot(_gn))).addScaledVector(_gn, FLIGHT.jumpSpeed || 110);
      if (S.stick) { S.stick = null; S.stickCd = 0.8; }
      if (S.surfN) { S.surfN = null; if (S.stageHost && S.stageHost.surface) S.stageHost.surface.on = false; } // [STAGE G18]
      S.gv = 0; mlog('JUMP', 'k'); audio.thrPulse(0, 1); shake.add(0.2); input.rumble(0.45, 0.35, 180);
      particles.emit(_thrP.copy(player.pos).addScaledVector(_gn, -(PLAYER_R + 1)), _thrV.copy(_gn).multiplyScalar(-40), 22, 40, dustCol, 1.2, 0.7);
    }
    const lzLock = weapons.locked();
    if (lzLock) {
      const v0 = _lockV.copy(player.vel);
      player.update(dt, Object.assign(_lockInp, inp, { boost: false, xform: false, drift: false, barrel: 0, side: 0, thrSet: null, qb: false, throttleDelta: 0, land: false }));
      player.vel.copy(v0).multiplyScalar(Math.exp(-dt * 5)); player.pos.copy(S.pPrev).addScaledVector(player.vel, dt);
    } else
    player.update(dt, inp);
    if (shoot) shoot.afterPilot();   // [2026-12-16] 撮影ツールの再生：自機を記録どおりの位置・向きへ
    if (inM1()) mission.applyPin(player);   // [2026-12-15] 砲台戦：給電から発射まで、砲の真横で機首を核に向けたまま
    if ((ember && ember.autoOn) || (descent && descent.autoOn)) { player.pos.copy(S.pPrev); player.vel.copy(_emV); player.quat.copy(_emQ); S.gv = 0; }   // [EMBER G5] [EMBER G7] 自動帰還・自動降下の間は、操作で動かさない
    {   // [2026-12-12] 止まる時の逆噴射：ブレーキを踏んだ瞬間に機首の前へ噴き、速いうちは細く噴き続ける
      const spd = player.vel.length(), fw = _thrR.set(0, 0, -1).applyQuaternion(player.quat);
      if (player.brake && !S.brkPrev && spd > 120) {
        for (const sgn of [1, -1]) { _thrV.set(sgn, 0, 0).applyQuaternion(player.quat); particles.emit(_thrP.copy(player.pos).addScaledVector(fw, 7).addScaledVector(_thrV, 4), _thrV.multiplyScalar(18).addScaledVector(fw, 85).add(player.vel), 10, 18, THR_COL, 0.75, 0.45); }
        audio.whoosh(0, 0.6); shake.add(0.12); input.rumble(0.3, 0.2, 220);
      } else if (player.brake && spd > 90 && Math.random() < dt * 30) {
        particles.emit(_thrP.copy(player.pos).addScaledVector(fw, 7), _thrV.copy(fw).multiplyScalar(60).add(player.vel), 8, 2, THR_COL, 0.55, 0.3);
      }
      S.brkPrev = player.brake;
    }
    for (const e of player.events) {
      if (e === 'nitroStart') { ace.kick('boost'); audio.sfx('missile_launch_03', 1, 0, 0.7); shake.add(0.4); input.rumble(0.8, 0.5, 500); }   // [2026-12-15] A のブースト：低く太い噴射音（既存の素材をゆっくり鳴らす）
      if (e === 'boostStart') { ace.kick('boost'); mlog('BOOST ON'); audio.boostKick(); shake.add(0.28); input.rumble(0.5, 0.3, 250); }
      if (e === 'overheat') { mlog('BOOST OVERHEAT', 'w'); } // AIの節約助言・枯渇の発話は出さない（ゲージ切れは大事ではない）
      if (e === 'xformStart') { audio.transform(player.xf.to === 'ms'); shake.add(0.2); input.rumble(0.3, 0.2, 450); S.xfFlash = 1; director.notify('xform', { mode: player.xf.to === 'ms' ? 'ms' : 'cruise' }); mlog(`XFORM > ${player.xf.to === 'ms' ? 'AF' : 'OF'}`, 'k'); } // [CINE G23] [2026-12-15] 本人「トランスフォームの演出もクソダサいから不要」：初めての変形でカメラを回すスロー場面（space_shots の D-01）は呼ばない。変形そのものはそのまま
      if (e === 'xformEnd') { flog.event({ type: 'move', name: 'xform' }); ace.kick('xform'); mlog('XFORM LOCK', 'k'); audio.impact(0.45); audio.sfx('metal_clank_01', 0.45, 0, 1.1);   /* [2026-12-15] 変形の噛み合う金属音 */ shake.add(0.35); input.rumble(0.8, 0.3, 160); }
      if (e === 'flip') {   // [2026-12-12] クイックターン：左右の姿勢制御スラスターが逆向きに噴く
        flog.event({ type: 'move', name: 'quickTurn' });   // [2026-12-15] 出撃記録
        ace.kick('flip'); mlog('QUICK TURN'); const rt = _thrR.set(1, 0, 0).applyQuaternion(player.quat);
        for (const sgn of [1, -1]) particles.emit(_thrP.copy(player.pos).addScaledVector(rt, sgn * 6), _thrV.copy(rt).multiplyScalar(sgn * 55).add(player.vel), 14, 22, THR_COL, 0.7, 0.45);
        audio.whoosh(0, 0.7); audio.impact(0.25); shake.add(0.25); input.rumble(0.35, 0.6, 300); }
    }
    // [2026-12-13] 地上の姿勢制御：足の方（機体の下）がゆっくり地面へ向かう。ロール・ピッチを入れている間は効かせない（操作が勝つ）
    if (player.form === 'ms' && !player.xf && !player.flip && !rotInput(inp) && groundUp(_gn)) alignUp(_gn, 1 - Math.exp(-(FLIGHT.groundAlign || 1.2) * dt));
  }

  // ---------------------------------------------------------------- landing autopilot
  function startLanding(kind) {
    player.form = 'cruise'; player.xf = null; player.qb = null; player.flip = null;
    if (rescue) rescue.reset();   // [RESCUE G10]
    if (kind === 'auto') {
      const wps = []; const side = player.pos.x >= 0 ? 1 : -1;
      if (player.pos.z < 700) { wps.push(V(side * 430, 240, clamp(player.pos.z, -800, 700)), V(side * 430, 240, 1500)); }
      wps.push(V(0, 120, 1350));
      S.land = { phase: 'nav', wps };
      radio.say('rtb_start', 3, true);
    } else {
      S.land = { phase: 'roll', v: Math.max(40, -player.vel.z) };
      radio.say('rtb_manual', 3, true); audio.clunk(); shake.add(0.3);
    }
    S.mode = 'landing'; S.t = 0; player.drift = false;
  }
  const lookQ = (dir, up = V(0, 1, 0)) => _q.setFromRotationMatrix(_m.lookAt(V(0, 0, 0), dir, up));

  function updateLanding(dt) {
    const L = S.land;
    player.prevVel.copy(player.vel);
    if (L.phase === 'nav' || L.phase === 'glide') {
      const tgt = L.phase === 'nav' ? L.wps[0] : V(0, CARRIER.deckY + MS_STAND_H + 3, 285);
      const dir = _v.copy(tgt).sub(player.pos); const dist = dir.length(); dir.normalize();
      if (L.phase === 'glide') dir.lerp(V(0, 0, -1), 0.35).normalize();
      player.quat.slerp(lookQ(dir), 1 - Math.exp(-2.4 * dt));
      const spd = L.phase === 'nav' ? 240 : clamp(70 + dist * 0.12, 85, 200);
      const fwd = _v2.set(0, 0, -1).applyQuaternion(player.quat);
      player.vel.lerp(fwd.multiplyScalar(spd), 1 - Math.exp(-2.5 * dt));
      player.pos.addScaledVector(player.vel, dt);
      if (L.phase === 'nav' && dist < 140) { L.wps.shift(); if (!L.wps.length) L.phase = 'glide'; }
      if (L.phase === 'glide' && player.pos.z < 300 && Math.abs(player.pos.y - (CARRIER.deckY + MS_STAND_H + 3)) < 12) {
        L.phase = 'roll'; L.v = Math.max(60, -player.vel.z); audio.clunk(); shake.add(0.35);
      }
    } else if (L.phase === 'roll') {
      L.v = Math.max(0, L.v - 70 * dt);
      player.pos.x = damp(player.pos.x, 0, 3, dt); player.pos.y = damp(player.pos.y, CARRIER.deckY + MS_STAND_H, 6, dt);
      player.quat.slerp(_q.identity(), 1 - Math.exp(-4 * dt));
      player.vel.set(0, 0, -L.v); player.pos.addScaledVector(player.vel, dt);
      if (L.v <= 0) { L.phase = 'stop'; L.t = 0; if (!inM1()) { wing[0].park(CARRIER.catX[1], CARRIER.catStartZ, DECK_POS_Y); wing[1].park(CARRIER.catX[1], CARRIER.catStartZ + 55, DECK_POS_Y); } /* [2026-12-16] 僚機も自分で待機位置へ降りる */ S.returned = true; flogEnd('landed'); if (!inM1()) radio.say('landed', 3, true); mlog(`REARM ― MISSILE ×${AMMO.limit ? MISSILE.salvos : '∞'}`, 'g'); audio.success(1200); }   // [2026-12-16] 補給完了は成功音   // [2026-12-10] 補給（実際の補充は次の setupLaunch の weapons.reset）
    } else if (L.phase === 'stop') {
      L.t += dt; player.vel.set(0, 0, 0);
      // [2026-12-16] 本人「フリーフライトから帰還したら次のミッション（タイトルコール）ていう流れにして」：
      // 任務のあとの自由飛行から着艦したら、各話の並び（episodes.js、開発者モードでは開発中の話も入れた並び）で次の話のタイトルから始める。
      // 次の話が無いとき（NO ORDERS＝最後のフリーフライト）は今まで通り甲板に残る
      if (!inM1() && L.t > 2.2 && !L.next) {
        const nx = !(ember && ember.active) && curStart() !== 'free' ? nextEpOf(S.episode) : null;
        if (nx) { L.next = true; tlog.note('next', nx.id); entered = false; epGo(nx.id); }
      }
      if (L.next) { /* 次の話のタイトルへ。暗転のあと各話の入口が甲板から始め直す */ }
      else {
      // [2026-12-16] 帰艦のあとは暗転せず、止まった所からそのまま歩いてカタパルトへ（初回任務は結果を出すので今まで通り暗転）
      if (!inM1() && L.t > 2.2) { _v.set(0, 0, -1).applyQuaternion(player.quat); S.taxiFromNext = { x: player.pos.x, z: player.pos.z, yaw: Math.atan2(-_v.x, -_v.z) }; }
      if (inM1() && L.t > 2.5) fade(true);
      if (L.t > (inM1() ? 3.6 : 2.2)) {
        if (inM1()) { if (!mission.resultShown && !L.res) { L.res = true; fade(false); mission.showResult(() => { mission.leave(); setupLaunch(); fade(false); }); } if (input.gpHit.a) mission.closeResult(); }   // [2026-12-11] 初回任務：結果を出す
        else { setupLaunch(); fade(false); if (flogLast && flogLast.reason === 'landed' && !S.flogShown) { S.flogShown = flogLast; flogPanel.show(flogLast); } }   // [2026-12-15] 出撃記録：甲板に戻ったら表示（初回任務は任務の結果を出すので出さない）
      }
      }
    }
    player.angVel.set(0, 0, 0);
    player.boosting = false; player.brake = L.phase === 'roll';
    player.postStep(dt);
  }

  // ---------------------------------------------------------------- per-frame logic
  function updateGame(dt) {
    const inp = input.out; // frame() で毎フレーム poll 済み
    S.t += dt;
    if (S.story && S.story.active) { S.story.update(dt); if (S.storyPanel) S.storyPanel.update(dt); }   // [2026-12-16] ストーリーボード（?board= のときだけ）
    let warn = '', prompt = '';

    // global keys
    // [2026-12-09] 視点切り替えは廃止（利用者の希望：主観＝コックピット視点のみ）。S.view は常に 'cockpit'
    if (input.hit('KeyN')) { radio.setVoice(!radio.voiceOn); if (AIV) { AIV.enabled = radio.voiceOn; if (!radio.voiceOn) AIV.stop(); } audio.beep(radio.voiceOn ? 1300 : 600); }
    if (input.hit('KeyH')) $('help').classList.toggle('hidden');
    if (input.hit('KeyP')) mlog('画質：' + quality.label(quality.cycle()), 'g');

    if (S.lift && S.lift !== 'pending' && S.mode !== 'prep') { S.lift.end(); S.lift = null; cockpit.setSeq(null); cockpit.setPanelBoot(1); }   // [2026-12-19] 発進・場面を離れたら片付ける
    if (S.mode === 'prep') {
      if (S.keepBoot) { cockpit.setBoot(1.07); S.bootSnd = S.said1 = true; }   // [2026-12-16] 帰艦のあと：計器はついたまま（起動の音・無線はなし）
      else cockpit.setBoot(clamp((S.t - 0.4) / 2.0, 0, 1) * 1.07);
      if (S.t > 0.4 && !S.bootSnd) { S.bootSnd = true; audio.beep(600, 0.4, 0.04); }
      if (S.t > 0.6 && !S.said1) { S.said1 = true; radio.say('boot', 2, true); }
      // [2026-12-16] 甲板を歩いてカタパルトへ（js/taxi.js）。ブーストを押している間は早足。着いたら一度離してから発進
      if (S.taxi === 'pending') { S.taxi = new DeckTaxi([CARRIER.catX[0], CARRIER.catStartZ], DECK_POS_Y, S.taxiFrom); S.taxiFrom = null; S.taxiDoneT = 0; player.pos.x = S.taxi.pos.x; player.pos.z = S.taxi.pos.z; player.quat.copy(S.taxi.quat); }
      if (S.taxi && !S.taxi.done) {
        const ev = S.taxi.update(dt, !!inp.boost);
        player.vel.set(S.taxi.pos.x - player.pos.x, 0, S.taxi.pos.z - player.pos.z).divideScalar(Math.max(dt, 1e-4));
        player.pos.x = S.taxi.pos.x; player.pos.z = S.taxi.pos.z; player.pos.y = damp(player.pos.y, DECK_POS_Y, 4, dt); player.quat.copy(S.taxi.quat);
        if (ev.step) { audio.step?.(inp.boost ? 1 : 0.75); shake.add(inp.boost ? 0.045 : 0.03); }
        if (ev.arrived) { player.vel.set(0, 0, 0); player.pos.y = DECK_POS_Y; audio.clunk(); shake.add(0.12); S.taxiHold = !!inp.boost; S.taxiDoneT = S.t; }
      }
      if (S.lift === 'pending') { S.lift = lift.start(camera); S.taxiDoneT = 0; S.bootSnd = S.said1 = true; }   // 起動の音と「メイン動力起動」は段階に合わせて鳴らす
      if (S.lift) {   // [2026-12-19] 発艦イベント [2026-12-20] 段階ごとにじっくり（launch_lift.js）。Enter で甲板まで飛ばす
        const ev = S.lift.done ? null : S.lift.update(dt, input.hit('Enter') || input.hit('NumpadEnter'));
        player.pos.set(CARRIER.catX[0], S.lift.y, CARRIER.catStartZ); player.quat.identity(); player.vel.set(0, 0, 0);
        const q = S.lift.done ? null : S.lift.seq();
        cockpit.setSeq(q); cockpit.setBoot(q ? q.canopy : 1.07); if (!q) cockpit.setPanelBoot(1);
        if (ev && ev.step === 'os') audio.beep(520, 0.25, 0.035);
        if (ev && ev.sub != null && ev.sub < 5) { audio.beep(700 + ev.sub * 120, 0.12, 0.03); if (ev.sub === 4) radio.say('boot', 2, true); }   // 計器が一つ点くたびに短い音。レーダーで「メイン動力起動」
        const sayOk = !inM1() || mission.briefDone();   // SPEARPOINT では任務説明が終わっていれば
        if (ev && ev.step === 'video') { audio.beep(900, 0.3, 0.03); if (sayOk) radio.say('video_on', 2, true); }   // [2026-12-20] 「外部映像、表示開始。」
        if (ev && ev.step === 'order') { audio.clunk(); shake.add(0.08); input.rumble(0.2, 0.1, 300); if (sayOk) radio.say('lift_go', 2, true); }   // 昇降機の固定が外れる・管制「第1カタパルトへ上昇開始。」
        if (ev && ev.rise) { audio.beep(220, 0.5, 0.05); input.rumble(0.25, 0.15, 400); shake.add(0.06); }
        if (ev && S.lift.step === 'rise' && !S.lift.done) shake.add(dt * 0.04);
        if (ev && ev.arrived) { audio.clunk(); shake.add(0.12); S.taxiHold = !!inp.boost; S.taxiDoneT = S.t; }
      }
      if (S.taxiHold && !inp.boost) S.taxiHold = false;
      const taxiOK = (!S.taxi || (S.taxi.done === true && S.t - S.taxiDoneT > 0.6)) && (!S.lift || (S.lift.done && S.t - S.taxiDoneT > LIFT.deck)) && !S.taxiHold;
      if (S.t > 2.4 && taxiOK && !S.said2) { S.said2 = true; if (!inM1()) radio.say('launch_ready', 2, true); }
      if (inM1()) { mission.prepUpdate(dt); if (!mission.briefDone() && (input.hit('Enter') || input.hit('NumpadEnter'))) mission.skipBrief(); }   // [2026-12-11] 初回任務：甲板で艦長の語り（Enter で飛ばす）
      const emBrief = !(ember && ember.active) || ember.preLaunch(dt);   // [2026-12-15] EMBER LINE：発艦前の説明（救難信号まで）が終わってから発艦
      const ready = S.t > 3.0 && taxiOK && (!inM1() || mission.briefDone()) && emBrief;
      carrier.updateLights(dt, ready ? 'ready' : 'idle', 0);
      if (ready) prompt = 'SHIFT／RT（ブースト）でカタパルト発進';
      else if (!emBrief) prompt = '任務説明中…';
      if (inM1()) prompt = mission.prompt();
      if (!taxiOK && (!inM1() || mission.briefDone()) && emBrief) prompt = S.taxiHold ? 'ブーストを一度はなしてください' : S.lift ? (S.lift.done ? '発艦許可を待っています' : '発艦準備中　Enter で甲板まで飛ばす') : 'カタパルトへ移動中　SHIFT／RT（ブースト）で早足';
      player.throttle = clamp(player.throttle + inp.throttleDelta * dt * 0.6, 0, 1);
      player.prevVel.copy(player.vel); player.postStep(dt);
      if (ready && (inp.boost)) {
        S.mode = 'launch'; S.t = 0; S.launchDist = 0; audio.catapult(); input.rumble(0.7, 0.4, 2200); radio.say('launch_go', 3, true); shake.add(0.35);
        // [2026-12-15] 本人「最初のまま、すーっと出るのでいい」：甲板の横から撮る発艦の場面（space_shots の A-01）は呼ばない。発艦は最初の形のまま
        S.said1 = S.said2 = S.bootSnd = false; S.keepBoot = false; S.taxi = null; cockpit.setBoot(1.1);
      }
    } else if (S.mode === 'launch') {
      const a = 165 * smoothstep(0, 0.18, S.t);
      player.prevVel.copy(player.vel);
      player.vel.z -= a * dt; player.pos.addScaledVector(player.vel, dt);
      S.launchDist = CARRIER.catStartZ - player.pos.z;
      carrier.shuttle.position.z = player.pos.z;
      carrier.updateLights(dt, 'launch', S.launchDist / 700);
      player.throttle = 1; player.vibration = 1;
      player.postStep(dt);
      player.vibration = 1.4;
      if (player.pos.z < CARRIER.bowZ) {
        S.mode = 'flight'; S.t = 0; player.throttle = 0.8; shake.add(0.25);
        if (!S.range) flog.start({ episodeId: S.episode });   // [2026-12-15] 出撃記録
        bgm.set('flight');   // [2026-12-11 試遊] 曲は発艦したところから（流れていれば続ける）。[2026-12-13] 出撃準備の曲から飛行用の曲へ替わる
        S.wingSched = [[1.4, () => wing[0].launch()], [2.9, () => wing[1].launch()], [3.6, () => radio.say('wing_launch', 2, true)], [10, () => radio.say('formation', 2, true)], [16, () => radio.say('brief', 2, true)]];
        if (inM1()) { S.wingSched = [[1.4, () => wing[0].launch()], [2.9, () => wing[1].launch()]]; mission.onLaunched(); }   // [2026-12-11] 初回任務：僚機の無線は台本29行だけ
        if (CINE_DEMO && !cineDemoPlayed) { cineDemoPlayed = true; S.wingSched.push([6, () => cine.play([{ anchor: 'player', from: [-40, 6, -10], to: [-25, 4, 30], look: [0, 0, 0], fov: 45, dur: 3, cut: 'white' }, { anchor: 'player', from: [0, 60, -400], look: [0, 0, 0], fov: 14, dur: 3, cut: 'hard' }, { anchor: 'player', from: [12, -8, -30], look: [0, 0, -200], fov: 60, dur: 2.5, slow: 0.3, cut: 'black' }, { cockpit: true, dur: 0.1 }], { duck: 0.25, skippable: true, tag: 'cine_demo' })]); } // [CINE G21]
      }
    } else if (S.mode === 'flight' && S.range) {
      S.flightT += dt;
      if (input.hit('KeyR') || (input.gpHit.r3 && !input.r3Shot)) { setupRange(false); audio.beep(800, 0.1); }
      // 箱庭：近くの構造物だけ当たり判定に入れる／F4 でグリッド柄に切り替え（[Claude追記] 2026-12-09）
      if (range.update) range.update(player.pos);
      if (range.toggleGridSkin && input.hit('F4')) { const on = range.toggleGridSkin(); audio.beep(on ? 1300 : 700, 0.08); mlog(on ? 'GRID SKIN ON' : 'GRID SKIN OFF', 'i'); }
      pilot(dt, inp, false);
      physicsRange(dt);
      const padP = padGravity(dt);
      if (courseName) { const q = player.pos; prompt = `${range.label}　x ${Math.round(q.x)}  y ${Math.round(q.y)}  z ${Math.round(q.z)}${range.toggleGridSkin ? '　［F4］グリッド柄' : ''}`; }
      else { const sAlong = Math.round(RANGE_Z0 - player.pos.z); prompt = `コース ${sAlong} m　ゲート ${range.passed}/${range.gates.length}`; }
      if (padP) prompt = padP;
      if (tut && tut.active) { tut.update(dt); prompt = padP || ''; }
    } else if (S.mode === 'flight') {
      S.flightT += dt;
      // 箱庭：近くの構造物だけ当たり判定に入れる／F4 でグリッド柄 [2026-12-09]
      world.update(player.pos);
      if (input.hit('F4')) { const on = world.toggleGridSkin(); audio.beep(on ? 1300 : 700, 0.08); mlog(on ? 'GRID SKIN ON' : 'GRID SKIN OFF', 'i'); }
      for (let i = S.wingSched.length - 1; i >= 0; i--) if (S.t >= S.wingSched[i][0]) { S.wingSched[i][1](); S.wingSched.splice(i, 1); }
      if (S.t > 1.2 && carrier.shuttle.position.z < CARRIER.catStartZ) carrier.shuttle.position.z = Math.min(CARRIER.catStartZ, carrier.shuttle.position.z + 200 * dt);
      carrier.updateLights(dt, 'idle', 0);
      // actions
      if (inM1() && mission.noBoost) { inp.boost = false; inp.qb = false; inp.nitro = false; }   // [2026-12-15] A のブーストも RT 全開と同じく曳航中は使えない   // [2026-12-11] 曳航中はブーストなし
      pilot(dt, inp, true);
      if (inM1() && mission.speedCap > 0 && player.vel.length() > mission.speedCap) player.vel.setLength(mission.speedCap);   // 曳航の速さの上限（自動）
      if (inM1()) mission.collide(PLAYER_R, (dmg, pt) => hitPlayer(dmg, pt));   // [試遊の手直し] 道中の岩
      sweepWorld(dt);
      { const pp = padGravity(dt); if (pp) prompt = pp; }
      // [2026-12-11] ワープ：自由飛行では輪、行き先では帰りの輪を、自機がくぐったか
      warp.update(dt);
      let destWarn = '';
      if (S.stageHost) S.stageHost.update(dt); // [STAGE G14]
      if (S.dest) { destWarn = destPhysics(dt); if (!S.warping && warp.checkReturn(S.dest, S.pPrev, player.pos)) leaveDest(); }
      else if (!inM1() && !S.warping) { const hit = warp.check(S.pPrev, player.pos); if (hit) enterDest(hit.g, hit.dir); }
      const sf = S.stageHost && S.stageHost.surface; // [STAGE G18]（統合時：if/else を切っていたので else if の後ろへ移動）
      if (sf && sf.on && S.dest && player.form === 'ms' && !player.xf) { // [STAGE G18]
        player.pos.copy(sf.point).addScaledVector(sf.normal, PLAYER_R + 1.5).add(S.dest.base); // [STAGE G18]
        player.pos.addScaledVector(sf.vel, dt); // [STAGE G18]
        S.surfN = sf.normal; // [STAGE G18]
      } else S.surfN = null; // [STAGE G18]
      const dHome = player.pos.distanceTo(V(0, 0, 0));
      // manual deck capture
      const p = player.pos, fz = _v.set(0, 0, -1).applyQuaternion(player.quat).z;
      if (Math.abs(p.x) < 42 && p.y > CARRIER.deckY + 4 && p.y < CARRIER.deckY + 24 && p.z > -380 && p.z < 295 && player.speed < 120 && fz < -0.75) startLanding('manual');
      else if (inM1()) { mission.update(dt, 'flight'); prompt = mission.prompt() || prompt; }   // [2026-12-11] 初回任務：着艦は任務が始める（1.5km で自動）
      else if (dHome < 3000 && S.flightT > 20) {
        prompt = 'L／十字キー上：自動着艦';
        if (inp.land) startLanding('auto');
        if (S.flightT > 60 && S.time > S.offerT) { S.offerT = S.time + 120; radio.say('rtb_offer', 1); }
      } else if (inp.land) { audio.beep(400, 0.15); S.farT = 1.6; }
      if (S.farT > 0) { S.farT -= dt; prompt = '母艦から遠すぎます（3km以内で着艦できます）'; }
      if (descent && descent.active) prompt = EP_EMBER.descentStep(EPG, dt, prompt);   // [2026-12-13] EMBER LINE：降下の案内 → 大気圏突入 → 街の空へ（[2026-12-16] 中身は js/episodes/ember_line.js）
      if (ember && ember.active) prompt = ember.update(dt, prompt);   // [EMBER 骨組み]
      wing[0].calm = !!(ember && ember.active && (ember.phase === 'discover' || ember.phase === 'return'));   // [2026-12-15] 雲を抜けた後のしっとりした場面では、ハルの曲芸を止める
      // boundary
      const dist = player.pos.length();
      if (S.dest) { if (destWarn) warn = destWarn; }   // [2026-12-11] 行き先の中は、行き先の空域（DEST_R）で見る
      else {
      if (dist > FIELD_R && !inM1()) { warn = 'LEAVING AREA'; radio.say('leave', 3); }   // 初回任務の敵基地は FIELD_R の少し外にある
      if (dist > FIELD_R + 1500) player.vel.addScaledVector(_v.copy(player.pos).normalize(), -160 * dt);
      }
      // zone callouts
      const cl = field.clusterAt(player.pos);
      if (cl && !cl.announced && !inM1()) { cl.announced = true; S.denseT = S.time; radio.say('dense', 2); setTimeout(() => (cl.announced = false), 180000); }
      if (!inM1()) field.hulks.forEach((h, i) => { if (!S.hulkSaid.has(i) && h.group.position.distanceTo(player.pos) < 700) { S.hulkSaid.add(i); S.hulkT = S.time; if (i === 0 || S.hulkSaid.size === 1) radio.say('hulk', 2); } });
      // chatter
      { const tk = wing[0].travelK; if (tk > 0.6 && !S.travelSaid) { S.travelSaid = true; wingSay('travel_start', 1); } else if (tk < 0.2) S.travelSaid = false; }   // [2026-12-13] 移動の隊形（ハル前・リン後ろ）に入った
      if (player.hull < 35) { if (!S.hullLowSaid) { S.hullLowSaid = true; wingSay('hull_low', 2); } } else if (player.hull > 50) S.hullLowSaid = false;
      if (!radio.busy() && !inM1() && !(ember && ember.active)) { S.chatT -= dt; if (S.chatT <= 0) { S.chatT = 45 + Math.random() * 40; radio.say('chatter', 1); } }
      if (player.hull <= 0) {
        S.mode = 'down'; S.t = 0; flogEnd('down'); explosions.spawn(player.pos.clone(), 14, 'blue'); feel.blast(player.pos, 1.3); audio.explosion(1.3); shake.add(1); // [CINE G22]
        radio.clear(); radio.say('down', 3, true); S.downPos = player.pos.clone();
        if (S.stageHost) { S.stageHost.dispose(); S.stageHost = null; } // [STAGE G14]
        if (rescue) rescue.reset();   // [RESCUE G10]
      }
    } else if (S.mode === 'landing') {
      carrier.updateLights(dt, 'idle', 0);
      updateLanding(dt);
      if (inM1()) mission.update(dt, 'landing');
      prompt = !S.land ? '' : S.land.phase === 'stop' ? '帰還完了' : '自動着艦中…';
    } else if (S.mode === 'over') {
      player.vel.multiplyScalar(Math.exp(-dt * 0.8)); player.pos.addScaledVector(player.vel, dt);
      for (let i = S.overBooms.length - 1; i >= 0; i--) { const b = S.overBooms[i]; if (S.t >= b.t) { explosions.spawn(b.p, b.s); audio.explosion(0.7); shake.add(0.4); S.overBooms.splice(i, 1); } }
      if (S.t > 2) $('over').className = 'on ready';
      if (S.t > 2 && (S.overClick || input.hit('Enter') || input.hit('NumpadEnter') || input.gpHit.a)) restartAfterOver();
    } else if (S.mode === 'down') {
      player.vel.multiplyScalar(Math.exp(-dt)); player.pos.addScaledVector(player.vel, dt);
      prompt = '機体大破 ― 予備機で再出撃します';
      if (S.t > 4.2) fade(true);
      if (S.t > 5.2) { setupLaunch(); fade(false); }
    }

    // warnings
    if (S.mode === 'flight') {
      if (player.hull < 35) warn = 'HULL CRITICAL';
      else if (player.shield < 25 && player.sinceHit < 6) warn = 'SHIELD LOW';
      else if (player.boostLock) warn = warn || 'BOOST OVERHEAT';
      if (dThr.length && dThr[0].dist < 1200) warn = warn || `${dThr[0].label || 'DRONE'} ${clockJa(dThr[0].bearing)} ${Math.round(dThr[0].dist)}m`;   // [2026-12-11] 向かってくる敵ドローン
      if (S.impactT > 0) warn = warn || 'IMPACT';
    }
    S.impactT -= dt;
    audio.warning(S.mode === 'flight' && player.hull < 35);
    radioEpUpdate(dt, warn);

    // wingmen（レーザーのチャージ中・照射中は射線から退避）
    const ll = S.mode === 'flight' ? weapons.laserLine() : null;
    for (const w of wing) { w.avoid = ll; w.update(dt, player, field, camera.position, w.role === 'rin' && S.mode === 'flight' ? collectRinFoes() : null); } // [G8]
    if (rescue && S.mode === 'flight') { try { rescue.update(dt); } catch (e) { console.error('[RESCUE] 止めました', e); try { rescue.reset(); } catch (_) {} rescue = null; } }   // [RESCUE G10] [作業側] イベントの不具合で飛行を止めない

    if (descent && descent.autoOn) { warn = ''; prompt = ''; } // [EMBER G7]
    // [2026-12-26] ORBITAL-STARTUP-UI-01: move only the launch cinematic skip hint out of the central prompt.
    let skipHint = '';
    if (S.mode === 'prep' && S.lift && S.lift !== 'pending') { const m = /^(.*?)[\s\u3000]*[（(]?(Enter で[^）)]*)[）)]?$/.exec(prompt || ''); if (m) { prompt = m[1]; skipHint = m[2]; } }
    if (skipHint !== S.skipHint) { S.skipHint = skipHint; const e = $('skiphint'); if (e) { e.textContent = skipHint; e.classList.toggle('hidden', !skipHint); } }
    S.warn = warn; S.prompt = prompt;
  }

  // ---------------------------------------------------------------- camera
  function updateCamera(dt) {
    const sh = shake.update(dt).multiplyScalar(cmfK('shake'));   // [2026-12-15] 演出の強さ
    const boostK = player.boosting ? 1 : 0;
    if (window.__camOverride) { window.__camOverride(camera); cockPass.enabled = false; playerModel.visible = true; return; }
    if (shoot) shoot.beforeCamera();   // [2026-12-16] 撮影ツールの再生
    if (descent && descent.applyCamera && descent.applyCamera(dt, camera, player, wing, sh, cockpit, { cockPass, playerModel, S })) { camera.updateMatrixWorld(); return; } // [EMBER G7]
    if (S.title) {
      const a = S.time * 0.045;
      camera.position.set(Math.sin(a) * 820 - 150, 140 + Math.sin(S.time * 0.11) * 50, Math.cos(a) * 820 + 60);
      camera.lookAt(0, 30, -60);
      camera.fov = 50; camera.updateProjectionMatrix();
      cockPass.enabled = false; playerModel.visible = true;
      return;
    }
    if (S.mode === 'down') {
      const a = S.t * 0.4;
      camera.position.copy(S.downPos).add(_v.set(Math.sin(a) * 90, 30, Math.cos(a) * 90));
      camera.lookAt(S.downPos); cockPass.enabled = false; playerModel.visible = false;
      return;
    }
    const msK = player.xf ? (player.xf.to === 'ms' ? player.xf.t / FLIGHT.transformTime : 1 - player.xf.t / FLIGHT.transformTime) : player.form === 'ms' ? 1 : 0;
    const targetFov = (S.view === 'cockpit' ? 72 : 65) - msK * 6 + (boostK * 7 + (player.nitroT > 0 ? 6 : 0) + (player.qb ? 5 : 0) + (S.mode === 'launch' ? 6 : 0)) * cmfK('zoom');   // [2026-12-15] 演出の強さ：押し出しの分だけ弱める
    S.fov = damp(S.fov, targetFov, 4, dt);
    camera.fov = S.fov + ace.fovKick * cmfK('zoom'); camera.updateProjectionMatrix();   // [2026-12-13] 押し出し（acefx.js）
    cockpit.camera.fov = S.fov + ace.fovKick * cmfK('zoom'); cockpit.camera.updateProjectionMatrix();
    {   // [2026-12-15] 本人「右スティックは視点移動、アサルトと違って移動はしない、視点だけ移動」：巡航（Xbox）の右スティックで見回す（離すと正面へ戻る）
      const io = input.out, on = S.mode === 'flight' && !S.title && player.form === 'cruise' && !cine.locked;
      if (ember && ember.forcedOn && S.mode === 'flight' && !cine.locked) {   // [2026-12-16] 本人「全部強制で繋げて。ただ、視点移動は自由にさせて」：強制移動中は右スティック・マウス・矢印・スマホの左スティックのどれでも見回せる（大きめ。離すと正面へ戻る）
        const yx = io.lookX ? -io.lookX : (io.yaw || (io.steer ? -(io.steerX || 0) : 0)), py = io.lookY ? -io.lookY : (io.pitch || 0);
        S.lkY = damp(S.lkY || 0, yx * 2.4, 5, dt); S.lkP = damp(S.lkP || 0, py * 1.1, 5, dt);
      } else {
      S.lkY = damp(S.lkY || 0, on ? -(io.lookX || 0) * 1.6 : 0, 6, dt); S.lkP = damp(S.lkP || 0, on ? -(io.lookY || 0) * 0.8 : 0, 6, dt);
      }
    }
    if (S.view === 'cockpit') {
      {   // [2026-12-13] 首の動き：飛行中は旋回・横滑りの先、着艦中は航路点・甲板の方を見る
        const L = S.land, landing = S.mode === 'landing' && L;
        const lt = landing && L.phase === 'nav' && L.wps[0] ? L.wps[0] : landing && L.phase === 'glide' ? _v.set(0, CARRIER.deckY, 285) : null;
        // [2026-12-14] 初回任務：砲の戦いの間は砲の方を見続ける。[2026-12-16] 給電中はリンも視界に入る向き、撃たれたハルは目で追う（mission_m1.js の lookTarget）
        const trk = inM1() && S.mode === 'flight' ? mission.lookTarget() : (emberLook() || (shoot && S.mode === 'flight' ? shoot.lookTrack() : null));   // [2026-12-16] 撮影：自動で見どころ（僚機・すれすれで過ぎる物）へ目線   // [2026-12-16] EMBER の強制移動中は見せたいもの（光を失うドローン等）の方へ
        headLook.update(dt, player, { active: !S.title && (S.mode === 'flight' || landing), target: lt, rolling: landing && (L.phase === 'roll' || L.phase === 'stop'), track: trk ? trk.pos : null, trackMax: trk ? trk.max : 1.3 });
        cockpit.lookYaw = headLook.outYaw + S.lkY; cockpit.lookPitch = headLook.outPitch + S.lkP;   // [2026-12-15] 右スティックの見回しを足す
        if (shoot) shoot.look(cockpit);   // [2026-12-16] 撮影ツールの再生：目線は記録どおり・正面
      }
      { const v0 = player.vibration; player.vibration = (v0 || 0) * cmfK('shake'); cockpit.updateHead(dt, player, sh); player.vibration = v0; }   // [2026-12-15] 演出の強さ：操縦席の細かい振動も「画面のゆれ」に合わせる
      camera.position.copy(EYE).add(cockpit.headPos).applyQuaternion(player.quat).add(player.pos);
      camera.quaternion.copy(player.quat).multiply(cockpit.headQuat);
      cockPass.enabled = !S.shootNoCockpit; playerModel.visible = false;   // [2026-12-16] 撮影ツール：操縦席なし（景色だけ）も選べる
    } else {
      chase.q.slerp(player.quat, 1 - Math.exp(-6 * dt));
      const back = 34 + boostK * 8 - (player.brake ? 5 : 0);
      {   // [2026-12-16] 外からの視点でも、EMBER の強制移動中は見せたいものの方へカメラを回す（見回しはその上に足す）
        const et = emberLook();
        let ty = 0, tp = 0;
        if (et) { _v.copy(et.pos).sub(player.pos).applyQuaternion(_q.copy(chase.q).invert()); ty = clamp(Math.atan2(-_v.x, -_v.z), -et.max, et.max); tp = clamp(Math.atan2(_v.y, Math.hypot(_v.x, _v.z)), -0.9, 0.9); }
        S.tkY = damp(S.tkY || 0, ty, 2.2, dt); S.tkP = damp(S.tkP || 0, tp, 2.2, dt);
      }
      const lkY = S.lkY + (S.tkY || 0), lkP = S.lkP + (S.tkP || 0);
      const cq = (Math.abs(lkY) + Math.abs(lkP) > 1e-4) ? _q.copy(chase.q).multiply(_lkQ.setFromEuler(_lkE.set(lkP, lkY, 0, 'YXZ'))) : chase.q;   // [2026-12-15] 右スティックの見回し：機体のまわりをカメラが回る
      camera.position.copy(_v.set(0, 8, back).applyQuaternion(cq)).add(player.pos);
      const look = _v2.set(0, 4, -70).applyQuaternion(cq).add(player.pos);
      _m.lookAt(camera.position, look, _v.set(0, 1, 0).applyQuaternion(chase.q));
      camera.quaternion.setFromRotationMatrix(_m);
      camera.quaternion.multiply(_q.setFromEuler(new THREE.Euler(sh.x, sh.y, sh.z)));
      cockPass.enabled = false; playerModel.visible = true;
    }
    camera.updateMatrixWorld();
  }

  // ---------------------------------------------------------------- render data
  let radarT = 0; const radar = [];
  // [2026-12-19] 本人「なんのためのレーダーだよ」：前は宇宙のがれき（岩・破片・トラス・太陽板・コンテナ・大きな残骸）だけを映し、敵も目標も出ていなかった。
  //   遊びに要るものだけにする：敵（撃てるもの全部＝tgtAll。ステージの敵・ドローン・艦隊・群れ・救援の敵）は赤、
  //   練習の的は黄緑の輪、案内の行き先（ステージの目印・初回任務の案内・EMBER LINE の緑の光）は橙の目印（範囲外は縁に寄せる）、
  //   ぶつかる大きな残骸（hulk）だけ薄く。小さながれきは出さない。僚機（青い三角）と母艦（黄色の四角）は今まで通り。
  //   5 コマに 1 回だけ集め、敵は近い順に RADAR_MAX まで（数が増えても重さは同じ）。?cockpit=old は前の中身。
  const RADAR_RANGE = 2500, RADAR_MAX = 120, _rObj = [];
  function radarPush(iq, pos, kind, r, clampEdge) {
    _v.copy(pos).sub(player.pos); const d2 = _v.lengthSq();
    if (d2 > RADAR_RANGE * RADAR_RANGE && !clampEdge) return false;
    _v.applyQuaternion(iq); radar.push({ x: _v.x, z: _v.z, y: _v.y, r, kind, d2 }); return true;
  }
  function radarContacts(iq) {
    if (!S.range) for (const it of field.items) { if (!it.dead && it.kind === 'hulk') radarPush(iq, it.pos, 'hulk', it.r); }
    const foes = []; const L = tgtAll.list;
    for (let i = 0; i < L.length; i++) {
      const t = L[i]; if (!t || t.alive === false || t.dead || !t.pos) continue;
      const d2 = t.pos.distanceToSquared(player.pos); if (d2 > RADAR_RANGE * RADAR_RANGE) continue;
      foes.push(t); t._rd2 = d2;
    }
    if (foes.length > RADAR_MAX) { foes.sort((a, b) => a._rd2 - b._rd2); foes.length = RADAR_MAX; }
    for (const t of foes) {
      const n = weapons.lockN ? (weapons.lockN.get(t) || 0) : 0;   // [2026-12-19] ロックした敵は印を変えて重ねた数も渡す
      if (radarPush(iq, t.pos, (t.tut || targets.list.includes(t)) ? 'tgt' : 'foe', t.r || 20)) { const c = radar[radar.length - 1]; if (n) c.lock = n; if (weapons._bmList.length && weapons._bmList.includes(t)) c.beam = 1; }   // beam：極太が当たる予告
    }
    // 案内の行き先（範囲外は縁へ）
    _rObj.length = 0;
    const sh = S.stageHost; if (sh && sh._markerOn && sh._markerPos) _rObj.push(sh._markerPos);
    if (inM1() && S.mode === 'flight') { const gp = mission.guidePos(); if (gp) _rObj.push(gp); }
    if (ember && ember.active && S.mode === 'flight' && ember.guideTarget) { const gt = ember.guideTarget(_emberGT); if (gt && gt.pos) _rObj.push(gt.pos); }
    for (const p of _rObj) radarPush(iq, p, 'obj', 0, true);
  }
  function mfdAlt() {   // [2026-12-20] 予備の高度計：地上の舞台では地面からの高さ、それ以外は null
    const D = S.dest; if (!D || !D.base) return null;
    const lx = player.pos.x - D.base.x, lz = player.pos.z - D.base.z, ly = player.pos.y - D.base.y;
    const sh = S.stageHost ? S.stageHost.groundAt(lx, lz, ly) : null, gh = D.ground ? D.ground(lx, lz, ly) : null, h = (sh != null && (gh == null || sh >= gh)) ? sh : gh;
    return h == null ? null : Math.max(0, ly - h);
  }
  function mfdData() {
    radarT -= 1;
    if (radarT <= 0) {
      radarT = 5; radar.length = 0;
      const iq = _q.copy(player.quat).invert();
      if (CENTER_RADAR_OLD) {   // ?cockpit=old：前のまま（宇宙のがれき全部）
        for (const it of (S.range ? [] : field.items)) {
          if (it.dead) continue;
          _v.copy(it.pos).sub(player.pos); if (_v.lengthSq() > 2500 * 2500) continue;
          _v.applyQuaternion(iq); radar.push({ x: _v.x, z: _v.z, y: _v.y, r: it.r, kind: it.kind });
          if (radar.length > 350) break;
        }
      } else radarContacts(iq);
    }
    const iq = _q.copy(player.quat).invert();
    const wingL = wing.filter(w => w.state !== 'docked').map(w => { const l = _v.copy(w.pos).sub(player.pos).applyQuaternion(iq); return { x: l.x, z: l.z }; });
    // [2026-12-10] 母艦の向き・姿勢は、下で _v/_v2 を使い回す前に数値で確定する（以前は上書きされた値が計器に渡っていた）
    _v2.copy(player.pos).negate().applyQuaternion(iq); const homeX = _v2.x, homeZ = _v2.z;
    _v.set(0, -1, 0).applyQuaternion(iq); const attPitch = Math.asin(clamp(_v.z, -1, 1)), attBank = Math.atan2(_v.x, -_v.y);
    // 360度モニター用の実測値
    const fwd = _v.set(0, 0, -1).applyQuaternion(player.quat), rgt = _v2.set(1, 0, 0).applyQuaternion(player.quat), upv = _m3.set(0, 1, 0).applyQuaternion(player.quat);
    const R2D = 180 / Math.PI, lv = _m4.copy(player.vel).applyQuaternion(iq), sp = player.speed;
    const ii = lastInp, ms = player.form === 'ms', bst = player.boosting ? 1 : 0, tg = S.thr;
    const tt = ms ? [Math.max(ii.fwd, bst), ii.rev, Math.max(ii.slideY, 0), Math.max(-ii.slideY, 0), Math.max(-ii.slideX, -ii.dash, 0), Math.max(ii.slideX, ii.dash, 0), Math.max(ii.roll, 0), Math.max(-ii.roll, 0)]
      : [Math.max(player.throttle * 0.7, bst), player.brake ? 1 : 0, Math.max(ii.pitch, 0), Math.max(-ii.pitch, 0), Math.max(ii.yaw, 0), Math.max(-ii.yaw, 0), Math.max(ii.roll, 0), Math.max(-ii.roll, 0)];
    for (let k = 0; k < 8; k++) tg[k] += (tt[k] - tg[k]) * 0.35;
    return {
      form: player.form, xf: !!player.xf, boosting: player.boosting,
      hdg: (Math.atan2(fwd.x, -fwd.z) * R2D + 360) % 360, pit: Math.asin(clamp(fwd.y, -1, 1)) * R2D, rol: Math.atan2(-rgt.y, upv.y) * R2D,
      aoa: sp > 5 ? Math.acos(clamp(_cp.copy(player.vel).divideScalar(sp).dot(fwd), -1, 1)) * R2D : 0, slip: sp > 5 ? Math.atan2(lv.x, -lv.z) * R2D : 0,
      rates: { x: player.angVel.x * R2D, y: player.angVel.y * R2D, z: player.angVel.z * R2D },
      gl: { x: player.accelLocal.x / 32, y: player.accelLocal.y / 32, z: player.accelLocal.z / 32 }, lv: { x: lv.x, y: lv.y, z: lv.z },
      pos: player.pos, prox: S.prox, time: S.time, thrust: ms ? Math.max(ii.fwd, bst) : Math.max(player.throttle, bst),
      qbReady: player.qbCd <= 0 && !player.boostLock && player.boost >= FLIGHT.qbCost, kick: S.kickAvail, thr: tg, perf: S.perf,
      radar, wing: wingL, home: { x: homeX, z: homeZ },
      pitch: attPitch, bank: attBank,
      speed: player.speed, g: player.g, drift: player.drift, throttle: player.throttle,
      shield: player.shield, hull: player.hull, boost: player.boost, boostLock: player.boostLock,
      warn: S.warn === 'IMPACT' ? '' : S.warn,
      // [2026-12-20] 予備計器・右の画面の武器の状態・僚機ランプ・高度（地上の舞台だけ。宇宙は null）
      wpn: { msl: weapons.lockTotal || 0, lz: weapons.lz.state === 'fire' ? 'FIRE' : weapons.lz.state === 'charge' ? 'CHG' : weapons.lz.cool > 0 ? 'COOL' : 'READY', heat: arms.ndHeat || 0, over: (arms.ndOver || 0) > 0, orb: arms.orbChg >= 0 ? 'CHG' + arms.orbLv : arms.orbCool > 0 ? 'COOL' : 'READY' },
      wingSt: wing.map(w => w.state), alt: mfdAlt(), onDeck: S.mode === 'prep' || S.mode === 'launch',
    };
  }

  const puffCol = new THREE.Color(1.4, 1.5, 1.7);
  function puff(ms) {
    const r = ms.userData.rcs; const o = r[Math.random() * r.length | 0];
    o.getWorldPosition(_v); _v2.copy(_v).sub(ms.position).normalize().multiplyScalar(25);
    particles.emit(_v, _v2, 6, 4, puffCol, 1.2, 0.35);
  }
  const ray = new THREE.Raycaster();
  function updateSunFlare() {
    _v.copy(camera.position).addScaledVector(SUN_DIR, 20000).project(camera);
    let vis = 0;
    if (_v.z < 1 && Math.abs(_v.x) < 1.3 && Math.abs(_v.y) < 1.3) {
      vis = 1 - smoothstep(0.85, 1.3, Math.max(Math.abs(_v.x), Math.abs(_v.y)));
      if (space.sunBehindEarth()) vis = 0;
      else if (!S.range) { ray.set(camera.position, SUN_DIR); ray.far = 3000; if (ray.intersectObjects(carrier.occluders, false).length) vis = 0; }
    }
    const u = finalPass.uniforms;
    u.sunVis.value = damp(u.sunVis.value, vis, 10, 1 / 60);
    u.sunPos.value.set(_v.x * 0.5 + 0.5, _v.y * 0.5 + 0.5);
  }

  // ---------------------------------------------------------------- loop
  let last = performance.now();
  const TEST = new URLSearchParams(location.search).has('test');
  if (TEST) { renderer.setPixelRatio(0.5); resize(); }
  const _dbs = new THREE.Vector2();
  let tlogCtxT = -1e9;   // [2026-12-15]
  function frame(now) {
    requestAnimationFrame(frame);
    tlog.frame(now); if (now - tlogCtxT > 5000) { tlogCtxT = now; tlog.setContext({ quality: quality.level, mode: S.mode, episode: S.episode || null, dest: S.dest && S.dest.gate ? S.dest.gate.d.id : null, fps: Math.round(S.perf.fps) }); }   // [2026-12-15] 不具合の控え
    const raw = (now - last) / 1000; let dt = Math.min(0.05, raw); S.rawDt = Math.min(0.1, raw > 0 ? raw : 0); last = now; // [CINE G22]
    const sf = shoot ? shoot.frameBegin(raw) : null;   // [2026-12-16] 撮影ツールの再生・書き出し：時間の進め方を決める（skip＝このコマは描かない）
    if (sf && sf.skip) return;
    // Location music follows the active scenery, never preloads while disabled.
    if (!S.destLoading) bgm.setLocation(!S.title && S.mode === 'flight' ? (S.dest?.gate?.d?.id || 'space') : null);
    bgm.update(Math.min(0.1, raw), radio.speaking() && !S.title && !S.paused);   // [2026-12-11 試遊] 声が鳴っているときだけ下げる
    if (touch) { touch.show(!S.title && !S.paused && !input.realPad); touch.setForm(player.form, S.mode); touch.setSet(input.wset || "A"); }
    if (raw > 0 && raw < 1) { const P = S.perf; P.fps += (1 / raw - P.fps) * 0.1; P.ms += (raw * 1000 - P.ms) * 0.1; }
    if (!S.paused && !TEST && !(shoot && shoot.fixedQuality)) quality.adapt(raw);   // [2026-12-13] スマホ：重さに合わせて解像度を自動で上下
    renderer.info.reset();
    if (input.hit('F3')) $('perf').classList.toggle('hidden');
    if (S._inr !== !!S.range) { S._inr = !!S.range; document.body.classList.toggle('inrange', S._inr); }   // 一時停止の「発艦へ」を出すか
    input.r3Shot = devMode();   // [2026-12-17] 開発者モードの間は R3＝試し撮りだけ（クイックターン・テスト場のやり直しはしない）
    input.poll(player.form);
    if (tut && !S.paused) tut.override(input.out);
    if (shoot) shoot.override(input.out);   // [2026-12-16] 撮影：お手本の自動操縦・記録の再生の入力
    if (devShot) devShot.frame(raw);   // [2026-12-17] 試し撮り（開発者モードだけ）
    if (input.hit('KeyB') || input.gpHit.left) { padmap.toggle(); hintT = 10; }
    if (input.hit('F2')) toggleUi();
    if (S.title) hintT = 12; else if (hintT > 0) hintT -= raw;
    $('hud').classList.toggle('hint', hintT > 0);
    padMenus();
    if (!S.paused) { if (rlogPanel.isOpen) rlogPanel.hide(); if (cmfPanel.isOpen) cmfPanel.hide(); if (tlogPanel.isOpen) tlogPanel.hide(); }   // [2026-12-15] 一時停止が解けたら、一時停止画面から開いた部品の画面も閉じる
    if (S.paused && S.syncCloudRow) S.syncCloudRow();
    if (S.paused && S.devMenu) S.devMenu.sync(); if (!S.paused && S.devMenu) S.devMenu.hide();   // [2026-12-16] 開発者メニュー   // [2026-12-15] 開発者モードの雲の切り替えは一時停止中だけ出す
    if (S.paused || window.__hold) dt = 0;
    cine.update(Math.min(0.1, raw), S.paused || !!window.__hold); dt *= cine.timeScale; // [CINE G21]
    epFrame.update(S.paused ? 0 : Math.min(0.1, raw)); if (epFrame.holding) dt = 0; // [CINE G24]
    if (sf && sf.dt != null) { dt = sf.dt; S.rawDt = sf.dt; }   // [2026-12-16] 撮影ツールの再生：記録の時間で進める（一時停止・演出のゆっくりは記録に入っている）
    if (shoot) shoot.advance(dt);
    if (protoCityG) protoCityG.userData.tick(S.time);
    simulate(dt);
    input.endFrame();
    if (shoot) shoot.afterSim(dt);   // [2026-12-16] 撮影：操作記録（開発者モード）
    { const st = (S.dest && S.dest.stage) || null;   // [2026-12-13] イカロスの舞台
      bgPass.enabled = !(S.dest && S.dest.space === false); // [STAGE G14]
      const sl = S.stageHost && S.stageHost.spaceLook; spaceLookPass.look = sl || null; spaceLookPass.enabled = !!(sl && bgPass.enabled && sl.active); // [STAGE G18]
      stagePass.stage = st; stagePass.enabled = !!st; mainPass.clearDepth = !st;
      if (st && !window.__noRender) st.update(dt, camera, S.dest.base, renderer.getDrawingBufferSize(_dbs).y); }
    if (!window.__noRender) composer.render();
    if (shoot) shoot.afterRender(dt);   // [2026-12-16] 撮影ツールの書き出し：描いた直後のコマを渡す
    if (devShot) devShot.afterRender();   // [2026-12-17] 試し撮り：描いた直後のコマを取る
    S.perf.calls = renderer.info.render.calls; S.perf.tris = renderer.info.render.triangles;
    S.perfT = (S.perfT || 0) + raw; if (S.perfT > 0.5) { S.perfT = 0; $('perf').textContent = `FPS ${S.perf.fps.toFixed(0)}  ${S.perf.ms.toFixed(1)}ms  draw ${S.perf.calls}  tri ${(S.perf.tris / 1000).toFixed(0)}k  px×${renderer.getPixelRatio()}   [F3]`; }
  }
  // パッドでのタイトル・一時停止・調整パネル操作
  const padNav = new PadNav();
  const MOD_ROOTS = '.flog-overlay, .tlog-root, .cmf-overlay, .rlog-backdrop, .dev-overlay';   // [2026-12-15] 追加部品の画面（Ⓑ・Ⓐで「閉じる」を押せる）
  function padMenus() {
    const g = input.gpHit;
    // [2026-12-14] 本人「メニューも全部コントローラーで選べるように」：手前に開いている画面から順に、十字キーで選んでⒶで押す・Ⓑで戻る（js/padnav.js）
    const lr = input.pad ? (input.pad.buttons[15]?.pressed || input.pad.axes[0] > 0.6 ? 1 : input.pad.buttons[14]?.pressed || input.pad.axes[0] < -0.6 ? -1 : 0) : 0;
    const over = padNav.pick([...document.querySelectorAll(MOD_ROOTS), $('kcfg'), $('qsel'), $('miniBrief'), $('courses'), $('warps')]);   // [2026-12-15] 追加部品の画面がいちばん手前
    if (over) { padNav.update(over, g, lr); return; }
    if (S.title) {
      if (!S.epOpen) { if (startBtn.disabled) padNav.clear(); else padNav.update($('title'), g, lr, startBtn); return; }
      padNav.clear();
      if (S.epOpen) {   // [2026-12-13] 各話選択：十字キー上下で選ぶ、Ⓐで決定、Ⓑで閉じる
        const eb = [...$('episodes').querySelectorAll('.epbtn')].filter(x => x.style.display !== 'none'), en = eb.length;   // [2026-12-14] 開発者モードで隠した話は飛ばす   // [2026-12-13] 話の数は episodes.js の一覧から
        if (g.down) { S.epSel = (S.epSel + 1) % en; eb.forEach((b, i) => b.classList.toggle('sel', i === S.epSel)); }
        if (g.up) { S.epSel = (S.epSel + en - 1) % en; eb.forEach((b, i) => b.classList.toggle('sel', i === S.epSel)); }
        if (lr && !S.epLr) epSwap(); S.epLr = lr;   // [2026-12-27] 左右でストーリーモード／ミニゲーム
        if (g.a && !S.starting) { S.starting = true; epBtns[S.epSel].click(); }
        if (g.b) { $('epBack').click(); }
      }
      return;
    }
    if (tune && tune.open) {
      if (g.view || g.b) { tune.show(false); S.paused = false; $('pause').classList.add('hidden'); return; }
      if (g.up) tune.nav(-1); if (g.down) tune.nav(1);
      const lr = input.pad ? (input.pad.buttons[15]?.pressed ? 1 : input.pad.buttons[14]?.pressed ? -1 : 0) : 0;
      S.tuneRep = lr ? (S.tuneRep || 0) + 1 : 0;
      if (lr && (S.tuneRep === 1 || (S.tuneRep > 18 && S.tuneRep % 3 === 0))) tune.stepValue(lr);
      return;
    }
    if (g.view && S.range && tune) { if (input.locked) document.exitPointerLock(); tune.show(true); S.paused = true; $('pause').classList.remove('hidden'); return; }
    if (g.y && S.paused && S.range) { goLaunch(); return; }   // [2026-12-10] テスト場の一時停止中、Y で発艦へ
    if (g.menu) { S.paused = !S.paused; $('pause').classList.toggle('hidden', !S.paused); padNav.clear(); return; }
    if (S.paused && !$('pause').classList.contains('hidden')) padNav.update($('pause'), g, lr, null, () => { S.paused = false; $('pause').classList.add('hidden'); padNav.clear(); });
    else padNav.clear();
  }
  function simulate(dt) {
    S.time += dt;
    if (!S.title && dt > 0) updateGame(dt);
    if (!S.title && dt > 0) {
      const fl = S.mode === 'flight', io = input.out;
      // [2026-12-11 試遊の手直し] 極太レーザーは、初回任務をクリアするまで使えない（テスト場は使える）。初回任務の中は任務が決める（リンと接続した一撃だけ）
      // [2026-12-13] 細いレーザーは未クリアでも撃てる（極太だけ止める：lzThinOnly）。以前は細いのまで止まっていた
      if (!inM1()) { weapons.lzLock = false; weapons.lzThinOnly = thickLocked(epById(S.episode), { open: THICK_OPEN, range: S.range, m1Cleared: m1Cleared(), emberOk: !!(ember && ember.thickOk) }); /* [2026-12-14] 各話ごと（episodes.js の thick） */ weapons.lzState = ''; } else weapons.lzThinOnly = false;
      input.allowLaser = !weapons.lzLock; weapons.sel = input.sel || 'msl'; weapons.wset = input.wset || 'A';
      if (io.selDenied && fl) { audio.denied();   /* [2026-12-16] エラー音 */ mlog(inM1() ? 'LASER LOCKED ― リンの給電を待つ' : 'LASER LOCKED ― 初回任務のクリアで解放', 'w'); }
      if (io.selHit && fl) { weapons.flashSet(input.wset); audio.switchClick(input.wset === 'B', input.wset === 'B' ? 620 : 980); }   // [2026-12-16] スイッチの実録音に（B は低め）   // [2026-12-12] 武装セットの切替を大きく知らせる
      // [2026-12-12 試遊] セットA（拡散・ホーミング）は初回任務でも使える。攻撃①＝X、攻撃②＝A
      const ctrl = fl && !(descent && descent.autoOn) && !cine.locked; // [EMBER G7] // [CINE G21]
      const bladeUsed = arms.update(dt, player, ctrl ? { ndl: io.ndl, orb: io.orb, orbHeld: io.orbHeld, hit: io.atkHit } : null, camera.position); // [EMBER G7]
      weapons.update(dt, player, ctrl ? { laser: io.laser, msl: io.msl && !bladeUsed, mslHeld: io.mslHeld && !bladeUsed } : null, camera.position); // [EMBER G7]
      if (fl) { updateDirector(dt); seqUpdate(); }
      targets.update(dt);
      tutTargets.update(dt); // [G41]
      drones.update(dt, player, PLAYER_R, fl, (d) => {   // [2026-12-10] 体当たり
        explosions.spawn(d.pos.clone(), 12); drones.kill(d); audio.explosion(0.6); mlog('DRONE RAM', 'w'); hitPlayer(22, d.pos.clone(), 'drone');
      });
      hostiles.update(dt, player, PLAYER_R, fl, {   // [2026-12-13] 群れの体当たり・番機の光弾（当たると揺れと画面の乱れだけ。損傷はしない決まりのまま）
        ram: (d) => { explosions.spawn(d.pos.clone(), 8); hostiles.kill(d); audio.explosion(0.45); mlog('SWARM RAM', 'w'); hitPlayer(HOSTILE.swarm.ram, d.pos.clone(), 'drone'); },
        bolt: (p) => hitPlayer(HOSTILE.warden.bolt, p, 'enemy_fire'),
      });
      spaceShots.update(dt, fillSpaceShotsCtx()); // [CINE G23]
      if (fleetOn()) {   // [2026-12-12] 敵艦隊・敵機・敵の弾（当たると揺れと画面の乱れだけ）・僚機のライフル
        fleet.update(dt, player, PLAYER_R, (p) => hitPlayer(8, p, 'enemy_fire'), () => {
          mlog('ENEMY LAUNCH', 'w'); bgm.set('combat'); S.combatQuiet = 0;   // [2026-12-15] 戦闘開始の曲（Tear Down the Grid）
          radio.external({ s: 'AI', ja: '敵艦より発進、3機。', en: 'Launch detected from the enemy fleet. Three bandits.' }, null, true, true);
          wingSay('enemy_launch', 2, 0.7);   // [2026-12-13] 機体AIのあとに僚機が返す
        });
        if (bgm.scene === 'combat' && !(mission && mission.active)) {   // 初回任務の砲台戦の曲は任務が終わるまで続ける   // [2026-12-15] 6km 以内に敵機がいなくなって8秒たったら、飛行用の曲へ戻す
          S.combatQuiet = fleet.list.some(f => f.alive && f.pos.distanceToSquared(player.pos) < 36e6) ? 0 : (S.combatQuiet || 0) + dt;   // 6km より遠い敵は数えない（振り切った）
          if (S.combatQuiet > 8) bgm.set('flight');
        }
        wingGuns.update(dt, fl ? _haruOnly : [], fleet.list, (f, w) => { // [G8] ハル（L2）のみ従来のライフル
          explosions.spawn(f.pos.clone(), 14); fleet.kill(f); audio.explosion(0.5); mlog(`${w ? w.name : ''} SPLASH`, 'g');
          if (w) wingSay(w.name === 'L2' ? 'wing_kill_haru' : 'wing_kill_rin', 1);   // [2026-12-13] 前の1本ずつは radio.js の内蔵の台詞に移し、案の1つとして残した
        });
      }
      droneAlert(dt, fl);
      // [G8] リン（L3）の狙撃ビーム：宇宙空間（敵機・ドローン・群れ）および行き先（イカロスの街の群れ）で稼働
      const rinActive = fl && wing[1].state === 'formation' && !S.range && !inM1(); // [G8]
      rinSniper.update(dt, rinActive ? wing[1] : null, player, rinActive ? collectRinFoes() : null, (t) => { // [G8]
        tgtAll.kill(t); // [G8]
        feel.kill(t); // [CINE G22]
        mlog('L3 SNIPE', 'g'); // [G8]
        wingSay('wing_kill_rin', 1); // [G8]
      }, camera, S.dest ? rinBlocked : null); // [G8]
      _feelFoes.length = 0; // [CINE G22]
      if (fleet && fleet.list) { for (let i = 0; i < fleet.list.length; i++) if (fleet.list[i].alive) _feelFoes.push(fleet.list[i]); } // [CINE G22]
      if (drones && drones.list) { for (let i = 0; i < drones.list.length; i++) if (drones.list[i].alive) _feelFoes.push(drones.list[i]); } // [CINE G22]
      if (hostiles && hostiles.list) { for (let i = 0; i < hostiles.list.length; i++) if (hostiles.list[i].alive) _feelFoes.push(hostiles.list[i]); } // [CINE G22]
      _feelCtx.charging = weapons.lz.state === 'charge' && !!weapons.lz.full; // [CINE G22]
      feel.update(dt, S.rawDt || dt, _feelCtx); // [CINE G22]
      if (fl) updateWingShots(dt); // [CINE G25]
      if (fleetOn()) edgeArrows.update(camera, fleet.list, player.pos); else edgeArrows.hide();
      if (ember && ember.active && ember.phase === 'assault' && ember.used && S.mode === 'flight') cityArrows.update(camera, ember.used, player.pos); else cityArrows.hide();
      { const gp = inM1() && S.mode === 'flight' ? mission.guidePos() : null; if (gp) { _m1G[0].pos = gp; m1Arrows.update(camera, _m1G, player.pos); } else m1Arrows.hide(); }
      if (fleetOn() && fl) {   // [2026-12-13] 撃つ予告をしている敵のうち一番進んでいる1機の向きを、画面の縁の赤と警告音で知らせる（acefx.js）
        _thrQ.copy(camera.quaternion).invert();
        for (const u of fleet.list) if (u.alive && u.warnT > 0) ace.threat(_thrD.copy(u.pos).sub(camera.position).applyQuaternion(_thrQ), clamp(u.warnT / CB.warn, 0, 1));
      }
    }
    else if (S.title) { edgeArrows.hide(); cityArrows.hide(); m1Arrows.hide(); carrier.updateLights(dt, 'idle', 0); for (const w of wing) w.update(dt, player, field, camera.position); }
    field.update(dt);
    updateCamera(dt);
    if (cine.camera(camera, dt)) { cockPass.enabled = false; playerModel.visible = true; } // [CINE G21]
    if (ember && ember.camera(camera, dt)) { const ext = !!ember.returnExternal; cockPass.enabled = !ext; playerModel.visible = ext; } // [EMBER G9]
    if (!SHOW_OWN_ROBOT && !S.title) playerModel.visible = false;   // [2026-12-16] 本人「ロボットが見える演出基本不要。僚機は見えていい」：外から撮る場面（編隊・敵艦隊・降下・帰り道・ステージの場面）でも自機は映さない。タイトルの甲板はそのまま
    camera.updateMatrixWorld();
    if (!S.title) {
      document.body.classList.toggle('ms', player.xf ? player.xf.to === 'ms' : player.form === 'ms');
      document.body.classList.toggle('descent-cine', !!(descent && descent.autoOn)); // [EMBER G7]
      if ((S.frameN = (S.frameN || 0) + 1) % 4 === 0) S.prox = proxDist();
      let ka = false;
      if (S.mode === 'flight' && player.form === 'ms' && !player.xf) {
        player.inputDir(lastInp, _qd); ka = findKick(_qd, false) && player.qbCd <= 0;
      }
      S.kickAvail = ka;
      const ke = $('kick');
      if (ka) {
        _v.copy(kickP).project(camera); let kx = _v.x, ky = _v.y; if (_v.z > 1) { kx = -kx; ky = -ky; }
        const m = Math.max(Math.abs(kx) / 0.62, Math.abs(ky) / 0.7, 1e-6); if (m > 1 || _v.z > 1) { kx /= m; ky /= m; } // 画面外なら縁に寄せて方向を示す
        ke.style.display = 'block'; ke.style.transform = `translate(${(kx * 0.5 + 0.5) * innerWidth}px, ${(-ky * 0.5 + 0.5) * innerHeight}px)`;
      }
      else ke.style.display = 'none';
      padmap.update(player.form, input.pad, player.form === 'ms');
    } else { document.body.classList.remove('ms'); document.body.classList.remove('descent-cine'); } // [EMBER G7]
    // models & fx
    playerModel.position.copy(player.pos); playerModel.quaternion.copy(player.quat); playerModel.updateMatrixWorld();
    const pmode = S.mode === 'prep' && S.taxi && S.taxi.done === false ? 'stand' : S.title || S.mode === 'prep' ? 'crouch' : S.mode === 'launch' ? 'launch' : (S.mode === 'landing' && S.land && (S.land.phase === 'roll' || S.land.phase === 'stop')) ? 'stand' : 'fly';
    const pSt = { mode: pmode, angVel: player.angVel, boost: player.boosting || S.mode === 'launch', nitro: player.nitroT > 0, brake: player.brake && pmode === 'fly', throttle: player.throttle, speed: player.speed };
    poseMS(playerModel, dt || 0.016, pSt);
    // [G40] 巡航形態は戦闘機を見せる。変形の最初のフレームで切り替える（途中の動きはない）。発艦・着艦の停止・甲板・タイトルは人型
    const pForm = pmode === 'fly' ? (player.xf ? player.xf.to : player.form) : 'ms';
    setShownForm(playerModel, pForm);
    if (pForm === 'cruise') poseFlier(playerFlier, dt || 0.016, pSt);
    for (const w of wing) w.showForm = pForm;   // 僚機は編隊中、自機と同じ形を見せる
    playerModel.updateMatrixWorld();
    const pNoz = pForm === 'cruise' ? playerFlier.userData.nozzles.main : playerModel.userData.nozzles.main;
    pTrails.forEach((tr, i) => { tr.intensity = 0; tr.update(dt, pNoz[i].getWorldPosition(_v), camera.position); });
    // RCS puffs (attitude verniers)
    if (dt > 0 && !S.title) {
      const rcsK = Math.abs(lastInp.pitch - S.prevInp.p) + Math.abs(lastInp.yaw - S.prevInp.y) + Math.abs(lastInp.roll - S.prevInp.r);
      S.prevInp.p = lastInp.pitch; S.prevInp.y = lastInp.yaw; S.prevInp.r = lastInp.roll;
      if (S.view === 'chase' && rcsK > 0.04 && Math.random() < 0.6) puff(playerModel);
      // [2026-12-09] スラスターの音：向きを変える入力の変化・回転・横や上下の加速に合わせて、小さく「プシュッ」と鳴る（主観でも聞こえる）
      if (S.mode === 'flight' || S.mode === 'landing') {
        _v.copy(player.vel).sub(S.rcsV || player.vel).divideScalar(dt).applyQuaternion(_q.copy(player.quat).invert());
        const lat = player.form === 'ms' ? 0 : Math.min(600, Math.hypot(_v.x, _v.y)), rot = player.angVel.length();   // [2026-12-15] 本人「アサルトで斜めと前を切り替えるたびにカチャカチョうるさい」：アサルトでは移動の加速では鳴らさない
        S.rcsAcc = (S.rcsAcc || 0) + rcsK * 4 + dt * (rot * 1.2 + lat / 60);
        S.rcsCd = (S.rcsCd || 0) - dt;
        if (S.rcsAcc >= 1 && S.rcsCd <= 0) {
          audio.rcs(clamp(0.15 + rcsK * 3 + rot * 0.25 + lat / 500, 0.1, 1), clamp(_v.x / 300 + (Math.random() - 0.5) * 0.6, -0.8, 0.8), true);   // [2026-12-15] 細かい方は合成の小さな音（クリクリ対策）
          S.rcsAcc = Math.random() * 0.3; S.rcsCd = 0.05 + Math.random() * 0.06;
        }
      }
      S.rcsV = (S.rcsV || V(0, 0, 0)).copy(player.vel);
      for (const w of wing) if (w.accel > 160 && Math.random() < 0.25) puff(w.model);
    }
    streaks.update(camera.position, S.mode === 'prep' || S.title ? _v.set(0, 0, 0) : player.vel);
    particles.update(dt); explosions.update(dt); collapse.update(dt);
    // lights
    sun.target.position.copy(camera.position); sun.position.copy(camera.position).addScaledVector(SUN_DIR, 1500);
    if (S.dest) { camera.position.sub(S.dest.base); space.update(dt, camera); camera.position.add(S.dest.base); } else space.update(dt, camera);   // [2026-12-11] 行き先でも宇宙の背景は本編と同じ見え方
    if (S.stageHost && S.stageHost.spaceLook) S.stageHost.spaceLook.applyCamera(); // [STAGE G18]
    S.glitch = Math.max(0, (S.glitch || 0) - dt * 1.5);
    cockpit.updateLighting(player.quat, SUN_DIR, S.mode === 'flight' && player.hull < 35, S.glitch * cmfK('noise'));   // [2026-12-15] 演出の強さ
    S.scrHit = Math.max(0, (S.scrHit || 0) - dt * 2.2); S.scrDmg = Math.max(0, (S.scrDmg || 0) - dt * 0.016);
    cockpit.screenFx(S.scrHit * Math.max(cmfK('noise'), 0.25), _scrDir, S.scrDmg);   // [2026-12-15] 演出の強さ：当たった向きの知らせは残す（最低25%）
    cockpit.updateControls(lastInp, player.throttle);

    if (!S.title && S.view === 'cockpit') cockpit.updateMFD(dt, mfdData());
    // post uniforms
    const u = finalPass.uniforms;
    u.time.value = S.time; u.glitch.value = S.glitch * cmfK('noise');   // [2026-12-15] 演出の強さ
    ace.update(dt, player.speed, player.boosting, !S.title && S.mode === 'flight', S.prox);   // [2026-12-13]
    {   // [2026-12-13] 首を振っているときは、速さの線を進む向きの画面位置から出す
      let cx = 0, cy = 0;
      if (headLook.k > 0.001 && player.speed > 15) {
        _v.copy(player.vel).normalize().multiplyScalar(3000).add(player.pos).project(camera);
        if (_v.z < 1) { cx = clamp(_v.x * 0.5, -0.35, 0.35) * headLook.k; cy = clamp(_v.y * 0.5, -0.35, 0.35) * headLook.k; }
      }
      u.spdC.value.set(cx, cy);
    }
    u.speedK.value = ace.speedK * cmfK('speedLines'); u.flashC.value.copy(ace.flashC).multiplyScalar(cmfK('flash'));   /* [2026-12-15] 演出の強さ */ u.thrK.value = ace.outK; u.thrDir.value.copy(ace.outDir);
    S.dmg = Math.max(0, S.dmg - dt * 1.6); u.dmg.value = S.dmg;
    u.gBlack.value = damp(u.gBlack.value, player.gSustain * 0.9, 5, dt || 0.016);
    u.blur.value = damp(u.blur.value, (player.boosting && !S.title ? 1 : S.mode === 'launch' ? 0.8 : 0) * cmfK('blur'), 6, dt || 0.016);   // [2026-12-15] 演出の強さ
    u.ca.value = 0.0012 + u.blur.value * 0.004 + S.dmg * 0.01;
    if (descent && descent.applyPost) descent.applyPost(u, bloom, space); // [EMBER G7]
    updateSunFlare();
    // audio
    if (audio.ready) audio.engine({ throttle: player.throttle, boost: player.boosting || S.mode === 'launch', brake: player.brake, speed: player.speed, on: !S.title && S.mode !== 'down' });
    if (audio.ready) {   // [2026-12-12 試遊] 左右スラスター（全開ほど強い）とロールの噴射音
      const thrOn = !S.title && !S.paused && S.mode === 'flight' && player.form === 'ms' && !player.boosting && !weapons.locked();
      const li = input.out, dk = thrOn ? Math.abs(li.dash || 0) : 0;
      audio.thruster(thrOn ? Math.sign(li.dash || 0) * Math.min(1, dk * 0.8 + dashFull(li.dash) * 0.4) : 0, thrOn ? Math.abs(li.roll || 0) * (0.6 + 0.4 * ((player.rollHold || 0) / FLIGHT.msRollSpool)) : 0, thrOn ? (li.mainThr || 0) : 0);   // [2026-12-13] 3つめ＝A の上へのメインスラスター
    }
    if (!S.title) {
      radio.update(dt);
      {   // [2026-12-13] スクリーン側：照準は機首の向き（首を振っても機体に付いたまま）。バイザー側：頭について少し遅れる
        let nx = innerWidth / 2, ny = innerHeight / 2;
        if (headLook.k > 0.001) {
          _noseV.set(0, 0, -3000).applyQuaternion(player.quat).add(player.pos).project(camera);
          if (_noseV.z < 1) { nx += _noseV.x * 0.5 * innerWidth * headLook.k; ny -= _noseV.y * 0.5 * innerHeight * headLook.k; }
          for (const el of [reticleEl, stickEl]) { el.style.left = `${nx}px`; el.style.top = `${ny}px`; }
          visorEl.style.transform = `translate(${headLook.visorX.toFixed(1)}px,${headLook.visorY.toFixed(1)}px)`;
          S.lookStyled = true;
        } else if (S.lookStyled) {
          S.lookStyled = false;
          for (const el of [reticleEl, stickEl]) { el.style.left = ''; el.style.top = ''; }
          visorEl.style.transform = '';
        }
        _nose.x = nx; _nose.y = ny;
      }
      weapons.hud(camera, S.mode === 'flight', _nose);
      arms.hud(input.sel || 'msl');
      if (!WEAPONS_OLD && ++_rdF % 3 === 0) { const d = S.mode === 'flight' ? weapons.aimDist(player) : Infinity, tx = d < Infinity ? (d >= 1000 ? (d / 1000).toFixed(1) + 'km' : Math.round(d) + 'm') : ''; if (tx !== retDist._t) { retDist._t = tx; retDist.textContent = tx; } }
      { const gEnd = graze.update(dt, GRAZE.window - (S.time - S.score.lastT)); if (gEnd >= 3) { audio.obstacleGrazeEnd?.(gEnd); grazeSay('gz_end'); } }   // [2026-12-16] コンボの残り時間・締め
      hud.update({
        pos: player.pos, vel: player.vel, speed: player.speed, stick: input.stick, g: player.g, throttle: player.throttle,
        boost: player.boost, boostLock: player.boostLock, nitro: { g: player.nitroGauge ?? 1, on: player.nitroT > 0, t: (player.nitroT || 0) / FLIGHT.nitroTime }, drift: player.drift, boosting: player.boosting, brake: player.brake,
        form: player.form, xf: player.xf ? { to: player.xf.to, k: player.xf.t / FLIGHT.transformTime } : null,
        shield: player.shield, hull: player.hull, closeCalls: S.score.cc, chain: S.time - S.score.lastT < GRAZE.window ? S.score.chain : 0, pts: S.score.pts,
        homePos: !S.range && (S.mode === 'flight' || S.mode === 'landing') ? V(0, 40, 0) : null, homeDist: player.pos.length(),
        wing, warn: S.warn || '', prompt: S.prompt || '', threats: dThr,
      }, camera);
      if (mission) mission.hudMarker(camera);
      if (descent) { if (S.mode === 'flight') descent.marker(player, camera); else descent.nav.hide(); }   // [2026-12-13] EMBER LINE の航路（発艦してから出す）
      { const gt = ember && ember.active && S.mode === 'flight' && ember.guideTarget ? ember.guideTarget(_emberGT) : null; hud.lightMark(gt, camera, gt ? gt.pos.distanceTo(player.pos) : 0); }   // [緑の光 2026-12-15] 追う光の目印・画面外は端の矢印
    }
  }

  // ---------------------------------------------------------------- start / pause
  input.onLockChange = (locked) => {
    if (locked) { S.hadLock = true; if (tune) tune.show(false); if (S.paused) { S.paused = false; $('pause').classList.add('hidden'); } }
    else if (!S.title && S.hadLock) { S.paused = true; $('pause').classList.remove('hidden'); if (S.range && tune) tune.show(true); }
  };
  addEventListener('keydown', (e) => {
    if (keycfg.open) return;   // キー設定中は Esc を取り消しに使う
    if (e.code === 'Escape' && !S.title && !input.locked) { S.paused = !S.paused; $('pause').classList.toggle('hidden', !S.paused); if (S.range && tune) tune.show(S.paused); }
    if (e.code === 'KeyT' && S.range && !S.title) {
      if (input.locked) document.exitPointerLock();
      else if (!S.hadLock) { tune.show(!tune.open); S.paused = tune.open; } // ポインタ固定が使えない環境
      else { tune.show(false); input.requestLock(); }
    }
  });
  canvas.addEventListener('click', () => { if (!S.title && !input.locked) input.requestLock(); });
  $('pause').addEventListener('click', () => { S.paused = false; $('pause').classList.add('hidden'); input.requestLock(); });

  $('help').innerHTML = document.querySelector('.keys').innerHTML + '<div><b>P</b>画質切替（高・中・低・最軽量）</div>';

  // [2026-12-10] 開始の入口（スタート・ワープ・テスト場・チュートリアル）は最初の1回だけ受け付ける（650ms の暗転中の連打で二重に初期化していた）
  let entered = false; const enterOnce = () => { if (entered) return false; entered = true; return true; };
  // [2026-12-13] 本人「タイトル進んだら、チュートリアル　第一話　そしてフリーフライトと選べるように」「イカロスは第二話」。
  // 「スタート」は各話選択を開く（?dest=<id> を付けたときだけ、今までどおりその行き先へ直接）
  // [2026-12-13] 本人「数字つけるとずらしにくくなるから　別のコードがいいか　まかせるのでかっこいいのつけて」：各話はコード名。ボタンは episodes.js の一覧の順に作る
  const epBox = $('episodes');
  for (const e of EPISODES_SHOWN) {   // [2026-12-14] hidden の話（STEEL GARDEN）は出さない
    const b = document.createElement('button'); b.type = 'button'; b.className = 'epbtn'; b.dataset.ep = e.id;
    b.innerHTML = `<div class="epn"><b></b><i></i></div><span></span>`;
    b.querySelector('b').textContent = e.code; b.querySelector('i').textContent = e.kana; b.querySelector('span').textContent = e.desc;
    if (e.mini) b.dataset.mini = '1';   // [2026-12-27] ミニゲームの枠に出す話
    if (e.dev) b.dataset.dev = '1';   // [2026-12-14] 開発者モードのときだけ出す話
    if (e.id === 'first-feather' || e.id === 'no-orders') b.classList.add('epsub');   // [2026-12-14] 本人「チュートリアルと　フリーフライト　枠を小さくして　通常ミッションと差別化して」
    epBox.querySelector('.epbox').insertBefore(b, $('epBack'));
  }
  const epAll = [...epBox.querySelectorAll('.epbtn')];
  let epBtns = epAll;   // [2026-12-14] 今見えているボタン（開くたびに開発者モードで選び直す）
  S.epSel = 0;
  const epMark = () => epBtns.forEach((b, i) => b.classList.toggle('sel', i === S.epSel));
  // [2026-12-27] 本人「本編をストーリーモードとして、ミニゲームは別枠で選べるようにして」：上の札で切り替える（← →・A/D・十字キー左右でも）
  const epTabs = [...epBox.querySelectorAll('.eptab')];
  const epMode = (m) => { S.epMode = m === 'mini' ? 'mini' : 'story'; const dev = devMode();
    epTabs.forEach(t => { const on = t.dataset.m === S.epMode; t.classList.toggle('sel', on); t.setAttribute('aria-selected', on ? 'true' : 'false'); });
    epAll.forEach(b => { b.style.display = (!!b.dataset.mini !== (S.epMode === 'mini')) || (b.dataset.dev && !dev) ? 'none' : ''; });
    epBtns = epAll.filter(b => b.style.display !== 'none'); if (S.epSel >= epBtns.length) S.epSel = 0; epMark(); };
  epTabs.forEach(t => t.addEventListener('click', (e) => { e.stopPropagation(); S.epSel = 0; epMode(t.dataset.m); }));
  const epSwap = () => { S.epSel = 0; epMode(S.epMode === 'mini' ? 'story' : 'mini'); };
  const epOpen = (on) => { epBox.classList.toggle('hidden', !on); S.epOpen = on;
    const tEl = $('title'); tEl.classList.toggle('epopen', on); if (on) { tEl.scrollTop = 0; epBox.scrollTop = 0; }   // [2026-12-17] 開いている間は後ろのタイトルをスライドさせない（iPhone で選んだ行と違う話へ行った）
    if (on) epMode(S.epMode); };
  // [2026-12-28] 本人「既存ミニゲーム含め、開始時の説明が少ないので開始前に表示」：説明があれば出して true。「はじめる」で go、「戻る」で各話選択（または題字）へ
  const briefFirst = (ep, go) => showBrief(ep, { kind: input.pad ? 'pad' : IS_PHONE ? 'touch' : 'key', km: input.km, onStart: go, onBack: () => { S.starting = false; } });
  const epGo = (id, briefed) => { // [CINE G24]
    if (epGoing) return; // [CINE G24]
    if (briefed !== true && briefFirst(epById(id), () => epGo(id, true))) return;
    epGoing = true; // [CINE G24]
    if (audio && audio.init) audio.init(); // [CINE G24]
    const run = () => { epGoing = false; S.episode = id; wingShots.resetEpisode(); // [CINE G24][CINE G25]
      const st = curStart();
      if (EP_ENTRY[st]) return EP_ENTRY[st].enter(EPG);   // [2026-12-16] 話ごとのファイルへ移した入口（js/episodes/）
      return startFree();   // free（と、どれにも当たらないとき）：母艦から発進
    }; // [CINE G24]
    const ep = epById(id); // [CINE G24]
    if (ep) {
      // [2026-12-14] 本人「ステージを選んで始まる前、一旦暗くなったあともう一度メニューが見える不具合修正」：
      // タイトル字幕（黒）が出ている間に暗転を入れ、メニューも閉じる（字幕が明けたとき下にメニューが残っていた）
      fade(true); epOpen(false); $('title').classList.add('hidden');
      epFrame.title(ep.code, run);
    } else run(); // [CINE G24]
  }; // [CINE G24]
  if (EPF_TEST) addEventListener('keydown', (e) => { // [CINE G24]
    if (e.repeat || S.title || S.paused || keycfg.open) return; // [CINE G24]
    if (e.code === 'KeyY') { const ep = epById(S.episode); epFrame.eyecatch(ep ? ep.code : 'TEST'); } // [CINE G24]
    else if (e.code === 'KeyU') { const ep = epById(S.episode); epFrame.outro(ep ? ep.code : 'TEST', { player, onDone: () => { const db = $('destBack'); if (db) db.click(); } }); } // [CINE G24]
  }); // [CINE G24]
  epAll.forEach((b) => { b.addEventListener('click', (e) => { e.stopPropagation(); epGo(b.dataset.ep); }); b.addEventListener('pointerenter', () => { const i = epBtns.indexOf(b); if (i >= 0) { S.epSel = i; epMark(); } }); });
  $('epBack').addEventListener('click', (e) => { e.stopPropagation(); epOpen(false); });
  addEventListener('keydown', (e) => {
    if (!S.title || !S.epOpen) return;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') { S.epSel = (S.epSel + 1) % epBtns.length; epMark(); e.preventDefault(); }
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') { S.epSel = (S.epSel + epBtns.length - 1) % epBtns.length; epMark(); e.preventDefault(); }
    else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'KeyA' || e.code === 'KeyD') { if (!e.repeat) epSwap(); e.preventDefault(); }
    else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') { epGo(epBtns[S.epSel].dataset.ep); e.preventDefault(); }
    else if (e.code === 'Escape') epOpen(false);
  });
  startBtn.addEventListener('click', () => { if (BOARD_Q) return storyBegin(BOARD_Q); if (DEST_Q) { S.episode = epByStart(DEST_Q === 'icarus' || (epByStart(DEST_Q) || {}).mini ? DEST_Q : 'free').id; if (briefFirst(epById(S.episode), startFree)) return; return startFree(); } epOpen(true); });
  function startFree() { return carrierEnter(EPG); }   // [2026-12-16] 中身は js/episodes/carrier_entry.js（母艦から発進。?dest= のときもここ）


  const startCourse = (name) => {
    if (!enterOnce()) return;
    audio.init(); bgm.set(name ? 'course:' + name : 'range'); input.requestLock(); fade(true);
    setTimeout(() => { $('title').classList.add('hidden'); S.title = false; setupRange(true, name); hud.show(true); fade(false); }, 650);
  };
  // [2026-12-09] タイトルは「スタート」と「ワープ」だけ。コースはテスト用に URL（?course）を付けた時だけ出す
  const startWarp = (name) => {
    if (!enterOnce()) return;
    audio.init(); bgm.set('flight'); input.requestLock(); fade(true);
    setTimeout(() => { $('title').classList.add('hidden'); S.title = false; warpTo(name); hud.show(true); fade(false); }, 650);
  };
  // [2026-12-11] 構造物がまだ仮なので、タイトルの選択（ワープ＝名所の一覧）は出さない。テスト用に ?course か ?warp を付けた時だけ出す（中身・コースのファイルは残してある）
  const showPicks = new URLSearchParams(location.search).has('course') || new URLSearchParams(location.search).has('warp');
  if (showPicks) $('warps').classList.remove('hidden');
  if (showPicks) for (const part of world.parts) { if (part.nowarp) continue; const b = document.createElement('button'); b.className = 'wbtn'; b.textContent = part.label; b.dataset.warp = part.name; b.onclick = () => startWarp(part.name); $('warps').appendChild(b); }
  if (new URLSearchParams(location.search).has('course')) {
    const box = $('courses'); box.classList.remove('hidden');
    const rb = document.createElement('button'); rb.className = 'cbtn'; rb.textContent = '飛行テスト場'; rb.onclick = () => startCourse(null); box.appendChild(rb);
    for (const [k, v] of Object.entries(COURSES)) { const b = document.createElement('button'); b.className = 'cbtn'; b.textContent = v.label; b.dataset.course = k; b.onclick = () => startCourse(k); box.appendChild(b); }
  }

  // BGM: ブラウザは操作があるまで音を出せないので、タイトルで最初に触れた時点から流す
  // [2026-12-10] pointerdown と keydown の両方で動いていた（2回目で場面の曲が 'flight' に上書きされていた）。最初の1回で両方を外す
  const bgmKick = () => { for (const ev of ['pointerdown', 'keydown']) window.removeEventListener(ev, bgmKick);
    audio.init(); bgm.set(S.title ? 'title' : 'flight');
    if (AIV && AIV.clipUrls && MEM0.voicePreload) setTimeout(() => audio.preload([...new Set(AIV.clipUrls())]), 1500); };   // [2026-12-13] 軽い段階・スマホは先読みしない（全部で約80MB）   // [2026-12-09] 機体AIの声の部品を先読み
  for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, bgmKick, { once: true });
  const bv = $('bgmVol'), bgmButtons = [$('bgmOn'), $('titleBgm')];
  const syncBgm = () => {
    for (const button of bgmButtons) {
      button.textContent = bgm.on ? 'BGM ON' : 'BGM OFF';
      button.setAttribute('aria-pressed', String(bgm.on));
    }
  };
  const toggleBgm = () => { audio.init(); bgm.toggle(); syncBgm(); };
  bv.value = Math.round(bgm.vol * 100); syncBgm();
  bv.addEventListener('input', () => bgm.setVolume(bv.value / 100));
  for (const button of bgmButtons) button.addEventListener('click', toggleBgm);
  $('uiBtn').addEventListener('click', toggleUi); applyUi();
  // [2026-12-15] 開発者モードだけ：一時停止画面で EMBER LINE（イカロス）の街の上の雲の天井を切り替える（いまのまま／薄い／高く薄く／なし）
  { const row = $('cloudPause'); S.devCloud = 'now';
    row.innerHTML = '<span>雲（開発者）：</span>' + [['now', 'いまのまま'], ['thin', '薄い'], ['high', '高く薄く'], ['none', 'なし']].map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join('') + '<em>EMBER LINE の街の上の雲の天井だけ</em>';
    row.addEventListener('click', (e) => e.stopPropagation());
    S.setDevCloud = (v) => { S.devCloud = v; for (const d of warp.dests.values()) if (d && d.stage && d.stage.setCloudMode) d.stage.setCloudMode(v); row.querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.v === v)); };
    row.querySelectorAll('button').forEach(b => b.addEventListener('click', (e) => { e.stopPropagation(); S.setDevCloud(b.dataset.v); }));
    S.setDevCloud('now');
    S.syncCloudRow = () => { const dv = devMode(); row.style.display = dv ? '' : 'none'; if (!dv && S.devCloud !== 'now') S.setDevCloud('now'); }; }
  // [2026-12-16] 開発者メニュー：開発者モードの間だけ、一時停止画面に「開発者：」の行（場面へ飛ぶ・武器と敵の調整・ここが気になる）
  const devMenu = createDevMenu({ row: $('devPause'), dests: DESTS, tlog, radio,
    getPlace: () => ({ episode: S.episode || null, dest: S.dest && S.dest.gate ? S.dest.gate.d.id : null, mode: S.mode, form: player.form, pos: [player.pos.x, player.pos.y, player.pos.z] }),
    tuneGroups: TUNE_GROUPS });   // [2026-12-16] 並べる表は js/tuning.js の TUNE_GROUPS
  S.devMenu = devMenu;
  devShot = createDevShot({ canvas, isDevMode, S, player, camera, input, quality, phone: IS_PHONE && !/Windows NT/.test(navigator.userAgent) });   // [2026-12-17] 試し撮り   // [2026-12-28] スマホ・タブレットでは撮らない（タッチ付きの Windows PC は今まで通り撮る）
  // [2026-12-16] 撮影モード。本人「オービタルでは操作記録を保存。別ツールで、操作記録から動画に録画」（js/shoot/、撮影ツールは shoot.html）
  shoot = createShoot({ THREE, S, player, input, cockpit, wing, field, world, weapons, renderer, canvas, audio, rayObstacle, resize, quality, isDevMode, mlog,
    phone: IS_PHONE, DEST_R, get destQ() { return DEST_Q; }, curStart,
    locked: () => !!(cine.locked || (ember && ember.forcedOn) || (descent && descent.autoOn) || (ember && ember.autoOn)),
    groundY: (p) => { const D = S.dest; if (!D || !D.base) return -Infinity; const lx = p.x - D.base.x, lz = p.z - D.base.z, ly = p.y - D.base.y; const sh = S.stageHost ? S.stageHost.groundAt(lx, lz, ly) : null, gh = D.ground ? D.ground(lx, lz, ly) : null; const h = (sh != null && (gh == null || sh >= gh)) ? sh : gh; return h == null ? -Infinity : D.base.y + h; },
    cockPassShow: (on) => { S.shootNoCockpit = !on; },
    enter: (start) => { const ep = epByStart(start); if (ep) S.episode = ep.id; wingShots.resetEpisode(); if (audio.init) audio.init(); if (EP_ENTRY[start]) return EP_ENTRY[start].enter(EPG); return startFree(); },
    step: (d) => { input.poll(player.form); if (tut) tut.override(input.out); shoot.override(input.out); shoot.advance(d); simulate(d); input.endFrame(); shoot.afterSim(d); } });
  shoot.devButtons($('devPause'));
  headLookButtons($('lookPause'), headLook); headLookButtons($('lookTitle'), headLook, true); subsButtons($('subsPause'), $('pause'), radio);   // [2026-12-13] 首の動き：オン・オフ
  // [2026-12-15] 一時停止画面の「記録・設定」の行（今日の追加部品を開く）。触っても再開しない
  const modsRow = $('modsPause');
  const modBtn = (label, fn) => { if (!modsRow) return null; const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); modsRow.appendChild(b); return b; };
  if (modsRow) { modsRow.addEventListener('click', (e) => e.stopPropagation()); const lb = document.createElement('span'); lb.textContent = '記録・設定：'; modsRow.appendChild(lb); }
  modBtn('無線ログ', () => rlogPanel.show(rlog.entries(), { nowSec: S.time }));
  modBtn('演出の強さ', () => cmfPanel.show());
  modBtn('不具合の控え', () => tlogPanel.show());
  modBtn('出撃記録', () => { const r = flog.state === 'recording' ? flog.snapshot() : flogLast; if (r) flogPanel.show(r); else mlog('出撃記録：まだありません', 'w'); });
  qualityButtons($('qPause'), quality); qualityButtons($('qTitle'), quality, true);
  // キー設定 [2026-12-09]
  const keycfg = new KeyConfig(input);
  for (const id of ['kcfgBtn', 'kcfgPause']) { const b = $(id); if (b) b.addEventListener('click', (e) => { e.stopPropagation(); keycfg.show(true); }); }
  // チュートリアル [2026-12-09]：平たい巨岩のコースで、僚機の頼み→自動操縦のお手本→自分でやる。終わったら母艦から発進
  tut = new Tutorial({ S, player, weapons, input, radio, audio, lines: RADIO_LINES, range: () => range, tgt: tutTargets, arms, // [G41]
    // [2026-12-10] チュートリアルが終わったら、テスト場（的のある飛行場）へ。テスト場は一時停止の「発艦へ」（パッドはY）で母艦から発進
    finish: () => {
      fade(true);
      setTimeout(() => { if (range && range.group) range.group.visible = false; setupRange(true, null); fade(false);
        mlog('TEST RANGE : 一時停止 →「発艦へ」で出撃', 'i'); }, 650);
    } });
  // [2026-12-11] 初回任務（mission_m1.js）。タイトルの「初回任務」から入る
  mission = new MissionM1({ scene, camera, world, wing, player, radio, weapons, bgm, audio, explosions, hud, mlog, input, fade,
    rockMat: field.meshes[0] ? field.meshes[0].material : null,
    colonyPos: _colony, carrierPos: V(0, 0, 0),
    cascade: (part, at) => collapse.cascade(part.own, at, (x) => { const g = world.destroyBox(x); for (const y of g) S.near.delete(y); return g; }, cascBoom),
    gameOver: (kind, at) => gameOver(kind, at), startLanding: () => startLanding('auto') });
  descent = new Descent({ scene, hud, audio, phone: PHONE_TUNE });   // [2026-12-13] [EMBER G7] EMBER LINE の降下の航路・突入の炎
  ember = new EmberLine({ scene, player, radio, audio, bgm, weapons, hostiles, propMux, descent, explosions, shake, pc: !PHONE_TUNE, playerR: PLAYER_R,
    mode: () => S.mode, toEpisodes: () => { const db = $('destBack'); if (db) db.click(); } });   // [EMBER 骨組み]
  try {   // [作業側] 作れなくてもゲームは動かす
    rescue = new RescueDirector({ scene, camera, player, wing, radio, explosions, shake, audio, hitPlayer, worldBoxes: () => world.boxes, pc: !PHONE_TUNE, devMode, rinSnipe,   // [作業側] リンの狙撃（G8）を ctx.rinSnipe に
      eligible: () => S.mode === 'flight' && !S.title && !S.paused && !S.range && !S.dest && curStart() !== 'tut' && (!inM1() || (mission.phase === 'P1' && mission.said(7))) && (!(ember && ember.active) || (ember.phase === 'space' && !ember.said.has('space_dive'))) });   // [RESCUE G10]
    propMux.add(rescue.propSet);   // [RESCUE G10]
  } catch (e) { console.error('[RESCUE] 作れませんでした', e); rescue = null; }
  const goLaunch = () => {
    if (!S.range || S.title) return;
    if (tune) tune.show(false);
    S.paused = false; $('pause').classList.add('hidden'); input.requestLock(); fade(true);
    setTimeout(() => { if (range && range.group) range.group.visible = false; S.range = false; carrier.group.visible = true; field.meshes.forEach(m => (m.visible = true));
      bgm.set('launch'); setupLaunch(); fade(false); }, 650);   // [2026-12-13] 出撃準備の曲
  };
  { const lb = $('launchGo'); if (lb) lb.addEventListener('click', (e) => { e.stopPropagation(); goLaunch(); }); }
  { const db = $('destBack'); if (db) db.addEventListener('click', (e) => { e.stopPropagation();   // [2026-12-13] 各話選択へ戻る（ページを読み直して、開いたら各話選択を出す）
    try { sessionStorage.setItem('roman.openEp', S.mini ? 'mini' : '1'); } catch (_) {}
    const q = new URLSearchParams(location.search); q.delete('dest'); const qs = q.toString();
    fade(true); setTimeout(() => location.replace(location.pathname + (qs ? '?' + qs : '')), 400); }); }
  // [2026-12-11] ?dest=<id>：別の公開URLとして、スタートからその行き先へ入る
  const DEST_Q = (() => { const q = new URLSearchParams(location.search).get('dest'); return DESTS.some(d => d.id === q) ? q : null; })();
  if (DEST_Q) startBtn.textContent = `START (warp: ${DESTS.find(d => d.id === DEST_Q).id})`;
  // [2026-12-16] 各話の入口（js/episodes/）に渡す共有の道具。中身は index.js の説明のとおり
  const EPG = { S, $, audio, bgm, input, hud, fade, epOpen, enterOnce, setupLaunch, setupRange, startDest, dscPreload,
    get tut() { return tut; }, get mission() { return mission; }, get DEST_Q() { return DEST_Q; },
    // [2026-12-16] 話の途中の処理（spearpoint.js・ember_line.js）が使う道具
    get world() { return world; }, gameOver, player, wing, camera, descentArrive, dscBurnFx, get ember() { return ember; }, get descent() { return descent; } };
  // [2026-12-16] ストーリーボード（js/story/）：開発者モードで ?board=<名前> のときだけ。storyboards/<名前>.json を読み、その start の場所へ入って場面を順に動かす。
  // 普段のプレイ（?board= が無い・開発者モードでない）では何もしない。書き方は docs/storyboard_guide.md
  const BOARD_Q = (() => { if (!isDevMode()) return null; const q = new URLSearchParams(location.search).get('board'); return q && /^[a-z0-9_]+$/.test(q) ? q : null; })();
  if (BOARD_Q) startBtn.textContent = `START (board: ${BOARD_Q})`;
  const _sbDir = new THREE.Vector3();
  async function storyLoad(name) {
    const nc = `?t=${Date.now()}`;   // 読み直しで古いものを使わない
    const board = await (await fetch(`storyboards/${name}.json${nc}`)).json();
    const lf = board.lines ? await (await fetch(`${board.lines}${nc}`)).json() : { lines: [] };
    return { board, lines: lf.lines || [] };
  }
  function storyBegin(name) {
    storyLoad(name).then(({ board, lines }) => {
      const R = S.story = new StoryRunner({ THREE, player, cine, radio, bgm, shake, base: () => (S.dest && S.dest.base) || null,
        spawn: (count, pos) => { const sq = fleetOn() && fleet.squads.find((q) => q.state === 'off'); if (!sq) { mlog('ストーリーボード：敵を出せるのは母艦のある宇宙の場面だけ（ここではまだ出せません）', 'w'); return []; } sq.launch(pos, _sbDir.copy(player.pos).sub(pos).normalize()); return sq.units.slice(0, count); },
        pressed: (k) => !!input.out[k], log: mlog, place: (p) => { player.pos.copy(p); player.vel.set(0, 0, 0); } });
      R.load(board, lines);
      S.storyPanel = createStoryPanel(R, { log: mlog, reload: () => storyLoad(name).then((d) => { const i = R.i; R.load(d.board, d.lines); R.active = true; R.enter(Math.max(0, Math.min(i, R.beats.length - 1)), true); mlog('ストーリーボード：読み直しました', 'g'); }).catch((e) => mlog('ストーリーボード：読めません（' + e.message + '）', 'w')) });
      { const ep = board.start && epByStart(board.start); if (ep) S.episode = ep.id; }   // その場所の話として入る（?dest= と同じやり方）
      if (board.start) stageEnter(EPG, board.start); else startFree();
      setTimeout(() => R.start(0), 900);   // 入口の暗転（650ms）のあとで始める
    }).catch((e) => mlog(`ストーリーボード：storyboards/${name}.json が読めません（${e.message}）`, 'w'));
  }
  $('bgmbox').addEventListener('click', (e) => e.stopPropagation());   // 触っても再開しない
  addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat) toggleBgm(); });

  // initial pose on deck for the title fly-by
  setupLaunch(); S.mode = 'title';
  wing[0].dock(CARRIER.catX[1], CARRIER.catStartZ, DECK_POS_Y);
  requestAnimationFrame(frame);
  loadMsg.textContent = 'READY';
  startBtn.disabled = false;
  // The quality choice may already have unlocked audio; otherwise the regular start gesture does so.
  if (bgm.on && (navigator.userActivation?.hasBeenActive || navigator.getAutoplayPolicy?.('audiocontext') === 'allowed')) {
    audio.init(); bgm.set('title');
  }
  if (shoot) shoot.ready();   // [2026-12-16] 撮影：?shoot=demo（お手本）・?shoot=play（撮影ツールの再生役）ならここで場面へ
  try { if (sessionStorage.getItem('roman.openEp')) { S.epMode = sessionStorage.getItem('roman.openEp') === 'mini' ? 'mini' : 'story'; sessionStorage.removeItem('roman.openEp'); epOpen(true); } } catch (_) {}   // [2026-12-13] 「各話選択へ」で戻ってきたとき
  window.__game = { startNoOrders: () => { S.episode = epByStart('free').id; return startFree(); }, startEp: (st) => { S.episode = epByStart(st).id; return EP_ENTRY[st] ? EP_ENTRY[st].enter(EPG) : startFree(); }, get radar() { return radar; }, get shoot() { return shoot; }, get mission() { return mission; }, arms, world, warp, leaveDest, audio, collapse, drones, radioEp, get range() { return range; }, bgm, radio, weapons, targets, quality, rayObstacle, touch, setupRange, FLIGHT, step: (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) { input.poll(player.form); if (tut) tut.override(input.out); if (window.__inj) Object.assign(input.out, window.__inj); simulate(dt); input.endFrame(); window.__inj = null; } }, input, S, player, camera, tut, renderer, field, wing, carrier, space, composer, scene, cockpit, finalPass, bloom };
}

boot().catch((e) => { console.error(e); tlog.note('boot', e && e.message); loadMsg.textContent = 'ERROR: ' + e.message; });
