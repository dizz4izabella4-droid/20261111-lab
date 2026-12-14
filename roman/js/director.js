// [Claude追記 2026-12-09] 会話アルゴリズム AIDirector v2（ORBITAL LANCER 対応版）を、ゲームのモジュールにしたもの。
// 元：ai-director-v2.html（音声モジュール対応版。_compose が lvl/idx/ctx を返す）の CORE 部分。台詞テンプレート（TPL）は
// 英語音声（ai_voice/manifest.js）と topic・段階・番号で対応しているので、変えるときは ai_voice/ai_templates_en.json も一緒に直す。
// ゲームとのつなぎ目は main.js（状態 state を毎フレーム渡す／notify で出来事を知らせる／onSay で字幕と音声）。
/* =====================================================================
 * AIDirector v2 — ORBITAL LANCER 対応版
 * 「いつ・何を・どう言うか」を決める会話アルゴリズム(音声とは独立)
 *
 *  知覚  状態の変化(被弾・武器・空域・慣性飛行)を検出し、着弾/衝突/照射までの時間を推定
 *  評価  発言候補を score = 緊急度 + 新規性 - 繰り返し疲労 で採点
 *  負荷  プレイヤーの忙しさを推定し、忙しいほど短く(L0)、余裕があれば饒舌(L2)に
 *  助言  形態・遮蔽・武器状況から最善の一手を1つだけ言う
 *  記憶  戦績・癖・信頼度で呼称や雑談を変える
 *
 * 軽さ(仕様まとめ§8): 知覚は10Hz。遠い脅威は4回に1回だけ処理し、最大8件まで。
 *   障害物は自前で箱を調べず、ゲームの rayObstacle / losFree を低頻度(5Hz/4Hz)で1〜3本だけ呼ぶ。
 *
 * 使い方:
 *   const dir = new AIDirector({ onSay: m => speak(m.text, m.pri, m.ttl),      // pri 0=最重要〜3=雑談 / m.interrupt=割り込み
 *                                cfg:{ world:{ rayObstacle, losFree } } });    // ゲームの既存関数を渡す(省略可)
 *   dir.update(state, dt);                                                      // 毎フレーム呼んでよい(内部で10Hzに間引く)
 *   dir.notify('hit',{src:'collision',dmg:30});     // 被弾の入口(hitPlayer)から。省略しても状態の減少から自動検出
 *   dir.notify('kill',{type:'drone'}); dir.notify('dodge'); dir.notify('near',{d:'12メートル'});
 *   dir.notify('xform',{mode:'ms'}); dir.notify('speed_record',{v:'820メートル毎秒'}); dir.notify('boost_empty');
 *
 *   state = { shield,hull (0-100), speed (m/s), vel:{x,y,z}, pos:{x,y,z}(母艦=原点), mode:'cruise'|'ms', fa:true|false,
 *             zone:'open'|'reactor'|'hangar'|'lattice'|'gate'|'clutter'|'trench'|'outside', testCourse:bool,
 *             weapons:{ laser:{state:'ready'|'charging'|'cooldown'}, missile:{ammo,reload,locks} },
 *             wingmen:[{id:'L2',dist}], cover:{dist,bearing}(最寄りの遮蔽。任意), boost,heat (0-1, 任意),
 *             threats:[{id,type:'missile'|'laser'|'enemy',dist,closing,bearing,lockedOn,chargeLeft,pos}],   // 敵は将来用
 *             obstacles:[{id,dist,closing,bearing}] }                                                          // 任意
 *   どの項目も省略可。無い項目に関する発言は出ません。
 * ===================================================================== */
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const pick=(arr,not)=>{ if(arr.length<2) return arr[0]; let v; do{ v=arr[Math.floor(Math.random()*arr.length)]; }while(v===not); return v; };
const clockOf=b=>(Math.round((((b%360)+360)%360)/30)%12||12)+'時';
const fmtDist=d=>d>=1000?(d/1000).toFixed(1)+'キロ':(Math.round(d/10)*10)+'メートル';

/* ゲームの実数値(仕様まとめ【確認】)。変更はここだけ */
const CFG={
  R:6.5,                                                     // 機体の当たり判定半径[m]
  FLIGHT:{cruise:300,boost:800,min:50,ms:260,msBoost:650,driftMax:1000},
  // [Claude 2026-12-09] ゲームの今の値に合わせた（ミサイル24発一斉射・寿命7秒、レーザー当たり幅30m・チャージ4秒・冷却6秒）
  MISSILE:{speed:950,life:7,reload:4,range:3000,maxLock:8,ammo:24},
  LASER:{range:3000,width:30,chargeMax:8,cooldown:6},
  DAMAGE:{overflow:.8},                                      // シールド超過分×0.8が船体へ
  DRONE:{respawn:10}, BOUNDARY:8500,                         // 標的の復活秒 / デブリ場の半径[m]
  HZ:10, MAX_THREATS:8, FAR:4000, RAY_HZ:5, LOS_HZ:4, LOS_N:3,
  world:null,                                                // {rayObstacle(o,d,L), losFree(a,b)}
};
/* 狭い場所(仕様まとめ§2)。余裕=(幅or隙間)/2-機体半径。トレンチの内幅は未確認なので数値を言わない */
export const ZONES={
  reactor:{name:'反応炉通路',w:100,h:100,len:4000}, hangar:{name:'格納庫',w:160,h:100,len:800,note:'天井にクレーン梁、床にコンテナがあります'},
  lattice:{name:'立体格子',gap:180,note:'200メートル間隔の梁の網です'}, gate:{name:'補給基地の門',w:60,h:60},
  clutter:{name:'小物の群れ',gap:25,note:'隙間は25〜50メートルです'}, trench:{name:'トレンチ',len:6000},
  outside:{name:'構造物の外周'}, open:{name:'開けた宇宙'},
};
for(const z of Object.values(ZONES)){ const m=z.gap!==undefined?z.gap/2-CFG.R:z.w?Math.min(z.w,z.h)/2-CFG.R:undefined;
  if(m!==undefined){ z.margin=Math.floor(m); z.narrow=m<50; } }

/* 台詞テンプレート L0=端的 / L1=通常 / L2=饒舌。{slot}が未定義の候補は自動で除外 */
const TPL={
 missile:{0:["ミサイル{clock}、{tti}秒！","{clock}、ミサイル！{act}！"],
  1:["ミサイル接近、{clock}方向。着弾まで{tti}秒、命中確率{p}%。{act}を推奨します。","{clock}からミサイル。{tti}秒後に着弾します。{act}を。"],
  2:["{call}、{clock}方向からミサイルが接近中です。着弾まで{tti}秒、命中確率は{p}%。{act}が最善と判断します。"]},
 laser:{0:["レーザー予兆！{clock}！","{clock}、照射{t}秒前！{act}！"],
  1:["{clock}方向、レーザー予兆。{t}秒で照射。射線から{off}メートル以上横へ。"],
  2:["{call}、{clock}方向の敵がチャージ中。照射まで{t}秒です。射線から{off}メートル以上外れてください。{act}を推奨します。"]},
 collision:{0:["前方、障害物！{tti}秒！{act}！","障害物{clock}、{tti}秒！"],1:["{clock}に障害物。{tti}秒で衝突します。{act}を。"],
  2:["{call}、{clock}に障害物を検知しました。衝突まで{tti}秒、{act}を推奨します。"]},
 impact:{0:["衝突！"],1:["衝突を検知。損傷{dmg}、{sev}。"],2:["{call}、壁面に衝突しました。損傷{dmg}、{sev}です。"]},
 hit:{0:["被弾！"],1:["被弾を確認。シールド{sh}、船体{hull}。"],2:["{call}、被弾しました。シールド{sh}、船体{hull}です。"]},
 hp_crit:{0:["船体、危険域！"],1:["船体残り{hull}。離脱を推奨します。"],2:["{call}、船体残量{hull}。あと{hits}回の被弾で撃墜と推定します。離脱を強く推奨します。"]},
 hp_low:{0:["船体{hull}。"],1:["船体{hull}。被弾に注意してください。"],2:["船体が{hull}まで低下しました。あと{hits}回の被弾が限界です。"]},
 shield_down:{0:["シールド喪失！"],1:["シールドが崩壊しました。"],2:["{call}、シールドが完全に消失しました。以降の被弾は船体に入ります。"]},
 test_heal:{1:["テストコースです。損傷は自動で回復します。"]},
 zone_enter:{0:["{zname}、余裕{margin}メートル。減速！","{zname}。壁に注意！"],
  1:["{zname}に進入。左右の余裕は片側{margin}メートル。","{zname}に進入。通過に約{cross}秒。","{zname}に進入。壁面に注意してください。"],
  2:["{call}、{zname}です。幅{w}メートル、機体半径6.5メートルを引くと片側の余裕は{margin}メートル。通過には約{cross}秒かかります。",
     "{call}、{zname}に進入します。{note}。","{zname}に進入。隙間は最小{gap}メートル、片側の余裕は{margin}メートルです。"]},
 zone_exit:{0:["{zname}、離脱。"],1:["{zname}を抜けました。"]},
 zone_speed:{0:["{zname}、減速！"],1:["{zname}内で速度{v}メートル毎秒。減速を推奨します。"],
  2:["{call}、{zname}内の速度が{v}メートル毎秒です。片側の余裕は{margin}メートル、{cruise}メートル毎秒以下を推奨します。"]},
 zone_form:{1:["アサルトフォームへの変形を推奨します。横滑りで小回りが利きます。"],0:["アサルトフォームへ変形を！"]},
 boundary:{0:["空域限界、反転！"],1:["箱庭の端まで残り{rem}メートル。引き返してください。"],2:["{call}、空域の端まで残り{rem}メートルです。反転を推奨します。"]},
 contact:{0:["敵、{clock}、{dist}！"],1:["敵機{n}、{clock}方向、距離{dist}。"],2:["{call}、{clock}方向に敵機{n}を捕捉。距離{dist}です。交戦準備を推奨します。"]},
 rear:{0:["後方！{clock}！"],1:["背後に敵機。{clock}方向です。"],2:["{call}、後方{clock}に敵機が回り込んでいます。振り切ることを推奨します。"]},
 priority:{1:["優先目標、{clock}方向、{dist}。"],2:["{call}、敵が{n}機。{clock}方向の敵を最優先にしてください。距離{dist}です。"]},
 los_lost:{0:["射線切れ。"],1:["敵{clock}、遮蔽の裏。射線なし。"]}, los_gain:{0:["射線、通過！"],1:["敵{clock}と射線が通りました。"]},
 laser_ready:{0:["レーザー使用可能。"],1:["レーザー冷却完了。"],2:["レーザーの冷却が完了しました。いつでも撃てます。"]},
 missile_ready:{0:["ミサイル再装填完了。"],1:["ミサイル、再装填完了。"]},
 lock_many:{0:["ロック{locks}、発射可！"],1:["{locks}目標をロック。一斉射撃が可能です。"],2:["{call}、{locks}目標をロックしました。{ammo}発を一斉に撃てます。"]},
 drift_on:{0:["慣性飛行。"],1:["慣性飛行に切り替え。最大{driftMax}メートル毎秒、制動に注意。"]}, drift_off:{1:["機首追従に復帰。"]},
 dodge:{0:["回避成功。"],1:["回避を確認。お見事です。"],2:["回避成功です。本日{dodges}回目、反応速度は良好です。","回避成功。{call}の判断、的確でした。"]},
 kill:{0:["撃破。"],1:["目標撃破を確認。"],2:["敵機撃破、通算{kills}機目です。素晴らしい。"]},
 kill_drone:{0:["標的撃破。"],1:["標的撃破。再出現まで{resp}秒。"],2:["標的を撃破しました。{resp}秒後に再出現します。"]},
 near:{0:["近い！"],1:["ニアミス。"],2:["今のは危なかったですね。距離{d}でした。"]},
 xform:{0:["変形、{form}。"],1:["{form}へ変形しました。"],2:["{form}への変形が完了しました。機動特性が変わります。"]},
 boost_eta:{0:["ブースト枯渇まで{eta}秒！"],1:["ブースト残量{b}%。約{eta}秒で枯渇します。"],2:["{call}、現在の消費ペースでは約{eta}秒でブーストが尽きます。{act}を提案します。"]},
 boost_empty:{0:["ブースト枯渇！"],1:["ブーストが尽きました。回復を待ってください。"],2:["ブースト枯渇、今回で{boostEmpty}回目です。配分の見直しを提案します。"]},
 heat:{0:["過熱！ブースト停止！"],1:["機体温度{heat}%。ブーストを控えてください。"]},
 speed_record:{0:["最高速、{v}。"],1:["最高速度を更新、{v}。"],2:["{call}、最高速度を更新しました。{v}、記録を塗り替えています。"]},
 wing_lag:{0:["{wname}、遅れ！"],1:["{wname}が遅れています。距離{wdist}。"],2:["{call}、{wname}が編隊から遅れています。距離{wdist}、減速を検討してください。"]},
 hover:{1:["機体停止中。周辺に脅威なし。"],2:["{call}、機体が停止しています。待機モードで周辺を監視します。"]},
 summary:{1:["状況安定。シールド{sh}、船体{hull}。"],2:["{call}、周辺に脅威なし。シールド{sh}、船体{hull}。全て良好です。"]},
 banter:{2:["{habit}","ここまでの回避成功は{dodges}回。いい調子ですよ。","周辺の監視は私が続けます。{call}は操縦に集中してください。",
  "{call}の飛び方、だいぶ分かってきました。{close}","センサー感度は良好です。見落としはありません。"]},
};
const CD={missile:2.5,laser:2,collision:2,impact:3,hit:3,hp_crit:10,hp_low:14,shield_down:6,test_heal:120,zone_enter:3,zone_exit:5,zone_speed:10,zone_form:25,
  boundary:10,contact:6,rear:6,priority:15,los_lost:5,los_gain:5,laser_ready:4,missile_ready:4,lock_many:6,drift_on:4,drift_off:4,dodge:4,kill:2,kill_drone:2,
  near:5,xform:2,boost_eta:12,boost_empty:6,heat:8,speed_record:20,wing_lag:20,hover:40,summary:25,banter:30};
const PERSIST=new Set(['hp_crit','hp_low','boost_eta','heat','contact','rear','summary','banter','boundary','zone_speed','zone_form','wing_lag','hover','priority']); // 状態が続く話題は言うたびに間隔を倍に
const EVT={ hit:{U:.62,load:.25}, dodge:{U:.5,load:0}, kill:{U:.55,load:0}, near:{U:.35,load:.12}, xform:{U:.4,load:.05},
            boost_empty:{U:.58,load:.1}, shield_down:{U:.66,load:.2}, speed_record:{U:.35,load:0} };

export class AIDirector {
  constructor(o={}) {
    this.say=o.onSay||(()=>{}); this.debug=o.onDebug||(()=>{}); this.cfg=Object.assign({},CFG,o.cfg);
    this.t=0; this.acc=0; this.tick=0; this.load=0; this.loadEff=0; this.rapport=.3; this.style=1;
    this.last={}; this.recent=[]; this.lastVar={}; this.pending=[]; this.rep={}; this.seen={};
    this.speakingUntil=0; this.curU=0; this.lastSpeech=0; this.lastGlobal=-9;
    this.stats={hits:0,dodges:0,kills:0,near:0,boostEmpty:0,xform:0,avgHit:0};
    this.p=null; this.rate={boost:0}; this.known=new Map(); this.thr=[]; this.zone='open'; this.stillT=0;
    this.hitT=-9; this.skipAuto=-9; this.rayT=-9; this.losT=-9; this.fwd=null; this.los=new Map();
  }
  _q(topic,kind,U,ctx={},ts) { this.pending.push({topic,kind,U,ctx,ts,exp:this.t+4}); }
  /* 離散イベント: 負荷・戦績・信頼度を更新し、反応の発言候補を積む */
  notify(ev,d={}) {
    const E=EVT[ev]; if(!E) return; const S=this.stats, t=this.t; let topic=ev;
    if(ev==='hit'){ if(t-this.hitT<.2) return; this.hitT=t; if(!d.auto) this.skipAuto=t+.3;   // 自動検出との二重発言を防ぐ
      d.src=d.src||'collision';
      if(d.dmg){ d.dmg=Math.round(d.dmg); d.sev=d.dmg<15?'軽微':d.dmg<40?'中程度':'重大'; S.avgHit=S.avgHit?S.avgHit*.7+d.dmg*.3:d.dmg; }
      S.hits++; this.rapport=clamp(this.rapport-.02); if(d.src==='collision') topic='impact'; }
    if(ev==='dodge'){ S.dodges++; this.rapport=clamp(this.rapport+.03); }
    if(ev==='kill'){ S.kills++; this.rapport=clamp(this.rapport+.02); if(d.type==='drone') topic='kill_drone'; }
    if(ev==='near') S.near++;
    if(ev==='boost_empty') S.boostEmpty++;
    if(ev==='xform'){ S.xform++; d.form=(d.mode==='cruise')?'巡航形態':'アサルトフォーム'; }
    this.load=clamp(this.load+E.load);
    this._q(topic,'reaction',E.U,d);
  }
  update(s,dt) {
    if(!(dt>0)) return; const C=this.cfg;
    this.acc+=dt; if(this.acc<1/C.HZ) return;                 // 知覚は10Hzに間引く
    dt=this.acc; this.acc=0; this.tick++; this.t+=dt; this.load*=Math.exp(-dt/8);
    let thr=(s.threats||[]).filter(x=>x.dist<C.FAR||this.tick%4===0);   // 遠い脅威は4回に1回
    if(thr.length>C.MAX_THREATS) thr=thr.sort((a,b)=>a.dist-b.dist).slice(0,C.MAX_THREATS);
    this.thr=thr;
    const active=thr.filter(x=>x.type!=='enemy'||x.dist<1500).length;
    this.loadEff=clamp(this.load+clamp(active*.12,0,.4)+((!s.testCourse&&s.hull<30)?.2:0)+(s.boost<.1?.05:0));
    if(this.p&&s.boost!==undefined&&this.p.boost!==undefined) this.rate.boost+=((s.boost-this.p.boost)/dt-this.rate.boost)*Math.min(1,dt*2);
    if(s.speed!==undefined) this.stillT=s.speed<C.FLIGHT.min+10?this.stillT+dt:0;
    for(const th of thr) if(!this.known.has(th.id)){ this.known.set(th.id,{announced:false});
      if(th.type==='missile'&&th.lockedOn) this.load=clamp(this.load+.15); }   // ロックオンは負荷
    this._watch(s); this._sense(s);
    const w=s.weapons||{};
    this.p={shield:s.shield,hull:s.hull,boost:s.boost,fa:s.fa,laser:w.laser?.state,reload:w.missile?.reload,locks:w.missile?.locks||0};
    this._select(this._cands(s),s);
  }
  /* 状態の変化を検出(被弾・武器・慣性飛行・空域) */
  _watch(s) {
    const C=this.cfg, p=this.p, t=this.t, w=s.weapons||{};
    if(p&&p.shield!==undefined&&s.shield!==undefined&&t>=this.skipAuto){
      const dS=Math.max(0,p.shield-s.shield), dH=Math.max(0,p.hull-s.hull);
      if(dS>.5||dH>.5){ if(s.testCourse) this._q('test_heal','report',.3);
        else this.notify('hit',{src:'collision',dmg:dS+dH/C.DAMAGE.overflow,auto:true}); } }
    if(p&&p.shield>0&&s.shield<=0&&!s.testCourse) this.notify('shield_down');
    if(p){ if(p.laser==='cooldown'&&w.laser?.state==='ready') this._q('laser_ready','report',.3);
      if(p.reload>0&&w.missile&&!(w.missile.reload>0)) this._q('missile_ready','report',.3);
      const lk=w.missile?.locks||0; if(lk>=3&&lk>p.locks&&!(w.missile.reload>0)) this._q('lock_many','advice',.4,{locks:lk,ammo:w.missile.ammo});
      if(p.fa!==undefined&&s.fa!==undefined&&p.fa!==s.fa) this._q(s.fa?'drift_off':'drift_on','reaction',.3); }
    if(s.zone!==undefined&&s.zone!==this.zone){ const z=ZONES[s.zone], pz=ZONES[this.zone];
      if(z&&s.zone!=='open'){ const sp=Math.max(s.speed||0,C.FLIGHT.min);
        this._q('zone_enter','advice',z.narrow?.5:.35,{zname:z.name,w:z.w,margin:z.margin,gap:z.gap,note:z.note,
          len:z.len?Math.round(z.len/100)/10:undefined,cross:z.len?Math.round(z.len/sp):undefined},
          (z.narrow&&sp>C.FLIGHT.cruise*1.3)?4:undefined); }   // 狭い所へ高速で入る時は端的に
      else if(pz&&this.zone!=='open'&&this.zone!=='outside') this._q('zone_exit','report',.3,{zname:pz.name});
      this.zone=s.zone; }
  }
  /* ゲームの rayObstacle / losFree を低頻度・少数だけ呼ぶ(自前で全箱は調べない) */
  _sense(s) {
    const C=this.cfg, t=this.t, W=C.world; if(!W) return;
    if(W.rayObstacle&&s.pos&&s.vel&&s.speed>C.FLIGHT.min&&t-this.rayT>=1/C.RAY_HZ){ this.rayT=t;
      const m=Math.hypot(s.vel.x,s.vel.y,s.vel.z)||1, d={x:s.vel.x/m,y:s.vel.y/m,z:s.vel.z/m};
      const h=W.rayObstacle(s.pos,d,Math.min(s.speed*5,3000)); this.fwd=Number.isFinite(h)?{d:h,t}:null; }
    if(W.losFree&&s.pos&&t-this.losT>=1/C.LOS_HZ){ this.losT=t;
      for(const th of this.thr.filter(x=>x.type!=='missile'&&x.pos).sort((a,b)=>a.dist-b.dist).slice(0,C.LOS_N)){
        const v=W.losFree(s.pos,th.pos), pv=this.los.get(th.id);
        if(pv!==undefined&&pv!==v) this._q(v?'los_gain':'los_lost','report',v?.5:.35,{clock:clockOf(th.bearing)});
        this.los.set(th.id,v); } }
  }
  /* 候補行動を効用で比較し、最善の一手を返す */
  _advise(s,m) {
    const C=this.cfg, side=m.bearing>=0?'左':'右', A=[];
    A.push({txt:side+'へ急旋回',u:.6+(Math.abs(m.bearing)<60?.2:0)});
    if(s.mode==='ms') A.push({txt:'クイックブーストで横へ',u:.68}); else A.push({txt:'バレルロールで横へ',u:.6});
    if(s.cover&&s.cover.dist/Math.max(s.speed||1,1)<m.tti*.8) A.push({txt:'遮蔽物の陰へ',u:.88});   // ミサイルは壁で止まる
    if(s.boost>.3&&s.heat<.8) A.push({txt:'ブースト全開で離脱',u:.5+(m.tti>3?.3:0)});
    if(m.tti<1.2) A.push({txt:'耐衝撃姿勢',u:.9});
    return A.sort((a,b)=>b.u-a.u)[0].txt;
  }
  /* 知覚→発言候補。U=緊急度(0-1) */
  _cands(s) {
    const C=this.cfg, S=this.stats, t=this.t, thr=this.thr, R=[], test=!!s.testCourse;
    const ms=thr.filter(x=>x.type==='missile').map(x=>{ const c=x.closing??C.MISSILE.speed; return {...x,tti:c>0?x.dist/c:99}; }).sort((a,b)=>a.tti-b.tti);
    if(ms.length){ const m=ms[0], p=clamp(.35+(m.lockedOn?.45:0)+.15*(1-m.tti/6),.05,.98);
      R.push({topic:'missile',kind:'alert',ts:m.tti,U:(m.tti<6||m.lockedOn)?clamp(.55+.4*(1-m.tti/5),.55,.97):.3,
        ctx:{clock:clockOf(m.bearing),tti:Math.max(1,Math.round(m.tti)),p:Math.round(p*100),act:this._advise(s,m)}}); }
    const lz=thr.filter(x=>x.type==='laser'&&x.chargeLeft!==undefined&&x.dist<C.LASER.range).sort((a,b)=>a.chargeLeft-b.chargeLeft)[0];
    if(lz) R.push({topic:'laser',kind:'alert',ts:lz.chargeLeft,U:clamp(.6+.35*(1-lz.chargeLeft/C.LASER.chargeMax),.6,.95),
      ctx:{clock:clockOf(lz.bearing),t:Math.max(.1,lz.chargeLeft).toFixed(1),off:Math.ceil(C.LASER.width/2+C.R),act:s.mode==='ms'?'クイックブースト':'バレルロール'}});
    const en=thr.filter(x=>x.type==='enemy');
    for(const e of en){
      if(e.bearing!==undefined&&Math.abs(((e.bearing%360)+360)%360-180)<60&&e.dist<1500) R.push({topic:'rear',kind:'alert',U:.7,ctx:{clock:clockOf(e.bearing)}});
      else if(!this.known.get(e.id)?.announced) R.push({topic:'contact',kind:'report',U:.42+(e.dist<800?.2:0),ctx:{id:e.id,clock:clockOf(e.bearing),dist:fmtDist(e.dist),n:en.length}}); }
    if(en.length>=3){ const sc=e=>(e.lockedOn?2:0)+Math.max(0,e.closing||0)/1000+(1-e.dist/C.FAR), b=[...en].sort((x,y)=>sc(y)-sc(x))[0];
      R.push({topic:'priority',kind:'advice',U:.4,ctx:{clock:clockOf(b.bearing),dist:fmtDist(b.dist),n:en.length}}); }
    const co=[]; if(this.fwd&&s.speed>0){ const tt=(this.fwd.d-s.speed*(t-this.fwd.t))/s.speed; if(tt>0&&tt<4) co.push({tti:tt,bearing:0}); }
    const ob=(s.obstacles||[]).map(x=>({...x,tti:x.closing>0?x.dist/x.closing:99})).sort((a,b)=>a.tti-b.tti)[0]; if(ob&&ob.tti<4) co.push(ob);
    const c0=co.sort((a,b)=>a.tti-b.tti)[0];
    if(c0) R.push({topic:'collision',kind:'alert',ts:c0.tti,U:clamp(.7+.25*(1-c0.tti/4),.7,.95),
      ctx:{clock:clockOf(c0.bearing),tti:Math.max(1,Math.round(c0.tti)),act:s.mode==='ms'?'減速して横へ':'旋回して回避'}});
    if(!test&&s.hull!==undefined){ const eff=(s.shield||0)+s.hull/C.DAMAGE.overflow, hits=S.avgHit?Math.max(1,Math.ceil(eff/S.avgHit)):undefined;   // 実測の被弾量がある時だけ「あと◯回」
      if(s.hull<25) R.push({topic:'hp_crit',kind:'alert',U:.9,ctx:{hits}}); else if(s.hull<50) R.push({topic:'hp_low',kind:'report',U:.55,ctx:{hits}}); }
    if(s.pos&&!s.noBound){ const r=Math.hypot(s.pos.x,s.pos.y,s.pos.z), B=C.BOUNDARY;
      if(r>B*.88) R.push({topic:'boundary',kind:'alert',U:r>B*.97?.9:.5,ctx:{rem:Math.max(0,Math.round((B-r)/10)*10)}}); }
    const z=ZONES[s.zone];
    if(z?.narrow&&s.speed>C.FLIGHT.cruise*1.3) R.push({topic:'zone_speed',kind:'advice',U:.55,ctx:{zname:z.name,v:Math.round(s.speed),margin:z.margin,cruise:C.FLIGHT.cruise}});
    if(z?.narrow&&s.mode==='cruise') R.push({topic:'zone_form',kind:'advice',U:.45,ctx:{}});
    const wl=(s.wingmen||[]).filter(w=>w.dist>800).sort((a,b)=>b.dist-a.dist)[0];
    if(wl) R.push({topic:'wing_lag',kind:'report',U:.35,ctx:{wname:wl.id==='L2'?'2番機':wl.id==='L3'?'3番機':wl.id,wdist:fmtDist(wl.dist)}});
    const eta=this.rate.boost<-.01?s.boost/-this.rate.boost:Infinity;
    // ブースト消費は操縦者の感覚に任せる：AIは話さない [2026-12-09 夜]
    if(false&&s.boost>0&&eta<8) R.push({topic:'boost_eta',kind:'advice',U:.4+.3*(1-eta/8),ctx:{eta:Math.max(1,Math.round(eta)),act:'ブースト使用の抑制'}});
    if(s.heat>.85) R.push({topic:'heat',kind:'alert',U:.75,ctx:{}});
    if(!thr.length&&this.loadEff<.2&&t-this.lastSpeech>18){                  // 余裕がある時だけ報告と雑談
      R.push({topic:this.stillT>20?'hover':'summary',kind:'report',U:.2,ctx:{}});
      const habit=S.boostEmpty>=2?`ブースト枯渇が${S.boostEmpty}回。使い方に癖があるようです。`:S.near>=3?`ニアミスが${S.near}回。攻めの飛び方を学習中です。`
        :S.xform>=3?`変形は${S.xform}回。切り替えの癖を記録しています。`:'';
      R.push({topic:'banter',kind:'banter',U:.18,ctx:{habit,close:this.rapport>.6?'もっと先読みできそうです。':''}}); }
    this.pending=this.pending.filter(p=>p.exp>t);
    return R.concat(this.pending);
  }
  _style(c) {
    if(c.U>=.85) return 0;                                   // 緊急時は飾らない
    if(c.kind==='banter'||c.topic==='summary'||c.topic==='hover') return 2;
    if(this.t-(this.last[c.topic]??-99)<6) return 0;         // 直前の繰り返しは圧縮
    const L=this.loadEff; let st=L>.65?0:L>.3?1:2;
    if(c.ts!==undefined) st=Math.min(st,c.ts>=9?2:c.ts>=5.5?1:0);   // 残り時間が短いほど短く言う
    return st;
  }
  _compose(c,s) {
    const S=this.stats, C=this.cfg, st=this.style=this._style(c), tbl=TPL[c.topic]; if(!tbl) return null;
    const ctx=Object.assign({sh:Math.round(s.shield??0),hull:Math.round(s.hull??0),b:s.boost!==undefined?Math.round(s.boost*100):undefined,heat:Math.round((s.heat??0)*100),
      call:(this.rapport>.5&&this.loadEff<.5)?'隊長':'ランサー1',dodges:S.dodges||undefined,kills:S.kills||undefined,boostEmpty:S.boostEmpty||undefined,
      driftMax:C.FLIGHT.driftMax,resp:C.DRONE.respawn},c.ctx);
    let ok=[],idxs=[],lvl; for(const k of [st,1,0,2]){ const pool=tbl[k]; if(!pool) continue;     // 情報が足りない時は別の口調にフォールバック
      idxs=[]; ok=pool.filter((v,i)=>{ const good=[...v.matchAll(/\{(\w+)\}/g)].every(m=>ctx[m[1]]!==undefined&&ctx[m[1]]!==''); if(good) idxs.push(i); return good; });
      if(ok.length){ lvl=k; break; } }
    if(!ok.length) return null;
    const v=pick(ok,this.lastVar[c.topic]); this.lastVar[c.topic]=v;
    return {text:v.replace(/\{(\w+)\}/g,(_,k)=>ctx[k]), lvl, idx:idxs[ok.indexOf(v)], ctx};   // lvl/idx/ctx は音声モジュール用
  }
  _select(cands,s) {
    const t=this.t, rows=[];
    this.recent=this.recent.filter(r=>t-r.t<30);
    for(const k of Object.keys(this.rep)) if(t-(this.seen[k]??-99)>4) delete this.rep[k];   // 状況が解消したら間隔を戻す
    for(const c of cands){
      const cd=CD[c.topic]??6, since=t-(this.last[c.topic]??-99), crit=c.U>=.85; this.seen[c.topic]=t;
      const cdEff=PERSIST.has(c.topic)?cd*Math.pow(2,Math.min(this.rep[c.topic]||0,3)):cd*(crit?.4:1);
      const N=1-Math.exp(-since/cd), fat=.1*this.recent.filter(r=>r.topic===c.topic).length;
      const score=c.U+.2*N-fat, thr=crit?0:.15+.5*this.loadEff;
      rows.push({c,score,thr,ok:since>=cdEff&&score>=thr}); }
    rows.sort((a,b)=>b.score-a.score);
    let chosen=null;
    for(const r of rows){ if(!r.ok) continue; const crit=r.c.U>=.85;
      if(!crit&&(t-this.lastGlobal<.9||t<this.speakingUntil)) continue;   // 通常は割り込まない
      chosen=r; break; }
    if(rows.length) this.debug({t,load:this.loadEff,rows:rows.slice(0,3).map(r=>({topic:r.c.topic,U:r.c.U,score:r.score,thr:r.thr,ok:r.ok,chosen:r===chosen}))});
    if(!chosen) return;
    const c=chosen.c, comp=this._compose(c,s); if(!comp) return; const text=comp.text;
    const pri=c.U>=.85?0:c.U>.6?1:c.U>.3?2:3, interrupt=t<this.speakingUntil&&this.curU<.85;
    this.rep[c.topic]=(this.rep[c.topic]||0)+1;
    this.last[c.topic]=t; this.recent.push({topic:c.topic,t}); this.lastGlobal=t; this.lastSpeech=t;
    this.speakingUntil=t+text.length*.14+.4; this.curU=c.U;
    if(c.ctx?.id!==undefined&&this.known.has(c.ctx.id)) this.known.get(c.ctx.id).announced=true;
    this.pending=this.pending.filter(p=>p!==c);
    this.say({text,pri,ttl:[1500,3000,4000,6000][pri],topic:c.topic,U:c.U,style:this.style,interrupt,lvl:comp.lvl,idx:comp.idx,ctx:comp.ctx});
  }
}
