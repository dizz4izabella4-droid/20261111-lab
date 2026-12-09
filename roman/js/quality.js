// 画質切替（高・中・低）[2026-12-09 追加]
// 低スペック端末でも動くように、描画の重い所を段階で落とす。保存名 roman.quality（'high' | 'mid' | 'low'）。
//  すぐ変わるもの：解像度（ピクセル比）・影・ブルーム（光のにじみ）・アンチエイリアス（MSAA）
//  次に開いたときから変わるもの：地球の焼き込み解像度・機体などのテクスチャの細かさ（起動時に作るため）

export const LEVELS = {
  //        ピクセル比の上限        影の解像度  ブルーム  MSAA  地球      テクスチャ倍率
  high: { label: '高', pr: 1.5, shadow: 2048, bloom: true, msaa: 4, earth: 4096, tex: 1 },
  mid:  { label: '中', pr: 1,   shadow: 1024, bloom: true, msaa: 0, earth: 4096, tex: 1 },
  low:  { label: '低', pr: 0.7, shadow: 0,    bloom: false, msaa: 0, earth: 2048, tex: 0.5 },
};
const ORDER = ['high', 'mid', 'low'];
const KEY = 'roman.quality';

/** 起動時に一度だけ呼ぶ：保存値（無ければ スマホ=中／PC=高）。?q=low などで一時的に上書きできる */
export function loadQuality() {
  const q = new URLSearchParams(location.search).get('q');
  if (q && LEVELS[q]) return q;
  try { const v = localStorage.getItem(KEY); if (LEVELS[v]) return v; } catch (e) { /* */ }
  return matchMedia('(pointer: coarse)').matches ? 'mid' : 'high';
}

export class Quality {
  /** ctx: { renderer, composer, bloom, sun, resize } */
  constructor(level, ctx) {
    this.ctx = ctx; this.level = level; this.boot = LEVELS[level]; this.listeners = [];
  }
  get cfg() { return LEVELS[this.level]; }
  label(l = this.level) { return LEVELS[l].label; }
  /** 今の段階を描画に当てはめる */
  apply() {
    const c = this.cfg, { renderer, composer, bloom, sun, resize } = this.ctx;
    renderer.setPixelRatio(Math.min(devicePixelRatio, c.pr));
    // 影：0なら止める（ライトの影の数が変わると three が材質を自動で作り直す）
    if (c.shadow) {
      if (sun.shadow.mapSize.x !== c.shadow) {
        sun.shadow.mapSize.set(c.shadow, c.shadow);
        if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      }
      sun.castShadow = true;
    } else sun.castShadow = false;
    bloom.enabled = c.bloom;
    // MSAA：合成用の描画先のサンプル数を変えて作り直す
    for (const rt of [composer.renderTarget1, composer.renderTarget2]) {
      if (rt && rt.samples !== c.msaa) { rt.samples = c.msaa; rt.dispose(); }
    }
    resize();
    for (const f of this.listeners) f(this.level);
  }
  set(level) {
    if (!LEVELS[level]) return;
    this.level = level;
    try { localStorage.setItem(KEY, level); } catch (e) { /* */ }
    this.apply();
  }
  /** 高→中→低→高… */
  cycle() { this.set(ORDER[(ORDER.indexOf(this.level) + 1) % ORDER.length]); return this.level; }
  /** 地球・テクスチャのように起動時に決まるものが、今の段階と違うか */
  needsReload() { const a = this.boot, b = this.cfg; return a.earth !== b.earth || a.tex !== b.tex; }
  onChange(f) { this.listeners.push(f); }
}

/** 画質のボタン列（高・中・低）を作る。el に入れる */
export function qualityButtons(el, quality) {
  el.innerHTML = '<span>画質：</span>' + ORDER.map(l => `<button type="button" data-q="${l}">${LEVELS[l].label}</button>`).join('') + '<em></em>';
  const em = el.querySelector('em');
  el.addEventListener('click', (e) => e.stopPropagation());   // 一時停止画面：触っても再開しない
  const sync = () => {
    el.querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.q === quality.level));
    em.textContent = quality.needsReload() ? '（地球・機体の模様の細かさは、次に開いたときから）' : '';
  };
  el.querySelectorAll('button').forEach(b => b.addEventListener('click', (e) => { e.stopPropagation(); quality.set(b.dataset.q); }));
  quality.onChange(sync); sync();
}
