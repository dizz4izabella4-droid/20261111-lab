// Landship destination module glue (60_stage_common.md §4).
// Builds the world and ship layers and wires them into LandshipGame.

import { buildShip } from './landship_actors_ship.js';
import { CONFIG } from './landship_config.js';
import { LandshipGame } from './landship_game.js';
import { buildWorld, getPerfPoints } from './landship_world.js';
import { applySurfaceDetail } from '../stage_surface.js';   // [2026-12-17]
import { addNavLights } from '../stage_navlights.js';   // [2026-12-17] G47 航空灯
import { DECK_Y_ABOVE, groundH, pathH, SHIP_X0 } from './landship_world_shape.js';

export { getPerfPoints };

const W = CONFIG.world;
const TP = W.fx.trackPlume;

/**
 * Build the landship destination (60 §4 contract).
 */
export async function build(THREE, opts = {}) {
  const world = await buildWorld(THREE, opts);
  const ship = buildShip(THREE, world.mats, { pc: world.pc });
  ship.group.position.set(SHIP_X0, pathH(SHIP_X0) + DECK_Y_ABOVE, 0);
  world.stage.add(ship.group);
  applySurfaceDetail(THREE, ship.group, { phone: !world.pc, peel: 0.55, grime: 0.7 });   // [2026-12-17] 陸上艦の鋼材に細かい凹みと艶のムラ（地面は入れない）。G47：砂漠の艦なので塗装はがれと汚れを強め（G46 I2）
  addNavLights(THREE, ship.group, { phone: !world.pc, size: 3, gap: 60, beacons: 4, sides: false });   // [2026-12-17] G47：艦橋の上に赤い明滅だけ（長い艦なので舷灯は付けない）

  const _emitPos = new THREE.Vector3();
  const _emitVel = new THREE.Vector3();
  let trackEmitCursor = 0;
  let activeGame = null;

  const gameParts = {
    ship,
    burst: world.burst,
    fogU: world.stage.fogU,
    perfPoints: world.perfPoints,
    onShipStep(shipX, shipY, v, dt) {
      world.furrows.advance(shipX);
      if (v > TP.minSpeed) {
        const tr = ship.tracks[trackEmitCursor % ship.tracks.length];
        trackEmitCursor++;
        if (tr && tr.state !== 'stopped') {
          _emitPos.set(shipX + tr.center.x + TP.emitOffsetX, shipY + TP.emitOffsetY, tr.center.z);
          _emitVel.set(v + TP.velXAdd, TP.velY, 0);
          world.trackPlume.update(dt, _emitPos, _emitVel);
        } else {
          world.trackPlume.update(dt, null, null);
        }
      } else {
        world.trackPlume.update(dt, null, null);
      }
    },
    particleCount() {
      return world.windStreaks.alive + world.trackPlume.alive;
    },
    setParticleScale(factor) {
      world.windStreaks.setScale(factor);
      world.trackPlume.setScale(factor);
    },
  };

  function ground(lx, lz, ly) {
    const desertY = groundH(lx, lz);
    const shipY = activeGame ? activeGame.groundAt(lx, lz, ly) : null;
    return shipY != null && shipY > desertY ? shipY : desertY;
  }

  return {
    id: CONFIG.id,
    code: CONFIG.code,
    group: world.group,
    boxes: world.boxes,
    spawn: new THREE.Vector3(W.spawn.pos[0], W.spawn.pos[1], W.spawn.pos[2]),
    yaw: W.spawn.yaw,
    spawnSpeed: W.spawn.speed,
    ground,
    gravity: W.spawn.gravity,
    radius: W.spawn.radius,
    fog: { color: (world.theme ? world.theme.fog : W.fog.color), near: W.fog.mainNear, far: world.tier.mainFogFar },
    wingFollow: true,
    keep: true,
    stage: world.stage,
    perfPoints: world.perfPoints,
    game: (ctx) => {
      activeGame = new LandshipGame(ctx, gameParts);
      return activeGame;
    },
    stats() {
      return world.stage.stats();
    },
    dispose() {
      ship.dispose();
      world.dispose();
    },
  };
}
