// Landship staged cinematic moments: Mio's scan flash and 20-second breakup sequence.
// Layer 4 (cine): imports only config, world shape, and stage kit.
// Never decides when a moment starts; flow triggers it via cine.play(name).

import { Plume } from '../stage_fx.js';
import { CONFIG, TIER } from './landship_config.js';
import { DECK_Y_ABOVE, pathH } from './landship_world_shape.js';

const DEG = Math.PI / 180;
const C = CONFIG.cine;
const B = C.breakup;

function easeOutCubic(t) {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  const inv = 1 - k;
  return 1 - inv * inv * inv;
}

/**
 * Create the breakup controller for the landship.
 * @param {object} THREE
 * @param {object} ship - result of buildShip()
 * @param {object} ctx - StageHost ctx
 * @param {object} [fx] - { burst, shipBoxes, getShipPos, onSplit }
 */
export function makeBreakup(THREE, ship, ctx, fx = {}) {
  const pc = ctx && ctx.pc !== undefined ? !!ctx.pc : true;
  const tier = pc ? TIER.pc : TIER.phone;
  const stageScene = ctx && ctx.stageScene ? ctx.stageScene : null;

  let active = false;
  let done = false;
  let t = 0;
  let nextExpIdx = 0;
  let splitDone = false;
  let shipX = 0;
  let shipY = DECK_Y_ABOVE;
  let wreckBoxes = null;

  // Pre-allocated scratch vectors (zero per-frame allocation)
  const _pos = new THREE.Vector3();
  const _vel = new THREE.Vector3(B.firePlumeVel[0], B.firePlumeVel[1], B.firePlumeVel[2]);

  // Reusable flash PointLight for chain explosions
  const flashLight = new THREE.PointLight(B.flashColor, 0, B.flashDist, B.flashDecay);
  flashLight.visible = false;
  if (stageScene) stageScene.add(flashLight);
  let flashT = 0;

  // 8 deck fire Plume systems
  const firePlumes = [];
  for (let i = 0; i < B.fireSpots.length; i++) {
    const p = new Plume(THREE, {
      pc,
      max: tier.breakupFirePerPlume,
      rate: tier.breakupFireRate,
      color: i % 2 === 0 ? B.firePlumeColorA : B.firePlumeColorB,
      spread: B.firePlumeSpread,
      size: B.firePlumeSize,
      opacity: B.firePlumeOpacity,
    });
    p.mesh.visible = false;
    if (stageScene) stageScene.add(p.mesh);
    firePlumes.push(p);
  }

  // Expanding dust ring on the desert floor
  const ringGeo = new THREE.RingGeometry(B.ringInner, B.ringOuter, tier.breakupRingSegs);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: B.ringColor,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.visible = false;
  ringMesh.renderOrder = B.ringRenderOrder;
  if (stageScene) stageScene.add(ringMesh);

  function start(curX, curY) {
    if (active) return;
    active = true;
    done = false;
    t = 0;
    nextExpIdx = 0;
    splitDone = false;
    if (typeof curX === 'number') shipX = curX;
    else if (fx.getShipPos) shipX = fx.getShipPos().x;
    else shipX = ship.group.position.x;
    if (typeof curY === 'number') shipY = curY;
    else if (fx.getShipPos) shipY = fx.getShipPos().y;
    else shipY = ship.group.position.y;

    for (let i = 0; i < firePlumes.length; i++) {
      firePlumes[i].mesh.visible = true;
    }
  }

  function reset() {
    active = false;
    done = false;
    t = 0;
    nextExpIdx = 0;
    splitDone = false;
    flashT = 0;
    flashLight.visible = false;
    flashLight.intensity = 0;
    ringMesh.visible = false;
    ringMat.opacity = 0;
    ship.bowGroup.rotation.set(0, 0, 0);
    ship.bowGroup.position.set(0, 0, 0);
    ship.sternGroup.rotation.set(0, 0, 0);
    ship.towerGroup.rotation.set(0, 0, 0);
    for (let i = 0; i < firePlumes.length; i++) {
      firePlumes[i].mesh.visible = false;
    }
  }

  function update(dt) {
    if (!active || done || dt <= 0) return;
    t += dt;

    // 1. Chain explosions bow -> stern
    while (nextExpIdx <= B.expMaxIdx && t >= nextExpIdx * B.expInterval) {
      const lx = B.expStartX - nextExpIdx * B.expStepX;
      const lz = (nextExpIdx % 2 === 0 ? 1 : -1) * B.expZ;
      const ly = B.expBaseY + ((nextExpIdx % B.expModY) * B.expStepY);
      _pos.set(shipX + lx, shipY + ly, lz);

      if (fx && fx.burst) {
        fx.burst.emit(_pos, 'fire', tier.breakupExpFire, B.fireBurstLife);
        fx.burst.emit(_pos, 'soot', tier.breakupExpSoot, B.sootBurstLife);
      }
      if (ctx && typeof ctx.explode === 'function') {
        ctx.explode(_pos, B.explodeSize, CONFIG.actors.colors.explodeOrange);
      }
      if (ctx && typeof ctx.shake === 'function') {
        ctx.shake(B.shake);
      }
      flashLight.position.copy(_pos);
      flashLight.intensity = B.flashIntensity;
      flashLight.visible = true;
      flashT = B.flashDur;
      nextExpIdx++;
    }

    if (flashT > 0) {
      flashT -= dt;
      if (flashT <= 0) {
        flashLight.visible = false;
        flashLight.intensity = 0;
      } else {
        flashLight.intensity = B.flashIntensity * (flashT / B.flashDur);
      }
    }

    // 2. t = 6 s: split at x = 0, swap mover ship boxes for static wreck boxes
    if (!splitDone && t >= B.splitTime) {
      splitDone = true;
      if (ctx && typeof ctx.removeBoxes === 'function' && fx && fx.shipBoxes) {
        ctx.removeBoxes(fx.shipBoxes);
      }
      if (fx && Array.isArray(fx.shipBoxes)) {
        fx.shipBoxes.length = 0;
      }
      wreckBoxes = ship.getBreakupWreckBoxes(shipX, shipY);
      if (ctx && typeof ctx.addBoxes === 'function') {
        ctx.addBoxes(wreckBoxes);
      }
      if (typeof fx.onSplit === 'function') fx.onSplit(wreckBoxes);

      const groundY = pathH(shipX);
      ringMesh.position.set(shipX, groundY + B.ringYOffset, 0);
      ringMesh.scale.set(B.ringInitR, 1, B.ringInitR);
      ringMesh.visible = true;
      ringMat.opacity = B.ringInitOpacity;
    }

    // 3. Split hull animation (from t = 6 s)
    if (splitDone) {
      const ts = t - B.splitTime;
      const eBow = easeOutCubic(ts / B.bowDur);
      ship.bowGroup.rotation.z = B.bowPitchDeg * DEG * eBow;
      ship.bowGroup.position.y = B.bowSink * eBow;

      const eStern = easeOutCubic(ts / B.sternDur);
      ship.sternGroup.rotation.x = B.sternRollDeg * DEG * eStern;
      ship.towerGroup.rotation.z = B.towerLeanDeg * DEG * eStern;

      const eRing = easeOutCubic(ts / B.ringDur);
      const r = B.ringInitR + B.ringExpandR * eRing;
      ringMesh.scale.set(r, 1, r);
      ringMat.opacity = Math.max(0, B.ringInitOpacity * (1 - ts / B.ringFadeDur));
      if (ringMat.opacity <= B.ringMinOpacity) ringMesh.visible = false;
    }

    // 4. 8 deck fire Plume systems
    const bowSink = splitDone ? ship.bowGroup.position.y : 0;
    for (let i = 0; i < firePlumes.length; i++) {
      const sp = B.fireSpots[i];
      const yOff = sp[0] >= 0 ? bowSink : 0;
      _pos.set(shipX + sp[0], shipY + sp[1] + yOff, sp[2]);
      firePlumes[i].update(dt, _pos, _vel);
    }

    // 5. t = 20 s: breakup complete, say 'finish'
    if (t >= B.duration) {
      done = true;
      if (ctx && typeof ctx.say === 'function') ctx.say('finish');
    }
  }

  return {
    start,
    update,
    reset,
    get done() { return done; },
    get active() { return active; },
    get splitDone() { return splitDone; },
    get time() { return t; },
    get wreckBoxes() { return wreckBoxes; },
    particleCount() {
      let n = 0;
      for (let i = 0; i < firePlumes.length; i++) n += firePlumes[i].alive;
      return n;
    },
    setParticleScale(factor) {
      for (let i = 0; i < firePlumes.length; i++) firePlumes[i].setScale(factor);
    },
    dispose() {
      if (stageScene) {
        stageScene.remove(flashLight);
        stageScene.remove(ringMesh);
      }
      ringGeo.dispose();
      ringMat.dispose();
      for (let i = 0; i < firePlumes.length; i++) {
        if (stageScene) stageScene.remove(firePlumes[i].mesh);
        firePlumes[i].dispose();
      }
    },
  };
}

/**
 * Unified cinematic controller for the landship stage.
 * Flow invokes cine.play('scan') or cine.play('breakup', x, y).
 */
export function createCine(THREE, ship, ctx, fx = {}) {
  const breakup = makeBreakup(THREE, ship, ctx, fx);
  let scanTimer = 0;

  function play(name, a, b) {
    if (name === 'scan') {
      scanTimer = C.scanDur;
      if (ship && typeof ship.setScanFlash === 'function') ship.setScanFlash(1.0);
    } else if (name === 'breakup') {
      breakup.start(a, b);
    }
  }

  function updateScan(dt) {
    if (scanTimer > 0 && dt > 0) {
      scanTimer = Math.max(0, scanTimer - dt);
      if (ship && typeof ship.setScanFlash === 'function') {
        ship.setScanFlash(scanTimer / C.scanDur);
      }
    }
  }

  function updateBreakup(dt) {
    breakup.update(dt);
  }

  function update(dt) {
    updateScan(dt);
    updateBreakup(dt);
  }

  function reset() {
    scanTimer = 0;
    if (ship && typeof ship.setScanFlash === 'function') ship.setScanFlash(0);
    breakup.reset();
  }

  return {
    breakup,
    play,
    update,
    updateScan,
    updateBreakup,
    reset,
    get busy() { return breakup.active && !breakup.done; },
    get scanActive() { return scanTimer > 0; },
    get breakupDone() { return breakup.done; },
    particleCount() { return breakup.particleCount(); },
    setParticleScale(factor) { breakup.setParticleScale(factor); },
    dispose() { breakup.dispose(); },
  };
}
