// [CINE G25] Wingmen directed camera moments:
//   F-01: trace Rin's first sniper shot of the episode back along the fading beam
//   G-01: Haru slipping through enemy fire in slow motion (with player shielded)
// Plain ES module, zero per-frame allocations.
import * as THREE from 'three';

export const WSHOT = {
  // F-01 ("trace Rin's first shot")
  f01MinDist: 1500,          // min distance (m) from Rin's muzzle to hit for F-01
  f01Wait: 0.45,             // real-time delay (s) after burst before camera moves
  f01Glow: 2.2,              // afterglow hold duration (s) passed to rinSniper.holdGlow
  f01Run: 0.9,               // shot 1 duration (s) racing from burst back to Rin
  f01Hold: 0.8,              // shot 2 duration (s) holding on Rin in frame
  f01NdcMax: 0.9,            // max |x| and |y| NDC for hit to count as in camera view
  f01NdcZMin: -1,            // min NDC z for hit inside view frustum
  f01NdcZMax: 1,             // max NDC z for hit inside view frustum
  f01MinRinDist: 300,        // min distance (m) from player to Rin when F-01 starts
  f01UpEpsSq: 1e-4,          // squared cross-product threshold when beam is nearly vertical
  f01RunFromSide: 40,        // shot 1 start lateral offset (m) beside burst
  f01RunFromUp: 12,          // shot 1 start vertical offset (m) above burst
  f01RunFromBack: 30,        // shot 1 start pullback (m) behind burst along -D
  f01RunToSide: 25,          // shot 1 end lateral offset (m) near Rin's muzzle
  f01RunToUp: 6,             // shot 1 end vertical offset (m) near Rin's muzzle
  f01RunToPast: 60,          // shot 1 end overshoot (m) past muzzle along +D
  f01RunLook: [0, 0, 0],     // shot 1 look target offset on Rin
  f01RunFov: 55,             // shot 1 start field of view (deg)
  f01RunFovTo: 40,           // shot 1 end field of view (deg)
  f01RunSlow: 0.5,           // time scale during F-01 beam-trace shot
  f01HoldFrom: [14, 3, -12], // shot 2 start offset in Rin local space (m)
  f01HoldTo: [11, 2.5, -9],  // shot 2 end offset in Rin local space (m)
  f01HoldLook: [0, 0.5, 0],  // shot 2 look offset in Rin local space (m)
  f01HoldFov: 38,            // shot 2 field of view (deg)
  f01HoldHandheld: 0.4,      // shot 2 handheld shake weight
  f01HoldSlow: 0.5,          // time scale during F-01 hold shot
  f01Duck: 0.5,              // audio duck level during F-01

  // G-01 ("Haru slips through the fire")
  g01Range: 2500,            // max distance (m) from player to Haru for G-01
  g01Window: 1.5,            // sliding time window (s) for counting near-Haru bolts
  g01Count: 3,               // min distinct live enemy bolts near Haru to trigger G-01
  g01Near: 45,               // max distance (m) from bolt to Haru to count as near miss
  g01DodgeWindow: 0.3,       // time window (s) after Haru dodge acro that can trigger G-01
  g01MinFoes: 1,             // min live enemies near player required for G-01
  g01Dur: 2.4,               // G-01 slow-motion side-view duration (s)
  g01Slow: 0.32,             // time scale during G-01
  g01From: [-34, 3, -16],    // G-01 shot 1 start offset in Haru local space (m)
  g01To: [-34, 3, 18],       // G-01 shot 1 end offset in Haru local space (m)
  g01Look: [0, 0, 0],        // G-01 shot 1 look offset in Haru local space (m)
  g01Fov: 36,                // G-01 shot 1 field of view (deg)
  g01Handheld: 0.5,          // G-01 shot 1 handheld shake weight
  g01Duck: 0.55,             // audio duck level during G-01

  // Shared
  returnDur: 0.1,            // cockpit blend return shot duration (s)
  boltBufSize: 64,           // ring buffer capacity for near-Haru bolt records
};

// Module-level scratch vectors (zero per-frame allocations)
const _proj = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _side = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _unitRight = new THREE.Vector3(1, 0, 0);

export class WingShots {
  constructor({ cine, player, wing, rinSniper, camera, pc } = {}) {
    this.cine = cine || null;
    this.player = player || null;
    this.wing = wing || null;
    this.rinSniper = rinSniper || null;
    this.camera = camera || null;
    this.pc = pc !== false;

    this.shielding = false;
    this._shown = new Set();
    this._clock = 0;

    // F-01 pending state
    this._f01Pending = false;
    this._f01Timer = 0;
    this._f01Muzzle = new THREE.Vector3();
    this._f01Hit = new THREE.Vector3();

    // G-01 ring buffer of (boltIndex, time) — zero per-frame allocations
    this._ringIdx = new Int32Array(WSHOT.boltBufSize);
    this._ringTime = new Float64Array(WSHOT.boltBufSize);
    this._ringIdx.fill(-1);
    this._ringHead = 0;
    this._ringCount = 0;
    this._lastDodgeTime = -Infinity;

    // Pre-allocated shot descriptors for F-01
    this._f01From = [0, 0, 0];
    this._f01To = [0, 0, 0];
    this._f01Shots = [
      {
        anchor: 'world',
        from: this._f01From,
        to: this._f01To,
        target: 'wing1',
        look: WSHOT.f01RunLook,
        fov: WSHOT.f01RunFov,
        fovTo: WSHOT.f01RunFovTo,
        dur: WSHOT.f01Run,
        ease: 'in',
        cut: 'white',
        slow: WSHOT.f01RunSlow,
      },
      {
        anchor: 'wing1',
        from: WSHOT.f01HoldFrom,
        to: WSHOT.f01HoldTo,
        look: WSHOT.f01HoldLook,
        fov: WSHOT.f01HoldFov,
        dur: WSHOT.f01Hold,
        cut: 'hard',
        handheld: WSHOT.f01HoldHandheld,
        slow: WSHOT.f01HoldSlow,
      },
      {
        cockpit: true,
        dur: WSHOT.returnDur,
        cut: 'blend',
      },
    ];
    this._f01Opts = {
      letterbox: true,
      lock: true,
      skippable: true,
      duck: WSHOT.f01Duck,
    };

    // Pre-allocated shot descriptors for G-01
    this._g01Shots = [
      {
        anchor: 'wing0',
        up: 'world',
        from: WSHOT.g01From,
        to: WSHOT.g01To,
        look: WSHOT.g01Look,
        fov: WSHOT.g01Fov,
        dur: WSHOT.g01Dur,
        ease: 'linear',
        cut: 'white',
        slow: WSHOT.g01Slow,
        handheld: WSHOT.g01Handheld,
      },
      {
        cockpit: true,
        dur: WSHOT.returnDur,
        cut: 'blend',
      },
    ];
    this._g01OnDone = () => {
      this.shielding = false;
    };
    this._g01Opts = {
      letterbox: true,
      lock: true,
      skippable: true,
      duck: WSHOT.g01Duck,
      onDone: this._g01OnDone,
    };

    // Hook Rin's sniper shot callback (does NOT touch wing[0].onAcro)
    this._onShotBound = (muzzle, hit, target) => this._onRinShot(muzzle, hit, target);
    if (this.rinSniper) {
      this.rinSniper.onShot = this._onShotBound;
    }
  }

  _onRinShot(muzzle, hit) {
    if (this._shown.has('f01') || this._f01Pending) return;
    if (!muzzle || !hit || !this.camera || !this.cine) return;
    if (this.cine.active) return;

    // Require minimum shot distance from Rin's muzzle to hit
    if (muzzle.distanceTo(hit) <= WSHOT.f01MinDist) return;

    // Require hit position inside camera view
    _proj.copy(hit).project(this.camera);
    if (
      Math.abs(_proj.x) > WSHOT.f01NdcMax ||
      Math.abs(_proj.y) > WSHOT.f01NdcMax ||
      _proj.z < WSHOT.f01NdcZMin ||
      _proj.z > WSHOT.f01NdcZMax
    ) {
      return;
    }

    // Copy muzzle and hit; wait WSHOT.f01Wait before moving camera
    this._f01Muzzle.copy(muzzle);
    this._f01Hit.copy(hit);
    this._f01Pending = true;
    this._f01Timer = 0;

    if (this.rinSniper && typeof this.rinSniper.holdGlow === 'function') {
      this.rinSniper.holdGlow(WSHOT.f01Glow);
    }
  }

  _tryStartF01() {
    this._f01Pending = false;
    if (this._shown.has('f01')) return;
    if (!this.cine || this.cine.active) return;

    const rin = this.wing && this.wing[1];
    if (!rin || !rin.pos || !this.player || !this.player.pos) return;

    // Skip for this shot if Rin is closer than WSHOT.f01MinRinDist to player
    const minRinSq = WSHOT.f01MinRinDist * WSHOT.f01MinRinDist;
    if (rin.pos.distanceToSquared(this.player.pos) < minRinSq) return;

    const M = this._f01Muzzle;
    const H = this._f01Hit;
    _dir.copy(M).sub(H);
    const len = _dir.length();
    if (!(len > 0)) return;
    _dir.divideScalar(len);

    _side.crossVectors(_dir, _worldUp);
    if (_side.lengthSq() < WSHOT.f01UpEpsSq) {
      _side.copy(_unitRight);
      if (this.player.quat) _side.applyQuaternion(this.player.quat);
    }
    _side.normalize();

    this._f01From[0] = H.x + _side.x * WSHOT.f01RunFromSide - _dir.x * WSHOT.f01RunFromBack;
    this._f01From[1] = H.y + _side.y * WSHOT.f01RunFromSide + WSHOT.f01RunFromUp - _dir.y * WSHOT.f01RunFromBack;
    this._f01From[2] = H.z + _side.z * WSHOT.f01RunFromSide - _dir.z * WSHOT.f01RunFromBack;

    this._f01To[0] = M.x + _side.x * WSHOT.f01RunToSide + _dir.x * WSHOT.f01RunToPast;
    this._f01To[1] = M.y + _side.y * WSHOT.f01RunToSide + WSHOT.f01RunToUp + _dir.y * WSHOT.f01RunToPast;
    this._f01To[2] = M.z + _side.z * WSHOT.f01RunToSide + _dir.z * WSHOT.f01RunToPast;

    this._shown.add('f01');
    this.cine.play(this._f01Shots, this._f01Opts);
  }

  onHaruAcro(kind, why) {
    if (why === 'dodge') {
      this._lastDodgeTime = this._clock;
    }
  }

  _updateG01(ctx) {
    if (this._shown.has('g01')) return;
    const haru = this.wing && this.wing[0];
    if (!haru || !haru.pos || !this.player || !this.player.pos) return;

    const now = this._clock;
    const win = WSHOT.g01Window;
    const bufLen = this._ringIdx.length;

    // Expire old ring entries
    if (this._ringCount > 0) {
      let active = 0;
      for (let j = 0; j < bufLen; j++) {
        if (this._ringIdx[j] >= 0) {
          if (now - this._ringTime[j] > win) {
            this._ringIdx[j] = -1;
          } else {
            active++;
          }
        }
      }
      this._ringCount = active;
    }

    // Record live bolts within WSHOT.g01Near of Haru (even while cine.active)
    const bolts = ctx && ctx.bolts;
    if (bolts && bolts.length > 0) {
      const hx = haru.pos.x;
      const hy = haru.pos.y;
      const hz = haru.pos.z;
      const nearSq = WSHOT.g01Near * WSHOT.g01Near;
      for (let i = 0; i < bolts.length; i++) {
        const bp = bolts[i];
        if (!bp) continue;
        const dx = bp.x - hx;
        const dy = bp.y - hy;
        const dz = bp.z - hz;
        if (dx * dx + dy * dy + dz * dz > nearSq) continue;

        let found = -1;
        if (this._ringCount > 0) {
          for (let j = 0; j < bufLen; j++) {
            if (this._ringIdx[j] === i) {
              found = j;
              break;
            }
          }
        }
        if (found >= 0) {
          this._ringTime[found] = now;
        } else {
          const prev = this._ringIdx[this._ringHead];
          this._ringIdx[this._ringHead] = i;
          this._ringTime[this._ringHead] = now;
          this._ringHead = (this._ringHead + 1) % bufLen;
          if (prev < 0) this._ringCount++;
        }
      }
    }

    // Check trigger conditions
    if (!this.cine || this.cine.active) return;
    const foesNear = ctx && ctx.foesNear ? ctx.foesNear : 0;
    if (foesNear < WSHOT.g01MinFoes) return;

    const rangeSq = WSHOT.g01Range * WSHOT.g01Range;
    if (haru.pos.distanceToSquared(this.player.pos) > rangeSq) return;

    const dodgedRecently = (now - this._lastDodgeTime) <= WSHOT.g01DodgeWindow;
    if (this._ringCount < WSHOT.g01Count && !dodgedRecently) return;

    this._shown.add('g01');
    this.shielding = true;
    this.cine.play(this._g01Shots, this._g01Opts);
  }

  update(dt, ctx) {
    if (!(dt > 0)) return;
    this._clock += dt;

    if (this._f01Pending) {
      this._f01Timer += dt;
      if (this._f01Timer >= WSHOT.f01Wait) {
        this._tryStartF01();
      }
    }

    this._updateG01(ctx);
  }

  resetEpisode() {
    this._shown.clear();
    this._f01Pending = false;
    this._f01Timer = 0;
    this._ringIdx.fill(-1);
    this._ringHead = 0;
    this._ringCount = 0;
    this._lastDodgeTime = -Infinity;
    this.shielding = false;
  }

  dispose() {
    this.resetEpisode();
    if (this.rinSniper && this.rinSniper.onShot === this._onShotBound) {
      this.rinSniper.onShot = null;
    }
  }
}
