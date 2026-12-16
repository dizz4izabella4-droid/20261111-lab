import * as THREE from 'three';
import { clamp, damp } from './util.js';

// [2026-12-13] 首の動き（視線の先回り）。設定：操縦席は全周スクリーン、パイロットはバイザー付きのヘルメット。
//   首を振ると、
//     スクリーン側（照準・速度ベクトル・敵の印・航路点・端の矢印・操縦席の計器パネル）は機体と宇宙に付いたまま、
//     バイザー側（速度・推力・ブースト・シールド・耐久・武装・警告など自分の状態）は頭についてくる。
//   旋回では曲がる先を、FA OFF の横滑りでは進む向きを、着艦では甲板の方（少し下）を見る。
//   オフ＝これまでどおり視線は機首に固定。設定は localStorage 'roman.headLook'（既定オン）。酔いやすい人向けにタイトルと一時停止画面で切り替えられる。
export const LOOK = {
  turnYaw: 0.34, turnPitch: 0.2,   // 機体の角速度(rad/s)→首の角度(rad)。旋回の先を見る量
  maxYaw: 0.42, maxUp: 0.3, maxDown: 0.45,   // 首の角度の上限（約24°・17°・26°）
  drift: 0.45, driftMin: 60,       // FA OFF で横滑りしているとき、進む向きを見る重み・最低速度(m/s)
  land: 0.6, landDown: 0.12,       // 着艦：目標（航路点・甲板）を見る重み・少し下を見る角度
  rate: 3.2,                       // 首が目標の角度に追いつく速さ（小さいほどゆっくり）
  blend: 2.5,                      // オン・オフを切り替えたときのなめらかさ
  visorLag: 26, visorMax: 16,      // バイザー表示の遅れ（px／首の角速度 rad/s）と上限(px)
};
const KEY = 'roman.headLook';
const _v = new THREE.Vector3(), _q = new THREE.Quaternion();

export class HeadLook {
  constructor() {
    this.on = true;
    try { this.on = localStorage.getItem(KEY) !== '0'; } catch (e) { /* */ }
    this.k = this.on ? 1 : 0;       // オンの度合い（切り替えをなめらかに）
    this.yaw = 0; this.pitch = 0;   // 首の角度（オンの度合いを掛ける前）
    this.outYaw = 0; this.outPitch = 0;   // 実際に使う首の角度
    this.visorX = 0; this.visorY = 0;     // バイザー表示のずれ(px)
    this.listeners = [];
  }
  set(on) {
    this.on = !!on;
    try { localStorage.setItem(KEY, this.on ? '1' : '0'); } catch (e) { /* */ }
    for (const f of this.listeners) f(this.on);
  }
  toggle() { this.set(!this.on); return this.on; }
  onChange(f) { this.listeners.push(f); }

  /**
   * @param dt 経過秒（一時停止中は 0）
   * @param pl 自機（pos・quat・vel・angVel・speed・drift・flip）
   * @param o.active 飛行中・着艦中だけ true（タイトル・出撃準備・発艦は正面）
   * @param o.target 着艦中に見る点（ワールド座標）。null なら旋回・横滑りの先を見る
   * @param o.rolling 着艦して甲板を走っている・止まった
   */
  update(dt, pl, { active = false, target = null, rolling = false, track = null, trackMax = 1.3 } = {}) {
    let ty = 0, tp = 0;
    // [2026-12-14] 本人「常に砲台の方にカメラを向けるようにして」：track を渡すと、首の設定に関係なくその方を見る（大きく首を振る。真後ろ近くは向けない）
    if (active && track) {
      _v.copy(track).sub(pl.pos).applyQuaternion(_q.copy(pl.quat).invert());
      ty = clamp(Math.atan2(-_v.x, -_v.z), -trackMax, trackMax); tp = clamp(Math.atan2(_v.y, Math.hypot(_v.x, _v.z)), -0.9, 0.9);   // [2026-12-16] trackMax：撃たれたハルを追うときは後ろ寄りまで
      this.yaw = damp(this.yaw, ty, LOOK.rate, dt); this.pitch = damp(this.pitch, tp, LOOK.rate, dt);
      this.k = damp(this.k, 1, LOOK.blend, dt); this.outYaw = this.yaw * this.k; this.outPitch = this.pitch * this.k;
      this.trackK = 1; return;
    }
    if (this.trackK) { this.trackK = 0; }
    if (active && rolling) tp = -LOOK.landDown * 0.6;
    else if (active && target) {
      _v.copy(target).sub(pl.pos).applyQuaternion(_q.copy(pl.quat).invert());
      if (-_v.z > 1) { ty = Math.atan2(-_v.x, -_v.z) * LOOK.land; tp = Math.atan2(_v.y, Math.hypot(_v.x, _v.z)) * LOOK.land; }
      tp -= LOOK.landDown;
    } else if (active && !pl.flip) {   // クイックターン中は首を正面に戻す（速く回りすぎて酔いやすいので）
      ty = pl.angVel.y * LOOK.turnYaw; tp = pl.angVel.x * LOOK.turnPitch;
      if (pl.drift && pl.speed > LOOK.driftMin) {
        _v.copy(pl.vel).applyQuaternion(_q.copy(pl.quat).invert());
        if (-_v.z > 1) { ty += Math.atan2(-_v.x, -_v.z) * LOOK.drift; tp += Math.atan2(_v.y, Math.hypot(_v.x, _v.z)) * LOOK.drift; }
      }
    }
    ty = clamp(ty, -LOOK.maxYaw, LOOK.maxYaw); tp = clamp(tp, -LOOK.maxDown, LOOK.maxUp);
    const py = this.outYaw, pp = this.outPitch;
    this.yaw = damp(this.yaw, ty, LOOK.rate, dt); this.pitch = damp(this.pitch, tp, LOOK.rate, dt);
    this.k = damp(this.k, this.on ? 1 : 0, LOOK.blend, dt);
    if (!this.on && this.k < 0.002) this.k = 0;
    this.outYaw = this.yaw * this.k; this.outPitch = this.pitch * this.k;
    // バイザー：頭が回ると表示がほんの少し遅れてついてくる（左を向く→表示は右にずれて戻る）
    const ry = dt > 0 ? (this.outYaw - py) / dt : 0, rp = dt > 0 ? (this.outPitch - pp) / dt : 0;
    const M = LOOK.visorMax;
    this.visorX = damp(this.visorX, clamp(ry * LOOK.visorLag, -M, M), 10, dt);
    this.visorY = damp(this.visorY, clamp(rp * LOOK.visorLag, -M, M), 10, dt);
  }
  reset() { this.yaw = this.pitch = this.outYaw = this.outPitch = this.visorX = this.visorY = 0; }
}

/** 首の動きのボタン列（オン・オフ）。el に入れる */
export function headLookButtons(el, head, en = false) {   // en：タイトル画面は英語（2026-12-14 ノラ）
  el.innerHTML = en
    ? '<span>Head motion:</span><button type="button" data-v="1">ON</button><button type="button" data-v="0">OFF</button>'
      + '<em>ON = the view turns toward where you turn and toward the deck when landing (sights and enemy marks stay with the craft, speed and ammo follow your head). Turn it OFF if you get motion sick</em>'
    : '<span>首の動き：</span><button type="button" data-v="1">オン</button><button type="button" data-v="0">オフ</button>'
    + '<em>オン＝旋回の先や着艦する甲板の方を自然に見ます（照準・敵の印は機体側、速度や残りの弾は頭についてきます）。酔いやすい人はオフ</em>';
  el.addEventListener('click', (e) => e.stopPropagation());   // 一時停止画面：触っても再開しない
  const sync = () => el.querySelectorAll('button').forEach(b => b.classList.toggle('sel', (b.dataset.v === '1') === head.on));
  el.querySelectorAll('button').forEach(b => b.addEventListener('click', (e) => { e.stopPropagation(); head.set(b.dataset.v === '1'); }));
  head.onChange(sync); sync();
}
