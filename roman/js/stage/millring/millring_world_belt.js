// millring_world_belt.js — Layer 2 (world: asteroid belt & space dust).
// Deterministic mulberry32 PRNG and placement validation using CONFIG & TIER.

import { RockField } from '../stage_rocks.js';
import { SpaceDust } from '../stage_dust.js';
import { CONFIG, TIER } from './millring_config.js';

const BELT = CONFIG.belt;
const SPAWN = CONFIG.spawn;
const RAIL = CONFIG.rail;
const PHYS = CONFIG.physics;
const COL = CONFIG.colors;

/**
 * Deterministic PRNG (mulberry32).
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + BELT.prngMulA) | 0;
    let t = Math.imul(a ^ (a >>> BELT.prngShift1), 1 | a);
    t = (t + Math.imul(t ^ (t >>> BELT.prngShift2), BELT.prngMulB | t)) ^ t;
    return ((t ^ (t >>> BELT.prngShift3)) >>> 0) / BELT.prngDiv;
  };
}

/**
 * Shortest distance from point (px, py, pz) to segment A(ax, ay, az)..B(bx, by, bz).
 */
export function distPointToSegment(px, py, pz, ax, ay, az, bx, by, bz) {
  const abx = bx - ax, aby = by - ay, abz = bz - az;
  const ab2 = abx * abx + aby * aby + abz * abz;
  let t = 0;
  if (ab2 > PHYS.segEps) {
    t = ((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / ab2;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
  }
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const cz = az + abz * t;
  return Math.hypot(px - cx, py - cy, pz - cz);
}

/**
 * Distance from point (px, py, pz) to the slug lane ray (0, 0, z) for z >= RAIL.z1.
 */
export function distPointToSlugLane(px, py, pz) {
  const cz = pz < RAIL.z1 ? RAIL.z1 : pz;
  return Math.hypot(px, py, pz - cz);
}

/**
 * Returns true if (x, y, z) satisfies every placement rule of design §3.
 */
export function isValidRockPos(x, y, z, radius = 0) {
  const r = Math.hypot(x, y, z);
  if (r <= BELT.minR || r >= BELT.maxR) return false;
  if (Math.abs(y) >= BELT.maxY) return false;

  if (distPointToSlugLane(x, y, z) < BELT.slugLaneClear + radius) return false;

  const sp = SPAWN.pos;
  if (distPointToSegment(x, y, z, sp[0], sp[1], sp[2], 0, 0, 0) < BELT.spawnLineClear + radius) {
    return false;
  }
  return true;
}

/**
 * Build the asteroid belt (RockField) and ambient SpaceDust.
 */
export function buildBelt(THREE, pc = true, seed = CONFIG.dest.seed) {
  const tier = pc ? TIER.pc : TIER.phone;
  const smallTarget = tier.beltSmallCount;
  const bigTarget = tier.beltBigCount;
  const totalTarget = smallTarget + bigTarget;

  const rocks = new RockField(THREE, {
    pc,
    maxRocks: totalTarget + BELT.extraRockCapacity,
    poolSize: tier.rockPoolSize,
    seed,
  });

  const rockPalette = COL.rockPalette;
  if (rocks._mats) {
    for (let s = 0; s < rocks._mats.length; s++) {
      const m = rocks._mats[s];
      m.color.setHex(rockPalette[s % rockPalette.length]);
      m.roughness = BELT.rockRoughness;
      m.metalness = (s === BELT.rockVeinShapeA || s === BELT.rockVeinShapeB)
        ? BELT.rockMetalnessVein
        : BELT.rockMetalnessPlain;
    }
  }

  const rand = mulberry32(seed);
  const p = new THREE.Vector3();
  const bigIndices = [];
  const placements = [];

  const minR2 = BELT.minR * BELT.minR;
  const spanR2 = BELT.maxR * BELT.maxR - minR2;

  const drawCandidate = (radius) => {
    for (let tries = 0; tries < BELT.maxPlacementTries; tries++) {
      const ang = rand() * Math.PI * 2;
      const u = rand();
      const dist = Math.sqrt(minR2 + u * spanR2);
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      const y = (rand() * 2 - 1) * (BELT.maxY - 1);
      if (isValidRockPos(x, y, z, radius)) {
        p.set(x, y, z);
        return true;
      }
    }
    return false;
  };

  for (let i = 0; i < bigTarget; i++) {
    const radius = BELT.bigRadiusMin + rand() * BELT.bigRadiusRange;
    if (drawCandidate(radius)) {
      const idx = rocks.add(p, radius, i % BELT.shapeCount);
      if (idx >= 0) {
        bigIndices.push(idx);
        placements.push({ index: idx, pos: [p.x, p.y, p.z], radius, big: true });
      }
    }
  }

  for (let i = 0; i < smallTarget; i++) {
    const radius = BELT.smallRadiusMin * Math.pow(BELT.smallRadiusLogBase, rand());
    if (drawCandidate(radius)) {
      const idx = rocks.add(p, radius, i % BELT.shapeCount);
      if (idx >= 0) {
        placements.push({ index: idx, pos: [p.x, p.y, p.z], radius, big: false });
      }
    }
  }

  const sp = SPAWN.pos;
  p.set(sp[0], sp[1], sp[2]);
  rocks.update(0, p);

  const dust = new SpaceDust(THREE, {
    pc,
    max: tier.dustMax,
    box: BELT.dustBox,
    drift: BELT.dustDrift,
    size: tier.dustSize,
    color: COL.dust,
    seed: seed + BELT.dustSeedOffset,
  });

  const group = new THREE.Group();
  group.name = 'millring_belt_group';
  group.add(rocks.group, dust.mesh);

  return {
    group,
    rocks,
    dust,
    bigIndices,
    placements,
    dispose() {
      rocks.dispose();
      dust.dispose();
    },
  };
}
