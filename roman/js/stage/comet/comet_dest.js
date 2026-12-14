// comet_dest.js — Glue (destination module) for COLD WAKE (stage id: comet).
// Exports async build(THREE, opts) per 60 §4, 73 §2, and G28 Step 7.
// Imports SUN_DIR from ../../space.js when available, falling back to CONFIG.sunDir.

import { CONFIG, TIER } from './comet_config.js';
import { buildWorld } from './comet_world.js';
import { CometJets } from './comet_jets.js';
import { CometRig } from './comet_rig.js';
import { CometSkimmers } from './comet_skimmers.js';
import { CometPing } from './comet_ping.js';
import { CometCine } from './comet_cine.js';
import { CometGame } from './comet_game.js';

function buildPerfPoints(world, jets, rig) {
  const pp = CONFIG.perfPoints;
  const j1 = jets.jets[pp.p3JetIndex];
  const p3Pos = [
    j1.vent.x + j1.dir.x * pp.p3Dist + j1.tanU.x * pp.p3SideOffset,
    j1.vent.y + j1.dir.y * pp.p3Dist + j1.tanU.y * pp.p3SideOffset,
    j1.vent.z + j1.dir.z * pp.p3Dist + j1.tanU.z * pp.p3SideOffset,
  ];
  const p3Look = [
    j1.vent.x + j1.dir.x * pp.p3Dist * 0.5,
    j1.vent.y + j1.dir.y * pp.p3Dist * 0.5,
    j1.vent.z + j1.dir.z * pp.p3Dist * 0.5,
  ];

  const rp = rig.basePos;
  const rn = rig.ventNormal;
  const rs = rig.sideAxis;
  const p4Pos = [
    rp.x + rs.x * pp.p4RigDist,
    rp.y + rs.y * pp.p4RigDist,
    rp.z + rs.z * pp.p4RigDist,
  ];
  const p4Look = [rp.x, rp.y, rp.z];

  const p5Pos = [
    rp.x + rn.x * pp.p5RigDist,
    rp.y + rn.y * pp.p5RigDist,
    rp.z + rn.z * pp.p5RigDist,
  ];
  const p5Look = [rp.x, rp.y, rp.z];

  const td = world.tailDir;
  const p6Pos = [
    td.x * pp.p6TailAlong + pp.p6TailSide,
    td.y * pp.p6TailAlong,
    td.z * pp.p6TailAlong,
  ];
  const p6Look = [0, 0, 0];

  return [
    { pos: [pp.p1Pos[0], pp.p1Pos[1], pp.p1Pos[2]], look: [pp.p1Look[0], pp.p1Look[1], pp.p1Look[2]] },
    { pos: [pp.p2Pos[0], pp.p2Pos[1], pp.p2Pos[2]], look: [pp.p2Look[0], pp.p2Look[1], pp.p2Look[2]] },
    { pos: p3Pos, look: p3Look },
    { pos: p4Pos, look: p4Look },
    { pos: p5Pos, look: p5Look },
    { pos: p6Pos, look: p6Look },
  ];
}

export async function build(THREE, opts = {}) {
  const isPc = opts.pc != null ? !!opts.pc : !opts.phone;
  const tier = isPc ? TIER.pc : TIER.phone;

  let sunDir = null;
  try {
    const sp = await import('../../space.js');
    if (sp && sp.SUN_DIR) sunDir = sp.SUN_DIR;
  } catch {
    // Fallback to CONFIG.sunDir when space.js dependencies are unavailable in standalone tests
  }

  const group = new THREE.Group();
  group.name = 'dest_comet';

  const baseVec = new THREE.Vector3(CONFIG.base[0], CONFIG.base[1], CONFIG.base[2]);

  const world = buildWorld(THREE, tier, sunDir);
  const jets = new CometJets(THREE, tier, world.sunDir);
  const rig = new CometRig(THREE, tier, baseVec, world.colliders);
  const skimmers = new CometSkimmers(THREE, tier, baseVec);
  const ping = new CometPing(THREE);
  const cine = new CometCine(THREE, tier, { jets, rig, world });

  group.add(world.group, jets.group, rig.group, skimmers.group, ping.group, cine.group);

  const perfPoints = buildPerfPoints(world, jets, rig);
  const parts = { tier, world, jets, rig, skimmers, ping, cine, perfPoints };

  return {
    group,
    boxes: [],
    spawn: [CONFIG.spawn[0], CONFIG.spawn[1], CONFIG.spawn[2]],
    yaw: CONFIG.spawnYaw,
    ground: () => null,
    gravity: CONFIG.gravity,
    space: true,
    radius: CONFIG.radius,
    exit: null,
    wingFollow: true,
    keep: true,
    fog: {
      color: CONFIG.fog.outside.color,
      near: CONFIG.fog.outside.near,
      far: CONFIG.fog.outside.far,
    },
    game: (ctx) => new CometGame(ctx, parts),
    perfPoints,
  };
}
