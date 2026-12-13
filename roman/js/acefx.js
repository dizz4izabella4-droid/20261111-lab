// [2026-12-13] 操縦席から見える「エースパイロット感」の演出（主観視点だけ。機体の外見・外からのカメラは作らない）
//  - 視野の押し出し（kick）：ブースト・QB・横滑り・振り向きの瞬間に視野角を一瞬広げ、すっと戻す
//  - 風防への閃き（flash）：自分の武器を撃った光・近くの爆発で、画面がその色に一瞬照らされる
//  - 速さの線（speedK）：画面の外周に放射状の細い線（FinalShader の speedK）。速いほど、ブースト中ほど濃い
//  - 撃墜の確認：撃った物の位置に×印、画面に「DESTROYED」。続けて落とすと ×2・×3（ACE.multiWin 秒以内）
// 数値はここの ACE にまとめた。
import * as THREE from 'three';

export const ACE = {
  kickDecay: 5.5,     // 視野の押し出しが戻る速さ（大きいほど早く戻る）
  kickMax: 14,        // 押し出しの上限（度）
  kick: { boost: 9, qb: 6, kick: 8, dodge: 4, flip: 6, xform: 3, near: 2.5, kill: 1.5 },
  flashDecay: 9,      // 閃きが消える速さ
  flash: {            // 色（加算する明るさ）
    laser: [0.30, 0.10, 0.34], laserThick: [0.45, 0.18, 0.55], missile: [0.26, 0.13, 0.04], needle: [0.05, 0.12, 0.16],
    orb: [0.06, 0.10, 0.20], blade: [0.10, 0.16, 0.22], boom: [0.40, 0.20, 0.06],
  },
  boomNear: 900,      // この距離（m）より近い撃墜は、爆発の光が風防に入る
  speedLo: 250, speedHi: 820,   // 速さの線が出始める・いちばん濃くなる速さ（m/s）
  speedCruise: 0.45,  // ブーストしていないときの濃さの上限
  multiWin: 4,        // 続けて落としたと数える間隔（秒）
};

const _p = new THREE.Vector3();

export class AceFx {
  constructor({ hudEl, audio }) {
    this.audio = audio;
    this.fovKick = 0; this.flashC = new THREE.Vector3(); this.speedK = 0;
    this.multi = 0; this.lastKill = -99; this.t = 0;
    const root = document.createElement('div'); root.id = 'acefx';
    root.innerHTML = '<div id="aceCall"></div>';
    hudEl.appendChild(root);
    this.root = root; this.call = root.querySelector('#aceCall');
    this._callT = 0; this._marks = [];
  }

  kick(kind) { const d = typeof kind === 'number' ? kind : (ACE.kick[kind] || 0); this.fovKick = Math.min(ACE.kickMax, this.fovKick + d); }

  flash(kind, k = 1) {
    const c = ACE.flash[kind]; if (!c) return;
    this.flashC.x = Math.min(0.7, this.flashC.x + c[0] * k); this.flashC.y = Math.min(0.7, this.flashC.y + c[1] * k); this.flashC.z = Math.min(0.7, this.flashC.z + c[2] * k);
  }

  /** 自分の撃墜。t は標的（pos を持つ）、camera は今の視点 */
  kill(t, camera, eyePos) {
    const now = this.t;
    this.multi = now - this.lastKill < ACE.multiWin ? this.multi + 1 : 1;
    this.lastKill = now;
    const label = t && t.enemy ? 'ENEMY' : t && t.drone ? 'DRONE' : 'TARGET';
    this.call.innerHTML = `<b>DESTROYED</b>${this.multi > 1 ? `<i>×${this.multi}</i>` : ''}<small>${label}</small>`;
    this.call.classList.remove('on'); void this.call.offsetWidth; this.call.classList.add('on');
    this._callT = 1.6;
    // 確認音：高い2音（続けて落とすほど少し高く）
    const a = this.audio;
    if (a && a.ready) { const up = Math.min(4, this.multi - 1) * 120; a.beep(1560 + up, 0.06, 0.045); setTimeout(() => a.beep(2090 + up, 0.09, 0.04), 75); }
    this.kick('kill');
    if (!t || !t.pos) return;
    const d = eyePos ? t.pos.distanceTo(eyePos) : Infinity;
    if (d < ACE.boomNear) this.flash('boom', 1 - d / ACE.boomNear);
    _p.copy(t.pos).project(camera);
    if (_p.z > 1 || Math.abs(_p.x) > 1.2 || Math.abs(_p.y) > 1.2) return;
    const m = document.createElement('div'); m.className = 'aceX';
    m.style.left = `${(_p.x * 0.5 + 0.5) * 100}%`; m.style.top = `${(-_p.y * 0.5 + 0.5) * 100}%`;
    this.root.appendChild(m); this._marks.push({ el: m, t: 0.8 });
  }

  /** speed：速さ(m/s)、boosting：ブースト中、on：飛行中で演出を出してよいとき */
  update(dt, speed, boosting, on) {
    this.t += dt;
    this.fovKick *= Math.exp(-ACE.kickDecay * dt);
    const f = Math.exp(-ACE.flashDecay * dt); this.flashC.multiplyScalar(f);
    let k = 0;
    if (on) { const s = Math.min(1, Math.max(0, (speed - ACE.speedLo) / (ACE.speedHi - ACE.speedLo))); k = s * s * (3 - 2 * s) * (boosting ? 1 : ACE.speedCruise); }
    this.speedK += (k - this.speedK) * (1 - Math.exp(-4 * dt));
    if (this._callT > 0) { this._callT -= dt; if (this._callT <= 0) this.call.classList.remove('on'); }
    for (let i = this._marks.length - 1; i >= 0; i--) { const m = this._marks[i]; m.t -= dt; if (m.t <= 0) { m.el.remove(); this._marks.splice(i, 1); } }
    if (!on) { this.fovKick = 0; }
  }

  reset() { this.fovKick = 0; this.flashC.set(0, 0, 0); this.speedK = 0; this.multi = 0; this.call.classList.remove('on'); for (const m of this._marks) m.el.remove(); this._marks.length = 0; }
}
