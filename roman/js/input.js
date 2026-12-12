import { clamp } from './util.js';
import { loadKeys } from './keys.js';

// Keyboard + mouse (virtual stick, pointer lock when possible) + gamepad (Xbox standard mapping).
// poll(form) で、巡航形態（'cruise'）と MS 形態（'ms'）それぞれの操作に読み替える。
//
// Xbox  巡航形態: 左スティック=ピッチ・ロール / LB・RB=ヨー / 右スティック上下=スロットル
//                 RT=ブースト / LT=エアブレーキ / A=バレルロール
//       MS形態  : 右スティック=向き / 左スティック=前後（上で前進）・左右スライド / LT・RT=左右スラスター（押し込み量で強さ）
//                 A=タップでクイックブースト・長押しでブースト / B=AMBAC反転 / LB・RB=ロール   [2026-12-11 組み替え]
//       共通    : Y=変形 / 左スティック押し込み=慣性ドリフト / 十字上=着艦 / 十字下=（視点は廃止）
//                 メニュー=一時停止 / ビュー=調整パネル（テスト場）
const BTN = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, menu: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 };

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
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
    addEventListener('mousedown', (e) => { if (e.target !== this.canvas) return; if (e.button === 0) this.mouseL = true; if (e.button === 2) this.mouseR = true; });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.mouseL = false; if (e.button === 2) this.mouseR = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());   // マウス右＝切替（レーザー）
    addEventListener('mousemove', (e) => {
      if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) this.padActive = false;
      if (this.locked) {
        this.stick.x += e.movementX / 320; this.stick.y += e.movementY / 320;
        const l = Math.hypot(this.stick.x, this.stick.y); if (l > 1) { this.stick.x /= l; this.stick.y /= l; }
      } else {
        const s = Math.min(innerWidth, innerHeight) * 0.36;
        let x = (e.clientX - innerWidth / 2) / s, y = (e.clientY - innerHeight / 2) / s;
        const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
        this.stick.x = x; this.stick.y = y;
      }
    });
    addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (this.locked) { this.stick.x = 0; this.stick.y = 0; }
      this.onLockChange && this.onLockChange(this.locked);
    });
  }
  requestLock() {
    try { const p = this.canvas.requestPointerLock && this.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* iframe may forbid */ }
  }
  centerStick() { this.stick.x = 0; this.stick.y = 0; }
  down(code) { return this.keys.has(code); }
  hit(code) { return this.pressed.has(code); }

  /** 振動（対応ブラウザのみ）。strong=低周波モーター, weak=高周波モーター, 0..1 */
  rumble(strong, weak, ms) {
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
    const P = { ax, bt, val, lx: ax(0), ly: ax(1), rx: ax(2), ry: ax(3) };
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
    const useMouse = !(P && this.padActive);
    // ---- keyboard / mouse
    let pitch = useMouse ? -curve(this.stick.y) : 0, yaw = useMouse ? -curve(this.stick.x) : 0;
    if (k('ArrowUp')) pitch = -1; if (k('ArrowDown')) pitch = 1;
    if (k('ArrowLeft')) yaw = 1; if (k('ArrowRight')) yaw = -1;
    const shift = ka('boost');
    let roll, thr = 0, boost = shift, brake = false, slideX = 0, slideY = 0, fwd = 0, rev = 0, dash = 0, qb = false, flip = false, barrel = 0;
    if (ms) {
      roll = (ka('q') ? 1 : 0) - (ka('e') ? 1 : 0);   // [2026-12-11] MS も Q/E＝ロール（パッドの LB/RB と同じ）
      dash = (ka('thr') ? 1 : 0) - (ka('thl') ? 1 : 0);   // 左右スラスター（パッドの LT/RT と同じ）。右が＋
      slideX = (ka('right') ? 1 : 0) - (ka('left') ? 1 : 0);
      slideY = (ka('space') ? 1 : 0) - (ka('sink') ? 1 : 0);
      fwd = ka('up') ? 1 : 0; rev = ka('down') ? 1 : 0;
      qb = ha('boost'); flip = ha('flip');
    } else {
      roll = (ka('left') ? 1 : 0) - (ka('right') ? 1 : 0);
      thr = (ka('up') ? 1 : 0) - (ka('down') ? 1 : 0);
      brake = ka('space');
      barrel = ha('q') ? 1 : ha('e') ? -1 : 0;
    }
    if (this.wheel) { thr += -this.wheel * 3; this.wheel = 0; }
    // [2026-12-09] 攻撃ボタン1つ。[2026-12-11] 切替は押すたびに兵装を切り替える（下の sel）
    let atk = this.mouseL || ka('attack'), mod = this.mouseR || ka('mod');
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
        if (tr > 0.05 || tl > 0.05) dash = tr - tl;
        if (P.bt(BTN.lb)) roll = 1; if (P.bt(BTN.rb)) roll = -1;
        if (P.bt(BTN.a)) boost = true;
        if (g.a) qb = true; if (g.b) flip = true;
      } else {
        if (P.lx || P.ly) { pitch = curve(P.ly); roll = -curve(P.lx); } // 巡航は飛行機式: 手前に引くと機首上げ
        if (P.bt(BTN.lb)) yaw = 1; if (P.bt(BTN.rb)) yaw = -1;
        if (P.ry) thr = -P.ry * 1.5;
        if (P.bt(BTN.rt)) boost = true; if (P.bt(BTN.lt)) brake = true;
        if (g.a) barrel = P.lx < -0.2 ? 1 : -1;
      }
      if (P.bt(BTN.x)) atk = true; if (P.bt(BTN.down)) mod = true;
      if (g.y) xform = true; if (g.l3) drift = true; if (g.up) land = true;
    }
    o.pitch = clamp(pitch, -1, 1); o.yaw = clamp(yaw, -1, 1); o.roll = clamp(roll, -1, 1);
    o.throttleDelta = thr; o.boost = boost; o.brake = brake; o.thrust = !ms && (ka('up') || (P && P.val(BTN.rt) > 0.3));
    o.slideX = clamp(slideX, -1, 1); o.slideY = clamp(slideY, -1, 1); o.fwd = clamp(fwd, 0, 1); o.rev = clamp(rev, 0, 1); o.dash = clamp(dash, -1, 1);
    const atkHit = atk && !this.atkPrev; this.atkPrev = atk;
    // [2026-12-11 試遊の手直し] 切替（V・マウス右・パッド十字下・スマホ「切替」）は押すたびに兵装を切り替えて保持する（ミサイル⇄極太レーザー）。攻撃で選んでいる方を撃つ
    // 極太が未解放（allowLaser=false）のときは切り替わらない（selDenied で知らせる）
    const modHit = mod && !this.modPrev; this.modPrev = mod; o.selDenied = false;
    if (!this.sel) this.sel = 'msl';
    // [2026-12-12] 追加武器：ミサイル → 拡散ニードル → 追尾光弾 → 極太レーザー → ミサイル…の順に回る（allowArms=false の間は追加武器を飛ばす。初回任務）
    if (modHit) {
      const order = ['msl', 'ndl', 'orb', 'lz'].filter((k) => !((k === 'ndl' || k === 'orb') && this.allowArms === false));
      let i = order.indexOf(this.sel); i = (i + 1) % order.length;
      if (order[i] === 'lz' && this.allowLaser === false) { o.selDenied = true; i = (i + 1) % order.length; }
      this.sel = order[i];
    }
    if (this.sel === 'lz' && this.allowLaser === false) this.sel = 'msl';
    if ((this.sel === 'ndl' || this.sel === 'orb') && this.allowArms === false) this.sel = 'msl';
    o.laser = atk && this.sel === 'lz'; o.msl = atkHit && this.sel === 'msl'; o.mod = mod; o.selHit = modHit; o.sel = this.sel;
    o.atk = atk; o.atkHit = atkHit;
    o.qb = qb; o.flip = flip; o.barrel = barrel; o.xform = xform; o.drift = drift; o.view = view; o.land = land;
    return o;
  }
  endFrame() { this.pressed.clear(); }
}
