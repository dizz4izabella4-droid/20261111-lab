import * as THREE from 'three';

// 画質切替（高・中・低・最軽量）[2026-12-09 追加、2026-12-11 最軽量と起動時の負荷選択を追加]
// 低スペック端末でも動くように、描画の重い所を段階で落とす。保存名 roman.quality（'high' | 'mid' | 'low'）。
//  すぐ変わるもの：解像度（ピクセル比）・影・ブルーム（光のにじみ）・アンチエイリアス（MSAA）
//  次に開いたときから変わるもの：地球の焼き込み解像度・機体などのテクスチャの細かさ（起動時に作るため）

// 起動時に決まる項目（変えると次に開いたときから）：earth・tex・stars（星の数の倍率）・debris（デブリの数の倍率）・fx（粒子・流れる線の数の倍率）・aniso（斜めから見た模様の細かさ）・view（構造物を描く距離 m。無し＝全部）
// [2026-12-11] 最軽量（min）：低スペック端末向け。解像度を半分にし、星・デブリ・粒子を減らす。構造物・母艦の当たり判定と航路は変えない
export const LEVELS = {
  //        ピクセル比の上限        影の解像度  ブルーム  MSAA  地球      テクスチャ倍率
  high: { label: '高', labelEn: 'HIGH', noteEn: 'Shadows, bloom and smooth edges. For newer PCs', pr: 1.5, shadow: 2048, bloom: true, msaa: 4, earth: 4096, tex: 1, stars: 1, debris: 1, fx: 1, aniso: 8,
    note: '影・光のにじみ・なめらかな縁。新しめのPC向け' },
  mid:  { label: '中', labelEn: 'MEDIUM', noteEn: 'Standard. Default for phones and laptops', pr: 1,   shadow: 1024, bloom: true, msaa: 0, earth: 4096, tex: 1, stars: 1, debris: 1, fx: 1, aniso: 8,
    note: '標準。スマホやノートPCの既定' },
  low:  { label: '低', labelEn: 'LOW', noteEn: 'No shadows or bloom, lower resolution and texture detail', pr: 0.7, shadow: 0,    bloom: false, msaa: 0, earth: 2048, tex: 0.5, stars: 1, debris: 1, fx: 1, aniso: 4,
    note: '影と光のにじみを切り、解像度と模様を落とす' },
  min:  { label: '最軽量', labelEn: 'LOWEST', noteEn: 'For old devices. Half resolution, smaller images, fewer distant bodies, stars, debris and particles (hit areas unchanged)', pr: 0.5, shadow: 0, bloom: false, msaa: 0, earth: 1024, tex: 0.25, stars: 0.35, debris: 0.4, fx: 0.4, aniso: 1, view: 6000,
    note: '古い端末向け。解像度は半分、画像を小さく、遠くの飾りの天体を減らし、星・デブリ・爆発の粒を減らす（当たり判定はそのまま）' },
};
// [2026-12-13] スマホで落ちる対策（メモリ）。起動時に読む画像は全部で約570MB（描画用のメモリ）あり、どの段階でも同じ大きさで読んでいた。
//   texMax：読み込む画像の長い辺の上限(px。0＝そのまま)／skyMax：背景の天の川・星雲（横長3枚）／discMax：遠くの天体の円盤画像
//   discSkip：読み込まない遠景の飾り（名前の先頭）／voiceMB：声の音の作り置きの上限(MB。0＝無制限)／voicePreload：機体AIの声の部品を先読みするか
//   スマホ（指で触る端末）は ?full が無ければ、どの段階でも PHONE_CAP を上限にする
export const MEM = {
  high: { texMax: 0, skyMax: 0, discMax: 0, discSkip: [], voiceMB: 0, voicePreload: true },
  mid:  { texMax: 0, skyMax: 0, discMax: 0, discSkip: [], voiceMB: 0, voicePreload: true },
  low:  { texMax: 1024, skyMax: 2048, discMax: 512, discSkip: [], voiceMB: 64, voicePreload: false },
  min:  { texMax: 512, skyMax: 1024, discMax: 256, discSkip: ['sb_', 'st_', 'disc2_'], voiceMB: 24, voicePreload: false },
};
const PHONE_CAP = { texMax: 1024, skyMax: 2048, discMax: 512, discSkip: [], voiceMB: 48, voicePreload: false };
// [2026-12-14] スマホの判定。(pointer: coarse) だけだと、ペン付きの Galaxy など一部の Android は「細かい指し方」と答えて外れる。
//   any-pointer（どれか1つでも指）と、タッチ点の数＋端末名（Android・iPhone・iPad・Mobile）でも拾う。Windows のタッチ付きノートPCは拾わない
function detectPhone() {
  if (typeof matchMedia === 'undefined') return false;
  if (matchMedia('(pointer: coarse)').matches || matchMedia('(any-pointer: coarse)').matches) return true;
  const nav = typeof navigator !== 'undefined' ? navigator : {};
  const tp = nav.maxTouchPoints || 0, ua = nav.userAgent || '';
  if (tp > 0 && /Android|iPhone|iPad|iPod|Mobile|Silk|Kindle/i.test(ua)) return true;
  if (tp > 1 && /Macintosh/.test(ua)) return true;   // iPadOS はデスクトップの名前を名乗る
  return false;
}
export const IS_PHONE = detectPhone();
const FULL = typeof location !== 'undefined' && new URLSearchParams(location.search).has('full');
/** その段階で使うメモリの設定（スマホは上限を重ねる。?full なら段階どおり） */
export function memFor(level) {
  const m = { ...MEM[level] };
  if (!IS_PHONE || FULL) return m;
  const lo = (a, b) => (a && b ? Math.min(a, b) : a || b);
  return { texMax: lo(m.texMax, PHONE_CAP.texMax), skyMax: lo(m.skyMax, PHONE_CAP.skyMax), discMax: lo(m.discMax, PHONE_CAP.discMax),
    discSkip: [...new Set([...m.discSkip, ...PHONE_CAP.discSkip])], voiceMB: lo(m.voiceMB, PHONE_CAP.voiceMB), voicePreload: m.voicePreload && PHONE_CAP.voicePreload };
}
// [2026-12-13] 見やすさの補い（明るさ・輪郭・敵の目印・太いHUD）を入れる段階。画像を小さくした段階だけ
export const LOWVIS = { low: true, min: true };
const SKY = /tex_(milkyway|nebula_)/, DISC = /\/(disc2?_|neb_|sb_|st_|tex_planet_|tex_comet)/;
/** 画像を長い辺 max(px) 以下に縮める（canvas に描き直す）。縮めたら新しい画像、そのままなら null */
export function shrinkImage(img, max) {
  const w = img && (img.naturalWidth || img.width), h = img && (img.naturalHeight || img.height);
  if (!max || !w || !h || Math.max(w, h) <= max) return null;
  const k = max / Math.max(w, h), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c;
}
/**
 * [2026-12-13] 起動の最初に一度だけ呼ぶ。THREE.TextureLoader で読む画像を、描画に渡す前に上限の大きさへ縮める（元の大きな画像は捨てられる）。
 * 読み込みはあちこちのファイルにあるので、読み込み口をまとめて包む。上限が無い段階では何もしない
 */
export function installTextureCap(mem) {
  if (!mem.texMax && !mem.skyMax && !mem.discMax) return;
  const orig = THREE.TextureLoader.prototype.load;
  THREE.TextureLoader.prototype.load = function (url, onLoad, onProgress, onError) {
    const max = SKY.test(url) ? mem.skyMax : DISC.test(url) ? mem.discMax : mem.texMax;
    return orig.call(this, url, (tx) => {
      const c = shrinkImage(tx.image, max); if (c) { tx.image = c; tx.needsUpdate = true; }
      if (onLoad) onLoad(tx);
    }, onProgress, onError);
  };
}
const ORDER = ['high', 'mid', 'low', 'min'];
const BOOT_KEYS = ['earth', 'tex', 'stars', 'debris', 'fx', 'aniso', 'view'];
const KEY = 'roman.quality';

/** 起動時に一度だけ呼ぶ：保存値（無ければ スマホ=中／PC=高）。?q=low などで一時的に上書きできる */
export function loadQuality() {
  const q = new URLSearchParams(location.search).get('q');
  if (q && LEVELS[q]) return q;
  return savedQuality() || defaultQuality();
}
function savedQuality() { try { const v = localStorage.getItem(KEY); if (LEVELS[v]) return v; } catch (e) { /* */ } return null; }
function defaultQuality() { return IS_PHONE ? 'mid' : 'high'; }

/**
 * [2026-12-11] 起動の一番最初に出す「負荷（画質）を選ぶ」画面。選ぶまで重い読み込みを始めないので、どの段階も再読み込みなしで効く。
 * 前回の選択（roman.quality）に印を付けて出す：Enter／Ⓐ／タップで決定、↑↓／十字キー／左スティックで移動。
 * URL に ?q=… があれば出さずにそれを使う（テスト用）。
 */
export function chooseQuality(parent = document.body) {
  const q = new URLSearchParams(location.search).get('q');
  if (q && LEVELS[q]) return Promise.resolve(q);
  const prev = savedQuality();
  let cur = ORDER.indexOf(prev || defaultQuality());
  const root = document.createElement('div'); root.id = 'qsel';
  root.innerHTML = '<div class="qbox"><div class="qh">Choose graphics quality</div>'
    + '<div class="qs">If it feels heavy, pick one lower. You can change it later on the title screen, the pause screen or with the P key</div>'
    + ORDER.map((l, i) => `<button type="button" data-i="${i}"><b>${LEVELS[l].labelEn}</b><span>${LEVELS[l].noteEn}</span>${l === prev ? '<em>LAST</em>' : ''}</button>`).join('')
    + '<div class="qk">↑↓ / D-pad to choose, Enter / Ⓐ / tap to start</div></div>';
  parent.appendChild(root);
  const btns = [...root.querySelectorAll('button')];
  const mark = () => btns.forEach((b, i) => b.classList.toggle('sel', i === cur));
  mark();
  return new Promise((resolve) => {
    let done = false, raf = 0, padPrev = {}, padReady = false;
    const finish = (i) => {
      if (done) return; done = true; cur = i; mark();
      const level = ORDER[i];
      try { localStorage.setItem(KEY, level); } catch (e) { /* */ }
      removeEventListener('keydown', onKey, true); cancelAnimationFrame(raf);
      setTimeout(() => { root.remove(); resolve(level); }, 120);
    };
    const move = (d) => { cur = (cur + d + ORDER.length) % ORDER.length; mark(); };
    const onKey = (e) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); move(-1); }
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); move(1); }
      else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); finish(cur); }
    };
    addEventListener('keydown', onKey, true);
    btns.forEach((b, i) => b.addEventListener('click', (e) => { e.stopPropagation(); finish(i); }));
    // パッド：最初に全部のボタンが離れているのを見てから受け付ける（前の画面の押しっぱなしで決まらないように）
    const poll = () => {
      raf = requestAnimationFrame(poll);
      const gp = navigator.getGamepads ? Array.from(navigator.getGamepads()).find(p => p && p.connected) : null;
      if (!gp) return;
      const bt = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
      const ly = gp.axes[1] || 0;
      const now = { a: bt(0), up: bt(12) || ly < -0.6, down: bt(13) || ly > 0.6 };
      if (!padReady) { if (!now.a && !now.up && !now.down) padReady = true; padPrev = now; return; }
      if (now.up && !padPrev.up) move(-1);
      if (now.down && !padPrev.down) move(1);
      if (now.a && !padPrev.a) finish(cur);
      padPrev = now;
    };
    raf = requestAnimationFrame(poll);
  });
}

// [2026-12-13] 本人「再度、スマホ仕様が重くないか確認。イカロスステージ含め、負荷軽減してちょうだい」。スマホだけ（PC は変えない。?full で今までどおり）：
//  ・影の解像度の上限 512（自機の操縦席から見える影は僚機・母艦くらいで、違いはほぼ見えない）
//  ・描画の解像度を重さに合わせて自動で上下（原本イカロスと同じ考え方：重いと最大で半分まで下げ、軽くなれば戻す。形や色は変わらず、細かさだけ）
export const PHONE_TUNE = IS_PHONE && !FULL;
const PHONE_SHADOW = 512;
export class Quality {
  /** ctx: { renderer, composer, bloom, sun, resize } */
  constructor(level, ctx) {
    this.ctx = ctx; this.level = level; this.boot = LEVELS[level]; this.listeners = [];
    this.dyn = 1; this._ema = 16; this._slow = 0; this._fast = 0;   // 自動の解像度（スマホ）
  }
  get cfg() {
    const c = LEVELS[this.level];
    return PHONE_TUNE && c.shadow > PHONE_SHADOW ? { ...c, shadow: PHONE_SHADOW } : c;
  }
  /** 今の解像度（ピクセル比）：段階の上限 × 自動の倍率 */
  pixelRatio() { return Math.min(devicePixelRatio, this.cfg.pr) * this.dyn; }
  /**
   * [2026-12-13] スマホ：毎フレーム呼ぶ。原本イカロス（06-view／80-game）と同じ式：
   * 1フレームの平均が 24ms（約42fps）より重い状態が 1.4 秒続いたら解像度を 0.86 倍（下限 0.5 倍）、18ms より軽い状態が 5 秒続いたら 1.08 倍（上限 1 倍）。原本は 15.5ms だが、スマホは 60fps（16.7ms）が上限なので一度下げると戻らないため 18ms に
   */
  adapt(raw) {
    if (!PHONE_TUNE || !(raw > 0 && raw < 0.25)) return;
    this._ema += (raw * 1000 - this._ema) * 0.08;
    if (this._ema > 24) { this._slow += raw; this._fast = 0; if (this._slow > 1.4 && this.dyn > 0.5) { this.dyn = Math.max(0.5, this.dyn * 0.86); this._slow = 0; this._res(); } }
    else if (this._ema < 18) { this._fast += raw; this._slow = 0; if (this._fast > 5 && this.dyn < 1) { this.dyn = Math.min(1, this.dyn * 1.08); this._fast = 0; this._res(); } }
    else { this._slow = 0; this._fast = 0; }
  }
  _res() { this.ctx.renderer.setPixelRatio(this.pixelRatio()); this.ctx.resize(); }
  label(l = this.level) { return LEVELS[l].label; }
  /** 今の段階を描画に当てはめる */
  apply() {
    const c = this.cfg, { renderer, composer, bloom, sun, resize } = this.ctx;
    renderer.setPixelRatio(this.pixelRatio());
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
  /** 高→中→低→最軽量→高… */
  cycle() { this.set(ORDER[(ORDER.indexOf(this.level) + 1) % ORDER.length]); return this.level; }
  /** 地球・テクスチャのように起動時に決まるものが、今の段階と違うか */
  needsReload() { const a = this.boot, b = this.cfg; return BOOT_KEYS.some(k => a[k] !== b[k]); }
  onChange(f) { this.listeners.push(f); }
}

/** 画質のボタン列（高・中・低）を作る。el に入れる */
export function qualityButtons(el, quality, en = false) {   // en：タイトル画面は英語（2026-12-14 ノラ）
  el.innerHTML = (en ? '<span>Quality:</span>' : '<span>画質：</span>') + ORDER.map(l => `<button type="button" data-q="${l}">${en ? LEVELS[l].labelEn : LEVELS[l].label}</button>`).join('') + '<em></em>';
  const em = el.querySelector('em');
  el.addEventListener('click', (e) => e.stopPropagation());   // 一時停止画面：触っても再開しない
  const sync = () => {
    el.querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.q === quality.level));
    em.textContent = quality.needsReload() ? (en ? '(Earth, texture detail and star/debris counts change next time you open the game)' : '（地球・模様の細かさ・星やデブリの数は、次に開いたときから）') : '';
  };
  el.querySelectorAll('button').forEach(b => b.addEventListener('click', (e) => { e.stopPropagation(); quality.set(b.dataset.q); }));
  quality.onChange(sync); sync();
}
