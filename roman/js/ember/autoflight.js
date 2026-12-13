import * as THREE from 'three';

export const AUTO = {
  speed: 160,
  maxTurn: 0.6,   // rad/s
  maxBank: 0.45,  // rad
  ease: 1.5,      // s to blend in/out
};

const SAMPLES = 256;
const SEARCH_WINDOW = 48;
const EPS = 1e-6;

const _worldUp = new THREE.Vector3(0, 1, 0);
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _des = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _lvlR = new THREE.Vector3();
const _lvlU = new THREE.Vector3();
const _actR = new THREE.Vector3();
const _actU = new THREE.Vector3();
const _qPrev = new THREE.Quaternion();
const _qDelta = new THREE.Quaternion();
const _m4 = new THREE.Matrix4();

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(u) {
  const t = clamp(u, 0, 1);
  return t * t * (3 - 2 * t);
}

function toVec3(p) {
  if (Array.isArray(p)) return new THREE.Vector3(p[0], p[1], p[2]);
  return new THREE.Vector3(p.x, p.y, p.z);
}

export class AutoFlight {
  constructor() {
    this._player = null;
    this._active = false;
    this._stopping = false;
    this._stopT = 0;
    this._elapsed = 0;
    this._speed = AUTO.speed;
    this._onDone = null;
    this._done = false;
    this._doneCalled = false;

    this._ptsFlat = new Float32Array((SAMPLES + 1) * 3);
    this._totalLen = 0;
    this._s = 0;
    this._segIdx = 0;

    this._fwd = new THREE.Vector3(0, 0, -1);
    this._endDir = new THREE.Vector3(0, 0, -1);
    this._lastRight = new THREE.Vector3(1, 0, 0);
    this._initVelDir = new THREE.Vector3(0, 0, -1);
    this._initSpeed = AUTO.speed;
    this._bank = 0;
  }

  start(player, pts, opts = {}) {
    this._player = player;
    this._speed = opts && typeof opts.speed === 'number' ? opts.speed : AUTO.speed;
    this._onDone = opts && typeof opts.onDone === 'function' ? opts.onDone : null;

    this._active = true;
    this._stopping = false;
    this._stopT = 0;
    this._elapsed = 0;
    this._s = 0;
    this._segIdx = 0;
    this._done = false;
    this._doneCalled = false;

    // Capture current orientation and velocity for smooth blend-in
    this._fwd.set(0, 0, -1).applyQuaternion(player.quat).normalize();
    this._initSpeed = player.vel.length();
    if (this._initSpeed > 1e-4) {
      this._initVelDir.copy(player.vel).multiplyScalar(1 / this._initSpeed);
    } else {
      this._initVelDir.copy(this._fwd);
    }

    // Extract initial level basis and bank angle
    _lvlR.crossVectors(this._fwd, _worldUp);
    if (_lvlR.lengthSq() < 1e-8) {
      _lvlR.set(1, 0, 0).applyQuaternion(player.quat);
      _lvlR.addScaledVector(this._fwd, -_lvlR.dot(this._fwd));
      if (_lvlR.lengthSq() < 1e-8) _lvlR.set(1, 0, 0);
    }
    _lvlR.normalize();
    this._lastRight.copy(_lvlR);
    _lvlU.crossVectors(_lvlR, this._fwd).normalize();

    _actR.set(1, 0, 0).applyQuaternion(player.quat);
    _actU.set(0, 1, 0).applyQuaternion(player.quat);
    this._bank = clamp(Math.atan2(_actR.dot(_lvlU), _actU.dot(_lvlU)), -AUTO.maxBank, AUTO.maxBank);

    // Build smooth curve from player.pos through pts
    const ctrl = [];
    if (Array.isArray(pts) && pts.length > 0) {
      const first = toVec3(pts[0]);
      if (player.pos.distanceToSquared(first) > 1.0) {
        ctrl.push(player.pos.clone());
      }
      for (let i = 0; i < pts.length; i++) {
        ctrl.push(toVec3(pts[i]));
      }
    }

    if (ctrl.length < 2) {
      this._totalLen = 0;
      this._endDir.copy(this._fwd);
      this._done = true;
      return;
    }

    const curve = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal');
    this._totalLen = curve.getLength();
    if (this._totalLen <= 1e-4) {
      this._totalLen = 0;
      this._endDir.copy(this._fwd);
      this._done = true;
      return;
    }

    const sampled = curve.getSpacedPoints(SAMPLES);
    for (let i = 0; i <= SAMPLES; i++) {
      const p = sampled[i];
      const o = i * 3;
      this._ptsFlat[o] = p.x;
      this._ptsFlat[o + 1] = p.y;
      this._ptsFlat[o + 2] = p.z;
    }

    const lastO = SAMPLES * 3;
    const prevO = (SAMPLES - 1) * 3;
    this._endDir.set(
      this._ptsFlat[lastO] - this._ptsFlat[prevO],
      this._ptsFlat[lastO + 1] - this._ptsFlat[prevO + 1],
      this._ptsFlat[lastO + 2] - this._ptsFlat[prevO + 2]
    );
    if (this._endDir.lengthSq() > 1e-8) {
      this._endDir.normalize();
    } else {
      this._endDir.copy(this._fwd);
    }
  }

  stop() {
    if (!this._active) return;
    if (AUTO.ease <= 0) {
      if (this._player && this._player.angVel) this._player.angVel.set(0, 0, 0);
      this._active = false;
      this._stopping = false;
      return;
    }
    if (!this._stopping) {
      this._stopping = true;
      this._stopT = 0;
    }
  }

  get active() {
    return this._active;
  }

  get progress() {
    if (!this._player) return 0;
    if (this._done || this._totalLen <= 0) return 1;
    return clamp(this._s / this._totalLen, 0, 1);
  }

  update(dt) {
    if (!this._active || !this._player || !(dt > 0)) return;

    const player = this._player;
    const ease = AUTO.ease;
    this._elapsed += dt;

    if (this._stopping) {
      this._stopT += dt;
      if (this._stopT >= ease - EPS) {
        if (player.angVel) player.angVel.set(0, 0, 0);
        this._active = false;
        this._stopping = false;
        return;
      }
    }

    const uIn = ease > 0 ? Math.min(1, (this._elapsed + EPS) / ease) : 1;
    const sIn = smoothstep(uIn);
    const sOut = this._stopping
      ? (ease > 0 ? 1 - smoothstep(Math.min(1, this._stopT / ease)) : 0)
      : 1;
    const ctrlWeight = sIn * sOut;

    const flat = this._ptsFlat;
    const lastO = SAMPLES * 3;

    // Advance arc-length progress monotonically along the sampled curve
    if (!this._done && this._totalLen > 0) {
      const endIdx = Math.min(SAMPLES - 1, this._segIdx + SEARCH_WINDOW);
      let bestDistSq = Infinity;
      let bestI = this._segIdx;
      let bestT = 0;

      for (let i = this._segIdx; i <= endIdx; i++) {
        const o0 = i * 3;
        const o1 = o0 + 3;
        _v1.set(flat[o0], flat[o0 + 1], flat[o0 + 2]);
        _v2.set(flat[o1] - flat[o0], flat[o1 + 1] - flat[o0 + 1], flat[o1 + 2] - flat[o0 + 2]);
        const lenSq = _v2.lengthSq();
        let t = 0;
        if (lenSq > 1e-8) {
          _v3.copy(player.pos).sub(_v1);
          t = clamp(_v3.dot(_v2) / lenSq, 0, 1);
        }
        _v1.addScaledVector(_v2, t);
        const dSq = player.pos.distanceToSquared(_v1);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestI = i;
          bestT = t;
        }
      }

      const candidateS = ((bestI + bestT) / SAMPLES) * this._totalLen;
      if (candidateS > this._s) {
        this._s = candidateS;
        this._segIdx = bestI;
      }

      // Check end-plane crossing once near the end of the path
      _v1.set(flat[lastO], flat[lastO + 1], flat[lastO + 2]);
      _v2.copy(player.pos).sub(_v1);
      if (this._s >= this._totalLen * 0.85 && _v2.dot(this._endDir) >= 0) {
        this._s = this._totalLen;
      }

      if (this._s >= this._totalLen - 1e-3) {
        this._s = this._totalLen;
        this._done = true;
      }
    }

    // Compute lookahead target point and desired forward vector
    if (this._done || this._totalLen <= 0) {
      _des.copy(this._endDir);
    } else {
      const lookahead = Math.max(250, this._speed * 2.5);
      const targetS = this._s + lookahead;
      if (targetS <= this._totalLen) {
        const fIdx = (targetS / this._totalLen) * SAMPLES;
        const i0 = Math.min(SAMPLES - 1, Math.floor(fIdx));
        const frac = fIdx - i0;
        const o0 = i0 * 3;
        const o1 = o0 + 3;
        _v3.set(
          flat[o0] + (flat[o1] - flat[o0]) * frac,
          flat[o0 + 1] + (flat[o1 + 1] - flat[o0 + 1]) * frac,
          flat[o0 + 2] + (flat[o1 + 2] - flat[o0 + 2]) * frac
        );
      } else {
        _v3.set(flat[lastO], flat[lastO + 1], flat[lastO + 2])
          .addScaledVector(this._endDir, targetS - this._totalLen);
      }
      _des.copy(_v3).sub(player.pos);
      if (_des.lengthSq() > 1e-6) {
        _des.normalize();
      } else {
        _des.copy(this._endDir);
      }
    }

    // Rotate forward vector toward desired direction with turn-rate cap
    const dot = clamp(this._fwd.dot(_des), -1, 1);
    const angle = Math.acos(dot);
    const maxStep = AUTO.maxTurn * ctrlWeight * dt;
    const step = Math.min(angle, maxStep);

    let signedYawRate = 0;
    if (step > 1e-7) {
      _axis.crossVectors(this._fwd, _des);
      if (_axis.lengthSq() < 1e-10) {
        if (Math.abs(this._fwd.y) < 0.99) _axis.set(0, 1, 0);
        else _axis.set(1, 0, 0);
        _axis.addScaledVector(this._fwd, -_axis.dot(this._fwd)).normalize();
      } else {
        _axis.normalize();
      }

      _lvlR.crossVectors(this._fwd, _worldUp);
      if (_lvlR.lengthSq() < 1e-8) {
        _lvlR.copy(this._lastRight).addScaledVector(this._fwd, -this._lastRight.dot(this._fwd));
        if (_lvlR.lengthSq() < 1e-8) _lvlR.set(1, 0, 0);
      }
      _lvlR.normalize();
      _lvlU.crossVectors(_lvlR, this._fwd).normalize();

      signedYawRate = (step / dt) * _axis.dot(_lvlU);

      _qDelta.setFromAxisAngle(_axis, step);
      this._fwd.applyQuaternion(_qDelta).normalize();
    }

    // Smooth bank proportional to yaw turn rate, capped by maxBank
    const targetBank = this._stopping
      ? 0
      : clamp(signedYawRate / AUTO.maxTurn, -1, 1) * AUTO.maxBank * sOut;
    this._bank += (targetBank - this._bank) * (1 - Math.exp(-4.5 * dt));
    this._bank = clamp(this._bank, -AUTO.maxBank, AUTO.maxBank);

    // Build orientation quaternion from forward vector and bank angle
    _qPrev.copy(player.quat);

    _lvlR.crossVectors(this._fwd, _worldUp);
    if (_lvlR.lengthSq() < 1e-8) {
      _lvlR.copy(this._lastRight).addScaledVector(this._fwd, -this._lastRight.dot(this._fwd));
      if (_lvlR.lengthSq() < 1e-8) _lvlR.set(1, 0, 0);
    }
    _lvlR.normalize();
    this._lastRight.copy(_lvlR);
    _lvlU.crossVectors(_lvlR, this._fwd).normalize();

    const cb = Math.cos(this._bank);
    const sb = Math.sin(this._bank);
    _actR.copy(_lvlR).multiplyScalar(cb).addScaledVector(_lvlU, sb);
    _actU.copy(_lvlU).multiplyScalar(cb).addScaledVector(_lvlR, -sb);
    _v4.copy(this._fwd).negate();
    _m4.makeBasis(_actR, _actU, _v4);
    player.quat.setFromRotationMatrix(_m4);

    // Compute local-frame angular velocity matching player.js convention
    if (player.angVel) {
      _qDelta.copy(_qPrev).invert().multiply(player.quat);
      if (_qDelta.w < 0) {
        _qDelta.x = -_qDelta.x;
        _qDelta.y = -_qDelta.y;
        _qDelta.z = -_qDelta.z;
        _qDelta.w = -_qDelta.w;
      }
      const half = Math.acos(clamp(_qDelta.w, -1, 1));
      const sinHalf = Math.sin(half);
      if (sinHalf > 1e-6) {
        const rate = (2 * half) / dt;
        player.angVel.set(
          (_qDelta.x / sinHalf) * rate,
          (_qDelta.y / sinHalf) * rate,
          (_qDelta.z / sinHalf) * rate
        );
      } else {
        player.angVel.set(0, 0, 0);
      }
    }

    // Blend velocity smoothly during ease-in, then hold constant speed along forward
    if (uIn < 1) {
      const speed = this._initSpeed + (this._speed - this._initSpeed) * sIn;
      _v1.copy(this._initVelDir).multiplyScalar(1 - sIn).addScaledVector(this._fwd, sIn);
      if (_v1.lengthSq() < 1e-8) _v1.copy(this._fwd);
      else _v1.normalize();
      player.vel.copy(_v1).multiplyScalar(speed);
    } else {
      player.vel.copy(this._fwd).multiplyScalar(this._speed);
    }

    player.pos.addScaledVector(player.vel, dt);

    if (this._done && !this._doneCalled) {
      this._doneCalled = true;
      if (this._onDone) this._onDone();
    }
  }
}
