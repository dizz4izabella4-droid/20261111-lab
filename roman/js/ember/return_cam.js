// [EMBER G9] Directed multi-shot cinematic camera for the EMBER LINE return flight.
// Zero per-frame allocations; supports both endings (seeOff = true / false).
import * as THREE from 'three';

const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _pos = new THREE.Vector3();
const _look = new THREE.Vector3();
const _tmp = new THREE.Vector3();
const _tmp2 = new THREE.Vector3();
const _mat = new THREE.Matrix4();
const _qTgt = new THREE.Quaternion();
const _qTilt = new THREE.Quaternion();
const _eyeLocal = new THREE.Vector3(0, 3.2, -0.7);
const _axisX = new THREE.Vector3(1, 0, 0);
const _axisY = new THREE.Vector3(0, 1, 0);

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(t) {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
}

function easeOutCubic(t) {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

// Shot definitions: [name, startSec, endSec, external, fovStart, fovEnd]
export const SHOTS_KEPT = [
  { name: 'cockpit_liftoff',    t0: 0.0,  t1: 6.0,  ext: false, fov0: 72, fov1: 72 },
  { name: 'city_climb_wide',    t0: 6.0,  t1: 12.5, ext: true,  fov0: 56, fov1: 52 },
  { name: 'escort_farewell',    t0: 12.5, t1: 21.5, ext: true,  fov0: 48, fov1: 44 },
  { name: 'cloud_punch',        t0: 21.5, t1: 28.5, ext: true,  fov0: 62, fov1: 56 },
  { name: 'cloud_sea_sweep',    t0: 28.5, t1: 40.5, ext: true,  fov0: 50, fov1: 46 },
  { name: 'darkening_sky_hold', t0: 40.5, t1: 999,  ext: true,  fov0: 44, fov1: 38 },
];

export const SHOTS_DESTROYED = [
  { name: 'cockpit_departure',  t0: 0.0,  t1: 6.5,  ext: false, fov0: 72, fov1: 72 },
  { name: 'lonely_city_wide',   t0: 6.5,  t1: 15.0, ext: true,  fov0: 50, fov1: 46 },
  { name: 'empty_sky_hold',     t0: 15.0, t1: 25.5, ext: true,  fov0: 46, fov1: 42 },
  { name: 'cold_cloud_punch',   t0: 25.5, t1: 33.0, ext: true,  fov0: 58, fov1: 54 },
  { name: 'dim_cloud_sea',      t0: 33.0, t1: 46.0, ext: true,  fov0: 46, fov1: 44 },
  { name: 'distant_quiet_hold', t0: 46.0, t1: 999,  ext: true,  fov0: 40, fov1: 35 },
];

export class ReturnCam {
  constructor() {
    this.seeOff = true;
    this.external = false;
    this.shotIndex = 0;
    this.shotName = 'cockpit_liftoff';
    this._lastShot = -1;
    this._curPos = new THREE.Vector3();
    this._curQuat = new THREE.Quaternion();
    this._curFov = 72;
    this._hasPose = false;
    this._farewellAnchor = new THREE.Vector3();
    this._farewellAnchored = false;
  }

  reset(seeOff) {
    this.seeOff = !!seeOff;
    const shots = this.seeOff ? SHOTS_KEPT : SHOTS_DESTROYED;
    this.shotIndex = 0;
    this.shotName = shots[0].name;
    this.external = shots[0].ext;
    this._lastShot = -1;
    this._hasPose = false;
    this._farewellAnchored = false;
  }

  _basis(playerQuat) {
    _fwd.set(0, 0, -1).applyQuaternion(playerQuat).normalize();
    _right.crossVectors(_fwd, _worldUp);
    if (_right.lengthSq() < 1e-6) {
      _right.set(1, 0, 0).applyQuaternion(playerQuat).normalize();
    } else {
      _right.normalize();
    }
    _up.crossVectors(_right, _fwd).normalize();
  }

  _placeOffset(basePos, r, u, f, out) {
    return out.copy(basePos)
      .addScaledVector(_right, r)
      .addScaledVector(_up, u)
      .addScaledVector(_fwd, f);
  }

  /**
   * Update camera for the current return frame.
   * ctx: { t, playerPos, playerQuat, dronePos, ringPos }
   * Returns true whenever camera was placed.
   */
  update(cam, dt, ctx) {
    if (!cam || !ctx || !ctx.playerPos || !ctx.playerQuat) return false;
    const t = Math.max(0, ctx.t || 0);
    const shots = this.seeOff ? SHOTS_KEPT : SHOTS_DESTROYED;
    let idx = shots.length - 1;
    for (let i = 0; i < shots.length; i++) {
      if (t >= shots[i].t0 && t < shots[i].t1) {
        idx = i;
        break;
      }
    }
    const shot = shots[idx];
    const isCut = idx !== this._lastShot;
    this.shotIndex = idx;
    this.shotName = shot.name;
    this.external = shot.ext;

    const dur = Math.min(shot.t1 - shot.t0, 22);
    const u = dur > 1e-4 ? clamp((t - shot.t0) / dur, 0, 1) : 1;
    const s = smoothstep(u);

    const pPos = ctx.playerPos;
    const pQuat = ctx.playerQuat;
    this._basis(pQuat);

    // Subtle organic breathing motion (zero allocation)
    const driftX = Math.sin(t * 0.43) * 0.6;
    const driftY = Math.cos(t * 0.31) * 0.45;

    let targetFov = shot.fov0 + (shot.fov1 - shot.fov0) * s;

    if (!shot.ext) {
      // Shot 1: Cockpit Lift-Off / Departure
      _pos.copy(_eyeLocal).applyQuaternion(pQuat).add(pPos);
      const liftPitch = smoothstep(clamp((t - 1.2) / 4.2, 0, 1)) * (this.seeOff ? 0.06 : 0.035);
      const swayYaw = Math.sin(t * 0.55) * 0.015;
      _qTilt.setFromAxisAngle(_axisX, liftPitch);
      _qTgt.copy(pQuat).multiply(_qTilt);
      _qTilt.setFromAxisAngle(_axisY, swayYaw);
      _qTgt.multiply(_qTilt);
    } else if (this.seeOff) {
      // ---- RING KEPT (WARM, ESCORTED) ----
      if (idx === 1) {
        // Shot 2: City Climb Wide — low 3/4 exterior over empty sunlit city
        const r = -34 - 16 * s + driftX;
        const upOff = -8 + 14 * s + driftY;
        const f = -26 - 14 * s;
        this._placeOffset(pPos, r, upOff, f, _pos);
        this._placeOffset(pPos, 6 * (1 - s), 2, 24, _look);
        _mat.lookAt(_pos, _look, _worldUp);
        _qTgt.setFromRotationMatrix(_mat);
      } else if (idx === 2) {
        // Shot 3: Escort Drone Two-Shot & Farewell
        // First half (u < 0.42): close two-shot of aircraft and escort drone
        // Second half (u >= 0.42): linger near the halting drone as aircraft pulls ahead
        const dPos = ctx.dronePos;
        if (dPos && u >= 0.36) {
          if (!this._farewellAnchored) {
            this._farewellAnchor.copy(dPos);
            this._farewellAnchored = true;
          }
          const fu = smoothstep((u - 0.36) / 0.64);
          // Stay close to the halting drone while framing aircraft pulling away into sunlight
          _tmp.copy(dPos).addScaledVector(_right, 16 + 10 * fu).addScaledVector(_up, 6 + 8 * fu).addScaledVector(_fwd, -26 - 12 * fu);
          this._placeOffset(pPos, 32, 8, -28, _tmp2);
          _pos.lerpVectors(_tmp2, _tmp, easeOutCubic(clamp((u - 0.36) / 0.28, 0, 1)));
          // Look midpoint shifting from drone+aircraft toward receding aircraft with drone green light in foreground
          _look.lerpVectors(dPos, pPos, 0.48 + 0.32 * fu);
          _look.y += 4;
        } else {
          const r = 30 + 6 * s + driftX;
          const upOff = 6 + 4 * s + driftY;
          const f = -24 - 10 * s;
          this._placeOffset(pPos, r, upOff, f, _pos);
          if (dPos) {
            _look.lerpVectors(pPos, dPos, 0.35);
          } else {
            this._placeOffset(pPos, 8, 0, 12, _look);
          }
        }
        _mat.lookAt(_pos, _look, _worldUp);
        _qTgt.setFromRotationMatrix(_mat);
      } else if (idx === 3) {
        // Shot 4: Cloud Deck Punch-Through — dynamic tight wing-side climb
        const r = -20 + 6 * s + driftX * 1.4;
        const upOff = 4 - 9 * s + driftY * 1.2;
        const f = -18 + 12 * s;
        this._placeOffset(pPos, r, upOff, f, _pos);
        this._placeOffset(pPos, 3, 5, 42, _look);
        _mat.lookAt(_pos, _look, _worldUp);
        _qTgt.setFromRotationMatrix(_mat);
      } else if (idx === 4) {
        // Shot 5: Above the Sunlit Cloud Sea (return_report plays here)
        // Sweeping elevated profile framing rich cloud sea in lower third for subtitle readability
        const angle = -0.35 + 0.85 * s;
        const dist = 48 + 14 * s;
        const r = Math.cos(angle) * dist + driftX;
        const f = Math.sin(angle) * dist;
        const upOff = 14 + 6 * s + driftY;
        this._placeOffset(pPos, r, upOff, f, _pos);
        this._placeOffset(pPos, 0, -4, 18, _look);
        _mat.lookAt(_pos, _look, _worldUp);
        _qTgt.setFromRotationMatrix(_mat);
      } else {
        // Shot 6: Slow High Wide into the Darkening Sky & Stars
        const holdU = clamp((t - shot.t0) / 14.0, 0, 1);
        const hs = smoothstep(holdU);
        const r = -46 - 58 * hs + driftX * 0.5;
        const upOff = -10 - 16 * hs + driftY * 0.5;
        const f = -42 - 72 * hs;
        this._placeOffset(pPos, r, upOff, f, _pos);
        // Pitch gently upward so upper darkening sky & emerging stars fill upper frame
        this._placeOffset(pPos, 0, 18 + 22 * hs, 36, _look);
        _mat.lookAt(_pos, _look, _worldUp);
        _qTgt.setFromRotationMatrix(_mat);
      }
    } else {
      // ---- RING DESTROYED (COLDER, LONELIER, WIDER, LONGER HOLDS) ----
      if (idx === 1) {
        // Shot 2: Lonely City Wide — detached high wide over silent small city
        const r = -54 - 22 * s + driftX * 0.5;
        const upOff = 22 + 10 * s + driftY * 0.4;
        const f = -44 - 22 * s;
        this._placeOffset(pPos, r, upOff, f, _pos);
        this._placeOffset(pPos, 0, -14, 10, _look);
        _mat.lookAt(_pos, _look, _worldUp);
        _qTgt.setFromRotationMatrix(_mat);
      } else if (idx === 2) {
        // Shot 3: Empty Sky Hold — wide side-frame with empty space beside the wing (no escort)
        const r = 48 + 18 * s + driftX * 0.4;
        const upOff = 4 + 8 * s + driftY * 0.4;
        const f = -18 - 18 * s;
        this._placeOffset(pPos, r, upOff, f, _pos);
        // Offset look slightly to starboard so the empty air beside the craft is felt
        this._placeOffset(pPos, 16, -2, 8, _look);
        _mat.lookAt(_pos, _look, _worldUp);
        _qTgt.setFromRotationMatrix(_mat);
      } else if (idx === 3) {
        // Shot 4: Cold Cloud Punch-Through — solitary silhouette breaking dim deck
        const r = -26 + 4 * s + driftX;
        const upOff = 2 - 8 * s + driftY;
        const f = -26 + 8 * s;
        this._placeOffset(pPos, r, upOff, f, _pos);
        this._placeOffset(pPos, 0, 4, 34, _look);
        _mat.lookAt(_pos, _look, _worldUp);
        _qTgt.setFromRotationMatrix(_mat);
      } else if (idx === 4) {
        // Shot 5: Over the Dim Cloud Sea (return_report plays here)
        const angle = 0.25 - 0.65 * s;
        const dist = 62 + 20 * s;
        const r = -Math.cos(angle) * dist + driftX * 0.5;
        const f = Math.sin(angle) * dist;
        const upOff = 18 + 8 * s + driftY * 0.4;
        this._placeOffset(pPos, r, upOff, f, _pos);
        this._placeOffset(pPos, 0, -8, 12, _look);
        _mat.lookAt(_pos, _look, _worldUp);
        _qTgt.setFromRotationMatrix(_mat);
      } else {
        // Shot 6: Distant High Wide & Extended Quiet Hold into Cold Space
        const holdU = clamp((t - shot.t0) / 18.0, 0, 1);
        const hs = smoothstep(holdU);
        const r = 58 + 78 * hs + driftX * 0.3;
        const upOff = -12 - 22 * hs + driftY * 0.3;
        const f = -56 - 98 * hs;
        this._placeOffset(pPos, r, upOff, f, _pos);
        this._placeOffset(pPos, 0, 20 + 28 * hs, 28, _look);
        _mat.lookAt(_pos, _look, _worldUp);
        _qTgt.setFromRotationMatrix(_mat);
      }
    }

    // Crisp cinematic cut on shot change; smooth damped tracking within each shot
    if (isCut || !this._hasPose || !(dt > 0)) {
      this._curPos.copy(_pos);
      this._curQuat.copy(_qTgt);
      this._curFov = targetFov;
      this._hasPose = true;
      this._lastShot = idx;
    } else {
      const kPos = 1 - Math.exp(-(shot.ext ? 5.5 : 14.0) * dt);
      const kRot = 1 - Math.exp(-(shot.ext ? 4.8 : 12.0) * dt);
      this._curPos.lerp(_pos, kPos);
      this._curQuat.slerp(_qTgt, kRot);
      this._curFov += (targetFov - this._curFov) * (1 - Math.exp(-4.0 * dt));
    }

    cam.position.copy(this._curPos);
    cam.quaternion.copy(this._curQuat);
    if (Math.abs(cam.fov - this._curFov) > 1e-3) {
      cam.fov = this._curFov;
      cam.updateProjectionMatrix();
    }
    return true;
  }
}
