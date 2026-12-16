// [EMBER 骨組み 2026-12-13] EMBER LINE（第二話）の進行役。採用した台本（conversation/ember_lines.json、本文は変えない）を、場面ごとの合図（trigger キー）で流す。
// 流れ：発艦 → 宇宙 → 降下の航路 → 突入の炎（音が消え会話だけ） → 街の空 → 自爆ドローンの襲撃 → 静けさ・修復ドローン → 追跡 → 雲の壁（絞った極太で穴） → リング → 帰還（自動飛行） → 終わりの画面 → 各話選択へ
// リングは撃てるし壊せる（ringAttack）。壊すと発見の会話は止まり、信号が切れ、残りのドローンは光を消す。見送りなしで帰還し、最終報告だけは流す。
// 部品は Gemini の本物（./repair_drones.js ./cloud_wall.js ./autoflight.js ./endcard.js）があればそれを、無ければ ./standins.js の仮を使う。
// 座標：街（イカロス）の中の座標＝local。世界の座標＝base（行き先の原点）＋local。
import * as THREE from 'three';
import * as SI from './standins.js';
import { ReturnCam } from './return_cam.js'; // [EMBER G9]
import { ReturnFx } from './return_fx.js'; // [EMBER G9]

// [2026-12-15] 帰還の見送りドローン（本人の指示でカット）。true で元に戻る
const SEE_OFF_DRONE = false;
export const EMBER = {
  ring: [100, 732, -3790], ringR: 230,
  ringAttack: true, ringHp: 600,
  // [雲の下へ 2026-12-15] 降下は雲の層（300..348）の下で終わる。街の場面（襲撃・修復）も雲の下へ。緑の光は雲の天井を抜けて雲の壁へ上がる
  // [2026-12-16] 本人「真正面に進むとリングがあるのもダメ」「緑の光の地点を変える必要がある」：街に出る向きを右へ 65° 回した（descent.js の arriveYaw）。
  //   街の場面（襲撃の目安・ツタ・運搬・修理）もその向きの先へ移し、緑の光はそこから街の上を回って大きな雲へ入る。位置は建物に当たらないことを確かめた所
  assaultAt: [947, 190, 1535],         // 襲撃の群れの中心（街に出た位置の前方）。元 [-50, 190, 900]
  propsAt: [-120, 170, 500],           // 燃料タンク・コンテナ
  repairAt: [[1948, 120, 928], [2400, 160, 1060], [2574, 140, 765]],   // ツタ（高い棟のそば）・運搬・修理。元 [[-160,120,-300],[40,160,-600],[-60,140,-900]]
  guidePath: [[2400, 200, 0], [1900, 260, -700], [1300, 420, -1200], [700, 650, -1500], [575, 700, -1880]],   // 修理の位置から大きな雲の手前へ、最後は雲の中へ
  glimpseAt: [200, 650, -1350], glimpseTo: [150, 680, -1800],   // 最初に見える緑の光：大きな雲の手前に出て、雲の中へ入って消える
  // [2026-12-16] 本人「大きな雲もサイズアップ　浮島や大きなリングを囲み、だいぶ余裕を持った空間としよう。上下にも長くそこだけビルなども見えない感じ。外周の雲は渦巻いているイメージ」：
  //   雲の壁は街に出たときから出ていて（リングを隠す）、浮島（一番遠い縁でも中心から約1250m）とリングを内側 1900m・上下 1100m の空間で囲む。厚み 450m。
  //   その円の中の街の棟は消す（voidR、地面の高さで外側の雲に隠れる広さ）。渦：縦の軸まわりに回る（swirl rad/s）＋高さで筋がずれる（twist rad/m）
  wall: { center: [-80, 700, -3880], radii: [2350, 1550, 2350], thick: 450, swirl: 0.03, twist: 0.0005, voidR: 2200 },
  wallNear: 900,                       // 追う緑の光が雲の外側からこの距離（m）まで来たら雲の壁の場面へ（元は航路の 55%）
  wallFadeIn: 3, wallFadeOut: 2.4,     // 雲の壁が出る秒数・消える秒数（レーザーが当たったら全部消える）
  guardAt: [180, 820, -2450],          // 雲の入口の番機
  wreckAt: [100, 330, -3790], wreckR: 320, wreckN: 300,
  returnPath: [[100, 780, -3420], [140, 920, -2450], [160, 1180, -1450], [110, 1520, -450], [80, 1860, 650], [90, 2140, 1900], [100, 2380, 3300]], // [EMBER G9]
  cloudsOnly: 22,                      // [EMBER G9] 帰還のあと雲海・暗くなる空を見せる秒数（リング維持）
  cloudsOnlyDestroyed: 30,             // [EMBER G9] リング破壊時はより長い静寂のホールド
  returnSpeed: 112,                    // [EMBER G9] 帰還飛行の巡航速度（リング維持）
  returnSpeedDestroyed: 104,           // [EMBER G9] 帰還飛行の巡航速度（リング破壊）
  calmWatchMax: 20,
  cityGapMin: 8, cityGapMax: 12,       // [2026-12-15] 街の台詞と台詞の間（秒）：街 → 雲 → 緑の光 → 降下の台詞。順番は同じ
  // [2026-12-16] 本人「このミッションでは、攻撃ドローンなし」：襲撃の群れ・雲の入口の番機・修復機を撃ったときの増援を出さない。true で元に戻る
  attackDrones: false,
  entryBgm: 0.45,                      // （使っていない：2026-12-16 本人「大気圏突入時　BGMカット」で突入の曲をやめた。元は突入中の曲の大きさ）
  // [2026-12-16] 本人「極太を撃ったところから強制イベント」「ゆっくり飛行して視点切り替えで色々見たあと、浮島に降りてドローンのイベントを見る。全部強制で繋げて。ただ、視点移動は自由にさせて」
  //   雲を晴らした極太の照射が終わったら、自動でゆっくり雲の中へ → リングに近い浮島（ISL[landIsle]）の、リング側の縁に降りてリングの方を向く → 発見の場面 → 帰還（元のまま）
  forcedSpeed: 55,                     // 強制移動の速さ（m/s）。ふだんの巡航よりずっと遅い
  forcedAlt: 790,                      // 雲の中を進む高さ（浮島と遺構の上を越える）
  landIsle: 3, landEdge: 0.86, landHover: 8,   // 降りる浮島（落ちない島・リングから約330m）、縁のどこまで出るか（半径に対する割合）、島の上に浮く高さ
  landFrom: [-0.3, 0.95],              // 降りる向きの逆（島のどちら側から入ってくるか。遺構の柱を避けて北西から）
  // [2026-12-16] 本人「時間設定を調整、エンディングに向けて夕陽となるように時間合わせて」：原本の映像時刻 ft（0 夜明け・100 昼・180 午後の金色・215 リングの夕陽・245 日没・275 夜）。
  //   街に出たとき start、場面ごとの目安へ rate（ft/秒）でだけ進む（戻らない）。浮島に降りたら 215（原本の映像がリングに着く時刻）、帰還で 226（元のまま）
  tod: { start: 150, city: 172, chase: 182, wall: 192, discover: 205, landed: 215, rate: 0.35 },
  freeMax: 60, freeNear: 800,          // [2026-12-15] 降下の台詞のあとは自由に飛べる。群れの中心に 800m まで近づくか 60 秒で襲撃
};
const loadOr = async (p, fb) => { try { return await import(p); } catch (_) { return fb; } };

export class EmberLine {
  /** c：{ scene, player, radio, audio, bgm, weapons, hostiles, propMux, descent, explosions, shake, pc, playerR, mode()（S.mode）, toEpisodes() } */
  constructor(c) {
    this.c = c; this.active = false; this.phase = 'off'; this.lines = null; this.q = []; this.said = new Set(); this.info = null;
    this.thickOk = false; this.ringDown = false;
    fetch('conversation/ember_lines.json').then(r => r.json()).then(j => { this.lines = j.lines; }).catch(e => console.error('ember lines', e));
    this.mods = null;
    Promise.all([loadOr('./repair_drones.js', SI), loadOr('./cloud_wall.js', SI), loadOr('./autoflight.js', SI), loadOr('./endcard.js', SI)])
      .then(([a, b, d, e]) => { this.mods = { RepairDrones: a.RepairDrones, CloudWall: b.CloudWall, AutoFlight: d.AutoFlight, EndCard: e.EndCard }; });
    this.white = document.createElement('div');
    this.white.style.cssText = 'position:fixed;inset:0;background:#f4f7fb;opacity:0;pointer-events:none;z-index:30';
    document.body.appendChild(this.white);
    this._l = new THREE.Vector3(); this._w = new THREE.Vector3(); this._o = new THREE.Vector3(); this._f = new THREE.Vector3(); this._e = new THREE.Vector3();
  }
  // ---------------------------------------------------------------- 会話
  say(key, again) {
    if (!this.lines || (!again && this.said.has(key))) return false;
    this.said.add(key);
    for (const l of this.lines) if (l.trigger === key && !l.cut) this.q.push(l);   // [2026-12-16] cut の付いた行（本人がカットした台詞）は流さない
    return true;
  }
  cut(keys) { this.q = this.q.filter(l => !keys.includes(l.trigger)); }
  idle() { return this.q.length === 0 && !this.c.radio.busy(); }
  /** [2026-12-15] 本人「発艦前に説明（イカロスの関係・救難信号まで）、全部終わったら発艦」：甲板で launch と space の台詞を流す。終わったら true（main.js が発艦を許す） */
  preLaunch(dt) {
    if (!this.active) return true;
    this.preT += dt; this._talk();
    if (this.preT > 0.8) this.say('launch');
    if (this.said.has('launch') && this.idle()) this.say('space');
    return this.said.has('space') && this.idle();
  }
  _talk() {
    const r = this.c.radio;
    if (!this.q.length || (r.ready ? !r.ready('ember:' + this.q[0].trigger) : r.busy())) return;   // [2026-12-16] 台詞の間：同じきっかけの行どうしは短く、別のきっかけの行は長くあける（radio.js の RADIO_GAP）
    const l = this.q.shift();
    if (r.external({ s: l.s, ja: l.ja, en: '', grp: 'ember:' + l.trigger }, null, false) && r.textOnly) r.textOnly();
  }
  // ---------------------------------------------------------------- 入口（main.js から）
  begin() {
    this.stop(true);
    this.active = true; this.phase = 'space'; this.t = 0; this.said.clear(); this.q = []; this.launched = false; this.preT = 0;
    this.thickOk = false; this.ringDown = false; this.burnT = 0; this.forced = null; this.forcePend = false;
    this.c.audio.signal?.(0.25);
  }
  stop(keepWhite) {
    if (!this.active && this.phase === 'off') return;
    this.active = false; this.phase = 'off'; this.q = [];
    this.c.audio.muteWorld?.(false); this.c.audio.entry?.(0, 0.5); this.c.audio.signalStop?.(); this.c.audio.urgentBeep?.(null); this.c.bgm.hold?.(false); this.c.bgm.fadeTo?.(1, 1);
    this.c.weapons.setNarrow?.(false);
    if (this.drones) { this.drones.dispose(); this.drones = null; }
    if (this.wall) { this.wall.dispose(); this.wall = null; }
    if (this.info && this.info.stage && this.info.stage.setVoid) this.info.stage.setVoid(null);   // [2026-12-16] 雲の中の街を元へ
    if (this.info && this.info.stage && this.info.stage.setTod) this.info.stage.setTod(null); this.tod = null;   // [2026-12-16] 時刻も原本の進みへ
    if (this.ringProps) { this.c.propMux.remove(this.ringProps); this.ringProps = null; }
    if (this.droneProps) { this.c.propMux.remove(this.droneProps); this.droneProps = null; }
    if (this.ringMesh) this.ringMesh.visible = true;
    if (this.card) { this.card.dispose(); this.card = null; }
    if (this._retFx) { this._retFx.dispose(); this._retFx = null; } // [EMBER G9]
    this._retCam = null; // [EMBER G9]
    if (this.info && this.info.stage && this.info.stage.setReturnMood) this.info.stage.setReturnMood({ active: false }); // [EMBER G9]
    this.auto = null; this.forced = null; this.forcePend = false; if (!keepWhite) this.white.style.opacity = '0';
  }
  /** 突入の炎を街へ移してよいか（炎の会話が終わるまで炎を続ける） */
  burnReady() { return !this.active || (this.said.has('fire') && this.idle()); }
  /** 突入の炎の中で街へ移った。info：イカロスの行き先（base・stage） */
  arrived(info) {
    if (!this.active) return;
    this.info = info; this.phase = 'city'; this.t = 0; this.gapT = 0; this.gapNeed = null; this.freeT = 0;
    const st = info.stage;
    this.ringMesh = null;
    if (st && st.W) st.W.scene.traverse(o => { const p = o.geometry && o.geometry.parameters; if (!this.ringMesh && o.isMesh && p && p.radius && Math.abs(p.radius - EMBER.ringR) < 1) this.ringMesh = o; });
    this._build();
    this.tod = EMBER.tod.start; st?.setTod?.(this.tod, true);   // [2026-12-16] 街に出たときは午後
  }
  /** [2026-12-16] 時刻を場面の目安へ進める（夕陽で終わるように） */
  _tod(dt) {
    const T = EMBER.tod, ph = this.phase, st = this.info && this.info.stage;
    if (!st || !st.setTod || ph === 'return') return;
    const goal = this.forced === 'landed' || this.forced === 'land' ? T.landed : (T[ph] != null ? T[ph] : (ph === 'assault' || ph === 'calm' ? T.city : T.start));
    if (this.tod == null) this.tod = T.start;
    if (this.tod < goal) this.tod = Math.min(goal, this.tod + T.rate * dt);
    st.setTod(this.tod);
  }
  /** [2026-12-16] 本人「光を失うドローンとか　どれがどれだかわからないので、視線を向けるようにして」：強制移動中に見せたいもの（世界の座標）。
   *  main.js が首の向き（操縦席）・カメラ（外から）をそちらへ向ける。見回しはその上に足すので、自由に動かせる（離すとこちらへ戻る） */
  lookTarget() {
    if (!this.forcedOn || !this.drones) return null;
    const s = this.said, d = (id) => this.drones.list.find(x => x.id === id);
    let p = null, max = 1.3;
    if (s.has('discover_end')) p = EMBER.ring;
    else if (s.has('discover_work')) { const w = d('ring1') || d('ring2') || d('ring3'); p = w ? w.pos : EMBER.ring; }
    else if (s.has('wreck_seen')) p = EMBER.wreckAt;
    else if (s.has('retire_first')) { const r = d('ring0'); p = r ? r.pos : EMBER.wreckAt; max = 1.6; }   // 光を失って落ちていく1機目を追う
    else if (s.has('discover_repair')) { const w = d('ring1') || d('ring0'); p = w ? w.pos : EMBER.ring; }
    else if (s.has('discover') || this.forced !== 'fly') p = EMBER.ring;
    if (!p) return null;
    const v = Array.isArray(p) ? p : [p.x, p.y, p.z];
    return { pos: this.W(v, this._lk || (this._lk = new THREE.Vector3())), max };
  }
  _build() {
    const M = this.mods || SI, c = this.c, base = this.info.base;
    this.root = this.root || new THREE.Group(); this.root.position.copy(base); if (!this.root.parent) c.scene.add(this.root);
    this.drones = new M.RepairDrones(this.root, { pc: c.pc, onShot: (id) => this._shot(id) });
    this.droneProps = { list: [], hit: (p, d, at) => this.drones.hit(p, d, at) };
    const WC = EMBER.wall;
    this.wall = new M.CloudWall(this.root, { pc: c.pc, center: WC.center, radii: WC.radii, thick: WC.thick, swirl: WC.swirl, twist: WC.twist });
    // [2026-12-16] 本人「リングを隠す雲がない」：12-15 から追跡の終わりまで隠していたのをやめ、街に出たときから出しておく（リングは雲に隠れる）。
    //   消えるのは極太で払ったときだけ（雲の壁の場面のみ。払うと雲は全部消える）
    this.wallState = 'shown'; this.wallF = 1; this.wall.setFade?.(1); if (!this.wall.setFade) this.wall.setVisible?.(true);
    this.info.stage?.setVoid?.([WC.center[0], WC.center[2], WC.voidR]);   // 雲の中には街の棟を出さない
    c.propMux.add(this.droneProps);
  }
  /** [緑の光 2026-12-15] 画面の目印を付ける先（世界の座標）。無ければ null。追う光 → 光が雲へ入ったら雲の壁 */
  guideTarget(out) {
    if (!this.active || !this.info || !this.drones) return null;
    const ph = this.phase;
    const find = (id) => this.drones.list.find(x => x.id === id && x.alive !== false);
    if (ph === 'city') { const g = find('glimpse'); return g ? { pos: this.W([g.pos.x, g.pos.y, g.pos.z], out), label: '緑の光' } : null; }
    if (ph === 'chase' || ph === 'wall') {
      if (ph === 'wall' && this.wallState === 'out') return null;
      const g = find('mend');
      if (g && !(ph === 'wall' && this.wallState !== 'hidden' && this.wall.whiteness(g.pos) > 0)) return { pos: this.W([g.pos.x, g.pos.y, g.pos.z], out), label: '緑の光' };
      if (ph === 'wall') return { pos: this.W(EMBER.ring, out), label: '雲の壁' };
    }
    return null;
  }
  // 局所座標 ⇄ 世界座標
  L(v, out) { return (out || this._l).copy(v).sub(this.info.base); }
  W(a, out) { return (out || this._w).set(a[0], a[1], a[2]).add(this.info.base); }
  // ---------------------------------------------------------------- 毎フレーム（自機の物理のあと）。返す：画面の案内文（無ければ ''）
  update(dt, prompt) {
    if (!this.active) return prompt;
    this.t += dt; this._talk();
    const c = this.c, P = c.player;
    if (this.phase === 'space') {
      if (!this.launched && c.mode() === 'flight') { this.launched = true; this.say('launch'); this.t = 0; }
      if (this.launched && this.t > 6 && this.idle()) this.say('space');
      const d = c.descent;
      if (d.phase === 'nav' && d.nav.i >= 1) this.say('space_dive');
      if (d.phase === 'burn') {
        this.burnT += dt;
        if (!this.said.has('shake')) { this.cut(['launch', 'space', 'space_dive']); c.radio.clear(); this.say('shake'); c.audio.muteWorld?.(true, 1.2); c.bgm.fadeTo?.(0, 1.2); c.bgm.hold?.(true); /* [2026-12-16] 本人「大気圏突入時　BGMカット」：突入の曲（entry）はやめて曲を消す。ガタガタ音・低いブースト音は残す。抜けたら fire_exit で今の曲が戻る */ c.audio.entry?.(1, 1.5); c.audio.signal?.(0); }   // [2026-12-16] 本人「大気圏、突入時、別のBGM流すか…ガタガタ音を足したい」→3つとも：突入の曲（bgm.js SCENE_TRACK.entry）を小さめに＋ガタガタ音＋低い噴射音（audio.entry）
        else if (this.idle()) this.say('fire');
        if (prompt && prompt.includes('読み込み中') && this.said.has('fire') && !this.idle()) prompt = '大気圏突入';
      }
      return prompt;
    }
    if (!this.info) return prompt;
    const pl = this.L(P.pos, this._e);
    if (this.drones) { this.drones.update(dt, { pos: pl }); this._syncDroneProps(); }
    if (this.wall) this._wall(dt, pl);
    if (this.ringMesh && this.wall && this.phase !== 'return' && !this.ringDown) this.ringMesh.visible = this.wallState === 'gone' || this.wallState === 'out' || (this.wallState !== 'hidden' && !this.wall.hides(c.cameraLocal ? c.cameraLocal(this._o) : pl, this._f.set(...EMBER.ring)));
    this._hostilesHold();
    if (this.forcePend && !this.forced && this.phase !== 'return' && !(c.weapons.locked && c.weapons.locked())) this._startForced();
    if (this.forced && this.phase !== 'return') this._forcedStep(dt);
    this._tod(dt);
    switch (this.phase) {
      case 'city': return this._city(dt, pl, prompt);
      case 'assault': return this._assault(dt, pl, prompt);
      case 'calm': return this._calm(dt, pl, prompt);
      case 'chase': return this._chase(dt, pl, prompt);
      case 'wall': return this._wallPhase(dt, pl, prompt);
      case 'discover': return this._discover(dt, pl, prompt);
      case 'return': return this._return(dt, pl, prompt);
    }
    return prompt;
  }
  _syncDroneProps() { const L = this.droneProps.list; L.length = 0; for (const d of this.drones.list) L.push({ id: d.id, pos: this.W([d.pos.x, d.pos.y, d.pos.z], new THREE.Vector3()), r: d.r, alive: d.alive !== false }); }
  // ---------------------------------------------------------------- 街の空
  _city(dt, pl, prompt) {
    const c = this.c;
    if (!this.said.has('fire_exit')) { this.say('fire_exit'); c.audio.muteWorld?.(false, 2); c.audio.entry?.(0, 2.5); c.bgm.hold?.(false); c.bgm.set?.('flight'); c.bgm.fadeTo?.(1, 3); c.audio.signal?.(0.3); }   // [2026-12-16] 突入の音を消す。曲は街の上空へそのまま続く（飛行用の曲なので flight でも替わらない）
    // [2026-12-15] 本人「一つ一つのイベントの間隔が短過ぎる。街を見て回る時間もほしい」：台詞が終わってから 8〜12 秒あけて次へ（順番は同じ）
    const idle = this.idle();
    this.gapT = idle ? (this.gapT || 0) + dt : 0;
    const gapOk = () => {
      if (this.gapNeed == null) this.gapNeed = EMBER.cityGapMin + Math.random() * (EMBER.cityGapMax - EMBER.cityGapMin);
      if (this.gapT < this.gapNeed) return false;
      this.gapNeed = null; this.gapT = 0; return true;
    };
    if (!this.said.has('city_seen')) { if (idle && this.t > 3) this.say('city_seen'); }
    else if (!this.said.has('cloud_seen')) { if (gapOk()) this.say('cloud_seen'); }
    else if (!this.said.has('green_light')) {
      if (gapOk()) { this.drones.spawn([{ id: 'glimpse', pos: EMBER.glimpseAt, job: 'mend', at: EMBER.glimpseAt }]); this.drones.setGuide?.('glimpse', true); this.glimpseT = 3; this.say('green_light'); }
    }
    else if (!this.said.has('descent_end')) { if (gapOk()) this.say('descent_end'); }
    else if (idle) {   // 降下の台詞のあと：自由に飛べる時間。群れに近づくか 60 秒で襲撃
      this.freeT = (this.freeT || 0) + dt;
      const a = EMBER.assaultAt, dx = pl.x - a[0], dy = pl.y - a[1], dz = pl.z - a[2];
      if (this.freeT >= EMBER.freeMax || dx * dx + dy * dy + dz * dz < EMBER.freeNear * EMBER.freeNear) {
        if (EMBER.attackDrones) this._startAssault();
        else { this.phase = 'calm'; this.t = 0; this._spawnRepair(); }   // [2026-12-16] 襲撃なしで、そのまま修復ドローンの場面へ
      }
    }
    if (this.glimpseT > 0) { this.glimpseT -= dt; if (this.glimpseT <= 0) this.drones.moveTo('glimpse', EMBER.glimpseTo, 120); }
    return prompt;
  }
  // ---------------------------------------------------------------- 襲撃（既存の自爆ドローン・浮遊物を街へ置き直す）
  _place(list, centerLocal, spread) {
    for (const o of list) {
      const p = this.W([centerLocal[0] + (Math.random() - 0.5) * spread, centerLocal[1] + (Math.random() - 0.5) * spread * 0.4, centerLocal[2] + (Math.random() - 0.5) * spread], new THREE.Vector3());
      if (o.home) o.home.copy(p); else o.home = p;
      if (o.off) o.off.set(0, 0, 0);
      o.pos.copy(p);
    }
  }
  _startAssault() {
    const h = this.c.hostiles;
    this.phase = 'assault'; this.t = 0;
    const use = h.swarm.filter(d => d.group <= 1), rest = h.swarm.filter(d => d.group > 1);
    this._place(use, EMBER.assaultAt, 500);
    for (const d of use) { d.alive = true; d.hp = 1; d.t = 0; d.vel.set(0, 0, 0); d.chase = false; }
    for (const d of rest) { d.alive = false; d.t = 1e9; }
    for (const w of h.wardens) { w.alive = false; w.t = 1e9; w.obj.visible = false; }
    const props = h.propList.filter((p, i) => i < 14);
    this._place(props, EMBER.propsAt, 420);
    for (const p of props) { p.alive = true; p.hp = p.kind === 'tank' ? 1 : 2; }
    for (const p of h.propList) if (!props.includes(p)) { p.alive = false; p.pos.set(0, -1e6, 0); }
    h._propDirty = true; h._drawSwarm && h._drawSwarm(); h._drawProps && h._drawProps(0);
    this.used = use; h.setActive(true);
    if (!this._blastWrapped) { const ob = h.onBlast; h.onBlast = (p, R, dmg) => { if (this.active && this.phase === 'assault') this.say('tank_blast'); ob && ob(p, R, dmg); }; this._blastWrapped = true; }
    h.lightsOn?.(true);
    this.say('assault_start');
    for (const g of h.swGroups) g.chase = true; for (const d of use) d.chase = true;
  }
  _hostilesHold() { const h = this.c.hostiles; if (!this.used) return; for (const d of h.swarm) if (!d.alive && d.t < 1e8) d.t = 1e9; for (const w of h.wardens) if (!w.alive && w.t < 1e8) w.t = 1e9; }
  _aimAt(kind) {
    const P = this.c.player, f = this._f.set(0, 0, -1).applyQuaternion(P.quat);
    for (const p of this.c.hostiles.propList) { if (!p.alive || p.kind !== kind) continue; this._o.copy(p.pos).sub(P.pos); const d = this._o.length(); if (d < 1500 && this._o.dot(f) / d > Math.cos(3 * Math.PI / 180)) return true; }
    return false;
  }
  _assault(dt, pl, prompt) {
    const c = this.c, h = c.hostiles, P = c.player;
    const alive = this.used.filter(d => d.alive);
    let near = Infinity; for (const d of alive) near = Math.min(near, d.pos.distanceTo(P.pos));
    if (this.t > 2) this.say('assault_charge');
    if (near < 600) this.say('assault_close');
    if (c.weapons.locks && c.weapons.locks.length) this.say('lock_first');
    if (this._aimAt('tank')) this.say('tank_aim');
    if (this._aimAt('crate')) this.say('crate_aim');
    if (alive.length <= this.used.length / 2) this.say('assault_half');
    if (!alive.length || this.t > 150) { this.say('assault_clear'); this.phase = 'calm'; this.t = 0; this._spawnRepair(); return prompt; }
    const cnt = `敵ドローン 残り ${alive.length}機`;   // [2026-12-15] 残りの数を画面に
    return prompt ? `${prompt}　${cnt}` : cnt;
  }
  // ---------------------------------------------------------------- 静けさ・修復ドローン
  _spawnRepair() {
    const [v, cr, m] = EMBER.repairAt;
    this._free(['glimpse']);
    this.drones.spawn([
      { id: 'vines', pos: v, job: 'vines', at: v },
      { id: 'carry', pos: cr, job: 'carry', at: cr, to: [cr[0] + 160, cr[1] + 20, cr[2] - 120] },
      { id: 'mend', pos: m, job: 'mend', at: m },
    ]);
    this.shots = 0; this.shotT = -1;
  }
  _free(ids) { if (this.drones && this.drones.remove) for (const id of ids) this.drones.remove(id); }   // 出番の済んだ機体を外す（同時に出せるのは8機まで）
  _shot(id) {
    if (!this.active) return;
    this.shots++; this.lastShot = this.t;
    if (this.phase === 'calm' || this.phase === 'chase') {
      if (this.shots === 1) { this.say('shot_repair_1'); this.shotT = this.t; }
      else if (this.said.has('shot_repair_stop') || this.shots > 6) this._cityHostile();
    }
  }
  _cityHostile() {
    if (!EMBER.attackDrones) return;   // [2026-12-16] 攻撃ドローンなし：増援も来ない
    if (this.said.has('shot_repair_2')) return;
    this.say('shot_repair_2');
    const h = this.c.hostiles;   // 番機が起き、残りの群れも来る（失敗にはしない）
    const ws = h.wardens.slice(0, 2), sw = h.swarm.filter(d => d.group > 1);
    const pl = this.L(this.c.player.pos, new THREE.Vector3());
    this._place(ws, [pl.x, pl.y + 120, pl.z - 700], 600); this._place(sw, [pl.x, pl.y + 60, pl.z - 900], 700);
    for (const w of ws) { w.alive = true; w.hp = w.hpMax; w.t = 0; w.obj.visible = true; w.aware = true; }
    for (const d of sw) { d.alive = true; d.hp = 1; d.t = 0; d.chase = true; }
    this.used = this.used.concat(sw); h.wake?.('all');
  }
  _calm(dt, pl, prompt) {
    this.say('calm_start');
    if (this.shotT >= 0 && this.t - this.shotT > 2) this.say('shot_repair_1b');
    if (this.shotT >= 0 && this.t - this.lastShot > 5) this.say('shot_repair_stop');
    const near = (id, r) => { const d = this.drones.list.find(x => x.id === id); return d && d.pos.distanceTo(pl) < r; };
    if (['vines', 'carry', 'mend'].some(id => near(id, 900))) this.say('repair_seen');
    if (near('vines', 600)) this.say('repair_vines');
    if (near('carry', 600)) this.say('repair_carry');
    if (near('mend', 600)) this.say('repair_mend');
    if (['repair_vines', 'repair_carry', 'repair_mend'].every(k => this.said.has(k)) || this.t > EMBER.calmWatchMax) this.say('repair_watch');
    if (this.said.has('repair_watch') && this.idle()) {
      this.phase = 'chase'; this.t = 0; this.say('chase_start');
      this.drones.setPath('mend', [EMBER.repairAt[2]].concat(EMBER.guidePath)); this.drones.follow('mend'); this.drones.setGuide?.('mend', true);
    }
    return prompt;
  }
  // ---------------------------------------------------------------- 追跡
  _chase(dt, pl, prompt) {
    const g = this.drones.list.find(x => x.id === 'mend'); if (!g) return prompt;
    const dist = g.pos.distanceTo(pl), pr = this.drones.progress('mend');
    if (this.shotT >= 0 && this.t - this.lastShot > 5) this.say('shot_repair_stop');
    if (this.t > 15) this.say('chase_mid');
    if (dist < 250) this.say('chase_close');
    const waiting = this.drones.waiting ? this.drones.waiting('mend') : dist > SI.REPAIR.waitDist;
    if (dist > SI.REPAIR.waitDist * 0.85) this.say('chase_far');
    if (waiting) { this.waitT = (this.waitT || 0) + dt; if (this.waitT > 2) this.say('chase_wait'); }
    else if (this.waitT > 2) { this.say('chase_resume'); this.waitT = 0; }
    const WC = EMBER.wall, kx = (g.pos.x - WC.center[0]) / WC.radii[0], ky = (g.pos.y - WC.center[1]) / WC.radii[1], kz = (g.pos.z - WC.center[2]) / WC.radii[2];
    if (Math.sqrt(kx * kx + ky * ky + kz * kz) < 1 + EMBER.wallNear / WC.radii[0] || pr >= 0.98) { this.phase = 'wall'; this.t = 0; this.say('wall_approach'); if (this.wallState === 'hidden') this.wallState = 'in'; }
    return prompt || '緑の光を追う';
  }
  // ---------------------------------------------------------------- 雲の壁
  beam(P, D, L, thin) {   // main.js の laserDestroy から（世界の座標）
    if (!this.active || !this.wall || this.phase === 'return') return;
    if (this.wallState !== 'in' && this.wallState !== 'shown') return;   // [2026-12-15] 消えたあとは何もしない
    if (this.phase !== 'wall') return;   // [2026-12-16] 雲は始めから出ている：払えるのは雲の壁の場面（極太の許可が出てから）だけ
    const o = this.L(P, this._o), pw = thin ? 0.3 : (this.c.weapons.narrow ? 0.6 : 1);
    const hit = this.wall.hitByBeam(o, D, pw);
    if (hit) this._wallClear();   // [雲の壁 一斉消去 2026-12-15] 極太が通ったら雲全体が消える（穴の場面・台詞は元どおり続く）
    if (!hit && thin && this.phase === 'wall' && this._rayMeetsWall(o, D)) { this.thinHit = true; }
  }

  _wallClear() {
    if (this.wallState === 'out' || this.wallState === 'gone') return;
    this.wallState = 'out';
    if (this.phase === 'wall' && !this.forced) this.forcePend = true;   // [2026-12-16] 強制移動は極太の照射が終わってから（照射中に機体が向きを変えて浮島やリングを撃たないように）
  }
  // ---------------------------------------------------------------- [2026-12-16] 強制移動：雲の中 → 浮島に降りる（視点だけ自由。main.js が autoOn の間は操作で動かさない）
  _landSpot() {
    const I = (this.info.stage && this.info.stage.W && this.info.stage.W.ISL && this.info.stage.W.ISL[EMBER.landIsle]) || { x: 260, y: 720, z: -3500, R: 70 };
    const R = EMBER.ring, dx = R[0] - I.x, dz = R[2] - I.z, dl = Math.hypot(dx, dz) || 1, r = I.R * EMBER.landEdge;
    const top = I.y + 0.07 * I.R * Math.sqrt(Math.max(0, 1 - EMBER.landEdge * EMBER.landEdge));   // icarus の topAt と同じ式
    const pos = new THREE.Vector3(I.x + dx / dl * r, top + EMBER.landHover, I.z + dz / dl * r);
    const fw = new THREE.Vector3(R[0] - pos.x, 0, R[2] - pos.z).normalize();   // リングの方を水平に向く
    const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), fw, new THREE.Vector3(0, 1, 0));   // 機体の前は −Z（lookAt は z 軸を目から先の逆向きに置く）
    return { pos, quat: new THREE.Quaternion().setFromRotationMatrix(m) };
  }
  _startForced() {
    const M = this.mods || SI, c = this.c, P = c.player;
    this.forcePend = false; this.forced = 'fly'; this.landT = 0;
    const ls = this._landSpot(); this.landL = ls.pos; this.landQ = ls.quat;   // 舞台の中の位置・世界の向き（舞台は回っていない）
    const pl = this.L(P.pos, new THREE.Vector3()), L = ls.pos, R = EMBER.ring, h = EMBER.forcedAlt;
    const f = EMBER.landFrom, fl = Math.hypot(f[0], f[1]);
    const A = [L.x + f[0] / fl * 260, Math.max(L.y + 60, h - 20), L.z + f[1] / fl * 260], B = [L.x + f[0] / fl * 120, L.y + 22, L.z + f[1] / fl * 120];
    const pts = [];
    if (pl.z < R[2] - 150) pts.push([R[0], R[1], R[2] - 260], [R[0], R[1] + 20, R[2] + 120]);   // リングの向こう側にいたら、リングの輪をくぐって戻る
    else pts.push([(pl.x + A[0]) / 2, Math.max(h, pl.y), (pl.z + A[2]) / 2]);
    pts.push(A, B);
    this.auto = new M.AutoFlight();
    this.auto.start(P, pts.map(p => this.W(p, new THREE.Vector3()).toArray()), { speed: EMBER.forcedSpeed });
  }
  _forcedStep(dt) {
    const c = this.c, P = c.player, Lw = this.W([this.landL.x, this.landL.y, this.landL.z], this._w2 || (this._w2 = new THREE.Vector3()));
    if (this.forced === 'fly') {
      this.auto.update(dt);
      if (P.pos.distanceTo(Lw) < 130 || this.auto.progress >= 0.999) {
        this.forced = 'land'; this.landT = 0; this.landP0 = P.pos.clone(); this.landV0 = P.vel.clone(); this.landQ0 = P.quat.clone();
        const sp = Math.max(10, this.landV0.length());
        this.landD = Math.min(12, Math.max(4, 1.9 * this.landP0.distanceTo(Lw) / sp));   // 着地までの秒数（だんだん遅くなって止まる）
      }
      return;
    }
    if (this.forced === 'land') {
      this.landT += dt;
      const u = Math.min(1, this.landT / this.landD), D = this.landD, u2 = u * u, u3 = u2 * u;
      const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2;   // 始め＝今の速さ、終わり＝止まる（エルミート）
      const d00 = 6 * u2 - 6 * u, d10 = 3 * u2 - 4 * u + 1, d01 = -6 * u2 + 6 * u;
      P.pos.copy(this.landP0).multiplyScalar(h00).addScaledVector(this.landV0, h10 * D).addScaledVector(Lw, h01);
      P.vel.copy(this.landP0).multiplyScalar(d00 / D).addScaledVector(this.landV0, d10).addScaledVector(Lw, d01 / D);
      const k = u * u * (3 - 2 * u); P.quat.copy(this.landQ0).slerp(this.landQ, k);
      if (P.angVel) P.angVel.set(0, 0, 0);
      if (u >= 1) { this.forced = 'landed'; this.landT = 0; }
      return;
    }
    // 降りたあと：島の上でゆっくり浮いたまま（リングの方を向いて待つ）
    this.landT += dt;
    const b = Math.sin(this.landT * 1.2) * 0.5;
    P.pos.copy(Lw); P.pos.y += b; P.vel.set(0, Math.cos(this.landT * 1.2) * 0.6, 0); P.quat.copy(this.landQ);
    if (P.angVel) P.angVel.set(0, 0, 0);
  }
  _rayMeetsWall(o, D) { for (let s = 0; s < 4000; s += 100) { this._f.copy(o).addScaledVector(D, s); if (this.wall.whiteness(this._f) > 0 || this.wall.inside(this._f)) return true; } return false; }
  _wall(dt, pl) {
    // [雲の壁 一斉消去 2026-12-15] hidden（まだ無い）→ in（出てくる）→ shown → out（レーザーで消えていく）→ gone
    const st = this.wallState;
    if (st === 'in') { this.wallF = Math.min(1, this.wallF + dt / EMBER.wallFadeIn); if (this.wallF >= 1) this.wallState = 'shown'; }
    else if (st === 'out') { this.wallF = Math.max(0, this.wallF - dt / EMBER.wallFadeOut); if (this.wallF <= 0) this.wallState = 'gone'; }
    if (this.wall.setFade) this.wall.setFade(this.wallF); else this.wall.setVisible?.(this.wallF > 0);
    if (st === 'hidden' || st === 'gone' || st === 'out') {
      const w = st === 'out' ? this.wall.whiteness(pl) * this.wallF : 0; this.white.style.opacity = (w * 0.92).toFixed(3);
      if (st !== 'hidden') this.wall.update(dt, pl);
      this.c.audio.urgentBeep?.(null);   // [2026-12-16] 雲を晴らしたあとは穴がふさがらないので、急かす音も鳴らさない
      return;
    }
    this.wall.update(dt, pl);
    if (this.phase !== 'return') {
      const out = this._f;
      if (this.wall.blocks(pl, this.c.playerR || 8, out)) {
        const P = this.c.player; P.pos.add(out); const n = this._o.copy(out).normalize(), vn = P.vel.dot(n); if (vn < 0) P.vel.addScaledVector(n, -vn * 1.5);
      }
    }
    const w = this.wall.whiteness(pl); this.white.style.opacity = (w * 0.92).toFixed(3);
    const h = this.wall.hole;
    this.c.audio.urgentBeep?.(null);   // [2026-12-16] 穴がふさがる急かし音は鳴らさない（補修はしない）
  }
  _wallPhase(dt, pl, prompt) {
    const c = this.c, h = this.wall.hole;
    const g = this.drones.list.find(x => x.id === 'mend');
    if (g && this.wall.whiteness(g.pos) > 0) { this.say('wall_drones_in'); this.drones.setVisible(true); }
    if (g && this.drones.progress('mend') >= 1) { if (this.drones.remove) this.drones.remove('mend'); else if (g.obj) g.obj.visible = false; }
    if (EMBER.attackDrones && !this.guard && pl.distanceTo(this._f.set(...EMBER.guardAt)) < 1600) {
      this.guard = c.hostiles.wardens[2]; this._place([this.guard], EMBER.guardAt, 0);
      Object.assign(this.guard, { alive: true, hp: this.guard.hpMax, t: 0, aware: false }); this.guard.obj.visible = true; this.say('wall_guard');
    }
    if (this.thinHit) this.say('wall_thin_fail');
    if ((this.said.has('wall_thin_fail') && this.idle()) || this.t > 25) this.say('wall_consult');
    if (this.said.has('wall_consult') && this.idle() && !this.said.has('wall_ready')) { this.say('wall_ready'); this.thickOk = true; c.weapons.setNarrow?.(true); }
    if (h && h.state !== 'closed') {
      this.say('wall_open');
      // [2026-12-16] 本人「雲をクリアーにしたあと、雲が補修される描写が残ってしまっている。補修はしないので、除去」：穴をふさぐ修復機・穴が縮む台詞（wall_hurry・wall_shrink）は出さない
      if (h.pos.distanceTo(pl) < 600) this.say('wall_near_hole');
    }
    if (this.wallState === 'shown' && this.wall.whiteness(pl) > 0.3) this.say('wall_inside');   // [2026-12-15] 雲が消えたあとは白くならないので言わない
    if (this.wall.inside(pl)) {
      this.say('wall_passed'); this.phase = 'discover'; this.t = 0; c.weapons.setNarrow?.(false); this.thickOk = true; this._ringScene();
    }
    if (!this.said.has('wall_ready')) return prompt;   // [2026-12-16] 本人「細いレーザーで試す　というメッセージ削除　やらされる感じがする」：案内文を出さない（旧「雲の壁：細いレーザーで試す」）
    if (this.wallState === 'out' || this.wallState === 'gone') return prompt;   // [2026-12-15] 雲が消えたら案内文は出さない
    return prompt || (h && h.state !== 'closed' ? '穴へ飛び込む' : '絞った極太で雲に穴を開ける（長押し）');
  }
  _holeMenders(h) {
    const a = h.pos, n = h.normal, ids = [];
    for (let i = 0; i < 2; i++) { const id = 'hole' + i; ids.push(id); this.drones.spawn([{ id, pos: [a.x + n.x * 300 + (i ? 80 : -80), a.y + 60, a.z + n.z * 300], job: 'mend', at: [a.x, a.y, a.z] }]); this.drones.moveTo(id, [a.x + (i ? 30 : -30), a.y, a.z + n.z * 20], 40); }
  }
  // ---------------------------------------------------------------- リング
  _ringScene() {
    const R = EMBER.ring, rr = EMBER.ringR, defs = [];
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.4; defs.push({ id: 'ring' + i, pos: [R[0] + Math.cos(a) * rr, R[1] + Math.sin(a) * rr, R[2] + 20], job: i % 2 ? 'mend' : 'carry', at: [R[0] + Math.cos(a) * rr, R[1] + Math.sin(a) * rr, R[2] + 20], to: [R[0] + Math.cos(a + 0.3) * rr, R[1] + Math.sin(a + 0.3) * rr, R[2] + 20] }); }
    this._free(['glimpse', 'vines', 'carry', 'hole0', 'hole1']);
    this.drones.spawn(defs);
    this.drones.makeWreckField(new THREE.Vector3(...EMBER.wreckAt), EMBER.wreckR, EMBER.wreckN);
    if (EMBER.ringAttack) {
      const L = []; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; L.push({ pos: this.W([R[0] + Math.cos(a) * rr, R[1] + Math.sin(a) * rr, R[2]], new THREE.Vector3()), r: 40, alive: true }); }
      this.ringHp = EMBER.ringHp;
      this.ringProps = { list: L, hit: (p, dmg, at) => { if (this.ringDown) return false; this.ringHp -= dmg; this.c.explosions?.spawn((at || p.pos).clone(), 3); if (this.ringHp <= 0) this._ringBreak(); return false; } };
      this.c.propMux.add(this.ringProps);
    }
    this.c.audio.signal?.(0.5);
  }
  _ringBreak() {
    if (this.ringDown) return; this.ringDown = true;
    const c = this.c, R = EMBER.ring;
    for (let i = 0; i < 10; i++) { const a = Math.random() * 6.283; c.explosions?.spawn(this.W([R[0] + Math.cos(a) * EMBER.ringR, R[1] + Math.sin(a) * EMBER.ringR, R[2]], new THREE.Vector3()), 22); }
    c.audio.explosion?.(1.4); c.shake?.add(0.8);
    if (this.ringMesh) this.ringMesh.visible = false;
    for (const l of this.ringProps.list) l.alive = false;
    c.audio.signalStop?.();
    this.cut(['discover', 'discover_source', 'discover_empty', 'discover_repair', 'retire_first', 'wreck_seen', 'discover_work', 'discover_end']);
    for (const d of this.drones.list.slice()) this.drones.retire(d.id);
    this.phase = 'return'; this.t = 0; this._startReturn(false);
  }
  _discover(dt, pl, prompt) {
    const c = this.c, ringL = this._o.set(...EMBER.ring), dist = pl.distanceTo(ringL);
    if (this.wallState === 'gone' || this.wall.whiteness(pl) < 0.05) this.say('discover_exit');   // [雲の壁 一斉消去 2026-12-15]
    if (this.said.has('discover_exit') && this.idle()) this.say('discover');
    c.audio.signal?.(Math.min(0.85, 0.4 + 0.45 * (1 - Math.min(1, dist / 1500))));
    if (this.said.has('discover') && (dist < 900 || this.t > 25) && this.idle()) this.say('discover_source');
    if (this.said.has('discover_source') && this.idle()) this.say('discover_empty');
    if (this.said.has('discover_empty') && this.idle()) this.say('discover_repair');
    if (this.said.has('discover_repair') && this.idle() && !this.said.has('retire_first') && (!this.forced || this.forced === 'landed')) {   // [2026-12-16] ドローンが役目を終える場面は浮島に降りてから
      this.drones.retire('ring0'); this.say('retire_first'); this.retT = this.t; }
    if (this.said.has('retire_first') && this.idle() && this.t - this.retT > 6) this.say('wreck_seen');
    if (this.said.has('wreck_seen') && this.idle()) this.say('discover_work');
    if (this.said.has('discover_work') && this.idle()) this.say('discover_end');
    if (this.said.has('discover_end') && this.idle()) { this.phase = 'return'; this.t = 0; this._startReturn(true); }
    return prompt;
  }
  // ---------------------------------------------------------------- 帰還
  _startReturn(seeOff) {
    const M = this.mods || SI, c = this.c;
    this.active = true; this.phase = 'return'; this.t = 0; // [EMBER G9]
    this.forced = null; this.forcePend = false;   // [2026-12-16] 強制移動は帰還の自動飛行へ引き継ぐ
    this.auto = new M.AutoFlight(); this.seeOff = !!seeOff; this.reported = false; this.endT = -1; // [EMBER G9]
    const spd = this.seeOff ? EMBER.returnSpeed : EMBER.returnSpeedDestroyed; // [EMBER G9]
    this.auto.start(c.player, EMBER.returnPath.map(p => this.W(p, new THREE.Vector3()).toArray()), { speed: spd, onDone: () => { this.autoDone = true; } }); // [EMBER G9]
    this.autoDone = false;
    c.weapons.setNarrow?.(false);
    if (this.wall && (this.wallState === 'gone' || this.wallState === 'out')) this.wallState = 'in';   // [雲の壁 2026-12-15] 帰るときは雲が戻って閉じる（12-13 の結末どおり）
    if (this._retFx) { this._retFx.dispose(); this._retFx = null; } // [EMBER G9]
    this._retCam = new ReturnCam(); this._retCam.reset(this.seeOff); // [EMBER G9]
    this._retCamCtx = { t: 0, playerPos: c.player.pos, playerQuat: c.player.quat, dronePos: null, ringPos: this.W(EMBER.ring, new THREE.Vector3()) }; // [EMBER G9]
    this._retDroneW = new THREE.Vector3(); this._retCamL = new THREE.Vector3(); // [EMBER G9]
    this._retFxState = { pl: this._e, quat: c.player.quat, camLocal: this._retCamL, stage: this.info ? this.info.stage : null, external: false, t: 0 }; // [EMBER G9]
    if (this.root) this._retFx = new ReturnFx(this.root, { pc: c.pc, seeOff: this.seeOff, audio: c.audio }); // [EMBER G9]
    if (this.info && this.info.stage && this.info.stage.setReturnMood) this.info.stage.setReturnMood({ active: true, seeOff: this.seeOff, alt: EMBER.ring[1], progress: 0 }); // [EMBER G9]
    if (this.seeOff) { // [EMBER G9]
      // [2026-12-15] 本人「最後のドローンの表現、わかりにくかったので見送りドローンもカット」：見送りドローン（seeoff）を出さない。SEE_OFF_DRONE を true で元に戻る
      if (SEE_OFF_DRONE && this.drones) this.drones.spawn([{ id: 'seeoff', pos: [EMBER.ring[0] + 40, EMBER.ring[1] - 40, EMBER.ring[2] + 300], job: 'mend', at: [EMBER.ring[0], EMBER.ring[1], EMBER.ring[2] + 300] }]); // [EMBER G9]
      c.audio.signal?.(0.18); // [EMBER G9] 救難信号がかすかに残る
    } else {
      c.audio.signalStop?.(); // [EMBER G9] リング破壊時は無音
    }
  }
  _return(dt, pl, prompt) {
    const c = this.c;
    if (this.auto) this.auto.update(dt);
    if (this.seeOff) { // [EMBER G9]
      const t = this.t;
      if (!SEE_OFF_DRONE || !this.drones) { /* [2026-12-15] 見送りドローンなし（信号の音の弱まりだけ残す） */ }
      else if (t < 13) this.drones.moveTo('seeoff', [pl.x + 26, pl.y - 12, pl.z + 42], 180); // [EMBER G9] 約13秒併走
      else if (t < 17.5) { this.drones.moveTo('seeoff', [pl.x + 26, pl.y - 12, pl.z + 400], 0.01); this.drones.lookAt('seeoff', pl); } // [EMBER G9] 止まって見送る
      else this.drones.moveTo('seeoff', EMBER.ring, 120);
      const altK = Math.max(0, Math.min(1, (pl.y - 900) / 1100)); // [EMBER G9]
      c.audio.signal?.(Math.max(0.02, 0.18 * (1 - altK * 0.88))); // [EMBER G9]
    }
    if (this.info && this.info.stage && this.info.stage.setReturnMood) { // [EMBER G9]
      this.info.stage.setReturnMood({ active: true, seeOff: this.seeOff, alt: pl.y, progress: this.auto ? this.auto.progress : 0 }); // [EMBER G9]
    }
    if (this._retFx) { // [EMBER G9]
      const fs = this._retFxState;
      fs.pl = pl; fs.quat = c.player.quat; fs.stage = this.info ? this.info.stage : null; fs.external = !!(this._retCam && this._retCam.external); fs.t = this.t;
      this._retFx.update(dt, fs); // [EMBER G9]
    }
    if (pl.y > 1300 && !this.reported) { this.reported = true; this.say('return_report'); }
    if (this.reported && this.idle() && this.endT < 0) this.endT = this.t;
    const holdSec = this.seeOff ? EMBER.cloudsOnly : EMBER.cloudsOnlyDestroyed; // [EMBER G9]
    if (this.endT >= 0 && this.t - this.endT > holdSec && !this.card) {
      const M = this.mods || SI; this.card = new M.EndCard(document.body);
      this.card.show('EMBER LINE', 'END', { fadeIn: 2.5, hold: 4, fadeOut: 1.5, onDone: () => c.toEpisodes() });
    }
    return '';
  }
  /** [EMBER G9] 帰還シネマティックカメラを配置したら true を返す */
  camera(cam, dt) { // [EMBER G9]
    if (!this.active || this.phase !== 'return' || !this._retCam) return false; // [EMBER G9]
    const ctx = this._retCamCtx;
    ctx.t = this.t; ctx.playerPos = this.c.player.pos; ctx.playerQuat = this.c.player.quat; ctx.dronePos = null;
    if (this.seeOff && this.drones) {
      const d = this.drones.list.find(x => x.id === 'seeoff');
      if (d) { this._retDroneW.copy(d.pos).add(this.info.base); ctx.dronePos = this._retDroneW; }
    }
    const placed = this._retCam.update(cam, dt, ctx);
    if (placed && this.info) this._retCamL.copy(cam.position).sub(this.info.base);
    return placed;
  }
  /** [EMBER G9] 帰還カメラが機外ショット中か */
  get returnExternal() { return !!(this.active && this.phase === 'return' && this._retCam && this._retCam.external); } // [EMBER G9]
  /** 自動飛行中か（main.js：入力を止める目安） */
  get autoOn() { return !!(this.active && ((this.auto && this.phase === 'return') || this.forced)); }   // [2026-12-16] 雲を晴らしてからの強制移動も
  /** [2026-12-16] 強制移動中（視点だけ自由に動かせる） */
  get forcedOn() { return !!(this.active && this.forced && this.phase !== 'return'); }
}

/** 浮遊物の当たり判定をまとめる（既存の hostiles.props に、EMBER の修復ドローン・リングを足す）。武器からは1つの props に見える */
export function makePropMux(first) {
  const sets = [first], list = [];
  const mux = {
    get list() { list.length = 0; for (const s of sets) for (const p of s.list) { p._set = s; list.push(p); } return list; },
    hit(p, dmg, at) { const s = p._set || first; return s.hit(p, dmg, at); },
    add(s) { if (!sets.includes(s)) sets.push(s); },
    remove(s) { const i = sets.indexOf(s); if (i > 0) sets.splice(i, 1); },
  };
  return mux;
}
