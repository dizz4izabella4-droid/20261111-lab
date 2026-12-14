// Bright-ocean destination module (stage id `ocean`, episode code AZURE BREAK).
// Exports build(THREE, opts) per 60_stage_common.md §4.

import {
  FLOOR,
  SPAWN,
  SUN_DIR,
  FANS,
  carrierPose,
  toWorld,
} from './ocean_math.js';
import { createStageRenderer } from '../stage_kit.js';
import { createOceanSea } from './ocean_sea.js';
import { createOceanClouds } from './ocean_clouds.js';
import { buildCarrier } from './ocean_carrier.js';
import { OceanGame } from './ocean_game.js';

const BASE_FOG_DENSITY = 0.000032;

/**
 * Compute initial yaw (radians) so the player at SPAWN faces the carrier at t = 0.
 */
function initialYaw(THREE) {
  const pose = {
    pos: new THREE.Vector3(),
    quat: new THREE.Quaternion(),
    vel: new THREE.Vector3(),
  };
  carrierPose(0, { lost: 0, sinceLast: 0, since4: 0 }, pose);
  const dx = pose.pos.x - SPAWN.x;
  const dz = pose.pos.z - SPAWN.z;
  return Math.atan2(-dx, -dz);
}

/**
 * Build the 7 measurement points from 70_stage_ocean_dogfight_design.md §8.
 */
function buildPerfPoints(THREE, clouds) {
  const pose0 = {
    pos: new THREE.Vector3(),
    quat: new THREE.Quaternion(),
    vel: new THREE.Vector3(),
  };
  carrierPose(0, { lost: 0, sinceLast: 0, since4: 0 }, pose0);

  const p3Pos = toWorld(pose0, { x: 0, y: 160, z: 320 }, new THREE.Vector3());
  const p3Look = toWorld(pose0, { x: 0, y: 95, z: -480 }, new THREE.Vector3());

  const p4Pos = toWorld(pose0, { x: FANS[2].x, y: -280, z: FANS[2].z + 140 }, new THREE.Vector3());
  const p4Look = toWorld(pose0, { x: FANS[2].x, y: -80, z: FANS[2].z }, new THREE.Vector3());

  const cl0 = clouds && clouds.clusters && clouds.clusters[0]
    ? clouds.clusters[0]
    : { x: -3000, y: 1500, z: 2500 };

  return [
    // 1. Establishing shot (O1)
    {
      name: '1. Establishing (O1)',
      pos: [SPAWN.x, SPAWN.y, SPAWN.z],
      look: [pose0.pos.x, pose0.pos.y, pose0.pos.z],
    },
    // 2. Dogfight turn with sun in view (O2)
    {
      name: '2. Dogfight & Sun (O2)',
      pos: [pose0.pos.x - 1600, 1800, pose0.pos.z - 900],
      look: [
        pose0.pos.x - 1600 + SUN_DIR.x * 1200,
        1800 + SUN_DIR.y * 650,
        pose0.pos.z - 900 + SUN_DIR.z * 1200,
      ],
    },
    // 3. Inside barrier, 80 m above dorsal deck looking along carrier (O3)
    {
      name: '3. Inside Barrier (O3)',
      pos: [p3Pos.x, p3Pos.y, p3Pos.z],
      look: [p3Look.x, p3Look.y, p3Look.z],
    },
    // 4. 200 m below belly looking up at open fans (O4)
    {
      name: '4. Belly Lift Fans (O4)',
      pos: [p4Pos.x, p4Pos.y, p4Pos.z],
      look: [p4Look.x, p4Look.y, p4Look.z],
    },
    // 5. 2 km from carrier during the fall at 10 s (O5)
    {
      name: '5. Carrier Fall (O5)',
      pos: [pose0.pos.x - 1600, pose0.pos.y + 450, pose0.pos.z + 1200],
      look: [pose0.pos.x, pose0.pos.y - 300, pose0.pos.z],
    },
    // 6. Inside a cloud cluster (worst case cloud overdraw)
    {
      name: '6. Inside Cloud Cluster',
      pos: [cl0.x, cl0.y, cl0.z],
      look: [pose0.pos.x, pose0.pos.y, pose0.pos.z],
    },
    // 7. 14 km altitude looking down at the curved sea (the climb)
    {
      name: '7. 14 km Climb',
      pos: [0, 14000, 0],
      look: [0, 0, -9000],
    },
  ];
}

/**
 * Build the `ocean` destination per 60_stage_common.md §4.
 * @param {object} THREE
 * @param {object} [opts] - { renderer, pc, phone, quality }
 */
export function build(THREE, opts = {}) {
  const pc = opts.pc != null ? !!opts.pc : (opts.phone != null ? !opts.phone : true);
  const phone = !pc;

  const stage = createStageRenderer(THREE, opts.renderer || null, {
    pc,
    phone,
    far: 40000,
    sun: {
      dir: [SUN_DIR.x, SUN_DIR.y, SUN_DIR.z],
      color: 0xFFF4E0,
      intensity: 3.0,
    },
    hemi: {
      sky: 0x7AB8EE,
      ground: 0x1D5C82,
      intensity: 0.85,
    },
    sky: {
      zenith: 0x2D6FD2,
      horizon: 0xCFE6F7,
      sun: 0xFFF4E0,
      ridgeline: false,
    },
    fog: {
      color: 0xCFE6F7,
      density: BASE_FOG_DENSITY,
      heightFalloff: 0.00055,
      baseY: 0,
      inscatter: 0.45,
    },
    groundFn: () => FLOOR,
  });

  const clouds = createOceanClouds(THREE, { pc, fogU: stage.fogU });
  const sea = createOceanSea(THREE, {
    pc,
    fogU: stage.fogU,
    cloudMask: clouds.cloudMask,
    maskCenter: clouds.maskCenter,
    maskHalfSpan: clouds.maskHalfSpan,
  });
  const carrier = buildCarrier(THREE, {}, { pc, phone, fogU: stage.fogU });

  stage.add(sea.mesh);
  stage.add(clouds.group);
  stage.add(carrier.group);
  stage.setTexBytes((sea.texBytes || 0) + (clouds.texBytes || 0) + (carrier.texBytes || 0));

  const perfPoints = buildPerfPoints(THREE, clouds);
  const yaw = initialYaw(THREE);

  const sharedParts = {
    stage,
    sea,
    clouds,
    carrier,
    baseFogDensity: BASE_FOG_DENSITY,
  };

  return {
    id: 'ocean',
    group: new THREE.Group(), // 統合時追加：warp.ensure が group と boxes を求める（母艦の当たりは OceanGame が持つ）
    boxes: [],
    radius: 20000,
    gravity: 0,
    ground: () => FLOOR,
    spawn: [SPAWN.x, SPAWN.y, SPAWN.z],
    yaw,
    speed: 300,
    fog: {
      color: 0xCFE6F7,
      near: 1200,
      far: 40000,
    },
    wingFollow: true,
    keep: true,
    space: false,
    stage,
    perfPoints,
    game: (ctx) => new OceanGame(ctx, sharedParts),
    stats: () => stage.stats(),
    dispose() {
      stage.remove(sea.mesh);
      stage.remove(clouds.group);
      stage.remove(carrier.group);
      sea.dispose();
      clouds.dispose();
      carrier.dispose();
      stage.dispose();
    },
  };
}
