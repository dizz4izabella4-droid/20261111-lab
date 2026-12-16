// [2026-12-16] 本人「当初の設計思想にあった　障害物スレスレで通過したときに演出が入るやつ　やってみようか　コンボみたいに続く作りで」
// すれすれ通過（ニアミス）のコンボ表示。数えるのは main.js の nearMiss（今までどおり）。ここは見せ方だけ：
//   ・画面上の中央に「GRAZE ×N」。かすめるたびに弾んで、段（×5・×10・×20）で色が上がる。下の線が次の通過までの残り時間（切れたらコンボ終わり）
//   ・コンボ中に得た点を横に足していく。終わると「CHAIN ×N ＋点」を少し見せて消える。2回目からがコンボ（1回だけなら終わりの表示は出さない）
//   ・画面の縁が段の色で一瞬光る（スマホは控えめ）
//   ・壁や建物に当たるとコンボが切れる（「CHAIN BROKEN」）
// 音は audio.graze / grazeEnd / grazeBreak（main.js から鳴らす）。DOM だけで動くので PC・スマホ共通。
export const GRAZE = {
  window: 4,            // 次のすれすれまでの猶予（秒）。今までの連鎖（chain）と同じ
  razor: 2.5,           // これより近いと RAZOR（今までどおり）
  tiers: [              // [何回目から, 色, 名前]
    [1, '#8dffd6', ''],
    [5, '#ffe28a', 'HOT'],
    [10, '#ff9ee8', 'WILD'],
    [20, '#ffffff', 'ACE'],
  ],
  resultSec: 1.8,       // 終わりの表示を見せる秒数
  glowPc: 0.55, glowPhone: 0.3,   // 縁の光の強さ
};
const tierOf = (n) => { let t = GRAZE.tiers[0], i = 0; GRAZE.tiers.forEach((x, k) => { if (n >= x[0]) { t = x; i = k; } }); return { t, i }; };

export class GrazeCombo {
  /** parent：表示を入れる要素（バイザー）。phone：スマホ用（小さめ・光を控えめ） */
  constructor(parent, { phone = false } = {}) {
    this.phone = phone;
    const el = this.el = document.createElement('div'); el.id = 'grazeCombo';
    el.innerHTML = '<div class="gc-top"><span class="gc-lbl">GRAZE</span><b class="gc-n">×0</b><span class="gc-tier"></span></div><div class="gc-bar"><i></i></div><div class="gc-pts"></div>';
    this.nEl = el.querySelector('.gc-n'); this.tierEl = el.querySelector('.gc-tier'); this.barEl = el.querySelector('.gc-bar i'); this.ptsEl = el.querySelector('.gc-pts'); this.lblEl = el.querySelector('.gc-lbl');
    const g = this.glow = document.createElement('div'); g.id = 'grazeGlow';
    if (parent) { parent.appendChild(el); parent.appendChild(g); }
    this.state = 'off'; this.n = 0; this.pts = 0; this.resT = 0; this.glowK = 0; this.tier = 0;
  }
  /** すれすれ1回。chain：今の連鎖数、gained：この1回の点 */
  hit(chain, gained, razor) {
    if (chain <= 1) { this.pts = 0; }
    this.n = chain; this.pts += gained; this.state = 'on'; this.resT = 0;
    const { t, i } = tierOf(chain);
    const up = i > this.tier && chain > 1; this.tier = i;
    const el = this.el;
    el.style.setProperty('--gc', t[1]);
    el.classList.remove('res', 'broken'); el.classList.toggle('show', chain > 1);
    this.lblEl.textContent = razor ? 'RAZOR' : 'GRAZE';
    this.nEl.textContent = '×' + chain; this.tierEl.textContent = t[2];
    this.ptsEl.textContent = chain > 1 ? '+' + this.pts : '';
    el.classList.remove('pop', 'up'); void el.offsetWidth; el.classList.add(up ? 'up' : 'pop');
    this.glow.style.setProperty('--gc', t[1]);
    this.glowK = Math.min(1, (razor ? 0.75 : 0.45) + 0.04 * Math.min(chain, 10)) * (this.phone ? GRAZE.glowPhone : GRAZE.glowPc) / GRAZE.glowPc;
    return up;
  }
  /** 毎フレーム。left：連鎖の残り秒（0以下で終わり）。返り値：このフレームでコンボが終わったら、その回数 */
  update(dt, left) {
    let ended = 0;
    if (this.state === 'on') {
      this.barEl.style.transform = `scaleX(${Math.max(0, Math.min(1, left / GRAZE.window)).toFixed(3)})`;
      if (left <= 0) {
        ended = this.n;
        if (this.n > 1) { this.state = 'res'; this.resT = GRAZE.resultSec; this.lblEl.textContent = 'CHAIN'; this.el.classList.add('res'); }
        else this._hide();
      }
    } else if (this.state === 'res' || this.state === 'broken') {
      this.resT -= dt; if (this.resT <= 0) this._hide();
    }
    if (this.glowK > 0.002) { this.glowK *= Math.exp(-dt * 5); this.glow.style.opacity = this.glowK.toFixed(3); }
    else if (this.glowK) { this.glowK = 0; this.glow.style.opacity = '0'; }
    return ended;
  }
  /** 当たってコンボが切れた。返り値：切れた回数（2回以上だったときだけ表示） */
  broken() {
    if (this.state !== 'on') return 0;
    const n = this.n;
    if (n > 1) { this.state = 'broken'; this.resT = 1.2; this.lblEl.textContent = 'CHAIN BROKEN'; this.tierEl.textContent = ''; this.ptsEl.textContent = ''; this.el.classList.add('broken'); this.barEl.style.transform = 'scaleX(0)'; }
    else this._hide();
    return n;
  }
  /** 出撃し直しなど：すぐ消す */
  reset() { this._hide(); this.glowK = 0; this.glow.style.opacity = '0'; }
  _hide() { this.state = 'off'; this.n = 0; this.pts = 0; this.tier = 0; this.el.classList.remove('show', 'res', 'broken', 'pop', 'up'); }
}
