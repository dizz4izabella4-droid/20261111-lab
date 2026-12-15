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
  // [第2回] 撃たれる側の緊張感
  // 狙っている敵の方向の画面の縁の赤の強さは main.js の FinalShader（0.42）
  alertFrom: 0.15,    // 予告がこの割合を超えたら警告音
  alertGap: [0.26, 0.08],   // 警告音の間隔（予告の始め → 撃つ直前、秒）
  alertHz: 1180,
  passKick: 2.2,      // 敵弾がかすめたときの押し出し（度、近さを掛ける）
  pass: [0.30, 0.05, 0.02],   // 敵弾がかすめたときの赤い閃き
  hitDecay: 1.6,      // 被弾した向きの赤が消える速さ
  rushDist: 220, rushSpeed: [150, 520], rushMax: 0.75,   // 構造物すれすれを速く飛ぶと速さの線が濃くなる（近さ・速さ・上限）
  recoil: { missile: 0.10, needle: 0.025, orb: 0.06, blade: 0.16, laser: 0.03, laserThick: 0.5 },   // 撃った反動の揺れ（Shake.add）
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
    this.thrDir = new THREE.Vector2(0, -1); this.thrK = 0; this._thrTgt = 0; this._alertT = 0;
    this.hitDir = new THREE.Vector2(0, -1); this.hitK = 0;
    this.outDir = new THREE.Vector2(0, -1); this.outK = 0;   // シェーダーに渡す方（狙われている向きと被弾した向きの強い方）
  }

  /** 狙われている向き。dirCam はカメラから見た敵の向き（カメラ座標）、k は予告の進み 0〜1。毎フレーム一番強い1機だけ渡す */
  threat(dirCam, k) {
    if (k > this._thrTgt) { this._thrTgt = k; let x = dirCam.x, y = dirCam.y; const l = Math.hypot(x, y); if (l < 1e-3) { x = 0; y = -1; } else { x /= l; y /= l; } this.thrDir.set(x, y); }
  }

  /** 被弾した向き（カメラ座標）。k は強さ 0〜1 */
  hit(dirCam, k) {
    let x = dirCam.x, y = dirCam.y; const l = Math.hypot(x, y); if (l < 1e-3) { x = 0; y = -1; } else { x /= l; y /= l; }
    this.hitDir.set(x, y); this.hitK = Math.min(1, Math.max(this.hitK, k));
  }

  /** 敵弾が近くをかすめた（k：近さ 0〜1） */
  pass(k) {
    this.kick(ACE.passKick * k);
    this.flashC.x = Math.min(0.7, this.flashC.x + ACE.pass[0] * k); this.flashC.y = Math.min(0.7, this.flashC.y + ACE.pass[1] * k); this.flashC.z = Math.min(0.7, this.flashC.z + ACE.pass[2] * k);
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
    (this.markRoot || this.root).appendChild(m); this._marks.push({ el: m, t: 0.8 });   // markRoot：撃墜の印はスクリーン側（main.js が #hud を渡す）
  }

  /** speed：速さ(m/s)、boosting：ブースト中、on：飛行中で演出を出してよいとき */
  update(dt, speed, boosting, on, prox = Infinity) {
    this.t += dt;
    this.fovKick *= Math.exp(-ACE.kickDecay * dt);
    const f = Math.exp(-ACE.flashDecay * dt); this.flashC.multiplyScalar(f);
    let k = 0;
    if (on) { const s = Math.min(1, Math.max(0, (speed - ACE.speedLo) / (ACE.speedHi - ACE.speedLo))); k = s * s * (3 - 2 * s) * (boosting ? 1 : ACE.speedCruise);
      const near = 1 - Math.min(1, prox / ACE.rushDist), r = ACE.rushSpeed, rs = Math.min(1, Math.max(0, (speed - r[0]) / (r[1] - r[0])));
      k = Math.max(k, near * rs * ACE.rushMax); }
    this.speedK += (k - this.speedK) * (1 - Math.exp(-4 * dt));
    if (this._callT > 0) { this._callT -= dt; if (this._callT <= 0) this.call.classList.remove('on'); }
    // 狙われている警告：縁の赤と警告音（予告が進むほど速く）
    this.thrK += ((on ? this._thrTgt : 0) - this.thrK) * (1 - Math.exp(-12 * dt)); this._thrTgt = 0;
    this._warnSndT = (this._warnSndT || 0) - dt;
    if (on && this.thrK > ACE.alertFrom && dt > 0) {
      if (!this._alertOn && this._warnSndT <= 0 && this.audio && this.audio.sfx) { this.audio.sfx('ui_warning_01', 0.3); this._warnSndT = 1.5; }   // [2026-12-15] 狙われ始めの合図（利用者提供の素材・uisfx）。続く速まるピッは今まで通り
      this._alertOn = true;
      this._alertT -= dt;
      if (this._alertT <= 0) { const g = ACE.alertGap; this._alertT = g[0] + (g[1] - g[0]) * Math.min(1, this.thrK); const a = this.audio; if (a && a.ready) a.beep(ACE.alertHz, 0.045, 0.035); }
    } else { this._alertT = 0; this._alertOn = false; }
    this.hitK = on ? this.hitK * Math.exp(-ACE.hitDecay * dt) : 0;
    if (this.hitK > this.thrK) { this.outK = this.hitK; this.outDir.copy(this.hitDir); } else { this.outK = this.thrK; this.outDir.copy(this.thrDir); }
    for (let i = this._marks.length - 1; i >= 0; i--) { const m = this._marks[i]; m.t -= dt; if (m.t <= 0) { m.el.remove(); this._marks.splice(i, 1); } }
    if (!on) { this.fovKick = 0; }
  }

  reset() { this.hitK = 0; this.outK = 0; this.thrK = 0; this._thrTgt = 0; this.fovKick = 0; this.flashC.set(0, 0, 0); this.speedK = 0; this.multi = 0; this.call.classList.remove('on'); for (const m of this._marks) m.el.remove(); this._marks.length = 0; }
}
