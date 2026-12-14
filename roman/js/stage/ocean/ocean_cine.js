// Layer 5 (cine): staged moments (scan outline flash, Rin's scripted barrier splash,
// barrier collapse sweep, dorsal vent door animation, carrier chain explosions,
// 3-piece breakup/fall, and sea-level splash rings).
// Flow decides when each moment starts via cine.play(name, params). Zero per-frame allocations.

import { CONFIG, TIER } from './ocean_config.js';
import { VENT, toWorld } from './ocean_math.js';

/**
 * Create the cinematics controller for the bright-ocean stage.
 * @param {object} THREE
 * @param {object} [opts] - { pc, phone, sceneRoot, carrier, burst, plume }
 */
export function createOceanCine(THREE, opts = {}) {
  const pc = opts.pc != null ? !!opts.pc : !opts.phone;
  const tierCfg = pc ? TIER.pc : TIER.phone;
  const p5 = CONFIG.flow.phase5;
  const p2 = CONFIG.flow.phase2;
  const vCfg = CONFIG.carrier.vent;
  const snCfg = CONFIG.carrier.scan;
  const fxCfg = CONFIG.fx;

  const sceneRoot = opts.sceneRoot || null;
  const carrier = opts.carrier || null;
  const burst = opts.burst || null;
  const plume = opts.plume || null;

  // 3 expanding white splash ring cards at y = 0 for Phase 5 carrier pieces
  const splashGeo = new THREE.RingGeometry(p5.splashRingInner, p5.splashRingOuter, p5.splashRingSegs);
  splashGeo.rotateX(-Math.PI / 2);
  const splashRings = [];
  for (let i = 0; i < p5.splashRingCount; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: p5.splashRingColor,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(splashGeo, mat);
    mesh.visible = false;
    if (sceneRoot) sceneRoot.add(mesh);
    splashRings.push({ mesh, mat, active: false, age: 0 });
  }

  let scanActive = false;
  let ventOpening = false;
  let ventOpenT = 0;
  let fallActive = false;
  let fallT = 0;
  let chainTimer = 0;
  let chainIdx = 0;

  const _tmpA = new THREE.Vector3();
  const _tmpB = new THREE.Vector3();
  const _tmpC = new THREE.Vector3();

  function hideSplashRings() {
    for (let i = 0; i < splashRings.length; i++) {
      splashRings[i].active = false;
      splashRings[i].age = 0;
      splashRings[i].mesh.visible = false;
    }
  }

  function reset() {
    scanActive = false;
    ventOpening = false;
    ventOpenT = 0;
    fallActive = false;
    fallT = 0;
    chainTimer = 0;
    chainIdx = 0;
    hideSplashRings();
    if (carrier && carrier.setScanFlash) carrier.setScanFlash(false, 0);
  }

  function setVentImmediate(v) {
    ventOpenT = Math.max(0, Math.min(1, v));
    ventOpening = false;
    if (carrier && carrier.setVentOpen) carrier.setVentOpen(ventOpenT);
  }

  function play(name, params = {}) {
    if (name === 'scan') {
      scanActive = true;
    } else if (name === 'scanStop') {
      scanActive = false;
      if (carrier && carrier.setScanFlash) carrier.setScanFlash(false, 0);
    } else if (name === 'rinBarrier') {
      const { pose, beamClip, wingShot } = params;
      if (pose && beamClip) {
        const rinPos = _tmpA.set(pose.pos.x + p2.rinOffX, pose.pos.y + p2.rinOffY, pose.pos.z + p2.rinOffZ);
        const dir = _tmpB.subVectors(pose.pos, rinPos);
        const dist = dir.length() || 1;
        dir.multiplyScalar(1 / dist);
        const clipped = beamClip(rinPos, dir, dist);
        _tmpC.copy(rinPos).addScaledVector(dir, clipped);
        if (wingShot) wingShot(1, rinPos, _tmpC);
      }
    } else if (name === 'barrierCollapse') {
      if (carrier && carrier.barrier && carrier.barrier.startCollapse) {
        carrier.barrier.startCollapse();
      }
    } else if (name === 'ventOpen') {
      ventOpening = true;
    } else if (name === 'fall') {
      fallActive = true;
      fallT = 0;
      chainTimer = 0;
      chainIdx = 0;
      hideSplashRings();
    }
  }

  function update(dt, state = {}) {
    const { t = 0, phaseT = 0, pose = null, ctx = null } = state;

    if (scanActive && carrier && carrier.setScanFlash) {
      const active = phaseT < snCfg.endPhaseT;
      carrier.setScanFlash(active, t);
      if (!active) scanActive = false;
    }

    if (ventOpening && ventOpenT < 1) {
      ventOpenT = Math.min(1, ventOpenT + dt * vCfg.openRate);
      if (carrier && carrier.setVentOpen) carrier.setVentOpen(ventOpenT);
      if (ventOpenT >= 1) ventOpening = false;
    }

    if (fallActive) {
      fallT += dt;
      // 0..6 s: chain explosions from vent outward every 0.3 s
      if (fallT < p5.chainEndSec) {
        chainTimer -= dt;
        if (chainTimer <= 0) {
          chainTimer = p5.chainInterval;
          chainIdx++;
          const zOff = (chainIdx % 2 === 0 ? 1 : -1) * Math.min(p5.chainZMax, chainIdx * p5.chainZStep);
          _tmpA.set(((chainIdx * p5.chainXMul) % p5.chainXMod) - p5.chainXOff, p5.chainY, VENT.z + zOff);
          if (pose) toWorld(pose, _tmpA, _tmpB);
          else _tmpB.copy(_tmpA);
          if (ctx && ctx.explode) ctx.explode(_tmpB, p5.chainExplodeSize, p5.chainExplodeColor);
          if (burst) burst.emit(_tmpB, 'fire', tierCfg.chainBurstCount, p5.chainBurstScale);
        }
      } else if (carrier) {
        if (!carrier.isSplit && carrier.split) {
          carrier.split(pose ? pose.vel : null);
        }
        const pieces = carrier.parts ? carrier.parts.pieces : [];
        for (let i = 0; i < pieces.length; i++) {
          const pcObj = pieces[i];
          if (pcObj.splashed) continue;
          pcObj.vel.y -= p5.gravity * dt;
          pcObj.group.position.x += pcObj.vel.x * dt;
          pcObj.group.position.y += pcObj.vel.y * dt;
          pcObj.group.position.z += pcObj.vel.z * dt;
          pcObj.group.rotation.x += pcObj.ang.x * dt;
          pcObj.group.rotation.y += pcObj.ang.y * dt;
          pcObj.group.rotation.z += pcObj.ang.z * dt;

          _tmpA.copy(carrier.group.position).add(pcObj.group.position);
          if (plume) plume.update(dt * fxCfg.piecePlumeDtScale, _tmpA, pcObj.vel);

          if (_tmpA.y <= 0) {
            pcObj.splashed = true;
            _tmpA.y = p5.splashY;
            if (burst) burst.emit(_tmpA, 'steam', tierCfg.splashBurstCount, p5.splashBurstScale);
            const ring = splashRings[i];
            if (ring) {
              ring.active = true;
              ring.age = 0;
              ring.mesh.position.set(_tmpA.x, p5.splashRingY, _tmpA.z);
              ring.mesh.scale.set(1, 1, 1);
              ring.mesh.visible = true;
            }
          }
        }
      }

      // Animate expanding splash rings at y = 0
      for (let i = 0; i < splashRings.length; i++) {
        const r = splashRings[i];
        if (!r.active) continue;
        r.age += dt;
        const sc = 1 + r.age * p5.splashRingRate;
        r.mesh.scale.set(sc, 1, sc);
        r.mat.opacity = Math.max(0, p5.splashRingMaxOpacity * (1 - r.age / p5.splashRingLife));
        if (r.age >= p5.splashRingLife) {
          r.active = false;
          r.mesh.visible = false;
        }
      }
    }
  }

  return {
    play,
    reset,
    setVentImmediate,
    update,
    splashRings,

    get busy() {
      const collapsing = !!(carrier && carrier.collapsing);
      return scanActive || (ventOpening && ventOpenT < 1) || fallActive || collapsing;
    },
    get fallT() { return fallT; },
    get ventOpenT() { return ventOpenT; },
    get scanActive() { return scanActive; },
    get fallActive() { return fallActive; },

    dispose() {
      if (sceneRoot) {
        for (let i = 0; i < splashRings.length; i++) sceneRoot.remove(splashRings[i].mesh);
      }
      splashGeo.dispose();
      for (let i = 0; i < splashRings.length; i++) splashRings[i].mat.dispose();
    },
  };
}
