import * as THREE from 'three';
import { clamp, damp } from './util.js';
import { Trail } from './fx.js';
import { poseMS } from './ms.js';
import { poseFlier, setShownForm } from './flier.js';   // [G40]
import { RIN } from './rin_sniper.js'; // [G8]

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _a = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _up = new THREE.Vector3();
const _cp = new THREE.Vector3(), _sl = new THREE.Vector3(), _off = new THREE.Vector3(), _mq = new THREE.Quaternion(), _ax = new THREE.Vector3();

// [2026-12-13] 僚機の性格（main.js で role を付ける）
//   移動中（初回任務のように目的地へ向かうとき＝任務中か、自機が速いとき）：ハルは自機の少し前、リンは後ろに付く
//   ハル：回避が得意。空中を泳ぐように、横転・宙返り・背面のひねりを多用する（見た目と隊形の位置の揺らぎだけ。当たり判定や任務の動きは変えない）
export const WING = {
  travelSpeed: 450,                        // 自機がこれより速い（または任務中）と「移動中」の並びにする
  // [2026-12-15] 本人「ハルもリンも主人公機の視界にいるようにして、リンも遅れ進む設定なし、ハルとリンが左右の視界内にいる感じに。どのミッションでも」：
  //   ふだんの隊形（main.js の slot）も移動中も、自機の前の左（ハル）・右（リン）。後ろに付く並びはやめた
  travelSlot: { haru: [-45, 4, -120], rin: [45, 4, -120] },   // 移動中の位置（自機基準。-Z が前）。元は ハル [-30,6,-85]・リン [28,-8,75]
  acroGap: [3.5, 7.5],                     // ハルが次の曲芸を始めるまでの秒（この範囲でばらつく）
  roll: { T: 1.3, r: 9 },                  // 横転（バレルロール）：時間・ねじれの半径(m)
  loop: { T: 2.4, r: 28 },                 // 小さな宙返り：時間・半径(m)
  swim: { T: 2.8, sway: 16 },              // 背面へひねって戻る（泳ぐような揺れ）：時間・横の揺れ(m)
  swayRoll: 0.22,                          // ハルが普段からゆらゆら揺れる傾き(rad)
};
const ease = (t) => t - Math.sin(2 * Math.PI * t) / (2 * Math.PI);   // 0→1、始めと終わりがゆっくり

export class Wingman {
  constructor(scene, model, slot, name, trailColor) {
    this.model = model; this.slot = slot; this.name = name;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.quat = new THREE.Quaternion();
    this.state = 'docked'; this.t = 0; this.bank = 0; this.prevVel = new THREE.Vector3();
    this.showForm = 'ms'; this.st = { mode: 'crouch', angVel: null, boost: false, brake: false, throttle: 0, speed: 0 };   // [G40] showForm は main.js が自機の形に合わせて入れる
    scene.add(model);
    this.trails = model.userData.nozzles.main.map(() => new Trail(scene, 20, 0.3, trailColor));
    this.thr = 0.5; this.prevQ = new THREE.Quaternion(); this.av = new THREE.Vector3(); this.accel = 0;
    this.role = null; this.travelK = 0; this.snipeK = 0; this.baseQ = new THREE.Quaternion(); this.acro = null; this.acroT = 4; this.wasDodge = false; // [G8]
  }
  /** [2026-12-13] ハルの曲芸を始める。kind：'roll'・'loop'・'swim'、dir：向き（±1） */
  startAcro(kind, dir = Math.random() < 0.5 ? -1 : 1, why = 'acro') { this.acro = { kind, t: 0, T: WING[kind].T, dir }; if (this.onAcro) this.onAcro(kind, why); }   // [2026-12-13] why：'acro'（気まぐれ）・'dodge'（射線をよけた）。無線は main.js が間引いて鳴らす
  /** 曲芸の今の姿勢（自機の向きに対する回転）と位置のずれ（自機基準）。終われば null に戻す */
  _acroStep(dt) {
    const a = this.acro; if (!a) { _mq.identity(); _off.set(0, 0, 0); return; }
    a.t += dt; const u = Math.min(1, a.t / a.T), e = ease(u), th = 2 * Math.PI * e;
    if (a.kind === 'roll') {        // 進む向きを軸に1回転しながら、小さく螺旋を描く
      _mq.setFromAxisAngle(_ax.set(0, 0, -1), a.dir * th); const r = WING.roll.r;
      _off.set(a.dir * r * Math.sin(th), r * (1 - Math.cos(th)), 0);
    } else if (a.kind === 'loop') { // 機首を上げて小さく1回転（隊形の位置を中心に上へ・後ろへ回って戻る）
      _mq.setFromAxisAngle(_ax.set(1, 0, 0), th); const r = WING.loop.r;
      _off.set(0, r * (1 - Math.cos(th)), -r * Math.sin(th));
    } else {                        // 背面までひねって、横へ泳ぐように揺れて戻る
      const s = Math.sin(Math.PI * u);
      _mq.setFromAxisAngle(_ax.set(0, 0, -1), a.dir * Math.PI * s * s); _off.set(a.dir * WING.swim.sway * Math.sin(2 * Math.PI * u), 4 * s, 0);
    }
    if (u >= 1) { this.acro = null; this.acroT = WING.acroGap[0] + Math.random() * (WING.acroGap[1] - WING.acroGap[0]); }
  }
  dock(x, z, y) { this.state = 'docked'; this.pos.set(x, y, z); this.vel.set(0, 0, 0); this.quat.identity(); this.t = 0; this.snipeK = 0; this.trails.forEach(t => t.reset()); } // [G8]
  launch() { this.state = 'launching'; this.t = 0; }
  /** [2026-12-16] 帰艦：隊形から、甲板の待機位置（x, z, y）へ自分で降りて止まる（ワープしない）。隊形中でなければ何もしない */
  park(x, z, y) { if (this.state !== 'formation') return false; this.state = 'park'; this.parkTo = new THREE.Vector3(x, y, z); this.parkHi = true; this.t = 0; this.acro = null; return true; }

  update(dt, player, field, camPos, foes = null) { // [G8]
    this.t += dt;
    if (this.state === 'launching') {
      const a = 165; this.vel.set(0, 0, -a * this.t); this.pos.z -= a * this.t * dt;
      this.thr = 1;
      if (this.t > 2.9) { this.state = "formation"; }
    } else if (this.state === 'park') {
      // まず待機位置の30m上へ（自機の頭の上を越える）、そこから真下へ降りる
      if (this.parkHi && _v2.copy(this.parkTo).setY(this.parkTo.y + 30).distanceTo(this.pos) < 10) this.parkHi = false;
      const d = _a.copy(this.parkTo); if (this.parkHi) d.y += 30; d.sub(this.pos); const dist = d.length() + (this.parkHi ? 30 : 0);
      this.vel.lerp(d.multiplyScalar(Math.min(70, 4 + dist * 0.9) / Math.max(dist, 1e-3)), 1 - Math.exp(-3 * dt));
      this.pos.addScaledVector(this.vel, dt);
      const hs = Math.hypot(this.vel.x, this.vel.z);   // 遠いうちは進む向きへ、近づいたら艦首（−Z）へ向く
      _q.setFromAxisAngle(_ax.set(0, 1, 0), hs > 4 && dist > 12 ? Math.atan2(-this.vel.x, -this.vel.z) : 0);
      this.quat.slerp(_q, 1 - Math.exp(-2.5 * dt));
      this.thr = clamp(this.vel.length() / 60, 0.2, 1);
      if (!this.parkHi && dist < 0.6 && this.vel.length() < 2.5) this.dock(this.parkTo.x, this.parkTo.z, this.parkTo.y);
    } else if (this.state === 'formation') {
      if (!this._fm) { this.baseQ.copy(this.quat); this.acro = null; }   // [2026-12-13] 任務の動きなどから隊形に戻ったとき、向きを引き継ぐ
      // [Claude追記 2026-12-09] レーザーのチャージ中・照射中は、隊形を大きく横・後ろへ開いて射線から退避する
      const A = this.avoid;
      this.brk = damp(this.brk || 0, A ? 1 : 0, A ? 3 : 0.8, dt);
      // [2026-12-13] 移動中は、ハルは少し前・リンは後ろの並びへなめらかに移る
      const ts = this.role && WING.travelSlot[this.role];
      this.travelK = damp(this.travelK, ts && (this.fast || player.vel.length() > WING.travelSpeed) && !A ? 1 : 0, 1.2, dt);
      // [G8] リンは射程内に敵がいる間、自機の後方500〜1000m（少し横・上）の狙撃位置へ滑らかに下がる
      let hasSnipeFoe = false; // [G8]
      if (this.role === 'rin' && foes && foes.length > 0) { // [G8]
        const r2 = RIN.range * RIN.range; // [G8]
        for (let i = 0; i < foes.length; i++) { // [G8]
          const f = foes[i]; // [G8]
          if (f && f.alive && !f.warden && f.state !== 'launch' && f.pos && f.pos.distanceToSquared(this.pos) <= r2) { hasSnipeFoe = true; break; } // [G8]
        } // [G8]
      } // [G8]
      this.snipeK = this.role === 'rin' ? damp(this.snipeK, hasSnipeFoe && !A ? 1 : 0, RIN.hangBackRate, dt) : 0; // [G8]
      _sl.copy(this.slot); if (ts && this.travelK > 0.001) _sl.lerp(_v2.fromArray(ts), this.travelK);
      if (this.snipeK > 0.001) _sl.lerp(_v2.fromArray(RIN.hangBack), this.snipeK); // [G8]
      _sl.x *= 1 + 3.0 * this.brk;   /* [2026-12-17] 見えている極太（半径90m）の外まで開く。元 1.8 */ _sl.y += 25 * this.brk * Math.sign(this.slot.x || 1); _sl.z += 60 * this.brk;
      // [2026-12-13] ハルの曲芸：位置のずれを隊形の位置に足す（姿勢は下で重ねる）
      const haru = this.role === 'haru';
      // [2026-12-15] 本人「ハルのアクロバットは、雲を貫いた後のイベント。しっとりのシーンなのに動くのはちょい微妙」：calm（main.js が雲を抜けた後の発見・帰還で立てる）の間は自分から曲芸を始めない
      if (haru) { if (!this.acro && !A && !this.calm && (this.acroT -= dt) <= 0) this.startAcro(['roll', 'loop', 'swim', 'roll'][Math.floor(Math.random() * 4)]); this._acroStep(dt); _sl.add(_off); }
      const tgt = _v.copy(_sl).applyQuaternion(player.quat).add(player.pos).addScaledVector(player.vel, 0.2 * (1 - Math.max(this.travelK, this.snipeK)));   // [G8] 移動中・狙撃待機中は先回りを消す
      const d = tgt.distanceTo(this.pos);
      const k = 2.2 + clamp(d / 150, 0, 6), c = 2 * Math.sqrt(k) * 0.95;
      _a.copy(tgt).sub(this.pos).multiplyScalar(k).addScaledVector(_v2.copy(this.vel).sub(player.vel), -c);
      // debris avoidance
      field.query(this.pos, 70, (it) => {
        const gap = field.dist(it, this.pos, _cp) - 9;
        if (gap < 45) {
          _v2.copy(this.pos).sub(_cp); const l = _v2.length() || 1;
          _a.addScaledVector(_v2, (1 - Math.max(gap, 0) / 45) * 900 / l);
        }
      });
      // 射線の筒（太さ＋余裕）の中にいたら、筒の外へ強く押し出す
      let dodge = false;
      if (A) {
        _v2.copy(this.pos).sub(A.P); const s = _v2.dot(A.D);
        if (s > -80) {
          _v2.addScaledVector(A.D, -s); let d = _v2.length(); const need = A.R + 70;
          if (d < need) { if (d < 1e-3) { _v2.set(Math.sign(this.slot.x || 1), 0, 0).applyQuaternion(player.quat); d = 1; } _a.addScaledVector(_v2, 2600 * (1 - d / need) / d); dodge = true; }
        }
      }
      // [2026-12-13] ハルは射線から逃げるとき、逃げる向きへ横転しながらかわす
      if (haru && dodge && !this.wasDodge && (!this.acro || this.acro.kind !== 'roll')) this.startAcro('roll', Math.sign(_v2.dot(_ax.set(1, 0, 0).applyQuaternion(player.quat))) || 1, 'dodge');
      this.wasDodge = dodge;
      const cap = dodge ? 2600 : (A || this.fast || this.snipeK > 0.01) ? 1100 : 700; // [G8]
      const al = _a.length(); if (al > cap) _a.multiplyScalar(cap / al);
      this.vel.addScaledVector(_a, dt);
      const s = this.vel.length(), vmax = (this.fast || this.snipeK > 0.01) ? 1000 : A ? 900 : 640;   // [G8] 狙撃位置への出入りでも遅れない
      // [2026-12-13] 上の行のコメントに入り込んで効いていなかった速さの上限を戻す。自機がもっと速いときは、それより少し速くまで出せる（置いていかれない）
      const vlim = Math.max(vmax, player.vel.length() * 1.2 + 60); if (s > vlim) this.vel.multiplyScalar(vlim / s);
      this.pos.addScaledVector(this.vel, dt);
      // orientation: player heading + bank into lateral accel
      const fwd = _v.set(0, 0, -1).applyQuaternion(player.quat);
      if (this.vel.lengthSq() > 400) fwd.lerp(_v2.copy(this.vel).normalize(), 0.35).normalize();
      const right = _v2.set(1, 0, 0).applyQuaternion(this.quat);
      const lat = _a.dot(right);
      this.bank = damp(this.bank, clamp(-lat / 220, -1.1, 1.1), 3, dt);
      const sway = haru ? WING.swayRoll * (this.calm ? 0.35 : 1) * Math.sin(this.t * 0.9) : 0;   // [2026-12-15] calm の間はゆれも小さく   // [2026-12-13] ハルは普段からゆらゆら
      _up.set(0, 1, 0).applyQuaternion(player.quat).applyAxisAngle(fwd, this.bank + sway);
      _m.lookAt(new THREE.Vector3(), fwd, _up); _q.setFromRotationMatrix(_m);
      this.baseQ.slerp(_q, 1 - Math.exp(-5 * dt));
      this.quat.copy(this.baseQ); if (haru && this.acro) this.quat.multiply(_mq);   // 曲芸の回転を機体の向きに重ねる
      this.thr = damp(this.thr, clamp(0.35 + _a.dot(fwd) / 300, 0.2, 1.3), 4, dt);
    }
    // [2026-12-11] 初回任務（mission_m1.js）：state が 'decoy'（囮）・'disabled'（止まった）・'towed'（曳航中）のときは、位置と向きを任務の側が動かす
    this.model.position.copy(this.pos); this.model.quaternion.copy(this.quat);
    // angular velocity estimate (for AMBAC posing)
    if (dt > 0) {
      _q.copy(this.prevQ).invert().multiply(this.quat);
      const ang = 2 * Math.acos(clamp(_q.w, -1, 1));
      if (ang > 1e-5) this.av.set(_q.x, _q.y, _q.z).normalize().multiplyScalar((_q.w < 0 ? -ang : ang) / dt); else this.av.set(0, 0, 0);
      this.prevQ.copy(this.quat);
    }
    this.accel = this.state === 'formation' ? _a.length() : 0;
    this._fm = this.state === 'formation';
    const mode = this.state === 'docked' ? 'crouch' : this.state === 'launching' ? 'launch' : (this.state === 'disabled' || this.state === 'towed') ? 'limp' : 'fly';
    const st = this.st; st.mode = mode; st.angVel = this.av; st.boost = this.thr > 1.05; st.brake = this.thr < 0.25; st.throttle = clamp(this.thr, 0, 1); st.speed = this.vel.length();
    poseMS(this.model, dt || 0.016, st);
    // [G40] 編隊中は自機と同じ形（巡航なら戦闘機）。任務の動き（囮・補給など）や発艦・停止中は人型
    const fl = this.model.userData.flier;
    const form = fl && this.state === 'formation' ? this.showForm : 'ms';
    setShownForm(this.model, form);
    if (form === 'cruise') poseFlier(fl, dt || 0.016, st);
    this.model.updateMatrixWorld();
    const on = this.state !== 'docked' && this.state !== 'lost' && this.state !== 'disabled' && this.state !== 'towed';
    const noz = form === 'cruise' ? fl.userData.nozzles.main : this.model.userData.nozzles.main;
    this.trails.forEach((tr, i) => { tr.intensity = on ? 0.16 : 0; tr.update(dt, noz[i].getWorldPosition(_v), camPos); });
  }
}
