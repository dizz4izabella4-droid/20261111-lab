// キーコンフィグの画面 [2026-12-09]。タイトルと一時停止画面の「キー設定」から開く。
// 行動ごとに2つまでキーを割り当てられる。枠を押してからキーを押すと入る（Esc で取り消し、Delete／Backspace で空に）。
// 同じキーがほかの行動に入っていたら、そちらからは外す（1つのキーは1つの行動だけ）。
import { ACTIONS, saveKeys, resetKeys, keyName, keysLabel } from './keys.js';

export class KeyConfig {
  constructor(input, opts = {}) {
    this.input = input; this.onClose = opts.onClose || (() => {});
    const el = this.el = document.createElement('div'); el.id = 'kcfg'; el.className = 'hidden';
    el.innerHTML = `<div class="kbox"><div class="kt">キー設定（キーボード）</div>
      <div class="kn">枠を押してから、割り当てたいキーを押してください。Esc＝取り消し、Delete＝空にする。マウス左（攻撃）とマウス右（切替）は固定です。</div>
      <div class="kl"></div>
      <div class="kb"><button type="button" data-r>既定に戻す</button><button type="button" data-c>閉じる</button></div></div>`;
    document.body.appendChild(el);
    for (const ev of ['click', 'pointerdown', 'mousedown']) el.addEventListener(ev, (e) => e.stopPropagation());
    el.querySelector('[data-r]').onclick = () => { resetKeys(this.input.km); this.render(); this.sync(); };
    el.querySelector('[data-c]').onclick = () => this.show(false);
    this.render(); this.sync();
  }
  render() {
    const km = this.input.km, list = this.el.querySelector('.kl'); list.innerHTML = '';
    for (const [id, label] of ACTIONS) {
      const row = document.createElement('div'); row.className = 'kr';
      row.innerHTML = `<span>${label}</span>`;
      for (let s = 0; s < 2; s++) {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = keyName(km[id][s]);
        b.onclick = () => this.capture(id, s, b);
        row.appendChild(b);
      }
      list.appendChild(row);
    }
  }
  capture(id, slot, btn) {
    btn.textContent = 'キーを押す…'; btn.classList.add('wait');
    this.input.capture = (code) => {
      const km = this.input.km;
      if (code !== 'Escape') {
        if (code === 'Delete' || code === 'Backspace') km[id].splice(slot, 1);
        else {
          for (const k in km) km[k] = km[k].filter(c => c !== code);   // ほかの行動から外す
          km[id][slot] = code; km[id] = km[id].filter(Boolean);
        }
        saveKeys(km);
      }
      this.render(); this.sync();
    };
  }
  /** 画面のキー表示（data-a の付いた要素）を今の割り当てに合わせる */
  sync() { document.querySelectorAll('[data-a]').forEach(e => { e.textContent = keysLabel(this.input.km, e.dataset.a); }); }
  show(on) { this.el.classList.toggle('hidden', !on); if (!on) { this.input.capture = null; this.onClose(); } }
  get open() { return !this.el.classList.contains('hidden'); }
}
