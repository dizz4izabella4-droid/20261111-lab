// スマホ操作（仮）: 画面タッチを「仮想ゲームパッド」に変換して、既存のパッド操作（巡航/MS）をそのまま使う。
//   左下ゾーン=左スティック / 右下ゾーン=右スティック（触った所に出る浮動式）
//   上段のボタン: 左 = LT LB DRIFT ／ 右 = RT RB A B Y ／ 中央 = 一時停止
// 巡航: 左=ピッチ/ロール、右の上下=スロットル、LB/RB=ヨー、RT=ブースト、LT=ブレーキ、A=バレルロール、Y=変形
// MS  : 右=向き、左=スライド、RT=前進、LT=逆噴射、A=QB(長押しブースト)、B=反転、LB/RB=ロール、Y=変形
const BTN = { a: 0, b: 1, x: 2, y: 3, right: 15, lb: 4, rb: 5, lt: 6, rt: 7, l3: 10 };
const R = 62;   // スティックの最大振れ(px)

export class TouchControls {
  constructor(opts = {}) {
    this.active = false; this.onPause = opts.onPause || (() => {}); this.opts = opts;
    this.axes = [0, 0, 0, 0]; this.btn = new Array(16).fill(0); this.sticks = new Map();
    const root = this.root = document.createElement('div'); root.id = 'touch';
    root.innerHTML = `
      <div class="tz tzL"></div><div class="tz tzR"></div>
      <div class="trow trL"><b data-b="lt">LT</b><b data-b="lb">LB</b><b data-b="l3">ドリフト</b></div>
      <div class="trow trR"><b data-b="rt">RT</b><b data-b="rb">RB</b><b data-b="a">A</b><b data-b="b">B</b><b data-b="y">変形</b></div>
      <div class="trow trW"><b data-b="x">レーザー</b><b data-b="right">ミサイル</b></div>
      <b id="tPause">Ⅱ</b>`;
    document.body.appendChild(root);
    this.hint = document.createElement('div'); this.hint.id = 'tHint'; this.hint.textContent = '横向きにしてください'; document.body.appendChild(this.hint);
    const zone = (el, side) => {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) {}
        const base = document.createElement('div'); base.className = 'tbase'; const knob = document.createElement('div'); knob.className = 'tknob';
        base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px'; base.appendChild(knob); root.appendChild(base);
        this.sticks.set(e.pointerId, { side, x0: e.clientX, y0: e.clientY, base, knob });
      });
      el.addEventListener('pointermove', (e) => {
        const s = this.sticks.get(e.pointerId); if (!s) return; e.preventDefault();
        let dx = e.clientX - s.x0, dy = e.clientY - s.y0; const l = Math.hypot(dx, dy);
        if (l > R) { dx *= R / l; dy *= R / l; }
        s.knob.style.transform = `translate(${dx}px,${dy}px)`;
        const i = side === 'L' ? 0 : 2; this.axes[i] = dx / R; this.axes[i + 1] = dy / R;
      });
      const end = (e) => {
        const s = this.sticks.get(e.pointerId); if (!s) return;
        s.base.remove(); this.sticks.delete(e.pointerId); const i = side === 'L' ? 0 : 2; this.axes[i] = 0; this.axes[i + 1] = 0;
      };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    };
    zone(root.querySelector('.tzL'), 'L'); zone(root.querySelector('.tzR'), 'R');
    root.querySelectorAll('b[data-b]').forEach((b) => {
      const i = BTN[b.dataset.b];
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) {} this.btn[i] = 1; b.classList.add('on'); });
      const up = () => { this.btn[i] = 0; b.classList.remove('on'); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    });
    root.querySelector('#tPause').addEventListener('pointerdown', (e) => { e.preventDefault(); this.onPause(); });
    // ブラウザ標準のタッチ動作（拡大・長押しメニュー・引っ張って更新・選択）を止める
    // iOSはviewportのuser-scalable=noを無視するため、0.3秒以内の2回目のタップ（ダブルタップ拡大）を止める
    let lastEnd = 0; document.addEventListener('touchend', (e) => { const n = Date.now(); if (n - lastEnd < 350 && e.cancelable) e.preventDefault(); lastEnd = n; }, { passive: false });
    for (const ev of ['gesturestart', 'gesturechange', 'contextmenu', 'selectstart']) document.addEventListener(ev, (e) => e.preventDefault());
    document.addEventListener('touchmove', (e) => { if (this.active) e.preventDefault(); }, { passive: false });
  }
  show(on) { this.active = on; this.root.classList.toggle('on', on); document.body.classList.toggle('touchmode', on); }
  /** 仮想ゲームパッド（Gamepad API互換の形）。操作中でなくても常に返す */
  pad() {
    return { connected: true, axes: this.axes, buttons: this.btn.map((v) => ({ value: v, pressed: v > 0.3 })), vibrationActuator: null, virtual: true };
  }
}
