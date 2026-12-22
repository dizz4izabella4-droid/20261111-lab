import { clamp } from './util.js';
import { loadKeys } from './keys.js';

// Keyboard + mouse (virtual stick, pointer lock when possible) + gamepad (Xbox standard mapping).
// poll(form) で、巡航形態（'cruise'）と MS 形態（'ms'）それぞれの操作に読み替える。
//
// Xbox  巡航形態: 左スティック=ピッチ・ロール / LB・RB=ヨー / 右スティック上下=スロットル
//                 RT=ブースト / LT=エアブレーキ
//       MS形態  : 右スティック=向き / 左スティック=前後（上で前進）・左右スライド / LT・RT=左右スラスター（押し込み量で強さ）
//                 A=メインスラスター（地上はジャンプ）。前＋A＝クイックブースト・押し続けでブースト、後＋A＝後ろを向く / LB・RB=ロール   [2026-12-13]
//       巡航    : A＋左スティック＝その向きへ回避（RT を短く押す回避も残す）  [2026-12-13]
//       攻撃    : X=攻撃①・B=攻撃②。武装は形態で決まる：巡航＝ミサイル・レーザー、MS＝拡散・ホーミング（十字下の切替はなし）  [2026-12-13]
//       スマホの画面ボタン（仮想パッド）[2026-12-17 見直し]：ボタンの意味は Xbox と同じ（X＝攻撃①・B＝攻撃②・A＝ブースト／上昇・LB/RB＝横へ／ロール・
//                 アサルトの LT/RT＝ミサイル／レーザー）。違うのは、巡航の左スティック＝倒した方へ曲がる・右側の上下＝速さ、RT＝ブースト（押すだけ）の3つ
//       共通    : Y=変形 / 左スティック押し込み=慣性ドリフト / 十字上=着艦 / 十字下=（視点は廃止）
//                 メニュー=一時停止 / ビュー=調整パネル（テスト場）
const BTN = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, menu: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 };

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.rumbleScale = 1;   // [2026-12-15] 演出の強さ：振動の倍率（main.js が設定。0 なら振動しない）
    this.keys = new Set(); this.pressed = new Set();
    this.stick = { x: 0, y: 0 }; this.locked = false;
    this.wheel = 0;
    this.mouseL = false; this.mouseR = false; this.atkPrev = false;
    this.km = loadKeys();   // キーコンフィグ（keys.js）[2026-12-09]
    this.out = { laser: false, msl: false, pitch: 0, yaw: 0, roll: 0, throttleDelta: 0, boost: false, brake: false, thrust: false,
      slideX: 0, slideY: 0, fwd: 0, rev: 0, dash: 0, qb: false, flip: false, barrel: 0, xform: false, drift: false, view: false, land: false };
    this.gpPrev = {}; this.gpHit = {}; this.pad = null; this.padActive = false;
    addEventListener('keydown', (e) => {
      if (['Space', 'ShiftLeft', 'ShiftRight', 'Tab'].includes(e.code)) e.preventDefault();
      if (this.capture) { e.preventDefault(); const f = this.capture; this.capture = null; f(e.code); return; }   // キーコンフィグの「キーを押してください」
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code); this.padActive = false;
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.mouseL = false; this.mouseR = false; });
    addEventListener('mousedown', (e) => { if (e.target !== this.canvas) return; if (e.button === 0) this.mouseL = true; if (e.button === 1) { e.preventDefault(); this.mouseM = true; } if (e.button === 2) this.mouseR = true; });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.mouseL = false; if (e.button === 1) this.mouseM = false; if (e.button === 2) this.mouseR = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());   // マウス右＝切替（レーザー）
    addEventListener('mousemove', (e) => {
      if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) this.padActive = false;
      if (this.locked) {
        this.stick.x += e.movementX / 320; this.stick.y += e.movementY / 320;
        const l = Math.hypot(this.stick.x, this.stick.y); if (l > 1) { this.stick.x /= l; this.stick.y /= l; }
      } else {
        // [2026-12-14] 始めた直前に押したボタンの位置にカーソルが残っていると、そのまま操縦桿が倒れた扱いになり、機首が上がり続けて空（白い霧）しか見えなくなっていた。始めてから少し動かすまでは中立のまま
        if (this.absHold > 0) { this.absHold -= Math.abs(e.movementX) + Math.abs(e.movementY); if (this.absHold > 0) return; }
        const s = Math.min(innerWidth, innerHeight) * 0.36;
        let x = (e.clientX - innerWidth / 2) / s, y = (e.clientY - innerHeight / 2) / s;
        const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
        this.stick.x = x; this.stick.y = y;
      }
    });
    // [2026-12-22] 最後に使ったのが指かマウスか（requestLock で使う）
    this.ptrType = '';
    for (const ev of ['pointerdown', 'pointermove']) addEventListener(ev, (e) => { this.ptrType = e.pointerType; }, true);
    addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (this.locked) { this.stick.x = 0; this.stick.y = 0; }
      this.onLockChange && this.onLockChange(this.locked);
    });
  }
  requestLock() {
    this.centerStick(); this.absHold = 24;   // [2026-12-14] 始め・再開のたびに操縦桿を真ん中に戻す
    // [2026-12-22] 指で遊んでいるときはマウスを固定しない。Galaxy の標準ブラウザと Android の Chrome（144〜）は指のタップでも固定が効いてしまい、
    //   その間タッチの位置が動かない値になって、左右のスティックが指の所に出ず、倒しても効かなかった（iPhone は固定そのものが無いので起きない）
    if (this.touch && this.ptrType !== 'mouse') return;
    try { const p = this.canvas.requestPointerLock && this.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* iframe may forbid */ }
  }
  centerStick() { this.stick.x = 0; this.stick.y = 0; }
  down(code) { return this.keys.has(code); }
  hit(code) { return this.pressed.has(code); }

  /** 振動（対応ブラウザのみ）。strong=低周波モーター, weak=高周波モーター, 0..1 */
  rumble(strong, weak, ms) {
    const rk = this.rumbleScale; if (!(rk > 0)) return; strong *= rk; weak *= rk;   // [2026-12-15] 演出の強さ
    const gp = this.pad; const va = gp && gp.vibrationActuator;
    if (gp && gp.virtual) { try { navigator.vibrate && navigator.vibrate(Math.min(120, ms * Math.max(strong, weak) + 10)); } catch (e) {} return; }
    if (!va || !va.playEffect) return;
    try { const p = va.playEffect('dual-rumble', { duration: ms, strongMagnitude: clamp(strong, 0, 1), weakMagnitude: clamp(weak, 0, 1) }); if (p && p.catch) p.catch(() => {}); } catch (e) { /* unsupported */ }
  }

  _readPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let gp = pads && Array.from(pads).find(p => p && p.connected);
    if (!gp && this.touch && this.touch.active) { gp = this.touch.pad(); this.padActive = true; }   // スマホ: 画面タッチ=仮想パッド
    this.pad = gp || null; this.gpHit = {};
    if (!gp) return null;
    const val = (i) => (gp.buttons[i] ? gp.buttons[i].value || (gp.buttons[i].pressed ? 1 : 0) : 0);
    const bt = (i) => val(i) > 0.3;
    for (const [name, i] of Object.entries(BTN)) {
      const b = bt(i); if (b && !this.gpPrev[i]) { this.gpHit[name] = true; this.padActive = true; } this.gpPrev[i] = b;
    }
    const ax = (i) => { const v = gp.axes[i] || 0; return Math.abs(v) < 0.12 ? 0 : v; };
    const P = { ax, bt, val, lx: ax(0), ly: ax(1), rx: ax(2), ry: ax(3), virtual: !!gp.virtual };
    if (P.lx || P.ly || P.rx || P.ry || val(6) > 0.1 || val(7) > 0.1) this.padActive = true;
    return P;
  }

  poll(form = 'cruise') {
    const k = (c) => this.keys.has(c), h = (c) => this.pressed.has(c);
    // 行動の名前で読む（キーコンフィグ）。ka＝押している間、ha＝押した瞬間
    const km = this.km, ka = (a) => km[a].some(k), ha = (a) => km[a].some(h);
    const curve = (v) => { const a = Math.abs(v), dz = 0.05; if (a < dz) return 0; const t = (a - dz) / (1 - dz); return Math.sign(v) * (t * 0.45 + t * t * 0.55); };
    const o = this.out;
    const ms = form === 'ms';
    const P = this._readPad();
    // [2026-12-14] 本人「コントローラー接続中はマウス操作弾いて」：本物のコントローラーがつながっている間はマウス（操縦桿・ボタン・ホイール）を読まない。スマホの仮想パッドは従来どおり
    const realPad = !!(P && !P.virtual); this.realPad = realPad;   // [2026-12-17] main.js が画面ボタンを隠すのに使う
    const useMouse = !(P && this.padActive) && !realPad;
    if (realPad) { this.stick.x = 0; this.stick.y = 0; this.wheel = 0; this.mouseL = this.mouseM = this.mouseR = false; }
    // ---- keyboard / mouse
    let pitch = useMouse ? -curve(this.stick.y) : 0, yaw = useMouse ? -curve(this.stick.x) : 0;
    if (k('ArrowUp')) pitch = -1; if (k('ArrowDown')) pitch = 1;
    if (k('ArrowLeft')) yaw = 1; if (k('ArrowRight')) yaw = -1;
    const shift = ka('boost');
    let steer = false, steerX = 0, thrStick = null;   // [2026-12-14 試遊] スマホの巡航：左スティックの方向へ曲がる・右スティック上下で速さ
    let side = 0, thrSet = null, lookX = 0, lookY = 0;   // [2026-12-15] 巡航（Xbox）：LB/RB の横滑り・RT の推力・右スティックの視点
    let roll, thr = 0, boost = shift, brake = false, slideX = 0, slideY = 0, fwd = 0, rev = 0, dash = 0, qb = false, flip = false, barrel = 0, mainThr = 0, jump = false, aDodge = false, nitro = false;   // flip・barrel は廃止（常に0）[2026-12-12]
    if (ms) {
      roll = (ka('q') ? 1 : 0) - (ka('e') ? 1 : 0);   // [2026-12-11] MS も Q/E＝ロール（パッドの LB/RB と同じ）
      dash = (ka('thr') ? 1 : 0) - (ka('thl') ? 1 : 0);   // 左右スラスター（パッドの LT/RT と同じ）。右が＋
      slideX = (ka('right') ? 1 : 0) - (ka('left') ? 1 : 0);
      slideY = (ka('space') ? 1 : 0) - (ka('sink') ? 1 : 0);
      fwd = ka('up') ? 1 : 0; rev = ka('down') ? 1 : 0;
      qb = ha('boost');
    } else {
      roll = (ka('left') ? 1 : 0) - (ka('right') ? 1 : 0);
      thr = (ka('up') ? 1 : 0) - (ka('down') ? 1 : 0);
      brake = ka('space');
    }
    if (this.wheel) { thr += -this.wheel * 3; this.wheel = 0; }
    // [2026-12-09] 攻撃ボタン1つ。[2026-12-11] 切替は押すたびに兵装を切り替える（下の sel）
    let msLT = false, msRT = false;   // [2026-12-15] アサルトのトリガー：LT＝ミサイル、RT＝レーザー
    let atk = this.mouseL || ka('attack'), atk2 = this.mouseM || ka('attack2'), mod = this.mouseR || ka('mod');
    let xform = ha('xform'), drift = ha('drift'), view = false, land = ha('land');

    // ---- gamepad
    if (P) {
      const g = this.gpHit;
      if (ms) {
        if (P.rx || P.ry) { pitch = -curve(P.ry); yaw = -curve(P.rx); }
        // [2026-12-11] 左スティック＝前後・左右（上下のスライドはキーボードの Space/C だけ）。トリガー＝左右スラスター（押し込み量がそのまま強さ）
        if (P.lx) slideX = curve(P.lx);
        if (P.ly < 0) fwd = Math.max(fwd, curve(-P.ly)); else if (P.ly > 0) rev = Math.max(rev, curve(P.ly));
        const tr = P.val(BTN.rt), tl = P.val(BTN.lt);
        // [2026-12-15] 本人「Lトリガーはミサイル。Rトリガーはレーザー」：横移動は左スティックで足りるので、アサルトのトリガーは武器（スマホの画面ボタンは元のまま）
        msLT = tl > 0.5; msRT = tr > 0.5;   // [2026-12-17] スマホの画面ボタンも同じ（旧：左右スラスター）
        if (P.bt(BTN.lb)) roll = 1; if (P.bt(BTN.rb)) roll = -1;
        {   // [2026-12-17] スマホの画面ボタンも Xbox と同じ（旧：B＝QB・A＝攻撃②）
          // [2026-12-13] Xbox の A＝メインスラスター。押した瞬間の左スティックで役目を決め、離すまで続ける
          //   前に倒して A：その向きへの強いメインスラスター（押した瞬間＝クイックブースト、押し続け＝ブースト）
          //   後ろに倒して A：後ろを向く（クイックターン）
          //   それ以外（離している・横）：上へのメインスラスター（地上ではジャンプのように飛び上がる＝main.js）
          // [2026-12-15] 本人「アサルト 基本的にスティックは前後左右、前にマックス倒すと、クイックブースト並みに早く加速。Aボタンは垂直とクイックターン用」：
          //   左スティックを前にいっぱい倒した瞬間＝クイックブースト、倒し続け＝ブースト（元は 前＋A）。A は 後ろ＋A＝後ろを向く、それ以外＝上へ
          const fyR = -P.ly, full = this.fullFwd ? fyR > 0.8 && fyR >= Math.abs(P.lx) : fyR > 0.92 && fyR >= Math.abs(P.lx);
          if (full) { boost = true; if (!this.fullFwd) qb = true; }
          this.fullFwd = full;
          const aOn = P.bt(BTN.a);
          if (g.a) { const fy = -P.ly, sx = Math.abs(P.lx); this.aMode = -fy > 0.5 && -fy >= sx ? 'back' : 'up'; }
          if (!aOn) this.aMode = null;
          if (this.aMode === 'back') { if (g.a) flip = true; }
          else if (this.aMode === 'up') { slideY = 1; mainThr = 1; if (g.a) jump = true; }
        }
      } else {
        this.aMode = null;
        if (P.virtual) {   // [2026-12-14 試遊] スマホ：左スティックを倒した方向へ、機体が自動で傾いて曲がる（左右＝曲がる・上下＝機首）。右スティック上下＝速さ（触った時の速さから上げ下げ。離すとそのまま）
          steer = true; steerX = curve(P.lx); pitch = -curve(P.ly); roll = 0;   // 上へ倒す＝機首上げ（倒した方向へ行く）
          if (P.ry) thrStick = -P.ry;
        } else if (P.lx || P.ly) { pitch = curve(P.ly); roll = -curve(P.lx); } // 巡航は飛行機式: 手前に引くと機首上げ
        // [2026-12-17] スマホの画面ボタンも LB/RB＝ロールオーバー・横滑り（旧：ヨー）
        if (g.lb) barrel = 1; else if (g.rb) barrel = -1;
        side = (P.bt(BTN.rb) ? 1 : 0) - (P.bt(BTN.lb) ? 1 : 0);
        if (P.virtual) {
          if (P.bt(BTN.rt)) boost = true;   // 画面ボタンは押すだけ（速さは右側の上下）
        } else {
          // [2026-12-15] 本人「オービットフォームも左右に避けられない。ヨーの代わりに、前進しつつ左右に移動できるように変更、ロールオーバーを採用」：
          //   LB／RB を押した瞬間＝くるっと回りつつ一つ横へ（ロールオーバー）、押し続け＝前進したまま横へ滑る（ヨーはなし）
          // [2026-12-15] 本人「推力は現在のブースト Rトリガーで速さを変える、マックス引くとブースト。右スティックは視点移動、アサルトと違って移動はしない、視点だけ移動」
          const rt = P.val(BTN.rt); if (this.padActive) thrSet = clamp(rt / 0.9, 0, 1); if (rt >= 0.9) boost = true;   // 引いた量＝速さ、いっぱいまで引く＝ブースト
          lookX = curve(P.rx); lookY = curve(P.ry);
        }
        if (P.bt(BTN.lt)) brake = true;
        if (g.a) nitro = true;   // [2026-12-17] スマホの画面ボタンも A＝ブースト（急加速）   // [2026-12-15] 本人「オービットのAボタンは、スーパーブースト（ニトロ）」：A＋左スティックの回避は外し、A＝ニトロ（一時的な急加速）
      }
      if (P.bt(BTN.x)) atk = true; if (P.bt(BTN.down)) mod = true;
      // [2026-12-12] A＝攻撃②。[2026-12-13] Xbox の MS 形態は A がメインスラスターになったので、攻撃②は B（巡航は A・B どちらでも）
      // [2026-12-13] 巡航の A は回避になったので、攻撃②は実物のパッドでは両形態とも B（スマホの画面ボタンは A のまま）
      if (P.bt(BTN.b)) atk2 = true;   // [2026-12-17] スマホの画面ボタンも B（旧：A）
      if (g.y) xform = true; if (g.up) land = true;
      // [2026-12-13] Xbox の L3（ドリフト切替）はなくした。[2026-12-17] スマホの画面の「ドリフト」ボタンもなくした
    }
    o.pitch = clamp(pitch, -1, 1); o.yaw = clamp(yaw, -1, 1); o.roll = clamp(roll, -1, 1);
    o.steer = steer && !ms; o.steerX = steerX; o.thrStick = ms ? null : thrStick;   // [2026-12-14 試遊]
    o.side = ms ? 0 : side; o.thrSet = ms ? null : thrSet; o.lookX = ms ? 0 : lookX; o.lookY = ms ? 0 : lookY;   // [2026-12-15]
    o.throttleDelta = thr; o.boost = boost; o.brake = brake; o.thrust = !ms && (ka('up') || (P && P.val(BTN.rt) > 0.3));
    o.slideX = clamp(slideX, -1, 1); o.slideY = clamp(slideY, -1, 1); o.fwd = clamp(fwd, 0, 1); o.rev = clamp(rev, 0, 1); o.dash = clamp(dash, -1, 1);
    const atkHit = atk && !this.atkPrev; this.atkPrev = atk;
    const atk2Hit = atk2 && !this.atk2Prev; this.atk2Prev = atk2;
    // [2026-12-12 試遊] 武装はセットで持ち替える。切替（V・マウス右・パッド十字下・スマホ「切替」）を押すたびに A⇄B。
    //   セットA：攻撃①＝拡散レーザー（ndl・押し続けで連射）、攻撃②＝ホーミングレーザー（orb）
    //   セットB：攻撃①＝ミサイル（msl）、攻撃②＝極太レーザー（lz・長押しで溜め）
    // 極太が未解放（allowLaser=false）のとき、セットBの攻撃②は撃てない（selDenied で知らせる）
    // [2026-12-13] 武装は形態で決まる：巡航＝セットB（ミサイル・レーザー）、MS＝セットA（拡散・ホーミング）。切替（十字下など）は使わない。
    //   初回任務の強化の一撃などは lockSet でセットを固定する（mission_m1.js）
    const modHit = false; this.modPrev = mod; o.selDenied = false;
    this.wset = this.lockSet || (ms ? 'A' : 'B');
    const B = this.wset === 'B';
    if (B && atk2Hit && this.allowLaser === false) o.selDenied = true;
    const ltHit = msLT && !this.ltPrev; this.ltPrev = msLT; const rtHit = msRT && !this.rtPrev; this.rtPrev = msRT;
    if (!B && rtHit && this.allowLaser === false) o.selDenied = true;
    o.laser = (B ? atk2 : msRT) && this.allowLaser !== false; o.msl = B ? atkHit : ltHit; o.mslHeld = B ? atk : msLT;   // [2026-12-19] 長押しロック用（押している間）   // [2026-12-15] アサルトは LT＝ミサイル、RT＝レーザーも持つ（攻撃は4つ）
    o.ndl = !B && atk; o.orb = !B && atk2Hit; o.orbHeld = !B && atk2;   // [2026-12-19] ホーミングの溜め（押している間）
    this.sel = B ? (atk2 ? 'lz' : 'msl') : (atk2 ? 'orb' : 'ndl');   // 互換（最後に触った側の目安）
    o.mod = mod; o.selHit = modHit; o.sel = this.sel; o.wset = this.wset;
    o.atk = atk; o.atkHit = atkHit; o.atk2 = atk2; o.atk2Hit = atk2Hit;
    // [2026-12-12] 巡航のクイック回避：ブーストを短く押して離したとき、左スティック（キーは A D／↑↓）が倒れていれば横滑り
    o.dodge = null;
    if (!ms) {
      const dx = P && (P.lx || P.ly) ? P.lx : (ka('right') ? 1 : 0) - (ka('left') ? 1 : 0);
      const dy = P && (P.lx || P.ly) ? -P.ly : (k('ArrowUp') ? 1 : 0) - (k('ArrowDown') ? 1 : 0);
      const now = performance.now();
      if (aDodge) { if (Math.hypot(dx, dy) > (this.dodgeTilt || 0.45)) o.dodge = { x: dx, y: dy }; }   // A を押した瞬間に左スティックの向きへ
      if (boost) { if (!this.bOn) this.bOn = now; this.bDir = [dx, dy]; }
      else if (this.bOn) { const [x, y] = this.bDir || [0, 0]; if ((now - this.bOn) / 1000 < (this.dodgeTap || 0.22) && Math.hypot(x, y) > (this.dodgeTilt || 0.45)) o.dodge = { x, y }; this.bOn = 0; }
    } else this.bOn = 0;
    flip = flip || ha('turn') || !!(P && this.gpHit.r3 && !this.rangeMode && !this.r3Shot);   // [2026-12-17] 本人「R3を撮影専用に」：開発者モードの間（main.js が r3Shot を立てる）は R3 で回らない   // [2026-12-12] クイックターン：右スティック押し込み／Y キー（テスト場の R3 はやり直しのまま）
    o.mainThr = mainThr; o.jump = jump;
    o.nitro = !ms && nitro; o.qb = qb; o.flip = flip; o.barrel = barrel; o.xform = xform; o.drift = drift; o.view = view; o.land = land;
    return o;
  }
  endFrame() { this.pressed.clear(); }
}
