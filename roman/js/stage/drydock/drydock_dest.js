// drydock_dest.js — Destination module entry point for Stage DRYDOCK (Task G29).
// Layer 7 (dest): imports only drydock_config.js, drydock_world.js, drydock_game.js.

import { CONFIG, TIER } from './drydock_config.js';
import { buildWorld } from './drydock_world.js';
import { DrydockGame } from './drydock_game.js';
import { applySurfaceDetail } from '../stage_surface.js';   // [2026-12-17] 鋼材の細かい凹みと艶のムラ
import { addNavLights } from '../stage_navlights.js';   // [2026-12-17] G47 航空灯
import { addWeldSparks } from '../stage_weld.js';   // [2026-12-17] G47 溶接の火花

function countSceneStats(group) {
  let calls = 0;
  let tris = 0;
  group.traverse((obj) => {
    if (!obj || !obj.visible) return;
    if (obj.isInstancedMesh) {
      const n = obj.count || 0;
      if (n <= 0) return;
      calls++;
      const g = obj.geometry;
      if (g) {
        const idx = g.index;
        const per = idx ? idx.count / 3 : (g.attributes.position ? g.attributes.position.count / 3 : 0);
        tris += per * n;
      }
    } else if (obj.isMesh) {
      calls++;
      const g = obj.geometry;
      if (g) {
        const idx = g.index;
        const per = idx ? idx.count / 3 : (g.attributes.position ? g.attributes.position.count / 3 : 0);
        tris += per;
      }
    }
  });
  return { calls, tris: Math.round(tris) };
}

export async function build(THREE, opts = {}) {
  const pc = opts.pc != null ? !!opts.pc : !opts.phone;
  const tier = pc ? TIER.pc : TIER.phone;
  const world = buildWorld(THREE, { pc, phone: !pc });
  applySurfaceDetail(THREE, world.group, { phone: !pc });   // [2026-12-17]
  addNavLights(THREE, world.group, { phone: !pc, size: 4, gap: 200 });   // [2026-12-17] G47：一番高い所に赤い明滅、端に白いストロボ（G46 D1）
  addWeldSparks(THREE, world.group, { phone: !pc, size: 10, count: 6, gap: 150, scale: 3 });   // [2026-12-17] G47：建造中の船体の上で溶接の火花（G46 D1）

  let activeGame = null;

  return {
    id: CONFIG.id,
    code: CONFIG.code,
    base: CONFIG.base.slice(),
    group: world.group,
    boxes: [],
    spawn: CONFIG.spawn.slice(),
    yaw: CONFIG.spawnYaw,
    ground() { return null; },
    gravity: CONFIG.gravity,
    radius: CONFIG.radius,
    wingFollow: true,
    keep: true,
    space: true,
    stage: null,
    game(ctx) {
      activeGame = new DrydockGame(ctx, world);
      return activeGame;
    },
    stats() {
      const { calls, tris } = countSceneStats(world.group);
      return {
        calls,
        tris,
        particlesMax: tier.burstMax,
        colliderShapes: world.collider.shapeCount,
        phase: activeGame ? activeGame.phase : 0,
      };
    },
  };
}

export default build;
