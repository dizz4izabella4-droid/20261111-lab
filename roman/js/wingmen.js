import * as THREE from 'three';
import { clamp, damp } from './util.js';
import { Trail } from './fx.js';
import { poseMS } from './ms.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _a = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _up = new THREE.Vector3();
const _cp = new THREE.Vector3(), _sl = new THREE.Vector3();

export class Wingman {
  constructor(scene, model, slot, name, trailColor) {
    this.model = model; this.slot = slot; this.name = name;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.quat = new THREE.Quaternion();
    this.state = 'docked'; this.t = 0; this.bank = 0; this.prevVel = new THREE.Vector3();
    scene.add(model);
    this.trails = model.userData.nozzles.main.map(() => new Trail(scene, 20, 0.3, trailColor));
    this.thr = 0.5; this.prevQ = new THREE.Quaternion(); this.av = new THREE.Vector3(); this.accel = 0;
  }
  dock(x, z, y) { this.state = 'docked'; this.pos.set(x, y, z); this.vel.set(0, 0, 0); this.quat.identity(); this.t = 0; this.trails.forEach(t => t.reset()); }
  launch() { this.state = 'launching'; this.t = 0; }

  update(dt, player, field, camPos) {
    this.t += dt;
    if (this.state === 'launching') {
      const a = 165; this.vel.set(0, 0, -a * this.t); this.pos.z -= a * this.t * dt;
      this.thr = 1;
      if (this.t > 2.9) { this.state = "formation"; }
    } else if (this.state === 'formation') {
      // [Claude追記 2026-12-09] レーザーのチャージ中・照射中は、隊形を大きく横・後ろへ開いて射線から退避する
      const A = this.avoid;
      this.brk = damp(this.brk || 0, A ? 1 : 0, A ? 3 : 0.8, dt);
      _sl.copy(this.slot); _sl.x *= 1 + 1.8 * this.brk; _sl.y += 25 * this.brk * Math.sign(this.slot.x || 1); _sl.z += 60 * this.brk;
      const tgt = _v.copy(_sl).applyQuaternion(player.quat).add(player.pos).addScaledVector(player.vel, 0.2);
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
      const cap = dodge ? 2600 : (A || this.fast) ? 1100 : 700;
      const al = _a.length(); if (al > cap) _a.multiplyScalar(cap / al);
      this.vel.addScaledVector(_a, dt);
      const s = this.vel.length(), vmax = this.fast ? 1000 : A ? 900 : 640;   // [2026-12-11] fast：初回任務の往路（自機のブースト 800m/s に遅れない） if (s > vmax) this.vel.multiplyScalar(vmax / s);
      this.pos.addScaledVector(this.vel, dt);
      // orientation: player heading + bank into lateral accel
      const fwd = _v.set(0, 0, -1).applyQuaternion(player.quat);
      if (this.vel.lengthSq() > 400) fwd.lerp(_v2.copy(this.vel).normalize(), 0.35).normalize();
      const right = _v2.set(1, 0, 0).applyQuaternion(this.quat);
      const lat = _a.dot(right);
      this.bank = damp(this.bank, clamp(-lat / 220, -1.1, 1.1), 3, dt);
      _up.set(0, 1, 0).applyQuaternion(player.quat).applyAxisAngle(fwd, this.bank);
      _m.lookAt(new THREE.Vector3(), fwd, _up); _q.setFromRotationMatrix(_m);
      this.quat.slerp(_q, 1 - Math.exp(-5 * dt));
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
    const mode = this.state === 'docked' ? 'crouch' : this.state === 'launching' ? 'launch' : (this.state === 'disabled' || this.state === 'towed') ? 'limp' : 'fly';
    poseMS(this.model, dt || 0.016, { mode, angVel: this.av, boost: this.thr > 1.05, brake: this.thr < 0.25, throttle: clamp(this.thr, 0, 1), speed: this.vel.length() });
    this.model.updateMatrixWorld();
    const on = this.state !== 'docked' && this.state !== 'lost' && this.state !== 'disabled' && this.state !== 'towed';
    this.trails.forEach((tr, i) => { tr.intensity = on ? 0.16 : 0; tr.update(dt, this.model.userData.nozzles.main[i].getWorldPosition(_v), camPos); });
  }
}
