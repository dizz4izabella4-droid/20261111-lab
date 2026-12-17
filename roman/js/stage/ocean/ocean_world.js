// Layer 2 (world): builds the static bright-ocean environment (stage renderer, sky, fog, sea, clouds),
// initial spawn heading, ground floor function, and measurement points.
// Knows nothing about phases, hostiles, or radio lines.

import { CONFIG } from './ocean_config.js';
import { FLOOR, SPAWN, SUN_DIR, FANS, carrierPose, toWorld } from './ocean_math.js';
import { createStageRenderer } from '../stage_kit.js';
import { stageBandsFor } from '../stage_bands.js';   // [2026-12-16] 地平の帯（G45 洋上、届くまで off）
import { createOceanSea } from './ocean_world_sea.js';
import { createOceanClouds } from './ocean_world_clouds.js';
import { createOceanHighClouds } from './ocean_sky_clouds.js';   // [2026-12-17] 空の高い雲（Poly Haven CC0）

/**
 * Compute initial yaw (radians) so the player at SPAWN faces the carrier at t = 0.
 */
export function initialYaw(THREE) {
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
export function buildPerfPoints(THREE, clouds) {
  const pp = CONFIG.perfPoints;
  const pose0 = {
    pos: new THREE.Vector3(),
    quat: new THREE.Quaternion(),
    vel: new THREE.Vector3(),
  };
  carrierPose(0, { lost: 0, sinceLast: 0, since4: 0 }, pose0);

  const p3Pos = toWorld(pose0, pp.p3LocalPos, new THREE.Vector3());
  const p3Look = toWorld(pose0, pp.p3LocalLook, new THREE.Vector3());

  const fanRef = FANS[pp.p4FanIndex];
  const p4Pos = toWorld(pose0, { x: fanRef.x, y: pp.p4PosY, z: fanRef.z + pp.p4PosZOff }, new THREE.Vector3());
  const p4Look = toWorld(pose0, { x: fanRef.x, y: pp.p4LookY, z: fanRef.z }, new THREE.Vector3());

  const cl0 = clouds && clouds.clusters && clouds.clusters[0]
    ? clouds.clusters[0]
    : pp.p6Fallback;

  return [
    {
      name: '1. Establishing (O1)',
      pos: [SPAWN.x, SPAWN.y, SPAWN.z],
      look: [pose0.pos.x, pose0.pos.y, pose0.pos.z],
    },
    {
      name: '2. Dogfight & Sun (O2)',
      pos: [pose0.pos.x + pp.p2OffX, pp.p2Y, pose0.pos.z + pp.p2OffZ],
      look: [
        pose0.pos.x + pp.p2OffX + SUN_DIR.x * pp.p2SunLookXZ,
        pp.p2Y + SUN_DIR.y * pp.p2SunLookY,
        pose0.pos.z + pp.p2OffZ + SUN_DIR.z * pp.p2SunLookXZ,
      ],
    },
    {
      name: '3. Inside Barrier (O3)',
      pos: [p3Pos.x, p3Pos.y, p3Pos.z],
      look: [p3Look.x, p3Look.y, p3Look.z],
    },
    {
      name: '4. Belly Lift Fans (O4)',
      pos: [p4Pos.x, p4Pos.y, p4Pos.z],
      look: [p4Look.x, p4Look.y, p4Look.z],
    },
    {
      name: '5. Carrier Fall (O5)',
      pos: [pose0.pos.x + pp.p5OffX, pose0.pos.y + pp.p5OffY, pose0.pos.z + pp.p5OffZ],
      look: [pose0.pos.x, pose0.pos.y + pp.p5LookYOff, pose0.pos.z],
    },
    {
      name: '6. Inside Cloud Cluster',
      pos: [cl0.x, cl0.y, cl0.z],
      look: [pose0.pos.x, pose0.pos.y, pose0.pos.z],
    },
    {
      name: '7. 14 km Climb',
      pos: [0, pp.p7PosY, 0],
      look: [0, 0, pp.p7LookZ],
    },
  ];
}

/**
 * Build the bright-ocean static world (sky, sun, fog, sea, clouds, floor).
 * @param {object} THREE
 * @param {'pc'|'phone'|boolean} [tier='pc']
 * @param {object} [opts] - { renderer }
 */
export function buildWorld(THREE, tier = 'pc', opts = {}) {
  const pc = typeof tier === 'string' ? tier !== 'phone' : !!tier;
  const phone = !pc;
  const fogCfg = CONFIG.fog;

  const stage = createStageRenderer(THREE, opts.renderer || null, {
    pc,
    phone,
    far: CONFIG.stage.far,
    sun: {
      dir: [SUN_DIR.x, SUN_DIR.y, SUN_DIR.z],
      color: CONFIG.sun.color,
      intensity: CONFIG.sun.intensity,
    },
    hemi: {
      sky: CONFIG.hemi.sky,
      ground: CONFIG.hemi.ground,
      intensity: CONFIG.hemi.intensity,
    },
    sky: {
      zenith: CONFIG.sky.zenith,
      horizon: CONFIG.sky.horizon,
      sun: CONFIG.sky.sun,
      ridgeline: CONFIG.sky.ridgeline,
    },
    fog: {
      color: fogCfg.color,
      density: fogCfg.baseDensity,
      heightFalloff: fogCfg.heightFalloff,
      baseY: fogCfg.baseY,
      inscatter: fogCfg.inscatter,
    },
    groundFn: () => FLOOR,
    bands: stageBandsFor('ocean'),
  });

  const clouds = createOceanClouds(THREE, { pc, fogU: stage.fogU });
  const sea = createOceanSea(THREE, {
    pc,
    fogU: stage.fogU,
    cloudMask: clouds.cloudMask,
    maskCenter: clouds.maskCenter,
    maskHalfSpan: clouds.maskHalfSpan,
  });

  stage.add(sea.mesh);
  stage.add(clouds.group);
  const highClouds = createOceanHighClouds(THREE, { pc, sunDir: new THREE.Vector3(SUN_DIR.x, SUN_DIR.y, SUN_DIR.z) });
  stage.add(highClouds.mesh);

  const perfPoints = buildPerfPoints(THREE, clouds);
  const yaw = initialYaw(THREE);

  return {
    stage,
    sea,
    clouds,
    highClouds,
    colliders: [],
    ground: () => FLOOR,
    baseFogDensity: fogCfg.baseDensity,
    perfPoints,
    yaw,
    texBytes: (sea.texBytes || 0) + (clouds.texBytes || 0) + (highClouds.texBytes || 0),
    update(dt, cam, altKm, sfx) {
      if (stage && stage.sky && stage.sky.setAltitudeKm) {
        stage.sky.setAltitudeKm(altKm);
      }
      if (sea) {
        sea.update(dt, cam, altKm);
      }
      if (clouds) {
        clouds.update(dt, cam, stage ? stage.fogU : null, fogCfg.baseDensity, sfx);
      }
      highClouds.update(dt, altKm);
    },
    dispose() {
      stage.remove(sea.mesh);
      stage.remove(clouds.group);
      stage.remove(highClouds.mesh);
      highClouds.dispose();
      sea.dispose();
      clouds.dispose();
      stage.dispose();
    },
  };
}
