// millring_belt.js — Asteroid belt & space dust for the mining ring stage (G19).
// Follows 75_stage_millring_design.md §3 with deterministic mulberry32(seed = 4401).

import { RockField } from '../stage_rocks.js';
import { SpaceDust } from '../stage_dust.js';

export const SPAWN_POS = [2600, 300, 7600];
export const BELT_MIN_R = 1900;
export const BELT_MAX_R = 7000;
export const BELT_MAX_Y = 600;
export const SLUG_LANE_CLEAR = 300;
export const SPAWN_LINE_CLEAR = 250;

/**
 * Deterministic PRNG (mulberry32).
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Shortest distance from point (px, py, pz) to segment A(ax, ay, az)..B(bx, by, bz).
 */
export function distPointToSegment(px, py, pz, ax, ay, az, bx, by, bz) {
  const abx = bx - ax, aby = by - ay, abz = bz - az;
  const ab2 = abx * abx + aby * aby + abz * abz;
  let t = 0;
  if (ab2 > 1e-12) {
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
 * Distance from point (px, py, pz) to the slug lane ray (0, 0, z) for z >= 1700.
 */
export function distPointToSlugLane(px, py, pz) {
  const cz = pz < 1700 ? 1700 : pz;
  return Math.hypot(px, py, pz - cz);
}

/**
 * Returns true if (x, y, z) satisfies every placement rule of design §3.
 */
export function isValidRockPos(x, y, z, radius = 0) {
  const r = Math.hypot(x, y, z);
  if (r <= BELT_MIN_R || r >= BELT_MAX_R) return false;
  if (Math.abs(y) >= BELT_MAX_Y) return false;

  // Exclude within 300 m of the slug lane (x = 0, y = 0, z > 1700)
  if (distPointToSlugLane(x, y, z) < SLUG_LANE_CLEAR + radius) return false;

  // Exclude within 250 m of spawn point or segment from spawn to origin
  const sx = SPAWN_POS[0], sy = SPAWN_POS[1], sz = SPAWN_POS[2];
  if (distPointToSegment(x, y, z, sx, sy, sz, 0, 0, 0) < SPAWN_LINE_CLEAR + radius) {
    return false;
  }

  return true;
}

/**
 * Build the asteroid belt (RockField) and ambient SpaceDust.
 * PC: 900 small (r 4..40 log-uniform) + 40 big (r 80..160).
 * Phone: 300 small + 20 big.
 */
export function buildBelt(THREE, pc = true, seed = 4401) {
  const smallTarget = pc ? 900 : 300;
  const bigTarget = pc ? 40 : 20;
  const totalTarget = smallTarget + bigTarget;

  const rocks = new RockField(THREE, {
    pc,
    maxRocks: totalTarget + 16,
    poolSize: pc ? 300 : 100,
    seed,
  });

  // Apply design §3 belt colours (#4A4038 to #6B5E52, roughness 0.9, metallic veins on 2 shapes)
  const rockPalette = [0x4A4038, 0x554A41, 0x5F5349, 0x6B5E52, 0x52483F, 0x64574C];
  if (rocks._mats) {
    for (let s = 0; s < rocks._mats.length; s++) {
      const m = rocks._mats[s];
      m.color.setHex(rockPalette[s % rockPalette.length]);
      m.roughness = 0.9;
      m.metalness = (s === 2 || s === 5) ? 0.6 : 0.1;
    }
  }

  const rand = mulberry32(seed);
  const p = new THREE.Vector3();
  const bigIndices = [];
  const placements = []; // { index, pos: [x,y,z], radius, big }

  const drawCandidate = (radius) => {
    for (let tries = 0; tries < 20; tries++) {
      const ang = rand() * Math.PI * 2;
      // Uniform in annulus area
      const u = rand();
      const dist = Math.sqrt(
        BELT_MIN_R * BELT_MIN_R + u * (BELT_MAX_R * BELT_MAX_R - BELT_MIN_R * BELT_MIN_R),
      );
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      const y = (rand() * 2 - 1) * (BELT_MAX_Y - 1);
      if (isValidRockPos(x, y, z, radius)) {
        p.set(x, y, z);
        return true;
      }
    }
    return false;
  };

  // Place big rocks first (radius 80..160)
  for (let i = 0; i < bigTarget; i++) {
    const radius = 80 + rand() * 80;
    if (drawCandidate(radius)) {
      const idx = rocks.add(p, radius, i % 6);
      if (idx >= 0) {
        bigIndices.push(idx);
        placements.push({ index: idx, pos: [p.x, p.y, p.z], radius, big: true });
      }
    }
  }

  // Place small rocks (radius 4..40 log-uniform)
  for (let i = 0; i < smallTarget; i++) {
    const radius = 4 * Math.pow(10, rand()); // 4..40 log-uniform
    if (drawCandidate(radius)) {
      const idx = rocks.add(p, radius, i % 6);
      if (idx >= 0) {
        placements.push({ index: idx, pos: [p.x, p.y, p.z], radius, big: false });
      }
    }
  }

  // Initial instance build from spawn
  p.set(SPAWN_POS[0], SPAWN_POS[1], SPAWN_POS[2]);
  rocks.update(0, p);

  // Space dust everywhere (brighter toward the sun)
  const dust = new SpaceDust(THREE, {
    pc,
    max: pc ? 1600 : 400,
    box: 2200,
    drift: 6,
    size: pc ? 3.2 : 3.8,
    color: 0xd8d2c6,
    seed: seed + 17,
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
