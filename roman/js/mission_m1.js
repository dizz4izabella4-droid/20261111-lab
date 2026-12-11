// [2026-12-11] 初回任務（ミッション1）：軌道照射砲を止めて、動けなくなったハルとリンを曳航して帰る。
// 設計：ORBITAL_初回任務_実装設計書 v7.4（ノラ作成）。台詞は承認済みの29行（conversation/m1_lines.json）をそのまま使う。Claude は台詞を書かない。
// 段階：P0_BRIEF（甲板で艦長の語り）→ P1_APPROACH（発艦〜砲から4km）→ P2_DECOY（ハルが囮・リンが給電）
//       → P3_STRIKE（強化の一撃で砲の核を撃つ）→ P4_RETURN（二機を曳航して帰る。速さは自動で制限・BGMなし）→ P5_DOCK（自動着艦）→ 結果。
// 失敗は2つ：時間切れ（240秒）'late'、コロニーへの誤射（極太のときだけ）'colony'。どちらも発艦からやり直し。
// main.js とのつなぎ目：setupLaunch（begin）・発艦（onLaunched）・毎フレーム（update / prepUpdate）・レーザーの当たり（coreHit）・着艦の終わり（showResult）。
// 未決の所は仮の実装（下の M1 の値）。本人の決定が出たら、ここだけを差し替える。
import * as THREE from 'three';

export const M1 = {
  limit: 240,        // 制限時間（発艦から。秒）
  contact: 4000,     // 砲の中心からこの距離に入ったら P2（m）
  decoyR: 1200,      // ハルの囮の円の半径（m）
  decoyUp: 300,      // 囮の円の高さ（砲の中心より上。強化の一撃の射線に入りにくくする。仮）
  decoySpeed: 250,   // 囮の円を回る速さ（m/s）
  supplySec: 20,     // 【未決・仮】リンの給電：20秒で自動に満ちる（かつ P2 の最後の台詞が鳴り終わったら）
  rinBack: 40,       // 給電中、リンは自機の後ろ 40m
  towBack: 30, towGap: 24, pullSec: 4,   // 曳航：自機の後ろ 30m に左右並び（間隔 24m）。遠くても線を伸ばして4秒で引き寄せる（案2）
  capMin: 120, capMax: 300,              // 曳航の速さの上限（m/s）
  homeLine: 3000,    // 母艦まで 3,000m で「母艦が見えてきました」
  dockDist: 1500,    // 母艦まで 1,500m で自動着艦（P5）
  boltEvery: 0.4, boltSpeed: 1600,       // 砲の防衛射撃（見た目だけ。当たり判定なし）
  lateBeam: 1.5,     // 時間切れ：砲がコロニーへ撃つ光（秒）
};
const SPK = { 'タカモリ': 'CTRL', 'ハル': 'L2', 'リン': 'L3', 'ミオ': 'AI' };
const GAP = 0.65;    // 台詞と台詞の間（radio.js の gap ＋ 余裕。速さの上限の計算に使う）
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0);

export class MissionM1 {
  /** d: { scene, camera, world, wing, player, radio, weapons, bgm, audio, explosions, hud, mlog, colonyPos, carrierPos, cascade(part, at), gameOver(kind, at), startLanding(), sayFallback } */
  constructor(d) {
    this.d = d; this.active = false; this.lines = null; this.phase = 'off';
    fetch('conversation/m1_lines.json').then(r => r.ok ? r.json() : null).then(j => { if (Array.isArray(j)) this.lines = j; }).catch(() => {});
    d.radio.onStart = (n) => { if (this.active) this.started.add(n), this._onStart(n); };
    d.radio.onEnd = (n) => { if (this.active && !this.ended.has(n)) { this.ended.add(n); this._onEnd(n); } };
    this.started = new Set(); this.ended = new Set(); this.queued = new Set();
    this._buildVisuals(); this._buildHud();
  }

  // ---------------------------------------------------------------- 入口・出口
  /** タイトルの「初回任務」から。このあと main の setupLaunch が begin() を呼ぶ */
  enter() { this.active = true; }
  /** 任務を終えて、ふだんの自由飛行に戻す */
  leave() {
    this.active = false; this.phase = 'off';
    this.d.world.setMission(false); this.d.bgm.silent = false;
    this._hideAll(); this.hud.root.style.display = 'none'; this.result.style.display = 'none';
  }
  /** 出撃準備のたび（setupLaunch の最後）。任務中なら、最初（甲板）からやり直す */
  begin() {
    if (!this.active) return;
    const d = this.d;
    this.phase = 'P0'; this.clock = 0; this.running = false; this.t = 0; this.supply = 0; this.supplyOn = false;
    this.started.clear(); this.ended.clear(); this.queued.clear();
    this.cannonDown = false; this.strikeReady = false; this.lateT = -1; this.warned = {}; this.resultShown = false;
    this.speedCap = 0; this.noBoost = false; this.boltT = 0; this.fxT = 0; this.briefSkipped = false;
    this.tows = []; this.decoyA = 0; this.p4T = 0; this.clockAtHit = null;
    d.world.setMission(true); d.bgm.silent = false;
    const part = d.world.part('orbital_cannon');
    this.cannon = part;
    this.cannonC = new THREE.Vector3((part.bb[0] + part.bb[3]) / 2, (part.bb[1] + part.bb[4]) / 2, (part.bb[2] + part.bb[5]) / 2);
    const mz = part.own.muzzle ? part.own.muzzle.c : [part.bb[3] - part.off.x, 0, 0];
    this.muzzle = new THREE.Vector3(...mz).add(part.off);
    this.emitters = (part.own.emitters || []).map(e => new THREE.Vector3(...e).add(part.off));
    this._hideAll();
    this.charge.visible = true; this.hud.root.style.display = ''; this.result.style.display = 'none';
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
    if (n === 10) { this._hit(d.wing[0]); this.say(11, 12, 13, 14); }   // 「痛っ」の直前にハルが被弾
    if (n === 16) { d.weapons.lzLock = false; d.weapons.lzThickOnly = true; this.strikeReady = true; d.mlog('BOOSTED LASER READY', 'w'); d.audio.beep(1400, 0.2); }
    if (n === 18) this._enterP4();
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
      // 砲に着いたとき、まだ発艦の途中だった僚機は、隊形に入りしだい囮・給電に付く
      if (d.wing[0].state === 'formation') { d.wing[0].state = 'decoy'; _v.copy(d.wing[0].pos).sub(this.cannonC); this.decoyA = Math.atan2(_v.z, _v.x); }
      if (d.wing[1].state === 'formation') d.wing[1].state = 'supply';
      if (this.supplyOn) this.supply = Math.min(1, this.supply + dt / M1.supplySec);
      if (this.supply >= 1 && this.said(14)) { this.phase = 'P3'; this.say(15, 16); }
    } else if (this.phase === 'P3') {
      // 強化の一撃を外したら、もう一度撃てる（lzThickOnly のまま）
    } else if (this.phase === 'P4') {
      this.p4T += dt;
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
    this._wingmen(dt);
    this._fx(dt);
    this._hudUpdate(dt);
  }

  /** 毎フレームの最後（カメラが決まったあと）：目標の印 */
  hudMarker(cam) {
    if (!this.active || this.phase === 'off' || this.phase === 'P0') { this.tgt.style.display = 'none'; return; }
    if (this.cannonDown) { this.tgt.style.display = 'none'; return; }
    const dd = this.d.player.pos.distanceTo(this.cannonC);
    this.d.hud.marker(this.tgt, this.cannonC, cam, dd < 1000 ? `${Math.round(dd)}m` : `${(dd / 1000).toFixed(1)}km`);
  }

  prompt() {
    if (!this.active) return '';
    switch (this.phase) {
      case 'P0': return this.briefDone() ? 'SHIFT／RT（ブースト）でカタパルト発進' : '任務説明中…（Enter で飛ばす）';
      case 'P1': return '目標：軌道照射砲（左の奥）へ急行';
      case 'P2': return `給電中… ${Math.round(this.supply * 100)}%`;
      case 'P3': return this.strikeReady ? '強化レーザー：切替＋攻撃を長押し →「撃てます」で離す　狙い：砲の核（上・左右の隙間）' : '';
      case 'P4': return `曳航中 ― 速さの上限 ${Math.round(this.speedCap || M1.capMax)} m/s`;
      default: return '';
    }
  }

  // ---------------------------------------------------------------- 段階の切り替え
  _enterP2() {
    const d = this.d;
    this.phase = 'P2'; d.weapons.lzLock = true;   // 給電が始まったら、強化の一撃までレーザーは撃てない（決定3の読み取り）
    const haru = d.wing[0], rin = d.wing[1];
    if (haru.state !== 'docked') { haru.state = 'decoy'; _v.copy(haru.pos).sub(this.cannonC); this.decoyA = Math.atan2(_v.z, _v.x); }
    if (rin.state !== 'docked') rin.state = 'supply';
    this.say(8, 9, 10);
  }
  /** 強化の一撃が核に当たった（main.js の laserDestroy から） */
  coreHit(at) {
    if (!this.active || this.cannonDown || this.phase !== 'P3') return false;
    const d = this.d;
    this.cannonDown = true; this.running = false; this.clockAtHit = this.clock; this.charge.visible = false;
    d.weapons.lzLock = true; d.weapons.lzThickOnly = false; this.strikeReady = false;
    d.cascade(this.cannon, at);
    for (let i = 0; i < 4; i++) setTimeout(() => d.explosions.sprite('breakup', at.clone().add(_v.set(Math.sin(i * 2.3), Math.cos(i * 1.9), Math.sin(i * 3.1)).multiplyScalar(60 + i * 40)), 520 + i * 120, 3.2), i * 450);
    d.audio.explosion(2); d.mlog('ORBITAL CANNON DOWN', 'g');
    this.say(17, 18);
    return true;
  }
  _enterP4() {
    const d = this.d;
    this.phase = 'P4'; this.p4T = 0; this.noBoost = true; this.speedCap = M1.capMax;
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
    this.tows.push({ w, side, t: 0, p0: w.pos.clone(), q0: w.quat.clone() });
  }
  _towSlot(side, out) {
    const pl = this.d.player;
    return out.set(side * M1.towGap / 2, -3, M1.towBack).applyQuaternion(pl.quat).add(pl.pos);
  }
  _wingmen(dt) {
    const d = this.d, pl = d.player;
    for (const w of d.wing) {
      if (w.state === 'decoy') {
        // 砲のまわりの円へ向かい、決まった速さで回る
        this.decoyA += (M1.decoySpeed / M1.decoyR) * dt;   // 囮はハルだけ
        const tgt = _v.set(Math.cos(this.decoyA) * M1.decoyR, M1.decoyUp, Math.sin(this.decoyA) * M1.decoyR).add(this.cannonC);
        const to = _v2.copy(tgt).sub(w.pos), dist = to.length();
        const sp = dist > 80 ? Math.min(700, 200 + dist) : M1.decoySpeed;
        w.vel.copy(to).normalize().multiplyScalar(Math.min(sp, dist / Math.max(dt, 1e-3)));
        if (dist <= 80) { w.vel.set(-Math.sin(this.decoyA), 0, Math.cos(this.decoyA)).multiplyScalar(M1.decoySpeed); w.pos.lerp(tgt, 1 - Math.exp(-3 * dt)); }
        w.pos.addScaledVector(w.vel, dt);
        this._face(w, w.vel, dt);
      } else if (w.state === 'supply') {
        const tgt = _v.set(0, 4, M1.rinBack).applyQuaternion(pl.quat).add(pl.pos);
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
          w.quat.copy(tw.q0).slerp(pl.quat, s);
        } else {
          w.pos.lerp(slot, 1 - Math.exp(-3 * dt));   // 少し遅れてついてくる
          w.quat.slerp(pl.quat, 1 - Math.exp(-1.5 * dt));
        }
        w.vel.copy(pl.vel);
      }
    }
  }
  _face(w, dir, dt) {
    if (dir.lengthSq() < 1) return;
    _m.lookAt(_v2.set(0, 0, 0), _v.copy(dir).normalize(), _up); _q.setFromRotationMatrix(_m);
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
    // 曳航の線（太さ 0.3m の暗い灰色）
    const cg = new THREE.CylinderGeometry(0.3, 0.3, 1, 6, 1, true); cg.translate(0, 0.5, 0); cg.rotateX(Math.PI / 2);
    this.ropes = [0, 1].map(() => { const m = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: 0x3a3d42 })); m.visible = false; m.frustumCulled = false; d.scene.add(m); return m; });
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
    const firing = !this.cannonDown && (this.phase === 'P2' || this.phase === 'P3') && this.emitters.length && haru.state !== 'docked';
    if (firing) {
      this.boltT -= dt;
      if (this.boltT <= 0) {
        this.boltT = haru.state === 'decoy' ? M1.boltEvery : M1.boltEvery * 3;
        const b = this.bolts.find(x => !x.on);
        if (b) {
          const e = this.emitters[(Math.random() * this.emitters.length) | 0];
          b.on = true; b.p.copy(e); b.v.copy(haru.pos).add(_v.set((Math.random() - 0.5) * 120, (Math.random() - 0.5) * 80, (Math.random() - 0.5) * 120)).sub(e);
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
      if (b.life <= 0) { b.on = false; b.s.visible = false; }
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
    this.result.querySelector('.b').innerHTML = `軌道照射砲：機能停止<br>砲の発射まで残り ${Math.max(0, Math.round(M1.limit - c))} 秒<br>ハル・リン：曳航して帰艦`;
    this.result.style.display = 'flex';
  }
  closeResult() { if (!this.resultShown) return; this.resultShown = false; this.result.style.display = 'none'; const f = this.onClose; this.onClose = null; if (f) f(); }
}
