// [2026-12-13] EMBER LINE：宇宙から街へ途切れずに降りていく話の最初の形（話・敵の配置はこれから本人が決める）。
// 本人「それ第二話　イカロス第三話にする」（「同じ空の続きに街がある」「宇宙から街まで途切れずに降りていく話」を受けて）。
// ・母艦からいつもどおり発進 → 地球の方（下）へ降りる航路のリングをくぐる（初回任務と同じ道案内 M1Nav を使う）。
// ・最後の航路点を越えると大気圏突入：機首の前に炎、画面の縁から橙の光が強まり、揺れと轟音。
// ・炎が一番明るい一瞬（画面がほぼ白）に、イカロスの街の上空へ位置を移す。向き（上下・傾き）と速さはそのまま、暗転はしない。
//   そのあと炎が引いていき、街の空が見えてくる。
// ・宇宙と街は同じ空間の 120km 離れた場所（warp.js の base）。120km を本当に飛ぶと数分かかるので、突入の炎の中でその分を縮める。
// ・スマホ：イカロスは発進準備の間に読み込んでおく（降下中に読み込みで止まらないように）。描くのは突入のあと（第三話と同じ負荷）。
import * as THREE from 'three';
import { M1Nav } from './m1_nav.js';

export const DSC = {
  pts: [[0, -450, -3400], [0, -1400, -6200], [0, -2500, -8800]],   // 降下の航路点（母艦は原点）。下へ、前へ
  shift: 700,        // 航路が構造物にふさがれていたら横へずらす幅（m）
  burn: 3.4,         // 突入の炎が強まる秒数
  peakWhite: 0.97,   // 一番明るいときの白さ（1 にはしない：暗転・白転の「切れ目」にしない）
  reveal: 2.8,       // 街へ移ったあと炎が引く秒数
  arrive: [-50, 700, 2200],   // 街での出る位置（イカロスの中の座標）。街の通り（x=−50）の手前の空、−Z へ進むと街
  arriveSpeed: 230,  // 街へ出たときの速さの上限（m/s）
};

export class Descent {
  /** d：{ scene, hud } */
  constructor(d) {
    this.nav = new M1Nav(d); this.nav.cue.id = 'dsccue';
    this.phase = 'off'; this.t = 0; this.pts = null;
    this.burnHold = 0; this._flameT = 0; this._flkT = 0; this._flkTarget = 0.5; this._flkVal = 0.5; // [EMBER G6]
    const g = document.createElement('div'); g.id = 'entryGlow'; g.innerHTML = '<div class="e"></div><div class="w"></div>';
    const hud = document.getElementById('hud'); (hud && hud.parentNode ? hud.parentNode : document.body).insertBefore(g, hud || null);
    this.el = g; this.w = g.querySelector('.w');
  }
  get active() { return this.phase !== 'off'; }
  /** 甲板から：航路を作り直して、道案内を始める。free(a,b)：その間が空いているか */
  begin(free, opts) { // [EMBER G6]
    const pts = DSC.pts.map(p => new THREE.Vector3(...p));
    if (free) {   // ふさがれていたら、左右へずらして空いている所を探す
      let prev = new THREE.Vector3(0, 0, -400);
      for (const p of pts) {
        for (const dx of [0, DSC.shift, -DSC.shift, 2 * DSC.shift, -2 * DSC.shift]) { const q = p.clone().setX(p.x + dx); if (free(prev, q)) { p.copy(q); break; } }
        prev = p;
      }
    }
    this.pts = pts; this.nav.pts = pts; this.nav.i = 0;
    this.burnHold = (opts && opts.burnHold > 0) ? opts.burnHold : 0; // [EMBER G6]
    this._flameT = 0; this._flkT = 0; this._flkTarget = 0.5; this._flkVal = 0.5; // [EMBER G6]
    this.phase = 'nav'; this.t = 0; this.glow(0, 0);
  }
  stop() { this.phase = 'off'; this.nav.hide(); this.glow(0, 0); }
  glow(edge, white) {
    this.el.style.opacity = edge.toFixed(3); this.w.style.opacity = white.toFixed(3);
    this.el.style.display = edge > 0.002 ? '' : 'none';
  }
  /** 毎フレームの最後（カメラが決まったあと）：航路のリングと印。航路点を越えたかもここで進む */
  marker(player, cam) { if (this.phase === 'nav') this.nav.update(player, cam); }
  /** 毎フレーム。ready：街の読み込みが済んだか。返す { prompt, burn（0〜1：炎の強さ）, go（今、街へ移す） } */
  update(dt, player, ready) {
    const out = { prompt: '', burn: 0, go: false, phaseT: 0, hold: false, shake: 0 }; // [EMBER G6]
    if (this.phase === 'nav') {
      if (this.nav.done) { this.phase = 'burn'; this.t = 0; this._flameT = 0; this.nav.hide(); } // [EMBER G6]
      else {
        const w = this.pts[this.nav.i], d = player.pos.distanceTo(w);
        out.prompt = `降下点まで ${(d / 1000).toFixed(1)} km　リングをくぐって地球の方へ`;
      }
    }
    if (this.phase === 'burn') {
      this.t += dt; this._flameT += dt; // [EMBER G6]
      out.phaseT = this._flameT; // [EMBER G6]
      if (this.burnHold > 0) { // [EMBER G6]
        const rampT = 3.0, holdT = this.burnHold, riseT = 2.0, totalT = rampT + holdT + riseT; // [EMBER G6]
        out.prompt = '大気圏突入'; // [EMBER G6]
        if (this.t < rampT) { // [EMBER G6]
          const u = Math.min(1, this.t / rampT), s = u * u * (3 - 2 * u); // [EMBER G6]
          out.burn = s; out.shake = s; // [EMBER G6]
          this.glow(s * 0.92, 0.24 * Math.max(0, (u - 0.4) / 0.6) ** 1.4); // [EMBER G6]
        } else if (this.t < rampT + holdT) { // [EMBER G6]
          this._flkT -= dt; // [EMBER G6]
          if (this._flkT <= 0) { this._flkT = 1 / (8 + Math.random() * 6); this._flkTarget = Math.random(); } // [EMBER G6]
          this._flkVal += (this._flkTarget - this._flkVal) * (1 - Math.exp(-22 * dt)); // [EMBER G6]
          const edge = 0.85 + 0.15 * this._flkVal, white = 0.18 + 0.12 * this._flkVal; // [EMBER G6]
          out.burn = edge; out.hold = true; out.shake = 1; // [EMBER G6]
          this.glow(edge, white); // [EMBER G6]
        } else { // [EMBER G6]
          const u = Math.min(1, (this.t - (rampT + holdT)) / riseT); // [EMBER G6]
          const w0 = 0.18 + 0.12 * this._flkVal; // [EMBER G6]
          const edge = Math.min(1, (0.85 + 0.15 * this._flkVal) + 0.15 * u); // [EMBER G6]
          const white = w0 + (DSC.peakWhite - w0) * (u ** 1.6); // [EMBER G6]
          out.burn = 1; out.shake = 1; // [EMBER G6]
          this.glow(edge, white); // [EMBER G6]
          if (u >= 1) { // [EMBER G6]
            if (ready) { out.go = true; this.phase = 'reveal'; this.t = 0; } // [EMBER G6]
            else { out.prompt = '大気圏突入　街の空を読み込み中…'; this.t = rampT + holdT + riseT * 0.8; } // [EMBER G6]
          } // [EMBER G6]
        } // [EMBER G6]
      } else { // [EMBER G6]
      const k = Math.min(1, this.t / DSC.burn), e = k * k * (3 - 2 * k);
      out.burn = e; out.prompt = '大気圏突入'; out.shake = e; // [EMBER G6]
      this.glow(Math.min(1, e * 1.15), DSC.peakWhite * Math.max(0, (k - 0.55) / 0.45) ** 1.6);
      if (k >= 1) {
        if (ready) { out.go = true; this.phase = 'reveal'; this.t = 0; }
        else { out.prompt = '大気圏突入　街の空を読み込み中…'; this.t = DSC.burn * 0.8; }   // 読み込みを待つ間は炎が揺らぐ（白さが引いてまた強まる）
      }
      } // [EMBER G6]
    } else if (this.phase === 'reveal') {
      this.t += dt; this._flameT += dt; // [EMBER G6]
      const k = Math.min(1, this.t / DSC.reveal), e = 1 - k;
      out.burn = e * e; out.phaseT = this._flameT; out.shake = e; // [EMBER G6]
      this.glow(Math.min(1, e * 1.3), DSC.peakWhite * Math.max(0, 1 - k * 3.2));
      if (k >= 1) this.stop();
    }
    return out;
  }
}
