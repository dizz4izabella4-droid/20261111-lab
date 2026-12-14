// Landship 20-second breakup sequence (G16 Step 8).
// Chain explosions bow -> stern, split at t = 6 s with static wreck box swap,
// bow pitch/sink, stern roll, tower lean, 8 fire plumes, expanding dust ring.
// Never calls ctx.hitPlayer. Zero per-frame allocation in update().

import { Plume } from '../stage_fx.js';
import { DECK_Y_ABOVE, pathH } from './desert_shape.js';

const DEG = Math.PI / 180;
const FIRE_SPOTS = [
  [-280, 6, -35], [-210, 6, 40], [-140, 6, -45], [-70, 6, 35],
  [20, 6, -50], [110, 6, 55], [200, 6, -30], [285, 4, 15],
];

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
 * @param {object} [fx] - { burst, shipBoxes, getShipPos }
 */
export function makeBreakup(THREE, ship, ctx, fx = {}) {
  const pc = ctx && ctx.pc !== undefined ? !!ctx.pc : true;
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
  const _vel = new THREE.Vector3(18, 12, 0);

  // Reusable flash PointLight for chain explosions
  const flashLight = new THREE.PointLight(0xff9b42, 0, 900, 1.4);
  flashLight.visible = false;
  if (stageScene) stageScene.add(flashLight);
  let flashT = 0;

  // 8 deck fire Plume systems (PC 150 particles each, phone 30)
  const firePlumes = [];
  const perFire = pc ? 150 : 30;
  for (let i = 0; i < FIRE_SPOTS.length; i++) {
    const p = new Plume(THREE, {
      pc,
      max: perFire,
      rate: pc ? 42 : 10,
      color: i % 2 === 0 ? [1.0, 0.48, 0.14] : [0.22, 0.19, 0.18],
      spread: 22,
      size: 28,
      opacity: 0.72,
    });
    p.mesh.visible = false;
    if (stageScene) stageScene.add(p.mesh);
    firePlumes.push(p);
  }

  // Expanding dust ring on the desert floor (expands to 800 m over 10 s from t = 6)
  const ringGeo = new THREE.RingGeometry(0.68, 1.0, pc ? 48 : 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xd8b482,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.visible = false;
  ringMesh.renderOrder = 3;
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

    // 1. Chain explosions every 0.4 s from bow (x = 340) to stern (x = -340) stepping 34 m, z = +-90
    while (nextExpIdx <= 20 && t >= nextExpIdx * 0.4) {
      const lx = 340 - nextExpIdx * 34;
      const lz = (nextExpIdx % 2 === 0 ? 1 : -1) * 90;
      const ly = -12 + ((nextExpIdx % 3) * 14);
      _pos.set(shipX + lx, shipY + ly, lz);

      if (fx && fx.burst) {
        fx.burst.emit(_pos, 'fire', pc ? 28 : 10, 2.2);
        fx.burst.emit(_pos, 'soot', pc ? 18 : 6, 2.5);
      }
      if (ctx && typeof ctx.explode === 'function') {
        ctx.explode(_pos, 18, 0xff8a3a);
      }
      if (ctx && typeof ctx.shake === 'function') {
        ctx.shake(0.25);
      }
      flashLight.position.copy(_pos);
      flashLight.intensity = 9.0;
      flashLight.visible = true;
      flashT = 0.22;
      nextExpIdx++;
    }

    if (flashT > 0) {
      flashT -= dt;
      if (flashT <= 0) {
        flashLight.visible = false;
        flashLight.intensity = 0;
      } else {
        flashLight.intensity = 9.0 * (flashT / 0.22);
      }
    }

    // 2. t = 6 s: split at x = 0, swap mover ship boxes for static wreck boxes
    if (!splitDone && t >= 6.0) {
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

      // Start expanding dust ring on desert floor
      const groundY = pathH(shipX);
      ringMesh.position.set(shipX, groundY + 4, 0);
      ringMesh.scale.set(60, 1, 60);
      ringMesh.visible = true;
      ringMat.opacity = 0.65;
    }

    // 3. Split hull animation (from t = 6 s)
    if (splitDone) {
      const ts = t - 6.0;
      // Bow half: pitch 0 -> -8 deg, sink 30 m with ease-out over 12 s
      const eBow = easeOutCubic(ts / 12.0);
      ship.bowGroup.rotation.z = -8 * DEG * eBow;
      ship.bowGroup.position.y = -30 * eBow;

      // Stern half: roll 5 deg; tower leans 10 deg over 10 s
      const eStern = easeOutCubic(ts / 10.0);
      ship.sternGroup.rotation.x = 5 * DEG * eStern;
      ship.towerGroup.rotation.z = 10 * DEG * eStern;

      // Dust ring: expand to 800 m over 10 s
      const eRing = easeOutCubic(ts / 10.0);
      const r = 60 + 740 * eRing;
      ringMesh.scale.set(r, 1, r);
      ringMat.opacity = Math.max(0, 0.65 * (1 - ts / 13.0));
      if (ringMat.opacity <= 0.005) ringMesh.visible = false;
    }

    // 4. 8 deck fire Plume systems
    const bowSink = splitDone ? ship.bowGroup.position.y : 0;
    for (let i = 0; i < firePlumes.length; i++) {
      const sp = FIRE_SPOTS[i];
      const yOff = sp[0] >= 0 ? bowSink : 0;
      _pos.set(shipX + sp[0], shipY + sp[1] + yOff, sp[2]);
      firePlumes[i].update(dt, _pos, _vel);
    }

    // 5. t = 20 s: breakup complete, say 'finish'
    if (t >= 20.0) {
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
