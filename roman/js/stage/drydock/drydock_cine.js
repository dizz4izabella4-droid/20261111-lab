// drydock_cine.js — Staged moments (lights-out 1.5s stern-to-bow, chase floodlights,
// exit panel blowout, arm lock burst).
// Layer 4 (cine): imports only drydock_config.js. Never decides *when* moments happen.

import { CONFIG } from './drydock_config.js';

export function createCine({ world, arms, workers, defense, burst, shake, explode }) {
  const C = CONFIG;
  let lightsOutActive = false;
  let lightsOutT = 0;
  let lightsOutDone = false;
  let redKilled = false;

  let chaseActive = false;
  let chaseT = 0;
  let chaseIdx = 0;

  let busyTimer = 0;

  const play = (name, payload = null) => {
    if (name === 'lights_out') {
      lightsOutActive = true;
      lightsOutT = 0;
      lightsOutDone = false;
      redKilled = false;
      chaseActive = false;
      busyTimer = Math.max(busyTimer, C.flow.lightsOutDuration);
    } else if (name === 'exit_blowout') {
      if (world) world.blowOutExitPanel();
      const p = C.flow.exitMarkerPos;
      if (burst) burst.emit({ x: p[0], y: p[1], z: p[2] }, 'fire', 28, 1.3);
      if (explode) explode({ x: p[0], y: p[1], z: p[2] }, 12);
      if (shake) shake(0.8);
      busyTimer = Math.max(busyTimer, 0.5);
    } else if (name === 'chase_lights') {
      chaseActive = true;
      chaseT = 0;
      chaseIdx = 0;
    } else if (name === 'arm_lock') {
      if (payload && payload.actLocalPos) {
        if (burst) burst.emit(payload.actLocalPos, 'fire', 18, 0.9);
        if (explode) explode(payload.actLocalPos, 6);
      }
      if (shake) shake(0.35);
    } else if (name === 'finish') {
      busyTimer = Math.max(busyTimer, 0.5);
    }
  };

  const update = (dt) => {
    if (dt <= 0) return;
    if (busyTimer > 0) busyTimer = Math.max(0, busyTimer - dt);

    // 1. Chase floodlights inside hull (every 0.25s bow -> stern)
    if (chaseActive && !lightsOutActive && !lightsOutDone && world) {
      chaseT += dt;
      while (chaseT >= C.flow.chaseLightStepSec && chaseIdx < world.shipFloodCount) {
        chaseT -= C.flow.chaseLightStepSec;
        world.setShipFloodLamp(chaseIdx, 1.0);
        chaseIdx++;
      }
      if (chaseIdx >= world.shipFloodCount) chaseActive = false;
    }

    // 2. Lights-out 1.5s stern-to-bow (-800 -> +800), red lamps first
    if (lightsOutActive && !lightsOutDone) {
      lightsOutT += dt;
      const dur = C.flow.lightsOutDuration;
      const frac = Math.min(1, lightsOutT / dur);
      const maxX = C.ship.sternX + (C.ship.bowX - C.ship.sternX) * frac;

      if (!redKilled) {
        redKilled = true;
        if (arms) arms.setLightsOut(true);
        if (workers) workers.setLightsOut(true);
        if (defense) defense.setLightsOut(true);
      }

      if (world) {
        world.setRedLampFactor(maxX, 0);
        if (frac > 0.25) {
          const floodMaxX = C.ship.sternX + (C.ship.bowX - C.ship.sternX) * Math.min(1, (frac - 0.25) / 0.75);
          world.setAllShipFloodsOff(floodMaxX);
        }
      }

      if (frac >= 1) {
        lightsOutActive = false;
        lightsOutDone = true;
        if (world) {
          world.setRedLampFactor(C.ship.bowX + 100, 0);
          world.setAllShipFloodsOff(C.ship.bowX + 100);
        }
      }
    }
  };

  const reset = () => {
    lightsOutActive = false;
    lightsOutT = 0;
    lightsOutDone = false;
    redKilled = false;
    chaseActive = false;
    chaseT = 0;
    chaseIdx = 0;
    busyTimer = 0;
  };

  return {
    get busy() { return busyTimer > 0 || lightsOutActive; },
    get lightsOutDone() { return lightsOutDone; },
    get chaseActive() { return chaseActive; },
    play,
    update,
    reset,
  };
}

export default createCine;
