// 画面の左右の端に出す、コントローラーのボタン配置表示（形態ごとに内容が切り替わる。押したボタンは光る）
// [2026-12-16] 案内の文字は操作表（controls_table.js）から引く。キーの文字はキーコンフィグ（keys.js）から
import { GUIDE, GUIDE_LEFT as LEFT, GUIDE_RIGHT as RIGHT, padNoteHtml, guideKeyText } from './controls_table.js';
import { loadKeys, keyName } from './keys.js';
const L = {};
function buildL() {
  const km = loadKeys();
  for (const form in GUIDE) { L[form] = {}; for (const id in GUIDE[form]) { const r = GUIDE[form][id]; L[form][id] = [r.b, r.ja, guideKeyText(r.key, km, keyName)]; } }
}
// タイトル画面のパッド説明（index.html の #padNote）も操作表から
if (typeof document !== 'undefined') { const n = document.getElementById('padNote'); if (n) n.innerHTML = padNoteHtml(); }
const BTN = { x: 2, right: 15, lt: 6, lb: 4, l3: 10, up: 12, down: 13, left: 14, rt: 7, rb: 5, y: 3, a: 0, b: 1, r3: 11 };

export class PadMap {
  constructor(parent) {
    this.root = document.createElement('div'); this.root.id = 'padmap'; parent.appendChild(this.root);
    this.form = ''; this.on = true; this.els = {};
    for (const [side, ids] of [['l', LEFT], ['r', RIGHT]]) {
      const col = document.createElement('div'); col.className = 'pcol ' + side; this.root.appendChild(col);
      for (const id of ids) { const e = document.createElement('div'); e.className = 'pi'; e.innerHTML = '<b></b><span></span><i></i>'; col.appendChild(e); this.els[id] = e; }
    }
  }
  toggle() { this.on = !this.on; this.root.style.display = this.on ? '' : 'none'; }
  update(form, pad, ms) {
    if (form !== this.form) {
      this.form = form; buildL(); const t = L[form];
      for (const id in this.els) { const [b, label, key] = t[id]; const e = this.els[id]; e.children[0].textContent = b; e.children[1].textContent = label; e.children[2].textContent = key; e.classList.toggle('dim', label === '—'); }
    }
    const ax = (i) => (pad && pad.axes[i]) || 0;
    for (const id in this.els) {
      let v = 0;
      if (pad) {
        if (id === 'ls') v = Math.hypot(ax(0), ax(1)) > 0.25 ? 1 : 0;
        else if (id === 'rs') v = Math.hypot(ax(2), ax(3)) > 0.25 ? 1 : 0;
        else if (BTN[id] !== undefined) { const b = pad.buttons[BTN[id]]; v = b && (b.pressed || b.value > 0.3) ? 1 : 0; }
      }
      this.els[id].classList.toggle('hit', !!v);
    }
    this.root.classList.toggle('ms', ms);
  }
}
