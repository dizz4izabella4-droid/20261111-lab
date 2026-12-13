// 画面の左右の端に出す、コントローラーのボタン配置表示（形態ごとに内容が切り替わる。押したボタンは光る）
const L = {
  cruise: {
    lt: ['LT', 'エアブレーキ', 'Space'], lb: ['LB', 'ヨー左', '←'], ls: ['L', 'ピッチ（引くと上）／ロール', 'マウス・A D'], l3: ['L3', 'ドリフト', 'F'],
    up: ['↑', '自動着艦', 'L'], down: ['↓', '武装セットの切替（A⇄B）', 'V／マウス右'], left: ['←', 'この表示', 'B'], right: ['→', '—', ''], x: ['X', '攻撃①（拡散／ミサイル）', 'マウス左／J'],
    rt: ['RT', 'ブースト／短く押す＋左スティック＝回避', 'Shift'], rb: ['RB', 'ヨー右', '→'], y: ['Y', '変形 → MS', 'X'], a: ['A', '攻撃②（ホーミング／極太）', 'マウス中／U'], b: ['B', '攻撃②（Aと同じ）', ''], rs: ['R', 'スロットル（上下）', 'W S'], r3: ['R3', 'クイックターン（テスト場ではやり直し）', 'Y／R'],
  },
  ms: {
    lt: ['LT', '左スラスター（全開でQB並み）', '1'], lb: ['LB', 'ロール左', 'Q'], ls: ['L', '前後・左右スライド', 'W S A D'], l3: ['L3', 'ドリフト', 'F'],
    up: ['↑', '自動着艦', 'L'], down: ['↓', '武装セットの切替（A⇄B）', 'V／マウス右'], left: ['←', 'この表示', 'B'], right: ['→', '—', ''], x: ['X', '攻撃①（拡散／ミサイル）', 'マウス左／J'],
    rt: ['RT', '右スラスター（全開でQB並み）', '3'], rb: ['RB', 'ロール右', 'E'], y: ['Y', '変形 → 巡航', 'X'], a: ['A', 'メインスラスター（地上はジャンプ）　前＋A＝QB・押し続けでブースト　後＋A＝後ろを向く', 'Space／Shift'], b: ['B', '攻撃②（ホーミング／極太）', 'マウス中／U'], rs: ['R', '機体の向き', 'マウス'], r3: ['R3', 'クイックターン（テスト場ではやり直し）', 'Y／R'],
  },
};
const LEFT = ['lt', 'lb', 'ls', 'l3', 'up', 'down', 'left', 'right'], RIGHT = ['rt', 'rb', 'y', 'x', 'a', 'b', 'rs', 'r3'];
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
      this.form = form; const t = L[form];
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
