import * as THREE from 'three';
import { clamp, damp, moveTowards } from './util.js';

const _sd = new THREE.Vector3();   // [2026-12-14] 横のスラスター用
const _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _t = new THREE.Vector3();
const _dq = new THREE.Quaternion(), _iq = new THREE.Quaternion();
const _sr = new THREE.Vector3(), _su = new THREE.Vector3(), _sw = new THREE.Vector3(), _sf = new THREE.Vector3(), _sh = new THREE.Vector3(), _sq = new THREE.Quaternion();   // [2026-12-14] スマホの巡航の旋回用

export const FLIGHT = {
  pitchRate: 1.75, yawRate: 1.15, rollRate: 3.3, steerYaw: 1.25, steerBank: 0.87,   // steer*：スマホの巡航（左スティックの方向へ曲がる）の旋回の速さ・傾き [2026-12-14]
  minSpeed: 50, cruiseSpeed: 300, boostSpeed: 800, brakeSpeed: 25,
  nitroSpeed: 1250, nitroAccel: 1100, nitroTime: 3, nitroRecharge: 12,
  nitroGrazeGain: 0.25, nitroRazorGain: 0.4,   // [2026-12-18] 本人「オブジェクトをギリギリ避けるとブーストゲージ回復」：すれすれ1回で1/4、RAZOR（2.5m未満）で4割溜まる。噴射中でも溜まる（続けて使える）
  // [2026-12-18] 本人「ニトロという言葉やめて　ニトロ風と言ったはず。ブーストでいい」：画面ではブースト。コード内の名前（nitro*）は旧名のまま
  // [2026-12-15] オービットの A＝急加速：3秒だけ RT 全開より一段速く。使うとゲージが空になり、12秒で溜まる
  rollTime: 0.55, rollKick: 75, rollShift: 100,   // [2026-12-15] ロールオーバーで横へずれる距離（m）。本人「目の前の隕石一つ分ズレてほしい」（大きい岩は差し渡し約40〜140m）
  sideSpeed: 170, sideAccel: 900,   // [2026-12-15] 巡航の LB/RB 押し続け：前進したまま横へ滑る速さ(m/s)・寄せる強さ
  // translation (FA ON = nose-following; FA OFF = inertial drift)
  latDamp: 2.3,        // FA ON: sideways velocity decay /s (smaller = slides more)
  accelUp: 150, accelDown: 100, boostAccel: 520, brakeAccel: 300, boostKick: 70,
  driftBoostAccel: 480, driftThrust: 90, driftMax: 1000,
  // MS形態（人型）: 向きと移動を分けて操る
  msPitchRate: 2.3, msYawRate: 2.3,
  msDashSpeed: 520, msDashAccel: 3200,   // [2026-12-14] 本人「人型のときは左右スラスターの出力をかなり上げて瞬時に目の前の隕石を左右に避けられるように」：加速 1100→3200、速さ 460→520   // [2026-12-11] MS形態：左右スラスターで高速に横移動。組み替え後はパッドの LT/RT（押し込み量で強さ）・キーボードの 1/3
  msRollRate: 2.4,                        // [2026-12-11] MS形態のロール（パッドの LB/RB・キーボードの Q/E）を戻した
  // [2026-12-12 試遊] トリガーを最大まで引くと、横移動はクイックブースト並み（目標の速さ・加速を上げる）。途中までは今まで通り押し込み量に比例
  msDashFullSpeed: 700, msDashFullAccel: 5200, msDashFullFrom: 0.85,
  // [2026-12-12 試遊] ロールにもスラスターの推進力：押し続けると回る速さが msRollThrust 倍まで上がる（msRollSpool 秒で）
  msRollThrust: 1.8, msRollSpool: 0.35,
  msFwdMax: 260, msRevMax: 110, msSlideMax: 340, msAccel: 240, msSideAccel: 2600,   // [2026-12-14] 左スティック・A/D の横滑りも強く：速さ 170→340、横向きだけ加速 2600（前後は 240 のまま）
  msBoostSpeed: 650, msBoostAccel: 650,
  msBoostSide: 300,   // [2026-12-15] ブースト中の LT/RT：前への勢いはそのまま、横へ最大 約300m/s を足す
  qbSpeed: 260, qbTime: 0.12, qbCost: 0.08, qbCooldown: 0.15,
  kickSpeed: 400, kickRange: 40,   // [2026-12-09] 壁蹴りを易しく：届く距離 15→40m
  // 特注機（僚機より一世代新しい推進系）: ゲージは長持ち・すぐ戻る
  boostDrain: 0.11, boostRecharge: 0.5, boostLockRecharge: 0.3, boostResume: 0.3, unlimited: 1,   // [2026-12-12 試遊] ブースト・クイックブーストはし放題（ゲージを減らさない）
  flipTime: 0.35, transformTime: 0.5,
  // [2026-12-12] 自機の動き：ボタンは増やさない
  dodgeTap: 0.22,   // 巡航のクイック回避：ブーストをこの秒数より短く押して離すと、左スティックの向きへ横滑り
  dodgeTilt: 0.45,  //   スティックをこれ以上倒しているときだけ
  dodgeDist: 70, dodgeTime: 0.28, dodgeCool: 0.35,   //   滑る距離(m)・かかる時間・次に出せるまで(秒)
  turnTime: 0.45,
  slideTime: 1.4, slideLat: 0.25, slideDecel: 0.5,   // ブーストを離した後の慣性の滑り：秒数・横の減速の倍率・前の減速の倍率（小さいほど滑る）   // クイックターン（右スティック押し込み）：180°振り向く時間。巡航・MS どちらでも
};
export const FLIGHT_DEFAULT = { ...FLIGHT };
/** トリガーを最大近くまで引いた度合い（0..1）。msDashFullFrom から 1 で 0→1 */
export function dashFull(d) { const a = Math.abs(d || 0), f = FLIGHT.msDashFullFrom; return a <= f ? 0 : Math.min(1, (a - f) / (1 - f)); }

export class Player {
  constructor() {
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.quat = new THREE.Quaternion();
    this.angVel = new THREE.Vector3(); this.prevVel = new THREE.Vector3();
    this.accelLocal = new THREE.Vector3(); this.accelSm = new THREE.Vector3();
    this.reset();
  }
  reset() {
    this.vel.set(0, 0, 0); this.prevVel.set(0, 0, 0); this.angVel.set(0, 0, 0); this.accelLocal.set(0, 0, 0); this.accelSm.set(0, 0, 0);
    this.throttle = 0.65; this.boost = 1; this.boostLock = false; this.boostDelay = 0; this.boosting = false; this.brake = false;
    this.form = 'cruise'; this.xf = null; this.qb = null; this.qbCd = 0; this.flip = null; this.flipCd = 0; this.holdT = 0;
    this.boostDir = new THREE.Vector3(0, 0, -1);
    this.drift = false; this.shield = 100; this.hull = 100; this.sinceHit = 99;
    this.roll = { t: 0, dir: 0, on: false, cd: 0 };
    this.g = 1; this.gSustain = 0; this.vibration = 0; this.events = [];
  }
  get fwd() { return _f.set(0, 0, -1).applyQuaternion(this.quat); }
  get speed() { return this.vel.length(); }

  /** 入力から MS 形態の移動方向（ワールド）を out に入れる。入力がなければ機首方向 */
  inputDir(inp, out) {
    out.set(inp.slideX + (inp.dash || 0), inp.slideY, -inp.fwd + inp.rev);
    if (out.lengthSq() < 0.04) out.set(0, 0, -1);
    return out.normalize().applyQuaternion(this.quat);
  }

  /** クイックブースト。kick={n} を渡すと壁蹴り（ゲージ消費なし・強い）。成功で 'qb' / 'kick' */
  /** [2026-12-12] 巡航のクイック回避：dir（世界の向き）へ横滑り。成功で true */
  dodge(dir) {
    const F = FLIGHT;
    if (this.form !== 'cruise' || this.xf || this.cdodge || (this.dodgeCd || 0) > 0) return false;
    this.cdodge = { dir: dir.clone().normalize(), left: F.dodgeTime }; this.dodgeCd = F.dodgeTime + F.dodgeCool;
    this.events.push('dodge'); return true;
  }
  quickBoost(dir, kick) {
    const F = FLIGHT;
    if (this.form !== 'ms' || this.xf || this.qbCd > 0) return null;
    let sp;
    if (kick) { const vn = this.vel.dot(kick.n); if (vn < 0) this.vel.addScaledVector(kick.n, -vn); sp = F.kickSpeed; }
    else { if (this.boostLock || this.boost < F.qbCost) return null; if (!F.unlimited) this.boost -= F.qbCost; this.boostDelay = 0.6; sp = F.qbSpeed; }
    this.qb = { dir: dir.clone(), acc: sp / F.qbTime, t: F.qbTime };
    this.qbCd = F.qbCooldown;
    return kick ? 'kick' : 'qb';
  }

  startRoll(dir) {
    if (this.form !== 'cruise' || this.xf) return false;
    if (this.roll.on || this.roll.cd > 0) return false;
    this.roll.on = true; this.roll.t = 0; this.roll.dir = dir; this.roll.cd = 0.25;
    // [2026-12-15] 横への蹴り（速さ）は弱まって約50mしかずれず、回るだけに見えた。始めた時の機体の横向きへ、回る間に rollShift ぶん位置を直接ずらす（前進の速さはそのまま）
    this.roll.side = (this.roll.side || new THREE.Vector3()).set(1, 0, 0).applyQuaternion(this.quat).multiplyScalar(-dir);
    this.roll.moved = 0;
    return true;
  }

  /** inp: Input.out（形態ごとに読み替え済み） */
  update(dt, inp) {
    const F = FLIGHT;
    this.events.length = 0;
    // ---- 変形（0.5秒。その間は推力なし・旋回半減）
    if (inp.xform && !this.xf && !this.roll.on && !this.flip) { this.xf = { t: 0, to: this.form === 'ms' ? 'cruise' : 'ms' }; this.events.push('xformStart'); }
    if (this.xf) { this.xf.t += dt; if (this.xf.t >= F.transformTime) { this.form = this.xf.to; this.xf = null; this.events.push('xformEnd'); } }
    const ms = this.form === 'ms', xfK = this.xf ? 0.5 : 1;
    this.throttle = clamp(this.throttle + inp.throttleDelta * dt * 0.6, 0, 1);
    // [2026-12-14 試遊] スマホの巡航：右スティック上下で速さ。触った時の速さを基準に、上へ倒すほど速く・下へ倒すほど遅く（離すとその速さのまま）
    if (inp.thrSet != null && !ms) this.throttle = clamp(inp.thrSet, 0, 1);   // [2026-12-15] 巡航（Xbox）：RT を引いた量がそのまま速さ
    if (inp.thrStick != null) { if (this._thrBase == null) this._thrBase = this.throttle; this.throttle = clamp(this._thrBase + inp.thrStick * 0.75, 0, 1); } else this._thrBase = null;
    this.qbCd -= dt; this.flipCd -= dt;
    // ---- boost gauge（MS形態は「押し続け」0.18秒以上でブースト）
    this.holdT = inp.boost ? this.holdT + dt : 0;
    // [2026-12-15] A の急加速（画面ではブースト、コード名 nitro）：ゲージが満タンなら3秒の急加速。その間はブースト扱い（噴射・音・視野）で、ブーストのゲージは減らさない
    if (this.nitroGauge == null) { this.nitroGauge = 1; this.nitroT = 0; }
    if (this.nitroT > 0) { this.nitroT = Math.max(0, this.nitroT - dt); if (ms || this.xf) this.nitroT = 0; }
    else this.nitroGauge = Math.min(1, this.nitroGauge + dt / F.nitroRecharge);
    if (inp.nitro && !ms && !this.xf && this.nitroT <= 0 && this.nitroGauge >= 1) { this.nitroT = F.nitroTime; this.nitroGauge = 0; this.events.push('nitroStart'); }
    const nitro = this.nitroT > 0;
    const wantBoost = nitro || ((ms ? this.holdT > 0.18 : inp.boost) && !this.boostLock && this.boost > 0 && !this.xf);
    if (!wantBoost && this.boosting && !ms) this.slideT = F.slideTime;   // [2026-12-12] ブーストを離した直後はしばらく慣性で滑る
    this.slideT = Math.max(0, (this.slideT || 0) - dt); const sk = this.slideT > 0 ? this.slideT / F.slideTime : 0;
    if (wantBoost && !this.boosting) { (this.boostLocal || (this.boostLocal = new THREE.Vector3())).set(0, 0, -1); this.events.push('boostStart'); if (!ms) this.vel.addScaledVector(this.fwd, F.boostKick); }
    this.boosting = wantBoost;
    if (this.boosting && !nitro) { if (!F.unlimited) this.boost -= dt * F.boostDrain; this.boostDelay = 0.5; if (this.boost <= 0) { this.boost = 0; this.boostLock = true; this.events.push('overheat'); } }
    else { this.boostDelay -= dt; if (this.boostDelay <= 0) this.boost = Math.min(1, this.boost + dt * (this.boostLock ? F.boostLockRecharge : F.boostRecharge)); if (this.boostLock && this.boost > F.boostResume) this.boostLock = false; }
    this.brake = !ms && inp.brake;

    // ---- rotation
    let tp, ty, tr, resp;
    this.rollHold = ms && inp.roll ? Math.min(F.msRollSpool, (this.rollHold || 0) + dt) : 0;
    if (ms) { tp = inp.pitch * F.msPitchRate; ty = inp.yaw * F.msYawRate; tr = inp.roll * F.msRollRate * (1 + (F.msRollThrust - 1) * (this.rollHold / F.msRollSpool)); resp = 12; }   // [2026-12-11] MS形態もロールあり（LB/RB・Q/E）
    else {
      tp = inp.pitch * F.pitchRate; ty = inp.yaw * F.yawRate; tr = inp.roll * F.rollRate; resp = 7;
      if (inp.steer) {
        // [2026-12-14 試遊] スマホの巡航：左右に倒すと、その方向へ水平に曲がる（世界の上下軸まわりの回転を機体の向きに直して足す）。
        //   機体は曲がる方向へ自動で傾き（最大50°）、離すと水平に戻る
        const sx = inp.steerX || 0, sy = inp.pitch || 0;
        _sr.set(1, 0, 0).applyQuaternion(this.quat); _su.set(0, 1, 0).applyQuaternion(this.quat);
        const bank = Math.atan2(_sr.y, _su.y), want = -sx * F.steerBank;
        tr = clamp((want - bank) * 2.5, -1, 1) * F.rollRate;
        // 上下も世界の水平な左右軸まわりに（傾いていても、上へ倒せば上へ）。機首が真上・真下に近いときは機体の軸のまま
        _sf.set(0, 0, -1).applyQuaternion(this.quat); _sh.set(-_sf.z, 0, _sf.x); const hl = _sh.length();
        _sw.set(0, -sx * F.steerYaw, 0);
        if (hl > 0.15) { _sw.addScaledVector(_sh, sy * F.pitchRate / hl); tp = 0; }
        _sw.applyQuaternion(_sq.copy(this.quat).invert());
        tp += _sw.x; ty += _sw.y;
      }
      if (this.boosting) { tp *= 0.72; ty *= 0.72; }
      if (this.brake) { tp *= 1.2; ty *= 1.2; }
      if (this.drift) { tp *= 1.12; ty *= 1.12; }
    }
    tp *= xfK; ty *= xfK; tr *= xfK;
    // AMBAC反転: 手足の反動でその場で180°向き直る（進む向きはそのまま）
    if (inp.flip && !this.flip && this.flipCd <= 0 && !this.xf && !this.roll.on) { this.flip = { t: 0 }; this.events.push('flip'); }   // [2026-12-12] クイックターン：巡航でも使える
    this.angVel.x = damp(this.angVel.x, tp, resp, dt);
    if (this.flip) {
      this.flip.t += dt; const T = ms ? F.flipTime : F.turnTime, u = clamp(this.flip.t / T, 0, 1);
      this.angVel.y = (Math.PI * Math.PI / (2 * T)) * Math.sin(Math.PI * u);
      if (u >= 1) { this.flip = null; this.flipCd = 0.4; this.angVel.y = 0; }
    } else this.angVel.y = damp(this.angVel.y, ty, resp, dt);
    this.roll.cd -= dt;
    if (this.roll.on) {
      this.roll.t += dt; const T = F.rollTime;
      const u = clamp(this.roll.t / T, 0, 1);
      this.angVel.z = this.roll.dir * (Math.PI * 2 / T) * (Math.PI / 2) * Math.sin(Math.PI * u);
      if (u >= 1) { this.roll.on = false; this.roll.cd = 0.35; this.angVel.z = 0; }
    } else this.angVel.z = damp(this.angVel.z, tr, ms ? 10 : 9, dt);
    const ang = this.angVel.length() * dt;
    if (ang > 1e-7) { _t.copy(this.angVel).normalize(); _dq.setFromAxisAngle(_t, ang); this.quat.multiply(_dq).normalize(); }

    // ---- translation
    const fwd = _f.set(0, 0, -1).applyQuaternion(this.quat);
    this.prevVel.copy(this.vel);
    if (this.qb) { this.vel.addScaledVector(this.qb.dir, this.qb.acc * Math.min(dt, this.qb.t)); this.qb.t -= dt; if (this.qb.t <= 0) this.qb = null; }
    if (ms) {
      // 目標速度: 左スティック/WASD のスライド＋前進・逆噴射。ブースト中は入力方向へ高速
      // [2026-12-14] 本人「方向キーを倒しながらブーストしたら、スティックを離しても同方向にブースト維持。方向を再入力したらその方向に変更」：
      //   ブースト中は最後に入れた向き（機体から見た向き）を覚えておき、手を離してもその向きへ。新しく倒したらその向きに替える
      if (this.boosting) {
        const bl = this.boostLocal || (this.boostLocal = new THREE.Vector3(0, 0, -1));
        _t.set(inp.slideX, inp.slideY, -inp.fwd + inp.rev);   // [2026-12-15] LT/RT はブーストの向きを変えず、下で横に足す
        if (_t.lengthSq() >= 0.04) bl.copy(_t).normalize();
        this.boostDir.copy(bl).applyQuaternion(this.quat);
      }
      if (!this.xf) {
        let acc;
        if (this.boosting) { _u.copy(this.boostDir).multiplyScalar(F.msBoostSpeed); acc = F.msBoostAccel; if (inp.dash) _u.addScaledVector(_sd.set(1, 0, 0).applyQuaternion(this.quat), Math.max(-1, Math.min(1, inp.dash)) * F.msBoostSide); }
        else {
          const dash = inp.dash || 0;   // [2026-12-11] 左右スラスター（LT/RT・1/3）。右が＋、パッドは押し込み量で強さが変わる
          const dk = dashFull(dash);   // 0..1：最大まで引いたぶん
          _u.set(dash ? Math.sign(dash) * (Math.abs(dash) * F.msDashSpeed + dk * (F.msDashFullSpeed - F.msDashSpeed)) : inp.slideX * F.msSlideMax, inp.slideY * F.msSlideMax, -inp.fwd * F.msFwdMax + inp.rev * F.msRevMax).applyQuaternion(this.quat);
          acc = dash ? F.msDashAccel + dk * (F.msDashFullAccel - F.msDashAccel) : F.msAccel;
        }
        if (!this.drift) {
          // FA ON: 姿勢制御が目標速度へ寄せる（手を離せば止まる）。クイックブースト中は寄せない
          if (!this.qb) {
            _r.copy(_u).sub(this.vel);
            // [2026-12-14] 横（機体の左右）だけは強いスラスターで一気に寄せる。前後・上下はこれまでどおり
            if (!this.boosting || inp.dash) { _sd.set(1, 0, 0).applyQuaternion(this.quat); const lat = _r.dot(_sd), ls = Math.max(acc, F.msSideAccel) * dt, dv = Math.max(-ls, Math.min(ls, lat)); this.vel.addScaledVector(_sd, dv); _r.addScaledVector(_sd, -lat); }
            const l = _r.length(), st = acc * dt; if (l > 1e-6) this.vel.addScaledVector(_r, Math.min(1, st / l));
          }
        } else {
          // FA OFF: 入力はそのまま推力。止める力は働かない
          if (this.boosting) { this.vel.addScaledVector(this.boostDir, F.msBoostAccel * dt); if (inp.dash) { _sd.set(1, 0, 0).applyQuaternion(this.quat); const k = Math.max(-1, Math.min(1, inp.dash)); if (this.vel.dot(_sd) * Math.sign(k) < Math.abs(k) * F.msBoostSide) this.vel.addScaledVector(_sd, k * F.msDashAccel * dt); } }
          else { _r.set(inp.slideX + (inp.dash || 0) * 3, inp.slideY, -inp.fwd + inp.rev); if (_r.lengthSq() > 1) _r.normalize(); this.vel.addScaledVector(_r.applyQuaternion(this.quat), (inp.dash ? F.msDashAccel + dashFull(inp.dash) * (F.msDashFullAccel - F.msDashAccel) : F.msAccel) * dt); }
          const s = this.vel.length(); if (s > F.driftMax) this.vel.multiplyScalar(F.driftMax / s);
        }
      }
    } else if (!this.drift) {
      const target = this.nitroT > 0 ? F.nitroSpeed : this.brake ? F.brakeSpeed : this.boosting ? F.boostSpeed : F.minSpeed + this.throttle * (F.cruiseSpeed - F.minSpeed);
      const vF = this.vel.dot(fwd);
      _t.copy(this.vel).addScaledVector(fwd, -vF); // lateral
      const acc = this.xf ? 0 : this.nitroT > 0 ? F.nitroAccel : this.boosting ? F.boostAccel : this.brake ? F.brakeAccel : vF < target ? F.accelUp : F.accelDown * (1 - sk * (1 - F.slideDecel));
      const nvF = moveTowards(vF, target, acc * dt);
      _t.multiplyScalar(Math.exp(-(this.brake ? F.latDamp * 1.4 : this.roll.on ? F.latDamp * 0.35 : F.latDamp * (1 - sk * (1 - F.slideLat))) * dt));
      if (inp.side && !this.roll.on && !this.xf) {   // [2026-12-15] LB/RB 押し続け：前進の速さはそのまま、機体の右（＋）・左（−）へ横滑り
        _sr.set(1, 0, 0).applyQuaternion(this.quat); const vL = _t.dot(_sr);
        _t.addScaledVector(_sr, moveTowards(vL, inp.side * F.sideSpeed, F.sideAccel * dt) - vL);
      }
      this.vel.copy(fwd).multiplyScalar(nvF).add(_t);
    } else if (!this.xf) {
      if (this.boosting) this.vel.addScaledVector(fwd, F.driftBoostAccel * dt);
      else if (inp.thrust) this.vel.addScaledVector(fwd, F.driftThrust * dt);
      if (this.brake) this.vel.multiplyScalar(Math.exp(-1.5 * dt));
      const s = this.vel.length(); if (s > F.driftMax) this.vel.multiplyScalar(F.driftMax / s);
    }
    this.pos.addScaledVector(this.vel, dt);
    if (this.roll.side && this.roll.moved != null) {   // ロールオーバーの横ずれ：はじめ速く、終わりはゆっくり
      const u = clamp(this.roll.t / F.rollTime, 0, 1), m = F.rollShift * (1 - (1 - u) * (1 - u));
      this.pos.addScaledVector(this.roll.side, m - this.roll.moved); this.roll.moved = m;
      if (u >= 1 || !this.roll.on) this.roll.moved = null;
    }
    this.dodgeCd = Math.max(0, (this.dodgeCd || 0) - dt);
    if (this.cdodge) {   // 横滑り：はじめ速く、終わりはゆっくり
      const d = this.cdodge, T = F.dodgeTime, u0 = 1 - d.left / T, st = Math.min(dt, d.left); d.left -= st; const u1 = 1 - d.left / T;
      const e = (u) => 1 - (1 - u) * (1 - u);
      this.pos.addScaledVector(d.dir, F.dodgeDist * (e(u1) - e(u0)));
      if (d.left <= 0) this.cdodge = null;
    }
    this.postStep(dt);
  }

  /** shared by scripted motion (catapult, autopilot) */
  postStep(dt) {
    if (dt <= 0) return;
    _t.copy(this.vel).sub(this.prevVel).divideScalar(dt);
    const al = _t.length(); if (al > 600) _t.multiplyScalar(600 / al); // 瞬間的な蹴りで計器・頭の揺れが振り切れないように
    // centripetal from rotation of the velocity vector is included automatically
    this.accelSm.lerp(_t, 1 - Math.exp(-12 * dt));
    _iq.copy(this.quat).invert();
    this.accelLocal.copy(this.accelSm).applyQuaternion(_iq);
    const a = this.accelSm.length();
    this.g = damp(this.g, 1 + a / 32, 6, dt);
    // positive load (pulling up) -> blackout pressure
    const load = this.accelLocal.y / 32;
    this.gSustain = clamp(this.gSustain + (load > 6 ? (load - 6) * 0.25 : -0.6) * dt, 0, 1);
    this.vibration = damp(this.vibration, this.boosting || this.qb ? 1 : this.xf ? 0.8 : this.brake ? 0.4 : 0.05, 8, dt);
    this.sinceHit += dt;
    if (this.sinceHit > 4 && this.shield < 100) this.shield = Math.min(100, this.shield + dt * 14);
  }

  damage(amount) {
    this.sinceHit = 0;
    const s = Math.min(this.shield, amount);
    this.shield -= s; amount -= s;
    this.hull = Math.max(0, this.hull - amount * 0.8);
  }
}
