// Destination module for the "canyon" ground stage (WHITE VEIN) (G15).
// Implements 60 §4 destination contract: builds stage renderer, loads textures,
// places Hakuro port (+90 deg Y at z = -11200), builds canyon meshes & particles,
// and wires CanyonGame.

import { createStageRenderer } from '../stage_kit.js';
import { loadSet, loadImage } from '../stage_tex.js';
import { applyStageFog } from '../stage_fog.js';
import { Streaks, Curtains, Burst, Sparkles, BlobShadow } from '../stage_fx.js';
import { build as hakuroBuild } from '../../dest/hakuro.js';
import {
  FLOOR_Y,
  PORT_Z,
  BOX_MAX,
  cx,
  zOfS,
  rimAt,
  canyonFloor,
  halfBase,
  setPortGround,
  floorAt,
  wallBoxesAt,
} from './canyon_shape.js';
import { makeMaterials, CANYON_PALETTE } from './canyon_materials.js';
import { buildCanyon } from './canyon_mesh.js';
import { CanyonGame } from './canyon_game.js';

const PORT_FOOTPRINT = Object.freeze({
  x0: -440,
  z0: -11920,
  x1: 340,
  z1: -10480,
});

// Hakuro terrace positions mapped via +90 deg Y + (0, 0, PORT_Z): (hx, hy, hz) -> (hz, hy, -hx + PORT_Z)
const PORT_POD_POSITIONS = Object.freeze([
  [-80, 44.5, -11000],
  [-80, 44.5, -11400],
  [110, 40.5, -11400],
  [170, 40.5, -11640],
]);

/**
 * Map a point from Hakuro local space to canyon local space (+90 deg around Y, offset z = PORT_Z).
 */
export function transformHakuroPoint(hx, hy, hz, portZ = PORT_Z) {
  return [hz, hy, -hx + portZ];
}

/**
 * Map an axis-aligned box [x0,y0,z0,x1,y1,z1] (or {b, graze}) from Hakuro space to canyon space.
 */
export function transformHakuroBox(entry, portZ = PORT_Z) {
  const b = Array.isArray(entry) ? entry : entry.b;
  const nx0 = Math.min(b[2], b[5]);
  const nx1 = Math.max(b[2], b[5]);
  const ny0 = Math.min(b[1], b[4]);
  const ny1 = Math.max(b[1], b[4]);
  const nz0 = Math.min(-b[3] + portZ, -b[0] + portZ);
  const nz1 = Math.max(-b[3] + portZ, -b[0] + portZ);
  return [nx0, ny0, nz0, nx1, ny1, nz1];
}

/**
 * Build the 6 measurement points of 61 §10 (in perf fly-through order 1 -> 2 -> 3 -> 6 -> 4 -> 5,
 * with `id` 1..6 for viewer selection).
 */
export function buildPerfPoints() {
  const z2 = zOfS(1400);
  const z3 = zOfS(4600);
  const z4 = zOfS(8450);
  const z4Dam = zOfS(8600);
  const z5 = zOfS(9700);
  const z6 = zOfS(2100);

  const p1 = {
    id: 1,
    name: '1. Establishing (A1)',
    pos: [0, 520, 1400],
    look: [0, 520 - 1000 * Math.tan((12 * Math.PI) / 180), 400],
  };
  const p2 = {
    id: 2,
    name: '2. Floor Run (A2)',
    pos: [cx(z2), canyonFloor(1400) + 30, z2],
    look: [cx(z2 - 400), canyonFloor(1800) + 30, z2 - 400],
  };
  const p3 = {
    id: 3,
    name: '3. Narrows Fight (A3)',
    pos: [cx(z3), canyonFloor(4600) + 60, z3],
    look: [cx(z3 - 400), canyonFloor(5000) + 55, z3 - 400],
  };
  const p4 = {
    id: 4,
    name: '4. Ice Lock Dam',
    pos: [cx(z4), canyonFloor(8450) + 40, z4],
    look: [cx(z4Dam), canyonFloor(8600) + 70, z4Dam],
  };
  const p5 = {
    id: 5,
    name: '5. Port Basin (A4)',
    pos: [cx(z5), 160, z5],
    look: [0, 80, PORT_Z],
  };
  const p6 = {
    id: 6,
    name: '6. Top-Down Stress',
    pos: [cx(z6), 260, z6],
    look: [cx(z6), canyonFloor(2100), z6 - 10],
  };

  // Perf path order: 1 -> 2 -> 3 -> 6 -> 4 -> 5
  return [p1, p2, p3, p6, p4, p5];
}

/**
 * Build the `canyon` ground stage destination module per 60 §4.
 */
export async function build(THREE, opts = {}) {
  const pc = opts.pc != null ? !!opts.pc : !opts.phone;
  const phone = !pc;

  // Sun: elevation 52 deg, local direction (0.25, 0.79, 0.56) normalized (61 §7)
  const sunDir = new THREE.Vector3(0.25, 0.79, 0.56).normalize();
  const sunColor = CANYON_PALETTE.sun;
  const fogColor = CANYON_PALETTE.horizon;
  const far = pc ? 12000 : 5000;

  const stage = createStageRenderer(THREE, opts.renderer, {
    pc,
    phone,
    far,
    sun: { dir: sunDir, color: sunColor, intensity: 2.9 },
    hemi: { sky: CANYON_PALETTE.skyZenith, ground: CANYON_PALETTE.shadowSnow, intensity: 0.82 },
    sky: {
      zenith: CANYON_PALETTE.deepIce,
      horizon: fogColor,
      fogColor,
      sunColor,
      wind: [-26, 6],
    },
    fog: {
      color: fogColor,
      sunColor,
      density: 0.00013,
      heightFalloff: 0.0013,
      baseY: FLOOR_Y,
      inscatter: 0.55,
    },
  });

  // Load PBR texture sets & optional D2 assets via stage_tex (safe procedural fallbacks)
  const [setRes, strataRes, bubblesRes, decalRes, m1Res, m2Res, m3Res] = await Promise.all([
    loadSet(THREE, 'canyon', [
      { name: 'snow', mean: CANYON_PALETTE.freshSnow },
      { name: 'ice', mean: CANYON_PALETTE.blueIce },
      { name: 'rock', mean: CANYON_PALETTE.slateRock },
    ], pc),
    loadImage(THREE, 'canyon', 'a05_strata.webp', pc),
    loadImage(THREE, 'canyon', 'a06_bubbles.webp', pc),
    loadImage(THREE, 'canyon', 'a17_pad_decals.webp', pc),
    loadImage(THREE, 'canyon', 'a07_ice_mountains_1.webp', pc),
    loadImage(THREE, 'canyon', 'a07_ice_mountains_2.webp', pc),
    loadImage(THREE, 'canyon', 'a07_ice_mountains_3.webp', pc),
  ]);

  const tex = {
    ...setRes.tex,
    strata: strataRes.tex,
    bubbles: bubblesRes.tex,
    padDecal: decalRes.tex,
  };
  const horizonTextures = [m1Res.tex, m2Res.tex, m3Res.tex].filter(Boolean);
  const loadedTexBytes = setRes.bytes + strataRes.bytes + bubblesRes.bytes + decalRes.bytes
    + m1Res.bytes + m2Res.bytes + m3Res.bytes;

  // Step 6: Build & place Hakuro port (+90 deg Y at (0, 0, PORT_Z)) BEFORE canyon Clipmap bake
  const hakuro = await hakuroBuild(THREE, { ...opts, phone }); // 統合時修正：hakuro.js の build は非同期
  hakuro.group.rotation.y = Math.PI / 2;
  hakuro.group.position.set(0, 0, PORT_Z);

  // Apply stage fog to Hakuro's materials so it blends with the basin atmosphere
  {
    const seen = new Set();
    hakuro.group.traverse((obj) => {
      if (!obj || !obj.isMesh || !obj.material) return;
      const ms = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (let i = 0; i < ms.length; i++) {
        const m = ms[i];
        if (m && !seen.has(m)) {
          seen.add(m);
          applyStageFog(m, stage.fogU);
        }
      }
    });
  }
  stage.add(hakuro.group);

  // Transform Hakuro collision boxes to canyon coordinates
  const hakuroBoxes = [];
  if (Array.isArray(hakuro.boxes)) {
    for (let i = 0; i < hakuro.boxes.length; i++) {
      hakuroBoxes.push(transformHakuroBox(hakuro.boxes[i], PORT_Z));
    }
  }

  // Register Hakuro ground into canyon_shape.js so floorAt & Clipmap blend smoothly over 150 m
  setPortGround(
    (lx, lz) => {
      const g = typeof hakuro.ground === 'function' ? hakuro.ground(-(lz - PORT_Z), lx) : null;
      return g != null ? g : FLOOR_Y;
    },
    PORT_FOOTPRINT.x0,
    PORT_FOOTPRINT.z0,
    PORT_FOOTPRINT.x1,
    PORT_FOOTPRINT.z1,
  );

  // Step 3 & 4: Materials and canyon geometry
  const mats = makeMaterials(THREE, tex, pc, {
    fogU: stage.fogU,
    sunDir,
    zenith: CANYON_PALETTE.deepIce,
    horizon: fogColor,
    sunColor,
  });

  const canyon = buildCanyon(THREE, mats, {
    pc,
    phone,
    portFootprint: PORT_FOOTPRINT,
    horizonTextures,
    fogU: stage.fogU,
  });
  stage.add(canyon.group);
  stage.setTexBytes(loadedTexBytes + canyon.clipmap.bytes);

  // Step 5: Particle FX (PC max 2660 <= 6000, phone max 590 <= 1200)
  const curtainRims = [];
  const curtainCount = pc ? 8 : 4;
  const curtainStep = pc ? 300 : 600;
  for (let i = 0; i < curtainCount; i++) {
    const s0 = (i + 1) * curtainStep;
    const s1 = s0 + 160;
    const z0 = zOfS(s0);
    const z1 = zOfS(s1);
    const x0 = cx(z0) + halfBase(s0, rimAt(s0) - canyonFloor(s0));
    const x1 = cx(z1) + halfBase(s1, rimAt(s1) - canyonFloor(s1));
    curtainRims.push([x0, rimAt(s0), z0, x1, rimAt(s1), z1]);
  }

  const curtains = new Curtains(THREE, {
    pc,
    max: pc ? 8 * 120 : 4 * 60,
    rims: curtainRims,
    rate: pc ? 180 : 48,
    color: [0.92, 0.96, 1.0],
    opacity: 0.42,
  });
  const streaks = new Streaks(THREE, {
    pc,
    max: pc ? 600 : 150,
    wind: [-28, -4, 6],
    color: [0.95, 0.98, 1.0],
    size: 1.9,
    opacity: 0.55,
  });
  const burst = new Burst(THREE, {
    pc,
    max: pc ? 800 : 200,
    opacity: 0.85,
  });
  const sparkles = new Sparkles(THREE, {
    pc,
    max: pc ? 300 : 0,
    radius: 220,
  });
  const blob = new BlobShadow(THREE, 8, { pc });

  stage.add(curtains.mesh);
  stage.add(streaks.mesh);
  stage.add(burst.mesh);
  if (pc) stage.add(sparkles.mesh);
  stage.add(blob.mesh);

  // Main-scene matching lights (per 60 §4)
  const group = new THREE.Group();
  const mainSun = new THREE.DirectionalLight(sunColor, 2.7);
  mainSun.position.copy(sunDir).multiplyScalar(1000);
  const mainHemi = new THREE.HemisphereLight(CANYON_PALETTE.skyZenith, CANYON_PALETTE.shadowSnow, 0.85);
  group.add(mainSun, mainHemi);

  // Combined static collision boxes (shelves + dam flanks + Hakuro port boxes)
  const staticBoxes = [
    ...canyon.staticBoxes,
    ...hakuroBoxes,
  ];

  // Zero-allocation wallBoxesAt wrapper safe against main.js in-place offset mutation
  const _wallOut = new Float64Array(BOX_MAX * 6);
  const _wallPool = new Array(BOX_MAX);
  for (let i = 0; i < BOX_MAX; i++) _wallPool[i] = [0, 0, 0, 0, 0, 0];
  const _wallRet = [];

  function boxesAt(lx, lz) {
    const n = wallBoxesAt(lx, lz, _wallOut);
    _wallRet.length = n;
    for (let i = 0; i < n; i++) {
      const b = _wallPool[i];
      const o = i * 6;
      b[0] = _wallOut[o];
      b[1] = _wallOut[o + 1];
      b[2] = _wallOut[o + 2];
      b[3] = _wallOut[o + 3];
      b[4] = _wallOut[o + 4];
      b[5] = _wallOut[o + 5];
      _wallRet[i] = b;
    }
    return _wallRet;
  }

  let activeGame = null;
  function ground(lx, lz, ly) {
    const gh = floorAt(lx, lz);
    const pad = canyon.pad;
    let best = gh;
    if (lx >= pad.x0 && lx <= pad.x1 && lz >= pad.z0 && lz <= pad.z1) {
      if (ly == null || ly >= pad.top - 2) {
        if (pad.top > best) best = pad.top;
      }
    }
    if (activeGame) {
      const ex = activeGame.groundAt(lx, lz, ly);
      if (ex != null && ex > best) best = ex;
    }
    return best;
  }
  stage.setGroundFn(ground);

  const perfPoints = buildPerfPoints();
  const parts = {
    stage,
    canyon,
    mats,
    hakuro,
    portPodPositions: PORT_POD_POSITIONS,
    fx: { curtains, streaks, burst, sparkles, blob },
    groundFn: ground,
    perfPoints,
  };

  return {
    group,
    boxes: staticBoxes,
    boxesAt,
    spawn: [0, 520, 1400],
    yaw: 0,
    ground,
    gravity: 3.0,
    radius: 14000,
    fog: { color: fogColor, near: 600, far },
    wingFollow: true,
    keep: true,
    space: false,
    stage,
    perfPoints,
    canyon,
    hakuro,
    hakuroBoxes,
    game(ctx) {
      activeGame = new CanyonGame(ctx, parts);
      return activeGame;
    },
    stats() {
      const st = stage.stats();
      return {
        ...st,
        particlesMax: activeGame
          ? activeGame.maxParticles()
          : (curtains.max + streaks.max + burst.max + sparkles.max),
        particlesAlive: activeGame ? activeGame.particleCount() : 0,
      };
    },
  };
}
