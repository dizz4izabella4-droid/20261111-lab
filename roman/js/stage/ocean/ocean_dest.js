// Glue (dest): bright-ocean destination module (stage id `ocean`, episode code AZURE SPAN / AZURE BREAK).
// Exports build(THREE, opts) per 60_stage_common.md §4. No meshes, no magic numbers.

import { CONFIG } from './ocean_config.js';
import { buildWorld } from './ocean_world.js';
import { buildCarrier } from './ocean_carrier.js';
import { OceanGame } from './ocean_game.js';
import { applySurfaceDetail } from '../stage_surface.js';   // [2026-12-17]
import { addNavLights } from '../stage_navlights.js';   // [2026-12-17] G47 航空灯

/**
 * Build the `ocean` destination per 60_stage_common.md §4.
 * @param {object} THREE
 * @param {object} [opts] - { renderer, pc, phone, quality }
 */
export function build(THREE, opts = {}) {
  const pc = opts.pc != null ? !!opts.pc : (opts.phone != null ? !opts.phone : true);
  const phone = !pc;
  const st = CONFIG.stage;

  const world = buildWorld(THREE, pc ? 'pc' : 'phone', { renderer: opts.renderer || null });
  const carrier = buildCarrier(THREE, {}, { pc, phone, fogU: world.stage.fogU });

  world.stage.add(carrier.group);
  applySurfaceDetail(THREE, carrier.group, { phone, peel: 0.3 });   // [2026-12-17] 空中母艦の鋼材に細かい凹みと艶のムラ。G47：塗装はがれを少し（G46 A2）
  addNavLights(THREE, carrier.group, { phone, size: 3.5, gap: 150 });   // [2026-12-17] G47：母艦の塔に赤い明滅、左右の端に赤・緑の舷灯、前後に白いストロボ（G46 A1・A2）
  world.stage.setTexBytes((world.texBytes || 0) + (carrier.texBytes || 0));

  const sharedParts = {
    stage: world.stage,
    sea: world.sea,
    clouds: world.clouds,
    carrier,
    baseFogDensity: world.baseFogDensity,
  };

  return {
    id: st.id,
    group: new THREE.Group(),
    boxes: world.colliders,
    radius: st.radius,
    gravity: st.gravity,
    ground: world.ground,
    spawn: [st.spawn.x, st.spawn.y, st.spawn.z],
    yaw: world.yaw,
    speed: st.speed,
    fog: {
      color: CONFIG.fog.color,
      near: st.fogNear,
      far: st.fogFar,
    },
    wingFollow: st.wingFollow,
    keep: st.keep,
    space: st.space,
    stage: world.stage,
    perfPoints: world.perfPoints,
    game: (ctx) => new OceanGame(ctx, sharedParts),
    stats: () => world.stage.stats(),
    dispose() {
      world.stage.remove(carrier.group);
      carrier.dispose();
      world.dispose();
    },
  };
}
