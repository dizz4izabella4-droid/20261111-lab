// BGM: 場面名 → 曲 の対応表で切り替える。いまは全場面が同じ1曲。曲が増えたらここに足すだけ。
// 曲は2本の <audio> を交互に使ってクロスフェード・ループ（iOSでも音量が効くよう WebAudio の Gain 経由）。
export const TRACKS = {
  distant_sun: { src: 'audio/bgm_distant_sun.mp3', gain: 0.75, title: 'Beneath A Distant Sun', credit: 'Gemini生成' },
  // [2026-12-09] 歌入り2曲（届いた mp4 から音声だけを mp3 128kbps に）
  calling: { src: 'audio/bgm_calling_your_silent_name.mp3', gain: 0.7, title: 'Calling Your Silent Name', credit: '利用者提供' },
  gravity: { src: 'audio/bgm_gravity_fades.mp3', gain: 0.7, title: 'Gravity Fades', credit: '利用者提供' },
  // [2026-12-13] 場面の曲（利用者提供、Gemini 生成。192kbps を 128kbps に）。届いた順に足す
  grace: { src: 'audio/bgm_gravity_and_grace.mp3', gain: 0.7, title: 'Gravity And Grace', credit: '利用者提供', scene: true },
  steel: { src: 'audio/bgm_steel_before_the_launch.mp3', gain: 0.7, title: 'Steel Before The Launch', credit: '利用者提供', scene: true },
  // [2026-12-15] 残りの場面の曲（利用者提供。Googleドライブの ORBITAL BGM から 128kbps に）。鏡の中の瞳は日本語の歌が入っているので使わない（本人の指示）
  grid: { src: 'audio/bgm_tear_down_the_grid.mp3', gain: 0.7, title: 'Tear Down the Grid', credit: '利用者提供', scene: true },
  hjarta: { src: 'audio/bgm_hjarta_av_stal.mp3', gain: 0.7, title: 'Hjärta av stål', credit: '利用者提供', scene: true },
};
// [2026-12-13] 場面の曲：ここに書いた場面では必ずその曲。書いていない場面（発艦後の飛行・練習場など）は、これまでどおり飛行用の曲を順番に流す
//   title：タイトル画面／launch：出撃準備（甲板・格納庫、初回任務のブリーフィング）。曲が届いたら facility・combat・boss・strong などを足す
export const SCENE_TRACK = { title: 'grace', launch: 'steel', combat: 'grid', canyon: 'hjarta', entry: 'distant_sun' };   // [2026-12-16] entry：EMBER LINE の大気圏突入（本人「別のBGM流す」）。そのまま街の上空へ続く   // [2026-12-15] combat：敵の編隊の発艦・初回任務の砲台戦／canyon：WHITE VEIN（氷の峡谷）
// [2026-12-10] 曲順：true なら、最初の曲だけ全曲からランダムに選び、あとは登録順に次の曲へ（最後の次は最初）。場面が変わっても曲は切り替えない。false なら従来どおり場面ごとの曲。
export const PLAYLIST = true;   // [2026-12-13] 飛行用の曲（scene の付いていない曲）だけに効く
const XF = 4;          // ループ／切替のクロスフェード秒
const DUCK = 0.55;     // 無線の声が鳴っている間の音量倍率。[2026-12-11 試遊] 0.3 は下がりすぎ、と本人。字幕だけの行では下げない（main.js が radio.speaking() を渡す）

export class Bgm {
  constructor(audio) {
    this.audio = audio; this.scene = null; this.track = null; this.slots = [];
    this.order = Object.keys(TRACKS).filter(k => !TRACKS[k].scene); this.idx = -1;   // 飛行用の曲の順番
    this.vol = 0.7; this.on = true; this.duck = 1; this.started = false;
    this.cineK = 1; // [CINE G21]
    this._fadeMult = 1; this._fadeTarget = 1; this._fadeRate = 0; this._held = false; // [EMBER G3]
    try { const v = parseFloat(localStorage.getItem('roman.bgmVol')); if (!isNaN(v)) this.vol = Math.min(1, Math.max(0, v)); this.on = localStorage.getItem('roman.bgmOn') !== '0'; } catch (e) {}
  }
  save() { try { localStorage.setItem('roman.bgmVol', String(this.vol)); localStorage.setItem('roman.bgmOn', this.on ? '1' : '0'); } catch (e) {} }
  _slot(i) {
    if (this.slots[i]) return this.slots[i];
    const ctx = this.audio.ctx; const el = new Audio(); el.preload = 'auto'; el.loop = false; el.crossOrigin = 'anonymous';
    const g = ctx.createGain(); g.gain.value = 0;
    try { ctx.createMediaElementSource(el).connect(g); g.connect(ctx.destination); } catch (e) { return null; }
    return (this.slots[i] = { el, g, fade: 0, target: 0, key: null });
  }
  /** 場面を切り替える（audio.init() 後に呼ぶ） */
  set(scene) {
    if (!this.audio.ctx) return;
    if (this._held) return; // [EMBER G3]
    this.scene = scene;
    const fixed = SCENE_TRACK[scene];
    if (!fixed && PLAYLIST) {   // 飛行用：流れていればそのまま続ける。場面の曲が流れていたら、飛行用の曲に替える
      if (this.started && this.track && !TRACKS[this.track].scene) return;
      this.idx = Math.floor(Math.random() * this.order.length);
      this.started = true; this.track = this.order[this.idx]; this._play(this.track); return;
    }
    const key = fixed || this.order[0];
    if (this.started && key === this.track) return;
    this.started = true; this.track = key; this._play(key);
  }
  _play(key) {
    if (this._held) return; // [EMBER G3]
    for (const s of this.slots) if (s && s.target > 0) s.target = 0;     // 今の曲を消していく
    const idx = this.slots.findIndex(s => s && s.target === 0 && s.fade <= 0.01);
    const i = idx >= 0 ? idx : (this.slots.length < 2 ? this.slots.length : 0);
    const s = this._slot(i); if (!s) return;
    const t = TRACKS[key]; s.key = key; s.el.src = t.src; s.el.currentTime = 0; s.target = 1;
    const p = s.el.play(); if (p && p.catch) p.catch(() => { this.started = false; });
  }
  /** [2026-12-11 試遊] 出撃に入ったら曲をいったん消す（タイトルの曲を止める）。発艦したら main.js が set() で次の曲を始める */
  stop() { for (const s of this.slots) if (s) s.target = 0; this.started = false; }
  setVolume(v) { this.vol = Math.min(1, Math.max(0, v)); this.save(); }
  toggle(on) { this.on = on === undefined ? !this.on : on; this.save(); }
  fadeTo(level, sec = 0) { // [EMBER G3]
    const lv = Math.min(1, Math.max(0, level)); // [EMBER G3]
    this._fadeTarget = lv; // [EMBER G3]
    if (!sec || sec <= 0) { this._fadeMult = lv; this._fadeRate = 0; } // [EMBER G3]
    else this._fadeRate = Math.abs(lv - this._fadeMult) / sec; // [EMBER G3]
  } // [EMBER G3]
  hold(on) { this._held = !!on; } // [EMBER G3]
  update(dt, ducking) {
    if (!this.audio.ctx) return;
    this.duck += ((ducking ? DUCK : 1) - this.duck) * Math.min(1, dt * (ducking ? 3 : 1.2));
    this.sil = (this.sil || 0) + Math.max(-dt / 2, Math.min(dt / 2, (this.silent ? 1 : 0) - (this.sil || 0)));   // [2026-12-11] 初回任務の帰り道は無音（2秒で消す）。本人のON/OFF設定は触らない
    if (this._fadeMult !== this._fadeTarget) { // [EMBER G3]
      const step = this._fadeRate > 0 ? this._fadeRate * dt : 1; // [EMBER G3]
      this._fadeMult += Math.max(-step, Math.min(step, this._fadeTarget - this._fadeMult)); // [EMBER G3]
    } // [EMBER G3]
    const master = (this.on ? this.vol * this.vol : 0) * (1 - this.sil) * this._fadeMult; // [EMBER G3]
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i]; if (!s) continue;
      const rate = dt / XF;
      s.fade += Math.max(-rate, Math.min(rate, s.target - s.fade));
      const t = TRACKS[s.key] || { gain: 1 };
      s.g.gain.setTargetAtTime(s.fade * master * this.duck * this.cineK * t.gain, this.audio.ctx.currentTime, 0.08); // [CINE G21]
      // ループ: 終わり際に、もう一方の枠で同じ曲を頭から重ねる
      if (!this._held && s.target > 0 && s.el.duration && s.el.currentTime > s.el.duration - XF) { // [EMBER G3]
        const other = this.slots[1 - i];
        if (!other || other.target === 0) { const o = this._slot(1 - i); if (o) { let nk = s.key; if (PLAYLIST && !TRACKS[s.key].scene) { this.idx = (this.order.indexOf(s.key) + 1) % this.order.length; nk = this.order[this.idx]; this.track = nk; } o.key = nk; o.el.src = TRACKS[nk].src; o.el.currentTime = 0; o.target = 1; o.fade = 0; o.el.play().catch(() => {}); s.target = 0; } }
      }
      if (s.target === 0 && s.fade <= 0.001 && !s.el.paused) s.el.pause();
    }
  }
}
