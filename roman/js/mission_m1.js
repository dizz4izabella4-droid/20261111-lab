import { keysLabel } from './keys.js';   // [2026-12-14] 極太のボタン名
// [2026-12-11] 初回任務（ミッション1）：軌道照射砲を止めて、動けなくなったハルとリンを曳航して帰る。
// 設計：ORBITAL_初回任務_実装設計書 v7.4（ノラ作成）。台詞は承認済みの29行（conversation/m1_lines.json）をそのまま使う。Claude は台詞を書かない。
// 段階：P0_BRIEF（甲板で艦長の語り）→ P1_APPROACH（発艦〜砲から4km）→ P2_DECOY（ハルが囮・リンが給電）
//       → P3_STRIKE（強化の一撃で砲の核を撃つ）→ P4_RETURN（二機を曳航して帰る。速さは自動で制限・BGMなし）→ P5_DOCK（自動着艦）→ 結果。
// 失敗は2つ：時間切れ'late'、コロニーへの誤射（極太のときだけ）'colony'。どちらも発艦からやり直し。
// [2026-12-11 試遊の手直し] 砲は艦首の先 約100km（ブーストで2〜3分）。道中に岩の帯。ハルは道中も囮でも縦横無尽に飛び、被弾は砲を止めたあと（結果の前）の出来事にした。
//   リンは自機のそばで支える。強化の一撃は「リンと接続した一撃」（weapons.linkShot、色が違う）。クリアすると自機が改修され、ふだんも極太を単独で3発撃てる（roman.m1Cleared）。
//   台詞29行の文面は変えていない。鳴らす順番だけ：8〜10（囮・給電）→15・16→（一撃）→17・18→ハル被弾→11〜14→19〜25→（帰投の暗転）→26→27〜29。
// main.js とのつなぎ目：setupLaunch（begin）・発艦（onLaunched）・毎フレーム（update / prepUpdate）・レーザーの当たり（coreHit）・着艦の終わり（showResult）。
// 未決の所は仮の実装（下の M1 の値）。本人の決定が出たら、ここだけを差し替える。
import * as THREE from 'three';
import { rockGeo } from './debris.js';
import { M1Nav, NAV } from './m1_nav.js';   // [2026-12-12] 往路の道案内

export const M1 = {
  limit: 360,        // 制限時間（発艦から。秒）。[試遊の手直し] 往路がブーストで約2分20秒になったので 240→360（往路で不当に迫らないように）
  contact: 4000,     // 砲の中心からこの距離に入ったら P2（m）
  pinDist: 1500,     // [2026-12-15] 砲台に着いたら、砲の真横のこの距離へ移す（m）
  decoyR: 1100,      // ハルの囮の軌道の半径（m）
  decoyUp: 600,      // 囮の軌道の高さ（砲の中心より上。強化の一撃の射線に入りにくくする。仮）
  decoySpeed: 480,   // 囮の速さ（m/s）。上下にも大きく振る（縦横無尽）
  supplySec: 20,     // 【未決・仮】リンの給電：20秒で自動に満ちる（かつ P2 の最後の台詞が鳴り終わったら）
  rinBack: 40,       // （使っていない：元は給電中、リンは自機の後ろ 40m）
  rinSupply: [24, -10, -22],   // [2026-12-16] 本人「エネルギー渡すとき、エネルギー切れリンは、本機の視界に入れておいて」：給電中のリンは自機の右前・少し下（自機基準、-Z が前）。極太の光の外
  rinLook: 0.45,     // 給電〜発射の間、首を砲からリンの側へ寄せる重み（砲もリンも視界に入る）
  haruLook: 2.6,     // [2026-12-16] 本人「後ろに飛んでったハルを視線で追うようにして」：撃たれたハルを追う首の左右の上限（rad。後ろ寄りまで振り向く）
  towBack: -26, towGap: 40, towDown: 7, pullSec: 4,   // 曳航：自機の左右・少し前・少し下に並ぶ（間隔 40m）。遠くても線を伸ばして4秒で引き寄せる（案2）
  // [2026-12-16] 本人「引っ張る時も、両サイドに僚機が見えるような形で帰れるようにして」：元は towBack 4（真横の少し後ろ＝操縦席から見えない）・towGap 44・towDown 8
  // [2026-12-15] 本人「牽引するときは牽引ロープも見せて、リンとハルのロボットは変な格好のまま固めて牽引」：元は自機の後ろ 30m（追いかけるカメラ＝後ろ 34m の真横で見えなかった）。
  //   カメラより前の、自機の左右・少し下に置いて見えるように。姿勢は捕まえた瞬間の変な格好のまま、自機に対して固める
  capMin: 120, capMax: 300,              // 曳航の速さの上限（m/s）
  towCap: false,     // [2026-12-15] 本人「帰りの速さの上限つけなくていい」：曳航の帰り道の速さの上限をなくした（true で元に戻る。ブースト禁止はそのまま）
  homeLine: 3000,    // 母艦まで 3,000m で「母艦が見えてきました」
  dockDist: 1500,    // 母艦まで 1,500m で自動着艦（P5）
  boltEvery: 0.4, boltSpeed: 1600,       // 砲の防衛射撃（見た目だけ。当たり判定なし。ハルには当たらない）
  // 道中の岩の帯（初回任務の間だけ出す）：砲までの直線のまわりに、z が belt0〜belt1 の間に beltN 本。1本は半径 beltR の円盤に beltRocks 個。岩どうしの隙間は gapMin 以上
  // [2026-12-12 試遊] 岩が小さく素通りできた → 大岩（半径220〜520m）の「壁」を4層ずらして重ね、まっすぐ飛ぶと必ずどれかに当たるようにした。岩どうしの隙間は gapMin（表面どうし）以上あけて、よけて抜けられる
  belt0: -16000, belt1: -94000, beltN: 11, beltR: 3600, beltLayers: 4, layerGap: 1300, beltDepth: 120, beltRocks: 120, rockMin: 220, rockMax: 520, gapMin: 200, seed: 4101,
  beltShow: 11000,   // 帯の見た目は、自機からこの距離（z）以内の帯だけ出す（軽さのため）
  skipHome: 8000,    // 帰り道の会話（19〜25行目）が終わったら、母艦から この距離の所まで暗転で帰投する（約100kmを曳航速度で飛ぶと5分以上かかるため。仮）
  lateBeam: 1.5,
  afterglow: 30,     // [2026-12-13] 本人「帰り道、自動帰還までが早すぎる。もう少し余韻を楽しみたい」：帰り道の会話が終わってから暗転で帰投するまでの秒（以前は約2秒）     // 時間切れ：砲がコロニーへ撃つ光（秒）
};
const SPK = { 'タカモリ': 'CTRL', 'ハル': 'L2', 'リン': 'L3', 'ミオ': 'AI' };
const GAP = 0.65;    // 台詞と台詞の間（radio.js の gap ＋ 余裕。速さの上限の計算に使う）
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0), _z = new THREE.Vector3(0, 0, 1);

export class MissionM1 {
  /** d: { scene, camera, world, wing, player, radio, weapons, bgm, audio, explosions, hud, mlog, colonyPos, carrierPos, cascade(part, at), gameOver(kind, at), startLanding(), sayFallback } */
  constructor(d) {
    this.d = d; this.active = false; this.lines = null; this.phase = 'off';
    fetch('conversation/m1_lines.json').then(r => r.ok ? r.json() : null).then(j => { if (Array.isArray(j)) this.lines = j; }).catch(() => {});
    d.radio.onStart = (n) => { if (this.active) this.started.add(n), this._onStart(n); };
    d.radio.onEnd = (n) => { if (this.active && !this.ended.has(n)) { this.ended.add(n); this._onEnd(n); } };
    this.started = new Set(); this.ended = new Set(); this.queued = new Set();
    this.rocks = null;
    this._buildVisuals(); this._buildHud();
  }

  // ---------------------------------------------------------------- 入口・出口
  /** タイトルの「初回任務」から。このあと main の setupLaunch が begin() を呼ぶ */
  enter() { this.active = true; }
  /** 任務を終えて、ふだんの自由飛行に戻す */
  leave() {
    this.active = false; this.phase = 'off';
    if (this.d.input) this.d.input.lockSet = null;   // [2026-12-13]
    this.d.world.setMission(false); this.d.bgm.silent = false;
    if (this.rockMesh) this.rockMesh.forEach(m => (m.visible = false));
    for (const w of this.d.wing) w.fast = false;
    const wp = this.d.weapons; wp.linkShot = false;
    this._hideAll(); this.hud.root.style.display = 'none'; this.result.style.display = 'none';
  }
  /** 出撃準備のたび（setupLaunch の最後）。任務中なら、最初（甲板）からやり直す */
  begin() {
    if (!this.active) return;
    const d = this.d;
    this.phase = 'P0'; this.clock = 0; this.running = false; this.t = 0; this.supply = 0; this.supplyOn = false;
    this.started.clear(); this.ended.clear(); this.queued.clear();
    this.cannonDown = false; this.strikeReady = false; this.pinT = -1; this.pin = null; if (d.weapons) d.weapons.autoFire = false; this.lateT = -1; this.warned = {}; this.resultShown = false; this.tgtLock = false; this.lockAt = 0;
    this.speedCap = 0; this.noBoost = false; this.boltT = 0; this.fxT = 0; this.briefSkipped = false;
    this.tows = []; this.decoyA = 0; this.p4T = 0; this.clockAtHit = null; this.hitEv = null; this.rockHits = 0; this.skipT = -1; this.skipped = false;
    d.weapons.linkShot = false; d.weapons.lzLock = true; d.weapons.lzThickOnly = false; d.weapons.lzState = 'NEED LINK';   // 初回任務の極太は、リンと接続した一撃だけ
    for (const w of d.wing) { w.fast = true; w.damaged = false; }
    d.world.setMission(true); d.bgm.silent = false;
    const part = d.world.part('orbital_cannon');
    this.cannon = part;
    this.cannonC = new THREE.Vector3((part.bb[0] + part.bb[3]) / 2, (part.bb[1] + part.bb[4]) / 2, (part.bb[2] + part.bb[5]) / 2);
    const mz = part.own.muzzle ? part.own.muzzle.c : [part.bb[3] - part.off.x, 0, 0];
    this.muzzle = new THREE.Vector3(...mz).add(part.off);
    this.emitters = (part.own.emitters || []).map(e => new THREE.Vector3(...e).add(part.off));
    this._hideAll();
    this.charge.visible = true; this.hud.root.style.display = ''; this.result.style.display = 'none';
    this._buildRocks(); this._resetRocks();
    if (!this.nav.pts) this.nav.build(this.rocks, this.slabs, this.cannonC); this.nav.reset();   // [2026-12-12] 航路（岩の帯の抜け道）
  }

  // ---------------------------------------------------------------- 台詞
  line(n) { return this.lines && this.lines.find(x => x.n === n); }
  /** 台詞 n を無線の順番待ちに入れる（1回だけ）。声は mp3（未確認）、字幕は必ず出す */
  say(...ns) {
    for (const n of ns) {
      if (this.queued.has(n)) continue; this.queued.add(n);
      this._push(n);
    }
  }
  _push(n) {
    const L = this.line(n), r = this.d.radio;
    if (!L) { this.started.add(n); this.ended.add(n); this._onStart(n); this._onEnd(n); return; }   // 台本が読めないときは飛ばして進む
    if (r.episodeActive && r.episodeActive()) r.cutEpisode();   // 任務の台詞が来たら、往路の雑談（追加無線）は打ち切る
    r.queue.push({ s: SPK[L.speaker] || 'AI', ja: L.ja, en: L.en, id: 'm1_' + n, voiced: true, file: L.file, dur: L.sec, mid: n, pri: 3 });
  }
  said(n) { return this.ended.has(n); }
  /** 順番待ちから消えた台詞（割り込みで捨てられた等）を入れ直す */
  _requeue() {
    const r = this.d.radio;
    for (const n of this.queued) {
      if (this.started.has(n)) continue;
      if (r.queue.some(l => l.mid === n) || (r.cur && r.cur.mid === n)) continue;
      this._push(n);
    }
  }
  _onStart(n) {
    const d = this.d;
    if (n === 9) this.supplyOn = true;                 // リン「今です。…送ります」で給電が始まる
    if (n === 15) this._disable(d.wing[1], 3);         // リン「私の機体はもう動きません」で止まる（エネルギー切れ）
  }
  _onEnd(n) {
    const d = this.d;
    if (n === 16) {   // リンと接続した一撃が撃てる（兵装はレーザーに自動で切り替える）
      const w = d.weapons; w.lzLock = false; w.lzThickOnly = true; w.linkShot = true; w.lzState = ''; if (d.input) { d.input.allowLaser = true; d.input.lockSet = 'B'; }   // [2026-12-13] 武装は形態で決まるので、強化の一撃の間はセットBに固定
      w.autoFire = false;   // [2026-12-16] 本人「発射タイミングが強制なので　そこは好きなタイミングで打たせてほしい」：溜まったら、離したときに撃つ（元は 2026-12-15 の「溜まりきったら離さなくても撃つ」）
      this.strikeReady = true; d.mlog('BOOSTED LASER READY ― LINK', 'w'); d.audio.beep(1400, 0.2);
    }
    if (n === 18) this._startHitEvent();               // 砲を止めたあと：ハルが寄ってきたところで、残った防衛射撃に撃たれる（結果の前の出来事）
    if (n === 14 && this.phase === 'HIT') this._enterP4();
    if (n === 19) this._tow(d.wing[1], -1);            // リンを曳航（左）
    if (n === 22) this._tow(d.wing[0], 1);             // ハルも曳航（右）
  }
  briefDone() { return this.said(4) || this.briefSkipped; }
  skipBrief() { this.briefSkipped = true; for (const n of [1, 2, 3, 4]) { this.queued.add(n); this.started.add(n); this.ended.add(n); } this.d.radio.clear(); }

  // ---------------------------------------------------------------- 毎フレーム
  /** 甲板（出撃準備中）：艦長の語り */
  prepUpdate(dt) {
    if (!this.active) return;
    this.t += dt;
    if (this.t > 0.8) this.say(1, 2, 3, 4);
    this._requeue();
  }
  /** 発艦した（カタパルトを離れた） */
  onLaunched() { if (!this.active) return; this.phase = 'P1'; this.clock = 0; this.running = true; this.t = 0; }

  update(dt, mode) {
    if (!this.active || this.phase === 'P0' || this.phase === 'off') return;
    const d = this.d, p = d.player.pos;
    if (this.running) this.clock += dt;
    this.t += dt;
    this._requeue();
    const dCannon = p.distanceTo(this.cannonC), dHome = p.distanceTo(d.carrierPos);
    // 段階
    if (this.phase === 'P1') {
      if (this.clock > 3) this.say(5, 6, 7);
      if (dCannon < M1.contact) this._enterP2();
    } else if (this.phase === 'P2') {
      // [2026-12-15] 砲台に着いたら暗転して、砲台の真横へ移す（_enterP2 で暗転を始める）
      if (this.pinT >= 0 && !this.pin) { this.pinT += dt; if (this.pinT > 0.6) { this._makePin(); if (d.fade) d.fade(false); } }
      // 砲に着いたとき、まだ発艦の途中だった僚機は、隊形に入りしだい囮・給電に付く
      if (d.wing[0].state === 'formation') { d.wing[0].state = 'decoy'; _v.copy(d.wing[0].pos).sub(this.cannonC); this.decoyA = Math.atan2(_v.z, _v.x); }
      if (d.wing[1].state === 'formation') d.wing[1].state = 'supply';
      if (this.supplyOn) this.supply = Math.min(1, this.supply + dt / M1.supplySec);
      if (this.supply >= 1 && this.said(10)) { this.phase = 'P3'; this.say(15, 16); }
    } else if (this.phase === 'P3') {
      // 強化の一撃を外したら、もう一度撃てる（lzThickOnly のまま）
    } else if (this.phase === 'P4') {
      this.p4T += dt;
      // 19〜25行目が終わったら、暗転して母艦の近くまで帰投する（仮）
      if (this.said(25)) this.quietT += dt;
      if (this.said(25) && !this.skipped && dHome > M1.skipHome && this.quietT > M1.afterglow) { if (this.skipT < 0) this.skipT = 0; }
      if (this.skipT >= 0) { this.skipT += dt; if (this.skipT > 1.2 && this.d.fade) this.d.fade(true); if (this.skipT > 2.0) this._skipHome(); }
      if (this.said(25) && dHome < M1.homeLine) this.say(26);
      if (dHome < M1.dockDist && mode === 'flight') { this.say(26, 27, 28, 29); this.phase = 'P5'; this.speedCap = 0; this.noBoost = true; d.startLanding(); }
      this._cap(dHome);
    }
    // 時間切れ
    if (this.running && !this.cannonDown) {
      const left = M1.limit - this.clock;
      for (const s of [60, 30, 10]) if (left <= s && !this.warned[s]) { this.warned[s] = true; this._flash(s === 10 ? 99 : 2.2); d.audio.beep(s === 10 ? 520 : 760, 0.25); d.mlog(`CANNON FIRES IN ${s}s`, 'w'); }
      if (left <= 0 && this.lateT < 0) this._late();
    }
    if (this.lateT >= 0) {
      this.lateT += dt; this._lateBeam();
      if (this.lateT > M1.lateBeam) { this.lateT = -99; this.beam.visible = false; d.gameOver('late', d.colonyPos.clone()); }
    }
    if (this.phase === 'HIT') this._hitEventUpdate(dt);
    this._wingmen(dt);
    this._fx(dt);
    this._hudUpdate(dt);
  }

  /** 毎フレームの最後（カメラが決まったあと）：目標の印 */
  hudMarker(cam) {
    if (!this.active || this.phase === 'off' || this.phase === 'P0') { this.tgt.style.display = 'none'; this.nav.hide(); return; }
    // [2026-12-15] 本人「砲台に向かう案内が分かりにくい。倒した後の帰還する母艦の位置もわからない」：
    // 倒したあとは、印と距離を母艦に切り替える（往路の砲の印は 2026-12-16 から遭遇するまで出さない。下）
    if (this.cannonDown) {
      this.nav.hide();
      const hp = this.guidePos(); if (!hp) { this.tgt.style.display = 'none'; return; }
      this._tgtLabel('MOTHERSHIP'); const dh = this.d.player.pos.distanceTo(hp);
      this.d.hud.marker(this.tgt, hp, cam, dh < 1000 ? `${Math.round(dh)}m` : `${(dh / 1000).toFixed(1)}km`);
      return;
    }
    const dd = this.d.player.pos.distanceTo(this.cannonC);
    if (this.phase === 'P1') this.nav.update(this.d.player, cam); else this.nav.hide();
    // [2026-12-16] 本人「目的の砲台のマークが常に見えている。到達して初めてロックオンされるべきでしょ。遭遇するまで外しておいて、遭遇したらロックオン。」
    // 砲の印は遭遇するまで出さない（往路は航路のリングと NAV の印だけ）。遭遇＝航路を終えた、または砲まで NAV.showTarget 以内で砲が画面に入った、または砲に着いた（P2）
    if (!this.tgtLock) {
      _v.copy(this.cannonC).applyMatrix4(cam.matrixWorldInverse); const ahead = _v.z < 0;
      _v.copy(this.cannonC).project(cam); const inView = ahead && Math.abs(_v.x) < 0.85 && Math.abs(_v.y) < 0.85;
      if (this.phase !== 'P1' || this.nav.done || (dd < NAV.showTarget && inView)) {
        this.tgtLock = true; this.lockAt = performance.now();
        this.tgt.classList.remove('lockon'); void this.tgt.offsetWidth; this.tgt.classList.add('lockon');
        if (this.d.audio && this.d.audio.lockTone) this.d.audio.lockTone();
        if (this.d.mlog) this.d.mlog('TARGET LOCKED ― ORBITAL CANNON', 'w');
      } else { this.tgt.style.display = 'none'; return; }
    }
    this._tgtLabel(performance.now() - this.lockAt < 1400 ? 'LOCK ON' : 'CANNON');   // ロックオンの直後だけ「LOCK ON」
    this.d.hud.marker(this.tgt, this.cannonC, cam, dd < 1000 ? `${Math.round(dd)}m` : `${(dd / 1000).toFixed(1)}km`);
  }
  _tgtLabel(t) { const sp = this.tgt.querySelector('span'); if (sp && sp.textContent !== t) sp.textContent = t;
  }

  /** [2026-12-14] 攻撃②（極太）のボタン名。PC＝キー設定のキー／マウス中、コントローラー＝B、スマホ＝「極太」ボタン */
  atk2Key() {
    const inp = this.d.input;
    if (inp && inp.pad && inp.padActive) return inp.pad.virtual ? '「極太」ボタン' : 'Bボタン';
    return `${keysLabel(inp ? inp.km : {}, 'attack2')}／マウス中ボタン`;
  }

  prompt() {
    if (!this.active) return '';
    if (this.skipT >= 0 && !this.skipped) return '帰投中…';
    switch (this.phase) {
      case 'P0': return this.briefDone() ? 'SHIFT／RT（ブースト）でカタパルト発進' : '任務説明中…（Enter で飛ばす）';
      case 'P1': return '目標：軌道照射砲（艦首の先 約110km）へ急行 ― ブースト推奨。岩の帯をよけて進む';
      case 'P2': return `給電中… ${Math.round(this.supply * 100)}%`;
      case 'P3': return this.strikeReady ? `リンと接続した強化レーザー：${this.atk2Key()}を長押しで溜め、好きなときに離して撃つ　狙い：軌道照射砲` : '';   // [2026-12-14] 本人「Aボタンを長押しで極太レーザーになっていた」：機器ごとの本当のボタン名に
      case 'HIT': return '';
      case 'P4': return M1.towCap ? `曳航中 ― 速さの上限 ${Math.round(this.speedCap || M1.capMax)} m/s` : '曳航中 ― 母艦へ帰投';
      default: return '';
    }
  }

  // ---------------------------------------------------------------- 段階の切り替え
  _enterP2() {
    const d = this.d;
    this.phase = 'P2'; d.weapons.lzLock = true; if (d.bgm && d.bgm.set) d.bgm.set('combat');   // [2026-12-15] 砲台戦の曲（Tear Down the Grid）   // 給電が始まったら、強化の一撃までレーザーは撃てない（決定3の読み取り）
    const haru = d.wing[0], rin = d.wing[1];
    if (haru.state !== 'docked' && haru.state !== 'launching') { haru.state = 'decoy'; _v.copy(haru.pos).sub(this.cannonC); this.decoyA = Math.atan2(_v.z, _v.x); }
    if (rin.state !== 'docked' && rin.state !== 'launching') rin.state = 'supply';
    this.say(8, 9, 10);
    this.pinT = 0; this.pin = null; if (d.fade) d.fade(true);   // [2026-12-15] 本人「砲台に到着したとき、砲台の真横に出るように」：少し暗転して移す
  }
  /** [2026-12-15] 砲台の真横（約1.5km）の位置と、機首を砲の核へ向けた向き */
  _makePin() {
    const p = this.d.player.pos, a = _v.copy(this.cannonC).sub(p).normalize();
    const side = _v2.crossVectors(a, _up).normalize(); if (side.lengthSq() < 0.5) side.set(1, 0, 0);
    if (_v3.copy(p).sub(this.cannonC).dot(side) < 0) side.negate();   // 自機に近い側の真横
    const pos = this.cannonC.clone().addScaledVector(side, M1.pinDist);
    const quat = new THREE.Quaternion().setFromRotationMatrix(_m.lookAt(pos, this.cannonC, _up));
    this.pin = { pos, quat };
  }
  /** [2026-12-15] 給電から発射まで、自機をその場に留めて機首を砲の核へ向けたままにする（main.js が player.update の直後に呼ぶ） */
  applyPin(player) {
    if (!this.active || !this.pin || this.cannonDown || (this.phase !== 'P2' && this.phase !== 'P3')) return;
    player.pos.copy(this.pin.pos); player.vel.set(0, 0, 0); player.quat.copy(this.pin.quat);
  }
  /** [2026-12-16] 首（視線）を向ける先（main.js の headLook の track）。{ pos, max }（max：首の左右の上限 rad）か null。
   *  給電〜発射：砲と、右前のリンの間（両方が視界に入る）。砲を止めたあと撃たれたハル：止まるまで目で追う */
  lookTarget() {
    if (!this.active) return null;
    const d = this.d, p = d.player.pos, rin = d.wing[1], haru = d.wing[0];
    if (this.cannonC && !this.cannonDown && (this.phase === 'P2' || this.phase === 'P3')) {
      if (rin.state !== 'supply' && rin.state !== 'disabled') return { pos: this.cannonC, max: 1.3 };
      const lk = this._lk || (this._lk = new THREE.Vector3());
      lk.copy(this.cannonC).sub(p).normalize().addScaledVector(_v3.copy(rin.pos).sub(p).normalize(), M1.rinLook).add(p);
      return { pos: lk, max: 1.3 };
    }
    if (this.phase === 'HIT' && haru.damaged && haru.state === 'disabled') return { pos: haru.pos, max: M1.haruLook };
    return null;
  }
  /** [2026-12-15] 案内の行き先：砲台へ向かう間は砲台、倒したあとは母艦 */
  guidePos() {
    if (!this.active) return null;
    if (this.phase === 'P1') return this.tgtLock ? this.cannonC : null;   // [2026-12-16] 砲に遭遇する（印がロックオンする）までは、画面の向きの矢印も出さない
    if (this.cannonDown && (this.phase === 'HIT' || this.phase === 'P4') && !(this.skipT >= 0 && !this.skipped)) return this.d.carrierPos;
    return null;
  }
  /** 強化の一撃が核に当たった（main.js の laserDestroy から） */
  coreHit(at) {
    if (!this.active || this.cannonDown || this.phase !== 'P3') return false;
    const d = this.d;
    this.cannonDown = true; this.running = false; this.clockAtHit = this.clock; this.charge.visible = false;
    d.weapons.lzLock = true; d.weapons.lzThickOnly = false; d.weapons.lzState = 'LINK OFF'; this.strikeReady = false; d.weapons.autoFire = false; this.pin = null;
    setTimeout(() => { d.weapons.linkShot = false; if (d.input) d.input.lockSet = null; }, 3000);   // 照射が終わってから接続を切る
    d.cascade(this.cannon, at);
    for (let i = 0; i < 4; i++) setTimeout(() => d.explosions.sprite('breakup', at.clone().add(_v.set(Math.sin(i * 2.3), Math.cos(i * 1.9), Math.sin(i * 3.1)).multiplyScalar(60 + i * 40)), 520 + i * 120, 3.2), i * 450);
    d.audio.explosion(2); d.mlog('ORBITAL CANNON DOWN', 'g');
    this.say(17, 18);
    return true;
  }
  /** 砲を止めたあと：ハルが自機のそばへ戻ったところで、崩れる砲の残った防衛射撃が1発だけハルに当たる */
  _startHitEvent() {
    this.phase = 'HIT'; this.hitEv = { t: 0, fired: false };
  }
  _hitEventUpdate(dt) {
    const d = this.d, ev = this.hitEv, haru = d.wing[0]; if (!ev) return;
    ev.t += dt;
    const near = haru.pos.distanceTo(d.player.pos) < 320;
    if (!ev.fired && (near || ev.t > 8) && (haru.state === 'regroup' || haru.state === 'decoy' || haru.state === 'formation')) {
      ev.fired = true;
      // 砲の残骸の、ハルに近い側の点から撃つ
      const e = this.emitters.length ? this.emitters.reduce((a, b) => (a.distanceTo(haru.pos) < b.distanceTo(haru.pos) ? a : b)) : this.cannonC;
      const b = this.bolts.find(x => !x.on);
      if (b) { b.on = true; b.hitW = haru; b.p.copy(e); b.v.copy(haru.pos).sub(e); b.life = b.v.length() / (M1.boltSpeed * 1.4); b.v.normalize().multiplyScalar(M1.boltSpeed * 1.4); b.s.visible = true; }
      else this._boltHit(haru);
      d.mlog('WARNING ― RESIDUAL FIRE', 'w');
    }
  }
  _boltHit(w) {
    if (w.damaged) return;
    this._hit(w); this.say(11, 12, 13, 14);   // 「痛っ」から。文面は変えていない（鳴らす時機だけ、砲を止めたあとに移した）
  }
  _skipHome() {
    const d = this.d, pl = d.player;
    this.skipped = true; this.skipT = -1;
    pl.pos.set(0, 400, -M1.skipHome + 500); pl.vel.set(0, 0, Math.min(this.speedCap || M1.capMax, 250));
    pl.quat.setFromAxisAngle(_up, Math.PI);   // ＋Z（母艦）向き
    if (pl.prevVel) pl.prevVel.copy(pl.vel);
    for (const tw of this.tows) { tw.t = M1.pullSec; this._towSlot(tw.side, tw.w.pos); tw.w.quat.copy(pl.quat).multiply(tw.qRel); }
    for (const b of this.bolts) { b.on = false; b.s.visible = false; }
    if (d.fade) setTimeout(() => d.fade(false), 200);
    d.mlog('RTB ― ALBATROSS 8km', 'i');
  }
  _enterP4() {
    const d = this.d;
    this.phase = 'P4'; this.p4T = 0; this.quietT = 0; this.noBoost = true; this.speedCap = M1.towCap ? M1.capMax : 0;
    d.bgm.silent = true;   // 帰り道はBGMなし（決定7）
    this.say(19, 20, 21, 22, 23, 24, 25);
  }
  /** 速さの上限＝母艦 3,000m までの残りの距離 ÷ 19〜25行目の残りの秒数（120〜300m/s） */
  _cap(dHome) {
    let rem = 0;
    for (let n = 19; n <= 25; n++) {
      if (this.ended.has(n)) continue;
      const L = this.line(n); let s = (L ? L.sec : 2) + GAP;
      const r = this.d.radio;
      if (r.cur && r.cur.mid === n) s = Math.max(0.2, s - r.cur.t);
      rem += s;
    }
    if (!M1.towCap) { this.speedCap = 0; return; }
    this.speedCap = rem > 0 ? Math.min(M1.capMax, Math.max(M1.capMin, (dHome - M1.homeLine) / rem)) : M1.capMax;
  }
  _late() {
    this.lateT = 0; this.running = false; this.d.weapons.lzLock = true;
    this.d.mlog('CANNON FIRING', 'w'); this.d.audio.explosion(1.2);
  }

  // ---------------------------------------------------------------- 僚機（囮・給電・止まる・曳航）
  _disable(w, sec) {
    if (w.state === 'docked' || w.state === 'lost') return;
    w.state = 'disabled'; w.stopK = 3 / Math.max(0.1, sec); w.spin = new THREE.Vector3(0.05, 0.12, 0.04).multiplyScalar(w === this.d.wing[0] ? 1 : 0.5);
  }
  _hit(w) {
    const d = this.d;
    this._disable(w, 0.5); w.damaged = true;
    d.explosions.sprite('spark', w.pos.clone(), 26, 0.8); d.explosions.spawn(w.pos.clone(), 3); d.audio.explosion(0.6);
  }
  _tow(w, side) {
    if (w.state === 'docked' || w.state === 'lost') return;
    w.state = 'towed';
    const qRel = this.d.player.quat.clone().invert().multiply(w.quat);   // [2026-12-15] 捕まえた瞬間の姿勢（自機から見た向き）で固める
    this.tows.push({ w, side, t: 0, p0: w.pos.clone(), q0: w.quat.clone(), qRel });
  }
  _towSlot(side, out) {
    const pl = this.d.player;
    return out.set(side * M1.towGap / 2, -M1.towDown, M1.towBack).applyQuaternion(pl.quat).add(pl.pos);
  }
  _wingmen(dt) {
    const d = this.d, pl = d.player, haru = d.wing[0], rin = d.wing[1];
    // 往路：隊形に入ったら、ハルは縦横無尽に（weave）、リンは自機のそばで支える（escort）
    if (this.phase === 'P1') {
      if (haru.state === 'formation') haru.state = 'weave';
      if (rin.state === 'formation') rin.state = 'escort';
    } else if (this.phase === 'P2' || this.phase === 'P3') {
      if (haru.state === 'formation' || haru.state === 'weave') { haru.state = 'decoy'; _v.copy(haru.pos).sub(this.cannonC); this.decoyA = Math.atan2(_v.z, _v.x); }
      if ((rin.state === 'formation' || rin.state === 'escort') && this.phase === 'P2') rin.state = 'supply';
    }
    const t = this.t;
    for (const w of d.wing) {
      if (w.state === 'weave') {
        // 自機のまわりを大きく、上下左右に回り込む（機動力を見せる）。たまに横転
        // [2026-12-15] 本人「ハルもリンも主人公機の視界に」：回り込む中心を自機の前の左（-45,4,-120）に移し、揺れ幅を視界に収まる大きさにした（元：左右220・上下140・前後160で後ろにも回った）
        const off = _v.set(-45 + Math.sin(t * 0.55) * 30 + Math.sin(t * 1.7) * 8, 4 + Math.sin(t * 0.83 + 1) * 22, -120 + Math.cos(t * 0.47) * 30).applyQuaternion(pl.quat).add(pl.pos);
        const prev = _v2.copy(w.pos);
        w.pos.lerp(off, 1 - Math.exp(-2.2 * dt)); w.pos.addScaledVector(pl.vel, dt);
        w.vel.copy(w.pos).sub(prev).divideScalar(Math.max(dt, 1e-3));
        this._face(w, w.vel, dt, Math.sin(t * 0.9) * 1.4 + (Math.sin(t * 0.31) > 0.93 ? t * 6 : 0));
      } else if (w.state === 'escort') {
        const tgt = _v.set(45, 4, -120).applyQuaternion(pl.quat).add(pl.pos);   // [2026-12-15] 前の右（元：後ろ 26,-3,34）
        w.pos.lerp(tgt, 1 - Math.exp(-5 * dt)); w.pos.addScaledVector(pl.vel, dt * (1 - Math.exp(-5 * dt)));
        w.vel.copy(pl.vel); w.quat.slerp(pl.quat, 1 - Math.exp(-4 * dt));
      } else if (w.state === 'decoy' && this.cannonDown && d.weapons.lz.state !== 'fire') {
        w.state = 'regroup';   // 照射が終わったら、ハルは自機のそばへ戻ってくる（ビームを横切らないように、照射中は囮の軌道のまま）
      } else if (w.state === 'decoy') {
        // 砲のまわりを、上下にも大きく振りながら速く回る（縦横無尽）。防衛射撃は追うが当たらない
        this.decoyA += (M1.decoySpeed / M1.decoyR) * dt;
        const a = this.decoyA, rr = M1.decoyR * (1 + 0.25 * Math.sin(a * 1.7));
        const tgt = _v.set(Math.cos(a) * rr, M1.decoyUp + Math.sin(a * 2.3) * 300, Math.sin(a) * rr).add(this.cannonC);
        const to = _v2.copy(tgt).sub(w.pos), dist = to.length();
        if (dist > 120) { w.vel.copy(to).normalize().multiplyScalar(Math.min(900, 250 + dist)); w.pos.addScaledVector(w.vel, dt); }
        else { const prev = _v2.copy(w.pos); w.pos.lerp(tgt, 1 - Math.exp(-4 * dt)); w.vel.copy(w.pos).sub(prev).divideScalar(Math.max(dt, 1e-3)); }
        this._face(w, w.vel, dt, Math.sin(a * 3) * 1.3);
      } else if (w.state === 'regroup') {
        const tgt = _v.set(-45, 4, -120).applyQuaternion(pl.quat).add(pl.pos);   // [2026-12-15] 前の左（元：後ろ -45,12,60）
        const to = _v2.copy(tgt).sub(w.pos); let dist = to.length();
        if (dist > 400) { to.y += Math.min(300, dist * 0.3); }   // 遠いうちは少し上を回って戻る
        w.vel.copy(to).normalize().multiplyScalar(Math.min(1000, 60 + dist * 1.5)).add(pl.vel);
        if (dist < 40) w.pos.lerp(tgt, 1 - Math.exp(-3 * dt)); else w.pos.addScaledVector(w.vel, dt);
        this._face(w, w.vel, dt, 0);
      } else if (w.state === 'supply') {
        const tgt = _v.set(...M1.rinSupply).applyQuaternion(pl.quat).add(pl.pos);
        w.vel.copy(tgt).sub(w.pos).multiplyScalar(6).add(pl.vel);
        w.pos.lerp(tgt, 1 - Math.exp(-6 * dt));
        w.quat.slerp(pl.quat, 1 - Math.exp(-5 * dt));
      } else if (w.state === 'disabled') {
        w.vel.multiplyScalar(Math.exp(-w.stopK * dt));
        w.pos.addScaledVector(w.vel, dt);
        _q.setFromEuler(new THREE.Euler(w.spin.x * dt, w.spin.y * dt, w.spin.z * dt)); w.quat.multiply(_q);
      } else if (w.state === 'towed') {
        const tw = this.tows.find(x => x.w === w); if (!tw) continue;
        tw.t += dt;
        const slot = this._towSlot(tw.side, _v);
        slot.addScaledVector(_v2.set(Math.sin(this.t * 0.9 + tw.side), Math.sin(this.t * 0.7), 0).applyQuaternion(pl.quat), 1.5);   // 少し揺れる
        if (tw.t < M1.pullSec) {
          const k = tw.t / M1.pullSec, s = k * k * (3 - 2 * k);
          w.pos.copy(tw.p0).lerp(slot, s);
          w.quat.copy(pl.quat).multiply(tw.qRel);   // [2026-12-15] 向きを自機にそろえない（変な格好のまま）
        } else {
          w.pos.lerp(slot, 1 - Math.exp(-3 * dt));   // 少し遅れてついてくる
          w.quat.copy(pl.quat).multiply(tw.qRel);
        }
        w.vel.copy(pl.vel);
      }
    }
  }
  _face(w, dir, dt, roll = 0) {
    if (dir.lengthSq() < 1) return;
    const f = _v3.copy(dir).normalize();
    _m.lookAt(_v4.set(0, 0, 0), f, _up); _q.setFromRotationMatrix(_m);
    if (roll) _q.multiply(_q2.setFromAxisAngle(_z, roll));
    w.quat.slerp(_q, 1 - Math.exp(-4 * dt));
  }

  // ---------------------------------------------------------------- 見た目（砲の溜め・防衛射撃・止まった機体の煙と火花・曳航の線・時間切れの光）
  _buildVisuals() {
    const d = this.d, ld = new THREE.TextureLoader();
    const sheet = (f, cb) => ld.load(`textures/${f}.webp`, (t) => { t.colorSpace = THREE.SRGBColorSpace; cb(t); });
    this.charge = new THREE.Sprite(new THREE.SpriteMaterial({ color: new THREE.Color(1.6, 1.3, 1.0), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
    this.charge.visible = false; d.scene.add(this.charge);
    sheet('fx_cannon_charge', (t) => { t.repeat.set(0.25, 0.25); this.charge.material.map = t; this.charge.material.opacity = 1; this.charge.material.needsUpdate = true; });
    this.bolts = [];
    const boltMat = new THREE.SpriteMaterial({ color: new THREE.Color(2.2, 1.4, 1.0), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
    sheet('fx_enemy_bolt', (t) => { boltMat.map = t; boltMat.opacity = 1; boltMat.needsUpdate = true; });
    for (let i = 0; i < 24; i++) { const s = new THREE.Sprite(boltMat.clone()); s.visible = false; s.scale.setScalar(90); d.scene.add(s); this.bolts.push({ s, on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0 }); }
    sheet('fx_enemy_bolt', (t) => { for (const b of this.bolts) { b.s.material.map = t; b.s.material.opacity = 1; b.s.material.needsUpdate = true; } });
    // 曳航の線。[2026-12-15] 本人「牽引ロープも見せて」：太さ 0.3m の暗い灰色（宇宙で見えなかった）→ 太さ 0.9m の明るい橙（光の影響を受けない色）
    const cg = new THREE.CylinderGeometry(0.9, 0.9, 1, 8, 1, true); cg.translate(0, 0.5, 0); cg.rotateX(Math.PI / 2);
    this.ropes = [0, 1].map(() => { const m = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: 0xffb347 })); m.visible = false; m.frustumCulled = false; d.scene.add(m); return m; });
    // 時間切れ：砲口からコロニーへの太い光
    const bg = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true); bg.translate(0, 0.5, 0); bg.rotateX(Math.PI / 2);
    this.beam = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.2, 1.0), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    this.beam.visible = false; this.beam.frustumCulled = false; d.scene.add(this.beam);
  }
  _hideAll() {
    this.charge.visible = false; this.beam.visible = false;
    for (const b of this.bolts) { b.on = false; b.s.visible = false; }
    for (const r of this.ropes) r.visible = false;
  }
  _fx(dt) {
    const d = this.d;
    // 砲の溜め（ループ）：時間が進むほど大きく
    if (this.charge.visible && this.charge.material.map) {
      const f = Math.floor(this.t * 14) % 16; this.charge.material.map.offset.set((f % 4) * 0.25, 0.75 - Math.floor(f / 4) * 0.25);
      this.charge.position.copy(this.muzzle).add(_v.set(6, 0, 0));
      this.charge.scale.setScalar(160 + 260 * Math.min(1, this.clock / M1.limit));
    }
    // 防衛射撃：ハルが囮のあいだ（被弾のあとも、砲が止まるまで間を空けて続く）
    const haru = d.wing[0];
    const firing = !this.cannonDown && (this.phase === 'P2' || this.phase === 'P3') && this.emitters.length && haru.state === 'decoy';
    if (firing) {
      this.boltT -= dt;
      if (this.boltT <= 0) {
        this.boltT = M1.boltEvery;
        const b = this.bolts.find(x => !x.on);
        if (b) {
          const e = this.emitters[(Math.random() * this.emitters.length) | 0];
          b.on = true; b.p.copy(e); b.v.copy(haru.pos).addScaledVector(haru.vel, -0.35).add(_v.set((Math.random() - 0.5) * 160, (Math.random() - 0.5) * 120, (Math.random() - 0.5) * 160)).sub(e);   // 遅れて追う＝当たらない
          b.life = b.v.length() / M1.boltSpeed + 0.3; b.v.normalize().multiplyScalar(M1.boltSpeed); b.s.visible = true;
        }
      }
    }
    for (const b of this.bolts) {
      if (!b.on) continue;
      b.life -= dt; b.p.addScaledVector(b.v, dt); b.s.position.copy(b.p);
      // 画像は右向きの光。画面上での進む向きに回す
      _v.copy(b.p).project(d.camera); _v2.copy(b.p).addScaledVector(b.v, 0.05).project(d.camera);
      b.s.material.rotation = Math.atan2((_v2.y - _v.y) / d.camera.aspect, _v2.x - _v.x) || 0;
      if (b.life <= 0) { b.on = false; b.s.visible = false; if (b.hitW) { const w = b.hitW; b.hitW = null; this._boltHit(w); } }
    }
    // 止まった機体：煙と火花（ハルは被弾。リンはエネルギー切れなので出さない）
    this.fxT -= dt;
    if (this.fxT <= 0) {
      this.fxT = 0.35;
      if (haru.damaged && haru.state !== 'docked') {
        if (Math.random() < 0.6) d.explosions.sprite('spark', _v.copy(haru.pos).add(_v2.set(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5).multiplyScalar(8)), 12 + Math.random() * 8, 0.6);
        if (Math.random() < 0.5) d.explosions.sprite('leak', _v.copy(haru.pos).add(_v2.set(Math.random() - 0.5, Math.random() * 0.5, Math.random() - 0.5).multiplyScalar(6)), 16 + Math.random() * 10, 1.8, 0.45);
      }
    }
    // 曳航の線
    this.ropes.forEach((r, i) => {
      const tw = this.tows[i]; if (!tw) { r.visible = false; return; }
      const a = _v.set(tw.side * 3, -2, 6).applyQuaternion(d.player.quat).add(d.player.pos), b = tw.w.pos;
      const L = a.distanceTo(b); if (L < 0.1) { r.visible = false; return; }
      r.visible = true; r.position.copy(a); r.lookAt(b); r.scale.set(1, 1, L);
    });
  }
  // ---------------------------------------------------------------- 道中の岩の帯（当たり判定は球。見た目の岩の 0.9 倍）
  _buildRocks() {
    if (this.rocks) return;
    const d = this.d, rnd = mulberry32(M1.seed), rocks = [];
    const from = new THREE.Vector3(0, 1200, -14000), to = this.cannonC.clone();   // 人工惑星を越えたあとの、砲へのまっすぐな道筋
    this.slabs = [];   // [2026-12-12] 帯（の層）の中心（道案内が抜け道を探す）
    this.belts = [];   // 帯ごとの岩（見た目の出し入れ・当たりの絞り込み）
    for (let k = 0; k < M1.beltN; k++) {
      const z0 = M1.belt0 + (M1.belt1 - M1.belt0) * (k / Math.max(1, M1.beltN - 1));
      const belt = { z: z0, rocks: [] };
      for (let L = 0; L < M1.beltLayers; L++) {
        const z = z0 - (L - (M1.beltLayers - 1) / 2) * M1.layerGap;
        const c = from.clone().lerp(to, (z - from.z) / (to.z - from.z));
        this.slabs.push(c.clone());
        let placed = 0, tries = 0;
        // 層ごとに、前の層の岩と重ならない所（＝前の層の隙間の後ろ）を少しだけ優先して、まっすぐの抜け道をふさぐ
        const prev = L > 0 ? belt.rocks.slice() : null;
        while (placed < M1.beltRocks && tries++ < M1.beltRocks * 60) {
          const first = placed === 0;   // 道筋の真ん中には必ず大岩
          const a = rnd() * Math.PI * 2, rr = first ? (L === 0 ? 0 : 520) : Math.sqrt(rnd()) * M1.beltR;
          const r = first ? M1.rockMax : M1.rockMin + Math.pow(rnd(), 1.4) * (M1.rockMax - M1.rockMin);
          const p = new THREE.Vector3(c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr * 0.85, c.z + (rnd() - 0.5) * 2 * M1.beltDepth);
          if (rocks.some(o => Math.abs(o.p.z - p.z) < 2000 && o.p.distanceTo(p) < o.r + r + M1.gapMin)) continue;
          if (prev && tries < M1.beltRocks * 30) {   // 前半の試行は「前の層の岩の真後ろ」を避ける（正面から見て隙間を埋める）
            let behind = false;
            for (const o of prev) { const dx = o.p.x - p.x, dy = o.p.y - p.y; if (dx * dx + dy * dy < (o.r + r * 0.4) ** 2) { behind = true; break; } }
            if (behind) continue;
          }
          const o = { p, r, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)), v: rnd() < 0.5 ? 0 : 1, alive: true, belt: k };
          rocks.push(o); belt.rocks.push(o);
          placed++;
        }
      }
      this.belts.push(belt);
    }
    this.rocks = rocks;
    const mat = d.rockMat || new THREE.MeshStandardMaterial({ color: 0x8a8580, roughness: 0.95 });
    const geos = [rockGeo(2, 61, new THREE.Vector3(1, 0.8, 0.9)), rockGeo(2, 79, new THREE.Vector3(1, 0.7, 0.85))];
    for (const g of geos) { g.computeBoundingSphere(); }
    // 帯ごと・形ごとに InstancedMesh（近い帯だけ出す）
    this.rockMesh = [];
    for (const belt of this.belts) {
      belt.mesh = geos.map((g, i) => {
        const n = belt.rocks.filter(o => o.v === i).length;
        const m = new THREE.InstancedMesh(g, mat, Math.max(1, n)); m.castShadow = false; m.receiveShadow = true; m.visible = false; m.count = n;
        m.userData.br = g.boundingSphere.radius; d.scene.add(m); this.rockMesh.push(m); return m;
      });
      const idx = [0, 0];
      for (const o of belt.rocks) { o.mesh = belt.mesh[o.v]; o.i = idx[o.v]++; }
    }
  }
  _resetRocks() {
    const _s = new THREE.Vector3(), M = new THREE.Matrix4();
    for (const o of this.rocks) { o.alive = true; const k = o.r / (o.mesh.userData.br || 1); M.compose(o.p, o.q, _s.set(k, k, k)); o.mesh.setMatrixAt(o.i, M); }
    for (const m of this.rockMesh) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); m.visible = false; }
    this._rockVis(true);
  }
  /** 自機に近い帯だけ見せる */
  _rockVis(force) {
    if (!this.belts) return;
    const z = this.d.player.pos.z;
    for (const b of this.belts) { const on = this.active && Math.abs(b.z - z) < M1.beltShow; if (force || b.mesh[0].visible !== on) for (const m of b.mesh) m.visible = on; }
  }
  /** 自機と岩の当たり（押し戻し＋跳ね返り＋手応え）。hit(dmg, point) は main の hitPlayer */
  collide(R, hit) {
    if (!this.active || !this.rocks) return;
    const pl = this.d.player, p = pl.pos;
    this._rockVis();
    for (const b of this.belts) {
    if (Math.abs(b.z - p.z) > 2200) continue;
    for (const o of b.rocks) {
      if (!o.alive) continue;
      const rr = o.r * 0.9 + R, dx = p.x - o.p.x, dy = p.y - o.p.y, dz = p.z - o.p.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= rr * rr) continue;
      const dd = Math.sqrt(d2) || 1, n = _v.set(dx / dd, dy / dd, dz / dd);
      p.copy(o.p).addScaledVector(n, rr + 0.05);
      const vn = pl.vel.dot(n);
      if (vn < 0) { pl.vel.addScaledVector(n, -1.35 * vn); if (hit && (!o.hitT || this.t - o.hitT > 0.25)) { o.hitT = this.t; this.rockHits = (this.rockHits || 0) + 1; hit(Math.min(30, -vn * 0.15 + 2), o.p.clone().addScaledVector(n, o.r * 0.9)); } }
    }
    }
  }
  /** 極太のビーム（P から D へ L、太さ R）に掛かった岩を壊す。壊した数を返す */
  beamRocks(P, D, L, R) {
    if (!this.rocks) return 0;
    let n = 0; const Z = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const o of this.rocks) {
      if (!o.alive) continue;
      _v.copy(o.p).sub(P); const s = Math.min(L, Math.max(0, _v.dot(D)));
      if (_v.addScaledVector(D, -s).lengthSq() > (o.r + R) ** 2) continue;
      o.alive = false; o.mesh.setMatrixAt(o.i, Z); o.mesh.instanceMatrix.needsUpdate = true; n++;
      if (n <= 4) this.d.explosions.spawn(o.p.clone(), Math.min(40, 6 + o.r / 3));
    }
    return n;
  }
  _lateBeam() {
    const a = this.muzzle, b = this.d.colonyPos, L = a.distanceTo(b);
    this.beam.visible = true; this.beam.position.copy(a); this.beam.lookAt(b);
    const w = 40 * Math.min(1, this.lateT * 4); this.beam.scale.set(w, w, L * Math.min(1, this.lateT * 3));
  }

  // ---------------------------------------------------------------- 画面（指示書43：時間の枠・警告の縁・結果の背景。文字はゲームが描く）
  _buildHud() {
    const root = document.createElement('div'); root.id = 'm1hud';
    root.style.cssText = 'position:fixed;left:50%;top:14px;transform:translateX(-50%);width:256px;height:96px;display:none;pointer-events:none;z-index:15;font-family:inherit;color:#ffb347;text-align:center;background:url(textures/ui_timer_frame.webp) center/100% 100% no-repeat';
    root.innerHTML = '<div style="font-size:11px;letter-spacing:.18em;margin-top:14px;opacity:.85">CANNON FIRES IN</div><div class="tm" style="font-size:30px;letter-spacing:.08em;line-height:1.1;font-variant-numeric:tabular-nums"></div>'
      + '<div class="sp" style="position:absolute;left:28px;right:28px;bottom:13px;height:4px;background:rgba(141,255,214,.18);display:none"><b style="display:block;height:100%;width:0;background:#8dffd6"></b></div>';
    document.body.appendChild(root);
    const warn = document.createElement('div');
    warn.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:14;opacity:0;transition:opacity .25s;background:url(textures/ui_warn_overlay.webp) center/100% 100% no-repeat';
    document.body.appendChild(warn);
    this.hud = { root, tm: root.querySelector('.tm'), sp: root.querySelector('.sp'), spb: root.querySelector('.sp b'), warn };
    this.flashT = 0;
    // 砲の位置の印（既存の印と同じ作り。hud.marker で動かす）
    const home = document.getElementById('home');
    this.tgt = document.createElement('div'); this.tgt.className = 'mk threat'; this.tgt.innerHTML = '<div class="d"></div><span>CANNON</span><em></em>'; this.tgt.style.display = 'none';
    (home && home.parentNode ? home.parentNode : document.body).appendChild(this.tgt);
    this.nav = new M1Nav({ scene: this.d.scene, hud: this.d.hud });
    // 結果の画面
    const res = document.createElement('div'); res.id = 'm1result';
    res.style.cssText = 'position:fixed;inset:0;z-index:40;display:none;align-items:center;justify-content:center;flex-direction:column;color:#8dffd6;background:#05080f url(textures/ui_result_bg.webp) center/cover no-repeat;letter-spacing:.12em;cursor:pointer';
    res.innerHTML = '<div style="font-size:13px;opacity:.75">MISSION 01</div><div class="h" style="font-size:34px;margin:10px 0 18px">任務完了</div><div class="b" style="font-size:15px;line-height:2;color:#cfe;text-align:center"></div><div style="margin-top:28px;font-size:12px;color:#ffb347">クリック／Enter／Ⓐ で自由飛行へ</div>';
    document.body.appendChild(res); this.result = res;
    res.addEventListener('click', () => this.closeResult());
    addEventListener('keydown', (e) => { if (this.resultShown && (e.code === 'Enter' || e.code === 'NumpadEnter')) this.closeResult(); });
  }
  _flash(sec) { this.flashT = sec; }
  _hudUpdate(dt) {
    const h = this.hud, left = Math.max(0, M1.limit - this.clock);
    const show = !this.cannonDown && this.phase !== 'P0' && this.phase !== 'off';
    h.root.style.display = show ? '' : 'none';
    if (show) {
      h.tm.textContent = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
      h.sp.style.display = this.phase === 'P2' || this.phase === 'P3' ? '' : 'none'; h.spb.style.width = `${Math.round(this.supply * 100)}%`;
    }
    if (this.flashT > 0) this.flashT -= dt;
    const blink = (this.flashT > 0 || (show && left <= 10)) && (Math.floor(performance.now() / 350) % 2 === 0);
    h.warn.style.opacity = blink ? 1 : 0;
  }
  /** 着艦が終わった（main.js の updateLanding）。結果を出し、閉じたら onClose */
  showResult(onClose) {
    if (this.resultShown) return; this.resultShown = true; this.onClose = onClose;
    this.d.bgm.silent = false; this.hud.root.style.display = 'none'; this.hud.warn.style.opacity = 0;
    const c = this.clockAtHit != null ? this.clockAtHit : this.clock;
    let first = true; try { first = localStorage.getItem('roman.m1Cleared') !== '1'; localStorage.setItem('roman.m1Cleared', '1'); } catch (e) { /* */ }
    this.result.querySelector('.b').innerHTML = `軌道照射砲：機能停止<br>砲の発射まで残り ${Math.max(0, Math.round(M1.limit - c))} 秒<br>ハル・リン：曳航して帰艦`
      + (first ? '<br><span style="color:#ffb347">自機を改修 ― 極太レーザーを単独で撃てるようになった（1出撃 3発・母艦で補給）</span>' : '<br><span style="opacity:.7">極太レーザー（単独）：1出撃 3発</span>');
    this.result.style.display = 'flex';
  }
  closeResult() { if (!this.resultShown) return; this.resultShown = false; this.result.style.display = 'none'; const f = this.onClose; this.onClose = null; if (f) f(); }
}

function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
