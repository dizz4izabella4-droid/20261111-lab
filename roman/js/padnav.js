// [2026-12-14] 本人「メニューも全部コントローラーで選べるように変更」
// 開いている画面（キー設定・画質選択・コース一覧・一時停止・タイトル）のボタンを、十字キー／左スティックで選び、Ⓐで押し、Ⓑで戻る。
// 選んでいるものには .padsel を付ける（css の枠）。スライダーは左右で値を動かす。マウス・キーボードの操作はそのまま
const vis = (el) => !!el && !el.classList.contains('hidden') && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
const BACK = /back|close|戻る|閉じる|もどる|キャンセル/i;

export class PadNav {
  constructor() { this.root = null; this.i = 0; this.cur = null; this.rep = 0; }
  /** 今いちばん手前に開いている画面。無ければ null */
  pick(roots) { for (const r of roots) if (vis(r)) return r; return null; }
  items(root) {
    return [...root.querySelectorAll('button, input[type="range"], select, [data-pad]')]
      .filter((b) => !b.disabled && vis(b) && b.closest('.hidden') === null);
  }
  clear() { if (this.cur) this.cur.classList.remove('padsel'); this.cur = null; this.root = null; }
  /**
   * g: input.gpHit。lr: 左右を押し続けている向き（-1/0/1）。first: 画面を開いたとき最初に選ぶもの。back: Ⓑで呼ぶ（無ければ「戻る」系のボタンを押す）
   */
  update(root, g, lr, first, back) {
    if (!root) { this.clear(); return; }
    const it = this.items(root); if (!it.length) { this.clear(); return; }
    if (root !== this.root) { this.clear(); this.root = root; const f = first ? it.indexOf(first) : -1; this.i = f >= 0 ? f : 0; }
    this.i = Math.min(this.i, it.length - 1);
    const el = it[this.i];
    const slider = el.tagName === 'INPUT' || el.tagName === 'SELECT';
    if (g.down) this.i = (this.i + 1) % it.length;
    if (g.up) this.i = (this.i + it.length - 1) % it.length;
    if (!slider) { if (g.right) this.i = (this.i + 1) % it.length; if (g.left) this.i = (this.i + it.length - 1) % it.length; }
    else {
      this.rep = lr ? this.rep + 1 : 0;
      if (lr && (this.rep === 1 || (this.rep > 18 && this.rep % 3 === 0))) {
        if (el.tagName === 'SELECT') el.selectedIndex = Math.max(0, Math.min(el.options.length - 1, el.selectedIndex + lr));
        else { const st = +el.step || 1, span = (+el.max || 100) - (+el.min || 0); el.value = String(+el.value + lr * Math.max(st, span / 20)); el.dispatchEvent(new Event('input', { bubbles: true })); }
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
    const now = it[this.i];
    if (now !== this.cur) { if (this.cur) this.cur.classList.remove('padsel'); now.classList.add('padsel'); this.cur = now; if (now.scrollIntoView) now.scrollIntoView({ block: 'nearest' }); }
    if (g.a && now.tagName === 'BUTTON') now.click();
    if (g.b) { if (back) back(); else { const b = it.find((x) => x.tagName === 'BUTTON' && BACK.test((x.id || '') + ' ' + x.textContent)); if (b) b.click(); } }
  }
}
