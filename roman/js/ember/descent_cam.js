// [EMBER G7] Directed cinematic camera sequence for EMBER LINE orbital descent
import * as THREE from 'three';

const _fwd = new THREE.Vector3();
const _up = new THREE.Vector3();
const _right = new THREE.Vector3();
const _pos = new THREE.Vector3();
const _look = new THREE.Vector3();
const _cockPos = new THREE.Vector3();
const _cockQuat = new THREE.Quaternion();
const _targetQuat = new THREE.Quaternion();
const _m4 = new THREE.Matrix4();

function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / Math.max(1e-5, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * 8-shot directed camera sequence:
 *  1. nav_cockpit         : Cockpit push-in toward planet & guide rings (Ring 1 -> burn)
 *  2. burn_cockpit_heat   : Cockpit as canopy heat builds deep red -> orange
 *  3. burn_chase          : Low hero chase shot — plasma sheath, long trail, wingmen burning beside
 *  4. burn_wide_streaks   : Wide orbital shot — 3 blazing streaks against the planet limb
 *  5. burn_cockpit_peak   : Cockpit inside brightest flames — violent shake, flicker, peak white
 *  6. reveal_cloud_sea    : High outside break-out above Icarus sea of clouds
 *  7. reveal_cloud_dive   : Tight nose/over-shoulder dive through the cloud deck
 *  8. reveal_city_return  : Slow city reveal below clouds -> smooth blend back into cockpit
 */
export function createDescentCam() {
  let activeShot = '';
  let shotTime = 0;
  const curPos = new THREE.Vector3();
  const curQuat = new THREE.Quaternion();
  let hasCam = false;

  function pickShot(state) {
    const { phase, t, rampT, holdT, hold, revealT } = state;
    if (phase === 'nav') return 'nav_cockpit';
    if (phase === 'burn') {
      if (hold) return 'burn_cockpit_peak';
      const totalPrePeak = rampT + holdT;
      if (holdT >= 6.0) {
        // Long cinematic burn (e.g., burnHold: 20)
        if (t < rampT * 0.9) return 'burn_cockpit_heat';
        if (t < rampT + holdT * 0.44) return 'burn_chase';
        if (t < rampT + holdT * 0.80) return 'burn_wide_streaks';
        return 'burn_cockpit_peak';
      } else {
        // Default 3.4s burn: crisp rapid-cut mini-montage
        if (t < totalPrePeak * 0.36) return 'burn_cockpit_heat';
        if (t < totalPrePeak * 0.68) return 'burn_chase';
        if (t < totalPrePeak * 0.88) return 'burn_wide_streaks';
        return 'burn_cockpit_peak';
      }
    }
    if (phase === 'reveal') {
      const u = clamp(t / Math.max(0.1, revealT), 0, 1);
      if (u < 0.29) return 'reveal_cloud_sea';
      if (u < 0.58) return 'reveal_cloud_dive';
      return 'reveal_city_return';
    }
    return '';
  }

  return {
    get shot() { return activeShot; },
    get inCockpit() {
      return activeShot === 'nav_cockpit' ||
             activeShot === 'burn_cockpit_heat' ||
             activeShot === 'burn_cockpit_peak';
    },
    reset() {
      activeShot = '';
      shotTime = 0;
      hasCam = false;
    },
    apply(dt, camera, player, wing, sh, cockpit, ctx, state) {
      const shot = pickShot(state);
      if (!shot) return false;

      const cut = shot !== activeShot;
      if (cut) {
        activeShot = shot;
        shotTime = 0;
      } else {
        shotTime += dt;
      }

      _fwd.set(0, 0, -1).applyQuaternion(player.quat);
      _up.set(0, 1, 0).applyQuaternion(player.quat);
      _right.set(1, 0, 0).applyQuaternion(player.quat);

      // Standard cockpit eye pose (matches main.js EYE = (0, 3.2, -0.7))
      _cockPos.copy(player.pos).addScaledVector(_up, 3.2).addScaledVector(_fwd, 0.7);
      _cockQuat.copy(player.quat);

      const shMag = (sh && typeof sh === 'object') ? Math.hypot(sh.x || 0, sh.y || 0, sh.z || 0) : (Number(sh) || 0);
      const s = shMag + (state.shake || 0);
      const jitterX = (Math.random() - 0.5) * s * 0.85;
      const jitterY = (Math.random() - 0.5) * s * 0.85;
      const jitterZ = (Math.random() - 0.5) * s * 0.55;

      let showCockpit = false;
      let targetFov = 68;
      let blendRate = cut ? 1.0 : Math.min(1.0, dt * 6.5);

      if (shot === 'nav_cockpit') {
        showCockpit = true;
        targetFov = 68 + clamp(state.heat || 0, 0, 1) * 5;
        _pos.copy(_cockPos);
        _targetQuat.copy(_cockQuat);
      } else if (shot === 'burn_cockpit_heat') {
        showCockpit = true;
        targetFov = 72 + (state.burn || 0) * 6;
        _pos.copy(_cockPos).addScaledVector(_fwd, -0.15 * (state.burn || 0));
        _targetQuat.copy(_cockQuat);
      } else if (shot === 'burn_chase') {
        // Low port-quarter hero chase showing plasma sheath, long trail & burning wingmen
        showCockpit = false;
        targetFov = 66;
        const drift = Math.sin(shotTime * 0.45) * 6.0;
        _pos.copy(player.pos)
          .addScaledVector(_fwd, -42 - drift * 0.4)
          .addScaledVector(_right, -15 + drift)
          .addScaledVector(_up, -4.5 + Math.cos(shotTime * 0.35) * 2.5);
        _look.copy(player.pos).addScaledVector(_fwd, 18);
        _m4.lookAt(_pos, _look, _up);
        _targetQuat.setFromRotationMatrix(_m4);
      } else if (shot === 'burn_wide_streaks') {
        // Wide orbital shot framing all three blazing streaks against the planet below
        showCockpit = false;
        targetFov = 58;
        const pan = clamp(shotTime * 0.14, 0, 1);
        _pos.copy(player.pos)
          .addScaledVector(_fwd, 55 - pan * 65)
          .addScaledVector(_right, 95 + pan * 25)
          .addScaledVector(_up, 28 - pan * 14);
        _look.copy(player.pos).addScaledVector(_fwd, -28);
        _m4.lookAt(_pos, _look, _up);
        _targetQuat.setFromRotationMatrix(_m4);
      } else if (shot === 'burn_cockpit_peak') {
        // Violent shake inside the brightest white-hot flames
        showCockpit = true;
        targetFov = 76 + (state.burn || 0) * 8;
        _pos.copy(_cockPos).addScaledVector(_fwd, -0.25);
        _targetQuat.copy(_cockQuat);
      } else if (shot === 'reveal_cloud_sea') {
        // High outside shot breaking out of flames above the sea of clouds
        showCockpit = false;
        targetFov = 64;
        const p = clamp(shotTime / 2.5, 0, 1);
        _pos.copy(player.pos)
          .addScaledVector(_fwd, -36 - p * 12)
          .addScaledVector(_right, 20 - p * 8)
          .addScaledVector(_up, 11 + p * 4);
        _look.copy(player.pos).addScaledVector(_fwd, 60).addScaledVector(_up, -14);
        _m4.lookAt(_pos, _look, _up);
        _targetQuat.setFromRotationMatrix(_m4);
      } else if (shot === 'reveal_cloud_dive') {
        // Tight visceral over-shoulder dive straight through the cloud layer
        showCockpit = false;
        targetFov = 74;
        _pos.copy(player.pos)
          .addScaledVector(_fwd, -21)
          .addScaledVector(_right, -5.5)
          .addScaledVector(_up, 4.2);
        _look.copy(player.pos).addScaledVector(_fwd, 90);
        _m4.lookAt(_pos, _look, _up);
        _targetQuat.setFromRotationMatrix(_m4);
      } else if (shot === 'reveal_city_return') {
        // Slow dramatic city reveal, then smooth glide right back into the cockpit
        const u = clamp(state.t / Math.max(0.1, state.revealT), 0, 1);
        const returnBlend = smoothstep(0.82, 0.99, u);
        showCockpit = returnBlend > 0.72;
        targetFov = 60 + returnBlend * 12;

        // Cinematic low-angle reveal gliding from starboard-below behind the jet toward cockpit
        const sweep = smoothstep(0.58, 0.84, u);
        _pos.copy(player.pos)
          .addScaledVector(_fwd, -44 + sweep * 14)
          .addScaledVector(_right, 26 - sweep * 18)
          .addScaledVector(_up, -6 + sweep * 12);
        _look.copy(player.pos)
          .addScaledVector(_fwd, 180)
          .addScaledVector(_up, -38 * (1 - returnBlend));
        _m4.lookAt(_pos, _look, _up);
        _targetQuat.setFromRotationMatrix(_m4);

        if (returnBlend > 0) {
          _pos.lerp(_cockPos, returnBlend);
          _targetQuat.slerp(_cockQuat, returnBlend);
        }
        blendRate = Math.min(1.0, dt * (returnBlend > 0.1 ? 9.0 : 4.5));
      }

      if (!hasCam || cut) {
        curPos.copy(_pos);
        curQuat.copy(_targetQuat);
        hasCam = true;
      } else {
        curPos.lerp(_pos, blendRate);
        curQuat.slerp(_targetQuat, blendRate);
      }

      camera.position.copy(curPos);
      camera.position.x += jitterX;
      camera.position.y += jitterY;
      camera.position.z += jitterZ;
      camera.quaternion.copy(curQuat);

      if (camera.fov !== undefined) {
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
        if (camera.updateProjectionMatrix) camera.updateProjectionMatrix();
      }

      // Toggle cockpit overlay & player aircraft visibility cleanly
      if (ctx) {
        if (ctx.cockPass) ctx.cockPass.enabled = showCockpit;
        if (ctx.playerModel) ctx.playerModel.visible = !showCockpit;
        if (ctx.S) ctx.S.fov = camera.fov;
      }
      if (cockpit && showCockpit) {
        if (cockpit.camera) {
          cockpit.camera.fov = camera.fov;
          cockpit.camera.updateProjectionMatrix();
        }
        if (cockpit.updateHead) {
          const sx = (sh && typeof sh === 'object' ? sh.x || 0 : 0) + (Math.random() - 0.5) * (state.shake || 0) * 0.08;
          const sy = (sh && typeof sh === 'object' ? sh.y || 0 : 0) + (Math.random() - 0.5) * (state.shake || 0) * 0.08;
          const sz = (sh && typeof sh === 'object' ? sh.z || 0 : 0) + (Math.random() - 0.5) * (state.shake || 0) * 0.06;
          cockpit.lookYaw = 0;
          cockpit.lookPitch = 0;
          cockpit.updateHead(dt, player, _look.set(sx, sy, sz));
        }
      }

      return true;
    },
  };
}
