// Synthesized sound: engine, boost, whooshes, impacts, explosions, radio squelch.
// [2026-12-12] 効果音ライブラリ（sfx/・CC0とCC-BY、作者表記は sfx/CREDITS.md）の音を優先して鳴らす。
// 読み込み前や読めなかったときは、これまでの合成音で鳴らす。差し替えは SFX_FILES の名前を変えるだけ
export const SFX_FILES = ['laser_charge_01', 'laser_fire_01', 'laser_fire_02', 'laser_beam_loop_03', 'laser_cancel_02', 'lockon_02',
  'missile_launch_03', 'missile_fly_03', 'needle_shot_01', 'homing_shot_01', 'homing_hit_01', 'blade_swing_01', 'blade_hit_03',
  'enemy_flyby_01', 'player_hit_01', 'explosion_near_04', 'explosion_near_01', 'explosion_far_03',
  'boost_loop_03', 'quick_boost_02', 'transform_01', 'alarm_warning_04', 'proximity_alert_01',
  'ui_warning_01', 'ui_lock_01', 'metal_clank_01', 'rcs_hiss_01', 'rcs_loop_01',
  'ui_error_01', 'ui_success_01', 'switch_click_01', 'door_slide_01', 'machine_cogs_01'];   // [2026-12-16] 無料素材ライブラリから（使えない時・成功・武装の切替・LONG LINE の扉・カタパルトの駆動音）   // [2026-12-15] 利用者がGoogleドライブに集めた素材から（狙われ始め・ロック完了・着艦と変形の金属音）
// [2026-12-13] 機体AIミオの声のファイル（AIディレクター ai_voice/・会話の中のAI audio/AI/・ミッションの *_mio.mp3）
const MIO_URL = /(^|\/)ai_voice\/|\/audio\/AI\/|_mio\.mp3$/;
// ロボット声の効き具合。ringMix を上げるほど機械っぽく、dry を下げるほど元の声が薄くなる
export const ROBOT = { hp: 260, lp: 5200, peakHz: 1800, peakDb: 4, combMs: 7, combFb: 0.45, combMix: 0.55, ringHz: 55, ringMix: 0.55, dry: 0.75, out: 1.05 };
export class AudioSys {
  constructor() { this.ctx = null; this.ready = false; this.world = null; this._sig = null; this._urgNext = null; } // [EMBER G3]

  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = this.ctx = new AC();
    // [2026-12-12] 字幕だけ出て声が聞こえない対策（スマホ）：
    // ・iPhone のマナーモード（消音スイッチ）でも Web Audio を鳴らす（Safari 16.4+ の audioSession。無い端末では何もしない）
    // ・AudioContext が止まったまま（パッドで始めた・通知や着信・別アプリから戻った）だと声が無音になるので、画面に触れる・キーを押す・画面に戻るたびに再開する
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* */ }
    const wake = () => {
      if (ctx.state === 'running') return;
      ctx.resume().catch(() => {});
      try { const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0); } catch (e) { /* */ }   // iOS：触れた瞬間に無音を1つ鳴らすと確実に起きる
    };
    for (const ev of ['pointerdown', 'touchend', 'keydown', 'click']) addEventListener(ev, wake, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
    this.wake = wake;
    this.master = ctx.createGain(); this.master.gain.value = 0.85;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(ctx.destination);
    this.world = ctx.createGain(); this.world.gain.value = 1; this.world.connect(this.master); // [EMBER G3]
    // noise buffer
    const len = ctx.sampleRate * 2; const b = ctx.createBuffer(1, len, ctx.sampleRate); const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = b;
    // brown-ish noise for rumble
    const b2 = ctx.createBuffer(1, len, ctx.sampleRate); const d2 = b2.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d2[i] = last * 3.5; }
    this.brown = b2;

    const loop = (buf) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; };
    // --- engine core
    this.engBus = ctx.createGain(); this.engBus.gain.value = 0; this.engBus.connect(this.world); // [EMBER G3]
    this.o1 = ctx.createOscillator(); this.o1.type = 'sawtooth'; this.o1.frequency.value = 44;
    this.o2 = ctx.createOscillator(); this.o2.type = 'sawtooth'; this.o2.frequency.value = 88.6;
    this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 220; this.lp.Q.value = 4;
    const og = ctx.createGain(); og.gain.value = 0.11;
    this.o1.connect(this.lp); this.o2.connect(this.lp); this.lp.connect(og); og.connect(this.engBus);
    this.o1.start(); this.o2.start();
    // turbine whine
    this.wh = ctx.createOscillator(); this.wh.type = 'triangle'; this.wh.frequency.value = 700;
    this.whG = ctx.createGain(); this.whG.gain.value = 0.012; this.wh.connect(this.whG); this.whG.connect(this.engBus); this.wh.start();
    // rumble
    const rn = loop(this.brown); this.rbp = ctx.createBiquadFilter(); this.rbp.type = 'lowpass'; this.rbp.frequency.value = 300;
    this.rG = ctx.createGain(); this.rG.gain.value = 0.25; rn.connect(this.rbp); this.rbp.connect(this.rG); this.rG.connect(this.engBus);
    // hiss / air
    const hn = loop(this.noise); this.hbp = ctx.createBiquadFilter(); this.hbp.type = 'bandpass'; this.hbp.frequency.value = 900; this.hbp.Q.value = 0.7;
    this.hG = ctx.createGain(); this.hG.gain.value = 0.02; hn.connect(this.hbp); this.hbp.connect(this.hG); this.hG.connect(this.engBus);
    // boost layer
    const bn = loop(this.noise); this.bbp = ctx.createBiquadFilter(); this.bbp.type = 'bandpass'; this.bbp.frequency.value = 1400; this.bbp.Q.value = 0.9;
    this.bG = ctx.createGain(); this.bG.gain.value = 0; bn.connect(this.bbp); this.bbp.connect(this.bG); this.bG.connect(this.world); // [EMBER G3]
    this.sub = ctx.createOscillator(); this.sub.type = 'sine'; this.sub.frequency.value = 36; this.subG = ctx.createGain(); this.subG.gain.value = 0;
    this.sub.connect(this.subG); this.subG.connect(this.world); this.sub.start(); // [EMBER G3]
    // cockpit hum
    const hum = ctx.createOscillator(); hum.frequency.value = 118; const humG = ctx.createGain(); humG.gain.value = 0.008; hum.connect(humG); humG.connect(this.world); hum.start(); // [EMBER G3]
    // radio static bed
    const sn = loop(this.noise); this.sbp = ctx.createBiquadFilter(); this.sbp.type = 'bandpass'; this.sbp.frequency.value = 2400; this.sbp.Q.value = 1.4;
    this.sG = ctx.createGain(); this.sG.gain.value = 0; sn.connect(this.sbp); this.sbp.connect(this.sG); this.sG.connect(this.world); // [EMBER G3]
    // warning tone
    this.wo = ctx.createOscillator(); this.wo.type = 'square'; this.wo.frequency.value = 880; this.woG = ctx.createGain(); this.woG.gain.value = 0;
    const wlp = ctx.createBiquadFilter(); wlp.frequency.value = 2500; this.wo.connect(wlp); wlp.connect(this.woG); this.woG.connect(this.world); this.wo.start(); // [EMBER G3]
    this.ready = true;
    // 効果音ライブラリを読む（読めたものから使う）
    this.sb = {};
    for (const n of SFX_FILES) this._buf(`sfx/${n}.mp3`).then((b) => { this.sb[n] = b; }).catch(() => {});
  }

  /** 効果音ライブラリの音を1回鳴らす。読めていなければ false（呼び側が合成音で鳴らす） */
  sfx(n, vol = 1, pan = 0, rate = 1) {
    if (!this.ready || !this.sb || !this.sb[n]) return false;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.sb[n]; s.playbackRate.value = rate; g.gain.value = vol;
    if (pan) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); s.connect(g); g.connect(p); p.connect(this.world); } // [EMBER G3]
    else { s.connect(g); g.connect(this.world); } // [EMBER G3]
    s.start(); return s;
  }
  /** 鳴らし続ける音（ブースト・照射中・警告）。v=0で消える。読めていなければ false */
  sfxLoop(n, v, tc = 0.08) {
    if (!this.ready || !this.sb || !this.sb[n]) return false;
    const L = this._loops || (this._loops = {});
    if (!L[n]) {
      if (v <= 0) return true;
      const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.sb[n]; s.loop = true;
      s.loopStart = 0.05; s.loopEnd = this.sb[n].duration - 0.05;   // mp3 の前後のすき間を飛ばす
      g.gain.value = 0; s.connect(g); g.connect(this.world); s.start(); L[n] = g; // [EMBER G3]
    }
    this.set(L[n].gain, v, tc); return true;
  }

  get t() { return this.ctx.currentTime; }
  // [2026-12-09] 声（無線・機体AI・発射シークエンス）は Web Audio で鳴らす。<audio> はスマホ（特に iPhone）で、
  // 画面に触れた直後以外の再生を止められて、黙ってしまうことがあるため。最初の操作で init() 済みの AudioContext を使う。
  // 戻り値は <audio> と同じ使い方（play()・pause()・onplaying・onended・onerror）。AudioContext が無ければ <audio> を返す
  voice(url, vol = 1) {
    if (!this.ctx) { const a = new Audio(url); a.volume = vol; return a; }
    const self = this, ctx = this.ctx;
    const h = { onplaying: null, onended: null, onerror: null, _src: null, _stop: false,
      pause() { this._stop = true; if (this._src) { try { this._src.stop(); } catch (e) { /* */ } this._src = null; } },
      play() {
        if (ctx.state !== 'running') ctx.resume();
        return self._buf(url).then((buf) => {
          if (h._stop) return;
          const s = h._src = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = vol;
          s.buffer = buf; s.connect(g); g.connect(MIO_URL.test(url) ? self.robot() : self.master);   // [2026-12-13] 機体AIミオの声だけロボット声に
          s.onended = () => { if (h._src === s) { h._src = null; if (h.onended) h.onended(); } };
          s.start(); if (h.onplaying) h.onplaying();
        }).catch((e) => { if (h.onerror) h.onerror(e); throw e; });
      } };
    return h;
  }
  /**
   * [2026-12-13] 機体AIミオの声を、僚機（リンと同じ af_bella が土台）と聞き分けられるロボット声にする。再生時に Web Audio でかけるだけで、音声ファイルは変えない。
   * 金属の響き（短い遅延の繰り返し）＋機械のうなり（リングモジュレーション、元の声と混ぜて言葉は聞き取れる強さ）＋無線より少し狭い帯域。
   * 部品は最初の1回だけ作り、ミオの声はすべてここを通る（スマホでも軽い）。効き具合は ROBOT の数字で変える
   */
  robot() {
    if (this._robot) return this._robot;
    const c = this.ctx, R = ROBOT, inp = c.createGain();
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = R.hp;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = R.lp;
    const pk = c.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = R.peakHz; pk.Q.value = 1.2; pk.gain.value = R.peakDb;
    inp.connect(hp); hp.connect(pk); pk.connect(lp);
    // 金属の響き：数ミリ秒の遅延を少し戻す（くし形の響き）
    const dl = c.createDelay(0.05); dl.delayTime.value = R.combMs / 1000; const fb = c.createGain(); fb.gain.value = R.combFb;
    const wet = c.createGain(); wet.gain.value = R.combMix; lp.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet);
    // 機械のうなり：声に一定の周波数をかけ合わせる
    const rm = c.createGain(); rm.gain.value = 0; const osc = c.createOscillator(); osc.type = 'sine'; osc.frequency.value = R.ringHz;
    const depth = c.createGain(); depth.gain.value = R.ringMix; osc.connect(depth); depth.connect(rm.gain); osc.start(); lp.connect(rm);
    const dry = c.createGain(); dry.gain.value = R.dry; lp.connect(dry);
    const out = c.createGain(); out.gain.value = R.out; dry.connect(out); wet.connect(out); rm.connect(out); out.connect(this.master);
    return (this._robot = inp);
  }
  _buf(url) {
    const c = this._bufs || (this._bufs = new Map());
    let p = c.get(url);
    if (p) { if (this.voiceMB) { c.delete(url); c.set(url, p); } return p; }   // 最近使った順に並べ直す
    p = fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); })
      .then(ab => new Promise((res, rej) => this.ctx.decodeAudioData(ab, res, rej)));
    p.catch(() => c.delete(url)); c.set(url, p);
    if (this.voiceMB) p.then((b) => { p.bytes = b.length * b.numberOfChannels * 4; this._trim(); }).catch(() => {});
    return p;
  }
  /** [2026-12-13] 声の音の作り置きが voiceMB を超えたら、古く使ったものから捨てる（効果音 sfx/ は残す）。軽い段階・スマホだけ */
  _trim() {
    const c = this._bufs, lim = this.voiceMB * 1e6; let tot = 0;
    for (const [u, p] of c) if (p.bytes && !u.startsWith('sfx/')) tot += p.bytes;
    for (const [u, p] of c) { if (tot <= lim) break; if (!p.bytes || u.startsWith('sfx/')) continue; c.delete(u); tot -= p.bytes; }
  }
  /** 先に読んでおく（声の部品をつなぐときの間を詰めるため） */
  preload(urls) { if (this.ctx) for (const u of urls) this._buf(u).catch(() => {}); }

  set(p, v, tc = 0.08) { p.setTargetAtTime(v, this.t, tc); }

  engine({ throttle, boost, brake, speed, on }) {
    if (!this.ready) return;
    const th = on ? throttle : 0;
    this.set(this.engBus.gain, on ? 0.9 : 0, 0.3);
    this.set(this.o1.frequency, 38 + th * 26 + (boost ? 14 : 0), 0.2);
    this.set(this.o2.frequency, 77 + th * 52 + (boost ? 30 : 0), 0.2);
    this.set(this.lp.frequency, 160 + th * 520 + (boost ? 600 : 0), 0.15);
    this.set(this.wh.frequency, 520 + th * 900 + (boost ? 700 : 0), 0.3);
    this.set(this.whG.gain, 0.006 + th * 0.012, 0.2);
    this.set(this.rG.gain, 0.18 + th * 0.25 + (boost ? 0.35 : 0), 0.15);
    this.set(this.hG.gain, Math.min(0.05, speed / 9000) + (brake ? 0.05 : 0), 0.15);
    this.set(this.hbp.frequency, brake ? 2200 : 700 + speed * 2, 0.2);
    this.set(this.bG.gain, boost ? 0.16 : 0, boost ? 0.05 : 0.25);
    this.set(this.bbp.frequency, boost ? 1900 : 900, 0.4);
    this.set(this.subG.gain, boost ? 0.22 : 0, 0.1);
    if (this.sfxLoop('boost_loop_03', on && boost ? 0.55 : 0, boost ? 0.06 : 0.3)) this.set(this.bG.gain, boost ? 0.05 : 0, 0.1);   // ライブラリのブースト音を主に
  }

  static(on) { if (this.ready) this.set(this.sG.gain, on ? 0.012 : 0, 0.05); }
  warning(on) { if (!this.ready) return; if (this.sfxLoop('alarm_warning_04', on ? 0.32 : 0, 0.05)) return; const s = Math.floor(this.t * 6) % 2; this.set(this.woG.gain, on ? 0.025 : 0, 0.01); this.wo.frequency.setValueAtTime(s ? 880 : 660, this.t); }

  _src(buf = this.noise) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.start(this.t, Math.random()); return s; }
  _env(g, a, peak, d) { g.gain.setValueAtTime(0.0001, this.t); g.gain.exponentialRampToValueAtTime(peak, this.t + a); g.gain.exponentialRampToValueAtTime(0.0001, this.t + a + d); }

  /** [2026-12-12 試遊] クイックブーストの音（「うるさい」の声で差し替え）。金属的な点火音をやめ、ガスを短く噴く「ボシュッ」＋低い押し出し。pan=左右 */
  qbJet(pan = 0) {
    if (!this.ready) return;
    const c = this.ctx, t = this.t, p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(this.world); // [EMBER G3]
    const s = this._src(); const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 260;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7; bp.frequency.setValueAtTime(1700, t); bp.frequency.exponentialRampToValueAtTime(650, t + 0.28);
    const g = c.createGain(); this._env(g, 0.008, 0.3, 0.26); s.connect(hp); hp.connect(bp); bp.connect(g); g.connect(p); s.stop(t + 0.4);
    const s2 = this._src(this.brown); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180;
    const g2 = c.createGain(); this._env(g2, 0.01, 0.5, 0.2); s2.connect(lp); lp.connect(g2); g2.connect(p); s2.stop(t + 0.35);
  }
  /**
   * [2026-12-12 試遊] スラスターの噴射音（鳴らし続ける）。dash=左右スラスター（-1..1、全開ほど強い）、roll=ロールの噴射（0..1）。毎フレーム呼ぶ。0 で消える
   * 噴き始めに「プシュッ」（rcs）を足す。横移動は、噴いている側（進む向きの反対）に寄せて鳴らす
   */
  thruster(dash = 0, roll = 0, main = 0) {
    if (!this.ready) return;
    const c = this.ctx;
    if (!this.thr) {
      const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.start();
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.6; bp.frequency.value = 900;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
      const g = c.createGain(); g.gain.value = 0; const p = c.createStereoPanner();
      s.connect(bp); bp.connect(lp); lp.connect(g); g.connect(p); p.connect(this.world); // [EMBER G3]
      const s2 = c.createBufferSource(); s2.buffer = this.brown; s2.loop = true; s2.start();
      const lp2 = c.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 220; const g2 = c.createGain(); g2.gain.value = 0;
      s2.connect(lp2); lp2.connect(g2); g2.connect(p);
      this.thr = { bp, g, g2, p, last: 0 };
    }
    // [2026-12-13] main＝A の上へのメインスラスター（0..1）。thrPulse（クイックブースト・ジャンプ）は同じ噴射音を短く強く
    let pk = 0; if (this.thrP) { const u = (this.t - this.thrP.t0) / 0.45; if (u >= 1) this.thrP = null; else pk = this.thrP.k * (1 - u); }
    const T = this.thr, ad = Math.abs(dash), lo = Math.max(ad, main * 0.8, pk), lv = Math.max(ad, roll * 0.75, main * 0.85, pk);
    const pan = pk > ad && pk > roll ? this.thrP.pan : ad > roll ? -Math.sign(dash) * 0.45 : 0;
    // [2026-12-15] 噴き始めの録音は 0.3秒に1回まで（スティックのゆらぎで連発しない）
    if (lv > 0.15 && T.last <= 0.15 && this.t - (T.rcsT || -9) > 0.3 && ((T.rcsT = this.t), true)) this.rcs(1, pk > ad ? pan : ad > roll ? -Math.sign(dash) * 0.6 : 0);
    T.last = lv;
    // [2026-12-15] 噴き続ける音は素材のガス噴射音（JC Sounds、ドライブの効果音ライブラリ rcs_thrust_02 の続く部分をつなぎ目なく輪にした）。読めるまでは合成のシュー
    if (!T.ls && this.sb && this.sb.rcs_loop_01) {
      const b = this.sb.rcs_loop_01, ls = c.createBufferSource(), lg = c.createGain(); ls.buffer = b; ls.loop = true;
      ls.loopStart = 0.05; ls.loopEnd = b.duration - 0.05;   // mp3 の前後のすき間を飛ばす
      lg.gain.value = 0; ls.connect(lg); lg.connect(T.p); ls.start(); T.ls = ls; T.lg = lg; this.set(T.g.gain, 0, 0.05);
    }
    if (T.ls) { this.set(T.lg.gain, lv * 0.6, lv > 0 ? 0.04 : 0.12); this.set(T.ls.playbackRate, 0.85 + 0.3 * lv, 0.08); }
    else this.set(T.g.gain, lv * 0.2, lv > 0 ? 0.04 : 0.12);
    this.set(T.g2.gain, lo * lo * 0.35, lo > 0 ? 0.05 : 0.15);
    this.set(T.bp.frequency, 700 + lv * 1300, 0.08);
    this.set(T.p.pan, pan, 0.1);
  }

  /** [2026-12-13] クイックブースト・壁蹴り・ジャンプの音：スラスターの噴射音（thruster）を短く強く鳴らす。pan＝左右、k＝強さ */
  thrPulse(pan = 0, k = 1) { if (this.ready) this.thrP = { t0: this.t, k: Math.min(1, k), pan: Math.max(-1, Math.min(1, pan)) }; }

  /** 姿勢制御スラスター（RCS）の「プシュッ」。k=0〜1 の強さ、pan=左右 [Claude追記 2026-12-09] */
  // [2026-12-15] 本人「スラスターの音がクリクリ連続で聞こえて気持ち悪い」：向きを変えるたびの細かい「プシュッ」（main.js、0.05〜0.11秒おき）まで
  //   録音素材を頭から鳴らし直していたのが原因。細かい方（soft=true）は以前の合成の小さな音に戻し、録音は噴き始めの1回（thruster）だけにする。録音の頭も 12ms で立ち上げてプツッを消す
  rcs(k = 0.5, pan = 0, soft = false) {
    if (!this.ready) return;
    const b = !soft && this.sb && this.sb.rcs_hiss_01;
    if (b) {   // [2026-12-15] 素材のガス噴射音（JC Sounds、ドライブの効果音ライブラリ rcs_thrust_01 の頭 0.6秒）。弱いほど小さく短く切り、毎回少し高さを変える
      const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner();
      s.buffer = b; s.playbackRate.value = 0.92 + Math.random() * 0.22;
      const len = 0.12 + 0.4 * k, v = 0.1 + 0.3 * k;
      g.gain.setValueAtTime(0, this.t); g.gain.linearRampToValueAtTime(v, this.t + 0.012); g.gain.setTargetAtTime(0, this.t + len * 0.5, len * 0.25);
      p.pan.value = Math.max(-1, Math.min(1, pan));
      s.connect(g); g.connect(p); p.connect(this.world); s.start(); s.stop(this.t + len + 0.3);
      return;
    }
    const s = this._src(); const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9; bp.frequency.setValueAtTime(2600 + 1800 * Math.random(), this.t);
    bp.frequency.exponentialRampToValueAtTime(1400, this.t + 0.12);
    const g = this.ctx.createGain(); this._env(g, 0.004, 0.012 + 0.05 * k, 0.05 + 0.09 * k);
    const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
    s.connect(hp); hp.connect(bp); bp.connect(g); g.connect(p); p.connect(this.world); s.stop(this.t + 0.25); // [EMBER G3]
  }

  whoosh(pan = 0, strength = 1) {
    if (!this.ready) return;
    const s = this._src(); const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.6;
    f.frequency.setValueAtTime(3200, this.t); f.frequency.exponentialRampToValueAtTime(260, this.t + 0.6);
    const g = this.ctx.createGain(); this._env(g, 0.06, 0.55 * strength, 0.6);
    const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
    s.connect(f); f.connect(g); g.connect(p); p.connect(this.world); s.stop(this.t + 0.8); // [EMBER G3]
  }

  impact(strength = 1) {
    if (!this.ready) return;
    if (this.sfx('player_hit_01', Math.min(1.2, 0.35 + 0.6 * strength), 0, 0.85 + Math.random() * 0.2)) return;
    const s = this._src(); const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
    const g = this.ctx.createGain(); this._env(g, 0.005, 0.8 * strength, 0.35);
    s.connect(f); f.connect(g); g.connect(this.world); s.stop(this.t + 0.5); // [EMBER G3]
    const o = this.ctx.createOscillator(); o.frequency.setValueAtTime(90, this.t); o.frequency.exponentialRampToValueAtTime(32, this.t + 0.3);
    const og = this.ctx.createGain(); this._env(og, 0.005, 0.7 * strength, 0.4); o.connect(og); og.connect(this.world); o.start(); o.stop(this.t + 0.5); // [EMBER G3]
    for (const fr of [430, 617, 971, 1333]) {
      const m = this.ctx.createOscillator(); m.type = 'square'; m.frequency.value = fr * (0.95 + Math.random() * 0.1);
      const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fr; bp.Q.value = 12;
      const mg = this.ctx.createGain(); this._env(mg, 0.002, 0.12 * strength, 0.5 + Math.random() * 0.4);
      m.connect(bp); bp.connect(mg); mg.connect(this.world); m.start(); m.stop(this.t + 1); // [EMBER G3]
    }
  }

  explosion(size = 1) {
    if (!this.ready) return;
    if (this.sfx(size >= 1.2 ? 'explosion_near_04' : size >= 0.55 ? 'explosion_near_01' : 'explosion_far_03', Math.min(1.3, 0.45 + 0.5 * size), 0, 0.92 + Math.random() * 0.16)) {
      if (size >= 1.2) { const o = this.ctx.createOscillator(); o.frequency.setValueAtTime(55, this.t); o.frequency.exponentialRampToValueAtTime(22, this.t + 1); const og = this.ctx.createGain(); this._env(og, 0.01, 0.6 * Math.min(size, 2), 1); o.connect(og); og.connect(this.world); o.start(); o.stop(this.t + 1.3); } // [EMBER G3]
      return;
    }
    const s = this._src(this.brown); const f = this.ctx.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(2500, this.t); f.frequency.exponentialRampToValueAtTime(120, this.t + 1.6);
    const g = this.ctx.createGain(); this._env(g, 0.01, 1.2 * size, 1.8);
    s.connect(f); f.connect(g); g.connect(this.world); s.stop(this.t + 2.2); // [EMBER G3]
    const n = this._src(); const nf = this.ctx.createBiquadFilter(); nf.type = 'highpass'; nf.frequency.value = 1200;
    const ng = this.ctx.createGain(); this._env(ng, 0.005, 0.4 * size, 0.4); n.connect(nf); nf.connect(ng); ng.connect(this.world); n.stop(this.t + 0.6); // [EMBER G3]
    const o = this.ctx.createOscillator(); o.frequency.setValueAtTime(60, this.t); o.frequency.exponentialRampToValueAtTime(22, this.t + 1.2);
    const og = this.ctx.createGain(); this._env(og, 0.01, 0.9 * size, 1.2); o.connect(og); og.connect(this.world); o.start(); o.stop(this.t + 1.5); // [EMBER G3]
  }

  boostKick() {
    if (!this.ready) return;
    if (this.sfx('quick_boost_02', 0.9)) return;
    const s = this._src(); const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8;
    f.frequency.setValueAtTime(400, this.t); f.frequency.exponentialRampToValueAtTime(2600, this.t + 0.35);
    const g = this.ctx.createGain(); this._env(g, 0.02, 0.5, 0.5); s.connect(f); f.connect(g); g.connect(this.world); s.stop(this.t + 0.7); // [EMBER G3]
    const o = this.ctx.createOscillator(); o.frequency.setValueAtTime(55, this.t); o.frequency.exponentialRampToValueAtTime(30, this.t + 0.4);
    const og = this.ctx.createGain(); this._env(og, 0.01, 0.6, 0.4); o.connect(og); og.connect(this.world); o.start(); o.stop(this.t + 0.6); // [EMBER G3]
  }

  catapult() {
    if (!this.ready) return;
    this.sfx('machine_cogs_01', 0.55);   // [2026-12-16] 合成音の下に機械の駆動音を重ねる（読めなければ合成音だけ）
    const o = this.ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(70, this.t); o.frequency.exponentialRampToValueAtTime(420, this.t + 2.2);
    const f = this.ctx.createBiquadFilter(); f.frequency.setValueAtTime(300, this.t); f.frequency.exponentialRampToValueAtTime(2400, this.t + 2.2);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, this.t); g.gain.exponentialRampToValueAtTime(0.18, this.t + 0.3);
    g.gain.setValueAtTime(0.18, this.t + 2.0); g.gain.exponentialRampToValueAtTime(0.0001, this.t + 2.6);
    o.connect(f); f.connect(g); g.connect(this.world); o.start(); o.stop(this.t + 2.7); // [EMBER G3]
    const s = this._src(this.brown); const sg = this.ctx.createGain(); sg.gain.setValueAtTime(0.0001, this.t);
    sg.gain.exponentialRampToValueAtTime(0.9, this.t + 0.15); sg.gain.setValueAtTime(0.9, this.t + 2.0); sg.gain.exponentialRampToValueAtTime(0.0001, this.t + 2.6);
    s.connect(sg); sg.connect(this.world); s.stop(this.t + 2.7); // [EMBER G3]
    this.impact(0.6);
  }

  /** [2026-12-16] 甲板を歩く足音：低いドスンと、小さな金属音（k：強さ 0〜1） */
  step(k = 1) {
    if (!this.ready) return;
    this.sfx('metal_clank_01', 0.12 * k, (Math.random() - 0.5) * 0.3, 0.45 + Math.random() * 0.1);
    const o = this.ctx.createOscillator(); o.frequency.setValueAtTime(75, this.t); o.frequency.exponentialRampToValueAtTime(30, this.t + 0.22);
    const g = this.ctx.createGain(); this._env(g, 0.004, 0.35 * k, 0.26); o.connect(g); g.connect(this.world); o.start(); o.stop(this.t + 0.35);
  }
  clunk() { this.impact(0.5); this.sfx('metal_clank_01', 0.6, 0, 0.8); }   // [2026-12-15] 着艦の金属音を重ねる（低めに鳴らす）

  /** 変形: サーボの唸り＋ロック音（ガシャン） */
  transform(toMS) {
    if (!this.ready) return;
    if (this.sfx('transform_01', 0.8, 0, toMS ? 1 : 1.12)) return;
    const t0 = this.t, c = this.ctx;
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(toMS ? 180 : 320, t0); o.frequency.exponentialRampToValueAtTime(toMS ? 420 : 140, t0 + 0.42);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 2;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.09, t0 + 0.05); g.gain.setValueAtTime(0.09, t0 + 0.38); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
    o.connect(f); f.connect(g); g.connect(this.world); o.start(t0); o.stop(t0 + 0.55); // [EMBER G3]
    for (const [dt, k] of [[0.12, 0.25], [0.26, 0.3], [0.48, 0.7]]) {
      const s = this._src(); const lp = c.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = 2200; lp.Q.value = 3;
      const sg = c.createGain(); sg.gain.setValueAtTime(0.0001, t0 + dt); sg.gain.exponentialRampToValueAtTime(0.7 * k, t0 + dt + 0.004); sg.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.09);
      s.connect(lp); lp.connect(sg); sg.connect(this.world); s.stop(t0 + dt + 0.12); // [EMBER G3]
      const b = c.createOscillator(); b.frequency.setValueAtTime(120, t0 + dt); b.frequency.exponentialRampToValueAtTime(45, t0 + dt + 0.15);
      const bg = c.createGain(); bg.gain.setValueAtTime(0.0001, t0 + dt); bg.gain.exponentialRampToValueAtTime(0.6 * k, t0 + dt + 0.005); bg.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.2);
      b.connect(bg); bg.connect(this.world); b.start(t0 + dt); b.stop(t0 + dt + 0.25); // [EMBER G3]
    }
  }

  squelch(end = false) {
    if (!this.ready) return;
    const s = this._src(); const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1800;
    const g = this.ctx.createGain(); this._env(g, 0.005, 0.09, end ? 0.12 : 0.06); s.connect(f); f.connect(g); g.connect(this.master); s.stop(this.t + 0.25);
    const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.value = end ? 1000 : 1450;
    const og = this.ctx.createGain(); this._env(og, 0.003, 0.05, 0.06); o.connect(og); og.connect(this.master); o.start(); o.stop(this.t + 0.12);
  }

  /** レーザーのエネルギー充填音。k=0〜1（0で止める）。音程が上がり、満タンで細かく震える [Claude追記 2026-12-09] */
  charge(k) {
    if (!this.ready) return;
    if (!this.chO) {
      const ctx = this.ctx;
      this.chO = ctx.createOscillator(); this.chO.type = 'sawtooth'; this.chO.frequency.value = 80;
      this.chO2 = ctx.createOscillator(); this.chO2.type = 'sine'; this.chO2.frequency.value = 160;
      this.chF = ctx.createBiquadFilter(); this.chF.type = 'lowpass'; this.chF.frequency.value = 400; this.chF.Q.value = 6;
      this.chG = ctx.createGain(); this.chG.gain.value = 0;
      this.chO.connect(this.chF); this.chO2.connect(this.chF); this.chF.connect(this.chG); this.chG.connect(this.world); // [EMBER G3]
      this.chO.start(); this.chO2.start();
    }
    if (k > 0 && !this.chS) { this.chS = this.sfx('laser_charge_01', 0.7) || null; }   // 充填の音（ライブラリ）。合成音は音の高さで溜まり具合を足す
    if (k <= 0 && this.chS) { try { this.chS.stop(this.t + 0.05); } catch (e) { /* */ } this.chS = null; }
    const quiet = this.chS ? 0.5 : 1;
    const on = k > 0, f = 70 + 520 * k * k + (k >= 0.999 ? Math.sin(this.t * 60) * 25 : 0);
    this.set(this.chO.frequency, f, 0.05); this.set(this.chO2.frequency, f * 2.01, 0.05);
    this.set(this.chF.frequency, 300 + 3200 * k, 0.08);
    this.set(this.chG.gain, on ? (0.02 + 0.07 * k) * quiet : 0, on ? 0.1 : 0.03);
  }

  // --- [2026-12-12] 武器・敵の音（ライブラリ優先、無ければ合成音） ---
  laserFire(thick) {
    if (thick) { if (!this.sfx('laser_fire_01', 1)) { this.impact(0.6); this.whoosh(0, 1); } }
    else if (!this.sfx('laser_fire_02', 0.75, 0, 0.95 + Math.random() * 0.1)) { this.beep(1500, 0.1, 0.05); this.whoosh(0, 0.35); }
  }
  /** 極太レーザーの照射中（v=0〜1） */
  beam(v) { this.sfxLoop('laser_beam_loop_03', 0.5 * v, v > 0 ? 0.04 : 0.15); }
  laserCancel() { if (!this.sfx('laser_cancel_02', 0.8)) { this.beep(330, 0.18, 0.06); this.beep(220, 0.3, 0.05); } }
  lockTone() { if (!this.sfx('lockon_02', 0.6)) this.beep(1760, 0.12, 0.05); }
  missileLaunch() { this.sfx('missile_launch_03', 0.85); }
  missileFly(pan = 0) { if (!this.sfx('missile_fly_03', 0.22, pan, 0.9 + Math.random() * 0.25)) this.whoosh(pan, 0.25); }
  /** [2026-12-13] 拡散レーザーの発射音（弱いと言われたので厚くした）：ニードルの音＋通常レーザーの音を高めに重ね、低い「ドン」と高い「バチッ」を足す */
  needle() {
    if (!this.ready) return;
    const r = 0.94 + Math.random() * 0.12;
    const a = this.sfx('needle_shot_01', 0.85, 0, 1.05 * r), b = this.sfx('laser_fire_02', 0.4, 0, 1.4 * r);
    if (!a && !b) this.whoosh(0, 0.45);
    const c = this.ctx, t = this.t;
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(160 * r, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.11);
    const og = c.createGain(); this._env(og, 0.004, 0.42, 0.12); o.connect(og); og.connect(this.world); o.start(t); o.stop(t + 0.2); // [EMBER G3]
    const s = this._src(); const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2200;
    const g = c.createGain(); this._env(g, 0.002, 0.22, 0.07); s.connect(hp); hp.connect(g); g.connect(this.world); s.stop(t + 0.12); // [EMBER G3]
  }
  orb() { if (!this.sfx('homing_shot_01', 0.75)) { this.beep(520, 0.14, 0.06); this.whoosh(0, 0.5); } }
  orbHit() { this.sfx('homing_hit_01', 0.6, 0, 0.9 + Math.random() * 0.2); }
  bladeSwing() { if (!this.sfx('blade_swing_01', 0.9)) { this.whoosh(0, 0.9); this.boostKick(); } }
  bladeHit() { if (!this.sfx('blade_hit_03', 1)) this.impact(0.7); }
  /** 敵弾が近くをかすめた */
  flyby(pan = 0, k = 1) { if (!this.sfx('enemy_flyby_01', 0.35 + 0.45 * k, pan, 0.9 + Math.random() * 0.2)) this.whoosh(pan, 0.5 * k); }
  /** 敵に気づかれた瞬間の接近警報 */
  proximity() { return this.sfx('proximity_alert_01', 0.5); }
  // [2026-12-16] 無料素材ライブラリの音。読めなければ今までの合成音（ピッ）で鳴らす
  denied() { if (!this.sfx('ui_error_01', 0.5)) this.beep(300, 0.15); }                 // 使えない・弾切れ
  success(fr = 1200) { if (!this.sfx('ui_success_01', 0.45)) this.beep(fr, 0.12); }     // ゲート通過・補給完了
  switchClick(low = false, fr = 980) { if (!this.sfx('switch_click_01', 0.7, 0, low ? 0.85 : 1)) this.beep(fr, 0.07, 0.05); }   // 武装セットの切替（B は低め）

  beep(fr = 1200, dur = 0.06, vol = 0.05) {
    if (!this.ready) return;
    const o = this.ctx.createOscillator(); o.frequency.value = fr; const g = this.ctx.createGain(); this._env(g, 0.004, vol, dur);
    o.connect(g); g.connect(this.world); o.start(); o.stop(this.t + dur + 0.05); // [EMBER G3]
  }
  /** Obstacle proximity only: retain the familiar combo tone, add a directional air-shear transient.
   * Deliberately separate from graze(), which is also consumed by unrelated features. */
  obstacleGraze(n = 1, razor = false, pan = 0) {
    if (!this.ready) return;
    this.graze(n, razor, pan);
    const c = this.ctx, t = this.t, strength = Math.min(1, Math.max(0, (n - 1) / 12));
    const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan * 0.85)); p.connect(this.world);
    const s = this._src(), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'bandpass'; f.Q.value = razor ? 1.45 : 0.9;
    f.frequency.setValueAtTime(razor ? 4200 : 2900, t);
    f.frequency.exponentialRampToValueAtTime(620, t + 0.19);
    this._env(g, 0.018, (razor ? 0.125 : 0.085) + 0.035 * strength, 0.22);
    s.connect(f); f.connect(g); g.connect(p); s.stop(t + 0.3);
    s.onended = () => { s.disconnect(); f.disconnect(); g.disconnect(); p.disconnect(); };
  }
  /** Reward confirmation, with a restrained tactile UI snap above the existing cue. */
  obstacleGrazeEnd(n = 2) {
    if (!this.ready) return;
    this.grazeEnd(n);
    const c = this.ctx, t = this.t, s = this._src(), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.value = 1550;
    this._env(g, 0.004, n >= 10 ? 0.075 : 0.05, 0.07);
    s.connect(f); f.connect(g); g.connect(this.world); s.stop(t + 0.12);
    s.onended = () => { s.disconnect(); f.disconnect(); g.disconnect(); };
  }
  /** [2026-12-16] すれすれ通過のコンボ（graze.js）。n＝何回目か：音の高さが五音音階で上がっていく（2オクターブで頭打ち）。razor は上に光る音を重ねる。pan＝かすめた側 */
  graze(n = 1, razor = false, pan = 0) {
    if (!this.ready) return;
    const c = this.ctx, t = this.t, sc = [0, 2, 4, 7, 9], k = Math.min(Math.max(0, n - 1), 10);
    const semi = sc[k % 5] + 12 * Math.floor(k / 5), fr = 587 * Math.pow(2, semi / 12);
    const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan * 0.6)); p.connect(this.world);
    const tone = (f, type, vol, a, d, at = 0) => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t + at); const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(vol, t + at + a); g.gain.exponentialRampToValueAtTime(0.0001, t + at + a + d); o.connect(g); g.connect(p); o.start(t + at); o.stop(t + at + a + d + 0.05); };
    tone(fr, 'triangle', 0.07, 0.005, 0.32);
    tone(fr * 2, 'sine', 0.025, 0.005, 0.22);
    if (razor) { tone(fr * 3, 'sine', 0.03, 0.004, 0.4, 0.03); tone(fr * 4.01, 'sine', 0.018, 0.004, 0.5, 0.06); }
  }
  /** [2026-12-16] コンボの段が上がった・コンボを終えた：短い上がりの和音（n が大きいほど音が増える） */
  grazeEnd(n = 2) {
    if (!this.ready) return;
    const c = this.ctx, t = this.t, steps = [0, 4, 7, 12, 16].slice(0, n >= 10 ? 5 : n >= 5 ? 4 : 3);
    steps.forEach((s, i) => { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = 784 * Math.pow(2, s / 12); const g = c.createGain(); const at = t + i * 0.055;
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.05, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.42); o.connect(g); g.connect(this.world); o.start(at); o.stop(at + 0.5); });
  }
  /** [2026-12-16] 当たってコンボが切れた：低く下がる音 */
  grazeBreak() {
    if (!this.ready) return;
    const c = this.ctx, t = this.t, o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(330, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.35);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; const g = c.createGain(); this._env(g, 0.01, 0.05, 0.38);
    o.connect(f); f.connect(g); g.connect(this.world); o.start(t); o.stop(t + 0.5);
  }
  /** [2026-12-16] 大気圏突入の音（本人「ガタガタ音を足したい」→3つとも）：作ったガタガタ音＋ブーストの噴射音を低く。
   *  突入中は muteWorld で効果音を消しているので、world ではなく master へ直につなぐ。lv=0 で消えて止まる。sec はかかる秒数 */
  entry(lv, sec = 1.5) {
    if (!this.ready) return;
    const c = this.ctx;
    if (!this._ent) {
      if (!(lv > 0)) return;
      const bus = c.createGain(); bus.gain.value = 0; bus.connect(this.master);
      const srcs = [];
      // 低いゴーッ（茶色い雑音を低域だけ）。ゆっくり不規則にうねらせる
      const n1 = c.createBufferSource(); n1.buffer = this.brown || this.noise; n1.loop = true;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 170;
      const g1 = c.createGain(); g1.gain.value = 0.85;
      const w1 = c.createOscillator(); w1.frequency.value = 0.7; const w1G = c.createGain(); w1G.gain.value = 0.25; w1.connect(w1G); w1G.connect(g1.gain);
      n1.connect(lp); lp.connect(g1); g1.connect(bus); srcs.push(n1, w1);
      // ガタガタ：中域の雑音を速く刻む（2つの速さを重ねて、そろわない揺れに）
      const n2 = c.createBufferSource(); n2.buffer = this.noise; n2.loop = true;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 380; bp.Q.value = 1.2;
      const g2 = c.createGain(); g2.gain.value = 0.16;
      const r1 = c.createOscillator(); r1.type = 'square'; r1.frequency.value = 11.3; const r1G = c.createGain(); r1G.gain.value = 0.12; r1.connect(r1G); r1G.connect(g2.gain);
      const r2 = c.createOscillator(); r2.type = 'square'; r2.frequency.value = 7.1; const r2G = c.createGain(); r2G.gain.value = 0.08; r2.connect(r2G); r2G.connect(g2.gain);
      n2.connect(bp); bp.connect(g2); g2.connect(bus); srcs.push(n2, r1, r2);
      // ブーストの噴射音を、ゆっくり低く（読めていなければ無し）
      const B = this.sb && this.sb.boost_loop_03;
      if (B) { const s3 = c.createBufferSource(); s3.buffer = B; s3.loop = true; s3.loopStart = 0.05; s3.loopEnd = Math.max(0.1, B.duration - 0.05); s3.playbackRate.value = 0.55;
        const g3 = c.createGain(); g3.gain.value = 0.45; s3.connect(g3); g3.connect(bus); srcs.push(s3); }
      for (const o of srcs) o.start();
      this._ent = { bus, srcs };
    }
    const v = Math.max(0, Math.min(1, lv || 0));
    this.set(this._ent.bus.gain, v * 0.9, sec / 3);
    if (v <= 0) { const e = this._ent; this._ent = null; setTimeout(() => { for (const o of e.srcs) { try { o.stop(); } catch (_) {} } try { e.bus.disconnect(); } catch (_) {} }, sec * 1000 + 400); }
  }
  muteWorld(on, fadeSec = 0.6) { // [EMBER G3]
    if (!this.ready || !this.world) return; // [EMBER G3]
    const v = on ? 0 : 1; // [EMBER G3]
    if (fadeSec <= 0) this.world.gain.setValueAtTime(v, this.t); // [EMBER G3]
    else this.set(this.world.gain, v, fadeSec / 3); // [EMBER G3]
  } // [EMBER G3]
  signal(level) { // [EMBER G3]
    if (!this.ready) return; // [EMBER G3]
    const lv = Math.max(0, Math.min(1, level || 0)); // [EMBER G3]
    if (lv <= 0) { // [EMBER G3]
      if (this._sig) { // [EMBER G3]
        this.set(this._sig.bus.gain, 0, 0.4 / 3); // [EMBER G3]
        this._sig.active = false; // [EMBER G3]
        if (this._sig.timer) { clearInterval(this._sig.timer); this._sig.timer = null; } // [EMBER G3]
      } // [EMBER G3]
      return; // [EMBER G3]
    } // [EMBER G3]
    if (!this._sig) { // [EMBER G3]
      const c = this.ctx, bus = c.createGain(); bus.gain.value = 0; bus.connect(this.master); // [EMBER G3]
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = 0.7; lp.connect(bus); // [EMBER G3]
      const st = c.createBufferSource(); st.buffer = this.noise; st.loop = true; // [EMBER G3]
      const sbp = c.createBiquadFilter(); sbp.type = 'bandpass'; sbp.frequency.value = 2100; sbp.Q.value = 1.8; // [EMBER G3]
      const sg = c.createGain(); sg.gain.value = 0.008; // [EMBER G3]
      st.connect(sbp); sbp.connect(sg); sg.connect(bus); st.start(); // [EMBER G3]
      this._sig = { bus, lp, st, timer: null, active: false }; // [EMBER G3]
    } // [EMBER G3]
    this.set(this._sig.bus.gain, lv * 0.22, 0.4 / 3); // [EMBER G3]
    if (!this._sig.active) { // [EMBER G3]
      this._sig.active = true; // [EMBER G3]
      this._sigNote(); // [EMBER G3]
      this._sig.timer = setInterval(() => { if (this._sig && this._sig.active) this._sigNote(); }, 2400); // [EMBER G3]
    } // [EMBER G3]
  } // [EMBER G3]
  _sigNote() { // [EMBER G3]
    if (!this.ready || !this._sig) return; // [EMBER G3]
    const c = this.ctx, t0 = this.t, lp = this._sig.lp; // [EMBER G3]
    const notes = [[523.25, 0, 0.18, 0.28, 0.65], [440.0, 0.72, 0.20, 0.24, 1.25]]; // [EMBER G3]
    for (const [fr, off, atk, pk, rel] of notes) { // [EMBER G3]
      const st = t0 + off; // [EMBER G3]
      const o1 = c.createOscillator(); o1.type = 'sine'; o1.frequency.value = fr; // [EMBER G3]
      const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.value = fr; // [EMBER G3]
      const g1 = c.createGain(), g2 = c.createGain(); // [EMBER G3]
      g1.gain.setValueAtTime(0.0001, st); g1.gain.exponentialRampToValueAtTime(pk, st + atk); g1.gain.exponentialRampToValueAtTime(0.0001, st + atk + rel); // [EMBER G3]
      g2.gain.setValueAtTime(0.0001, st); g2.gain.exponentialRampToValueAtTime(pk * 0.25, st + atk); g2.gain.exponentialRampToValueAtTime(0.0001, st + atk + rel); // [EMBER G3]
      o1.connect(g1); g1.connect(lp); o2.connect(g2); g2.connect(lp); // [EMBER G3]
      o1.start(st); o1.stop(st + atk + rel + 0.05); o2.start(st); o2.stop(st + atk + rel + 0.05); // [EMBER G3]
    } // [EMBER G3]
  } // [EMBER G3]
  signalStop() { // [EMBER G3]
    if (!this._sig) return; // [EMBER G3]
    if (this._sig.timer) { clearInterval(this._sig.timer); this._sig.timer = null; } // [EMBER G3]
    this._sig.active = false; // [EMBER G3]
    if (this.ready) this._sig.bus.gain.setValueAtTime(0, this.t); // [EMBER G3]
    try { this._sig.st.stop(); } catch (e) { /* */ } // [EMBER G3]
    try { this._sig.bus.disconnect(); } catch (e) { /* */ } // [EMBER G3]
    this._sig = null; // [EMBER G3]
  } // [EMBER G3]
  urgentBeep(urgency) { // [EMBER G3]
    if (urgency == null) { this._urgNext = null; return; } // [EMBER G3]
    if (!this.ready) return; // [EMBER G3]
    const u = Math.max(0, Math.min(1, urgency)); // [EMBER G3]
    const interval = 1.2 * Math.pow(0.18 / 1.2, u); // [EMBER G3]
    const now = this.t; // [EMBER G3]
    if (this._urgNext === null) this._urgNext = now; // [EMBER G3]
    if (this._urgNext > now + interval) this._urgNext = now + interval; // [EMBER G3]
    if (now >= this._urgNext) { // [EMBER G3]
      this.beep(1400, 0.045, 0.06); // [EMBER G3]
      this._urgNext += interval; // [EMBER G3]
      if (this._urgNext < now) this._urgNext = now + interval; // [EMBER G3]
    } // [EMBER G3]
  } // [EMBER G3]

  /** [G8] リンの狙撃発射音：短く鋭いクラック音（Web Audio 合成、this.world バス経由） */
  rinShot(pan = 0) { // [G8]
    if (!this.ready || !this.world) return; // [G8]
    const c = this.ctx, t = this.t; // [G8]
    const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(this.world); // [G8]
    // 1. 高域の鋭いスナップ（空気を切り裂くクラック）
    const n = this._src(this.noise); // [G8]
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.setValueAtTime(1900, t); hp.frequency.exponentialRampToValueAtTime(900, t + 0.14); // [G8]
    const pk = c.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 3400; pk.Q.value = 1.6; pk.gain.value = 7; // [G8]
    const ng = c.createGain(); this._env(ng, 0.002, 0.65, 0.14); // [G8]
    n.connect(hp); hp.connect(pk); pk.connect(ng); ng.connect(p); n.stop(t + 0.18); // [G8]
    // 2. 金属的な高周波スイープ（電磁加速・ビーム放出の芯）
    const o1 = c.createOscillator(); o1.type = 'triangle'; // [G8]
    o1.frequency.setValueAtTime(3600, t); o1.frequency.exponentialRampToValueAtTime(720, t + 0.085); // [G8]
    const g1 = c.createGain(); this._env(g1, 0.0015, 0.34, 0.095); // [G8]
    o1.connect(g1); g1.connect(p); o1.start(t); o1.stop(t + 0.12); // [G8]
    // 3. 締まった低中域の衝撃（一撃の重み）
    const o2 = c.createOscillator(); o2.type = 'sine'; // [G8]
    o2.frequency.setValueAtTime(250, t); o2.frequency.exponentialRampToValueAtTime(56, t + 0.11); // [G8]
    const g2 = c.createGain(); this._env(g2, 0.002, 0.48, 0.12); // [G8]
    o2.connect(g2); g2.connect(p); o2.start(t); o2.stop(t + 0.15); // [G8]
  } // [G8]

  /** [G8] リンの狙撃撃破時の遠距離爆発音（距離に応じたわずかな遅れと重低音、this.world バス経由） */
  rinBoom(dist = 2000, pan = 0) { // [G8]
    if (!this.ready || !this.world) return; // [G8]
    const c = this.ctx, d = Math.max(200, Math.min(5500, dist || 2000)); // [G8]
    const delay = Math.min(0.22, Math.max(0.03, d / 11000)); // [G8]
    const t0 = this.t + delay; // [G8]
    const att = Math.max(0.36, 1 - (d - 600) / 6200); // [G8]
    const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(this.world); // [G8]
    // 1. 遠くで轟くブラウンノイズの余韻
    const s = c.createBufferSource(); s.buffer = this.brown; s.start(t0, Math.random()); // [G8]
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; // [G8]
    lp.frequency.setValueAtTime(920 * att + 220, t0); lp.frequency.exponentialRampToValueAtTime(85, t0 + 1.25); // [G8]
    const sg = c.createGain(); // [G8]
    sg.gain.setValueAtTime(0.0001, t0); sg.gain.exponentialRampToValueAtTime(0.95 * att, t0 + 0.025); sg.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.35); // [G8]
    s.connect(lp); lp.connect(sg); sg.connect(p); s.stop(t0 + 1.45); // [G8]
    // 2. 深い低域の衝撃波（遠くても爆発と分かるドォン）
    const o = c.createOscillator(); o.type = 'sine'; // [G8]
    o.frequency.setValueAtTime(76, t0); o.frequency.exponentialRampToValueAtTime(24, t0 + 0.9); // [G8]
    const og = c.createGain(); // [G8]
    og.gain.setValueAtTime(0.0001, t0); og.gain.exponentialRampToValueAtTime(0.75 * att, t0 + 0.018); og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.95); // [G8]
    o.connect(og); og.connect(p); o.start(t0); o.stop(t0 + 1.05); // [G8]
    // 3. 破片の散る中域の短い鳴り
    const n = c.createBufferSource(); n.buffer = this.noise; n.start(t0 + 0.01, Math.random()); // [G8]
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(1100, t0 + 0.01); bp.frequency.exponentialRampToValueAtTime(320, t0 + 0.42); bp.Q.value = 1.1; // [G8]
    const ng = c.createGain(); // [G8]
    ng.gain.setValueAtTime(0.0001, t0 + 0.01); ng.gain.exponentialRampToValueAtTime(0.24 * att, t0 + 0.03); ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45); // [G8]
    n.connect(bp); bp.connect(ng); ng.connect(p); n.stop(t0 + 0.5); // [G8]
  } // [G8]
}
