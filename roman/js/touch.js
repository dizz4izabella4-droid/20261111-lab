// スマホ操作（2026-12-09 作り直し）: 画面タッチを「仮想ゲームパッド」に変換して、既存のパッド操作（巡航/MS）をそのまま使う。
//   左側 = 移動スティック（触った所に出る。指が外へ出たら台座がついてくる）
//   右側 = 向きスティック（ボタン以外の所を触ると出る）＋ 右下に親指で届くボタンの束
//   上の帯 = 着艦・一時停止・変形（たまに使うもの。視点は 2026-12-09、ドリフトは 2026-12-17 に廃止）
// ボタンの名前は形態で変わる（setForm）。押す中身はパッドのボタン番号のまま（input.js の読み替えに乗る）。
// [2026-12-17] 今のパッドの操作（controls_table.js）に合わせて見直し。意味は Xbox と同じボタン番号：
//   オービット（巡航）: 左=倒した方へ曲がる、右の上下=速さ、大ボタン=加速（RT）、ブレーキ（LT）、ブースト（A）、
//                       ミサイル（X）、レーザー（B・1秒長押し→離す＝極太）、横へ（LB/RB：押す＝ロールオーバー・押し続け＝横滑り）
//   アサルト（MS）    : 右=向き、左=前後・左右（前にいっぱい＝クイックブースト→ブースト）、大ボタン=レーザー（RT）、ミサイル（LT）、
//                       上昇（A。左を後ろへ倒して押す＝後ろを向く）、拡散（X）、ホーミング（B）、ロール左右（LB/RB）
// 保存名: roman.touchSize（ボタンの大きさ 0.85 / 1 / 1.18）
const BTN = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, l3: 10, up: 12, down: 13, right: 15 };
const LABEL = {
  cruise: { rt: '加速', lt: 'ブレーキ', a: 'ブースト',   // [2026-12-18] 本人「ニトロという言葉やめて…ブーストでいい」：A をブースト、RT は加速
            lb: '◀横へ', rb: '横へ▶' },
  ms:     { rt: 'レーザー', lt: 'ミサ<br>イル', a: '上昇', lb: '⟲ロール', rb: 'ロール⟳' },
};
// 攻撃①（X）・攻撃②（B）の名前は武装セットで変わる（setSet。ふだんは形態で決まる：巡航＝B、MS＝A）
const WLABEL = { A: { x: '拡散', b: 'ホー<br>ミング' }, B: { x: 'ミサ<br>イル', b: 'レー<br>ザー' } };
const SIZES = [['小', 0.85], ['中', 1], ['大', 1.18]];
const SKEY = 'roman.touchSize';

export class TouchControls {
  constructor(opts = {}) {
    this.active = false; this.onPause = opts.onPause || (() => {}); this.opts = opts; this.form = null;
    this.axes = [0, 0, 0, 0]; this.btn = new Array(16).fill(0); this.sticks = new Map();
    this.steerMode = true; this.yawBtn = 0; this.seen = []; this.rel = [];   // 短いタップの取りこぼし対策（下の pad() を参照）   // 巡航の右スティック左右 → LB/RB
    const root = this.root = document.createElement('div'); root.id = 'touch';
    root.innerHTML = `
      <div class="tz tzL"><i class="tghost"><i class="tgk"></i></i></div><div class="tz tzR"></div>
      <div class="tbar tbarL"><b data-b="up" class="sm">着艦</b></div>
      <b id="tPause">Ⅱ</b>
      <div class="tbar tbarR"><b data-b="y" class="sm xf">変形</b></div>
      <div class="troll"><b data-b="lb" class="sm" data-k="lb"></b><b data-b="rb" class="sm" data-k="rb"></b></div>
      <div class="tclu">
        <b data-b="rt" class="k main" data-k="rt"></b>
        <b data-b="lt" class="k s1" data-k="lt"></b>
        <b data-b="a" class="k s2" data-k="a"></b>
        <b data-b="b" class="k s3 w2" data-w="b"></b>
        <b class="k wl" id="tMod">切替</b>
        <b data-b="x" class="k wm" data-w="x">攻撃</b>
      </div>`;
    document.body.appendChild(root);
    this.hint = document.createElement('div'); this.hint.id = 'tHint'; this.hint.textContent = '横向きにしてください'; document.body.appendChild(this.hint);
    let sz = 1; try { sz = parseFloat(localStorage.getItem(SKEY)) || 1; } catch (e) { /* */ }
    this.setSize(sz);

    const R = () => 58 * this.size;   // スティックの最大振れ(px)
    const zone = (el, side) => {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) {}
        const base = document.createElement('div'); base.className = 'tbase'; const knob = document.createElement('div'); knob.className = 'tknob';
        base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px'; base.appendChild(knob); root.appendChild(base);
        this.sticks.set(e.pointerId, { side, x0: e.clientX, y0: e.clientY, base, knob });
        el.classList.add('held');
      });
      el.addEventListener('pointermove', (e) => {
        const s = this.sticks.get(e.pointerId); if (!s) return; e.preventDefault();
        const r = R(); let dx = e.clientX - s.x0, dy = e.clientY - s.y0; const l = Math.hypot(dx, dy);
        if (l > r) {
          // 指が振れ幅の外へ出たら、台座を指の方へ引きずる（端まで倒したまま指をずらしても、戻すとすぐ効く）
          const k = (l - r) / l; s.x0 += dx * k; s.y0 += dy * k; dx *= r / l; dy *= r / l;
          s.base.style.left = s.x0 + 'px'; s.base.style.top = s.y0 + 'px';
        }
        s.knob.style.transform = `translate(${dx}px,${dy}px)`;
        const i = side === 'L' ? 0 : 2; this.axes[i] = dx / r; this.axes[i + 1] = dy / r;
      });
      const end = (e) => {
        const s = this.sticks.get(e.pointerId); if (!s) return;
        s.base.remove(); this.sticks.delete(e.pointerId); const i = side === 'L' ? 0 : 2; this.axes[i] = 0; this.axes[i + 1] = 0;
        if (![...this.sticks.values()].some(t => t.side === side)) el.classList.remove('held');
      };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
      el.addEventListener('lostpointercapture', end);   // [2026-12-22] 端末の戻る操作などで指が途切れたときも、必ず待機中の表示へ戻す
    };
    zone(root.querySelector('.tzL'), 'L'); zone(root.querySelector('.tzR'), 'R');
    root.querySelectorAll('b[data-b]').forEach((b) => {
      const i = BTN[b.dataset.b];
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch (_) {}
        this.btn[i] = 1; this.seen[i] = false; this.rel[i] = false; b.classList.add('on');
        try { navigator.vibrate && navigator.vibrate(8); } catch (_) {}
      });
      // 押してから一度も読まれないうちに離したら（フレームより短いタップ）、次に読まれた後で離す
      const up = () => { if (this.seen[i] === false) this.rel[i] = true; else this.btn[i] = 0; b.classList.remove('on'); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    });
    // [2026-12-09] 攻撃ボタン1つ。[2026-12-11] 「切替」は押すたびに兵装（ミサイル⇄極太レーザー）を切り替える
    const mb = root.querySelector('#tMod'); this.modLatch = false; this.latchUsed = false;
    // [2026-12-11] 切替：押すたびに兵装（ミサイル⇄極太）を切り替える。1回押すと十字下を1フレームだけ押したことにする
    mb.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.modPulse = 2; try { navigator.vibrate && navigator.vibrate(8); } catch (_) {} });
    this.modBtn = mb; mb.style.display = 'none';   // [2026-12-13] 武装は形態で決まるので「切替」は使わない
    root.querySelector('#tPause').addEventListener('pointerdown', (e) => { e.preventDefault(); this.onPause(); });
    // 一時停止画面に「ボタンの大きさ」を出す（#tSet があれば）
    const set = document.getElementById('tSet');
    if (set) {
      set.innerHTML = '<span>ボタン：</span>' + SIZES.map(([l, v]) => `<button type="button" data-s="${v}">${l}</button>`).join('');
      set.addEventListener('click', (e) => e.stopPropagation());
      const sync = () => set.querySelectorAll('button').forEach(b => b.classList.toggle('sel', +b.dataset.s === this.size));
      set.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
        this.setSize(+b.dataset.s); try { localStorage.setItem(SKEY, String(this.size)); } catch (e) { /* */ } sync();
      }));
      sync(); set.classList.remove('hidden');
    }
    // ブラウザ標準のタッチ動作（拡大・長押しメニュー・引っ張って更新・選択）を止める
    // iOSはviewportのuser-scalable=noを無視するため、0.3秒以内の2回目のタップ（ダブルタップ拡大）を止める
    // [2026-12-17] メニューのボタンの上では止めない（スライドを止めた直後のタップが効かなかった。メニューの拡大は css の touch-action:manipulation で止まる）
    let lastEnd = 0; document.addEventListener('touchend', (e) => { const n = Date.now(); const menu = !this.active && e.target && e.target.closest && e.target.closest('button, #episodes'); if (!menu && n - lastEnd < 350 && e.cancelable) e.preventDefault(); lastEnd = n; }, { passive: false });
    for (const ev of ['gesturestart', 'gesturechange', 'gestureend', 'contextmenu', 'selectstart', 'dblclick', 'dragstart']) document.addEventListener(ev, (e) => e.preventDefault());
    document.addEventListener('touchmove', (e) => { if ((this.active || e.touches.length > 1) && e.cancelable) e.preventDefault(); }, { passive: false });   // [2026-12-14] メニュー画面でも2本指（つまんで拡大）は止める
    this.setForm('cruise');
  }
  setSize(v) { this.size = v; this.root.style.setProperty('--s', v); }
  show(on) { if (on === this.active) return; this.active = on; if (!on) this.dropSticks(); this.root.classList.toggle('on', on); document.body.classList.toggle('touchmode', on); }
  /** [2026-12-22] 触っている途中のスティックを全部離す（画面ボタンを隠すとき。倒れたまま・目安が消えたままにしない） */
  dropSticks() {
    for (const s of this.sticks.values()) s.base.remove();
    this.sticks.clear(); this.axes.fill(0); this.root.querySelectorAll('.tz').forEach(z => z.classList.remove('held'));
  }
  /** 形態（'cruise' | 'ms'）でボタンの名前と並びを切り替える。毎フレーム呼んでよい */
  setForm(form, mode) {
    form = form === 'ms' ? 'ms' : 'cruise';
    if (form !== this.form) {
      this.form = form; const L = LABEL[form];
      this.root.querySelectorAll('[data-k]').forEach(b => { b.innerHTML = L[b.dataset.k]; });
      this.root.querySelector('.tgk').textContent = form === 'ms' ? '移動' : '向き';   // 左スティックの名前
      this.root.classList.toggle('ms', form === 'ms'); this.root.classList.toggle('cruise', form !== 'ms');
    }
    if (mode !== this.mode) { this.mode = mode; this.root.dataset.mode = mode || ''; }
  }
  /** 武装セット（'A'|'B'）で攻撃ボタンの名前を変える。毎フレーム呼んでよい */
  setSet(set) {
    if (set === this.wset) return; this.wset = set; const L = WLABEL[set] || WLABEL.A;
    this.root.querySelectorAll('[data-w]').forEach(b => { b.innerHTML = L[b.dataset.w]; });
    if (this.modBtn) this.modBtn.innerHTML = '切替<br>' + (set === 'B' ? 'B' : 'A');
  }
  /** 仮想ゲームパッド（Gamepad API互換の形）。操作中でなくても常に返す */
  pad() {
    let buttons = this.btn;
    if (this.form === 'cruise' && !this.steerMode) {   // [2026-12-14 試遊] 巡航は左スティックで曲がるので、右スティックの左右はヨーにしない
      // 巡航：右スティックの左右をヨー（LB/RB）にする。少しの遊びをつけて、上下（スロットル）と混ざりにくくする
      const rx = this.axes[2];
      this.yawBtn = rx < -0.45 ? -1 : rx > 0.45 ? 1 : (Math.abs(rx) < 0.3 ? 0 : this.yawBtn);
      if (this.yawBtn) { buttons = buttons.slice(); buttons[this.yawBtn < 0 ? BTN.lb : BTN.rb] = 1; }
    }
    if (this.modPulse > 0) { if (this.modPulse === 2) { buttons = buttons.slice(); buttons[BTN.down] = 1; } this.modPulse--; }   // 押した1フレームだけ、次のフレームは離す（切り替えの押し始めを1回にする）
    const out = { connected: true, axes: this.axes, buttons: buttons.map((v) => ({ value: v, pressed: v > 0.3 })), vibrationActuator: null, virtual: true };
    for (let i = 0; i < this.btn.length; i++) { this.seen[i] = true; if (this.rel[i]) { this.rel[i] = false; this.btn[i] = 0; } }
    return out;
  }
}
