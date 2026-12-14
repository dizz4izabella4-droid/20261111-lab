// 飛行感覚の調整パネル（飛行テスト場専用）。FLIGHT の数値をスライダーで書き換える。
// マウスがゲームに掴まれている間は触れないので、Tキーで一時停止 → 調整 → もう一度Tで再開。
const ITEMS = [
  ['— 機首の動き —'],
  ['pitchRate', 'ピッチ（上下）旋回', 0.5, 4, 0.05, 'rad/s'],
  ['yawRate', 'ヨー（左右）旋回', 0.3, 3.5, 0.05, 'rad/s'],
  ['rollRate', 'ロール', 1, 7, 0.1, 'rad/s'],
  ['— 速度 —'],
  ['minSpeed', '最低速度（スロットル0）', 0, 150, 5, 'm/s'],
  ['cruiseSpeed', 'OFの速度（スロットル最大）', 100, 600, 10, 'm/s'],
  ['boostSpeed', 'ブースト最高速度', 300, 1200, 10, 'm/s'],
  ['brakeSpeed', 'エアブレーキ速度', 0, 100, 5, 'm/s'],
  ['— 加速・滑り（FA ON）—'],
  ['accelUp', '加速', 30, 400, 5, 'm/s²'],
  ['accelDown', '減速', 30, 400, 5, 'm/s²'],
  ['boostAccel', 'ブースト加速', 100, 1200, 10, 'm/s²'],
  ['boostKick', 'ブースト開始の蹴り出し', 0, 300, 5, 'm/s'],
  ['latDamp', '横滑りの収まり（小=滑る）', 0.2, 8, 0.1, '/s'],
  ['— 慣性ドリフト（FA OFF）—'],
  ['driftThrust', 'ドリフト中の推力', 20, 300, 5, 'm/s²'],
  ['driftBoostAccel', 'ドリフト中のブースト加速', 100, 1000, 10, 'm/s²'],
  ['driftMax', 'ドリフト中の最高速度', 200, 1200, 10, 'm/s'],
  ['— アサルトフォーム —'],
  ['msPitchRate', '向きの上下旋回', 0.5, 5, 0.05, 'rad/s'],
  ['msYawRate', '向きの左右旋回', 0.5, 5, 0.05, 'rad/s'],
  ['msRollRate', 'ロール（LB/RB・Q/E）', 0.5, 6, 0.1, 'rad/s'],
  ['msDashSpeed', '左右スラスターの最高速度（LT/RT・1/3）', 100, 900, 10, 'm/s'],
  ['msDashAccel', '左右スラスターの加速', 200, 2500, 50, 'm/s²'],
  ['msFwdMax', '前進の最高速度', 50, 500, 10, 'm/s'],
  ['msRevMax', '後退の最高速度', 20, 300, 5, 'm/s'],
  ['msSlideMax', 'スライドの最高速度', 30, 400, 5, 'm/s'],
  ['msAccel', '姿勢制御の加減速（大=キビキビ止まる）', 40, 600, 5, 'm/s²'],
  ['msBoostSpeed', 'ブースト最高速度', 150, 900, 10, 'm/s'],
  ['msBoostAccel', 'ブースト加速', 100, 1200, 10, 'm/s²'],
  ['qbSpeed', 'クイックブーストの速さ', 50, 600, 5, 'm/s'],
  ['qbCost', 'クイックブーストのゲージ消費', 0, 0.5, 0.01, ''],
  ['kickSpeed', '壁蹴りの速さ', 50, 800, 10, 'm/s'],
  ['kickRange', '壁蹴りが届く距離', 3, 80, 1, 'm'],
  ['flipTime', 'AMBAC反転にかかる時間', 0.15, 1.2, 0.01, 's'],
  ['transformTime', '変形にかかる時間', 0.1, 1.5, 0.05, 's'],
  ['qbCooldown', 'クイックブーストの再使用間隔', 0.05, 1, 0.01, 's'],
  ['— 特注機（ゲージ）—'],
  ['boostDrain', 'ブーストでゲージが減る速さ', 0.02, 0.6, 0.01, '/s'],
  ['boostRecharge', 'ゲージの戻る速さ', 0.05, 2, 0.05, '/s'],
  ['boostLockRecharge', '使い切った後の戻る速さ', 0.05, 1, 0.05, '/s'],
  ['boostResume', '使い切り後、再使用できる残量', 0.05, 0.9, 0.05, ''],
  ['unlimited', 'ゲージ無制限（0=あり 1=なし）', 0, 1, 1, ''],
];
const KEY = 'roman.tune';

export class TunePanel {
  constructor(FLIGHT, defaults) {
    this.F = FLIGHT; this.D = defaults; this.inputs = {}; this.keys = []; this.sel = 0;
    const el = this.el = document.createElement('div');
    el.id = 'tune'; el.className = 'hidden';
    el.innerHTML = '<h2>飛行感覚の調整</h2><div class="hint">T キー（パッドはビュー／B）で再開 ／ スライダーは即反映<br>パッド：十字上下で項目、左右で値</div><div class="rows"></div>' +
      '<div class="btns"><button data-a="reset">初期値に戻す</button><button data-a="copy">数値をコピー</button><button data-a="title">タイトルへ戻る</button></div>' +
      '<textarea readonly rows="4"></textarea>';
    const rows = el.querySelector('.rows');
    for (const it of ITEMS) {
      if (it.length === 1) { const h = document.createElement('div'); h.className = 'grp'; h.textContent = it[0]; rows.appendChild(h); continue; }
      const [k, label, min, max, step, unit] = it;
      const row = document.createElement('label'); row.className = 'row';
      row.innerHTML = `<span class="n">${label}</span><input type="range" min="${min}" max="${max}" step="${step}"><output></output><i>${unit}</i>`;
      const rng = row.querySelector('input'), out = row.querySelector('output');
      rng.addEventListener('input', () => { this.F[k] = parseFloat(rng.value); this.sync(); this.save(); });
      this.inputs[k] = { rng, out, row }; this.keys.push(k);
      rows.appendChild(row);
    }
    el.addEventListener('click', (e) => {
      const a = e.target.dataset && e.target.dataset.a; if (!a) return;
      if (a === 'reset') { Object.assign(this.F, this.D); this.refresh(); this.save(); }
      if (a === 'copy') { const t = this.json(); this.ta.select(); try { navigator.clipboard.writeText(t); } catch (err) { document.execCommand('copy'); } e.target.textContent = 'コピーしました'; setTimeout(() => (e.target.textContent = '数値をコピー'), 1200); }
      if (a === 'title') location.reload();
    });
    this.ta = el.querySelector('textarea');
    document.body.appendChild(el);
    this.load(); this.refresh();
  }
  json() { const o = {}; for (const [k] of ITEMS.filter(i => i.length > 1)) o[k] = +this.F[k].toFixed(3); return JSON.stringify(o); }
  sync() { for (const k in this.inputs) { const v = this.F[k]; this.inputs[k].out.textContent = +v.toFixed(2); } this.ta.value = this.json(); }
  refresh() { for (const k in this.inputs) this.inputs[k].rng.value = this.F[k]; this.sync(); }
  save() { try { localStorage.setItem(KEY, this.json()); } catch (e) { /* storage may be unavailable */ } }
  load() { try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o) for (const k in o) if (k in this.inputs && k !== 'unlimited' && isFinite(o[k])) this.F[k] = o[k]; /* [2026-12-12] ブーストし放題（unlimited）は保存値で戻さない */ } catch (e) { /* ignore */ } }
  show(on) { this.el.classList.toggle('hidden', !on); if (on) this.nav(0); }
  nav(d) {
    const rows = this.keys.map(k => this.inputs[k].row); rows.forEach(r => r.classList.remove('sel'));
    this.sel = (this.sel + d + rows.length) % rows.length; rows[this.sel].classList.add('sel'); rows[this.sel].scrollIntoView({ block: 'nearest' });
  }
  stepValue(d) {
    const k = this.keys[this.sel], r = this.inputs[k].rng;
    const v = Math.min(+r.max, Math.max(+r.min, +r.value + d * +r.step));
    r.value = v; this.F[k] = parseFloat(r.value); this.sync(); this.save();
  }
  get open() { return !this.el.classList.contains('hidden'); }
}
